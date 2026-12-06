import React, { useMemo, useState } from 'react';
import { Check, ChevronLeft, ChevronRight, RotateCw } from 'lucide-react';
import { FIELD_LABELS } from '../data/chemistryData';
import { ChemistryField, FlashcardItem } from '../types/chemistry';

interface FlashcardsViewProps {
  cards: FlashcardItem[];
  masteredCardIds: string[];
  onToggleCardMastered: (cardId: string, mastered: boolean) => void;
}

type CardFilter = 'all' | ChemistryField;

export const FlashcardsView: React.FC<FlashcardsViewProps> = ({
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
      {/* Header & Controls */}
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

      {/* Card Stage */}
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
