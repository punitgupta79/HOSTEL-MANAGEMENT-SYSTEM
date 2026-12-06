import fs from 'node:fs';
import path from 'node:path';
import { LOGS_DIR } from '../config/env.js';

function appendLog(filename: string, level: string, message: string, meta?: unknown): void {
  try {
    fs.mkdirSync(LOGS_DIR, { recursive: true });
    const entry = JSON.stringify({
      timestamp: new Date().toISOString(),
      level,
      message,
      ...(meta !== undefined ? { meta } : {}),
    });
    fs.appendFileSync(path.join(LOGS_DIR, filename), entry + '\n', 'utf8');
  } catch {
    // Fallback to stderr if log file cannot be written
    console.error(`[${level}] ${message}`, meta);
  }
}

export const logger = {
  info(message: string, meta?: unknown) {
    appendLog('app.log', 'INFO', message, meta);
  },
  warn(message: string, meta?: unknown) {
    appendLog('app.log', 'WARN', message, meta);
  },
  error(message: string, err?: unknown) {
    const serialized =
      err instanceof Error
        ? { name: err.name, message: err.message, stack: err.stack }
        : err;
    appendLog('error.log', 'ERROR', message, serialized);
  },
};
