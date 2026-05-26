import { io } from 'socket.io-client';

const BACKEND_URL = import.meta.env.VITE_BACKEND_URL || 'http://localhost:3000';

const socket = io(BACKEND_URL, {
  autoConnect: false,
  reconnection: true,
  reconnectionAttempts: 20,
  reconnectionDelay: 1000,
  reconnectionDelayMax: 5000,
  timeout: 10000,
  transports: ['websocket', 'polling'],
});

socket.on('connect', () => {
  console.log('🔌 Wallboard connected:', socket.id);
});

socket.on('disconnect', (reason) => {
  console.log('🔌 Wallboard disconnected:', reason);
});

socket.on('connect_error', (err) => {
  console.error('🔌 Connection error:', err.message);
});

export default socket;
