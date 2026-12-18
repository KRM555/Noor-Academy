import React, { Suspense, lazy, useEffect, useState, useCallback, useRef } from 'react';
import {
  Home,
  BookOpen,
  Calendar,
  FileCheck,
  Award,
  Gamepad2,
  Megaphone,
  User,
  Users,
  ClipboardList,
  UserPlus,
  Settings,
  GraduationCap,
} from 'lucide-react';
import { QueryClientProvider, useQuery } from '@tanstack/react-query';
import { AppProvider, useApp } from './contexts/AppContext';
import { apiFetch } from './lib/api';
import { queryClient, queryKeys } from './lib/queryClient';
import { OFFICIAL_SITE_URL } from './lib/siteConfig';
import type { PublicOverview } from './types';
import { PublicLayout } from './components/public/PublicLayout';
import { HomePage } from './pages/public/HomePage';
import { DashboardShell, type NavTab } from './components/dashboard/DashboardShell';

const CommunityPage = lazy(() =>
  import('./pages/public/CommunityPage').then((m) => ({ default: m.CommunityPage }))
);
const VideosPage = lazy(() =>
  import('./pages/public/VideosPage').then((m) => ({ default: m.VideosPage }))
);
const PlacementTestPage = lazy(() =>
  import('./pages/public/PlacementTestPage').then((m) => ({ default: m.PlacementTestPage }))
);
const AdmissionPage = lazy(() =>
  import('./pages/public/AdmissionPage').then((m) => ({ default: m.AdmissionPage }))
);
const CoursesPage = lazy(() =>
  import('./pages/public/PublicSubpages').then((m) => ({ default: m.CoursesPage }))
);
const CourseDetailPage = lazy(() =>
  import('./pages/public/PublicSubpages').then((m) => ({ default: m.CourseDetailPage }))
);
const TeachersPage = lazy(() =>
  import('./pages/public/PublicSubpages').then((m) => ({ default: m.TeachersPage }))
);
const TeacherDetailPage = lazy(() =>
  import('./pages/public/PublicSubpages').then((m) => ({ default: m.TeacherDetailPage }))
);
const LevelsPage = lazy(() =>
  import('./pages/public/PublicSubpages').then((m) => ({ default: m.LevelsPage }))
);
const VerifyCertificatePage = lazy(() =>
  import('./pages/public/PublicSubpages').then((m) => ({ default: m.VerifyCertificatePage }))
);
const GamesHubPage = lazy(() =>
  import('./pages/public/PublicSubpages').then((m) => ({ default: m.GamesHubPage }))
);
const HonorRollPage = lazy(() =>
  import('./pages/public/PublicSubpages').then((m) => ({ default: m.HonorRollPage }))
);
const InfoStaticPage = lazy(() =>
  import('./pages/public/PublicSubpages').then((m) => ({ default: m.InfoStaticPage }))
);
const LoginPage = lazy(() =>
  import('./pages/auth/LoginPage').then((m) => ({ default: m.LoginPage }))
);
import { LoadingState } from './components/ui/CommonUI';
import { ErrorBoundary } from './components/ui/ErrorBoundary';

const StudentDashboard = lazy(() =>
  import('./pages/dashboard/StudentDashboard').then((m) => ({ default: m.StudentDashboard }))
);
const AdminDashboard = lazy(() =>
  import('./pages/dashboard/AdminDashboard').then((m) => ({ default: m.AdminDashboard }))
);
const NoorLettersGame = lazy(() =>
  import('./components/games/NoorLettersGame').then((m) => ({ default: m.NoorLettersGame }))
);
const QuranMemoryGame = lazy(() =>
  import('./components/games/QuranMemoryGame').then((m) => ({ default: m.QuranMemoryGame }))
);
const Noor3DExplorer = lazy(() =>
  import('./components/games/Noor3DExplorer').then((m) => ({ default: m.Noor3DExplorer }))
);
const MentalMathGame = lazy(() =>
  import('./components/games/MentalMathGame').then((m) => ({ default: m.MentalMathGame }))
);
const WordBuilderGame = lazy(() =>
  import('./components/games/WordBuilderGame').then((m) => ({ default: m.WordBuilderGame }))
);
const EnglishVocabGame = lazy(() =>
  import('./components/games/EnglishVocabGame').then((m) => ({ default: m.EnglishVocabGame }))
);
import { OfflineIndicator } from './components/ui/PWAComponents';
import { useSupabaseRealtime } from './hooks/useSupabaseRealtime';

