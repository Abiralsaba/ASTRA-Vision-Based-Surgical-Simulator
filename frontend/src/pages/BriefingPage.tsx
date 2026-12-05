import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { getModuleById, getSpecialtyById, type TrainingMode } from '@astra/simulation-engine';
import { ModulePreview3D } from '../components/three/ModulePreview3D';
import { useAstraStore } from '../store/useAstraStore';

const modes = [
  { id: 'guided', name: 'Guided', help: 'Highlighted targets and live gesture prompts.' },
  { id: 'practice', name: 'Practice', help: 'Repeat the drill at your own pace.' },
  { id: 'examination', name: 'Examination', help: 'Timed assessment with minimal hints.' },
] as const;

export function BriefingPage() {
  const { moduleId = 'basic-pick-place' } = useParams();
  const navigate = useNavigate();
  const mod = getModuleById(moduleId);
  const { selectedMode, setSelectedMode, isCalibrated } = useAstraStore();

  if (!mod) {
    return <div className="academy catalog-page"><div className="academy-wrap">
      <Link to="/library" className="academy-textlink"><ArrowLeft size={16} /> Simulation library</Link>
      <h1 className="briefing-title">Exercise not found.</h1>
    </div></div>;
  }

  const specialty = getSpecialtyById(mod.specialtyId);
  const launch = (mode: TrainingMode, forceCalibration: boolean) => {
    setSelectedMode(mode);
    const next = forceCalibration || !isCalibrated ? 'calibration' : 'simulate';
    navigate('/' + next + '/' + mod.id + '?mode=' + mode);
  };

  return (
    <div className="academy catalog-page"><div className="academy-wrap">
      <Link to={'/library/' + mod.specialtyId} className="academy-textlink"><ArrowLeft size={16} /> {specialty?.name ?? 'Library'}</Link>
      <header className="briefing-header">
        <p className="section-label">Exercise briefing</p>
        <h1>{mod.title}</h1><p>{mod.scenario}</p>
        <div className="briefing-meta"><span>{mod.difficulty}</span><span>{mod.estimatedMinutes} min</span></div>
      </header>

      <div className="briefing-setup">
        <figure className="briefing-preview"><ModulePreview3D kind={mod.previewAnatomy} />
          <figcaption><span>Workspace preview</span><span>Drag to rotate</span></figcaption>
        </figure>
        <div className="briefing-mode">
          <fieldset><legend>Training mode</legend>
            {modes.map(mode => <label key={mode.id}><input type="radio" name="training-mode" checked={selectedMode === mode.id}
              onChange={() => setSelectedMode(mode.id)} /><span><strong>{mode.name}</strong><small>{mode.help}</small></span></label>)}
          </fieldset>
          <div className="briefing-actions">
            <button className="academy-button" type="button" onClick={() => launch(selectedMode, false)}>
              {isCalibrated ? 'Enter simulator' : 'Start calibration'}<ArrowRight size={17} />
            </button>
            {isCalibrated && <button type="button" className="academy-textlink" onClick={() => launch(selectedMode, true)}>Recalibrate hands</button>}
          </div>
        </div>
      </div>
      <section className="briefing-read">
        <div><h2>Learning objectives</h2><ul>{mod.learningObjectives.map(item => <li key={item}>{item}</li>)}</ul></div>
        <div><h2>Success criteria</h2><ul>{mod.successConditions.map(item => <li key={item}>{item}</li>)}</ul></div>
      </section>
      <div className="briefing-details">
        <details><summary>Instruments and gestures</summary>
          <dl>{mod.instruments.map(instrument => <div key={instrument.name}><dt>{instrument.name}</dt>
            <dd>{instrument.role}. {instrument.activationGesture}</dd></div>)}</dl>
          <dl>{mod.gestureInstructions.map(gesture => <div key={gesture.gesture}><dt>{gesture.gesture}</dt><dd>{gesture.action}</dd></div>)}</dl>
        </details>
        <details><summary>Assessment weights</summary>
          <dl>{[
            ['Accuracy', mod.defaultWeights.accuracy], ['Completion', mod.defaultWeights.completion],
            ['Hand stability', mod.defaultWeights.stability], ['Safety', mod.defaultWeights.safety],
            ['Time efficiency', mod.defaultWeights.timeEfficiency],
          ].map(([label, weight]) => <div key={label}><dt>{label}</dt><dd>{Math.round(Number(weight) * 100)}%</dd></div>)}</dl>
        </details>
        <details><summary>Simulation limits and safety</summary>
          <p>{mod.physicsDisclosure}</p><ul>{mod.safetyBoundaries.map(item => <li key={item}>{item}</li>)}</ul>
        </details>
      </div>
    </div></div>
  );
}
