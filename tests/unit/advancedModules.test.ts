import { describe, expect, it } from 'vitest';
import type { HandInteractionSnapshot } from '@astra/vision-engine';
import {
  ForeignBodyExtractionEngine,
  NeedleManipulationEngine,
  SessionAssessmentRecorder,
} from '@astra/simulation-engine';

function makeHand(overrides: Partial<HandInteractionSnapshot> = {}): HandInteractionSnapshot {
  return {
    side: 'right',
    timestampMs: 0,
    state: 'IDLE',
    previousState: 'IDLE',
    cursorNdc: { x: 0, y: 0 },
    worldPosition: { x: 0, y: 0.08, z: 0 },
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

describe('ASTRA Advanced Training Modules (M6 Foreign Body & M7 Needle Manipulation)', () => {
  it('completes Module 6 (Foreign Body Extraction) and flags trauma corridor wall contacts', () => {
    const engine = new ForeignBodyExtractionEngine();
    const recorder = new SessionAssessmentRecorder({
      moduleId: 'trauma-foreign-body',
      mode: 'examination',
      weights: { accuracy: 0.25, timeEfficiency: 0.25, stability: 0.15, safety: 0.2, completion: 0.15 },
      targetTimeSeconds: 95,
      totalObjectives: 3,
    });
    recorder.start(0);

    const idleLeft = makeHand({ side: 'left', worldPosition: { x: -0.35, y: 0.16, z: 0 } });
    const init = engine.getState();

    // Intentional lateral scrape against recessed cavity rim should log a wall contact warning
    engine.step(
      idleLeft,
      makeHand({ worldPosition: { x: init.corridorCenter.x + init.corridorRadius * 0.9, y: 0.01, z: 0 } }),
      100,
      recorder
    );
    expect(engine.getState().wallContacts).toBe(1);

    // Extract all 3 fragments cleanly along vertical axis -> deposit into specimen basin
    let t = 900;
    for (const frag of init.fragments) {
      engine.step(
        idleLeft,
        makeHand({ state: 'GRABBING', heldObjectId: frag.id, worldPosition: frag.position }),
        (t += 200),
        recorder
      );
      // Lift cleanly above rim before moving laterally
      engine.step(
        idleLeft,
        makeHand({
          state: 'MANIPULATING',
          heldObjectId: frag.id,
          worldPosition: { x: init.corridorCenter.x, y: 0.12, z: init.corridorCenter.z },
        }),
        (t += 200),
        recorder
      );
      engine.step(
        idleLeft,
        makeHand({
          state: 'MANIPULATING',
          heldObjectId: frag.id,
          worldPosition: init.extractionTrayPos,
        }),
        (t += 200),
        recorder
      );
      engine.step(
        idleLeft,
        makeHand({
          state: 'RELEASING',
          heldObjectId: null,
          worldPosition: init.extractionTrayPos,
        }),
        (t += 200),
        recorder
      );
    }

    const finalState = engine.getState();
    expect(finalState.complete).toBe(true);
    expect(finalState.extractedCount).toBe(3);

    const report = recorder.finalize(t + 100);
    expect(report.passed).toBe(true);
    expect(report.metrics.unintendedContacts).toBe(1);
  });

  it('completes all 5 suture passes in Module 7 (Curved Needle Manipulation) with wrist-roll alignment', () => {
    const engine = new NeedleManipulationEngine();
    const recorder = new SessionAssessmentRecorder({
      moduleId: 'basic-needle-manipulation',
      mode: 'guided',
      weights: { accuracy: 0.35, timeEfficiency: 0.15, stability: 0.2, safety: 0.15, completion: 0.15 },
      targetTimeSeconds: 110,
      totalObjectives: 5,
    });
    recorder.start(0);

    const init = engine.getState();
    let t = 100;

    // Unarmed pass over Entry Ring 1 must NOT pierce
    engine.step(makeHand({ worldPosition: init.bites[0].entryPos, instrumentActionActive: false }), (t += 100), recorder);
    expect(engine.getState().bites[0].entryPierced).toBe(false);

    // Armed curved arc passes with deliberate wrist rotation across all 5 pairs
    for (const bite of init.bites) {
      engine.step(
        makeHand({ worldPosition: bite.entryPos, wristRollRad: -0.4, instrumentActionActive: true }),
        (t += 150),
        recorder
      );
      engine.step(
        makeHand({ worldPosition: bite.exitPos, wristRollRad: 0.55, instrumentActionActive: true }),
        (t += 200),
        recorder
      );
    }

    const st = engine.getState();
    expect(st.complete).toBe(true);
    expect(st.completedBites).toBe(5);
    const report = recorder.finalize(t + 100);
    expect(report.passed).toBe(true);
    expect(report.overallScore).toBeGreaterThan(85);
  });
});
