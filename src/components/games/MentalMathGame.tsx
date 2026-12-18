import React, { useState, useEffect, useCallback } from 'react';
import { Volume2, VolumeX, RotateCcw, Pause, Play, Star, ArrowLeft, Flame, Timer } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { soundFX } from '../../lib/audio';
import { apiFetch } from '../../lib/api';

type GameState = 'TITLE_MENU' | 'PLAYING' | 'PAUSED' | 'ROUND_SUMMARY' | 'GAME_OVER';

interface MathQuestion {
  prompt: string;
  answer: number;
  options: number[];
  hintAr: string;
  hintEn: string;
}

const QUESTIONS_PER_LEVEL = 6;
const LEVEL_TIME_SEC = 18;

function generateOptions(answer: number): number[] {
  const set = new Set<number>([answer]);
  while (set.size < 4) {
    const offset = Math.floor(Math.random() * 11) - 5;
    const candidate = answer + (offset === 0 ? 3 : offset);
    if (candidate >= 0) set.add(candidate);
  }
  return Array.from(set).sort(() => Math.random() - 0.5);
}

function generateQuestion(levelIdx: number): MathQuestion {
  if (levelIdx === 0) {
    const isAdd = Math.random() > 0.4;
    if (isAdd) {
      const a = Math.floor(Math.random() * 15) + 2;
      const b = Math.floor(Math.random() * 15) + 2;
      const ans = a + b;
      return { prompt: `${a} + ${b} = ؟`, answer: ans, options: generateOptions(ans), hintAr: 'جمع سريع', hintEn: 'Quick Addition' };
    }
    const a = Math.floor(Math.random() * 16) + 10;
    const b = Math.floor(Math.random() * (a - 1)) + 1;
    const ans = a - b;
    return { prompt: `${a} − ${b} = ؟`, answer: ans, options: generateOptions(ans), hintAr: 'طرح سريع', hintEn: 'Quick Subtraction' };
  }

  if (levelIdx === 1) {
    const roll = Math.random();
    if (roll < 0.45) {
      const a = Math.floor(Math.random() * 45) + 15;
      const b = Math.floor(Math.random() * 35) + 12;
      const ans = a + b;
      return { prompt: `${a} + ${b} = ؟`, answer: ans, options: generateOptions(ans), hintAr: 'جمع ذهنياً', hintEn: 'Two-Digit Addition' };
    }
    if (roll < 0.75) {
      const a = Math.floor(Math.random() * 55) + 35;
      const b = Math.floor(Math.random() * 25) + 10;
      const ans = a - b;
      return { prompt: `${a} − ${b} = ؟`, answer: ans, options: generateOptions(ans), hintAr: 'طرح ذهنياً', hintEn: 'Two-Digit Subtraction' };
    }
    const a = Math.floor(Math.random() * 8) + 2;
    const b = Math.floor(Math.random() * 9) + 2;
    const ans = a * b;
    return { prompt: `${a} × ${b} = ؟`, answer: ans, options: generateOptions(ans), hintAr: 'جدول الضرب', hintEn: 'Multiplication' };
  }

  const roll = Math.random();
  if (roll < 0.45) {
    const a = Math.floor(Math.random() * 9) + 4;
    const b = Math.floor(Math.random() * 9) + 4;
    const ans = a * b;
    return { prompt: `${a} × ${b} = ؟`, answer: ans, options: generateOptions(ans), hintAr: 'ضرب سريع', hintEn: 'Rapid Multiplication' };
  }
  if (roll < 0.8) {
    const b = Math.floor(Math.random() * 9) + 2;
    const ans = Math.floor(Math.random() * 11) + 2;
    const a = b * ans;
    return { prompt: `${a} ÷ ${b} = ؟`, answer: ans, options: generateOptions(ans), hintAr: 'قسمة ذهنية', hintEn: 'Mental Division' };
  }
  const a = Math.floor(Math.random() * 25) + 10;
  const b = Math.floor(Math.random() * 20) + 5;
  const ans = a + b;
  return { prompt: `${a} + ؟ = ${ans}`, answer: b, options: generateOptions(b), hintAr: 'أكمل العدد المفقود', hintEn: 'Missing Number' };
}

