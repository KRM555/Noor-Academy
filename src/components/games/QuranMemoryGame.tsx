import React, { useState, useCallback, useEffect } from 'react';
import { Volume2, VolumeX, RotateCcw, Lightbulb, Play, ArrowLeft, Star, Clock } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { soundFX, speakArabic } from '../../lib/audio';
import { apiFetch } from '../../lib/api';

type GameState = 'TITLE_MENU' | 'PLAYING' | 'LEVEL_CLEAR' | 'GAME_OVER';

interface PairCard {
  uid: number;
  pairId: string;
  label: string;
  sub: string;
  kind: 'surah' | 'ayah';
  flipped: boolean;
  matched: boolean;
}

const SURAH_AYAH_PAIRS = [
  { id: '1', surah: 'سورة الفاتحة', ayah: 'الحمد لله رب العالمين', subSurah: 'Al-Fatihah', subAyah: 'Praise be to Allah' },
  { id: '2', surah: 'سورة الإخلاص', ayah: 'قل هو الله أحد', subSurah: 'Al-Ikhlas', subAyah: 'Say: He is Allah, One' },
  { id: '3', surah: 'سورة الفلق', ayah: 'قل أعوذ برب الفلق', subSurah: 'Al-Falaq', subAyah: 'Lord of Daybreak' },
  { id: '4', surah: 'سورة الناس', ayah: 'قل أعوذ برب الناس', subSurah: 'An-Nas', subAyah: 'Lord of Mankind' },
  { id: '5', surah: 'سورة الكوثر', ayah: 'إنا أعطيناك الكوثر', subSurah: 'Al-Kawthar', subAyah: 'Abundance granted' },
  { id: '6', surah: 'سورة العصر', ayah: 'والعصر إن الإنسان لفي خسر', subSurah: 'Al-Asr', subAyah: 'By Time' },
  { id: '7', surah: 'سورة النصر', ayah: 'إذا جاء نصر الله والفتح', subSurah: 'An-Nasr', subAyah: 'When victory comes' },
  { id: '8', surah: 'سورة قريش', ayah: 'لإيلاف قريش', subSurah: 'Quraysh', subAyah: 'For the familiarity of Quraysh' },
  { id: '9', surah: 'سورة الشرح', ayah: 'ألم نشرح لك صدرك', subSurah: 'Ash-Sharh', subAyah: 'Did We not expand your breast' },
  { id: '10', surah: 'سورة الضحى', ayah: 'والضحى والليل إذا سجى', subSurah: 'Ad-Duha', subAyah: 'By the morning brightness' },
];

const LEVEL_PAIR_COUNTS = [4, 6, 8];

function buildDeck(pairCount: number): PairCard[] {
  const shuffled = [...SURAH_AYAH_PAIRS].sort(() => Math.random() - 0.5).slice(0, pairCount);
  const cards: PairCard[] = [];
  let uid = 1;
  for (const item of shuffled) {
    cards.push({ uid: uid++, pairId: item.id, label: item.surah, sub: item.subSurah, kind: 'surah', flipped: false, matched: false });
    cards.push({ uid: uid++, pairId: item.id, label: item.ayah, sub: item.subAyah, kind: 'ayah', flipped: false, matched: false });
  }
  for (let i = cards.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [cards[i], cards[j]] = [cards[j], cards[i]];
  }
  return cards;
}

