import 'dotenv/config';
import http from 'http';
import app, { clientOrigins } from './app.js';
import { connectDB } from './config/db.js';
import { initSocket } from './utils/socket.js';

if (!process.env.JWT_SECRET) throw new Error('JWT_SECRET is missing in .env');

const server = http.createServer(app);
initSocket(server, clientOrigins);

await connectDB();
const port = process.env.PORT || 5000;
server.listen(port, () => console.log(`API + Socket.IO on http://localhost:${port}`));
