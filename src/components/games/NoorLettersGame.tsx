import React, { useEffect, useState, useCallback } from 'react';
import { Volume2, VolumeX, RotateCcw, Pause, Play, Star, ArrowLeft, Flame } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { soundFX, speakArabic } from '../../lib/audio';
import { apiFetch } from '../../lib/api';

type GameState = 'TITLE_MENU' | 'PLAYING' | 'PAUSED' | 'ROUND_SUMMARY' | 'GAME_OVER';

interface LetterChallenge {
  targetChar: string;
  spokenText: string;
  soundLabelAr: string;
  soundLabelEn: string;
  harakahAr: string;
  harakahEn: string;
  options: string[];
}

const LEVEL_POOLS: LetterChallenge[][] = [
  // Level 1: Core Harakat (Fatha, Kasra, Damma)
  [
    { targetChar: 'بَ', spokenText: 'باء فتحة بَ', soundLabelAr: 'باء مفتوحة (بَ)', soundLabelEn: 'Baa with Fatha (Ba)', harakahAr: 'فتحة', harakahEn: 'Fatha', options: ['بَ', 'بِ', 'بُ', 'تَ'] },
    { targetChar: 'تِ', spokenText: 'تاء كسرة تِ', soundLabelAr: 'تاء مكسورة (تِ)', soundLabelEn: 'Taa with Kasra (Ti)', harakahAr: 'كسرة', harakahEn: 'Kasra', options: ['تَ', 'تِ', 'ثِ', 'بِ'] },
    { targetChar: 'ثُ', spokenText: 'ثاء ضمة ثُ', soundLabelAr: 'ثاء مضمومة (ثُ)', soundLabelEn: 'Thaa with Damma (Thu)', harakahAr: 'ضمة', harakahEn: 'Damma', options: ['ثَ', 'ثِ', 'ثُ', 'تُ'] },
    { targetChar: 'نَ', spokenText: 'نون فتحة نَ', soundLabelAr: 'نون مفتوحة (نَ)', soundLabelEn: 'Noon with Fatha (Na)', harakahAr: 'فتحة', harakahEn: 'Fatha', options: ['بَ', 'يَ', 'نَ', 'نُ'] },
    { targetChar: 'رُ', spokenText: 'راء ضمة رُ', soundLabelAr: 'راء مضمومة (رُ)', soundLabelEn: 'Raa with Damma (Ru)', harakahAr: 'ضمة', harakahEn: 'Damma', options: ['رَ', 'رِ', 'رُ', 'زُ'] },
    { targetChar: 'مِ', spokenText: 'ميم كسرة مِ', soundLabelAr: 'ميم مكسورة (مِ)', soundLabelEn: 'Meem with Kasra (Mi)', harakahAr: 'كسرة', harakahEn: 'Kasra', options: ['مَ', 'مِ', 'مُ', 'لِ'] },
    { targetChar: 'كَ', spokenText: 'كاف فتحة كَ', soundLabelAr: 'كاف مفتوحة (كَ)', soundLabelEn: 'Kaf with Fatha (Ka)', harakahAr: 'فتحة', harakahEn: 'Fatha', options: ['كَ', 'كِ', 'كُ', 'قَ'] },
  ],
  // Level 2: Similar-looking letters & Sukoon
  [
    { targetChar: 'جُ', spokenText: 'جيم ضمة جُ', soundLabelAr: 'جيم مضمومة (جُ)', soundLabelEn: 'Jeem with Damma (Ju)', harakahAr: 'ضمة', harakahEn: 'Damma', options: ['حُ', 'جُ', 'خُ', 'جَ'] },
    { targetChar: 'سِ', spokenText: 'سين كسرة سِ', soundLabelAr: 'سين مكسورة (سِ)', soundLabelEn: 'Seen with Kasra (Si)', harakahAr: 'كسرة', harakahEn: 'Kasra', options: ['شِ', 'سَ', 'سِ', 'صِ'] },
    { targetChar: 'قَ', spokenText: 'قاف فتحة قَ', soundLabelAr: 'قاف مفتوحة (قَ)', soundLabelEn: 'Qaf with Fatha (Qa)', harakahAr: 'فتحة', harakahEn: 'Fatha', options: ['فَ', 'قَ', 'قُ', 'كَ'] },
    { targetChar: 'لْ', spokenText: 'لام ساكنة', soundLabelAr: 'لام ساكنة (لْ)', soundLabelEn: 'Laam with Sukoon (L)', harakahAr: 'سكون', harakahEn: 'Sukoon', options: ['لَ', 'لِ', 'لُ', 'لْ'] },
    { targetChar: 'دْ', spokenText: 'دال ساكنة', soundLabelAr: 'دال ساكنة (دْ)', soundLabelEn: 'Daal with Sukoon (D)', harakahAr: 'سكون', harakahEn: 'Sukoon', options: ['دَ', 'دْ', 'ذْ', 'دُ'] },
    { targetChar: 'حِ', spokenText: 'حاء كسرة حِ', soundLabelAr: 'حاء مكسورة (حِ)', soundLabelEn: 'Haa with Kasra (Hi)', harakahAr: 'كسرة', harakahEn: 'Kasra', options: ['حَ', 'حِ', 'خِ', 'جِ'] },
    { targetChar: 'ذَ', spokenText: 'ذال فتحة ذَ', soundLabelAr: 'ذال مفتوحة (ذَ)', soundLabelEn: 'Thaal with Fatha (Dha)', harakahAr: 'فتحة', harakahEn: 'Fatha', options: ['دَ', 'ذَ', 'زَ', 'رَ'] },
  ],
  // Level 3: Tanween, Mudood & Heavy Letters
  [
    { targetChar: 'ضَ', spokenText: 'ضاد فتحة ضَ', soundLabelAr: 'ضاد مفتوحة (ضَ)', soundLabelEn: 'Dad with Fatha (Da)', harakahAr: 'فتحة', harakahEn: 'Fatha', options: ['صَ', 'ضَ', 'طَ', 'ضِ'] },
    { targetChar: 'عِ', spokenText: 'عين كسرة عِ', soundLabelAr: 'عين مكسورة (عِ)', soundLabelEn: 'Ayn with Kasra (Ei)', harakahAr: 'كسرة', harakahEn: 'Kasra', options: ['غِ', 'عَ', 'عِ', 'عُ'] },
    { targetChar: 'ظُ', spokenText: 'ظاء ضمة ظُ', soundLabelAr: 'ظاء مضمومة (ظُ)', soundLabelEn: 'Dha with Damma (Dhu)', harakahAr: 'ضمة', harakahEn: 'Damma', options: ['طُ', 'ذُ', 'ظُ', 'زُ'] },
    { targetChar: 'بً', spokenText: 'باء تنوين فتح بً', soundLabelAr: 'باء تنوين بالفتح (بً)', soundLabelEn: 'Baa Tanween Fath (Ban)', harakahAr: 'تنوين فتح', harakahEn: 'Tanween Fath', options: ['بً', 'بٍ', 'بٌ', 'تً'] },
    { targetChar: 'مٌ', spokenText: 'ميم تنوين ضم مٌ', soundLabelAr: 'ميم تنوين بالضم (مٌ)', soundLabelEn: 'Meem Tanween Damm (Mun)', harakahAr: 'تنوين ضم', harakahEn: 'Tanween Damm', options: ['مً', 'مٍ', 'مٌ', 'مُ'] },
    { targetChar: 'نَا', spokenText: 'نون مد بالألف نَا', soundLabelAr: 'نون مد بالألف (نَا)', soundLabelEn: 'Noon Madd Alif (Naa)', harakahAr: 'مد بالألف', harakahEn: 'Madd Alif', options: ['نَا', 'نِي', 'نُو', 'نَ'] },
    { targetChar: 'سُو', spokenText: 'سين مد بالواو سُو', soundLabelAr: 'سين مد بالواو (سُو)', soundLabelEn: 'Seen Madd Waw (Soo)', harakahAr: 'مد بالواو', harakahEn: 'Madd Waw', options: ['سَا', 'سِي', 'سُو', 'سُ'] },
  ],
];

