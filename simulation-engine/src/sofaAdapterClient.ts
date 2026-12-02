import type {
  SoftBodySolverAdapter,
  SoftBodyToolContact,
  SoftBodyVertexState,
} from './xpbdSoftBody';
import { SoftTissueXPBDMesh } from './xpbdSoftBody';

export interface SofaConnectionStatus {
  connected: boolean;
  endpoint: string;
  lastRttMs: number;
  serverInfo: string;
}

/**
 * Browser WebSocket client for ASTRA's optional native headless SofaPython3 (LGPL-2.1)
 * corotational FEM microservice (simulation-engine/sofa-adapter/sofa_server.py).
 *
 * When the local SOFA service is offline, transparently falls back to the in-browser
 * SoftTissueXPBDMesh solver so Module 5 always runs smoothly at 60 FPS.
 */
export class SofaHybridSoftBodyAdapter implements SoftBodySolverAdapter {
  private readonly fallback: SoftTissueXPBDMesh;
  private readonly endpoint: string;
  private ws: WebSocket | null = null;
  private connected = false;
  private lastRttMs = 0;
  private serverInfo = 'Fallback: Browser XPBD (SOFA service disconnected)';
  private remotePositions: Float32Array | null = null;
  private remoteStrain = 0;
  private lastSendMs = 0;

  constructor(endpoint = 'ws://127.0.0.1:8765', fallback?: SoftTissueXPBDMesh) {
    this.endpoint = endpoint;
    this.fallback = fallback ?? new SoftTissueXPBDMesh();
  }

  get backendName(): 'xpbd-browser' | 'sofa-fem-ws' {
    return this.connected && this.remotePositions ? 'sofa-fem-ws' : 'xpbd-browser';
  }

  getStatus(): SofaConnectionStatus {
    return {
      connected: this.connected,
      endpoint: this.endpoint,
      lastRttMs: Math.round(this.lastRttMs * 10) / 10,
      serverInfo: this.serverInfo,
    };
  }

  connect(): void {
    if (typeof WebSocket === 'undefined') return;
    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
      return;
    }

    try {
      const ws = new WebSocket(this.endpoint);
      ws.binaryType = 'arraybuffer';
      ws.onopen = () => {
        this.connected = true;
        this.serverInfo = `Connected to SOFA FEM service (${this.endpoint})`;
      };
      ws.onmessage = (evt) => {
        if (evt.data instanceof ArrayBuffer) {
          const floats = new Float32Array(evt.data);
          if (floats.length === this.fallback.getState().positions.length) {
            this.remotePositions = floats;
            if (this.lastSendMs > 0) {
              this.lastRttMs = performance.now() - this.lastSendMs;
            }
          }
        } else if (typeof evt.data === 'string') {
          try {
            const meta = JSON.parse(evt.data) as { strain?: number; info?: string };
            if (typeof meta.strain === 'number') this.remoteStrain = meta.strain;
            if (typeof meta.info === 'string') this.serverInfo = meta.info;
          } catch {
            // ignore malformed metadata frame
          }
        }
      };
      ws.onclose = () => {
        this.connected = false;
        this.remotePositions = null;
        this.serverInfo = 'Fallback: Browser XPBD (SOFA service offline)';
      };
      ws.onerror = () => {
        this.connected = false;
        this.remotePositions = null;
      };
      this.ws = ws;
    } catch {
      this.connected = false;
    }
  }

  disconnect(): void {
    this.ws?.close();
    this.ws = null;
    this.connected = false;
    this.remotePositions = null;
  }

  reset(): void {
    this.fallback.reset();
    if (this.connected && this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type: 'reset' }));
    }
  }

  getState(): SoftBodyVertexState {
    const base = this.fallback.getState();
    if (this.connected && this.remotePositions) {
      return {
        ...base,
        positions: this.remotePositions,
        peakStrain: this.remoteStrain,
        backend: 'sofa-fem-ws',
      };
    }
    return base;
  }

  step(dt: number, tools: SoftBodyToolContact[]): SoftBodyVertexState {
    if (this.connected && this.ws?.readyState === WebSocket.OPEN) {
      this.lastSendMs = performance.now();
      this.ws.send(JSON.stringify({ type: 'step', dt, tools }));
      if (this.remotePositions) {
        return this.getState();
      }
    }
    return this.fallback.step(dt, tools);
  }
}
