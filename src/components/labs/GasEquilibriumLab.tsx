import React, { useMemo, useState } from 'react';
import { ArrowRight, ArrowLeft, Minus, RotateCcw } from 'lucide-react';
import {
  computeHaberEquilibrium,
  GasSolveTarget,
  solveIdealGasLaw,
} from '../../utils/chemistryEngine';

type SubMode = 'ideal-gas' | 'equilibrium';

export const GasEquilibriumLab: React.FC = () => {
  const [subMode, setSubMode] = useState<SubMode>('ideal-gas');

  // Ideal Gas State
  const [solveFor, setSolveFor] = useState<GasSolveTarget>('V');
  const [P_atm, setP] = useState(1.0);
  const [V_L, setV] = useState(22.4);
  const [n_mol, setN] = useState(1.0);
  const [T_K, setT] = useState(273);

  const gasResult = useMemo(
    () => solveIdealGasLaw({ P_atm, V_L, n_mol, T_K, solveFor }),
    [P_atm, V_L, n_mol, T_K, solveFor]
  );

  // Haber-Bosch Equilibrium State
  const [tempC, setTempC] = useState(450);
  const [pressureAtm, setPressureAtm] = useState(200);
  const [hasCatalyst, setHasCatalyst] = useState(true);

  const haberResult = useMemo(
    () => computeHaberEquilibrium(tempC, pressureAtm, hasCatalyst),
    [tempC, pressureAtm, hasCatalyst]
  );

  // Deterministic particle coordinates for gas cylinder visual
  const particleCount = Math.min(36, Math.max(4, Math.round(gasResult.n_mol * 10)));
  const pistonRatio = Math.min(1, Math.max(0.18, gasResult.V_L / 50));
  const cylinderHeight = 220;
  const chamberHeight = Math.round(cylinderHeight * pistonRatio);
  const chamberTop = 250 - chamberHeight;

  const particles = useMemo(() => {
    const list: { cx: number; cy: number; id: number }[] = [];
    for (let i = 0; i < particleCount; i++) {
      // Deterministic trigonometric scatter inside chamber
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

  // Molecule breakdown for Haber vessel (total 20 tokens)
  const nh3Count = Math.round((haberResult.yieldPercent / 100) * 16);
  const reactantCount = 16 - nh3Count;

  return (
    <div className="space-y-4">
      {/* Sub-mode switcher */}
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
          {/* Interactive Visual Stage */}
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
                {/* Pressure weight indicator above piston */}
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

                {/* Piston rod */}
                <rect
                  x="175"
                  y={chamberTop - 18}
                  width="10"
                  height="18"
                  fill="#64748B"
                />

                {/* Cylinder inner gas region */}
                <rect
                  x="80"
                  y={chamberTop}
                  width="200"
                  height={chamberHeight}
                  fill={gasResult.T_K > 400 ? '#FEF3C7' : '#E0F2FE'}
                />

                {/* Gas particles */}
                {particles.map((pt) => (
                  <circle
                    key={pt.id}
                    cx={pt.cx}
                    cy={pt.cy}
                    r="4"
                    fill={gasResult.T_K > 400 ? '#D97706' : '#0284C7'}
                  />
                ))}

                {/* Piston head */}
                <rect
                  x="80"
                  y={chamberTop - 8}
                  width="200"
                  height="10"
                  rx="2"
                  fill="#334155"
                />

                {/* Cylinder walls */}
                <path
                  d="M 78 24 L 78 252 L 282 252 L 282 24"
                  fill="none"
                  stroke="#0F172A"
                  strokeWidth="4"
                  strokeLinecap="round"
                />

                {/* Volume label */}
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

            {/* Live Computed Outputs */}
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

          {/* Right Control Deck */}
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

              {/* Pressure Slider */}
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

              {/* Volume Slider */}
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

              {/* Moles Slider */}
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

              {/* Temperature Slider */}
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
        /* Haber-Bosch Equilibrium Mode */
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

            {/* Molecule Ratio Vessel Visualization */}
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

            {/* Dual Metric Gauges: Yield vs Rate */}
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
