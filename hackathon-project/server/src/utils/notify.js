import Notification from '../models/Notification.js';
import { emitToUser } from './socket.js';

// Store in MongoDB first, then push live.
export async function notify(userId, { type, title, message, booking }) {
  const n = await Notification.create({ user: userId, type, title, message, booking });
  emitToUser(userId, 'notification:new', n);
  return n;
}
