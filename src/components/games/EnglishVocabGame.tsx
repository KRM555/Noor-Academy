import React, { useState, useEffect, useCallback } from 'react';
import { Volume2, VolumeX, RotateCcw, Play, ArrowLeft, Star, Flame } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { soundFX, speakEnglish } from '../../lib/audio';
import { apiFetch } from '../../lib/api';

type GameState = 'TITLE_MENU' | 'PLAYING' | 'ROUND_SUMMARY' | 'GAME_OVER';

interface VocabCard {
  english: string;
  arabic: string;
  topicAr: string;
  topicEn: string;
  options: string[];
}

const VOCAB_LEVELS: VocabCard[][] = [
  // Level 1: Nature & Basics
  [
    { english: 'Sun', arabic: 'الشمس', topicAr: 'الطبيعة', topicEn: 'Nature', options: ['Sun', 'Moon', 'Star', 'Rain'] },
    { english: 'Book', arabic: 'كتاب', topicAr: 'التعلّم', topicEn: 'Learning', options: ['Pen', 'Book', 'Desk', 'Bag'] },
    { english: 'Water', arabic: 'الماء', topicAr: 'الطبيعة', topicEn: 'Nature', options: ['Fire', 'Water', 'Wind', 'Sand'] },
    { english: 'Tree', arabic: 'شجرة', topicAr: 'الطبيعة', topicEn: 'Nature', options: ['Tree', 'Flower', 'Leaf', 'Bird'] },
    { english: 'Light', arabic: 'نور / ضوء', topicAr: 'المفاهيم', topicEn: 'Concepts', options: ['Night', 'Light', 'Cloud', 'Sky'] },
    { english: 'House', arabic: 'منزل', topicAr: 'الأسرة', topicEn: 'Family', options: ['Door', 'House', 'Room', 'Wall'] },
  ],
  // Level 2: School & Daily Life
  [
    { english: 'Teacher', arabic: 'معلم / معلمة', topicAr: 'المدرسة', topicEn: 'School', options: ['Teacher', 'Student', 'Friend', 'Parent'] },
    { english: 'Knowledge', arabic: 'العلم والمعرفة', topicAr: 'المدرسة', topicEn: 'School', options: ['Lesson', 'Knowledge', 'Library', 'Notebook'] },
    { english: 'Morning', arabic: 'الصباح', topicAr: 'الوقت', topicEn: 'Time', options: ['Evening', 'Morning', 'Tomorrow', 'Today'] },
    { english: 'Smile', arabic: 'ابتسامة', topicAr: 'الأخلاق', topicEn: 'Values', options: ['Smile', 'Voice', 'Heart', 'Hand'] },
    { english: 'Garden', arabic: 'حديقة', topicAr: 'الأماكن', topicEn: 'Places', options: ['Street', 'Garden', 'School', 'Market'] },
    { english: 'Listen', arabic: 'يستمع', topicAr: 'الأفعال', topicEn: 'Verbs', options: ['Write', 'Listen', 'Speak', 'Read'] },
  ],
  // Level 3: Virtues & Academic Skills
  [
    { english: 'Honesty', arabic: 'الصدق والأمانة', topicAr: 'القيم', topicEn: 'Values', options: ['Honesty', 'Patience', 'Kindness', 'Courage'] },
    { english: 'Discover', arabic: 'يكتشف', topicAr: 'المهارات', topicEn: 'Skills', options: ['Forget', 'Discover', 'Repeat', 'Finish'] },
    { english: 'Success', arabic: 'النجاح', topicAr: 'الطموح', topicEn: 'Ambition', options: ['Journey', 'Success', 'Practice', 'Effort'] },
    { english: 'Wisdom', arabic: 'الحكمة', topicAr: 'القيم', topicEn: 'Values', options: ['Wisdom', 'Respect', 'Peace', 'Hope'] },
    { english: 'Improve', arabic: 'يطوّر / يحسّن', topicAr: 'المهارات', topicEn: 'Skills', options: ['Improve', 'Compare', 'Wait', 'Share'] },
    { english: 'Generous', arabic: 'كريم', topicAr: 'الصفات', topicEn: 'Adjectives', options: ['Generous', 'Careful', 'Bright', 'Calm'] },
  ],
];