export function MentalMathGame({ onExit }: { onExit: () => void }) {
  const { lang, user, toast } = useApp();
  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');
  const [levelIdx, setLevelIdx] = useState(0);
  const [questionIdx, setQuestionIdx] = useState(0);
  const [question, setQuestion] = useState<MathQuestion>(() => generateQuestion(0));
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);
  const [hearts, setHearts] = useState(3);
  const [timeLeft, setTimeLeft] = useState(LEVEL_TIME_SEC);
  const [muted, setMuted] = useState(soundFX.muted);
  const [feedback, setFeedback] = useState<'idle' | 'correct' | 'wrong'>('idle');
  const [chosenOpt, setChosenOpt] = useState<number | null>(null);

  const isGuestSampleOnly = !user || user.role !== 'student';
  const maxAllowedLevels = isGuestSampleOnly ? 1 : 3;

  const persistProgress = useCallback(
    async (finalScore: number, completedLevelCount: number) => {
      if (user?.role === 'student') {
        const stars = finalScore >= 520 ? 10 : finalScore >= 320 ? 7 : finalScore >= 160 ? 5 : 3;
        try {
          await apiFetch('/api/student/games/progress', {
            method: 'POST',
            body: JSON.stringify({
              game_slug: 'mental-math',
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
    setLevelIdx(0);
    setQuestionIdx(0);
    setQuestion(generateQuestion(0));
    setScore(0);
    setStreak(0);
    setBestStreak(0);
    setHearts(3);
    setTimeLeft(LEVEL_TIME_SEC);
    setFeedback('idle');
    setChosenOpt(null);
    setGameState('PLAYING');
  }, []);

  const advanceOrFinish = useCallback(
    (nextScore: number, currentHearts: number) => {
      if (currentHearts <= 0) {
        void persistProgress(nextScore, levelIdx + 1);
        setGameState('GAME_OVER');
        return;
      }
      if (questionIdx + 1 < QUESTIONS_PER_LEVEL) {
        setQuestionIdx((q) => q + 1);
        setQuestion(generateQuestion(levelIdx));
        setTimeLeft(LEVEL_TIME_SEC);
      } else if (levelIdx + 1 < maxAllowedLevels) {
        void persistProgress(nextScore, levelIdx + 1);
        setGameState('ROUND_SUMMARY');
      } else {
        void persistProgress(nextScore, levelIdx + 1);
        setGameState('GAME_OVER');
        if (isGuestSampleOnly) {
          toast(
            lang === 'ar'
              ? 'أكملت الجولة التجريبية! سجّل كطالب لفتح مستويات الضرب والقسمة وحفظ نقاطك.'
              : 'Sample round complete! Sign in as a student to unlock all 3 levels.',
            'info'
          );
        }
      }
    },
    [levelIdx, questionIdx, maxAllowedLevels, persistProgress, isGuestSampleOnly, lang, toast]
  );

  const handleAnswer = useCallback(
    (val: number) => {
      if (gameState !== 'PLAYING' || feedback !== 'idle') return;
      setChosenOpt(val);
      if (val === question.answer) {
        soundFX.playSuccess();
        setFeedback('correct');
        const nextStreak = streak + 1;
        setStreak(nextStreak);
        setBestStreak((prev) => Math.max(prev, nextStreak));
        const speedBonus = Math.min(15, timeLeft);
        const streakBonus = nextStreak >= 3 ? 10 : 0;
        const nextScore = score + 25 + speedBonus + streakBonus;
        setScore(nextScore);

        setTimeout(() => {
          setFeedback('idle');
          setChosenOpt(null);
          advanceOrFinish(nextScore, hearts);
        }, 420);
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
            advanceOrFinish(score, nextHearts);
          }
        }, 460);
      }
    },
    [gameState, feedback, question.answer, streak, timeLeft, score, hearts, advanceOrFinish]
  );

  useEffect(() => {
    if (gameState !== 'PLAYING' || feedback !== 'idle') return;
    const id = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          soundFX.playError();
          setStreak(0);
          const nextHearts = hearts - 1;
          setHearts(nextHearts);
          setTimeout(() => advanceOrFinish(score, nextHearts), 150);
          return LEVEL_TIME_SEC;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [gameState, feedback, hearts, score, advanceOrFinish]);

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
        if (question.options[idx] !== undefined) handleAnswer(question.options[idx]);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [gameState, question, handleAnswer, startGame]);

  const toggleMute = () => {
    soundFX.muted = !muted;
    setMuted(!muted);
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#0F213E] text-[#F8F5EC] flex flex-col select-none">
      {/* Top HUD */}
      <div className="flex items-center justify-between px-4 sm:px-8 py-4 border-b border-white/10">
        <div className="flex items-center gap-3">
          <button
            onClick={onExit}
            className="inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-sm font-semibold bg-white/10 hover:bg-white/20 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4 rtl:rotate-180" />
            <span>{lang === 'ar' ? 'خروج' : 'Exit'}</span>
          </button>
          <span className="text-sm font-semibold text-amber-300">
            {lang === 'ar' ? 'تحدي الحساب الذهني' : 'Mental Math Challenge'}
          </span>
        </div>

        <div className="flex items-center gap-3 sm:gap-4 text-sm font-mono-tabular">
          {streak >= 2 && (
            <span className="hidden sm:inline-flex items-center gap-1 rounded-lg bg-amber-500/20 px-2.5 py-1 text-xs font-bold text-amber-300">
              <Flame className="w-3.5 h-3.5" />
              <span>{streak}</span>
            </span>
          )}
          <span className={`inline-flex items-center gap-1 font-bold ${timeLeft <= 5 ? 'text-rose-300' : 'text-teal-300'}`}>
            <Timer className="w-4 h-4" />
            <span>{timeLeft}s</span>
          </span>
          <span>
            {lang === 'ar' ? 'المستوى' : 'Lvl'} {levelIdx + 1}/{maxAllowedLevels}
          </span>
          <span className="text-amber-300 font-bold">★ {score}</span>
          <span className="text-rose-300">{'♥ '.repeat(Math.max(hearts, 0)).trim() || '0'}</span>
          <button onClick={toggleMute} aria-label="Mute" className="p-2 rounded-lg bg-white/10 hover:bg-white/20 cursor-pointer">
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
          {gameState === 'PLAYING' && (
            <button onClick={() => setGameState('PAUSED')} aria-label="Pause" className="p-2 rounded-lg bg-white/10 hover:bg-white/20 cursor-pointer">
              <Pause className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Main Playfield */}
      <div className="flex-1 flex items-center justify-center p-4 sm:p-8">
        {gameState === 'TITLE_MENU' && (
          <div className="max-w-lg w-full text-center space-y-6">
            <div className="w-24 h-24 rounded-full bg-[#162C4E] border-2 border-[#C98A1E] mx-auto flex items-center justify-center text-3xl font-extrabold font-mono-tabular text-amber-300">
              7×8
            </div>
            <h1 className="text-3xl sm:text-4xl font-bold">
              {lang === 'ar' ? 'تحدي الحساب الذهني السريع' : 'Speedy Mental Math'}
            </h1>
            <p className="text-slate-300 text-base leading-relaxed">
              {lang === 'ar'
                ? 'أجب عن مسائل الجمع والطرح والضرب والقسمة قبل انتهاء العداد الزمني واكسب نقاط السرعة والسلاسل المتتالية.'
                : 'Solve addition, subtraction, multiplication, and division puzzles before the timer runs out.'}
            </p>
            <button
              onClick={startGame}
              className="inline-flex items-center gap-2 rounded-xl px-8 py-3.5 text-base font-bold bg-[#C98A1E] hover:bg-[#B47A16] text-white cursor-pointer"
            >
              <Play className="w-5 h-5" />
              <span>{lang === 'ar' ? 'ابدأ التحدي' : 'Start Challenge'}</span>
            </button>
          </div>
        )}

        {gameState === 'PLAYING' && (
          <div className="max-w-2xl w-full space-y-6 text-center">
            <div className="w-full bg-white/10 h-2 rounded-full overflow-hidden">
              <div
                className={`h-full transition-all duration-500 ${timeLeft <= 5 ? 'bg-rose-400' : 'bg-teal-400'}`}
                style={{ width: `${(timeLeft / LEVEL_TIME_SEC) * 100}%` }}
              />
            </div>

            <div className="space-y-2">
              <div className="text-xs text-teal-300 font-semibold">
                {lang === 'ar' ? `السؤال ${questionIdx + 1} من ${QUESTIONS_PER_LEVEL}` : `Question ${questionIdx + 1} of ${QUESTIONS_PER_LEVEL}`}
                {' · '}
                {lang === 'ar' ? question.hintAr : question.hintEn}
              </div>
              <div dir="ltr" className="text-5xl sm:text-6xl font-extrabold font-mono-tabular text-amber-300 py-4">
                {question.prompt}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4 sm:gap-5">
              {question.options.map((opt, idx) => {
                const isTarget = opt === question.answer;
                const isWrongSelected = feedback === 'wrong' && chosenOpt === opt && !isTarget;
                return (
                  <button
                    key={`${opt}-${idx}`}
                    onClick={() => handleAnswer(opt)}
                    className={`min-h-[104px] rounded-2xl border-2 text-4xl font-extrabold font-mono-tabular transition-transform active:scale-95 cursor-pointer flex flex-col items-center justify-center gap-1 ${
                      feedback === 'correct' && isTarget
                        ? 'bg-teal-700 border-teal-400 text-white scale-[1.03]'
                        : isWrongSelected
                        ? 'bg-rose-900/70 border-rose-400 text-white'
                        : 'bg-[#162C4E] hover:bg-[#1E3A68] border-[#294A7D] text-[#F8F5EC]'
                    }`}
                  >
                    <span>{opt}</span>
                    <span className="text-xs text-slate-400">{idx + 1}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {gameState === 'PAUSED' && (
          <div className="max-w-sm w-full rounded-2xl bg-[#162C4E] border border-[#294A7D] p-8 text-center space-y-5">
            <h2 className="text-2xl font-bold">{lang === 'ar' ? 'إيقاف مؤقت' : 'Game Paused'}</h2>
            <div className="flex flex-col gap-3">
              <button onClick={() => setGameState('PLAYING')} className="rounded-xl px-5 py-3 font-bold bg-[#C98A1E] hover:bg-[#B47A16] text-white cursor-pointer">
                {lang === 'ar' ? 'متابعة' : 'Resume'}
              </button>
              <button onClick={startGame} className="rounded-xl px-5 py-3 font-semibold bg-white/10 hover:bg-white/20 text-white cursor-pointer">
                {lang === 'ar' ? 'إعادة من البداية' : 'Restart'}
              </button>
            </div>
          </div>
        )}

        {gameState === 'ROUND_SUMMARY' && (
          <div className="max-w-md w-full rounded-2xl bg-[#162C4E] border border-[#294A7D] p-8 text-center space-y-5">
            <Star className="w-12 h-12 text-amber-300 mx-auto" />
            <h2 className="text-2xl font-bold">
              {lang === 'ar' ? `ممتاز! أنهيت المستوى ${levelIdx + 1}` : `Level ${levelIdx + 1} Complete!`}
            </h2>
            <p className="text-slate-300 font-mono-tabular">
              {lang === 'ar' ? `رصيدك الحالي: ${score} نقطة` : `Current Score: ${score} pts`}
            </p>
            <button
              onClick={() => {
                const nextLvl = levelIdx + 1;
                setLevelIdx(nextLvl);
                setQuestionIdx(0);
                setQuestion(generateQuestion(nextLvl));
                setTimeLeft(LEVEL_TIME_SEC);
                setGameState('PLAYING');
              }}
              className="w-full rounded-xl px-6 py-3 font-bold bg-teal-600 hover:bg-teal-500 text-white cursor-pointer"
            >
              {lang === 'ar' ? 'المستوى التالي' : 'Next Level'}
            </button>
          </div>
        )}

        {gameState === 'GAME_OVER' && (
          <div className="max-w-md w-full rounded-2xl bg-[#162C4E] border border-[#294A7D] p-8 text-center space-y-5">
            <Star className="w-12 h-12 text-amber-300 mx-auto" />
            <h2 className="text-2xl font-bold">
              {hearts > 0
                ? lang === 'ar'
                  ? 'رائع! بطل الحساب الذهني'
                  : 'Mental Math Champion!'
                : lang === 'ar'
                ? 'انتهى التحدي — أحسنت!'
                : 'Great Effort!'}
            </h2>
            <div className="text-3xl font-bold font-mono-tabular text-amber-300">{score}</div>
            <div className="text-xs text-slate-300">
              {lang === 'ar' ? `أفضل سلسلة متتالية: ${bestStreak}` : `Best Streak: ${bestStreak}`}
            </div>
            <div className="flex items-center justify-center gap-3 pt-2">
              <button
                onClick={startGame}
                className="inline-flex items-center gap-2 rounded-xl px-5 py-3 font-bold bg-[#C98A1E] hover:bg-[#B47A16] text-white cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                <span>{lang === 'ar' ? 'العب مجدداً' : 'Play Again'}</span>
              </button>
              <button onClick={onExit} className="rounded-xl px-5 py-3 font-semibold bg-white/10 hover:bg-white/20 text-white cursor-pointer">
                {lang === 'ar' ? 'عودة' : 'Exit'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
