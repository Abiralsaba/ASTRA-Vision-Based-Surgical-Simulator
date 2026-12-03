import { Router } from 'express';
import { z } from 'zod';
import type { ResultSetHeader, RowDataPacket } from 'mysql2';
import { OPERATION_MODULES } from '@astra/simulation-engine';
import { dbPool } from '../config/db';
import { requireAuth, requireRole } from '../middleware/auth';

export const dashboardRouter = Router();

dashboardRouter.get('/student', requireAuth, async (req, res, next) => {
  try {
    const userId = req.auth!.userId;
    const [[userRow]] = await dbPool.query<RowDataPacket[]>(
      `SELECT u.id, u.email, u.full_name, u.institution, u.specialization, r.name AS role
       FROM users u JOIN roles r ON r.id = u.role_id WHERE u.id = ? LIMIT 1`,
      [userId]
    );

    const [progressRows] = await dbPool.query<RowDataPacket[]>(
      `SELECT module_id, attempts, best_score, average_score, completed, last_attempt_at
       FROM student_progress WHERE user_id = ?`,
      [userId]
    );

    const [sessionRows] = await dbPool.query<RowDataPacket[]>(
      `SELECT ts.id, ts.module_id, ts.mode, ts.overall_score, ts.grade, ts.passed, ts.completed_at,
              pm.completion_time_ms, pm.target_accuracy_pct, pm.hand_stability_pct
       FROM training_sessions ts
       JOIN performance_metrics pm ON pm.session_id = ts.id
       WHERE ts.user_id = ?
       ORDER BY ts.completed_at DESC
       LIMIT 20`,
      [userId]
    );

    const [achRows] = await dbPool.query<RowDataPacket[]>(
      `SELECT a.code, a.title, a.description, ua.earned_at
       FROM achievements a
       LEFT JOIN user_achievements ua ON ua.achievement_code = a.code AND ua.user_id = ?
       ORDER BY ua.earned_at DESC, a.code ASC`,
      [userId]
    );

    const [assignRows] = await dbPool.query<RowDataPacket[]>(
      `SELECT ia.id, ia.module_id, ia.target_score, ia.due_date, ia.status, ia.notes, u.full_name AS instructor_name
       FROM instructor_assignments ia
       JOIN users u ON u.id = ia.instructor_id
       WHERE ia.student_id = ?
       ORDER BY ia.created_at DESC`,
      [userId]
    );

    const totalPlayableModules = OPERATION_MODULES.filter((m) => m.status === 'available').length;
    const uniqueModulesCompleted = progressRows.filter((p) => Boolean(p.completed)).length;
    const avgScore =
      sessionRows.length > 0
        ? Math.round(
            (sessionRows.reduce((s, r) => s + Number(r.overall_score), 0) / sessionRows.length) * 10
          ) / 10
        : 0;
    const totalMs = sessionRows.reduce((s, r) => s + Number(r.completion_time_ms), 0);

    res.json({
      user: {
        id: Number(userRow.id),
        email: userRow.email,
        fullName: userRow.full_name,
        role: userRow.role,
        institution: userRow.institution,
        specialization: userRow.specialization,
      },
      stats: {
        completedSessions: sessionRows.length,
        uniqueModulesCompleted,
        totalPlayableModules,
        averageScore: avgScore,
        totalTrainingMinutes: Math.max(sessionRows.length > 0 ? 1 : 0, Math.round(totalMs / 60000)),
        currentStreak: sessionRows.length > 0 ? 1 : 0,
      },
      progressByModule: progressRows.map((p) => ({
        moduleId: p.module_id,
        attempts: Number(p.attempts),
        bestScore: Number(p.best_score),
        averageScore: Number(p.average_score),
        completed: Boolean(p.completed),
        lastAttemptAt: p.last_attempt_at,
      })),
      recentSessions: sessionRows.map((s) => ({
        id: Number(s.id),
        moduleId: s.module_id,
        mode: s.mode,
        overallScore: Number(s.overall_score),
        grade: s.grade,
        passed: Boolean(s.passed),
        completionTimeMs: Number(s.completion_time_ms),
        targetAccuracyPct: Number(s.target_accuracy_pct),
        handStabilityPct: Number(s.hand_stability_pct),
        completedAt: s.completed_at,
      })),
      achievements: achRows.map((a) => ({
        code: a.code,
        title: a.title,
        description: a.description,
        earnedAt: a.earned_at ?? null,
      })),
      assignments: assignRows.map((a) => ({
        id: Number(a.id),
        moduleId: a.module_id,
        instructorName: a.instructor_name,
        dueDate: a.due_date ?? null,
        targetScore: Number(a.target_score),
        status: a.status,
        notes: a.notes ?? null,
      })),
    });
  } catch (err) {
    next(err);
  }
});

