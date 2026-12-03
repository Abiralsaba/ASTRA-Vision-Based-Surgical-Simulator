import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../../backend/src/app';

const app = createApp();

describe('ASTRA Backend REST API + Live MySQL Integration', () => {
  let studentToken = '';
  let instructorToken = '';
  let createdSessionId = 0;

  it('GET /api/v1/health reports connected MySQL database', async () => {
    const res = await request(app).get('/api/v1/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
    expect(res.body.database).toBe('connected');
  });

  it('GET /api/v1/catalog/specialties & modules return all 9 specialties and 7 playable modules', async () => {
    const specRes = await request(app).get('/api/v1/catalog/specialties');
    expect(specRes.status).toBe(200);
    expect(specRes.body.specialties).toHaveLength(9);

    const modRes = await request(app).get('/api/v1/catalog/modules');
    expect(modRes.status).toBe(200);
    const playable = modRes.body.modules.filter((m: { status: string }) => m.status === 'available');
    expect(playable).toHaveLength(7);
  });

  it('authenticates seeded Student and Instructor accounts and rejects invalid credentials', async () => {
    const badRes = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'student@astra.edu', password: 'WrongPassword!' });
    expect(badRes.status).toBe(401);

    const studRes = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'student@astra.edu', password: 'AstraStudent2026!' });
    expect(studRes.status).toBe(200);
    expect(studRes.body.user.role).toBe('student');
    studentToken = studRes.body.token;

    const instRes = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'instructor@astra.edu', password: 'AstraInstructor2026!' });
    expect(instRes.status).toBe(200);
    expect(instRes.body.user.role).toBe('instructor');
    instructorToken = instRes.body.token;
  });

  it('enforces RBAC: blocks students from instructor endpoints (403) and anonymous requests (401)', async () => {
    const anon = await request(app).get('/api/v1/dashboard/student');
    expect(anon.status).toBe(401);

    const forbidden = await request(app)
      .get('/api/v1/dashboard/instructor')
      .set('Authorization', `Bearer ${studentToken}`);
    expect(forbidden.status).toBe(403);
  });

  it('persists training session + metrics + events into MySQL and serves Student & Instructor dashboards', async () => {
    const saveRes = await request(app)
      .post('/api/v1/sessions')
      .set('Authorization', `Bearer ${studentToken}`)
      .send({
        moduleId: 'gen-incision-precision',
        mode: 'examination',
        overallScore: 93.4,
        grade: 'S',
        passed: true,
        subScores: { accuracy: 95, timeEfficiency: 90, stability: 92, safety: 100, completion: 100 },
        metrics: {
          completionTimeMs: 48200,
          targetAccuracyPct: 95.0,
          instrumentCollisions: 0,
          unintendedContacts: 0,
          droppedObjects: 0,
          meanPathDeviationMm: 1.4,
          maxPathDeviationMm: 2.8,
          movementSmoothnessPct: 91.5,
          handStabilityPct: 93.0,
          gestureErrors: 0,
          economyOfMotionPct: 88.2,
          taskCompletionRatePct: 100,
          totalPathLengthM: 0.71,
          optimalPathLengthM: 0.62,
        },
        events: [
          { timestampMs: 1000, type: 'session_start', severity: 'info', message: 'Started incision exam' },
          { timestampMs: 48200, type: 'session_finish', severity: 'success', message: 'Completed cleanly' },
        ],
        replay: [
          {
            tMs: 0,
            leftPos: { x: -0.2, y: 0.05, z: 0 },
            rightPos: { x: -0.24, y: 0.02, z: 0 },
            leftJaw: 0.8,
            rightJaw: 0.2,
            leftState: 'IDLE',
            rightState: 'MANIPULATING',
            activeObjective: 1,
          },
        ],
        feedback: ['Consistent execution across measured metrics.'],
      });

    expect(saveRes.status).toBe(201);
    expect(saveRes.body.saved).toBe(true);
    createdSessionId = saveRes.body.sessionId;

    const getRes = await request(app)
      .get(`/api/v1/sessions/${createdSessionId}`)
      .set('Authorization', `Bearer ${studentToken}`);
    expect(getRes.status).toBe(200);
    expect(getRes.body.session.overallScore).toBe(93.4);

    const studDash = await request(app)
      .get('/api/v1/dashboard/student')
      .set('Authorization', `Bearer ${studentToken}`);
    expect(studDash.status).toBe(200);
    expect(studDash.body.recentSessions.length).toBeGreaterThanOrEqual(1);

    const instDash = await request(app)
      .get('/api/v1/dashboard/instructor')
      .set('Authorization', `Bearer ${instructorToken}`);
    expect(instDash.status).toBe(200);
    expect(instDash.body.students.length).toBeGreaterThanOrEqual(2);
    expect(instDash.body.criteria.length).toBeGreaterThanOrEqual(7);
  });

  it('serves leaderboard rankings, saves MySQL user calibration profile, and exports instructor CSV', async () => {
    const lbRes = await request(app).get('/api/v1/leaderboard');
    expect(lbRes.status).toBe(200);
    expect(lbRes.body.entries.length).toBeGreaterThanOrEqual(1);

    const putCal = await request(app)
      .put('/api/v1/profile/calibration')
      .set('Authorization', `Bearer ${studentToken}`)
      .send({
        version: 1,
        calibratedAt: new Date().toISOString(),
        sensitivity: 1.15,
        depthSensitivity: 1.05,
        filterAlgorithm: 'one_euro',
        workspaceBounds: { xMin: -0.55, xMax: 0.55, yMin: -0.35, yMax: 0.45, zMin: -0.38, zMax: 0.38 },
        hands: { left: { homePalm: { x: 0.32, y: 0.56 } }, right: { homePalm: { x: 0.68, y: 0.56 } } },
      });
    expect(putCal.status).toBe(200);
    expect(putCal.body.saved).toBe(true);

    const getCal = await request(app)
      .get('/api/v1/profile/calibration')
      .set('Authorization', `Bearer ${studentToken}`);
    expect(getCal.status).toBe(200);
    expect(getCal.body.calibration.sensitivity).toBe(1.15);

    const studentCsvBlocked = await request(app)
      .get('/api/v1/dashboard/instructor/export.csv')
      .set('Authorization', `Bearer ${studentToken}`);
    expect(studentCsvBlocked.status).toBe(403);

    const csvRes = await request(app)
      .get('/api/v1/dashboard/instructor/export.csv')
      .set('Authorization', `Bearer ${instructorToken}`);
    expect(csvRes.status).toBe(200);
    expect(csvRes.text).toContain('session_id,student_name,student_email');
  });
});
