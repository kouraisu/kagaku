import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  RotateCcw,
} from 'lucide-react';
import { FIELD_LABELS } from '../data/chemistryData';
import { ChemistryField, QuizQuestion } from '../types/chemistry';
import { filterQuizQuestions } from '../utils/chemistryEngine';

export type QuizScope = 'all' | ChemistryField | 'weak';

interface QuizViewProps {
  questions: QuizQuestion[];
  weakQuestionIds: string[];
  initialScope: QuizScope;
  autoStartNonce: number;
  onRecordResult: (questionId: string, isCorrect: boolean) => void;
  onGoToNotes: () => void;
}

export const QuizView: React.FC<QuizViewProps> = ({
  questions,
  weakQuestionIds,
  initialScope,
  autoStartNonce,
  onRecordResult,
  onGoToNotes,
}) => {
  const [scope, setScope] = useState<QuizScope>(initialScope);
  const [questionLimit, setQuestionLimit] = useState<5 | 10 | 999>(10);
  const [sessionQuestions, setSessionQuestions] = useState<QuizQuestion[]>([]);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [selectedChoice, setSelectedChoice] = useState<number | null>(null);
  const [answers, setAnswers] = useState<{ question: QuizQuestion; chosen: number; correct: boolean }[]>([]);
  const [phase, setPhase] = useState<'setup' | 'active' | 'summary'>('setup');

  const availableQuestions = useMemo(
    () => filterQuizQuestions(questions, scope, weakQuestionIds),
    [questions, scope, weakQuestionIds]
  );

  const startSession = (targetScope: QuizScope, limit: number) => {
    const pool = filterQuizQuestions(questions, targetScope, weakQuestionIds);
    const chosen = pool.slice(0, limit);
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

  // Triggered when user clicks top bar CTA "模擬テスト開始"
  useEffect(() => {
    if (autoStartNonce > 0) {
      startSession('all', 10);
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
              確認テスト・弱点演習
            </h1>
            <p className="mt-1.5 text-sm text-slate-600">
              分野や問題数を選んで理解度をチェックできます。間違えた問題は自動で「苦手リスト」に保存されます。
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

          <div className="space-y-2.5">
            <span className="block text-xs font-semibold text-slate-700">
              出題数
            </span>
            <div className="inline-flex rounded-lg bg-slate-100 p-1">
              {(
                [
                  { value: 5, label: '5問（クイック）' },
                  { value: 10, label: '10問（標準）' },
                  { value: 999, label: 'すべて' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setQuestionLimit(opt.value)}
                  className={`rounded-md px-4 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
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
                onClick={() => startSession(scope, questionLimit)}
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

          {/* Field Breakdown */}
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

          {/* Review List */}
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

  // Active Question View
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

      {/* Progress bar */}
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
