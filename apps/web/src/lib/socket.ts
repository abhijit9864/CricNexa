'use client';

import { io, Socket } from 'socket.io-client';

const WS_BASE_URL = process.env.NEXT_PUBLIC_WS_URL || 'http://localhost:3001';

let socketInstance: Socket | null = null;

export function getLiveSocket(): Socket {
  if (!socketInstance) {
    socketInstance = io(`${WS_BASE_URL}/live`, {
      transports: ['websocket', 'polling'],
      withCredentials: true,
      autoConnect: true,
    });
  }
  return socketInstance;
}
