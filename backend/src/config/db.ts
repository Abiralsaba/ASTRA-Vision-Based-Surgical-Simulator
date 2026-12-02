import fs from 'node:fs';
import mysql from 'mysql2/promise';
import { env } from './env';

const useSocket = Boolean(env.db.socketPath && fs.existsSync(env.db.socketPath));

export const dbPool = mysql.createPool(
  useSocket
    ? {
        socketPath: env.db.socketPath,
        user: env.db.user,
        password: env.db.password,
        database: env.db.database,
        waitForConnections: true,
        connectionLimit: 10,
      }
    : {
        host: env.db.host,
        port: env.db.port,
        user: env.db.user,
        password: env.db.password,
        database: env.db.database,
        waitForConnections: true,
        connectionLimit: 10,
      }
);

export async function checkDatabaseHealth(): Promise<'connected' | 'disconnected'> {
  try {
    await dbPool.query('SELECT 1');
    return 'connected';
  } catch {
    return 'disconnected';
  }
}