dashboardRouter.get(
  '/instructor',
  requireAuth,
  requireRole('instructor', 'admin'),
  async (_req, res, next) => {
    try {
      const [students] = await dbPool.query<RowDataPacket[]>(
        `SELECT u.id, u.full_name, u.email, u.institution,
                COUNT(ts.id) AS sessions_count,
                COALESCE(AVG(ts.overall_score), 0) AS avg_score,
                COALESCE(MAX(ts.overall_score), 0) AS best_score,
                (SELECT COUNT(*) FROM student_progress sp WHERE sp.user_id = u.id AND sp.completed = 1) AS completed_modules,
                MAX(ts.completed_at) AS last_active_at
         FROM users u
         JOIN roles r ON r.id = u.role_id
         LEFT JOIN training_sessions ts ON ts.user_id = u.id
         WHERE r.name = 'student'
         GROUP BY u.id
         ORDER BY avg_score DESC, u.full_name ASC`
      );

      const [recentSessions] = await dbPool.query<RowDataPacket[]>(
        `SELECT ts.id, ts.module_id, ts.mode, ts.overall_score, ts.grade, ts.passed, ts.completed_at,
                pm.completion_time_ms, pm.target_accuracy_pct, pm.hand_stability_pct,
                u.full_name AS student_name, u.email AS student_email
         FROM training_sessions ts
         JOIN performance_metrics pm ON pm.session_id = ts.id
         JOIN users u ON u.id = ts.user_id
         ORDER BY ts.completed_at DESC
         LIMIT 25`
      );

      const [assignments] = await dbPool.query<RowDataPacket[]>(
        `SELECT ia.id, ia.student_id, u.full_name AS student_name, ia.module_id, ia.target_score, ia.due_date, ia.status, ia.notes
         FROM instructor_assignments ia
         JOIN users u ON u.id = ia.student_id
         ORDER BY ia.created_at DESC
         LIMIT 30`
      );

      const [criteria] = await dbPool.query<RowDataPacket[]>(
        `SELECT module_id, weight_accuracy, weight_time, weight_stability, weight_safety, weight_completion, passing_score
         FROM assessment_criteria`
      );

      res.json({
        students: students.map((s) => ({
          id: Number(s.id),
          fullName: s.full_name,
          email: s.email,
          institution: s.institution ?? null,
          sessionsCount: Number(s.sessions_count),
          averageScore: Math.round(Number(s.avg_score) * 10) / 10,
          bestScore: Math.round(Number(s.best_score) * 10) / 10,
          completedModules: Number(s.completed_modules),
          lastActiveAt: s.last_active_at ?? null,
        })),
        recentSessions: recentSessions.map((r) => ({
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
          studentName: r.student_name,
          studentEmail: r.student_email,
        })),
        assignments: assignments.map((a) => ({
          id: Number(a.id),
          studentId: Number(a.student_id),
          studentName: a.student_name,
          moduleId: a.module_id,
          targetScore: Number(a.target_score),
          dueDate: a.due_date ?? null,
          status: a.status,
          notes: a.notes ?? null,
        })),
        criteria: criteria.map((c) => ({
          moduleId: c.module_id,
          passingScore: Number(c.passing_score),
          weights: {
            accuracy: Number(c.weight_accuracy),
            timeEfficiency: Number(c.weight_time),
            stability: Number(c.weight_stability),
            safety: Number(c.weight_safety),
            completion: Number(c.weight_completion),
          },
        })),
      });
    } catch (err) {
      next(err);
    }
  }
);

const assignmentSchema = z.object({
  studentId: z.number().int().positive(),
  moduleId: z.string().min(1).max(64),
  targetScore: z.number().min(50).max(100).default(75),
  dueDate: z.string().optional(),
  notes: z.string().max(320).optional(),
});

