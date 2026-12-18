import React, { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Play, Film, Search, Maximize2, X, Clock, ArrowLeft, BookOpen } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { apiFetch } from '../../lib/api';
import { queryKeys } from '../../lib/queryClient';
import type { AcademyVideoItem, VideoCategory } from '../../types';
import { Card, PrimaryButton, SecondaryButton } from '../../components/ui/CommonUI';

const PAGE_SIZE = 20;

const VIDEO_CATEGORIES: Array<{
  id: 'all' | VideoCategory;
  label_ar: string;
  label_en: string;
}> = [
  { id: 'all', label_ar: 'جميع الفيديوهات', label_en: 'All Videos' },
  { id: 'educational', label_ar: 'شروحات تعليمية', label_en: 'Educational Lessons' },
  { id: 'awareness', label_ar: 'توعية وإرشاد تربوي', label_en: 'Awareness & Parenting' },
  { id: 'recitation', label_ar: 'تلاوات ونماذج طلاب', label_en: 'Student Recitations' },
  { id: 'activities', label_ar: 'أنشطة وحصص نموذجية', label_en: 'Activities & Demos' },
];

export function getVideoCategoryLabel(cat: VideoCategory, lang: 'ar' | 'en'): string {
  const match = VIDEO_CATEGORIES.find((c) => c.id === cat);
  if (!match) return lang === 'ar' ? 'تعليمي' : 'Educational';
  return lang === 'ar' ? match.label_ar : match.label_en;
}

