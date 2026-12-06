import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CHEMISTRY_UNITS,
  ChemistryUnit,
  FLASHCARDS,
  QUIZ_QUESTIONS,
  QuizQuestion,
  computeHaberEquilibrium,
  computeMasteryStats,
  computeTitrationCurve,
  evaluateCationExperiment,
  filterQuizQuestions,
  shuffleQuestions,
  solveIdealGasLaw,
} from './App';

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
  assert.ok(lowT.yieldPercent > highT.yieldPercent);
  assert.ok(highT.rateIndex > lowT.rateIndex);

  const lowP = computeHaberEquilibrium(450, 50, false);
  const highP = computeHaberEquilibrium(450, 300, false);
  assert.ok(highP.yieldPercent > lowP.yieldPercent);

  const noCat = computeHaberEquilibrium(450, 200, false);
  const withCat = computeHaberEquilibrium(450, 200, true);
  assert.equal(noCat.yieldPercent, withCat.yieldPercent);
  assert.ok(withCat.rateIndex > noCat.rateIndex);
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

  assert.deepEqual(
    result.precipitates.map((p) => p.formula),
    ['AgCl↓', 'CuS↓', 'Fe(OH)₃↓', 'Al(OH)₃↓', 'ZnS↓', 'BaCO₃↓']
  );
  assert.deepEqual(result.remainingIons, ['Na+']);
  assert.equal(result.flames[0]?.colorName, '黄色');
});

test('computeMasteryStats, filterQuizQuestions, and shuffleQuestions work properly', () => {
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

  const original = [1, 2, 3, 4, 5];
  const shuffled = shuffleQuestions(original, () => 0.1);
  assert.equal(shuffled.length, original.length);
  assert.deepEqual([...shuffled].sort((a, b) => a - b), original);
  assert.deepEqual(original, [1, 2, 3, 4, 5]);
});

test('curriculum dataset integrity: 19 units, 60 quiz questions (20/20/20), 30 flashcards', () => {
  assert.equal(CHEMISTRY_UNITS.length, 19);
  assert.equal(QUIZ_QUESTIONS.length, 60);
  assert.equal(FLASHCARDS.length, 30);

  const unitIds = new Set(CHEMISTRY_UNITS.map((u) => u.id));
  assert.equal(unitIds.size, 19);

  const theoQ = QUIZ_QUESTIONS.filter((q) => q.field === 'theoretical');
  const inorgQ = QUIZ_QUESTIONS.filter((q) => q.field === 'inorganic');
  const orgQ = QUIZ_QUESTIONS.filter((q) => q.field === 'organic');
  assert.equal(theoQ.length, 20);
  assert.equal(inorgQ.length, 20);
  assert.equal(orgQ.length, 20);

  const qIds = new Set<string>();
  for (const q of QUIZ_QUESTIONS) {
    assert.ok(!qIds.has(q.id), `Duplicate question ID: ${q.id}`);
    qIds.add(q.id);
    assert.ok(unitIds.has(q.unitId), `Unknown unitId ${q.unitId} on ${q.id}`);
    assert.equal(q.choices.length, 4, `Expected 4 choices on ${q.id}`);
    assert.ok(q.correctIndex >= 0 && q.correctIndex < q.choices.length);
  }
});
