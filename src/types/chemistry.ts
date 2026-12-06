export type ChemistryField = 'theoretical' | 'inorganic' | 'organic';

export interface KeyReaction {
  label: string;
  equation: string;
  condition?: string;
  note: string;
}

export interface StudyPoint {
  heading: string;
  /** Supports {{cloze}} markers for Red-Sheet mode */
  summary: string;
  examTip?: string;
}

export interface ChemistryUnit {
  id: string;
  field: ChemistryField;
  order: number;
  title: string;
  subtitle: string;
  estimatedMinutes: number;
  importance: '頻出・最重要' | '重要' | '標準';
  points: StudyPoint[];
  reactions: KeyReaction[];
  pitfall: string;
}

export interface QuizQuestion {
  id: string;
  field: ChemistryField;
  unitId: string;
  difficulty: '基礎' | '標準' | '応用';
  question: string;
  choices: string[];
  correctIndex: number;
  explanation: string;
}

export interface FlashcardItem {
  id: string;
  field: ChemistryField;
  category: string;
  front: string;
  back: string;
  detail: string;
}

export interface OrganicNode {
  id: string;
  name: string;
  formula: string;
  group: string;
  functionalGroup: string;
  properties: string[];
  detectionTests: string[];
  x: number;
  y: number;
}

export interface OrganicEdge {
  from: string;
  to: string;
  reagent: string;
  reactionType: string;
  equation: string;
}

export type CationId =
  | 'Ag+'
  | 'Pb2+'
  | 'Cu2+'
  | 'Fe3+'
  | 'Al3+'
  | 'Zn2+'
  | 'Ba2+'
  | 'Ca2+'
  | 'Na+'
  | 'K+';

export type ReagentStepId =
  | 'HCl'
  | 'H2S_acid'
  | 'NH3_excess'
  | 'H2S_basic'
  | 'CO3_2minus';

export interface PrecipitateRecord {
  cation: CationId;
  formula: string;
  colorName: string;
  colorHex: string;
  step: ReagentStepId;
  equation: string;
  note: string;
}

export interface ComplexIonRecord {
  cation: CationId;
  formula: string;
  colorName: string;
  colorHex: string;
  equation: string;
}

export interface FlameColorRecord {
  cation: CationId;
  colorName: string;
  colorHex: string;
}

export interface QuizAttempt {
  questionId: string;
  selectedIndex: number;
  isCorrect: boolean;
  timestamp: number;
}

export type AppView = 'notes' | 'labs' | 'quiz' | 'flashcards';
export type LabKind = 'gas-equilibrium' | 'titration' | 'cation-separation' | 'organic-map';
