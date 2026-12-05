import type { SurgicalInstrumentType } from '@astra/vision-engine';

export type SpecialtyId =
  | 'basic-skills'
  | 'laparoscopic'
  | 'general'
  | 'cardiovascular'
  | 'neurosurgery'
  | 'orthopedic'
  | 'dental'
  | 'ophthalmology'
  | 'emergency-trauma';

export type ModuleAvailability = 'available' | 'in_development' | 'planned';
export type DifficultyLevel = 'Beginner' | 'Intermediate' | 'Advanced' | 'Expert';
export type TrainingMode = 'guided' | 'practice' | 'examination';

export interface AssessmentWeights {
  accuracy: number;
  timeEfficiency: number;
  stability: number;
  safety: number;
  completion: number;
}

export interface OperationModuleSpec {
  id: string;
  slug: string;
  specialtyId: SpecialtyId;
  title: string;
  subtitle: string;
  status: ModuleAvailability;
  difficulty: DifficultyLevel;
  estimatedMinutes: number;
  physicsTier: 'rigid-rapier' | 'fulcrum-kinematic' | 'surface-path' | 'anatomy-interactive' | 'xpbd-deformable';
  physicsDisclosure: string;
  description: string;
  scenario: string;
  previewAnatomy: 'tray' | 'pegboard' | 'tissue-pad' | 'heart' | 'brain' | 'liver' | 'kidney' | 'eye' | 'bone';
  learningObjectives: string[];
  requiredSkills: string[];
  instruments: Array<{
    type: SurgicalInstrumentType;
    name: string;
    role: string;
    activationGesture: string;
  }>;
  gestureInstructions: Array<{
    gesture: string;
    action: string;
  }>;
  successConditions: string[];
  safetyBoundaries: string[];
  defaultWeights: AssessmentWeights;
  targetTimeSeconds: number;
}

export interface SurgicalSpecialtySpec {
  id: SpecialtyId;
  name: string;
  shortName: string;
  description: string;
  accentHex: string;
  anatomyIcon: 'scalpel' | 'laparoscope' | 'heart' | 'brain' | 'bone' | 'tooth' | 'eye' | 'trauma' | 'forceps';
  difficultyRange: string;
}

export const SURGICAL_SPECIALTIES: SurgicalSpecialtySpec[] = [
  {
    id: 'basic-skills',
    name: 'Basic Surgical Skills',
    shortName: 'Basic Skills',
    description:
      'Foundational psychomotor coordination, instrument identification, sterile tray manipulation, and pinch-grasp control.',
    accentHex: '#00E5FF',
    anatomyIcon: 'forceps',
    difficultyRange: 'Beginner – Intermediate',
  },
  {
    id: 'laparoscopic',
    name: 'Laparoscopic Surgery',
    shortName: 'Laparoscopic',
    description:
      'Minimally invasive bimanual dexterity under fixed trocar fulcrum inversion, ring transfers, and depth perception.',
    accentHex: '#14B8A6',
    anatomyIcon: 'laparoscope',
    difficultyRange: 'Intermediate – Advanced',
  },
  {
    id: 'general',
    name: 'General Surgery',
    shortName: 'General',
    description:
      'Controlled scalpel incision tracing, vascular boundary avoidance, wound closure fundamentals, and abdominal dissection.',
    accentHex: '#38BDF8',
    anatomyIcon: 'scalpel',
    difficultyRange: 'Beginner – Advanced',
  },
  {
    id: 'cardiovascular',
    name: 'Cardiovascular Surgery',
    shortName: 'Cardiovascular',
    description:
      'High-resolution 3D cardiac and vascular anatomy inspection, vessel identification, and delicate micro-instrument handling.',
    accentHex: '#F43F5E',
    anatomyIcon: 'heart',
    difficultyRange: 'Intermediate – Expert',
  },
  {
    id: 'neurosurgery',
    name: 'Neurosurgery',
    shortName: 'Neurosurgery',
    description:
      'Compliant soft-tissue retraction, gentle parenchymal indentation, strain-limited manipulation, and cranial anatomy.',
    accentHex: '#A78BFA',
    anatomyIcon: 'brain',
    difficultyRange: 'Advanced – Expert',
  },
  {
    id: 'orthopedic',
    name: 'Orthopedic Surgery',
    shortName: 'Orthopedic',
    description:
      'Skeletal alignment, cortical drilling orientation, and rigid fracture-fixation spatial planning.',
    accentHex: '#94A3B8',
    anatomyIcon: 'bone',
    difficultyRange: 'Intermediate – Advanced',
  },
  {
    id: 'dental',
    name: 'Dental Surgery',
    shortName: 'Dental',
    description:
      'High-precision micro-margin tracing, oral cavity angulation, and steady wrist-rotation control.',
    accentHex: '#2DD4BF',
    anatomyIcon: 'tooth',
    difficultyRange: 'Beginner – Intermediate',
  },
  {
    id: 'ophthalmology',
    name: 'Ophthalmology',
    shortName: 'Ophthalmology',
    description:
      'Sub-millimeter tremor suppression, ophthalmic micro-navigation, and delicate anterior-segment paths.',
    accentHex: '#60A5FA',
    anatomyIcon: 'eye',
    difficultyRange: 'Advanced – Expert',
  },
  {
    id: 'emergency-trauma',
    name: 'Emergency & Trauma Training',
    shortName: 'Emergency & Trauma',
    description:
      'Time-critical foreign body extraction, vessel clamping under pressure, and rapid spatial triage.',
    accentHex: '#F59E0B',
    anatomyIcon: 'trauma',
    difficultyRange: 'Intermediate – Expert',
  },
];

