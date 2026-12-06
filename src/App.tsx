/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  Flame,
  FlaskConical,
  Minus,
  RotateCcw,
  RotateCw,
  Search,
  Shuffle,
} from 'lucide-react';

// ============================================================================
// 1. Types & Constants
// ============================================================================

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

export type AppView = 'notes' | 'labs' | 'quiz' | 'flashcards';
export type LabKind = 'gas-equilibrium' | 'titration' | 'cation-separation' | 'organic-map';
export type QuizScope = 'all' | ChemistryField | 'weak';

export const FIELD_LABELS = {
  theoretical: '理論化学',
  inorganic: '無機化学',
  organic: '有機化学',
} as const;

// ============================================================================
// 2. Pure Chemistry Simulation & Curriculum Logic
// ============================================================================

export const R_ATM = 0.082057; // L·atm / (mol·K)
export const R_SI = 8.31446; // J / (mol·K)

export type GasSolveTarget = 'P' | 'V' | 'n' | 'T';

export interface IdealGasInput {
  P_atm: number;
  V_L: number;
  n_mol: number;
  T_K: number;
  solveFor: GasSolveTarget;
}

export interface IdealGasResult {
  P_atm: number;
  P_kPa: number;
  V_L: number;
  n_mol: number;
  T_K: number;
  T_C: number;
  meanKineticEnergyFactor: number;
}

export function solveIdealGasLaw(input: IdealGasInput): IdealGasResult {
  const safeP = Math.max(0.05, input.P_atm);
  const safeV = Math.max(0.1, input.V_L);
  const safeN = Math.max(0.05, input.n_mol);
  const safeT = Math.max(50, input.T_K);

  let P = safeP;
  let V = safeV;
  let n = safeN;
  let T = safeT;

  switch (input.solveFor) {
    case 'P':
      P = (n * R_ATM * T) / V;
      break;
    case 'V':
      V = (n * R_ATM * T) / P;
      break;
    case 'n':
      n = (P * V) / (R_ATM * T);
      break;
    case 'T':
      T = (P * V) / (n * R_ATM);
      break;
  }

  const rawTc = Math.round(T - 273.15);
  return {
    P_atm: Number(P.toFixed(2)),
    P_kPa: Number((P * 101.325).toFixed(1)),
    V_L: Number(V.toFixed(2)),
    n_mol: Number(n.toFixed(2)),
    T_K: Number(T.toFixed(1)),
    T_C: Object.is(rawTc, -0) ? 0 : rawTc,
    meanKineticEnergyFactor: Number((T / 273.15).toFixed(2)),
  };
}

export interface HaberResult {
  yieldPercent: number;
  rateIndex: number;
  shiftDirection: 'right' | 'left' | 'neutral';
  tempEffectLabel: string;
  pressureEffectLabel: string;
  catalystEffectLabel: string;
}

export function computeHaberEquilibrium(
  tempC: number,
  pressureAtm: number,
  hasCatalyst: boolean
): HaberResult {
  const clampedT = Math.min(700, Math.max(200, tempC));
  const clampedP = Math.min(400, Math.max(10, pressureAtm));

  const tempK = clampedT + 273.15;
  const kpLog = 2070 / tempK - 4.7;
  const kpEff = Math.pow(10, kpLog);
  const driving = Math.sqrt(kpEff) * (clampedP / 50);
  const rawYield = (driving / (1 + driving)) * 96;
  const yieldPercent = Number(Math.min(96, Math.max(2, rawYield)).toFixed(1));

  const arrhenius = Math.exp(-3200 / tempK) * 1800;
  const pressureRateBoost = 0.6 + clampedP / 350;
  const catBoost = hasCatalyst ? 3.2 : 1.0;
  const rateIndex = Number(
    Math.min(100, Math.max(3, arrhenius * pressureRateBoost * catBoost)).toFixed(0)
  );

  let shiftDirection: 'right' | 'left' | 'neutral' = 'neutral';
  if (yieldPercent > 28) shiftDirection = 'right';
  else if (yieldPercent < 20) shiftDirection = 'left';

  const tempEffectLabel =
    clampedT < 400
      ? '低温のため発熱方向（右・NH₃生成）へ平衡移動。ただし反応速度は低下'
      : clampedT > 500
      ? '高温のため吸熱方向（左・分解）へ平衡移動し、平衡収率は低下'
      : '工業的最適温度帯（400〜500°C）：反応速度と平衡収率の折衷域';

  const pressureEffectLabel =
    clampedP >= 200
      ? '高圧のため気体分子数が減少する方向（4 mol → 2 mol・右）へ平衡移動'
      : '低〜中圧域：分子数が増える方向（左）が相対的に有利';

  const catalystEffectLabel = hasCatalyst
    ? '四酸化三鉄系触媒あり：活性化エネルギーを下げ反応速度を大幅に向上（平衡収率は不変）'
    : '触媒なし：平衡位置自体は同じだが、平衡到達までの時間が非常に長い';

  return {
    yieldPercent,
    rateIndex,
    shiftDirection,
    tempEffectLabel,
    pressureEffectLabel,
    catalystEffectLabel,
  };
}

export type AcidStrength = 'strong' | 'weak';
export type BaseStrength = 'strong' | 'weak';

export interface TitrationConfig {
  acidType: AcidStrength;
  acidConcM: number;
  acidVolMl: number;
  baseType: BaseStrength;
  baseConcM: number;
}

export interface TitrationPoint {
  baseVolMl: number;
  pH: number;
}

export interface TitrationResult {
  points: TitrationPoint[];
  equivalenceVolMl: number;
  equivalencePh: number;
  recommendedIndicator: string;
  indicatorReason: string;
}

export function computeTitrationCurve(config: TitrationConfig): TitrationResult {
  const Ca = Math.max(0.01, config.acidConcM);
  const Va = Math.max(5, config.acidVolMl);
  const Cb = Math.max(0.01, config.baseConcM);
  const Kw = 1e-14;
  const Ka = 1.8e-5;
  const Kb = 1.8e-5;

  const eqVol = (Ca * Va) / Cb;
  const maxVol = eqVol * 2;
  const steps = 60;
  const points: TitrationPoint[] = [];

  const solvePhAtVolume = (Vb: number): number => {
    const Vtot = Va + Vb;
    const caEff = (Ca * Va) / Vtot;
    const cbEff = (Cb * Vb) / Vtot;

    let low = 0;
    let high = 14;
    for (let iter = 0; iter < 50; iter++) {
      const mid = (low + high) / 2;
      const h = Math.pow(10, -mid);
      const oh = Kw / h;

      const anion =
        config.acidType === 'strong' ? caEff : caEff * (Ka / (h + Ka));
      const cation =
        config.baseType === 'strong'
          ? cbEff
          : cbEff * ((Kb * h) / (Kw + Kb * h));

      const netCharge = h + cation - (oh + anion);
      if (netCharge > 0) {
        low = mid;
      } else {
        high = mid;
      }
    }
    return Number(((low + high) / 2).toFixed(2));
  };

  for (let i = 0; i <= steps; i++) {
    const Vb = (maxVol * i) / steps;
    points.push({
      baseVolMl: Number(Vb.toFixed(2)),
      pH: solvePhAtVolume(Vb),
    });
  }

  const eqPh = solvePhAtVolume(eqVol);

  let recommendedIndicator = 'フェノールフタレイン / メチルオレンジ両方可';
  let indicatorReason =
    '強酸と強塩基の中和では中和点付近でpHが急激に跳躍する（pH 3〜11）ため、両方の指示薬が使えます。';

  if (config.acidType === 'weak' && config.baseType === 'strong') {
    recommendedIndicator = 'フェノールフタレイン（変色域 pH 8.0〜9.8）';
    indicatorReason =
      '弱酸と強塩基の塩は加水分解して塩基性（pH > 7）を示すため、塩基性側に変色域をもつフェノールフタレインが適しています。';
  } else if (config.acidType === 'strong' && config.baseType === 'weak') {
    recommendedIndicator = 'メチルオレンジ（変色域 pH 3.1〜4.4）';
    indicatorReason =
      '強酸と弱塩基の塩は加水分解して酸性（pH < 7）を示すため、酸性側に変色域をもつメチルオレンジが適しています。';
  } else if (config.acidType === 'weak' && config.baseType === 'weak') {
    recommendedIndicator = '適した単一指示薬なし（pH計を使用）';
    indicatorReason =
      '弱酸と弱塩基の中和では中和点付近のpHジャンプが緩やかなため、指示薬での終点判定が困難です。';
  }

  return {
    points,
    equivalenceVolMl: Number(eqVol.toFixed(1)),
    equivalencePh: eqPh,
    recommendedIndicator,
    indicatorReason,
  };
}

export interface CationMeta {
  id: CationId;
  name: string;
  solutionColor: string;
  solutionHex: string;
  flame?: FlameColorRecord;
}

export const CATION_CATALOG: CationMeta[] = [
  { id: 'Ag+', name: '銀イオン Ag⁺', solutionColor: '無色', solutionHex: '#E2E8F0' },
  { id: 'Pb2+', name: '鉛(II)イオン Pb²⁺', solutionColor: '無色', solutionHex: '#E2E8F0' },
  {
    id: 'Cu2+',
    name: '銅(II)イオン Cu²⁺',
    solutionColor: '青色',
    solutionHex: '#38BDF8',
    flame: { cation: 'Cu2+', colorName: '青緑色', colorHex: '#10B981' },
  },
  { id: 'Fe3+', name: '鉄(III)イオン Fe³⁺', solutionColor: '黄褐色', solutionHex: '#F59E0B' },
  { id: 'Al3+', name: 'アルミニウムイオン Al³⁺', solutionColor: '無色', solutionHex: '#E2E8F0' },
  { id: 'Zn2+', name: '亜鉛イオン Zn²⁺', solutionColor: '無色', solutionHex: '#E2E8F0' },
  {
    id: 'Ba2+',
    name: 'バリウムイオン Ba²⁺',
    solutionColor: '無色',
    solutionHex: '#E2E8F0',
    flame: { cation: 'Ba2+', colorName: '黄緑色', colorHex: '#84CC16' },
  },
  {
    id: 'Ca2+',
    name: 'カルシウムイオン Ca²⁺',
    solutionColor: '無色',
    solutionHex: '#E2E8F0',
    flame: { cation: 'Ca2+', colorName: '橙赤色', colorHex: '#F97316' },
  },
  {
    id: 'Na+',
    name: 'ナトリウムイオン Na⁺',
    solutionColor: '無色',
    solutionHex: '#E2E8F0',
    flame: { cation: 'Na+', colorName: '黄色', colorHex: '#EAB308' },
  },
  {
    id: 'K+',
    name: 'カリウムイオン K⁺',
    solutionColor: '無色',
    solutionHex: '#E2E8F0',
    flame: { cation: 'K+', colorName: '赤紫色', colorHex: '#A855F7' },
  },
];

export interface CationExperimentResult {
  precipitates: PrecipitateRecord[];
  complexIons: ComplexIonRecord[];
  remainingIons: CationId[];
  flames: FlameColorRecord[];
}

export function evaluateCationExperiment(
  selectedCations: CationId[],
  appliedSteps: ReagentStepId[]
): CationExperimentResult {
  const remaining = new Set<CationId>(selectedCations);
  const precipitates: PrecipitateRecord[] = [];
  const complexIons: ComplexIonRecord[] = [];

  for (const step of appliedSteps) {
    if (step === 'HCl') {
      if (remaining.has('Ag+')) {
        remaining.delete('Ag+');
        precipitates.push({
          cation: 'Ag+',
          formula: 'AgCl↓',
          colorName: '白色沈殿',
          colorHex: '#F8FAFC',
          step,
          equation: 'Ag⁺ + Cl⁻ → AgCl↓',
          note: '希硝酸に不溶、過剰のNH₃水に[Ag(NH₃)₂]⁺として溶解',
        });
      }
      if (remaining.has('Pb2+')) {
        remaining.delete('Pb2+');
        precipitates.push({
          cation: 'Pb2+',
          formula: 'PbCl₂↓',
          colorName: '白色沈殿',
          colorHex: '#F1F5F9',
          step,
          equation: 'Pb²⁺ + 2Cl⁻ → PbCl₂↓',
          note: '熱水に可溶（AgClとの見分けポイント）',
        });
      }
    }

    if (step === 'H2S_acid') {
      if (remaining.has('Cu2+')) {
        remaining.delete('Cu2+');
        precipitates.push({
          cation: 'Cu2+',
          formula: 'CuS↓',
          colorName: '黒色沈殿',
          colorHex: '#1E293B',
          step,
          equation: 'Cu²⁺ + H₂S → CuS↓ + 2H⁺',
          note: '酸性条件でもS²⁻濃度が小さくて沈殿する（溶解度積が極めて小さい）',
        });
      }
      if (remaining.has('Pb2+')) {
        remaining.delete('Pb2+');
        precipitates.push({
          cation: 'Pb2+',
          formula: 'PbS↓',
          colorName: '黒色沈殿',
          colorHex: '#1E293B',
          step,
          equation: 'Pb²⁺ + H₂S → PbS↓ + 2H⁺',
          note: '熱水に残ったPb²⁺も酸性H₂Sで黒色沈殿',
        });
      }
      if (remaining.has('Ag+')) {
        remaining.delete('Ag+');
        precipitates.push({
          cation: 'Ag+',
          formula: 'Ag₂S↓',
          colorName: '黒色沈殿',
          colorHex: '#1E293B',
          step,
          equation: '2Ag⁺ + H₂S → Ag₂S↓ + 2H⁺',
          note: 'HCl操作を省いた場合は硫化銀として沈殿',
        });
      }
    }

    if (step === 'NH3_excess') {
      if (remaining.has('Fe3+')) {
        remaining.delete('Fe3+');
        precipitates.push({
          cation: 'Fe3+',
          formula: 'Fe(OH)₃↓',
          colorName: '赤褐色沈殿',
          colorHex: '#9A3412',
          step,
          equation: 'Fe³⁺ + 3NH₃ + 3H₂O → Fe(OH)₃↓ + 3NH₄⁺',
          note: '過剰のNH₃でもNaOHでも溶けない',
        });
      }
      if (remaining.has('Al3+')) {
        remaining.delete('Al3+');
        precipitates.push({
          cation: 'Al3+',
          formula: 'Al(OH)₃↓',
          colorName: '白色ゲル状沈殿',
          colorHex: '#F8FAFC',
          step,
          equation: 'Al³⁺ + 3NH₃ + 3H₂O → Al(OH)₃↓ + 3NH₄⁺',
          note: '過剰のNaOHには溶けるが、過剰のNH₃水には溶けない',
        });
      }
      if (remaining.has('Zn2+')) {
        complexIons.push({
          cation: 'Zn2+',
          formula: '[Zn(NH₃)₄]²⁺',
          colorName: '無色溶液（錯イオン）',
          colorHex: '#E0F2FE',
          equation: 'Zn(OH)₂ + 4NH₃ → [Zn(NH₃)₄]²⁺ + 2OH⁻',
        });
      }
      if (remaining.has('Cu2+')) {
        complexIons.push({
          cation: 'Cu2+',
          formula: '[Cu(NH₃)₄]²⁺',
          colorName: '深青色溶液（錯イオン）',
          colorHex: '#1D4ED8',
          equation: 'Cu(OH)₂ + 4NH₃ → [Cu(NH₃)₄]²⁺ + 2OH⁻',
        });
      }
      if (remaining.has('Ag+')) {
        complexIons.push({
          cation: 'Ag+',
          formula: '[Ag(NH₃)₂]⁺',
          colorName: '無色溶液（錯イオン）',
          colorHex: '#E0F2FE',
          equation: 'Ag₂O + 4NH₃ + H₂O → 2[Ag(NH₃)₂]⁺ + 2OH⁻',
        });
      }
    }

    if (step === 'H2S_basic') {
      if (remaining.has('Zn2+')) {
        remaining.delete('Zn2+');
        precipitates.push({
          cation: 'Zn2+',
          formula: 'ZnS↓',
          colorName: '白色沈殿',
          colorHex: '#F8FAFC',
          step,
          equation: '[Zn(NH₃)₄]²⁺ + S²⁻ → ZnS↓ + 4NH₃',
          note: '塩基性にするとS²⁻濃度が増え、ZnSが白色沈殿（唯一の白色硫化物）',
        });
      }
      if (remaining.has('Fe3+')) {
        remaining.delete('Fe3+');
        precipitates.push({
          cation: 'Fe3+',
          formula: 'FeS↓ / Fe₂S₃↓',
          colorName: '黒色沈殿',
          colorHex: '#1E293B',
          step,
          equation: '2Fe³⁺ + 3S²⁻ → Fe₂S₃↓',
          note: '塩基性条件下では鉄硫化物も沈殿',
        });
      }
    }

    if (step === 'CO3_2minus') {
      if (remaining.has('Ba2+')) {
        remaining.delete('Ba2+');
        precipitates.push({
          cation: 'Ba2+',
          formula: 'BaCO₃↓',
          colorName: '白色沈殿',
          colorHex: '#F8FAFC',
          step,
          equation: 'Ba²⁺ + CO₃²⁻ → BaCO₃↓',
          note: '2族炭酸塩は水難溶。希酢酸・希塩酸にCO₂を出して溶ける',
        });
      }
      if (remaining.has('Ca2+')) {
        remaining.delete('Ca2+');
        precipitates.push({
          cation: 'Ca2+',
          formula: 'CaCO₃↓',
          colorName: '白色沈殿',
          colorHex: '#F8FAFC',
          step,
          equation: 'Ca²⁺ + CO₃²⁻ → CaCO₃↓',
          note: '石灰石・大理石の主成分。塩酸でCO₂を発生',
        });
      }
    }
  }

  const remainingIons = Array.from(remaining);
  const flames: FlameColorRecord[] = [];
  for (const ion of remainingIons) {
    const meta = CATION_CATALOG.find((c) => c.id === ion);
    if (meta?.flame) flames.push(meta.flame);
  }

  return {
    precipitates,
    complexIons,
    remainingIons,
    flames,
  };
}

export interface StudyStats {
  totalUnits: number;
  masteredUnits: number;
  overallPercent: number;
  byField: Record<ChemistryField, { total: number; mastered: number; percent: number }>;
}

export function computeMasteryStats(
  units: ChemistryUnit[],
  masteredIds: string[]
): StudyStats {
  const masteredSet = new Set(masteredIds);
  const fields: ChemistryField[] = ['theoretical', 'inorganic', 'organic'];

  const byField = {
    theoretical: { total: 0, mastered: 0, percent: 0 },
    inorganic: { total: 0, mastered: 0, percent: 0 },
    organic: { total: 0, mastered: 0, percent: 0 },
  };

  for (const unit of units) {
    byField[unit.field].total += 1;
    if (masteredSet.has(unit.id)) {
      byField[unit.field].mastered += 1;
    }
  }

  for (const f of fields) {
    const { total, mastered } = byField[f];
    byField[f].percent = total === 0 ? 0 : Math.round((mastered / total) * 100);
  }

  const totalUnits = units.length;
  const masteredUnits = units.filter((u) => masteredSet.has(u.id)).length;
  const overallPercent =
    totalUnits === 0 ? 0 : Math.round((masteredUnits / totalUnits) * 100);

  return {
    totalUnits,
    masteredUnits,
    overallPercent,
    byField,
  };
}

export function filterQuizQuestions(
  questions: QuizQuestion[],
  field: ChemistryField | 'all' | 'weak',
  weakQuestionIds: string[]
): QuizQuestion[] {
  if (field === 'all') return questions;
  if (field === 'weak') {
    const weakSet = new Set(weakQuestionIds);
    return questions.filter((q) => weakSet.has(q.id));
  }
  return questions.filter((q) => q.field === field);
}

export function shuffleQuestions<T>(items: T[], rng: () => number = Math.random): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

// ============================================================================
// 3. Organic Reaction Map Data
// ============================================================================

export const ALIPHATIC_NODES: OrganicNode[] = [
  {
    id: 'acetylene',
    name: 'アセチレン',
    formula: 'HC≡CH',
    group: 'アルキン',
    functionalGroup: '三重結合',
    properties: ['CaC₂ + 2H₂O で発生', '銀アセチリド（白色沈殿）をつくる'],
    detectionTests: ['臭素水の脱色', 'アンモニア性硝酸銀で白色沈殿'],
    x: 95,
    y: 80,
  },
  {
    id: 'ethylene',
    name: 'エチレン',
    formula: 'CH₂=CH₂',
    group: 'アルケン',
    functionalGroup: '二重結合',
    properties: ['エタノールを濃硫酸と160〜170℃加熱で生成', '付加重合でポリエチレン'],
    detectionTests: ['臭素水(Br₂)の赤褐色脱色', '過マンガン酸カリウム脱色'],
    x: 95,
    y: 235,
  },
  {
    id: 'ethanol',
    name: 'エタノール',
    formula: 'CH₃CH₂OH',
    group: '第1級アルコール',
    functionalGroup: 'ヒドロキシ基 (-OH)',
    properties: ['Naと反応してH₂発生', '水と任意の割合で混ざる'],
    detectionTests: ['ヨードホルム反応 陽性（CHI₃ 黄色沈殿）'],
    x: 410,
    y: 235,
  },
  {
    id: 'ether',
    name: 'ジエチルエーテル',
    formula: 'C₂H₅-O-C₂H₅',
    group: 'エーテル',
    functionalGroup: 'エーテル結合 (-O-)',
    properties: ['エタノールを濃硫酸と130〜140℃加熱（分子間脱水）', '沸点が低く引火性'],
    detectionTests: ['Naと反応しない（アルコールとの区別）'],
    x: 410,
    y: 380,
  },
  {
    id: 'acetaldehyde',
    name: 'アセトアルデヒド',
    formula: 'CH₃CHO',
    group: 'アルデヒド',
    functionalGroup: 'ホルミル基 (-CHO)',
    properties: ['強い還元性', '沸点20℃で揮発性が高い'],
    detectionTests: ['銀鏡反応 陽性', 'フェーリング反応 陽性(Cu₂O赤)', 'ヨードホルム反応 陽性'],
    x: 725,
    y: 100,
  },
  {
    id: 'acetic-acid',
    name: '酢酸',
    formula: 'CH₃COOH',
    group: 'カルボン酸',
    functionalGroup: 'カルボキシ基 (-COOH)',
    properties: ['弱酸だが炭酸より強い（NaHCO₃とCO₂発生）', '氷酢酸（融点16.7℃）'],
    detectionTests: ['NaHCO₃水溶液で発泡(CO₂)', '銀鏡反応は陰性'],
    x: 1025,
    y: 100,
  },
  {
    id: 'ethyl-acetate',
    name: '酢酸エチル',
    formula: 'CH₃COOC₂H₅',
    group: 'エステル',
    functionalGroup: 'エステル結合 (-COO-)',
    properties: ['果実臭・水に難溶で浮く', 'NaOHで不可逆的にけん化'],
    detectionTests: ['加水分解で酢酸とエタノールを生成'],
    x: 1025,
    y: 300,
  },
];

export const ALIPHATIC_EDGES: OrganicEdge[] = [
  {
    from: 'acetylene',
    to: 'ethylene',
    reagent: 'H₂ / 触媒',
    reactionType: '付加反応',
    equation: 'C₂H₂ + H₂ → C₂H₄',
  },
  {
    from: 'acetylene',
    to: 'acetaldehyde',
    reagent: 'H₂O / Hg²⁺(H₂SO₄)',
    reactionType: '水和反応（互変異性）',
    equation: 'HC≡CH + H₂O → [CH₂=CHOH] → CH₃CHO',
  },
  {
    from: 'ethylene',
    to: 'ethanol',
    reagent: 'H₂O / リン酸触媒',
    reactionType: '付加反応（水和）',
    equation: 'CH₂=CH₂ + H₂O → C₂H₅OH',
  },
  {
    from: 'ethanol',
    to: 'ethylene',
    reagent: '濃H₂SO₄ / 160〜170℃',
    reactionType: '分子内脱水',
    equation: 'C₂H₅OH → CH₂=CH₂ + H₂O',
  },
  {
    from: 'ethanol',
    to: 'ether',
    reagent: '濃H₂SO₄ / 130〜140℃',
    reactionType: '分子間脱水',
    equation: '2C₂H₅OH → C₂H₅OC₂H₅ + H₂O',
  },
  {
    from: 'ethanol',
    to: 'acetaldehyde',
    reagent: 'K₂Cr₂O₇(酸性) または CuO加熱',
    reactionType: '酸化反応',
    equation: 'C₂H₅OH + [O] → CH₃CHO + H₂O',
  },
  {
    from: 'acetaldehyde',
    to: 'acetic-acid',
    reagent: 'K₂Cr₂O₇(酸性) / O₂',
    reactionType: '酸化反応',
    equation: 'CH₃CHO + [O] → CH₃COOH',
  },
  {
    from: 'acetic-acid',
    to: 'ethyl-acetate',
    reagent: 'C₂H₅OH + 濃H₂SO₄',
    reactionType: 'エステル化（可逆）',
    equation: 'CH₃COOH + C₂H₅OH ⇌ CH₃COOC₂H₅ + H₂O',
  },
  {
    from: 'ethyl-acetate',
    to: 'ethanol',
    reagent: 'NaOH aq 加熱（けん化）',
    reactionType: 'けん化（不可逆）',
    equation: 'CH₃COOC₂H₅ + NaOH → CH₃COONa + C₂H₅OH',
  },
];

export const AROMATIC_NODES: OrganicNode[] = [
  {
    id: 'benzene',
    name: 'ベンゼン',
    formula: 'C₆H₆',
    group: '芳香族炭化水素',
    functionalGroup: '共役二重結合環',
    properties: ['正六角形平面構造', '置換反応が起きやすい（C-C結合長すべて等しい）'],
    detectionTests: ['すすを多く出して燃焼'],
    x: 95,
    y: 220,
  },
  {
    id: 'nitrobenzene',
    name: 'ニトロベンゼン',
    formula: 'C₆H₅-NO₂',
    group: '芳香族ニトロ化合物',
    functionalGroup: 'ニトロ基 (-NO₂)',
    properties: ['淡黄色油状液体・水に溶けず下に沈む', 'アーモンド様臭気'],
    detectionTests: ['混酸（濃HNO₃+濃H₂SO₄）で合成'],
    x: 410,
    y: 95,
  },
  {
    id: 'aniline',
    name: 'アニリン',
    formula: 'C₆H₅-NH₂',
    group: '芳香族アミン',
    functionalGroup: 'アミノ基 (-NH₂)',
    properties: ['弱塩基（塩酸に溶けてアニリン塩酸塩）', '空気酸化で褐色化'],
    detectionTests: ['さらし粉水溶液で赤紫色呈色', 'K₂Cr₂O₇酸性でアニリンブラック'],
    x: 725,
    y: 95,
  },
  {
    id: 'diazonium',
    name: '塩化ベンゼンジアゾニウム',
    formula: '[C₆H₅-N₂⁺]Cl⁻',
    group: 'ジアゾニウム塩',
    functionalGroup: 'ジアゾ基 (-N₂⁺)',
    properties: ['0〜5℃以下で合成・保存', '加温するとN₂を出してフェノールへ分解'],
    detectionTests: ['5℃以下で安定、室温で発泡(N₂)'],
    x: 1025,
    y: 95,
  },
  {
    id: 'azo-dye',
    name: 'p-ヒドロキシアゾベンゼン',
    formula: 'C₆H₅-N=N-C₆H₄-OH',
    group: 'アゾ化合物',
    functionalGroup: 'アゾ基 (-N=N-)',
    properties: ['赤橙色のアゾ染料', 'ジアゾカップリングで生成'],
    detectionTests: ['鮮やかな赤橙色沈殿'],
    x: 1025,
    y: 345,
  },
  {
    id: 'chlorobenzene',
    name: 'クロロベンゼン / クメン',
    formula: 'C₆H₅-Cl / C₆H₅-CH(CH₃)₂',
    group: '中間体',
    functionalGroup: 'ハロゲン / イソプロピル基',
    properties: ['高温高圧NaOH法（クロロベンゼン）', 'クメン法（プロペン付加＋酸化）'],
    detectionTests: ['工業的フェノール合成経路'],
    x: 410,
    y: 345,
  },
  {
    id: 'phenol',
    name: 'フェノール',
    formula: 'C₆H₅-OH',
    group: 'フェノール類',
    functionalGroup: 'フェノール性ヒドロキシ基',
    properties: ['極めて弱い酸（炭酸より弱い）', 'NaOHに溶けるがNaHCO₃には不溶'],
    detectionTests: ['FeCl₃水溶液で青紫色呈色', 'Br₂水で2,4,6-トリブロモフェノール(白)'],
    x: 725,
    y: 345,
  },
];

