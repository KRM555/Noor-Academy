import React, { useState, useEffect, useCallback } from 'react';
import { Volume2, VolumeX, RotateCcw, Play, ArrowLeft, Star, Sparkles, Eraser } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { soundFX, speakArabic } from '../../lib/audio';
import { apiFetch } from '../../lib/api';

type GameState = 'TITLE_MENU' | 'PLAYING' | 'ROUND_SUMMARY' | 'GAME_OVER';

interface WordPuzzle {
  word: string;
  letters: string[];
  meaningAr: string;
  meaningEn: string;
}

const WORD_LEVELS: WordPuzzle[][] = [
  // Level 1: 3-letter foundational Arabic words
  [
    { word: 'قلم', letters: ['ق', 'ل', 'م'], meaningAr: 'أداة الكتابة في المدرسة', meaningEn: 'Pen — writing tool' },
    { word: 'نور', letters: ['ن', 'و', 'ر'], meaningAr: 'ضياء وإشراق يبدد الظلام', meaningEn: 'Light & radiance' },
    { word: 'بيت', letters: ['ب', 'ي', 'ت'], meaningAr: 'المسكن الذي نعيش فيه مع الأسرة', meaningEn: 'Home' },
    { word: 'شمس', letters: ['ش', 'م', 'س'], meaningAr: 'نجم يضيء الأرض في النهار', meaningEn: 'Sun' },
    { word: 'بحر', letters: ['ب', 'ح', 'ر'], meaningAr: 'ماء واسع تبحر فيه السفن', meaningEn: 'Sea' },
  ],
  // Level 2: 4-letter meaningful words
  [
    { word: 'كتاب', letters: ['ك', 'ت', 'ا', 'ب'], meaningAr: 'صفحات نقرأ منها العلم', meaningEn: 'Book' },
    { word: 'مسجد', letters: ['م', 'س', 'ج', 'د'], meaningAr: 'بيت الله الذي نصلي فيه', meaningEn: 'Mosque' },
    { word: 'قراءة', letters: ['ق', 'ر', 'ا', 'ء', 'ة'], meaningAr: 'مفتاح العلم والقرآن', meaningEn: 'Reading' },
    { word: 'تلاوة', letters: ['ت', 'ل', 'ا', 'و', 'ة'], meaningAr: 'قراءة القرآن الكريم بخشوع', meaningEn: 'Recitation' },
    { word: 'نجوم', letters: ['ن', 'ج', 'و', 'م'], meaningAr: 'مصابيح تزين السماء ليلاً', meaningEn: 'Stars' },
  ],
  // Level 3: Quranic & values vocabulary
  [
    { word: 'تجويد', letters: ['ت', 'ج', 'و', 'ي', 'د'], meaningAr: 'إتقان نطق حروف القرآن الكريم', meaningEn: 'Tajweed — Quran articulation' },
    { word: 'إخلاص', letters: ['إ', 'خ', 'ل', 'ا', 'ص'], meaningAr: 'صدق النية لله وحده', meaningEn: 'Sincerity' },
    { word: 'تعاون', letters: ['ت', 'ع', 'ا', 'و', 'ن'], meaningAr: 'مساعدة الآخرين في الخير', meaningEn: 'Cooperation' },
    { word: 'معلم', letters: ['م', 'ع', 'ل', 'م'], meaningAr: 'من يعلّمنا القرآن والعلم', meaningEn: 'Teacher' },
    { word: 'إتقان', letters: ['إ', 'ت', 'ق', 'ا', 'ن'], meaningAr: 'أداء العمل بأفضل صورة', meaningEn: 'Excellence & mastery' },
  ],
];

interface Tile {
  id: number;
  char: string;
  used: boolean;
}

function buildTiles(puzzle: WordPuzzle): Tile[] {
  const extraPool = ['س', 'ر', 'م', 'ل', 'ا', 'د', 'ن', 'ت'];
  const distractor = extraPool.find((ch) => !puzzle.letters.includes(ch)) || 'ب';
  const chars = [...puzzle.letters, distractor].sort(() => Math.random() - 0.5);
  return chars.map((char, id) => ({ id, char, used: false }));
}

