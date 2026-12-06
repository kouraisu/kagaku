import React, { useMemo, useState } from 'react';
import {
  AcidStrength,
  BaseStrength,
  computeTitrationCurve,
} from '../../utils/chemistryEngine';

export const TitrationLab: React.FC = () => {
  const [acidType, setAcidType] = useState<AcidStrength>('weak');
  const [baseType, setBaseType] = useState<BaseStrength>('strong');
  const [acidConcM, setAcidConcM] = useState(0.1);
  const [acidVolMl, setAcidVolMl] = useState(20);
  const [baseConcM, setBaseConcM] = useState(0.1);
  const [cursorIndex, setCursorIndex] = useState(30); // midpoint = equivalence point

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

  // SVG coordinate helpers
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
      {/* Left Interactive Plot Stage */}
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
            {/* Phenolphthalein range pH 8.0 - 9.8 */}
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

            {/* Methyl Orange range pH 3.1 - 4.4 */}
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

            {/* Horizontal grid lines at pH 0, 7, 14 */}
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

            {/* Axes */}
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

            {/* Equivalence line */}
            <line
              x1={toX(result.equivalenceVolMl)}
              y1={padT}
              x2={toX(result.equivalenceVolMl)}
              y2={padT + plotH}
              stroke="#0284C7"
              strokeWidth="1"
              strokeDasharray="4 4"
            />

            {/* Titration curve */}
            <path
              d={pathD}
              fill="none"
              stroke="#0F172A"
              strokeWidth="2.5"
              strokeLinecap="round"
            />

            {/* Equivalence marker */}
            <circle
              cx={toX(result.equivalenceVolMl)}
              cy={toY(result.equivalencePh)}
              r="5"
              fill="#0284C7"
              stroke="#FFFFFF"
              strokeWidth="1.5"
            />

            {/* Interactive inspection cursor */}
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

            {/* Axis captions */}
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

        {/* Cursor slider to inspect any titration drop */}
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

      {/* Right Control & Concept Deck */}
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