export const AROMATIC_EDGES: OrganicEdge[] = [
  {
    from: 'benzene',
    to: 'nitrobenzene',
    reagent: '濃HNO₃ + 濃H₂SO₄ (混酸)',
    reactionType: 'ニトロ化（置換）',
    equation: 'C₆H₆ + HNO₃ → C₆H₅NO₂ + H₂O',
  },
  {
    from: 'nitrobenzene',
    to: 'aniline',
    reagent: 'Sn + HCl → NaOH',
    reactionType: '還元反応',
    equation: 'C₆H₅NO₂ + 6[H] → C₆H₅NH₂ + 2H₂O',
  },
  {
    from: 'aniline',
    to: 'diazonium',
    reagent: 'NaNO₂ + HCl (0〜5℃)',
    reactionType: 'ジアゾ化',
    equation: 'C₆H₅NH₂ + 2HCl + NaNO₂ → C₆H₅N₂⁺Cl⁻ + NaCl + 2H₂O',
  },
  {
    from: 'diazonium',
    to: 'azo-dye',
    reagent: 'ナトリウムフェノキシド',
    reactionType: 'ジアゾカップリング',
    equation: 'C₆H₅N₂⁺Cl⁻ + C₆H₅ONa → C₆H₅-N=N-C₆H₄-OH + NaCl',
  },
  {
    from: 'diazonium',
    to: 'phenol',
    reagent: 'H₂O / 加熱 (>5℃)',
    reactionType: '加水分解',
    equation: 'C₆H₅N₂⁺Cl⁻ + H₂O → C₆H₅OH + N₂↑ + HCl',
  },
  {
    from: 'benzene',
    to: 'chlorobenzene',
    reagent: 'Cl₂/FeCl₃ または プロペン',
    reactionType: '置換 / アルキル化',
    equation: 'C₆H₆ + CH₂=CHCH₃ → C₆H₅CH(CH₃)₂ (クメン)',
  },
  {
    from: 'chlorobenzene',
    to: 'phenol',
    reagent: 'NaOH高温高圧→H⁺ / O₂酸化→H⁺',
    reactionType: 'クメン法 / アルカリ融解',
    equation: 'クメン + O₂ → クメンヒドロペルオキシド → フェノール + アセトン',
  },
];

// ============================================================================
// 4. Curriculum Data (19 Units)
// ============================================================================

export const CHEMISTRY_UNITS: ChemistryUnit[] = [
  // 理論化学 (7 Units)
  {
    id: 'theo-1',
    field: 'theoretical',
    order: 1,
    title: '原子構造・周期表・化学結合',
    subtitle: '電子配置、イオン化エネルギー、共有結合・水素結合・結晶格子',
    estimatedMinutes: 15,
    importance: '頻出・最重要',
    points: [
      {
        heading: '周期表のトレンド',
        summary:
          '第一イオン化エネルギーは同周期では右へ行くほど{{増加}}し（{{希ガス}}が最大）、同族では下へ行くほど{{減少}}する。電気陰性度は{{F}}（フッ素）が最大で、希ガスは通常含めない。',
        examTip: '電子親和力はハロゲンが最大（特にClがFよりわずかに大きい点に注意）。',
      },
      {
        heading: '化学結合と結晶の種類',
        summary:
          '{{イオン結晶}}（NaClなど）は融点が高く、液体・水溶液で電気を通すが固体では通さない。{{共有結合結晶}}（ダイヤモンド、SiO₂、SiC）は極めて硬く融点が高い。{{金属結晶}}は自由電子により展性・延性と電気伝導性を示す。',
      },
      {
        heading: '分子間力と水素結合',
        summary:
          '極性分子や無極性分子間に働くファンデルワールス力に加え、電気陰性度の大きい{{F・O・N}}に結合したH原子間には強い{{水素結合}}が働く。このためH₂O、HF、NH₃は同族水素化物中で沸点が異常に高い。',
      },
    ],
    reactions: [
      {
        label: '電気陰性度・結合の極性',
        equation: 'H₂O（折れ線形・極性分子） vs CO₂（直線形・無極性分子）',
        note: '結合に極性があっても分子全体で打ち消し合うと無極性分子になる。',
      },
      {
        label: '配位結合の代表例',
        equation: 'NH₃ + H⁺ → NH₄⁺ / H₂O + H⁺ → H₃O⁺',
        note: '非共有電子対を一方の原子から提供してつくる結合。形成後は共有結合と区別できない。',
      },
    ],
    pitfall:
      '「分子結晶」の氷やドライアイスは、融解時に共有結合が切れるのではなく「分子間力・水素結合」が切れる。共有結合結晶と混同しないこと。',
  },
  {
    id: 'theo-2',
    field: 'theoretical',
    order: 2,
    title: '物質量(mol)と量的関係',
    subtitle: 'アボガドロ定数、モル質量、モル濃度、化学反応式の係数比',
    estimatedMinutes: 12,
    importance: '頻出・最重要',
    points: [
      {
        heading: '物質量(mol)の3つの換算',
        summary:
          '1 molの粒子数はアボガドロ定数{{6.02 × 10²³ /mol}}個、標準状態（0℃, 1.013×10⁵ Pa）の理想気体1 molの体積は{{22.4 L}}である。質量[g]を{{モル質量[g/mol]}}で割ると物質量[mol]が求まる。',
      },
      {
        heading: '濃度換算の公式',
        summary:
          'モル濃度 c [mol/L] = 溶質[mol] / 溶液[L]。質量パーセント濃度 w [%] と密度 d [g/cm³]、モル質量 M から求める式は c = {{1000dw / (100M) = 10dw / M}} である。',
        examTip: '溶液1 L = 1000 cm³ を基準に「溶液質量 1000d [g] × (w/100) ÷ M」で導出すると丸暗記不要。',
      },
      {
        heading: '過不足のある反応（制限試薬）',
        summary:
          '反応物A・Bの物質量を与えたら、それぞれ係数で割った値が{{小さい方}}が完全に消費される（過不足の基準）。',
      },
    ],
    reactions: [
      {
        label: 'プロパンの完全燃焼',
        equation: 'C₃H₈ + 5O₂ → 3CO₂ + 4H₂O',
        note: '化学反応式の係数比 = 物質量(mol)の比 = 同温同圧における気体の体積比（質量比ではない）。',
      },
    ],
    pitfall:
      '溶液の「密度 d [g/cm³]」は「溶液1 cm³の質量」であり、溶質や溶媒単体の質量ではない。また体積モル濃度の分母は「溶媒」ではなく「溶液全体」の体積[L]。',
  },
  {
    id: 'theo-3',
    field: 'theoretical',
    order: 3,
    title: '気体の状態方程式・蒸気圧',
    subtitle: 'ボイル・シャルルの法則、PV=nRT、分圧の法則、気液平衡',
    estimatedMinutes: 18,
    importance: '頻出・最重要',
    points: [
      {
        heading: '理想気体の状態方程式',
        summary:
          '気体の圧力 P、体積 V、物質量 n、絶対温度 T（= セルシウス温度 + {{273}}）の間には {{PV = nRT}} が成り立つ。気体定数 R = 8.31 × 10³ Pa·L/(mol·K) または {{0.082}} atm·L/(mol·K)。',
      },
      {
        heading: '混合気体とドルトンの分圧の法則',
        summary:
          '混合気体の全圧は各成分気体の分圧の和に等しく、各成分の分圧は全圧に{{モル分率}}を掛けた値になる（P_A = P_全 × n_A / n_全）。',
      },
      {
        heading: '飽和蒸気圧と気液平衡',
        summary:
          '飽和蒸気圧は物質の種類と{{温度}}のみによって決まり、容器の体積には依存しない。水上置換で捕集した気体の圧力は、全圧からその温度の{{水蒸気圧}}を引いて求める。',
        examTip: '「凝縮が始まったか」を判断するには、すべて気体と仮定してPV=nRTで圧力を計算し、飽和蒸気圧と比較する。',
      },
    ],
    reactions: [
      {
        label: '状態方程式の分子量変形',
        equation: 'PV = (w / M)RT  ⇔  M = (wRT) / (PV) = (dRT) / P',
        note: '気体の密度 d = w / V を用いるとモル質量 M が直接計算できる。',
      },
    ],
    pitfall:
      '飽和蒸気圧を超えた気体は凝縮して液体になるため、そのまま PV = nRT を適用できない。常に「全量が気体と仮定したときの圧力 ≦ 飽和蒸気圧」を確認すること。',
  },
  {
    id: 'theo-4',
    field: 'theoretical',
    order: 4,
    title: '溶液の性質・沸点上昇・浸透圧',
    subtitle: '溶解度計算、蒸気圧降下、凝固点降下、ファントホッフの式、コロイド',
    estimatedMinutes: 16,
    importance: '重要',
    points: [
      {
        heading: '固体の溶解度と水和物の析出',
        summary:
          '温度を下げて水和物（例：CuSO₄·5H₂O）が析出する場合、析出した結晶中にも水が含まれるため、残った溶液の{{溶媒（水）の質量}}も減少する点に注意し、無水物の質量比で立式する。',
      },
      {
        heading: '希薄溶液の束一的性質',
        summary:
          '沸点上昇 ΔT_b = K_b · m、凝固点降下 ΔT_f = K_f · m（mは{{質量モル濃度}}[mol/kg溶媒]）。電解質では電離後の{{全粒子数}}（ファントホッフ係数 i）を掛ける必要がある。',
      },
      {
        heading: '浸透圧（ファントホッフの法則）',
        summary:
          '半透膜を隔てた溶液の浸透圧 Π は {{Π = cRT = (n/V)RT}} で与えられる。高分子化合物は質量モル濃度が極めて小さいため、分子量測定には感度の高い{{浸透圧法}}がよく使われる。',
      },
    ],
    reactions: [
      {
        label: 'ヘンリーの法則（気体の溶解度）',
        equation: '溶解物質量 n = k · P （溶ける気体の体積は圧力によらず一定）',
        note: '水への溶解度が小さい気体（O₂, N₂, CO₂など）に成立。NH₃やHClには不適。',
      },
    ],
    pitfall:
      '沸点上昇・凝固点降下の濃度は「質量モル濃度（溶媒1 kgあたり）」、浸透圧の濃度は「モル濃度（溶液1 Lあたり）」と定義が異なるので混同しない。',
  },
  {
    id: 'theo-5',
    field: 'theoretical',
    order: 5,
    title: 'エンタルピー変化・反応速度・化学平衡',
    subtitle: 'ヘスの法則、結合エネルギー、活性化エネルギー、ルシャトリエの原理',
    estimatedMinutes: 20,
    importance: '頻出・最重要',
    points: [
      {
        heading: '反応エンタルピー(ΔH)とヘスの法則',
        summary:
          '発熱反応は ΔH {{< 0}}（負）、吸熱反応は ΔH {{> 0}}（正）。化学反応の反応エンタルピーは途中経路によらず、反応物と生成物の状態のみで決まる（{{ヘスの法則}}）。ΔH = Σ(反応物の結合エネルギー) − Σ(生成物の結合エネルギー) でも求まる。',
      },
      {
        heading: '反応速度と触媒',
        summary:
          '反応速度 v = k[A]^m[B]^n。温度を上げると反応速度定数 k が増加し、{{触媒}}を加えると活性化エネルギー E_a が小さくなり正反応・逆反応の両方の速度が同じ倍率で増大する。',
      },
      {
        heading: '化学平衡とルシャトリエの原理',
        summary:
          '平衡定数 K は{{温度}}のみによって決まる（濃度や圧力・触媒では変わらない）。平衡状態に外部から変化を加えると、その影響を{{和らげる方向}}に平衡が移動する（{{ルシャトリエの原理}}）。',
      },
    ],
    reactions: [
      {
        label: 'ハーバー・ボッシュ法（平衡移動の典型）',
        equation: 'N₂(g) + 3H₂(g) ⇌ 2NH₃(g)   ΔH = −92.4 kJ',
        condition: 'Fe₃O₄触媒 / 400〜500℃ / 高圧',
        note: '高温にすると左（吸熱方向）へ移動するが、速度確保のため高温・高圧・触媒を採用。',
      },
    ],
    pitfall:
      '2022年度以降の新課程では「熱化学方程式（+ Q kJ）」に代わり「エンタルピー変化（ΔH = − Q kJ）」表記が標準。発熱は ΔH < 0 である符号の向きを確実に押さえる。',
  },
  {
    id: 'theo-6',
    field: 'theoretical',
    order: 6,
    title: '酸と塩基・中和滴定・緩衝液',
    subtitle: '電離度・pH計算・中和点と指示薬・塩の加水分解・緩衝作用',
    estimatedMinutes: 18,
    importance: '頻出・最重要',
    points: [
      {
        heading: 'pH計算と水のイオン積',
        summary:
          '25℃で水のイオン積 K_w = [H⁺][OH⁻] = {{1.0 × 10⁻¹⁴}} (mol/L)²。弱酸（電離度 α ≪ 1）では [H⁺] = cα = {{√(c·K_a)}}。強酸を水で10倍に薄めるとpHは1増えるが、pH 7 は超えない。',
      },
      {
        heading: '中和滴定と指示薬の選択',
        summary:
          '弱酸 + 強塩基の中和点は塩の加水分解により{{塩基性}}になるため、{{フェノールフタレイン}}（変色域 pH 8.0〜9.8）を用いる。強酸 + 弱塩基では{{酸性}}になるため{{メチルオレンジ}}（pH 3.1〜4.4）を用いる。',
      },
      {
        heading: '緩衝液の仕組み',
        summary:
          '弱酸とその共役塩基の塩（例：CH₃COOH + CH₃COONa）を混ぜた溶液は、少量の酸・塩基を加えてもpHがほぼ変化しない。平衡式 K_a より [H⁺] = K_a × {{[酸] / [塩]}} で近似できる。',
      },
    ],
    reactions: [
      {
        label: '酢酸イオンの加水分解',
        equation: 'CH₃COO⁻ + H₂O ⇌ CH₃COOH + OH⁻',
        note: '弱酸の陰イオンが水からH⁺を受け取りOH⁻を生じるため塩基性となる。',
      },
    ],
    pitfall:
      '「強酸を水で10⁸倍に希釈したときのpH」は 8 ではなく、水の自己電離（10⁻⁷ mol/L）が効くため 約 7.0（ごくわずかに酸性側 6.98）になる。',
  },
  {
    id: 'theo-7',
    field: 'theoretical',
    order: 7,
    title: '酸化還元反応・電池・電気分解',
    subtitle: '半反応式、イオン化傾向、鉛蓄電池・燃料電池、ファラデーの法則',
    estimatedMinutes: 20,
    importance: '頻出・最重要',
    points: [
      {
        heading: '半反応式の作り方（3ステップ）',
        summary:
          '酸化数変化から電子 e⁻ の数を決め、次に電荷のつり合いを{{H⁺}}（酸性）または{{OH⁻}}（塩基性）で合わせ、最後に{{H₂O}}でHとOの数を合わせる。',
      },
      {
        heading: '実用電池の反応',
        summary:
          '鉛蓄電池は負極が{{Pb}}、正極が{{PbO₂}}、電解液が希硫酸で、放電すると両極とも質量が{{増加}}する（PbSO₄が付着）。水素-酸素燃料電池（リン酸型）は負極で H₂ → 2H⁺ + 2e⁻ が進む。',
      },
      {
        heading: '電気分解の電極反応優先則',
        summary:
          '陽極（酸化）：電極が{{Cu・Ag}}など（Pt・C以外）なら電極自身が溶ける。Pt・Cなら Cl⁻等のハロゲン化物イオン → 水（O₂発生）の順。陰極（還元）：Ag⁺, Cu²⁺など H⁺よりイオン化傾向が{{小さい}}金属イオンが優先析出し、Na⁺等は残って水が還元され{{H₂}}が発生する。',
      },
    ],
    reactions: [
      {
        label: '過マンガン酸イオンの半反応式（酸性）',
        equation: 'MnO₄⁻ + 8H⁺ + 5e⁻ → Mn²⁺ + 4H₂O',
        note: '赤紫色のMnO₄⁻が無色（淡桃色）のMn²⁺になるため、酸化還元滴定では指示薬不要。',
      },
      {
        label: 'ファラデー定数と電気量',
        equation: '電気量 Q [C] = I [A] × t [s] = n(e⁻) [mol] × 9.65 × 10⁴ [C/mol]',
        note: '電子1 molあたりの電気量がファラデー定数 F = 9.65 × 10⁴ C/mol。',
      },
    ],
    pitfall:
      '電池と電気分解で「正極・負極」と「陽極・陰極」の定義が混ざりやすい。どの装置でも「酸化反応が起きるのがアノード（電池では負極、電気分解では陽極）」「還元反応が起きるのがカソード（電池では正極、電気分解では陰極）」と整理しよう。',
  },

  // 無機化学 (6 Units)
  {
    id: 'inorg-1',
    field: 'inorganic',
    order: 1,
    title: '非金属①：水素・ハロゲン・酸素・硫黄',
    subtitle: 'ハロゲン化銀の色・溶解性、酸化力の序列、接触法（硫酸製造）',
    estimatedMinutes: 15,
    importance: '頻出・最重要',
    points: [
      {
        heading: 'ハロゲンの酸化力とハロゲン化銀',
        summary:
          '酸化力の強さは {{F₂ > Cl₂ > Br₂ > I₂}}。ハロゲン化水素のうち{{HF}}だけは水素結合により沸点が高く、弱酸であり、ガラス（SiO₂）を溶かす。AgCl（{{白}}）・AgBr（{{淡黄}}）・AgI（{{黄}}）は難溶だが、AgFのみ水に{{溶ける}}。',
      },
      {
        heading: '濃硫酸の5つの性質',
        summary:
          '不揮発性（HClやHNO₃の製法に利用）、脱水作用（糖を炭化、ギ酸からCO生成）、{{吸湿性}}（酸性・中性気体の乾燥剤）、強い酸、熱濃硫酸での{{酸化作用}}（Cuを溶かしSO₂発生）。',
      },
      {
        heading: '接触法（硫酸の工業的製法）',
        summary:
          'SまたはFeS₂を燃焼してSO₂を得て、{{V₂O₅}}（酸化バナジウム(V)）触媒でSO₃に酸化し、{{濃硫酸}}に吸収させて発煙硫酸としたのち希硫酸で薄める。',
      },
    ],
    reactions: [
      {
        label: '銅と熱濃硫酸の反応',
        equation: 'Cu + 2H₂SO₄(濃) → CuSO₄ + SO₂↑ + 2H₂O',
        condition: '加熱',
        note: '希硫酸はCuと反応しないが、熱濃硫酸は酸化力によりCuを溶かす。',
      },
      {
        label: 'フッ化水素とガラスの反応',
        equation: 'SiO₂ + 6HF → H₂SiF₆ + 2H₂O',
        note: 'フッ化水素酸はガラス瓶ではなくポリエチレン容器に保存する。',
      },
    ],
    pitfall:
      'AgClは「過剰のNH₃水・チオ硫酸ナトリウム（Na₂S₂O₃）・シアン化カリウム（KCN）」に錯イオンをつくって溶けるが、AgIはNH₃水に溶けない（S₂O₃²⁻には溶ける）。',
  },
  {
    id: 'inorg-2',
    field: 'inorganic',
    order: 2,
    title: '非金属②：窒素・リン・炭素・ケイ素',
    subtitle: 'オストワルト法（硝酸）、窒素酸化物の色と性質、同素体、ケイ酸塩',
    estimatedMinutes: 15,
    importance: '重要',
    points: [
      {
        heading: 'オストワルト法（硝酸の工業的製法）',
        summary:
          'NH₃を{{Pt}}触媒のもと約800℃で酸化してNOにし（4NH₃ + 5O₂ → 4NO + 6H₂O）、空気酸化で{{NO₂}}（赤褐色）に変えて温水と反応させHNO₃を得る。',
      },
      {
        heading: '窒素酸化物と銅の反応',
        summary:
          'Cuに希硝酸を加えると無色の{{NO}}が発生し、濃硝酸を加えると赤褐色の{{NO₂}}が発生する。どちらも不動態をつくる{{Fe・Al・Cr}}は濃硝酸には溶けない。',
      },
      {
        heading: 'ケイ素とシリカゲル・リン',
        summary:
          'SiO₂をNaOHやNa₂CO₃と融解するとケイ酸ナトリウム（水ガラス）となり、これに塩酸を加えるとケイ酸が析出し、加熱乾燥すると{{シリカゲル}}（乾燥剤）になる。リンには自然発火する{{黄リン}}（水中保存）と安全な{{赤リン}}の同素体がある。',
      },
    ],
    reactions: [
      {
        label: '銅と濃硝酸・希硝酸',
        equation: 'Cu + 4HNO₃(濃) → Cu(NO₃)₂ + 2NO₂↑ + 2H₂O  /  3Cu + 8HNO₃(希) → 3Cu(NO₃)₂ + 2NO↑ + 4H₂O',
        note: '濃硝酸ではNO₂、希硝酸ではNOが主生成物。係数の暗記または半反応式からの導出を確実に。',
      },
    ],
    pitfall:
      'NOは無色で水に不溶（水上置換）、NO₂は赤褐色で水に溶けてHNO₃とNOになる（下方置換）。また王水（濃塩酸：濃硝酸 = 3：1）はAuやPtも溶かす。',
  },
  {
    id: 'inorg-3',
    field: 'inorganic',
    order: 3,
    title: '気体の製法・乾燥剤・捕集法',
    subtitle: '実験室的製法の反応分類、不純物除去、乾燥剤の相性判定',
    estimatedMinutes: 18,
    importance: '頻出・最重要',
    points: [
      {
        heading: '気体発生の4パターン整理',
        summary:
          '①弱酸（弱塩基）の遊離（CO₂, H₂S, SO₂, NH₃）、②酸化還元（Cl₂, NO, NO₂, O₂）、③濃硫酸の不揮発性（HCl, HNO₃）、④熱分解（O₂: KClO₃, CO₂: NaHCO₃）。',
      },
      {
        heading: '乾燥剤の使い分け（最重要）',
        summary:
          '塩基性の{{ソーダ石灰}}（CaO + NaOH）は酸性気体（CO₂, HCl, Cl₂, SO₂）を吸収するため使えず、{{NH₃}}の乾燥に用いる。酸性の{{濃硫酸}}は塩基性の{{NH₃}}や還元性の{{H₂S}}と反応するため使えない。塩化カルシウムはNH₃と錯体をつくるため不可。',
        examTip: '迷ったら「十酸化四リン P₄O₁₀」は酸性乾燥剤、「シリカゲル」は中性で広く使えると覚える。',
      },
      {
        heading: '塩素(Cl₂)実験室製法の精製手順',
        summary:
          'MnO₂ + 4HCl(濃) → MnCl₂ + Cl₂↑ + 2H₂O で発生した気体にはHClと水蒸気が混じる。先に{{水}}（または飽和食塩水）を通してHClを除き、次に{{濃硫酸}}を通して水蒸気を除く。',
      },
    ],
    reactions: [
      {
        label: 'アンモニアの実験室製法',
        equation: '2NH₄Cl + Ca(OH)₂ → CaCl₂ + 2NH₃↑ + 2H₂O',
        condition: '加熱 / 上方置換 / 乾燥剤: ソーダ石灰',
        note: '試験管の口をわずかに下に傾けて加熱する（生じた水が加熱部に逆流して割れるのを防ぐ）。',
      },
    ],
    pitfall:
      '塩素(Cl₂)の精製で「濃硫酸 → 水」の順番にすると、最後にまた水蒸気が混入してしまう。必ず「水（不純物HCl除去）→ 濃硫酸（脱水）」の順！',
  },
  {
    id: 'inorg-4',
    field: 'inorganic',
    order: 4,
    title: '典型金属：1族・2族・両性元素',
    subtitle: 'アンモニアソーダ法（ソルベー法）、炎色反応、Al・Znの両性反応',
    estimatedMinutes: 16,
    importance: '頻出・最重要',
    points: [
      {
        heading: 'アンモニアソーダ法（Na₂CO₃製造）',
        summary:
          '飽和食塩水にNH₃とCO₂を通じると、溶解度の小さい{{NaHCO₃}}（炭酸水素ナトリウム）が沈殿する。これを加熱分解して{{Na₂CO₃}}を得る。副生するNH₄Clに{{Ca(OH)₂}}を反応させNH₃を回収・再利用する。',
      },
      {
        heading: '2族（アルカリ土類金属）の比較',
        summary:
          '水酸化物 Ca(OH)₂, Ba(OH)₂ は強塩基で水に溶けやすいが、炭酸塩（CaCO₃, BaCO₃）や硫酸塩（CaSO₄, BaSO₄）は水に{{難溶}}。石灰水（Ca(OH)₂水溶液）にCO₂を通じると白濁し、過剰に通じると{{Ca(HCO₃)₂}}となり無色透明に戻る。',
      },
      {
        heading: '両性金属（Al, Zn, Sn, Pb）',
        summary:
          '「あ(Al)あ(亜鉛)すん(Sn)なり(Pb)」は酸にも強塩基水溶液にもH₂を発生して溶ける。水酸化物 Al(OH)₃ と Zn(OH)₂ の違い：過剰のNaOHにはどちらも溶けるが、過剰のNH₃水には{{Zn(OH)₂}}のみ錯イオン [Zn(NH₃)₄]²⁺ をつくって溶ける。',
      },
    ],
    reactions: [
      {
        label: 'アルミニウムと強塩基の反応',
        equation: '2Al + 2NaOH + 6H₂O → 2Na[Al(OH)₄] + 3H₂↑',
        note: 'テトラヒドロキシドアルミン酸ナトリウムを生成。両性酸化物 Al₂O₃ も同様に溶ける。',
      },
    ],
    pitfall:
      '炎色反応の語呂合わせ「リアカー(Li赤) なき(Na黄) K村(K紫) 動力(Cu緑) 借りよう(Ca橙赤) とするも(Sr紅) くれない(不明) 馬力(Ba黄緑)」。MgとBeは炎色反応を示さない！',
  },
  {
    id: 'inorg-5',
    field: 'inorganic',
    order: 5,
    title: '遷移元素：鉄・銅・銀・クロム・マンガン',
    subtitle: 'Fe²⁺/Fe³⁺の検出、クロム酸イオンの平衡、MnO₄⁻の酸化還元、錯イオン',
    estimatedMinutes: 18,
    importance: '頻出・最重要',
    points: [
      {
        heading: '鉄イオン（Fe²⁺ / Fe³⁺）の性質と検出',
        summary:
          'Fe²⁺（淡緑色）にヘキサシアニド鉄(III)酸カリウム K₃[Fe(CN)₆] を加えると{{濃青色}}沈殿。Fe³⁺（黄褐色）にヘキサシアニド鉄(II)酸カリウム K₄[Fe(CN)₆] でも{{濃青色}}沈殿、KSCN（チオシアン酸カリウム）を加えると{{血赤色}}溶液になる。',
      },
      {
        heading: 'クロムの平衡（CrO₄²⁻ と Cr₂O₇²⁻）',
        summary:
          '黄色の{{CrO₄²⁻}}（クロム酸イオン）は酸性で赤橙色の{{Cr₂O₇²⁻}}（ニクロム酸イオン）に変化し、塩基性で黄色に戻る。酸化還元反応ではなくH⁺のやりとりのみで移動する平衡。',
      },
      {
        heading: '錯イオンの形と配位数',
        summary:
          '配位数2（[Ag(NH₃)₂]⁺）は{{直線形}}、配位数4の[Cu(NH₃)₄]²⁺（深青色）は{{正方形}}、[Zn(NH₃)₄]²⁺（無色）は{{正四面体形}}、配位数6（[Fe(CN)₆]³⁻）は{{正八面体形}}。',
      },
    ],
    reactions: [
      {
        label: 'クロム酸-ニクロム酸平衡',
        equation: '2CrO₄²⁻(黄) + 2H⁺ ⇌ Cr₂O₇²⁻(赤橙) + H₂O',
        note: 'Ag₂CrO₄は赤褐色沈殿、BaCrO₄・PbCrO₄は黄色沈殿。',
      },
    ],
    pitfall:
      'Fe²⁺ と Fe³⁺ の青色沈殿試薬は「相手の価数が逆（Fe²⁺にはFe(III)錯体、Fe³⁺にはFe(II)錯体）」と覚えると間違えない。',
  },
  {
    id: 'inorg-6',
    field: 'inorganic',
    order: 6,
    title: '陽イオンの系統分離と沈殿の色',
    subtitle: '試薬の添加順序の理由、硫化物沈殿のpH依存性、色の一覧整理',
    estimatedMinutes: 15,
    importance: '頻出・最重要',
    points: [
      {
        heading: '5段階分離の論理',
        summary:
          '①希HClで{{Ag⁺, Pb²⁺}}を塩化物として沈殿 → ②酸性でH₂Sを通じ溶解度積が極小の{{CuS}}等を黒色沈殿 → ③煮沸でH₂S除去・HNO₃でFe²⁺をFe³⁺に酸化後、過剰のNH₃水で{{Fe(OH)₃}}(赤褐)・{{Al(OH)₃}}(白)を沈殿 → ④塩基性でH₂Sを通じ{{ZnS}}(白)を沈殿 → ⑤(NH₄)₂CO₃で{{Ba²⁺, Ca²⁺}}を炭酸塩沈殿。',
      },
      {
        heading: 'なぜ③の前に煮沸とHNO₃酸化をするのか',
        summary:
          'H₂Sが残ったまま塩基性（NH₃添加）にするとZnSまで先に沈殿してしまうため{{煮沸}}して追い出す。またFe²⁺のままではFe(OH)₂の沈殿が不完全なため、HNO₃で酸化して難溶性の高い{{Fe(OH)₃}}にする。',
      },
    ],
    reactions: [
      {
        label: '硫化物沈殿の平衡制御',
        equation: 'H₂S ⇌ 2H⁺ + S²⁻   （[H⁺]が大きい酸性では[S²⁻]が極小）',
        note: 'CuSやPbSは[S²⁻]が小さくても沈殿するが、ZnSやFeSは塩基性で[S²⁻]を大きくしないと沈殿しない。',
      },
    ],
    pitfall:
      '硫化物沈殿はほとんどが「黒色（CuS, PbS, Ag₂S, FeS）」だが、例外は必ず暗記：ZnS（白）、CdS（黄）、MnS（淡桃）。',
  },

  // 有機化学 (6 Units)
  {
    id: 'org-1',
    field: 'organic',
    order: 1,
    title: '元素分析・構造決定と異性体',
    subtitle: 'リービッヒの元素分析法、不飽和度、構造異性体・幾何異性体・光学異性体',
    estimatedMinutes: 16,
    importance: '頻出・最重要',
    points: [
      {
        heading: '元素分析と組成式',
        summary:
          'C, H, Oからなる化合物を完全燃焼させ、発生したH₂Oを{{塩化カルシウム管}}、CO₂を{{ソーダ石灰管}}に吸収させて質量増加からCとHの質量を求める。順序を逆にするとソーダ石灰が水まで吸収してしまうため必ず{{塩化カルシウム → ソーダ石灰}}の順。',
      },
      {
        heading: '不飽和度（水素不足指数）の活用',
        summary:
          'C_c H_h O_o N_n の不飽和度 = {{(2c + 2 + n - h) / 2}}。二重結合や環が1つあると不飽和度は1、三重結合は2、ベンゼン環は{{4}}となる。構造決定の強力な検算ツール。',
      },
      {
        heading: '立体異性体（シス-トランス / 鏡像異性体）',
        summary:
          '二重結合の両端の炭素それぞれに異なる2つの原子団がつくと{{幾何（シス-トランス）異性体}}を生じる。4つの異なる原子団が結合した炭素を{{不斉炭素原子}}といい、光学（鏡像）異性体を生じる。',
      },
    ],
    reactions: [
      {
        label: '分子式の決定',
        equation: '組成式 (C₂H₅O)ₙ と分子量測定値 M から n を決定',
        note: 'O原子の質量 = 元の試料質量 − (C質量 + H質量) で求める。',
      },
    ],
    pitfall:
      '不斉炭素原子の有無を見落とさないこと！特に環状化合物では左右の環経路に違いがあるか（置換基の位置など）を1周たどって確認する。',
  },
  {
    id: 'org-2',
    field: 'organic',
    order: 2,
    title: '脂肪族炭化水素（アルカン・アルケン・アルキン）',
    subtitle: '光塩素化（置換）、付加反応・マルコフニコフ則、アセチレンの製法と反応',
    estimatedMinutes: 15,
    importance: '重要',
    points: [
      {
        heading: 'アルカン vs アルケン・アルキン',
        summary:
          'アルカン（CₙH₂ₙ₊₂）は反応性が低く、光（紫外線）照射下でハロゲンと{{置換反応}}を起こす。アルケン（CₙH₂ₙ）やアルキン（CₙH₂ₙ₋₂）は不飽和結合を持ち、Br₂の赤褐色を脱色する{{付加反応}}を起こす。',
      },
      {
        heading: 'マルコフニコフ則',
        summary:
          '非対称アルケン（プロペンなど）にHBrやH₂Oが付加するとき、H原子はより{{多くのH原子}}が結合している炭素に付加し、2級・3級アルコール/ハロゲン化物が主生成物となる。',
      },
      {
        heading: 'アセチレンの製法と付加反応',
        summary:
          '炭化カルシウム（カーバイド CaC₂）に水を加えると{{アセチレン}}（C₂H₂）が発生する。Hg²⁺触媒で水を付加させると、不安定なビニルアルコールを経て{{アセトアルデヒド}}になる。',
      },
    ],
    reactions: [
      {
        label: 'アセチレンの生成と検出',
        equation: 'CaC₂ + 2H₂O → C₂H₂↑ + Ca(OH)₂',
        note: 'アンモニア性硝酸銀溶液に通じると白色沈殿（銀アセチリド Ag₂C₂）を生じる（末端アルキンの検出）。',
      },
    ],
    pitfall:
      'エチレンの実験室製法は「エタノール + 濃硫酸を160〜170℃に加熱（分子内脱水）」。130〜140℃では分子間脱水でジエチルエーテルが主生成物になる温度条件の差が頻出。',
  },
  {
    id: 'org-3',
    field: 'organic',
    order: 3,
    title: 'アルコール・アルデヒド・カルボン酸・エステル',
    subtitle: '級数による酸化の違い、ヨードホルム反応、銀鏡反応、エステル化とけん化',
    estimatedMinutes: 20,
    importance: '頻出・最重要',
    points: [
      {
        heading: 'アルコールの級数と酸化反応',
        summary:
          '第1級アルコールは酸化されると{{アルデヒド}}を経て{{カルボン酸}}になる。第2級アルコールは{{ケトン}}になり、それ以上酸化されにくい。第3級アルコールは通常の条件では{{酸化されない}}。',
      },
      {
        heading: '還元性（銀鏡・フェーリング）とヨードホルム反応',
        summary:
          'アルデヒド基（-CHO）を持つ物質（およびギ酸・ギ酸エステル）は{{銀鏡反応}}と{{フェーリング反応}}（赤色沈殿 Cu₂O）に陽性。CH₃-CH(OH)-R または CH₃-CO-R 構造を持つ化合物はI₂ + NaOHで黄色沈殿（{{CHI₃}}）を生じる。',
        examTip: 'ヨードホルム反応陽性の代表：エタノール、アセトアルデヒド、アセトン、2-プロパノール、2-ブタノン（メタノールは陰性！）。',
      },
      {
        heading: 'エステル化・加水分解・けん化',
        summary:
          'カルボン酸 + アルコール ⇌ エステル + 水（{{濃硫酸}}触媒、可逆反応）。エステルにNaOH水溶液を加えて加熱する不可逆反応を{{けん化}}といい、カルボン酸塩とアルコールを生じる。',
      },
    ],
    reactions: [
      {
        label: '酢酸エチルの合成とけん化',
        equation: 'CH₃COOH + C₂H₅OH ⇌ CH₃COOC₂H₅ + H₂O   /   CH₃COOC₂H₅ + NaOH → CH₃COONa + C₂H₅OH',
        note: 'エステルの構造決定は加水分解後のカルボン酸とアルコールそれぞれの炭素数・級数を特定するのが定石。',
      },
    ],
    pitfall:
      '「ギ酸（HCOOH）」と「ギ酸エステル（HCOOR）」はカルボン酸・エステルでありながら、構造中に -CHO を含むため銀鏡反応・フェーリング反応に陽性！またマレイン酸（cis体）は加熱で無水マレイン酸をつくるが、フマル酸（trans体）はつくらない。',
  },
  {
    id: 'org-4',
    field: 'organic',
    order: 4,
    title: '芳香族化合物（ベンゼン・フェノール・アニリン）',
    subtitle: 'クメン法、酸の強さ比較、サリチル酸誘導体、ジアゾ化とアゾカップリング',
    estimatedMinutes: 20,
    importance: '頻出・最重要',
    points: [
      {
        heading: '芳香族の酸・塩基の強さ序列（抽出分離の鍵）',
        summary:
          '酸性度：スルホン酸・強酸 > カルボン酸（R-COOH） > {{炭酸}}（H₂CO₃） > {{フェノール}}（C₆H₅OH） > 水。したがって{{NaHCO₃}}（炭酸水素ナトリウム）水溶液と反応してCO₂を発生するのはカルボン酸だけで、フェノールはNaOHには溶けるがNaHCO₃には溶けない。',
      },
      {
        heading: 'フェノールの工業製法（クメン法）と検出',
        summary:
          'ベンゼン + プロペン → クメン → 酸化でクメンヒドロペルオキシド → 酸分解で{{フェノール}}と{{アセトン}}を同時生成。フェノール類は{{塩化鉄(III) FeCl₃}}水溶液で青紫〜赤紫色に呈色する。',
      },
      {
        heading: 'アニリンの反応とアゾ染料',
        summary:
          'ニトロベンゼンを Sn + HCl で還元しNaOHで中和すると{{アニリン}}（弱塩基）が得られる。アニリン塩酸塩にNaNO₂ + HCl を{{5℃以下}}で反応させると{{塩化ベンゼンジアゾニウム}}ができ、これにナトリウムフェノキシドを加えると赤橙色の{{p-ヒドロキシアゾベンゼン}}（アゾカップリング）が生じる。',
      },
    ],
    reactions: [
      {
        label: 'サリチル酸の2大誘導体',
        equation: 'サリチル酸 + 無水酢酸 → アセチルサリチル酸（解熱鎮痛剤） / + メタノール → サリチル酸メチル（消炎鎮痛剤）',
        note: 'アセチルサリチル酸はフェノール性-OHがエステル化されるためFeCl₃で呈色しないが、サリチル酸メチルは呈色する！',
      },
    ],
    pitfall:
      'ジアゾ化は必ず「氷冷下（0〜5℃）」で行う。室温以上に加熱すると加水分解してフェノールとN₂に分解してしまう。',
  },
  {
    id: 'org-5',
    field: 'organic',
    order: 5,
    title: '合成高分子（プラスチック・繊維・ゴム）',
    subtitle: '付加重合 vs 縮合重合、ナイロン6,6・PET、熱硬化性樹脂、イオン交換樹脂',
    estimatedMinutes: 16,
    importance: '重要',
    points: [
      {
        heading: '付加重合（二重結合を開く重合）',
        summary:
          'ポリエチレン、ポリプロピレン、ポリ塩化ビニル、ポリスチレン、ポリ酢酸ビニル（ケン化すると{{ポリビニルアルコール PVA}} → ホルマール化してビニロン）、{{PMMA}}（メタクリル酸メチルの重合体・有機ガラス）など。',
      },
      {
        heading: '縮合重合（H₂Oなどを脱離して結合）',
        summary:
          'ポリアミドの{{ナイロン6,6}}（ヘキサメチレンジアミン + アジピン酸）、{{ナイロン6}}（ε-カプロラクタムの開環重合）、ポリエステルの{{PET}}（テレフタル酸 + エチレングリコール）。',
      },
      {
        heading: '熱硬化性樹脂とゴム',
        summary:
          'フェノール + ホルムアルデヒド → {{フェノール樹脂}}（ベークライト）。尿素樹脂、メラミン樹脂も三次元網目構造の熱硬化性。天然ゴムはシス型の{{ポリイソプレン}}で、硫黄を加えて弾性を高める操作を{{加硫}}という。',
      },
    ],
    reactions: [
      {
        label: 'ビニロンの合成経路',
        equation: '酢酸ビニル → ポリ酢酸ビニル →(NaOH)→ PVA →(HCHO)→ ビニロン',
        note: '水酸基の一部（約30〜40%）をアセタール化して水に不溶にする。',
      },
    ],
    pitfall:
      '「ビニロン」と「レーヨン・キュプラ」の区別：ビニロンは合成繊維、レーヨン・キュプラはセルロースからつくる再生繊維、アセテートは半合成繊維。',
  },
  {
    id: 'org-6',
    field: 'organic',
    order: 6,
    title: '天然高分子（糖類・アミノ酸・タンパク質・核酸）',
    subtitle: '単糖の還元性、二糖・多糖の加水分解、等電点、タンパク質の呈色反応',
    estimatedMinutes: 18,
    importance: '頻出・最重要',
    points: [
      {
        heading: '糖類の還元性と分類',
        summary:
          '単糖（グルコース、フルクトース、ガラクトース）はすべて還元性あり。二糖のうち{{スクロース}}（グルコース + フルクトース）のみヘミアセタール構造を持たず{{還元性なし}}。マルトース・セロビオース・ラクトースは還元性あり。',
      },
      {
        heading: 'デンプンとセルロース',
        summary:
          'デンプンは{{α-グルコース}}の縮合体（アミロースは直鎖・らせん構造でヨウ素デンプン反応は濃青色、アミロペクチンは枝分かれ構造で赤紫色）。セルロースは{{β-グルコース}}の直鎖縮合体で水素結合により強固な繊維をつくる。',
      },
      {
        heading: 'アミノ酸の両性とタンパク質検出',
        summary:
          'アミノ酸は等電点で双性イオンとなり溶解度最小・電気泳動で移動しない。検出反応：α-アミノ酸全般に{{ニンヒドリン反応}}（青紫）、ペプチド結合2個以上に{{ビウレット反応}}（赤紫）、ベンゼン環を持つアミノ酸に{{キサントプロテイン反応}}（濃HNO₃で黄→NH₃で橙）。',
      },
    ],
    reactions: [
      {
        label: 'スクロースの加水分解（転化）',
        equation: 'C₁₂H₂₂O₁₁ + H₂O → C₆H₁₂O₆(グルコース) + C₆H₁₂O₆(フルクトース)',
        condition: '希酸またはインベルターゼ（スクラーゼ）',
        note: '分解前は還元性がないが、分解後の混合物（転化糖）は還元性を示す。',
      },
    ],
    pitfall:
      'フルクトースはケトン基を持つ「ケトース」だが、塩基性水溶液中での互変異性によりアルデヒド基を生じるため、銀鏡反応・フェーリング反応に「陽性」となる！',
  },
];

