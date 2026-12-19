import {
  ConnectedSocket,
  MessageBody,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';

@WebSocketGateway({
  cors: {
    origin: (process.env.CORS_ORIGINS || 'http://localhost:3000').split(',').map((s) => s.trim()),
    credentials: true,
  },
  namespace: '/live',
})
export class ScoringGateway {
  @WebSocketServer()
  server: Server;

  @SubscribeMessage('joinMatch')
  handleJoinMatch(@ConnectedSocket() client: Socket, @MessageBody() payload: { matchId: string }) {
    if (payload?.matchId) {
      client.join(`match:${payload.matchId}`);
      return { event: 'joinedMatch', data: { matchId: payload.matchId } };
    }
    return { event: 'error', data: { message: 'matchId is required' } };
  }

  @SubscribeMessage('leaveMatch')
  handleLeaveMatch(@ConnectedSocket() client: Socket, @MessageBody() payload: { matchId: string }) {
    if (payload?.matchId) {
      client.leave(`match:${payload.matchId}`);
    }
  }

  emitScoreUpdate(matchId: string, snapshot: unknown, eventTag?: string | null) {
    this.server?.to(`match:${matchId}`).emit('scoreUpdated', {
      matchId,
      snapshot,
      eventTag: eventTag ?? null,
      emittedAt: new Date().toISOString(),
    });
  }

  emitStreamUpdate(matchId: string, streamState: unknown) {
    this.server?.to(`match:${matchId}`).emit('streamUpdated', {
      matchId,
      streamState,
      emittedAt: new Date().toISOString(),
    });
  }
}
