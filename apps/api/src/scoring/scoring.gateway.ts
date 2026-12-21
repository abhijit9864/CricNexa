import {
  ConnectedSocket,
  MessageBody,
  OnGatewayDisconnect,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import * as crypto from 'crypto';

interface ActiveBroadcaster {
  socketId: string;
  label: string;
  startedAt: string;
}

@WebSocketGateway({
  cors: {
    origin:
      process.env.NODE_ENV === 'production'
        ? (process.env.CORS_ORIGINS || 'http://localhost:3000').split(',').map((s) => s.trim())
        : true,
    credentials: true,
  },
  namespace: '/live',
  maxHttpBufferSize: 5e6,
})
export class ScoringGateway implements OnGatewayDisconnect {
  @WebSocketServer()
  server: Server;

  // Tracks the active P2P mobile camera broadcaster per match (₹0 media server cost for Pro 1-cam!)
  private readonly broadcasters = new Map<string, ActiveBroadcaster>();

  handleDisconnect(client: Socket) {
    for (const [matchId, broadcaster] of this.broadcasters.entries()) {
      if (broadcaster.socketId === client.id) {
        this.broadcasters.delete(matchId);
        this.server?.to(`match:${matchId}`).emit('camera:status', {
          matchId,
          isLive: false,
          label: null,
          broadcasterSocketId: null,
        });
      }
    }
  }

  @SubscribeMessage('joinMatch')
  handleJoinMatch(@ConnectedSocket() client: Socket, @MessageBody() payload: { matchId: string }) {
    if (!payload?.matchId) {
      return { event: 'error', data: { message: 'matchId is required' } };
    }
    const room = `match:${payload.matchId}`;
    client.join(room);

    // Immediately inform the joining TV/viewer whether a camera is already live
    const active = this.broadcasters.get(payload.matchId);
    client.emit('camera:status', {
      matchId: payload.matchId,
      isLive: Boolean(active),
      label: active?.label ?? null,
      broadcasterSocketId: active?.socketId ?? null,
    });

    return { event: 'joinedMatch', data: { matchId: payload.matchId } };
  }

  @SubscribeMessage('leaveMatch')
  handleLeaveMatch(@ConnectedSocket() client: Socket, @MessageBody() payload: { matchId: string }) {
    if (payload?.matchId) {
      client.leave(`match:${payload.matchId}`);
    }
  }

  // ── WebRTC 1-to-1 Peer-to-Peer Signaling (Pro Plan: 1 Camera → Big Screen TV) ──

  private verifyCameraToken(matchId: string, token?: string): boolean {
    if (!token) return false;
    const [expStr, sig] = token.split('.');
    const expiresAtMs = Number(expStr);
    if (!expiresAtMs || !sig || Date.now() > expiresAtMs) return false;
    const secret = process.env.JWT_ACCESS_SECRET || 'cricnexa-dev-access-secret-min-32-chars';
    const expected = crypto.createHmac('sha256', secret).update(`${matchId}.${expiresAtMs}`).digest('hex').slice(0, 32);
    const a = Buffer.from(expected);
    const b = Buffer.from(sig);
    return a.length === b.length && crypto.timingSafeEqual(a, b);
  }

  @SubscribeMessage('camera:goLive')
  handleCameraGoLive(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: { matchId: string; label?: string; token?: string },
  ) {
    if (!payload?.matchId) return;
    if (payload.token !== undefined && !this.verifyCameraToken(payload.matchId, payload.token)) {
      client.emit('camera:error', { message: 'Camera link token is invalid or expired.' });
      return;
    }
    const room = `match:${payload.matchId}`;
    client.join(room);

    const existing = this.broadcasters.get(payload.matchId);
    if (existing && existing.socketId !== client.id) {
      // Single-camera Pro mode: notify previous camera it was replaced
      this.server?.to(existing.socketId).emit('camera:replaced', { matchId: payload.matchId });
    }

    const label = payload.label?.trim() || 'Main Pitch Camera';
    this.broadcasters.set(payload.matchId, {
      socketId: client.id,
      label,
      startedAt: new Date().toISOString(),
    });

    this.server?.to(room).emit('camera:status', {
      matchId: payload.matchId,
      isLive: true,
      label,
      broadcasterSocketId: client.id,
    });
  }

  @SubscribeMessage('camera:stop')
  handleCameraStop(@ConnectedSocket() client: Socket, @MessageBody() payload: { matchId: string }) {
    if (!payload?.matchId) return;
    const existing = this.broadcasters.get(payload.matchId);
    if (existing && existing.socketId === client.id) {
      this.broadcasters.delete(payload.matchId);
    }
    this.server?.to(`match:${payload.matchId}`).emit('camera:status', {
      matchId: payload.matchId,
      isLive: false,
      label: null,
      broadcasterSocketId: null,
    });
  }

  @SubscribeMessage('viewer:requestStream')
  handleViewerRequest(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: { matchId: string },
  ) {
    if (!payload?.matchId) return;
    const active = this.broadcasters.get(payload.matchId);
    if (active) {
      this.server?.to(active.socketId).emit('viewer:joined', {
        matchId: payload.matchId,
        viewerSocketId: client.id,
      });
    }
  }

  @SubscribeMessage('webrtc:offer')
  handleOffer(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: { targetSocketId: string; matchId: string; sdp: unknown },
  ) {
    if (!payload?.targetSocketId || !payload?.sdp) return;
    this.server?.to(payload.targetSocketId).emit('webrtc:offer', {
      fromSocketId: client.id,
      matchId: payload.matchId,
      sdp: payload.sdp,
    });
  }

  @SubscribeMessage('webrtc:answer')
  handleAnswer(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: { targetSocketId: string; matchId: string; sdp: unknown },
  ) {
    if (!payload?.targetSocketId || !payload?.sdp) return;
    this.server?.to(payload.targetSocketId).emit('webrtc:answer', {
      fromSocketId: client.id,
      matchId: payload.matchId,
      sdp: payload.sdp,
    });
  }

  @SubscribeMessage('webrtc:ice')
  handleIce(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: { targetSocketId: string; matchId: string; candidate: unknown },
  ) {
    if (!payload?.targetSocketId || !payload?.candidate) return;
    this.server?.to(payload.targetSocketId).emit('webrtc:ice', {
      fromSocketId: client.id,
      matchId: payload.matchId,
      candidate: payload.candidate,
    });
  }

  /**
   * Automatic firewall/CGNAT relay fallback (used only when WebRTC P2P ICE is
   * blocked by Jio/Airtel 5G CGNAT or Windows Firewall).
   * Forwards frames directly to match room without storing them on disk/DB.
   */
  @SubscribeMessage('camera:frame')
  handleCameraFrame(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: { matchId: string; frame: string },
  ) {
    if (!payload?.matchId || !payload?.frame) return;
    const active = this.broadcasters.get(payload.matchId);
    if (!active || active.socketId !== client.id) return;
    client.to(`match:${payload.matchId}`).emit('camera:frame', {
      matchId: payload.matchId,
      frame: payload.frame,
    });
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