// ============================================================================
// 5. Quiz Questions (60 Questions: 20 Theoretical + 20 Inorganic + 20 Organic)
// ============================================================================

export const QUIZ_QUESTIONS: QuizQuestion[] = [
  // 理論 (20問)
  {
    id: 'q-theo-1',
    field: 'theoretical',
    unitId: 'theo-1',
    difficulty: '基礎',
    question:
      '第2周期元素のうち、第一イオン化エネルギーが最も大きい元素と、電気陰性度が最も大きい元素の組み合わせとして正しいものはどれか。',
    choices: [
      '第一イオン化エネルギー：Ne ／ 電気陰性度：F',
      '第一イオン化エネルギー：F ／ 電気陰性度：F',
      '第一イオン化エネルギー：Ne ／ 電気陰性度：Ne',
      '第一イオン化エネルギー：Li ／ 電気陰性度：O',
    ],
    correctIndex: 0,
    explanation:
      '第一イオン化エネルギーは閉殻で安定な希ガス（Ne）が同周期で最大。一方、電気陰性度は共有電子対を引きつける強さなので希ガスを除き、最も右上のF（フッ素）が最大（約4.0）となります。',
  },
  {
    id: 'q-theo-2',
    field: 'theoretical',
    unitId: 'theo-3',
    difficulty: '標準',
    question:
      '水上置換法で27℃の酸素を捕集したところ、捕集びん内外の水面が一致し、大気圧は1.013×10⁵ Pa、27℃の水の飽和蒸気圧は3.6×10³ Paであった。酸素の分圧は約何 Pa か。',
    choices: ['9.77 × 10⁴ Pa', '1.013 × 10⁵ Pa', '1.049 × 10⁵ Pa', '3.60 × 10³ Pa'],
    correctIndex: 0,
    explanation:
      '水面が一致しているためびん内の全圧は大気圧（1.013×10⁵ Pa）に等しく、内部は酸素と飽和水蒸気の混合気体です。ドルトンの分圧の法則より P(O₂) = 101.3×10³ − 3.6×10³ = 97.7×10³ = 9.77×10⁴ Pa。',
  },
  {
    id: 'q-theo-3',
    field: 'theoretical',
    unitId: 'theo-4',
    difficulty: '標準',
    question:
      '同じ質量モル濃度（0.10 mol/kg）のグルコース水溶液、NaCl水溶液、CaCl₂水溶液を冷却したとき、凝固点が最も低い（凝固点降下度が最も大きい）ものはどれか。ただし塩は完全に電離するものとする。',
    choices: [
      'CaCl₂水溶液',
      'NaCl水溶液',
      'グルコース水溶液',
      'すべて同じ凝固点になる',
    ],
    correctIndex: 0,
    explanation:
      '凝固点降下度 ΔT_f = K_f · m · i は溶質粒子の総モル濃度に比例します。1 molから生じる粒子数は、グルコースが1 mol、NaClが2 mol（Na⁺, Cl⁻）、CaCl₂が3 mol（Ca²⁺, 2Cl⁻）なのでCaCl₂水溶液が最も凝固点が低くなります。',
  },
  {
    id: 'q-theo-4',
    field: 'theoretical',
    unitId: 'theo-5',
    difficulty: '標準',
    question:
      '可逆反応 N₂(g) + 3H₂(g) ⇌ 2NH₃(g) （ΔH = −92.4 kJ）の平衡状態について、NH₃の平衡収率（割合）を増大させる操作はどれか。',
    choices: [
      '温度を下げ、圧力を高くする',
      '温度を上げ、圧力を高くする',
      '温度を下げ、Fe₃O₄触媒を加える',
      '体積一定の容器にArガスを加えて全圧を上げる',
    ],
    correctIndex: 0,
    explanation:
      '正反応は発熱（ΔH < 0）かつ気体分子数が減少（4 mol → 2 mol）するため、低温・高圧にするほど右へ移動します。触媒は平衡位置を変えず、定積での不活性ガス（Ar）添加は各成分の分圧を変えないため平衡移動しません。',
  },
  {
    id: 'q-theo-5',
    field: 'theoretical',
    unitId: 'theo-6',
    difficulty: '標準',
    question:
      '0.10 mol/L の酢酸水溶液 20 mL を 0.10 mol/L の水酸化ナトリウム水溶液で滴定するとき、中和点の液性と最適な指示薬の組み合わせはどれか。',
    choices: [
      '塩基性 ／ フェノールフタレイン',
      '酸性 ／ メチルオレンジ',
      '中性 ／ BTB溶液のみ',
      '塩基性 ／ メチルオレンジ',
    ],
    correctIndex: 0,
    explanation:
      '弱酸（酢酸）と強塩基（NaOH）の塩である酢酸ナトリウムは加水分解（CH₃COO⁻ + H₂O ⇌ CH₃COOH + OH⁻）を起こして塩基性を示すため、変色域が塩基性側（pH 8.0〜9.8）にあるフェノールフタレインを用います。',
  },
  {
    id: 'q-theo-6',
    field: 'theoretical',
    unitId: 'theo-6',
    difficulty: '応用',
    question:
      '0.10 mol/L の塩酸を水で10⁸倍に希釈したとき、25℃における水溶液のpHとして最も適切なものはどれか。',
    choices: ['約 7.0（ごくわずかに7より小さい）', '9.0', '7.0 よりわずかに大きい塩基性', '1.0'],
    correctIndex: 0,
    explanation:
      '塩酸由来の[H⁺]が 10⁻⁹ mol/L まで薄まると、水の自己電離による[H⁺] ≈ 10⁻⁷ mol/L が無視できなくなります。酸を水でいくら薄めても塩基性（pH > 7）にはならず、7にごく近い酸性（約6.98）になります。',
  },
  {
    id: 'q-theo-7',
    field: 'theoretical',
    unitId: 'theo-7',
    difficulty: '標準',
    question:
      '鉛蓄電池を放電させたとき、負極・正極の質量変化と電解液（希硫酸）の密度変化として正しいものはどれか。',
    choices: [
      '負極：増加 ／ 正極：増加 ／ 電解液密度：減少',
      '負極：減少 ／ 正極：増加 ／ 電解液密度：減少',
      '負極：増加 ／ 正極：減少 ／ 電解液密度：増加',
      '負極：変化なし ／ 正極：増加 ／ 電解液密度：増加',
    ],
    correctIndex: 0,
    explanation:
      '放電時、負極では Pb → PbSO₄（質量+96/mol）、正極では PbO₂ → PbSO₄（質量+64/mol）となり両極とも質量が増加します。全体反応で H₂SO₄ が消費され H₂O が生じるため電解液の密度は減少します。',
  },
  {
    id: 'q-theo-8',
    field: 'theoretical',
    unitId: 'theo-7',
    difficulty: '応用',
    question:
      '白金電極を用いて硫酸銅(II)水溶液を電気分解した。9.65 A の電流を 1000 秒間流したとき、陰極に析出する銅（Cu = 63.5）の質量は何 g か。F = 9.65×10⁴ C/mol とする。',
    choices: ['3.18 g', '6.35 g', '1.59 g', '12.7 g'],
    correctIndex: 0,
    explanation:
      '流れた電気量 Q = 9.65 × 1000 = 9650 C、よって電子の物質量 n(e⁻) = 9650 / 96500 = 0.10 mol。陰極反応 Cu²⁺ + 2e⁻ → Cu より Cu は 0.050 mol 析出するため、質量は 63.5 × 0.050 = 3.175 ≈ 3.18 g。',
  },
  {
    id: 'q-theo-9',
    field: 'theoretical',
    unitId: 'theo-1',
    difficulty: '基礎',
    question:
      '次の結晶のうち、融解するときに「共有結合」そのものを切断する必要があるものはどれか。',
    choices: ['ダイヤモンド', 'ドライアイス', '塩化ナトリウム', '氷'],
    correctIndex: 0,
    explanation:
      'ダイヤモンドはすべての炭素原子が共有結合で網目状につながった共有結合結晶であるため融点が極めて高く、融解には共有結合の切断が必要です。氷とドライアイスは分子結晶（分子間力・水素結合の切断）、塩化ナトリウムはイオン結晶です。',
  },
  {
    id: 'q-theo-10',
    field: 'theoretical',
    unitId: 'theo-1',
    difficulty: '標準',
    question:
      '分子全体の極性について、無極性分子のみの組み合わせとして正しいものはどれか。',
    choices: [
      '二酸化炭素 CO₂ と 四塩化炭素 CCl₄',
      '二酸化炭素 CO₂ と アンモニア NH₃',
      '水 H₂O と メタン CH₄',
      '塩化水素 HCl と 四塩化炭素 CCl₄',
    ],
    correctIndex: 0,
    explanation:
      'CO₂（直線形）と CCl₄（正四面体形）は、個々の共有結合に極性があっても対称性により双極子モーメントが打ち消し合うため無極性分子になります。H₂O（折れ線形）と NH₃（三角錐形）は極性分子です。',
  },
  {
    id: 'q-theo-11',
    field: 'theoretical',
    unitId: 'theo-2',
    difficulty: '標準',
    question:
      '密度 1.20 g/cm³、質量パーセント濃度 30.0% の希硫酸（H₂SO₄ = 98.0）のモル濃度は約何 mol/L か。',
    choices: ['3.67 mol/L', '1.84 mol/L', '0.37 mol/L', '7.35 mol/L'],
    correctIndex: 0,
    explanation:
      '溶液 1 L（1000 cm³）の質量は 1000 × 1.20 = 1200 g。このうち溶質 H₂SO₄ の質量は 1200 × 0.300 = 360 g。よってモル濃度は 360 / 98.0 ≈ 3.67 mol/L（公式 c = 10dw/M = 10×1.20×30.0/98.0）。',
  },
  {
    id: 'q-theo-12',
    field: 'theoretical',
    unitId: 'theo-2',
    difficulty: '基礎',
    question:
      'メタン CH₄ 2.0 mol と酸素 O₂ 3.0 mol を混合して点火し、可能な限り完全燃焼させた（CH₄ + 2O₂ → CO₂ + 2H₂O）。このとき生じる二酸化炭素 CO₂ は何 mol か。',
    choices: ['1.5 mol', '2.0 mol', '3.0 mol', '1.0 mol'],
    correctIndex: 0,
    explanation:
      'CH₄ 2.0 mol を完全に燃やすには O₂ が 4.0 mol 必要ですが、O₂ は 3.0 mol しかないため O₂ が不足（制限試薬）となります。係数比 O₂ : CO₂ = 2 : 1 より、CO₂ は 3.0 ÷ 2 = 1.5 mol 生じます（CH₄ が 0.5 mol 余ります）。',
  },
  {
    id: 'q-theo-13',
    field: 'theoretical',
    unitId: 'theo-3',
    difficulty: '応用',
    question:
      '27℃、1.00×10⁵ Pa において体積 0.831 L を占めるある気体の質量が 1.47 g であった。この気体のモル質量は約何 g/mol か。気体定数 R = 8.31×10³ Pa·L/(mol·K) とする。',
    choices: ['44 g/mol', '28 g/mol', '32 g/mol', '16 g/mol'],
    correctIndex: 0,
    explanation:
      'PV = (w/M)RT より M = wRT / (PV)。T = 27 + 273 = 300 K を代入すると、M = (1.47 × 8.31×10³ × 300) / (1.00×10⁵ × 0.831) = 1.47 × 30 = 44.1 ≈ 44 g/mol となります。',
  },
  {
    id: 'q-theo-14',
    field: 'theoretical',
    unitId: 'theo-4',
    difficulty: '基礎',
    question:
      '27℃（300 K）における 0.010 mol/L のグルコース水溶液が示す浸透圧は約何 Pa か。R = 8.31×10³ Pa·L/(mol·K) とする。',
    choices: ['2.5 × 10⁴ Pa', '2.5 × 10³ Pa', '8.3 × 10⁴ Pa', '1.2 × 10⁴ Pa'],
    correctIndex: 0,
    explanation:
      '非電解質なのでファントホッフの式 Π = cRT にそのまま代入します。Π = 0.010 × 8.31×10³ × 300 = 24930 ≈ 2.5 × 10⁴ Pa です。',
  },
  {
    id: 'q-theo-15',
    field: 'theoretical',
    unitId: 'theo-4',
    difficulty: '応用',
    question:
      '60℃の硫酸銅(II)の溶解度は水100 gあたり無水物 CuSO₄ 40 g、20℃では 20 g である。60℃の飽和水溶液 140 g を 20℃まで冷却すると CuSO₄·5H₂O（式量250、CuSO₄=160）の結晶が析出する。析出する結晶の質量は約何 g か。',
    choices: ['35.2 g', '20.0 g', '31.3 g', '25.0 g'],
    correctIndex: 0,
    explanation:
      '析出する CuSO₄·5H₂O の質量を x [g] とすると、結晶中の無水物 CuSO₄ は (160/250)x、水は (90/250)x です。20℃の飽和比 (40 − 160x/250) / (100 − 90x/250) = 20 / 100 を解くと x = 5000 / 142 ≈ 35.2 g となります。',
  },
  {
    id: 'q-theo-16',
    field: 'theoretical',
    unitId: 'theo-5',
    difficulty: '標準',
    question:
      'N≡N、H−H、N−H の結合エネルギーがそれぞれ 945、436、391 kJ/mol のとき、反応 N₂(g) + 3H₂(g) → 2NH₃(g) の反応エンタルピー ΔH は何 kJ か。',
    choices: ['−93 kJ', '+93 kJ', '−186 kJ', '−46.5 kJ'],
    correctIndex: 0,
    explanation:
      'ΔH = Σ(反応物の結合エネルギー) − Σ(生成物の結合エネルギー) より、ΔH = (945 + 3 × 436) − (6 × 391) = 2253 − 2346 = −93 kJ（発熱反応）となります。',
  },
  {
    id: 'q-theo-17',
    field: 'theoretical',
    unitId: 'theo-5',
    difficulty: '基礎',
    question:
      '可逆反応において「正触媒」を加えたときのエネルギー変化と反応速度・平衡に関する記述として正しいものはどれか。',
    choices: [
      '活性化エネルギーが低下し、正反応・逆反応ともに同じ倍率で速くなるが平衡は移動しない',
      '正反応の活性化エネルギーのみ低下し、生成物側に平衡が移動する',
      '反応エンタルピー ΔH の絶対値が小さくなり、反応熱が減少する',
      '平衡定数 K の値が大きくなり、生成物の収率が向上する',
    ],
    correctIndex: 0,
    explanation:
      '触媒は別の反応経路を通ることで活性化エネルギーを下げるため、正・逆両方の反応速度を同じ割合で増大させ、平衡到達時間を短縮します。反応物・生成物のエネルギー差（ΔH）や平衡位置・平衡定数 K は変化しません。',
  },
  {
    id: 'q-theo-18',
    field: 'theoretical',
    unitId: 'theo-6',
    difficulty: '標準',
    question:
      '0.20 mol/L の酢酸（電離定数 K_a = 2.0×10⁻⁵ mol/L）水溶液 10 mL と、0.20 mol/L の酢酸ナトリウム水溶液 10 mL を混合した緩衝液の水素イオン濃度 [H⁺] は何 mol/L か。',
    choices: [
      '2.0 × 10⁻⁵ mol/L',
      '1.0 × 10⁻⁵ mol/L',
      '4.0 × 10⁻⁵ mol/L',
      '2.0 × 10⁻³ mol/L',
    ],
    correctIndex: 0,
    explanation:
      '緩衝液では [H⁺] = K_a × ([CH₃COOH] / [CH₃COO⁻]) が成り立ちます。同濃度・同体積を混合しているため [CH₃COOH] ≈ [CH₃COO⁻] となり、[H⁺] = K_a = 2.0 × 10⁻⁵ mol/L です。',
  },
  {
    id: 'q-theo-19',
    field: 'theoretical',
    unitId: 'theo-7',
    difficulty: '基礎',
    question:
      '反応式 Cu + 4HNO₃(濃) → Cu(NO₃)₂ + 2NO₂ + 2H₂O における酸化数変化と硝酸の働きとして正しいものはどれか。',
    choices: [
      'Cuの酸化数は 0 → +2、HNO₃の一部は酸化剤、残りは塩をつくる酸として働く',
      'Cuの酸化数は 0 → +1、すべてのHNO₃が酸化剤として働く',
      'Nの酸化数は +5 → +2、Cuは酸化剤として働く',
      'Nの酸化数は +3 → +4、HNO₃は還元剤として働く',
    ],
    correctIndex: 0,
    explanation:
      'Cuは 0 から +2 に酸化され還元剤として働きます。4 mol の HNO₃ のうち 2 mol は N(+5)→N(+4) の NO₂ となって酸化剤として働き、残り 2 mol は Cu(NO₃)₂ の硝酸イオン（酸）として使われます。',
  },
  {
    id: 'q-theo-20',
    field: 'theoretical',
    unitId: 'theo-7',
    difficulty: '標準',
    question:
      'ダニエル電池（(-) Zn | ZnSO₄aq || CuSO₄aq | Cu (+)）を放電させたときの現象として正しいものはどれか。',
    choices: [
      '負極Zn板の質量は減少し、正極Cu板にCuが析出して質量が増加する',
      '負極Zn板から電子が水溶液へ放出され、正極Cu板から酸素が発生する',
      '外部導線では電子がCu板からZn板に向かって流れる',
      '正極側では Cu → Cu²⁺ + 2e⁻ の酸化反応が起こる',
    ],
    correctIndex: 0,
    explanation:
      'イオン化傾向は Zn > Cu なので、負極では Zn → Zn²⁺ + 2e⁻（溶けて質量減）、正極では Cu²⁺ + 2e⁻ → Cu（析出して質量増）が進み、電子は負極Znから導線を通って正極Cuへ流れます。',
  },

  // 無機 (20問)
  {
    id: 'q-inorg-1',
    field: 'inorganic',
    unitId: 'inorg-1',
    difficulty: '基礎',
    question:
      'ハロゲン化銀 AgF, AgCl, AgBr, AgI のうち、水に溶けやすいものと、白色沈殿であり過剰のアンモニア水に溶けるものの組み合わせはどれか。',
    choices: [
      '水に易溶：AgF ／ 白色・NH₃水に可溶：AgCl',
      '水に易溶：AgI ／ 白色・NH₃水に可溶：AgCl',
      '水に易溶：AgF ／ 白色・NH₃水に可溶：AgBr',
      '水に易溶：AgCl ／ 白色・NH₃水に可溶：AgI',
    ],
    correctIndex: 0,
    explanation:
      'ハロゲン化銀で水に溶けるのは AgF のみです。AgCl（白）は過剰のアンモニア水に [Ag(NH₃)₂]⁺ となってよく溶け、AgBr（淡黄）は濃アンモニア水に少し溶け、AgI（黄）は溶けません。',
  },
  {
    id: 'q-inorg-2',
    field: 'inorganic',
    unitId: 'inorg-1',
    difficulty: '基礎',
    question:
      '硫酸の工業的製法（接触法）において、二酸化硫黄 SO₂ を三酸化硫黄 SO₃ に酸化する際に用いられる触媒はどれか。',
    choices: ['酸化バナジウム(V) V₂O₅', '白金 Pt', '四酸化三鉄 Fe₃O₄', '酸化マンガン(IV) MnO₂'],
    correctIndex: 0,
    explanation:
      '接触法では V₂O₅ 触媒を用います。ちなみにオストワルト法（硝酸）の触媒は Pt（白金）、ハーバー・ボッシュ法（アンモニア）の触媒は Fe₃O₄ 系です。',
  },
  {
    id: 'q-inorg-3',
    field: 'inorganic',
    unitId: 'inorg-3',
    difficulty: '標準',
    question:
      '塩化アンモニウムと水酸化カルシウムを加熱して発生させたアンモニアガスを乾燥させたい。最も適切な乾燥剤と捕集法の組み合わせはどれか。',
    choices: [
      '乾燥剤：ソーダ石灰 ／ 捕集法：上方置換法',
      '乾燥剤：濃硫酸 ／ 捕集法：上方置換法',
      '乾燥剤：塩化カルシウム ／ 捕集法：下方置換法',
      '乾燥剤：十酸化四リン ／ 捕集法：水上置換法',
    ],
    correctIndex: 0,
    explanation:
      'NH₃は塩基性気体なので酸性乾燥剤（濃硫酸、P₄O₁₀）とは反応し、CaCl₂ とは錯体（CaCl₂·8NH₃）を作るため使えません。塩基性のソーダ石灰を用い、空気より軽く水に極めて溶けやすいため上方置換で捕集します。',
  },
  {
    id: 'q-inorg-4',
    field: 'inorganic',
    unitId: 'inorg-3',
    difficulty: '標準',
    question:
      '酸化マンガン(IV)に濃塩酸を加えて発生させた塩素ガスから、不純物の塩化水素と水蒸気を順に取り除いて純粋な塩素を得るための洗気びんの順序として正しいものはどれか。',
    choices: [
      '1番目：水（または飽和食塩水） → 2番目：濃硫酸',
      '1番目：濃硫酸 → 2番目：水',
      '1番目：水酸化ナトリウム水溶液 → 2番目：濃硫酸',
      '1番目：ソーダ石灰 → 2番目：塩化カルシウム',
    ],
    correctIndex: 0,
    explanation:
      '水（飽和食塩水を使うとCl₂の溶解も抑えられる）でHClを溶かし去り、そのあと濃硫酸で水分を除きます。NaOHやソーダ石灰に通すとCl₂自身が吸収されてしまいます。',
  },
  {
    id: 'q-inorg-5',
    field: 'inorganic',
    unitId: 'inorg-4',
    difficulty: '基礎',
    question:
      'アンモニアソーダ法（ソルベー法）で、飽和食塩水にNH₃とCO₂を通じて最初に沈殿として得られる化合物はどれか。',
    choices: [
      '炭酸水素ナトリウム NaHCO₃',
      '炭酸ナトリウム Na₂CO₃',
      '塩化アンモニウム NH₄Cl',
      '炭酸カルシウム CaCO₃',
    ],
    correctIndex: 0,
    explanation:
      '低温ではNaHCO₃の溶解度が小さいため白色結晶として析出します。これを加熱分解（2NaHCO₃ → Na₂CO₃ + H₂O + CO₂）して炭酸ナトリウムを得ます。',
  },
  {
    id: 'q-inorg-6',
    field: 'inorganic',
    unitId: 'inorg-4',
    difficulty: '標準',
    question:
      'Al³⁺、Zn²⁺、Fe³⁺ を含む水溶液に過剰のアンモニア水を加えたとき、沈殿せず錯イオンとなって水溶液中に溶けて残るイオンはどれか。',
    choices: ['Zn²⁺', 'Al³⁺', 'Fe³⁺', 'Al³⁺ と Zn²⁺ の両方'],
    correctIndex: 0,
    explanation:
      '過剰のNH₃水に対して Fe(OH)₃（赤褐）と Al(OH)₃（白）は沈殿のまま残りますが、Zn²⁺は [Zn(NH₃)₄]²⁺（無色錯イオン）を形成して再溶解します。過剰のNaOH水では Al³⁺ も Zn²⁺ も溶けます。',
  },
  {
    id: 'q-inorg-7',
    field: 'inorganic',
    unitId: 'inorg-5',
    difficulty: '標準',
    question:
      '鉄(III)イオン Fe³⁺ を含む水溶液にチオシアン酸カリウム KSCN 水溶液を加えたときに見られる変化はどれか。',
    choices: [
      '血赤色の溶液になる',
      '濃青色の沈殿が生じる',
      '白色の沈殿が生じる',
      '淡緑色の溶液に変化する',
    ],
    correctIndex: 0,
    explanation:
      'Fe³⁺はSCN⁻と反応して血赤色の錯イオン [Fe(SCN)(H₂O)₅]²⁺ などを形成します（極めて高感度なFe³⁺検出反応）。濃青色沈殿は K₄[Fe(CN)₆] を加えた場合です。',
  },
  {
    id: 'q-inorg-8',
    field: 'inorganic',
    unitId: 'inorg-6',
    difficulty: '応用',
    question:
      '金属イオンの系統分離において、酸性条件下で H₂S を通じた後のろ液を煮沸し、さらに少量の濃硝酸を加えて加熱してから過剰のアンモニア水を加える操作で、濃硝酸を加える目的は何か。',
    choices: [
      '溶液中の Fe²⁺ を酸化して Fe³⁺ にするため',
      '残った H₂S を酸化して硫酸にするため',
      'Zn²⁺ を錯イオンに変化させやすくするため',
      'Ba²⁺ と Ca²⁺ を炭酸塩として沈殿させるため',
    ],
    correctIndex: 0,
    explanation:
      '前の段階でH₂Sを通じた際に Fe³⁺ が Fe²⁺ に還元されている（2Fe³⁺ + H₂S → 2Fe²⁺ + S↓ + 2H⁺）ため、そのままNH₃水を加えてもFe(OH)₂が完全に沈殿しません。HNO₃でFe³⁺に戻すことで難溶性のFe(OH)₃として完全に分離できます。',
  },
  {
    id: 'q-inorg-9',
    field: 'inorganic',
    unitId: 'inorg-1',
    difficulty: '基礎',
    question:
      '常温・常圧におけるハロゲン単体の状態（気体・液体・固体）の組み合わせとして正しいものはどれか。',
    choices: [
      'F₂・Cl₂：気体 ／ Br₂：液体 ／ I₂：固体',
      'F₂：気体 ／ Cl₂・Br₂：液体 ／ I₂：固体',
      'F₂・Cl₂・Br₂：気体 ／ I₂：液体',
      'F₂：気体 ／ Cl₂：液体 ／ Br₂・I₂：固体',
    ],
    correctIndex: 0,
    explanation:
      '分子量が大きくなるほど分子間力が強くなるため、F₂（淡黄緑色気体）・Cl₂（黄緑色気体）、Br₂（赤褐色液体、非金属で唯一の常温液体）、I₂（黒紫色固体、昇華性あり）と変化します。',
  },
  {
    id: 'q-inorg-10',
    field: 'inorganic',
    unitId: 'inorg-1',
    difficulty: '標準',
    question:
      '二酸化硫黄 SO₂ の水溶液に硫化水素 H₂S を通じたときの反応（SO₂ + 2H₂S → 3S↓ + 2H₂O）についての記述として正しいものはどれか。',
    choices: [
      '黄白色の単体硫黄が析出し、SO₂ は酸化剤・H₂S は還元剤として働く',
      '黒色の硫化物が沈殿し、SO₂ は還元剤として働く',
      '弱酸の遊離反応であり、酸化数の変化は伴わない',
      '硫酸が生じて無色透明の溶液になる',
    ],
    correctIndex: 0,
    explanation:
      'SO₂ 中の S（酸化数 +4）は 0 に還元され、H₂S 中の S（酸化数 −2）は 0 に酸化されるため、普段還元剤になりやすい SO₂ が強い還元剤である H₂S に対しては「酸化剤」として働きます。',
  },
  {
    id: 'q-inorg-11',
    field: 'inorganic',
    unitId: 'inorg-2',
    difficulty: '標準',
    question:
      'オストワルト法（硝酸の工業的製法）において、アンモニアを白金(Pt)触媒のもと約800℃で酸化する最初の反応で主として生成する窒素化合物はどれか。',
    choices: ['一酸化窒素 NO', '二酸化窒素 NO₂', '亜硝酸 HNO₂', '窒素 N₂'],
    correctIndex: 0,
    explanation:
      '4NH₃ + 5O₂ → 4NO + 6H₂O（Pt触媒）でまず一酸化窒素 NO を得ます。続いて NO を空気中の O₂ で酸化して NO₂ にし、温水と反応させて硝酸 HNO₃ を製造します。',
  },
  {
    id: 'q-inorg-12',
    field: 'inorganic',
    unitId: 'inorg-2',
    difficulty: '基礎',
    question:
      'リンの同素体である「黄リン」と「赤リン」の性質の比較として正しいものはどれか。',
    choices: [
      '黄リンは空気中で自然発火するため水中に保存し、赤リンは空気中で安定である',
      '赤リンは猛毒で二硫化炭素に溶けるが、黄リンは無毒で溶けない',
      '黄リンと赤リンはいずれも正四面体構造 P₄ のみからなる',
      '赤リンは自然発火するため石油中に保存する',
    ],
    correctIndex: 0,
    explanation:
      '黄リンは正四面体形の P₄ 分子で反応性が高く、発火点が約34〜60℃と低いため水中に保存します（猛毒・CS₂に可溶）。赤リンは高分子状の鎖状構造をとり安定で、マッチ箱の側薬に利用されます。',
  },
  {
    id: 'q-inorg-13',
    field: 'inorganic',
    unitId: 'inorg-2',
    difficulty: '標準',
    question:
      '二酸化ケイ素 SiO₂ に水酸化ナトリウムを加えて融解し、水を加えて水ガラスとしたあと塩酸を加えるとケイ酸が析出する。これを加熱乾燥して得られる乾燥剤はどれか。',
    choices: ['シリカゲル', 'ソーダ石灰', '五酸化二リン', '生石灰'],
    correctIndex: 0,
    explanation:
      '水ガラス（Na₂SiO₃ 濃厚水溶液）に塩酸を加えて得られる寒天状のケイ酸（H₂SiO₃）を水洗いして加熱乾燥させると、吸湿性の高い多孔質物質「シリカゲル」になります。',
  },
  {
    id: 'q-inorg-14',
    field: 'inorganic',
    unitId: 'inorg-3',
    difficulty: '基礎',
    question:
      '水に極めてよく溶け、湿らせた赤色リトマス紙を青変させ、濃塩酸を近づけると白煙（NH₄Cl）を生じる気体はどれか。',
    choices: ['アンモニア NH₃', '塩化水素 HCl', '塩素 Cl₂', '二酸化窒素 NO₂'],
    correctIndex: 0,
    explanation:
      'アンモニア NH₃ は無色で刺激臭のある塩基性気体であり、気体のままでも HCl ガスと反応して塩化アンモニウム NH₄Cl の微粒子（白煙）を生成します。',
  },
  {
    id: 'q-inorg-15',
    field: 'inorganic',
    unitId: 'inorg-3',
    difficulty: '応用',
    question:
      '銅に濃硝酸を加えて発生させた赤褐色気体（NO₂）を温水に吸収させると、硝酸とともに発生する無色の気体はどれか。',
    choices: ['一酸化窒素 NO', '水素 H₂', '酸素 O₂', 'アンモニア NH₃'],
    correctIndex: 0,
    explanation:
      '3NO₂ + H₂O → 2HNO₃ + NO↑ の反応により、硝酸とともに一酸化窒素 NO が発生します（オストワルト法の最終段階でも同様に副生する NO を回収して酸化再利用します）。',
  },
  {
    id: 'q-inorg-16',
    field: 'inorganic',
    unitId: 'inorg-4',
    difficulty: '基礎',
    question:
      '次の金属元素と、その炎色反応の色の組み合わせのうち誤っているものはどれか。',
    choices: [
      'マグネシウム Mg：青白色',
      'ナトリウム Na：黄色',
      'カリウム K：赤紫色',
      'バリウム Ba：黄緑色',
    ],
    correctIndex: 0,
    explanation:
      'Mg（マグネシウム）や Be（ベリリウム）は炎色反応を示しません（燃焼時に強い白色光を出しますが炎色反応ではありません）。Li:赤、Na:黄、K:赤紫、Ca:橙赤、Sr:紅、Ba:黄緑、Cu:青緑です。',
  },
  {
    id: 'q-inorg-17',
    field: 'inorganic',
    unitId: 'inorg-4',
    difficulty: '標準',
    question:
      '石灰水（Ca(OH)₂ 水溶液）に二酸化炭素 CO₂ を少しずつ吹き込むと白濁し、さらに過剰に吹き込み続けるとどう変化するか。',
    choices: [
      '炭酸水素カルシウム Ca(HCO₃)₂ となって再び無色透明に溶ける',
      '白色沈殿がさらに増加して固まる',
      '酸化カルシウム CaO の沈殿に変わる',
      '炭酸ガスが逃げて再び水酸化カルシウムに戻る',
    ],
    correctIndex: 0,
    explanation:
      'CaCO₃ + H₂O + CO₂ → Ca(HCO₃)₂ の反応により水に溶けやすい炭酸水素カルシウムになるため透明に戻ります。この溶液を加熱すると逆反応が起きて再び白濁します（鍾乳洞の成因）。',
  },
  {
    id: 'q-inorg-18',
    field: 'inorganic',
    unitId: 'inorg-5',
    difficulty: '標準',
    question:
      'クロム酸カリウム K₂CrO₄ 水溶液（黄色）に関する記述として正しいものはどれか。',
    choices: [
      '希硫酸を加えると赤橙色の Cr₂O₇²⁻ に変化し、また K₂CrO₄ 水溶液に AgNO₃ を加えると赤褐色沈殿 Ag₂CrO₄ が生じる',
      '希硫酸を加えると緑色の Cr³⁺ になり、AgNO₃ を加えると白色沈殿が生じる',
      '水酸化ナトリウム水溶液を加えると赤橙色に変化する',
      '酸化還元反応により CrO₄²⁻ は Cr₂O₇²⁻ になる（Crの酸化数が+6から+7に増える）',
    ],
    correctIndex: 0,
    explanation:
      '2CrO₄²⁻(黄) + 2H⁺ ⇌ Cr₂O₇²⁻(赤橙) + H₂O は酸化数の変化しない酸塩基的平衡です。また Ag₂CrO₄ は赤褐色沈殿、BaCrO₄・PbCrO₄ は黄色沈殿です。',
  },
  {
    id: 'q-inorg-19',
    field: 'inorganic',
    unitId: 'inorg-5',
    difficulty: '応用',
    question:
      '硫酸酸性のシュウ酸水溶液を過マンガン酸カリウム水溶液で滴定するとき、反応開始直後は脱色が遅いが途中から急に速くなる理由と、終点の見分け方の組み合わせはどれか。',
    choices: [
      '生成する Mn²⁺ が触媒となる ／ 溶液が薄い赤紫色を保った点が終点',
      '生成する CO₂ が触媒となる ／ 溶液が青紫色に変わった点が終点',
      '硫酸が分解するため ／ 沈殿が完全に溶けた点が終点',
      '温度が下がるため ／ フェノールフタレインが赤変した点が終点',
    ],
    correctIndex: 0,
    explanation:
      '生成物である Mn²⁺ が反応を加速する「自己触媒反応」の代表例です。KMnO₄ 水溶液自身の赤紫色が消えずにわずかに残った瞬間が当量点（終点）となるため、別の指示薬は不要です。',
  },
  {
    id: 'q-inorg-20',
    field: 'inorganic',
    unitId: 'inorg-6',
    difficulty: '標準',
    question:
      '金属硫化物の沈殿と色の組み合わせとして正しいものはどれか。',
    choices: [
      'ZnS：白色 ／ CdS：黄色 ／ CuS：黒色 ／ MnS：淡桃色',
      'ZnS：黒色 ／ CdS：白色 ／ CuS：青色 ／ MnS：黄色',
      'ZnS：黄色 ／ CdS：白色 ／ CuS：黒色 ／ MnS：黒色',
      'ZnS：白色 ／ CdS：赤褐色 ／ CuS：黒色 ／ MnS：白色',
    ],
    correctIndex: 0,
    explanation:
      '硫化物の沈殿は CuS, PbS, Ag₂S, FeS などほとんどが黒色ですが、ZnS（白）、CdS（黄）、MnS（淡桃）の3つは入試で必ず問われる重要例外です。',
  },

  // 有機 (20問)
  {
    id: 'q-org-1',
    field: 'organic',
    unitId: 'org-1',
    difficulty: '標準',
    question:
      '分子式 C₄H₈ で表される鎖式および環式の炭化水素のうち、構造異性体と立体異性体（幾何異性体）をすべて区別して数えると合計何種類あるか。',
    choices: ['6種類', '5種類', '4種類', '3種類'],
    correctIndex: 0,
    explanation:
      '不飽和度1。鎖式（アルケン）：1-ブテン、cis-2-ブテン、trans-2-ブテン、2-メチルプロペン（計4種）。環式（シクロアルカン）：シクロブタン、メチルシクロプロパン（計2種）。合わせて6種類です（光学異性体はなし）。',
  },
  {
    id: 'q-org-2',
    field: 'organic',
    unitId: 'org-2',
    difficulty: '基礎',
    question:
      'エタノールに濃硫酸を加えて加熱するとき、160〜170℃と130〜140℃でそれぞれ主として得られる化合物の組み合わせはどれか。',
    choices: [
      '160〜170℃：エチレン ／ 130〜140℃：ジエチルエーテル',
      '160〜170℃：ジエチルエーテル ／ 130〜140℃：エチレン',
      '160〜170℃：アセチレン ／ 130〜140℃：酢酸エチル',
      '160〜170℃：エタン ／ 130〜140℃：アセトアルデヒド',
    ],
    correctIndex: 0,
    explanation:
      '高温（160〜170℃）では1分子内からH₂Oがとれる分子内脱水（エチレン生成）、低温（130〜140℃）では2分子間でH₂Oがとれる分子間脱水（ジエチルエーテル生成）が優先します。',
  },
  {
    id: 'q-org-3',
    field: 'organic',
    unitId: 'org-3',
    difficulty: '標準',
    question:
      '次の化合物のうち、「銀鏡反応」は陰性だが「ヨードホルム反応」は陽性となるものはどれか。',
    choices: ['アセトン', 'アセトアルデヒド', 'メタノール', 'ギ酸'],
    correctIndex: 0,
    explanation:
      'アセトン（CH₃-CO-CH₃）はケトンなので還元性がなく銀鏡反応は陰性ですが、CH₃-CO- 構造を持つためヨードホルム反応は陽性（黄色沈殿CHI₃）となります。アセトアルデヒドは両方陽性です。',
  },
  {
    id: 'q-org-4',
    field: 'organic',
    unitId: 'org-3',
    difficulty: '応用',
    question:
      '分子式 C₄H₈O₂ で表されるエステル A を完全に加水分解したところ、カルボン酸 B とアルコール C が得られた。B は銀鏡反応を示し、C を穏やかに酸化するとヨードホルム反応陽性の化合物が得られた。A の構造名はどれか。',
    choices: [
      'ギ酸プロピル（ギ酸1-プロピル）',
      'ギ酸イソプロピル（ギ酸1-メチルエチル）',
      '酢酸エチル',
      'プロピオン酸メチル',
    ],
    correctIndex: 1,
    explanation:
      'Bは銀鏡反応陽性のカルボン酸なのでギ酸（HCOOH, C1）。したがってCはC3のアルコール。Cを酸化してヨードホルム反応陽性になるのは 2-プロパノール（酸化でアセトンになる）です（1-プロパノール酸化のプロパナールはヨードホルム陰性）。よってAはギ酸イソプロピル。',
  },
  {
    id: 'q-org-5',
    field: 'organic',
    unitId: 'org-4',
    difficulty: '標準',
    question:
      '安息香酸・フェノール・アニリン・ニトロベンゼンの4種が溶けたジエチルエーテル溶液から、分液操作で「フェノールのみ」を水層に取り出す直前の操作手順として正しいものはどれか。',
    choices: [
      '希塩酸でアニリンを除去 → NaHCO₃水で安息香酸を除去 → NaOH水を加えてフェノールを水層へ移す',
      'NaOH水を加えたあと、CO₂を吹き込む前に水層を捨てる',
      '最初から NaHCO₃水を加えてフェノールを溶かし出す',
      '希塩酸を加えたあと、そのままCO₂を通じる',
    ],
    correctIndex: 0,
    explanation:
      '酸性度の関係（カルボン酸 > H₂CO₃ > フェノール）を利用します。①希塩酸で塩基性のアニリンを水層へ、②弱塩基のNaHCO₃水で安息香酸のみを水層へ、③残ったエーテル層に強塩基のNaOH水を加えるとフェノールだけがナトリウムフェノキシドとして水層へ分離できます。',
  },
  {
    id: 'q-org-6',
    field: 'organic',
    unitId: 'org-4',
    difficulty: '標準',
    question:
      'サリチル酸に無水酢酸を反応させて得られる化合物、およびそのFeCl₃水溶液による呈色の有無として正しいものはどれか。',
    choices: [
      'アセチルサリチル酸 ／ 呈色しない',
      'サリチル酸メチル ／ 呈色する',
      'アセチルサリチル酸 ／ 青紫色に呈色する',
      'サリチル酸ナトリウム ／ 呈色しない',
    ],
    correctIndex: 0,
    explanation:
      'サリチル酸のフェノール性ヒドロキシ基(-OH)が無水酢酸でアセチル化（エステル化）されてアセチルサリチル酸（アスピリン）になります。フェノール性-OHがなくなるためFeCl₃では呈色しません。',
  },
  {
    id: 'q-org-7',
    field: 'organic',
    unitId: 'org-5',
    difficulty: '基礎',
    question:
      'テレフタル酸とエチレングリコールの縮合重合によって合成され、衣料用繊維や飲料用ボトルに広く使われる高分子化合物はどれか。',
    choices: [
      'ポリエチレンテレフタラート（PET）',
      'ナイロン6,6',
      'ポリメタクリル酸メチル（PMMA）',
      'フェノール樹脂',
    ],
    correctIndex: 0,
    explanation:
      'ジカルボン酸（テレフタル酸）とジオール（エチレングリコール）がエステル結合を連続してつくる縮合重合によりポリエチレンテレフタラート（PET）が得られます。',
  },
  {
    id: 'q-org-8',
    field: 'organic',
    unitId: 'org-6',
    difficulty: '標準',
    question:
      '次の二糖および単糖のうち、フェーリング液を還元しない（還元性をもたない）ものはどれか。',
    choices: ['スクロース', 'マルトース', 'ラクトース', 'フルクトース'],
    correctIndex: 0,
    explanation:
      'スクロースはα-グルコースの1位とβ-フルクトースの2位の還元性末端同士が結合しているため、水中で開環して-CHO基を生じることができず、還元性を示しません。フルクトースはケトースですが互変異性により還元性を示します。',
  },
  {
    id: 'q-org-9',
    field: 'organic',
    unitId: 'org-1',
    difficulty: '標準',
    question:
      'リービッヒの元素分析装置で、有機化合物を完全燃焼させて生じた H₂O と CO₂ を吸収させる管の接続順序として正しいものはどれか。',
    choices: [
      '1番目：塩化カルシウム管（H₂O吸収） → 2番目：ソーダ石灰管（CO₂吸収）',
      '1番目：ソーダ石灰管（CO₂吸収） → 2番目：塩化カルシウム管（H₂O吸収）',
      '1番目：濃硫酸 → 2番目：塩化カルシウム管',
      'どちらを先につないでも同じ結果になる',
    ],
    correctIndex: 0,
    explanation:
      'ソーダ石灰（CaO + NaOH）は強塩基性乾燥剤でもあるため、先に通すと CO₂ だけでなく H₂O も吸収してしまい分離定量できません。必ず塩化カルシウム管で先に H₂O だけを吸収させます。',
  },
  {
    id: 'q-org-10',
    field: 'organic',
    unitId: 'org-1',
    difficulty: '応用',
    question:
      '分子式 C₄H₁₀O で表されるアルコールの構造異性体（4種類）のうち、光学異性体（鏡像異性体）が存在するものはどれか。',
    choices: [
      '2-ブタノール',
      '1-ブタノール',
      '2-メチル-1-プロパノール',
      '2-メチル-2-プロパノール',
    ],
    correctIndex: 0,
    explanation:
      '2-ブタノール（CH₃-CH(OH)-CH₂CH₃）の2位の炭素には、-H、-OH、-CH₃、-C₂H₅ の4つの異なる原子団が結合しているため不斉炭素原子となり、鏡像異性体が存在します。',
  },
  {
    id: 'q-org-11',
    field: 'organic',
    unitId: 'org-2',
    difficulty: '基礎',
    question:
      'プロペン（CH₃-CH=CH₂）に臭化水素（HBr）を付加させたとき、マルコフニコフ則に従って主として得られる生成物はどれか。',
    choices: [
      '2-ブロモプロパン（CH₃-CHBr-CH₃）',
      '1-ブロモプロパン（CH₃-CH₂-CH₂Br）',
      '1,2-ジブロモプロパン',
      '2,2-ジブロモプロパン',
    ],
    correctIndex: 0,
    explanation:
      '非対称アルケンへの付加では、H原子がより多く結合している二重結合炭素（末端の=CH₂）にH⁺が付加し、Br⁻はよりHが少ない炭素（中央のCH）に結合するため 2-ブロモプロパンが主生成物になります。',
  },
  {
    id: 'q-org-12',
    field: 'organic',
    unitId: 'org-2',
    difficulty: '標準',
    question:
      '炭化カルシウム（CaC₂）に水を加えて発生する気体を、硫酸水銀(II)を触媒として希硫酸に通じたときに最終的に得られる化合物はどれか。',
    choices: [
      'アセトアルデヒド（CH₃CHO）',
      'エタノール（C₂H₅OH）',
      '酢酸（CH₃COOH）',
      'アセトン（CH₃COCH₃）',
    ],
    correctIndex: 0,
    explanation:
      'CaC₂ + 2H₂O で生じるアセチレン（HC≡CH）に水が付加すると、不安定なビニルアルコール（CH₂=CH-OH）を経て直ちに異性化し、アセトアルデヒド（CH₃CHO）になります。',
  },
  {
    id: 'q-org-13',
    field: 'organic',
    unitId: 'org-3',
    difficulty: '基礎',
    question:
      'アルコールの酸化について、二クロム酸カリウム酸性溶液を加えて加熱しても「ほとんど酸化されない」ものはどれか。',
    choices: [
      '2-メチル-2-プロパノール（第3級アルコール）',
      '1-プロパノール（第1級アルコール）',
      '2-プロパノール（第2級アルコール）',
      'エタノール（第1級アルコール）',
    ],
    correctIndex: 0,
    explanation:
      '-OH基のついた炭素原子にH原子が結合していない第3級アルコール（(CH₃)₃C-OH）は、穏やかな酸化反応では酸化されません。第1級はアルデヒド→カルボン酸、第2級はケトンになります。',
  },
  {
    id: 'q-org-14',
    field: 'organic',
    unitId: 'org-3',
    difficulty: '標準',
    question:
      '幾何異性体の関係にある不飽和ジカルボン酸 C₂H₂(COOH)₂ のうち、加熱により容易に分子内脱水して環状の酸無水物をつくるものはどれか。',
    choices: [
      'マレイン酸（cis体）',
      'フマル酸（trans体）',
      'シュウ酸',
      'テレフタル酸',
    ],
    correctIndex: 0,
    explanation:
      'マレイン酸は2つのカルボキシ基(-COOH)が二重結合の同じ側（cis位）に位置するため、加熱するとH₂Oがとれて無水マレイン酸になります。trans体のフマル酸は離れているため分子内脱水しません。',
  },
  {
    id: 'q-org-15',
    field: 'organic',
    unitId: 'org-4',
    difficulty: '基礎',
    question:
      'クメン法によってベンゼンとプロペンからフェノールを工業的に合成するとき、同時に大量に得られる有用な副生物はどれか。',
    choices: ['アセトン', 'ジエチルエーテル', 'ホルムアルデヒド', '酢酸'],
    correctIndex: 0,
    explanation:
      'クメン（イソプロピルベンゼン）を空気酸化してクメンヒドロペルオキシドとし、希硫酸で分解すると、フェノール（C₆H₅OH）とアセトン（CH₃COCH₃）が 1 : 1 で生成します。',
  },
  {
    id: 'q-org-16',
    field: 'organic',
    unitId: 'org-4',
    difficulty: '標準',
    question:
      'アニリン塩酸塩を氷冷下（5℃以下）で亜硝酸ナトリウム NaNO₂ と塩酸に反応させて生じた塩に、ナトリウムフェノキシド水溶液を加えると得られる赤橙色の化合物はどれか。',
    choices: [
      'p-ヒドロキシアゾベンゼン',
      '2,4,6-トリブロモフェノール',
      'アセトアニリド',
      'ニトロベンゼン',
    ],
    correctIndex: 0,
    explanation:
      'ジアゾ化で得た塩化ベンゼンジアゾニウムとナトリウムフェノキシドのカップリング反応により、アゾ基（-N=N-）をもつ赤橙色のアゾ染料「p-ヒドロキシアゾベンゼン」が得られます。',
  },
  {
    id: 'q-org-17',
    field: 'organic',
    unitId: 'org-5',
    difficulty: '標準',
    question:
      '合成繊維の製法について、ε-カプロラクタムの開環重合で得られるものと、ポリビニルアルコール（PVA）をホルムアルデヒドで処理して得られるものの組み合わせはどれか。',
    choices: [
      '開環重合：ナイロン6 ／ ホルマール化：ビニロン',
      '開環重合：ナイロン6,6 ／ ホルマール化：アラミド',
      '開環重合：PET ／ ホルマール化：レーヨン',
      '開環重合：ビニロン ／ ホルマール化：ナイロン6',
    ],
    correctIndex: 0,
    explanation:
      'ナイロン6は環状アミドであるε-カプロラクタムの開環重合で得られます。ビニロンはポリ酢酸ビニルをNaOHでけん化してPVAとし、水酸基の一部をHCHOでアセタール化（ホルマール化）して耐水性にした合成繊維です。',
  },
  {
    id: 'q-org-18',
    field: 'organic',
    unitId: 'org-5',
    difficulty: '基礎',
    question:
      'フェノール樹脂（ベークライト）や尿素樹脂などの「熱硬化性樹脂」に共通する構造と性質として正しいものはどれか。',
    choices: [
      '三次元の立体網目構造をもち、加熱しても軟化・融解しない',
      '直鎖状の分子構造をもち、加熱すると容易に軟化して再成形できる',
      '二重結合の付加重合のみで合成され、ゴム弾性を示す',
      '水に溶けやすく、酸性条件下で容易に加水分解される',
    ],
    correctIndex: 0,
    explanation:
      '熱硬化性樹脂は加熱によって架橋反応が進み、強固な三次元網目構造を形成するため、一度硬化すると再加熱しても軟化しません（熱可塑性樹脂との対比が重要）。',
  },
  {
    id: 'q-org-19',
    field: 'organic',
    unitId: 'org-6',
    difficulty: '標準',
    question:
      '多糖類であるデンプンとセルロースの構造・性質の比較として正しいものはどれか。',
    choices: [
      'デンプンはα-グルコースの重合体でヨウ素デンプン反応に陽性、セルロースはβ-グルコースの重合体で陰性である',
      'デンプンはβ-グルコース、セルロースはα-グルコースの重合体である',
      'アミロースは枝分かれ構造でヨウ素液により赤紫色、アミロペクチンは直鎖状で濃青色になる',
      'セルロースはらせん構造をとるため水によく溶ける',
    ],
    correctIndex: 0,
    explanation:
      'デンプン（α-グルコース）はらせん構造の中にヨウ素分子を取り込んで呈色します（直鎖アミロース：濃青色、枝分かれアミロペクチン：赤紫色）。セルロース（β-グルコース）は直線鎖が水素結合で束になり水に不溶でヨウ素反応は陰性です。',
  },
  {
    id: 'q-org-20',
    field: 'organic',
    unitId: 'org-6',
    difficulty: '応用',
    question:
      'タンパク質（卵白アルブミンなど）の水溶液に濃硝酸を加えて加熱すると黄色になり、冷却後アンモニア水を加えて塩基性にすると橙色に変わる検出反応と、対象となるアミノ酸の特徴はどれか。',
    choices: [
      'キサントプロテイン反応 ／ ベンゼン環をもつアミノ酸',
      'ビウレット反応 ／ ペプチド結合を2個以上もつ化合物',
      'ニンヒドリン反応 ／ すべてのα-アミノ酸',
      '硫黄の検出反応 ／ システインなどの含硫アミノ酸',
    ],
    correctIndex: 0,
    explanation:
      'ベンゼン環をもつアミノ酸（フェニルアラニン、チロシンなど）が濃硝酸でニトロ化されて黄色になり、塩基性にすると橙色に変化するのが「キサントプロテイン反応」です。',
  },
];

