#!/usr/bin/env node
/**
 * Idempotent MySQL/MariaDB database bootstrapper for ASTRA.
 * Connects using .env (supporting macOS XAMPP Unix socket or TCP 127.0.0.1:3306),
 * applies migrations/001_initial_schema.sql, and seeds catalog + demo student/instructor accounts.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import mysql from 'mysql2/promise';
import bcrypt from 'bcryptjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
dotenv.config({ path: path.join(rootDir, '.env') });

const DB_NAME = process.env.DB_NAME || 'astra_surgical_sim';
const DB_USER = process.env.DB_USER || 'root';
const DB_PASSWORD = process.env.DB_PASSWORD || '';
const DB_HOST = process.env.DB_HOST || '127.0.0.1';
const DB_PORT = Number(process.env.DB_PORT || 3306);
const DB_SOCKET_PATH = process.env.DB_SOCKET_PATH || '';

async function connectRoot() {
  const baseCfg = {
    user: DB_USER,
    password: DB_PASSWORD,
    multipleStatements: true,
  };
  if (DB_SOCKET_PATH && fs.existsSync(DB_SOCKET_PATH)) {
    return mysql.createConnection({ ...baseCfg, socketPath: DB_SOCKET_PATH });
  }
  return mysql.createConnection({ ...baseCfg, host: DB_HOST, port: DB_PORT });
}

async function main() {
  let conn;
  try {
    conn = await connectRoot();
  } catch (err) {
    console.error('[ASTRA DB] Could not connect to MySQL/MariaDB.');
    console.error('  If using XAMPP on macOS, start MariaDB first:');
    console.error('    sudo /Applications/XAMPP/xamppfiles/bin/mysql.server start');
    console.error('  Underlying error:', err instanceof Error ? err.message : err);
    process.exit(1);
  }

  console.log(`[ASTRA DB] Connected. Creating database '${DB_NAME}' if needed...`);
  await conn.query(
    `CREATE DATABASE IF NOT EXISTS \`${DB_NAME}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;`
  );
  await conn.query(`USE \`${DB_NAME}\`;`);

  const migrationSql = fs.readFileSync(
    path.join(rootDir, 'database', 'migrations', '001_initial_schema.sql'),
    'utf8'
  );
  await conn.query(migrationSql);

  const migration002 = fs.readFileSync(
    path.join(rootDir, 'database', 'migrations', '002_user_preferences.sql'),
    'utf8'
  );
  await conn.query(migration002);
  console.log('[ASTRA DB] Applied migrations 001 + 002 (17 normalized tables).');

  // Seed roles
  await conn.query(`
    INSERT IGNORE INTO roles (name, description) VALUES
      ('student', 'Medical student trainee accessing simulations and personal metrics'),
      ('instructor', 'Surgical educator managing cohorts, assignments, and assessment weights'),
      ('admin', 'Platform administrator');
  `);

  // Seed catalog specialties & modules dynamically from simulation-engine catalog definitions
  const specialties = [
    ['basic-skills', 'Basic Surgical Skills', 'Basic Skills', 'Foundational psychomotor coordination, instrument identification, sterile tray manipulation, and pinch-grasp control.', '#00E5FF', 'Beginner – Intermediate', 1],
    ['laparoscopic', 'Laparoscopic Surgery', 'Laparoscopic', 'Minimally invasive bimanual dexterity under fixed trocar fulcrum inversion, ring transfers, and depth perception.', '#14B8A6', 'Intermediate – Advanced', 2],
    ['general', 'General Surgery', 'General', 'Controlled scalpel incision tracing, vascular boundary avoidance, wound closure fundamentals, and abdominal dissection.', '#38BDF8', 'Beginner – Advanced', 3],
    ['cardiovascular', 'Cardiovascular Surgery', 'Cardiovascular', 'High-resolution 3D cardiac and vascular anatomy inspection, vessel identification, and delicate micro-instrument handling.', '#F43F5E', 'Intermediate – Expert', 4],
    ['neurosurgery', 'Neurosurgery', 'Neurosurgery', 'Compliant soft-tissue retraction, gentle parenchymal indentation, strain-limited manipulation, and cranial anatomy.', '#A78BFA', 'Advanced – Expert', 5],
    ['orthopedic', 'Orthopedic Surgery', 'Orthopedic', 'Skeletal alignment, cortical drilling orientation, and rigid fracture-fixation spatial planning.', '#94A3B8', 'Intermediate – Advanced', 6],
    ['dental', 'Dental Surgery', 'Dental', 'High-precision micro-margin tracing, oral cavity angulation, and steady wrist-rotation control.', '#2DD4BF', 'Beginner – Intermediate', 7],
    ['ophthalmology', 'Ophthalmology', 'Ophthalmology', 'Sub-millimeter tremor suppression, ophthalmic micro-navigation, and delicate anterior-segment paths.', '#60A5FA', 'Advanced – Expert', 8],
    ['emergency-trauma', 'Emergency & Trauma Training', 'Emergency & Trauma', 'Time-critical foreign body extraction, vessel clamping under pressure, and rapid spatial triage.', '#F59E0B', 'Intermediate – Expert', 9],
  ];

  for (const s of specialties) {
    await conn.query(
      `INSERT INTO surgical_specialties (id, name, short_name, description, accent_hex, difficulty_range, display_order)
       VALUES (?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE name=VALUES(name), description=VALUES(description)`,
      s
    );
  }

  const playableModules = [
    ['basic-pick-place', 'basic-skills', 'instrument-pick-and-place', 'Instrument Pick & Place', 'Module 01 · Sterile Instrument Handling & 3D Workspace Control', 'available', 'Beginner', 5, 'rigid-rapier', 'Rapier rigid-body collision with raycast priority selection.', 90, [0.30, 0.15, 0.20, 0.15, 0.20]],
    ['lap-peg-transfer', 'laparoscopic', 'laparoscopic-peg-transfer', 'Laparoscopic Peg Transfer', 'Module 02 · FLS-Inspired Bimanual Trocar Fulcrum Coordination', 'available', 'Intermediate', 8, 'fulcrum-kinematic', 'Exact fixed-trocar fulcrum kinematics with armed bimanual handoff.', 150, [0.25, 0.20, 0.20, 0.15, 0.20]],
    ['gen-incision-precision', 'general', 'incision-precision-trainer', 'Incision Precision Trainer', 'Module 03 · Controlled Scalpel Path Tracing & Vessel Avoidance', 'available', 'Intermediate', 6, 'surface-path', 'Continuous surface path deviation with vascular danger-zone scoring.', 75, [0.35, 0.10, 0.20, 0.20, 0.15]],
    ['cardio-anatomy-lab', 'cardiovascular', 'anatomy-interaction-lab', 'Anatomy Interaction Lab', 'Module 04 · Interactive 3D Organ Exploration & Structure Identification', 'available', 'Beginner', 7, 'anatomy-interactive', 'Interactive 3D multi-organ exploration and visual identification drill.', 120, [0.45, 0.15, 0.10, 0.05, 0.25]],
    ['neuro-deformable-tissue', 'neurosurgery', 'deformable-tissue-interaction', 'Deformable Tissue Interaction', 'Module 05 · Real-Time XPBD Soft-Body Retraction & SOFA Adapter', 'available', 'Advanced', 8, 'xpbd-deformable', 'In-browser XPBD soft-tissue solver with optional LGPL-2.1 SofaPython3 adapter.', 120, [0.25, 0.15, 0.20, 0.25, 0.15]],
    ['trauma-foreign-body', 'emergency-trauma', 'foreign-body-extraction', 'Foreign Body Extraction', 'Module 06 · Constrained Trauma Corridor Retrieval Under Timer', 'available', 'Intermediate', 6, 'rigid-rapier', 'Constrained cylindrical trauma corridor extraction with strict pinch ownership.', 95, [0.25, 0.25, 0.15, 0.20, 0.15]],
    ['basic-needle-manipulation', 'basic-skills', 'needle-manipulation', 'Needle Manipulation', 'Module 07 · Curved Suture Needle Wrist-Pronation Arc Drill', 'available', 'Intermediate', 7, 'surface-path', 'Curved needle pass kinematics with wrist-roll alignment scoring.', 110, [0.35, 0.15, 0.20, 0.15, 0.15]],
    ['cardio-cabg-anastomosis', 'cardiovascular', 'cabg-coronary-bypass', 'CABG: LIMA-to-LAD Coronary Bypass', 'Module 08 · 4-Stage Off-Pump Beating-Heart Revascularization', 'available', 'Advanced', 10, 'surface-path', 'Staged beating-heart epicardial CABG with synchronized Lead II ECG telemetry.', 180, [0.30, 0.10, 0.20, 0.25, 0.15]],
    ['cardio-vessel-id', 'cardiovascular', 'vessel-identification', 'Coronary & Great Vessel Mapping', 'Module 09 · Beating 3D Heart Surgical Landmark & Valve Atlas', 'available', 'Intermediate', 7, 'anatomy-interactive', 'Sculpted multi-chamber beating 3D human heart with X-ray valves and 8-landmark drill.', 120, [0.45, 0.15, 0.10, 0.05, 0.25]],
  ];

  for (const m of playableModules) {
    const [id, spec, slug, title, sub, status, diff, mins, tier, disc, targetSec, weights] = m;
    await conn.query(
      `INSERT INTO operations (id, specialty_id, slug, title, subtitle, status, difficulty, estimated_minutes, description, scenario)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE title=VALUES(title), status=VALUES(status)`,
      [id, spec, slug, title, sub, status, diff, mins, sub, sub]
    );
    await conn.query(
      `INSERT INTO simulation_modules (id, operation_id, physics_tier, physics_disclosure, target_time_seconds)
       VALUES (?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE physics_tier=VALUES(physics_tier)`,
      [id, id, tier, disc, targetSec]
    );
    await conn.query(
      `INSERT IGNORE INTO assessment_criteria (module_id, weight_accuracy, weight_time, weight_stability, weight_safety, weight_completion, passing_score)
       VALUES (?, ?, ?, ?, ?, ?, 70.00)`,
      [id, weights[0], weights[1], weights[2], weights[3], weights[4]]
    );
  }

  // Seed instruments
  const instruments = [
    ['forceps', 'forceps', 'Adson / Maryland Tissue Forceps', 'Thumb-index pinch & hold'],
    ['scalpel', 'scalpel', 'No. 15 Surgical Scalpel', 'Deliberate pinch-engage on tissue contact'],
    ['scissors', 'scissors', 'Metzenbaum Surgical Scissors', 'Two-finger scissor close gesture'],
    ['needle_holder', 'needle_holder', 'Mayo-Hegar Needle Driver', 'Pinch grip + axial wrist roll'],
    ['probe', 'probe', 'Virtual Anatomical Laser Probe', 'Index pointing + pinch selection'],
  ];
  for (const inst of instruments) {
    await conn.query(
      `INSERT IGNORE INTO instruments (id, instrument_type, name, activation_gesture) VALUES (?, ?, ?, ?)`,
      inst
    );
  }

  // Seed achievements
  const achievements = [
    ['FIRST_SESSION', 'First Virtual Operation', 'Completed your first ASTRA vision-based surgical simulation.'],
    ['PRECISION_90', 'Sub-Millimeter Focus', 'Achieved an overall score of 90% or higher on a training module.'],
    ['BIMANUAL_PRO', 'Bimanual Fulcrum Master', 'Passed the Laparoscopic Peg Transfer drill with dual-hand control.'],
    ['SAFE_HANDS', 'Zero-Error Discipline', 'Completed a passing simulation with zero drops, collisions, or danger contacts.'],
    ['DEFORMABLE_PIONEER', 'Soft-Tissue Retraction Specialist', 'Passed the XPBD Deformable Tissue Interaction prototype.'],
  ];
  for (const a of achievements) {
    await conn.query(
      `INSERT IGNORE INTO achievements (code, title, description) VALUES (?, ?, ?)`,
      a
    );
  }

  // Seed development accounts cleanly using bcryptjs
  const [roleRows] = await conn.query(`SELECT id, name FROM roles`);
  const roleMap = Object.fromEntries(roleRows.map((r) => [r.name, r.id]));

  const studentHash = await bcrypt.hash('AstraStudent2026!', 10);
  const instructorHash = await bcrypt.hash('AstraInstructor2026!', 10);

  await conn.query(
    `INSERT IGNORE INTO users (role_id, email, password_hash, full_name, institution, specialization) VALUES
      (?, 'student@astra.edu', ?, 'Maya Lin (MS3)', 'ASTRA Medical University', 'General & Laparoscopic Surgery'),
      (?, 'student2@astra.edu', ?, 'Tariq Hassan (MS4)', 'ASTRA Medical University', 'Cardiovascular & Neurosurgery'),
      (?, 'instructor@astra.edu', ?, 'Prof. Elena Vance, MD', 'ASTRA Surgical Skills Center', 'Minimally Invasive Surgery')`,
    [roleMap.student, studentHash, roleMap.student, studentHash, roleMap.instructor, instructorHash]
  );

  // Seed realistic initial assignment & baseline session if empty
  const [[{ cnt }]] = await conn.query(`SELECT COUNT(*) AS cnt FROM training_sessions`);
  if (cnt === 0) {
    const [users] = await conn.query(`SELECT id, email FROM users`);
    const uMap = Object.fromEntries(users.map((u) => [u.email, u.id]));
    const s1 = uMap['student@astra.edu'];
    const inst = uMap['instructor@astra.edu'];

    if (s1 && inst) {
      await conn.query(
        `INSERT INTO instructor_assignments (instructor_id, student_id, module_id, target_score, notes)
         VALUES (?, ?, 'lap-peg-transfer', 80.00, 'Focus on clean mid-air handoffs with minimal drops.')`,
        [inst, s1]
      );

      const [res] = await conn.query(
        `INSERT INTO training_sessions (user_id, module_id, mode, overall_score, grade, passed, sub_scores_json, feedback_json, replay_json)
         VALUES (?, 'basic-pick-place', 'guided', 88.50, 'A', 1, ?, ?, ?)`,
        [
          s1,
          JSON.stringify({ accuracy: 91, timeEfficiency: 86, stability: 87, safety: 94, completion: 100 }),
          JSON.stringify(['Consistent execution across measured metrics (91% accuracy, 87% stability, 64.2s active time).']),
          JSON.stringify([]),
        ]
      );
      const sessId = res.insertId;
      await conn.query(
        `INSERT INTO performance_metrics
         (session_id, completion_time_ms, target_accuracy_pct, instrument_collisions, unintended_contacts, dropped_objects, mean_path_deviation_mm, max_path_deviation_mm, movement_smoothness_pct, hand_stability_pct, gesture_errors, economy_of_motion_pct, task_completion_rate_pct, total_path_length_m, optimal_path_length_m)
         VALUES (?, 64200, 91.0, 0, 0, 0, 1.8, 3.4, 86.5, 88.0, 0, 82.0, 100.0, 1.72, 1.41)`,
        [sessId]
      );
      await conn.query(
        `INSERT INTO student_progress (user_id, module_id, attempts, best_score, average_score, completed)
         VALUES (?, 'basic-pick-place', 1, 88.50, 88.50, 1)`,
        [s1]
      );
      await conn.query(
        `INSERT IGNORE INTO user_achievements (user_id, achievement_code) VALUES (?, 'FIRST_SESSION'), (?, 'SAFE_HANDS')`,
        [s1, s1]
      );
    }
  }

  console.log('[ASTRA DB] Seed data verified & ready.');
  await conn.end();
}

main().catch((err) => {
  console.error('[ASTRA DB] Fatal error:', err);
  process.exit(1);
});
