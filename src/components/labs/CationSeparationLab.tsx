import React, { useMemo, useState } from 'react';
import { Flame, RotateCcw } from 'lucide-react';
import { CationId, ReagentStepId } from '../../types/chemistry';
import {
  CATION_CATALOG,
  evaluateCationExperiment,
} from '../../utils/chemistryEngine';

const REAGENT_STEPS: { id: ReagentStepId; label: string; short: string }[] = [
  { id: 'HCl', label: '① 希塩酸 (HCl) を加える', short: '希HCl' },
  { id: 'H2S_acid', label: '② 酸性条件で H₂S を通じる', short: 'H₂S (酸性)' },
  { id: 'NH3_excess', label: '③ 煮沸・HNO₃酸化後 過剰NH₃水', short: '過剰 NH₃水' },
  { id: 'H2S_basic', label: '④ 塩基性条件で H₂S を通じる', short: 'H₂S (塩基性)' },
  { id: 'CO3_2minus', label: '⑤ (NH₄)₂CO₃ 水溶液を加える', short: '(NH₄)₂CO₃' },
];

export const CationSeparationLab: React.FC = () => {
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

  // Determine beaker solution color based on remaining or complex ions
  const solutionColor = useMemo(() => {
    const hasDeepBlue = result.complexIons.some((c) => c.cation === 'Cu2+');
    if (hasDeepBlue) return { bg: '#1D4ED8', text: '深青色 ([Cu(NH₃)₄]²⁺)', lightText: true };
    if (result.remainingIons.includes('Cu2+'))
      return { bg: '#7DD3FC', text: '青色 (Cu²⁺含有)', lightText: false };
    if (result.remainingIons.includes('Fe3+'))
      return { bg: '#FCD34D', text: '黄褐色 (Fe³⁺含有)', lightText: false };
    return { bg: '#F1F5F9', text: '無色透明', lightText: false };
  }, [result]);

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
      {/* Left Interactive Beaker & Separation Log */}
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

        {/* Visual Beaker + Precipitate Layer */}
        <div className="grid grid-cols-1 gap-5 rounded-xl border border-slate-200 bg-slate-50 p-5 sm:grid-cols-12 sm:items-center">
          <div className="sm:col-span-5 flex flex-col items-center">
            <svg
              viewBox="0 0 180 210"
              className="h-[190px] w-[160px]"
              role="img"
              aria-label={`現在の水溶液: ${solutionColor.text}、沈殿 ${result.precipitates.length}種`}
            >
              {/* Solution fill */}
              <rect
                x="34"
                y="62"
                width="112"
                height="120"
                rx="4"
                fill={solutionColor.bg}
                opacity="0.88"
              />
              {/* Precipitates settled at bottom */}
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
              {/* Beaker glass outline */}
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

        {/* Precipitates Generated */}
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

        {/* Flame Tests for remaining ions */}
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

      {/* Right Control Panel: Ion Mixture & Reagent Addition */}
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
