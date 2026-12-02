import { Router } from 'express';
import { z } from 'zod';
import type { ResultSetHeader, RowDataPacket } from 'mysql2';
import { dbPool } from '../config/db';
import { requireAuth } from '../middleware/auth';

export const sessionsRouter = Router();

const saveSessionSchema = z.object({
  moduleId: z.string().min(1).max(64),
  mode: z.enum(['guided', 'practice', 'examination']),
  overallScore: z.number().min(0).max(100),
  grade: z.string().min(1).max(4),
  passed: z.boolean(),
  subScores: z.object({
    accuracy: z.number(),
    timeEfficiency: z.number(),
    stability: z.number(),
    safety: z.number(),
    completion: z.number(),
  }),
  metrics: z.object({
    completionTimeMs: z.number().min(0),
    targetAccuracyPct: z.number().min(0).max(100),
    instrumentCollisions: z.number().int().min(0),
    unintendedContacts: z.number().int().min(0),
    droppedObjects: z.number().int().min(0),
    meanPathDeviationMm: z.number().min(0),
    maxPathDeviationMm: z.number().min(0),
    movementSmoothnessPct: z.number().min(0).max(100),
    handStabilityPct: z.number().min(0).max(100),
    gestureErrors: z.number().int().min(0),
    economyOfMotionPct: z.number().min(0).max(100),
    taskCompletionRatePct: z.number().min(0).max(100),
    totalPathLengthM: z.number().min(0),
    optimalPathLengthM: z.number().min(0),
  }),
  events: z
    .array(
      z.object({
        timestampMs: z.number(),
        type: z.string(),
        severity: z.enum(['info', 'warning', 'error', 'success']),
        hand: z.enum(['left', 'right']).optional(),
        targetId: z.string().optional(),
        message: z.string().max(280),
      })
    )
    .max(2048)
    .default([]),
  replay: z.array(z.any()).max(1200).default([]),
  feedback: z.array(z.string()).default([]),
  weights: z.any().optional(),
  disclaimer: z.string().optional(),
});

