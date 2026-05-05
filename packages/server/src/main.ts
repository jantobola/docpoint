import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { CollaborationService } from './collaboration/collaboration.service';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.enableCors({ origin: '*' });

  const collabService = app.get(CollaborationService);
  const server = app.getHttpServer();

  // Handle WebSocket upgrades for Yjs collaboration
  server.on('upgrade', (request: any, socket: any, head: any) => {
    if (request.url?.startsWith('/collaboration')) {
      collabService.wss.handleUpgrade(request, socket, head, (ws) => {
        collabService.handleConnection(ws, request);
      });
    }
  });

  await app.listen(3001);
  console.log('Server running on http://localhost:3001');
  console.log('Collaboration WebSocket on ws://localhost:3001/collaboration');
}
bootstrap();
