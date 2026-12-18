import React, { useRef } from 'react';
import { motion, useScroll, useTransform } from 'motion/react';
import {
  ArrowLeft,
  BookOpen,
  Gamepad2,
  Award,
  Compass,
  CheckCircle2,
  Sun,
  Moon,
  Heart,
  Sparkles,
  MessageSquare,
  GraduationCap,
  Trophy,
  Phone,
  Film,
} from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { dict } from '../../i18n/translations';
import type { PublicOverview } from '../../types';
import { Card, PrimaryButton, SecondaryButton, ResilientImage } from '../../components/ui/CommonUI';
import { FadeUp, AnimatedCounter } from '../../components/ui/MotionPrimitives';

const nightHeroImg = '/assets/images/hero_noor_night.webp';
const CLIENT_BANNER_IMG = '/assets/images/academy_banner.webp';
const CLIENT_CLASSROOM_IMG = '/assets/images/virtual_classroom.webp';
const CLIENT_LOGO_IMG = '/assets/images/academy_logo.webp';

const WHY_US_POINTS = [
  {
    ar: 'معلمون ومعلمات متخصصون في مختلف المجالات.',
    en: 'Specialized male and female educators across all subjects.',
  },
  {
    ar: 'تعليم أونلاين من أي مكان.',
    en: 'Flexible online learning from anywhere in the world.',
  },
  {
    ar: 'برامج تناسب جميع الأعمار والمراحل.',
    en: 'Programs tailored for all ages and academic stages.',
  },
  {
    ar: 'مناهج عربية ودولية متنوعة.',
    en: 'Diverse Arabic, Quranic, and international curricula.',
  },
  {
    ar: 'خطط تعليمية تناسب مستوى كل طالب.',
    en: 'Individualized learning plans matched to each student’s level.',
  },
  {
    ar: 'متابعة مستمرة وتقييم دوري.',
    en: 'Continuous follow-up and periodic progress evaluations.',
  },
  {
    ar: 'حصص تفاعلية تجمع بين المتعة والاستفادة.',
    en: 'Interactive live sessions combining enjoyment and real mastery.',
  },
];

