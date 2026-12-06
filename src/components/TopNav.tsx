import React from 'react';
import { AppView } from '../types/chemistry';

interface TopNavProps {
  activeView: AppView;
  onNavigate: (view: AppView) => void;
  onStartMockExam: () => void;
}

const NAV_ITEMS: { id: AppView; label: string }[] = [
  { id: 'notes', label: '総復習ノート' },
  { id: 'labs', label: '体験ラボ' },
  { id: 'quiz', label: '確認テスト' },
  { id: 'flashcards', label: '暗記カード' },
];

export const TopNav: React.FC<TopNavProps> = ({
  activeView,
  onNavigate,
  onStartMockExam,
}) => {
  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-[1280px] items-center justify-between gap-4 px-4 py-3 sm:gap-8 sm:px-6">
        {/* Zone 1: Single-element Brand Wordmark */}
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

        {/* Zone 2: 4 single-line navigation links */}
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

        {/* Zone 3: 1 Primary Action */}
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

      {/* Compact single-row mobile nav */}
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