const ALL_DASHBOARD_TABS: NavTab[] = [
  // Unified Student & Guardian Portal Tabs (No Billing/Payments)
  { id: 'home', label_ar: 'الرئيسية', label_en: 'Home', icon: Home, allowedRoles: ['student', 'guardian'] },
  { id: 'lessons', label_ar: 'الدروس واللينكات', label_en: 'Lessons & Links', icon: BookOpen, allowedRoles: ['student', 'guardian'] },
  { id: 'schedule', label_ar: 'الجدول', label_en: 'Schedule', icon: Calendar, allowedRoles: ['student', 'guardian'] },
  { id: 'exams', label_ar: 'الامتحانات', label_en: 'Exams', icon: FileCheck, allowedRoles: ['student', 'guardian'] },
  { id: 'recitations', label_ar: 'التسميع والتقييم', label_en: 'Recitations & Reviews', icon: ClipboardList, allowedRoles: ['student', 'guardian'] },
  { id: 'games', label_ar: 'الألعاب', label_en: 'Games', icon: Gamepad2, allowedRoles: ['student', 'guardian'] },
  { id: 'certificates', label_ar: 'الشهادات', label_en: 'Certificates', icon: Award, allowedRoles: ['student', 'guardian'] },
  { id: 'announcements', label_ar: 'الإعلانات', label_en: 'Announcements', icon: Megaphone, allowedRoles: ['student', 'guardian'] },
  { id: 'profile', label_ar: 'الملف الشخصي والصور', label_en: 'Profile & Photos', icon: User, allowedRoles: ['student', 'guardian'] },
];

const ADMIN_CONSOLIDATED_TABS: NavTab[] = [
  { id: 'overview', label_ar: 'نظرة عامة ودليل الإدارة', label_en: 'Overview & Guide', icon: Home, allowedRoles: ['admin'] },
  { id: 'admissions', label_ar: 'طلبات التقديم', label_en: 'Admissions', icon: UserPlus, allowedRoles: ['admin'] },
  { id: 'students', label_ar: 'الطلاب ولوحة الشرف', label_en: 'Students & Honor Roll', icon: Users, allowedRoles: ['admin'] },
  { id: 'teachers', label_ar: 'المعلمون والرواتب', label_en: 'Teachers & Payroll', icon: GraduationCap, allowedRoles: ['admin'] },
  { id: 'courses', label_ar: 'الكورسات والفيديو والألعاب', label_en: 'Courses, Videos & Games', icon: BookOpen, allowedRoles: ['admin'] },
  { id: 'exams', label_ar: 'الامتحانات والشهادات', label_en: 'Exams & Certificates', icon: FileCheck, allowedRoles: ['admin'] },
  { id: 'announcements', label_ar: 'الإعلانات وآراء الأعضاء', label_en: 'Announcements & Reviews', icon: Megaphone, allowedRoles: ['admin'] },
  { id: 'settings', label_ar: 'الإعدادات والأمان والسياسات', label_en: 'Settings & Security', icon: Settings, allowedRoles: ['admin'] },
];