dashboardRouter.post(
  '/instructor/assignments',
  requireAuth,
  requireRole('instructor', 'admin'),
  async (req, res, next) => {
    try {
      const parsed = assignmentSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Invalid assignment parameters' });
        return;
      }
      const { studentId, moduleId, targetScore, dueDate, notes } = parsed.data;
      const [result] = await dbPool.query<ResultSetHeader>(
        `INSERT INTO instructor_assignments (instructor_id, student_id, module_id, target_score, due_date, notes)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [req.auth!.userId, studentId, moduleId, targetScore, dueDate ?? null, notes ?? null]
      );
      res.status(201).json({ id: Number(result.insertId) });
    } catch (err) {
      next(err);
    }
  }
);

const criteriaSchema = z.object({
  passingScore: z.number().min(50).max(100),
  weights: z.object({
    accuracy: z.number().min(0).max(1),
    timeEfficiency: z.number().min(0).max(1),
    stability: z.number().min(0).max(1),
    safety: z.number().min(0).max(1),
    completion: z.number().min(0).max(1),
  }),
});

dashboardRouter.put(
  '/instructor/criteria/:moduleId',
  requireAuth,
  requireRole('instructor', 'admin'),
  async (req, res, next) => {
    try {
      const parsed = criteriaSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Invalid assessment criteria weights' });
        return;
      }
      const { passingScore, weights } = parsed.data;
      await dbPool.query(
        `UPDATE assessment_criteria
         SET weight_accuracy = ?, weight_time = ?, weight_stability = ?, weight_safety = ?, weight_completion = ?, passing_score = ?, updated_by = ?
         WHERE module_id = ?`,
        [
          weights.accuracy,
          weights.timeEfficiency,
          weights.stability,
          weights.safety,
          weights.completion,
          passingScore,
          req.auth!.userId,
          req.params.moduleId,
        ]
      );
      res.json({ updated: true });
    } catch (err) {
      next(err);
    }
  }
);

function csvCell(val: unknown): string {
  const s = String(val ?? '');
  if (s.includes(',') || s.includes('"') || s.includes('\n')) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

/**
 * GET /api/v1/dashboard/instructor/export.csv
 * Exports cohort training telemetry as RFC-4180 CSV (RBAC instructor/admin only).
 */
dashboardRouter.get(
  '/instructor/export.csv',
  requireAuth,
  requireRole('instructor', 'admin'),
  async (_req, res, next) => {
    try {
      const [rows] = await dbPool.query<RowDataPacket[]>(
        `SELECT ts.id AS session_id, u.full_name, u.email, ts.module_id, ts.mode,
                ts.overall_score, ts.grade, ts.passed, pm.completion_time_ms,
                pm.target_accuracy_pct, pm.hand_stability_pct, pm.dropped_objects,
                pm.instrument_collisions, pm.unintended_contacts, ts.completed_at
         FROM training_sessions ts
         JOIN performance_metrics pm ON pm.session_id = ts.id
         JOIN users u ON u.id = ts.user_id
         ORDER BY ts.completed_at DESC
         LIMIT 500`
      );

      const header = [
        'session_id',
        'student_name',
        'student_email',
        'module_id',
        'mode',
        'overall_score',
        'grade',
        'passed',
        'completion_time_sec',
        'target_accuracy_pct',
        'hand_stability_pct',
        'dropped_objects',
        'collisions',
        'unintended_contacts',
        'completed_at',
      ].join(',');

      const lines = rows.map((r) =>
        [
          r.session_id,
          r.full_name,
          r.email,
          r.module_id,
          r.mode,
          r.overall_score,
          r.grade,
          r.passed ? 'true' : 'false',
          (Number(r.completion_time_ms) / 1000).toFixed(2),
          r.target_accuracy_pct,
          r.hand_stability_pct,
          r.dropped_objects,
          r.instrument_collisions,
          r.unintended_contacts,
          new Date(r.completed_at).toISOString(),
        ]
          .map(csvCell)
          .join(',')
      );

      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="astra-cohort-report.csv"');
      res.send([header, ...lines].join('\n'));
    } catch (err) {
      next(err);
    }
  }
);
