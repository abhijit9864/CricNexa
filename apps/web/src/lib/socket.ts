'use client';

import { io, Socket } from 'socket.io-client';

let socketInstance: Socket | null = null;

function resolveWsUrl(): string {
  if (typeof window !== 'undefined') {
    const isLocalhost = ['localhost', '127.0.0.1'].includes(window.location.hostname);
    // Use same-origin proxy when accessed from a phone via tunnel or live domain
    if (!isLocalhost) return window.location.origin;
  }
  return process.env.NEXT_PUBLIC_WS_URL || 'http://localhost:3001';
}

export function getLiveSocket(): Socket {
  if (!socketInstance) {
    socketInstance = io(`${resolveWsUrl()}/live`, {
      transports: ['polling', 'websocket'],
      withCredentials: true,
      autoConnect: true,
    });
  }
  return socketInstance;
}
