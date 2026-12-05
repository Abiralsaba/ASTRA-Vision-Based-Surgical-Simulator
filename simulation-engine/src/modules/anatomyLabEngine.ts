import type { Vec3 } from '@astra/vision-engine';
import type { SessionAssessmentRecorder } from '../assessmentEngine';

export type OrganAssemblyId = 'heart' | 'brain' | 'liver' | 'kidney';

export interface AnatomicalStructure {
  id: string;
  organ: OrganAssemblyId;
  name: string;
  category: 'vessel' | 'chamber' | 'lobe' | 'duct' | 'cortex' | 'ligament';
  position: Vec3;
  color: string;
  clinicalSummary: string;
  surgicalNote: string;
}

export interface AnatomyLabState {
  organ: OrganAssemblyId;
  structures: AnatomicalStructure[];
  selectedId: string | null;
  hoveredId: string | null;
  quizActive: boolean;
  quizTargetId: string | null;
  identifiedIds: string[];
  attempts: number;
  correctCount: number;
  complete: boolean;
  statusMessage: string;
}

export const ANATOMICAL_ATLAS: Record<OrganAssemblyId, AnatomicalStructure[]> = {
  heart: [
    {
      id: 'heart-aorta',
      organ: 'heart',
      name: 'Ascending Aorta & Arch',
      category: 'vessel',
      position: { x: -0.012, y: 0.245, z: -0.025 },
      color: '#F43F5E',
      clinicalSummary: 'Primary systemic arterial outflow tract arising from the left ventricle.',
      surgicalNote: 'Critical cannulation landmark during cardiopulmonary bypass and aortic clamping.',
    },
    {
      id: 'heart-svc',
      organ: 'heart',
      name: 'Superior Vena Cava',
      category: 'vessel',
      position: { x: -0.168, y: 0.228, z: 0.022 },
      color: '#38BDF8',
      clinicalSummary: 'Large venous trunk returning deoxygenated blood from upper body to the right atrium.',
      surgicalNote: 'Close proximity to the sinoatrial node requires gentle handling during retraction.',
    },
    {
      id: 'heart-pa',
      organ: 'heart',
      name: 'Pulmonary Trunk',
      category: 'vessel',
      position: { x: -0.036, y: 0.052, z: 0.104 },
      color: '#00E5FF',
      clinicalSummary: 'Carries venous blood from the right ventricle to the left and right pulmonary arteries.',
      surgicalNote: 'Lies anterior to the aortic root; key landmark in congenital & valve procedures.',
    },
    {
      id: 'heart-lv',
      organ: 'heart',
      name: 'Left Ventricle & Apex',
      category: 'chamber',
      position: { x: 0.165, y: -0.265, z: 0.048 },
      color: '#14B8A6',
      clinicalSummary: 'Thick-walled muscular chamber generating systemic arterial pressure.',
      surgicalNote: 'Supplied anteriorly by the LAD coronary artery running along the interventricular sulcus.',
    },
    {
      id: 'heart-lad',
      organ: 'heart',
      name: 'Left Anterior Descending Artery (LAD)',
      category: 'vessel',
      position: { x: -0.004, y: -0.068, z: 0.162 },
      color: '#10B981',
      clinicalSummary: 'Major epicardial branch of the left coronary artery supplying anterior septum and LV wall.',
      surgicalNote: 'Primary target vessel in coronary artery bypass grafting (CABG).',
    },
  ],
  brain: [
    {
      id: 'brain-frontal',
      organ: 'brain',
      name: 'Frontal Lobe (Prefrontal Cortex)',
      category: 'lobe',
      position: { x: 0.0, y: 0.12, z: 0.18 },
      color: '#A78BFA',
      clinicalSummary: 'Governs executive function, motor planning, and expressive speech (Broca area).',
      surgicalNote: 'Avoid unnecessary cortical retraction over eloquent premotor corridors.',
    },
    {
      id: 'brain-parietal',
      organ: 'brain',
      name: 'Parietal Lobe (Somatosensory)',
      category: 'lobe',
      position: { x: 0.0, y: 0.17, z: -0.09 },
      color: '#38BDF8',
      clinicalSummary: 'Integrates tactile sensation, proprioception, and visuospatial processing.',
      surgicalNote: 'Central sulcus separates primary motor strip anteriorly from sensory cortex.',
    },
    {
      id: 'brain-temporal',
      organ: 'brain',
      name: 'Temporal Lobe',
      category: 'lobe',
      position: { x: 0.19, y: -0.03, z: 0.02 },
      color: '#14B8A6',
      clinicalSummary: 'Houses auditory cortex, memory circuits (hippocampus), and Sylvian fissure margin.',
      surgicalNote: 'Sylvian fissure splitting gives atraumatic access to deep Circle of Willis vessels.',
    },
    {
      id: 'brain-cerebellum',
      organ: 'brain',
      name: 'Cerebellum',
      category: 'cortex',
      position: { x: 0.0, y: -0.14, z: -0.15 },
      color: '#00E5FF',
      clinicalSummary: 'Coordinates fine motor precision, posture, and movement smoothing.',
      surgicalNote: 'Located in the posterior fossa beneath the tentorium cerebelli.',
    },
  ],
  liver: [
    {
      id: 'liver-right-lobe',
      organ: 'liver',
      name: 'Right Hepatic Lobe',
      category: 'lobe',
      position: { x: -0.155, y: 0.049, z: 0.09 },
      color: '#F43F5E',
      clinicalSummary: 'Largest functional division of the liver (Couinaud segments V–VIII).',
      surgicalNote: 'Cantlie line marks the avascular plane separating right and left hemilivers.',
    },
    {
      id: 'liver-left-lobe',
      organ: 'liver',
      name: 'Left Hepatic Lobe',
      category: 'lobe',
      position: { x: 0.146, y: 0.024, z: 0.105 },
      color: '#FB7185',
      clinicalSummary: 'Smaller medial/lateral segments (II–IV) separated by the falciform ligament.',
      surgicalNote: 'Frequently retracted upward to expose the gastroesophageal junction.',
    },
    {
      id: 'liver-falciform',
      organ: 'liver',
      name: 'Falciform Ligament',
      category: 'ligament',
      position: { x: 0.029, y: 0.027, z: 0.133 },
      color: '#FBBF91',
      clinicalSummary: 'A fold of peritoneum that attaches the liver to the anterior abdominal wall and diaphragm.',
      surgicalNote: 'A surface landmark between the anatomical right and left lobes.',
    },
    {
      id: 'liver-portal',
      organ: 'liver',
      name: 'Porta Hepatis',
      category: 'vessel',
      position: { x: -0.067, y: -0.102, z: 0.022 },
      color: '#38BDF8',
      clinicalSummary: 'The hilum on the visceral surface. The portal vein, hepatic artery, and bile ducts pass through it.',
      surgicalNote: 'Rotate the liver to inspect this region from below.',
    },
  ],
  kidney: [
    {
      id: 'kidney-cortex',
      organ: 'kidney',
      name: 'Renal Cortex',
      category: 'cortex',
      position: { x: -0.11, y: 0.09, z: 0.05 },
      color: '#F43F5E',
      clinicalSummary: 'Outer nephron-rich filtration layer encapsulating the medullary pyramids.',
      surgicalNote: 'Partial nephrectomy aims to preserve maximum healthy cortical parenchyma.',
    },
    {
      id: 'kidney-artery',
      organ: 'kidney',
      name: 'Renal Artery',
      category: 'vessel',
      position: { x: 0.12, y: 0.04, z: 0.02 },
      color: '#EF4444',
      clinicalSummary: 'High-flow branch directly off the abdominal aorta entering the renal hilum.',
      surgicalNote: 'Careful hilar dissection is essential to identify accessory polar arteries.',
    },
    {
      id: 'kidney-vein',
      organ: 'kidney',
      name: 'Renal Vein',
      category: 'vessel',
      position: { x: 0.12, y: -0.03, z: 0.07 },
      color: '#38BDF8',
      clinicalSummary: 'Drains filtered venous return anteriorly into the inferior vena cava.',
      surgicalNote: 'Typically lies anterior to the renal artery at the hilum.',
    },
    {
      id: 'kidney-ureter',
      organ: 'kidney',
      name: 'Renal Pelvis & Ureter',
      category: 'duct',
      position: { x: 0.09, y: -0.16, z: -0.02 },
      color: '#F59E0B',
      clinicalSummary: 'Funnel-shaped collecting outflow descending toward the urinary bladder.',
      surgicalNote: 'Preserve periureteral adventitial blood supply during mobilization.',
    },
  ],
};