function shuffleRun(): VocabCard[][] {
  return VOCAB_LEVELS.map((lvl) =>
    [...lvl]
      .sort(() => Math.random() - 0.5)
      .map((item) => ({ ...item, options: [...item.options].sort(() => Math.random() - 0.5) }))
  );
}

export function EnglishVocabGame({ onExit }: { onExit: () => void }) {
  const { lang, user, toast } = useApp();
  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');
  const [runLevels, setRunLevels] = useState<VocabCard[][]>(() => shuffleRun());
  const [levelIdx, setLevelIdx] = useState(0);
  const [cardIdx, setCardIdx] = useState(0);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [hearts, setHearts] = useState(3);
  const [muted, setMuted] = useState(soundFX.muted);
  const [feedback, setFeedback] = useState<'idle' | 'correct' | 'wrong'>('idle');
  const [chosenOpt, setChosenOpt] = useState<string | null>(null);

  const isGuestSampleOnly = !user || user.role !== 'student';
  const maxAllowedLevels = isGuestSampleOnly ? 1 : runLevels.length;
  const currentLevel = runLevels[levelIdx] || runLevels[0];
  const currentCard = currentLevel[cardIdx] || currentLevel[0];

  const persistProgress = useCallback(
    async (finalScore: number, completedLevels: number) => {
      if (user?.role === 'student') {
        const stars = finalScore >= 460 ? 9 : finalScore >= 280 ? 6 : 3;
        try {
          await apiFetch('/api/student/games/progress', {
            method: 'POST',
            body: JSON.stringify({
              game_slug: 'english-vocab',
              score: finalScore,
              stars,
              completed_levels: completedLevels,
            }),
          });
        } catch {
          // silent background save
        }
      }
    },
    [user]
  );

  const startGame = useCallback(() => {
    soundFX.playClick();
    setRunLevels(shuffleRun());
    setLevelIdx(0);
    setCardIdx(0);
    setScore(0);
    setStreak(0);
    setHearts(3);
    setFeedback('idle');
    setChosenOpt(null);
    setGameState('PLAYING');
  }, []);

  const handleAnswer = useCallback(
    (choice: string) => {
      if (gameState !== 'PLAYING' || feedback !== 'idle') return;
      setChosenOpt(choice);
      if (choice === currentCard.english) {
        soundFX.playSuccess();
        if (!muted) speakEnglish(currentCard.english, 0.92);
        setFeedback('correct');
        const nextStreak = streak + 1;
        setStreak(nextStreak);
        const nextScore = score + 30 + (nextStreak >= 3 ? 10 : 0);
        setScore(nextScore);

        setTimeout(() => {
          setFeedback('idle');
          setChosenOpt(null);
          if (cardIdx + 1 < currentLevel.length) {
            setCardIdx((c) => c + 1);
          } else if (levelIdx + 1 < maxAllowedLevels) {
            void persistProgress(nextScore, levelIdx + 1);
            setGameState('ROUND_SUMMARY');
          } else {
            void persistProgress(nextScore, levelIdx + 1);
            setGameState('GAME_OVER');
            if (isGuestSampleOnly) {
              toast(
                lang === 'ar'
                  ? 'أكملت الجولة التجريبية! سجّل كطالب لفتح مستويات المهارات والقيم.'
                  : 'Sample round complete! Sign in as a student to unlock all 3 levels.',
                'info'
              );
            }
          }
        }, 650);
      } else {
        soundFX.playError();
        setFeedback('wrong');
        setStreak(0);
        const nextHearts = hearts - 1;
        setHearts(nextHearts);
        setTimeout(() => {
          setFeedback('idle');
          setChosenOpt(null);
          if (nextHearts <= 0) {
            void persistProgress(score, levelIdx + 1);
            setGameState('GAME_OVER');
          }
        }, 520);
      }
    },
    [gameState, feedback, currentCard, muted, streak, score, cardIdx, currentLevel.length, levelIdx, maxAllowedLevels, hearts, persistProgress, isGuestSampleOnly, lang, toast]
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (gameState === 'TITLE_MENU' && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault();
        startGame();
      } else if (gameState === 'PLAYING' && ['1', '2', '3', '4'].includes(e.key)) {
        const idx = Number(e.key) - 1;
        if (currentCard.options[idx]) handleAnswer(currentCard.options[idx]);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [gameState, currentCard, handleAnswer, startGame]);

  const toggleMute = () => {
    const nextMuted = !muted;
    soundFX.muted = nextMuted;
    if (nextMuted) soundFX.stopSpeech();
    setMuted(nextMuted);
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#0D3B4C] text-[#F8F5EC] flex flex-col select-none">
      {/* Top HUD */}
      <div className="flex items-center justify-between px-4 sm:px-8 py-4 border-b border-white/10">
        <div className="flex items-center gap-3">
          <button
            onClick={() => {
              soundFX.stopSpeech();
              onExit();
            }}
            className="inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-sm font-semibold bg-white/10 hover:bg-white/20 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4 rtl:rotate-180" />
            <span>{lang === 'ar' ? 'خروج' : 'Exit'}</span>
          </button>
          <span className="text-sm font-semibold text-amber-300">
            {lang === 'ar' ? 'بطاقات المفردات الإنجليزية' : 'English Vocabulary Cards'}
          </span>
        </div>

        <div className="flex items-center gap-3 sm:gap-4 text-sm font-mono-tabular">
          {streak >= 2 && (
            <span className="hidden sm:inline-flex items-center gap-1 rounded-lg bg-amber-500/20 px-2.5 py-1 text-xs font-bold text-amber-300">
              <Flame className="w-3.5 h-3.5" />
              <span>{streak}</span>
            </span>
          )}
          <span>
            {lang === 'ar' ? 'المستوى' : 'Lvl'} {levelIdx + 1}/{maxAllowedLevels}
          </span>
          <span className="text-amber-300 font-bold">★ {score}</span>
          <span className="text-rose-300">{'♥ '.repeat(Math.max(hearts, 0)).trim() || '0'}</span>
          <button onClick={toggleMute} className="p-2 rounded-lg bg-white/10 hover:bg-white/20 cursor-pointer">
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Playfield */}
      <div className="flex-1 flex items-center justify-center p-4 sm:p-8">
        {gameState === 'TITLE_MENU' && (
          <div className="max-w-lg w-full text-center space-y-6">
            <div className="w-24 h-24 rounded-full bg-[#145066] border-2 border-[#C98A1E] mx-auto flex items-center justify-center text-3xl font-extrabold text-amber-300">
              ABC
            </div>
            <h1 className="text-3xl sm:text-4xl font-bold">
              {lang === 'ar' ? 'بطاقات المفردات الإنجليزية' : 'English Vocabulary Cards'}
            </h1>
            <p className="text-slate-200 text-base leading-relaxed">
              {lang === 'ar'
                ? 'تعرّف على معنى الكلمة بالعربية أو استمع إلى نطقها الإنجليزي ثم اختر الكلمة المطابقة لتطوير حصيلتك اللغوية.'
                : 'Read the Arabic meaning or listen to the English audio clue, then pick the matching English word.'}
            </p>
            <button
              onClick={startGame}
              className="inline-flex items-center gap-2 rounded-xl px-8 py-3.5 text-base font-bold bg-[#C98A1E] hover:bg-[#B47A16] text-white cursor-pointer"
            >
              <Play className="w-5 h-5" />
              <span>{lang === 'ar' ? 'ابدأ اللعب' : 'Start Practice'}</span>
            </button>
          </div>
        )}

        {gameState === 'PLAYING' && (
          <div className="max-w-2xl w-full space-y-6 text-center">
            <div className="w-full bg-white/10 h-1.5 rounded-full overflow-hidden">
              <div
                className="bg-amber-400 h-full transition-all duration-300"
                style={{ width: `${((cardIdx + 1) / currentLevel.length) * 100}%` }}
              />
            </div>

            <div className="space-y-3">
              <div className="text-xs text-teal-200 font-semibold">
                {lang === 'ar' ? `البطاقة ${cardIdx + 1} من ${currentLevel.length} · ${currentCard.topicAr}` : `Card ${cardIdx + 1} of ${currentLevel.length} · ${currentCard.topicEn}`}
              </div>
              <h2 className="text-3xl sm:text-4xl font-extrabold text-amber-300">
                {currentCard.arabic}
              </h2>
              <button
                type="button"
                onClick={() => speakEnglish(currentCard.english, 0.9)}
                className="inline-flex items-center gap-2 rounded-xl px-4 py-1.5 text-xs font-bold bg-[#145066] hover:bg-[#1B6682] border border-white/20 text-teal-200 cursor-pointer"
              >
                <Volume2 className="w-4 h-4" />
                <span>{lang === 'ar' ? 'استمع للنطق بالإنجليزية (تلميح)' : 'Hear English Word (Audio Clue)'}</span>
              </button>
            </div>

            <div dir="ltr" className="grid grid-cols-2 gap-4 sm:gap-5">
              {currentCard.options.map((opt, idx) => {
                const isTarget = opt === currentCard.english;
                const isWrongSelected = feedback === 'wrong' && chosenOpt === opt && !isTarget;
                return (
                  <button
                    key={opt + idx}
                    onClick={() => handleAnswer(opt)}
                    className={`min-h-[104px] rounded-2xl border-2 text-2xl sm:text-3xl font-extrabold transition-transform active:scale-95 cursor-pointer flex flex-col items-center justify-center gap-1.5 ${
                      feedback === 'correct' && isTarget
                        ? 'bg-emerald-700 border-emerald-300 text-white scale-[1.03]'
                        : isWrongSelected
                        ? 'bg-rose-900/70 border-rose-400 text-white'
                        : 'bg-[#145066] hover:bg-[#1B6682] border-white/25 text-[#F8F5EC]'
                    }`}
                  >
                    <span>{opt}</span>
                    <span className="text-xs font-mono-tabular text-slate-300">{idx + 1}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {gameState === 'ROUND_SUMMARY' && (
          <div className="max-w-md w-full rounded-2xl bg-[#145066] border border-white/20 p-8 text-center space-y-5">
            <Star className="w-12 h-12 text-amber-300 mx-auto" />
            <h2 className="text-2xl font-bold">
              {lang === 'ar' ? `أحسنت! أنهيت المستوى ${levelIdx + 1}` : `Level ${levelIdx + 1} Complete!`}
            </h2>
            <p className="text-slate-200 font-mono-tabular">
              {lang === 'ar' ? `رصيدك الحالي: ${score} نقطة` : `Score: ${score} pts`}
            </p>
            <button
              onClick={() => {
                setLevelIdx((l) => l + 1);
                setCardIdx(0);
                setGameState('PLAYING');
              }}
              className="w-full rounded-xl px-6 py-3 font-bold bg-[#C98A1E] hover:bg-[#B47A16] text-white cursor-pointer"
            >
              {lang === 'ar' ? 'المستوى التالي' : 'Next Level'}
            </button>
          </div>
        )}

        {gameState === 'GAME_OVER' && (
          <div className="max-w-md w-full rounded-2xl bg-[#145066] border border-white/20 p-8 text-center space-y-5">
            <Star className="w-12 h-12 text-amber-300 mx-auto" />
            <h2 className="text-2xl font-bold">
              {hearts > 0
                ? lang === 'ar'
                  ? 'ممتاز! أتقنت جميع المفردات'
                  : 'Vocabulary Mastered!'
                : lang === 'ar'
                ? 'انتهت المحاولات — أحسنت!'
                : 'Great Practice!'}
            </h2>
            <div className="text-3xl font-bold font-mono-tabular text-amber-300">{score}</div>
            <div className="flex items-center justify-center gap-3 pt-2">
              <button
                onClick={startGame}
                className="inline-flex items-center gap-2 rounded-xl px-5 py-3 font-bold bg-[#C98A1E] hover:bg-[#B47A16] text-white cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                <span>{lang === 'ar' ? 'العب مجدداً' : 'Play Again'}</span>
              </button>
              <button
                onClick={() => {
                  soundFX.stopSpeech();
                  onExit();
                }}
                className="rounded-xl px-5 py-3 font-semibold bg-white/15 hover:bg-white/25 text-white cursor-pointer"
              >
                {lang === 'ar' ? 'عودة' : 'Exit'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
