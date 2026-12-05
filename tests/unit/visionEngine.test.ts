import { describe, expect, it } from 'vitest';
import {
  CalibrationWizardEngine,
  DualHandVisionPipeline,
  benchmarkFilterAlgorithms,
  buildSyntheticHandDetection,
  createDefaultCalibrationProfile,
  extractHandFeatures,
  resolveHandednessPairs,
  type HoverCandidate,
} from '@astra/vision-engine';

describe('ASTRA Vision Engine — Synthetic Landmark Verification', () => {
  it('decouples palm center steering from thumb-index pinch closure', () => {
    const openDet = buildSyntheticHandDetection({ side: 'right', palmX: 0.65, palmY: 0.52, pinchRatio: 0.74 });
    const closedDet = buildSyntheticHandDetection({ side: 'right', palmX: 0.65, palmY: 0.52, pinchRatio: 0.14 });

    const openFeat = extractHandFeatures(openDet, 'right', 100);
    const closedFeat = extractHandFeatures(closedDet, 'right', 133);

    expect(openFeat).not.toBeNull();
    expect(closedFeat).not.toBeNull();
    expect(Math.abs(openFeat!.palmCenter.x - closedFeat!.palmCenter.x)).toBeLessThan(1e-4);
    expect(Math.abs(openFeat!.palmCenter.y - closedFeat!.palmCenter.y)).toBeLessThan(1e-4);
    expect(closedFeat!.normalizedPinchRatio).toBeLessThan(openFeat!.normalizedPinchRatio * 0.35);
  });

  it('mirror-swaps handedness accurately and rejects ambiguous duplicate labels', () => {
    const leftDet = buildSyntheticHandDetection({ side: 'left', palmX: 0.3, palmY: 0.5 }, true);
    const rightDet = buildSyntheticHandDetection({ side: 'right', palmX: 0.7, palmY: 0.5 }, true);
    const resolved = resolveHandednessPairs([leftDet, rightDet], true);
    expect(resolved.left).toBeDefined();
    expect(resolved.right).toBeDefined();

    // Two detections reporting the exact same side must be rejected rather than guessed
    const dup = resolveHandednessPairs([rightDet, { ...rightDet }], true);
    expect(dup.right).toBeUndefined();
  });

  it('benchmarks One Euro vs EMA vs Kalman and suppresses stationary jitter', () => {
    const n = 180;
    const truth: number[] = [];
    const noisy: number[] = [];
    for (let i = 0; i < n; i++) {
      const target = i < 90 ? 0.2 : 0.75;
      const noise = Math.sin(i * 19.3) * 0.028 + Math.cos(i * 41.7) * 0.015;
      truth.push(target);
      noisy.push(target + noise);
    }

    const results = benchmarkFilterAlgorithms(noisy, truth, 1 / 60);
    expect(results).toHaveLength(3);
    const oneEuro = results.find((r) => r.algorithm === 'one_euro')!;
    expect(oneEuro.stationaryJitterStd).toBeLessThan(0.012);
    expect(oneEuro.rmse).toBeLessThan(0.08);
  });

  it('executes full 8-state grab lifecycle with hysteresis, strict ownership, and occlusion freeze', () => {
    const cal = createDefaultCalibrationProfile(1.0, 'one_euro');
    const pipeline = new DualHandVisionPipeline({ calibration: cal, mirrored: true });
    pipeline.setInstrument('right', 'scalpel');

    const objA: HoverCandidate = {
      id: 'inst-scalpel',
      position: { x: 0.14, y: 0.05, z: 0 },
      distance: 0.02,
      priority: 10,
      selectable: true,
    };
    const objB: HoverCandidate = {
      id: 'inst-forceps',
      position: { x: 0.16, y: 0.05, z: 0 },
      distance: 0.01,
      priority: 20, // Higher priority nearby object must NEVER steal ownership mid-grab!
      selectable: true,
    };

    let t = 1000;
    const step = (pinchRatio: number | null, palmX = 0.68, candidates = [objA]) => {
      t += 30;
      const dets =
        pinchRatio === null
          ? []
          : [buildSyntheticHandDetection({ side: 'right', palmX, palmY: 0.56, pinchRatio })];
      return pipeline.processFrame(dets, { left: [], right: candidates }, t, 4, 'synthetic').right;
    };

    // 1. IDLE -> HOVERING
    let snap = step(0.72, 0.68, [objA]);
    expect(snap.state).toBe('HOVERING');
    expect(snap.hoveredObjectId).toBe('inst-scalpel');

    // 2. Brief accidental pinch (1 frame = 30ms < 60ms confirm) does NOT lock grab
    snap = step(0.14, 0.68, [objA]);
    expect(snap.state).toBe('GRAB_CANDIDATE');
    expect(snap.heldObjectId).toBeNull();

    // Opening immediately aborts candidate cleanly
    snap = step(0.72, 0.68, [objA]);
    expect(snap.state).toBe('HOVERING');

    // 3. Sustained pinch >= 60ms confirms GRABBING -> HOLDING
    step(0.14, 0.68, [objA]);
    step(0.14, 0.68, [objA]);
    snap = step(0.14, 0.68, [objA]);
    expect(['GRABBING', 'HOLDING', 'MANIPULATING']).toContain(snap.state);
    expect(snap.heldObjectId).toBe('inst-scalpel');

    // 4. Mid-grab hover over higher-priority object B MUST NOT steal ownership
    snap = step(0.14, 0.74, [objB, objA]);
    expect(snap.heldObjectId).toBe('inst-scalpel');
    expect(['HOLDING', 'MANIPULATING']).toContain(snap.state);
    expect(snap.instrumentActionActive).toBe(true);

    // 5. Hysteresis zone (between activate 0.317 and release 0.507) MUST hold without dropping!
    snap = step(0.42, 0.74, [objB, objA]);
    expect(snap.heldObjectId).toBe('inst-scalpel');

    // 6. Occlusion > 180ms transitions to TRACKING_LOST, freezes tool, disarms scalpel, preserves ownership
    for (let i = 0; i < 8; i++) {
      snap = step(null, 0.74, [objA]);
    }
    expect(snap.state).toBe('TRACKING_LOST');
    expect(snap.isFrozen).toBe(true);
    expect(snap.instrumentActionActive).toBe(false);
    expect(snap.heldObjectId).toBe('inst-scalpel');

    // 7. Reacquisition restores HOLDING safely
    for (let i = 0; i < 6; i++) {
      snap = step(0.14, 0.74, [objA]);
    }
    expect(snap.isFrozen).toBe(false);
    expect(snap.heldObjectId).toBe('inst-scalpel');

    // 8. Intentional sustained open release clears ownership
    step(0.74, 0.74, []);
    step(0.74, 0.74, []);
    snap = step(0.74, 0.74, []);
    expect(snap.heldObjectId).toBeNull();
    expect(['RELEASING', 'IDLE']).toContain(snap.state);
  });

  it('calibrates user-specific neutral pose and pinch hysteresis thresholds via median capture', () => {
    const wizard = new CalibrationWizardEngine(300);
    wizard.setCameraStatus(true, 0.92);

    let t = 0;
    // Neutral open pose hold
    for (let i = 0; i < 15; i++) {
      t += 30;
      const l = extractHandFeatures(
        buildSyntheticHandDetection({ side: 'left', palmX: 0.31, palmY: 0.54, scale: 0.16, pinchRatio: 0.76 }),
        'left',
        t
      );
      const r = extractHandFeatures(
        buildSyntheticHandDetection({ side: 'right', palmX: 0.69, palmY: 0.54, scale: 0.16, pinchRatio: 0.78 }),
        'right',
        t
      );
      wizard.update(l, r, t, true);
    }

    // Closed pinch pose hold
    let state = wizard.update(null, null, t, true);
    for (let i = 0; i < 15; i++) {
      t += 30;
      const l = extractHandFeatures(
        buildSyntheticHandDetection({ side: 'left', palmX: 0.31, palmY: 0.54, scale: 0.16, pinchRatio: 0.14 }),
        'left',
        t
      );
      const r = extractHandFeatures(
        buildSyntheticHandDetection({ side: 'right', palmX: 0.69, palmY: 0.54, scale: 0.16, pinchRatio: 0.15 }),
        'right',
        t
      );
      state = wizard.update(l, r, t, true);
    }

    expect(state.step).toBe('SENSITIVITY_CHECK');
    const profile = wizard.completeSensitivityStep();
    expect(profile.hands.right.pinchActivateThreshold).toBeLessThan(profile.hands.right.pinchReleaseThreshold);
    expect(profile.hands.left.neutralScale).toBeGreaterThan(0.12);
  });

  it('tolerates brief 1-frame webcam glitches during calibration hold without wiping progress', () => {
    const wizard = new CalibrationWizardEngine(300);
    wizard.setCameraStatus(true, 0.9);

    let t = 0;
    for (let i = 0; i < 5; i++) {
      t += 30;
      const r = extractHandFeatures(
        buildSyntheticHandDetection({ side: 'right', palmX: 0.65, palmY: 0.55, scale: 0.22, pinchRatio: 0.72 }),
        'right',
        t
      );
      wizard.update(null, r, t, false);
    }

    // Inject a 60ms empty-frame glitch (< 380ms grace)
    t += 60;
    const glitchState = wizard.update(null, null, t, false);
    expect(glitchState.progress).toBeGreaterThan(0.2);

    // Resume steady hold and verify smooth transition to PINCH_POSE
    let st = glitchState;
    for (let i = 0; i < 10; i++) {
      t += 30;
      const r = extractHandFeatures(
        buildSyntheticHandDetection({ side: 'right', palmX: 0.65, palmY: 0.55, scale: 0.22, pinchRatio: 0.72 }),
        'right',
        t
      );
      st = wizard.update(null, r, t, false);
    }
    expect(st.step).toBe('PINCH_POSE');
  });
});
