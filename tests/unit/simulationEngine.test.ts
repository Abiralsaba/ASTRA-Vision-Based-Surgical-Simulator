import { describe, expect, it } from 'vitest';
import type { HandInteractionSnapshot } from '@astra/vision-engine';
import {
  AnatomyLabEngine,
  DeformableTissueEngine,
  IncisionPrecisionEngine,
  InstrumentPickPlaceEngine,
  LaparoscopicPegTransferEngine,
  SessionAssessmentRecorder,
  SoftTissueXPBDMesh,
  computeFulcrumPose,
  createNeutralFulcrumJoints,
  solveFulcrumIK,
  verifyTrocarPivotError,
} from '@astra/simulation-engine';

function makeHand(overrides: Partial<HandInteractionSnapshot> = {}): HandInteractionSnapshot {
  return {
    side: 'right',
    timestampMs: 0,
    state: 'IDLE',
    previousState: 'IDLE',
    cursorNdc: { x: 0, y: 0 },
    worldPosition: { x: 0, y: 0.05, z: 0 },
    relativeDepth: 0,
    wristRollRad: 0,
    jawOpen: 0.85,
    pinchRatio: 0.72,
    gesture: 'none',
    instrumentActionActive: false,
    hoveredObjectId: null,
    heldObjectId: null,
    grabOffset: { x: 0, y: 0, z: 0 },
    confidence: 0.96,
    trackingLostMs: 0,
    isFrozen: false,
    landmarks: [],
    ...overrides,
  };
}