function resolveAdminRoute(rawTab?: string, rawSubTab?: string): { tab: string; subTab?: string } {
  const key = String(rawTab || 'overview').trim();
  switch (key) {
    case 'honors':
      return { tab: 'students', subTab: 'honors' };
    case 'payroll':
      return { tab: 'teachers', subTab: 'payroll' };
    case 'videos':
      return { tab: 'courses', subTab: 'videos' };
    case 'games':
      return { tab: 'courses', subTab: 'games' };
    case 'certificates':
      return { tab: 'exams', subTab: 'certificates' };
    case 'placement':
      return { tab: 'exams', subTab: 'placement' };
    case 'community':
      return { tab: 'announcements', subTab: 'community' };
    case 'legal':
      return { tab: 'settings', subTab: 'legal' };
    case 'audit':
      return { tab: 'settings', subTab: 'audit' };
    default:
      return { tab: key, subTab: rawSubTab };
  }
}

function getDashboardTabsForRole(role?: string): NavTab[] {
  if (role === 'admin') {
    return ADMIN_CONSOLIDATED_TABS;
  }
  return ALL_DASHBOARD_TABS;
}

function getDefaultTabForRole(role?: string): string {
  if (role === 'admin') return 'overview';
  return 'home';
}

function RouterContent() {
  const { user, authLoading, lang } = useApp();
  useSupabaseRealtime();
  const [path, setPath] = useState<string>(() => window.location.pathname || '/');
  const [preCourseId, setPreCourseId] = useState<number | null>(null);
  const [preLevelId, setPreLevelId] = useState<number | null>(null);
  const lastPathBeforeGameRef = useRef<string>('/games');

  const isDashboardRoute = path.startsWith('/dashboard');

  const { data: overview = null } = useQuery({
    queryKey: queryKeys.publicOverview,
    queryFn: () => apiFetch<PublicOverview>('/api/public/overview'),
    enabled: !isDashboardRoute,
    staleTime: 30 * 1000,
    refetchOnMount: 'always',
  });

  const { data: adminSummary } = useQuery({
    queryKey: queryKeys.adminSummary(user?.id),
    queryFn: () =>
      apiFetch<{
        counts?: {
          pendingAdmissions?: number;
          pendingGrading?: number;
          pendingSuggestions?: number;
        };
      }>('/api/admin/dashboard/summary'),
    enabled: user?.role === 'admin' && isDashboardRoute,
    staleTime: 60 * 1000,
  });

  useEffect(() => {
    if (!isDashboardRoute || !user?.id) return;
    if (user.role === 'student' || user.role === 'guardian') {
      void queryClient.prefetchQuery({
        queryKey: queryKeys.familyDashboard(user.id, user.role),
        queryFn: () => apiFetch('/api/family/dashboard'),
        staleTime: 60 * 1000,
      });
    }
  }, [isDashboardRoute, user?.id, user?.role]);

  const navigate = useCallback((nextPath: string) => {
    window.history.pushState({}, '', nextPath);
    setPath(nextPath);
  }, []);

  const launchGame = useCallback(
    (slug: string) => {
      if (!path.startsWith('/games/')) {
        lastPathBeforeGameRef.current = path || '/games';
      }
      navigate(`/games/${slug}`);
    },
    [path, navigate]
  );

  useEffect(() => {
    const onPop = () => setPath(window.location.pathname || '/');
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  useEffect(() => {
    const seoMap: Record<string, { titleAr: string; titleEn: string; descAr: string; descEn: string }> = {
      '/': {
        titleAr: 'أكاديمية نور وبيان — القرآن واللغات والمناهج الدولية وتنمية المهارات أونلاين',
        titleEn: 'Noor & Bayan Academy — Quran, Languages, International Curricula & Skills',
        descAr: 'أكاديمية تعليمية متكاملة أونلاين لتحفيظ القرآن والعلوم الإسلامية، تأسيس نور البيان والعربية، اللغات، جميع المواد الدراسية، المناهج الدولية، الحساب الذهني وتنمية المهارات والنطق.',
        descEn: 'Comprehensive online academy for Quran & Islamic studies, Noor Al-Bayan & Arabic, world languages, all school subjects, international curricula, mental math, and speech development.',
      },
      '/courses': {
        titleAr: 'الدورات والمسارات التعليمية | أكاديمية نور وبيان',
        titleEn: 'Courses & Tracks | Noor & Bayan Academy',
        descAr: 'استعرض دورات القرآن والعلوم الإسلامية، نور البيان، اللغات، جميع المواد الدراسية، الحساب الذهني، تنمية المهارات، والمناهج الدولية.',
        descEn: 'Explore Quran & Islamic studies, Noor Al-Bayan Arabic, world languages, school subjects, mental math, skill development, and international curricula.',
      },
      '/teachers': {
        titleAr: 'نخبة المعلمين والمعلمات | أكاديمية نور وبيان',
        titleEn: 'Certified Teachers & Mentors | Noor & Bayan Academy',
        descAr: 'تعرّف على معلمي ومعلمات أكاديمية نور وبيان المتخصصين في القرآن، اللغات، المناهج الدولية، الحساب الذهني، وتنمية المهارات.',
        descEn: 'Meet our qualified teachers specialized in Quran, languages, international curricula, mental math, and skill building.',
      },
      '/honor-roll': {
        titleAr: 'لوحة الشرف والأوائل | أكاديمية نور وبيان',
        titleEn: 'Honor Roll & Monthly Stars | Noor & Bayan Academy',
        descAr: 'تكريم الطلاب الأوائل ونجوم الشهر المتميزين في أكاديمية نور وبيان في القرآن الكريم واللغة العربية واللغات والمناهج التعليمية.',
        descEn: 'Celebrating Top Achievers and Monthly Stars at Noor & Bayan Academy across Quran, Arabic, languages, and core curricula.',
      },
      '/videos': {
        titleAr: 'فيديوهات تعليمية وتوعية | أكاديمية نور وبيان',
        titleEn: 'Educational & Awareness Videos | Noor & Bayan Academy',
        descAr: 'شروحات تعليمية مبسطة ونصائح تربوية وتوعوية وتلاوات طلابية تُشاهد مباشرة داخل منصة أكاديمية نور وبيان.',
        descEn: 'Curated educational lessons, parenting awareness tips, and student recitations played directly inside Noor & Bayan Academy.',
      },
      '/levels': {
        titleAr: 'المستويات والمسارات التعليمية | أكاديمية نور وبيان',
        titleEn: 'Learning Levels & Tracks | Noor & Bayan Academy',
        descAr: 'مسارات تعليمية متدرجة حسب العمر والمستوى من التأسيس إلى الإتقان والتميّز.',
        descEn: 'Structured learning tracks tailored to every child age and proficiency level.',
      },
      '/placement': {
        titleAr: 'اختبار تحديد المستوى المجاني | أكاديمية نور وبيان',
        titleEn: 'Free Placement Assessment | Noor & Bayan Academy',
        descAr: 'حدّد المستوى الأنسب لطفلك في اللغة العربية والقرآن الكريم خلال دقائق قبل التسجيل.',
        descEn: 'Discover the right learning track for your child in minutes before enrollment.',
      },
      '/apply': {
        titleAr: 'قدّم الآن للانضمام | أكاديمية نور وبيان',
        titleEn: 'Apply for Admission | Noor & Bayan Academy',
        descAr: 'قدّم طلب تسجيل لطفلك في حلقات أكاديمية نور وبيان التعليمية أونلاين بسهولة.',
        descEn: 'Submit your child enrollment application to join Noor & Bayan Academy online circles.',
      },
      '/parents': {
        titleAr: 'قسم أولياء الأمور | أكاديمية نور وبيان',
        titleEn: 'Parents & Guardians Corner | Noor & Bayan Academy',
        descAr: 'شراكة تربوية حقيقية مع أولياء الأمور لمتابعة حضور وتقدم الأبناء لحظة بلحظة.',
        descEn: 'Partnering with parents and guardians through transparent attendance, evaluations, and progress reports.',
      },
      '/games': {
        titleAr: 'الألعاب التعليمية التفاعلية | أكاديمية نور وبيان',
        titleEn: 'Educational Learning Games | Noor & Bayan Academy',
        descAr: 'ألعاب تعليمية تفاعلية للحروف العربية وقصار السور والحساب الذهني وبناء الكلمات والإنجليزية.',
        descEn: 'Interactive educational games for Arabic letters, Quran memory, mental math, word building, and English.',
      },
      '/community': {
        titleAr: 'آراء وتقييمات الأعضاء | أكاديمية نور وبيان',
        titleEn: 'Community Reviews & Ratings | Noor & Bayan Academy',
        descAr: 'تقييمات النجوم الخمسة واستطلاع الرأي السريع وتعليقات أولياء الأمور ومقترحات تطوير أكاديمية نور وبيان.',
        descEn: '5-star member ratings, satisfaction poll, real family reviews, and academy development suggestions.',
      },
      '/verify': {
        titleAr: 'التحقق من الشهادات المعتمدة | أكاديمية نور وبيان',
        titleEn: 'Verify Academy Certificates | Noor & Bayan Academy',
        descAr: 'تحقق فوراً من صحة الشهادات الصادرة عن أكاديمية نور وبيان عبر رمز التحقق الفريد.',
        descEn: 'Instantly verify official certificates issued by Noor & Bayan Academy.',
      },
      '/how-it-works': {
        titleAr: 'كيف نعمل؟ رحلة الطالب | أكاديمية نور وبيان',
        titleEn: 'How It Works | Noor & Bayan Academy',
        descAr: 'تعرّف على خطوات التسجيل، تحديد المستوى، الحصص التفاعلية المباشرة، والمتابعة الدورية.',
        descEn: 'Learn how enrollment, placement assessment, live interactive classes, and reporting work.',
      },
      '/faq': {
        titleAr: 'الأسئلة الشائعة | أكاديمية نور وبيان',
        titleEn: 'Frequently Asked Questions | Noor & Bayan Academy',
        descAr: 'إجابات شاملة حول مواعيد الحصص، المناهج، الرسوم، ونظام المتابعة في أكاديمية نور وبيان.',
        descEn: 'Answers to common questions about schedules, curricula, tuition, and parent reporting.',
      },
      '/contact': {
        titleAr: 'تواصل معنا | أكاديمية نور وبيان',
        titleEn: 'Contact Us | Noor & Bayan Academy',
        descAr: 'تواصل مع فريق أكاديمية نور وبيان عبر واتساب أو البريد الإلكتروني للاستفسار عن الحلقات وتحديد المستوى.',
        descEn: 'Contact Noor & Bayan Academy via WhatsApp or email for course schedules and placement support.',
      },
      '/login': {
        titleAr: 'تسجيل الدخول الموحد | أكاديمية نور وبيان',
        titleEn: 'Unified Sign In | Noor & Bayan Academy',
        descAr: 'تسجيل دخول الطلاب، أولياء الأمور، وإدارة أكاديمية نور وبيان.',
        descEn: 'Sign in for students, guardians, and administrators at Noor & Bayan Academy.',
      },
    };

    const meta = path.startsWith('/dashboard')
      ? {
          titleAr: 'الملف الشخصي | أكاديمية نور وبيان',
          titleEn: 'Profile | Noor & Bayan Academy',
          descAr: 'الملف الشخصي وبوابة المتابعة الأكاديمية الخاصة بأكاديمية نور وبيان.',
          descEn: 'Personal profile and academic portal for Noor & Bayan Academy.',
        }
      : path.startsWith('/courses/')
      ? seoMap['/courses']
      : path.startsWith('/teachers/')
      ? seoMap['/teachers']
      : path.startsWith('/games/')
      ? seoMap['/games']
      : seoMap[path] || seoMap['/'];

    const nextTitle = lang === 'ar' ? meta.titleAr : meta.titleEn;
    const nextDesc = lang === 'ar' ? meta.descAr : meta.descEn;
    document.title = nextTitle;
    document.querySelector('meta[name="description"]')?.setAttribute('content', nextDesc);
    document.querySelector('meta[property="og:title"]')?.setAttribute('content', nextTitle);
    document.querySelector('meta[property="og:description"]')?.setAttribute('content', nextDesc);

    const canonicalHref = `${OFFICIAL_SITE_URL}${path === '/' ? '/' : path}`;
    let canonicalLink = document.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
    if (!canonicalLink) {
      canonicalLink = document.createElement('link');
      canonicalLink.setAttribute('rel', 'canonical');
      document.head.appendChild(canonicalLink);
    }
    canonicalLink.setAttribute('href', canonicalHref);

    let ogUrlMeta = document.querySelector('meta[property="og:url"]') as HTMLMetaElement | null;
    if (!ogUrlMeta) {
      ogUrlMeta = document.createElement('meta');
      ogUrlMeta.setAttribute('property', 'og:url');
      document.head.appendChild(ogUrlMeta);
    }
    ogUrlMeta.setAttribute('content', canonicalHref);

    const ogImageAbs = `${OFFICIAL_SITE_URL}/assets/images/academy_banner.webp`;
    document.querySelector('meta[property="og:image"]')?.setAttribute('content', ogImageAbs);
    document.querySelector('meta[name="twitter:image"]')?.setAttribute('content', ogImageAbs);
  }, [path, lang]);

  const exitGame = useCallback(() => {
    void queryClient.invalidateQueries({ queryKey: ['dashboard', 'student'] });
    const target = lastPathBeforeGameRef.current || '/games';
    navigate(target.startsWith('/games/') ? '/games' : target);
  }, [navigate]);

  const gameFallback = (
    <div className="min-h-screen flex items-center justify-center bg-[#FAF8F3] dark:bg-[#091529] p-8">
      <div className="w-full max-w-md">
        <LoadingState />
      </div>
    </div>
  );

  const gameMatch = path.match(/^\/games\/([a-z0-9-]+)$/);
  const activeGameSlug = gameMatch ? gameMatch[1] : null;

  if (activeGameSlug === 'noor-letters') {
    return (
      <Suspense fallback={gameFallback}>
        <NoorLettersGame onExit={exitGame} />
      </Suspense>
    );
  }
  if (activeGameSlug === 'quran-memory') {
    return (
      <Suspense fallback={gameFallback}>
        <QuranMemoryGame onExit={exitGame} />
      </Suspense>
    );
  }
  if (activeGameSlug === 'noor-3d-lantern') {
    return (
      <Suspense fallback={gameFallback}>
        <Noor3DExplorer onExit={exitGame} />
      </Suspense>
    );
  }
  if (activeGameSlug === 'mental-math') {
    return (
      <Suspense fallback={gameFallback}>
        <MentalMathGame onExit={exitGame} />
      </Suspense>
    );
  }
  if (activeGameSlug === 'word-builder') {
    return (
      <Suspense fallback={gameFallback}>
        <WordBuilderGame onExit={exitGame} />
      </Suspense>
    );
  }
  if (activeGameSlug === 'english-vocab') {
    return (
      <Suspense fallback={gameFallback}>
        <EnglishVocabGame onExit={exitGame} />
      </Suspense>
    );
  }

  // Dashboard Route Guard
  if (path.startsWith('/dashboard')) {
    if (authLoading) {
      return (
        <div className="max-w-4xl mx-auto p-8">
          <LoadingState variant="dashboard" />
        </div>
      );
    }
    if (!user) {
      return (
        <PublicLayout currentPath="/login" onNavigate={navigate}>
          <LoginPage
            onSuccess={() => navigate('/dashboard')}
            onNavigateAdmission={() => navigate('/apply')}
          />
        </PublicLayout>
      );
    }

    const parts = path.split('/').filter(Boolean); // ['dashboard', tab?, subTab?]
    const rawRequestedTab = parts[1] || getDefaultTabForRole(user.role);
    const rawRequestedSubTab = parts[2];
    const resolvedAdminRoute =
      user.role === 'admin'
        ? resolveAdminRoute(rawRequestedTab, rawRequestedSubTab)
        : { tab: rawRequestedTab, subTab: rawRequestedSubTab };
    const effectiveTab = resolvedAdminRoute.tab;

    const pendingAdmissionsCount = Number(adminSummary?.counts?.pendingAdmissions || 0);
    const pendingGradingCount = Number(adminSummary?.counts?.pendingGrading || 0);
    const pendingSuggestionsCount = Number(adminSummary?.counts?.pendingSuggestions || 0);

    const resolvedTabs = getDashboardTabsForRole(user.role).map((t) => {
      if (user.role !== 'admin') return t;
      if (t.id === 'admissions') return { ...t, badgeCount: pendingAdmissionsCount };
      if (t.id === 'exams') return { ...t, badgeCount: pendingGradingCount };
      if (t.id === 'announcements') return { ...t, badgeCount: pendingSuggestionsCount };
      return t;
    });

    return (
      <DashboardShell
        tabs={resolvedTabs}
        activeTab={effectiveTab}
        onSelectTab={(tabId) => navigate(`/dashboard/${tabId}`)}
        onNavigatePublic={navigate}
      >
        <Suspense fallback={<LoadingState variant="dashboard" />}>
          {(user.role === 'student' || user.role === 'guardian') && (
            <StudentDashboard activeTab={effectiveTab} onLaunchGame={launchGame} />
          )}
          {user.role === 'admin' && (
            <AdminDashboard
              activeTab={effectiveTab}
              requestedSubTab={resolvedAdminRoute.subTab}
              onNavigateSection={(tabId, subTabId) =>
                navigate(subTabId ? `/dashboard/${tabId}/${subTabId}` : `/dashboard/${tabId}`)
              }
              onLaunchGame={launchGame}
            />
          )}
        </Suspense>
      </DashboardShell>
    );
  }

  // Public Routes
  const courseMatch = path.match(/^\/courses\/(\d+)$/);
  const teacherMatch = path.match(/^\/teachers\/(\d+)$/);
  const knownStaticPaths = new Set([
    '/',
    '/courses',
    '/teachers',
    '/honor-roll',
    '/videos',
    '/games',
    '/community',
    '/levels',
    '/placement',
    '/apply',
    '/admission',
    '/verify',
    '/how-it-works',
    '/parents',
    '/faq',
    '/contact',
    '/legal/terms',
    '/legal/privacy',
    '/legal/refund',
    '/login',
  ]);
  const isKnownPublicRoute = knownStaticPaths.has(path) || Boolean(courseMatch) || Boolean(teacherMatch);

  return (
    <PublicLayout currentPath={path} onNavigate={navigate}>
      {path === '/' && (
        <HomePage
          overview={overview}
          onNavigate={navigate}
          onLaunchGame={launchGame}
        />
      )}

      <Suspense fallback={<LoadingState />}>
      {path === '/courses' && (
        <CoursesPage
          courses={overview?.courses || []}
          onSelectCourse={(id) => navigate(`/courses/${id}`)}
          onApplyCourse={(id) => {
            setPreCourseId(id);
            navigate('/apply');
          }}
        />
      )}

      {courseMatch && (
        <CourseDetailPage
          courseId={Number(courseMatch[1])}
          onApplyCourse={(id) => {
            setPreCourseId(id);
            navigate('/apply');
          }}
          onBack={() => navigate('/courses')}
        />
      )}

      {path === '/teachers' && (
        <TeachersPage
          teachers={overview?.teachers || []}
          onSelectTeacher={(id) => navigate(`/teachers/${id}`)}
        />
      )}

      {teacherMatch && (
        <TeacherDetailPage
          teacherId={Number(teacherMatch[1])}
          onSelectCourse={(id) => navigate(`/courses/${id}`)}
          onBack={() => navigate('/teachers')}
        />
      )}

      {path === '/honor-roll' && (
        <HonorRollPage overview={overview} onNavigate={navigate} />
      )}

      {path === '/videos' && <VideosPage onNavigate={navigate} />}

      {path === '/games' && (
        <GamesHubPage overview={overview} onLaunchGame={launchGame} />
      )}

      {path === '/community' && (
        <CommunityPage onNavigate={navigate} />
      )}

      {path === '/levels' && <LevelsPage overview={overview} onNavigate={navigate} />}

      {path === '/placement' && (
        <PlacementTestPage
          onSelectLevelForAdmission={(lvlId) => {
            setPreLevelId(lvlId);
            navigate('/apply');
          }}
        />
      )}

      {(path === '/apply' || path === '/admission') && (
        <AdmissionPage
          courses={overview?.courses || []}
          levels={overview?.levels || []}
          preselectedCourseId={preCourseId}
          preselectedLevelId={preLevelId}
          onNavigate={navigate}
        />
      )}

      {path === '/verify' && <VerifyCertificatePage />}

      {path === '/how-it-works' && (
        <InfoStaticPage mode="how-it-works" legalDocs={overview?.legal || []} onNavigate={navigate} />
      )}
      {path === '/parents' && (
        <InfoStaticPage mode="parents" legalDocs={overview?.legal || []} onNavigate={navigate} />
      )}
      {path === '/faq' && (
        <InfoStaticPage mode="faq" legalDocs={overview?.legal || []} onNavigate={navigate} />
      )}
      {path === '/contact' && (
        <InfoStaticPage mode="contact" legalDocs={overview?.legal || []} onNavigate={navigate} />
      )}
      {path === '/legal/terms' && (
        <InfoStaticPage mode="terms" legalDocs={overview?.legal || []} onNavigate={navigate} />
      )}
      {path === '/legal/privacy' && (
        <InfoStaticPage mode="privacy" legalDocs={overview?.legal || []} onNavigate={navigate} />
      )}
      {path === '/legal/refund' && (
        <InfoStaticPage mode="refund" legalDocs={overview?.legal || []} onNavigate={navigate} />
      )}

      {path === '/login' && (
        <LoginPage
          onSuccess={() => {
            navigate('/dashboard');
          }}
          onNavigateAdmission={() => navigate('/apply')}
        />
      )}
      </Suspense>

      {!isKnownPublicRoute && (
        <div className="max-w-xl mx-auto px-4 py-16 text-center space-y-5">
          <div className="text-5xl font-extrabold font-mono-tabular text-[#C98A1E]">404</div>
          <h1 className="text-2xl font-extrabold">
            {lang === 'ar' ? 'الصفحة غير موجودة' : 'Page Not Found'}
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            {lang === 'ar'
              ? 'الرابط الذي طلبته غير متاح أو ربما تم نقله. يمكنك العودة إلى الصفحة الرئيسية أو استعراض الدورات.'
              : 'The page you requested does not exist or may have moved. Return home or browse our courses.'}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => navigate('/')}
              className="inline-flex items-center justify-center rounded-xl px-5 py-2.5 text-sm font-semibold bg-[#C98A1E] hover:bg-[#B47A16] text-white transition-colors cursor-pointer"
            >
              {lang === 'ar' ? 'العودة للرئيسية' : 'Back to Home'}
            </button>
            <button
              type="button"
              onClick={() => navigate('/courses')}
              className="inline-flex items-center justify-center rounded-xl px-5 py-2.5 text-sm font-semibold bg-[#F2EFE6] hover:bg-[#E5DEC9] text-[#0F213E] dark:bg-[#162C4E] dark:text-[#F8F5EC] border border-[#E5DEC9] dark:border-[#233C63] transition-colors cursor-pointer"
            >
              {lang === 'ar' ? 'استعراض الدورات' : 'Browse Courses'}
            </button>
          </div>
        </div>
      )}
    </PublicLayout>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <AppProvider>
          <RouterContent />
          <OfflineIndicator />
        </AppProvider>
      </QueryClientProvider>
    </ErrorBoundary>
  );
}
