/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useMemo, useState } from 'react';
import { FlashcardsView } from './components/FlashcardsView';
import { LabsHubView } from './components/LabsHubView';
import { QuizScope, QuizView } from './components/QuizView';
import { StudyAtlasView } from './components/StudyAtlasView';
import { TopNav } from './components/TopNav';
import {
  CHEMISTRY_UNITS,
  FLASHCARDS,
  QUIZ_QUESTIONS,
} from './data/chemistryData';
import { AppView, ChemistryField, LabKind } from './types/chemistry';
import { computeMasteryStats } from './utils/chemistryEngine';

const STORAGE_KEY = 'hs-chem-review-v1';

interface PersistedState {
  masteredUnitIds: string[];
  weakQuestionIds: string[];
  masteredCardIds: string[];
}

function loadState(): PersistedState {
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