/**
 * Module 4: Anatomy Interaction Lab engine supporting multi-organ exploration
 * and deterministic visual identification assessment.
 */
export class AnatomyLabEngine {
  private organ: OrganAssemblyId = 'heart';
  private selectedId: string | null = null;
  private hoveredId: string | null = null;
  private quizActive = true;
  private quizQueue: string[] = [];
  private identifiedIds: Set<string> = new Set();
  private attempts = 0;
  private correctCount = 0;
  private statusMessage = '';

  constructor(organ: OrganAssemblyId = 'heart', quizActive = true) {
    this.setOrgan(organ, quizActive);
  }

  setOrgan(organ: OrganAssemblyId, quizActive = this.quizActive): void {
    this.organ = organ;
    this.quizActive = quizActive;
    const structs = ANATOMICAL_ATLAS[organ];
    this.quizQueue = structs.map((s) => s.id);
    this.selectedId = structs[0]?.id ?? null;
    this.hoveredId = null;
    this.identifiedIds.clear();
    this.attempts = 0;
    this.correctCount = 0;
    this.statusMessage = quizActive
      ? `Identify: ${structs[0]?.name ?? 'structure'} — point and pinch (or click) on the glowing marker.`
      : 'Explore Mode: Point and pinch any anatomical landmark to inspect clinical notes.';
  }

