import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  Check,
  Eye,
  EyeOff,
  FlaskConical,
  Search,
} from 'lucide-react';
import { FIELD_LABELS } from '../data/chemistryData';
import { ChemistryField, ChemistryUnit } from '../types/chemistry';
import { StudyStats } from '../utils/chemistryEngine';

interface StudyAtlasViewProps {
  units: ChemistryUnit[];
  masteredIds: string[];
  stats: StudyStats;
  onToggleMastered: (unitId: string) => void;
  onPracticeUnit: (field: ChemistryField) => void;
  onOpenLabForField: (field: ChemistryField) => void;
}

type FieldFilter = 'all' | ChemistryField;

export const StudyAtlasView: React.FC<StudyAtlasViewProps> = ({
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
      {/* Top Mastery Overview Row */}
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

      {/* Filter & Search Toolbar */}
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

      {/* Main Two-Column Curriculum Workspace */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        {/* Left Sidebar: Curriculum Unit List */}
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

        {/* Right Workspace: Selected Unit Detail */}
        {activeUnit && (
          <article
            aria-label={activeUnit.title}
            className="lg:col-span-8 rounded-xl border border-slate-200 bg-white p-6 sm:p-8"
          >
            {/* Header & Mastery Control */}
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

            {/* Study Points */}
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

            {/* Key Chemical Equations / Reactions */}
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

            {/* Common Exam Pitfall */}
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

            {/* Footer Action Links */}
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
