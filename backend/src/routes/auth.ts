import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import type { ResultSetHeader, RowDataPacket } from 'mysql2';
import { dbPool } from '../config/db';
import { requireAuth, signAuthToken } from '../middleware/auth';

export const authRouter = Router();

const registerSchema = z.object({
  email: z.string().email().max(190),
  password: z.string().min(8).max(128),
  fullName: z.string().min(2).max(120),
  role: z.enum(['student', 'instructor']).default('student'),
  institution: z.string().max(160).optional(),
  specialization: z.string().max(120).optional(),
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

authRouter.post('/register', async (req, res, next) => {
  try {
    const parsed = registerSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid registration details', details: parsed.error.flatten() });
      return;
    }
    const { email, password, fullName, role, institution, specialization } = parsed.data;
    const normalizedEmail = email.toLowerCase().trim();

    const [existing] = await dbPool.query<RowDataPacket[]>(
      'SELECT id FROM users WHERE email = ? LIMIT 1',
      [normalizedEmail]
    );
    if (existing.length > 0) {
      res.status(409).json({ error: 'An account with this email already exists' });
      return;
    }

    const [roleRows] = await dbPool.query<RowDataPacket[]>(
      'SELECT id FROM roles WHERE name = ? LIMIT 1',
      [role]
    );
    if (roleRows.length === 0) {
      res.status(500).json({ error: 'Database roles not seeded. Run npm run db:setup.' });
      return;
    }

    const hash = await bcrypt.hash(password, 10);
    const [insertRes] = await dbPool.query<ResultSetHeader>(
      `INSERT INTO users (role_id, email, password_hash, full_name, institution, specialization)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [roleRows[0].id, normalizedEmail, hash, fullName.trim(), institution ?? null, specialization ?? null]
    );

    const userId = Number(insertRes.insertId);
    const token = signAuthToken({ userId, email: normalizedEmail, role, fullName: fullName.trim() });

    res.status(201).json({
      token,
      user: {
        id: userId,
        email: normalizedEmail,
        fullName: fullName.trim(),
        role,
        institution: institution ?? null,
        specialization: specialization ?? null,
      },
    });
  } catch (err) {
    next(err);
  }
});

authRouter.post('/login', async (req, res, next) => {
  try {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid email or password format' });
      return;
    }

    const normalizedEmail = parsed.data.email.toLowerCase().trim();
    const [rows] = await dbPool.query<RowDataPacket[]>(
      `SELECT u.id, u.email, u.password_hash, u.full_name, u.institution, u.specialization, r.name AS role
       FROM users u JOIN roles r ON r.id = u.role_id
       WHERE u.email = ? LIMIT 1`,
      [normalizedEmail]
    );

    if (rows.length === 0) {
      res.status(401).json({ error: 'Invalid email or password' });
      return;
    }

    const row = rows[0];
    const ok = await bcrypt.compare(parsed.data.password, row.password_hash);
    if (!ok) {
      res.status(401).json({ error: 'Invalid email or password' });
      return;
    }

    const user = {
      id: Number(row.id),
      email: String(row.email),
      fullName: String(row.full_name),
      role: row.role as 'student' | 'instructor' | 'admin',
      institution: row.institution ?? null,
      specialization: row.specialization ?? null,
    };

    const token = signAuthToken({
      userId: user.id,
      email: user.email,
      role: user.role,
      fullName: user.fullName,
    });

    res.json({ token, user });
  } catch (err) {
    next(err);
  }
});

authRouter.get('/me', requireAuth, async (req, res, next) => {
  try {
    const [rows] = await dbPool.query<RowDataPacket[]>(
      `SELECT u.id, u.email, u.full_name, u.institution, u.specialization, r.name AS role
       FROM users u JOIN roles r ON r.id = u.role_id
       WHERE u.id = ? LIMIT 1`,
      [req.auth!.userId]
    );
    if (rows.length === 0) {
      res.status(404).json({ error: 'User not found' });
      return;
    }
    const r = rows[0];
    res.json({
      user: {
        id: Number(r.id),
        email: r.email,
        fullName: r.full_name,
        role: r.role,
        institution: r.institution,
        specialization: r.specialization,
      },
    });
  } catch (err) {
    next(err);
  }
});
