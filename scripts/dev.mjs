#!/usr/bin/env node
/**
 * Unified local macOS startup runner for ASTRA (Backend API + Vite Frontend).
 */
import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

function launch(name, command, args) {
  const proc = spawn(command, args, {
    cwd: rootDir,
    stdio: 'inherit',
    env: process.env,
  });
  proc.on('exit', (code) => {
    if (code !== 0 && code !== null) {
      console.error(`[ASTRA] ${name} exited with code ${code}`);
    }
  });
  return proc;
}

console.log('[ASTRA] Starting Backend API (:4000) and Frontend Dev Server (:5173)...');
const backend = launch('backend', 'npm', ['--workspace=@astra/backend', 'run', 'dev']);
const frontend = launch('frontend', 'npm', ['--workspace=@astra/frontend', 'run', 'dev']);

const shutdown = () => {
  backend.kill('SIGINT');
  frontend.kill('SIGINT');
  process.exit(0);
};

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