describe('ASTRA Simulation Engine — Physics, Modules M1–M5 & Deterministic Scoring', () => {
  it('guarantees zero trocar pivot drift (< 1e-6 m) across analytical IK poses', () => {
    const targets = [
      { x: -0.145, y: 0.026, z: -0.085 },
      { x: 0.0, y: 0.085, z: 0.0 },
      { x: 0.145, y: 0.026, z: 0.085 },
    ];
    for (const side of ['left', 'right'] as const) {
      for (const target of targets) {
        const joints = solveFulcrumIK(side, target, 0.25, 0.4);
        const pose = computeFulcrumPose(side, joints);
        expect(verifyTrocarPivotError(pose)).toBeLessThan(1e-6);
      }
    }
  });

  it('completes Module 1 (Instrument Pick & Place) accurately and records deterministic score', () => {
    const engine = new InstrumentPickPlaceEngine();
    const recorder = new SessionAssessmentRecorder({
      moduleId: 'basic-pick-place',
      mode: 'examination',
      weights: { accuracy: 0.3, timeEfficiency: 0.15, stability: 0.2, safety: 0.15, completion: 0.2 },
      targetTimeSeconds: 90,
      totalObjectives: 4,
    });
    recorder.start(0);

    const idleLeft = makeHand({ side: 'left', worldPosition: { x: -0.35, y: 0.15, z: 0 } });
    const initial = engine.getState();

    let now = 100;
    for (const item of initial.items) {
      const targetZone = initial.zones.find((z) => z.id === item.targetZoneId)!;
      // Grab
      engine.step(
        idleLeft,
        makeHand({ state: 'GRABBING', heldObjectId: item.id, worldPosition: item.position }),
        (now += 200),
        recorder
      );
      // Move to zone
      engine.step(
        idleLeft,
        makeHand({ state: 'MANIPULATING', heldObjectId: item.id, worldPosition: targetZone.position }),
        (now += 400),
        recorder
      );
      // Release into zone
      engine.step(
        idleLeft,
        makeHand({ state: 'RELEASING', heldObjectId: null, worldPosition: targetZone.position }),
        (now += 200),
        recorder
      );
    }

    const finalState = engine.getState();
    expect(finalState.complete).toBe(true);
    expect(finalState.completedCount).toBe(4);

    const report = recorder.finalize(now + 100);
    expect(report.passed).toBe(true);
    expect(report.overallScore).toBeGreaterThan(85);
    expect(report.metrics.droppedObjects).toBe(0);
  });

  it('executes Module 2 (Laparoscopic Peg Transfer) armed mid-air bimanual handoff', () => {
    const engine = new LaparoscopicPegTransferEngine();
    const initial = engine.getState();
    const ring1 = initial.rings[0];
    const targetPeg1 = initial.pegs.find((p) => p.side === 'target')!;
    const handoffPt = { x: 0.0, y: 0.095, z: 0.0 };
    for (const side of ['left', 'right'] as const) {
      const neutral = computeFulcrumPose(side, createNeutralFulcrumJoints(side));
      expect(Math.min(neutral.leftJawTip.y, neutral.rightJawTip.y)).toBeGreaterThan(ring1.position.y);
      expect(verifyTrocarPivotError(neutral)).toBeLessThan(1e-6);
    }

    const poseAt = (side: 'left' | 'right', pos: { x: number; y: number; z: number }, jawOpen: number) =>
      computeFulcrumPose(side, solveFulcrumIK(side, pos, 0, jawOpen));

    let t = 0;
    // 1. Left approaches ring 1 open, then edge-closes jaw
    engine.step(poseAt('left', ring1.position, 0.8), poseAt('right', handoffPt, 0.8), false, false, (t += 30));
    let st = engine.step(poseAt('left', ring1.position, 0.15), poseAt('right', handoffPt, 0.8), false, false, (t += 30));
    expect(st.rings[0].owner).toBe('left');

    // 2. Left lifts ring 1 to center handoff point
    st = engine.step(poseAt('left', handoffPt, 0.15), poseAt('right', handoffPt, 0.8), false, false, (t += 50));
    expect(st.rings[0].owner).toBe('left');

    // 3. Right edge-closes on ring 1 while left holds -> arms handoff
    st = engine.step(poseAt('left', handoffPt, 0.15), poseAt('right', handoffPt, 0.15), false, false, (t += 50));
    expect(st.rings[0].pendingReceiver).toBe('right');
    expect(st.rings[0].owner).toBe('left');

    // 4. Left opens (>= 0.62) -> atomic mid-air ownership transfer to right!
    st = engine.step(poseAt('left', handoffPt, 0.85), poseAt('right', handoffPt, 0.15), false, false, (t += 50));
    expect(st.rings[0].owner).toBe('right');
    expect(st.midAirHandoffs).toBe(1);

    // 5. Right transports ring 1 over target peg 1 and releases cleanly
    const aboveTarget = { x: targetPeg1.position.x, y: targetPeg1.position.y + 0.025, z: targetPeg1.position.z };
    engine.step(poseAt('left', { x: -0.12, y: 0.1, z: 0 }, 0.85), poseAt('right', aboveTarget, 0.15), false, false, (t += 50));
    st = engine.step(poseAt('left', { x: -0.12, y: 0.1, z: 0 }, 0.85), poseAt('right', aboveTarget, 0.85), false, false, (t += 50));
    expect(st.rings[0].transferred).toBe(true);
    expect(st.completedTransfers).toBe(1);
  });

  it('enforces deliberate scalpel activation and tracks path deviation in Module 3', () => {
    const engine = new IncisionPrecisionEngine();
    const initial = engine.getState();

    // Moving across checkpoints with blade DISARMED must NOT cut or advance checkpoints
    let st = engine.step(
      makeHand({ worldPosition: initial.checkpoints[0].position, instrumentActionActive: false }),
      100
    );
    expect(st.bladeEngaged).toBe(false);
    expect(st.completedCheckpoints).toBe(0);

    // Tracing all 10 checkpoints with blade ARMED completes with sub-1mm deviation
    let t = 200;
    for (const cp of initial.checkpoints) {
      st = engine.step(
        makeHand({ worldPosition: cp.position, instrumentActionActive: true }),
        (t += 120)
      );
    }
    expect(st.complete).toBe(true);
    expect(st.meanDeviationMm).toBeLessThan(1.0);
  });

  it('scores Module 4 (Anatomy Interaction Lab) multi-organ identification quiz accurately', () => {
    const engine = new AnatomyLabEngine('heart', true);
    const st0 = engine.getState();
    expect(st0.structures.length).toBeGreaterThanOrEqual(4);

    let st = st0;
    for (const s of st0.structures) {
      st = engine.selectStructure(s.id, 100);
    }
    expect(st.complete).toBe(true);
    expect(st.correctCount).toBe(st0.structures.length);
  });

  it('keeps Module 5 XPBD soft-tissue solver stable under rapid grasping and exposes deep targets', () => {
    const mesh = new SoftTissueXPBDMesh(16, 12, 0.68, 0.52);
    const engine = new DeformableTissueEngine(mesh);
    const target0 = engine.getState().targets[0];

    const idleLeft = makeHand({ side: 'left', isFrozen: true });
    let t = 0;

    // Grasp surface right above lesion-1 and lift smoothly upward
    for (let i = 0; i < 90; i++) {
      t += 16;
      const liftY = i < 10 ? 0.02 : 0.02 + Math.min(0.085, (i - 10) * 0.0025);
      engine.step(
        idleLeft,
        makeHand({
          side: 'right',
          worldPosition: { x: target0.position.x, y: liftY, z: target0.position.z },
          instrumentActionActive: true,
        }),
        1 / 60,
        t
      );
    }

    const st = engine.getState();
    // Verify zero NaNs across all vertex coordinates
    for (let i = 0; i < st.mesh.positions.length; i++) {
      expect(Number.isFinite(st.mesh.positions[i])).toBe(true);
    }
    expect(st.targets[0].completed).toBe(true);
    expect(st.peakStrainPct).toBeGreaterThan(0);
  });
});