// ============================================================================
// 6. Flashcards (30 Cards)
// ============================================================================

export const FLASHCARDS: FlashcardItem[] = [
  // 理論 (10)
  {
    id: 'fc-t1',
    field: 'theoretical',
    category: '気体・定数',
    front: '標準状態（0℃, 1.013×10⁵ Pa）における理想気体 1 mol の体積',
    back: '22.4 L',
    detail: 'PV = nRT に P=1.00 atm, n=1, T=273.15 K, R=0.08206 を代入した値。',
  },
  {
    id: 'fc-t2',
    field: 'theoretical',
    category: '結合・分子',
    front: '水素結合を形成する3つの電気陰性度の大きい原子',
    back: 'F（フッ素）・O（酸素）・N（窒素）',
    detail: 'HF, H₂O, NH₃ の沸点が同族の他の水素化物に比べて異常に高い理由。',
  },
  {
    id: 'fc-t3',
    field: 'theoretical',
    category: '溶液',
    front: 'ファントホッフの浸透圧の公式',
    back: 'Π = cRT = (n/V)RT',
    detail: 'cはモル濃度[mol/L]。電解質の場合は電離後の全粒子倍率を掛ける。',
  },
  {
    id: 'fc-t4',
    field: 'theoretical',
    category: '反応速度・平衡',
    front: '平衡定数 K の値を変化させる唯一の要因',
    back: '温度のみ',
    detail: '圧力や濃度、触媒を変えても平衡定数 K 自体は変化しない。',
  },
  {
    id: 'fc-t5',
    field: 'theoretical',
    category: 'エンタルピー',
    front: '発熱反応と吸熱反応における ΔH の符号',
    back: '発熱反応：ΔH < 0（負）／ 吸熱反応：ΔH > 0（正）',
    detail: '生成物のエンタルピーから反応物のエンタルピーを引いた差が ΔH。',
  },
  {
    id: 'fc-t6',
    field: 'theoretical',
    category: '酸と塩基',
    front: '弱酸 + 強塩基の中和滴定に用いる指示薬と変色域',
    back: 'フェノールフタレイン（pH 8.0〜9.8・無色→赤色）',
    detail: '中和点の塩が加水分解して塩基性を示すため。',
  },
  {
    id: 'fc-t7',
    field: 'theoretical',
    category: '酸と塩基',
    front: '強酸 + 弱塩基の中和滴定に用いる指示薬と変色域',
    back: 'メチルオレンジ（pH 3.1〜4.4・赤色→黄色）',
    detail: '中和点の塩が加水分解して酸性を示すため。',
  },
  {
    id: 'fc-t8',
    field: 'theoretical',
    category: '電気化学',
    front: 'ファラデー定数 F の値と意味',
    back: '9.65 × 10⁴ C/mol（電子 1 mol あたりの電気量）',
    detail: 'Q = I × t = n(e⁻) × F で電気分解の析出量を計算する。',
  },
  {
    id: 'fc-t9',
    field: 'theoretical',
    category: '酸化還元',
    front: '過マンガン酸イオン MnO₄⁻ の酸性条件での半反応式',
    back: 'MnO₄⁻ + 8H⁺ + 5e⁻ → Mn²⁺ + 4H₂O',
    detail: '赤紫色（MnO₄⁻）から無色（Mn²⁺）へ変化する（酸化数 +7 → +2）。',
  },
  {
    id: 'fc-t10',
    field: 'theoretical',
    category: 'コロイド',
    front: '少量の電解質で疎水コロイドが沈殿する現象と、多量の電解質で親水コロイドが沈殿する現象',
    back: '疎水コロイド：凝析 ／ 親水コロイド：塩析',
    detail: '親水コロイドに疎水コロイドを混ぜて凝析しにくくしたものを保護コロイドと呼ぶ。',
  },

  // 無機 (10)
  {
    id: 'fc-i1',
    field: 'inorganic',
    category: '炎色反応',
    front: 'Li, Na, K, Ca, Ba, Cu の炎色反応の色',
    back: 'Li：赤 ／ Na：黄 ／ K：赤紫 ／ Ca：橙赤 ／ Ba：黄緑 ／ Cu：青緑',
    detail: '「リアカーなきK村、動力借りようとするもくれない馬力」。',
  },
  {
    id: 'fc-i2',
    field: 'inorganic',
    category: '沈殿の色',
    front: 'ハロゲン化銀（AgF, AgCl, AgBr, AgI）の水溶性と沈殿色',
    back: 'AgF：水に可溶 ／ AgCl：白 ／ AgBr：淡黄 ／ AgI：黄',
    detail: 'NH₃水には AgCl が易溶、AgBr が難〜微溶、AgI が不溶。',
  },
  {
    id: 'fc-i3',
    field: 'inorganic',
    category: '工業製法',
    front: 'アンモニア（ハーバー法）・硝酸（オストワルト法）・硫酸（接触法）の触媒',
    back: 'NH₃：Fe₃O₄ ／ HNO₃：Pt ／ H₂SO₄：V₂O₅',
    detail: '三大工業的製法と触媒の組み合わせは最頻出。',
  },
  {
    id: 'fc-i4',
    field: 'inorganic',
    category: '気体の乾燥',
    front: 'アンモニア NH₃ の乾燥に濃硫酸・CaCl₂・P₄O₁₀ を使えない理由と適切な乾燥剤',
    back: '濃硫酸・P₄O₁₀とは中和反応、CaCl₂とは錯体を形成するため。適切なのはソーダ石灰（CaO + NaOH）。',
    detail: '塩基性の気体には塩基性の乾燥剤を使うのが鉄則。',
  },
  {
    id: 'fc-i5',
    field: 'inorganic',
    category: '両性金属',
    front: '水酸化アルミニウム Al(OH)₃ と水酸化亜鉛 Zn(OH)₂ を過剰のNH₃水で区別する方法',
    back: 'Al(OH)₃ は白色沈殿のまま残るが、Zn(OH)₂ は [Zn(NH₃)₄]²⁺ となって溶ける',
    detail: '過剰のNaOHではどちらも [Al(OH)₄]⁻, [Zn(OH)₄]²⁻ となって溶ける。',
  },
  {
    id: 'fc-i6',
    field: 'inorganic',
    category: '鉄イオン検出',
    front: 'Fe²⁺ と Fe³⁺ を区別するシアニド錯体試薬と KSCN の呈色',
    back: 'Fe²⁺ + K₃[Fe(CN)₆] → 濃青色沈殿 ／ Fe³⁺ + K₄[Fe(CN)₆] → 濃青色沈殿 ／ Fe³⁺ + KSCN → 血赤色溶液',
    detail: 'Fe²⁺とKSCNでは変化しない。',
  },
  {
    id: 'fc-i7',
    field: 'inorganic',
    category: '硫化物沈殿',
    front: '硫化物のうち黒色ではない例外3つ（ZnS, CdS, MnS）の色',
    back: 'ZnS：白色 ／ CdS：黄色 ／ MnS：淡桃色',
    detail: 'CuS, PbS, Ag₂S, FeS, HgS などはすべて黒色沈殿。',
  },
  {
    id: 'fc-i8',
    field: 'inorganic',
    category: 'クロムイオン',
    front: 'クロム酸イオン CrO₄²⁻ とニクロム酸イオン Cr₂O₇²⁻ の色とpHによる移動',
    back: 'CrO₄²⁻（黄色・塩基性で安定） ⇌ Cr₂O₇²⁻（赤橙色・酸性で安定）',
    detail: 'Ag₂CrO₄ は赤褐色沈殿、BaCrO₄・PbCrO₄ は黄色沈殿。',
  },
  {
    id: 'fc-i9',
    field: 'inorganic',
    category: '不動態',
    front: '濃硝酸に対して表面に緻密な酸化皮膜をつくり溶けなくなる金属（不動態）',
    back: 'Fe（鉄）・Al（アルミニウム）・Cr（クロム）・Ni・Co',
    detail: '希硝酸には溶ける点に注意。',
  },
  {
    id: 'fc-i10',
    field: 'inorganic',
    category: 'アンモニアソーダ法',
    front: 'ソルベー法で最初に析出する物質と、アンモニア回収に使う物質',
    back: '析出：NaHCO₃（炭酸水素ナトリウム） ／ 回収：Ca(OH)₂（水酸化カルシウム）',
    detail: '全体の反応をまとめると CaCO₃ + 2NaCl → Na₂CO₃ + CaCl₂ となる。',
  },

  // 有機 (10)
  {
    id: 'fc-o1',
    field: 'organic',
    category: '元素分析',
    front: 'リービッヒの元素分析で吸収管をつなぐ順序と理由',
    back: '1番目：塩化カルシウム管（H₂O吸収） → 2番目：ソーダ石灰管（CO₂吸収）',
    detail: 'ソーダ石灰を先につなぐとH₂OとCO₂の両方を吸収してしまうため。',
  },
  {
    id: 'fc-o2',
    field: 'organic',
    category: 'アルケン・アルキン',
    front: 'アセチレンに水銀(II)塩触媒のもとで水を付加したときの最終生成物',
    back: 'アセトアルデヒド（CH₃CHO）',
    detail: '中間体のビニルアルコール（CH₂=CH-OH）が不安定ですぐにケト-エノール互変異性化する。',
  },
  {
    id: 'fc-o3',
    field: 'organic',
    category: '検出反応',
    front: 'ヨードホルム反応（I₂ + NaOHで黄色沈殿CHI₃）に陽性となる部分構造',
    back: 'CH₃-CH(OH)-R または CH₃-CO-R',
    detail: '代表例：エタノール、アセトアルデヒド、2-プロパノール、アセトン、2-ブタノン。',
  },
  {
    id: 'fc-o4',
    field: 'organic',
    category: '検出反応',
    front: 'フェーリング反応の正反応の色変化と生じる沈殿の化学式',
    back: '深青色溶液から赤色（赤褐色）沈殿 Cu₂O（酸化銅(I)）が生じる',
    detail: 'アルデヒド・ギ酸・ギ酸エステル・還元糖が陽性。ただし芳香族アルデヒド（ベンズアルデヒド）は銀鏡は陽性だがフェーリングには反応しにくい。',
  },
  {
    id: 'fc-o5',
    field: 'organic',
    category: '芳香族',
    front: 'クメン法でフェノールと同時に生成する副生物',
    back: 'アセトン（CH₃COCH₃）',
    detail: 'ベンゼン + プロペン → クメン → クメンヒドロペルオキシド → フェノール + アセトン。',
  },
  {
    id: 'fc-o6',
    field: 'organic',
    category: '芳香族・酸の強さ',
    front: 'カルボン酸・炭酸・フェノールの酸性の強さの序列',
    back: 'カルボン酸（R-COOH） > 炭酸（H₂CO₃） > フェノール（C₆H₅OH）',
    detail: 'NaHCO₃と反応してCO₂を出すのはカルボン酸のみ。フェノールの遊離にはCO₂吹込みを使う。',
  },
  {
    id: 'fc-o7',
    field: 'organic',
    category: '芳香族・アゾ染料',
    front: '塩化ベンゼンジアゾニウムの合成条件（温度と試薬）',
    back: 'アニリン塩酸塩に NaNO₂ + HCl を 5℃以下（氷冷）で反応させる',
    detail: '5℃を超えると水と反応してフェノールとN₂に分解してしまう。',
  },
  {
    id: 'fc-o8',
    field: 'organic',
    category: '合成高分子',
    front: 'ナイロン6,6 と ナイロン6 のそれぞれの単量体',
    back: 'ナイロン6,6：ヘキサメチレンジアミン + アジピン酸 ／ ナイロン6：ε-カプロラクタム',
    detail: 'ナイロン6,6は縮合重合、ナイロン6は開環重合で合成される。',
  },
  {
    id: 'fc-o9',
    field: 'organic',
    category: '天然高分子',
    front: '非還元糖である二糖の名前と構成単糖',
    back: 'スクロース（α-グルコース + β-フルクトース）',
    detail: '還元性末端（1位と2位）同士がグリコシド結合しているため開環できない。',
  },
  {
    id: 'fc-o10',
    field: 'organic',
    category: 'タンパク質',
    front: 'ビウレット反応とキサントプロテイン反応の対象と呈色',
    back: 'ビウレット（トリペプチド以上）：赤紫色 ／ キサントプロテイン（芳香族アミノ酸）：濃HNO₃で黄 → NH₃で橙色',
    detail: 'ニンヒドリン反応はすべてのα-アミノ酸（およびプロリン以外の遊離アミノ基）で青紫色。',
  },
];

