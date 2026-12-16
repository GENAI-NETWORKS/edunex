import 'dotenv/config';
import app from './app';
import { env } from './config/env';
import { prisma } from './config/prisma';
import fs from 'fs';
import path from 'path';

// Ensure upload directories exist
const uploadDirs = ['photos', 'documents', 'receipts'].map((d) =>
  path.join(env.UPLOAD_DIR, d)
);
uploadDirs.forEach((dir) => {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
});

const PORT = parseInt(env.PORT, 10);

const server = app.listen(PORT, () => {
  console.log(`\n🚀 NGN Campus CRM Server running on http://localhost:${PORT}`);
  console.log(`📊 Environment: ${env.NODE_ENV}`);
  console.log(`🌐 CORS Origin: ${env.CORS_ORIGIN}\n`);
});

// Graceful shutdown
const shutdown = async (signal: string) => {
  console.log(`\n${signal} received. Shutting down gracefully...`);
  server.close(async () => {
    await prisma.$disconnect();
    console.log('Server closed.');
    process.exit(0);
  });
};

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

export default server;
