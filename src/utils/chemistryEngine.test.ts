import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeHaberEquilibrium,
  computeMasteryStats,
  computeTitrationCurve,
  evaluateCationExperiment,
  filterQuizQuestions,
  solveIdealGasLaw,
} from './chemistryEngine';
import { ChemistryUnit, QuizQuestion } from '../types/chemistry';

test('solveIdealGasLaw computes STP molar volume accurately (~22.4 L)', () => {
  const res = solveIdealGasLaw({
    P_atm: 1.0,
    V_L: 1.0,
    n_mol: 1.0,
    T_K: 273.15,
    solveFor: 'V',
  });
  assert.ok(Math.abs(res.V_L - 22.41) <= 0.05);
  assert.equal(res.T_C, 0);
});

test('solveIdealGasLaw solves for pressure when volume halves', () => {
  const res = solveIdealGasLaw({
    P_atm: 1.0,
    V_L: 11.2,
    n_mol: 1.0,
    T_K: 273.15,
    solveFor: 'P',
  });
  assert.ok(Math.abs(res.P_atm - 2.0) <= 0.05);
});

test('computeHaberEquilibrium respects Le Chatelier principle and catalyst invariance', () => {
  const lowT = computeHaberEquilibrium(300, 200, false);
  const highT = computeHaberEquilibrium(600, 200, false);
  assert.ok(lowT.yieldPercent > highT.yieldPercent, 'Exothermic reaction yields more at lower T');
  assert.ok(highT.rateIndex > lowT.rateIndex, 'Higher T increases reaction rate');

  const lowP = computeHaberEquilibrium(450, 50, false);
  const highP = computeHaberEquilibrium(450, 300, false);
  assert.ok(highP.yieldPercent > lowP.yieldPercent, 'Higher P favors fewer gas moles (NH3)');

  const noCat = computeHaberEquilibrium(450, 200, false);
  const withCat = computeHaberEquilibrium(450, 200, true);
  assert.equal(noCat.yieldPercent, withCat.yieldPercent, 'Catalyst does not shift equilibrium');
  assert.ok(withCat.rateIndex > noCat.rateIndex, 'Catalyst increases rate');
});

test('computeTitrationCurve identifies equivalence pH and correct indicator', () => {
  const strongStrong = computeTitrationCurve({
    acidType: 'strong',
    acidConcM: 0.1,
    acidVolMl: 20,
    baseType: 'strong',
    baseConcM: 0.1,
  });
  assert.equal(strongStrong.equivalenceVolMl, 20);
  assert.ok(Math.abs(strongStrong.equivalencePh - 7.0) < 0.1);

  const weakAcidStrongBase = computeTitrationCurve({
    acidType: 'weak',
    acidConcM: 0.1,
    acidVolMl: 20,
    baseType: 'strong',
    baseConcM: 0.1,
  });
  assert.ok(weakAcidStrongBase.equivalencePh > 8.0);
  assert.ok(weakAcidStrongBase.recommendedIndicator.includes('フェノールフタレイン'));

  const strongAcidWeakBase = computeTitrationCurve({
    acidType: 'strong',
    acidConcM: 0.1,
    acidVolMl: 20,
    baseType: 'weak',
    baseConcM: 0.1,
  });
  assert.ok(strongAcidWeakBase.equivalencePh < 6.0);
  assert.ok(strongAcidWeakBase.recommendedIndicator.includes('メチルオレンジ'));
});

test('evaluateCationExperiment executes full 5-step separation accurately', () => {
  const result = evaluateCationExperiment(
    ['Ag+', 'Cu2+', 'Fe3+', 'Al3+', 'Zn2+', 'Ba2+', 'Na+'],
    ['HCl', 'H2S_acid', 'NH3_excess', 'H2S_basic', 'CO3_2minus']
  );

  const pptFormulas = result.precipitates.map((p) => p.formula);
  assert.deepEqual(pptFormulas, [
    'AgCl↓',
    'CuS↓',
    'Fe(OH)₃↓',
    'Al(OH)₃↓',
    'ZnS↓',
    'BaCO₃↓',
  ]);
  assert.deepEqual(result.remainingIons, ['Na+']);
  assert.equal(result.flames[0]?.colorName, '黄色');
});

test('computeMasteryStats and filterQuizQuestions calculate counts accurately', () => {
  const mockUnits: ChemistryUnit[] = [
    {
      id: 't1',
      field: 'theoretical',
      order: 1,
      title: 'T1',
      subtitle: '',
      estimatedMinutes: 10,
      importance: '重要',
      points: [],
      reactions: [],
      pitfall: '',
    },
    {
      id: 'i1',
      field: 'inorganic',
      order: 1,
      title: 'I1',
      subtitle: '',
      estimatedMinutes: 10,
      importance: '重要',
      points: [],
      reactions: [],
      pitfall: '',
    },
    {
      id: 'o1',
      field: 'organic',
      order: 1,
      title: 'O1',
      subtitle: '',
      estimatedMinutes: 10,
      importance: '重要',
      points: [],
      reactions: [],
      pitfall: '',
    },
  ];
  const stats = computeMasteryStats(mockUnits, ['t1']);
  assert.equal(stats.masteredUnits, 1);
  assert.equal(stats.totalUnits, 3);
  assert.equal(stats.byField.theoretical.percent, 100);
  assert.equal(stats.byField.inorganic.percent, 0);

  const mockQuestions: QuizQuestion[] = [
    {
      id: 'q1',
      field: 'theoretical',
      unitId: 't1',
      difficulty: '基礎',
      question: 'Q1',
      choices: ['A', 'B'],
      correctIndex: 0,
      explanation: 'E1',
    },
    {
      id: 'q2',
      field: 'organic',
      unitId: 'o1',
      difficulty: '標準',
      question: 'Q2',
      choices: ['A', 'B'],
      correctIndex: 1,
      explanation: 'E2',
    },
  ];
  assert.equal(filterQuizQuestions(mockQuestions, 'weak', ['q2']).length, 1);
  assert.equal(filterQuizQuestions(mockQuestions, 'theoretical', []).length, 1);
});
