import { useEffect, useRef, useState, useCallback } from 'react';
import { Crepe } from '@milkdown/crepe';
import { collab, collabServiceCtx } from '@milkdown/plugin-collab';
import * as Y from 'yjs';
import { WebsocketProvider } from 'y-websocket';
import { api } from '@/lib/api';
import '@milkdown/crepe/theme/common/style.css';
import '@milkdown/crepe/theme/frame.css';

interface EditorProps {
  fileId: string;
  clientId: string;
  clientColor: string;
}

export function Editor({ fileId, clientId, clientColor }: EditorProps) {
  const editorRef = useRef<HTMLDivElement>(null);
  const crepeRef = useRef<Crepe | null>(null);
  const providerRef = useRef<WebsocketProvider | null>(null);
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [loading, setLoading] = useState(true);
  const [fileName, setFileName] = useState('');
  const [saving, setSaving] = useState(false);
  const lastSavedRef = useRef<string>('');

  const saveContent = useCallback(
    async (content: string) => {
      if (content === lastSavedRef.current) return;
      setSaving(true);
      try {
        await api.updateFile(fileId, { content });
        lastSavedRef.current = content;
      } catch (err) {
        console.error('Failed to save:', err);
      } finally {
        setSaving(false);
      }
    },
    [fileId],
  );

  useEffect(() => {
    if (!editorRef.current) return;

    let destroyed = false;
    let crepe: Crepe | null = null;
    let provider: WebsocketProvider | null = null;
    let ydoc: Y.Doc | null = null;

    async function init() {
      // Fetch file content from server
      const file = await api.getFile(fileId);
      if (destroyed) return;

      setFileName(file.name);
      lastSavedRef.current = file.content;

      // Set up Yjs
      ydoc = new Y.Doc();
      const wsProtocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const wsUrl = `${wsProtocol}//${window.location.host}/collaboration`;

      provider = new WebsocketProvider(wsUrl, `file:${fileId}`, ydoc, {
        connect: true,
      });
      providerRef.current = provider;

      // Set awareness (cursor info)
      provider.awareness.setLocalStateField('user', {
        name: clientId,
        color: clientColor,
        colorLight: clientColor + '33',
      });

      // Create Milkdown Crepe editor
      crepe = new Crepe({
        root: editorRef.current!,
        defaultValue: '',
      });

      // Add collab plugin
      crepe.editor.use(collab);

      await crepe.create();
      crepeRef.current = crepe;

      if (destroyed) {
        crepe.destroy();
        provider.disconnect();
        ydoc.destroy();
        return;
      }

      // Connect collab after editor is created
      crepe.editor.action((ctx) => {
        const collabService = ctx.get(collabServiceCtx);
        collabService
          .bindDoc(ydoc!)
          .setAwareness(provider!.awareness)
          .connect();

        // Apply file content as template if Yjs doc is empty (first client)
        collabService.applyTemplate(file.content);
      });

      setLoading(false);

      // Auto-save: watch for Yjs doc changes
      ydoc.on('update', () => {
        if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
        saveTimerRef.current = setTimeout(() => {
          if (crepeRef.current) {
            try {
              const markdown = crepeRef.current.getMarkdown();
              saveContent(markdown);
            } catch {
              // Editor might be destroyed
            }
          }
        }, 3000);
      });
    }

    init().catch(console.error);

    // Save on page unload
    const handleBeforeUnload = () => {
      if (crepeRef.current) {
        try {
          const markdown = crepeRef.current.getMarkdown();
          if (markdown !== lastSavedRef.current) {
            navigator.sendBeacon(
              `/api/files/${fileId}`,
              new Blob(
                [JSON.stringify({ content: markdown })],
                { type: 'application/json' },
              ),
            );
          }
        } catch {
          // Editor might be destroyed
        }
      }
    };
    window.addEventListener('beforeunload', handleBeforeUnload);

    return () => {
      destroyed = true;
      window.removeEventListener('beforeunload', handleBeforeUnload);
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);

      // Final save
      if (crepeRef.current) {
        try {
          const markdown = crepeRef.current.getMarkdown();
          saveContent(markdown);
        } catch {
          // Ignore
        }
      }

      crepe?.destroy();
      provider?.disconnect();
      ydoc?.destroy();
      crepeRef.current = null;
      providerRef.current = null;
    };
  }, [fileId, clientId, clientColor, saveContent]);

  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center justify-between px-4 py-2 border-b border-border bg-muted/20">
        <div className="flex items-center gap-2">
          <span className="text-sm font-medium">{fileName}</span>
          {saving && (
            <span className="text-xs text-muted-foreground">Saving...</span>
          )}
        </div>
        <div className="flex items-center gap-2">
          <span
            className="inline-block w-2 h-2 rounded-full"
            style={{ backgroundColor: clientColor }}
          />
          <span className="text-xs text-muted-foreground">{clientId}</span>
        </div>
      </div>
      <div className="flex-1 relative">
        {loading && (
          <div className="absolute inset-0 flex items-center justify-center bg-background/80 z-10">
            <span className="text-muted-foreground">Loading editor...</span>
          </div>
        )}
        <div
          ref={editorRef}
          className="milkdown-crepe-wrapper h-full"
        />
      </div>
    </div>
  );
}
