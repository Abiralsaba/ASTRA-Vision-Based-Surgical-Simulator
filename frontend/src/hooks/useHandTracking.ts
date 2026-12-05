import { useCallback, useEffect, useRef, useState } from 'react';
import {
  evaluateLightingQuality,
  type RawHandDetection,
} from '@astra/vision-engine';

export type CameraStatus =
  | 'idle'
  | 'requesting'
  | 'loading_model'
  | 'ready'
  | 'permission_denied'
  | 'not_found'
  | 'disconnected'
  | 'error';

export interface TrackingTelemetry {
  cameraStatus: CameraStatus;
  errorMessage: string | null;
  delegate: 'GPU' | 'CPU' | null;
  fps: number;
  inferenceMs: number;
  lightingScore: number;
  handCount: number;
  videoAspect: number;
}

export interface LatestDetectionsRef {
  detections: RawHandDetection[];
  timestampMs: number;
  inferenceMs: number;
  source: 'webcam' | 'synthetic';
}

/**
 * Local-first React hook managing webcam capture, mirrored OffscreenCanvas -> ImageBitmap
 * transfer, dedicated MediaPipe HandLandmarker ES Module Web Worker, lighting analysis,
 * React 19 StrictMode lifecycle safety, and graceful permission/disconnection recovery.
 */
