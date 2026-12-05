import { useEffect, useRef } from 'react';
import type { Landmark3D } from '@astra/vision-engine';

const HAND_CONNECTIONS: ReadonlyArray<readonly [number, number]> = [
  [0, 1], [1, 2], [2, 3], [3, 4],
  [0, 5], [5, 6], [6, 7], [7, 8],
  [5, 9], [9, 10], [10, 11], [11, 12],
  [9, 13], [13, 14], [14, 15], [15, 16],
  [13, 17], [17, 18], [18, 19], [19, 20],
  [0, 17],
];

interface Props {
  leftLandmarks: Landmark3D[];
  rightLandmarks: Landmark3D[];
  leftPinching?: boolean;
  rightPinching?: boolean;
  showSafeBox?: boolean;
  aspectRatio?: number;
  className?: string;
}

/**
 * High-contrast 2D overlay rendering 21 tracked landmarks per hand, bone vectors,
 * thumb-index pinch highlight, and safe calibration framing box.
 */
export function HandOverlayCanvas({
  leftLandmarks,
  rightLandmarks,
  leftPinching = false,
  rightPinching = false,
  showSafeBox = false,
  aspectRatio = 16 / 9,
  className = '',
}: Props) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const canvasWidth = 640;
  const canvasHeight = Math.max(240, Math.round(canvasWidth / Math.max(0.5, aspectRatio)));

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    if (showSafeBox) {
      ctx.save();
      ctx.strokeStyle = 'rgba(0, 229, 255, 0.35)';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([6, 6]);
      ctx.strokeRect(w * 0.08, h * 0.08, w * 0.84, h * 0.84);
      ctx.restore();
    }

    const drawHand = (lms: Landmark3D[], color: string, pinching: boolean, tag: string) => {
      if (!lms || lms.length !== 21) return;

      // Bones
      ctx.save();
      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      for (const [a, b] of HAND_CONNECTIONS) {
        const pa = lms[a];
        const pb = lms[b];
        ctx.beginPath();
        ctx.moveTo(pa.x * w, pa.y * h);
        ctx.lineTo(pb.x * w, pb.y * h);
        ctx.stroke();
      }

      // Thumb-Index pinch link
      const t = lms[4];
      const i = lms[8];
      ctx.strokeStyle = pinching ? '#10B981' : '#F59E0B';
      ctx.lineWidth = pinching ? 3.5 : 1.5;
      ctx.setLineDash(pinching ? [] : [4, 3]);
      ctx.beginPath();
      ctx.moveTo(t.x * w, t.y * h);
      ctx.lineTo(i.x * w, i.y * h);
      ctx.stroke();
      ctx.setLineDash([]);

      // Landmarks
      for (let idx = 0; idx < lms.length; idx++) {
        const p = lms[idx];
        const isTip = idx === 4 || idx === 8;
        ctx.beginPath();
        ctx.arc(p.x * w, p.y * h, isTip ? 5 : 2.6, 0, Math.PI * 2);
        ctx.fillStyle = isTip ? (pinching ? '#10B981' : '#FFFFFF') : color;
        ctx.fill();
      }

      // Label badge near wrist
      const wrist = lms[0];
      ctx.fillStyle = 'rgba(5, 8, 17, 0.8)';
      ctx.fillRect(wrist.x * w - 24, wrist.y * h + 8, 48, 18);
      ctx.fillStyle = color;
      ctx.font = '600 10px JetBrains Mono, monospace';
      ctx.textAlign = 'center';
      ctx.fillText(tag, wrist.x * w, wrist.y * h + 20);
      ctx.restore();
    };

    drawHand(leftLandmarks, '#00E5FF', leftPinching, 'LEFT');
    drawHand(rightLandmarks, '#14B8A6', rightPinching, 'RIGHT');
  }, [leftLandmarks, rightLandmarks, leftPinching, rightPinching, showSafeBox, canvasHeight]);

  return (
    <canvas
      ref={canvasRef}
      width={canvasWidth}
      height={canvasHeight}
      className={`pointer-events-none h-full w-full ${className}`}
    />
  );
}
