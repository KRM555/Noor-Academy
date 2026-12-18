import React, { useEffect, useState, useCallback, useRef } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import {
  Trash2,
  CheckCircle2,
  XCircle,
  Download,
  ShieldAlert,
  Rocket,
  RefreshCw,
  Pencil,
  FolderOpen,
  ArrowRight,
  Search,
  Copy,
  Upload,
  Video,
  PlayCircle,
  FileText,
  ExternalLink,
  Plus,
  FileSpreadsheet,
  KeyRound,
  Eye,
  EyeOff,
  UserPlus,
  Send,
  ImagePlus,
  Check,
  Users,
  BookOpen,
  ClipboardCheck,
  MessageSquare,
  Lightbulb,
  Star,
  ThumbsUp,
  Trophy,
  Camera,
  User,
  ShieldCheck,
  SlidersHorizontal,
  Info,
  Film,
  Gamepad2,
  Award,
  Wallet,
  Scale,
  History,
  Megaphone,
  GraduationCap,
  ArrowLeft,
  Clock,
} from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { ApiError, apiFetch } from '../../lib/api';
import { queryKeys } from '../../lib/queryClient';
import { isBrowserSupabaseConfigured } from '../../lib/supabase';
import { PRESET_COURSE_COVERS, getCourseImageUrl } from '../../lib/courseImages';
import { compressImageFileToWebPDataUrl } from '../../lib/imageCompression';
import { tField } from '../../i18n/translations';
import {
  Card,
  LoadingState,
  ResponsiveTable,
  PrimaryButton,
  SecondaryButton,
  ConfirmDeleteModal,
  ResilientImage,
} from '../../components/ui/CommonUI';
import { PhoneInputWithCode } from '../../components/ui/PhoneInputWithCode';
import { ChangePasswordCard } from '../../components/dashboard/ChangePasswordCard';
import { ExamCenter, type ManagedExamItem } from '../../components/dashboard/ExamCenter';
import { PlacementTestEditor } from '../../components/dashboard/PlacementTestEditor';
import { AdminVideosManager } from '../../components/dashboard/AdminVideosManager';
import {
  AdminListSearchHeader,
  AdminListPagination,
  AdminTableSkeleton,
  AdminCardGridSkeleton,
} from '../../components/dashboard/AdminListToolbar';
import { useAdminList, type AdminListResource, type AdminPaginatedResponse } from '../../hooks/useAdminList';
import {
  formatRoleLabel,
  formatSuggestionCategory,
  formatSuggestionStatus,
  suggestionStatusClass,
} from '../../components/dashboard/MyCommunityPanel';
import type { AcademySuggestion, CommunityComment, PublicStatsConfig, SuggestionStatus } from '../../types';

async function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('File read failed'));
    reader.readAsDataURL(file);
  });
}

const WEEKDAY_OPTIONS_AR = [
  'السبت',
  'الأحد',
  'الإثنين',
  'الثلاثاء',
  'الأربعاء',
  'الخميس',
  'الجمعة',
];