export const OPERATION_MODULES: OperationModuleSpec[] = [
  // ==================== PLAYABLE MODULE 1 ====================
  {
    id: 'basic-pick-place',
    slug: 'instrument-pick-and-place',
    specialtyId: 'basic-skills',
    title: 'Instrument Pick & Place',
    subtitle: 'Module 01 · Sterile Instrument Handling & 3D Workspace Control',
    status: 'available',
    difficulty: 'Beginner',
    estimatedMinutes: 5,
    physicsTier: 'rigid-rapier',
    physicsDisclosure: 'Real-time Rapier rigid-body collision with raycast priority selection and strict single-object grab ownership.',
    description:
      'Select four core surgical instruments from the sterile tray using bare-hand pinch gestures, transport them steadily across the 3D operating table, and place each instrument inside its designated color-coded sterile zone.',
    scenario:
      'Prepare the operating Mayo stand prior to incision by transferring the Forceps, Scalpel, Surgical Scissors, and Needle Holder from the holding rack to their calibrated sterile target bays without dropping or colliding them.',
    previewAnatomy: 'tray',
    learningObjectives: [
      'Master stable bare-hand 3D cursor targeting and calibrated depth positioning.',
      'Execute reliable thumb-index pinch acquisition and intentional release with zero mid-flight drops.',
      'Maintain wrist orientation alignment and smooth transport trajectories across workspace boundaries.',
    ],
    requiredSkills: ['Hand Calibration', 'Thumb-Index Pinch', '3D Depth Proxy Control'],
    instruments: [
      { type: 'forceps', name: 'Adson Tissue Forceps', role: 'Primary graspable instrument', activationGesture: 'Thumb-index pinch & hold' },
      { type: 'scalpel', name: 'No. 15 Surgical Scalpel', role: 'Precision cutting instrument', activationGesture: 'Pinch at handle grip zone' },
      { type: 'scissors', name: 'Metzenbaum Scissors', role: 'Delicate tissue dissection', activationGesture: 'Thumb-index pinch & hold' },
      { type: 'needle_holder', name: 'Mayo-Hegar Needle Holder', role: 'Suture driver instrument', activationGesture: 'Pinch + wrist rotation alignment' },
    ],
    gestureInstructions: [
      { gesture: 'Open Palm / Point', action: 'Move 3D hand cursor across workspace to highlight selectable instrument' },
      { gesture: 'Thumb-Index Pinch (Hold)', action: 'Lock ownership onto highlighted instrument and lift smoothly' },
      { gesture: 'Move Hand & Wrist Roll', action: 'Translate instrument in X/Y/relative-Z and align with target bay' },
      { gesture: 'Finger Separation', action: 'Release instrument inside the glowing emerald target bay' },
    ],
    successConditions: [
      'All 4 surgical instruments seated within 4.5 cm of their assigned sterile bay centers.',
      'Zero unrecovered drops outside the sterile field.',
      'Complete within target time (120 seconds) with controlled motion stability.',
    ],
    safetyBoundaries: [
      'Keep instruments inside the illuminated sterile workspace boundary.',
      'Do not release instruments above non-designated collision zones.',
      'If tracking is lost, pause motion until the green lock indicator returns.',
    ],
    defaultWeights: { accuracy: 0.30, timeEfficiency: 0.15, stability: 0.20, safety: 0.15, completion: 0.20 },
    targetTimeSeconds: 90,
  },

  // ==================== PLAYABLE MODULE 2 ====================
  {
    id: 'lap-peg-transfer',
    slug: 'laparoscopic-peg-transfer',
    specialtyId: 'laparoscopic',
    title: 'Laparoscopic Peg Transfer',
    subtitle: 'Module 02 · FLS-Inspired Bimanual Trocar Fulcrum Coordination',
    status: 'available',
    difficulty: 'Intermediate',
    estimatedMinutes: 8,
    physicsTier: 'fulcrum-kinematic',
    physicsDisclosure: 'Exact fixed-trocar fulcrum kinematics (Ry·Rx·Rz) with deterministic edge-triggered grasping and armed mid-air bimanual handoff.',
    description:
      'Operate dual articulated laparoscopic graspers through fixed abdominal trocar ports using both hands simultaneously. Lift rings from left-side source pegs, perform a controlled mid-air handoff to your right grasper, and seat them onto target pegs.',
    scenario:
      'Standardized minimally invasive bimanual dexterity drill requiring fulcrum-inverted steering, jaw closure timing, mid-air instrument transfer, and depth judgment.',
    previewAnatomy: 'pegboard',
    learningObjectives: [
      'Adapt motor coordination to laparoscopic trocar fulcrum inversion.',
      'Perform reliable mid-air bimanual object handoffs without dropping rings.',
      'Optimize economy of motion and minimize instrument-to-board collisions.',
    ],
    requiredSkills: ['Two-Hand Tracking', 'Trocar Fulcrum Inversion', 'Bimanual Handoff'],
    instruments: [
      { type: 'forceps', name: 'Left Maryland Grasper', role: 'Left trocar ring pickup & donor hand', activationGesture: 'Left thumb-index pinch controls jaw aperture' },
      { type: 'forceps', name: 'Right Maryland Grasper', role: 'Right trocar receiver & target placement', activationGesture: 'Right thumb-index pinch controls jaw aperture' },
    ],
    gestureInstructions: [
      { gesture: 'Left & Right Palm Shift', action: 'Pivot shafts about fixed trocar ports (yaw & pitch)' },
      { gesture: 'Hand Closer / Farther', action: 'Control calibrated relative insertion depth along trocar axis' },
      { gesture: 'Pinch Close (<= 25%)', action: 'Edge-triggered jaw grasp when ring is inside tip capture zone' },
      { gesture: 'Armed Mid-Air Handoff', action: 'Close right jaws onto ring held by left, then open left hand' },
    ],
    successConditions: [
      'Transfer all 6 color-coded rings from left source pegs to right target pegs.',
      'Complete mid-air transfers cleanly with minimal ring drops.',
      'Maintain smooth distal tip trajectories within workspace planes.',
    ],
    safetyBoundaries: [
      'Respect trocar insertion depth limits and pegboard floor plane.',
      'Avoid instrument shaft collisions during mid-air transfers.',
      'Tracking loss freezes both shafts in place so rings are never accidentally dropped.',
    ],
    defaultWeights: { accuracy: 0.25, timeEfficiency: 0.20, stability: 0.20, safety: 0.15, completion: 0.20 },
    targetTimeSeconds: 150,
  },

  // ==================== PLAYABLE MODULE 3 ====================
  {
    id: 'gen-incision-precision',
    slug: 'incision-precision-trainer',
    specialtyId: 'general',
    title: 'Incision Precision Trainer',
    subtitle: 'Module 03 · Controlled Scalpel Path Tracing & Vessel Avoidance',
    status: 'available',
    difficulty: 'Intermediate',
    estimatedMinutes: 6,
    physicsTier: 'surface-path',
    physicsDisclosure: 'Continuous surface-contact path deviation engine with vascular danger-zone proximity scoring and deliberate scalpel blade gating.',
    description:
      'Guide a virtual No. 15 scalpel along a glowing curvilinear surgical incision path across a realistic vascularized tissue pad while deliberately activating the cutting gesture and avoiding adjacent superficial vessels.',
    scenario:
      'Execute a controlled dermal incision from entry marker A through glowing intermediate checkpoints to exit marker B with sub-3mm lateral deviation and zero vascular contacts.',
    previewAnatomy: 'tissue-pad',
    learningObjectives: [
      'Maintain steady sub-3mm lateral accuracy along a curved anatomical trajectory.',
      'Engage and disengage the scalpel cutting gesture deliberately at entry/exit points.',
      'Avoid restricted vascular danger zones flanking the surgical corridor.',
    ],
    requiredSkills: ['Steady Hand Control', 'Deliberate Action Gating', 'Path Following'],
    instruments: [
      { type: 'scalpel', name: 'No. 15 Precision Scalpel', role: 'Primary cutting blade (requires active pinch engage)', activationGesture: 'Pinch-hold to engage cutting edge; open hand to safely retract' },
      { type: 'forceps', name: 'Assist Retraction Forceps', role: 'Optional non-dominant tissue stabilizer', activationGesture: 'Left hand hold stabilizes view reference' },
    ],
    gestureInstructions: [
      { gesture: 'Open Hand Hover', action: 'Position scalpel tip safely over green entry ring without cutting' },
      { gesture: 'Pinch-Hold Engage', action: 'Arm cutting blade and trace smoothly along illuminated incision path' },
      { gesture: 'Wrist Roll', action: 'Keep blade tangent aligned with incision curve' },
      { gesture: 'Release Pinch', action: 'Disarm blade immediately upon reaching final target ring' },
    ],
    successConditions: [
      'Pass through all illuminated path checkpoints in sequence (>= 85% coverage).',
      'Keep mean lateral path deviation under 4.0 mm.',
      'Zero unintended contacts with adjacent red vascular no-cut zones.',
    ],
    safetyBoundaries: [
      'Blade cutting is automatically disarmed if tracking is lost or hand opens.',
      'Never cross the glowing crimson vascular boundary zones.',
      'Avoid excessive downward depth beyond the superficial dermal plane.',
    ],
    defaultWeights: { accuracy: 0.35, timeEfficiency: 0.10, stability: 0.20, safety: 0.20, completion: 0.15 },
    targetTimeSeconds: 75,
  },

  // ==================== PLAYABLE MODULE 4 ====================
  {
    id: 'cardio-anatomy-lab',
    slug: 'anatomy-interaction-lab',
    specialtyId: 'cardiovascular',
    title: 'Anatomy Interaction Lab',
    subtitle: 'Module 04 · Interactive 3D Organ Exploration & Structure Identification',
    status: 'available',
    difficulty: 'Beginner',
    estimatedMinutes: 7,
    physicsTier: 'anatomy-interactive',
    physicsDisclosure: 'Interactive 3D anatomical meshes with gesture-driven orbit/zoom, raycast structure selection, educational overlays, and visual identification assessment.',
    description:
      'Inspect high-craft 3D anatomical assemblies (Heart, Brain, Liver, Kidney) using touchless hand gestures to orbit, zoom, isolate layers, highlight clinical structures, and complete a visual identification drill.',
    scenario:
      'Explore key anatomical landmarks across the cardiovascular and visceral organ atlas, review concise surgical anatomy notes, and accurately identify prompted structures in Examination or Guided mode.',
    previewAnatomy: 'heart',
    learningObjectives: [
      'Manipulate 3D anatomical models hands-free (orbit, zoom, and structure probing).',
      'Identify major cardiac chambers, great vessels, and visceral landmarks accurately.',
      'Build spatial familiarity with critical vascular structures prior to operative drills.',
    ],
    requiredSkills: ['Hand Orbit & Zoom', 'Pointing Raycast Selection', 'Anatomical Recognition'],
    instruments: [
      { type: 'probe', name: 'Virtual Anatomical Probe', role: 'Laser raycast pointer for highlighting structures', activationGesture: 'Index point to hover; pinch to select/confirm structure' },
    ],
    gestureInstructions: [
      { gesture: 'Right Hand Point & Move', action: 'Aim anatomical probe to highlight structures and inspect labels' },
      { gesture: 'Right Pinch Click', action: 'Select highlighted structure or submit quiz identification' },
      { gesture: 'Left Hand Pinch & Drag', action: 'Orbit the 3D organ smoothly in 360 degrees' },
      { gesture: 'Left Hand Closer / Farther', action: 'Zoom in and out on fine anatomical landmarks' },
    ],
    successConditions: [
      'Inspect and accurately identify all prompted anatomical structures.',
      'Achieve >= 80% first-attempt visual identification accuracy.',
      'Demonstrate smooth hands-free model navigation.',
    ],
    safetyBoundaries: [
      'Educational anatomical visualization — schematic proportions are optimized for clarity and learning.',
    ],
    defaultWeights: { accuracy: 0.45, timeEfficiency: 0.15, stability: 0.10, safety: 0.05, completion: 0.25 },
    targetTimeSeconds: 120,
  },

  // ==================== PLAYABLE MODULE 5 ====================
  {
    id: 'neuro-deformable-tissue',
    slug: 'deformable-tissue-interaction',
    specialtyId: 'neurosurgery',
    title: 'Deformable Tissue Interaction',
    subtitle: 'Module 05 · Real-Time XPBD Soft-Body Retraction & SOFA Adapter',
    status: 'available',
    difficulty: 'Advanced',
    estimatedMinutes: 8,
    physicsTier: 'xpbd-deformable',
    physicsDisclosure: 'In-browser Extended Position-Based Dynamics (XPBD) soft-tissue mesh solver with optional native headless SofaPython3 (LGPL-2.1 FEM) WebSocket adapter. Not clinically validated.',
    description:
      'Interact with a compliant, real-time deformable soft-tissue membrane and underlying target lesion. Gently palpate, grasp, and retract soft tissue to expose target markers without exceeding safe mechanical strain thresholds.',
    scenario:
      'Apply controlled forceps traction on elastic parenchymal tissue to expose three deep anatomical target markers while keeping peak tissue strain below the critical tear threshold.',
    previewAnatomy: 'brain',
    learningObjectives: [
      'Sense visual deformation feedback and elastic tension during soft-tissue retraction.',
      'Grasp and retract compliant tissue steadily to uncover hidden surgical targets.',
      'Prevent simulated tissue over-stretching and excessive strain alerts.',
    ],
    requiredSkills: ['Controlled Grasp Traction', 'Strain Monitoring', 'Gentle Palpation'],
    instruments: [
      { type: 'forceps', name: 'Micro-Atraumatic Forceps', role: 'Compliant soft-tissue grasper & retractor', activationGesture: 'Pinch near tissue surface to anchor vertex cluster & retract smoothly' },
      { type: 'probe', name: 'Micro-Dissector Probe', role: 'Gentle indentation & palpation instrument', activationGesture: 'Contact surface to deform and assess compliance' },
    ],
    gestureInstructions: [
      { gesture: 'Move Tip to Surface', action: 'Palpate tissue softly with real-time elastic indentation' },
      { gesture: 'Pinch & Pull Gently', action: 'Grasp tissue cluster and retract toward green exposure target' },
      { gesture: 'Watch Strain Meter', action: 'Keep deformation strain below 75% (amber/crimson threshold)' },
      { gesture: 'Release Pinch', action: 'Allow tissue to relax elastically back to rest configuration' },
    ],
    successConditions: [
      'Expose and hold all 3 deep target zones inside safe retraction windows.',
      'Keep peak tissue strain below critical over-stretch limit.',
      'Maintain smooth traction with zero abrupt snapping events.',
    ],
    safetyBoundaries: [
      'Exceeding 85% simulated strain triggers an over-traction safety violation.',
      'Browser mode runs educational XPBD physics; connect local SofaPython3 adapter for LGPL-2.1 FEM comparison.',
    ],
    defaultWeights: { accuracy: 0.25, timeEfficiency: 0.15, stability: 0.20, safety: 0.25, completion: 0.15 },
    targetTimeSeconds: 120,
  },

  // ==================== PLAYABLE MODULE 7 ====================
  {
    id: 'basic-needle-manipulation',
    slug: 'needle-manipulation',
    specialtyId: 'basic-skills',
    title: 'Needle Manipulation',
    subtitle: 'Module 07 · Curved Suture Needle Wrist-Pronation Arc Drill',
    status: 'available',
    difficulty: 'Intermediate',
    estimatedMinutes: 7,
    physicsTier: 'surface-path',
    physicsDisclosure: 'Guided 3/8-circle curved needle pass kinematics across an incised dermal seam with wrist-roll alignment scoring and progressive suture loop rendering.',
    description: 'Grip a Mayo-Hegar needle driver with a thumb-index pinch, pierce glowing entry rings, rotate your wrist along a smooth pronation-supination arc across the dermal incision, and exit accurately through each paired target ring.',
    scenario: 'Close a 5-bite dermal laceration cleanly by executing five evenly spaced curved needle passes with deliberate wrist rotation and zero off-target tissue trauma.',
    previewAnatomy: 'tissue-pad',
    learningObjectives: [
      'Master pronation-supination wrist axial roll while driving a curved surgical needle.',
      'Pierce paired dermal entry and exit margins cleanly across a central incision.',
      'Build spatial accuracy and steady grip tension across five sequential suture loops.',
    ],
    requiredSkills: ['Wrist Rotation', 'Instrument Pick & Place', 'Thumb-Index Pinch'],
    instruments: [
      { type: 'needle_holder', name: 'Mayo-Hegar Needle Driver', role: 'Curved 3/8-circle suture needle driver', activationGesture: 'Pinch-hold to grip needle + wrist roll to drive arc' },
    ],
    gestureInstructions: [
      { gesture: 'Pinch-Hold', action: 'Arm needle driver grip over glowing Entry Ring' },
      { gesture: 'Wrist Supination / Roll', action: 'Arc curved needle smoothly across the dermal incision' },
      { gesture: 'Target Exit Ring', action: 'Guide needle tip cleanly through paired green Exit Ring' },
    ],
    successConditions: [
      'Complete all 5 paired entry-to-exit suture passes cleanly.',
      'Achieve >= 80% spatial and wrist-roll alignment accuracy.',
    ],
    safetyBoundaries: [
      'Needle engagement disarms automatically if hand opens or tracking is lost.',
    ],
    defaultWeights: { accuracy: 0.35, timeEfficiency: 0.15, stability: 0.20, safety: 0.15, completion: 0.15 },
    targetTimeSeconds: 110,
  },
  {
    id: 'basic-suturing-sim',
    slug: 'suturing-simulation',
    specialtyId: 'basic-skills',
    title: 'Suturing Simulation',
    subtitle: 'Interrupted Suture & Knot Tying',
    status: 'planned',
    difficulty: 'Advanced',
    estimatedMinutes: 12,
    physicsTier: 'xpbd-deformable',
    physicsDisclosure: 'Planned — requires coupled 1D Cosserat thread + soft-tissue collision constraints.',
    description: 'Perform simple interrupted skin closure with virtual suture thread tensioning and instrument-tied knots.',
    scenario: 'Planned milestone after soft-tissue and needle-driver subsystems mature.',
    previewAnatomy: 'tissue-pad',
    learningObjectives: ['Place evenly spaced suture bites', 'Tie square surgical knots with dual instruments'],
    requiredSkills: ['Needle Manipulation', 'Bimanual Dexterity'],
    instruments: [{ type: 'needle_holder', name: 'Needle Holder', role: 'Suture pass & knot tie', activationGesture: 'Bimanual pinch + roll' }],
    gestureInstructions: [{ gesture: 'Two-Hand Loop', action: 'Wrap thread around forceps jaws' }],
    successConditions: ['Close incision with uniform tension'],
    safetyBoundaries: ['Planned module — not yet playable'],
    defaultWeights: { accuracy: 0.30, timeEfficiency: 0.15, stability: 0.20, safety: 0.20, completion: 0.15 },
    targetTimeSeconds: 240,
  },
  {
    id: 'lap-pattern-cutting',
    slug: 'laparoscopic-pattern-cutting',
    specialtyId: 'laparoscopic',
    title: 'Laparoscopic Pattern Cutting',
    subtitle: 'Two-Handed Traction & Precision Circle Excision',
    status: 'in_development',
    difficulty: 'Advanced',
    estimatedMinutes: 10,
    physicsTier: 'xpbd-deformable',
    physicsDisclosure: 'In development — combines fulcrum kinematics with dynamic mesh-edge cleavage.',
    description: 'Apply counter-traction with left Maryland forceps while cutting along a marked circle with laparoscopic scissors.',
    scenario: 'FLS-inspired bimanual traction and cutting module currently in active prototyping.',
    previewAnatomy: 'tissue-pad',
    learningObjectives: ['Coordinate non-dominant counter-traction with dominant cutting'],
    requiredSkills: ['Laparoscopic Peg Transfer', 'Scissor Gesture Activation'],
    instruments: [{ type: 'scissors', name: 'Endo Shears', role: 'Circle excision', activationGesture: 'Scissor gesture' }],
    gestureInstructions: [{ gesture: 'Scissor Close', action: 'Advance cut along perimeter' }],
    successConditions: ['Excise circle within 2mm tolerance'],
    safetyBoundaries: ['In development — not yet playable'],
    defaultWeights: { accuracy: 0.35, timeEfficiency: 0.15, stability: 0.15, safety: 0.20, completion: 0.15 },
    targetTimeSeconds: 180,
  },
  {
    id: 'gen-wound-closure',
    slug: 'wound-closure-trainer',
    specialtyId: 'general',
    title: 'Wound Closure Trainer',
    subtitle: 'Layered Tissue Edge Approximation',
    status: 'in_development',
    difficulty: 'Intermediate',
    estimatedMinutes: 10,
    physicsTier: 'xpbd-deformable',
    physicsDisclosure: 'In development — leverages Module 5 XPBD membrane engine.',
    description: 'Approximate lacerated tissue margins symmetrically using forceps and closure clips.',
    scenario: 'Planned General Surgery workflow module.',
    previewAnatomy: 'tissue-pad',
    learningObjectives: ['Approximate wound edges without inversion'],
    requiredSkills: ['Incision Precision Trainer'],
    instruments: [{ type: 'forceps', name: 'Tissue Forceps', role: 'Edge approximation', activationGesture: 'Pinch' }],
    gestureInstructions: [{ gesture: 'Pinch & Align', action: 'Bring wound margins together' }],
    successConditions: ['Align all closure nodes'],
    safetyBoundaries: ['In development — not yet playable'],
    defaultWeights: { accuracy: 0.30, timeEfficiency: 0.15, stability: 0.20, safety: 0.20, completion: 0.15 },
    targetTimeSeconds: 150,
  },
  {
    id: 'gen-appendectomy',
    slug: 'appendectomy-simulation',
    specialtyId: 'general',
    title: 'Appendectomy Simulation',
    subtitle: 'Full Multi-Step Visceral Resection',
    status: 'planned',
    difficulty: 'Expert',
    estimatedMinutes: 18,
    physicsTier: 'xpbd-deformable',
    physicsDisclosure: 'Planned — requires multi-organ FEM/XPBD coupling and arterial clipping simulation.',
    description: 'Identify the mesoappendix, apply vascular clips, divide the base, and extract the specimen safely.',
    scenario: 'Long-term flagship multi-step operative scenario.',
    previewAnatomy: 'liver',
    learningObjectives: ['Identify anatomical planes and secure mesoappendiceal vessels'],
    requiredSkills: ['Laparoscopic Peg Transfer', 'Deformable Tissue Interaction'],
    instruments: [{ type: 'forceps', name: 'Laparoscopic Grasper', role: 'Retraction', activationGesture: 'Bimanual pinch' }],
    gestureInstructions: [{ gesture: 'Two-Hand Control', action: 'Retract and clip' }],
    successConditions: ['Complete resection with zero vessel injury'],
    safetyBoundaries: ['Planned module — not yet playable'],
    defaultWeights: { accuracy: 0.25, timeEfficiency: 0.15, stability: 0.15, safety: 0.30, completion: 0.15 },
    targetTimeSeconds: 360,
  },
  // ==================== PLAYABLE MODULE 8: CABG LIMA-TO-LAD BYPASS ====================
  {
    id: 'cardio-cabg-anastomosis',
    slug: 'cabg-coronary-bypass',
    specialtyId: 'cardiovascular',
    title: 'CABG: LIMA-to-LAD Coronary Bypass',
    subtitle: 'Module 08 · 4-Stage Off-Pump Beating-Heart Revascularization',
    status: 'available',
    difficulty: 'Advanced',
    estimatedMinutes: 10,
    physicsTier: 'surface-path',
    physicsDisclosure: 'Staged beating-heart epicardial simulation with synchronized Lead II ECG telemetry, mechanical stabilizer damping, micro-clamping, millimeter arteriotomy tracking, and LIMA-LAD suture anastomosis. Educational simulation only.',
    description: 'Perform a 4-stage off-pump coronary artery bypass procedure on a beating anterior epicardial field: lock the Octopus stabilizer over the stenotic LAD, apply proximal/distal Bulldog micro-clamps, execute a precision longitudinal arteriotomy, and complete a 4-stitch LIMA-to-LAD micro-anastomosis to restore distal coronary perfusion.',
    scenario: 'A critical mid-LAD atherosclerotic stenosis limits distal myocardial perfusion to 22%. Stabilize the beating anterior cardiac wall, isolate the LAD lumen, incise cleanly, and anastomose the Left Internal Mammary Artery (LIMA) graft to restore flow.',
    previewAnatomy: 'heart',
    learningObjectives: [
      'Stabilize a beating epicardial coronary target window safely prior to vessel incision.',
      'Isolate proximal and distal coronary segments with microvascular Bulldog clamps without injuring surrounding myocardium.',
      'Execute a millimeter-accurate longitudinal arteriotomy and circumferential LIMA-to-LAD micro-anastomosis.',
    ],
    requiredSkills: ['Hand Calibration', 'Incision Precision Trainer', 'Needle Manipulation'],
    instruments: [
      { type: 'forceps', name: 'Epicardial Stabilizer & Micro-Clamps', role: 'Stage 1 stabilization & Stage 2 proximal/distal clamping', activationGesture: 'Pinch-hold over target ring to lock' },
      { type: 'scalpel', name: 'Beaver Micro-Arteriotomy Blade', role: 'Stage 3 longitudinal LAD incision', activationGesture: 'Deliberate pinch-hold along mid-LAD axis' },
      { type: 'needle_holder', name: 'Castroviejo Micro-Needle Driver', role: 'Stage 4 7-0 Prolene LIMA-to-LAD suture anastomosis', activationGesture: 'Pinch + wrist supination roll at Heel, Left, Toe, Right' },
    ],
    gestureInstructions: [
      { gesture: 'Stage 1: Pinch at Center', action: 'Seat dual-foot Octopus stabilizer over mid-LAD window' },
      { gesture: 'Stage 2: Pinch Proximal & Distal', action: 'Apply Bulldog microvascular clamps to isolate lumen' },
      { gesture: 'Stage 3: Pinch-Trace LAD Axis', action: 'Perform longitudinal arteriotomy without straying onto myocardium' },
      { gesture: 'Stage 4: Pinch + Roll x4', action: 'Place Heel, Left, Toe & Right 7-0 Prolene stitches to restore 96% LAD flow' },
    ],
    successConditions: [
      'Complete all 4 CABG operative stages sequentially (10/10 checkpoints).',
      'Keep arteriotomy lateral deviation inside the LAD wall without myocardial hemorrhage.',
      'Restore distal LAD coronary flow to >= 90% on the cardiac telemetry monitor.',
    ],
    safetyBoundaries: [
      'Straying > 24 mm off the LAD axis during arteriotomy triggers myocardial injury & transient ECG ectopy.',
      'Educational cardiovascular training module — not clinically validated for surgical certification.',
    ],
    defaultWeights: { accuracy: 0.30, timeEfficiency: 0.10, stability: 0.20, safety: 0.25, completion: 0.15 },
    targetTimeSeconds: 180,
  },

  // ==================== PLAYABLE MODULE 9: CORONARY VESSEL MAPPING ====================
  {
    id: 'cardio-vessel-id',
    slug: 'vessel-identification',
    specialtyId: 'cardiovascular',
    title: 'Coronary & Great Vessel Mapping',
    subtitle: 'Module 09 · Beating 3D Heart Surgical Landmark & Valve Atlas',
    status: 'available',
    difficulty: 'Intermediate',
    estimatedMinutes: 7,
    physicsTier: 'anatomy-interactive',
    physicsDisclosure: 'Sculpted multi-chamber beating 3D human heart with synchronized Lead II ECG, X-ray internal valve annuli view, adjustable BPM/cardioplegia arrest, and 8-landmark probe identification.',
    description: 'Inspect and map all 8 major epicardial coronary and great-vessel surgical landmarks (LAD, LCx, RCA, Aortic Arch, Brachiocephalic Trunk, SVC, Pulmonary Trunk, LV Apex) on an anatomically sculpted beating 3D human heart with X-ray valve cutaway mode.',
    scenario: 'Pre-operative cardiovascular anatomical rehearsal requiring rapid, accurate localization of cannulation sites, aortic arch branches, and coronary bypass target territories on a live beating heart.',
    previewAnatomy: 'heart',
    learningObjectives: [
      'Distinguish LAD, LCx, and RCA epicardial arterial territories on a beating 3D human heart.',
      'Locate aortic arch supra-aortic branches, SVC cannulation zone, and internal valve annuli.',
      'Manipulate a 3D cardiac model hands-free with synchronized ECG & heart-rate controls.',
    ],
    requiredSkills: ['Hand Orbit & Zoom', 'Pointing Raycast Selection', 'Cardiac Anatomy'],
    instruments: [
      { type: 'probe', name: 'Cardiac Mapping Probe', role: 'Laser landmark tagging & vessel inspection', activationGesture: 'Point with right hand & pinch to tag prompted vessel' },
    ],
    gestureInstructions: [
      { gesture: 'Left Hand Move / Depth', action: 'Orbit the beating 3D heart 360 degrees & zoom smoothly' },
      { gesture: 'Right Hand Point', action: 'Aim cardiac probe onto epicardial vessels or arch trunks' },
      { gesture: 'Right Hand Pinch', action: 'Tag highlighted vessel to confirm surgical identification' },
    ],
    successConditions: [
      'Accurately identify all 8 epicardial coronary and great-vessel surgical landmarks.',
      'Achieve >= 80% first-attempt mapping accuracy.',
    ],
    safetyBoundaries: [
      'Toggle X-Ray mode to inspect Aortic, Mitral, Tricuspid, and Pulmonary valve annuli safely.',
    ],
    defaultWeights: { accuracy: 0.45, timeEfficiency: 0.15, stability: 0.10, safety: 0.05, completion: 0.25 },
    targetTimeSeconds: 120,
  },
  {
    id: 'neuro-precision-targeting',
    slug: 'neuro-precision-targeting',
    specialtyId: 'neurosurgery',
    title: 'Stereotactic Precision Targeting',
    subtitle: 'Delicate Sub-Millimeter Corridor Navigation',
    status: 'planned',
    difficulty: 'Expert',
    estimatedMinutes: 10,
    physicsTier: 'anatomy-interactive',
    physicsDisclosure: 'Planned — stereotactic corridor collision tolerances over cortical sulcus atlas.',
    description: 'Navigate a slender micro-probe along a safe sulcal trajectory without contacting eloquent cortex.',
    scenario: 'Planned neurosurgical navigation trainer.',
    previewAnatomy: 'brain',
    learningObjectives: ['Maintain tremor-free trajectory inside narrow neurosurgical corridors'],
    requiredSkills: ['Deformable Tissue Interaction'],
    instruments: [{ type: 'probe', name: 'Micro-Navigator', role: 'Trajectory guidance', activationGesture: 'Fine pinch hold' }],
    gestureInstructions: [{ gesture: 'Steady Depth Advance', action: 'Advance along illuminated vector' }],
    successConditions: ['Reach deep target with zero cortical violations'],
    safetyBoundaries: ['Planned module — not yet playable'],
    defaultWeights: { accuracy: 0.35, timeEfficiency: 0.10, stability: 0.25, safety: 0.20, completion: 0.10 },
    targetTimeSeconds: 150,
  },
  {
    id: 'ortho-pin-alignment',
    slug: 'bone-pin-alignment',
    specialtyId: 'orthopedic',
    title: 'Fracture Pin Alignment',
    subtitle: '3D Cortical Trajectory Alignment',
    status: 'planned',
    difficulty: 'Intermediate',
    estimatedMinutes: 9,
    physicsTier: 'rigid-rapier',
    physicsDisclosure: 'Planned — bi-planar fluoroscopy angle verification with rigid-body alignment.',
    description: 'Align virtual Kirschner guide wires across a simulated long-bone fracture using dual orthogonal views.',
    scenario: 'Planned Orthopedic training module.',
    previewAnatomy: 'bone',
    learningObjectives: ['Control multi-axis angular trajectory alignment'],
    requiredSkills: ['Instrument Pick & Place'],
    instruments: [{ type: 'probe', name: 'Guide Wire Driver', role: 'Angular alignment', activationGesture: 'Pinch + wrist orientation' }],
    gestureInstructions: [{ gesture: 'Tilt & Hold', action: 'Match dual-plane target axis' }],
    successConditions: ['Achieve <= 2 degree angular alignment'],
    safetyBoundaries: ['Planned module — not yet playable'],
    defaultWeights: { accuracy: 0.40, timeEfficiency: 0.15, stability: 0.20, safety: 0.10, completion: 0.15 },
    targetTimeSeconds: 150,
  },
  {
    id: 'dental-margin-trace',
    slug: 'cavity-margin-tracing',
    specialtyId: 'dental',
    title: 'Cavity Margin Tracing',
    subtitle: 'Micro-Scale Enamel Contour Precision',
    status: 'planned',
    difficulty: 'Intermediate',
    estimatedMinutes: 6,
    physicsTier: 'surface-path',
    physicsDisclosure: 'Planned — high-magnification dental occlusal contour tracing.',
    description: 'Trace fine restorative cavity margins at high magnification while controlling handpiece angulation.',
    scenario: 'Planned Dental Surgery psychomotor module.',
    previewAnatomy: 'bone',
    learningObjectives: ['Maintain micro-scale angular steadiness'],
    requiredSkills: ['Incision Precision Trainer'],
    instruments: [{ type: 'probe', name: 'Dental Handpiece', role: 'Contour tracing', activationGesture: 'Pinch engage' }],
    gestureInstructions: [{ gesture: 'Fine Pinch Trace', action: 'Follow enamel margin' }],
    successConditions: ['Trace margin within 1mm tolerance'],
    safetyBoundaries: ['Planned module — not yet playable'],
    defaultWeights: { accuracy: 0.40, timeEfficiency: 0.15, stability: 0.25, safety: 0.10, completion: 0.10 },
    targetTimeSeconds: 90,
  },
  {
    id: 'ophth-capsulorhexis',
    slug: 'capsulorhexis-path',
    specialtyId: 'ophthalmology',
    title: 'Capsulorhexis Micro-Path',
    subtitle: 'Ultra-Steady Circular Anterior Capsule Trace',
    status: 'planned',
    difficulty: 'Expert',
    estimatedMinutes: 8,
    physicsTier: 'surface-path',
    physicsDisclosure: 'Planned — tremor-filtered micro-scale circular trajectory trainer.',
    description: 'Execute a continuous curvilinear circular path under simulated ophthalmic microscope magnification.',
    scenario: 'Planned Ophthalmology fine-motor module.',
    previewAnatomy: 'eye',
    learningObjectives: ['Suppress physiological hand tremor during continuous circular motion'],
    requiredSkills: ['Incision Precision Trainer'],
    instruments: [{ type: 'forceps', name: 'Utrata Micro-Forceps', role: 'Circular tear control', activationGesture: 'Micro-pinch hold' }],
    gestureInstructions: [{ gesture: 'Slow Circular Pinch', action: 'Trace concentric ring smoothly' }],
    successConditions: ['Maintain circular symmetry without radial runout'],
    safetyBoundaries: ['Planned module — not yet playable'],
    defaultWeights: { accuracy: 0.40, timeEfficiency: 0.10, stability: 0.30, safety: 0.10, completion: 0.10 },
    targetTimeSeconds: 120,
  },
  // ==================== PLAYABLE MODULE 6 ====================
  {
    id: 'trauma-foreign-body',
    slug: 'foreign-body-extraction',
    specialtyId: 'emergency-trauma',
    title: 'Foreign Body Extraction',
    subtitle: 'Module 06 · Constrained Trauma Corridor Retrieval Under Timer',
    status: 'available',
    difficulty: 'Intermediate',
    estimatedMinutes: 6,
    physicsTier: 'rigid-rapier',
    physicsDisclosure: 'Constrained cylindrical trauma corridor collision detection with strict single-fragment pinch ownership and vertical extraction axis guidance.',
    description: 'Guide alligator retrieval forceps down a narrow anatomical trauma cavity, pinch deeply lodged metallic, glass, and cortical bone fragments, withdraw cleanly along the central vertical axis without touching surrounding walls, and deposit each specimen in the emerald basin.',
    scenario: 'Time-critical emergency trauma debridement requiring atraumatic retrieval of three deep foreign bodies without inducing cavity wall injury.',
    previewAnatomy: 'tissue-pad',
    learningObjectives: [
      'Navigate retrieval forceps cleanly inside a narrow vertical surgical corridor.',
      'Grasp irregular foreign fragments securely and withdraw vertically before lateral transit.',
      'Minimize cavity wall contacts and eliminate mid-air specimen drops.',
    ],
    requiredSkills: ['Instrument Pick & Place', '3D Depth Proxy Control', 'Corridor Awareness'],
    instruments: [
      { type: 'forceps', name: 'Alligator Retrieval Forceps', role: 'Deep corridor fragment extraction', activationGesture: 'Pinch & hold to secure fragment during vertical lift' },
    ],
    gestureInstructions: [
      { gesture: 'Center Over Cavity', action: 'Align tip inside the circular cyan corridor rim before descending' },
      { gesture: 'Pinch & Hold', action: 'Lock retrieval jaws onto metallic, glass, or bone fragment' },
      { gesture: 'Lift Vertically First', action: 'Clear the cavity rim cleanly to avoid crimson wall contacts' },
      { gesture: 'Release Over Basin', action: 'Open fingers over the emerald specimen basin to score extraction' },
    ],
    successConditions: [
      'Extract all 3 foreign fragments into the emerald specimen basin.',
      'Maintain <= 2 trauma cavity wall contacts.',
    ],
    safetyBoundaries: [
      'Do not drag fragments laterally while still recessed below the trauma cavity rim.',
    ],
    defaultWeights: { accuracy: 0.25, timeEfficiency: 0.25, stability: 0.15, safety: 0.20, completion: 0.15 },
    targetTimeSeconds: 95,
  },
];

export function getSpecialtyById(id: string): SurgicalSpecialtySpec | undefined {
  return SURGICAL_SPECIALTIES.find((s) => s.id === id);
}

export function getModulesBySpecialty(specialtyId: string): OperationModuleSpec[] {
  return OPERATION_MODULES.filter((m) => m.specialtyId === specialtyId);
}

export function getModuleById(moduleId: string): OperationModuleSpec | undefined {
  return OPERATION_MODULES.find((m) => m.id === moduleId || m.slug === moduleId);
}
