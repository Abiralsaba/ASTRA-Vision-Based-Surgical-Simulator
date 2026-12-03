import { Router } from 'express';
import type { RowDataPacket } from 'mysql2';
import { dbPool } from '../config/db';

export const leaderboardRouter = Router();

/**
 * GET /api/v1/leaderboard?moduleId=basic-pick-place
 * Returns top verified trainee records from MySQL student_progress.
 */
leaderboardRouter.get('/', async (req, res, next) => {
  try {
    const moduleId = typeof req.query.moduleId === 'string' && req.query.moduleId.trim()
      ? req.query.moduleId.trim()
      : null;

    if (moduleId) {
      const [rows] = await dbPool.query<RowDataPacket[]>(
        `SELECT u.id AS user_id, u.full_name, u.institution,
                sp.module_id, sp.best_score, sp.average_score, sp.attempts, sp.last_attempt_at
         FROM student_progress sp
         JOIN users u ON u.id = sp.user_id
         WHERE sp.module_id = ?
         ORDER BY sp.best_score DESC, sp.average_score DESC
         LIMIT 15`,
        [moduleId]
      );
      res.json({
        moduleId,
        entries: rows.map((r, idx) => ({
          rank: idx + 1,
          userId: Number(r.user_id),
          fullName: r.full_name,
          institution: r.institution ?? 'ASTRA Academy',
          moduleId: r.module_id,
          bestScore: Number(r.best_score),
          averageScore: Math.round(Number(r.average_score) * 10) / 10,
          attempts: Number(r.attempts),
          lastAttemptAt: r.last_attempt_at,
        })),
      });
      return;
    }

    const [rows] = await dbPool.query<RowDataPacket[]>(
      `SELECT u.id AS user_id, u.full_name, u.institution,
              COUNT(DISTINCT sp.module_id) AS modules_attempted,
              SUM(sp.completed) AS modules_passed,
              ROUND(AVG(sp.best_score), 1) AS avg_best_score,
              SUM(sp.attempts) AS total_attempts
       FROM student_progress sp
       JOIN users u ON u.id = sp.user_id
       GROUP BY u.id
       ORDER BY modules_passed DESC, avg_best_score DESC
       LIMIT 15`
    );

    res.json({
      moduleId: 'overall',
      entries: rows.map((r, idx) => ({
        rank: idx + 1,
        userId: Number(r.user_id),
        fullName: r.full_name,
        institution: r.institution ?? 'ASTRA Academy',
        modulesAttempted: Number(r.modules_attempted),
        modulesPassed: Number(r.modules_passed),
        bestScore: Number(r.avg_best_score),
        attempts: Number(r.total_attempts),
      })),
    });
  } catch (err) {
    next(err);
  }
});
