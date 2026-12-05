import type { Vec3 } from '@astra/vision-engine';
import type { SessionAssessmentRecorder } from '../assessmentEngine';

export interface CoronaryLandmark {
  id: string;
  name: string;
  territory: string;
  position: Vec3;
  color: string;
  clinicalSignificance: string;
}

export interface CoronaryMappingState {
  landmarks: CoronaryLandmark[];
  identifiedIds: string[];
  activeTargetId: string | null;
  hoveredId: string | null;
  selectedId: string | null;
  attempts: number;
  correctCount: number;
  xrayMode: boolean;
  bpm: number;
  complete: boolean;
  statusMessage: string;
}

export const CORONARY_LANDMARKS: CoronaryLandmark[] = [
  {
    id: 'cor-lad',
    name: 'Left Anterior Descending Artery (LAD)',
    territory: 'Anterior LV wall & anterior 2/3 interventricular septum',
    position: { x: -0.004, y: -0.072, z: 0.168 },
    color: '#EF4444',
    clinicalSignificance: 'Primary surgical target in LIMA-to-LAD coronary artery bypass grafting.',
  },
  {
    id: 'cor-aorta',
    name: 'Ascending Aorta & Arch',
    territory: 'Systemic arterial outflow & supra-aortic trunks',
    position: { x: -0.012, y: 0.254, z: -0.025 },
    color: '#F43F5E',
    clinicalSignificance: 'Primary arterial cannulation and proximal vein graft anastomosis site.',
  },
  {
    id: 'cor-brachio',
    name: 'Brachiocephalic (Innominate) Trunk',
    territory: 'Right common carotid & right subclavian perfusion',
    position: { x: -0.038, y: 0.295, z: -0.045 },
    color: '#FB7185',
    clinicalSignificance: 'First major arch branch; critical landmark during arch repair and aortic cross-clamping.',
  },
  {
    id: 'cor-svc',
    name: 'Superior Vena Cava (SVC)',
    territory: 'Upper-body systemic venous return to right atrium',
    position: { x: -0.176, y: 0.238, z: 0.024 },
    color: '#38BDF8',
    clinicalSignificance: 'Bicaval venous cannulation landmark; avoid trauma near the SA node at the cavoatrial junction.',
  },
  {
    id: 'cor-pa',
    name: 'Pulmonary Trunk',
    territory: 'RV outflow bifurcating to left & right pulmonary arteries',
    position: { x: -0.036, y: 0.056, z: 0.106 },
    color: '#818CF8',
    clinicalSignificance: 'Crosses anteriorly over the aortic root; key landmark in Ross & valve procedures.',
  },
  {
    id: 'cor-rca',
    name: 'Right Coronary Artery (RCA)',
    territory: 'Right ventricle, SA/AV nodes & inferior wall',
    position: { x: -0.095, y: -0.154, z: 0.128 },
    color: '#F59E0B',
    clinicalSignificance: 'Courses in the right atrioventricular groove; supplies the AV node in ~85% of patients.',
  },
  {
    id: 'cor-lcx',
    name: 'Left Circumflex Artery (LCx)',
    territory: 'Lateral and posterolateral left ventricular wall',
    position: { x: 0.205, y: -0.012, z: 0.028 },
    color: '#14B8A6',
    clinicalSignificance: 'Courses beneath the left auricle in the left atrioventricular sulcus.',
  },
  {
    id: 'cor-apex',
    name: 'Left Ventricular Apex',
    territory: 'Distal anterior-inferior ventricular convergence',
    position: { x: 0.172, y: -0.278, z: 0.052 },
    color: '#10B981',
    clinicalSignificance: 'Site of transapical TAVR access and apical venting; inspect distal LAD runoff here.',
  },
];

/**
 * Flagship Cardiovascular Operation #2: Timed Epicardial Coronary Vessel & Great Vessel Mapping Drill.
 */
export class CoronaryMappingEngine {
  private identifiedIds = new Set<string>();
  private hoveredId: string | null = null;
  private selectedId: string | null = null;
  private attempts = 0;
  private correctCount = 0;
  private xrayMode = false;
  private bpm = 72;
  private statusMessage = '';

  constructor() {
    this.reset();
  }

  reset(): void {
    this.identifiedIds.clear();
    this.hoveredId = null;
    this.selectedId = CORONARY_LANDMARKS[0].id;
    this.attempts = 0;
    this.correctCount = 0;
    this.xrayMode = false;
    this.bpm = 72;
    this.statusMessage = `Locate & tag: ${CORONARY_LANDMARKS[0].name} (orbit with left hand, probe & pinch with right).`;
  }

  setXrayMode(enabled: boolean): void {
    this.xrayMode = enabled;
  }

  setBpm(bpm: number): void {
    this.bpm = Math.max(0, Math.min(130, bpm));
  }

  setHovered(id: string | null): void {
    this.hoveredId = id;
  }

  selectLandmark(
    id: string,
    nowMs: number,
    recorder?: SessionAssessmentRecorder
  ): CoronaryMappingState {
    const picked = CORONARY_LANDMARKS.find((l) => l.id === id);
    if (!picked) return this.getState();

    this.selectedId = picked.id;
    const target = CORONARY_LANDMARKS.find((l) => !this.identifiedIds.has(l.id));
    if (!target) return this.getState();

    this.attempts += 1;
    if (picked.id === target.id) {
      this.identifiedIds.add(picked.id);
      this.correctCount += 1;
      recorder?.recordAccuracySample(100);
      recorder?.recordEvent(nowMs, 'objective_complete', 'success', `Mapped ${picked.name}`, {
        targetId: picked.id,
      });

      const next = CORONARY_LANDMARKS.find((l) => !this.identifiedIds.has(l.id));
      this.statusMessage = next
        ? `Confirmed ${picked.name}! Next target: ${next.name}`
        : 'All 8 coronary & great-vessel surgical landmarks accurately mapped!';
    } else {
      recorder?.recordAccuracySample(20);
      recorder?.recordEvent(
        nowMs,
        'placement_error',
        'warning',
        `Tagged ${picked.name} instead of ${target.name}`,
        { targetId: picked.id }
      );
      this.statusMessage = `Tagged ${picked.name}. Target is: ${target.name}`;
    }

    recorder?.setCompletedObjectives(this.identifiedIds.size, CORONARY_LANDMARKS.length);
    return this.getState();
  }

  getState(): CoronaryMappingState {
    const next = CORONARY_LANDMARKS.find((l) => !this.identifiedIds.has(l.id)) ?? null;
    return {
      landmarks: CORONARY_LANDMARKS,
      identifiedIds: [...this.identifiedIds],
      activeTargetId: next?.id ?? null,
      hoveredId: this.hoveredId,
      selectedId: this.selectedId,
      attempts: this.attempts,
      correctCount: this.correctCount,
      xrayMode: this.xrayMode,
      bpm: this.bpm,
      complete: this.identifiedIds.size >= CORONARY_LANDMARKS.length,
      statusMessage: this.statusMessage,
    };
  }
}
