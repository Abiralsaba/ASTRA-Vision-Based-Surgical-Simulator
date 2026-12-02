#!/usr/bin/env node
/**
 * Copies pinned @mediapipe/tasks-vision WASM binaries from node_modules
 * and ensures the Apache-2.0 hand_landmarker.task model is self-hosted
 * locally under frontend/public/mediapipe/ so webcam inference stays 100% local.
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const targetBase = path.join(rootDir, 'frontend', 'public', 'mediapipe');
const targetWasm = path.join(targetBase, 'wasm');
const targetModel = path.join(targetBase, 'hand_landmarker.task');

const MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';

fs.mkdirSync(targetWasm, { recursive: true });

// 1. Copy WASM runtime files from installed @mediapipe/tasks-vision package
const wasmCandidates = [
  path.join(rootDir, 'node_modules', '@mediapipe', 'tasks-vision', 'wasm'),
  path.join(rootDir, 'frontend', 'node_modules', '@mediapipe', 'tasks-vision', 'wasm'),
];

const wasmSrc = wasmCandidates.find((p) => fs.existsSync(p));
if (!wasmSrc) {
  console.error('[ASTRA] Could not locate @mediapipe/tasks-vision/wasm. Run npm install first.');
  process.exit(1);
}

const files = fs.readdirSync(wasmSrc);
let copied = 0;
for (const file of files) {
  const srcPath = path.join(wasmSrc, file);
  const dstPath = path.join(targetWasm, file);
  if (fs.statSync(srcPath).isFile()) {
    fs.copyFileSync(srcPath, dstPath);
    copied += 1;
  }
}
console.log(`[ASTRA] Copied ${copied} MediaPipe WASM files -> frontend/public/mediapipe/wasm/`);

// 2. Download official Apache-2.0 hand_landmarker.task if missing
if (fs.existsSync(targetModel) && fs.statSync(targetModel).size > 1_000_000) {
  console.log('[ASTRA] hand_landmarker.task already present locally.');
} else {
  console.log('[ASTRA] Downloading Apache-2.0 hand_landmarker.task from official Google MediaPipe storage...');
  const res = await fetch(MODEL_URL);
  if (!res.ok) {
    throw new Error(`Failed to fetch hand_landmarker.task: HTTP ${res.status}`);
  }
  const buf = Buffer.from(await res.arrayBuffer());
  fs.writeFileSync(targetModel, buf);
  const sha = crypto.createHash('sha256').update(buf).digest('hex');
  console.log(`[ASTRA] Saved hand_landmarker.task (${(buf.length / 1e6).toFixed(2)} MB, sha256=${sha.slice(0, 16)}...)`);
}
