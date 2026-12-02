import { Router } from 'express';
import { OPERATION_MODULES, SURGICAL_SPECIALTIES, getModuleById } from '@astra/simulation-engine';

export const catalogRouter = Router();

catalogRouter.get('/specialties', (_req, res) => {
  res.json({ specialties: SURGICAL_SPECIALTIES });
});

catalogRouter.get('/modules', (req, res) => {
  const specialty = typeof req.query.specialty === 'string' ? req.query.specialty : null;
  const modules = specialty
    ? OPERATION_MODULES.filter((m) => m.specialtyId === specialty)
    : OPERATION_MODULES;
  res.json({ modules });
});

catalogRouter.get('/modules/:id', (req, res) => {
  const mod = getModuleById(req.params.id);
  if (!mod) {
    res.status(404).json({ error: 'Simulation module not found' });
    return;
  }
  res.json({ module: mod });
});
