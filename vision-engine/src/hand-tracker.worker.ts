/// <reference lib="webworker" />
import { FilesetResolver, HandLandmarker } from '@mediapipe/tasks-vision';
import type { RawHandDetection } from './types';

interface InitMsg {
  type: 'init';
  wasmBasePath: string;
  modelPath: string;
  preferGpu?: boolean;
}

interface FrameMsg {
  type: 'frame';
  bitmap: ImageBitmap;
  timestampMs: number;
}

interface CloseMsg {
  type: 'close';
}

type WorkerInMessage = InitMsg | FrameMsg | CloseMsg;

let landmarker: HandLandmarker | null = null;
let lastVideoTimeMs = -1;

async function initializeLandmarker(
  wasmBasePath: string,
  modelPath: string,
  preferGpu = true
): Promise<'GPU' | 'CPU'> {
  // MUST pass useModule=true inside ES Module Web Workers so MediaPipe loads
  // vision_wasm_module_internal.js (which assigns globalThis.ModuleFactory).
  const vision = await FilesetResolver.forVisionTasks(wasmBasePath, true);
  const delegates: Array<'GPU' | 'CPU'> = preferGpu ? ['GPU', 'CPU'] : ['CPU'];

  let lastErr: unknown = null;
  for (const delegate of delegates) {
    try {
      const offscreen =
        typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(640, 360) : undefined;
      landmarker = await HandLandmarker.createFromOptions(vision, {
        baseOptions: {
          modelAssetPath: modelPath,
          delegate,
        },
        runningMode: 'VIDEO',
        numHands: 2,
        minHandDetectionConfidence: 0.5,
        minHandPresenceConfidence: 0.5,
        minTrackingConfidence: 0.5,
        ...(offscreen ? { canvas: offscreen } : {}),
      });
      return delegate;
    } catch (err) {
      lastErr = err;
    }
  }
  throw lastErr ?? new Error('Unable to initialize MediaPipe HandLandmarker');
}

self.onmessage = async (event: MessageEvent<WorkerInMessage>) => {
  const msg = event.data;

  if (msg.type === 'init') {
    try {
      landmarker?.close();
      landmarker = null;
      lastVideoTimeMs = -1;
      const delegate = await initializeLandmarker(
        msg.wasmBasePath,
        msg.modelPath,
        msg.preferGpu ?? true
      );
      self.postMessage({ type: 'ready', delegate });
    } catch (err) {
      self.postMessage({
        type: 'error',
        message: err instanceof Error ? err.message : 'Failed to initialize MediaPipe worker',
      });
    }
    return;
  }

  if (msg.type === 'close') {
    landmarker?.close();
    landmarker = null;
    return;
  }

  if (msg.type === 'frame') {
    const { bitmap, timestampMs } = msg;
    const t0 = performance.now();
    try {
      if (!landmarker) {
        self.postMessage({ type: 'result', detections: [], timestampMs, inferenceMs: 0 });
        return;
      }

      // MediaPipe VIDEO mode requires strictly monotonically increasing timestamps
      const safeTs = timestampMs <= lastVideoTimeMs ? lastVideoTimeMs + 1 : timestampMs;
      lastVideoTimeMs = safeTs;

      const res = landmarker.detectForVideo(bitmap, safeTs);
      const detections: RawHandDetection[] = [];

      const count = res.landmarks?.length ?? 0;
      const handedList = res.handedness ?? res.handednesses;
      for (let i = 0; i < count; i++) {
        const lms = res.landmarks[i];
        const handed = handedList?.[i]?.[0];
        if (!lms || lms.length !== 21 || !handed) continue;

        const label = handed.categoryName === 'Left' ? 'Left' : 'Right';
        detections.push({
          label,
          score: handed.score ?? 0.9,
          landmarks: lms.map((p) => ({
            x: p.x,
            y: p.y,
            z: p.z,
          })),
        });
      }

      self.postMessage({
        type: 'result',
        detections,
        timestampMs: safeTs,
        inferenceMs: performance.now() - t0,
      });
    } catch (err) {
      self.postMessage({
        type: 'error',
        message: err instanceof Error ? err.message : 'Inference error',
      });
    } finally {
      bitmap.close();
    }
  }
};
