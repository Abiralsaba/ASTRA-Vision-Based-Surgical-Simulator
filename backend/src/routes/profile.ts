import { Router } from 'express';
import { z } from 'zod';
import type { RowDataPacket } from 'mysql2';
import { dbPool } from '../config/db';
import { requireAuth } from '../middleware/auth';

export const profileRouter = Router();

const calibrationSchema = z.object({
  version: z.number().int().positive(),
  calibratedAt: z.string(),
  sensitivity: z.number().min(0.4).max(2.5),
  depthSensitivity: z.number().min(0.4).max(2.5),
  filterAlgorithm: z.enum(['one_euro', 'ema', 'kalman']),
  workspaceBounds: z.object({
    xMin: z.number(),
    xMax: z.number(),
    yMin: z.number(),
    yMax: z.number(),
    zMin: z.number(),
    zMax: z.number(),
  }),
  hands: z.object({
    left: z.any(),
    right: z.any(),
  }),
});

profileRouter.get('/calibration', requireAuth, async (req, res, next) => {
  try {
    const [rows] = await dbPool.query<RowDataPacket[]>(
      `SELECT profile_json, updated_at FROM user_calibration_profiles WHERE user_id = ? LIMIT 1`,
      [req.auth!.userId]
    );
    if (rows.length === 0) {
      res.json({ calibration: null });
      return;
    }
    res.json({
      calibration: JSON.parse(rows[0].profile_json),
      updatedAt: rows[0].updated_at,
    });
  } catch (err) {
    next(err);
  }
});

profileRouter.put('/calibration', requireAuth, async (req, res, next) => {
  try {
    const parsed = calibrationSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid calibration profile payload' });
      return;
    }
    const cal = parsed.data;
    await dbPool.query(
      `INSERT INTO user_calibration_profiles (user_id, filter_algorithm, sensitivity, depth_sensitivity, profile_json)
       VALUES (?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         filter_algorithm = VALUES(filter_algorithm),
         sensitivity = VALUES(sensitivity),
         depth_sensitivity = VALUES(depth_sensitivity),
         profile_json = VALUES(profile_json),
         updated_at = CURRENT_TIMESTAMP`,
      [req.auth!.userId, cal.filterAlgorithm, cal.sensitivity, cal.depthSensitivity, JSON.stringify(cal)]
    );
    res.json({ saved: true });
  } catch (err) {
    next(err);
  }
});