function shuffleArray<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function buildRunLevels(): LetterChallenge[][] {
  return LEVEL_POOLS.map((pool) =>
    shuffleArray(pool)
      .slice(0, 6)
      .map((item) => ({
        ...item,
        options: shuffleArray(item.options),
      }))
  );
}

export function NoorLettersGame({ onExit }: { onExit: () => void }) {
  const { lang, user, toast } = useApp();
  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');
  const [runLevels, setRunLevels] = useState<LetterChallenge[][]>(() => buildRunLevels());
  const [levelIdx, setLevelIdx] = useState(0);
  const [questionIdx, setQuestionIdx] = useState(0);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);
  const [hearts, setHearts] = useState(3);
  const [muted, setMuted] = useState(soundFX.muted);
  const [feedback, setFeedback] = useState<'idle' | 'correct' | 'wrong'>('idle');
  const [chosenOpt, setChosenOpt] = useState<string | null>(null);

  const isGuestSampleOnly = !user || user.role !== 'student';
  const maxAllowedLevels = isGuestSampleOnly ? 1 : runLevels.length;
  const currentLevel = runLevels[levelIdx] || runLevels[0];
  const currentQ = currentLevel[questionIdx] || currentLevel[0];

  const toggleMute = () => {
    const nextMuted = !muted;
    soundFX.muted = nextMuted;
    if (nextMuted) soundFX.stopSpeech();
    setMuted(nextMuted);
  };

  useEffect(() => {
    if (gameState === 'PLAYING' && currentQ && !muted) {
      speakArabic(currentQ.spokenText, 0.88);
    }
    return () => {
      soundFX.stopSpeech();
    };
  }, [gameState, levelIdx, questionIdx, currentQ, muted]);

  const persistProgress = useCallback(
    async (finalScore: number, completedLevelCount: number) => {
      if (user?.role === 'student') {
        const stars = finalScore >= 480 ? 10 : finalScore >= 300 ? 7 : finalScore >= 160 ? 5 : 3;
        try {
          await apiFetch('/api/student/games/progress', {
            method: 'POST',
            body: JSON.stringify({
              game_slug: 'noor-letters',
              score: finalScore,
              stars,
              completed_levels: completedLevelCount,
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
    setRunLevels(buildRunLevels());
    setLevelIdx(0);
    setQuestionIdx(0);
    setScore(0);
    setStreak(0);
    setBestStreak(0);
    setHearts(3);
    setFeedback('idle');
    setChosenOpt(null);
    setGameState('PLAYING');
  }, []);

  const handleAnswer = useCallback(
    (choice: string) => {
      if (gameState !== 'PLAYING' || feedback !== 'idle') return;
      setChosenOpt(choice);
      if (choice === currentQ.targetChar) {
        soundFX.playSuccess();
        setFeedback('correct');
        const nextStreak = streak + 1;
        setStreak(nextStreak);
        setBestStreak((prev) => Math.max(prev, nextStreak));
        const bonus = nextStreak >= 3 ? 10 : 0;
        const nextScore = score + 30 + bonus;
        setScore(nextScore);

        setTimeout(() => {
          setFeedback('idle');
          setChosenOpt(null);
          if (questionIdx + 1 < currentLevel.length) {
            setQuestionIdx((q) => q + 1);
          } else if (levelIdx + 1 < maxAllowedLevels) {
            void persistProgress(nextScore, levelIdx + 1);
            setGameState('ROUND_SUMMARY');
          } else {
            void persistProgress(nextScore, levelIdx + 1);
            setGameState('GAME_OVER');
            if (isGuestSampleOnly) {
              toast(
                lang === 'ar'
                  ? 'أكملت الجولة التجريبية! سجّل كطالب لفتح المستويات الثلاثة (بما فيها السكون والتنوين والمدود).'
                  : 'Sample round complete! Sign in as a student to unlock all 3 levels.',
                'info'
              );
            }
          }
        }, 460);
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
    [gameState, feedback, currentQ, streak, score, questionIdx, currentLevel.length, levelIdx, maxAllowedLevels, hearts, persistProgress, isGuestSampleOnly, lang, toast]
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (gameState === 'PLAYING') setGameState('PAUSED');
        else if (gameState === 'PAUSED') setGameState('PLAYING');
      } else if (gameState === 'TITLE_MENU' && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault();
        startGame();
      } else if (gameState === 'PLAYING' && ['1', '2', '3', '4'].includes(e.key)) {
        const idx = Number(e.key) - 1;
        if (currentQ.options[idx]) handleAnswer(currentQ.options[idx]);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [gameState, currentQ, handleAnswer, startGame]);

  return (
    <div className="fixed inset-0 z-50 bg-[#0A192F] text-[#F8F5EC] flex flex-col select-none">
      {/* Top HUD */}
      <div className="flex items-center justify-between px-4 sm:px-8 py-4 border-b border-white/10">
        <div className="flex items-center gap-3">
          <button
            onClick={() => {
              soundFX.stopSpeech();
              onExit();
            }}
            className="inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-sm font-semibold bg-white/10 hover:bg-white/20 transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4 rtl:rotate-180" />
            <span>{lang === 'ar' ? 'خروج' : 'Exit'}</span>
          </button>
          <span className="text-sm font-semibold text-amber-300">
            {lang === 'ar' ? 'صائد الحروف والحركات' : 'Noor Letters & Harakat'}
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
          <button
            onClick={toggleMute}
            aria-label="Mute toggle"
            className="p-2 rounded-lg bg-white/10 hover:bg-white/20 cursor-pointer"
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
          {gameState === 'PLAYING' && (
            <button
              onClick={() => setGameState('PAUSED')}
              aria-label="Pause"
              className="p-2 rounded-lg bg-white/10 hover:bg-white/20 cursor-pointer"
            >
              <Pause className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Main Playfield */}
      <div className="flex-1 flex items-center justify-center p-4 sm:p-8">
        {gameState === 'TITLE_MENU' && (
          <div className="max-w-lg w-full text-center space-y-6">
            <svg viewBox="0 0 120 120" className="w-24 h-24 mx-auto" aria-hidden="true">
              <circle cx="60" cy="60" r="54" fill="#13294B" stroke="#D99B26" strokeWidth="3" />
              <text x="60" y="74" textAnchor="middle" fill="#F8F5EC" fontSize="48" fontWeight="bold">نُ</text>
            </svg>
            <h1 className="text-3xl sm:text-4xl font-bold text-balance">
              {lang === 'ar' ? 'صائد الحروف والحركات' : 'Noor Letters & Harakat'}
            </h1>
            <p className="text-slate-300 text-base leading-relaxed">
              {lang === 'ar'
                ? 'استمع إلى نطق الحرف والحركة (الفتحة، الكسرة، الضمة، السكون، التنوين، والمدود) ثم اختر البطاقة المطابقة لجمع نجوم النور.'
                : 'Listen to the Arabic letter and Harakah pronunciation, then tap the matching card to build your streak.'}
            </p>
            <p className="text-xs text-slate-400">
              {lang === 'ar'
                ? 'التحكم: النقر أو مفاتيح 1–4 · نطق صوتي تفاعلي · Esc للإيقاف المؤقت'
                : 'Controls: Click/Tap or Keys 1–4 · Voice audio included · Esc to Pause'}
            </p>
            <button
              onClick={startGame}
              className="inline-flex items-center justify-center gap-2 rounded-xl px-8 py-3.5 text-base font-bold bg-[#C98A1E] hover:bg-[#B47A16] text-white transition-colors cursor-pointer"
            >
              <Play className="w-5 h-5" />
              <span>{lang === 'ar' ? 'ابدأ اللعب' : 'Start Game'}</span>
            </button>
          </div>
        )}

        {gameState === 'PLAYING' && (
          <div className="max-w-2xl w-full space-y-6 text-center">
            <div className="w-full bg-white/10 h-1.5 rounded-full overflow-hidden">
              <div
                className="bg-teal-400 h-full transition-all duration-300"
                style={{ width: `${((questionIdx + 1) / currentLevel.length) * 100}%` }}
              />
            </div>

            <div className="space-y-3">
              <div className="text-xs text-teal-300 font-medium">
                {lang === 'ar' ? `السؤال ${questionIdx + 1} من ${currentLevel.length}` : `Question ${questionIdx + 1} of ${currentLevel.length}`}
                {' · '}
                {lang === 'ar' ? currentQ.harakahAr : currentQ.harakahEn}
              </div>
              <h2 className="text-3xl sm:text-4xl font-bold text-amber-300">
                {lang === 'ar' ? currentQ.soundLabelAr : currentQ.soundLabelEn}
              </h2>
              <button
                type="button"
                onClick={() => speakArabic(currentQ.spokenText, 0.85)}
                className="inline-flex items-center gap-2 rounded-xl px-4 py-1.5 text-xs font-bold bg-[#13294B] hover:bg-[#1C3A68] border border-[#294A7D] text-teal-300 cursor-pointer"
              >
                <Volume2 className="w-4 h-4" />
                <span>{lang === 'ar' ? 'إعادة سماع النطق' : 'Hear Pronunciation'}</span>
              </button>
            </div>

            <div className="grid grid-cols-2 gap-4 sm:gap-6">
              {currentQ.options.map((opt, idx) => {
                const isTarget = opt === currentQ.targetChar;
                const isWrongSelected = feedback === 'wrong' && chosenOpt === opt && !isTarget;
                return (
                  <button
                    key={opt + idx}
                    onClick={() => handleAnswer(opt)}
                    className={`min-h-[112px] rounded-2xl border-2 text-5xl sm:text-6xl font-bold transition-transform duration-150 active:scale-95 cursor-pointer flex flex-col items-center justify-center gap-2 ${
                      feedback === 'correct' && isTarget
                        ? 'bg-teal-700 border-teal-400 text-white scale-[1.03]'
                        : isWrongSelected
                        ? 'bg-rose-900/70 border-rose-400 text-white'
                        : 'bg-[#13294B] hover:bg-[#1A3661] border-[#294A7D] text-[#F8F5EC]'
                    }`}
                  >
                    <span>{opt}</span>
                    <span className="text-xs font-mono-tabular text-slate-400">{idx + 1}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {gameState === 'PAUSED' && (
          <div className="max-w-sm w-full rounded-2xl bg-[#13294B] border border-[#294A7D] p-8 text-center space-y-5">
            <h2 className="text-2xl font-bold">{lang === 'ar' ? 'إيقاف مؤقت' : 'Game Paused'}</h2>
            <div className="flex flex-col gap-3">
              <button
                onClick={() => setGameState('PLAYING')}
                className="rounded-xl px-5 py-3 font-bold bg-[#C98A1E] hover:bg-[#B47A16] text-white cursor-pointer"
              >
                {lang === 'ar' ? 'متابعة' : 'Resume'}
              </button>
              <button
                onClick={startGame}
                className="rounded-xl px-5 py-3 font-semibold bg-white/10 hover:bg-white/20 text-white cursor-pointer"
              >
                {lang === 'ar' ? 'إعادة من البداية' : 'Restart'}
              </button>
            </div>
          </div>
        )}

        {gameState === 'ROUND_SUMMARY' && (
          <div className="max-w-md w-full rounded-2xl bg-[#13294B] border border-[#294A7D] p-8 text-center space-y-5">
            <Star className="w-12 h-12 text-amber-300 mx-auto" />
            <h2 className="text-2xl font-bold">
              {lang === 'ar' ? `أحسنت! أنهيت المستوى ${levelIdx + 1}` : `Well done! Level ${levelIdx + 1} Complete`}
            </h2>
            <p className="text-slate-300 tabular-nums">
              {lang === 'ar'
                ? `الرصيد الحالي: ${score} نقطة · أفضل سلسلة: ${bestStreak}`
                : `Score: ${score} pts · Best Streak: ${bestStreak}`}
            </p>
            <button
              onClick={() => {
                setLevelIdx((l) => l + 1);
                setQuestionIdx(0);
                setGameState('PLAYING');
              }}
              className="w-full rounded-xl px-6 py-3 font-bold bg-teal-600 hover:bg-teal-500 text-white cursor-pointer"
            >
              {lang === 'ar' ? 'المستوى التالي' : 'Next Level'}
            </button>
          </div>
        )}

        {gameState === 'GAME_OVER' && (
          <div className="max-w-md w-full rounded-2xl bg-[#13294B] border border-[#294A7D] p-8 text-center space-y-5">
            <Star className="w-12 h-12 text-amber-300 mx-auto" />
            <h2 className="text-2xl font-bold">
              {hearts > 0
                ? lang === 'ar'
                  ? 'مبارك! أتممت التحدي'
                  : 'Challenge Completed!'
                : lang === 'ar'
                ? 'انتهت المحاولات، أحسنت المحاولة!'
                : 'Round Ended — Great Effort!'}
            </h2>
            <div className="text-3xl font-bold font-mono-tabular text-amber-300">{score}</div>
            <div className="text-xs text-slate-300">
              {lang === 'ar' ? `أطول سلسلة إجابات صحيحة: ${bestStreak}` : `Longest Correct Streak: ${bestStreak}`}
            </div>
            {isGuestSampleOnly && (
              <p className="text-xs text-teal-200">
                {lang === 'ar'
                  ? 'هذه عينة للزوار (المستوى 1). سجّل دخولك كطالب لحفظ تقدمك وفتح المستويات الثلاثة.'
                  : 'Visitor sample mode (Level 1). Sign in as a student to unlock all 3 levels and save progress.'}
              </p>
            )}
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
                className="rounded-xl px-5 py-3 font-semibold bg-white/10 hover:bg-white/20 text-white cursor-pointer"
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