function VideosSkeletonGrid() {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6" aria-busy="true">
      {Array.from({ length: 6 }).map((_, i) => (
        <div
          key={i}
          className="rounded-2xl border border-[#E5DEC9] dark:border-[#233C63] bg-white dark:bg-[#0F213E] overflow-hidden animate-pulse"
        >
          <div className="aspect-video bg-[#EFEAD8] dark:bg-[#162C4E]" />
          <div className="p-5 space-y-3">
            <div className="h-3 w-24 rounded bg-[#EFEAD8] dark:bg-[#162C4E]" />
            <div className="h-5 w-3/4 rounded bg-[#EFEAD8] dark:bg-[#162C4E]" />
            <div className="h-4 w-full rounded bg-[#EFEAD8] dark:bg-[#162C4E]" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function VideosPage({ onNavigate }: { onNavigate: (path: string) => void }) {
  const { lang, user } = useApp();
  const [selectedCategory, setSelectedCategory] = useState<'all' | VideoCategory>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [page, setPage] = useState(1);
  const [activeInlineId, setActiveInlineId] = useState<string | null>(null);
  const [theaterVideo, setTheaterVideo] = useState<AcademyVideoItem | null>(null);

  const { data, isLoading, error } = useQuery({
    queryKey: queryKeys.publicVideos,
    queryFn: () => apiFetch<{ items: AcademyVideoItem[] }>('/api/public/videos'),
    staleTime: 60 * 1000,
  });

  const allVideos = data?.items || [];

  const filteredVideos = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return allVideos.filter((v) => {
      if (selectedCategory !== 'all' && v.category !== selectedCategory) return false;
      if (!q) return true;
      const hay = `${v.title_ar} ${v.title_en} ${v.description_ar} ${v.description_en}`.toLowerCase();
      return hay.includes(q);
    });
  }, [allVideos, selectedCategory, searchTerm]);

  const totalPages = Math.max(1, Math.ceil(filteredVideos.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pagedVideos = useMemo(
    () => filteredVideos.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE),
    [filteredVideos, safePage]
  );

  const startPlayInline = (videoId: string) => {
    setTheaterVideo(null);
    setActiveInlineId(videoId);
  };

  const openTheaterPlayer = (video: AcademyVideoItem) => {
    setActiveInlineId(null);
    setTheaterVideo(video);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 space-y-8">
      {/* Page Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
        <div className="space-y-2 max-w-3xl">
          <div className="text-xs font-bold text-[#0F766E] dark:text-[#2DD4BF]">
            {lang === 'ar'
              ? 'مشاهدة مباشرة وخفيفة داخل الموقع دون مغادرة المنصة'
              : 'Lightweight inline playback directly inside our academy'}
          </div>
          <h1 className="text-3xl sm:text-4xl font-extrabold text-balance">
            {lang === 'ar' ? 'فيديوهات تعليمية وتوعية' : 'Educational & Awareness Videos'}
          </h1>
          <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed">
            {lang === 'ar'
              ? 'مكتبة مرئية منتقاة تضم شروحات مبسطة، نصائح توعوية وتربوية لأولياء الأمور، ونماذج من حصص وتلاوات طلابنا. تُحمَّل الفيديوهات عند الضغط عليها فقط لضمان أسرع تصفح ممكن.'
              : 'A curated video library featuring simplified lessons, parenting guidance, student recitations, and class highlights. Players load only on click to keep the site ultra-fast.'}
          </p>
        </div>

        <div className="relative w-full lg:w-72 shrink-0">
          <Search className="w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3.5 pointer-events-none" />
          <input
            type="search"
            value={searchTerm}
            onChange={(e) => {
              setSearchTerm(e.target.value);
              setPage(1);
            }}
            placeholder={lang === 'ar' ? 'ابحث في عنوان الفيديو...' : 'Search video titles...'}
            className="w-full rounded-xl border border-[#D6CDB4] dark:border-[#294A7D] bg-white dark:bg-[#0F213E] ps-10 pe-3.5 py-2.5 text-sm focus:outline-none focus:border-[#C98A1E]"
          />
        </div>
      </div>

      {/* Category Filter Buttons */}
      <div className="flex flex-wrap items-center gap-2 p-1.5 rounded-2xl bg-[#F2EFE6] dark:bg-[#0D1C36] border border-[#E5DEC9] dark:border-[#233C63]">
        {VIDEO_CATEGORIES.map((cat) => {
          const active = selectedCategory === cat.id;
          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => {
                setSelectedCategory(cat.id);
                setPage(1);
              }}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                active
                  ? 'bg-[#0F213E] text-white dark:bg-[#C98A1E]'
                  : 'text-slate-700 dark:text-slate-300 hover:bg-white/70 dark:hover:bg-[#162C4E]'
              }`}
            >
              {lang === 'ar' ? cat.label_ar : cat.label_en}
            </button>
          );
        })}
      </div>

      {/* Inline Theater Stage (Optional Enlarged Player Inside Site) */}
      {theaterVideo && (
        <Card className="p-4 sm:p-6 space-y-4 border-[#C98A1E]">
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-1">
              <div className="text-xs font-bold text-[#0F766E] dark:text-[#2DD4BF]">
                {getVideoCategoryLabel(theaterVideo.category, lang)}
                {theaterVideo.duration_label ? ` · ${theaterVideo.duration_label}` : ''}
              </div>
              <h2 className="text-xl font-extrabold">
                {lang === 'ar' ? theaterVideo.title_ar : theaterVideo.title_en || theaterVideo.title_ar}
              </h2>
            </div>
            <button
              type="button"
              onClick={() => setTheaterVideo(null)}
              aria-label={lang === 'ar' ? 'إغلاق المشغل الموسّع' : 'Close theater view'}
              className="inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-bold bg-[#F2EFE6] dark:bg-[#162C4E] hover:bg-[#E5DEC9] dark:hover:bg-[#1E3A66] cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
              <span>{lang === 'ar' ? 'إغلاق المشغل' : 'Close Player'}</span>
            </button>
          </div>
          <div className="aspect-video w-full rounded-xl overflow-hidden bg-black">
            <iframe
              src={`https://www.youtube-nocookie.com/embed/${theaterVideo.youtube_id}?autoplay=1&rel=0&modestbranding=1`}
              title={lang === 'ar' ? theaterVideo.title_ar : theaterVideo.title_en || theaterVideo.title_ar}
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
              allowFullScreen
              className="w-full h-full border-0"
            />
          </div>
          {(theaterVideo.description_ar || theaterVideo.description_en) && (
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              {lang === 'ar'
                ? theaterVideo.description_ar
                : theaterVideo.description_en || theaterVideo.description_ar}
            </p>
          )}
        </Card>
      )}

      {/* Video Grid */}
      {isLoading ? (
        <VideosSkeletonGrid />
      ) : error ? (
        <Card className="p-8 text-center space-y-3">
          <p className="text-sm text-red-600 dark:text-red-400">
            {lang === 'ar'
              ? 'تعذر تحميل مكتبة الفيديوهات حالياً، يرجى المحاولة لاحقاً.'
              : 'Unable to load the video library right now. Please try again shortly.'}
          </p>
        </Card>
      ) : pagedVideos.length === 0 ? (
        <Card className="p-10 text-center space-y-4">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-[#F2EFE6] dark:bg-[#13284A] border border-[#E5DEC9] dark:border-[#233C63] flex items-center justify-center text-[#C98A1E]">
            <Film className="w-7 h-7" />
          </div>
          <div className="space-y-1.5 max-w-md mx-auto">
            <h2 className="text-lg font-extrabold">
              {allVideos.length === 0
                ? lang === 'ar'
                  ? 'سيتم نشر الفيديوهات التعليمية والتوعوية قريباً'
                  : 'Educational & Awareness Videos Coming Soon'
                : lang === 'ar'
                ? 'لا توجد فيديوهات مطابقة لبحثك'
                : 'No videos match your filter'}
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 leading-relaxed">
              {allVideos.length === 0
                ? lang === 'ar'
                  ? 'تعمل إدارة الأكاديمية على رفع وتنظيم الشروحات المرئية والنصائح التربوية لتشاهدها مباشرة من هنا دون مغادرة الموقع.'
                  : 'Our academy team is adding curated educational videos and parenting tips for direct in-site playback.'
                : lang === 'ar'
                ? 'جرّب تغيير التصنيف أو مسح كلمة البحث لعرض جميع الفيديوهات المتاحة.'
                : 'Try selecting another category or clearing your search query.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
            {user?.role === 'admin' && (
              <PrimaryButton onClick={() => onNavigate('/dashboard/videos')}>
                <Film className="w-4 h-4" />
                <span>{lang === 'ar' ? 'إضافة فيديوهات من الإدارة' : 'Manage Videos in Admin'}</span>
              </PrimaryButton>
            )}
            <SecondaryButton onClick={() => onNavigate('/courses')}>
              <BookOpen className="w-4 h-4" />
              <span>{lang === 'ar' ? 'تصفح الدورات المتاحة' : 'Explore Courses'}</span>
            </SecondaryButton>
          </div>
        </Card>
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {pagedVideos.map((video) => {
              const isPlayingHere = activeInlineId === video.id;
              const title = lang === 'ar' ? video.title_ar : video.title_en || video.title_ar;
              const desc =
                lang === 'ar' ? video.description_ar : video.description_en || video.description_ar;
              const thumbUrl = `https://i.ytimg.com/vi/${video.youtube_id}/hqdefault.jpg`;

              return (
                <Card key={video.id} className="overflow-hidden flex flex-col">
                  {/* Click-to-Load Player / Thumbnail Slot */}
                  <div className="relative aspect-video w-full bg-[#091529] overflow-hidden">
                    {isPlayingHere ? (
                      <iframe
                        src={`https://www.youtube-nocookie.com/embed/${video.youtube_id}?autoplay=1&rel=0&modestbranding=1`}
                        title={title}
                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                        allowFullScreen
                        className="w-full h-full border-0"
                      />
                    ) : (
                      <button
                        type="button"
                        onClick={() => startPlayInline(video.id)}
                        aria-label={`${lang === 'ar' ? 'تشغيل الفيديو:' : 'Play video:'} ${title}`}
                        className="group relative w-full h-full block text-start cursor-pointer"
                      >
                        <img
                          src={thumbUrl}
                          alt={title}
                          loading="lazy"
                          decoding="async"
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/25 to-transparent flex items-center justify-center">
                          <span className="w-14 h-14 rounded-full bg-[#C98A1E] group-hover:bg-[#B47A16] text-white flex items-center justify-center shadow-lg transition-transform duration-200 group-hover:scale-105">
                            <Play className="w-6 h-6 fill-current ms-0.5" />
                          </span>
                        </div>
                        <div className="absolute bottom-2.5 inset-x-3 flex items-center justify-between text-[11px] font-bold text-white/95">
                          <span>{lang === 'ar' ? 'اضغط للتشغيل داخل الموقع' : 'Click to watch here'}</span>
                          {video.duration_label && (
                            <span className="inline-flex items-center gap-1 bg-black/70 px-2 py-0.5 rounded font-mono-tabular">
                              <Clock className="w-3 h-3" />
                              {video.duration_label}
                            </span>
                          )}
                        </div>
                      </button>
                    )}
                  </div>

                  {/* Card Body */}
                  <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                    <div className="space-y-2">
                      <div className="flex items-center gap-2 text-xs font-semibold text-[#0F766E] dark:text-[#2DD4BF]">
                        <span>{getVideoCategoryLabel(video.category, lang)}</span>
                        {video.duration_label && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono-tabular text-slate-500 dark:text-slate-400">
                              {video.duration_label}
                            </span>
                          </>
                        )}
                      </div>
                      <h2 className="text-base font-extrabold leading-snug line-clamp-2">{title}</h2>
                      {desc && (
                        <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed line-clamp-3">
                          {desc}
                        </p>
                      )}
                    </div>

                    <div className="pt-2 border-t border-[#E5DEC9] dark:border-[#233C63] flex items-center justify-between gap-2">
                      {isPlayingHere ? (
                        <button
                          type="button"
                          onClick={() => setActiveInlineId(null)}
                          className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 dark:text-slate-300 hover:text-[#C98A1E] cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                          <span>{lang === 'ar' ? 'إيقاف المشغل' : 'Stop Video'}</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => startPlayInline(video.id)}
                          className="inline-flex items-center gap-1.5 text-xs font-bold text-[#C98A1E] hover:underline cursor-pointer"
                        >
                          <Play className="w-3.5 h-3.5 fill-current" />
                          <span>{lang === 'ar' ? 'تشغيل الفيديو الآن' : 'Watch Inside Site'}</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => openTheaterPlayer(video)}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 dark:text-slate-400 hover:text-[#0F213E] dark:hover:text-white cursor-pointer"
                      >
                        <Maximize2 className="w-3.5 h-3.5" />
                        <span>{lang === 'ar' ? 'عرض موسّع' : 'Theater View'}</span>
                      </button>
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>

          {/* 20-Item Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-between pt-2">
              <div className="text-xs text-slate-500 font-mono-tabular">
                {lang === 'ar'
                  ? `الصفحة ${safePage} من ${totalPages} (${filteredVideos.length} فيديو)`
                  : `Page ${safePage} of ${totalPages} (${filteredVideos.length} videos)`}
              </div>
              <div className="flex items-center gap-2">
                <SecondaryButton
                  type="button"
                  disabled={safePage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="text-xs"
                >
                  {lang === 'ar' ? 'السابق' : 'Previous'}
                </SecondaryButton>
                <SecondaryButton
                  type="button"
                  disabled={safePage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="text-xs"
                >
                  {lang === 'ar' ? 'التالي' : 'Next'}
                </SecondaryButton>
              </div>
            </div>
          )}
        </>
      )}

      {/* Subtle Bottom CTA */}
      <Card className="p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <h3 className="font-extrabold text-base">
            {lang === 'ar' ? 'هل أعجبك أسلوب الشرح؟' : 'Want Your Child to Join Live Sessions?'}
          </h3>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300">
            {lang === 'ar'
              ? 'احجز حصة تجريبية مجانية أو ابدأ باختبار تحديد المستوى لتحديد الحلقة الأنسب.'
              : 'Book a free trial session or complete our 2-minute placement assessment.'}
          </p>
        </div>
        <div className="flex flex-wrap gap-2 shrink-0">
          <PrimaryButton onClick={() => onNavigate('/apply')} className="text-xs">
            <span>{lang === 'ar' ? 'قدّم الآن' : 'Apply Now'}</span>
            <ArrowLeft className="w-3.5 h-3.5 rtl:rotate-0 ltr:rotate-180" />
          </PrimaryButton>
          <SecondaryButton onClick={() => onNavigate('/placement')} className="text-xs">
            {lang === 'ar' ? 'اختبار المستوى' : 'Placement Test'}
          </SecondaryButton>
        </div>
      </Card>
    </div>
  );
}