function exportCsv(filename: string, headers: string[], rows: Array<Array<string | number | boolean | null | undefined>>) {
  const escape = (val: string | number | boolean | null | undefined) => {
    const str = String(val ?? '');
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const csv = [headers.map(escape).join(','), ...rows.map((r) => r.map(escape).join(','))].join('\n');
  const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

interface ArrivalTimestampInfo {
  dateLabel: string;
  timeLabel: string;
  relative: string;
  csvLabel: string;
  isOverdue: boolean;
}

function formatArrivalTimestamp(raw: string | null | undefined, lang: 'ar' | 'en'): ArrivalTimestampInfo | null {
  if (!raw) return null;
  const normalized = String(raw).trim().replace(' ', 'T');
  const date = new Date(normalized);
  if (Number.isNaN(date.getTime())) return null;

  const locale = lang === 'ar' ? 'ar-EG-u-nu-latn' : 'en-US';
  const dateLabel = new Intl.DateTimeFormat(locale, {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
  const timeLabel = new Intl.DateTimeFormat(locale, {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  }).format(date);

  const diffMs = Math.max(0, Date.now() - date.getTime());
  const diffMin = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMs / 3600000);
  const diffDays = Math.floor(diffMs / 86400000);

  let relative = '';
  if (lang === 'ar') {
    if (diffMin < 1) relative = 'الآن';
    else if (diffMin === 1) relative = 'منذ دقيقة';
    else if (diffMin === 2) relative = 'منذ دقيقتين';
    else if (diffMin <= 10) relative = `منذ ${diffMin} دقائق`;
    else if (diffMin < 60) relative = `منذ ${diffMin} دقيقة`;
    else if (diffHours === 1) relative = 'منذ ساعة';
    else if (diffHours === 2) relative = 'منذ ساعتين';
    else if (diffHours <= 10) relative = `منذ ${diffHours} ساعات`;
    else if (diffHours < 24) relative = `منذ ${diffHours} ساعة`;
    else if (diffDays === 1) relative = 'أمس';
    else if (diffDays === 2) relative = 'منذ يومين';
    else if (diffDays <= 10) relative = `منذ ${diffDays} أيام`;
    else relative = `منذ ${diffDays} يوم`;
  } else {
    if (diffMin < 1) relative = 'Just now';
    else if (diffMin < 60) relative = `${diffMin}m ago`;
    else if (diffHours < 24) relative = `${diffHours}h ago`;
    else if (diffDays === 1) relative = 'Yesterday';
    else relative = `${diffDays}d ago`;
  }

  return {
    dateLabel,
    timeLabel,
    relative,
    csvLabel: `${dateLabel} ${timeLabel}`,
    isOverdue: diffMs >= 24 * 60 * 60 * 1000,
  };
}

function ArrivalTimeCell({
  createdAt,
  status,
  lang,
}: {
  createdAt: string | null | undefined;
  status: string;
  lang: 'ar' | 'en';
}) {
  const info = formatArrivalTimestamp(createdAt, lang);
  if (!info) return <span className="text-slate-400 text-xs">—</span>;
  const overduePending = info.isOverdue && status === 'pending';
  return (
    <div className="text-xs whitespace-nowrap space-y-0.5">
      <div className="font-mono-tabular font-semibold text-slate-800 dark:text-slate-100">
        {info.dateLabel} · {info.timeLabel}
      </div>
      <div
        className={`inline-flex items-center gap-1 text-[11px] ${
          overduePending
            ? 'font-bold text-amber-700 dark:text-amber-400'
            : 'text-slate-500 dark:text-slate-400'
        }`}
      >
        <Clock className="w-3 h-3 shrink-0" />
        <span>
          {overduePending
            ? lang === 'ar'
              ? `متأخر · ${info.relative}`
              : `Overdue · ${info.relative}`
            : info.relative}
        </span>
      </div>
    </div>
  );
}

interface AdminLevelItem {
  id: number;
  code: string;
  name_ar: string;
  name_en: string;
  age_range: string;
}

interface AdminProfileItem {
  id: string | number;
  email: string;
  full_name: string;
  role: 'student' | 'teacher' | 'admin' | 'guardian';
  is_active: number | boolean;
}

interface AdminTeacherItem {
  id: number;
  name_ar: string;
  name_en: string;
  phone?: string;
  specialty_ar: string;
  specialty_en?: string;
  qualifications_ar?: string;
  bio_ar?: string;
  hourly_rate?: number;
  is_public?: boolean;
  is_admin?: boolean;
}

interface AdminStudentItem {
  id: number;
  student_code: string;
  full_name_ar: string;
  full_name_en: string;
  age: number;
  level_id: number;
  status: 'active' | 'paused' | 'graduated';
  level_name_ar: string;
  guardian_name: string;
  guardian_phone?: string;
  guardian_email?: string;
  guardian_linked?: boolean;
  student_email?: string;
  has_photo?: boolean;
  photo_url?: string | null;
  has_pin?: boolean;
  honor_roll_consent?: boolean;
  honor_roll_show_photo?: boolean;
  honor_roll_display_mode?: 'first_name' | 'full_name';
}

interface AdminHonorRollItem {
  id: string;
  student_id: number;
  category: 'top_achiever' | 'monthly_star';
  rank_order: number;
  stage_label: string;
  subject_label: string;
  badge_label: string;
  score_label: string;
  month_label: string;
  is_active: boolean;
  show_photo: boolean;
  student_name_ar: string;
  student_name_en: string;
  student_code: string;
  age: number | null;
  has_photo: boolean;
  photo_url: string | null;
  honor_roll_consent?: boolean;
  honor_roll_show_photo?: boolean;
  honor_roll_display_mode?: 'first_name' | 'full_name';
  can_publish_publicly?: boolean;
}

interface HonorStudentOption {
  id: number;
  student_code: string;
  full_name_ar: string;
  full_name_en: string;
  age: number | null;
  level_name_ar: string;
  has_photo: boolean;
  photo_url: string | null;
  honor_roll_consent?: boolean;
  honor_roll_show_photo?: boolean;
  honor_roll_display_mode?: 'first_name' | 'full_name';
}

interface AdminCourseItem {
  id: number;
  title_ar: string;
  title_en: string;
  description_ar?: string;
  description_en?: string;
  level_id: number;
  teacher_id: number | null;
  level_name_ar: string;
  teacher_name_ar: string | null;
  schedule_ar: string;
  schedule_en?: string;
  price_monthly: number;
  price_monthly_sar?: number | null;
  capacity: number;
  is_featured?: boolean;
  cover_url?: string | null;
  co_teacher_ids?: number[];
  co_teacher_names_ar?: string[];
  co_teacher_names_en?: string[];
}

interface AdminLessonItem {
  id: number;
  course_id: number;
  title_ar: string;
  title_en?: string;
  course_title_ar: string;
  lesson_date: string;
  start_time: string;
  duration_min: number;
  objectives_ar?: string;
  objectives_en?: string;
  weekday_ar?: string;
  is_published?: boolean;
  published_at?: string | null;
  teacher_id?: number | null;
  teacher_name_ar?: string | null;
}

interface AdminLessonLinkItem {
  id: number;
  lesson_id: number;
  title_ar: string;
  title_en: string;
  url: string;
  link_type: 'zoom' | 'meet' | 'material' | 'recording';
}

interface AdminEnrollmentItem {
  id: number;
  student_id: number;
  course_id: number;
  student_name_ar: string;
  course_title_ar: string;
  status: string;
}

interface AdminAdmissionItem {
  id: number;
  student_name: string;
  student_age: number;
  student_email?: string | null;
  guardian_name: string;
  guardian_email: string;
  guardian_phone: string;
  course_title_ar: string | null;
  level_name_ar: string | null;
  status: string;
  created_at?: string;
}

interface AdminGuardianRequestItem {
  id: number;
  student_code: string;
  student_name: string;
  full_name: string;
  email: string;
  phone: string;
  relation: string;
  status: 'pending' | 'approved' | 'rejected';
  created_at: string;
}

interface AdminAnnouncementItem {
  id: number;
  title_ar: string;
  body_ar: string;
  target_scope: string;
  course_title_ar: string | null;
  created_at: string;
}

interface AdminCertificateItem {
  id: number;
  verification_code: string;
  student_id: number;
  course_id: number;
  student_name_ar: string;
  course_title_ar: string;
  title_ar: string;
  title_en: string;
  grade_label: string;
  issued_at: string;
  revoked_at: string | null;
}

interface AdminPayrollItem {
  id: number;
  teacher_id: number;
  teacher_name_ar: string;
  month_year: string;
  base_amount: number;
  bonus_amount: number;
  deduction_amount: number;
  net_amount: number;
  status: string;
  bank_name: string | null;
  masked_iban: string | null;
}

interface AdminGameItem {
  id: number;
  slug: string;
  title_ar: string;
  title_en: string;
  category: string;
  is_active: number | boolean;
}

interface AdminLegalItem {
  doc_type: string;
  version: string;
  title_ar: string;
  title_en: string;
  content_ar: string;
  content_en: string;
}

interface AdminAuditLogItem {
  id: number;
  actor_name: string;
  action: string;
  entity_type: string;
  entity_id: string;
  details_json: unknown;
  created_at: string;
}

type AdminCourseCardItem = AdminCourseItem & {
  lesson_count?: number;
  exam_count?: number;
  enrolled_count?: number;
};

interface AdminSummaryData {
  counts: {
    students: number;
    teachers: number;
    courses: number;
    lessons?: number;
    pendingAdmissions: number;
    pendingGrading: number;
    pendingSuggestions?: number;
  };
  overview?: {
    stats: {
      students: number;
      teachers: number;
      courses: number;
      lessons: number;
    };
  };
  levels: AdminLevelItem[];
  games: AdminGameItem[];
  legal: AdminLegalItem[];
  courseChart: Array<{
    id: number;
    title_ar: string;
    capacity: number;
    enrolled_count: number;
  }>;
  options: {
    students: Array<{ id: number; label: string; full_name_ar: string; student_code: string }>;
    teachers: Array<{ id: number; label: string; is_admin?: boolean }>;
    unlinkedAdmins?: Array<{ profile_id: string; full_name: string; label: string }>;
    courses: Array<{ id: number; label: string }>;
  };
}

interface AdminCourseWorkspaceData {
  course: AdminCourseItem;
  lessons: AdminLessonItem[];
  lessonLinks: AdminLessonLinkItem[];
  exams: ManagedExamItem[];
  enrollments: AdminEnrollmentItem[];
  attendance?: Array<{
    id: number;
    lesson_id: number;
    student_id: number;
    status: 'present' | 'absent' | 'late' | 'excused';
    notes?: string;
    recorded_at?: string;
  }>;
  recitations?: Array<{
    id: number;
    student_id: number;
    student_name_ar?: string | null;
    surah_name: string;
    ayah_from: number;
    ayah_to: number;
    tajweed_score: number;
    memorization_score: number;
    notes_ar?: string;
    recorded_at?: string;
  }>;
  evaluations?: Array<{
    id: number;
    student_id: number;
    student_name_ar?: string | null;
    period: string;
    behavior_score: number;
    participation_score: number;
    summary_ar: string;
    created_at?: string;
  }>;
}

const AUDIT_ACTION_OPTIONS = [
  'ADD_LESSON_LINK',
  'ADMIN_RESET_STUDENT_PIN',
  'ADMIN_RESET_USER_PASSWORD',
  'ADMISSION_APPROVED',
  'ADMISSION_REJECTED',
  'CHANGE_PASSWORD',
  'CHANGE_USER_ROLE',
  'CREATE_ADMIN',
  'CREATE_COMMENT',
  'CREATE_COURSE',
  'CREATE_EXAM',
  'CREATE_LESSON',
  'CREATE_PAYROLL',
  'CREATE_STUDENT',
  'CREATE_SUGGESTION',
  'CREATE_TEACHER',
  'DELETE_ANNOUNCEMENT',
  'DELETE_COMMENT',
  'DELETE_COURSE',
  'DELETE_EXAM',
  'DELETE_LESSON',
  'DELETE_LESSON_LINK',
  'DELETE_PAYROLL',
  'DELETE_REVOKED_CERTIFICATE',
  'DELETE_SUGGESTION',
  'ENROLL_STUDENT',
  'GRADE_EXAM',
  'GUARDIAN_APP_APPROVED',
  'GUARDIAN_APP_REJECTED',
  'GUARDIAN_LINK_CHILD',
  'HARD_DELETE_STUDENT',
  'HARD_DELETE_TEACHER',
  'HARD_DELETE_USER',
  'ISSUE_CERTIFICATE',
  'ISSUE_MISSING_STUDENT_PINS',
  'LOGIN_GOOGLE_OAUTH',
  'MARK_PAYROLL_PAID',
  'MODERATE_COMMENT',
  'PASSWORD_RESET_COMPLETED',
  'PUBLISH_LESSON',
  'REMOVE_ENROLLMENT',
  'REPLY_COMMENT',
  'RESET_EXAM_SUBMISSION',
  'REVIEW_SUGGESTION',
  'REVOKE_CERTIFICATE',
  'SET_STUDENT_PIN',
  'SUBMIT_EXAM_FILE',
  'SUBMIT_EXAM_QUIZ',
  'SYNC_SUPABASE_AUTH',
  'TEACHER_APP_APPROVED',
  'TEACHER_APP_REJECTED',
  'UPDATE_COURSE',
  'UPDATE_COURSE_COVER',
  'UPDATE_EXAM',
  'UPDATE_HONOR_PRIVACY',
  'UPDATE_LEGAL_DOC',
  'UPDATE_LESSON',
  'UPDATE_PLACEMENT_TEST',
  'UPDATE_STUDENT',
  'UPDATE_STUDENT_LEVEL',
  'UPDATE_TEACHER',
  'UPLOAD_EXAM_QUESTION_FILE',
  'UPLOAD_LESSON_MATERIAL',
];

const ADMIN_PAGE_LIMIT = 25;

function AdminSubTabsBar({
  tabs,
  active,
  onChange,
  lang,
}: {
  tabs: Array<{ id: string; label_ar: string; label_en: string; icon?: React.ComponentType<{ className?: string }> }>;
  active: string;
  onChange: (id: string) => void;
  lang: 'ar' | 'en';
}) {
  return (
    <div className="flex flex-wrap items-center gap-2 p-1.5 rounded-2xl bg-[#F2EFE6] dark:bg-[#0D1C36] border border-[#E5DEC9] dark:border-[#233C63]">
      {tabs.map((tab) => {
        const Icon = tab.icon;
        const isSelected = active === tab.id;
        return (
          <button
            key={tab.id}
            type="button"
            onClick={() => onChange(tab.id)}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-extrabold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              isSelected
                ? 'bg-[#0F213E] text-white dark:bg-[#C98A1E]'
                : 'text-slate-700 dark:text-slate-200 hover:bg-white/75 dark:hover:bg-[#162C4E]'
            }`}
          >
            {Icon && <Icon className="w-3.5 h-3.5 shrink-0" />}
            <span>{lang === 'ar' ? tab.label_ar : tab.label_en}</span>
          </button>
        );
      })}
    </div>
  );
}

function AdminGuideBanner({
  titleAr,
  titleEn,
  descAr,
  descEn,
  lang,
}: {
  titleAr: string;
  titleEn: string;
  descAr: string;
  descEn: string;
  lang: 'ar' | 'en';
}) {
  return (
    <div className="rounded-2xl border border-[#0F766E]/25 bg-[#0F766E]/[0.06] dark:bg-[#0F766E]/10 px-4 py-3 flex items-start gap-3">
      <Info className="w-4 h-4 text-[#0F766E] dark:text-[#2DD4BF] shrink-0 mt-0.5" />
      <div className="space-y-0.5 text-xs leading-relaxed">
        <div className="font-extrabold text-[#0F213E] dark:text-[#F8F5EC]">
          {lang === 'ar' ? titleAr : titleEn}
        </div>
        <p className="text-slate-600 dark:text-slate-300">
          {lang === 'ar' ? descAr : descEn}
        </p>
      </div>
    </div>
  );
}

export function AdminDashboard({
  activeTab,
  requestedSubTab,
  onNavigateSection,
  onLaunchGame,
}: {
  activeTab: string;
  requestedSubTab?: string;
  onNavigateSection?: (tabId: string, subTabId?: string) => void;
  onLaunchGame: (slug: string) => void;
}) {
  const { lang, toast, user } = useApp();
  const qc = useQueryClient();
  const [deleteTarget, setDeleteTarget] = useState<{
    type:
      | 'courses'
      | 'lessons'
      | 'teachers'
      | 'students'
      | 'revoked_certificate'
      | 'announcements'
      | 'payroll'
      | 'user';
    id?: number | string;
    label?: string;
    meta?: { isPaid?: boolean };
  } | null>(null);
  const inFlightDeletesRef = useRef<Set<string>>(new Set());
  const [syncingSupabase, setSyncingSupabase] = useState(false);

  // Search, Debounced Search & Pagination states
  const [studentSearch, setStudentSearch] = useState('');
  const [debouncedStudentSearch, setDebouncedStudentSearch] = useState('');
  const [studentPage, setStudentPage] = useState(1);

  const [enrollmentSearch, setEnrollmentSearch] = useState('');
  const [debouncedEnrollmentSearch, setDebouncedEnrollmentSearch] = useState('');
  const [enrollmentPage, setEnrollmentPage] = useState(1);

  const [teacherSearch, setTeacherSearch] = useState('');
  const [debouncedTeacherSearch, setDebouncedTeacherSearch] = useState('');
  const [teacherPage, setTeacherPage] = useState(1);

  const [courseSearch, setCourseSearch] = useState('');
  const [debouncedCourseSearch, setDebouncedCourseSearch] = useState('');
  const [coursePage, setCoursePage] = useState(1);

  const [admissionSearch, setAdmissionSearch] = useState('');
  const [debouncedAdmissionSearch, setDebouncedAdmissionSearch] = useState('');
  const [admissionFilter, setAdmissionFilter] = useState<'all' | 'pending' | 'approved' | 'rejected'>('all');
  const [admissionPage, setAdmissionPage] = useState(1);
  const [guardianReqPage, setGuardianReqPage] = useState(1);

  const [announcementSearch, setAnnouncementSearch] = useState('');
  const [debouncedAnnouncementSearch, setDebouncedAnnouncementSearch] = useState('');
  const [announcementPage, setAnnouncementPage] = useState(1);

  const [examSearch, setExamSearch] = useState('');
  const [debouncedExamSearch, setDebouncedExamSearch] = useState('');
  const [examPage, setExamPage] = useState(1);

  const [certificateSearch, setCertificateSearch] = useState('');
  const [debouncedCertificateSearch, setDebouncedCertificateSearch] = useState('');
  const [certificatePage, setCertificatePage] = useState(1);

  const [payrollSearch, setPayrollSearch] = useState('');
  const [debouncedPayrollSearch, setDebouncedPayrollSearch] = useState('');
  const [payrollPage, setPayrollPage] = useState(1);

  const [auditSearch, setAuditSearch] = useState('');
  const [debouncedAuditSearch, setDebouncedAuditSearch] = useState('');
  const [auditActionFilter, setAuditActionFilter] = useState('all');
  const [auditPage, setAuditPage] = useState(1);

  const [profileSearch, setProfileSearch] = useState('');
  const [debouncedProfileSearch, setDebouncedProfileSearch] = useState('');
  const [profilePage, setProfilePage] = useState(1);

  // Workspace & Edit states
  const [selectedCourseId, setSelectedCourseId] = useState<number | null>(null);
  const [courseHubTab, setCourseHubTab] = useState<'lessons' | 'teaching' | 'exams' | 'settings' | 'students'>('lessons');
  const [showCreateCourseForm, setShowCreateCourseForm] = useState(false);
  const [newCourseCoverUrl, setNewCourseCoverUrl] = useState('');
  const [newCourseCoverFile, setNewCourseCoverFile] = useState<File | null>(null);
  const [newCourseCoTeacherIds, setNewCourseCoTeacherIds] = useState<number[]>([]);
  const [newCourseCoTeacherAdminIds, setNewCourseCoTeacherAdminIds] = useState<string[]>([]);
  const [creatingCourse, setCreatingCourse] = useState(false);
  const [linkingAdminTeacherId, setLinkingAdminTeacherId] = useState<string | null>(null);

  const [courseEdit, setCourseEdit] = useState<{
    title_ar: string;
    title_en: string;
    description_ar: string;
    level_id: string;
    teacher_id: string;
    schedule_ar: string;
    capacity: string;
    is_featured: boolean;
    co_teacher_ids: number[];
    co_teacher_admin_ids: string[];
    cover_url: string;
  } | null>(null);
  const [uploadingCourseCover, setUploadingCourseCover] = useState(false);

  const [courseLessonForm, setCourseLessonForm] = useState<{
    title_ar: string;
    weekday_ar: string;
    lesson_date: string;
    start_time: string;
    duration_min: string;
    objectives_ar: string;
    live_url: string;
    teacher_id: string;
    publishAndNotify: boolean;
    pendingPdfFile: File | null;
  }>({
    title_ar: '',
    weekday_ar: 'الأحد',
    lesson_date: '2026-11-22',
    start_time: '17:00',
    duration_min: '45',
    objectives_ar: '',
    live_url: '',
    teacher_id: '',
    publishAndNotify: true,
    pendingPdfFile: null,
  });
  const [savingCourseLesson, setSavingCourseLesson] = useState(false);
  const [publishingLessonId, setPublishingLessonId] = useState<number | null>(null);
  const [courseEnrollStudentId, setCourseEnrollStudentId] = useState('');
  const [teachingLessonId, setTeachingLessonId] = useState('');
  const [teachingRecStudentId, setTeachingRecStudentId] = useState('');
  const [teachingSurah, setTeachingSurah] = useState('النبأ');
  const [teachingAyahFrom, setTeachingAyahFrom] = useState('1');
  const [teachingAyahTo, setTeachingAyahTo] = useState('20');
  const [teachingTajweed, setTeachingTajweed] = useState('95');
  const [teachingMemScore, setTeachingMemScore] = useState('95');
  const [teachingRecNotes, setTeachingRecNotes] = useState('');
  const [teachingEvalStudentId, setTeachingEvalStudentId] = useState('');
  const [teachingEvalPeriod, setTeachingEvalPeriod] = useState('تقييم أسبوعي');
  const [teachingBehavior, setTeachingBehavior] = useState('95');
  const [teachingPart, setTeachingPart] = useState('95');
  const [teachingEvalSummary, setTeachingEvalSummary] = useState('');
  const [savingTeachingAction, setSavingTeachingAction] = useState(false);

  // Lesson edit & attachment states
  const [editingLessonId, setEditingLessonId] = useState<number | null>(null);
  const [lessonEdit, setLessonEdit] = useState({
    title_ar: '',
    weekday_ar: '',
    lesson_date: '',
    start_time: '',
    duration_min: '45',
    objectives_ar: '',
    teacher_id: '',
    is_published: true,
  });
  const [attachLessonId, setAttachLessonId] = useState<number | null>(null);
  const [attachForm, setAttachForm] = useState<{
    link_type: 'recording' | 'zoom' | 'meet' | 'material';
    title_ar: string;
    url: string;
  }>({ link_type: 'recording', title_ar: '', url: '' });
  const [uploadingMaterial, setUploadingMaterial] = useState(false);

  // Student & Teacher edit states
  const [editingStudentId, setEditingStudentId] = useState<number | null>(null);
  const [studentEdit, setStudentEdit] = useState({
    full_name_ar: '',
    full_name_en: '',
    age: '8',
    level_id: '1',
    status: 'active' as 'active' | 'paused' | 'graduated',
    guardian_name: '',
    guardian_phone: '',
    guardian_email: '',
    unlink_guardian_account: false,
  });

  const [editingTeacherId, setEditingTeacherId] = useState<number | null>(null);
  const [teacherEdit, setTeacherEdit] = useState({
    name_ar: '',
    name_en: '',
    phone: '',
    specialty_ar: '',
    qualifications_ar: '',
    bio_ar: '',
    is_public: true,
  });

  // Create Form states
  const [newCourse, setNewCourse] = useState({ title_ar: '', title_en: '', description_ar: '', level_id: '1', teacher_id: '', schedule_ar: '', capacity: '' });
  const [newStudent, setNewStudent] = useState({ email: '', full_name_ar: '', age: '8', level_id: '1', guardian_name: '', guardian_phone: '', guardian_email: '', course_id: '1' });
  const [newTeacher, setNewTeacher] = useState({ name_ar: '', phone: '', specialty_ar: '' });
  const [enrollPair, setEnrollPair] = useState({ student_id: '1', course_id: '1' });
  const [newAnn, setNewAnn] = useState<{ title_ar: string; body_ar: string; target_scope: 'all_students' | 'course' | 'specific_students'; target_course_id: string; student_ids: number[] }>({
    title_ar: '',
    body_ar: '',
    target_scope: 'all_students',
    target_course_id: '1',
    student_ids: [],
  });
  const [newCert, setNewCert] = useState({ student_id: '1', course_id: '1', title_ar: 'شهادة إتمام المستوى', title_en: 'Level Completion Certificate', grade_label: 'امتياز · 98%' });
  const [newPay, setNewPay] = useState({ teacher_id: '1', month_year: '2026-11', base_amount: '5400', bonus_amount: '250', deduction_amount: '0' });
  const [resetTargetUser, setResetTargetUser] = useState<{ id: string | number; email: string; full_name: string } | null>(null);
  const [adminNewPassword, setAdminNewPassword] = useState('');
  const [showAdminNewPassword, setShowAdminNewPassword] = useState(false);
  const [resettingUserPass, setResettingUserPass] = useState(false);
  const [newAdmin, setNewAdmin] = useState({ full_name: '', email: '', password: '' });
  const [showNewAdminPass, setShowNewAdminPass] = useState(false);
  const [creatingAdmin, setCreatingAdmin] = useState(false);
  const [uploadingStudentPhotoId, setUploadingStudentPhotoId] = useState<number | null>(null);
  const [deletingStudentPhotoId, setDeletingStudentPhotoId] = useState<number | null>(null);
  const [editingStudentPhotoUrl, setEditingStudentPhotoUrl] = useState<string | null>(null);
  const [issuingMissingPins, setIssuingMissingPins] = useState(false);
  const [resettingPinStudentId, setResettingPinStudentId] = useState<number | null>(null);
  const [issuedPinNotice, setIssuedPinNotice] = useState<Array<{
    student_code: string;
    full_name_ar: string;
    pin: string;
  }> | null>(null);

  const [honorForm, setHonorForm] = useState<{
    student_id: string;
    category: 'top_achiever' | 'monthly_star';
    rank_order: string;
    stage_label: string;
    subject_label: string;
    badge_label: string;
    score_label: string;
    month_label: string;
    is_active: boolean;
    show_photo: boolean;
  }>({
    student_id: '',
    category: 'top_achiever',
    rank_order: '1',
    stage_label: '',
    subject_label: '',
    badge_label: 'امتياز',
    score_label: '99%',
    month_label: '',
    is_active: true,
    show_photo: true,
  });
  const [editingHonorId, setEditingHonorId] = useState<string | null>(null);
  const [savingHonor, setSavingHonor] = useState(false);
  const [deletingHonorId, setDeletingHonorId] = useState<string | null>(null);

  const [reauthPrompt, setReauthPrompt] = useState<{
    mode: 'password';
    titleAr: string;
    titleEn: string;
    descriptionAr: string;
    descriptionEn: string;
    execute: (reauth: { confirmPassword?: string }) => Promise<void>;
  } | null>(null);
  const [reauthPassword, setReauthPassword] = useState('');
  const [showReauthPassword, setShowReauthPassword] = useState(false);
  const [reauthSubmitting, setReauthSubmitting] = useState(false);
  const [reauthError, setReauthError] = useState<string | null>(null);

  const [studentsSubTab, setStudentsSubTab] = useState<'students' | 'honors'>('students');
  const [teachersSubTab, setTeachersSubTab] = useState<'teachers' | 'payroll'>('teachers');
  const [coursesSubTab, setCoursesSubTab] = useState<'courses' | 'videos' | 'games'>('courses');
  const [examsSubTab, setExamsSubTab] = useState<'center' | 'placement' | 'certificates'>('center');
  const [announcementsSubTab, setAnnouncementsSubTab] = useState<'announcements' | 'community'>('announcements');
  const [settingsSubTab, setSettingsSubTab] = useState<'site' | 'users' | 'legal' | 'audit' | 'infra'>('site');

  useEffect(() => {
    if (activeTab === 'students') {
      setStudentsSubTab(requestedSubTab === 'honors' ? 'honors' : 'students');
    } else if (activeTab === 'teachers') {
      setTeachersSubTab(requestedSubTab === 'payroll' ? 'payroll' : 'teachers');
    } else if (activeTab === 'courses') {
      if (requestedSubTab === 'videos') setCoursesSubTab('videos');
      else if (requestedSubTab === 'games') setCoursesSubTab('games');
      else setCoursesSubTab('courses');
    } else if (activeTab === 'exams') {
      if (requestedSubTab === 'placement') setExamsSubTab('placement');
      else if (requestedSubTab === 'certificates') setExamsSubTab('certificates');
      else setExamsSubTab('center');
    } else if (activeTab === 'announcements') {
      setAnnouncementsSubTab(requestedSubTab === 'community' ? 'community' : 'announcements');
    } else if (activeTab === 'settings') {
      if (
        requestedSubTab === 'users' ||
        requestedSubTab === 'legal' ||
        requestedSubTab === 'audit' ||
        requestedSubTab === 'infra' ||
        requestedSubTab === 'site'
      ) {
        setSettingsSubTab(requestedSubTab);
      } else {
        setSettingsSubTab('site');
      }
    }
  }, [activeTab, requestedSubTab]);

  const [adminReplyText, setAdminReplyText] = useState<Record<string, string>>({});
  const [sugEditState, setSugEditState] = useState<Record<string, { status: SuggestionStatus; admin_reply: string }>>({});
  const [siteStatsDraft, setSiteStatsDraft] = useState<PublicStatsConfig>({
    show_strip: true,
    show_students: true,
    show_teachers: false,
    show_courses: true,
    show_lessons: true,
  });
  const [savingSiteStats, setSavingSiteStats] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedStudentSearch(studentSearch.trim());
      setStudentPage(1);
    }, 220);
    return () => window.clearTimeout(timer);
  }, [studentSearch]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedEnrollmentSearch(enrollmentSearch.trim());
      setEnrollmentPage(1);
    }, 220);
    return () => window.clearTimeout(timer);
  }, [enrollmentSearch]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedTeacherSearch(teacherSearch.trim());
      setTeacherPage(1);
    }, 220);
    return () => window.clearTimeout(timer);
  }, [teacherSearch]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedCourseSearch(courseSearch.trim());
      setCoursePage(1);
    }, 220);
    return () => window.clearTimeout(timer);
  }, [courseSearch]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedAdmissionSearch(admissionSearch.trim());
      setAdmissionPage(1);
      setGuardianReqPage(1);
    }, 220);
    return () => window.clearTimeout(timer);
  }, [admissionSearch]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedAnnouncementSearch(announcementSearch.trim());
      setAnnouncementPage(1);
    }, 220);
    return () => window.clearTimeout(timer);
  }, [announcementSearch]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedExamSearch(examSearch.trim());
      setExamPage(1);
    }, 220);
    return () => window.clearTimeout(timer);
  }, [examSearch]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedCertificateSearch(certificateSearch.trim());
      setCertificatePage(1);
    }, 220);
    return () => window.clearTimeout(timer);
  }, [certificateSearch]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedPayrollSearch(payrollSearch.trim());
      setPayrollPage(1);
    }, 220);
    return () => window.clearTimeout(timer);
  }, [payrollSearch]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedAuditSearch(auditSearch.trim());
      setAuditPage(1);
    }, 220);
    return () => window.clearTimeout(timer);
  }, [auditSearch]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedProfileSearch(profileSearch.trim());
      setProfilePage(1);
    }, 220);
    return () => window.clearTimeout(timer);
  }, [profileSearch]);

  const {
    data: summaryData,
    isLoading: summaryLoading,
    error: summaryError,
  } = useQuery({
    queryKey: queryKeys.adminSummary(user?.id),
    queryFn: () => apiFetch<AdminSummaryData>('/api/admin/dashboard/summary'),
  });

  const studentsList = useAdminList<AdminStudentItem>('students', {
    page: studentPage,
    limit: ADMIN_PAGE_LIMIT,
    q: debouncedStudentSearch,
    enabled: activeTab === 'students' && studentsSubTab === 'students',
  });

  const enrollmentsList = useAdminList<AdminEnrollmentItem>('enrollments', {
    page: enrollmentPage,
    limit: ADMIN_PAGE_LIMIT,
    q: debouncedEnrollmentSearch,
    enabled: activeTab === 'students' && studentsSubTab === 'students',
  });

  const teachersList = useAdminList<AdminTeacherItem>('teachers', {
    page: teacherPage,
    limit: ADMIN_PAGE_LIMIT,
    q: debouncedTeacherSearch,
    enabled: activeTab === 'teachers' && teachersSubTab === 'teachers',
  });

  const coursesList = useAdminList<AdminCourseCardItem>('courses', {
    page: coursePage,
    limit: ADMIN_PAGE_LIMIT,
    q: debouncedCourseSearch,
    enabled: activeTab === 'courses' && coursesSubTab === 'courses' && selectedCourseId === null,
  });

  const courseWorkspaceQuery = useQuery({
    queryKey: queryKeys.adminCourseWorkspace(selectedCourseId),
    queryFn: () => apiFetch<AdminCourseWorkspaceData>(`/api/admin/courses/${selectedCourseId}/workspace`),
    enabled: activeTab === 'courses' && coursesSubTab === 'courses' && selectedCourseId !== null,
  });

  const admissionsList = useAdminList<AdminAdmissionItem>('admissions', {
    page: admissionPage,
    limit: ADMIN_PAGE_LIMIT,
    q: debouncedAdmissionSearch,
    status: admissionFilter,
    enabled: activeTab === 'admissions',
  });

  const guardianReqsList = useAdminList<AdminGuardianRequestItem>('guardian-requests', {
    page: guardianReqPage,
    limit: ADMIN_PAGE_LIMIT,
    q: debouncedAdmissionSearch,
    status: admissionFilter,
    enabled: activeTab === 'admissions',
  });

  const announcementsList = useAdminList<AdminAnnouncementItem>('announcements', {
    page: announcementPage,
    limit: ADMIN_PAGE_LIMIT,
    q: debouncedAnnouncementSearch,
    enabled: activeTab === 'announcements' && announcementsSubTab === 'announcements',
  });

  const examsList = useAdminList<ManagedExamItem>('exams', {
    page: examPage,
    limit: ADMIN_PAGE_LIMIT,
    q: debouncedExamSearch,
    enabled: activeTab === 'exams' && examsSubTab === 'center',
  });

  const certificatesList = useAdminList<AdminCertificateItem>('certificates', {
    page: certificatePage,
    limit: ADMIN_PAGE_LIMIT,
    q: debouncedCertificateSearch,
    enabled: activeTab === 'exams' && examsSubTab === 'certificates',
  });

  const payrollList = useAdminList<AdminPayrollItem>('payroll', {
    page: payrollPage,
    limit: ADMIN_PAGE_LIMIT,
    q: debouncedPayrollSearch,
    enabled: activeTab === 'teachers' && teachersSubTab === 'payroll',
  });

  const auditLogsList = useAdminList<AdminAuditLogItem>('audit-logs', {
    page: auditPage,
    limit: ADMIN_PAGE_LIMIT,
    q: debouncedAuditSearch,
    action: auditActionFilter,
    enabled: activeTab === 'settings' && settingsSubTab === 'audit',
  });

  const profilesList = useAdminList<AdminProfileItem>('profiles', {
    page: profilePage,
    limit: ADMIN_PAGE_LIMIT,
    q: debouncedProfileSearch,
    enabled: activeTab === 'settings' && settingsSubTab === 'users',
  });

  useEffect(() => {
    const firstErr =
      summaryError ||
      studentsList.error ||
      enrollmentsList.error ||
      teachersList.error ||
      coursesList.error ||
      courseWorkspaceQuery.error ||
      admissionsList.error ||
      guardianReqsList.error ||
      announcementsList.error ||
      examsList.error ||
      certificatesList.error ||
      payrollList.error ||
      auditLogsList.error ||
      profilesList.error;
    if (firstErr) {
      toast(firstErr instanceof Error ? firstErr.message : 'Error', 'error');
    }
  }, [
    summaryError,
    studentsList.error,
    enrollmentsList.error,
    teachersList.error,
    coursesList.error,
    courseWorkspaceQuery.error,
    admissionsList.error,
    guardianReqsList.error,
    announcementsList.error,
    examsList.error,
    certificatesList.error,
    payrollList.error,
    auditLogsList.error,
    profilesList.error,
    toast,
  ]);

  const { data: launchStatus = null } = useQuery({
    queryKey: queryKeys.adminLaunchStatus,
    queryFn: () =>
      apiFetch<{
        supabaseConfigured: boolean;
        supabaseUrlPresent: boolean;
        supabaseAnonPresent: boolean;
        supabaseServiceRolePresent: boolean;
        viteSupabasePresent?: boolean;
        supabaseHost?: string | null;
        sessionSecretConfigured: boolean;
        demoLoginEnabled: boolean;
        nodeEnv: string;
        authConnected?: boolean;
        authUsersCount?: number;
        schemaApplied?: boolean;
        connectionError?: string | null;
      }>('/api/admin/launch-status'),
    enabled: activeTab === 'settings' && settingsSubTab === 'infra',
  });

  const { data: schemaData } = useQuery({
    queryKey: queryKeys.adminSchema,
    queryFn: () => apiFetch<{ sql: string }>('/api/admin/supabase-schema'),
    enabled: activeTab === 'settings' && settingsSubTab === 'infra',
    staleTime: Infinity,
  });
  const schemaSql = schemaData?.sql || '';

  const siteSettingsQuery = useQuery({
    queryKey: queryKeys.adminSiteSettings,
    queryFn: () => apiFetch<{ settings: PublicStatsConfig }>('/api/admin/site-settings'),
    enabled: activeTab === 'settings' && settingsSubTab === 'site',
  });

  useEffect(() => {
    if (siteSettingsQuery.data?.settings) {
      setSiteStatsDraft({
        show_strip: Boolean(siteSettingsQuery.data.settings.show_strip),
        show_students: Boolean(siteSettingsQuery.data.settings.show_students),
        show_teachers: Boolean(siteSettingsQuery.data.settings.show_teachers),
        show_courses: Boolean(siteSettingsQuery.data.settings.show_courses),
        show_lessons: Boolean(siteSettingsQuery.data.settings.show_lessons),
      });
    }
  }, [siteSettingsQuery.data]);

  const { data: communityData } = useQuery({
    queryKey: queryKeys.adminCommunity,
    queryFn: () => apiFetch<{ comments: CommunityComment[]; suggestions: AcademySuggestion[] }>('/api/admin/community'),
    enabled: activeTab === 'announcements' && announcementsSubTab === 'community',
  });

  const honorRollQuery = useQuery({
    queryKey: queryKeys.adminHonorRoll,
    queryFn: () => apiFetch<{ items: AdminHonorRollItem[]; studentOptions: HonorStudentOption[] }>('/api/admin/honor-roll'),
    enabled: activeTab === 'students' && studentsSubTab === 'honors',
  });



  const loadData = useCallback(() => {
    const refreshSummary = activeTab !== 'settings' || settingsSubTab !== 'site';
    if (refreshSummary) {
      void qc.invalidateQueries({ queryKey: queryKeys.adminSummary(user?.id) });
    }
    switch (activeTab) {
      case 'students':
        if (studentsSubTab === 'honors') {
          void qc.invalidateQueries({ queryKey: queryKeys.adminHonorRoll });
        } else {
          void qc.invalidateQueries({ queryKey: queryKeys.adminList('students') });
          void qc.invalidateQueries({ queryKey: queryKeys.adminList('enrollments') });
        }
        break;
      case 'teachers':
        if (teachersSubTab === 'payroll') {
          void qc.invalidateQueries({ queryKey: queryKeys.adminList('payroll') });
        } else {
          void qc.invalidateQueries({ queryKey: queryKeys.adminList('teachers') });
        }
        break;
      case 'courses':
        if (coursesSubTab === 'videos') {
          void qc.invalidateQueries({ queryKey: queryKeys.adminVideos });
        } else if (coursesSubTab === 'games') {
          void qc.invalidateQueries({ queryKey: queryKeys.adminSummary(user?.id) });
        } else if (selectedCourseId !== null) {
          void qc.invalidateQueries({ queryKey: queryKeys.adminCourseWorkspace(selectedCourseId) });
          void qc.invalidateQueries({ queryKey: queryKeys.adminList('courses'), refetchType: 'none' });
          void qc.invalidateQueries({ queryKey: queryKeys.adminList('exams'), refetchType: 'none' });
          void qc.invalidateQueries({ queryKey: queryKeys.adminList('enrollments'), refetchType: 'none' });
        } else {
          void qc.invalidateQueries({ queryKey: queryKeys.adminList('courses') });
        }
        break;
      case 'admissions':
        void qc.invalidateQueries({ queryKey: queryKeys.adminList('admissions') });
        void qc.invalidateQueries({ queryKey: queryKeys.adminList('guardian-requests') });
        void qc.invalidateQueries({ queryKey: queryKeys.adminList('students'), refetchType: 'none' });
        void qc.invalidateQueries({ queryKey: queryKeys.adminList('teachers'), refetchType: 'none' });
        void qc.invalidateQueries({ queryKey: queryKeys.adminList('enrollments'), refetchType: 'none' });
        void qc.invalidateQueries({ queryKey: queryKeys.adminList('profiles'), refetchType: 'none' });
        break;
      case 'announcements':
        if (announcementsSubTab === 'community') {
          void qc.invalidateQueries({ queryKey: queryKeys.adminCommunity });
        } else {
          void qc.invalidateQueries({ queryKey: queryKeys.adminList('announcements') });
        }
        break;
      case 'exams':
        if (examsSubTab === 'certificates') {
          void qc.invalidateQueries({ queryKey: queryKeys.adminList('certificates') });
        } else if (examsSubTab === 'center') {
          void qc.invalidateQueries({ queryKey: queryKeys.adminList('exams') });
        }
        break;
      case 'settings':
        if (settingsSubTab === 'users') {
          void qc.invalidateQueries({ queryKey: queryKeys.adminList('profiles') });
          void qc.invalidateQueries({ queryKey: queryKeys.adminList('students'), refetchType: 'none' });
          void qc.invalidateQueries({ queryKey: queryKeys.adminList('teachers'), refetchType: 'none' });
        } else if (settingsSubTab === 'audit') {
          void qc.invalidateQueries({ queryKey: queryKeys.adminList('audit-logs') });
        } else if (settingsSubTab === 'site') {
          void qc.invalidateQueries({ queryKey: queryKeys.adminSiteSettings });
        } else if (settingsSubTab === 'legal') {
          void qc.invalidateQueries({ queryKey: queryKeys.adminSummary(user?.id) });
        }
        break;
      default:
        break;
    }
    void qc.invalidateQueries({ queryKey: queryKeys.publicOverview, refetchType: 'none' });
  }, [
    qc,
    user?.id,
    activeTab,
    studentsSubTab,
    teachersSubTab,
    coursesSubTab,
    examsSubTab,
    announcementsSubTab,
    settingsSubTab,
    selectedCourseId,
  ]);

  const fetchLaunchStatus = useCallback(() => {
    void qc.invalidateQueries({ queryKey: queryKeys.adminLaunchStatus });
  }, [qc]);

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    const targetSnapshot = { ...deleteTarget };
    const deleteKey = `${targetSnapshot.type}:${String(targetSnapshot.id ?? '')}`;
    if (inFlightDeletesRef.current.has(deleteKey)) return;
    inFlightDeletesRef.current.add(deleteKey);
    setDeleteTarget(null);

    const summaryCacheKey = queryKeys.adminSummary(user?.id);
    const workspaceCacheKey = selectedCourseId ? queryKeys.adminCourseWorkspace(selectedCourseId) : null;

    const affectedResources: AdminListResource[] = [];
    if (targetSnapshot.type === 'students') affectedResources.push('students', 'enrollments');
    else if (targetSnapshot.type === 'teachers') affectedResources.push('teachers', 'courses');
    else if (targetSnapshot.type === 'courses') affectedResources.push('courses', 'enrollments');
    else if (targetSnapshot.type === 'announcements') affectedResources.push('announcements');
    else if (targetSnapshot.type === 'payroll') affectedResources.push('payroll');
    else if (targetSnapshot.type === 'revoked_certificate') affectedResources.push('certificates');
    else if (targetSnapshot.type === 'user') affectedResources.push('profiles');

    let previousSummary: AdminSummaryData | undefined;
    let previousWorkspace: AdminCourseWorkspaceData | undefined;
    const previousListSnapshots: Array<[readonly unknown[], AdminPaginatedResponse<Record<string, unknown>> | undefined]> = [];

    let endpoint = '';
    let successMsg = lang === 'ar' ? 'تم الحذف بنجاح' : 'Deleted successfully';

    switch (targetSnapshot.type) {
      case 'courses':
      case 'lessons':
        endpoint = `/api/admin/${targetSnapshot.type}/${targetSnapshot.id}`;
        successMsg = lang === 'ar' ? 'تمت الأرشفة والحذف بنجاح' : 'Record archived and logged';
        break;
      case 'teachers':
      case 'students':
        endpoint = `/api/admin/${targetSnapshot.type}/${targetSnapshot.id}`;
        successMsg = lang === 'ar'
          ? 'تم الحذف النهائي من الموقع وقاعدة البيانات وسجلات البريد'
          : 'Permanently deleted across database and authentication records';
        break;
      case 'revoked_certificate':
        endpoint = `/api/admin/certificates/${targetSnapshot.id}`;
        successMsg = lang === 'ar' ? 'تم حذف الشهادة الملغاة نهائياً' : 'Revoked certificate deleted';
        break;
      case 'announcements':
        endpoint = `/api/admin/announcements/${targetSnapshot.id}`;
        successMsg = lang === 'ar' ? 'تم حذف الإعلان وسجلاته بنجاح' : 'Announcement deleted';
        break;
      case 'payroll':
        endpoint = `/api/admin/payroll/${targetSnapshot.id}`;
        successMsg = lang === 'ar' ? 'تم حذف سجل الراتب بنجاح' : 'Payroll record deleted';
        break;
      case 'user':
        endpoint = `/api/admin/users/${targetSnapshot.id}`;
        successMsg = lang === 'ar'
          ? 'تم حذف الحساب نهائياً من النظام وسجلات الدخول'
          : 'User account permanently deleted';
        break;
    }

    try {
      await Promise.all([
        qc.cancelQueries({ queryKey: summaryCacheKey }),
        ...affectedResources.map((res) => qc.cancelQueries({ queryKey: queryKeys.adminList(res) })),
        ...(workspaceCacheKey ? [qc.cancelQueries({ queryKey: workspaceCacheKey })] : []),
      ]);

      previousSummary = qc.getQueryData<AdminSummaryData>(summaryCacheKey);
      previousWorkspace = workspaceCacheKey
        ? qc.getQueryData<AdminCourseWorkspaceData>(workspaceCacheKey)
        : undefined;

      for (const res of affectedResources) {
        const entries = qc.getQueriesData<AdminPaginatedResponse<Record<string, unknown>>>({
          queryKey: queryKeys.adminList(res),
        });
        for (const [key, val] of entries) {
          previousListSnapshots.push([key, val]);
        }
      }

      const numId = Number(targetSnapshot.id);
      const strId = String(targetSnapshot.id);

      // Optimistically update paginated list caches matching prefix
      for (const res of affectedResources) {
        qc.setQueriesData<AdminPaginatedResponse<Record<string, unknown>>>(
          { queryKey: queryKeys.adminList(res) },
          (curr) => {
            if (!curr) return curr;
            if (res === 'courses' && targetSnapshot.type === 'teachers') {
              return {
                ...curr,
                items: curr.items.map((c) => {
                  const nextCoIds = Array.isArray(c.co_teacher_ids)
                    ? (c.co_teacher_ids as number[]).filter((tid) => tid !== numId)
                    : c.co_teacher_ids;
                  return Number(c.teacher_id) === numId
                    ? { ...c, teacher_id: null, teacher_name_ar: null, co_teacher_ids: nextCoIds }
                    : { ...c, co_teacher_ids: nextCoIds };
                }),
              };
            }
            if (res === 'enrollments' && targetSnapshot.type === 'students') {
              const nextItems = curr.items.filter((e) => Number(e.student_id) !== numId);
              const removedCount = curr.items.length - nextItems.length;
              const nextTotal = Math.max(0, curr.total - removedCount);
              return {
                ...curr,
                items: nextItems,
                total: nextTotal,
                totalPages: Math.max(1, Math.ceil(nextTotal / curr.limit)),
              };
            }
            if (res === 'enrollments' && targetSnapshot.type === 'courses') {
              const nextItems = curr.items.filter((e) => Number(e.course_id) !== numId);
              const removedCount = curr.items.length - nextItems.length;
              const nextTotal = Math.max(0, curr.total - removedCount);
              return {
                ...curr,
                items: nextItems,
                total: nextTotal,
                totalPages: Math.max(1, Math.ceil(nextTotal / curr.limit)),
              };
            }
            const nextItems =
              res === 'profiles'
                ? curr.items.filter((item) => String(item.id) !== strId)
                : curr.items.filter((item) => Number(item.id) !== numId);
            const removedCount = curr.items.length - nextItems.length;
            const nextTotal = Math.max(0, curr.total - removedCount);
            return {
              ...curr,
              items: nextItems,
              total: nextTotal,
              totalPages: Math.max(1, Math.ceil(nextTotal / curr.limit)),
            };
          }
        );
      }

      // Optimistically update summary KPI counts, dropdown options, and chart
      if (previousSummary) {
        qc.setQueryData<AdminSummaryData>(summaryCacheKey, (curr) => {
          if (!curr) return curr;
          switch (targetSnapshot.type) {
            case 'students':
              return {
                ...curr,
                counts: { ...curr.counts, students: Math.max(0, curr.counts.students - 1) },
                options: {
                  ...curr.options,
                  students: curr.options.students.filter((s) => s.id !== numId),
                },
              };
            case 'teachers':
              return {
                ...curr,
                counts: { ...curr.counts, teachers: Math.max(0, curr.counts.teachers - 1) },
                options: {
                  ...curr.options,
                  teachers: curr.options.teachers.filter((t) => t.id !== numId),
                },
              };
            case 'courses':
              return {
                ...curr,
                counts: { ...curr.counts, courses: Math.max(0, curr.counts.courses - 1) },
                courseChart: curr.courseChart.filter((c) => c.id !== numId),
                options: {
                  ...curr.options,
                  courses: curr.options.courses.filter((c) => c.id !== numId),
                },
              };
            default:
              return curr;
          }
        });
      }

      // Optimistically update active course workspace cache when deleting lessons
      if (workspaceCacheKey && previousWorkspace && targetSnapshot.type === 'lessons') {
        qc.setQueryData<AdminCourseWorkspaceData>(workspaceCacheKey, (curr) => {
          if (!curr) return curr;
          return {
            ...curr,
            lessons: curr.lessons.filter((l) => l.id !== numId),
            lessonLinks: curr.lessonLinks.filter((ll) => ll.lesson_id !== numId),
          };
        });
      }

      const res = await apiFetch<{ ok?: boolean; warnings?: { cleanup_failed?: number } }>(endpoint, {
        method: 'DELETE',
      });
      toast(successMsg, 'success');
      const cleanupFailedCount = Number(res?.warnings?.cleanup_failed || 0);
      if (cleanupFailedCount > 0) {
        toast(
          lang === 'ar'
            ? `تم حذف السجل لكن تعذر إزالة ${cleanupFailedCount} ملفات من التخزين، يرجى مراجعة سجلات الخادم.`
            : `Record deleted, but ${cleanupFailedCount} file(s) could not be removed. Check server logs.`,
          'error'
        );
      }
      loadData();
    } catch (e: unknown) {
      for (const [key, snapshot] of previousListSnapshots) {
        qc.setQueryData(key, snapshot);
      }
      if (previousSummary !== undefined) {
        qc.setQueryData(summaryCacheKey, previousSummary);
      }
      if (workspaceCacheKey && previousWorkspace !== undefined) {
        qc.setQueryData(workspaceCacheKey, previousWorkspace);
      }
      toast(e instanceof Error ? e.message : 'Error', 'error');
      loadData();
    } finally {
      inFlightDeletesRef.current.delete(deleteKey);
    }
  };

  const getDeleteModalCopy = () => {
    if (!deleteTarget) return { title: undefined, description: undefined };
    const nameSuffix = deleteTarget.label ? ` (${deleteTarget.label})` : '';
    switch (deleteTarget.type) {
      case 'teachers':
        return {
          title: lang === 'ar' ? 'حذف المعلم نهائياً' : 'Permanently Delete Teacher',
          description:
            lang === 'ar'
              ? `هل أنت متأكد من الحذف النهائي للمعلم${nameSuffix}؟ سيتم حذف حسابه وبريده من الإعدادات والأدوار وقاعدة البيانات مع فك ارتباطه من الكورسات دون حذف الكورسات.`
              : `Permanently delete teacher${nameSuffix}? Their profile, auth email, and payouts will be removed while keeping courses intact.`,
        };
      case 'students':
        return {
          title: lang === 'ar' ? 'حذف الطالب نهائياً' : 'Permanently Delete Student',
          description:
            lang === 'ar'
              ? `هل أنت متأكد من الحذف النهائي للطالب${nameSuffix}؟ سيتم حذف سجلاته الدراسية واختباراته وشهاداته وبريده من الإعدادات والأدوار وقاعدة البيانات نهائياً.`
              : `Permanently delete student${nameSuffix}? All enrollments, exams, certificates, profile, and email records will be permanently removed.`,
        };
      case 'user':
        return {
          title: lang === 'ar' ? 'حذف الحساب نهائياً' : 'Permanently Delete User',
          description:
            lang === 'ar'
              ? `هل أنت متأكد من حذف الحساب${nameSuffix} نهائياً؟ سيتم مسح بيانات المستخدم وبريده بالكامل من الصلاحيات وقاعدة البيانات.`
              : `Permanently delete account${nameSuffix}? All profile, role, and email records will be removed.`,
        };
      case 'revoked_certificate':
        return {
          title: lang === 'ar' ? 'حذف الشهادة الملغاة' : 'Delete Revoked Certificate',
          description:
            lang === 'ar'
              ? `سيتم حذف الشهادة الملغاة${nameSuffix} نهائياً من قاعدة البيانات.`
              : `Permanently remove revoked certificate${nameSuffix} from the database.`,
        };
      case 'announcements':
        return {
          title: lang === 'ar' ? 'حذف الإعلان' : 'Delete Announcement',
          description:
            lang === 'ar'
              ? `سيتم حذف الإعلان${nameSuffix} وجميع سجلات استهدافه نهائياً.`
              : `Permanently delete announcement${nameSuffix} and its target records.`,
        };
      case 'payroll':
        return {
          title: lang === 'ar' ? 'حذف سجل الراتب' : 'Delete Payroll Record',
          description: deleteTarget.meta?.isPaid
            ? lang === 'ar'
              ? `تنبيه: تم تحديد هذا السجل${nameSuffix} كـ «تم الصرف» مسبقاً. هل تؤكد حذفه نهائياً من سجلات الرواتب؟`
              : `Warning: Payroll record${nameSuffix} is marked as PAID. Confirm permanent deletion?`
            : lang === 'ar'
            ? `هل تؤكد حذف سجل الراتب${nameSuffix} نهائياً؟`
            : `Confirm permanent deletion of payroll record${nameSuffix}?`,
        };
      case 'courses':
        return {
          title: lang === 'ar' ? 'حذف الدورة نهائياً' : 'Permanently Delete Course',
          description:
            lang === 'ar'
              ? `هل أنت متأكد من حذف الدورة${nameSuffix} نهائياً؟ سيتم حذف جميع الحصص والملفات والروابط والامتحانات المرتبطة بها من قاعدة البيانات.`
              : `Permanently delete course${nameSuffix}? All child lessons, materials, links, and exams will also be permanently deleted.`,
        };
      case 'lessons':
        return {
          title: lang === 'ar' ? 'حذف الحصة نهائياً' : 'Permanently Delete Lesson',
          description:
            lang === 'ar'
              ? `هل أنت متأكد من حذف الحصة${nameSuffix} نهائياً مع كافة روابطها ومرفقاتها؟`
              : `Permanently delete lesson${nameSuffix} along with its links and materials?`,
        };
      default:
        return { title: undefined, description: undefined };
    }
  };

  const deleteModalCopy = getDeleteModalCopy();
  const confirmDeleteModalNode = (
    <ConfirmDeleteModal
      open={Boolean(deleteTarget)}
      title={deleteModalCopy.title}
      description={deleteModalCopy.description}
      onConfirm={confirmDelete}
      onClose={() => setDeleteTarget(null)}
    />
  );

  const runWithAdminReauth = async (
    meta: { titleAr: string; titleEn: string; descriptionAr: string; descriptionEn: string },
    execute: (reauth: { confirmPassword?: string }) => Promise<void>
  ) => {
    try {
      await execute({});
    } catch (err: unknown) {
      if (
        err instanceof ApiError &&
        (err.code === 'REAUTH_PASSWORD_REQUIRED' || err.code === 'REAUTH_GOOGLE_REQUIRED')
      ) {
        setReauthPassword('');
        setShowReauthPassword(false);
        setReauthError(null);
        setReauthPrompt({
          mode: 'password',
          ...meta,
          execute,
        });
        return;
      }
      throw err;
    }
  };

  const adminReauthModalNode = reauthPrompt ? (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
      <Card className="w-full max-w-md p-6 space-y-4">
        <div className="flex items-start gap-3">
          <div className="p-2 rounded-xl bg-[#C98A1E]/15 text-[#C98A1E] shrink-0">
            <ShieldAlert className="w-5 h-5" />
          </div>
          <div className="space-y-1">
            <h3 className="text-base font-extrabold text-[#0F213E] dark:text-[#F8F5EC]">
              {lang === 'ar' ? reauthPrompt.titleAr : reauthPrompt.titleEn}
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              {lang === 'ar' ? reauthPrompt.descriptionAr : reauthPrompt.descriptionEn}
            </p>
          </div>
        </div>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            setReauthError(null);
            setReauthSubmitting(true);
            try {
              await reauthPrompt.execute({ confirmPassword: reauthPassword });
              setReauthPrompt(null);
              setReauthPassword('');
            } catch (err: unknown) {
              if (err instanceof ApiError && err.code === 'REAUTH_RATE_LIMITED') {
                setReauthError(
                  lang === 'ar'
                    ? 'تم تجاوز الحد المسموح لمحاولات التحقق الفاشلة. يرجى الانتظار 15 دقيقة قبل إعادة المحاولة.'
                    : 'Too many failed verification attempts. Please wait 15 minutes before retrying.'
                );
              } else if (err instanceof ApiError && err.code === 'REAUTH_INVALID_PASSWORD') {
                setReauthError(
                  lang === 'ar'
                    ? 'كلمة مرور المدير غير صحيحة. يرجى التأكد وإعادة المحاولة.'
                    : 'Administrator password verification failed.'
                );
              } else {
                setReauthError(err instanceof Error ? err.message : 'Verification failed');
              }
            } finally {
              setReauthSubmitting(false);
            }
          }}
          className="space-y-4"
        >
          <div className="space-y-1.5">
            <label className="text-xs font-bold">
              {lang === 'ar' ? 'أدخل كلمة مرور حسابك الإداري للتأكيد' : 'Enter your administrator password'}
            </label>
            <div className="relative">
              <input
                type={showReauthPassword ? 'text' : 'password'}
                dir="ltr"
                autoComplete="current-password"
                required
                autoFocus
                value={reauthPassword}
                onChange={(e) => setReauthPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-xl border border-[#D6CDB4] dark:border-[#294A7D] bg-[#FAF8F3] dark:bg-[#091529] pl-3.5 pr-10 py-2.5 text-sm"
              />
              <button
                type="button"
                onClick={() => setShowReauthPassword((v) => !v)}
                aria-label={showReauthPassword ? 'Hide password' : 'Show password'}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-[#0F213E] dark:hover:text-[#F8F5EC] cursor-pointer"
              >
                {showReauthPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {reauthError && (
            <p className="text-xs font-semibold text-red-600 dark:text-red-400">{reauthError}</p>
          )}

          <div className="flex items-center justify-end gap-2">
            <SecondaryButton
              type="button"
              disabled={reauthSubmitting}
              onClick={() => {
                setReauthPrompt(null);
                setReauthPassword('');
                setReauthError(null);
              }}
              className="text-xs"
            >
              {lang === 'ar' ? 'إلغاء' : 'Cancel'}
            </SecondaryButton>
            <PrimaryButton type="submit" disabled={reauthSubmitting} className="text-xs">
              {reauthSubmitting
                ? lang === 'ar' ? 'جاري التحقق...' : 'Verifying...'
                : lang === 'ar' ? 'تأكيد التنفيذ' : 'Confirm Action'}
            </PrimaryButton>
          </div>
        </form>
      </Card>
    </div>
  ) : null;

  if (activeTab === 'overview') {
    if (summaryLoading) return <LoadingState variant="dashboard" />;
    if (!summaryData) return null;
    const chartData = summaryData.courseChart.map((c) => ({
      name: c.title_ar.slice(0, 18),
      enrolled: c.enrolled_count,
      capacity: c.capacity,
    }));

    return (
      <div className="space-y-6">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <Card className="p-5"><div className="text-xs text-slate-500">{lang === 'ar' ? 'الطلاب' : 'Students'}</div><div className="text-3xl font-extrabold tabular-nums mt-1">{summaryData.counts.students}</div></Card>
          <Card className="p-5"><div className="text-xs text-slate-500">{lang === 'ar' ? 'المعلمون' : 'Teachers'}</div><div className="text-3xl font-extrabold tabular-nums mt-1">{summaryData.counts.teachers}</div></Card>
          <Card className="p-5"><div className="text-xs text-slate-500">{lang === 'ar' ? 'الكورسات' : 'Courses'}</div><div className="text-3xl font-extrabold tabular-nums mt-1">{summaryData.counts.courses}</div></Card>
          <Card className="p-5">
            <div className="text-xs text-slate-500">{lang === 'ar' ? 'طلبات معلقة' : 'Pending Admissions'}</div>
            <div className="text-3xl font-extrabold tabular-nums text-[#C98A1E] mt-1">
              {summaryData.counts.pendingAdmissions}
            </div>
          </Card>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <Card className="p-4 flex items-center justify-between">
            <span className="text-xs text-slate-500">{lang === 'ar' ? 'الدروس المجدولة' : 'Scheduled Lessons'}</span>
            <span className="text-xl font-extrabold tabular-nums">
              {summaryData.counts.lessons ?? summaryData.overview?.stats.lessons ?? 0}
            </span>
          </Card>
          <Card className="p-4 flex items-center justify-between">
            <span className="text-xs text-slate-500">{lang === 'ar' ? 'تصحيح اختبارات معلق' : 'Pending Exam Grading'}</span>
            <span className="text-xl font-extrabold tabular-nums text-[#C98A1E]">
              {summaryData.counts.pendingGrading}
            </span>
          </Card>
          <Card className="p-4 flex items-center justify-between">
            <span className="text-xs text-slate-500">{lang === 'ar' ? 'مقترحات بانتظار المراجعة' : 'Pending Suggestions'}</span>
            <span className="text-xl font-extrabold tabular-nums text-teal-700 dark:text-teal-400">
              {summaryData.counts.pendingSuggestions ?? 0}
            </span>
          </Card>
        </div>

        <Card className="p-6 space-y-4">
          <h2 className="text-lg font-extrabold">{lang === 'ar' ? 'الإشغال الفعلي للحلقات مقابل السعة' : 'Course Enrollment vs Capacity'}</h2>
          <div className="h-64 w-full" dir="ltr">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 12 }} />
                <Tooltip />
                <Bar dataKey="enrolled" name={lang === 'ar' ? 'المسجلون' : 'Enrolled'} fill="#0F766E" radius={[6, 6, 0, 0]} />
                <Bar dataKey="capacity" name={lang === 'ar' ? 'السعة' : 'Capacity'} fill="#D99B26" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        {/* Simple Director Quick Guide for Consolidated 8 Sections */}
        <Card className="p-6 space-y-4">
          <div className="space-y-1">
            <h2 className="text-lg font-extrabold flex items-center gap-2">
              <Info className="w-5 h-5 text-[#C98A1E]" />
              <span>{lang === 'ar' ? 'دليل المدير السريع — شرح أقسام الإدارة' : 'Quick Director Guide'}</span>
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              {lang === 'ar'
                ? 'تم ترتيب لوحة الإدارة في ثمانية أقسام واضحة تجمع المهام المتشابهة معاً لسهولة الوصول والمتابعة.'
                : 'Administration tools are organized into 8 streamlined sections for quick navigation.'}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {[
              {
                tab: 'admissions',
                sub: undefined,
                icon: UserPlus,
                titleAr: 'طلبات التقديم',
                titleEn: 'Admissions',
                descAr: 'قبول أو رفض طلبات انضمام الطلاب وأولياء الأمور وتفعيل حساباتهم تلقائياً.',
                descEn: 'Approve or reject new student and guardian requests.',
              },
              {
                tab: 'students',
                sub: 'students',
                icon: Users,
                titleAr: 'الطلاب ولوحة الشرف',
                titleEn: 'Students & Honor Roll',
                descAr: 'إدارة ملفات الطلاب، رموز الدخول السريع، ولوحة شرف الأوائل ونجوم الشهر.',
                descEn: 'Manage student profiles, PINs, enrollments, and Honor Roll.',
              },
              {
                tab: 'teachers',
                sub: 'teachers',
                icon: GraduationCap,
                titleAr: 'المعلمون والرواتب',
                titleEn: 'Teachers & Payroll',
                descAr: 'إضافة وتعديل هيئة التدريس، وإصدار واعتماد كشوف الرواتب الشهرية.',
                descEn: 'Manage teachers directory and monthly payroll sheets.',
              },
              {
                tab: 'courses',
                sub: 'courses',
                icon: BookOpen,
                titleAr: 'الكورسات والفيديو والألعاب',
                titleEn: 'Courses, Videos & Games',
                descAr: 'إدارة الحلقات والدروس، مكتبة الفيديوهات التعليمية والتوعوية، والألعاب.',
                descEn: 'Manage courses, YouTube video library, and educational games.',
              },
              {
                tab: 'courses',
                sub: 'videos',
                icon: Film,
                titleAr: 'فيديوهات تعليمية وتوعية',
                titleEn: 'Educational Videos',
                descAr: 'إضافة روابط يوتيوب لتعمل مباشرة داخل الموقع دون تحميل ثقيل.',
                descEn: 'Add academy YouTube videos for lightweight in-site playback.',
              },
              {
                tab: 'exams',
                sub: 'center',
                icon: ClipboardCheck,
                titleAr: 'الامتحانات والشهادات',
                titleEn: 'Exams & Certificates',
                descAr: 'إدارة الامتحانات، أسئلة اختبار تحديد المستوى، وإصدار الشهادات المعتمدة.',
                descEn: 'Manage exams, placement test questions, and certificates.',
              },
              {
                tab: 'announcements',
                sub: 'announcements',
                icon: Megaphone,
                titleAr: 'الإعلانات وآراء الأعضاء',
                titleEn: 'Announcements & Reviews',
                descAr: 'إرسال الإعلانات الموجهة، ومراجعة التقييمات والرد على مقترحات التطوير.',
                descEn: 'Send targeted alerts and moderate member reviews and ideas.',
              },
              {
                tab: 'settings',
                sub: 'site',
                icon: SlidersHorizontal,
                titleAr: 'الإعدادات والأمان والسياسات',
                titleEn: 'Settings & Security',
                descAr: 'التحكم في شريط أرقام الرئيسية، حسابات المديرين، السياسات، وسجل العمليات.',
                descEn: 'Homepage stats controls, roles, legal policies, and audit trail.',
              },
            ].map((item, idx) => {
              const Icon = item.icon;
              return (
                <button
                  key={`${item.tab}-${item.sub || idx}`}
                  type="button"
                  onClick={() => onNavigateSection?.(item.tab, item.sub)}
                  className="text-start rounded-xl border border-[#E5DEC9] dark:border-[#233C63] bg-[#FAF8F3] dark:bg-[#091529] hover:border-[#C98A1E] p-4 flex flex-col justify-between gap-3 transition-colors cursor-pointer group"
                >
                  <div className="space-y-2">
                    <div className="w-8 h-8 rounded-lg bg-white dark:bg-[#0F213E] border border-[#E5DEC9] dark:border-[#233C63] flex items-center justify-center text-[#0F766E] dark:text-[#2DD4BF]">
                      <Icon className="w-4 h-4" />
                    </div>
                    <div className="font-extrabold text-sm">{lang === 'ar' ? item.titleAr : item.titleEn}</div>
                    <p className="text-[11.5px] text-slate-600 dark:text-slate-300 leading-relaxed">
                      {lang === 'ar' ? item.descAr : item.descEn}
                    </p>
                  </div>
                  <div className="inline-flex items-center gap-1 text-[11px] font-bold text-[#C98A1E]">
                    <span>{lang === 'ar' ? 'فتح القسم' : 'Open Section'}</span>
                    <ArrowLeft className="w-3.5 h-3.5 rtl:rotate-0 ltr:rotate-180" />
                  </div>
                </button>
              );
            })}
          </div>
        </Card>
      </div>
    );
  }

  const openLinkAttachment = async (lk: { id: number; url: string }) => {
    try {
      let targetUrl = lk.url;
      if (lk.url.startsWith('storage://')) {
        const res = await apiFetch<{ url: string }>(`/api/lesson-links/${lk.id}/access`);
        targetUrl = res.url;
      }
      const a = document.createElement('a');
      a.href = targetUrl;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Unable to open attachment', 'error');
    }
  };

  const studentsSubTabsNode = (
    <div className="space-y-3">
      <AdminSubTabsBar
        tabs={[
          { id: 'students', label_ar: 'إدارة الطلاب والتسجيلات', label_en: 'Students & Enrollments', icon: Users },
          { id: 'honors', label_ar: 'لوحة الشرف والأوائل', label_en: 'Honor Roll & Stars', icon: Trophy },
        ]}
        active={studentsSubTab}
        onChange={(sub) => {
          const next = sub as 'students' | 'honors';
          setStudentsSubTab(next);
          onNavigateSection?.('students', next);
        }}
        lang={lang}
      />
      <AdminGuideBanner
        titleAr={studentsSubTab === 'honors' ? 'ما هو قسم لوحة الشرف والأوائل؟' : 'ما هو قسم إدارة الطلاب والتسجيلات؟'}
        titleEn={studentsSubTab === 'honors' ? 'About Honor Roll & Stars' : 'About Students & Enrollments'}
        descAr={
          studentsSubTab === 'honors'
            ? 'هنا تختار الطلاب المتميزين لعرضهم في صفحة «لوحة الشرف» العامة ضمن لوحة الأوائل أو نجوم الشهر مع احترام موافقة ولي الأمر على الظهور والصورة.'
            : 'هنا تضيف الطلاب الجدد أو تعدّل بياناتهم ومستوياتهم، وتُصدر رموز الدخول السريع (PIN)، وتربط كل طالب بالحلقة المناسبة له.'
        }
        descEn={
          studentsSubTab === 'honors'
            ? 'Select top achieving students and monthly stars to publish on the public Honor Roll page while respecting family consent.'
            : 'Add students, edit profiles and levels, issue quick PINs, and manage course enrollments.'
        }
        lang={lang}
      />
    </div>
  );

  const teachersSubTabsNode = (
    <div className="space-y-3">
      <AdminSubTabsBar
        tabs={[
          { id: 'teachers', label_ar: 'هيئة التدريس', label_en: 'Teachers Directory', icon: GraduationCap },
          { id: 'payroll', label_ar: 'الرواتب والمستحقات', label_en: 'Monthly Payroll', icon: Wallet },
        ]}
        active={teachersSubTab}
        onChange={(sub) => {
          const next = sub as 'teachers' | 'payroll';
          setTeachersSubTab(next);
          onNavigateSection?.('teachers', next);
        }}
        lang={lang}
      />
      <AdminGuideBanner
        titleAr={teachersSubTab === 'payroll' ? 'ما هو قسم الرواتب والمستحقات؟' : 'ما هو قسم هيئة التدريس؟'}
        titleEn={teachersSubTab === 'payroll' ? 'About Monthly Payroll' : 'About Teachers Directory'}
        descAr={
          teachersSubTab === 'payroll'
            ? 'هنا تُصدر كشوف الرواتب الشهرية للمعلمين (الأساسي والحوافز) وتؤكد حالة الصرف؛ ويمنع النظام تكرار الراتب لنفس المعلم في الشهر نفسه.'
            : 'هنا تضيف المعلمين والمعلمات وتحدّث تخصصاتهم ومؤهلاتهم وتتحكم في ظهورهم في صفحة المعلمين العامة.'
        }
        descEn={
          teachersSubTab === 'payroll'
            ? 'Issue monthly salary entries for teachers and track payout status without duplicates.'
            : 'Add teachers, edit bios and specialties, and toggle public directory visibility.'
        }
        lang={lang}
      />
    </div>
  );

  const coursesSubTabsNode = (
    <div className="space-y-3">
      <AdminSubTabsBar
        tabs={[
          { id: 'courses', label_ar: 'الحلقات والكورسات', label_en: 'Courses & Lessons', icon: BookOpen },
          { id: 'videos', label_ar: 'فيديوهات تعليمية وتوعية', label_en: 'Educational Videos', icon: Film },
          { id: 'games', label_ar: 'الألعاب التعليمية', label_en: 'Educational Games', icon: Gamepad2 },
        ]}
        active={coursesSubTab}
        onChange={(sub) => {
          const next = sub as 'courses' | 'videos' | 'games';
          setCoursesSubTab(next);
          if (next !== 'courses') setSelectedCourseId(null);
          onNavigateSection?.('courses', next);
        }}
        lang={lang}
      />
      {coursesSubTab === 'courses' && (
        <AdminGuideBanner
          titleAr="ما هو قسم الحلقات والكورسات؟"
          titleEn="About Courses & Lessons"
          descAr="هنا تنشئ الكورسات وتحدد أغلفتها ومعلميها، وتدخل لأي كورس لإضافة الدروس، روابط الحصص، ملفات PDF، والامتحانات الخاصة به."
          descEn="Create academy courses, upload covers, assign teachers, and open any course workspace to schedule lessons and materials."
          lang={lang}
        />
      )}
      {coursesSubTab === 'videos' && (
        <AdminGuideBanner
          titleAr="ما هو قسم «فيديوهات تعليمية وتوعية»؟"
          titleEn="About Educational & Awareness Videos"
          descAr="أضف روابط فيديوهات قناتكم على يوتيوب هنا لتظهر مرتبة في صفحة «فيديوهات تعليمية وتوعية»، وتشتغل مباشرة داخل الموقع دون مغادرة الزائر."
          descEn="Paste academy YouTube URLs to organize educational and awareness videos with direct in-site playback."
          lang={lang}
        />
      )}
      {coursesSubTab === 'games' && (
        <AdminGuideBanner
          titleAr="ما هو قسم الألعاب التعليمية؟"
          titleEn="About Educational Games"
          descAr="استعرض وجرّب الألعاب التعليمية التفاعلية المتوفرة للطلاب والزوار مثل حروف نور البيان وقصار السور والحساب الذهني."
          descEn="Preview the interactive educational games available to students and visitors."
          lang={lang}
        />
      )}
    </div>
  );

  const examsSubTabsNode = (
    <div className="space-y-3">
      <AdminSubTabsBar
        tabs={[
          { id: 'center', label_ar: 'الامتحانات والتصحيح', label_en: 'Exams & Grading', icon: ClipboardCheck },
          { id: 'placement', label_ar: 'اختبار تحديد المستوى', label_en: 'Placement Test CMS', icon: SlidersHorizontal },
          { id: 'certificates', label_ar: 'الشهادات المعتمدة', label_en: 'Certificates', icon: Award },
        ]}
        active={examsSubTab}
        onChange={(sub) => {
          const next = sub as 'center' | 'placement' | 'certificates';
          setExamsSubTab(next);
          onNavigateSection?.('exams', next);
        }}
        lang={lang}
      />
      <AdminGuideBanner
        titleAr={
          examsSubTab === 'placement'
            ? 'ما هو تعديل اختبار تحديد المستوى؟'
            : examsSubTab === 'certificates'
            ? 'ما هو قسم الشهادات المعتمدة؟'
            : 'ما هو قسم الامتحانات والتصحيح؟'
        }
        titleEn={
          examsSubTab === 'placement'
            ? 'About Placement Test CMS'
            : examsSubTab === 'certificates'
            ? 'About Official Certificates'
            : 'About Exams & Grading'
        }
        descAr={
          examsSubTab === 'placement'
            ? 'هنا تعدّل أسئلة اختبار تحديد المستوى المجاني الظاهر للزوار الجدد وتضبط درجات ترشيح كل مستوى.'
            : examsSubTab === 'certificates'
            ? 'هنا تصدر شهادات إتمام رسمية برقم تحقق فريد يمكن للأسرة تحميلها بصيغة PDF أو التحقق منها في الموقع العام.'
            : 'هنا تنشئ امتحانات الحلقات الإلكترونية وتصحّح إجابات الطلاب التي تتطلب مراجعة يدوية.'
        }
        descEn={
          examsSubTab === 'placement'
            ? 'Edit public placement assessment questions and score thresholds.'
            : examsSubTab === 'certificates'
            ? 'Issue verifiable PDF certificates with unique codes or revoke invalid ones.'
            : 'Create course exams and grade pending student submissions.'
        }
        lang={lang}
      />
    </div>
  );

  const announcementsSubTabsNode = (
    <div className="space-y-3">
      <AdminSubTabsBar
        tabs={[
          { id: 'announcements', label_ar: 'الإعلانات والتنبيهات', label_en: 'Announcements', icon: Megaphone },
          { id: 'community', label_ar: 'التعليقات والمقترحات', label_en: 'Reviews & Suggestions', icon: MessageSquare },
        ]}
        active={announcementsSubTab}
        onChange={(sub) => {
          const next = sub as 'announcements' | 'community';
          setAnnouncementsSubTab(next);
          onNavigateSection?.('announcements', next);
        }}
        lang={lang}
      />
      <AdminGuideBanner
        titleAr={announcementsSubTab === 'community' ? 'ما هو قسم التعليقات والمقترحات؟' : 'ما هو قسم الإعلانات والتنبيهات؟'}
        titleEn={announcementsSubTab === 'community' ? 'About Member Reviews & Suggestions' : 'About Announcements'}
        descAr={
          announcementsSubTab === 'community'
            ? 'هنا تراجع تقييمات النجوم الخمسة والتعليقات المنشورة في صفحة «آراء الأعضاء»، وترد عليها، وتحدّث حالة مقترحات التطوير.'
            : 'هنا ترسل تنبيهات وإعلانات رسمية تصل لإشعارات جميع الطلاب أو لطلاب حلقة محددة أو لطلاب معينين.'
        }
        descEn={
          announcementsSubTab === 'community'
            ? 'Moderate 5-star reviews, post official replies, and update development suggestion statuses.'
            : 'Send targeted announcements to all students, a specific course, or selected learners.'
        }
        lang={lang}
      />
    </div>
  );

  const settingsSubTabsNode = (
    <div className="space-y-3">
      <AdminSubTabsBar
        tabs={[
          { id: 'site', label_ar: 'إعدادات الصفحة الرئيسية', label_en: 'Homepage Settings', icon: SlidersHorizontal },
          { id: 'users', label_ar: 'المديرون والأدوار وكلمة المرور', label_en: 'Users, Roles & Passwords', icon: KeyRound },
          { id: 'legal', label_ar: 'الشروط والخصوصية', label_en: 'Terms & Privacy', icon: Scale },
          { id: 'audit', label_ar: 'سجل العمليات', label_en: 'Audit Logs', icon: History },
          { id: 'infra', label_ar: 'الربط التقني وقاعدة البيانات', label_en: 'Database & Launch', icon: Rocket },
        ]}
        active={settingsSubTab}
        onChange={(sub) => {
          const next = sub as 'site' | 'users' | 'legal' | 'audit' | 'infra';
          setSettingsSubTab(next);
          onNavigateSection?.('settings', next);
        }}
        lang={lang}
      />
      <AdminGuideBanner
        titleAr={
          settingsSubTab === 'site'
            ? 'شرح إعدادات الصفحة الرئيسية'
            : settingsSubTab === 'users'
            ? 'شرح إدارة المستخدمين والأدوار وكلمات المرور'
            : settingsSubTab === 'legal'
            ? 'شرح صفحة الشروط والخصوصية والاسترجاع'
            : settingsSubTab === 'audit'
            ? 'شرح سجل العمليات والرقابة'
            : 'شرح الربط التقني وقاعدة البيانات'
        }
        titleEn="Settings Guide"
        descAr={
          settingsSubTab === 'site'
            ? 'يتحكم هذا القسم في شريط الأرقام الذي يظهر للزوار في الصفحة الرئيسية: يمكنك إخفاء الشريط كاملاً أو إظهار رقم واحد أو أكثر حسب المرحلة الحالية للأكاديمية.'
            : settingsSubTab === 'users'
            ? 'يمكنك من هنا إضافة مدير شريك جديد، أو تغيير صلاحية أي مستخدم، أو إعادة تعيين كلمة مرور حساب، أو تغيير كلمة مرورك الشخصية (يتطلب تأكيداً أمنياً).'
            : settingsSubTab === 'legal'
            ? 'عدّل نصوص الشروط والأحكام وسياسة الخصوصية والاسترجاع؛ وتُحفظ التعديلات تلقائياً فور الضغط خارج مربع الكتابة.'
            : settingsSubTab === 'audit'
            ? 'سجل زمني محمي يسجّل كل الإجراءات الإدارية الحساسة وتاريخها ومن نفّذها، ولا يمكن تعديله أو حذفه لضمان الشفافية.'
            : 'يعرض هذا القسم جاهزية الربط مع خادم البيانات والمصادقة (Supabase) ويتيح للمبرمج مزامنة الحسابات أو تحميل ملف جداول قاعدة البيانات.'
        }
        descEn="Manage homepage stats visibility, accounts/roles, legal terms, audit trail, or database connection status."
        lang={lang}
      />
    </div>
  );

  if (activeTab === 'students' && studentsSubTab === 'students') {
    const levelOptions = summaryData?.levels || [];
    const courseOptions = summaryData?.options.courses || [];
    const studentOptions = summaryData?.options.students || [];

    const effectiveNewStudentCourseId = courseOptions.some((c) => String(c.id) === newStudent.course_id)
      ? newStudent.course_id
      : String(courseOptions[0]?.id || '');

    const createStudent = async (e: React.FormEvent) => {
      e.preventDefault();
      try {
        const createdName = newStudent.full_name_ar;
        const res = await apiFetch<{ student_code: string; student_pin?: string; temporary_password: string }>('/api/admin/students', {
          method: 'POST',
          body: JSON.stringify({
            ...newStudent,
            course_id: effectiveNewStudentCourseId || undefined,
          }),
        });
        if (res.student_pin) {
          setIssuedPinNotice([
            {
              student_code: res.student_code,
              full_name_ar: createdName,
              pin: res.student_pin,
            },
          ]);
        }
        toast(
          lang === 'ar'
            ? `تم إنشاء الطالب (${res.student_code})${res.student_pin ? ` — رمز التحقق (PIN): ${res.student_pin}` : ''} — كلمة المرور المؤقتة: ${res.temporary_password}`
            : `Student created (${res.student_code})${res.student_pin ? ` — PIN: ${res.student_pin}` : ''} — Temp password: ${res.temporary_password}`,
          'success'
        );
        setNewStudent({
          email: '',
          full_name_ar: '',
          age: '8',
          level_id: String(levelOptions[0]?.id || '1'),
          guardian_name: '',
          guardian_phone: '',
          guardian_email: '',
          course_id: String(courseOptions[0]?.id || ''),
        });
        loadData();
      } catch (err: unknown) {
        toast(err instanceof Error ? err.message : 'Error', 'error');
      }
    };

    const handleResetStudentPin = async (s: AdminStudentItem) => {
      setResettingPinStudentId(s.id);
      try {
        const res = await apiFetch<{ ok: boolean; student_code: string; full_name_ar: string; pin: string }>(
          `/api/admin/students/${s.id}/pin`,
          { method: 'POST', body: JSON.stringify({}) }
        );
        setIssuedPinNotice([
          {
            student_code: res.student_code,
            full_name_ar: res.full_name_ar || s.full_name_ar,
            pin: res.pin,
          },
        ]);
        toast(
          lang === 'ar'
            ? `تم إصدار رمز التحقق (PIN) للطالب ${s.full_name_ar}: ${res.pin}`
            : `Issued PIN for ${res.student_code}: ${res.pin}`,
          'success'
        );
        loadData();
      } catch (err) {
        toast(err instanceof Error ? err.message : 'Unable to issue PIN', 'error');
      } finally {
        setResettingPinStudentId(null);
      }
    };

    const handleIssueMissingPins = async () => {
      setIssuingMissingPins(true);
      try {
        const res = await apiFetch<{
          ok: boolean;
          count: number;
          issued: Array<{ id: number; student_code: string; full_name_ar: string; pin: string }>;
        }>('/api/admin/students/issue-missing-pins', { method: 'POST', body: JSON.stringify({}) });
        if (res.count === 0) {
          toast(
            lang === 'ar'
              ? 'جميع الطلاب لديهم رمز تحقق (PIN) مفعّل بالفعل.'
              : 'All existing students already have a PIN configured.',
            'info'
          );
        } else {
          setIssuedPinNotice(res.issued.map((x) => ({ student_code: x.student_code, full_name_ar: x.full_name_ar, pin: x.pin })));
          toast(
            lang === 'ar'
              ? `تم إصدار رموز تحقق (PIN) لـ ${res.count} طالب بنجاح`
              : `Issued PINs for ${res.count} students`,
            'success'
          );
          loadData();
        }
      } catch (err) {
        toast(err instanceof Error ? err.message : 'Unable to issue missing PINs', 'error');
      } finally {
        setIssuingMissingPins(false);
      }
    };

    const startEditStudent = (s: AdminStudentItem) => {
      setEditingStudentId(s.id);
      setEditingStudentPhotoUrl(s.photo_url || null);
      setStudentEdit({
        full_name_ar: s.full_name_ar || '',
        full_name_en: s.full_name_en || '',
        age: String(s.age || 8),
        level_id: String(s.level_id || 1),
        status: s.status || 'active',
        guardian_name: s.guardian_name || '',
        guardian_phone: s.guardian_phone || '',
        guardian_email: s.guardian_email || '',
        unlink_guardian_account: false,
      });
    };

    const uploadAdminStudentPhoto = async (studentId: number, file: File) => {
      if (file.size > 8 * 1024 * 1024) {
        toast(lang === 'ar' ? 'حجم الصورة يتجاوز 8 ميجابايت' : 'Image must be under 8 MB', 'error');
        return;
      }
      setUploadingStudentPhotoId(studentId);
      try {
        const base64Data = await compressImageFileToWebPDataUrl(file, {
          maxWidth: 512,
          maxHeight: 512,
          quality: 0.85,
        });
        const res = await apiFetch<{ ok: boolean; photo_url?: string }>(`/api/students/${studentId}/photo`, {
          method: 'POST',
          body: JSON.stringify({ base64Data }),
        });
        if (editingStudentId === studentId && res.photo_url) {
          setEditingStudentPhotoUrl(`${res.photo_url}${res.photo_url.includes('?') ? '&' : '?'}t=${Date.now()}`);
        }
        toast(lang === 'ar' ? 'تم رفع صورة الطالب وحفظها بنجاح' : 'Student photo uploaded', 'success');
        loadData();
      } catch (err) {
        toast(err instanceof Error ? err.message : 'Unable to upload photo', 'error');
      } finally {
        setUploadingStudentPhotoId(null);
      }
    };

    const deleteAdminStudentPhoto = async (studentId: number) => {
      setDeletingStudentPhotoId(studentId);
      try {
        await apiFetch(`/api/students/${studentId}/photo`, { method: 'DELETE' });
        if (editingStudentId === studentId) {
          setEditingStudentPhotoUrl(null);
        }
        toast(lang === 'ar' ? 'تم حذف صورة الطالب' : 'Student photo removed', 'info');
        loadData();
      } catch (err) {
        toast(err instanceof Error ? err.message : 'Unable to delete photo', 'error');
      } finally {
        setDeletingStudentPhotoId(null);
      }
    };

    const saveStudentEdit = async (e: React.FormEvent) => {
      e.preventDefault();
      if (!editingStudentId) return;
      try {
        await apiFetch(`/api/admin/students/${editingStudentId}`, {
          method: 'PATCH',
          body: JSON.stringify({
            ...studentEdit,
            age: Number(studentEdit.age),
            level_id: Number(studentEdit.level_id),
          }),
        });
        toast(lang === 'ar' ? 'تم تحديث بيانات الطالب وولي الأمر' : 'Student & guardian updated', 'success');
        setEditingStudentId(null);
        loadData();
      } catch (err) {
        toast(err instanceof Error ? err.message : 'Error', 'error');
      }
    };

    const updateLevel = async (studentId: number, levelId: number) => {
      await apiFetch(`/api/admin/students/${studentId}/level`, { method: 'PATCH', body: JSON.stringify({ level_id: levelId }) });
      toast(lang === 'ar' ? 'تم تحديث تصنيف الطالب' : 'Student level updated', 'success');
      loadData();
    };

    const updateStatus = async (studentId: number, status: 'active' | 'paused' | 'graduated') => {
      await apiFetch(`/api/admin/students/${studentId}`, { method: 'PATCH', body: JSON.stringify({ status }) });
      toast(lang === 'ar' ? 'تم تحديث حالة الطالب' : 'Student status updated', 'success');
      loadData();
    };

    const copyCode = async (code: string) => {
      try {
        await navigator.clipboard.writeText(code);
        toast(lang === 'ar' ? `تم نسخ الكود: ${code}` : `Copied: ${code}`, 'success');
      } catch {
        toast(code, 'info');
      }
    };

    const studentItems = studentsList.data?.items || [];
    const studentTotal = studentsList.data?.total ?? summaryData?.counts.students ?? 0;
    const studentTotalPages = studentsList.data?.totalPages ?? 1;

    const enrollmentItems = enrollmentsList.data?.items || [];
    const enrollmentTotal = enrollmentsList.data?.total ?? 0;
    const enrollmentTotalPages = enrollmentsList.data?.totalPages ?? 1;

    return (
      <div className="space-y-6">
        {studentsSubTabsNode}
        <Card className="p-6 space-y-4">
          <h2 className="text-lg font-extrabold">{lang === 'ar' ? 'إضافة طالب جديد وتسكينه' : 'Add & Classify Student'}</h2>
          <form onSubmit={createStudent} className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input placeholder={lang === 'ar' ? 'اسم الطالب' : 'Student Name'} value={newStudent.full_name_ar} onChange={(e) => setNewStudent({ ...newStudent, full_name_ar: e.target.value })} required className="rounded-xl border border-[#D6CDB4] dark:border-[#294A7D] bg-[#FAF8F3] dark:bg-[#091529] px-3 py-2 text-sm" />
            <input type="email" placeholder={lang === 'ar' ? 'البريد الإلكتروني للطالب' : 'Student Email'} value={newStudent.email} onChange={(e) => setNewStudent({ ...newStudent, email: e.target.value })} required className="rounded-xl border border-[#D6CDB4] dark:border-[#294A7D] bg-[#FAF8F3] dark:bg-[#091529] px-3 py-2 text-sm" />
            <input type="number" placeholder={lang === 'ar' ? 'العمر' : 'Age'} value={newStudent.age} onChange={(e) => setNewStudent({ ...newStudent, age: e.target.value })} required className="rounded-xl border border-[#D6CDB4] dark:border-[#294A7D] bg-[#FAF8F3] dark:bg-[#091529] px-3 py-2 text-sm tabular-nums" />
            <input placeholder={lang === 'ar' ? 'اسم ولي الأمر' : 'Guardian Name'} value={newStudent.guardian_name} onChange={(e) => setNewStudent({ ...newStudent, guardian_name: e.target.value })} className="rounded-xl border border-[#D6CDB4] dark:border-[#294A7D] bg-[#FAF8F3] dark:bg-[#091529] px-3 py-2 text-sm" />
            <input type="email" placeholder={lang === 'ar' ? 'بريد ولي الأمر (للربط بكود الطالب)' : 'Guardian Email (for parent signup)'} value={newStudent.guardian_email} onChange={(e) => setNewStudent({ ...newStudent, guardian_email: e.target.value })} className="rounded-xl border border-[#D6CDB4] dark:border-[#294A7D] bg-[#FAF8F3] dark:bg-[#091529] px-3 py-2 text-sm" />
            <PhoneInputWithCode
              value={newStudent.guardian_phone}
              onChange={(nextPhone) => setNewStudent({ ...newStudent, guardian_phone: nextPhone })}
              placeholder={lang === 'ar' ? 'هاتف ولي الأمر' : 'Guardian Phone'}
            />
            <select value={newStudent.level_id} onChange={(e) => setNewStudent({ ...newStudent, level_id: e.target.value })} className="rounded-xl border border-[#D6CDB4] dark:border-[#294A7D] bg-[#FAF8F3] dark:bg-[#091529] px-3 py-2 text-sm">
              {levelOptions.map((l) => <option key={l.id} value={l.id}>{l.name_ar}</option>)}
            </select>
            <select value={effectiveNewStudentCourseId} onChange={(e) => setNewStudent({ ...newStudent, course_id: e.target.value })} className="sm:col-span-2 rounded-xl border border-[#D6CDB4] dark:border-[#294A7D] bg-[#FAF8F3] dark:bg-[#091529] px-3 py-2 text-sm">
              {courseOptions.length === 0 ? (
                <option value="">{lang === 'ar' ? 'بدون حلقة (سيتم التسجيل لاحقاً)' : 'No course yet'}</option>
              ) : (
                courseOptions.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)
              )}
            </select>
            <div className="sm:col-span-3"><PrimaryButton type="submit">{lang === 'ar' ? 'إضافة الطالب' : 'Create Student'}</PrimaryButton></div>
          </form>
        </Card>

        {editingStudentId !== null && (
          <Card className="p-6 space-y-4 border-2 border-[#C98A1E]">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold">{lang === 'ar' ? 'تعديل بيانات الطالب وربط ولي الأمر' : 'Edit Student & Guardian Link'}</h3>
              <button type="button" onClick={() => setEditingStudentId(null)} className="text-xs text-slate-500 hover:underline cursor-pointer">
                {lang === 'ar' ? 'إغلاق' : 'Close'}
              </button>
            </div>
            <div className="p-4 rounded-xl bg-[#FAF8F3] dark:bg-[#091529] border border-[#E5DEC9] dark:border-[#233C63] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="w-14 h-14 rounded-full overflow-hidden border-2 border-[#C98A1E] bg-[#F2EFE6] dark:bg-[#13284A] flex items-center justify-center shrink-0">
                  {editingStudentPhotoUrl ? (
                    <img
                      src={editingStudentPhotoUrl}
                      alt={studentEdit.full_name_ar}
                      className="w-full h-full object-cover"
                      referrerPolicy="no-referrer"
                    />
                  ) : (
                    <User className="w-6 h-6 text-[#0F766E] dark:text-[#2DD4BF]" />
                  )}
                </div>
                <div className="space-y-0.5">
                  <div className="text-xs font-extrabold">{lang === 'ar' ? 'صورة الطالب الشخصية' : 'Student Photo'}</div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    {lang === 'ar' ? 'تظهر في بوابة الأسرة ولوحة الشرف عند اختياره.' : 'Shown in family portal & honor roll.'}
                  </div>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <label className="inline-flex items-center gap-1.5 rounded-xl bg-[#0F766E] hover:bg-[#0D625B] text-white px-3.5 py-2 text-xs font-bold cursor-pointer whitespace-nowrap">
                  <Camera className="w-3.5 h-3.5" />
                  <span>
                    {uploadingStudentPhotoId === editingStudentId
                      ? lang === 'ar'
                        ? 'جاري الرفع...'
                        : 'Uploading...'
                      : editingStudentPhotoUrl
                      ? lang === 'ar'
                        ? 'تحديث الصورة'
                        : 'Replace Photo'
                      : lang === 'ar'
                      ? 'رفع صورة'
                      : 'Upload Photo'}
                  </span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    disabled={uploadingStudentPhotoId === editingStudentId}
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      e.target.value = '';
                      if (f && editingStudentId) void uploadAdminStudentPhoto(editingStudentId, f);
                    }}
                  />
                </label>
                {editingStudentPhotoUrl && (
                  <SecondaryButton
                    type="button"
                    disabled={deletingStudentPhotoId === editingStudentId}
                    onClick={() => editingStudentId && void deleteAdminStudentPhoto(editingStudentId)}
                    className="text-xs text-red-600 dark:text-red-400 whitespace-nowrap"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>{lang === 'ar' ? 'حذف' : 'Remove'}</span>
                  </SecondaryButton>
                )}
              </div>
            </div>

            <form onSubmit={saveStudentEdit} className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input placeholder={lang === 'ar' ? 'الاسم بالعربية' : 'Arabic Name'} value={studentEdit.full_name_ar} onChange={(e) => setStudentEdit({ ...studentEdit, full_name_ar: e.target.value })} required className="rounded-xl border border-[#D6CDB4] dark:border-[#294A7D] bg-[#FAF8F3] dark:bg-[#091529] px-3 py-2 text-sm" />
              <input placeholder={lang === 'ar' ? 'الاسم بالإنجليزية' : 'English Name'} value={studentEdit.full_name_en} onChange={(e) => setStudentEdit({ ...studentEdit, full_name_en: e.target.value })} className="rounded-xl border border-[#D6CDB4] dark:border-[#294A7D] bg-[#FAF8F3] dark:bg-[#091529] px-3 py-2 text-sm" />
              <input type="number" placeholder={lang === 'ar' ? 'العمر' : 'Age'} value={studentEdit.age} onChange={(e) => setStudentEdit({ ...studentEdit, age: e.target.value })} required className="rounded-xl border border-[#D6CDB4] dark:border-[#294A7D] bg-[#FAF8F3] dark:bg-[#091529] px-3 py-2 text-sm tabular-nums" />
              <select value={studentEdit.level_id} onChange={(e) => setStudentEdit({ ...studentEdit, level_id: e.target.value })} className="rounded-xl border border-[#D6CDB4] dark:border-[#294A7D] bg-[#FAF8F3] dark:bg-[#091529] px-3 py-2 text-sm">
                {levelOptions.map((l) => <option key={l.id} value={l.id}>{l.name_ar}</option>)}
              </select>
              <select value={studentEdit.status} onChange={(e) => setStudentEdit({ ...studentEdit, status: e.target.value as 'active' | 'paused' | 'graduated' })} className="rounded-xl border border-[#D6CDB4] dark:border-[#294A7D] bg-[#FAF8F3] dark:bg-[#091529] px-3 py-2 text-sm">
                <option value="active">{lang === 'ar' ? 'نشط (active)' : 'Active'}</option>
                <option value="paused">{lang === 'ar' ? 'متوقف مؤقتاً (paused)' : 'Paused'}</option>
                <option value="graduated">{lang === 'ar' ? 'متخرج (graduated)' : 'Graduated'}</option>
              </select>
              <input placeholder={lang === 'ar' ? 'اسم ولي الأمر' : 'Guardian Name'} value={studentEdit.guardian_name} onChange={(e) => setStudentEdit({ ...studentEdit, guardian_name: e.target.value })} className="rounded-xl border border-[#D6CDB4] dark:border-[#294A7D] bg-[#FAF8F3] dark:bg-[#091529] px-3 py-2 text-sm" />
              <input type="email" placeholder={lang === 'ar' ? 'بريد ولي الأمر' : 'Guardian Email'} value={studentEdit.guardian_email} onChange={(e) => setStudentEdit({ ...studentEdit, guardian_email: e.target.value })} className="rounded-xl border border-[#D6CDB4] dark:border-[#294A7D] bg-[#FAF8F3] dark:bg-[#091529] px-3 py-2 text-sm" />
              <PhoneInputWithCode
                value={studentEdit.guardian_phone}
                onChange={(nextPhone) => setStudentEdit({ ...studentEdit, guardian_phone: nextPhone })}
                placeholder={lang === 'ar' ? 'هاتف ولي الأمر' : 'Guardian Phone'}
              />
              <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer px-2">
                <input type="checkbox" checked={studentEdit.unlink_guardian_account} onChange={(e) => setStudentEdit({ ...studentEdit, unlink_guardian_account: e.target.checked })} />
                <span>{lang === 'ar' ? 'إعادة ضبط ربط حساب ولي الأمر' : 'Reset guardian link'}</span>
              </label>
              <div className="sm:col-span-3 flex gap-2">
                <PrimaryButton type="submit">{lang === 'ar' ? 'حفظ التعديلات' : 'Save Changes'}</PrimaryButton>
                <SecondaryButton type="button" onClick={() => setEditingStudentId(null)}>{lang === 'ar' ? 'إلغاء' : 'Cancel'}</SecondaryButton>
              </div>
            </form>
          </Card>
        )}

        {issuedPinNotice && issuedPinNotice.length > 0 && (
          <Card className="p-5 border-2 border-[#0F766E] bg-[#0F766E]/5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-extrabold text-[#0F766E] dark:text-[#2DD4BF]">
                <KeyRound className="w-4 h-4" />
                <span>
                  {lang === 'ar'
                    ? 'بيانات الدخول الصادرة حديثاً (كود الطالب + رمز PIN) — احفظها وسلمها لولي الأمر'
                    : 'Newly Issued Student Code & 4-Digit PIN'}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setIssuedPinNotice(null)}
                className="text-xs font-bold text-slate-500 hover:underline cursor-pointer"
              >
                {lang === 'ar' ? 'إغلاق' : 'Dismiss'}
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {issuedPinNotice.map((item) => (
                <div
                  key={`${item.student_code}-${item.pin}`}
                  className="p-3 rounded-xl bg-white dark:bg-[#0F213E] border border-[#D6CDB4] dark:border-[#294A7D] flex items-center justify-between gap-2 text-xs"
                >
                  <div className="space-y-0.5 min-w-0">
                    <div className="font-bold truncate">{item.full_name_ar || item.student_code}</div>
                    <div className="font-mono-tabular text-slate-600 dark:text-slate-300">
                      {item.student_code} · PIN: <span className="font-extrabold text-[#0F766E] dark:text-[#2DD4BF]">{item.pin}</span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => void copyCode(`${item.student_code} | PIN: ${item.pin}`)}
                    className="p-1.5 rounded-lg border border-[#D6CDB4] dark:border-[#294A7D] hover:border-[#0F766E] cursor-pointer shrink-0"
                    title={lang === 'ar' ? 'نسخ الكود والرمز' : 'Copy Code & PIN'}
                  >
                    <Copy className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </Card>
        )}

        <AdminListSearchHeader
          search={studentSearch}
          onSearchChange={setStudentSearch}
          searchPlaceholder={lang === 'ar' ? 'ابحث باسم الطالب أو الكود أو بريد ولي الأمر...' : 'Search by name, code, or guardian email...'}
          total={studentTotal}
          isFetching={studentsList.isFetching}
          lang={lang}
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <SecondaryButton
                type="button"
                disabled={issuingMissingPins}
                className="text-xs"
                onClick={() => void handleIssueMissingPins()}
              >
                <KeyRound className="w-4 h-4" />
                <span>
                  {issuingMissingPins
                    ? lang === 'ar'
                      ? 'جاري الإصدار...'
                      : 'Issuing...'
                    : lang === 'ar'
                    ? 'إصدار PIN للطلاب بدون رمز'
                    : 'Issue Missing PINs'}
                </span>
              </SecondaryButton>
              <SecondaryButton
                type="button"
                className="text-xs"
                onClick={() =>
                  exportCsv(
                    'students.csv',
                    ['Student Code', 'Arabic Name', 'English Name', 'Age', 'Level', 'Status', 'PIN Configured', 'Honor Consent', 'Guardian', 'Guardian Email', 'Guardian Linked'],
                    studentItems.map((s) => [
                      s.student_code,
                      s.full_name_ar,
                      s.full_name_en,
                      s.age,
                      s.level_name_ar,
                      s.status,
                      s.has_pin ? 'Yes' : 'No',
                      s.honor_roll_consent ? 'Yes' : 'No',
                      s.guardian_name,
                      s.guardian_email,
                      s.guardian_linked ? 'Yes' : 'No',
                    ])
                  )
                }
              >
                <FileSpreadsheet className="w-4 h-4" />
                <span>{lang === 'ar' ? 'تصدير CSV' : 'Export CSV'}</span>
              </SecondaryButton>
            </div>
          }
        />

        {studentsList.isLoading && !studentsList.data ? (
          <AdminTableSkeleton rows={6} />
        ) : (
          <ResponsiveTable
            data={studentItems}
            emptyTitle={lang === 'ar' ? 'لا يوجد طلاب مطابقون' : 'No students found'}
            columns={[
              {
                key: 'code',
                header: lang === 'ar' ? 'الكود ورمز PIN' : 'Code & PIN',
                render: (r) => (
                  <div className="space-y-1">
                    <button
                      type="button"
                      onClick={() => void copyCode(r.student_code)}
                      className="inline-flex items-center gap-1 font-mono-tabular text-xs font-bold text-[#0F766E] dark:text-[#2DD4BF] hover:underline cursor-pointer"
                      title={lang === 'ar' ? 'نسخ الكود' : 'Copy Code'}
                    >
                      <span>{r.student_code}</span>
                      <Copy className="w-3 h-3" />
                    </button>
                    <div className="flex flex-wrap items-center gap-1 text-[10px] font-bold">
                      <span
                        className={`px-1.5 py-0.5 rounded ${
                          r.has_pin
                            ? 'bg-[#0F766E]/10 text-[#0F766E] dark:text-[#2DD4BF]'
                            : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                        }`}
                      >
                        {r.has_pin ? (lang === 'ar' ? 'PIN مفعّل' : 'PIN Set') : lang === 'ar' ? 'بدون PIN' : 'No PIN'}
                      </span>
                      {r.honor_roll_consent && (
                        <span className="px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-700 dark:text-emerald-300">
                          {lang === 'ar' ? 'موافق للشرف' : 'Honor OK'}
                        </span>
                      )}
                    </div>
                  </div>
                ),
              },
              {
                key: 'name',
                header: lang === 'ar' ? 'الطالب' : 'Student',
                render: (r) => (
                  <div className="flex items-center gap-2.5">
                    <span className="w-8 h-8 rounded-full overflow-hidden bg-[#F2EFE6] dark:bg-[#13284A] border border-[#D6CDB4] dark:border-[#294A7D] flex items-center justify-center shrink-0">
                      {r.photo_url ? (
                        <img src={r.photo_url} alt={r.full_name_ar} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                      ) : (
                        <User className="w-4 h-4 text-[#0F766E] dark:text-[#2DD4BF]" />
                      )}
                    </span>
                    <span className="font-bold">{r.full_name_ar}</span>
                  </div>
                ),
              },
              {
                key: 'guardian',
                header: lang === 'ar' ? 'ولي الأمر' : 'Guardian',
                render: (r) => (
                  <div className="text-xs space-y-0.5">
                    <div className="font-semibold">{r.guardian_name || '—'}</div>
                    <div className="text-slate-500 font-mono-tabular">
                      {r.guardian_email || '—'}{' '}
                      <span className={r.guardian_linked ? 'text-[#0F766E] dark:text-[#2DD4BF] font-bold' : 'text-[#C98A1E]'}>
                        ({r.guardian_linked ? (lang === 'ar' ? 'حساب مفعّل' : 'Linked') : lang === 'ar' ? 'بانتظار التسجيل' : 'Unlinked'})
                      </span>
                    </div>
                  </div>
                ),
              },
              {
                key: 'level',
                header: lang === 'ar' ? 'المستوى' : 'Level',
                render: (r) => (
                  <select
                    value={r.level_id}
                    onChange={(e) => updateLevel(r.id, Number(e.target.value))}
                    className="rounded-lg border border-[#D6CDB4] dark:border-[#294A7D] bg-[#FAF8F3] dark:bg-[#13284A] px-2 py-1 text-xs"
                  >
                    {levelOptions.map((l) => <option key={l.id} value={l.id}>{l.name_ar}</option>)}
                  </select>
                ),
              },
              {
                key: 'status',
                header: lang === 'ar' ? 'الحالة' : 'Status',
                render: (r) => (
                  <select
                    value={r.status || 'active'}
                    onChange={(e) => updateStatus(r.id, e.target.value as 'active' | 'paused' | 'graduated')}
                    className="rounded-lg border border-[#D6CDB4] dark:border-[#294A7D] bg-[#FAF8F3] dark:bg-[#13284A] px-2 py-1 text-xs"
                  >
                    <option value="active">{lang === 'ar' ? 'نشط' : 'Active'}</option>
                    <option value="paused">{lang === 'ar' ? 'متوقف' : 'Paused'}</option>
                    <option value="graduated">{lang === 'ar' ? 'متخرج' : 'Graduated'}</option>
                  </select>
                ),
              },
              {
                key: 'actions',
                header: '',
                align: 'end',
                render: (r) => (
                  <div className="inline-flex items-center gap-1">
                    <button
                      type="button"
                      disabled={resettingPinStudentId === r.id}
                      onClick={() => void handleResetStudentPin(r)}
                      className="p-1.5 text-[#C98A1E] hover:bg-[#C98A1E]/10 rounded-lg cursor-pointer"
                      title={lang === 'ar' ? 'إصدار أو تجديد رمز PIN' : 'Issue / Reset 4-Digit PIN'}
                    >
                      <KeyRound className="w-4 h-4" />
                    </button>
                    <button onClick={() => startEditStudent(r)} className="p-1.5 text-[#0F766E] dark:text-[#2DD4BF] hover:bg-[#0F766E]/10 rounded-lg cursor-pointer" title={lang === 'ar' ? 'تعديل' : 'Edit'}>
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button onClick={() => setDeleteTarget({ type: 'students', id: r.id, label: r.full_name_ar })} className="p-1.5 text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 rounded-lg cursor-pointer" title={lang === 'ar' ? 'حذف نهائي' : 'Permanent Delete'}>
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ),
              },
            ]}
          />
        )}

        <AdminListPagination
          page={studentPage}
          totalPages={studentTotalPages}
          total={studentTotal}
          limit={ADMIN_PAGE_LIMIT}
          isFetching={studentsList.isFetching}
          onPageChange={setStudentPage}
          lang={lang}
        />

        {/* Consolidated Course Enrollment & Levels Assignment */}
        <Card className="p-6 space-y-4">
          <div className="space-y-1">
            <h3 className="text-lg font-extrabold">{lang === 'ar' ? 'تسجيل الطلاب في الحلقات والمستويات' : 'Enroll Students into Courses'}</h3>
            <p className="text-xs text-slate-500">
              {lang === 'ar'
                ? 'ألحق أي طالب بحلقة دراسية مباشرة وراجع جميع التسجيلات النشطة.'
                : 'Enroll any student into an active course circle and manage current enrollments.'}
            </p>
          </div>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const sid = studentOptions.some((s) => String(s.id) === enrollPair.student_id)
                ? enrollPair.student_id
                : String(studentOptions[0]?.id || '');
              const cid = courseOptions.some((c) => String(c.id) === enrollPair.course_id)
                ? enrollPair.course_id
                : String(courseOptions[0]?.id || '');
              if (!sid || !cid) {
                toast(lang === 'ar' ? 'أضف طالباً وحلقة أولاً' : 'Add a student and course first', 'error');
                return;
              }
              try {
                await apiFetch('/api/admin/enrollments', { method: 'POST', body: JSON.stringify({ student_id: sid, course_id: cid }) });
                toast(lang === 'ar' ? 'تم تسجيل الطالب في الحلقة بنجاح' : 'Student enrolled in course', 'success');
                loadData();
              } catch (err) {
                toast(err instanceof Error ? err.message : 'Enrollment failed', 'error');
              }
            }}
            className="flex flex-wrap gap-3 items-center"
          >
            <select
              value={studentOptions.some((s) => String(s.id) === enrollPair.student_id) ? enrollPair.student_id : String(studentOptions[0]?.id || '')}
              onChange={(e) => setEnrollPair({ ...enrollPair, student_id: e.target.value })}
              className="rounded-xl border border-[#D6CDB4] dark:border-[#294A7D] bg-[#FAF8F3] dark:bg-[#091529] px-3 py-2 text-sm"
            >
              {studentOptions.length === 0 && <option value="">{lang === 'ar' ? 'لا يوجد طلاب' : 'No students'}</option>}
              {studentOptions.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
            </select>
            <select
              value={courseOptions.some((c) => String(c.id) === enrollPair.course_id) ? enrollPair.course_id : String(courseOptions[0]?.id || '')}
              onChange={(e) => setEnrollPair({ ...enrollPair, course_id: e.target.value })}
              className="rounded-xl border border-[#D6CDB4] dark:border-[#294A7D] bg-[#FAF8F3] dark:bg-[#091529] px-3 py-2 text-sm"
            >
              {courseOptions.length === 0 && <option value="">{lang === 'ar' ? 'لا توجد كورسات' : 'No courses'}</option>}
              {courseOptions.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
            </select>
            <PrimaryButton type="submit">{lang === 'ar' ? 'تأكيد التسجيل' : 'Enroll Student'}</PrimaryButton>
          </form>

          <AdminListSearchHeader
            search={enrollmentSearch}
            onSearchChange={setEnrollmentSearch}
            searchPlaceholder={lang === 'ar' ? 'ابحث باسم الطالب أو الحلقة...' : 'Search by student or course...'}
            total={enrollmentTotal}
            isFetching={enrollmentsList.isFetching}
            lang={lang}
          />

          {enrollmentsList.isLoading && !enrollmentsList.data ? (
            <AdminTableSkeleton rows={4} />
          ) : (
            <ResponsiveTable
              data={enrollmentItems}
              emptyTitle={lang === 'ar' ? 'لا توجد تسجيلات' : 'No enrollments'}
              columns={[
                { key: 'student', header: lang === 'ar' ? 'الطالب' : 'Student', render: (r) => r.student_name_ar },
                { key: 'course', header: lang === 'ar' ? 'الحلقة' : 'Course', render: (r) => r.course_title_ar },
                { key: 'status', header: lang === 'ar' ? 'الحالة' : 'Status', render: (r) => r.status },
              ]}
            />
          )}

          <AdminListPagination
            page={enrollmentPage}
            totalPages={enrollmentTotalPages}
            total={enrollmentTotal}
            limit={ADMIN_PAGE_LIMIT}
            isFetching={enrollmentsList.isFetching}
            onPageChange={setEnrollmentPage}
            lang={lang}
          />
        </Card>

        {confirmDeleteModalNode}
      </div>
    );
  }

  if (activeTab === 'teachers' && teachersSubTab === 'teachers') {
    const unlinkedAdmins = summaryData?.options.unlinkedAdmins || [];

    const createTeacher = async (e: React.FormEvent) => {
      e.preventDefault();
      try {
        await apiFetch<{ id: number }>('/api/admin/teachers', {
          method: 'POST',
          body: JSON.stringify(newTeacher),
        });
        toast(
          lang === 'ar' ? 'تمت إضافة المعلم بنجاح' : 'Teacher added successfully',
          'success'
        );
        setNewTeacher({ name_ar: '', phone: '', specialty_ar: '' });
        loadData();
      } catch (err: unknown) {
        toast(err instanceof Error ? err.message : 'Error', 'error');
      }
    };

    const linkAdminAsTeacher = async (profileId: string) => {
      setLinkingAdminTeacherId(profileId);
      try {
        await apiFetch('/api/admin/teachers/ensure-admin', {
          method: 'POST',
          body: JSON.stringify({ profile_id: profileId }),
        });
        toast(
          lang === 'ar'
            ? 'تمت إضافة المدير إلى قائمة المعلمين ويمكنه الآن تدريس الكورسات والحصص'
            : 'Director added to teachers list and ready to teach courses & lessons',
          'success'
        );
        loadData();
      } catch (err: unknown) {
        toast(err instanceof Error ? err.message : 'Error', 'error');
      } finally {
        setLinkingAdminTeacherId(null);
      }
    };

    const startEditTeacher = (t: AdminTeacherItem) => {
      setEditingTeacherId(t.id);
      setTeacherEdit({
        name_ar: t.name_ar || '',
        name_en: t.name_en || '',
        phone: t.phone || '',
        specialty_ar: t.specialty_ar || '',
        qualifications_ar: t.qualifications_ar || '',
        bio_ar: t.bio_ar || '',
        is_public: t.is_public !== false,
      });
    };

    const saveTeacherEdit = async (e: React.FormEvent) => {
      e.preventDefault();
      if (!editingTeacherId) return;
      try {
        await apiFetch(`/api/admin/teachers/${editingTeacherId}`, {
          method: 'PATCH',
          body: JSON.stringify(teacherEdit),
        });
        toast(lang === 'ar' ? 'تم تحديث بيانات المعلم' : 'Teacher updated', 'success');
        setEditingTeacherId(null);
        loadData();
      } catch (err) {
        toast(err instanceof Error ? err.message : 'Error', 'error');
      }
    };

    const teacherItems = teachersList.data?.items || [];
    const teacherTotal = teachersList.data?.total ?? summaryData?.counts.teachers ?? 0;
    const teacherTotalPages = teachersList.data?.totalPages ?? 1;

    return (
      <div className="space-y-6">
        {teachersSubTabsNode}
        {unlinkedAdmins.length > 0 && (
          <Card className="p-4 sm:p-5 border-2 border-[#0F766E]/40 bg-[#0F766E]/5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-1">
              <div className="text-sm font-extrabold text-[#0F213E] dark:text-[#F8F5EC]">
                {lang === 'ar' ? 'إضافة المدير كمعلم للتدريس بالحصص والكورسات' : 'Add Director as a Teacher'}
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-300">
                {lang === 'ar'
                  ? 'يمكنك إضافة حساب المدير إلى قائمة المعلمين بنقرة واحدة مع الاحتفاظ بكامل صلاحيات الإدارة.'
                  : 'Link an administrator account to the teachers list in one click while keeping full admin permissions.'}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {unlinkedAdmins.map((adm) => (
                <PrimaryButton
                  key={adm.profile_id}
                  type="button"
                  disabled={linkingAdminTeacherId === adm.profile_id}
                  onClick={() => void linkAdminAsTeacher(adm.profile_id)}
                  className="text-xs"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>
                    {linkingAdminTeacherId === adm.profile_id
                      ? lang === 'ar' ? 'جاري التفعيل...' : 'Linking...'
                      : lang === 'ar' ? `إضافة ${adm.full_name} كمعلم` : `Add ${adm.full_name} as Teacher`}
                  </span>
                </PrimaryButton>
              ))}
            </div>
          </Card>
        )}

        <Card className="p-6 space-y-4">
          <h2 className="text-lg font-extrabold">{lang === 'ar' ? 'إضافة معلم جديد (المدير فقط)' : 'Add Teacher (Admin Only)'}</h2>
          <form onSubmit={createTeacher} className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input
              placeholder={lang === 'ar' ? 'اسم المعلم *' : 'Teacher Name *'}
              value={newTeacher.name_ar}
              onChange={(e) => setNewTeacher({ ...newTeacher, name_ar: e.target.value })}
              required
              className="rounded-xl border border-[#D6CDB4] dark:border-[#294A7D] bg-[#FAF8F3] dark:bg-[#091529] px-3 py-2 text-sm"
            />
            <input
              type="tel"
              dir="ltr"
              placeholder={lang === 'ar' ? 'رقم الهاتف *' : 'Phone Number *'}
              value={newTeacher.phone}
              onChange={(e) => setNewTeacher({ ...newTeacher, phone: e.target.value })}
              required
              className="rounded-xl border border-[#D6CDB4] dark:border-[#294A7D] bg-[#FAF8F3] dark:bg-[#091529] px-3 py-2 text-sm font-mono-tabular text-start"
            />
            <input
              placeholder={lang === 'ar' ? 'المادة / التخصص *' : 'Subject / Specialty *'}
              value={newTeacher.specialty_ar}
              onChange={(e) => setNewTeacher({ ...newTeacher, specialty_ar: e.target.value })}
              required
              className="rounded-xl border border-[#D6CDB4] dark:border-[#294A7D] bg-[#FAF8F3] dark:bg-[#091529] px-3 py-2 text-sm"
            />
            <div className="sm:col-span-3">
              <PrimaryButton type="submit">{lang === 'ar' ? 'إضافة معلم' : 'Add Teacher'}</PrimaryButton>
            </div>
          </form>
        </Card>

        {editingTeacherId !== null && (
          <Card className="p-6 space-y-4 border-2 border-[#C98A1E]">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold">{lang === 'ar' ? 'تعديل بيانات المعلم' : 'Edit Teacher'}</h3>
              <button type="button" onClick={() => setEditingTeacherId(null)} className="text-xs text-slate-500 hover:underline cursor-pointer">
                {lang === 'ar' ? 'إغلاق' : 'Close'}
              </button>
            </div>
            <form onSubmit={saveTeacherEdit} className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input placeholder={lang === 'ar' ? 'اسم المعلم' : 'Teacher Name'} value={teacherEdit.name_ar} onChange={(e) => setTeacherEdit({ ...teacherEdit, name_ar: e.target.value })} required className="rounded-xl border border-[#D6CDB4] dark:border-[#294A7D] bg-[#FAF8F3] dark:bg-[#091529] px-3 py-2 text-sm" />
              <input type="tel" dir="ltr" placeholder={lang === 'ar' ? 'رقم الهاتف' : 'Phone Number'} value={teacherEdit.phone} onChange={(e) => setTeacherEdit({ ...teacherEdit, phone: e.target.value })} className="rounded-xl border border-[#D6CDB4] dark:border-[#294A7D] bg-[#FAF8F3] dark:bg-[#091529] px-3 py-2 text-sm font-mono-tabular text-start" />
              <input placeholder={lang === 'ar' ? 'المادة / التخصص' : 'Subject / Specialty'} value={teacherEdit.specialty_ar} onChange={(e) => setTeacherEdit({ ...teacherEdit, specialty_ar: e.target.value })} required className="rounded-xl border border-[#D6CDB4] dark:border-[#294A7D] bg-[#FAF8F3] dark:bg-[#091529] px-3 py-2 text-sm" />
              <input placeholder={lang === 'ar' ? 'الاسم بالإنجليزية (اختياري)' : 'English Name (optional)'} value={teacherEdit.name_en} onChange={(e) => setTeacherEdit({ ...teacherEdit, name_en: e.target.value })} className="rounded-xl border border-[#D6CDB4] dark:border-[#294A7D] bg-[#FAF8F3] dark:bg-[#091529] px-3 py-2 text-sm" />
              <input placeholder={lang === 'ar' ? 'المؤهلات (اختياري)' : 'Qualifications (optional)'} value={teacherEdit.qualifications_ar} onChange={(e) => setTeacherEdit({ ...teacherEdit, qualifications_ar: e.target.value })} className="rounded-xl border border-[#D6CDB4] dark:border-[#294A7D] bg-[#FAF8F3] dark:bg-[#091529] px-3 py-2 text-sm" />
              <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer px-2">
                <input type="checkbox" checked={teacherEdit.is_public} onChange={(e) => setTeacherEdit({ ...teacherEdit, is_public: e.target.checked })} />
                <span>{lang === 'ar' ? 'ظاهر في صفحة المعلمين العامة' : 'Visible publicly'}</span>
              </label>
              <textarea rows={2} placeholder={lang === 'ar' ? 'نبذة عن المعلم (اختياري)' : 'Bio (optional)'} value={teacherEdit.bio_ar} onChange={(e) => setTeacherEdit({ ...teacherEdit, bio_ar: e.target.value })} className="sm:col-span-3 rounded-xl border border-[#D6CDB4] dark:border-[#294A7D] bg-[#FAF8F3] dark:bg-[#091529] px-3 py-2 text-sm" />
              <div className="sm:col-span-3 flex gap-2">
                <PrimaryButton type="submit">{lang === 'ar' ? 'حفظ التعديلات' : 'Save Teacher'}</PrimaryButton>
                <SecondaryButton type="button" onClick={() => setEditingTeacherId(null)}>{lang === 'ar' ? 'إلغاء' : 'Cancel'}</SecondaryButton>
              </div>
            </form>
          </Card>
        )}

        <AdminListSearchHeader
          search={teacherSearch}
          onSearchChange={setTeacherSearch}
          searchPlaceholder={lang === 'ar' ? 'ابحث باسم المعلم أو رقم الهاتف أو المادة...' : 'Search by name, phone, or subject...'}
          total={teacherTotal}
          isFetching={teachersList.isFetching}
          lang={lang}
        />

        {teachersList.isLoading && !teachersList.data ? (
          <AdminTableSkeleton rows={6} />
        ) : (
          <ResponsiveTable
            data={teacherItems}
            emptyTitle={lang === 'ar' ? 'لا يوجد معلمون' : 'No teachers'}
            columns={[
              {
                key: 'name',
                header: lang === 'ar' ? 'المعلم' : 'Teacher',
                render: (r) => (
                  <span className="inline-flex items-center gap-2">
                    <span>{r.name_ar}</span>
                    {r.is_admin && (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-[#C98A1E]/15 text-[#C98A1E] border border-[#C98A1E]/30">
                        {lang === 'ar' ? 'المدير' : 'Director'}
                      </span>
                    )}
                  </span>
                ),
              },
              {
                key: 'phone',
                header: lang === 'ar' ? 'رقم الهاتف' : 'Phone',
                render: (r) => (
                  <span dir="ltr" className="font-mono-tabular text-xs">
                    {r.phone || '—'}
                  </span>
                ),
              },
              { key: 'spec', header: lang === 'ar' ? 'المادة / التخصص' : 'Subject', render: (r) => r.specialty_ar || '—' },
              {
                key: 'act',
                header: '',
                align: 'end',
                render: (r) => (
                  <div className="inline-flex items-center gap-1">
                    <button onClick={() => startEditTeacher(r)} className="p-1.5 text-[#0F766E] dark:text-[#2DD4BF] rounded-lg cursor-pointer" title={lang === 'ar' ? 'تعديل' : 'Edit'}>
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button onClick={() => setDeleteTarget({ type: 'teachers', id: r.id, label: r.name_ar })} className="p-1.5 text-red-600 rounded-lg cursor-pointer" title={lang === 'ar' ? 'حذف نهائي' : 'Permanent Delete'}>
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ),
              },
            ]}
          />
        )}

        <AdminListPagination
          page={teacherPage}
          totalPages={teacherTotalPages}
          total={teacherTotal}
          limit={ADMIN_PAGE_LIMIT}
          isFetching={teachersList.isFetching}
          onPageChange={setTeacherPage}
          lang={lang}
        />

        {confirmDeleteModalNode}
      </div>
    );
  }

  if (activeTab === 'courses' && coursesSubTab === 'videos') {
    return (
      <div className="space-y-6">
        {coursesSubTabsNode}
        <AdminVideosManager />
      </div>
    );
  }

  if (activeTab === 'courses' && coursesSubTab === 'courses') {
    const levelOptions = summaryData?.levels || [];
    const teacherOptions = summaryData?.options.teachers || [];
    const unlinkedAdminOptions = summaryData?.options.unlinkedAdmins || [];
    const courseOptions = summaryData?.options.courses || [];
    const studentOptions = summaryData?.options.students || [];

    const openCourseWorkspace = (
      c: AdminCourseCardItem,
      initialTab: 'lessons' | 'teaching' | 'exams' | 'settings' | 'students' = 'lessons'
    ) => {
      setSelectedCourseId(c.id);
      setCourseHubTab(initialTab);
      setCourseEdit({
        title_ar: c.title_ar || '',
        title_en: c.title_en || c.title_ar || '',
        description_ar: c.description_ar || '',
        level_id: String(c.level_id || 1),
        teacher_id: c.teacher_id ? String(c.teacher_id) : '',
        schedule_ar: c.schedule_ar || '',
        capacity: c.capacity && c.capacity > 0 ? String(c.capacity) : '',
        is_featured: Boolean(c.is_featured),
        co_teacher_ids: c.co_teacher_ids || [],
        co_teacher_admin_ids: [],
        cover_url: c.cover_url || '',
      });
      setCourseEnrollStudentId(String(studentOptions[0]?.id || ''));
      setAttachLessonId(null);
      setEditingLessonId(null);
      setTeachingLessonId('');
      setTeachingRecStudentId('');
      setTeachingEvalStudentId('');
    };

    const selectedCourse = selectedCourseId
      ? courseWorkspaceQuery.data?.course || coursesList.data?.items.find((c) => c.id === selectedCourseId) || null
      : null;

    if (selectedCourseId !== null && courseWorkspaceQuery.isLoading && !courseWorkspaceQuery.data) {
      return (
        <div className="space-y-6">
          <Card className="p-5 sm:p-6 flex items-center justify-between gap-4">
            <button
              type="button"
              onClick={() => setSelectedCourseId(null)}
              className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0F766E] dark:text-[#2DD4BF] hover:underline cursor-pointer"
            >
              <ArrowRight className="w-3.5 h-3.5" />
              <span>{lang === 'ar' ? 'العودة إلى قائمة كورساتي' : 'Back to My Courses'}</span>
            </button>
            {selectedCourse && <span className="font-extrabold text-sm truncate">{selectedCourse.title_ar}</span>}
          </Card>
          <LoadingState variant="dashboard" />
          {confirmDeleteModalNode}
        </div>
      );
    }

    if (selectedCourse && courseEdit) {
      const courseLessons = courseWorkspaceQuery.data?.lessons || [];
      const courseLessonLinks = courseWorkspaceQuery.data?.lessonLinks || [];
      const courseExams = courseWorkspaceQuery.data?.exams || [];
      const courseEnrollments = courseWorkspaceQuery.data?.enrollments || [];
      const courseAttendance = courseWorkspaceQuery.data?.attendance || [];
      const courseRecitations = courseWorkspaceQuery.data?.recitations || [];
      const courseEvaluations = courseWorkspaceQuery.data?.evaluations || [];
      const enrolledStudentIds = new Set(courseEnrollments.map((e) => e.student_id));
      const unenrolledStudents = studentOptions.filter((s) => !enrolledStudentIds.has(s.id));
      const currentCoverSrc = getCourseImageUrl(selectedCourse.title_ar, courseEdit.cover_url || selectedCourse.cover_url);
      const secondaryTeachers = (selectedCourse.co_teacher_names_ar || []).filter(Boolean);

      const activeTeachingLessonId =
        courseLessons.some((l) => String(l.id) === teachingLessonId)
          ? Number(teachingLessonId)
          : courseLessons[0]?.id ?? 0;
      const activeRecStudentId =
        courseEnrollments.some((e) => String(e.student_id) === teachingRecStudentId)
          ? Number(teachingRecStudentId)
          : courseEnrollments[0]?.student_id ?? 0;
      const activeEvalStudentId =
        courseEnrollments.some((e) => String(e.student_id) === teachingEvalStudentId)
          ? Number(teachingEvalStudentId)
          : courseEnrollments[0]?.student_id ?? 0;

      const saveCourseDetails = async (e: React.FormEvent) => {
        e.preventDefault();
        try {
          await apiFetch(`/api/admin/courses/${selectedCourse.id}`, {
            method: 'PATCH',
            body: JSON.stringify({
              title_ar: courseEdit.title_ar,
              title_en: courseEdit.title_en,
              description_ar: courseEdit.description_ar,
              level_id: Number(courseEdit.level_id),
              teacher_id: courseEdit.teacher_id || null,
              schedule_ar: courseEdit.schedule_ar,
              capacity: courseEdit.capacity.trim() ? Number(courseEdit.capacity) : 0,
              is_featured: courseEdit.is_featured,
              co_teacher_ids: courseEdit.co_teacher_ids.filter(
                (tid) => !courseEdit.teacher_id || tid !== Number(courseEdit.teacher_id)
              ),
              co_teacher_admin_ids: courseEdit.co_teacher_admin_ids.filter(
                (pid) => courseEdit.teacher_id !== `admin:${pid}`
              ),
              cover_url: courseEdit.cover_url || null,
            }),
          });
          setCourseEdit((prev) => (prev ? { ...prev, co_teacher_admin_ids: [] } : prev));
          toast(lang === 'ar' ? 'تم حفظ تعديلات الكورس والمعلمين بنجاح' : 'Course settings updated', 'success');
          loadData();
        } catch (err) {
          toast(err instanceof Error ? err.message : 'Error', 'error');
        }
      };

      const handleCourseCoverUpload = async (file: File) => {
        if (file.size > 5 * 1024 * 1024) {
          toast(lang === 'ar' ? 'الحد الأقصى لحجم صورة الكورس 5 ميجابايت' : 'Max cover size is 5 MB', 'error');
          return;
        }
        setUploadingCourseCover(true);
        try {
          const base64Data = await compressImageFileToWebPDataUrl(file, {
            maxWidth: 1280,
            maxHeight: 800,
            quality: 0.84,
          });
          const res = await apiFetch<{ cover_url: string }>(`/api/admin/courses/${selectedCourse.id}/cover`, {
            method: 'POST',
            body: JSON.stringify({ base64Data }),
          });
          setCourseEdit((prev) => (prev ? { ...prev, cover_url: res.cover_url } : prev));
          toast(lang === 'ar' ? 'تم تحديث صورة الكورس على الموقع' : 'Course cover updated', 'success');
          loadData();
        } catch (err) {
          toast(err instanceof Error ? err.message : 'Cover upload failed', 'error');
        } finally {
          setUploadingCourseCover(false);
        }
      };

      const applyPresetCourseCover = async (presetUrl: string) => {
        setUploadingCourseCover(true);
        try {
          const res = await apiFetch<{ cover_url: string }>(`/api/admin/courses/${selectedCourse.id}/cover`, {
            method: 'POST',
            body: JSON.stringify({ presetUrl }),
          });
          setCourseEdit((prev) => (prev ? { ...prev, cover_url: res.cover_url } : prev));
          toast(lang === 'ar' ? 'تم اختيار غلاف الكورس وحفظه' : 'Course cover updated', 'success');
          loadData();
        } catch (err) {
          toast(err instanceof Error ? err.message : 'Cover update failed', 'error');
        } finally {
          setUploadingCourseCover(false);
        }
      };

      const addCourseLesson = async (e: React.FormEvent) => {
        e.preventDefault();
        if (courseLessonForm.pendingPdfFile && courseLessonForm.pendingPdfFile.size > 8 * 1024 * 1024) {
          toast(lang === 'ar' ? 'الحد الأقصى لحجم ملف الدرس 8 ميجابايت' : 'Max PDF size is 8 MB', 'error');
          return;
        }
        setSavingCourseLesson(true);
        try {
          const hasPendingFile = Boolean(courseLessonForm.pendingPdfFile);
          const created = await apiFetch<{ id: number; notifiedStudents?: number }>('/api/admin/lessons', {
            method: 'POST',
            body: JSON.stringify({
              course_id: selectedCourse.id,
              title_ar: courseLessonForm.title_ar.trim(),
              weekday_ar: courseLessonForm.weekday_ar,
              lesson_date: courseLessonForm.lesson_date,
              start_time: courseLessonForm.start_time,
              duration_min: Number(courseLessonForm.duration_min || 45),
              objectives_ar: courseLessonForm.objectives_ar.trim(),
              live_url: courseLessonForm.live_url.trim(),
              teacher_id: courseLessonForm.teacher_id || null,
              is_published: hasPendingFile ? false : courseLessonForm.publishAndNotify,
              publish_and_notify: hasPendingFile ? false : courseLessonForm.publishAndNotify,
            }),
          });

          let notifiedCount = created.notifiedStudents || 0;

          if (courseLessonForm.pendingPdfFile) {
            const pdfFile = courseLessonForm.pendingPdfFile;
            const base64Data = await readFileAsDataUrl(pdfFile);
            await apiFetch(`/api/lessons/${created.id}/upload-material`, {
              method: 'POST',
              body: JSON.stringify({
                fileName: pdfFile.name,
                mimeType: pdfFile.type || 'application/pdf',
                base64Data,
                title_ar: pdfFile.name,
              }),
            });
            if (courseLessonForm.publishAndNotify) {
              const pubRes = await apiFetch<{ notifiedStudents: number }>(`/api/admin/lessons/${created.id}/publish`, {
                method: 'POST',
              });
              notifiedCount = pubRes.notifiedStudents || 0;
            }
          }

          toast(
            courseLessonForm.publishAndNotify
              ? lang === 'ar'
                ? `تم نشر الدرس بنجاح وإرسال إشعار لعدد (${notifiedCount}) من طلاب الكورس`
                : `Lesson published & notified ${notifiedCount} students`
              : lang === 'ar'
              ? 'تم حفظ الدرس كمسودة — يمكنك نشره للطلاب لاحقاً'
              : 'Lesson saved as draft',
            'success'
          );
          setCourseLessonForm({
            ...courseLessonForm,
            title_ar: '',
            objectives_ar: '',
            live_url: '',
            teacher_id: '',
            pendingPdfFile: null,
          });
          loadData();
        } catch (err) {
          toast(err instanceof Error ? err.message : 'Error adding lesson', 'error');
        } finally {
          setSavingCourseLesson(false);
        }
      };

      const publishExistingLesson = async (lessonId: number) => {
        setPublishingLessonId(lessonId);
        try {
          const res = await apiFetch<{ notifiedStudents: number }>(`/api/admin/lessons/${lessonId}/publish`, {
            method: 'POST',
          });
          toast(
            lang === 'ar'
              ? `تم نشر الدرس وإشعار (${res.notifiedStudents}) من طلاب الكورس وأولياء أمورهم`
              : `Lesson published & notified ${res.notifiedStudents} students`,
            'success'
          );
          loadData();
        } catch (err) {
          toast(err instanceof Error ? err.message : 'Publish failed', 'error');
        } finally {
          setPublishingLessonId(null);
        }
      };

      const saveLessonEdit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!editingLessonId) return;
        try {
          await apiFetch(`/api/admin/lessons/${editingLessonId}`, {
            method: 'PATCH',
            body: JSON.stringify({
              ...lessonEdit,
              teacher_id: lessonEdit.teacher_id || null,
              duration_min: Number(lessonEdit.duration_min || 45),
            }),
          });
          toast(lang === 'ar' ? 'تم تحديث بيانات الدرس' : 'Lesson updated', 'success');
          setEditingLessonId(null);
          loadData();
        } catch (err) {
          toast(err instanceof Error ? err.message : 'Error', 'error');
        }
      };

      const markCourseAttendance = async (
        studentId: number,
        status: 'present' | 'late' | 'excused' | 'absent'
      ) => {
        if (!activeTeachingLessonId) return;
        setSavingTeachingAction(true);
        try {
          await apiFetch('/api/teacher/attendance', {
            method: 'POST',
            body: JSON.stringify({
              lesson_id: activeTeachingLessonId,
              student_id: studentId,
              status,
              notes: '',
            }),
          });
          toast(lang === 'ar' ? 'تم تسجيل الحضور للطلاب بنجاح' : 'Attendance recorded', 'success');
          loadData();
        } catch (err) {
          toast(err instanceof Error ? err.message : 'Error', 'error');
        } finally {
          setSavingTeachingAction(false);
        }
      };

      const submitCourseRecitation = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!activeRecStudentId) return;
        setSavingTeachingAction(true);
        try {
          await apiFetch('/api/teacher/recitations', {
            method: 'POST',
            body: JSON.stringify({
              student_id: activeRecStudentId,
              course_id: selectedCourse.id,
              surah_name: teachingSurah,
              ayah_from: Number(teachingAyahFrom),
              ayah_to: Number(teachingAyahTo),
              tajweed_score: Number(teachingTajweed),
              memorization_score: Number(teachingMemScore),
              notes_ar: teachingRecNotes,
            }),
          });
          toast(lang === 'ar' ? 'تم تسجيل التسميع بنجاح' : 'Recitation logged', 'success');
          setTeachingRecNotes('');
          loadData();
        } catch (err) {
          toast(err instanceof Error ? err.message : 'Error', 'error');
        } finally {
          setSavingTeachingAction(false);
        }
      };

      const submitCourseEvaluation = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!activeEvalStudentId) return;
        setSavingTeachingAction(true);
        try {
          await apiFetch('/api/teacher/evaluations', {
            method: 'POST',
            body: JSON.stringify({
              student_id: activeEvalStudentId,
              course_id: selectedCourse.id,
              period: teachingEvalPeriod,
              behavior_score: Number(teachingBehavior),
              participation_score: Number(teachingPart),
              summary_ar: teachingEvalSummary,
              summary_en: teachingEvalSummary,
            }),
          });
          toast(lang === 'ar' ? 'تم حفظ التقييم التربوي بنجاح' : 'Evaluation saved', 'success');
          setTeachingEvalSummary('');
          loadData();
        } catch (err) {
          toast(err instanceof Error ? err.message : 'Error', 'error');
        } finally {
          setSavingTeachingAction(false);
        }
      };

      const addLessonAttachmentLink = async (e: React.FormEvent, lessonId: number) => {
        e.preventDefault();
        try {
          await apiFetch(`/api/lessons/${lessonId}/links`, {
            method: 'POST',
            body: JSON.stringify({
              link_type: attachForm.link_type,
              title_ar:
                attachForm.title_ar.trim() ||
                (attachForm.link_type === 'recording'
                  ? 'تسجيل المحاضرة'
                  : attachForm.link_type === 'material'
                  ? 'ملف الدرس'
                  : 'رابط الحصة المباشرة'),
              url: attachForm.url.trim(),
            }),
          });
          toast(lang === 'ar' ? 'تمت إضافة الرابط للدرس' : 'Link attached to lesson', 'success');
          setAttachForm({ link_type: 'recording', title_ar: '', url: '' });
          setAttachLessonId(null);
          loadData();
        } catch (err) {
          toast(err instanceof Error ? err.message : 'Error', 'error');
        }
      };

      const uploadMaterialFile = async (lessonId: number, file: File) => {
        if (file.size > 8 * 1024 * 1024) {
          toast(
            lang === 'ar'
              ? 'حجم الملف يتجاوز 8 ميجابايت. ارفع الفيديوهات على Google Drive / YouTube وأضف الرابط بدلاً من رفعه هنا.'
              : 'Max file size is 8 MB. Host videos on Google Drive / YouTube and paste the link.',
            'error'
          );
          return;
        }
        setUploadingMaterial(true);
        try {
          const base64Data = await readFileAsDataUrl(file);
          await apiFetch(`/api/lessons/${lessonId}/upload-material`, {
            method: 'POST',
            body: JSON.stringify({
              fileName: file.name,
              mimeType: file.type || 'application/octet-stream',
              base64Data,
              title_ar: attachForm.title_ar.trim() || file.name,
            }),
          });
          toast(lang === 'ar' ? 'تم رفع ملف الدرس وحفظه بأمان' : 'Lesson material uploaded', 'success');
          setAttachForm({ ...attachForm, title_ar: '' });
          loadData();
        } catch (err) {
          toast(err instanceof Error ? err.message : 'Upload failed', 'error');
        } finally {
          setUploadingMaterial(false);
        }
      };

      const deleteLink = async (linkId: number) => {
        try {
          await apiFetch(`/api/lesson-links/${linkId}`, { method: 'DELETE' });
          toast(lang === 'ar' ? 'تم حذف المرفق' : 'Attachment deleted', 'info');
          loadData();
        } catch (err) {
          toast(err instanceof Error ? err.message : 'Error', 'error');
        }
      };

      const quickEnroll = async (e: React.FormEvent) => {
        e.preventDefault();
        const targetStudentId =
          unenrolledStudents.some((s) => String(s.id) === courseEnrollStudentId)
            ? courseEnrollStudentId
            : String(unenrolledStudents[0]?.id || '');
        if (!targetStudentId) return;
        try {
          await apiFetch('/api/admin/enrollments', {
            method: 'POST',
            body: JSON.stringify({ student_id: Number(targetStudentId), course_id: selectedCourse.id }),
          });
          toast(lang === 'ar' ? 'تم إلحاق الطالب بالكورس' : 'Student enrolled', 'success');
          loadData();
        } catch (err) {
          toast(err instanceof Error ? err.message : 'Error', 'error');
        }
      };

      const removeEnrollment = async (enrollmentId: number) => {
        try {
          await apiFetch(`/api/admin/enrollments/${enrollmentId}`, { method: 'DELETE' });
          toast(lang === 'ar' ? 'تمت إزالة الطالب من الكورس' : 'Enrollment removed', 'info');
          loadData();
        } catch (err) {
          toast(err instanceof Error ? err.message : 'Error', 'error');
        }
      };

      return (
        <div className="space-y-6">
          {coursesSubTabsNode}
          {/* Course Hub Header */}
          <Card className="p-5 sm:p-6">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="flex items-start gap-4">
                <div className="w-24 h-16 rounded-xl overflow-hidden border border-[#E5DEC9] dark:border-[#233C63] shrink-0 bg-[#FAF8F3] dark:bg-[#091529]">
                  <ResilientImage
                    src={currentCoverSrc}
                    alt={selectedCourse.title_ar}
                    className="w-full h-full object-cover"
                    fallbackTitle={selectedCourse.title_ar}
                  />
                </div>
                <div className="space-y-1 min-w-0">
                  <button
                    type="button"
                    onClick={() => setSelectedCourseId(null)}
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0F766E] dark:text-[#2DD4BF] hover:underline cursor-pointer"
                  >
                    <ArrowRight className="w-3.5 h-3.5" />
                    <span>{lang === 'ar' ? 'العودة إلى قائمة كورساتي' : 'Back to My Courses'}</span>
                  </button>
                  <h2 className="text-xl sm:text-2xl font-extrabold truncate">{selectedCourse.title_ar}</h2>
                  <div className="text-xs text-slate-500 flex flex-wrap items-center gap-x-2 gap-y-1">
                    <span>
                      {lang === 'ar' ? 'المعلم الأساسي:' : 'Lead:'}{' '}
                      <strong className="text-[#0F213E] dark:text-[#F8F5EC]">
                        {selectedCourse.teacher_name_ar || (lang === 'ar' ? 'بدون معلم معيّن' : 'Unassigned')}
                      </strong>
                    </span>
                    {secondaryTeachers.length > 0 && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>
                          {lang === 'ar' ? 'معلمون مشاركون:' : 'Co-teachers:'} {secondaryTeachers.join('، ')}
                        </span>
                      </>
                    )}
                    <span aria-hidden="true">·</span>
                    <span>{selectedCourse.level_name_ar}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono-tabular font-bold text-[#C98A1E]">
                      {selectedCourse.capacity > 0 ? `${courseEnrollments.length}/${selectedCourse.capacity}` : courseEnrollments.length} {lang === 'ar' ? 'طالب' : 'enrolled'}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Hub Sub-Navigation Tabs */}
            <div className="mt-5 pt-4 border-t border-[#E5DEC9] dark:border-[#233C63] flex flex-wrap gap-2">
              {[
                {
                  id: 'lessons' as const,
                  label: lang === 'ar' ? `الدروس والنشر والملفات (${courseLessons.length})` : `Lessons & PDFs (${courseLessons.length})`,
                  icon: BookOpen,
                },
                {
                  id: 'teaching' as const,
                  label: lang === 'ar' ? 'الحضور والتسميع والتقييم' : 'Attendance & Teaching',
                  icon: CheckCircle2,
                },
                {
                  id: 'exams' as const,
                  label: lang === 'ar' ? `امتحانات الكورس (${courseExams.length})` : `Course Exams (${courseExams.length})`,
                  icon: ClipboardCheck,
                },
                {
                  id: 'settings' as const,
                  label: lang === 'ar' ? 'الصورة والإعدادات والمعلمون' : 'Cover, Settings & Teachers',
                  icon: ImagePlus,
                },
                {
                  id: 'students' as const,
                  label: lang === 'ar' ? `الطلاب المسجلون (${courseEnrollments.length})` : `Enrolled Students (${courseEnrollments.length})`,
                  icon: Users,
                },
              ].map((t) => {
                const Icon = t.icon;
                const active = courseHubTab === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setCourseHubTab(t.id)}
                    className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-extrabold transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#0F213E] text-white dark:bg-[#C98A1E] dark:text-white'
                        : 'bg-[#FAF8F3] dark:bg-[#091529] border border-[#E5DEC9] dark:border-[#233C63] text-[#0F213E] dark:text-[#F8F5EC] hover:border-[#C98A1E]'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    <span>{t.label}</span>
                  </button>
                );
              })}
            </div>
          </Card>

          {/* TAB 1: Lessons + Inline PDF + Weekly Day/Time + Publish & Notify */}
          {courseHubTab === 'lessons' && (
            <div className="space-y-6">
              <Card className="p-6 space-y-4">
                <div className="space-y-1">
                  <h3 className="text-base font-extrabold">
                    {lang === 'ar' ? 'إضافة درس جديد داخل الكورس (الرابط + ملف PDF + الموعد + النشر)' : 'Add Lesson, PDF & Live Link'}
                  </h3>
                  <p className="text-xs text-slate-500">
                    {lang === 'ar'
                      ? 'اكتب رقم وعنوان الدرس (مثل: الدرس الأول — مخارج الحروف)، وحدد اليوم والتاريخ والساعة وأرفق ملف PDF والرابط ليصل إشعار فوري لجميع طلاب هذا الكورس.'
                      : 'Add lesson title, schedule, live link and optional PDF to publish directly to enrolled students.'}
                  </p>
                </div>

                <form onSubmit={addCourseLesson} className="space-y-3 p-4 rounded-xl bg-[#FAF8F3] dark:bg-[#091529] border border-[#E5DEC9] dark:border-[#233C63]">
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    <div className="space-y-1 lg:col-span-2">
                      <label className="text-xs font-bold">{lang === 'ar' ? 'اسم الدرس (مثال: الدرس الأول — ...)' : 'Lesson Title *'}</label>
                      <input
                        placeholder={lang === 'ar' ? 'الدرس الأول: مدخل إلى المنهج' : 'Lesson 1: Introduction'}
                        value={courseLessonForm.title_ar}
                        onChange={(e) => setCourseLessonForm({ ...courseLessonForm, title_ar: e.target.value })}
                        required
                        className="w-full rounded-xl border border-[#D6CDB4] dark:border-[#294A7D] bg-white dark:bg-[#0F213E] px-3 py-2 text-sm"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs font-bold">{lang === 'ar' ? 'يوم الدرس في الأسبوع' : 'Day of Week'}</label>
                      <select
                        value={courseLessonForm.weekday_ar}
                        onChange={(e) => setCourseLessonForm({ ...courseLessonForm, weekday_ar: e.target.value })}
                        className="w-full rounded-xl border border-[#D6CDB4] dark:border-[#294A7D] bg-white dark:bg-[#0F213E] px-3 py-2 text-sm"
                      >
                        {WEEKDAY_OPTIONS_AR.map((day) => (
                          <option key={day} value={day}>{day}</option>
                        ))}
                      </select>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div className="space-y-1">
                        <label className="text-xs font-bold">{lang === 'ar' ? 'التاريخ' : 'Date'}</label>
                        <input
                          type="date"
                          value={courseLessonForm.lesson_date}
                          onChange={(e) => setCourseLessonForm({ ...courseLessonForm, lesson_date: e.target.value })}
                          required
                          className="w-full rounded-xl border border-[#D6CDB4] dark:border-[#294A7D] bg-white dark:bg-[#0F213E] px-2.5 py-2 text-xs font-mono-tabular"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-xs font-bold">{lang === 'ar' ? 'الساعة' : 'Time'}</label>
                        <input
                          type="time"
                          value={courseLessonForm.start_time}
                          onChange={(e) => setCourseLessonForm({ ...courseLessonForm, start_time: e.target.value })}
                          required
                          className="w-full rounded-xl border border-[#D6CDB4] dark:border-[#294A7D] bg-white dark:bg-[#0F213E] px-2.5 py-2 text-xs font-mono-tabular"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-4 gap-3 items-end">
                    <div className="space-y-1">
                      <label className="text-xs font-bold">{lang === 'ar' ? 'لينك الدرس (Zoom / Meet / Drive)' : 'Lesson Link (URL)'}</label>
                      <input
                        type="url"
                        dir="ltr"
                        placeholder="https://zoom.us/j/... أو رابط التسجيل"
                        value={courseLessonForm.live_url}
                        onChange={(e) => setCourseLessonForm({ ...courseLessonForm, live_url: e.target.value })}
                        className="w-full rounded-xl border border-[#D6CDB4] dark:border-[#294A7D] bg-white dark:bg-[#0F213E] px-3 py-2 text-xs"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs font-bold">{lang === 'ar' ? 'ملف الدرس PDF (اختياري — حتى 8 ميجا)' : 'Lesson PDF (optional, max 8 MB)'}</label>
                      <label className="flex items-center justify-between gap-2 rounded-xl border border-dashed border-[#C98A1E] bg-white dark:bg-[#0F213E] px-3 py-2 text-xs font-semibold cursor-pointer hover:bg-[#F2EFE6] dark:hover:bg-[#13284A]">
                        <span className="inline-flex items-center gap-2 truncate">
                          <Upload className="w-3.5 h-3.5 text-[#C98A1E] shrink-0" />
                          <span className="truncate">
                            {courseLessonForm.pendingPdfFile
                              ? courseLessonForm.pendingPdfFile.name
                              : lang === 'ar'
                              ? 'اختر ملف PDF للدرس...'
                              : 'Choose PDF file...'}
                          </span>
                        </span>
                        <input
                          type="file"
                          accept=".pdf,.png,.jpg,.jpeg,.webp,.doc,.docx,.ppt,.pptx"
                          className="hidden"
                          onChange={(e) =>
                            setCourseLessonForm({
                              ...courseLessonForm,
                              pendingPdfFile: e.target.files?.[0] || null,
                            })
                          }
                        />
                      </label>
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs font-bold">{lang === 'ar' ? 'معلم الحصة (اختياري)' : 'Lesson Teacher (opt)'}</label>
                      <select
                        value={courseLessonForm.teacher_id}
                        onChange={(e) => setCourseLessonForm({ ...courseLessonForm, teacher_id: e.target.value })}
                        className="w-full rounded-xl border border-[#D6CDB4] dark:border-[#294A7D] bg-white dark:bg-[#0F213E] px-3 py-2 text-xs"
                      >
                        <option value="">{lang === 'ar' ? 'معلم الكورس الافتراضي' : 'Default course teacher'}</option>
                        {teacherOptions.map((t) => (
                          <option key={t.id} value={String(t.id)}>{t.label}</option>
                        ))}
                        {unlinkedAdminOptions.map((a) => (
                          <option key={a.profile_id} value={`admin:${a.profile_id}`}>{a.label}</option>
                        ))}
                      </select>
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs font-bold">{lang === 'ar' ? 'ملاحظات أو ملخص الدرس' : 'Lesson Objectives'}</label>
                      <input
                        placeholder={lang === 'ar' ? 'مثال: حفظ صفحة ١٢ + حل الواجب' : 'Brief lesson summary'}
                        value={courseLessonForm.objectives_ar}
                        onChange={(e) => setCourseLessonForm({ ...courseLessonForm, objectives_ar: e.target.value })}
                        className="w-full rounded-xl border border-[#D6CDB4] dark:border-[#294A7D] bg-white dark:bg-[#0F213E] px-3 py-2 text-xs"
                      />
                    </div>
                  </div>

                  <div className="pt-2 flex flex-wrap items-center justify-between gap-3 border-t border-[#E5DEC9] dark:border-[#233C63]">
                    <label className="inline-flex items-center gap-2 text-xs font-bold cursor-pointer">
                      <input
                        type="checkbox"
                        checked={courseLessonForm.publishAndNotify}
                        onChange={(e) => setCourseLessonForm({ ...courseLessonForm, publishAndNotify: e.target.checked })}
                      />
                      <span>
                        {lang === 'ar'
                          ? `نشر الدرس فوراً وإرسال إشعار لكل الطلاب المشتركين في هذا الكورس (${courseEnrollments.length} طالب)`
                          : `Publish immediately & notify ${courseEnrollments.length} enrolled students`}
                      </span>
                    </label>
                    <PrimaryButton type="submit" disabled={savingCourseLesson} className="text-xs">
                      <Send className="w-3.5 h-3.5" />
                      <span>
                        {savingCourseLesson
                          ? lang === 'ar' ? 'جاري الحفظ والرفع...' : 'Saving...'
                          : courseLessonForm.publishAndNotify
                          ? lang === 'ar' ? 'إضافة ونشر الدرس للطلاب' : 'Publish Lesson'
                          : lang === 'ar' ? 'حفظ الدرس كمسودة' : 'Save Draft'}
                      </span>
                    </PrimaryButton>
                  </div>
                </form>

                {courseLessons.length === 0 ? (
                  <p className="text-sm text-slate-500 pt-2">
                    {lang === 'ar' ? 'لا توجد دروس في هذا الكورس بعد. أضف الدرس الأول بالأعلى.' : 'No lessons in this course yet.'}
                  </p>
                ) : (
                  <div className="space-y-3 pt-2">
                    {courseLessons.map((ls) => {
                      const links = courseLessonLinks.filter((lk) => lk.lesson_id === ls.id);
                      const isEditingThis = editingLessonId === ls.id;
                      const isAttachingThis = attachLessonId === ls.id;
                      const isPublished = ls.is_published !== false;

                      return (
                        <div key={ls.id} className="rounded-xl border border-[#E5DEC9] dark:border-[#233C63] p-4 space-y-3 bg-white dark:bg-[#0F213E]">
                          <div className="flex flex-wrap items-start justify-between gap-3">
                            <div className="space-y-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="font-bold text-sm">{ls.title_ar}</span>
                                <span
                                  className={`text-[11px] font-bold px-2 py-0.5 rounded-md border ${
                                    isPublished
                                      ? 'border-[#0F766E]/40 text-[#0F766E] dark:text-[#2DD4BF] bg-[#0F766E]/5'
                                      : 'border-[#C98A1E]/50 text-[#C98A1E] bg-[#C98A1E]/10'
                                  }`}
                                >
                                  {isPublished ? (lang === 'ar' ? 'منشور للطلاب' : 'Published') : (lang === 'ar' ? 'مسودة غير منشورة' : 'Draft')}
                                </span>
                                {ls.teacher_name_ar && (
                                  <span className="text-[11px] font-bold px-2 py-0.5 rounded-md bg-[#FAF8F3] dark:bg-[#13284A] border border-[#E5DEC9] dark:border-[#233C63]">
                                    {lang === 'ar' ? `المعلم: ${ls.teacher_name_ar}` : `Teacher: ${ls.teacher_name_ar}`}
                                  </span>
                                )}
                              </div>
                              <div className="text-xs font-mono-tabular text-[#0F766E] dark:text-[#2DD4BF] flex flex-wrap items-center gap-x-2">
                                {ls.weekday_ar && (
                                  <>
                                    <span className="font-bold">{ls.weekday_ar}</span>
                                    <span aria-hidden="true">·</span>
                                  </>
                                )}
                                <span>{ls.lesson_date} · {ls.start_time} ({ls.duration_min} {lang === 'ar' ? 'د' : 'm'})</span>
                              </div>
                              {ls.objectives_ar && <p className="text-xs text-slate-500">{ls.objectives_ar}</p>}
                            </div>
                            <div className="flex flex-wrap items-center gap-1.5">
                              <button
                                type="button"
                                disabled={publishingLessonId === ls.id}
                                onClick={() => void publishExistingLesson(ls.id)}
                                className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-bold bg-[#C98A1E] text-white hover:bg-[#B47A16] disabled:opacity-50 cursor-pointer"
                              >
                                <Send className="w-3.5 h-3.5" />
                                <span>
                                  {publishingLessonId === ls.id
                                    ? lang === 'ar' ? 'جاري النشر...' : 'Sending...'
                                    : isPublished
                                    ? lang === 'ar' ? 'إعادة إشعار الطلاب' : 'Re-notify'
                                    : lang === 'ar' ? 'نشر وإشعار الطلاب' : 'Publish & Notify'}
                                </span>
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setAttachLessonId(isAttachingThis ? null : ls.id);
                                  setAttachForm({ link_type: 'material', title_ar: '', url: '' });
                                }}
                                className="rounded-lg px-2.5 py-1.5 text-xs font-bold bg-[#0F766E] text-white hover:bg-[#0D625B] cursor-pointer"
                              >
                                {isAttachingThis ? (lang === 'ar' ? 'إغلاق المرفقات' : 'Close') : lang === 'ar' ? '+ PDF / لينك / تسجيل' : '+ PDF / Link'}
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  if (isEditingThis) {
                                    setEditingLessonId(null);
                                  } else {
                                    setEditingLessonId(ls.id);
                                    setLessonEdit({
                                      title_ar: ls.title_ar || '',
                                      weekday_ar: ls.weekday_ar || '',
                                      lesson_date: ls.lesson_date || '',
                                      start_time: ls.start_time || '',
                                      duration_min: String(ls.duration_min || 45),
                                      objectives_ar: ls.objectives_ar || '',
                                      teacher_id: ls.teacher_id ? String(ls.teacher_id) : '',
                                      is_published: ls.is_published !== false,
                                    });
                                  }
                                }}
                                className="p-1.5 rounded-lg text-[#0F766E] dark:text-[#2DD4BF] hover:bg-[#0F766E]/10 cursor-pointer"
                                title={lang === 'ar' ? 'تعديل الدرس' : 'Edit Lesson'}
                              >
                                <Pencil className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setDeleteTarget({ type: 'lessons', id: ls.id, label: ls.title_ar })}
                                className="p-1.5 rounded-lg text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
                                title={lang === 'ar' ? 'حذف الدرس' : 'Delete Lesson'}
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </div>

                          {links.length > 0 && (
                            <div className="flex flex-wrap gap-2">
                              {links.map((lk) => {
                                const Icon = lk.link_type === 'recording' ? PlayCircle : lk.link_type === 'material' ? FileText : Video;
                                const badgeLabel =
                                  lk.link_type === 'recording'
                                    ? lang === 'ar' ? 'تسجيل' : 'Rec'
                                    : lk.link_type === 'material'
                                    ? lang === 'ar' ? 'ملف' : 'File'
                                    : lang === 'ar' ? 'بث' : 'Live';
                                return (
                                  <div key={lk.id} className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5DEC9] dark:border-[#233C63] bg-[#FAF8F3] dark:bg-[#13284A] px-2.5 py-1 text-xs">
                                    <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-[#C98A1E]/20 text-[#C98A1E]">{badgeLabel}</span>
                                    <button
                                      type="button"
                                      onClick={() => void openLinkAttachment(lk)}
                                      className="inline-flex items-center gap-1 font-semibold hover:text-[#0F766E] cursor-pointer"
                                    >
                                      <Icon className="w-3.5 h-3.5" />
                                      <span>{lk.title_ar}</span>
                                      <ExternalLink className="w-3 h-3 opacity-60" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => void deleteLink(lk.id)}
                                      className="text-red-600 p-0.5 rounded hover:bg-red-100 dark:hover:bg-red-950/40 cursor-pointer"
                                      title={lang === 'ar' ? 'حذف المرفق' : 'Remove'}
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                );
                              })}
                            </div>
                          )}

                          {isEditingThis && (
                            <form onSubmit={saveLessonEdit} className="grid grid-cols-1 sm:grid-cols-4 gap-2.5 p-3 rounded-xl bg-[#FAF8F3] dark:bg-[#13284A] border border-[#E5DEC9] dark:border-[#233C63]">
                              <input value={lessonEdit.title_ar} onChange={(e) => setLessonEdit({ ...lessonEdit, title_ar: e.target.value })} required className="sm:col-span-2 rounded-xl border border-[#D6CDB4] dark:border-[#294A7D] bg-white dark:bg-[#091529] px-3 py-1.5 text-xs" />
                              <select value={lessonEdit.weekday_ar} onChange={(e) => setLessonEdit({ ...lessonEdit, weekday_ar: e.target.value })} className="rounded-xl border border-[#D6CDB4] dark:border-[#294A7D] bg-white dark:bg-[#091529] px-3 py-1.5 text-xs">
                                <option value="">{lang === 'ar' ? 'اليوم الأسبوعي...' : 'Weekday...'}</option>
                                {WEEKDAY_OPTIONS_AR.map((day) => (
                                  <option key={day} value={day}>{day}</option>
                                ))}
                              </select>
                              <div className="grid grid-cols-2 gap-1.5">
                                <input type="date" value={lessonEdit.lesson_date} onChange={(e) => setLessonEdit({ ...lessonEdit, lesson_date: e.target.value })} required className="rounded-xl border border-[#D6CDB4] dark:border-[#294A7D] bg-white dark:bg-[#091529] px-2 py-1.5 text-xs font-mono-tabular" />
                                <input type="time" value={lessonEdit.start_time} onChange={(e) => setLessonEdit({ ...lessonEdit, start_time: e.target.value })} required className="rounded-xl border border-[#D6CDB4] dark:border-[#294A7D] bg-white dark:bg-[#091529] px-2 py-1.5 text-xs font-mono-tabular" />
                              </div>
                              <select
                                value={lessonEdit.teacher_id}
                                onChange={(e) => setLessonEdit({ ...lessonEdit, teacher_id: e.target.value })}
                                className="rounded-xl border border-[#D6CDB4] dark:border-[#294A7D] bg-white dark:bg-[#091529] px-3 py-1.5 text-xs"
                              >
                                <option value="">{lang === 'ar' ? 'معلم الكورس الافتراضي' : 'Default course teacher'}</option>
                                {teacherOptions.map((t) => (
                                  <option key={t.id} value={String(t.id)}>{t.label}</option>
                                ))}
                                {unlinkedAdminOptions.map((a) => (
                                  <option key={a.profile_id} value={`admin:${a.profile_id}`}>{a.label}</option>
                                ))}
                              </select>
                              <input placeholder={lang === 'ar' ? 'ملاحظات الدرس' : 'Objectives'} value={lessonEdit.objectives_ar} onChange={(e) => setLessonEdit({ ...lessonEdit, objectives_ar: e.target.value })} className="rounded-xl border border-[#D6CDB4] dark:border-[#294A7D] bg-white dark:bg-[#091529] px-3 py-1.5 text-xs" />
                              <label className="inline-flex items-center gap-2 text-xs font-bold cursor-pointer px-2">
                                <input type="checkbox" checked={lessonEdit.is_published} onChange={(e) => setLessonEdit({ ...lessonEdit, is_published: e.target.checked })} />
                                <span>{lang === 'ar' ? 'منشور للطلاب' : 'Published'}</span>
                              </label>
                              <PrimaryButton type="submit" className="text-xs">{lang === 'ar' ? 'حفظ الدرس' : 'Save'}</PrimaryButton>
                            </form>
                          )}

                          {isAttachingThis && (
                            <div className="p-4 rounded-xl bg-[#FAF8F3] dark:bg-[#13284A] border border-[#C98A1E]/40 space-y-3">
                              <form onSubmit={(e) => addLessonAttachmentLink(e, ls.id)} className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
                                <select
                                  value={attachForm.link_type}
                                  onChange={(e) => setAttachForm({ ...attachForm, link_type: e.target.value as 'recording' | 'zoom' | 'meet' | 'material' })}
                                  className="rounded-xl border border-[#D6CDB4] dark:border-[#294A7D] bg-white dark:bg-[#091529] px-3 py-2 text-xs font-bold"
                                >
                                  <option value="recording">{lang === 'ar' ? 'تسجيل المحاضرة (Google Drive / YouTube)' : 'Recording URL'}</option>
                                  <option value="zoom">{lang === 'ar' ? 'رابط Zoom مباشر' : 'Live Zoom URL'}</option>
                                  <option value="meet">{lang === 'ar' ? 'رابط Google Meet' : 'Live Meet URL'}</option>
                                  <option value="material">{lang === 'ar' ? 'رابط ملف خارجي' : 'External Material URL'}</option>
                                </select>
                                <input
                                  placeholder={lang === 'ar' ? 'العنوان (مثال: تسجيل الحصة الأولى)' : 'Label'}
                                  value={attachForm.title_ar}
                                  onChange={(e) => setAttachForm({ ...attachForm, title_ar: e.target.value })}
                                  className="rounded-xl border border-[#D6CDB4] dark:border-[#294A7D] bg-white dark:bg-[#091529] px-3 py-2 text-xs"
                                />
                                <input
                                  type="url"
                                  required
                                  dir="ltr"
                                  placeholder="https://drive.google.com/file/..."
                                  value={attachForm.url}
                                  onChange={(e) => setAttachForm({ ...attachForm, url: e.target.value })}
                                  className="rounded-xl border border-[#D6CDB4] dark:border-[#294A7D] bg-white dark:bg-[#091529] px-3 py-2 text-xs"
                                />
                                <PrimaryButton type="submit" className="text-xs">{lang === 'ar' ? 'إضافة الرابط' : 'Add Link'}</PrimaryButton>
                              </form>
                              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#E5DEC9] dark:border-[#233C63] text-xs">
                                <span className="text-slate-500">
                                  {lang === 'ar'
                                    ? 'أو رفع ملف PDF / مستند / صورة مباشرة (حد أقصى 8 ميجا):'
                                    : 'Or upload PDF/worksheet directly (max 8 MB):'}
                                </span>
                                <label className="inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 bg-[#0F213E] text-white font-bold cursor-pointer hover:bg-[#19335E]">
                                  <Upload className="w-3.5 h-3.5" />
                                  <span>{uploadingMaterial ? (lang === 'ar' ? 'جاري الرفع...' : 'Uploading...') : lang === 'ar' ? 'رفع ملف PDF' : 'Upload File'}</span>
                                  <input
                                    type="file"
                                    className="hidden"
                                    accept=".pdf,.png,.jpg,.jpeg,.webp,.doc,.docx,.ppt,.pptx,.mp3,.m4a"
                                    disabled={uploadingMaterial}
                                    onChange={(e) => {
                                      const f = e.target.files?.[0];
                                      if (f) void uploadMaterialFile(ls.id, f);
                                      e.target.value = '';
                                    }}
                                  />
                                </label>
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </Card>
            </div>
          )}

          {/* TAB 1B: Direct Teaching (Attendance, Recitations & Evaluations) */}
          {courseHubTab === 'teaching' && (
            <div className="space-y-6">
              {courseEnrollments.length === 0 ? (
                <Card className="p-6 text-sm text-slate-500">
                  {lang === 'ar'
                    ? 'ألحق طلاباً بهذا الكورس أولاً من تبويب الطلاب المسجلين لتتمكن من تسجيل حضورهم وتسميعهم وتقييمهم.'
                    : 'Enroll students in this course first to record attendance, recitations, and evaluations.'}
                </Card>
              ) : (
                <>
                  {/* Attendance Card */}
                  <Card className="p-6 space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div>
                        <h3 className="text-base font-extrabold">{lang === 'ar' ? 'تحضير طلاب الحصة' : 'Lesson Attendance'}</h3>
                        <p className="text-xs text-slate-500">
                          {lang === 'ar' ? 'اختر الحصة وسجّل حضور أو غياب كل طالب مباشرة' : 'Select a lesson and mark attendance for enrolled students'}
                        </p>
                      </div>
                      {courseLessons.length > 0 && (
                        <select
                          value={String(activeTeachingLessonId)}
                          onChange={(e) => setTeachingLessonId(e.target.value)}
                          className="rounded-xl border border-[#D6CDB4] dark:border-[#294A7D] bg-[#FAF8F3] dark:bg-[#091529] px-3 py-2 text-xs font-bold"
                        >
                          {courseLessons.map((l) => (
                            <option key={l.id} value={String(l.id)}>
                              {l.lesson_date} · {l.title_ar}
                            </option>
                          ))}
                        </select>
                      )}
                    </div>

                    {courseLessons.length === 0 ? (
                      <p className="text-xs text-slate-500">
                        {lang === 'ar' ? 'أضف درساً أو حصة أولاً لتسجيل الحضور.' : 'Add a lesson first to mark attendance.'}
                      </p>
                    ) : (
                      <div className="space-y-2.5">
                        {courseEnrollments.map((en) => {
                          const existing = courseAttendance.find(
                            (a) => a.lesson_id === activeTeachingLessonId && a.student_id === en.student_id
                          );
                          return (
                            <div
                              key={en.id}
                              className="rounded-xl border border-[#E5DEC9] dark:border-[#233C63] p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-[#FAF8F3] dark:bg-[#091529]"
                            >
                              <div className="text-sm font-bold">{en.student_name_ar}</div>
                              <div className="flex flex-wrap gap-1.5">
                                {(['present', 'late', 'excused', 'absent'] as const).map((status) => (
                                  <button
                                    key={status}
                                    type="button"
                                    disabled={savingTeachingAction}
                                    onClick={() => void markCourseAttendance(en.student_id, status)}
                                    className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer border transition-colors ${
                                      existing?.status === status
                                        ? 'bg-[#0F766E] text-white border-[#0F766E]'
                                        : 'bg-white dark:bg-[#0F213E] border-[#D6CDB4] dark:border-[#294A7D] hover:border-[#C98A1E]'
                                    }`}
                                  >
                                    {status === 'present'
                                      ? lang === 'ar' ? 'حاضر' : 'Present'
                                      : status === 'late'
                                      ? lang === 'ar' ? 'متأخر' : 'Late'
                                      : status === 'excused'
                                      ? lang === 'ar' ? 'بعذر' : 'Excused'
                                      : lang === 'ar' ? 'غائب' : 'Absent'}
                                  </button>
                                ))}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </Card>

                  {/* Recitation Logging Card */}
                  <Card className="p-6 space-y-4">
                    <h3 className="text-base font-extrabold">{lang === 'ar' ? 'تسجيل تسميع قرآن جديد للطلاب' : 'Log Student Recitation'}</h3>
                    <form onSubmit={submitCourseRecitation} className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div className="space-y-1">
                        <label className="text-xs font-bold">{lang === 'ar' ? 'الطالب' : 'Student'}</label>
                        <select
                          value={String(activeRecStudentId)}
                          onChange={(e) => setTeachingRecStudentId(e.target.value)}
                          className="w-full rounded-xl border border-[#D6CDB4] dark:border-[#294A7D] bg-[#FAF8F3] dark:bg-[#091529] px-3 py-2 text-sm"
                        >
                          {courseEnrollments.map((en) => (
                            <option key={en.student_id} value={String(en.student_id)}>{en.student_name_ar}</option>
                          ))}
                        </select>
                      </div>
                      <div className="space-y-1">
                        <label className="text-xs font-bold">{lang === 'ar' ? 'اسم السورة' : 'Surah'}</label>
                        <input value={teachingSurah} onChange={(e) => setTeachingSurah(e.target.value)} required className="w-full rounded-xl border border-[#D6CDB4] dark:border-[#294A7D] bg-[#FAF8F3] dark:bg-[#091529] px-3 py-2 text-sm" />
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <div className="space-y-1">
                          <label className="text-xs font-bold">{lang === 'ar' ? 'من آية' : 'From'}</label>
                          <input type="number" min={1} max={300} value={teachingAyahFrom} onChange={(e) => setTeachingAyahFrom(e.target.value)} required className="w-full rounded-xl border border-[#D6CDB4] dark:border-[#294A7D] bg-[#FAF8F3] dark:bg-[#091529] px-3 py-2 text-sm tabular-nums" />
                        </div>
                        <div className="space-y-1">
                          <label className="text-xs font-bold">{lang === 'ar' ? 'إلى آية' : 'To'}</label>
                          <input type="number" min={1} max={300} value={teachingAyahTo} onChange={(e) => setTeachingAyahTo(e.target.value)} required className="w-full rounded-xl border border-[#D6CDB4] dark:border-[#294A7D] bg-[#FAF8F3] dark:bg-[#091529] px-3 py-2 text-sm tabular-nums" />
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <div className="space-y-1">
                          <label className="text-xs font-bold">{lang === 'ar' ? 'التجويد %' : 'Tajweed %'}</label>
                          <input type="number" min={0} max={100} value={teachingTajweed} onChange={(e) => setTeachingTajweed(e.target.value)} required className="w-full rounded-xl border border-[#D6CDB4] dark:border-[#294A7D] bg-[#FAF8F3] dark:bg-[#091529] px-3 py-2 text-sm tabular-nums" />
                        </div>
                        <div className="space-y-1">
                          <label className="text-xs font-bold">{lang === 'ar' ? 'الحفظ %' : 'Mem %'}</label>
                          <input type="number" min={0} max={100} value={teachingMemScore} onChange={(e) => setTeachingMemScore(e.target.value)} required className="w-full rounded-xl border border-[#D6CDB4] dark:border-[#294A7D] bg-[#FAF8F3] dark:bg-[#091529] px-3 py-2 text-sm tabular-nums" />
                        </div>
                      </div>
                      <div className="sm:col-span-2 space-y-1">
                        <label className="text-xs font-bold">{lang === 'ar' ? 'ملاحظات المعلم' : 'Notes'}</label>
                        <input value={teachingRecNotes} onChange={(e) => setTeachingRecNotes(e.target.value)} placeholder={lang === 'ar' ? 'ملاحظات على الأداء والتجويد...' : 'Performance notes...'} className="w-full rounded-xl border border-[#D6CDB4] dark:border-[#294A7D] bg-[#FAF8F3] dark:bg-[#091529] px-3 py-2 text-sm" />
                      </div>
                      <div className="sm:col-span-3">
                        <PrimaryButton type="submit" disabled={savingTeachingAction} className="text-xs">
                          {lang === 'ar' ? 'حفظ سجل التسميع' : 'Save Recitation'}
                        </PrimaryButton>
                      </div>
                    </form>

                    {courseRecitations.length > 0 && (
                      <div className="pt-3 border-t border-[#E5DEC9] dark:border-[#233C63] space-y-2">
                        <div className="text-xs font-bold text-slate-500">{lang === 'ar' ? 'أحدث سجلات التسميع في الكورس:' : 'Recent Course Recitations:'}</div>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                          {courseRecitations.slice(0, 6).map((rec) => (
                            <div key={rec.id} className="rounded-lg border border-[#E5DEC9] dark:border-[#233C63] px-3 py-2 text-xs bg-[#FAF8F3] dark:bg-[#091529] flex items-center justify-between gap-2">
                              <span className="font-bold truncate">{rec.student_name_ar} · {rec.surah_name} ({rec.ayah_from}-{rec.ayah_to})</span>
                              <span className="font-mono-tabular text-[#0F766E] dark:text-[#2DD4BF] shrink-0">
                                {lang === 'ar' ? `حفظ ${rec.memorization_score}% · تجويد ${rec.tajweed_score}%` : `Mem ${rec.memorization_score}%`}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </Card>

                  {/* Evaluation Card */}
                  <Card className="p-6 space-y-4">
                    <h3 className="text-base font-extrabold">{lang === 'ar' ? 'تسجيل تقييم تربوي دوري' : 'Log Student Evaluation'}</h3>
                    <form onSubmit={submitCourseEvaluation} className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                      <div className="space-y-1">
                        <label className="text-xs font-bold">{lang === 'ar' ? 'الطالب' : 'Student'}</label>
                        <select
                          value={String(activeEvalStudentId)}
                          onChange={(e) => setTeachingEvalStudentId(e.target.value)}
                          className="w-full rounded-xl border border-[#D6CDB4] dark:border-[#294A7D] bg-[#FAF8F3] dark:bg-[#091529] px-3 py-2 text-sm"
                        >
                          {courseEnrollments.map((en) => (
                            <option key={en.student_id} value={String(en.student_id)}>{en.student_name_ar}</option>
                          ))}
                        </select>
                      </div>
                      <div className="space-y-1">
                        <label className="text-xs font-bold">{lang === 'ar' ? 'الفترة' : 'Period'}</label>
                        <input value={teachingEvalPeriod} onChange={(e) => setTeachingEvalPeriod(e.target.value)} required className="w-full rounded-xl border border-[#D6CDB4] dark:border-[#294A7D] bg-[#FAF8F3] dark:bg-[#091529] px-3 py-2 text-sm" />
                      </div>
                      <div className="space-y-1">
                        <label className="text-xs font-bold">{lang === 'ar' ? 'السلوك %' : 'Behavior %'}</label>
                        <input type="number" min={0} max={100} value={teachingBehavior} onChange={(e) => setTeachingBehavior(e.target.value)} required className="w-full rounded-xl border border-[#D6CDB4] dark:border-[#294A7D] bg-[#FAF8F3] dark:bg-[#091529] px-3 py-2 text-sm tabular-nums" />
                      </div>
                      <div className="space-y-1">
                        <label className="text-xs font-bold">{lang === 'ar' ? 'المشاركة %' : 'Participation %'}</label>
                        <input type="number" min={0} max={100} value={teachingPart} onChange={(e) => setTeachingPart(e.target.value)} required className="w-full rounded-xl border border-[#D6CDB4] dark:border-[#294A7D] bg-[#FAF8F3] dark:bg-[#091529] px-3 py-2 text-sm tabular-nums" />
                      </div>
                      <div className="sm:col-span-4 space-y-1">
                        <label className="text-xs font-bold">{lang === 'ar' ? 'ملخص التقييم التربوي' : 'Evaluation Summary'}</label>
                        <input value={teachingEvalSummary} onChange={(e) => setTeachingEvalSummary(e.target.value)} required placeholder={lang === 'ar' ? 'تقييم شامل لأداء الطالب والتزامه...' : 'Student progress summary...'} className="w-full rounded-xl border border-[#D6CDB4] dark:border-[#294A7D] bg-[#FAF8F3] dark:bg-[#091529] px-3 py-2 text-sm" />
                      </div>
                      <div className="sm:col-span-4">
                        <PrimaryButton type="submit" disabled={savingTeachingAction} className="text-xs">
                          {lang === 'ar' ? 'حفظ التقييم التربوي' : 'Save Evaluation'}
                        </PrimaryButton>
                      </div>
                    </form>

                    {courseEvaluations.length > 0 && (
                      <div className="pt-3 border-t border-[#E5DEC9] dark:border-[#233C63] space-y-2">
                        <div className="text-xs font-bold text-slate-500">{lang === 'ar' ? 'أحدث التقييمات:' : 'Recent Evaluations:'}</div>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                          {courseEvaluations.slice(0, 6).map((ev) => (
                            <div key={ev.id} className="rounded-lg border border-[#E5DEC9] dark:border-[#233C63] px-3 py-2 text-xs bg-[#FAF8F3] dark:bg-[#091529] space-y-0.5">
                              <div className="flex items-center justify-between font-bold">
                                <span>{ev.student_name_ar} · {ev.period}</span>
                                <span className="font-mono-tabular text-[#C98A1E]">{ev.behavior_score}% / {ev.participation_score}%</span>
                              </div>
                              <div className="text-slate-500 truncate">{ev.summary_ar}</div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </Card>
                </>
              )}
            </div>
          )}

          {/* TAB 2: Course Scoped Exams */}
          {courseHubTab === 'exams' && (
            <ExamCenter
              courses={courseOptions.map((c) => ({ id: c.id, title_ar: c.label }))}
              exams={courseExams}
              fixedCourseId={selectedCourse.id}
              onReload={loadData}
            />
          )}

          {/* TAB 3: Course Cover Image, Pricing, Metadata & Responsible Teachers */}
          {courseHubTab === 'settings' && (
            <div className="space-y-6">
              <Card className="p-6 space-y-5">
                <div className="space-y-1">
                  <h3 className="text-base font-extrabold">{lang === 'ar' ? 'صورة غلاف الكورس (تظهر في الرئيسية وبوابة الكورسات)' : 'Course Cover Image'}</h3>
                  <p className="text-xs text-slate-500">
                    {lang === 'ar'
                      ? 'ارفع صورة مخصصة من جهازك (PNG / JPG / WEBP حتى 5 ميجا) أو اختر من أغلفة الأكاديمية الجاهزة.'
                      : 'Upload a custom cover (max 5 MB) or pick an academy preset.'}
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-start">
                  <div className="md:col-span-4 space-y-2.5">
                    <div className="aspect-[16/10] w-full rounded-xl overflow-hidden border border-[#E5DEC9] dark:border-[#233C63] bg-[#FAF8F3] dark:bg-[#091529]">
                      <ResilientImage
                        src={currentCoverSrc}
                        alt={selectedCourse.title_ar}
                        className="w-full h-full object-cover"
                        fallbackTitle={selectedCourse.title_ar}
                      />
                    </div>
                    <label className="w-full inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold bg-[#0F213E] hover:bg-[#19335E] text-white cursor-pointer transition-colors">
                      <Upload className="w-4 h-4" />
                      <span>{uploadingCourseCover ? (lang === 'ar' ? 'جاري رفع الصورة...' : 'Uploading...') : lang === 'ar' ? 'رفع صورة جديدة من الجهاز' : 'Upload Custom Cover'}</span>
                      <input
                        type="file"
                        accept=".png,.jpg,.jpeg,.webp"
                        className="hidden"
                        disabled={uploadingCourseCover}
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) void handleCourseCoverUpload(f);
                          e.target.value = '';
                        }}
                      />
                    </label>
                  </div>

                  <div className="md:col-span-8 space-y-2">
                    <div className="text-xs font-bold text-slate-500">
                      {lang === 'ar' ? 'أو اختر غلافاً جاهزاً من مكتبة الأكاديمية:' : 'Or choose an academy preset cover:'}
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                      {PRESET_COURSE_COVERS.map((preset) => {
                        const isSelected = currentCoverSrc === preset.url;
                        return (
                          <button
                            key={preset.url}
                            type="button"
                            disabled={uploadingCourseCover}
                            onClick={() => void applyPresetCourseCover(preset.url)}
                            className={`text-start rounded-xl border overflow-hidden transition-all cursor-pointer ${
                              isSelected
                                ? 'border-2 border-[#C98A1E]'
                                : 'border-[#E5DEC9] dark:border-[#233C63] hover:border-[#0F766E]'
                            }`}
                          >
                            <div className="aspect-[16/10] w-full overflow-hidden bg-[#FAF8F3]">
                              <img src={preset.url} alt={preset.label_ar} loading="lazy" decoding="async" className="w-full h-full object-cover" />
                            </div>
                            <div className="px-2 py-1.5 text-[11px] font-bold flex items-center justify-between gap-1 truncate">
                              <span className="truncate">{lang === 'ar' ? preset.label_ar : preset.label_en}</span>
                              {isSelected && <Check className="w-3.5 h-3.5 text-[#C98A1E] shrink-0" />}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </Card>

              <Card className="p-6 space-y-5">
                <h3 className="text-base font-extrabold">{lang === 'ar' ? 'البيانات الأساسية والمعلمون المسؤولون عن الكورس' : 'Course Details & Responsible Teachers'}</h3>
                <form onSubmit={saveCourseDetails} className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="space-y-1">
                      <label className="text-xs font-bold">{lang === 'ar' ? 'عنوان الكورس (عربي)' : 'Title (AR)'}</label>
                      <input value={courseEdit.title_ar} onChange={(e) => setCourseEdit({ ...courseEdit, title_ar: e.target.value })} required className="w-full rounded-xl border border-[#D6CDB4] dark:border-[#294A7D] bg-[#FAF8F3] dark:bg-[#091529] px-3 py-2 text-sm" />
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs font-bold">{lang === 'ar' ? 'عنوان الكورس (إنجليزي - اختياري)' : 'Title (EN - optional)'}</label>
                      <input value={courseEdit.title_en} onChange={(e) => setCourseEdit({ ...courseEdit, title_en: e.target.value })} className="w-full rounded-xl border border-[#D6CDB4] dark:border-[#294A7D] bg-[#FAF8F3] dark:bg-[#091529] px-3 py-2 text-sm" />
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs font-bold">{lang === 'ar' ? 'المعلم الأساسي (اختياري)' : 'Lead Teacher (optional)'}</label>
                      <select value={courseEdit.teacher_id} onChange={(e) => setCourseEdit({ ...courseEdit, teacher_id: e.target.value })} className="w-full rounded-xl border border-[#D6CDB4] dark:border-[#294A7D] bg-[#FAF8F3] dark:bg-[#091529] px-3 py-2 text-sm">
                        <option value="">{lang === 'ar' ? 'بدون معلم معيّن' : 'Unassigned'}</option>
                        {teacherOptions.map((t) => <option key={t.id} value={String(t.id)}>{t.label}</option>)}
                        {unlinkedAdminOptions.map((a) => <option key={a.profile_id} value={`admin:${a.profile_id}`}>{a.label}</option>)}
                      </select>
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs font-bold">{lang === 'ar' ? 'المستوى' : 'Level'}</label>
                      <select value={courseEdit.level_id} onChange={(e) => setCourseEdit({ ...courseEdit, level_id: e.target.value })} className="w-full rounded-xl border border-[#D6CDB4] dark:border-[#294A7D] bg-[#FAF8F3] dark:bg-[#091529] px-3 py-2 text-sm">
                        {levelOptions.map((l) => <option key={l.id} value={l.id}>{l.name_ar}</option>)}
                      </select>
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs font-bold">{lang === 'ar' ? 'جدول المواعيد (اختياري)' : 'Schedule (optional)'}</label>
                      <input value={courseEdit.schedule_ar} onChange={(e) => setCourseEdit({ ...courseEdit, schedule_ar: e.target.value })} placeholder={lang === 'ar' ? 'اختياري' : 'Optional'} className="w-full rounded-xl border border-[#D6CDB4] dark:border-[#294A7D] bg-[#FAF8F3] dark:bg-[#091529] px-3 py-2 text-sm" />
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs font-bold">{lang === 'ar' ? 'السعة القصوى (اختياري)' : 'Capacity (optional)'}</label>
                      <input type="number" min={1} placeholder={lang === 'ar' ? 'اختياري' : 'Optional'} value={courseEdit.capacity} onChange={(e) => setCourseEdit({ ...courseEdit, capacity: e.target.value })} className="w-full rounded-xl border border-[#D6CDB4] dark:border-[#294A7D] bg-[#FAF8F3] dark:bg-[#091529] px-3 py-2 text-sm tabular-nums" />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <label className="text-xs font-bold block">
                      {lang === 'ar' ? 'معلمون إضافيون مسؤولون عن هذا الكورس (بما في ذلك المدير إن كان يدرّس فيه)' : 'Additional Responsible Co-Teachers'}
                    </label>
                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2">
                      {teacherOptions
                        .filter((t) => String(t.id) !== courseEdit.teacher_id)
                        .map((t) => {
                          const checked = courseEdit.co_teacher_ids.includes(t.id);
                          return (
                            <label
                              key={t.id}
                              className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold cursor-pointer ${
                                checked
                                  ? 'border-[#0F766E] bg-[#0F766E]/10 text-[#0F766E] dark:text-[#2DD4BF]'
                                  : 'border-[#E5DEC9] dark:border-[#233C63] bg-[#FAF8F3] dark:bg-[#091529]'
                              }`}
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={(e) => {
                                  const next = e.target.checked
                                    ? [...courseEdit.co_teacher_ids, t.id]
                                    : courseEdit.co_teacher_ids.filter((id) => id !== t.id);
                                  setCourseEdit({ ...courseEdit, co_teacher_ids: next });
                                }}
                              />
                              <span className="truncate">{t.label}</span>
                            </label>
                          );
                        })}
                      {unlinkedAdminOptions
                        .filter((a) => `admin:${a.profile_id}` !== courseEdit.teacher_id)
                        .map((a) => {
                          const checked = courseEdit.co_teacher_admin_ids.includes(a.profile_id);
                          return (
                            <label
                              key={a.profile_id}
                              className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold cursor-pointer ${
                                checked
                                  ? 'border-[#0F766E] bg-[#0F766E]/10 text-[#0F766E] dark:text-[#2DD4BF]'
                                  : 'border-[#E5DEC9] dark:border-[#233C63] bg-[#FAF8F3] dark:bg-[#091529]'
                              }`}
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={(e) => {
                                  const next = e.target.checked
                                    ? [...courseEdit.co_teacher_admin_ids, a.profile_id]
                                    : courseEdit.co_teacher_admin_ids.filter((id) => id !== a.profile_id);
                                  setCourseEdit({ ...courseEdit, co_teacher_admin_ids: next });
                                }}
                              />
                              <span className="truncate">{a.label}</span>
                            </label>
                          );
                        })}
                    </div>
                  </div>

                  <div className="space-y-3">
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <label className="text-xs font-bold">{lang === 'ar' ? 'وصف الكورس في الصفحة الرئيسية' : 'Public Description'}</label>
                        <label className="inline-flex items-center gap-2 text-xs font-bold cursor-pointer">
                          <input type="checkbox" checked={courseEdit.is_featured} onChange={(e) => setCourseEdit({ ...courseEdit, is_featured: e.target.checked })} />
                          <span>{lang === 'ar' ? 'ظاهر في الصفحة الرئيسية' : 'Featured on Home'}</span>
                        </label>
                      </div>
                      <textarea
                        rows={6}
                        value={courseEdit.description_ar}
                        onChange={(e) => setCourseEdit({ ...courseEdit, description_ar: e.target.value })}
                        placeholder={lang === 'ar' ? 'اكتب وصف الكورس هنا... اضغط Enter لبدء سطر جديد وترتيب النقاط' : 'Write course description... Press Enter for new lines'}
                        className="w-full rounded-xl border border-[#D6CDB4] dark:border-[#294A7D] bg-[#FAF8F3] dark:bg-[#091529] px-3.5 py-2.5 text-sm leading-relaxed resize-y"
                      />
                      <p className="text-[11px] text-slate-500">
                        {lang === 'ar'
                          ? 'اضغط Enter للنزول إلى سطر جديد؛ سيظهر نفس تنسيق الأسطر للزوار في صفحة تفاصيل الكورس.'
                          : 'Press Enter for line breaks; visitors will see the same line layout on the course details page.'}
                      </p>
                    </div>
                  </div>

                  <div>
                    <PrimaryButton type="submit">{lang === 'ar' ? 'حفظ تعديلات الكورس' : 'Save Course Changes'}</PrimaryButton>
                  </div>
                </form>
              </Card>
            </div>
          )}

          {/* TAB 4: Enrolled Students */}
          {courseHubTab === 'students' && (
            <Card className="p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h3 className="text-base font-extrabold">{lang === 'ar' ? 'الطلاب المسجلون بهذا الكورس' : 'Enrolled Students in Course'}</h3>
                {unenrolledStudents.length > 0 && (
                  <form onSubmit={quickEnroll} className="flex flex-wrap items-center gap-2">
                    <select
                      value={unenrolledStudents.some((s) => String(s.id) === courseEnrollStudentId) ? courseEnrollStudentId : String(unenrolledStudents[0]?.id || '')}
                      onChange={(e) => setCourseEnrollStudentId(e.target.value)}
                      className="rounded-xl border border-[#D6CDB4] dark:border-[#294A7D] bg-[#FAF8F3] dark:bg-[#091529] px-3 py-1.5 text-xs"
                    >
                      {unenrolledStudents.map((s) => (
                        <option key={s.id} value={s.id}>{s.full_name_ar} ({s.student_code})</option>
                      ))}
                    </select>
                    <PrimaryButton type="submit" className="text-xs py-1.5">{lang === 'ar' ? '+ إلحاق طالب بالكورس' : '+ Enroll'}</PrimaryButton>
                  </form>
                )}
              </div>
              <ResponsiveTable
                data={courseEnrollments}
                emptyTitle={lang === 'ar' ? 'لا يوجد طلاب ملتحقون بهذا الكورس بعد' : 'No students enrolled yet'}
                columns={[
                  { key: 'student', header: lang === 'ar' ? 'الطالب' : 'Student', render: (r) => r.student_name_ar },
                  { key: 'status', header: lang === 'ar' ? 'الحالة' : 'Status', render: (r) => r.status },
                  {
                    key: 'act',
                    header: '',
                    align: 'end',
                    render: (r) => (
                      <button
                        type="button"
                        onClick={() => void removeEnrollment(r.id)}
                        className="text-xs font-bold text-red-600 hover:underline cursor-pointer"
                      >
                        {lang === 'ar' ? 'إزالة من الكورس' : 'Remove'}
                      </button>
                    ),
                  },
                ]}
              />
            </Card>
          )}

          {confirmDeleteModalNode}
        </div>
      );
    }

    const createCourse = async (e: React.FormEvent) => {
      e.preventDefault();
      if (newCourseCoverFile && newCourseCoverFile.size > 5 * 1024 * 1024) {
        toast(lang === 'ar' ? 'الحد الأقصى لحجم صورة الكورس 5 ميجابايت' : 'Max cover image size is 5 MB', 'error');
        return;
      }
      setCreatingCourse(true);
      try {
        const res = await apiFetch<{ id: number }>('/api/admin/courses', {
          method: 'POST',
          body: JSON.stringify({
            ...newCourse,
            teacher_id: newCourse.teacher_id || null,
            capacity: newCourse.capacity.trim() ? Number(newCourse.capacity) : 0,
            price_monthly: 0,
            price_monthly_sar: null,
            cover_url: newCourseCoverFile ? undefined : newCourseCoverUrl || undefined,
            co_teacher_ids: newCourseCoTeacherIds,
            co_teacher_admin_ids: newCourseCoTeacherAdminIds.filter(
              (pid) => newCourse.teacher_id !== `admin:${pid}`
            ),
          }),
        });
        if (newCourseCoverFile && res.id) {
          const base64Data = await compressImageFileToWebPDataUrl(newCourseCoverFile, {
            maxWidth: 1280,
            maxHeight: 800,
            quality: 0.84,
          });
          await apiFetch(`/api/admin/courses/${res.id}/cover`, {
            method: 'POST',
            body: JSON.stringify({ base64Data }),
          });
        }
        toast(lang === 'ar' ? 'تم إنشاء الكورس وإضافته للصفحة الرئيسية بنجاح' : 'Course created & added to showcase', 'success');
        setNewCourse({ title_ar: '', title_en: '', description_ar: '', level_id: '1', teacher_id: '', schedule_ar: '', capacity: '' });
        setNewCourseCoverUrl('');
        setNewCourseCoverFile(null);
        setNewCourseCoTeacherIds([]);
        setNewCourseCoTeacherAdminIds([]);
        setShowCreateCourseForm(false);
        loadData();
      } catch (err: unknown) {
        toast(err instanceof Error ? err.message : 'Error', 'error');
      } finally {
        setCreatingCourse(false);
      }
    };

    const courseItems = coursesList.data?.items || [];
    const courseTotal = coursesList.data?.total ?? summaryData?.counts.courses ?? 0;
    const courseTotalPages = coursesList.data?.totalPages ?? 1;
    const coursesInitialLoading = coursesList.isLoading && !coursesList.data;

    return (
      <div className="space-y-6">
        {coursesSubTabsNode}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-extrabold">{lang === 'ar' ? `كورساتي في الأكاديمية (${courseTotal})` : `My Academy Courses (${courseTotal})`}</h2>
            <p className="text-xs text-slate-500">
              {lang === 'ar'
                ? 'اضغط على أي كورس لإضافة دروسه وروابطه وملفات الـ PDF ونشرها لطلاب الكورس، أو إضافة امتحاناته وتعديل الصورة والمعلمين.'
                : 'Select any course to manage lessons, PDFs, exams, cover image, and responsible teachers.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <SecondaryButton
              type="button"
              className="text-xs"
              onClick={() =>
                exportCsv(
                  'courses.csv',
                  ['Title', 'Level', 'Teacher', 'Schedule', 'Capacity'],
                  courseItems.map((c) => [c.title_ar, c.level_name_ar, c.teacher_name_ar, c.schedule_ar, c.capacity])
                )
              }
            >
              <FileSpreadsheet className="w-4 h-4" />
              <span>{lang === 'ar' ? 'تصدير CSV' : 'Export CSV'}</span>
            </SecondaryButton>
            <PrimaryButton type="button" onClick={() => setShowCreateCourseForm((v) => !v)} className="text-xs">
              <Plus className="w-4 h-4" />
              <span>{showCreateCourseForm ? (lang === 'ar' ? 'إغلاق نموذج الإضافة' : 'Close Form') : (lang === 'ar' ? 'إضافة كورس جديد' : 'Add New Course')}</span>
            </PrimaryButton>
          </div>
        </div>

        {showCreateCourseForm && (
          <Card className="p-6 space-y-4 border-2 border-[#C98A1E]/50">
            <h3 className="text-base font-extrabold">{lang === 'ar' ? 'إضافة كورس جديد للأكاديمية' : 'Create New Course'}</h3>
            <form onSubmit={createCourse} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <input placeholder={lang === 'ar' ? 'عنوان الكورس *' : 'Course Title *'} value={newCourse.title_ar} onChange={(e) => setNewCourse({ ...newCourse, title_ar: e.target.value })} required className="rounded-xl border border-[#D6CDB4] dark:border-[#294A7D] bg-[#FAF8F3] dark:bg-[#091529] px-3 py-2 text-sm" />
                <select value={newCourse.level_id} onChange={(e) => setNewCourse({ ...newCourse, level_id: e.target.value })} className="rounded-xl border border-[#D6CDB4] dark:border-[#294A7D] bg-[#FAF8F3] dark:bg-[#091529] px-3 py-2 text-sm">
                  {levelOptions.map((l) => <option key={l.id} value={l.id}>{l.name_ar}</option>)}
                </select>
                <select value={newCourse.teacher_id} onChange={(e) => setNewCourse({ ...newCourse, teacher_id: e.target.value })} className="rounded-xl border border-[#D6CDB4] dark:border-[#294A7D] bg-[#FAF8F3] dark:bg-[#091529] px-3 py-2 text-sm">
                  <option value="">{lang === 'ar' ? 'بدون معلم معيّن (اختياري)' : 'Unassigned (optional)'}</option>
                  {teacherOptions.map((t) => <option key={t.id} value={String(t.id)}>{t.label}</option>)}
                  {unlinkedAdminOptions.map((a) => <option key={a.profile_id} value={`admin:${a.profile_id}`}>{a.label}</option>)}
                </select>
                <input placeholder={lang === 'ar' ? 'المواعيد (اختياري)' : 'Schedule (optional)'} value={newCourse.schedule_ar} onChange={(e) => setNewCourse({ ...newCourse, schedule_ar: e.target.value })} className="rounded-xl border border-[#D6CDB4] dark:border-[#294A7D] bg-[#FAF8F3] dark:bg-[#091529] px-3 py-2 text-sm" />
                <input type="number" min={1} placeholder={lang === 'ar' ? 'السعة (اختياري)' : 'Capacity (optional)'} value={newCourse.capacity} onChange={(e) => setNewCourse({ ...newCourse, capacity: e.target.value })} className="rounded-xl border border-[#D6CDB4] dark:border-[#294A7D] bg-[#FAF8F3] dark:bg-[#091529] px-3 py-2 text-sm tabular-nums" />
                <textarea rows={5} placeholder={lang === 'ar' ? 'وصف الكورس (اختياري — اضغط Enter لبدء سطر جديد وترتيب النقاط)' : 'Course description (optional — press Enter for new lines)'} value={newCourse.description_ar} onChange={(e) => setNewCourse({ ...newCourse, description_ar: e.target.value })} className="sm:col-span-3 w-full rounded-xl border border-[#D6CDB4] dark:border-[#294A7D] bg-[#FAF8F3] dark:bg-[#091529] px-3.5 py-2.5 text-sm leading-relaxed resize-y" />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start pt-2 border-t border-[#E5DEC9] dark:border-[#233C63]">
                <div className="space-y-2">
                  <label className="text-xs font-bold block">{lang === 'ar' ? 'صورة غلاف الكورس (رفع من الجهاز أو اختيار جاهز)' : 'Course Cover Image'}</label>
                  <label className="flex items-center justify-between gap-2 rounded-xl border border-dashed border-[#C98A1E] bg-[#FAF8F3] dark:bg-[#091529] px-3 py-2 text-xs font-semibold cursor-pointer">
                    <span className="inline-flex items-center gap-2 truncate">
                      <Upload className="w-4 h-4 text-[#C98A1E] shrink-0" />
                      <span className="truncate">
                        {newCourseCoverFile
                          ? newCourseCoverFile.name
                          : lang === 'ar'
                          ? 'رفع صورة من الجهاز (PNG / JPG / WEBP حتى 5 ميجا)...'
                          : 'Upload cover image from device...'}
                      </span>
                    </span>
                    <input
                      type="file"
                      accept=".png,.jpg,.jpeg,.webp"
                      className="hidden"
                      onChange={(e) => {
                        setNewCourseCoverFile(e.target.files?.[0] || null);
                      }}
                    />
                  </label>
                  <select
                    value={newCourseCoverUrl}
                    disabled={Boolean(newCourseCoverFile)}
                    onChange={(e) => setNewCourseCoverUrl(e.target.value)}
                    className="w-full rounded-xl border border-[#D6CDB4] dark:border-[#294A7D] bg-[#FAF8F3] dark:bg-[#091529] px-3 py-2 text-xs disabled:opacity-50"
                  >
                    <option value="">{lang === 'ar' ? 'أو اختر صورة جاهزة من مكتبة الأكاديمية...' : 'Or pick preset cover...'}</option>
                    {PRESET_COURSE_COVERS.map((p) => (
                      <option key={p.url} value={p.url}>{lang === 'ar' ? p.label_ar : p.label_en}</option>
                    ))}
                  </select>
                </div>

                <div className="space-y-2">
                  <label className="text-xs font-bold block">{lang === 'ar' ? 'معلمون إضافيون مسؤولون عن الكورس (اختياري)' : 'Additional Co-Teachers (optional)'}</label>
                  <div className="grid grid-cols-2 gap-1.5 max-h-28 overflow-y-auto p-2 rounded-xl border border-[#E5DEC9] dark:border-[#233C63] bg-[#FAF8F3] dark:bg-[#091529]">
                    {teacherOptions
                      .filter((t) => String(t.id) !== newCourse.teacher_id)
                      .map((t) => (
                        <label key={t.id} className="inline-flex items-center gap-1.5 text-xs cursor-pointer truncate">
                          <input
                            type="checkbox"
                            checked={newCourseCoTeacherIds.includes(t.id)}
                            onChange={(e) =>
                              setNewCourseCoTeacherIds((prev) =>
                                e.target.checked ? [...prev, t.id] : prev.filter((id) => id !== t.id)
                              )
                            }
                          />
                          <span className="truncate">{t.label}</span>
                        </label>
                      ))}
                    {unlinkedAdminOptions
                      .filter((a) => `admin:${a.profile_id}` !== newCourse.teacher_id)
                      .map((a) => (
                        <label key={a.profile_id} className="inline-flex items-center gap-1.5 text-xs cursor-pointer truncate">
                          <input
                            type="checkbox"
                            checked={newCourseCoTeacherAdminIds.includes(a.profile_id)}
                            onChange={(e) =>
                              setNewCourseCoTeacherAdminIds((prev) =>
                                e.target.checked ? [...prev, a.profile_id] : prev.filter((id) => id !== a.profile_id)
                              )
                            }
                          />
                          <span className="truncate">{a.label}</span>
                        </label>
                      ))}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                <PrimaryButton type="submit" disabled={creatingCourse}>
                  {creatingCourse ? (lang === 'ar' ? 'جاري الإنشاء...' : 'Creating...') : (lang === 'ar' ? 'إنشاء ونشر الكورس' : 'Create Course')}
                </PrimaryButton>
                <SecondaryButton type="button" onClick={() => setShowCreateCourseForm(false)}>
                  {lang === 'ar' ? 'إلغاء' : 'Cancel'}
                </SecondaryButton>
              </div>
            </form>
          </Card>
        )}

        <AdminListSearchHeader
          search={courseSearch}
          onSearchChange={setCourseSearch}
          searchPlaceholder={lang === 'ar' ? 'ابحث باسم الكورس أو المعلم...' : 'Search by course or teacher...'}
          total={courseTotal}
          isFetching={coursesList.isFetching}
          lang={lang}
        />

        {/* Visual Grid of Courses */}
        {coursesInitialLoading ? (
          <AdminCardGridSkeleton cards={6} />
        ) : courseItems.length === 0 ? (
          <Card className="p-8 text-center text-sm text-slate-500">
            {lang === 'ar' ? 'لا توجد كورسات مطابقة لبحثك حالياً' : 'No matching courses found'}
          </Card>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
            {courseItems.map((c) => {
              const cLessons = c.lesson_count ?? 0;
              const cExams = c.exam_count ?? 0;
              const cEnrolled = c.enrolled_count ?? 0;
              const imgSrc = getCourseImageUrl(c.title_ar, c.cover_url);
              const coCount = (c.co_teacher_names_ar || []).length;

              return (
                <Card key={c.id} className="overflow-hidden flex flex-col justify-between">
                  <div>
                    <div className="aspect-[16/10] w-full overflow-hidden relative bg-[#FAF8F3] dark:bg-[#091529] border-b border-[#E5DEC9] dark:border-[#233C63]">
                      <ResilientImage
                        src={imgSrc}
                        alt={c.title_ar}
                        className="w-full h-full object-cover"
                        fallbackTitle={c.title_ar}
                      />
                    </div>
                    <div className="p-4 space-y-2">
                      <h3 className="font-extrabold text-base leading-snug line-clamp-1">{c.title_ar}</h3>
                      <div className="text-xs text-slate-500 flex flex-wrap items-center gap-x-2 gap-y-1">
                        <span>{c.teacher_name_ar ? `${c.teacher_name_ar}${coCount > 0 ? ` (+${coCount})` : ''}` : (lang === 'ar' ? 'بدون معلم معيّن' : 'Unassigned')}</span>
                        <span aria-hidden="true">·</span>
                        <span>{c.level_name_ar}</span>
                      </div>
                      <div className="text-xs text-slate-600 dark:text-slate-300 truncate">{c.schedule_ar}</div>
                      <div className="pt-2 border-t border-[#E5DEC9] dark:border-[#233C63] flex items-center justify-between text-xs font-semibold tabular-nums text-slate-600 dark:text-slate-300">
                        <span>{cLessons} {lang === 'ar' ? 'درس' : 'lessons'}</span>
                        <span aria-hidden="true">·</span>
                        <span>{cExams} {lang === 'ar' ? 'امتحان' : 'exams'}</span>
                        <span aria-hidden="true">·</span>
                        <span className="text-[#0F766E] dark:text-[#2DD4BF] font-bold">
                          {c.capacity > 0 ? `${cEnrolled}/${c.capacity}` : cEnrolled} {lang === 'ar' ? 'طالب' : 'students'}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="px-4 pb-4 flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => openCourseWorkspace(c, 'lessons')}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-extrabold bg-[#0F766E] text-white hover:bg-[#0D625B] cursor-pointer"
                    >
                      <FolderOpen className="w-3.5 h-3.5" />
                      <span>{lang === 'ar' ? 'إدارة الدروس والامتحانات' : 'Manage Course'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => openCourseWorkspace(c, 'settings')}
                      className="inline-flex items-center justify-center gap-1 rounded-xl px-2.5 py-2 text-xs font-bold border border-[#D6CDB4] dark:border-[#294A7D] hover:border-[#C98A1E] cursor-pointer"
                      title={lang === 'ar' ? 'تعديل الصورة والإعدادات' : 'Edit Cover & Settings'}
                    >
                      <Pencil className="w-3.5 h-3.5 text-[#C98A1E]" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget({ type: 'courses', id: c.id, label: c.title_ar })}
                      className="inline-flex items-center justify-center rounded-xl p-2 text-red-600 border border-[#E5DEC9] dark:border-[#233C63] hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
                      title={lang === 'ar' ? 'أرشفة الكورس' : 'Archive'}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </Card>
              );
            })}
          </div>
        )}

        <AdminListPagination
          page={coursePage}
          totalPages={courseTotalPages}
          total={courseTotal}
          limit={ADMIN_PAGE_LIMIT}
          isFetching={coursesList.isFetching}
          onPageChange={setCoursePage}
          lang={lang}
        />

        {confirmDeleteModalNode}
      </div>
    );
  }

  if (activeTab === 'announcements' && announcementsSubTab === 'community') {
    const adminComments = communityData?.comments || [];
    const adminSuggestions = communityData?.suggestions || [];

    const refreshAdminCommunity = () => {
      void qc.invalidateQueries({ queryKey: queryKeys.adminCommunity });
      void qc.invalidateQueries({ queryKey: queryKeys.publicComments });
      void qc.invalidateQueries({ queryKey: queryKeys.publicSuggestions });
    };

    const replyToComment = async (commentId: string) => {
      const content = (adminReplyText[commentId] || '').trim();
      if (content.length < 2) return;
      try {
        await apiFetch(`/api/comments/${commentId}/replies`, {
          method: 'POST',
          body: JSON.stringify({ content }),
        });
        setAdminReplyText((prev) => ({ ...prev, [commentId]: '' }));
        toast(lang === 'ar' ? 'تم إرسال الرد وإشعار صاحب التعليق' : 'Reply posted & author notified', 'success');
        refreshAdminCommunity();
      } catch (err) {
        toast(err instanceof Error ? err.message : 'Reply failed', 'error');
      }
    };

    const toggleCommentVisibility = async (commentId: string, nextVisible: boolean) => {
      try {
        await apiFetch(`/api/admin/comments/${commentId}/visibility`, {
          method: 'PATCH',
          body: JSON.stringify({ is_visible: nextVisible }),
        });
        toast(nextVisible ? (lang === 'ar' ? 'تم إظهار التعليق' : 'Review visible') : (lang === 'ar' ? 'تم إخفاء التعليق' : 'Review hidden'), 'info');
        refreshAdminCommunity();
      } catch (err) {
        toast(err instanceof Error ? err.message : 'Update failed', 'error');
      }
    };

    const deleteAdminComment = async (commentId: string) => {
      try {
        await apiFetch(`/api/comments/${commentId}`, { method: 'DELETE' });
        toast(lang === 'ar' ? 'تم حذف التعليق' : 'Comment deleted', 'info');
        refreshAdminCommunity();
      } catch (err) {
        toast(err instanceof Error ? err.message : 'Delete failed', 'error');
      }
    };

    const saveSuggestionReview = async (s: AcademySuggestion) => {
      const draft = sugEditState[s.id] || { status: s.status, admin_reply: s.admin_reply || '' };
      try {
        await apiFetch(`/api/admin/suggestions/${s.id}`, {
          method: 'PATCH',
          body: JSON.stringify(draft),
        });
        toast(lang === 'ar' ? 'تم تحديث حالة المقترح وإشعار صاحبه' : 'Suggestion reviewed & author notified', 'success');
        refreshAdminCommunity();
      } catch (err) {
        toast(err instanceof Error ? err.message : 'Update failed', 'error');
      }
    };

    const deleteAdminSuggestion = async (id: string) => {
      try {
        await apiFetch(`/api/suggestions/${id}`, { method: 'DELETE' });
        toast(lang === 'ar' ? 'تم حذف المقترح' : 'Suggestion deleted', 'info');
        refreshAdminCommunity();
      } catch (err) {
        toast(err instanceof Error ? err.message : 'Delete failed', 'error');
      }
    };

    return (
      <div className="space-y-6">
        {announcementsSubTabsNode}
        <div className="space-y-8">
        {/* Development Suggestions Management */}
        <div className="space-y-4">
          <div className="flex items-center gap-2">
            <Lightbulb className="w-5 h-5 text-[#C98A1E]" />
            <h2 className="text-xl font-extrabold">
              {lang === 'ar' ? `اقتراحات تطوير الأكاديمية والموقع (${adminSuggestions.length})` : `Development Suggestions (${adminSuggestions.length})`}
            </h2>
          </div>

          {adminSuggestions.length === 0 ? (
            <Card className="p-6 text-sm text-slate-500">
              {lang === 'ar' ? 'لا توجد مقترحات مرسلة من الأعضاء بعد.' : 'No member suggestions yet.'}
            </Card>
          ) : (
            <div className="space-y-4">
              {adminSuggestions.map((s) => {
                const draft = sugEditState[s.id] || { status: s.status, admin_reply: s.admin_reply || '' };
                return (
                  <Card key={s.id} className="p-5 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className={`px-2 py-0.5 rounded-md border font-bold text-[11px] ${suggestionStatusClass(s.status)}`}>
                          {formatSuggestionStatus(s.status, lang)}
                        </span>
                        <span className="font-bold">{s.author_name}</span>
                        <span className="text-slate-400">·</span>
                        <span className="text-[#0F766E] dark:text-[#2DD4BF] font-semibold">{formatRoleLabel(s.author_role, lang)}</span>
                        <span className="text-slate-400">·</span>
                        <span>{formatSuggestionCategory(s.category, lang)}</span>
                        <span className="text-slate-400">·</span>
                        <span className="inline-flex items-center gap-1 font-mono-tabular">
                          <ThumbsUp className="w-3 h-3" /> {s.votes_count}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => void deleteAdminSuggestion(s.id)}
                        className="text-red-600 text-xs font-bold hover:underline cursor-pointer"
                      >
                        {lang === 'ar' ? 'حذف' : 'Delete'}
                      </button>
                    </div>
                    <div className="font-extrabold text-base">{s.title}</div>
                    <p className="text-sm text-slate-600 dark:text-slate-300">{s.description}</p>

                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 pt-2 border-t border-[#EFEAD8] dark:border-[#1D355B]">
                      <select
                        value={draft.status}
                        onChange={(e) =>
                          setSugEditState((prev) => ({
                            ...prev,
                            [s.id]: { ...draft, status: e.target.value as SuggestionStatus },
                          }))
                        }
                        className="sm:col-span-3 rounded-xl border border-[#D6CDB4] dark:border-[#294A7D] bg-[#FAF8F3] dark:bg-[#091529] px-3 py-2 text-xs font-bold"
                      >
                        <option value="pending">{formatSuggestionStatus('pending', lang)}</option>
                        <option value="reviewing">{formatSuggestionStatus('reviewing', lang)}</option>
                        <option value="planned">{formatSuggestionStatus('planned', lang)}</option>
                        <option value="implemented">{formatSuggestionStatus('implemented', lang)}</option>
                        <option value="declined">{formatSuggestionStatus('declined', lang)}</option>
                      </select>
                      <input
                        value={draft.admin_reply}
                        onChange={(e) =>
                          setSugEditState((prev) => ({
                            ...prev,
                            [s.id]: { ...draft, admin_reply: e.target.value },
                          }))
                        }
                        placeholder={lang === 'ar' ? 'اكتب رد الإدارة لصاحب الاقتراح...' : 'Write admin response...'}
                        className="sm:col-span-7 rounded-xl border border-[#D6CDB4] dark:border-[#294A7D] bg-[#FAF8F3] dark:bg-[#091529] px-3 py-2 text-xs"
                      />
                      <div className="sm:col-span-2">
                        <PrimaryButton type="button" onClick={() => void saveSuggestionReview(s)} className="w-full text-xs">
                          {lang === 'ar' ? 'حفظ الرد' : 'Save'}
                        </PrimaryButton>
                      </div>
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </div>

        {/* Community Comments Moderation & Replies */}
        <div className="space-y-4">
          <div className="flex items-center gap-2">
            <MessageSquare className="w-5 h-5 text-[#0F766E] dark:text-[#2DD4BF]" />
            <h2 className="text-xl font-extrabold">
              {lang === 'ar' ? `التعليقات الحقيقية والردود (${adminComments.length})` : `Member Reviews & Replies (${adminComments.length})`}
            </h2>
          </div>

          {adminComments.length === 0 ? (
            <Card className="p-6 text-sm text-slate-500">
              {lang === 'ar' ? 'لا توجد تعليقات من الأعضاء بعد.' : 'No member reviews yet.'}
            </Card>
          ) : (
            <div className="space-y-4">
              {adminComments.map((c) => (
                <Card key={c.id} className="p-5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-sm">{c.author_name}</span>
                      <span className="text-slate-400">·</span>
                      <span className="text-[#0F766E] dark:text-[#2DD4BF] font-semibold">{formatRoleLabel(c.author_role, lang)}</span>
                      <span className="text-slate-400">·</span>
                      <span className="inline-flex items-center gap-0.5 text-[#C98A1E]">
                        {Array.from({ length: c.rating }).map((_, idx) => (
                          <Star key={idx} className="w-3.5 h-3.5 fill-[#C98A1E]" />
                        ))}
                      </span>
                      <span className="text-slate-400">·</span>
                      <span className="font-mono-tabular text-slate-500">{c.created_at.slice(0, 10)}</span>
                    </div>
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => void toggleCommentVisibility(c.id, !c.is_visible)}
                        className="inline-flex items-center gap-1 text-xs font-bold text-[#0F766E] dark:text-[#2DD4BF] hover:underline cursor-pointer"
                      >
                        {c.is_visible ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                        <span>{c.is_visible ? (lang === 'ar' ? 'إخفاء عن الرئيسية' : 'Hide') : (lang === 'ar' ? 'إظهار في الرئيسية' : 'Show')}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void deleteAdminComment(c.id)}
                        className="text-xs font-bold text-red-600 hover:underline cursor-pointer"
                      >
                        {lang === 'ar' ? 'حذف' : 'Delete'}
                      </button>
                    </div>
                  </div>

                  <p className="text-sm leading-relaxed">{c.content}</p>

                  {c.replies.length > 0 && (
                    <div className="space-y-2 pt-2 border-t border-[#EFEAD8] dark:border-[#1D355B]">
                      {c.replies.map((r) => (
                        <div key={r.id} className="p-2.5 rounded-xl bg-[#FAF8F3] dark:bg-[#13284A] text-xs space-y-1">
                          <div className="font-bold text-[#0F766E] dark:text-[#2DD4BF]">
                            {r.author_name} · {formatRoleLabel(r.author_role, lang)}
                          </div>
                          <p>{r.content}</p>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="flex flex-wrap gap-2 pt-1">
                    <input
                      value={adminReplyText[c.id] || ''}
                      onChange={(e) => setAdminReplyText((prev) => ({ ...prev, [c.id]: e.target.value }))}
                      placeholder={lang === 'ar' ? 'اكتب رد الإدارة على هذا التعليق...' : 'Write admin reply...'}
                      className="flex-1 min-w-[200px] rounded-xl border border-[#D6CDB4] dark:border-[#294A7D] bg-[#FAF8F3] dark:bg-[#091529] px-3 py-1.5 text-xs"
                    />
                    <PrimaryButton type="button" onClick={() => void replyToComment(c.id)} className="text-xs py-1.5">
                      <Send className="w-3.5 h-3.5" />
                      <span>{lang === 'ar' ? 'إرسال الرد' : 'Reply'}</span>
                    </PrimaryButton>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </div>
        </div>
      </div>
    );
  }

  if (activeTab === 'admissions') {
    const decide = async (id: number, decision: 'approved' | 'rejected') => {
      try {
        const res = await apiFetch<{ ok: boolean; student_code?: string; student_pin?: string; temporary_password?: string }>(
          `/api/admin/admissions/${id}/decision`,
          { method: 'POST', body: JSON.stringify({ decision }) }
        );
        if (decision === 'approved') {
          if (res.student_code && res.student_pin) {
            setIssuedPinNotice([
              {
                student_code: res.student_code,
                full_name_ar: res.student_code,
                pin: res.student_pin,
              },
            ]);
          }
          toast(
            res.temporary_password
              ? lang === 'ar'
                ? `تم القبول وتفعيل الحساب (${res.student_code || ''})${res.student_pin ? ` · رمز PIN: ${res.student_pin}` : ''} — كلمة المرور المؤقتة: ${res.temporary_password}`
                : `Approved & linked (${res.student_code || ''})${res.student_pin ? ` · PIN: ${res.student_pin}` : ''} — Temp password: ${res.temporary_password}`
              : lang === 'ar'
              ? `تم القبول وتفعيل حساب الطالب بكلمة مروره (${res.student_code || ''})${res.student_pin ? ` · رمز PIN: ${res.student_pin}` : ''}`
              : `Approved & student account activated (${res.student_code || ''})${res.student_pin ? ` · PIN: ${res.student_pin}` : ''}`,
            'success'
          );
        } else {
          toast(lang === 'ar' ? 'تم رفض الطلب وإلغاء التفعيل' : 'Request rejected', 'success');
        }
        loadData();
      } catch (err: unknown) {
        toast(err instanceof Error ? err.message : 'Error', 'error');
      }
    };

    const decideGuardianRequest = async (id: number, decision: 'approved' | 'rejected') => {
      try {
        await apiFetch(`/api/admin/guardian-requests/${id}/decision`, {
          method: 'POST',
          body: JSON.stringify({ decision }),
        });
        toast(
          decision === 'approved'
            ? lang === 'ar'
              ? 'تم اعتماد حساب ولي الأمر وربطه بالطالب بنجاح'
              : 'Guardian account approved and linked to student'
            : lang === 'ar'
            ? 'تم رفض طلب تفعيل ولي الأمر'
            : 'Guardian activation request rejected',
          'success'
        );
        loadData();
      } catch (err: unknown) {
        toast(err instanceof Error ? err.message : 'Error', 'error');
      }
    };

    const admissionItems = admissionsList.data?.items || [];
    const admissionTotal = admissionsList.data?.total ?? 0;
    const admissionTotalPages = admissionsList.data?.totalPages ?? 1;

    const guardianReqItems = guardianReqsList.data?.items || [];
    const guardianReqTotal = guardianReqsList.data?.total ?? 0;
    const guardianReqTotalPages = guardianReqsList.data?.totalPages ?? 1;

    return (
      <div className="space-y-6">
        <AdminGuideBanner
          titleAr="ما هو قسم طلبات التقديم؟"
          titleEn="About Admissions & Applications"
          descAr="هنا تصلك طلبات انضمام الطلاب الجدد وأولياء الأمور؛ يمكنك قبول الطلب ليتم إنشاء حساب الطالب وتفعيله تلقائياً أو رفضه، كما يمكنك تصدير الطلبات كملف إكسل (CSV)."
          descEn="Review incoming student and guardian admission requests, approve to provision accounts automatically, or export CSV."
          lang={lang}
        />
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-xl font-extrabold">{lang === 'ar' ? 'طلبات التقديم (طلاب وأولياء أمور)' : 'Applications (Students & Guardians)'}</h2>
          <SecondaryButton
            type="button"
            className="text-xs"
            onClick={() =>
              exportCsv(
                'admissions.csv',
                ['Student', 'Age', 'Student Email', 'Guardian', 'Guardian Email', 'Guardian Phone', 'Course', 'Status', 'Submitted At'],
                admissionItems.map((r) => [
                  r.student_name,
                  r.student_age,
                  r.student_email || '',
                  r.guardian_name,
                  r.guardian_email,
                  r.guardian_phone,
                  r.course_title_ar,
                  r.status,
                  formatArrivalTimestamp(r.created_at, lang)?.csvLabel || '',
                ])
              )
            }
          >
            <FileSpreadsheet className="w-4 h-4" />
            <span>{lang === 'ar' ? 'تصدير CSV' : 'Export CSV'}</span>
          </SecondaryButton>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1.5">
            {(['all', 'pending', 'approved', 'rejected'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => {
                  setAdmissionFilter(st);
                  setAdmissionPage(1);
                  setGuardianReqPage(1);
                }}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold border cursor-pointer ${
                  admissionFilter === st
                    ? 'bg-[#0F213E] text-white border-[#0F213E] dark:bg-[#C98A1E] dark:border-[#C98A1E]'
                    : 'bg-white dark:bg-[#0F213E] border-[#E5DEC9] dark:border-[#233C63]'
                }`}
              >
                {st === 'all'
                  ? lang === 'ar' ? 'الكل' : 'All'
                  : st === 'pending'
                  ? lang === 'ar' ? 'معلقة' : 'Pending'
                  : st === 'approved'
                  ? lang === 'ar' ? 'مقبولة' : 'Approved'
                  : lang === 'ar' ? 'مرفوضة' : 'Rejected'}
              </button>
            ))}
          </div>
          <div className="relative flex-1 min-w-[200px] max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3" />
            <input
              value={admissionSearch}
              onChange={(e) => setAdmissionSearch(e.target.value)}
              placeholder={lang === 'ar' ? 'بحث في الطلبات...' : 'Search applications...'}
              className="w-full rounded-xl border border-[#D6CDB4] dark:border-[#294A7D] bg-white dark:bg-[#0F213E] ps-9 pe-3 py-1.5 text-sm"
            />
          </div>
        </div>

        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-base font-extrabold">{lang === 'ar' ? 'طلبات التحاق الطلاب' : 'Student Admission Requests'}</h3>
            <span className="text-xs font-bold text-slate-500 tabular-nums">
              {admissionTotal} {lang === 'ar' ? 'طلب' : 'requests'}
            </span>
          </div>
          {admissionsList.isLoading && !admissionsList.data ? (
            <AdminTableSkeleton rows={4} />
          ) : (
            <ResponsiveTable
              data={admissionItems}
              emptyTitle={lang === 'ar' ? 'لا توجد طلبات طلاب' : 'No student requests'}
              columns={[
                {
                  key: 'student',
                  header: lang === 'ar' ? 'الطالب' : 'Student',
                  render: (r) => (
                    <div className="text-xs">
                      <div className="font-bold">{r.student_name} ({r.student_age})</div>
                      {r.student_email && <div className="text-[#0F766E] dark:text-[#2DD4BF] font-mono-tabular">{r.student_email}</div>}
                    </div>
                  ),
                },
                {
                  key: 'guardian',
                  header: lang === 'ar' ? 'ولي الأمر' : 'Guardian',
                  render: (r) => (
                    <div className="text-xs">
                      <div className="font-semibold">{r.guardian_name}</div>
                      <div className="text-slate-500 font-mono-tabular">{r.guardian_phone} · {r.guardian_email}</div>
                    </div>
                  ),
                },
                { key: 'course', header: lang === 'ar' ? 'الحلقة' : 'Preferred Course', render: (r) => r.course_title_ar || '—' },
                {
                  key: 'arrived_at',
                  header: lang === 'ar' ? 'تاريخ ووقت الوصول' : 'Submitted At',
                  render: (r) => <ArrivalTimeCell createdAt={r.created_at} status={r.status} lang={lang} />,
                },
                { key: 'status', header: lang === 'ar' ? 'الحالة' : 'Status', render: (r) => r.status },
                {
                  key: 'act',
                  header: lang === 'ar' ? 'القرار' : 'Action',
                  align: 'end',
                  render: (r) =>
                    r.status === 'pending' ? (
                      <div className="inline-flex gap-2">
                        <button onClick={() => decide(r.id, 'approved')} className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-bold bg-[#0F766E] text-white cursor-pointer">
                          <CheckCircle2 className="w-3.5 h-3.5" /> {lang === 'ar' ? 'قبول' : 'Approve'}
                        </button>
                        <button onClick={() => decide(r.id, 'rejected')} className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-bold bg-red-700 text-white cursor-pointer">
                          <XCircle className="w-3.5 h-3.5" /> {lang === 'ar' ? 'رفض' : 'Reject'}
                        </button>
                      </div>
                    ) : (
                      <span>—</span>
                    ),
                },
              ]}
            />
          )}
          <AdminListPagination
            page={admissionPage}
            totalPages={admissionTotalPages}
            total={admissionTotal}
            limit={ADMIN_PAGE_LIMIT}
            isFetching={admissionsList.isFetching}
            onPageChange={setAdmissionPage}
            lang={lang}
          />
        </div>

        <div className="space-y-3 pt-2">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-base font-extrabold">{lang === 'ar' ? 'طلبات تفعيل حسابات أولياء الأمور (بكود الطالب)' : 'Guardian Account Activation Requests'}</h3>
            <span className="text-xs font-bold text-slate-500 tabular-nums">
              {guardianReqTotal} {lang === 'ar' ? 'طلب' : 'requests'}
            </span>
          </div>
          {guardianReqsList.isLoading && !guardianReqsList.data ? (
            <AdminTableSkeleton rows={4} />
          ) : (
            <ResponsiveTable
              data={guardianReqItems}
              emptyTitle={lang === 'ar' ? 'لا توجد طلبات أولياء أمور' : 'No guardian activation requests'}
              columns={[
                {
                  key: 'guardian',
                  header: lang === 'ar' ? 'ولي الأمر' : 'Guardian',
                  render: (r) => (
                    <div className="text-xs">
                      <div className="font-bold">{r.full_name}</div>
                      <div className="text-[#0F766E] dark:text-[#2DD4BF] font-mono-tabular">{r.email}</div>
                      {r.phone && <div className="text-slate-500 font-mono-tabular">{r.phone}</div>}
                    </div>
                  ),
                },
                {
                  key: 'student',
                  header: lang === 'ar' ? 'الطالب وكود الربط' : 'Linked Student',
                  render: (r) => (
                    <div className="text-xs">
                      <div className="font-semibold">{r.student_name || '—'}</div>
                      <div className="font-mono-tabular text-[#C98A1E] font-bold">{r.student_code}</div>
                    </div>
                  ),
                },
                {
                  key: 'arrived_at',
                  header: lang === 'ar' ? 'تاريخ ووقت الوصول' : 'Submitted At',
                  render: (r) => <ArrivalTimeCell createdAt={r.created_at} status={r.status} lang={lang} />,
                },
                { key: 'status', header: lang === 'ar' ? 'الحالة' : 'Status', render: (r) => r.status },
                {
                  key: 'act',
                  header: lang === 'ar' ? 'القرار' : 'Action',
                  align: 'end',
                  render: (r) =>
                    r.status === 'pending' ? (
                      <div className="inline-flex gap-2">
                        <button onClick={() => decideGuardianRequest(r.id, 'approved')} className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-bold bg-[#0F766E] text-white cursor-pointer">
                          <CheckCircle2 className="w-3.5 h-3.5" /> {lang === 'ar' ? 'اعتماد ولي الأمر' : 'Approve'}
                        </button>
                        <button onClick={() => decideGuardianRequest(r.id, 'rejected')} className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-bold bg-red-700 text-white cursor-pointer">
                          <XCircle className="w-3.5 h-3.5" /> {lang === 'ar' ? 'رفض' : 'Reject'}
                        </button>
                      </div>
                    ) : (
                      <span>—</span>
                    ),
                },
              ]}
            />
          )}
          <AdminListPagination
            page={guardianReqPage}
            totalPages={guardianReqTotalPages}
            total={guardianReqTotal}
            limit={ADMIN_PAGE_LIMIT}
            isFetching={guardianReqsList.isFetching}
            onPageChange={setGuardianReqPage}
            lang={lang}
          />
        </div>
      </div>
    );
  }

  if (activeTab === 'announcements' && announcementsSubTab === 'announcements') {
    const courseOptions = summaryData?.options.courses || [];
    const studentOptions = summaryData?.options.students || [];
    const effectiveTargetCourseId = courseOptions.some((c) => String(c.id) === newAnn.target_course_id)
      ? newAnn.target_course_id
      : String(courseOptions[0]?.id || '');

    const createAnnouncement = async (e: React.FormEvent) => {
      e.preventDefault();
      try {
        await apiFetch('/api/admin/announcements', {
          method: 'POST',
          body: JSON.stringify({
            ...newAnn,
            target_course_id: newAnn.target_scope === 'course' && effectiveTargetCourseId ? Number(effectiveTargetCourseId) : undefined,
          }),
        });
        toast(lang === 'ar' ? 'تم إرسال الإعلان للمستهدفين' : 'Announcement published to targets', 'success');
        setNewAnn({ title_ar: '', body_ar: '', target_scope: 'all_students', target_course_id: String(courseOptions[0]?.id || ''), student_ids: [] });
        loadData();
      } catch (err: unknown) {
        toast(err instanceof Error ? err.message : 'Failed to publish announcement', 'error');
      }
    };

    const announcementItems = announcementsList.data?.items || [];
    const announcementTotal = announcementsList.data?.total ?? 0;
    const announcementTotalPages = announcementsList.data?.totalPages ?? 1;

    return (
      <div className="space-y-6">
        {announcementsSubTabsNode}
        <Card className="p-6 space-y-4">
          <h2 className="text-lg font-extrabold">{lang === 'ar' ? 'إرسال إعلان موجه' : 'Publish Targeted Announcement'}</h2>
          <form onSubmit={createAnnouncement} className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input placeholder={lang === 'ar' ? 'عنوان الإعلان' : 'Title'} value={newAnn.title_ar} onChange={(e) => setNewAnn({ ...newAnn, title_ar: e.target.value })} required className="rounded-xl border border-[#D6CDB4] dark:border-[#294A7D] bg-[#FAF8F3] dark:bg-[#091529] px-3 py-2 text-sm" />
              <select
                value={newAnn.target_scope}
                onChange={(e) => setNewAnn({ ...newAnn, target_scope: e.target.value as 'all_students' | 'course' | 'specific_students' })}
                className="rounded-xl border border-[#D6CDB4] dark:border-[#294A7D] bg-[#FAF8F3] dark:bg-[#091529] px-3 py-2 text-sm"
              >
                <option value="all_students">{lang === 'ar' ? 'كل الطلاب' : 'All Students'}</option>
                <option value="course">{lang === 'ar' ? 'طلاب حلقة محددة' : 'Specific Course'}</option>
                <option value="specific_students">{lang === 'ar' ? 'طلاب محددون (announcement_targets)' : 'Specific Students'}</option>
              </select>
            </div>

            {newAnn.target_scope === 'course' && (
              <select value={effectiveTargetCourseId} onChange={(e) => setNewAnn({ ...newAnn, target_course_id: e.target.value })} className="w-full rounded-xl border border-[#D6CDB4] dark:border-[#294A7D] bg-[#FAF8F3] dark:bg-[#091529] px-3 py-2 text-sm">
                {courseOptions.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
              </select>
            )}

            {newAnn.target_scope === 'specific_students' && (
              <div className="flex flex-wrap gap-3 p-3 rounded-xl bg-[#FAF8F3] dark:bg-[#13284A] border border-[#E5DEC9] dark:border-[#233C63] max-h-48 overflow-y-auto">
                {studentOptions.map((s) => (
                  <label key={s.id} className="inline-flex items-center gap-1.5 text-xs font-semibold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={newAnn.student_ids.includes(s.id)}
                      onChange={(e) => {
                        const next = e.target.checked
                          ? [...newAnn.student_ids, s.id]
                          : newAnn.student_ids.filter((id) => id !== s.id);
                        setNewAnn({ ...newAnn, student_ids: next });
                      }}
                    />
                    <span>{s.full_name_ar}</span>
                  </label>
                ))}
              </div>
            )}

            <textarea rows={2} placeholder={lang === 'ar' ? 'نص الإعلان' : 'Announcement body'} value={newAnn.body_ar} onChange={(e) => setNewAnn({ ...newAnn, body_ar: e.target.value })} required className="w-full rounded-xl border border-[#D6CDB4] dark:border-[#294A7D] bg-[#FAF8F3] dark:bg-[#091529] px-3 py-2 text-sm" />
            <PrimaryButton type="submit">{lang === 'ar' ? 'نشر الإعلان' : 'Publish Announcement'}</PrimaryButton>
          </form>
        </Card>

        <AdminListSearchHeader
          search={announcementSearch}
          onSearchChange={setAnnouncementSearch}
          searchPlaceholder={lang === 'ar' ? 'ابحث في عنوان الإعلان أو المحتوى أو الحلقة...' : 'Search announcements by title, body, or course...'}
          total={announcementTotal}
          isFetching={announcementsList.isFetching}
          lang={lang}
        />

        {announcementsList.isLoading && !announcementsList.data ? (
          <AdminTableSkeleton rows={5} />
        ) : (
          <ResponsiveTable
            data={announcementItems}
            emptyTitle={lang === 'ar' ? 'لا توجد إعلانات' : 'No announcements'}
            columns={[
              { key: 'title', header: lang === 'ar' ? 'العنوان' : 'Title', render: (r) => r.title_ar },
              { key: 'scope', header: lang === 'ar' ? 'الاستهداف' : 'Target', render: (r) => r.target_scope },
              { key: 'course', header: lang === 'ar' ? 'الحلقة' : 'Course', render: (r) => r.course_title_ar || '—' },
              { key: 'date', header: lang === 'ar' ? 'التاريخ' : 'Date', render: (r) => <span className="font-mono-tabular">{String(r.created_at).slice(0, 10)}</span> },
              {
                key: 'act',
                header: '',
                align: 'end',
                render: (r) => (
                  <button
                    type="button"
                    onClick={() => setDeleteTarget({ type: 'announcements', id: r.id, label: r.title_ar })}
                    className="p-1.5 text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 rounded-lg cursor-pointer"
                    title={lang === 'ar' ? 'حذف الإعلان' : 'Delete Announcement'}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                ),
              },
            ]}
          />
        )}

        <AdminListPagination
          page={announcementPage}
          totalPages={announcementTotalPages}
          total={announcementTotal}
          limit={ADMIN_PAGE_LIMIT}
          isFetching={announcementsList.isFetching}
          onPageChange={setAnnouncementPage}
          lang={lang}
        />
        {confirmDeleteModalNode}
      </div>
    );
  }

  if (activeTab === 'exams' && (examsSubTab === 'center' || examsSubTab === 'placement')) {
    const courseOptions = (summaryData?.options.courses || []).map((c) => ({ id: c.id, title_ar: c.label }));
    const examItems = examsList.data?.items || [];
    const examTotal = examsList.data?.total ?? 0;
    const examTotalPages = examsList.data?.totalPages ?? 1;

    return (
      <div className="space-y-6">
        {examsSubTabsNode}

        {examsSubTab === 'center' ? (
          <div className="space-y-4">
            <AdminListSearchHeader
              search={examSearch}
              onSearchChange={setExamSearch}
              searchPlaceholder={lang === 'ar' ? 'ابحث بعنوان الامتحان أو اسم الحلقة...' : 'Search exams by title or course...'}
              total={examTotal}
              isFetching={examsList.isFetching}
              lang={lang}
            />
            {examsList.isLoading && !examsList.data ? (
              <AdminTableSkeleton rows={5} />
            ) : (
              <ExamCenter courses={courseOptions} exams={examItems} onReload={loadData} />
            )}
            <AdminListPagination
              page={examPage}
              totalPages={examTotalPages}
              total={examTotal}
              limit={ADMIN_PAGE_LIMIT}
              isFetching={examsList.isFetching}
              onPageChange={setExamPage}
              lang={lang}
            />
          </div>
        ) : (
          <PlacementTestEditor />
        )}
      </div>
    );
  }

  if (activeTab === 'exams' && examsSubTab === 'certificates') {
    const studentOptions = summaryData?.options.students || [];
    const courseOptions = summaryData?.options.courses || [];
    const effectiveCertStudentId = studentOptions.some((s) => String(s.id) === newCert.student_id)
      ? newCert.student_id
      : String(studentOptions[0]?.id || '');
    const effectiveCertCourseId = courseOptions.some((c) => String(c.id) === newCert.course_id)
      ? newCert.course_id
      : String(courseOptions[0]?.id || '');

    const issueCert = async (e: React.FormEvent) => {
      e.preventDefault();
      if (!effectiveCertStudentId || !effectiveCertCourseId) {
        toast(lang === 'ar' ? 'يجب توفر طالب وحلقة لإصدار الشهادة' : 'Student and course are required', 'error');
        return;
      }
      try {
        const res = await apiFetch<{ verification_code: string }>('/api/admin/certificates', {
          method: 'POST',
          body: JSON.stringify({ ...newCert, student_id: effectiveCertStudentId, course_id: effectiveCertCourseId }),
        });
        toast(`${lang === 'ar' ? 'صدرت الشهادة برقم:' : 'Certificate issued:'} ${res.verification_code}`, 'success');
        loadData();
      } catch (err: unknown) {
        toast(err instanceof Error ? err.message : 'Failed to issue certificate', 'error');
      }
    };

    const revokeCert = async (id: number) => {
      try {
        await apiFetch(`/api/admin/certificates/${id}/revoke`, { method: 'POST' });
        toast(lang === 'ar' ? 'تم سحب الشهادة وتسجيل العملية' : 'Certificate revoked', 'info');
        loadData();
      } catch (err: unknown) {
        toast(err instanceof Error ? err.message : 'Failed to revoke certificate', 'error');
      }
    };

    const certItems = certificatesList.data?.items || [];
    const certTotal = certificatesList.data?.total ?? 0;
    const certTotalPages = certificatesList.data?.totalPages ?? 1;

    return (
      <div className="space-y-6">
        {examsSubTabsNode}
        <Card className="p-6 space-y-4">
          <h2 className="text-lg font-extrabold">{lang === 'ar' ? 'إصدار شهادة برقم تحقق فريد' : 'Issue Verifiable Certificate'}</h2>
          <form onSubmit={issueCert} className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <select value={effectiveCertStudentId} onChange={(e) => setNewCert({ ...newCert, student_id: e.target.value })} className="rounded-xl border border-[#D6CDB4] dark:border-[#294A7D] bg-[#FAF8F3] dark:bg-[#091529] px-3 py-2 text-sm">
              {studentOptions.length === 0 && <option value="">{lang === 'ar' ? 'لا يوجد طلاب' : 'No students'}</option>}
              {studentOptions.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
            </select>
            <select value={effectiveCertCourseId} onChange={(e) => setNewCert({ ...newCert, course_id: e.target.value })} className="rounded-xl border border-[#D6CDB4] dark:border-[#294A7D] bg-[#FAF8F3] dark:bg-[#091529] px-3 py-2 text-sm">
              {courseOptions.length === 0 && <option value="">{lang === 'ar' ? 'لا توجد كورسات' : 'No courses'}</option>}
              {courseOptions.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
            </select>
            <input placeholder={lang === 'ar' ? 'عنوان الشهادة' : 'Title'} value={newCert.title_ar} onChange={(e) => setNewCert({ ...newCert, title_ar: e.target.value })} required className="rounded-xl border border-[#D6CDB4] dark:border-[#294A7D] bg-[#FAF8F3] dark:bg-[#091529] px-3 py-2 text-sm" />
            <input placeholder={lang === 'ar' ? 'التقدير' : 'Grade'} value={newCert.grade_label} onChange={(e) => setNewCert({ ...newCert, grade_label: e.target.value })} required className="rounded-xl border border-[#D6CDB4] dark:border-[#294A7D] bg-[#FAF8F3] dark:bg-[#091529] px-3 py-2 text-sm" />
            <div className="sm:col-span-4"><PrimaryButton type="submit">{lang === 'ar' ? 'إصدار الشهادة' : 'Issue Certificate'}</PrimaryButton></div>
          </form>
        </Card>

        <AdminListSearchHeader
          search={certificateSearch}
          onSearchChange={setCertificateSearch}
          searchPlaceholder={lang === 'ar' ? 'ابحث برقم التحقق أو اسم الطالب أو الحلقة...' : 'Search by code, student, or course...'}
          total={certTotal}
          isFetching={certificatesList.isFetching}
          lang={lang}
        />

        {certificatesList.isLoading && !certificatesList.data ? (
          <AdminTableSkeleton rows={5} />
        ) : (
          <ResponsiveTable
            data={certItems}
            emptyTitle={lang === 'ar' ? 'لا توجد شهادات' : 'No certificates'}
            columns={[
              { key: 'code', header: lang === 'ar' ? 'رقم التحقق' : 'Code', render: (r) => <span className="font-mono-tabular font-bold">{r.verification_code}</span> },
              { key: 'student', header: lang === 'ar' ? 'الطالب' : 'Student', render: (r) => r.student_name_ar },
              { key: 'grade', header: lang === 'ar' ? 'التقدير' : 'Standing', render: (r) => r.grade_label },
              { key: 'status', header: lang === 'ar' ? 'الحالة' : 'Status', render: (r) => (r.revoked_at ? (lang === 'ar' ? 'ملغاة' : 'Revoked') : (lang === 'ar' ? 'سارية' : 'Active')) },
              {
                key: 'act',
                header: '',
                align: 'end',
                render: (r) => (
                  <div className="inline-flex gap-2">
                    <button
                      onClick={async () => {
                        const { generateCertificatePDF } = await import('../../lib/pdfCertificate');
                        await generateCertificatePDF({
                          verification_code: r.verification_code,
                          student_name_ar: r.student_name_ar,
                          student_name_en: r.student_name_ar,
                          course_title_ar: r.course_title_ar,
                          course_title_en: r.course_title_ar,
                          title_ar: r.title_ar,
                          title_en: r.title_en,
                          grade_label: r.grade_label,
                          issued_at: r.issued_at,
                        });
                      }}
                      className="p-1.5 text-[#0F766E] rounded-lg cursor-pointer"
                      title="Download PDF"
                    >
                      <Download className="w-4 h-4" />
                    </button>
                    {!r.revoked_at ? (
                      <button onClick={() => revokeCert(r.id)} className="text-xs font-bold text-red-600 hover:underline cursor-pointer">
                        {lang === 'ar' ? 'إلغاء' : 'Revoke'}
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setDeleteTarget({ type: 'revoked_certificate', id: r.id, label: r.verification_code })}
                        className="p-1.5 text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 rounded-lg cursor-pointer"
                        title={lang === 'ar' ? 'حذف الشهادة الملغاة' : 'Delete Revoked Certificate'}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                ),
              },
            ]}
          />
        )}

        <AdminListPagination
          page={certificatePage}
          totalPages={certTotalPages}
          total={certTotal}
          limit={ADMIN_PAGE_LIMIT}
          isFetching={certificatesList.isFetching}
          onPageChange={setCertificatePage}
          lang={lang}
        />
        {confirmDeleteModalNode}
      </div>
    );
  }

  if (activeTab === 'teachers' && teachersSubTab === 'payroll') {
    const teacherOptions = summaryData?.options.teachers || [];
    const effectivePayTeacherId = teacherOptions.some((t) => String(t.id) === newPay.teacher_id)
      ? newPay.teacher_id
      : String(teacherOptions[0]?.id || '');

    const createPayroll = async (e: React.FormEvent) => {
      e.preventDefault();
      if (!effectivePayTeacherId) {
        toast(lang === 'ar' ? 'لا يوجد معلمون نشطون' : 'No active teachers', 'error');
        return;
      }
      try {
        await apiFetch('/api/admin/payroll', { method: 'POST', body: JSON.stringify({ ...newPay, teacher_id: effectivePayTeacherId }) });
        toast(lang === 'ar' ? 'تم إنشاء مسير الراتب' : 'Payroll created', 'success');
        loadData();
      } catch (err: unknown) {
        toast(err instanceof Error ? err.message : 'Duplicate payroll error', 'error');
      }
    };

    const markPaid = async (id: number) => {
      try {
        await apiFetch(`/api/admin/payroll/${id}/pay`, { method: 'PATCH' });
        toast(lang === 'ar' ? 'تم تأكيد صرف الراتب وتسجيله' : 'Marked as paid', 'success');
        loadData();
      } catch (err: unknown) {
        toast(err instanceof Error ? err.message : 'Failed to update payroll', 'error');
      }
    };

    const payrollItems = payrollList.data?.items || [];
    const payrollTotal = payrollList.data?.total ?? 0;
    const payrollTotalPages = payrollList.data?.totalPages ?? 1;

    return (
      <div className="space-y-6">
        {teachersSubTabsNode}
        <Card className="p-6 space-y-4">
          <div className="space-y-1">
            <h2 className="text-lg font-extrabold">{lang === 'ar' ? 'إصدار مرتب شهري للمعلم' : 'Issue Monthly Teacher Payroll'}</h2>
            <p className="text-xs text-slate-500">
              {lang === 'ar'
                ? 'يمنع النظام تكرار المرتب لنفس المعلم في نفس الشهر (UNIQUE teacher_id, month_year).'
                : 'Database constraint guarantees at most one payroll entry per teacher per month.'}
            </p>
          </div>
          <form onSubmit={createPayroll} className="grid grid-cols-1 sm:grid-cols-5 gap-3">
            <select value={effectivePayTeacherId} onChange={(e) => setNewPay({ ...newPay, teacher_id: e.target.value })} className="rounded-xl border border-[#D6CDB4] dark:border-[#294A7D] bg-[#FAF8F3] dark:bg-[#091529] px-3 py-2 text-sm">
              {teacherOptions.length === 0 && <option value="">{lang === 'ar' ? 'لا يوجد معلمون' : 'No teachers'}</option>}
              {teacherOptions.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
            </select>
            <input type="month" value={newPay.month_year} onChange={(e) => setNewPay({ ...newPay, month_year: e.target.value })} required className="rounded-xl border border-[#D6CDB4] dark:border-[#294A7D] bg-[#FAF8F3] dark:bg-[#091529] px-3 py-2 text-sm font-mono-tabular" />
            <input type="number" placeholder={lang === 'ar' ? 'الأساسي' : 'Base'} value={newPay.base_amount} onChange={(e) => setNewPay({ ...newPay, base_amount: e.target.value })} required className="rounded-xl border border-[#D6CDB4] dark:border-[#294A7D] bg-[#FAF8F3] dark:bg-[#091529] px-3 py-2 text-sm tabular-nums" />
            <input type="number" placeholder={lang === 'ar' ? 'حوافز' : 'Bonus'} value={newPay.bonus_amount} onChange={(e) => setNewPay({ ...newPay, bonus_amount: e.target.value })} className="rounded-xl border border-[#D6CDB4] dark:border-[#294A7D] bg-[#FAF8F3] dark:bg-[#091529] px-3 py-2 text-sm tabular-nums" />
            <PrimaryButton type="submit">{lang === 'ar' ? 'اعتماد' : 'Create'}</PrimaryButton>
          </form>
        </Card>

        <AdminListSearchHeader
          search={payrollSearch}
          onSearchChange={setPayrollSearch}
          searchPlaceholder={lang === 'ar' ? 'ابحث باسم المعلم أو الشهر (2026-11) أو الحالة...' : 'Search by teacher, month, or status...'}
          total={payrollTotal}
          isFetching={payrollList.isFetching}
          lang={lang}
        />

        {payrollList.isLoading && !payrollList.data ? (
          <AdminTableSkeleton rows={5} />
        ) : (
          <ResponsiveTable
            data={payrollItems}
            emptyTitle={lang === 'ar' ? 'لا توجد مرتبات' : 'No payroll records'}
            columns={[
              { key: 'teacher', header: lang === 'ar' ? 'المعلم' : 'Teacher', render: (r) => r.teacher_name_ar },
              { key: 'month', header: lang === 'ar' ? 'الشهر' : 'Month', render: (r) => <span className="font-mono-tabular">{r.month_year}</span> },
              { key: 'iban', header: lang === 'ar' ? 'الحساب البنكي' : 'Bank / IBAN', render: (r) => (r.masked_iban ? `${r.bank_name} (${r.masked_iban})` : '—') },
              { key: 'net', header: lang === 'ar' ? 'الصافي' : 'Net', align: 'end', render: (r) => <span className="font-bold">{r.net_amount}</span> },
              {
                key: 'status',
                header: lang === 'ar' ? 'الحالة' : 'Status',
                align: 'end',
                render: (r) =>
                  r.status === 'paid' ? (
                    <span className="text-xs font-bold text-[#0F766E] dark:text-[#2DD4BF]">{lang === 'ar' ? 'تم الصرف' : 'Paid'}</span>
                  ) : (
                    <button onClick={() => markPaid(r.id)} className="rounded-lg px-3 py-1 text-xs font-bold bg-[#C98A1E] text-white cursor-pointer">
                      {lang === 'ar' ? 'صرف الآن' : 'Mark Paid'}
                    </button>
                  ),
              },
              {
                key: 'act',
                header: '',
                align: 'end',
                render: (r) => (
                  <button
                    type="button"
                    onClick={() =>
                      setDeleteTarget({
                        type: 'payroll',
                        id: r.id,
                        label: `${r.teacher_name_ar} · ${r.month_year}`,
                        meta: { isPaid: r.status === 'paid' },
                      })
                    }
                    className="p-1.5 text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 rounded-lg cursor-pointer"
                    title={lang === 'ar' ? 'حذف سجل الراتب' : 'Delete Payroll'}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                ),
              },
            ]}
          />
        )}

        <AdminListPagination
          page={payrollPage}
          totalPages={payrollTotalPages}
          total={payrollTotal}
          limit={ADMIN_PAGE_LIMIT}
          isFetching={payrollList.isFetching}
          onPageChange={setPayrollPage}
          lang={lang}
        />
        {confirmDeleteModalNode}
      </div>
    );
  }

  if (activeTab === 'courses' && coursesSubTab === 'games') {
    if (summaryLoading && !summaryData) return <LoadingState variant="dashboard" />;
    const games = summaryData?.games || [];
    return (
      <div className="space-y-6">
        {coursesSubTabsNode}
        <h2 className="text-xl font-extrabold">{lang === 'ar' ? 'إدارة الألعاب التعليمية' : 'Educational Games'}</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {games.map((g) => (
            <Card key={g.id} className="p-5 space-y-3">
              <div className="text-xs font-mono-tabular text-[#0F766E] dark:text-[#2DD4BF]">{g.category}</div>
              <h3 className="font-bold">{tField(g as unknown as Record<string, unknown>, 'title', lang)}</h3>
              <SecondaryButton onClick={() => onLaunchGame(g.slug)} className="w-full text-xs">
                {lang === 'ar' ? 'معاينة اللعبة' : 'Preview Game'}
              </SecondaryButton>
            </Card>
          ))}
        </div>
      </div>
    );
  }

  if (activeTab === 'settings' && settingsSubTab === 'legal') {
    if (summaryLoading && !summaryData) return <LoadingState variant="dashboard" />;
    const legalDocs = summaryData?.legal || [];
    const saveDoc = async (doc: { doc_type: string; version: string; title_ar: string; title_en: string; content_ar: string; content_en: string }) => {
      try {
        await apiFetch(`/api/admin/legal/${doc.doc_type}`, { method: 'PUT', body: JSON.stringify(doc) });
        toast(lang === 'ar' ? 'تم تحديث الوثيقة القانونية' : 'Legal document updated', 'success');
        loadData();
      } catch (err: unknown) {
        toast(err instanceof Error ? err.message : 'Failed to update legal document', 'error');
      }
    };

    return (
      <div className="space-y-6">
        {settingsSubTabsNode}
        <h2 className="text-xl font-extrabold">{lang === 'ar' ? 'الشروط والأحكام وسياسة الخصوصية' : 'Terms, Privacy & Refund Policies'}</h2>
        {legalDocs.map((doc) => (
          <Card key={doc.doc_type} className="p-6 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-bold">{tField(doc as unknown as Record<string, unknown>, 'title', lang)}</h3>
              <span className="text-xs font-mono-tabular text-slate-500">v{doc.version}</span>
            </div>
            <textarea
              rows={4}
              defaultValue={doc.content_ar}
              onBlur={(e) => saveDoc({ ...doc, content_ar: e.target.value })}
              className="w-full rounded-xl border border-[#D6CDB4] dark:border-[#294A7D] bg-[#FAF8F3] dark:bg-[#091529] p-3 text-sm"
            />
            <div className="text-xs text-slate-500">{lang === 'ar' ? 'يُحفظ التعديل تلقائياً عند الخروج من الحقل.' : 'Saves automatically on blur.'}</div>
          </Card>
        ))}
      </div>
    );
  }

  if (activeTab === 'students' && studentsSubTab === 'honors') {
    const honorItems = honorRollQuery.data?.items || [];
    const studentOptions = honorRollQuery.data?.studentOptions || [];
    const effectiveHonorStudentId = studentOptions.some((s) => String(s.id) === honorForm.student_id)
      ? honorForm.student_id
      : String(studentOptions[0]?.id || '');
    const selectedStudentOpt = studentOptions.find((s) => String(s.id) === effectiveHonorStudentId) || null;
    const selectedStudentHasConsent = Boolean(selectedStudentOpt?.honor_roll_consent);
    const selectedStudentAllowsPhoto = Boolean(selectedStudentOpt?.honor_roll_consent && selectedStudentOpt?.honor_roll_show_photo);

    const resetHonorForm = () => {
      setEditingHonorId(null);
      setHonorForm({
        student_id: String(studentOptions[0]?.id || ''),
        category: 'top_achiever',
        rank_order: '1',
        stage_label: studentOptions[0]?.level_name_ar || '',
        subject_label: '',
        badge_label: 'امتياز',
        score_label: '99%',
        month_label: '',
        is_active: true,
        show_photo: Boolean(studentOptions[0]?.honor_roll_consent && studentOptions[0]?.honor_roll_show_photo),
      });
    };

    const handleSaveHonor = async (e: React.FormEvent) => {
      e.preventDefault();
      if (!effectiveHonorStudentId) {
        toast(lang === 'ar' ? 'يرجى إضافة طالب أولاً' : 'Please add a student first', 'error');
        return;
      }
      if (!selectedStudentHasConsent && (!editingHonorId || honorForm.is_active)) {
        toast(
          lang === 'ar'
            ? 'لا يمكن نشر الطالب في لوحة الشرف العامة قبل تفعيل موافقة ولي الأمر أو الطالب من ملفه الشخصي.'
            : 'Guardian or student Honor Roll consent must be enabled in their profile first.',
          'error'
        );
        return;
      }
      setSavingHonor(true);
      try {
        const payload = {
          student_id: Number(effectiveHonorStudentId),
          category: honorForm.category,
          rank_order: Number(honorForm.rank_order) || 1,
          stage_label: honorForm.stage_label.trim() || selectedStudentOpt?.level_name_ar || '',
          subject_label: honorForm.subject_label.trim(),
          badge_label: honorForm.badge_label.trim() || 'امتياز',
          score_label: honorForm.score_label.trim(),
          month_label: honorForm.month_label.trim(),
          is_active: honorForm.is_active,
          show_photo: selectedStudentAllowsPhoto ? honorForm.show_photo : false,
        };
        if (editingHonorId) {
          await apiFetch(`/api/admin/honor-roll/${editingHonorId}`, {
            method: 'PATCH',
            body: JSON.stringify(payload),
          });
          toast(lang === 'ar' ? 'تم تحديث بطاقة لوحة الشرف بنجاح' : 'Honor roll entry updated', 'success');
        } else {
          await apiFetch('/api/admin/honor-roll', {
            method: 'POST',
            body: JSON.stringify(payload),
          });
          toast(lang === 'ar' ? 'تمت إضافة الطالب إلى لوحة الشرف بنجاح' : 'Student added to Honor Roll', 'success');
        }
        resetHonorForm();
        void qc.invalidateQueries({ queryKey: queryKeys.adminHonorRoll });
        void qc.invalidateQueries({ queryKey: queryKeys.publicOverview });
      } catch (err) {
        toast(err instanceof Error ? err.message : 'Unable to save honor entry', 'error');
      } finally {
        setSavingHonor(false);
      }
    };

    const handleQuickToggleHonor = async (item: AdminHonorRollItem, patch: Partial<Pick<AdminHonorRollItem, 'is_active' | 'show_photo'>>) => {
      try {
        await apiFetch(`/api/admin/honor-roll/${item.id}`, {
          method: 'PATCH',
          body: JSON.stringify(patch),
        });
        toast(lang === 'ar' ? 'تم تحديث الإعدادات' : 'Updated', 'success');
        void qc.invalidateQueries({ queryKey: queryKeys.adminHonorRoll });
        void qc.invalidateQueries({ queryKey: queryKeys.publicOverview });
      } catch (err) {
        toast(err instanceof Error ? err.message : 'Update failed', 'error');
      }
    };

    const handleDeleteHonor = async (id: string) => {
      setDeletingHonorId(id);
      try {
        await apiFetch(`/api/admin/honor-roll/${id}`, { method: 'DELETE' });
        toast(lang === 'ar' ? 'تم حذف التكريم من لوحة الشرف' : 'Removed from Honor Roll', 'info');
        void qc.invalidateQueries({ queryKey: queryKeys.adminHonorRoll });
        void qc.invalidateQueries({ queryKey: queryKeys.publicOverview });
      } catch (err) {
        toast(err instanceof Error ? err.message : 'Delete failed', 'error');
      } finally {
        setDeletingHonorId(null);
      }
    };

    const handleUploadHonorStudentPhoto = async (studentId: number, file: File) => {
      if (file.size > 8 * 1024 * 1024) {
        toast(lang === 'ar' ? 'حجم الصورة يتجاوز 8 ميجابايت' : 'Max 8 MB', 'error');
        return;
      }
      setUploadingStudentPhotoId(studentId);
      try {
        const base64Data = await compressImageFileToWebPDataUrl(file, {
          maxWidth: 512,
          maxHeight: 512,
          quality: 0.85,
        });
        await apiFetch(`/api/students/${studentId}/photo`, {
          method: 'POST',
          body: JSON.stringify({ base64Data }),
        });
        toast(lang === 'ar' ? 'تم رفع صورة الطالب بنجاح' : 'Photo uploaded', 'success');
        void qc.invalidateQueries({ queryKey: queryKeys.adminHonorRoll });
        void qc.invalidateQueries({ queryKey: queryKeys.publicOverview });
      } catch (err) {
        toast(err instanceof Error ? err.message : 'Upload failed', 'error');
      } finally {
        setUploadingStudentPhotoId(null);
      }
    };

    const topAchievers = honorItems.filter((h) => h.category === 'top_achiever');
    const monthlyStars = honorItems.filter((h) => h.category === 'monthly_star');

    return (
      <div className="space-y-6">
        {studentsSubTabsNode}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1">
            <h2 className="text-xl font-extrabold flex items-center gap-2">
              <Trophy className="w-5 h-5 text-[#C98A1E]" />
              <span>{lang === 'ar' ? 'إدارة لوحة الشرف والأوائل (حصرية للمدير)' : 'Honor Roll & Monthly Stars Manager'}</span>
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {lang === 'ar'
                ? 'اختر الطلاب المتميزين لعرضهم في صفحة لوحة الشرف المستقلة ضمن قسمَي «لوحة شرف الأوائل» و«لوحة شرف نجوم الشهر» وفق موافقة ولي الأمر وإعدادات الخصوصية الخاصة بكل طالب.'
                : 'Select distinguished students to feature on the dedicated Honor Roll page under Top Achievers and Monthly Stars, respecting guardian privacy consent.'}
            </p>
          </div>
          <a
            href="/honor-roll"
            className="inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold bg-[#F2EFE6] hover:bg-[#E5DEC9] text-[#0F213E] dark:bg-[#162C4E] dark:hover:bg-[#1E3A66] dark:text-[#F8F5EC] border border-[#E5DEC9] dark:border-[#233C63] whitespace-nowrap shrink-0 transition-colors"
          >
            <ExternalLink className="w-3.5 h-3.5 text-[#C98A1E]" />
            <span>{lang === 'ar' ? 'معاينة صفحة لوحة الشرف' : 'View Honor Roll Page'}</span>
          </a>
        </div>

        <Card className="p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-extrabold">
              {editingHonorId
                ? lang === 'ar'
                  ? 'تعديل بيانات التكريم'
                  : 'Edit Honor Entry'
                : lang === 'ar'
                ? 'إضافة طالب جديد للوحة الشرف'
                : 'Add Student to Honor Roll'}
            </h3>
            {editingHonorId && (
              <button type="button" onClick={resetHonorForm} className="text-xs text-slate-500 hover:underline cursor-pointer">
                {lang === 'ar' ? 'إلغاء التعديل' : 'Cancel Edit'}
              </button>
            )}
          </div>

          <form onSubmit={handleSaveHonor} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-bold">{lang === 'ar' ? 'الطالب' : 'Student'}</label>
                <select
                  value={effectiveHonorStudentId}
                  onChange={(e) => {
                    const nextId = e.target.value;
                    const opt = studentOptions.find((s) => String(s.id) === nextId);
                    setHonorForm((prev) => ({
                      ...prev,
                      student_id: nextId,
                      stage_label: prev.stage_label || opt?.level_name_ar || '',
                      show_photo: Boolean(opt?.honor_roll_consent && opt?.honor_roll_show_photo),
                    }));
                  }}
                  className="w-full rounded-xl border border-[#D6CDB4] dark:border-[#294A7D] bg-[#FAF8F3] dark:bg-[#091529] px-3 py-2 text-sm"
                >
                  {studentOptions.length === 0 && <option value="">{lang === 'ar' ? 'لا يوجد طلاب' : 'No students'}</option>}
                  {studentOptions.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.full_name_ar} ({s.student_code}) —{' '}
                      {s.honor_roll_consent
                        ? lang === 'ar'
                          ? '✓ موافق'
                          : '✓ Consented'
                        : lang === 'ar'
                        ? '✗ لم يوافق'
                        : '✗ No Consent'}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold">{lang === 'ar' ? 'اللوحة المطلوب النشر فيها' : 'Honor Category'}</label>
                <select
                  value={honorForm.category}
                  onChange={(e) => setHonorForm({ ...honorForm, category: e.target.value as 'top_achiever' | 'monthly_star' })}
                  className="w-full rounded-xl border border-[#D6CDB4] dark:border-[#294A7D] bg-[#FAF8F3] dark:bg-[#091529] px-3 py-2 text-sm"
                >
                  <option value="top_achiever">{lang === 'ar' ? 'لوحة شرف الأوائل' : 'Top Achievers Board'}</option>
                  <option value="monthly_star">{lang === 'ar' ? 'لوحة شرف نجوم الشهر' : 'Monthly Stars Board'}</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold">{lang === 'ar' ? 'الترتيب (1، 2، 3...)' : 'Rank Order'}</label>
                <input
                  type="number"
                  min={1}
                  max={99}
                  value={honorForm.rank_order}
                  onChange={(e) => setHonorForm({ ...honorForm, rank_order: e.target.value })}
                  className="w-full rounded-xl border border-[#D6CDB4] dark:border-[#294A7D] bg-[#FAF8F3] dark:bg-[#091529] px-3 py-2 text-sm tabular-nums"
                />
              </div>

              <input
                placeholder={lang === 'ar' ? 'المرحلة / الصف (مثال: الثاني متوسط)' : 'Stage / Grade'}
                value={honorForm.stage_label}
                onChange={(e) => setHonorForm({ ...honorForm, stage_label: e.target.value })}
                className="rounded-xl border border-[#D6CDB4] dark:border-[#294A7D] bg-[#FAF8F3] dark:bg-[#091529] px-3 py-2 text-sm"
              />
              <input
                placeholder={lang === 'ar' ? 'المادة / التميز (مثال: لغة إنجليزية / قرآن)' : 'Subject'}
                value={honorForm.subject_label}
                onChange={(e) => setHonorForm({ ...honorForm, subject_label: e.target.value })}
                className="rounded-xl border border-[#D6CDB4] dark:border-[#294A7D] bg-[#FAF8F3] dark:bg-[#091529] px-3 py-2 text-sm"
              />
              <input
                placeholder={lang === 'ar' ? 'الدرجة أو النسبة (مثال: 99%)' : 'Score Label (e.g. 99%)'}
                value={honorForm.score_label}
                onChange={(e) => setHonorForm({ ...honorForm, score_label: e.target.value })}
                className="rounded-xl border border-[#D6CDB4] dark:border-[#294A7D] bg-[#FAF8F3] dark:bg-[#091529] px-3 py-2 text-sm"
              />
              <input
                placeholder={lang === 'ar' ? 'وسام التميز (مثال: امتياز)' : 'Badge Label (e.g. Excellence)'}
                value={honorForm.badge_label}
                onChange={(e) => setHonorForm({ ...honorForm, badge_label: e.target.value })}
                className="rounded-xl border border-[#D6CDB4] dark:border-[#294A7D] bg-[#FAF8F3] dark:bg-[#091529] px-3 py-2 text-sm"
              />
              <input
                placeholder={lang === 'ar' ? 'اسم الشهر (مثال: شهر 12 / ديسمبر)' : 'Month Label (optional)'}
                value={honorForm.month_label}
                onChange={(e) => setHonorForm({ ...honorForm, month_label: e.target.value })}
                className="rounded-xl border border-[#D6CDB4] dark:border-[#294A7D] bg-[#FAF8F3] dark:bg-[#091529] px-3 py-2 text-sm sm:col-span-2"
              />
            </div>

            {selectedStudentOpt && (
              <div className="space-y-3">
                <div
                  className={`p-3.5 rounded-xl border flex items-start gap-2.5 text-xs ${
                    selectedStudentHasConsent
                      ? 'border-[#0F766E]/40 bg-[#0F766E]/10 text-[#0F766E] dark:text-[#2DD4BF]'
                      : 'border-amber-500/40 bg-amber-500/10 text-amber-800 dark:text-amber-300'
                  }`}
                >
                  {selectedStudentHasConsent ? (
                    <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5" />
                  ) : (
                    <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
                  )}
                  <div className="space-y-0.5">
                    <div className="font-extrabold">
                      {selectedStudentHasConsent
                        ? lang === 'ar'
                          ? 'ولي الأمر/الطالب موافق على النشر في لوحة الشرف العامة'
                          : 'Guardian/Student consented to public Honor Roll display'
                        : lang === 'ar'
                        ? 'لم يوافق ولي الأمر أو الطالب على الظهور في لوحة الشرف بعد'
                        : 'Guardian/Student has not consented to public Honor Roll display yet'}
                    </div>
                    <div className="opacity-90">
                      {selectedStudentHasConsent
                        ? lang === 'ar'
                          ? `طريقة العرض المختارة: ${
                              selectedStudentOpt.honor_roll_display_mode === 'full_name'
                                ? 'الاسم الكامل'
                                : 'الاسم الأول فقط'
                            } · عرض الصورة: ${selectedStudentAllowsPhoto ? 'مسموح' : 'مخفية حسب رغبة الأسرة'}`
                          : `Name mode: ${selectedStudentOpt.honor_roll_display_mode === 'full_name' ? 'Full name' : 'First name only'} · Photo: ${selectedStudentAllowsPhoto ? 'Allowed' : 'Hidden'}`
                        : lang === 'ar'
                        ? 'يجب على ولي الأمر أو الطالب تفعيل خيار الموافقة من تبويب «الملف الشخصي والصور» في ملفه الشخصي قبل إضافته.'
                        : 'Ask the guardian or student to enable Honor Roll consent in their Profile Settings tab before publishing.'}
                    </div>
                  </div>
                </div>

                <div className="p-3.5 rounded-xl bg-[#FAF8F3] dark:bg-[#091529] border border-[#E5DEC9] dark:border-[#233C63] flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <span className="w-11 h-11 rounded-full overflow-hidden border border-[#C98A1E] bg-[#F2EFE6] dark:bg-[#13284A] flex items-center justify-center shrink-0">
                      {selectedStudentOpt.photo_url ? (
                        <img src={selectedStudentOpt.photo_url} alt={selectedStudentOpt.full_name_ar} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                      ) : (
                        <User className="w-5 h-5 text-[#0F766E] dark:text-[#2DD4BF]" />
                      )}
                    </span>
                    <div className="text-xs">
                      <div className="font-bold">{selectedStudentOpt.full_name_ar}</div>
                      <div className="text-slate-500">
                        {selectedStudentOpt.has_photo
                          ? lang === 'ar'
                            ? 'توجد صورة شخصية مرفوعة للطالب'
                            : 'Student photo on file'
                          : lang === 'ar'
                          ? 'لا توجد صورة شخصية — سيظهر شعار قبعة التخرج تلقائياً'
                          : 'No photo uploaded — graduation cap emblem will display'}
                      </div>
                    </div>
                  </div>

                  <label className="inline-flex items-center gap-1.5 rounded-xl border border-[#D6CDB4] dark:border-[#294A7D] bg-white dark:bg-[#0F213E] px-3 py-1.5 text-xs font-bold cursor-pointer hover:border-[#C98A1E] whitespace-nowrap">
                    <Camera className="w-3.5 h-3.5 text-[#C98A1E]" />
                    <span>
                      {uploadingStudentPhotoId === selectedStudentOpt.id
                        ? lang === 'ar'
                          ? 'جاري الرفع...'
                          : 'Uploading...'
                        : selectedStudentOpt.has_photo
                        ? lang === 'ar'
                          ? 'تغيير الصورة'
                          : 'Change Photo'
                        : lang === 'ar'
                        ? 'رفع صورة للطالب الآن'
                        : 'Upload Student Photo'}
                    </span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      disabled={uploadingStudentPhotoId === selectedStudentOpt.id}
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        e.target.value = '';
                        if (f) void handleUploadHonorStudentPhoto(selectedStudentOpt.id, f);
                      }}
                    />
                  </label>
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-5 text-xs font-semibold">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={honorForm.is_active}
                  onChange={(e) => setHonorForm({ ...honorForm, is_active: e.target.checked })}
                />
                <span>{lang === 'ar' ? 'نشر وإظهار في صفحة لوحة الشرف' : 'Visible on Honor Roll Page'}</span>
              </label>
              <label className={`inline-flex items-center gap-2 ${selectedStudentAllowsPhoto ? 'cursor-pointer' : 'opacity-50 cursor-not-allowed'}`}>
                <input
                  type="checkbox"
                  disabled={!selectedStudentAllowsPhoto}
                  checked={selectedStudentAllowsPhoto && honorForm.show_photo}
                  onChange={(e) => setHonorForm({ ...honorForm, show_photo: e.target.checked })}
                />
                <span>
                  {selectedStudentAllowsPhoto
                    ? lang === 'ar'
                      ? 'إظهار صورة الطالب (إن وجدت)'
                      : 'Show Student Photo (if uploaded)'
                    : lang === 'ar'
                    ? 'إظهار صورة الطالب (مقيد بقرار ولي الأمر)'
                    : 'Show Student Photo (restricted by guardian privacy)'}
                </span>
              </label>
            </div>

            <div className="flex flex-wrap gap-2">
              <PrimaryButton
                type="submit"
                disabled={savingHonor || !selectedStudentOpt || (!selectedStudentHasConsent && (!editingHonorId || honorForm.is_active))}
                className="text-xs whitespace-nowrap"
              >
                <Trophy className="w-4 h-4" />
                <span>
                  {savingHonor
                    ? lang === 'ar'
                      ? 'جاري الحفظ...'
                      : 'Saving...'
                    : editingHonorId
                    ? lang === 'ar'
                      ? 'حفظ التعديلات'
                      : 'Save Changes'
                    : lang === 'ar'
                    ? 'إضافة إلى لوحة الشرف'
                    : 'Add to Honor Roll'}
                </span>
              </PrimaryButton>
              {editingHonorId && (
                <SecondaryButton type="button" onClick={resetHonorForm} className="text-xs">
                  {lang === 'ar' ? 'إلغاء' : 'Cancel'}
                </SecondaryButton>
              )}
            </div>
          </form>
        </Card>

        {honorRollQuery.isLoading ? (
          <AdminTableSkeleton rows={5} />
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {[
              { title: lang === 'ar' ? 'لوحة شرف الأوائل' : 'Top Achievers Board', list: topAchievers },
              { title: lang === 'ar' ? 'لوحة شرف نجوم الشهر' : 'Monthly Stars Board', list: monthlyStars },
            ].map((group) => (
              <Card key={group.title} className="p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="font-extrabold text-base">{group.title}</h3>
                  <span className="text-xs font-mono-tabular font-bold text-[#0F766E] dark:text-[#2DD4BF]">
                    {group.list.length}
                  </span>
                </div>
                {group.list.length === 0 ? (
                  <p className="text-xs text-slate-500 py-4 text-center">
                    {lang === 'ar' ? 'لا يوجد طلاب مضافون في هذه اللوحة بعد.' : 'No entries in this board yet.'}
                  </p>
                ) : (
                  <div className="space-y-3">
                    {group.list.map((entry) => {
                      const entryHasConsent = Boolean(entry.honor_roll_consent);
                      const entryAllowsPhoto = Boolean(entry.honor_roll_consent && entry.honor_roll_show_photo);
                      return (
                      <div
                        key={entry.id}
                        className="p-3.5 rounded-xl border border-[#E5DEC9] dark:border-[#233C63] bg-[#FAF8F3] dark:bg-[#091529] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div className="flex items-center gap-3">
                          <span className="w-7 h-7 rounded-lg bg-[#C98A1E] text-white font-mono-tabular font-extrabold text-xs flex items-center justify-center shrink-0">
                            {entry.rank_order}
                          </span>
                          <span className="w-10 h-10 rounded-full overflow-hidden border border-[#C98A1E] bg-[#0F766E] text-white flex items-center justify-center shrink-0">
                            {entryAllowsPhoto && entry.show_photo && entry.photo_url ? (
                              <img src={entry.photo_url} alt={entry.student_name_ar} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                            ) : (
                              <User className="w-4 h-4" />
                            )}
                          </span>
                          <div className="space-y-0.5 text-xs">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-extrabold text-sm">{entry.student_name_ar}</span>
                              {!entryHasConsent ? (
                                <span className="px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-700 dark:text-amber-300 text-[10px] font-bold">
                                  {lang === 'ar' ? 'بانتظار موافقة الأسرة' : 'Awaiting Consent'}
                                </span>
                              ) : (
                                <span className="px-1.5 py-0.5 rounded bg-[#0F766E]/10 text-[#0F766E] dark:text-[#2DD4BF] text-[10px] font-bold">
                                  {entry.honor_roll_display_mode === 'full_name'
                                    ? lang === 'ar'
                                      ? 'الاسم الكامل'
                                      : 'Full name'
                                    : lang === 'ar'
                                    ? 'الاسم الأول فقط'
                                    : 'First name'}
                                </span>
                              )}
                            </div>
                            <div className="text-slate-500 dark:text-slate-400">
                              {[entry.stage_label, entry.subject_label, entry.score_label || entry.badge_label, entry.month_label]
                                .filter(Boolean)
                                .join(' · ')}
                            </div>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            disabled={!entry.is_active && !entryHasConsent}
                            onClick={() => void handleQuickToggleHonor(entry, { is_active: !entry.is_active })}
                            title={
                              !entry.is_active && !entryHasConsent
                                ? lang === 'ar'
                                  ? 'موافقة ولي الأمر مطلوبة قبل النشر'
                                  : 'Guardian consent required'
                                : undefined
                            }
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold ${
                              !entry.is_active && !entryHasConsent ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'
                            } ${
                              entry.is_active && entryHasConsent
                                ? 'bg-[#0F766E] text-white'
                                : 'bg-slate-200 dark:bg-[#162C4E] text-slate-600 dark:text-slate-300'
                            }`}
                          >
                            {entry.is_active && entryHasConsent
                              ? lang === 'ar'
                                ? 'منشور'
                                : 'Active'
                              : !entryHasConsent
                              ? lang === 'ar'
                                ? 'موقوف لعدم الموافقة'
                                : 'Blocked'
                              : lang === 'ar'
                              ? 'مخفي'
                              : 'Hidden'}
                          </button>
                          {entry.has_photo && (
                            <button
                              type="button"
                              disabled={!entryAllowsPhoto}
                              onClick={() => void handleQuickToggleHonor(entry, { show_photo: !entry.show_photo })}
                              className={`px-2 py-1 rounded-lg border border-[#D6CDB4] dark:border-[#294A7D] text-[11px] font-bold ${
                                entryAllowsPhoto ? 'cursor-pointer' : 'opacity-50 cursor-not-allowed'
                              }`}
                            >
                              {entryAllowsPhoto && entry.show_photo
                                ? lang === 'ar'
                                  ? 'الصورة ظاهرة'
                                  : 'Photo On'
                                : lang === 'ar'
                                ? 'الصورة مخفية'
                                : 'Photo Off'}
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              setEditingHonorId(entry.id);
                              setHonorForm({
                                student_id: String(entry.student_id),
                                category: entry.category,
                                rank_order: String(entry.rank_order),
                                stage_label: entry.stage_label || '',
                                subject_label: entry.subject_label || '',
                                badge_label: entry.badge_label || 'امتياز',
                                score_label: entry.score_label || '',
                                month_label: entry.month_label || '',
                                is_active: entry.is_active,
                                show_photo: entry.show_photo,
                              });
                            }}
                            className="p-1.5 text-[#0F766E] dark:text-[#2DD4BF] hover:bg-[#0F766E]/10 rounded-lg cursor-pointer"
                            title={lang === 'ar' ? 'تعديل' : 'Edit'}
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            disabled={deletingHonorId === entry.id}
                            onClick={() => void handleDeleteHonor(entry.id)}
                            className="p-1.5 text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 rounded-lg cursor-pointer"
                            title={lang === 'ar' ? 'حذف' : 'Delete'}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                      );
                    })}
                  </div>
                )}
              </Card>
            ))}
          </div>
        )}
      </div>
    );
  }

  if (activeTab === 'settings' && settingsSubTab === 'audit') {
    const auditItems = auditLogsList.data?.items || [];
    const auditTotal = auditLogsList.data?.total ?? 0;
    const auditTotalPages = auditLogsList.data?.totalPages ?? 1;

    return (
      <div className="space-y-6">
        {settingsSubTabsNode}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1">
            <h2 className="text-xl font-extrabold">{lang === 'ar' ? 'سجل العمليات (Audit Logs)' : 'System Audit Logs'}</h2>
            <p className="text-xs text-slate-500">
              {lang === 'ar'
                ? 'سجل تدقيق محمي وغير قابل للحذف اليدوي، مع حفظ البيانات المقنّعة وتطبيق سياسة الاحتفاظ التلقائي لمدة 24 شهراً.'
                : 'Immutable audit trail protected from manual deletion, using masked identifiers and a 24-month retention policy.'}
            </p>
          </div>
        </div>

        <AdminListSearchHeader
          search={auditSearch}
          onSearchChange={setAuditSearch}
          searchPlaceholder={lang === 'ar' ? 'ابحث باسم المنفذ أو الإجراء أو الكيان...' : 'Search by actor, action, entity type, or ID...'}
          total={auditTotal}
          isFetching={auditLogsList.isFetching}
          lang={lang}
          actions={
            <select
              value={auditActionFilter}
              onChange={(e) => {
                setAuditActionFilter(e.target.value);
                setAuditPage(1);
              }}
              aria-label={lang === 'ar' ? 'تصفية حسب نوع الإجراء' : 'Filter by action'}
              className="rounded-xl border border-[#D6CDB4] dark:border-[#294A7D] bg-white dark:bg-[#0F213E] px-3 py-2 text-xs font-bold"
            >
              <option value="all">{lang === 'ar' ? 'كل الإجراءات' : 'All Actions'}</option>
              {AUDIT_ACTION_OPTIONS.map((act) => (
                <option key={act} value={act}>
                  {act}
                </option>
              ))}
            </select>
          }
        />

        {auditLogsList.isLoading && !auditLogsList.data ? (
          <AdminTableSkeleton rows={8} />
        ) : (
          <ResponsiveTable
            data={auditItems}
            emptyTitle={lang === 'ar' ? 'السجل فارغ' : 'No audit logs'}
            columns={[
              { key: 'time', header: lang === 'ar' ? 'الوقت' : 'Time', render: (r) => <span className="font-mono-tabular text-xs">{r.created_at}</span> },
              { key: 'actor', header: lang === 'ar' ? 'المنفذ' : 'Actor', render: (r) => r.actor_name },
              { key: 'action', header: lang === 'ar' ? 'الإجراء' : 'Action', render: (r) => <span className="font-mono-tabular text-xs font-bold">{r.action}</span> },
              { key: 'entity', header: lang === 'ar' ? 'الكيان' : 'Entity', render: (r) => `${r.entity_type} #${r.entity_id}` },
            ]}
          />
        )}

        <AdminListPagination
          page={auditPage}
          totalPages={auditTotalPages}
          total={auditTotal}
          limit={ADMIN_PAGE_LIMIT}
          isFetching={auditLogsList.isFetching}
          onPageChange={setAuditPage}
          lang={lang}
        />
      </div>
    );
  }

  // Settings Tab: Role Management + Create Secondary Admin + Supabase SQL Export
  const profileItems = profilesList.data?.items || [];
  const profileTotal = profilesList.data?.total ?? 0;
  const profileTotalPages = profilesList.data?.totalPages ?? 1;

  const changeRole = async (userId: string | number, role: 'student' | 'admin' | 'guardian') => {
    try {
      await runWithAdminReauth(
        {
          titleAr: 'تأكيد تغيير صلاحيات المستخدم',
          titleEn: 'Confirm Role Change',
          descriptionAr: `تغيير دور الحساب إلى (${role}) إجراء أمني حساس يُنهي الجلسات النشطة لذلك الحساب.`,
          descriptionEn: `Changing account role to (${role}) will update permissions and revoke active sessions.`,
        },
        async (reauth) => {
          await apiFetch(`/api/admin/users/${userId}/role`, {
            method: 'PATCH',
            body: JSON.stringify({ role, ...reauth }),
          });
          toast(lang === 'ar' ? 'تم تحديث الدور وتسجيله في سجل العمليات' : 'Role updated and audited', 'success');
          loadData();
        }
      );
    } catch (err: unknown) {
      toast(err instanceof Error ? err.message : 'Unable to update role', 'error');
    }
  };

  const createSecondaryAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newAdmin.password.length < 8) {
      toast(lang === 'ar' ? 'كلمة المرور يجب أن تكون 8 أحرف على الأقل' : 'Password must be at least 8 characters', 'error');
      return;
    }
    setCreatingAdmin(true);
    try {
      const payloadSnapshot = { ...newAdmin };
      await runWithAdminReauth(
        {
          titleAr: 'تأكيد إنشاء حساب مدير جديد',
          titleEn: 'Confirm New Administrator Creation',
          descriptionAr: `سيتم منح (${payloadSnapshot.email}) صلاحيات إدارة الأكاديمية الكاملة.`,
          descriptionEn: `Granting full Academy administration access to (${payloadSnapshot.email}).`,
        },
        async (reauth) => {
          await apiFetch('/api/admin/admins', {
            method: 'POST',
            body: JSON.stringify({ ...payloadSnapshot, ...reauth }),
          });
          toast(
            lang === 'ar'
              ? `تمت إضافة المدير (${payloadSnapshot.email}) ويمكنه الدخول لنفس لوحة الإدارة فوراً`
              : `Administrator (${payloadSnapshot.email}) created and ready to sign in`,
            'success'
          );
          setNewAdmin({ full_name: '', email: '', password: '' });
          setShowNewAdminPass(false);
          loadData();
        }
      );
    } catch (err: unknown) {
      toast(err instanceof Error ? err.message : 'Unable to create admin', 'error');
    } finally {
      setCreatingAdmin(false);
    }
  };

  const saveSiteStatsSettings = async () => {
    setSavingSiteStats(true);
    try {
      await apiFetch('/api/admin/site-settings', {
        method: 'PATCH',
        body: JSON.stringify({
          show_strip: siteStatsDraft.show_strip,
          show_students: siteStatsDraft.show_students,
          show_teachers: siteStatsDraft.show_teachers,
          show_courses: siteStatsDraft.show_courses,
          show_lessons: siteStatsDraft.show_lessons,
        }),
      });
      toast(
        lang === 'ar'
          ? 'تم حفظ إعدادات شريط الإحصائيات وتحديث الصفحة الرئيسية بنجاح'
          : 'Homepage stats strip settings saved',
        'success'
      );
      void qc.invalidateQueries({ queryKey: queryKeys.adminSiteSettings });
      void qc.invalidateQueries({ queryKey: queryKeys.publicOverview });
    } catch (err: unknown) {
      toast(err instanceof Error ? err.message : 'Unable to save stats settings', 'error');
    } finally {
      setSavingSiteStats(false);
    }
  };

  const activeStatsCount = [
    siteStatsDraft.show_students,
    siteStatsDraft.show_teachers,
    siteStatsDraft.show_courses,
    siteStatsDraft.show_lessons,
  ].filter(Boolean).length;

  return (
    <div className="space-y-6">
      {settingsSubTabsNode}

      {settingsSubTab === 'site' && (
        <Card className="p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <SlidersHorizontal className="w-5 h-5 text-[#C98A1E]" />
                <h3 className="text-base font-extrabold">
                  {lang === 'ar' ? 'التحكم في شريط إحصائيات الصفحة الرئيسية' : 'Homepage Stats Strip Controls'}
                </h3>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                {lang === 'ar'
                  ? 'يتيح لك هذا الخيار إظهار أو إخفاء شريط الأرقام بالكامل في الصفحة الرئيسية (مفيد في بداية انطلاق الأكاديمية) أو اختيار رقم أو رقمين فقط ليظهرا بشكل متوازن.'
                  : 'Show or hide the public stats strip entirely, or select individual counters to display.'}
              </p>
            </div>
            <label className="inline-flex items-center gap-2.5 rounded-xl border border-[#D6CDB4] dark:border-[#294A7D] bg-[#FAF8F3] dark:bg-[#13284A] px-3.5 py-2 text-xs font-extrabold cursor-pointer select-none shrink-0">
              <input
                type="checkbox"
                checked={siteStatsDraft.show_strip}
                onChange={(e) => setSiteStatsDraft((prev) => ({ ...prev, show_strip: e.target.checked }))}
                className="w-4 h-4 accent-[#0F766E]"
              />
              <span>{lang === 'ar' ? 'إظهار الشريط في الرئيسية' : 'Show Strip on Homepage'}</span>
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {[
              {
                key: 'show_students' as const,
                labelAr: 'عدد الطلاب',
                labelEn: 'Active Students Count',
                hintAr: 'يعرض إجمالي الطلاب المسجلين حالياً',
                hintEn: 'Displays currently enrolled students',
              },
              {
                key: 'show_teachers' as const,
                labelAr: 'عدد المعلمين',
                labelEn: 'Certified Teachers Count',
                hintAr: 'يعرض عدد المعلمين والمعلمات المعتمدين',
                hintEn: 'Displays total certified teachers',
              },
              {
                key: 'show_courses' as const,
                labelAr: 'عدد الحلقات والدورات',
                labelEn: 'Courses Count',
                hintAr: 'يعرض عدد الدورات النشطة في الأكاديمية',
                hintEn: 'Displays active academy courses',
              },
              {
                key: 'show_lessons' as const,
                labelAr: 'عدد الحصص المجدولة',
                labelEn: 'Scheduled Lessons Count',
                hintAr: 'يعرض إجمالي الحصص والدروس المنشأة',
                hintEn: 'Displays scheduled live sessions',
              },
            ].map((item) => {
              const enabled = siteStatsDraft[item.key];
              return (
                <label
                  key={item.key}
                  className={`flex items-start justify-between gap-2 rounded-xl border px-3.5 py-3 text-xs cursor-pointer transition-colors ${
                    !siteStatsDraft.show_strip
                      ? 'opacity-50 border-[#E5DEC9] dark:border-[#233C63] bg-[#FAF8F3] dark:bg-[#091529]'
                      : enabled
                      ? 'border-[#0F766E] bg-[#0F766E]/10 text-[#0F213E] dark:text-[#F8F5EC]'
                      : 'border-[#E5DEC9] dark:border-[#233C63] bg-[#FAF8F3] dark:bg-[#13284A] text-slate-600 dark:text-slate-300'
                  }`}
                >
                  <div className="space-y-0.5">
                    <div className="font-bold">{lang === 'ar' ? item.labelAr : item.labelEn}</div>
                    <div className="text-[11px] opacity-80">{lang === 'ar' ? item.hintAr : item.hintEn}</div>
                  </div>
                  <input
                    type="checkbox"
                    disabled={!siteStatsDraft.show_strip}
                    checked={enabled}
                    onChange={(e) => setSiteStatsDraft((prev) => ({ ...prev, [item.key]: e.target.checked }))}
                    className="w-4 h-4 accent-[#0F766E] mt-0.5 shrink-0"
                  />
                </label>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <span className="text-xs text-slate-500">
              {!siteStatsDraft.show_strip || activeStatsCount === 0
                ? lang === 'ar'
                  ? 'الشريط مخفي حالياً ولن يظهر في الصفحة الرئيسية.'
                  : 'The strip is currently hidden from the homepage.'
                : lang === 'ar'
                ? `سيتم عرض ${activeStatsCount} من أصل 4 إحصائيات بتوزيع متوازن.`
                : `Displaying ${activeStatsCount} of 4 counters in a balanced grid.`}
            </span>
            <PrimaryButton
              type="button"
              disabled={savingSiteStats}
              onClick={() => void saveSiteStatsSettings()}
              className="text-xs"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>
                {savingSiteStats
                  ? lang === 'ar'
                    ? 'جاري الحفظ...'
                    : 'Saving...'
                  : lang === 'ar'
                  ? 'حفظ إعدادات الشريط'
                  : 'Save Strip Settings'}
              </span>
            </PrimaryButton>
          </div>
        </Card>
      )}

      {settingsSubTab === 'users' && (
        <div className="space-y-6">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#0F766E] dark:text-[#2DD4BF]">
            <ShieldAlert className="w-4 h-4" />
            <span>
              {lang === 'ar'
                ? 'المدير فقط يملك صلاحية تعديل الأدوار، ولا يمكن لأي مستخدم ترقية دوره بنفسه، وجميع التغييرات مسجّلة في سجل العمليات.'
                : 'Only Admins may change account roles. Every change is logged.'}
            </span>
          </div>

          <Card className="p-6 space-y-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <UserPlus className="w-5 h-5 text-[#0F766E] dark:text-[#2DD4BF]" />
                <h3 className="text-base font-extrabold">
                  {lang === 'ar' ? 'إضافة مدير جديد (صلاحيات لوحة الإدارة الكاملة)' : 'Add New Administrator (Full Dashboard Access)'}
                </h3>
              </div>
              <p className="text-xs text-slate-500">
                {lang === 'ar'
                  ? 'أضف مديراً جديداً بالاسم والبريد وكلمة المرور ليدخل مباشرة لنفس لوحة الإدارة ويساعدك في المتابعة.'
                  : 'Provision an additional administrator with email and password to share the exact same Admin Dashboard.'}
              </p>
            </div>
            <form onSubmit={createSecondaryAdmin} className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
                type="text"
                required
                placeholder={lang === 'ar' ? 'اسم المدير الجديد' : 'Admin Full Name'}
                value={newAdmin.full_name}
                onChange={(e) => setNewAdmin({ ...newAdmin, full_name: e.target.value })}
                className="rounded-xl border border-[#D6CDB4] dark:border-[#294A7D] bg-[#FAF8F3] dark:bg-[#091529] px-3.5 py-2 text-sm"
              />
              <input
                type="email"
                dir="ltr"
                required
                placeholder="admin2@example.com"
                value={newAdmin.email}
                onChange={(e) => setNewAdmin({ ...newAdmin, email: e.target.value })}
                className="rounded-xl border border-[#D6CDB4] dark:border-[#294A7D] bg-[#FAF8F3] dark:bg-[#091529] px-3.5 py-2 text-sm"
              />
              <div className="relative">
                <input
                  type={showNewAdminPass ? 'text' : 'password'}
                  dir="ltr"
                  autoComplete="new-password"
                  required
                  minLength={8}
                  placeholder={lang === 'ar' ? 'كلمة المرور (8+ أحرف)' : 'Password (8+ chars)'}
                  value={newAdmin.password}
                  onChange={(e) => setNewAdmin({ ...newAdmin, password: e.target.value })}
                  className="w-full rounded-xl border border-[#D6CDB4] dark:border-[#294A7D] bg-[#FAF8F3] dark:bg-[#091529] pl-3.5 pr-10 py-2 text-sm"
                />
                <button
                  type="button"
                  onClick={() => setShowNewAdminPass((v) => !v)}
                  aria-label={showNewAdminPass ? 'Hide password' : 'Show password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-[#0F213E] dark:hover:text-[#F8F5EC] cursor-pointer"
                >
                  {showNewAdminPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              <div className="sm:col-span-3">
                <PrimaryButton type="submit" disabled={creatingAdmin}>
                  <UserPlus className="w-4 h-4" />
                  <span>{creatingAdmin ? (lang === 'ar' ? 'جاري الإنشاء...' : 'Creating...') : lang === 'ar' ? 'إضافة المدير الجديد' : 'Create Administrator'}</span>
                </PrimaryButton>
              </div>
            </form>
          </Card>

          <AdminListSearchHeader
            search={profileSearch}
            onSearchChange={setProfileSearch}
            searchPlaceholder={lang === 'ar' ? 'ابحث باسم المستخدم أو البريد أو الدور...' : 'Search users by name, email, or role...'}
            total={profileTotal}
            isFetching={profilesList.isFetching}
            lang={lang}
          />

          {profilesList.isLoading && !profilesList.data ? (
            <AdminTableSkeleton rows={6} />
          ) : (
            <ResponsiveTable
              data={profileItems}
              emptyTitle={lang === 'ar' ? 'لا يوجد مستخدمون' : 'No users'}
              columns={[
                { key: 'name', header: lang === 'ar' ? 'الاسم' : 'Name', render: (r) => r.full_name },
                { key: 'email', header: lang === 'ar' ? 'البريد' : 'Email', render: (r) => r.email },
                {
                  key: 'status',
                  header: lang === 'ar' ? 'الحالة' : 'Status',
                  render: (r) => (
                    <span className={`text-xs font-bold ${Boolean(r.is_active) ? 'text-[#0F766E] dark:text-[#2DD4BF]' : 'text-[#C98A1E]'}`}>
                      {Boolean(r.is_active) ? (lang === 'ar' ? 'مفعّل' : 'Active') : (lang === 'ar' ? 'بانتظار الموافقة' : 'Pending')}
                    </span>
                  ),
                },
                {
                  key: 'role',
                  header: lang === 'ar' ? 'الدور' : 'Role',
                  render: (r) => (
                    <select
                      value={r.role}
                      disabled={String(r.id) === String(user?.id)}
                      onChange={(e) => changeRole(r.id, e.target.value as 'student' | 'admin' | 'guardian')}
                      className="rounded-lg border border-[#D6CDB4] dark:border-[#294A7D] bg-[#FAF8F3] dark:bg-[#13284A] px-2.5 py-1 text-xs font-bold disabled:opacity-60"
                    >
                      {r.role === 'teacher' && (
                        <option value="teacher" disabled>
                          teacher (disabled)
                        </option>
                      )}
                      <option value="student">student</option>
                      <option value="admin">admin</option>
                      <option value="guardian">guardian</option>
                    </select>
                  ),
                },
                {
                  key: 'actions',
                  header: lang === 'ar' ? 'الإجراءات' : 'Actions',
                  align: 'end',
                  render: (r) => (
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setResetTargetUser({ id: r.id, email: r.email, full_name: r.full_name });
                          setAdminNewPassword('');
                          setShowAdminNewPassword(false);
                        }}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-[#D6CDB4] dark:border-[#294A7D] bg-[#FAF8F3] dark:bg-[#13284A] hover:border-[#C98A1E] px-2.5 py-1 text-xs font-bold cursor-pointer"
                      >
                        <KeyRound className="w-3.5 h-3.5 text-[#C98A1E]" />
                        <span>{lang === 'ar' ? 'تعيين كلمة مرور' : 'Set Password'}</span>
                      </button>
                      <button
                        type="button"
                        disabled={String(r.id) === String(user?.id)}
                        onClick={() => setDeleteTarget({ type: 'user', id: r.id, label: `${r.full_name} · ${r.email}` })}
                        className="p-1.5 text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 rounded-lg cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
                        title={lang === 'ar' ? 'حذف المستخدم نهائياً' : 'Delete User Permanently'}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ),
                },
              ]}
            />
          )}

          <AdminListPagination
            page={profilePage}
            totalPages={profileTotalPages}
            total={profileTotal}
            limit={ADMIN_PAGE_LIMIT}
            isFetching={profilesList.isFetching}
            onPageChange={setProfilePage}
            lang={lang}
          />

          {resetTargetUser && (
            <Card className="p-5 space-y-3 border-[#C98A1E]/50">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-sm font-extrabold">
                  <KeyRound className="w-4 h-4 text-[#C98A1E]" />
                  <span>
                    {lang === 'ar'
                      ? `تعيين كلمة مرور جديدة للحساب: ${resetTargetUser.full_name} (${resetTargetUser.email})`
                      : `Set New Password for ${resetTargetUser.full_name} (${resetTargetUser.email})`}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setResetTargetUser(null);
                    setAdminNewPassword('');
                  }}
                  className="text-xs text-slate-500 hover:underline cursor-pointer"
                >
                  {lang === 'ar' ? 'إغلاق' : 'Close'}
                </button>
              </div>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (adminNewPassword.length < 8) {
                    toast(lang === 'ar' ? 'كلمة المرور يجب أن تكون 8 أحرف على الأقل' : 'Password must be at least 8 characters', 'error');
                    return;
                  }
                  setResettingUserPass(true);
                  try {
                    const targetSnap = resetTargetUser;
                    const passSnap = adminNewPassword;
                    await runWithAdminReauth(
                      {
                        titleAr: 'تأكيد إعادة تعيين كلمة المرور',
                        titleEn: 'Confirm Password Reset',
                        descriptionAr: `سيتم تغيير كلمة مرور (${targetSnap.email}) وإنهاء جلساته النشطة فوراً.`,
                        descriptionEn: `Resetting password for (${targetSnap.email}) will invalidate active sessions.`,
                      },
                      async (reauth) => {
                        await apiFetch(`/api/admin/users/${targetSnap.id}/reset-password`, {
                          method: 'POST',
                          body: JSON.stringify({ newPassword: passSnap, ...reauth }),
                        });
                        toast(
                          lang === 'ar'
                            ? `تم تعيين كلمة المرور الجديدة لحساب ${targetSnap.email} بنجاح`
                            : `Password updated for ${targetSnap.email}`,
                          'success'
                        );
                        setResetTargetUser(null);
                        setAdminNewPassword('');
                      }
                    );
                  } catch (err: unknown) {
                    toast(err instanceof Error ? err.message : 'Reset failed', 'error');
                  } finally {
                    setResettingUserPass(false);
                  }
                }}
                className="flex flex-wrap items-center gap-3"
              >
                <div className="relative flex-1 min-w-[220px]">
                  <input
                    type={showAdminNewPassword ? 'text' : 'password'}
                    dir="ltr"
                    autoComplete="new-password"
                    required
                    minLength={8}
                    value={adminNewPassword}
                    onChange={(e) => setAdminNewPassword(e.target.value)}
                    placeholder={lang === 'ar' ? 'أدخل كلمة المرور الجديدة (8 أحرف فأكثر)' : 'Enter new password (8+ chars)'}
                    className="w-full rounded-xl border border-[#D6CDB4] dark:border-[#294A7D] bg-[#FAF8F3] dark:bg-[#091529] pl-3.5 pr-10 py-2 text-sm"
                  />
                  <button
                    type="button"
                    onClick={() => setShowAdminNewPassword((v) => !v)}
                    aria-label={showAdminNewPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-[#0F213E] dark:hover:text-[#F8F5EC] cursor-pointer"
                  >
                    {showAdminNewPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                <PrimaryButton type="submit" disabled={resettingUserPass} className="text-xs">
                  {resettingUserPass
                    ? lang === 'ar' ? 'جاري الحفظ...' : 'Saving...'
                    : lang === 'ar' ? 'حفظ كلمة المرور الجديدة' : 'Save New Password'}
                </PrimaryButton>
              </form>
            </Card>
          )}

          <ChangePasswordCard />
        </div>
      )}

      {settingsSubTab === 'infra' && (
        <div className="space-y-6">
          {launchStatus && (
            <Card className="p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Rocket className="w-5 h-5 text-[#0F766E] dark:text-[#2DD4BF]" />
                  <div>
                    <h3 className="font-bold text-base">
                      {lang === 'ar' ? 'جاهزية الإطلاق والربط الحي مع Supabase' : 'Supabase Live Connection & Launch Readiness'}
                    </h3>
                    {launchStatus.supabaseHost && (
                      <div className="text-xs font-mono-tabular text-slate-500">{launchStatus.supabaseHost}</div>
                    )}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <SecondaryButton
                    type="button"
                    className="text-xs"
                    onClick={() => {
                      fetchLaunchStatus();
                      toast(lang === 'ar' ? 'تم تحديث فحص الاتصال الحي' : 'Live connection check refreshed', 'info');
                    }}
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>{lang === 'ar' ? 'تحديث الفحص' : 'Refresh Check'}</span>
                  </SecondaryButton>
                  {launchStatus.supabaseConfigured && (
                    <PrimaryButton
                      type="button"
                      disabled={syncingSupabase}
                      className="text-xs"
                      onClick={async () => {
                        setSyncingSupabase(true);
                        try {
                          const res = await apiFetch<{ created: number; existing: number; errors: string[] }>(
                            '/api/admin/supabase/sync-users',
                            { method: 'POST' }
                          );
                          toast(
                            lang === 'ar'
                              ? `تمت المزامنة: ${res.created} حساب جديد · ${res.existing} موجود مسبقاً`
                              : `Synced: ${res.created} created · ${res.existing} existing`,
                            res.errors.length ? 'info' : 'success'
                          );
                          fetchLaunchStatus();
                        } catch (err) {
                          toast(err instanceof Error ? err.message : 'Sync failed', 'error');
                        } finally {
                          setSyncingSupabase(false);
                        }
                      }}
                    >
                      <span>
                        {syncingSupabase
                          ? lang === 'ar' ? 'جاري المزامنة...' : 'Syncing...'
                          : lang === 'ar' ? 'مزامنة المستخدمين مع Supabase Auth' : 'Sync Users to Supabase Auth'}
                      </span>
                    </PrimaryButton>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
                {[
                  { label: 'SUPABASE_URL & SERVICE_ROLE (Server)', ok: launchStatus.supabaseConfigured },
                  { label: 'VITE_SUPABASE_ANON (Browser SDK)', ok: isBrowserSupabaseConfigured() },
                  {
                    label: lang === 'ar'
                      ? `اتصال Supabase Auth الحي (${launchStatus.authUsersCount ?? 0} مستخدم)`
                      : `Live Supabase Auth (${launchStatus.authUsersCount ?? 0} users)`,
                    ok: Boolean(launchStatus.authConnected),
                  },
                  {
                    label: lang === 'ar' ? 'جداول قاعدة بيانات Supabase (SQL Schema)' : 'Supabase Tables Applied (SQL Schema)',
                    ok: Boolean(launchStatus.schemaApplied),
                  },
                  {
                    label: lang === 'ar' ? 'مفتاح الجلسات SESSION_SECRET' : 'SESSION_SECRET (24+ chars)',
                    ok: launchStatus.sessionSecretConfigured,
                  },
                  {
                    label: lang === 'ar' ? 'إغلاق أزرار الدخول السريع للإنتاج' : 'Demo Buttons Disabled for Prod',
                    ok: !launchStatus.demoLoginEnabled,
                  },
                ].map((item) => (
                  <div
                    key={item.label}
                    className="flex items-center justify-between gap-2 rounded-xl border border-[#E5DEC9] dark:border-[#233C63] bg-[#FAF8F3] dark:bg-[#13284A] px-3 py-2.5"
                  >
                    <span className="font-semibold truncate">{item.label}</span>
                    {item.ok ? (
                      <CheckCircle2 className="w-4 h-4 shrink-0 text-[#0F766E] dark:text-[#2DD4BF]" />
                    ) : (
                      <XCircle className="w-4 h-4 shrink-0 text-[#C98A1E]" />
                    )}
                  </div>
                ))}
              </div>

              {launchStatus.connectionError && (
                <p className="text-xs text-red-600 dark:text-red-400 font-mono-tabular">
                  {launchStatus.connectionError}
                </p>
              )}

              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                {launchStatus.authConnected && !launchStatus.schemaApplied
                  ? lang === 'ar'
                    ? 'تم التحقق من الاتصال الحي بـ Supabase Auth بنجاح! الخطوة المتبقية لجداول قاعدة البيانات: انسخ ملف supabase_schema.sql أدناه وشغّله داخل SQL Editor في لوحة تحكم Supabase لإنشاء الجداول وتفعيل سياسات RLS.'
                    : 'Live Supabase Auth is connected! Next step for Postgres tables: copy supabase_schema.sql below and run it in your Supabase SQL Editor to create tables and RLS policies.'
                  : lang === 'ar'
                  ? 'مفتاح SUPABASE_SERVICE_ROLE_KEY محفوظ على الخادم فقط داخل .env، بينما يستخدم المتصفح مفتاح VITE_SUPABASE_ANON_KEY العام فقط.'
                  : 'SUPABASE_SERVICE_ROLE_KEY remains strictly server-side in .env, while the browser only uses the publishable VITE_SUPABASE_ANON_KEY.'}
              </p>
            </Card>
          )}

          <Card className="p-6 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-base">Supabase PostgreSQL + RLS Schema</h3>
              <SecondaryButton
                className="text-xs"
                onClick={() => {
                  const blob = new Blob([schemaSql], { type: 'text/sql' });
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement('a');
                  a.href = url;
                  a.download = 'supabase_schema.sql';
                  a.click();
                  URL.revokeObjectURL(url);
                }}
              >
                <Download className="w-3.5 h-3.5" />
                <span>{lang === 'ar' ? 'تحميل ملف SQL' : 'Download SQL'}</span>
              </SecondaryButton>
            </div>
            <pre dir="ltr" className="max-h-64 overflow-auto rounded-xl bg-[#091529] text-slate-200 p-4 text-xs font-mono-tabular">
              {schemaSql || 'Loading supabase_schema.sql...'}
            </pre>
          </Card>
        </div>
      )}

      {confirmDeleteModalNode}
      {adminReauthModalNode}
    </div>
  );
}
