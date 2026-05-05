import { Injectable, Logger, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { WebSocketServer, WebSocket } from 'ws';
import * as Y from 'yjs';
import * as syncProtocol from 'y-protocols/sync';
import * as awarenessProtocol from 'y-protocols/awareness';
import * as encoding from 'lib0/encoding';
import * as decoding from 'lib0/decoding';
import { IncomingMessage } from 'http';

const MSG_SYNC = 0;
const MSG_AWARENESS = 1;

interface DocRoom {
  doc: Y.Doc;
  awareness: awarenessProtocol.Awareness;
  conns: Map<WebSocket, Set<number>>;
}

@Injectable()
export class CollaborationService implements OnModuleDestroy {
  private readonly logger = new Logger(CollaborationService.name);
  private readonly docs = new Map<string, DocRoom>();
  wss: WebSocketServer;

  constructor() {
    this.wss = new WebSocketServer({ noServer: true });
  }

  onModuleDestroy() {
    this.wss.close();
    for (const [, room] of this.docs) {
      room.doc.destroy();
    }
  }

  private getOrCreateRoom(docName: string): DocRoom {
    if (!this.docs.has(docName)) {
      const doc = new Y.Doc();
      const awareness = new awarenessProtocol.Awareness(doc);

      awareness.on('update', ({ added, updated, removed }: any, _origin: any) => {
        const changedClients = added.concat(updated, removed);
        const room = this.docs.get(docName);
        if (!room) return;

        const encoder = encoding.createEncoder();
        encoding.writeVarUint(encoder, MSG_AWARENESS);
        encoding.writeVarUint8Array(
          encoder,
          awarenessProtocol.encodeAwarenessUpdate(awareness, changedClients),
        );
        const message = encoding.toUint8Array(encoder);

        room.conns.forEach((_clientIds, conn) => {
          if (conn.readyState === WebSocket.OPEN) {
            conn.send(message);
          }
        });
      });

      this.docs.set(docName, { doc, awareness, conns: new Map() });
      this.logger.log(`Created room: ${docName}`);
    }
    return this.docs.get(docName)!;
  }

  handleConnection(ws: WebSocket, req: IncomingMessage) {
    const url = new URL(req.url || '', `http://${req.headers.host}`);
    // y-websocket appends room name to path: /collaboration/{roomName}
    const pathParts = url.pathname.replace(/^\/collaboration\/?/, '');
    const docName = decodeURIComponent(pathParts) || url.searchParams.get('room') || 'default';
    const room = this.getOrCreateRoom(docName);

    room.conns.set(ws, new Set());
    this.logger.log(`Client connected to room: ${docName} (${room.conns.size} clients)`);

    // Send sync step 1
    const syncEncoder = encoding.createEncoder();
    encoding.writeVarUint(syncEncoder, MSG_SYNC);
    syncProtocol.writeSyncStep1(syncEncoder, room.doc);
    ws.send(encoding.toUint8Array(syncEncoder));

    // Send current awareness states
    const awarenessStates = room.awareness.getStates();
    if (awarenessStates.size > 0) {
      const awarenessEncoder = encoding.createEncoder();
      encoding.writeVarUint(awarenessEncoder, MSG_AWARENESS);
      encoding.writeVarUint8Array(
        awarenessEncoder,
        awarenessProtocol.encodeAwarenessUpdate(
          room.awareness,
          Array.from(awarenessStates.keys()),
        ),
      );
      ws.send(encoding.toUint8Array(awarenessEncoder));
    }

    ws.on('message', (data: ArrayBuffer) => {
      try {
        const message = new Uint8Array(data as ArrayBuffer);
        const decoder = decoding.createDecoder(message);
        const messageType = decoding.readVarUint(decoder);

        switch (messageType) {
          case MSG_SYNC:
            this.handleSync(ws, decoder, room);
            break;
          case MSG_AWARENESS:
            this.handleAwareness(ws, decoder, room);
            break;
        }
      } catch (e) {
        this.logger.error('Error handling message', e);
      }
    });

    ws.on('close', () => {
      const clientIds = room.conns.get(ws);
      room.conns.delete(ws);
      this.logger.log(`Client disconnected from room: ${docName} (${room.conns.size} clients)`);

      // Remove awareness states for disconnected client
      if (clientIds) {
        awarenessProtocol.removeAwarenessStates(
          room.awareness,
          Array.from(clientIds),
          null,
        );
      }

      // Cleanup empty rooms after delay
      if (room.conns.size === 0) {
        setTimeout(() => {
          const current = this.docs.get(docName);
          if (current && current.conns.size === 0) {
            current.doc.destroy();
            this.docs.delete(docName);
            this.logger.log(`Room destroyed: ${docName}`);
          }
        }, 30000);
      }
    });
  }

  private handleSync(ws: WebSocket, decoder: decoding.Decoder, room: DocRoom) {
    const encoder = encoding.createEncoder();
    encoding.writeVarUint(encoder, MSG_SYNC);
    const messageType = syncProtocol.readSyncMessage(
      decoder,
      encoder,
      room.doc,
      null,
    );

    // Send response if there is one (sync step 2 reply)
    if (encoding.length(encoder) > 1) {
      ws.send(encoding.toUint8Array(encoder));
    }

    // If this was a sync step 2 or update, broadcast to all other clients
    if (messageType === 1 || messageType === 2) {
      const updateEncoder = encoding.createEncoder();
      encoding.writeVarUint(updateEncoder, MSG_SYNC);
      syncProtocol.writeSyncStep2(updateEncoder, room.doc);
      const updateMessage = encoding.toUint8Array(updateEncoder);

      room.conns.forEach((_clientIds, conn) => {
        if (conn !== ws && conn.readyState === WebSocket.OPEN) {
          conn.send(updateMessage);
        }
      });
    }
  }

  private handleAwareness(
    ws: WebSocket,
    decoder: decoding.Decoder,
    room: DocRoom,
  ) {
    const update = decoding.readVarUint8Array(decoder);
    awarenessProtocol.applyAwarenessUpdate(room.awareness, update, ws);

    // Track awareness client IDs from the broadcast
    const clientIds = room.conns.get(ws);
    if (clientIds) {
      // The first part of the awareness update contains the client IDs
      try {
        const updateDecoder = decoding.createDecoder(update);
        const len = decoding.readVarUint(updateDecoder);
        for (let i = 0; i < len; i++) {
          clientIds.add(decoding.readVarUint(updateDecoder));
          // Skip the rest of each entry
          decoding.readVarUint8Array(updateDecoder);
        }
      } catch {
        // Ignore decode errors
      }
    }
  }
}