  setHovered(structureId: string | null): void {
    this.hoveredId = structureId;
  }

  selectStructure(
    structureId: string,
    nowMs: number,
    recorder?: SessionAssessmentRecorder
  ): AnatomyLabState {
    const structs = ANATOMICAL_ATLAS[this.organ];
    const picked = structs.find((s) => s.id === structureId);
    if (!picked) return this.getState();

    this.selectedId = picked.id;

    if (!this.quizActive) {
      this.identifiedIds.add(picked.id);
      this.statusMessage = `Inspecting: ${picked.name}`;
      recorder?.setCompletedObjectives(this.identifiedIds.size, structs.length);
      recorder?.recordAccuracySample(100);
      return this.getState();
    }

    const currentTargetId = this.getCurrentQuizTargetId();
    if (!currentTargetId) return this.getState();

    this.attempts += 1;
    if (picked.id === currentTargetId) {
      this.identifiedIds.add(picked.id);
      this.correctCount += 1;
      recorder?.recordAccuracySample(100);
      recorder?.recordEvent(nowMs, 'objective_complete', 'success', `Correctly identified ${picked.name}`, {
        targetId: picked.id,
      });

      const nextTargetId = this.getCurrentQuizTargetId();
      const nextStruct = structs.find((s) => s.id === nextTargetId);
      this.statusMessage = nextStruct
        ? `Correct! Next landmark: ${nextStruct.name}`
        : `All ${structs.length} ${this.organ} landmarks accurately identified!`;
    } else {
      const targetStruct = structs.find((s) => s.id === currentTargetId);
      recorder?.recordAccuracySample(20);
      recorder?.recordEvent(
        nowMs,
        'placement_error',
        'warning',
        `Selected ${picked.name} instead of ${targetStruct?.name ?? currentTargetId}`,
        { targetId: picked.id }
      );
      this.statusMessage = `Selected ${picked.name}. Try locating: ${targetStruct?.name ?? ''}`;
    }

    recorder?.setCompletedObjectives(this.identifiedIds.size, structs.length);
    return this.getState();
  }

  private getCurrentQuizTargetId(): string | null {
    return this.quizQueue.find((id) => !this.identifiedIds.has(id)) ?? null;
  }

  getState(): AnatomyLabState {
    const structs = ANATOMICAL_ATLAS[this.organ];
    return {
      organ: this.organ,
      structures: structs,
      selectedId: this.selectedId,
      hoveredId: this.hoveredId,
      quizActive: this.quizActive,
      quizTargetId: this.quizActive ? this.getCurrentQuizTargetId() : null,
      identifiedIds: [...this.identifiedIds],
      attempts: this.attempts,
      correctCount: this.correctCount,
      complete: this.identifiedIds.size >= structs.length,
      statusMessage: this.statusMessage,
    };
  }
}