export function useHandTracking(enabled = true) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const workerRef = useRef<Worker | null>(null);
  const workerReadyRef = useRef(false);
  const streamRef = useRef<MediaStream | null>(null);
  const captureCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const inFlightRef = useRef(false);
  const rafRef = useRef<number | null>(null);
  const runIdRef = useRef(0);
  const lastFrameTimeRef = useRef(0);
  const lastLightCheckRef = useRef(0);
  const fpsCounterRef = useRef({ frames: 0, startMs: performance.now(), fps: 0 });

  const latestRef = useRef<LatestDetectionsRef>({
    detections: [],
    timestampMs: 0,
    inferenceMs: 0,
    source: 'webcam',
  });

  const [telemetry, setTelemetry] = useState<TrackingTelemetry>({
    cameraStatus: 'idle',
    errorMessage: null,
    delegate: null,
    fps: 0,
    inferenceMs: 0,
    lightingScore: 0.85,
    handCount: 0,
    videoAspect: 16 / 9,
  });

  const stopCamera = useCallback(() => {
    runIdRef.current += 1;
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    inFlightRef.current = false;
  }, []);

  const startCamera = useCallback(async () => {
    stopCamera();
    const myRunId = runIdRef.current;

    if (!navigator.mediaDevices?.getUserMedia) {
      setTelemetry((t) => ({
        ...t,
        cameraStatus: 'not_found',
        errorMessage: 'Webcam API (getUserMedia) is unavailable in this browser context.',
      }));
      return;
    }

    setTelemetry((t) => ({ ...t, cameraStatus: 'requesting', errorMessage: null }));

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          width: { ideal: 1280 },
          height: { ideal: 720 },
          facingMode: 'user',
          frameRate: { ideal: 30, max: 60 },
        },
        audio: false,
      });

      // Abort cleanly if React StrictMode unmounted or Retry restarted while awaiting permission
      if (myRunId !== runIdRef.current) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }

      streamRef.current = stream;
      const track = stream.getVideoTracks()[0];
      if (track) {
        track.onended = () => {
          if (myRunId === runIdRef.current) {
            setTelemetry((t) => ({
              ...t,
              cameraStatus: 'disconnected',
              errorMessage: 'Camera disconnected. Reconnect your webcam and click Retry.',
            }));
          }
        };
      }

      const video = videoRef.current;
      if (video) {
        video.srcObject = stream;
        await video.play().catch(() => {});
      }

      if (myRunId !== runIdRef.current) return;

      setTelemetry((t) => ({ ...t, cameraStatus: 'loading_model', errorMessage: null }));

      // Spin up local self-hosted MediaPipe ES Module worker if not already live
      if (!workerRef.current) {
        workerReadyRef.current = false;
        const worker = new Worker(
          new URL('../../../vision-engine/src/hand-tracker.worker.ts', import.meta.url),
          { type: 'module' }
        );
        workerRef.current = worker;

        worker.onmessage = (evt: MessageEvent) => {
          const msg = evt.data;
          if (msg.type === 'ready') {
            workerReadyRef.current = true;
            inFlightRef.current = false;
            setTelemetry((t) => ({
              ...t,
              cameraStatus: 'ready',
              delegate: msg.delegate,
              errorMessage: null,
            }));
          } else if (msg.type === 'result') {
            inFlightRef.current = false;
            latestRef.current = {
              detections: msg.detections as RawHandDetection[],
              timestampMs: msg.timestampMs as number,
              inferenceMs: msg.inferenceMs as number,
              source: 'webcam',
            };
            const now = performance.now();
            const fc = fpsCounterRef.current;
            fc.frames += 1;
            if (now - fc.startMs >= 500) {
              fc.fps = Math.round((fc.frames * 1000) / (now - fc.startMs));
              fc.frames = 0;
              fc.startMs = now;
              setTelemetry((t) => ({
                ...t,
                fps: fc.fps,
                inferenceMs: Math.round((msg.inferenceMs as number) * 10) / 10,
                handCount: (msg.detections as RawHandDetection[]).length,
              }));
            }
          } else if (msg.type === 'error') {
            inFlightRef.current = false;
            workerReadyRef.current = false;
            setTelemetry((t) => ({
              ...t,
              cameraStatus: 'error',
              errorMessage: msg.message || 'Vision worker encountered an inference error.',
            }));
          }
        };

        worker.onerror = (err) => {
          inFlightRef.current = false;
          workerReadyRef.current = false;
          setTelemetry((t) => ({
            ...t,
            cameraStatus: 'error',
            errorMessage: err.message || 'Vision worker crashed during initialization.',
          }));
        };

        const origin = window.location.origin;
        worker.postMessage({
          type: 'init',
          wasmBasePath: `${origin}/mediapipe/wasm`,
          modelPath: `${origin}/mediapipe/hand_landmarker.task`,
          preferGpu: true,
        });
      } else if (workerReadyRef.current) {
        setTelemetry((t) => ({ ...t, cameraStatus: 'ready', errorMessage: null }));
      } else {
        // Re-initialize existing worker if previous init errored
        const origin = window.location.origin;
        workerRef.current.postMessage({
          type: 'init',
          wasmBasePath: `${origin}/mediapipe/wasm`,
          modelPath: `${origin}/mediapipe/hand_landmarker.task`,
          preferGpu: true,
        });
      }

      if (!captureCanvasRef.current) {
        const canvas = document.createElement('canvas');
        canvas.width = 640;
        canvas.height = 360;
        captureCanvasRef.current = canvas;
      }

      const pump = () => {
        if (myRunId !== runIdRef.current) return;
        rafRef.current = requestAnimationFrame(pump);

        const v = videoRef.current;
        const worker = workerRef.current;
        const canvas = captureCanvasRef.current;
        if (!v || !worker || !canvas || v.readyState < 2 || !workerReadyRef.current || inFlightRef.current) {
          return;
        }

        // Synchronize capture canvas aspect ratio 1:1 with the real webcam frame so skeleton landmarks never stretch
        if (v.videoWidth > 0 && v.videoHeight > 0) {
          const aspect = v.videoWidth / v.videoHeight;
          const targetW = 640;
          const targetH = Math.max(240, Math.round(targetW / aspect));
          if (canvas.width !== targetW || canvas.height !== targetH) {
            canvas.width = targetW;
            canvas.height = targetH;
            setTelemetry((t) => ({ ...t, videoAspect: aspect }));
          }
        }

        const now = performance.now();
        if (now - lastFrameTimeRef.current < 28) return; // ~35 Hz capture ceiling
        lastFrameTimeRef.current = now;

        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) return;

        // Mirror horizontally so hand coordinates align intuitively with user's screen
        ctx.save();
        ctx.setTransform(-1, 0, 0, 1, canvas.width, 0);
        ctx.drawImage(v, 0, 0, canvas.width, canvas.height);
        ctx.restore();

        // Periodically measure scene lighting quality locally (1 Hz)
        if (now - lastLightCheckRef.current > 1000) {
          lastLightCheckRef.current = now;
          const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
          const score = evaluateLightingQuality(img.data);
          setTelemetry((t) => ({ ...t, lightingScore: score }));
        }

        inFlightRef.current = true;
        createImageBitmap(canvas)
          .then((bitmap) => {
            if (myRunId !== runIdRef.current || !workerRef.current) {
              bitmap.close();
              inFlightRef.current = false;
              return;
            }
            workerRef.current.postMessage(
              { type: 'frame', bitmap, timestampMs: Math.round(now) },
              [bitmap]
            );
          })
          .catch(() => {
            inFlightRef.current = false;
          });
      };

      rafRef.current = requestAnimationFrame(pump);
    } catch (err) {
      if (myRunId !== runIdRef.current) return;
      const name = err instanceof DOMException ? err.name : '';
      if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
        setTelemetry((t) => ({
          ...t,
          cameraStatus: 'permission_denied',
          errorMessage:
            'Camera permission was denied. Grant webcam access in browser settings and click Retry, or use Interactive Synthetic Test Mode.',
        }));
      } else if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
        setTelemetry((t) => ({
          ...t,
          cameraStatus: 'not_found',
          errorMessage:
            'No webcam detected on this device. Connect a camera or use Interactive Synthetic Test Mode.',
        }));
      } else {
        setTelemetry((t) => ({
          ...t,
          cameraStatus: 'error',
          errorMessage: err instanceof Error ? err.message : 'Unable to start webcam.',
        }));
      }
    }
  }, [stopCamera]);

  useEffect(() => {
    if (enabled) {
      void startCamera();
    }
    return () => {
      stopCamera();
      workerReadyRef.current = false;
      if (workerRef.current) {
        workerRef.current.postMessage({ type: 'close' });
        workerRef.current.terminate();
        workerRef.current = null;
      }
    };
  }, [enabled, startCamera, stopCamera]);

  return {
    videoRef,
    streamRef,
    latestRef,
    telemetry,
    retryCamera: startCamera,
    stopCamera,
  };
}