export function HomePage({
  overview,
  onNavigate,
}: {
  overview: PublicOverview | null;
  onNavigate: (path: string) => void;
  onLaunchGame?: (slug: string) => void;
}) {
  const { lang, theme, toggleTheme } = useApp();
  const t = dict[lang];
  const heroRef = useRef<HTMLElement | null>(null);

  const { scrollYProgress } = useScroll({
    target: heroRef,
    offset: ['start start', 'end start'],
  });
  const scrollBlend = useTransform(scrollYProgress, [0, 0.7], [0, 0.45]);
  const parallaxY = useTransform(scrollYProgress, [0, 1], [0, 24]);

  const statsConfig = overview?.statsConfig ?? {
    show_strip: true,
    show_students: true,
    show_teachers: false,
    show_courses: true,
    show_lessons: true,
  };

  const statCandidates = [
    {
      key: 'students',
      visible: statsConfig.show_students,
      val: overview?.stats.students ?? 0,
      label: t.statsStudents,
      suffix: (overview?.stats.students ?? 0) > 0 ? '+' : '',
    },
    {
      key: 'teachers',
      visible: statsConfig.show_teachers,
      val: overview?.stats.teachers ?? 0,
      label: t.statsTeachers,
      suffix: '',
    },
    {
      key: 'courses',
      visible: statsConfig.show_courses,
      val: overview?.stats.courses ?? 0,
      label: t.statsCourses,
      suffix: '',
    },
    {
      key: 'lessons',
      visible: statsConfig.show_lessons,
      val: overview?.stats.lessons ?? 0,
      label: t.statsLessons,
      suffix: (overview?.stats.lessons ?? 0) > 0 ? '+' : '',
    },
  ];
  const visibleStats = statCandidates.filter((item) => item.visible);

  const statsGridClass =
    visibleStats.length === 1
      ? 'grid-cols-1 max-w-xs mx-auto text-center'
      : visibleStats.length === 2
      ? 'grid-cols-2 max-w-xl mx-auto text-center'
      : visibleStats.length === 3
      ? 'grid-cols-3 text-center md:text-start'
      : 'grid-cols-2 md:grid-cols-4 text-center md:text-start';

  const directoryCards = [
    {
      path: '/courses',
      icon: BookOpen,
      title_ar: 'الدورات والمسارات',
      title_en: 'Courses & Circles',
      desc_ar: 'القرآن الكريم، نور البيان، اللغات، المناهج الدولية، والحساب الذهني.',
      desc_en: 'Quran, Noor Al-Bayan, languages, international tracks, and mental math.',
    },
    {
      path: '/teachers',
      icon: GraduationCap,
      title_ar: 'هيئة التدريس',
      title_en: 'Specialized Teachers',
      desc_ar: 'تعرّف على معلمي ومعلمات الأكاديمية واحجز حصة تجريبية مجانية.',
      desc_en: 'Meet our qualified educators and request a free trial session.',
    },
    {
      path: '/honor-roll',
      icon: Trophy,
      title_ar: 'لوحة الشرف والأوائل',
      title_en: 'Honor Roll',
      desc_ar: 'تكريم الطلاب المتميزين وأوائل المسارات ونجوم كل شهر.',
      desc_en: 'Celebrating top achievers and monthly student stars.',
    },
    {
      path: '/videos',
      icon: Film,
      title_ar: 'فيديوهات تعليمية وتوعية',
      title_en: 'Educational & Awareness Videos',
      desc_ar: 'شروحات تعليمية ونصائح توعوية وتلاوات تُعرض مباشرة داخل الموقع.',
      desc_en: 'Curated lessons, parenting tips, and recitations playing right here.',
    },
    {
      path: '/games',
      icon: Gamepad2,
      title_ar: 'الألعاب التعليمية',
      title_en: 'Learning Games',
      desc_ar: 'ألعاب تفاعلية للحروف، قصار السور، الحساب الذهني، والإنجليزية.',
      desc_en: 'Interactive games for letters, Surahs, mental math, and vocabulary.',
    },
    {
      path: '/community',
      icon: MessageSquare,
      title_ar: 'آراء الأعضاء والتقييمات',
      title_en: 'Reviews & Ratings',
      desc_ar: 'تقييمات النجوم الخمسة الفعلية واستطلاع الرأي ومقترحات التطوير.',
      desc_en: '5-star community ratings, satisfaction poll, and feature ideas.',
    },
    {
      path: '/parents',
      icon: Heart,
      title_ar: 'قسم أولياء الأمور',
      title_en: 'Parents Corner',
      desc_ar: 'شراكة تربوية لمتابعة الأبناء ونصائح المذاكرة والحفظ الهادئ.',
      desc_en: 'Parent guidance, weekly updates, and calm study habits.',
    },
    {
      path: '/placement',
      icon: Compass,
      title_ar: 'اختبار تحديد المستوى',
      title_en: 'Placement Check',
      desc_ar: 'تقييم مجاني في دقيقتين يرشح المسار الأنسب لعمر الطالب.',
      desc_en: 'A quick 2-minute check to find your child’s best starting level.',
    },
    {
      path: '/contact',
      icon: Phone,
      title_ar: 'تواصل معنا',
      title_en: 'Contact & Support',
      desc_ar: 'تواصل مباشر مع فريق الإشراف عبر واتساب والبريد الرسمي.',
      desc_en: 'Direct academic support via WhatsApp and official academy channels.',
    },
  ];

  return (
    <div>
      {/* 1. HERO SECTION */}
      <section ref={heroRef} className="relative overflow-hidden border-b border-[#E5DEC9] dark:border-[#233C63]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 lg:py-16 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center space-y-6">
            <div className="flex flex-wrap items-center gap-3 text-xs font-bold text-[#0F766E] dark:text-[#2DD4BF]">
              <span>{lang === 'ar' ? 'معاً.. نتعلم ونبني المستقبل' : 'Together.. We Learn & Build the Future'}</span>
              <span aria-hidden="true">·</span>
              <button
                onClick={toggleTheme}
                className="inline-flex items-center gap-1 underline underline-offset-4 hover:text-[#C98A1E] cursor-pointer"
              >
                {theme === 'day' ? <Moon className="w-3.5 h-3.5" /> : <Sun className="w-3.5 h-3.5" />}
                <span>{theme === 'day' ? t.themeNight : t.themeDay}</span>
              </button>
            </div>

            <h1 className="text-[clamp(2rem,3.6vw,3.3rem)] font-extrabold leading-[1.2] tracking-tight text-balance">
              {t.heroTitle}
            </h1>

            <p className="text-base sm:text-lg text-slate-600 dark:text-slate-300 leading-relaxed max-w-xl">
              {t.heroSubtitle}
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <PrimaryButton onClick={() => onNavigate('/apply')}>
                <span>{t.ctaApply}</span>
                <ArrowLeft className="w-4 h-4 rtl:rotate-0 ltr:rotate-180" />
              </PrimaryButton>
              <SecondaryButton onClick={() => onNavigate('/placement')}>
                <Compass className="w-4 h-4 text-[#0F766E] dark:text-[#2DD4BF]" />
                <span>{t.ctaPlacement}</span>
              </SecondaryButton>
            </div>
          </div>

          <div className="lg:col-span-6 relative min-h-[300px] sm:min-h-[380px] rounded-2xl overflow-hidden border border-[#E5DEC9] dark:border-[#233C63] bg-white dark:bg-[#0F213E]">
            <motion.div style={{ y: parallaxY }} className="absolute inset-0">
              <ResilientImage
                src={CLIENT_CLASSROOM_IMG}
                alt={lang === 'ar' ? 'فصل تعليمي تفاعلي أونلاين في أكاديمية نور وبيان' : 'Interactive Virtual Learning Classroom at Noor & Bayan'}
                priority={theme === 'day'}
                className={`w-full h-full object-cover transition-opacity duration-500 ${
                  theme === 'day' ? 'opacity-100' : 'opacity-0'
                }`}
                fallbackTitle="Noor & Bayan Academy"
              />
              <ResilientImage
                src={nightHeroImg}
                alt={lang === 'ar' ? 'مشهد ليلي هادئ لأكاديمية نور وبيان' : 'Nighttime library illustration'}
                priority={theme === 'night'}
                className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-500 ${
                  theme === 'night' ? 'opacity-100' : 'opacity-0'
                }`}
                fallbackTitle="Noor & Bayan Night"
              />
              {theme === 'day' && (
                <motion.img
                  src={nightHeroImg}
                  alt=""
                  aria-hidden="true"
                  loading="lazy"
                  decoding="async"
                  style={{ opacity: scrollBlend }}
                  className="absolute inset-0 w-full h-full object-cover pointer-events-none"
                />
              )}
            </motion.div>
          </div>
        </div>
      </section>

      {/* 2. CONDITIONAL ADMIN-CONTROLLED STATS STRIP */}
      {statsConfig.show_strip !== false && visibleStats.length > 0 && (
        <section className="border-b border-[#E5DEC9] dark:border-[#233C63] bg-white dark:bg-[#0F213E]">
          <div className={`max-w-7xl mx-auto px-4 sm:px-6 py-8 grid gap-4 sm:gap-6 ${statsGridClass}`}>
            {visibleStats.map((stat) => (
              <div key={stat.key} className="space-y-1">
                <div className="text-3xl sm:text-4xl font-extrabold text-[#0F213E] dark:text-[#F8F5EC]">
                  <AnimatedCounter value={stat.val} suffix={stat.suffix} />
                </div>
                <div className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 font-medium">{stat.label}</div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* 3. WHO ARE WE & ACADEMY VISION */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-14">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
          <div className="lg:col-span-6 space-y-5">
            <div className="flex items-center gap-3">
              <img
                src={CLIENT_LOGO_IMG}
                alt={t.brandFull}
                referrerPolicy="no-referrer"
                loading="lazy"
                decoding="async"
                className="w-12 h-12 rounded-xl bg-white p-1 object-contain border border-[#E5DEC9] dark:border-[#233C63]"
              />
              <h2 className="text-2xl sm:text-3xl font-extrabold">
                {lang === 'ar' ? 'رؤيتنا ومنهجيتنا في الأكاديمية' : 'Our Vision & Educational Approach'}
              </h2>
            </div>

            <div className="space-y-3 text-sm sm:text-base text-slate-700 dark:text-slate-200 leading-relaxed">
              <p>
                {lang === 'ar'
                  ? 'أكاديمية نور وبيان هي منصة تعليمية إلكترونية متكاملة، تهدف إلى تقديم تعليم متميز يجمع بين الأصالة والحداثة في بيئة تربوية هادئة.'
                  : 'Noor & Bayan Academy is a comprehensive online educational platform dedicated to delivering distinguished education blending authenticity with modern pedagogy.'}
              </p>
              <p>
                {lang === 'ar'
                  ? 'نؤمن بأن كل طالب يمتلك قدرات خاصة تستحق الرعاية والتطوير، لذلك نوفر برامج تعليمية متنوعة تناسب مختلف الأعمار والمراحل والمناهج الدراسية.'
                  : 'We believe every student holds unique potential worthy of personal care, offering diverse programs tailored to every age, stage, and curriculum.'}
              </p>
              <p className="font-semibold text-[#0F766E] dark:text-[#2DD4BF]">
                {lang === 'ar'
                  ? 'نسعى إلى بناء جيل واعٍ، مبدع، متقن للقرآن والعربية واللغات، وقادر على تحقيق طموحاته.'
                  : 'We strive to raise a conscious, creative generation proficient in Quran, Arabic, and world languages.'}
              </p>
            </div>

            <div className="pt-2 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {WHY_US_POINTS.map((pt, idx) => (
                <div key={idx} className="flex items-start gap-2 text-xs sm:text-sm text-[#0F213E] dark:text-[#F8F5EC]">
                  <CheckCircle2 className="w-4 h-4 text-[#0F766E] dark:text-[#2DD4BF] shrink-0 mt-0.5" />
                  <span>{lang === 'ar' ? pt.ar : pt.en}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-6 space-y-4">
            <div className="rounded-2xl overflow-hidden border border-[#E5DEC9] dark:border-[#233C63] aspect-[3/2] bg-[#FAF8F3] dark:bg-[#0F213E]">
              <ResilientImage
                src={CLIENT_BANNER_IMG}
                alt={lang === 'ar' ? 'أكاديمية نور وبيان — معاً نتعلم ونبني المستقبل' : 'Noor & Bayan Academy — Together We Learn & Build the Future'}
                className="w-full h-full object-cover"
                fallbackTitle="Noor & Bayan Academy"
              />
            </div>
            <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 px-1">
              <span>{lang === 'ar' ? 'معاً.. نتعلّم ونبني المستقبل بإشراف معلمين ومعلمات متخصصين' : 'Together we learn and build the future with specialized educators'}</span>
              <button onClick={() => onNavigate('/apply')} className="font-bold text-[#C98A1E] hover:underline cursor-pointer">
                {t.ctaApply}
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* 4. COMPACT DIRECTORY CARDS TO DEDICATED SUBPAGES */}
      <section className="bg-[#F2EFE6] dark:bg-[#0D1C36] border-y border-[#E5DEC9] dark:border-[#233C63] py-14">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-8">
          <div className="text-center space-y-2 max-w-2xl mx-auto">
            <div className="text-xs font-bold text-[#0F766E] dark:text-[#2DD4BF]">
              {lang === 'ar' ? 'تصفح أقسام المنصة بسهولة' : 'Explore Every Section'}
            </div>
            <h2 className="text-2xl sm:text-3xl font-extrabold">
              {lang === 'ar' ? 'استكشف أقسام أكاديمية نور وبيان' : 'Explore Noor & Bayan Academy'}
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300">
              {lang === 'ar'
                ? 'اختر القسم الذي يناسب احتياجك للانتقال مباشرة إلى التفاصيل الكاملة.'
                : 'Select any section below to jump straight to full details.'}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {directoryCards.map((item, idx) => {
              const Icon = item.icon;
              return (
                <FadeUp key={item.path} delay={idx * 0.03}>
                  <button
                    type="button"
                    onClick={() => onNavigate(item.path)}
                    className="w-full h-full text-start rounded-2xl p-5 bg-white dark:bg-[#0F213E] border border-[#E5DEC9] dark:border-[#233C63] hover:border-[#C98A1E] dark:hover:border-[#C98A1E] transition-colors flex flex-col justify-between gap-4 cursor-pointer group"
                  >
                    <div className="space-y-2.5">
                      <div className="w-10 h-10 rounded-xl bg-[#FAF8F3] dark:bg-[#13284A] border border-[#E5DEC9] dark:border-[#233C63] flex items-center justify-center text-[#0F766E] dark:text-[#2DD4BF] group-hover:text-[#C98A1E] transition-colors">
                        <Icon className="w-5 h-5" />
                      </div>
                      <h3 className="text-base font-extrabold">
                        {lang === 'ar' ? item.title_ar : item.title_en}
                      </h3>
                      <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                        {lang === 'ar' ? item.desc_ar : item.desc_en}
                      </p>
                    </div>
                    <div className="inline-flex items-center gap-1 text-xs font-bold text-[#C98A1E]">
                      <span>{lang === 'ar' ? 'فتح القسم' : 'Open Section'}</span>
                      <ArrowLeft className="w-3.5 h-3.5 rtl:rotate-0 ltr:rotate-180 group-hover:-translate-x-0.5 ltr:group-hover:translate-x-0.5 transition-transform" />
                    </div>
                  </button>
                </FadeUp>
              );
            })}
          </div>
        </div>
      </section>

      {/* 5. CLOSING STATEMENT & FINAL CTA */}
      <section className="max-w-5xl mx-auto px-4 sm:px-6 pt-12 pb-6">
        <Card className="p-8 sm:p-10 bg-[#0F213E] text-[#F8F5EC] flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="space-y-2.5 max-w-xl">
            <div className="inline-flex items-center gap-2 text-xs font-bold text-amber-300">
              <Sparkles className="w-4 h-4" />
              <span>{t.brandFull}</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-amber-300">
              {lang === 'ar' ? 'نور وبيان — لأن مستقبل أبنائنا يستحق الأفضل' : 'Noor & Bayan — Because Our Children’s Future Deserves the Best'}
            </h2>
            <p className="text-sm sm:text-base text-slate-200">
              {lang === 'ar'
                ? 'نعلّم بشغف.. نطوّر بتميز.. ونبني مستقبلاً مشرقاً.'
                : 'We teach with passion.. We nurture with excellence.. And we build a bright future.'}
            </p>
            <div className="flex flex-wrap items-center gap-4 pt-1 text-xs text-teal-300 font-semibold">
              <span className="inline-flex items-center gap-1"><CheckCircle2 className="w-3.5 h-3.5" /> {lang === 'ar' ? 'حصص تجريبية مجانية' : 'Free Trial Sessions'}</span>
              <span className="inline-flex items-center gap-1"><Award className="w-3.5 h-3.5" /> {lang === 'ar' ? 'شهادات موثقة برقم تحقق' : 'Verified Certificates'}</span>
              <span className="inline-flex items-center gap-1"><BookOpen className="w-3.5 h-3.5" /> {lang === 'ar' ? 'تقارير أسبوعية للأهل' : 'Weekly Parent Reports'}</span>
            </div>
          </div>
          <div className="flex flex-wrap gap-3 shrink-0">
            <PrimaryButton onClick={() => onNavigate('/apply')}>{t.ctaApply}</PrimaryButton>
            <SecondaryButton onClick={() => onNavigate('/verify')}>{t.verifyCert}</SecondaryButton>
          </div>
        </Card>
      </section>
    </div>
  );
}