// ============================================================================
// 7. UI Components
// ============================================================================

const NAV_ITEMS: { id: AppView; label: string }[] = [
  { id: 'notes', label: '総復習ノート' },
  { id: 'labs', label: '体験ラボ' },
  { id: 'quiz', label: '確認テスト' },
  { id: 'flashcards', label: '暗記カード' },
];

interface TopNavProps {
  activeView: AppView;
  onNavigate: (view: AppView) => void;
  onStartMockExam: () => void;
}

const TopNav: React.FC<TopNavProps> = ({
  activeView,
  onNavigate,
  onStartMockExam,
}) => {
  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-[1280px] items-center justify-between gap-4 px-4 py-3 sm:gap-8 sm:px-6">
        <a
          href="#top"
          onClick={(e) => {
            e.preventDefault();
            onNavigate('notes');
          }}
          className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
        >
          高校化学ラボ
        </a>

        <nav
          aria-label="メインナビゲーション"
          className="hidden md:flex items-center gap-7 text-sm font-medium"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                className={`relative py-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isActive
                    ? 'text-sky-700 font-semibold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
                aria-current={isActive ? 'page' : undefined}
              >
                {item.label}
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 -bottom-[13px] h-0.5 bg-sky-600"
                  />
                )}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onStartMockExam}
            className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
          >
            模擬テスト開始
          </button>
        </div>
      </div>

      <nav
        aria-label="モバイルナビゲーション"
        className="flex md:hidden items-center justify-around border-t border-slate-100 px-2 py-1.5 text-xs font-medium"
      >
        {NAV_ITEMS.map((item) => {
          const isActive = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onNavigate(item.id)}
              className={`rounded-md px-2.5 py-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                isActive
                  ? 'bg-sky-50 text-sky-700 font-semibold'
                  : 'text-slate-600'
              }`}
              aria-current={isActive ? 'page' : undefined}
            >
              {item.label}
            </button>
          );
        })}
      </nav>
    </header>
  );
};

interface StudyAtlasViewProps {
  units: ChemistryUnit[];
  masteredIds: string[];
  stats: StudyStats;
  onToggleMastered: (unitId: string) => void;
  onPracticeUnit: (field: ChemistryField) => void;
  onOpenLabForField: (field: ChemistryField) => void;
}

type FieldFilter = 'all' | ChemistryField;

const StudyAtlasView: React.FC<StudyAtlasViewProps> = ({
  units,
  masteredIds,
  stats,
  onToggleMastered,
  onPracticeUnit,
  onOpenLabForField,
}) => {
  const [fieldFilter, setFieldFilter] = useState<FieldFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedUnitId, setSelectedUnitId] = useState<string>(units[0]?.id ?? 'theo-1');
  const [redSheetMode, setRedSheetMode] = useState(false);
  const [revealedClozes, setRevealedClozes] = useState<Record<string, boolean>>({});

  const masteredSet = useMemo(() => new Set(masteredIds), [masteredIds]);

  const filteredUnits = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return units.filter((u) => {
      if (fieldFilter !== 'all' && u.field !== fieldFilter) return false;
      if (!q) return true;
      return (
        u.title.toLowerCase().includes(q) ||
        u.subtitle.toLowerCase().includes(q) ||
        u.points.some((p) => p.summary.toLowerCase().includes(q))
      );
    });
  }, [units, fieldFilter, searchQuery]);

  const activeUnit = useMemo(() => {
    return (
      filteredUnits.find((u) => u.id === selectedUnitId) ??
      filteredUnits[0] ??
      units[0]
    );
  }, [filteredUnits, selectedUnitId, units]);

  const toggleCloze = (key: string) => {
    setRevealedClozes((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const renderClozeText = (text: string, prefix: string) => {
    const parts = text.split(/(\{\{[^}]+\}\})/g);
    return parts.map((part, idx) => {
      if (part.startsWith('{{') && part.endsWith('}}')) {
        const inner = part.slice(2, -2);
        const key = `${prefix}-${idx}`;
        const isRevealed = !redSheetMode || !!revealedClozes[key];

        if (!redSheetMode) {
          return (
            <strong
              key={key}
              className="font-semibold text-sky-800 underline decoration-sky-200 decoration-2 underline-offset-4"
            >
              {inner}
            </strong>
          );
        }

        return (
          <button
            key={key}
            type="button"
            onClick={() => toggleCloze(key)}
            aria-label={isRevealed ? `隠す: ${inner}` : '赤シートの用語を表示'}
            className={`mx-0.5 inline-flex items-center rounded px-1.5 py-0.5 text-sm font-semibold transition-colors cursor-pointer ${
              isRevealed
                ? 'bg-rose-50 text-rose-800 ring-1 ring-rose-200'
                : 'bg-rose-600 text-transparent select-none hover:bg-rose-700'
            }`}
          >
            {inner}
          </button>
        );
      }
      return <React.Fragment key={`${prefix}-${idx}`}>{part}</React.Fragment>;
    });
  };

  const isMastered = activeUnit ? masteredSet.has(activeUnit.id) : false;

  return (
    <div className="space-y-6">
      <section
        aria-label="学習進捗サマリー"
        className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6"
      >
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              高校化学 全範囲 総復習ノート
            </h1>
            <p className="mt-1.5 text-sm text-slate-600">
              理論化学・無機化学・有機化学の頻出テーマを19単元に整理。赤シート機能で重要語句の定着を確認できます。
            </p>
          </div>
          <div className="flex items-baseline gap-2 text-sm text-slate-600 shrink-0">
            <span>全体の習得状況</span>
            <span className="font-mono text-2xl font-semibold text-slate-900 tabular-nums">
              {stats.masteredUnits}/{stats.totalUnits}
            </span>
            <span className="font-mono text-sm font-medium text-sky-700 tabular-nums">
              ({stats.overallPercent}%)
            </span>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-4 border-t border-slate-100 pt-4 sm:grid-cols-3">
          {(['theoretical', 'inorganic', 'organic'] as ChemistryField[]).map((field) => {
            const fStats = stats.byField[field];
            const barColor =
              field === 'theoretical'
                ? 'bg-sky-600'
                : field === 'inorganic'
                ? 'bg-emerald-600'
                : 'bg-amber-600';
            return (
              <div key={field} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs font-medium text-slate-700">
                  <span>{FIELD_LABELS[field]}</span>
                  <span className="font-mono tabular-nums text-slate-600">
                    {fStats.mastered}/{fStats.total} 単元 · {fStats.percent}%
                  </span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    className={`h-full transition-all duration-300 ${barColor}`}
                    style={{ width: `${fStats.percent}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div
          role="tablist"
          aria-label="化学分野フィルター"
          className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-200/70 p-1"
        >
          {(
            [
              { id: 'all', label: '全分野 (19)' },
              { id: 'theoretical', label: '理論化学 (7)' },
              { id: 'inorganic', label: '無機化学 (6)' },
              { id: 'organic', label: '有機化学 (6)' },
            ] as { id: FieldFilter; label: string }[]
          ).map((tab) => {
            const active = fieldFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setFieldFilter(tab.id)}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative min-w-[230px] flex-1 sm:w-60 sm:flex-initial">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
            />
            <label htmlFor="unit-search" className="sr-only">
              単元・キーワード検索
            </label>
            <input
              id="unit-search"
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="キーワード検索 (例: 平衡)"
              className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-sky-600 focus:outline-none"
            />
          </div>

          <button
            type="button"
            onClick={() => {
              setRedSheetMode((prev) => !prev);
              setRevealedClozes({});
            }}
            aria-pressed={redSheetMode}
            className={`inline-flex items-center gap-2 rounded-lg border px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              redSheetMode
                ? 'border-rose-300 bg-rose-50 text-rose-800'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            {redSheetMode ? (
              <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <Eye className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span>赤シート暗記: {redSheetMode ? 'ON' : 'OFF'}</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        <aside
          aria-label="単元一覧"
          className="lg:col-span-4 rounded-xl border border-slate-200 bg-white"
        >
          <div className="border-b border-slate-100 px-4 py-3">
            <h2 className="text-sm font-semibold text-slate-900">
              単元一覧 ({filteredUnits.length}件)
            </h2>
          </div>

          {filteredUnits.length === 0 ? (
            <div className="p-6 text-center text-sm text-slate-500">
              該当する単元が見つかりませんでした。検索条件を変更してください。
            </div>
          ) : (
            <ul className="divide-y divide-slate-100 max-h-[640px] overflow-y-auto">
              {filteredUnits.map((unit) => {
                const isSelected = activeUnit?.id === unit.id;
                const done = masteredSet.has(unit.id);
                return (
                  <li key={unit.id}>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedUnitId(unit.id);
                        setRevealedClozes({});
                      }}
                      className={`w-full px-4 py-3.5 text-left transition-colors cursor-pointer ${
                        isSelected ? 'bg-sky-50/70' : 'hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0 space-y-1">
                          <div className="flex items-center gap-1.5 text-xs text-slate-500">
                            <span>{FIELD_LABELS[unit.field]}</span>
                            <span aria-hidden="true">·</span>
                            <span>{unit.importance}</span>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums">
                              {unit.estimatedMinutes}分
                            </span>
                          </div>
                          <p
                            className={`text-sm font-semibold leading-snug ${
                              isSelected ? 'text-sky-900' : 'text-slate-900'
                            }`}
                          >
                            {unit.order}. {unit.title}
                          </p>
                        </div>

                        {done && (
                          <span
                            aria-label="習得済み"
                            className="mt-1 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-emerald-700"
                          >
                            <Check className="h-3.5 w-3.5" aria-hidden="true" />
                          </span>
                        )}
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </aside>

        {activeUnit && (
          <article
            aria-label={activeUnit.title}
            className="lg:col-span-8 rounded-xl border border-slate-200 bg-white p-6 sm:p-8"
          >
            <div className="flex flex-col gap-4 border-b border-slate-100 pb-6 sm:flex-row sm:items-start sm:justify-between">
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-slate-500">
                  <span>{FIELD_LABELS[activeUnit.field]}</span>
                  <span aria-hidden="true">·</span>
                  <span>第{activeUnit.order}講</span>
                  <span aria-hidden="true">·</span>
                  <span>{activeUnit.importance}</span>
                  <span aria-hidden="true">·</span>
                  <span>目安 {activeUnit.estimatedMinutes}分</span>
                </div>
                <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900">
                  {activeUnit.title}
                </h2>
                <p className="text-sm text-slate-600">{activeUnit.subtitle}</p>
              </div>

              <button
                type="button"
                onClick={() => onToggleMastered(activeUnit.id)}
                aria-pressed={isMastered}
                className={`inline-flex items-center gap-2 rounded-lg border px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isMastered
                    ? 'border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                <Check className="h-4 w-4" aria-hidden="true" />
                <span>{isMastered ? '習得済み' : '習得済みにする'}</span>
              </button>
            </div>

            {redSheetMode && (
              <div className="mt-4 rounded-lg border border-rose-200 bg-rose-50/60 px-4 py-2.5 text-xs text-rose-900">
                赤シート暗記モード有効中：赤いマスク部分をタップすると重要語句を確認できます。
              </div>
            )}

            <div className="mt-6 space-y-6">
              {activeUnit.points.map((point, idx) => (
                <section key={point.heading} className="space-y-2">
                  <h3 className="text-base font-semibold text-slate-900">
                    {idx + 1}. {point.heading}
                  </h3>
                  <p className="text-[15px] leading-relaxed text-slate-700">
                    {renderClozeText(point.summary, `${activeUnit.id}-p${idx}`)}
                  </p>
                  {point.examTip && (
                    <p className="rounded-lg bg-slate-50 px-3.5 py-2.5 text-xs leading-relaxed text-slate-600">
                      <span className="font-semibold text-slate-800">解法メモ：</span>
                      {point.examTip}
                    </p>
                  )}
                </section>
              ))}
            </div>

            {activeUnit.reactions.length > 0 && (
              <div className="mt-8 border-t border-slate-100 pt-6">
                <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                  <BookOpen className="h-4 w-4 text-sky-700" aria-hidden="true" />
                  <span>重要反応式・公式リファレンス</span>
                </h3>
                <div className="mt-3 space-y-3">
                  {activeUnit.reactions.map((rxn) => (
                    <div
                      key={rxn.label}
                      className="rounded-lg border border-slate-200 bg-slate-50/70 p-4"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                        <span className="font-semibold text-slate-700">{rxn.label}</span>
                        {rxn.condition && <span>条件: {rxn.condition}</span>}
                      </div>
                      <p className="mt-1.5 font-mono text-sm font-medium text-slate-900 break-words">
                        {rxn.equation}
                      </p>
                      <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                        {rxn.note}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="mt-6 rounded-lg border border-amber-200 bg-amber-50/60 p-4">
              <div className="flex items-start gap-3">
                <AlertTriangle
                  className="mt-0.5 h-4 w-4 shrink-0 text-amber-700"
                  aria-hidden="true"
                />
                <div className="space-y-1">
                  <h4 className="text-xs font-semibold text-amber-900">
                    入試で狙われやすい注意点
                  </h4>
                  <p className="text-sm leading-relaxed text-amber-950/90">
                    {activeUnit.pitfall}
                  </p>
                </div>
              </div>
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-5">
              <button
                type="button"
                onClick={() => onOpenLabForField(activeUnit.field)}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <FlaskConical className="h-3.5 w-3.5 text-sky-700" aria-hidden="true" />
                <span>{FIELD_LABELS[activeUnit.field]}の体験ラボを開く</span>
              </button>

              <button
                type="button"
                onClick={() => onPracticeUnit(activeUnit.field)}
                className="rounded-lg bg-sky-700 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-sky-800 whitespace-nowrap shrink-0 cursor-pointer"
              >
                {FIELD_LABELS[activeUnit.field]}の確認テストを解く
              </button>
            </div>
          </article>
        )}
      </div>
    </div>
  );
};

type GasSubMode = 'ideal-gas' | 'equilibrium';

const GasEquilibriumLab: React.FC = () => {
  const [subMode, setSubMode] = useState<GasSubMode>('ideal-gas');
  const [solveFor, setSolveFor] = useState<GasSolveTarget>('V');
  const [P_atm, setP] = useState(1.0);
  const [V_L, setV] = useState(22.4);
  const [n_mol, setN] = useState(1.0);
  const [T_K, setT] = useState(273);

  const gasResult = useMemo(
    () => solveIdealGasLaw({ P_atm, V_L, n_mol, T_K, solveFor }),
    [P_atm, V_L, n_mol, T_K, solveFor]
  );

  const [tempC, setTempC] = useState(450);
  const [pressureAtm, setPressureAtm] = useState(200);
  const [hasCatalyst, setHasCatalyst] = useState(true);

  const haberResult = useMemo(
    () => computeHaberEquilibrium(tempC, pressureAtm, hasCatalyst),
    [tempC, pressureAtm, hasCatalyst]
  );

  const particleCount = Math.min(36, Math.max(4, Math.round(gasResult.n_mol * 10)));
  const pistonRatio = Math.min(1, Math.max(0.18, gasResult.V_L / 50));
  const cylinderHeight = 220;
  const chamberHeight = Math.round(cylinderHeight * pistonRatio);
  const chamberTop = 250 - chamberHeight;

  const particles = useMemo(() => {
    const list: { cx: number; cy: number; id: number }[] = [];
    for (let i = 0; i < particleCount; i++) {
      const rx = (Math.sin(i * 12.9898 + 1.23) * 43758.5453) % 1;
      const ry = (Math.sin(i * 78.233 + 4.56) * 24634.6345) % 1;
      const ux = rx < 0 ? rx + 1 : rx;
      const uy = ry < 0 ? ry + 1 : ry;
      list.push({
        id: i,
        cx: 95 + ux * 170,
        cy: chamberTop + 14 + uy * Math.max(20, chamberHeight - 28),
      });
    }
    return list;
  }, [particleCount, chamberTop, chamberHeight]);

  const nh3Count = Math.round((haberResult.yieldPercent / 100) * 16);
  const reactantCount = 16 - nh3Count;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label="理論化学シミュレーション切替"
          className="inline-flex rounded-lg bg-slate-200/70 p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={subMode === 'ideal-gas'}
            onClick={() => setSubMode('ideal-gas')}
            className={`rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              subMode === 'ideal-gas'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            気体の状態方程式 (PV = nRT)
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={subMode === 'equilibrium'}
            onClick={() => setSubMode('equilibrium')}
            className={`rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              subMode === 'equilibrium'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            ルシャトリエの原理 (NH₃平衡)
          </button>
        </div>

        <button
          type="button"
          onClick={() => {
            if (subMode === 'ideal-gas') {
              setSolveFor('V');
              setP(1.0);
              setN(1.0);
              setT(273);
              setV(22.4);
            } else {
              setTempC(450);
              setPressureAtm(200);
              setHasCatalyst(true);
            }
          }}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          <span>標準条件へリセット</span>
        </button>
      </div>

      {subMode === 'ideal-gas' ? (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-stretch">
          <div className="lg:col-span-7 flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-6">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 className="font-display text-lg font-bold text-slate-900">
                  ピストン付き気体シリンダー模型
                </h3>
                <p className="mt-0.5 text-xs text-slate-500">
                  計算したい変数を1つ選び、他の3つのパラメータを変化させて体積・圧力・温度の比例関係を確認します。
                </p>
              </div>
              <div className="text-right font-mono text-xs text-slate-600 tabular-nums">
                <div>R = 0.0821 L·atm/(mol·K)</div>
                <div>{gasResult.P_kPa} kPa</div>
              </div>
            </div>

            <div className="my-4 flex items-center justify-center rounded-lg bg-slate-50 p-4">
              <svg
                viewBox="0 0 360 280"
                className="h-[250px] w-full max-w-[360px]"
                role="img"
                aria-label={`体積 ${gasResult.V_L} L、物質量 ${gasResult.n_mol} mol、温度 ${gasResult.T_K} K の気体シリンダー`}
              >
                <rect
                  x="150"
                  y={Math.max(10, chamberTop - 42)}
                  width="60"
                  height="24"
                  rx="4"
                  fill="#0284C7"
                />
                <text
                  x="180"
                  y={Math.max(26, chamberTop - 26)}
                  textAnchor="middle"
                  fill="#FFFFFF"
                  fontSize="11"
                  fontFamily="IBM Plex Mono, monospace"
                >
                  {gasResult.P_atm} atm
                </text>
                <rect
                  x="175"
                  y={chamberTop - 18}
                  width="10"
                  height="18"
                  fill="#64748B"
                />
                <rect
                  x="80"
                  y={chamberTop}
                  width="200"
                  height={chamberHeight}
                  fill={gasResult.T_K > 400 ? '#FEF3C7' : '#E0F2FE'}
                />
                {particles.map((pt) => (
                  <circle
                    key={pt.id}
                    cx={pt.cx}
                    cy={pt.cy}
                    r="4"
                    fill={gasResult.T_K > 400 ? '#D97706' : '#0284C7'}
                  />
                ))}
                <rect
                  x="80"
                  y={chamberTop - 8}
                  width="200"
                  height="10"
                  rx="2"
                  fill="#334155"
                />
                <path
                  d="M 78 24 L 78 252 L 282 252 L 282 24"
                  fill="none"
                  stroke="#0F172A"
                  strokeWidth="4"
                  strokeLinecap="round"
                />
                <text
                  x="300"
                  y="248"
                  fontSize="12"
                  fill="#334155"
                  fontFamily="IBM Plex Mono, monospace"
                >
                  V = {gasResult.V_L} L
                </text>
                <text
                  x="300"
                  y="228"
                  fontSize="11"
                  fill="#64748B"
                  fontFamily="IBM Plex Mono, monospace"
                >
                  T = {gasResult.T_K} K
                </text>
              </svg>
            </div>

            <div className="grid grid-cols-2 gap-3 border-t border-slate-100 pt-4 sm:grid-cols-4">
              <div className="rounded-lg bg-slate-50 p-3">
                <div className="text-xs text-slate-500">圧力 P</div>
                <div className="mt-0.5 font-mono text-base font-semibold text-slate-900 tabular-nums">
                  {gasResult.P_atm} atm
                </div>
              </div>
              <div className="rounded-lg bg-slate-50 p-3">
                <div className="text-xs text-slate-500">体積 V</div>
                <div className="mt-0.5 font-mono text-base font-semibold text-slate-900 tabular-nums">
                  {gasResult.V_L} L
                </div>
              </div>
              <div className="rounded-lg bg-slate-50 p-3">
                <div className="text-xs text-slate-500">物質量 n</div>
                <div className="mt-0.5 font-mono text-base font-semibold text-slate-900 tabular-nums">
                  {gasResult.n_mol} mol
                </div>
              </div>
              <div className="rounded-lg bg-slate-50 p-3">
                <div className="text-xs text-slate-500">絶対温度 T</div>
                <div className="mt-0.5 font-mono text-base font-semibold text-slate-900 tabular-nums">
                  {gasResult.T_K} K
                </div>
                <div className="font-mono text-[11px] text-slate-500 tabular-nums">
                  ({gasResult.T_C} °C)
                </div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-6 space-y-5">
            <div className="space-y-4">
              <div>
                <span className="block text-xs font-semibold text-slate-700">
                  求める変数（従属変数）を選択
                </span>
                <div className="mt-2 grid grid-cols-4 gap-1.5 rounded-lg bg-slate-100 p-1">
                  {(['P', 'V', 'n', 'T'] as GasSolveTarget[]).map((target) => (
                    <button
                      key={target}
                      type="button"
                      onClick={() => setSolveFor(target)}
                      className={`rounded-md py-1.5 font-mono text-xs font-semibold transition-colors cursor-pointer ${
                        solveFor === target
                          ? 'bg-white text-sky-700 shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {target} を計算
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex justify-between text-xs font-medium">
                  <label htmlFor="gas-p" className="text-slate-700">
                    圧力 P {solveFor === 'P' && '(自動計算中)'}
                  </label>
                  <span className="font-mono tabular-nums text-slate-900">
                    {gasResult.P_atm} atm
                  </span>
                </div>
                <input
                  id="gas-p"
                  type="range"
                  min="0.2"
                  max="5.0"
                  step="0.1"
                  disabled={solveFor === 'P'}
                  value={solveFor === 'P' ? Math.min(5, gasResult.P_atm) : P_atm}
                  onChange={(e) => setP(Number(e.target.value))}
                  className="w-full accent-sky-600 disabled:opacity-40"
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex justify-between text-xs font-medium">
                  <label htmlFor="gas-v" className="text-slate-700">
                    体積 V {solveFor === 'V' && '(自動計算中)'}
                  </label>
                  <span className="font-mono tabular-nums text-slate-900">
                    {gasResult.V_L} L
                  </span>
                </div>
                <input
                  id="gas-v"
                  type="range"
                  min="5"
                  max="50"
                  step="0.5"
                  disabled={solveFor === 'V'}
                  value={solveFor === 'V' ? Math.min(50, gasResult.V_L) : V_L}
                  onChange={(e) => setV(Number(e.target.value))}
                  className="w-full accent-sky-600 disabled:opacity-40"
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex justify-between text-xs font-medium">
                  <label htmlFor="gas-n" className="text-slate-700">
                    物質量 n {solveFor === 'n' && '(自動計算中)'}
                  </label>
                  <span className="font-mono tabular-nums text-slate-900">
                    {gasResult.n_mol} mol
                  </span>
                </div>
                <input
                  id="gas-n"
                  type="range"
                  min="0.2"
                  max="3.0"
                  step="0.1"
                  disabled={solveFor === 'n'}
                  value={solveFor === 'n' ? Math.min(3, gasResult.n_mol) : n_mol}
                  onChange={(e) => setN(Number(e.target.value))}
                  className="w-full accent-sky-600 disabled:opacity-40"
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex justify-between text-xs font-medium">
                  <label htmlFor="gas-t" className="text-slate-700">
                    絶対温度 T {solveFor === 'T' && '(自動計算中)'}
                  </label>
                  <span className="font-mono tabular-nums text-slate-900">
                    {gasResult.T_K} K ({gasResult.T_C} °C)
                  </span>
                </div>
                <input
                  id="gas-t"
                  type="range"
                  min="150"
                  max="600"
                  step="5"
                  disabled={solveFor === 'T'}
                  value={solveFor === 'T' ? Math.min(600, gasResult.T_K) : T_K}
                  onChange={(e) => setT(Number(e.target.value))}
                  className="w-full accent-sky-600 disabled:opacity-40"
                />
              </div>
            </div>

            <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 text-xs leading-relaxed text-slate-700">
              <div className="font-semibold text-slate-900">計算式と確認ポイント</div>
              <p className="mt-1 font-mono text-slate-800">
                P·V = {gasResult.P_atm} × {gasResult.V_L} = {(gasResult.P_atm * gasResult.V_L).toFixed(1)} atm·L
              </p>
              <p className="mt-1">
                標準状態（1.00 atm, 273 K, 1.00 mol）では理想気体1 molの体積が 22.4 L になります。
                温度を2倍（546 K）にすると定圧下で体積も2倍（シャルルの法則）になることを確認できます。
              </p>
            </div>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-stretch">
          <div className="lg:col-span-7 flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-6">
            <div>
              <h3 className="font-display text-lg font-bold text-slate-900">
                ハーバー・ボッシュ法：化学平衡と反応速度のジレンマ
              </h3>
              <p className="mt-1 font-mono text-sm font-medium text-slate-800">
                N₂(g) + 3H₂(g) ⇌ 2NH₃(g) &nbsp;&nbsp; ΔH = −92.4 kJ（正反応：発熱・分子数減少）
              </p>
            </div>

            <div className="my-5 rounded-xl border border-slate-200 bg-slate-50 p-5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
                <span>平衡容器内の分子バランス模式図</span>
                <span className="inline-flex items-center gap-1.5 font-semibold text-slate-900">
                  {haberResult.shiftDirection === 'right' && (
                    <>
                      <ArrowRight className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
                      <span className="text-emerald-800">右へ移動有利（NH₃生成増）</span>
                    </>
                  )}
                  {haberResult.shiftDirection === 'left' && (
                    <>
                      <ArrowLeft className="h-3.5 w-3.5 text-amber-700" aria-hidden="true" />
                      <span className="text-amber-800">左へ移動有利（分解側）</span>
                    </>
                  )}
                  {haberResult.shiftDirection === 'neutral' && (
                    <>
                      <Minus className="h-3.5 w-3.5 text-sky-700" aria-hidden="true" />
                      <span className="text-sky-800">標準工業条件域</span>
                    </>
                  )}
                </span>
              </div>

              <div className="mt-4 grid grid-cols-8 gap-2">
                {Array.from({ length: nh3Count }).map((_, idx) => (
                  <div
                    key={`nh3-${idx}`}
                    className="flex h-10 items-center justify-center rounded-lg border border-sky-200 bg-sky-100 font-mono text-xs font-semibold text-sky-900"
                  >
                    NH₃
                  </div>
                ))}
                {Array.from({ length: reactantCount }).map((_, idx) => (
                  <div
                    key={`re-${idx}`}
                    className="flex h-10 items-center justify-center rounded-lg border border-slate-200 bg-white font-mono text-xs text-slate-600"
                  >
                    {idx % 4 === 0 ? 'N₂' : 'H₂'}
                  </div>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="rounded-lg border border-slate-200 p-4">
                <div className="flex items-center justify-between text-xs text-slate-600">
                  <span>アンモニア平衡収率</span>
                  <span className="font-mono text-lg font-bold text-sky-700 tabular-nums">
                    {haberResult.yieldPercent}%
                  </span>
                </div>
                <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full bg-sky-600 transition-all duration-200"
                    style={{ width: `${haberResult.yieldPercent}%` }}
                  />
                </div>
              </div>

              <div className="rounded-lg border border-slate-200 p-4">
                <div className="flex items-center justify-between text-xs text-slate-600">
                  <span>相対反応速度（到達の速さ）</span>
                  <span className="font-mono text-lg font-bold text-emerald-700 tabular-nums">
                    {haberResult.rateIndex} / 100
                  </span>
                </div>
                <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full bg-emerald-600 transition-all duration-200"
                    style={{ width: `${haberResult.rateIndex}%` }}
                  />
                </div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-6 space-y-5">
            <div className="space-y-4">
              <div className="space-y-1.5">
                <div className="flex justify-between text-xs font-medium">
                  <label htmlFor="haber-temp" className="text-slate-700">
                    反応温度 T
                  </label>
                  <span className="font-mono tabular-nums text-slate-900">
                    {tempC} °C
                  </span>
                </div>
                <input
                  id="haber-temp"
                  type="range"
                  min="200"
                  max="700"
                  step="25"
                  value={tempC}
                  onChange={(e) => setTempC(Number(e.target.value))}
                  className="w-full accent-sky-600"
                />
                <p className="text-xs text-slate-600">{haberResult.tempEffectLabel}</p>
              </div>

              <div className="space-y-1.5">
                <div className="flex justify-between text-xs font-medium">
                  <label htmlFor="haber-press" className="text-slate-700">
                    反応圧力 P
                  </label>
                  <span className="font-mono tabular-nums text-slate-900">
                    {pressureAtm} atm
                  </span>
                </div>
                <input
                  id="haber-press"
                  type="range"
                  min="10"
                  max="400"
                  step="10"
                  value={pressureAtm}
                  onChange={(e) => setPressureAtm(Number(e.target.value))}
                  className="w-full accent-sky-600"
                />
                <p className="text-xs text-slate-600">{haberResult.pressureEffectLabel}</p>
              </div>

              <div className="flex items-center justify-between rounded-lg border border-slate-200 p-3.5">
                <div>
                  <span className="block text-xs font-semibold text-slate-900">
                    触媒（Fe₃O₄ 系）の使用
                  </span>
                  <span className="text-xs text-slate-500">
                    活性化エネルギーを低下させます
                  </span>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={hasCatalyst}
                  onClick={() => setHasCatalyst((prev) => !prev)}
                  className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                    hasCatalyst
                      ? 'bg-emerald-700 text-white'
                      : 'bg-slate-200 text-slate-700'
                  }`}
                >
                  {hasCatalyst ? '触媒あり' : '触媒なし'}
                </button>
              </div>
              <p className="text-xs text-slate-600">{haberResult.catalystEffectLabel}</p>
            </div>

            <div className="rounded-lg border border-amber-200 bg-amber-50/60 p-3.5 text-xs leading-relaxed text-amber-950">
              <strong className="font-semibold">入試頻出ポイント：</strong>
              温度を下げると平衡収率は上がりますが反応速度が極端に落ちます。そのため実際の工業生産では「400〜500℃・高圧（約200 atm）・触媒使用」という妥協条件が選ばれます。
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

const TitrationLab: React.FC = () => {
  const [acidType, setAcidType] = useState<AcidStrength>('weak');
  const [baseType, setBaseType] = useState<BaseStrength>('strong');
  const [acidConcM, setAcidConcM] = useState(0.1);
  const [acidVolMl, setAcidVolMl] = useState(20);
  const [baseConcM, setBaseConcM] = useState(0.1);
  const [cursorIndex, setCursorIndex] = useState(30);

  const result = useMemo(
    () =>
      computeTitrationCurve({
        acidType,
        acidConcM,
        acidVolMl,
        baseType,
        baseConcM,
      }),
    [acidType, acidConcM, acidVolMl, baseType, baseConcM]
  );

  const activePoint = result.points[Math.min(cursorIndex, result.points.length - 1)];
  const maxVol = Math.max(10, result.equivalenceVolMl * 2);

  const padL = 48;
  const padR = 20;
  const padT = 20;
  const padB = 38;
  const width = 560;
  const height = 310;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const toX = (vol: number) => padL + (vol / maxVol) * plotW;
  const toY = (pH: number) => padT + ((14 - pH) / 14) * plotH;

  const pathD = useMemo(() => {
    return result.points
      .map((pt, idx) => `${idx === 0 ? 'M' : 'L'} ${toX(pt.baseVolMl).toFixed(1)} ${toY(pt.pH).toFixed(1)}`)
      .join(' ');
  }, [result.points, maxVol]);

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-stretch">
      <div className="lg:col-span-7 flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h3 className="font-display text-lg font-bold text-slate-900">
              中和滴定曲線と指示薬の変色域シミュレーター
            </h3>
            <p className="mt-0.5 text-xs text-slate-500">
              酸・塩基の強弱を切り替えて、中和点のpHジャンプと適切な指示薬の対応を確認できます。
            </p>
          </div>
          <div className="text-right font-mono text-xs text-slate-600 tabular-nums">
            <div>中和点: {result.equivalenceVolMl} mL</div>
            <div>中和点 pH: {result.equivalencePh}</div>
          </div>
        </div>

        <div className="my-4 rounded-lg border border-slate-100 bg-slate-50/50 p-2">
          <svg
            viewBox={`0 0 ${width} ${height}`}
            className="w-full h-auto"
            role="img"
            aria-label="中和滴定曲線グラフ"
          >
            <rect
              x={padL}
              y={toY(9.8)}
              width={plotW}
              height={toY(8.0) - toY(9.8)}
              fill="#FCE7F3"
              opacity="0.85"
            />
            <text
              x={padL + 6}
              y={toY(9.8) + 12}
              fontSize="10"
              fill="#9D174D"
              fontFamily="Noto Sans JP, sans-serif"
            >
              フェノールフタレイン (8.0〜9.8)
            </text>

            <rect
              x={padL}
              y={toY(4.4)}
              width={plotW}
              height={toY(3.1) - toY(4.4)}
              fill="#FEF3C7"
              opacity="0.85"
            />
            <text
              x={padL + 6}
              y={toY(4.4) + 11}
              fontSize="10"
              fill="#92400E"
              fontFamily="Noto Sans JP, sans-serif"
            >
              メチルオレンジ (3.1〜4.4)
            </text>

            {[0, 7, 14].map((phVal) => (
              <g key={phVal}>
                <line
                  x1={padL}
                  y1={toY(phVal)}
                  x2={padL + plotW}
                  y2={toY(phVal)}
                  stroke={phVal === 7 ? '#94A3B8' : '#E2E8F0'}
                  strokeDasharray={phVal === 7 ? '4 4' : undefined}
                />
                <text
                  x={padL - 8}
                  y={toY(phVal) + 4}
                  textAnchor="end"
                  fontSize="11"
                  fill="#475569"
                  fontFamily="IBM Plex Mono, monospace"
                >
                  {phVal}
                </text>
              </g>
            ))}

            <line
              x1={padL}
              y1={padT}
              x2={padL}
              y2={padT + plotH}
              stroke="#334155"
              strokeWidth="1.5"
            />
            <line
              x1={padL}
              y1={padT + plotH}
              x2={padL + plotW}
              y2={padT + plotH}
              stroke="#334155"
              strokeWidth="1.5"
            />

            <line
              x1={toX(result.equivalenceVolMl)}
              y1={padT}
              x2={toX(result.equivalenceVolMl)}
              y2={padT + plotH}
              stroke="#0284C7"
              strokeWidth="1"
              strokeDasharray="4 4"
            />

            <path
              d={pathD}
              fill="none"
              stroke="#0F172A"
              strokeWidth="2.5"
              strokeLinecap="round"
            />

            <circle
              cx={toX(result.equivalenceVolMl)}
              cy={toY(result.equivalencePh)}
              r="5"
              fill="#0284C7"
              stroke="#FFFFFF"
              strokeWidth="1.5"
            />

            {activePoint && (
              <circle
                cx={toX(activePoint.baseVolMl)}
                cy={toY(activePoint.pH)}
                r="6"
                fill="#DC2626"
                stroke="#FFFFFF"
                strokeWidth="2"
              />
            )}

            <text
              x={padL + plotW / 2}
              y={height - 8}
              textAnchor="middle"
              fontSize="11"
              fill="#475569"
            >
              滴下した塩基の体積 [mL]
            </text>
            <text
              x="14"
              y={padT + plotH / 2}
              textAnchor="middle"
              fontSize="11"
              fill="#475569"
              transform={`rotate(-90 14 ${padT + plotH / 2})`}
            >
              pH
            </text>
          </svg>
        </div>

        <div className="space-y-1.5 border-t border-slate-100 pt-4">
          <div className="flex items-center justify-between text-xs font-medium">
            <label htmlFor="titration-cursor" className="text-slate-700">
              滴下位置のpHを確認（赤い点）
            </label>
            <span className="font-mono tabular-nums text-slate-900">
              滴下量 {activePoint?.baseVolMl} mL → pH {activePoint?.pH}
            </span>
          </div>
          <input
            id="titration-cursor"
            type="range"
            min="0"
            max={result.points.length - 1}
            step="1"
            value={cursorIndex}
            onChange={(e) => setCursorIndex(Number(e.target.value))}
            className="w-full accent-rose-600"
          />
        </div>
      </div>

      <div className="lg:col-span-5 flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-6 space-y-5">
        <div className="space-y-4">
          <div>
            <span className="block text-xs font-semibold text-slate-700">
              ビーカー内の酸の種類
            </span>
            <div className="mt-1.5 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setAcidType('strong')}
                className={`rounded-lg border px-3 py-2 text-xs font-semibold cursor-pointer ${
                  acidType === 'strong'
                    ? 'border-sky-600 bg-sky-50 text-sky-900'
                    : 'border-slate-200 bg-white text-slate-700'
                }`}
              >
                強酸（HCl）
              </button>
              <button
                type="button"
                onClick={() => setAcidType('weak')}
                className={`rounded-lg border px-3 py-2 text-xs font-semibold cursor-pointer ${
                  acidType === 'weak'
                    ? 'border-sky-600 bg-sky-50 text-sky-900'
                    : 'border-slate-200 bg-white text-slate-700'
                }`}
              >
                弱酸（CH₃COOH）
              </button>
            </div>
          </div>

          <div>
            <span className="block text-xs font-semibold text-slate-700">
              ビュレットから滴下する塩基の種類
            </span>
            <div className="mt-1.5 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setBaseType('strong')}
                className={`rounded-lg border px-3 py-2 text-xs font-semibold cursor-pointer ${
                  baseType === 'strong'
                    ? 'border-sky-600 bg-sky-50 text-sky-900'
                    : 'border-slate-200 bg-white text-slate-700'
                }`}
              >
                強塩基（NaOH）
              </button>
              <button
                type="button"
                onClick={() => setBaseType('weak')}
                className={`rounded-lg border px-3 py-2 text-xs font-semibold cursor-pointer ${
                  baseType === 'weak'
                    ? 'border-sky-600 bg-sky-50 text-sky-900'
                    : 'border-slate-200 bg-white text-slate-700'
                }`}
              >
                弱塩基（NH₃）
              </button>
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex justify-between text-xs font-medium">
              <label htmlFor="acid-conc" className="text-slate-700">
                酸のモル濃度
              </label>
              <span className="font-mono tabular-nums text-slate-900">
                {acidConcM.toFixed(2)} mol/L
              </span>
            </div>
            <input
              id="acid-conc"
              type="range"
              min="0.05"
              max="0.20"
              step="0.01"
              value={acidConcM}
              onChange={(e) => setAcidConcM(Number(e.target.value))}
              className="w-full accent-sky-600"
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex justify-between text-xs font-medium">
              <label htmlFor="acid-vol" className="text-slate-700">
                酸の体積
              </label>
              <span className="font-mono tabular-nums text-slate-900">
                {acidVolMl} mL
              </span>
            </div>
            <input
              id="acid-vol"
              type="range"
              min="10"
              max="30"
              step="5"
              value={acidVolMl}
              onChange={(e) => setAcidVolMl(Number(e.target.value))}
              className="w-full accent-sky-600"
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex justify-between text-xs font-medium">
              <label htmlFor="base-conc" className="text-slate-700">
                塩基のモル濃度
              </label>
              <span className="font-mono tabular-nums text-slate-900">
                {baseConcM.toFixed(2)} mol/L
              </span>
            </div>
            <input
              id="base-conc"
              type="range"
              min="0.05"
              max="0.20"
              step="0.01"
              value={baseConcM}
              onChange={(e) => setBaseConcM(Number(e.target.value))}
              className="w-full accent-sky-600"
            />
          </div>
        </div>

        <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 space-y-1.5">
          <div className="text-xs font-semibold text-slate-900">
            推奨される指示薬：{result.recommendedIndicator}
          </div>
          <p className="text-xs leading-relaxed text-slate-600">
            {result.indicatorReason}
          </p>
        </div>
      </div>
    </div>
  );
};

const REAGENT_STEPS: { id: ReagentStepId; label: string; short: string }[] = [
  { id: 'HCl', label: '① 希塩酸 (HCl) を加える', short: '希HCl' },
  { id: 'H2S_acid', label: '② 酸性条件で H₂S を通じる', short: 'H₂S (酸性)' },
  { id: 'NH3_excess', label: '③ 煮沸・HNO₃酸化後 過剰NH₃水', short: '過剰 NH₃水' },
  { id: 'H2S_basic', label: '④ 塩基性条件で H₂S を通じる', short: 'H₂S (塩基性)' },
  { id: 'CO3_2minus', label: '⑤ (NH₄)₂CO₃ 水溶液を加える', short: '(NH₄)₂CO₃' },
];

const CationSeparationLab: React.FC = () => {
  const [selectedCations, setSelectedCations] = useState<CationId[]>([
    'Ag+',
    'Cu2+',
    'Fe3+',
    'Al3+',
    'Zn2+',
    'Ba2+',
    'Na+',
  ]);
  const [appliedSteps, setAppliedSteps] = useState<ReagentStepId[]>([]);

  const result = useMemo(
    () => evaluateCationExperiment(selectedCations, appliedSteps),
    [selectedCations, appliedSteps]
  );

  const toggleCation = (id: CationId) => {
    setSelectedCations((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const applyStep = (step: ReagentStepId) => {
    if (appliedSteps.includes(step)) return;
    setAppliedSteps((prev) => [...prev, step]);
  };

  const solutionColor = useMemo(() => {
    const hasDeepBlue = result.complexIons.some((c) => c.cation === 'Cu2+');
    if (hasDeepBlue) return { bg: '#1D4ED8', text: '深青色 ([Cu(NH₃)₄]²⁺)' };
    if (result.remainingIons.includes('Cu2+'))
      return { bg: '#7DD3FC', text: '青色 (Cu²⁺含有)' };
    if (result.remainingIons.includes('Fe3+'))
      return { bg: '#FCD34D', text: '黄褐色 (Fe³⁺含有)' };
    return { bg: '#F1F5F9', text: '無色透明' };
  }, [result]);

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
      <div className="lg:col-span-7 space-y-5 rounded-xl border border-slate-200 bg-white p-6">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="font-display text-lg font-bold text-slate-900">
              陽イオン系統分離・沈殿シミュレーター
            </h3>
            <p className="mt-0.5 text-xs text-slate-500">
              試験管に入れるイオンを選び、試薬を順番（または任意）に加えて沈殿と錯イオンの変化を観察します。
            </p>
          </div>
          <button
            type="button"
            onClick={() => setAppliedSteps([])}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>やり直す</span>
          </button>
        </div>

        <div className="grid grid-cols-1 gap-5 rounded-xl border border-slate-200 bg-slate-50 p-5 sm:grid-cols-12 sm:items-center">
          <div className="sm:col-span-5 flex flex-col items-center">
            <svg
              viewBox="0 0 180 210"
              className="h-[190px] w-[160px]"
              role="img"
              aria-label={`現在の水溶液: ${solutionColor.text}、沈殿 ${result.precipitates.length}種`}
            >
              <rect
                x="34"
                y="62"
                width="112"
                height="120"
                rx="4"
                fill={solutionColor.bg}
                opacity="0.88"
              />
              {result.precipitates.slice(-5).map((ppt, idx) => (
                <rect
                  key={`${ppt.cation}-${ppt.step}`}
                  x="36"
                  y={168 - idx * 10}
                  width="108"
                  height="9"
                  rx="2"
                  fill={ppt.colorHex}
                  stroke="#94A3B8"
                  strokeWidth="0.7"
                />
              ))}
              <path
                d="M 28 28 L 34 36 L 34 182 Q 34 188 40 188 L 140 188 Q 146 188 146 182 L 146 36 L 152 28"
                fill="none"
                stroke="#0F172A"
                strokeWidth="3"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            <span className="mt-1 text-xs font-medium text-slate-700">
              上澄み液：{solutionColor.text}
            </span>
          </div>

          <div className="sm:col-span-7 space-y-3">
            <div>
              <div className="text-xs font-semibold text-slate-700">
                液中に残っている陽イオン ({result.remainingIons.length}種)
              </div>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {result.remainingIons.length === 0 ? (
                  <span className="text-xs text-slate-500">
                    すべてのイオンが沈殿として分離されました
                  </span>
                ) : (
                  result.remainingIons.map((ion) => (
                    <span
                      key={ion}
                      className="rounded border border-slate-200 bg-white px-2 py-0.5 font-mono text-xs font-medium text-slate-800"
                    >
                      {ion}
                    </span>
                  ))
                )}
              </div>
            </div>

            {result.complexIons.length > 0 && (
              <div>
                <div className="text-xs font-semibold text-sky-900">
                  生成した錯イオン（再溶解・溶存）
                </div>
                <ul className="mt-1 space-y-1">
                  {result.complexIons.map((cx) => (
                    <li
                      key={cx.formula}
                      className="rounded border border-sky-200 bg-sky-50 px-2.5 py-1.5 text-xs text-sky-950"
                    >
                      <span className="font-mono font-semibold">{cx.formula}</span>
                      <span className="mx-1.5 text-sky-400">·</span>
                      <span>{cx.colorName}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </div>

        <div className="space-y-2.5">
          <h4 className="text-sm font-semibold text-slate-900">
            生じた沈殿と反応式 ({result.precipitates.length}件)
          </h4>
          {result.precipitates.length === 0 ? (
            <p className="rounded-lg border border-dashed border-slate-200 p-4 text-xs text-slate-500">
              右側の試薬ボタンをクリックして系統分離を開始してください。
            </p>
          ) : (
            <ul className="space-y-2">
              {result.precipitates.map((ppt) => (
                <li
                  key={`${ppt.cation}-${ppt.step}`}
                  className="flex items-start gap-3 rounded-lg border border-slate-200 bg-white p-3.5"
                >
                  <span
                    aria-hidden="true"
                    className="mt-0.5 h-5 w-5 shrink-0 rounded border border-slate-300"
                    style={{ backgroundColor: ppt.colorHex }}
                  />
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-mono text-sm font-bold text-slate-900">
                        {ppt.formula}
                      </span>
                      <span className="text-slate-400">·</span>
                      <span className="font-semibold text-slate-700">{ppt.colorName}</span>
                      <span className="text-slate-400">·</span>
                      <span className="font-mono text-slate-600">{ppt.equation}</span>
                    </div>
                    <p className="text-xs text-slate-600">{ppt.note}</p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {result.flames.length > 0 && (
          <div className="border-t border-slate-100 pt-4">
            <h4 className="flex items-center gap-1.5 text-xs font-semibold text-slate-900">
              <Flame className="h-4 w-4 text-amber-600" aria-hidden="true" />
              <span>残存イオンの炎色反応チェック</span>
            </h4>
            <div className="mt-2.5 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              {result.flames.map((fl) => (
                <div
                  key={fl.cation}
                  className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2"
                >
                  <span
                    aria-hidden="true"
                    className="h-3.5 w-3.5 shrink-0 rounded-full"
                    style={{ backgroundColor: fl.colorHex }}
                  />
                  <div className="text-xs">
                    <span className="font-mono font-semibold text-slate-900">{fl.cation}</span>
                    <span className="ml-1.5 text-slate-600">{fl.colorName}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      <div className="lg:col-span-5 space-y-5 rounded-xl border border-slate-200 bg-white p-6">
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-semibold text-slate-900">
              1. 混合溶液の陽イオンを選択
            </h4>
            <button
              type="button"
              onClick={() => {
                setSelectedCations([
                  'Ag+',
                  'Pb2+',
                  'Cu2+',
                  'Fe3+',
                  'Al3+',
                  'Zn2+',
                  'Ba2+',
                  'Ca2+',
                  'Na+',
                  'K+',
                ]);
                setAppliedSteps([]);
              }}
              className="text-xs font-medium text-sky-700 hover:underline cursor-pointer"
            >
              全10種を選択
            </button>
          </div>
          <div className="grid grid-cols-2 gap-2">
            {CATION_CATALOG.map((cat) => {
              const active = selectedCations.includes(cat.id);
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => toggleCation(cat.id)}
                  aria-pressed={active}
                  className={`flex items-center justify-between rounded-lg border px-3 py-2 text-left text-xs font-medium transition-colors cursor-pointer ${
                    active
                      ? 'border-sky-600 bg-sky-50 text-sky-950'
                      : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  <span className="truncate">{cat.name}</span>
                  <span className="ml-1 font-mono text-[11px] text-slate-500">
                    {active ? '入' : '—'}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="border-t border-slate-100 pt-5 space-y-3">
          <h4 className="text-sm font-semibold text-slate-900">
            2. 分離試薬を順に加える
          </h4>
          <div className="space-y-2">
            {REAGENT_STEPS.map((step) => {
              const applied = appliedSteps.includes(step.id);
              return (
                <button
                  key={step.id}
                  type="button"
                  disabled={applied || selectedCations.length === 0}
                  onClick={() => applyStep(step.id)}
                  className={`flex w-full items-center justify-between rounded-lg border px-4 py-2.5 text-left text-xs font-semibold transition-colors cursor-pointer disabled:cursor-default ${
                    applied
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                      : 'border-slate-200 bg-white text-slate-800 hover:border-sky-300 hover:bg-sky-50/50'
                  }`}
                >
                  <span>{step.label}</span>
                  <span className="font-mono text-[11px]">
                    {applied ? '添加済み' : '加える'}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};

type MapSeries = 'aliphatic' | 'aromatic';

const OrganicMapLab: React.FC = () => {
  const [series, setSeries] = useState<MapSeries>('aliphatic');
  const [selectedNodeId, setSelectedNodeId] = useState<string>('ethanol');
  const [selectedEdgeIdx, setSelectedEdgeIdx] = useState<number | null>(null);

  const nodes = series === 'aliphatic' ? ALIPHATIC_NODES : AROMATIC_NODES;
  const edges = series === 'aliphatic' ? ALIPHATIC_EDGES : AROMATIC_EDGES;

  const activeNode: OrganicNode | undefined = useMemo(
    () => nodes.find((n) => n.id === selectedNodeId) ?? nodes[0],
    [nodes, selectedNodeId]
  );

  const activeEdge: OrganicEdge | undefined =
    selectedEdgeIdx !== null ? edges[selectedEdgeIdx] : undefined;

  const relatedEdges = useMemo(() => {
    if (!activeNode) return [];
    return edges.filter((e) => e.from === activeNode.id || e.to === activeNode.id);
  }, [edges, activeNode]);

  const handleSwitchSeries = (next: MapSeries) => {
    setSeries(next);
    setSelectedEdgeIdx(null);
    setSelectedNodeId(next === 'aliphatic' ? 'ethanol' : 'benzene');
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label="有機化学反応マップ切替"
          className="inline-flex rounded-lg bg-slate-200/70 p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={series === 'aliphatic'}
            onClick={() => handleSwitchSeries('aliphatic')}
            className={`rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              series === 'aliphatic'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            脂肪族化合物の相互変換
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={series === 'aromatic'}
            onClick={() => handleSwitchSeries('aromatic')}
            className={`rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              series === 'aromatic'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            芳香族化合物（ベンゼン・アニリン・フェノール）
          </button>
        </div>
        <span className="text-xs text-slate-500">
          化合物または矢印をクリックして反応条件と検出法を確認
        </span>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-stretch">
        <div className="lg:col-span-8 rounded-xl border border-slate-200 bg-white p-4 overflow-x-auto">
          <svg
            viewBox="0 0 1120 440"
            className="min-w-[740px] w-full h-auto"
            role="img"
            aria-label="有機化合物 反応経路マップ"
          >
            <defs>
              <marker
                id="org-arrow"
                viewBox="0 0 10 10"
                refX="9"
                refY="5"
                markerWidth="6"
                markerHeight="6"
                orient="auto-start-reverse"
              >
                <path d="M 0 1 L 10 5 L 0 9 z" fill="#64748B" />
              </marker>
              <marker
                id="org-arrow-active"
                viewBox="0 0 10 10"
                refX="9"
                refY="5"
                markerWidth="7"
                markerHeight="7"
                orient="auto-start-reverse"
              >
                <path d="M 0 1 L 10 5 L 0 9 z" fill="#D97706" />
              </marker>
            </defs>

            {edges.map((edge, idx) => {
              const fromNode = nodes.find((n) => n.id === edge.from);
              const toNode = nodes.find((n) => n.id === edge.to);
              if (!fromNode || !toNode) return null;

              const dx = toNode.x - fromNode.x;
              const dy = toNode.y - fromNode.y;
              const dist = Math.hypot(dx, dy) || 1;
              const ux = dx / dist;
              const uy = dy / dist;

              const hasReverse = edges.some(
                (other) => other.from === edge.to && other.to === edge.from
              );
              const offset = hasReverse ? 16 : 0;
              const nx = -uy * offset;
              const ny = ux * offset;

              const halfW = 76;
              const halfH = 36;
              const scaleStart = Math.min(
                Math.abs(ux) > 0.001 ? halfW / Math.abs(ux) : Infinity,
                Math.abs(uy) > 0.001 ? halfH / Math.abs(uy) : Infinity
              );

              const x1 = fromNode.x + ux * scaleStart + nx;
              const y1 = fromNode.y + uy * scaleStart + ny;
              const x2 = toNode.x - ux * scaleStart + nx;
              const y2 = toNode.y - uy * scaleStart + ny;

              const midX = (x1 + x2) / 2 + nx * 0.45;
              const midY = (y1 + y2) / 2 + ny * 0.45;

              const isSelected = selectedEdgeIdx === idx;
              const shortLabel =
                edge.reagent.length > 18
                  ? `${edge.reagent.slice(0, 17)}…`
                  : edge.reagent;

              return (
                <g
                  key={`${edge.from}-${edge.to}-${idx}`}
                  className="cursor-pointer"
                  onClick={() => setSelectedEdgeIdx(idx)}
                >
                  <line
                    x1={x1}
                    y1={y1}
                    x2={x2}
                    y2={y2}
                    stroke={isSelected ? '#D97706' : '#94A3B8'}
                    strokeWidth={isSelected ? '2.5' : '1.75'}
                    markerEnd={isSelected ? 'url(#org-arrow-active)' : 'url(#org-arrow)'}
                  />
                  <rect
                    x={midX - 64}
                    y={midY - 11}
                    width="128"
                    height="22"
                    rx="4"
                    fill={isSelected ? '#FEF3C7' : '#F8FAFC'}
                    stroke={isSelected ? '#D97706' : '#CBD5E1'}
                  />
                  <text
                    x={midX}
                    y={midY + 3.5}
                    textAnchor="middle"
                    fontSize="10"
                    fontWeight={isSelected ? '600' : '500'}
                    fill={isSelected ? '#92400E' : '#334155'}
                  >
                    {shortLabel}
                  </text>
                </g>
              );
            })}

            {nodes.map((node) => {
              const isSelected = activeNode?.id === node.id && selectedEdgeIdx === null;
              return (
                <g
                  key={node.id}
                  transform={`translate(${node.x - 72}, ${node.y - 32})`}
                  className="cursor-pointer"
                  onClick={() => {
                    setSelectedNodeId(node.id);
                    setSelectedEdgeIdx(null);
                  }}
                >
                  <rect
                    width="144"
                    height="64"
                    rx="10"
                    fill={isSelected ? '#FFFBEB' : '#FFFFFF'}
                    stroke={isSelected ? '#D97706' : '#CBD5E1'}
                    strokeWidth={isSelected ? '2' : '1.25'}
                  />
                  <text
                    x="72"
                    y="23"
                    textAnchor="middle"
                    fontSize="11.5"
                    fontWeight="700"
                    fill="#0F172A"
                  >
                    {node.name.length > 11 ? `${node.name.slice(0, 10)}…` : node.name}
                  </text>
                  <text
                    x="72"
                    y="41"
                    textAnchor="middle"
                    fontSize="10.5"
                    fontFamily="IBM Plex Mono, monospace"
                    fill="#475569"
                  >
                    {node.formula.length > 18
                      ? `${node.formula.slice(0, 17)}…`
                      : node.formula}
                  </text>
                  <text
                    x="72"
                    y="55"
                    textAnchor="middle"
                    fontSize="9.5"
                    fill="#64748B"
                  >
                    {node.group}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        <div className="lg:col-span-4 rounded-xl border border-slate-200 bg-white p-6 space-y-5">
          {activeEdge ? (
            <div className="space-y-4">
              <div>
                <div className="text-xs font-medium text-amber-700">
                  選択中の反応ステップ
                </div>
                <h4 className="mt-1 font-display text-lg font-bold text-slate-900">
                  {activeEdge.reactionType}
                </h4>
              </div>
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 space-y-1.5">
                <div className="text-xs text-slate-500">試薬・条件</div>
                <div className="text-sm font-semibold text-slate-900">
                  {activeEdge.reagent}
                </div>
              </div>
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 space-y-1.5">
                <div className="text-xs text-slate-500">化学反応式</div>
                <div className="font-mono text-xs leading-relaxed text-slate-900">
                  {activeEdge.equation}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedEdgeIdx(null)}
                className="text-xs font-semibold text-sky-700 hover:underline cursor-pointer"
              >
                化合物の詳細表示に戻る
              </button>
            </div>
          ) : (
            activeNode && (
              <div className="space-y-4">
                <div>
                  <div className="text-xs text-slate-500">
                    {activeNode.group} · {activeNode.functionalGroup}
                  </div>
                  <h4 className="mt-1 font-display text-xl font-bold text-slate-900">
                    {activeNode.name}
                  </h4>
                  <p className="mt-0.5 font-mono text-sm font-medium text-amber-800">
                    {activeNode.formula}
                  </p>
                </div>

                <div className="space-y-1.5">
                  <div className="text-xs font-semibold text-slate-800">主な性質・製法</div>
                  <ul className="list-disc pl-4 space-y-1 text-xs leading-relaxed text-slate-600">
                    {activeNode.properties.map((p) => (
                      <li key={p}>{p}</li>
                    ))}
                  </ul>
                </div>

                <div className="space-y-1.5">
                  <div className="text-xs font-semibold text-slate-800">
                    特徴的な検出反応
                  </div>
                  <ul className="space-y-1">
                    {activeNode.detectionTests.map((t) => (
                      <li
                        key={t}
                        className="rounded border border-amber-200 bg-amber-50/60 px-2.5 py-1.5 text-xs text-amber-950"
                      >
                        {t}
                      </li>
                    ))}
                  </ul>
                </div>

                {relatedEdges.length > 0 && (
                  <div className="border-t border-slate-100 pt-3 space-y-2">
                    <div className="text-xs font-semibold text-slate-800">
                      関連する反応経路 ({relatedEdges.length}件)
                    </div>
                    <ul className="space-y-1.5">
                      {relatedEdges.map((re, i) => (
                        <li
                          key={`${re.from}-${re.to}-${i}`}
                          className="rounded bg-slate-50 px-2.5 py-2 text-xs text-slate-700"
                        >
                          <div className="font-semibold text-slate-900">
                            {re.reactionType}（{re.reagent}）
                          </div>
                          <div className="mt-0.5 font-mono text-[11px] text-slate-600">
                            {re.equation}
                          </div>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )
          )}
        </div>
      </div>
    </div>
  );
};

const LAB_TABS: { id: LabKind; fieldLabel: string; title: string }[] = [
  { id: 'gas-equilibrium', fieldLabel: '理論', title: '気体・平衡シミュレーター' },
  { id: 'titration', fieldLabel: '理論', title: '中和滴定曲線ラボ' },
  { id: 'cation-separation', fieldLabel: '無機', title: '陽イオン系統分離ベンチ' },
  { id: 'organic-map', fieldLabel: '有機', title: '有機反応経路マップ' },
];

interface LabsHubViewProps {
  activeLab: LabKind;
  onSelectLab: (lab: LabKind) => void;
}

const LabsHubView: React.FC<LabsHubViewProps> = ({
  activeLab,
  onSelectLab,
}) => {
  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
              インタラクティブ体験ラボ
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              パラメータ操作や試薬の添加を通じて、理論・無機・有機の重要法則を視覚的に定着させます。
            </p>
          </div>
        </div>

        <div
          role="tablist"
          aria-label="体験ラボ一覧"
          className="mt-5 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4"
        >
          {LAB_TABS.map((tab) => {
            const active = activeLab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => onSelectLab(tab.id)}
                className={`rounded-lg border p-3.5 text-left transition-colors cursor-pointer ${
                  active
                    ? 'border-sky-600 bg-sky-50/70'
                    : 'border-slate-200 bg-white hover:bg-slate-50'
                }`}
              >
                <div className="text-xs font-medium text-slate-500">
                  {tab.fieldLabel}化学
                </div>
                <div
                  className={`mt-0.5 text-sm font-semibold ${
                    active ? 'text-sky-900' : 'text-slate-900'
                  }`}
                >
                  {tab.title}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {activeLab === 'gas-equilibrium' && <GasEquilibriumLab />}
      {activeLab === 'titration' && <TitrationLab />}
      {activeLab === 'cation-separation' && <CationSeparationLab />}
      {activeLab === 'organic-map' && <OrganicMapLab />}
    </div>
  );
};

interface QuizViewProps {
  questions: QuizQuestion[];
  weakQuestionIds: string[];
  initialScope: QuizScope;
  autoStartNonce: number;
  onRecordResult: (questionId: string, isCorrect: boolean) => void;
  onGoToNotes: () => void;
}

const QuizView: React.FC<QuizViewProps> = ({
  questions,
  weakQuestionIds,
  initialScope,
  autoStartNonce,
  onRecordResult,
  onGoToNotes,
}) => {
  const [scope, setScope] = useState<QuizScope>(initialScope);
  const [questionLimit, setQuestionLimit] = useState<5 | 10 | 20 | 999>(10);
  const [shuffleOrder, setShuffleOrder] = useState<boolean>(true);
  const [sessionQuestions, setSessionQuestions] = useState<QuizQuestion[]>([]);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [selectedChoice, setSelectedChoice] = useState<number | null>(null);
  const [answers, setAnswers] = useState<{ question: QuizQuestion; chosen: number; correct: boolean }[]>([]);
  const [phase, setPhase] = useState<'setup' | 'active' | 'summary'>('setup');

  const availableQuestions = useMemo(
    () => filterQuizQuestions(questions, scope, weakQuestionIds),
    [questions, scope, weakQuestionIds]
  );

  const startSession = (targetScope: QuizScope, limit: number, shouldShuffle: boolean) => {
    const rawPool = filterQuizQuestions(questions, targetScope, weakQuestionIds);
    const orderedPool = shouldShuffle ? shuffleQuestions(rawPool) : rawPool;
    const chosen = orderedPool.slice(0, limit);
    if (chosen.length === 0) return;
    setScope(targetScope);
    setSessionQuestions(chosen);
    setCurrentIdx(0);
    setSelectedChoice(null);
    setAnswers([]);
    setPhase('active');
  };

  useEffect(() => {
    setScope(initialScope);
  }, [initialScope]);

  useEffect(() => {
    if (autoStartNonce > 0) {
      startSession('all', 20, true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoStartNonce]);

  const currentQuestion = sessionQuestions[currentIdx];

  const handleSelectChoice = (idx: number) => {
    if (selectedChoice !== null || !currentQuestion) return;
    setSelectedChoice(idx);
    const isCorrect = idx === currentQuestion.correctIndex;
    onRecordResult(currentQuestion.id, isCorrect);
    setAnswers((prev) => [
      ...prev,
      { question: currentQuestion, chosen: idx, correct: isCorrect },
    ]);
  };

  const handleNext = () => {
    if (currentIdx + 1 >= sessionQuestions.length) {
      setPhase('summary');
    } else {
      setCurrentIdx((prev) => prev + 1);
      setSelectedChoice(null);
    }
  };

  if (phase === 'setup') {
    return (
      <div className="mx-auto max-w-3xl space-y-6">
        <div className="rounded-xl border border-slate-200 bg-white p-6 sm:p-8 space-y-6">
          <div>
            <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
              確認テスト・弱点演習（全{questions.length}問）
            </h1>
            <p className="mt-1.5 text-sm text-slate-600">
              理論・無機・有機各20問（計60問）から分野や問題数を選んで理解度をチェックできます。間違えた問題は自動で「苦手リスト」に保存されます。
            </p>
          </div>

          <div className="space-y-2.5">
            <span className="block text-xs font-semibold text-slate-700">
              出題範囲を選択
            </span>
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5">
              {(
                [
                  { id: 'all', label: '全範囲', count: questions.length },
                  {
                    id: 'theoretical',
                    label: '理論化学',
                    count: questions.filter((q) => q.field === 'theoretical').length,
                  },
                  {
                    id: 'inorganic',
                    label: '無機化学',
                    count: questions.filter((q) => q.field === 'inorganic').length,
                  },
                  {
                    id: 'organic',
                    label: '有機化学',
                    count: questions.filter((q) => q.field === 'organic').length,
                  },
                  {
                    id: 'weak',
                    label: '苦手復習',
                    count: weakQuestionIds.length,
                  },
                ] as { id: QuizScope; label: string; count: number }[]
              ).map((item) => {
                const active = scope === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setScope(item.id)}
                    className={`rounded-lg border p-3 text-left transition-colors cursor-pointer ${
                      active
                        ? 'border-sky-600 bg-sky-50 text-sky-950'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <div className="text-xs font-semibold">{item.label}</div>
                    <div className="mt-0.5 font-mono text-xs text-slate-500 tabular-nums">
                      {item.count}問
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="space-y-2.5">
              <span className="block text-xs font-semibold text-slate-700">
                出題数
              </span>
              <div className="inline-flex flex-wrap rounded-lg bg-slate-100 p-1">
                {(
                  [
                    { value: 5, label: '5問（クイック）' },
                    { value: 10, label: '10問（標準）' },
                    { value: 20, label: '20問（模試）' },
                    { value: 999, label: 'すべて' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setQuestionLimit(opt.value)}
                    className={`rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                      questionLimit === opt.value
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={() => setShuffleOrder((prev) => !prev)}
              aria-pressed={shuffleOrder}
              className={`inline-flex items-center gap-2 rounded-lg border px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                shuffleOrder
                  ? 'border-sky-600 bg-sky-50 text-sky-900'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              <Shuffle className="h-3.5 w-3.5" aria-hidden="true" />
              <span>ランダム出題: {shuffleOrder ? 'ON' : 'OFF'}</span>
            </button>
          </div>

          {availableQuestions.length === 0 ? (
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 text-sm text-slate-600">
              現在「苦手復習」に登録されている問題はありません。まずは「全範囲」や各分野の問題に挑戦してください。
            </div>
          ) : (
            <div className="flex items-center justify-between border-t border-slate-100 pt-5">
              <span className="text-xs text-slate-500">
                出題予定：{Math.min(questionLimit, availableQuestions.length)}問
              </span>
              <button
                type="button"
                onClick={() => startSession(scope, questionLimit, shuffleOrder)}
                className="rounded-lg bg-sky-700 px-6 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-sky-800 cursor-pointer"
              >
                テストを開始する
              </button>
            </div>
          )}
        </div>
      </div>
    );
  }

  if (phase === 'summary') {
    const correctCount = answers.filter((a) => a.correct).length;
    const totalCount = answers.length;
    const accuracy = totalCount === 0 ? 0 : Math.round((correctCount / totalCount) * 100);
    const missedInSession = answers.filter((a) => !a.correct).map((a) => a.question);

    return (
      <div className="mx-auto max-w-3xl space-y-6">
        <div className="rounded-xl border border-slate-200 bg-white p-6 sm:p-8 space-y-6">
          <div className="flex flex-col gap-4 border-b border-slate-100 pb-6 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="font-display text-2xl font-bold text-slate-900">
                テスト結果サマリー
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                誤答した問題は自動的に苦手リストに追加されました。
              </p>
            </div>
            <div className="text-left sm:text-right">
              <div className="font-mono text-3xl font-bold text-sky-700 tabular-nums">
                {correctCount} / {totalCount}
              </div>
              <div className="font-mono text-xs font-medium text-slate-500 tabular-nums">
                正答率 {accuracy}%
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {(['theoretical', 'inorganic', 'organic'] as ChemistryField[]).map((f) => {
              const items = answers.filter((a) => a.question.field === f);
              const ok = items.filter((a) => a.correct).length;
              return (
                <div key={f} className="rounded-lg border border-slate-200 bg-slate-50 p-3.5">
                  <div className="text-xs font-medium text-slate-600">{FIELD_LABELS[f]}</div>
                  <div className="mt-1 font-mono text-lg font-bold text-slate-900 tabular-nums">
                    {items.length === 0 ? '—' : `${ok} / ${items.length}`}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="space-y-2.5">
            <h3 className="text-sm font-semibold text-slate-900">解答履歴</h3>
            <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200">
              {answers.map((ans, idx) => (
                <li key={ans.question.id} className="p-3.5 text-xs space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium text-slate-500">
                      Q{idx + 1} · {FIELD_LABELS[ans.question.field]}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 font-semibold ${
                        ans.correct ? 'text-emerald-700' : 'text-rose-700'
                      }`}
                    >
                      {ans.correct ? (
                        <>
                          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>正解</span>
                        </>
                      ) : (
                        <>
                          <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>不正解</span>
                        </>
                      )}
                    </span>
                  </div>
                  <p className="text-sm font-medium text-slate-900">{ans.question.question}</p>
                  {!ans.correct && (
                    <p className="text-xs text-slate-600">
                      正解：{ans.question.choices[ans.question.correctIndex]}
                    </p>
                  )}
                </li>
              ))}
            </ul>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-5">
            <button
              type="button"
              onClick={() => setPhase('setup')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>条件を選んでやり直す</span>
            </button>

            <div className="flex flex-wrap gap-2.5">
              {missedInSession.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setSessionQuestions(missedInSession);
                    setCurrentIdx(0);
                    setSelectedChoice(null);
                    setAnswers([]);
                    setPhase('active');
                  }}
                  className="rounded-lg bg-amber-600 px-4 py-2 text-xs font-semibold text-white hover:bg-amber-700 cursor-pointer"
                >
                  間違えた問題 ({missedInSession.length}問) を解き直す
                </button>
              )}
              <button
                type="button"
                onClick={onGoToNotes}
                className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer"
              >
                総復習ノートへ戻る
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (!currentQuestion) return null;
  const isAnswered = selectedChoice !== null;
  const isCorrect = selectedChoice === currentQuestion.correctIndex;

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div className="flex items-center justify-between text-xs font-medium text-slate-600">
        <span>
          {FIELD_LABELS[currentQuestion.field]} · {currentQuestion.difficulty}
        </span>
        <span className="font-mono tabular-nums">
          問題 {currentIdx + 1} / {sessionQuestions.length}
        </span>
      </div>

      <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
        <div
          className="h-full bg-sky-600 transition-all duration-200"
          style={{
            width: `${((currentIdx + (isAnswered ? 1 : 0)) / sessionQuestions.length) * 100}%`,
          }}
        />
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-6 sm:p-8 space-y-6">
        <h2 className="text-base font-semibold leading-relaxed text-slate-900 sm:text-lg">
          {currentQuestion.question}
        </h2>

        <div className="space-y-2.5" role="radiogroup" aria-label="選択肢">
          {currentQuestion.choices.map((choice, idx) => {
            const isSelected = selectedChoice === idx;
            const isTargetCorrect = idx === currentQuestion.correctIndex;

            let btnStyle =
              'border-slate-200 bg-white text-slate-800 hover:border-sky-300 hover:bg-sky-50/40';
            if (isAnswered) {
              if (isTargetCorrect) {
                btnStyle = 'border-emerald-500 bg-emerald-50 text-emerald-950 font-semibold';
              } else if (isSelected && !isTargetCorrect) {
                btnStyle = 'border-rose-400 bg-rose-50 text-rose-950';
              } else {
                btnStyle = 'border-slate-200 bg-slate-50/50 text-slate-400';
              }
            }

            return (
              <button
                key={choice}
                type="button"
                disabled={isAnswered}
                onClick={() => handleSelectChoice(idx)}
                className={`flex w-full items-center justify-between gap-3 rounded-lg border px-4 py-3.5 text-left text-sm transition-colors cursor-pointer disabled:cursor-default ${btnStyle}`}
              >
                <span>
                  <span className="mr-2.5 font-mono text-xs text-slate-500">
                    {idx + 1}.
                  </span>
                  {choice}
                </span>
                {isAnswered && isTargetCorrect && (
                  <CheckCircle2
                    className="h-4 w-4 shrink-0 text-emerald-700"
                    aria-hidden="true"
                  />
                )}
                {isAnswered && isSelected && !isTargetCorrect && (
                  <AlertCircle
                    className="h-4 w-4 shrink-0 text-rose-700"
                    aria-hidden="true"
                  />
                )}
              </button>
            );
          })}
        </div>

        {isAnswered && (
          <div
            className={`rounded-lg border p-4 space-y-2 ${
              isCorrect
                ? 'border-emerald-200 bg-emerald-50/60'
                : 'border-rose-200 bg-rose-50/60'
            }`}
          >
            <div
              className={`flex items-center gap-1.5 text-sm font-bold ${
                isCorrect ? 'text-emerald-900' : 'text-rose-900'
              }`}
            >
              {isCorrect ? (
                <>
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  <span>正解！</span>
                </>
              ) : (
                <>
                  <AlertCircle className="h-4 w-4" aria-hidden="true" />
                  <span>
                    不正解（正解：{currentQuestion.choices[currentQuestion.correctIndex]}）
                  </span>
                </>
              )}
            </div>
            <p className="text-sm leading-relaxed text-slate-800">
              {currentQuestion.explanation}
            </p>
          </div>
        )}

        <div className="flex items-center justify-between border-t border-slate-100 pt-4">
          <button
            type="button"
            onClick={() => setPhase('setup')}
            className="text-xs font-medium text-slate-500 hover:text-slate-900 cursor-pointer"
          >
            テストを中断する
          </button>
          {isAnswered && (
            <button
              type="button"
              onClick={handleNext}
              className="rounded-lg bg-slate-900 px-5 py-2 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer"
            >
              {currentIdx + 1 >= sessionQuestions.length ? '結果を見る' : '次の問題へ'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

interface FlashcardsViewProps {
  cards: FlashcardItem[];
  masteredCardIds: string[];
  onToggleCardMastered: (cardId: string, mastered: boolean) => void;
}

type CardFilter = 'all' | ChemistryField;

const FlashcardsView: React.FC<FlashcardsViewProps> = ({
  cards,
  masteredCardIds,
  onToggleCardMastered,
}) => {
  const [filter, setFilter] = useState<CardFilter>('all');
  const [unmasteredOnly, setUnmasteredOnly] = useState(false);
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);

  const masteredSet = useMemo(() => new Set(masteredCardIds), [masteredCardIds]);

  const deck = useMemo(() => {
    return cards.filter((c) => {
      if (filter !== 'all' && c.field !== filter) return false;
      if (unmasteredOnly && masteredSet.has(c.id)) return false;
      return true;
    });
  }, [cards, filter, unmasteredOnly, masteredSet]);

  const safeIndex = deck.length === 0 ? 0 : Math.min(index, deck.length - 1);
  const currentCard = deck[safeIndex];
  const isCurrentMastered = currentCard ? masteredSet.has(currentCard.id) : false;

  const goNext = () => {
    if (deck.length === 0) return;
    setFlipped(false);
    setIndex((prev) => (prev + 1) % deck.length);
  };

  const goPrev = () => {
    if (deck.length === 0) return;
    setFlipped(false);
    setIndex((prev) => (prev - 1 + deck.length) % deck.length);
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
              高速暗記カード（30枚）
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              沈殿の色・炎色反応・気体の製法・検出反応など、丸暗記が点数に直結する項目を反復できます。
            </p>
          </div>
          <div className="font-mono text-sm font-semibold text-slate-700 tabular-nums">
            習得済み {masteredCardIds.length} / {cards.length}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
          <div className="inline-flex flex-wrap rounded-lg bg-slate-100 p-1">
            {(
              [
                { id: 'all', label: 'すべて' },
                { id: 'theoretical', label: '理論' },
                { id: 'inorganic', label: '無機' },
                { id: 'organic', label: '有機' },
              ] as { id: CardFilter; label: string }[]
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setFilter(tab.id);
                  setIndex(0);
                  setFlipped(false);
                }}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                  filter === tab.id
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => {
              setUnmasteredOnly((prev) => !prev);
              setIndex(0);
              setFlipped(false);
            }}
            aria-pressed={unmasteredOnly}
            className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
              unmasteredOnly
                ? 'border-sky-600 bg-sky-50 text-sky-900'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            未習得のみ表示
          </button>
        </div>
      </div>

      {deck.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-10 text-center space-y-3">
          <p className="text-base font-semibold text-slate-900">
            選択した条件の未習得カードはすべて完了しました！
          </p>
          <button
            type="button"
            onClick={() => setUnmasteredOnly(false)}
            className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer"
          >
            すべてのカードを表示する
          </button>
        </div>
      ) : (
        currentCard && (
          <div className="rounded-xl border border-slate-200 bg-white p-6 sm:p-8 space-y-6">
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span>
                {FIELD_LABELS[currentCard.field]} · {currentCard.category}
              </span>
              <span className="font-mono tabular-nums">
                {safeIndex + 1} / {deck.length}
                {isCurrentMastered && ' · 習得済み'}
              </span>
            </div>

            <div className="min-h-[210px] flex flex-col items-center justify-center rounded-xl border border-slate-200 bg-slate-50/70 p-6 text-center">
              {!flipped ? (
                <div className="space-y-3">
                  <div className="text-xs font-semibold text-slate-500">問題</div>
                  <p className="text-lg font-semibold leading-relaxed text-slate-900 sm:text-xl">
                    {currentCard.front}
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="text-xs font-semibold text-sky-700">解答</div>
                  <p className="font-mono text-lg font-bold leading-relaxed text-slate-900 sm:text-xl">
                    {currentCard.back}
                  </p>
                  <p className="max-w-xl text-sm leading-relaxed text-slate-600">
                    {currentCard.detail}
                  </p>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={goPrev}
                  aria-label="前のカード"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={goNext}
                  aria-label="次のカード"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  <ChevronRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              <button
                type="button"
                onClick={() => setFlipped((prev) => !prev)}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 cursor-pointer"
              >
                <RotateCw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{flipped ? '問題面に戻す' : '答えをめくる'}</span>
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onToggleCardMastered(currentCard.id, false);
                    goNext();
                  }}
                  className="rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  もう一度
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onToggleCardMastered(currentCard.id, true);
                    goNext();
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-800 cursor-pointer"
                >
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>覚えた</span>
                </button>
              </div>
            </div>
          </div>
        )
      )}
    </div>
  );
};

// ============================================================================
// 8. Main Application Component
// ============================================================================

const STORAGE_KEY = 'hs-chem-review-v1';

interface PersistedState {
  masteredUnitIds: string[];
  weakQuestionIds: string[];
  masteredCardIds: string[];
}

function loadState(): PersistedState {
  if (typeof window === 'undefined' || typeof localStorage === 'undefined') {
    return { masteredUnitIds: [], weakQuestionIds: [], masteredCardIds: [] };
  }
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return { masteredUnitIds: [], weakQuestionIds: [], masteredCardIds: [] };
    }
    const parsed = JSON.parse(raw) as Partial<PersistedState>;
    return {
      masteredUnitIds: Array.isArray(parsed.masteredUnitIds)
        ? parsed.masteredUnitIds
        : [],
      weakQuestionIds: Array.isArray(parsed.weakQuestionIds)
        ? parsed.weakQuestionIds
        : [],
      masteredCardIds: Array.isArray(parsed.masteredCardIds)
        ? parsed.masteredCardIds
        : [],
    };
  } catch {
    return { masteredUnitIds: [], weakQuestionIds: [], masteredCardIds: [] };
  }
}

export default function App() {
  const [activeView, setActiveView] = useState<AppView>('notes');
  const [activeLab, setActiveLab] = useState<LabKind>('gas-equilibrium');
  const [quizScope, setQuizScope] = useState<QuizScope>('all');
  const [autoStartNonce, setAutoStartNonce] = useState(0);
  const [confirmReset, setConfirmReset] = useState(false);

  const [persisted, setPersisted] = useState<PersistedState>(() => loadState());

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(persisted));
    } catch {
      // Ignore storage quota errors
    }
  }, [persisted]);

  const stats = useMemo(
    () => computeMasteryStats(CHEMISTRY_UNITS, persisted.masteredUnitIds),
    [persisted.masteredUnitIds]
  );

  const handleToggleUnitMastered = (unitId: string) => {
    setPersisted((prev) => {
      const exists = prev.masteredUnitIds.includes(unitId);
      const next = exists
        ? prev.masteredUnitIds.filter((id) => id !== unitId)
        : [...prev.masteredUnitIds, unitId];
      return { ...prev, masteredUnitIds: next };
    });
  };

  const handleRecordQuizResult = (questionId: string, isCorrect: boolean) => {
    setPersisted((prev) => {
      const exists = prev.weakQuestionIds.includes(questionId);
      if (!isCorrect && !exists) {
        return {
          ...prev,
          weakQuestionIds: [...prev.weakQuestionIds, questionId],
        };
      }
      if (isCorrect && exists) {
        return {
          ...prev,
          weakQuestionIds: prev.weakQuestionIds.filter((id) => id !== questionId),
        };
      }
      return prev;
    });
  };

  const handleToggleCardMastered = (cardId: string, mastered: boolean) => {
    setPersisted((prev) => {
      const exists = prev.masteredCardIds.includes(cardId);
      if (mastered && !exists) {
        return { ...prev, masteredCardIds: [...prev.masteredCardIds, cardId] };
      }
      if (!mastered && exists) {
        return {
          ...prev,
          masteredCardIds: prev.masteredCardIds.filter((id) => id !== cardId),
        };
      }
      return prev;
    });
  };

  const handleOpenLabForField = (field: ChemistryField) => {
    if (field === 'theoretical') setActiveLab('gas-equilibrium');
    else if (field === 'inorganic') setActiveLab('cation-separation');
    else setActiveLab('organic-map');
    setActiveView('labs');
  };

  const handlePracticeField = (field: ChemistryField) => {
    setQuizScope(field);
    setActiveView('quiz');
  };

  const handleStartMockExam = () => {
    setQuizScope('all');
    setActiveView('quiz');
    setAutoStartNonce((n) => n + 1);
  };

  const handleResetProgress = () => {
    setPersisted({ masteredUnitIds: [], weakQuestionIds: [], masteredCardIds: [] });
    setConfirmReset(false);
  };

  return (
    <div id="top" className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <TopNav
        activeView={activeView}
        onNavigate={setActiveView}
        onStartMockExam={handleStartMockExam}
      />

      <main className="mx-auto w-full max-w-[1280px] flex-1 px-4 py-6 sm:px-6 sm:py-8">
        {activeView === 'notes' && (
          <StudyAtlasView
            units={CHEMISTRY_UNITS}
            masteredIds={persisted.masteredUnitIds}
            stats={stats}
            onToggleMastered={handleToggleUnitMastered}
            onPracticeUnit={handlePracticeField}
            onOpenLabForField={handleOpenLabForField}
          />
        )}

        {activeView === 'labs' && (
          <LabsHubView activeLab={activeLab} onSelectLab={setActiveLab} />
        )}

        {activeView === 'quiz' && (
          <QuizView
            questions={QUIZ_QUESTIONS}
            weakQuestionIds={persisted.weakQuestionIds}
            initialScope={quizScope}
            autoStartNonce={autoStartNonce}
            onRecordResult={handleRecordQuizResult}
            onGoToNotes={() => setActiveView('notes')}
          />
        )}

        {activeView === 'flashcards' && (
          <FlashcardsView
            cards={FLASHCARDS}
            masteredCardIds={persisted.masteredCardIds}
            onToggleCardMastered={handleToggleCardMastered}
          />
        )}
      </main>

      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-[1280px] flex-col gap-3 px-4 py-5 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div>
            高校化学ラボ · 理論化学(7単元) / 無機化学(6単元) / 有機化学(6単元) · 学習履歴はブラウザに自動保存されます
          </div>
          <div className="flex items-center gap-3">
            {!confirmReset ? (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="font-medium text-slate-500 hover:text-rose-700 cursor-pointer"
              >
                学習履歴をリセット
              </button>
            ) : (
              <div className="flex items-center gap-2">
                <span className="text-rose-700 font-medium">本当に初期化しますか？</span>
                <button
                  type="button"
                  onClick={handleResetProgress}
                  className="rounded bg-rose-700 px-2.5 py-1 font-semibold text-white hover:bg-rose-800 cursor-pointer"
                >
                  初期化する
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="rounded border border-slate-200 px-2.5 py-1 font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  キャンセル
                </button>
              </div>
            )}
          </div>
        </div>
      </footer>
    </div>
  );
}