export function QuranMemoryGame({ onExit }: { onExit: () => void }) {
  const { lang, user, toast } = useApp();
  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');
  const [levelIdx, setLevelIdx] = useState(0);
  const [deck, setDeck] = useState<PairCard[]>([]);
  const [selected, setSelected] = useState<number[]>([]);
  const [moves, setMoves] = useState(0);
  const [totalScore, setTotalScore] = useState(0);
  const [hintsUsed, setHintsUsed] = useState(0);
  const [seconds, setSeconds] = useState(0);
  const [muted, setMuted] = useState(soundFX.muted);

  const isGuestSampleOnly = !user || user.role !== 'student';
  const maxAllowedLevels = isGuestSampleOnly ? 1 : LEVEL_PAIR_COUNTS.length;

  useEffect(() => {
    if (gameState !== 'PLAYING') return;
    const timer = window.setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => window.clearInterval(timer);
  }, [gameState]);

  const startLevel = useCallback((lvl: number, resetTotal: boolean) => {
    soundFX.playClick();
    const count = LEVEL_PAIR_COUNTS[lvl] || 4;
    setLevelIdx(lvl);
    setDeck(buildDeck(count));
    setSelected([]);
    setMoves(0);
    setHintsUsed(0);
    setSeconds(0);
    if (resetTotal) setTotalScore(0);
    setGameState('PLAYING');
  }, []);

  const startGame = useCallback(() => {
    startLevel(0, true);
  }, [startLevel]);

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

  const handleFlip = (uid: number) => {
    if (gameState !== 'PLAYING') return;
    if (selected.length >= 2) return;
    const card = deck.find((c) => c.uid === uid);
    if (!card || card.flipped || card.matched) return;

    soundFX.playClick();
    const updated = deck.map((c) => (c.uid === uid ? { ...c, flipped: true } : c));
    setDeck(updated);
    const nextSel = [...selected, uid];
    setSelected(nextSel);

    if (nextSel.length === 2) {
      const nextMoves = moves + 1;
      setMoves(nextMoves);
      const [firstId, secondId] = nextSel;
      const c1 = updated.find((c) => c.uid === firstId)!;
      const c2 = updated.find((c) => c.uid === secondId)!;

      if (c1.pairId === c2.pairId) {
        soundFX.playSuccess();
        const surahCard = c1.kind === 'surah' ? c1 : c2;
        const ayahCard = c1.kind === 'ayah' ? c1 : c2;
        if (!muted) speakArabic(`${surahCard.label}.. ${ayahCard.label}`, 0.9);

        const afterMatch = updated.map((c) =>
          c.uid === firstId || c.uid === secondId ? { ...c, matched: true } : c
        );
        setDeck(afterMatch);
        setSelected([]);

        if (afterMatch.every((c) => c.matched)) {
          const roundScore = Math.max(80, 260 + levelIdx * 60 - nextMoves * 10 - hintsUsed * 25);
          const nextTotal = totalScore + roundScore;
          setTotalScore(nextTotal);

          if (user?.role === 'student') {
            apiFetch('/api/student/games/progress', {
              method: 'POST',
              body: JSON.stringify({
                game_slug: 'quran-memory',
                score: nextTotal,
                stars: nextTotal >= 550 ? 9 : nextTotal >= 320 ? 6 : 4,
                completed_levels: levelIdx + 1,
              }),
            }).catch(() => {});
          }

          setTimeout(() => {
            if (levelIdx + 1 < maxAllowedLevels) {
              setGameState('LEVEL_CLEAR');
            } else {
              setGameState('GAME_OVER');
              if (isGuestSampleOnly) {
                toast(
                  lang === 'ar'
                    ? 'أكملت المستوى التجريبي! سجّل كطالب لفتح المستويات الثلاثة (حتى 8 أزواج).'
                    : 'Sample round complete! Sign in as a student for all 3 levels.',
                  'info'
                );
              }
            }
          }, 420);
        }
      } else {
        soundFX.playError();
        setTimeout(() => {
          setDeck((prev) =>
            prev.map((c) => (c.uid === firstId || c.uid === secondId ? { ...c, flipped: false } : c))
          );
          setSelected([]);
        }, 680);
      }
    }
  };

  const triggerHint = () => {
    const unmatched = deck.filter((c) => !c.matched);
    if (!unmatched.length) return;
    const targetPair = unmatched[0].pairId;
    setHintsUsed((h) => h + 1);
    setDeck((prev) => prev.map((c) => (c.pairId === targetPair ? { ...c, flipped: true } : c)));
    setTimeout(() => {
      setDeck((prev) => prev.map((c) => (c.pairId === targetPair && !c.matched ? { ...c, flipped: false } : c)));
    }, 950);
  };

  const toggleMute = () => {
    const nextMuted = !muted;
    soundFX.muted = nextMuted;
    if (nextMuted) soundFX.stopSpeech();
    setMuted(nextMuted);
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#0F5132] text-[#F8F5EC] flex flex-col select-none">
      {/* Top HUD */}
      <div className="flex items-center justify-between px-4 sm:px-8 py-4 border-b border-white/15 bg-[#0A3A24]">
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
            {lang === 'ar' ? 'ذاكرة السور والآيات' : 'Surah & Ayah Memory'}
          </span>
        </div>

        <div className="flex items-center gap-3 text-xs sm:text-sm font-mono-tabular">
          <span>
            {lang === 'ar' ? 'المستوى' : 'Lvl'} {levelIdx + 1}/{maxAllowedLevels}
          </span>
          <span className="hidden sm:inline-flex items-center gap-1">
            <Clock className="w-3.5 h-3.5" /> {seconds}s
          </span>
          <span>
            {lang === 'ar' ? 'المحاولات:' : 'Moves:'} {moves}
          </span>
          {gameState === 'PLAYING' && (
            <button
              onClick={triggerHint}
              className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 bg-amber-500/20 hover:bg-amber-500/30 text-amber-200 cursor-pointer"
            >
              <Lightbulb className="w-4 h-4" />
              <span>{lang === 'ar' ? 'تلميح' : 'Hint'}</span>
            </button>
          )}
          <button onClick={toggleMute} className="p-2 rounded-lg bg-white/10 hover:bg-white/20 cursor-pointer">
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Playfield */}
      <div className="flex-1 flex items-center justify-center p-4 sm:p-8 overflow-y-auto">
        {gameState === 'TITLE_MENU' && (
          <div className="max-w-lg w-full text-center space-y-6">
            <h1 className="text-3xl sm:text-4xl font-bold">
              {lang === 'ar' ? 'ذاكرة السور والآيات' : 'Surah & Ayah Memory'}
            </h1>
            <p className="text-emerald-100 leading-relaxed">
              {lang === 'ar'
                ? 'طابق اسم كل سورة من قصار السور مع مطلعها الكريم عبر ثلاث مراحل متدرجة (4 ثم 6 ثم 8 أزواج) مع النطق السمعي.'
                : 'Pair each short Surah name with its opening verse across 3 progressive levels (4, 6, and 8 pairs) with audio readout.'}
            </p>
            <button
              onClick={startGame}
              className="inline-flex items-center gap-2 rounded-xl px-8 py-3.5 text-base font-bold bg-[#C98A1E] hover:bg-[#B47A16] text-white cursor-pointer"
            >
              <Play className="w-5 h-5" />
              <span>{lang === 'ar' ? 'ابدأ الجولة' : 'Start Round'}</span>
            </button>
          </div>
        )}

        {gameState === 'PLAYING' && (
          <div className="max-w-4xl w-full grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
            {deck.map((card) => {
              const revealed = card.flipped || card.matched;
              return (
                <button
                  key={card.uid}
                  onClick={() => handleFlip(card.uid)}
                  className={`min-h-[118px] rounded-2xl border-2 p-3 flex flex-col items-center justify-center text-center transition-all duration-150 cursor-pointer ${
                    card.matched
                      ? 'bg-emerald-900/90 border-amber-400 text-amber-200 scale-[0.98]'
                      : revealed
                      ? 'bg-[#FAF8F3] border-amber-500 text-[#0F213E]'
                      : 'bg-[#146C43] hover:bg-[#198754] border-white/25 text-white'
                  }`}
                >
                  {revealed ? (
                    <>
                      <span className="text-[10px] font-bold uppercase tracking-wider text-amber-600 mb-1">
                        {card.kind === 'surah' ? (lang === 'ar' ? 'اسم السورة' : 'Surah') : (lang === 'ar' ? 'الآية الكريمة' : 'Ayah')}
                      </span>
                      <span className="text-sm sm:text-base font-bold leading-snug">{card.label}</span>
                      <span className="text-[11px] opacity-70 mt-1">{card.sub}</span>
                    </>
                  ) : (
                    <span className="text-2xl font-bold text-amber-300">✦</span>
                  )}
                </button>
              );
            })}
          </div>
        )}

        {gameState === 'LEVEL_CLEAR' && (
          <div className="max-w-md w-full rounded-2xl bg-[#0A3A24] border border-white/20 p-8 text-center space-y-5">
            <Star className="w-12 h-12 text-amber-300 mx-auto" />
            <h2 className="text-2xl font-bold">
              {lang === 'ar' ? `أحسنت! أنهيت المستوى ${levelIdx + 1}` : `Level ${levelIdx + 1} Complete!`}
            </h2>
            <p className="text-emerald-100 font-mono-tabular">
              {lang === 'ar'
                ? `إجمالي النقاط: ${totalScore} · الزمن: ${seconds} ث`
                : `Total Score: ${totalScore} · Time: ${seconds}s`}
            </p>
            <button
              onClick={() => startLevel(levelIdx + 1, false)}
              className="w-full rounded-xl px-6 py-3 font-bold bg-[#C98A1E] hover:bg-[#B47A16] text-white cursor-pointer"
            >
              {lang === 'ar' ? 'الانتقال للمستوى التالي' : 'Next Level'}
            </button>
          </div>
        )}

        {gameState === 'GAME_OVER' && (
          <div className="max-w-md w-full rounded-2xl bg-[#0A3A24] border border-white/20 p-8 text-center space-y-5">
            <Star className="w-12 h-12 text-amber-300 mx-auto" />
            <h2 className="text-2xl font-bold">
              {lang === 'ar' ? 'مبارك! طابقت جميع السور والآيات' : 'All Surahs & Ayahs Matched!'}
            </h2>
            <p className="text-emerald-100 font-mono-tabular">
              {lang === 'ar' ? `النتيجة الكلية: ${totalScore} نقطة` : `Final Score: ${totalScore} pts`}
            </p>
            <div className="flex items-center justify-center gap-3">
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
                {lang === 'ar' ? 'خروج' : 'Exit'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