export function WordBuilderGame({ onExit }: { onExit: () => void }) {
  const { lang, user, toast } = useApp();
  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');
  const [levelIdx, setLevelIdx] = useState(0);
  const [wordIdx, setWordIdx] = useState(0);
  const [tiles, setTiles] = useState<Tile[]>([]);
  const [pickedIds, setPickedIds] = useState<number[]>([]);
  const [score, setScore] = useState(0);
  const [hearts, setHearts] = useState(3);
  const [muted, setMuted] = useState(soundFX.muted);
  const [feedback, setFeedback] = useState<'idle' | 'correct' | 'wrong'>('idle');

  const isGuestSampleOnly = !user || user.role !== 'student';
  const maxAllowedLevels = isGuestSampleOnly ? 1 : WORD_LEVELS.length;
  const currentLevel = WORD_LEVELS[levelIdx] || WORD_LEVELS[0];
  const currentPuzzle = currentLevel[wordIdx] || currentLevel[0];

  const loadWord = useCallback((lvl: number, idx: number) => {
    const p = (WORD_LEVELS[lvl] || WORD_LEVELS[0])[idx];
    setTiles(buildTiles(p));
    setPickedIds([]);
    setFeedback('idle');
  }, []);

  const persistProgress = useCallback(
    async (finalScore: number, completedLevels: number) => {
      if (user?.role === 'student') {
        const stars = finalScore >= 400 ? 9 : finalScore >= 240 ? 6 : 3;
        try {
          await apiFetch('/api/student/games/progress', {
            method: 'POST',
            body: JSON.stringify({
              game_slug: 'word-builder',
              score: finalScore,
              stars,
              completed_levels: completedLevels,
            }),
          });
        } catch {
          // ignore
        }
      }
    },
    [user]
  );

  const startGame = useCallback(() => {
    soundFX.playClick();
    setLevelIdx(0);
    setWordIdx(0);
    setScore(0);
    setHearts(3);
    loadWord(0, 0);
    setGameState('PLAYING');
  }, [loadWord]);

  const handlePickTile = (tile: Tile) => {
    if (gameState !== 'PLAYING' || feedback !== 'idle' || tile.used) return;
    soundFX.playClick();
    const nextTiles = tiles.map((t) => (t.id === tile.id ? { ...t, used: true } : t));
    const nextPicked = [...pickedIds, tile.id];
    setTiles(nextTiles);
    setPickedIds(nextPicked);

    if (nextPicked.length === currentPuzzle.letters.length) {
      const formed = nextPicked
        .map((id) => nextTiles.find((t) => t.id === id)?.char || '')
        .join('');

      if (formed === currentPuzzle.word) {
        soundFX.playSuccess();
        if (!muted) speakArabic(currentPuzzle.word, 0.88);
        setFeedback('correct');
        const nextScore = score + 35;
        setScore(nextScore);

        setTimeout(() => {
          if (wordIdx + 1 < currentLevel.length) {
            const nextW = wordIdx + 1;
            setWordIdx(nextW);
            loadWord(levelIdx, nextW);
          } else if (levelIdx + 1 < maxAllowedLevels) {
            void persistProgress(nextScore, levelIdx + 1);
            setGameState('ROUND_SUMMARY');
          } else {
            void persistProgress(nextScore, levelIdx + 1);
            setGameState('GAME_OVER');
            if (isGuestSampleOnly) {
              toast(
                lang === 'ar'
                  ? 'أكملت المستوى التجريبي! سجّل كطالب لفتح مستويات الكلمات القرآنية.'
                  : 'Sample round complete! Sign in as a student to unlock all 3 levels.',
                'info'
              );
            }
          }
        }, 700);
      } else {
        soundFX.playError();
        setFeedback('wrong');
        const nextHearts = hearts - 1;
        setHearts(nextHearts);
        setTimeout(() => {
          if (nextHearts <= 0) {
            void persistProgress(score, levelIdx + 1);
            setGameState('GAME_OVER');
          } else {
            setTiles((prev) => prev.map((t) => ({ ...t, used: false })));
            setPickedIds([]);
            setFeedback('idle');
          }
        }, 600);
      }
    }
  };

  const clearSlots = () => {
    if (feedback !== 'idle') return;
    soundFX.playClick();
    setTiles((prev) => prev.map((t) => ({ ...t, used: false })));
    setPickedIds([]);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (gameState === 'TITLE_MENU' && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault();
        startGame();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [gameState, startGame]);

  const toggleMute = () => {
    const nextMuted = !muted;
    soundFX.muted = nextMuted;
    if (nextMuted) soundFX.stopSpeech();
    setMuted(nextMuted);
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#1B1F3B] text-[#F8F5EC] flex flex-col select-none">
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
            {lang === 'ar' ? 'بناء الكلمات العربية' : 'Arabic Word Builder'}
          </span>
        </div>

        <div className="flex items-center gap-3 sm:gap-4 text-sm font-mono-tabular">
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
            <div className="w-24 h-24 rounded-full bg-[#252B52] border-2 border-[#C98A1E] mx-auto flex items-center justify-center text-3xl font-extrabold text-amber-300">
              كـ لـ م
            </div>
            <h1 className="text-3xl sm:text-4xl font-bold">
              {lang === 'ar' ? 'بناء الكلمات العربية' : 'Arabic Word Builder'}
            </h1>
            <p className="text-slate-300 text-base leading-relaxed">
              {lang === 'ar'
                ? 'اقرأ تلميح الكلمة ثم ركّب حروفها بالترتيب الصحيح من بين البطاقات، واستمع لنطقها عند الإكمال.'
                : 'Read the clue and assemble the Arabic letters in the right order from the letter tray.'}
            </p>
            <button
              onClick={startGame}
              className="inline-flex items-center gap-2 rounded-xl px-8 py-3.5 text-base font-bold bg-[#C98A1E] hover:bg-[#B47A16] text-white cursor-pointer"
            >
              <Play className="w-5 h-5" />
              <span>{lang === 'ar' ? 'ابدأ اللعب' : 'Start Building'}</span>
            </button>
          </div>
        )}

        {gameState === 'PLAYING' && (
          <div className="max-w-2xl w-full space-y-8 text-center">
            <div className="space-y-2">
              <div className="text-xs text-teal-300 font-semibold">
                {lang === 'ar' ? `الكلمة ${wordIdx + 1} من ${currentLevel.length}` : `Word ${wordIdx + 1} of ${currentLevel.length}`}
              </div>
              <div className="inline-flex items-center gap-2 rounded-2xl bg-[#252B52] border border-[#3B447A] px-5 py-3 text-base sm:text-lg font-bold text-amber-200">
                <Sparkles className="w-4 h-4 text-amber-300 shrink-0" />
                <span>{lang === 'ar' ? currentPuzzle.meaningAr : currentPuzzle.meaningEn}</span>
              </div>
            </div>

            {/* Target Letter Slots */}
            <div dir="rtl" className="flex items-center justify-center gap-2.5 sm:gap-3 flex-wrap">
              {currentPuzzle.letters.map((_, idx) => {
                const pickedTileId = pickedIds[idx];
                const char = pickedTileId !== undefined ? tiles.find((t) => t.id === pickedTileId)?.char : '';
                return (
                  <div
                    key={idx}
                    className={`w-14 h-16 sm:w-16 sm:h-20 rounded-2xl border-2 flex items-center justify-center text-3xl sm:text-4xl font-extrabold transition-colors ${
                      feedback === 'correct'
                        ? 'bg-teal-700 border-teal-400 text-white'
                        : feedback === 'wrong'
                        ? 'bg-rose-900/70 border-rose-400 text-white'
                        : char
                        ? 'bg-[#FAF8F3] border-[#C98A1E] text-[#0F213E]'
                        : 'bg-white/5 border-dashed border-white/30 text-white/30'
                    }`}
                  >
                    {char || '؟'}
                  </div>
                );
              })}
            </div>

            {/* Letter Tray */}
            <div className="flex items-center justify-center gap-3 flex-wrap">
              {tiles.map((tile) => (
                <button
                  key={tile.id}
                  disabled={tile.used || feedback !== 'idle'}
                  onClick={() => handlePickTile(tile)}
                  className={`w-14 h-14 sm:w-16 sm:h-16 rounded-2xl border-2 text-2xl sm:text-3xl font-extrabold transition-all cursor-pointer ${
                    tile.used
                      ? 'opacity-25 bg-white/5 border-white/10 cursor-not-allowed'
                      : 'bg-[#252B52] hover:bg-[#323A6E] border-[#4A5596] text-white active:scale-95'
                  }`}
                >
                  {tile.char}
                </button>
              ))}
            </div>

            <div>
              <button
                type="button"
                onClick={clearSlots}
                className="inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold bg-white/10 hover:bg-white/20 cursor-pointer"
              >
                <Eraser className="w-4 h-4" />
                <span>{lang === 'ar' ? 'مسح الاختيار وإعادة المحاولة' : 'Clear Selection'}</span>
              </button>
            </div>
          </div>
        )}

        {gameState === 'ROUND_SUMMARY' && (
          <div className="max-w-md w-full rounded-2xl bg-[#252B52] border border-[#3B447A] p-8 text-center space-y-5">
            <Star className="w-12 h-12 text-amber-300 mx-auto" />
            <h2 className="text-2xl font-bold">
              {lang === 'ar' ? `مبارك! أنهيت المستوى ${levelIdx + 1}` : `Level ${levelIdx + 1} Complete!`}
            </h2>
            <p className="text-slate-200 font-mono-tabular">
              {lang === 'ar' ? `الرصيد الحالي: ${score} نقطة` : `Score: ${score} pts`}
            </p>
            <button
              onClick={() => {
                const nextLvl = levelIdx + 1;
                setLevelIdx(nextLvl);
                setWordIdx(0);
                loadWord(nextLvl, 0);
                setGameState('PLAYING');
              }}
              className="w-full rounded-xl px-6 py-3 font-bold bg-[#C98A1E] hover:bg-[#B47A16] text-white cursor-pointer"
            >
              {lang === 'ar' ? 'المستوى التالي' : 'Next Level'}
            </button>
          </div>
        )}

        {gameState === 'GAME_OVER' && (
          <div className="max-w-md w-full rounded-2xl bg-[#252B52] border border-[#3B447A] p-8 text-center space-y-5">
            <Star className="w-12 h-12 text-amber-300 mx-auto" />
            <h2 className="text-2xl font-bold">
              {hearts > 0
                ? lang === 'ar'
                  ? 'أحسنت! أتقنت بناء الكلمات'
                  : 'Master Word Builder!'
                : lang === 'ar'
                ? 'انتهت المحاولات — محاولة رائعة!'
                : 'Great Effort!'}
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
