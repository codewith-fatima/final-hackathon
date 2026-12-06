import { Server } from 'socket.io';
import User from '../models/User.js';
import { verifyToken } from './token.js';

let io;

export function initSocket(httpServer, origins) {
  io = new Server(httpServer, { cors: { origin: origins, credentials: true } });

  // Every socket must present a valid JWT in the handshake
  io.use(async (socket, next) => {
    try {
      const { id } = verifyToken(socket.handshake.auth?.token);
      const user = await User.findById(id).select('role name');
      if (!user) throw new Error('unknown user');
      socket.user = user;
      next();
    } catch {
      next(new Error('Unauthorized'));
    }
  });

  io.on('connection', (socket) => {
    socket.join(`user:${socket.user._id}`); // private room: users only receive their own events
    socket.emit('connected', { role: socket.user.role });
  });
  return io;
}

export const emitToUser = (userId, event, payload) => io?.to(`user:${userId}`).emit(event, payload);