sessionsRouter.post('/', requireAuth, async (req, res, next) => {
  const parsed = saveSessionSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid session telemetry payload', details: parsed.error.flatten() });
    return;
  }

  const data = parsed.data;
  const userId = req.auth!.userId;
  const conn = await dbPool.getConnection();

  try {
    await conn.beginTransaction();

    const [sessRes] = await conn.query<ResultSetHeader>(
      `INSERT INTO training_sessions
       (user_id, module_id, mode, overall_score, grade, passed, sub_scores_json, feedback_json, replay_json)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        userId,
        data.moduleId,
        data.mode,
        data.overallScore,
        data.grade,
        data.passed ? 1 : 0,
        JSON.stringify(data.subScores),
        JSON.stringify(data.feedback),
        JSON.stringify(data.replay),
      ]
    );
    const sessionId = Number(sessRes.insertId);

    const m = data.metrics;
    await conn.query(
      `INSERT INTO performance_metrics
       (session_id, completion_time_ms, target_accuracy_pct, instrument_collisions, unintended_contacts, dropped_objects, mean_path_deviation_mm, max_path_deviation_mm, movement_smoothness_pct, hand_stability_pct, gesture_errors, economy_of_motion_pct, task_completion_rate_pct, total_path_length_m, optimal_path_length_m)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        sessionId,
        Math.round(m.completionTimeMs),
        m.targetAccuracyPct,
        m.instrumentCollisions,
        m.unintendedContacts,
        m.droppedObjects,
        m.meanPathDeviationMm,
        m.maxPathDeviationMm,
        m.movementSmoothnessPct,
        m.handStabilityPct,
        m.gestureErrors,
        m.economyOfMotionPct,
        m.taskCompletionRatePct,
        m.totalPathLengthM,
        m.optimalPathLengthM,
      ]
    );

    // Insert capped significant events
    for (const ev of data.events.slice(0, 250)) {
      await conn.query(
        `INSERT INTO session_events (session_id, timestamp_ms, event_type, severity, hand, target_id, message)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [sessionId, Math.round(ev.timestampMs), ev.type, ev.severity, ev.hand ?? null, ev.targetId ?? null, ev.message]
      );
    }

    // Upsert student_progress aggregate
    await conn.query(
      `INSERT INTO student_progress (user_id, module_id, attempts, best_score, average_score, completed, last_attempt_at)
       VALUES (?, ?, 1, ?, ?, ?, CURRENT_TIMESTAMP)
       ON DUPLICATE KEY UPDATE
         average_score = ((average_score * attempts) + VALUES(best_score)) / (attempts + 1),
         attempts = attempts + 1,
         best_score = GREATEST(best_score, VALUES(best_score)),
         completed = GREATEST(completed, VALUES(completed)),
         last_attempt_at = CURRENT_TIMESTAMP`,
      [userId, data.moduleId, data.overallScore, data.overallScore, data.passed ? 1 : 0]
    );

    // Award deterministic achievements
    await conn.query(
      `INSERT IGNORE INTO user_achievements (user_id, achievement_code) VALUES (?, 'FIRST_SESSION')`,
      [userId]
    );
    if (data.overallScore >= 90) {
      await conn.query(
        `INSERT IGNORE INTO user_achievements (user_id, achievement_code) VALUES (?, 'PRECISION_90')`,
        [userId]
      );
    }
    if (data.passed && data.moduleId === 'lap-peg-transfer') {
      await conn.query(
        `INSERT IGNORE INTO user_achievements (user_id, achievement_code) VALUES (?, 'BIMANUAL_PRO')`,
        [userId]
      );
    }
    if (data.passed && data.moduleId === 'neuro-deformable-tissue') {
      await conn.query(
        `INSERT IGNORE INTO user_achievements (user_id, achievement_code) VALUES (?, 'DEFORMABLE_PIONEER')`,
        [userId]
      );
    }
    if (
      data.passed &&
      m.droppedObjects === 0 &&
      m.instrumentCollisions === 0 &&
      m.unintendedContacts === 0
    ) {
      await conn.query(
        `INSERT IGNORE INTO user_achievements (user_id, achievement_code) VALUES (?, 'SAFE_HANDS')`,
        [userId]
      );
    }

    // Mark any matching instructor assignment complete when target score met
    await conn.query(
      `UPDATE instructor_assignments
       SET status = 'completed'
       WHERE student_id = ? AND module_id = ? AND status = 'assigned' AND ? >= target_score`,
      [userId, data.moduleId, data.overallScore]
    );

    await conn.commit();
    res.status(201).json({ sessionId, saved: true });
  } catch (err) {
    await conn.rollback();
    next(err);
  } finally {
    conn.release();
  }
});

sessionsRouter.get('/:id', requireAuth, async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Invalid session id' });
      return;
    }

    const [rows] = await dbPool.query<RowDataPacket[]>(
      `SELECT ts.*, pm.*
       FROM training_sessions ts
       JOIN performance_metrics pm ON pm.session_id = ts.id
       WHERE ts.id = ? LIMIT 1`,
      [id]
    );
    if (rows.length === 0) {
      res.status(404).json({ error: 'Session not found' });
      return;
    }
    const r = rows[0];
    const isOwner = Number(r.user_id) === req.auth!.userId;
    const isPrivileged = req.auth!.role === 'instructor' || req.auth!.role === 'admin';
    if (!isOwner && !isPrivileged) {
      res.status(403).json({ error: 'Access denied to another student session' });
      return;
    }

    const [events] = await dbPool.query<RowDataPacket[]>(
      `SELECT timestamp_ms AS timestampMs, event_type AS type, severity, hand, target_id AS targetId, message
       FROM session_events WHERE session_id = ? ORDER BY timestamp_ms ASC`,
      [id]
    );

    const report = {
      moduleId: r.module_id,
      mode: r.mode,
      overallScore: Number(r.overall_score),
      grade: r.grade,
      passed: Boolean(r.passed),
      subScores: JSON.parse(r.sub_scores_json),
      weights: { accuracy: 0.3, timeEfficiency: 0.15, stability: 0.2, safety: 0.15, completion: 0.2 },
      metrics: {
        completionTimeMs: Number(r.completion_time_ms),
        targetAccuracyPct: Number(r.target_accuracy_pct),
        instrumentCollisions: Number(r.instrument_collisions),
        unintendedContacts: Number(r.unintended_contacts),
        droppedObjects: Number(r.dropped_objects),
        meanPathDeviationMm: Number(r.mean_path_deviation_mm),
        maxPathDeviationMm: Number(r.max_path_deviation_mm),
        movementSmoothnessPct: Number(r.movement_smoothness_pct),
        handStabilityPct: Number(r.hand_stability_pct),
        gestureErrors: Number(r.gesture_errors),
        economyOfMotionPct: Number(r.economy_of_motion_pct),
        taskCompletionRatePct: Number(r.task_completion_rate_pct),
        totalPathLengthM: Number(r.total_path_length_m),
        optimalPathLengthM: Number(r.optimal_path_length_m),
      },
      events,
      replay: JSON.parse(r.replay_json),
      feedback: JSON.parse(r.feedback_json),
      disclaimer:
        'Educational telemetry score derived deterministically from recorded virtual session metrics. Not a clinical competency certification.',
    };

    res.json({
      session: {
        id: Number(r.id),
        moduleId: r.module_id,
        mode: r.mode,
        overallScore: Number(r.overall_score),
        grade: r.grade,
        passed: Boolean(r.passed),
        completionTimeMs: Number(r.completion_time_ms),
        targetAccuracyPct: Number(r.target_accuracy_pct),
        handStabilityPct: Number(r.hand_stability_pct),
        completedAt: r.completed_at,
        report,
      },
    });
  } catch (err) {
    next(err);
  }
});
