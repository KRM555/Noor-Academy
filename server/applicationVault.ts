import crypto from 'node:crypto';
import { promisify } from 'node:util';
import type { SupabaseClient } from '@supabase/supabase-js';

const scryptAsync = promisify(crypto.scrypt);

export const APPLICATION_VAULT_BUCKET = 'application-vault';

export interface AdmissionMetaRecord {
  admission_id: number;
  student_email: string;
  pending_profile_id: string | null;
  created_at: string;
}

export interface TeacherApplicationRecord {
  id: number;
  profile_id: string | null;
  email: string;
  name_ar: string;
  name_en: string;
  phone: string;
  specialty_ar: string;
  qualifications_ar: string;
  bio_ar: string;
  status: 'pending' | 'approved' | 'rejected';
  created_at: string;
  reviewed_by?: string | null;
  reviewed_at?: string | null;
}

export interface GuardianRequestRecord {
  id: number;
  profile_id: string;
  guardian_id: number;
  student_id: number;
  student_code: string;
  student_name: string;
  full_name: string;
  email: string;
  phone: string;
  relation: string;
  status: 'pending' | 'approved' | 'rejected';
  shared_student_email?: boolean;
  created_at: string;
  reviewed_by?: string | null;
  reviewed_at?: string | null;
}

export interface GuardianAuthRecord {
  guardian_id: number;
  email: string;
  full_name: string;
  phone: string;
  relation: string;
  linked_profile_id: string | null;
  password_salt: string;
  password_hash: string;
  status: 'pending' | 'approved' | 'rejected';
  created_at: string;
  updated_at: string;
}

export interface CourseMetaRecord {
  course_id: number;
  cover_url?: string | null;
  cover_storage_path?: string | null;
  cover_mime?: string | null;
  co_teacher_ids?: number[];
  price_monthly_sar?: number | null;
  updated_at: string;
}

export interface LessonMetaRecord {
  lesson_id: number;
  weekday_ar: string;
  is_published: boolean;
  published_at: string | null;
  teacher_id?: number | null;
}

export interface StudentPhotoMetaRecord {
  student_id: number;
  storage_path: string;
  mime: string;
  size_bytes?: number;
  uploaded_by?: string;
  updated_at: string;
}

export interface HonorRollRecord {
  id: string;
  student_id: number;
  category: 'top_achiever' | 'monthly_star';
  rank_order: number;
  score_label: string;
  stage_label: string;
  subject_label: string;
  badge_label: string;
  month_label: string;
  show_photo: boolean;
  is_active: boolean;
  created_by?: string;
  created_at: string;
  updated_at: string;
}

export interface StudentCodeAuthRecord {
  student_id: number;
  student_code?: string;
  has_custom_password: boolean;
  allow_code_login: boolean;
  password_salt?: string;
  password_hash?: string;
  pin_salt?: string;
  pin_hash?: string;
  pin_updated_at?: string | null;
  first_password_set_at?: string | null;
  updated_at: string;
}

export interface StudentPrivacyRecord {
  student_id: number;
  honor_roll_consent: boolean;
  honor_roll_show_photo: boolean;
  honor_roll_display_mode: 'first_name' | 'full_name';
  updated_by?: string;
  updated_at: string;
}

export interface PollResponseRecord {
  id: string;
  teaching_rating: number;
  platform_rating: number;
  communication_rating: number;
  favorite_feature?: string;
  comment?: string;
  created_at: string;
}

export interface SiteSettingsRecord {
  show_strip: boolean;
  show_students: boolean;
  show_teachers: boolean;
  show_courses: boolean;
  show_lessons: boolean;
  updated_at: string;
  updated_by?: string;
}

export const DEFAULT_SITE_SETTINGS: SiteSettingsRecord = {
  show_strip: true,
  show_students: true,
  show_teachers: true,
  show_courses: true,
  show_lessons: true,
  updated_at: '',
};

export type VideoCategoryRecord = 'educational' | 'awareness' | 'recitation' | 'activities';

export interface AcademyVideoRecord {
  id: string;
  youtube_id: string;
  youtube_url: string;
  title_ar: string;
  title_en: string;
  description_ar: string;
  description_en: string;
  category: VideoCategoryRecord;
  duration_label: string;
  sort_order: number;
  is_published: boolean;
  created_by?: string;
  created_at: string;
  updated_at: string;
}

export const COURSE_COVERS_BUCKET = 'course-covers';
export const STUDENT_PHOTOS_BUCKET = 'student-photos';

let vaultCheckedAt = 0;
let coversBucketCheckedAt = 0;
let studentPhotosBucketCheckedAt = 0;

const BUCKET_CHECK_TTL_MS = 30 * 60_000;
const VAULT_CACHE_TTL_MS = 5 * 60_000;
let vaultCheckPromise: Promise<void> | null = null;
let coversBucketCheckPromise: Promise<void> | null = null;
let studentPhotosBucketCheckPromise: Promise<void> | null = null;
let admissionMetasInFlight: Promise<Map<number, AdmissionMetaRecord>> | null = null;
let admissionMetasCache: { value: Map<number, AdmissionMetaRecord>; expiresAt: number } | null = null;
let teacherAppsCache: { value: TeacherApplicationRecord[]; expiresAt: number } | null = null;
let guardianReqsCache: { value: GuardianRequestRecord[]; expiresAt: number } | null = null;
let courseMetasCache: { value: Map<number, CourseMetaRecord>; expiresAt: number } | null = null;
let lessonMetasCache: { value: Map<number, LessonMetaRecord>; expiresAt: number } | null = null;
let teacherPhonesCache: { value: Map<number, string>; expiresAt: number } | null = null;
let studentPhotoMetasCache: { value: Map<number, StudentPhotoMetaRecord>; expiresAt: number } | null = null;
let studentPrivacyMetasCache: { value: Map<number, StudentPrivacyRecord>; expiresAt: number } | null = null;
let studentCodeAuthsCache: { value: Map<number, StudentCodeAuthRecord>; expiresAt: number } | null = null;
let honorRollCache: { value: HonorRollRecord[]; expiresAt: number } | null = null;
let siteSettingsCache: { value: SiteSettingsRecord; expiresAt: number } | null = null;
let videosCache: { value: AcademyVideoRecord[]; expiresAt: number } | null = null;
const singleCourseMetaCache = new Map<number, { value: CourseMetaRecord | null; expiresAt: number }>();
const singleLessonMetaCache = new Map<number, { value: LessonMetaRecord | null; expiresAt: number }>();
const singleStudentPhotoMetaCache = new Map<number, { value: StudentPhotoMetaRecord | null; expiresAt: number }>();
const singleStudentPrivacyCache = new Map<number, { value: StudentPrivacyRecord | null; expiresAt: number }>();

function invalidateAdmissionMetasCache() {
  admissionMetasCache = null;
}
function invalidateTeacherAppsCache() {
  teacherAppsCache = null;
}
function invalidateGuardianReqsCache() {
  guardianReqsCache = null;
}
function invalidateCourseMetaCaches(courseId?: number) {
  courseMetasCache = null;
  if (typeof courseId === 'number') singleCourseMetaCache.delete(courseId);
  else singleCourseMetaCache.clear();
}
function invalidateLessonMetaCaches(lessonId?: number) {
  lessonMetasCache = null;
  if (typeof lessonId === 'number') singleLessonMetaCache.delete(lessonId);
  else singleLessonMetaCache.clear();
}
function invalidateStudentPhotoCaches(studentId?: number) {
  studentPhotoMetasCache = null;
  if (typeof studentId === 'number') singleStudentPhotoMetaCache.delete(studentId);
  else singleStudentPhotoMetaCache.clear();
}
function invalidateStudentPrivacyCaches(studentId?: number) {
  studentPrivacyMetasCache = null;
  if (typeof studentId === 'number') singleStudentPrivacyCache.delete(studentId);
  else singleStudentPrivacyCache.clear();
}
function invalidateStudentCodeAuthsCache() {
  studentCodeAuthsCache = null;
}
function invalidateHonorRollCache() {
  honorRollCache = null;
}

async function ensureApplicationVaultBucket(sb: SupabaseClient): Promise<void> {
  if (Date.now() - vaultCheckedAt < BUCKET_CHECK_TTL_MS) return;
  if (!vaultCheckPromise) {
    vaultCheckPromise = (async () => {
      const { data: bucket } = await sb.storage.getBucket(APPLICATION_VAULT_BUCKET);
      if (!bucket) {
        const { error } = await sb.storage.createBucket(APPLICATION_VAULT_BUCKET, {
          public: false,
          fileSizeLimit: 512 * 1024,
        });
        if (error && !String(error.message || '').toLowerCase().includes('already exists')) {
          throw new Error(`Application vault bucket init failed: ${error.message}`);
        }
      }
      vaultCheckedAt = Date.now();
    })().finally(() => {
      vaultCheckPromise = null;
    });
  }
  await vaultCheckPromise;
}

async function ensureCourseCoversBucket(sb: SupabaseClient): Promise<void> {
  if (Date.now() - coversBucketCheckedAt < BUCKET_CHECK_TTL_MS) return;
  if (!coversBucketCheckPromise) {
    coversBucketCheckPromise = (async () => {
      const { data: bucket } = await sb.storage.getBucket(COURSE_COVERS_BUCKET);
      if (!bucket) {
        const { error } = await sb.storage.createBucket(COURSE_COVERS_BUCKET, {
          public: false,
          fileSizeLimit: 5 * 1024 * 1024,
        });
        if (error && !String(error.message || '').toLowerCase().includes('already exists')) {
          throw new Error(`Course covers bucket init failed: ${error.message}`);
        }
      }
      coversBucketCheckedAt = Date.now();
    })().finally(() => {
      coversBucketCheckPromise = null;
    });
  }
  await coversBucketCheckPromise;
}

async function ensureStudentPhotosBucket(sb: SupabaseClient): Promise<void> {
  if (Date.now() - studentPhotosBucketCheckedAt < BUCKET_CHECK_TTL_MS) return;
  if (!studentPhotosBucketCheckPromise) {
    studentPhotosBucketCheckPromise = (async () => {
      const { data: bucket } = await sb.storage.getBucket(STUDENT_PHOTOS_BUCKET);
      if (!bucket) {
        const { error } = await sb.storage.createBucket(STUDENT_PHOTOS_BUCKET, {
          public: false,
          fileSizeLimit: 3 * 1024 * 1024,
        });
        if (error && !String(error.message || '').toLowerCase().includes('already exists')) {
          throw new Error(`Student photos bucket init failed: ${error.message}`);
        }
      }
      studentPhotosBucketCheckedAt = Date.now();
    })().finally(() => {
      studentPhotosBucketCheckPromise = null;
    });
  }
  await studentPhotosBucketCheckPromise;
}

async function listAllVaultFiles(sb: SupabaseClient, folder: string): Promise<Array<{ name: string }>> {
  await ensureApplicationVaultBucket(sb);
  const all: Array<{ name: string }> = [];
  const limit = 500;
  for (let offset = 0; offset < 10_000; offset += limit) {
    const { data: files } = await sb.storage.from(APPLICATION_VAULT_BUCKET).list(folder, {
      limit,
      offset,
    });
    if (!files || !files.length) break;
    for (const f of files) {
      if (f.name.endsWith('.json')) all.push({ name: f.name });
    }
    if (files.length < limit) break;
  }
  return all;
}

async function readJsonFromVault<T>(sb: SupabaseClient, path: string): Promise<T | null> {
  await ensureApplicationVaultBucket(sb);
  const { data, error } = await sb.storage.from(APPLICATION_VAULT_BUCKET).download(path);
  if (error || !data) return null;
  try {
    return JSON.parse(await data.text()) as T;
  } catch {
    return null;
  }
}

async function writeJsonToVault(sb: SupabaseClient, path: string, payload: unknown): Promise<void> {
  await ensureApplicationVaultBucket(sb);
  const buf = Buffer.from(JSON.stringify(payload), 'utf8');
  const { error } = await sb.storage.from(APPLICATION_VAULT_BUCKET).upload(path, buf, {
    contentType: 'application/json',
    upsert: true,
  });
  if (error) {
    throw new Error(`Application vault write failed: ${error.message}`);
  }
}

export async function saveAdmissionMeta(sb: SupabaseClient, record: AdmissionMetaRecord): Promise<void> {
  await writeJsonToVault(sb, `admissions/${record.admission_id}.json`, record);
  invalidateAdmissionMetasCache();
}

export async function getAdmissionMeta(sb: SupabaseClient, admissionId: number): Promise<AdmissionMetaRecord | null> {
  if (admissionMetasCache && Date.now() < admissionMetasCache.expiresAt) {
    return admissionMetasCache.value.get(admissionId) ?? null;
  }
  return readJsonFromVault<AdmissionMetaRecord>(sb, `admissions/${admissionId}.json`);
}

export async function listAdmissionMetas(sb: SupabaseClient): Promise<Map<number, AdmissionMetaRecord>> {
  if (admissionMetasCache && Date.now() < admissionMetasCache.expiresAt) {
    return admissionMetasCache.value;
  }
  if (!admissionMetasInFlight) {
    admissionMetasInFlight = (async () => {
      const result = new Map<number, AdmissionMetaRecord>();
      const files = await listAllVaultFiles(sb, 'admissions');
      if (!files.length) {
        admissionMetasCache = { value: result, expiresAt: Date.now() + VAULT_CACHE_TTL_MS };
        return result;
      }
      const rows = await Promise.all(
        files.map((f) => readJsonFromVault<AdmissionMetaRecord>(sb, `admissions/${f.name}`))
      );
      for (const row of rows) {
        if (row && typeof row.admission_id === 'number') {
          result.set(row.admission_id, row);
        }
      }
      admissionMetasCache = { value: result, expiresAt: Date.now() + VAULT_CACHE_TTL_MS };
      return result;
    })().finally(() => {
      admissionMetasInFlight = null;
    });
  }
  return admissionMetasInFlight;
}

export function generateApplicationId(): number {
  return Date.now() * 100 + crypto.randomInt(10, 99);
}

export async function saveTeacherApplication(sb: SupabaseClient, record: TeacherApplicationRecord): Promise<void> {
  await writeJsonToVault(sb, `teacher-applications/${record.id}.json`, record);
  invalidateTeacherAppsCache();
}

export async function getTeacherApplication(sb: SupabaseClient, id: number): Promise<TeacherApplicationRecord | null> {
  return readJsonFromVault<TeacherApplicationRecord>(sb, `teacher-applications/${id}.json`);
}

export async function listTeacherApplications(sb: SupabaseClient): Promise<TeacherApplicationRecord[]> {
  if (teacherAppsCache && Date.now() < teacherAppsCache.expiresAt) {
    return teacherAppsCache.value;
  }
  const files = await listAllVaultFiles(sb, 'teacher-applications');
  if (!files.length) {
    teacherAppsCache = { value: [], expiresAt: Date.now() + VAULT_CACHE_TTL_MS };
    return [];
  }
  const rows = await Promise.all(
    files.map((f) => readJsonFromVault<TeacherApplicationRecord>(sb, `teacher-applications/${f.name}`))
  );
  const sorted = rows
    .filter((r): r is TeacherApplicationRecord => Boolean(r && typeof r.id === 'number'))
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  teacherAppsCache = { value: sorted, expiresAt: Date.now() + VAULT_CACHE_TTL_MS };
  return sorted;
}

export async function saveGuardianRequest(sb: SupabaseClient, record: GuardianRequestRecord): Promise<void> {
  await writeJsonToVault(sb, `guardian-requests/${record.id}.json`, record);
  invalidateGuardianReqsCache();
}

export async function getGuardianRequest(sb: SupabaseClient, id: number): Promise<GuardianRequestRecord | null> {
  return readJsonFromVault<GuardianRequestRecord>(sb, `guardian-requests/${id}.json`);
}

export async function listGuardianRequests(sb: SupabaseClient): Promise<GuardianRequestRecord[]> {
  if (guardianReqsCache && Date.now() < guardianReqsCache.expiresAt) {
    return guardianReqsCache.value;
  }
  const files = await listAllVaultFiles(sb, 'guardian-requests');
  if (!files.length) {
    guardianReqsCache = { value: [], expiresAt: Date.now() + VAULT_CACHE_TTL_MS };
    return [];
  }
  const rows = await Promise.all(
    files.map((f) => readJsonFromVault<GuardianRequestRecord>(sb, `guardian-requests/${f.name}`))
  );
  const sorted = rows
    .filter((r): r is GuardianRequestRecord => Boolean(r && typeof r.id === 'number'))
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  guardianReqsCache = { value: sorted, expiresAt: Date.now() + VAULT_CACHE_TTL_MS };
  return sorted;
}

export async function deleteAdmissionMeta(sb: SupabaseClient, admissionId: number): Promise<void> {
  await ensureApplicationVaultBucket(sb);
  const { error } = await sb.storage.from(APPLICATION_VAULT_BUCKET).remove([`admissions/${admissionId}.json`]);
  if (error) {
    console.warn(`[applicationVault] Failed removing admission meta ${admissionId}:`, error.message);
  }
  if (admissionMetasCache && Date.now() < admissionMetasCache.expiresAt) {
    admissionMetasCache.value.delete(admissionId);
  } else {
    invalidateAdmissionMetasCache();
  }
}

async function removeVaultPathsWithRetry(
  sb: SupabaseClient,
  paths: string[],
  label: string
): Promise<number> {
  if (!paths.length) return 0;
  try {
    await ensureApplicationVaultBucket(sb);
  } catch (err) {
    console.warn(`[applicationVault] ${label} bucket check failed:`, err instanceof Error ? err.message : err);
    return paths.length;
  }

  let failedCount = 0;
  const CHUNK_SIZE = 100;
  for (let i = 0; i < paths.length; i += CHUNK_SIZE) {
    const chunk = paths.slice(i, i + CHUNK_SIZE);
    let chunkSucceeded = false;
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const { error } = await sb.storage.from(APPLICATION_VAULT_BUCKET).remove(chunk);
        if (!error) {
          chunkSucceeded = true;
          break;
        }
        console.warn(`[applicationVault] ${label} remove attempt ${attempt + 1} failed:`, error.message);
      } catch (err) {
        console.warn(
          `[applicationVault] ${label} remove attempt ${attempt + 1} threw:`,
          err instanceof Error ? err.message : err
        );
      }
    }
    if (!chunkSucceeded) {
      failedCount += chunk.length;
    }
  }
  return failedCount;
}

export async function deleteAdmissionMetasBatch(
  sb: SupabaseClient,
  admissionIds: number[]
): Promise<{ failed: number }> {
  const uniqueIds = Array.from(new Set(admissionIds.filter((id) => Number.isFinite(id))));
  if (!uniqueIds.length) return { failed: 0 };
  const paths = uniqueIds.map((id) => `admissions/${id}.json`);
  const failed = await removeVaultPathsWithRetry(sb, paths, 'admissionMetasBatch');
  if (admissionMetasCache && Date.now() < admissionMetasCache.expiresAt) {
    for (const id of uniqueIds) admissionMetasCache.value.delete(id);
  } else {
    invalidateAdmissionMetasCache();
  }
  return { failed };
}

export async function deleteTeacherApplication(sb: SupabaseClient, id: number): Promise<void> {
  await ensureApplicationVaultBucket(sb);
  const { error } = await sb.storage.from(APPLICATION_VAULT_BUCKET).remove([`teacher-applications/${id}.json`]);
  if (error) {
    console.warn(`[applicationVault] Failed removing teacher application ${id}:`, error.message);
  }
  if (teacherAppsCache && Date.now() < teacherAppsCache.expiresAt) {
    teacherAppsCache.value = teacherAppsCache.value.filter((app) => app.id !== id);
  } else {
    invalidateTeacherAppsCache();
  }
}

export async function deleteTeacherApplicationsBatch(
  sb: SupabaseClient,
  ids: number[]
): Promise<{ failed: number }> {
  const uniqueIds = Array.from(new Set(ids.filter((id) => Number.isFinite(id))));
  if (!uniqueIds.length) return { failed: 0 };
  const paths = uniqueIds.map((id) => `teacher-applications/${id}.json`);
  const failed = await removeVaultPathsWithRetry(sb, paths, 'teacherApplicationsBatch');
  const idSet = new Set(uniqueIds);
  if (teacherAppsCache && Date.now() < teacherAppsCache.expiresAt) {
    teacherAppsCache.value = teacherAppsCache.value.filter((app) => !idSet.has(app.id));
  } else {
    invalidateTeacherAppsCache();
  }
  return { failed };
}

export async function deleteGuardianRequest(sb: SupabaseClient, id: number): Promise<void> {
  await ensureApplicationVaultBucket(sb);
  const { error } = await sb.storage.from(APPLICATION_VAULT_BUCKET).remove([`guardian-requests/${id}.json`]);
  if (error) {
    console.warn(`[applicationVault] Failed removing guardian request ${id}:`, error.message);
  }
  if (guardianReqsCache && Date.now() < guardianReqsCache.expiresAt) {
    guardianReqsCache.value = guardianReqsCache.value.filter((req) => req.id !== id);
  } else {
    invalidateGuardianReqsCache();
  }
}

export async function deleteGuardianRequestsBatch(
  sb: SupabaseClient,
  ids: number[]
): Promise<{ failed: number }> {
  const uniqueIds = Array.from(new Set(ids.filter((id) => Number.isFinite(id))));
  if (!uniqueIds.length) return { failed: 0 };
  const paths = uniqueIds.map((id) => `guardian-requests/${id}.json`);
  const failed = await removeVaultPathsWithRetry(sb, paths, 'guardianRequestsBatch');
  const idSet = new Set(uniqueIds);
  if (guardianReqsCache && Date.now() < guardianReqsCache.expiresAt) {
    guardianReqsCache.value = guardianReqsCache.value.filter((req) => !idSet.has(req.id));
  } else {
    invalidateGuardianReqsCache();
  }
  return { failed };
}

export async function hashVaultPassword(password: string): Promise<{ salt: string; hash: string }> {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = (await scryptAsync(password, salt, 64)) as Buffer;
  return { salt, hash: derived.toString('hex') };
}

export async function verifyVaultPassword(password: string, salt: string, expectedHash: string): Promise<boolean> {
  try {
    if (!salt || !expectedHash) return false;
    const derived = (await scryptAsync(password, salt, 64)) as Buffer;
    const expected = Buffer.from(expectedHash, 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

export async function saveGuardianAuth(sb: SupabaseClient, record: GuardianAuthRecord): Promise<void> {
  await writeJsonToVault(sb, `guardian-auth/${record.guardian_id}.json`, record);
}

export async function getGuardianAuth(sb: SupabaseClient, guardianId: number): Promise<GuardianAuthRecord | null> {
  return readJsonFromVault<GuardianAuthRecord>(sb, `guardian-auth/${guardianId}.json`);
}

export async function deleteGuardianAuth(sb: SupabaseClient, guardianId: number): Promise<void> {
  await ensureApplicationVaultBucket(sb);
  await sb.storage.from(APPLICATION_VAULT_BUCKET).remove([`guardian-auth/${guardianId}.json`]).catch(() => {});
}

export async function listGuardianAuths(sb: SupabaseClient): Promise<GuardianAuthRecord[]> {
  const files = await listAllVaultFiles(sb, 'guardian-auth');
  if (!files.length) return [];
  const rows = await Promise.all(
    files.map((f) => readJsonFromVault<GuardianAuthRecord>(sb, `guardian-auth/${f.name}`))
  );
  return rows.filter((r): r is GuardianAuthRecord => Boolean(r && typeof r.guardian_id === 'number'));
}

export async function saveCourseMeta(sb: SupabaseClient, record: CourseMetaRecord): Promise<void> {
  await writeJsonToVault(sb, `course-meta/${record.course_id}.json`, record);
  invalidateCourseMetaCaches(record.course_id);
}

export async function getCourseMeta(sb: SupabaseClient, courseId: number): Promise<CourseMetaRecord | null> {
  const cachedSingle = singleCourseMetaCache.get(courseId);
  if (cachedSingle && Date.now() < cachedSingle.expiresAt) {
    return cachedSingle.value;
  }
  if (courseMetasCache && Date.now() < courseMetasCache.expiresAt) {
    return courseMetasCache.value.get(courseId) ?? null;
  }
  const value = await readJsonFromVault<CourseMetaRecord>(sb, `course-meta/${courseId}.json`);
  singleCourseMetaCache.set(courseId, { value, expiresAt: Date.now() + VAULT_CACHE_TTL_MS });
  return value;
}

export async function deleteCourseMeta(sb: SupabaseClient, courseId: number): Promise<void> {
  await ensureApplicationVaultBucket(sb);
  await sb.storage.from(APPLICATION_VAULT_BUCKET).remove([`course-meta/${courseId}.json`]).catch(() => {});
  invalidateCourseMetaCaches(courseId);
}

export async function listCourseMetas(sb: SupabaseClient): Promise<Map<number, CourseMetaRecord>> {
  if (courseMetasCache && Date.now() < courseMetasCache.expiresAt) {
    return courseMetasCache.value;
  }
  const result = new Map<number, CourseMetaRecord>();
  const files = await listAllVaultFiles(sb, 'course-meta');
  if (!files.length) {
    courseMetasCache = { value: result, expiresAt: Date.now() + VAULT_CACHE_TTL_MS };
    return result;
  }
  const rows = await Promise.all(
    files.map((f) => readJsonFromVault<CourseMetaRecord>(sb, `course-meta/${f.name}`))
  );
  for (const row of rows) {
    if (row && typeof row.course_id === 'number') {
      result.set(row.course_id, row);
    }
  }
  courseMetasCache = { value: result, expiresAt: Date.now() + VAULT_CACHE_TTL_MS };
  return result;
}

export async function uploadCourseCoverFile(
  sb: SupabaseClient,
  courseId: number,
  buffer: Buffer,
  mimeType: string,
  ext: string
): Promise<string> {
  await ensureCourseCoversBucket(sb);
  const objectPath = `courses/${courseId}/${Date.now()}-${crypto.randomBytes(3).toString('hex')}.${ext}`;
  const { error } = await sb.storage.from(COURSE_COVERS_BUCKET).upload(objectPath, buffer, {
    contentType: mimeType,
    upsert: true,
  });
  if (error) {
    throw new Error(`Course cover upload failed: ${error.message}`);
  }
  return objectPath;
}

export async function removeCourseCoverFile(sb: SupabaseClient, storagePath: string | null | undefined): Promise<void> {
  if (!storagePath) return;
  await ensureCourseCoversBucket(sb);
  await sb.storage.from(COURSE_COVERS_BUCKET).remove([storagePath]).catch(() => {});
}

export async function readCourseCoverFile(sb: SupabaseClient, storagePath: string): Promise<Buffer | null> {
  await ensureCourseCoversBucket(sb);
  const { data, error } = await sb.storage.from(COURSE_COVERS_BUCKET).download(storagePath);
  if (error || !data) return null;
  const ab = await data.arrayBuffer();
  return Buffer.from(ab);
}

export async function saveLessonMeta(sb: SupabaseClient, record: LessonMetaRecord): Promise<void> {
  await writeJsonToVault(sb, `lesson-meta/${record.lesson_id}.json`, record);
  invalidateLessonMetaCaches(record.lesson_id);
}

export async function getLessonMeta(sb: SupabaseClient, lessonId: number): Promise<LessonMetaRecord | null> {
  const cachedSingle = singleLessonMetaCache.get(lessonId);
  if (cachedSingle && Date.now() < cachedSingle.expiresAt) {
    return cachedSingle.value;
  }
  if (lessonMetasCache && Date.now() < lessonMetasCache.expiresAt) {
    return lessonMetasCache.value.get(lessonId) ?? null;
  }
  const value = await readJsonFromVault<LessonMetaRecord>(sb, `lesson-meta/${lessonId}.json`);
  singleLessonMetaCache.set(lessonId, { value, expiresAt: Date.now() + VAULT_CACHE_TTL_MS });
  return value;
}

export async function deleteLessonMeta(sb: SupabaseClient, lessonId: number): Promise<void> {
  await ensureApplicationVaultBucket(sb);
  await sb.storage.from(APPLICATION_VAULT_BUCKET).remove([`lesson-meta/${lessonId}.json`]).catch(() => {});
  invalidateLessonMetaCaches(lessonId);
}

export async function listLessonMetas(sb: SupabaseClient): Promise<Map<number, LessonMetaRecord>> {
  if (lessonMetasCache && Date.now() < lessonMetasCache.expiresAt) {
    return lessonMetasCache.value;
  }
  const result = new Map<number, LessonMetaRecord>();
  const files = await listAllVaultFiles(sb, 'lesson-meta');
  if (!files.length) {
    lessonMetasCache = { value: result, expiresAt: Date.now() + VAULT_CACHE_TTL_MS };
    return result;
  }
  const rows = await Promise.all(
    files.map((f) => readJsonFromVault<LessonMetaRecord>(sb, `lesson-meta/${f.name}`))
  );
  for (const row of rows) {
    if (row && typeof row.lesson_id === 'number') {
      result.set(row.lesson_id, row);
    }
  }
  lessonMetasCache = { value: result, expiresAt: Date.now() + VAULT_CACHE_TTL_MS };
  return result;
}

export async function saveTeacherPhone(sb: SupabaseClient, teacherId: number, phone: string): Promise<void> {
  const cleanPhone = String(phone || '').trim();
  await writeJsonToVault(sb, `teacher-phones/${teacherId}.json`, {
    teacher_id: teacherId,
    phone: cleanPhone,
    updated_at: new Date().toISOString(),
  });
  teacherPhonesCache = null;
}

export async function listTeacherPhones(sb: SupabaseClient): Promise<Map<number, string>> {
  if (teacherPhonesCache && Date.now() < teacherPhonesCache.expiresAt) {
    return teacherPhonesCache.value;
  }
  const result = new Map<number, string>();
  const files = await listAllVaultFiles(sb, 'teacher-phones');
  if (!files.length) {
    teacherPhonesCache = { value: result, expiresAt: Date.now() + VAULT_CACHE_TTL_MS };
    return result;
  }
  const rows = await Promise.all(
    files.map((f) => readJsonFromVault<{ teacher_id?: number; phone?: string }>(sb, `teacher-phones/${f.name}`))
  );
  for (const row of rows) {
    if (row && typeof row.teacher_id === 'number') {
      result.set(row.teacher_id, String(row.phone || '').trim());
    }
  }
  teacherPhonesCache = { value: result, expiresAt: Date.now() + VAULT_CACHE_TTL_MS };
  return result;
}

export async function deleteTeacherPhone(sb: SupabaseClient, teacherId: number): Promise<void> {
  await ensureApplicationVaultBucket(sb);
  await sb.storage.from(APPLICATION_VAULT_BUCKET).remove([`teacher-phones/${teacherId}.json`]).catch(() => {});
  teacherPhonesCache = null;
}

/**
 * Safely cleans up an unactivated Supabase Auth user + profile ONLY if the profile is still inactive
 * and not linked to any student or teacher record (e.g., when a pending admission/teacher application is rejected).
 */
export async function deletePendingAuthProfileIfSafe(sb: SupabaseClient, profileId: string | null | undefined): Promise<void> {
  if (!profileId) return;
  try {
    const { data: profile } = await sb
      .from('profiles')
      .select('id, is_active, role')
      .eq('id', profileId)
      .maybeSingle();

    if (!profile || profile.is_active || profile.role === 'admin') return;

    const [{ data: studentRow }, { data: teacherRow }] = await Promise.all([
      sb.from('students').select('id').eq('profile_id', profileId).maybeSingle(),
      sb.from('teachers').select('id').eq('profile_id', profileId).maybeSingle(),
    ]);
    if (studentRow || teacherRow) return;

    await sb.from('profiles').delete().eq('id', profileId);
    await sb.auth.admin.deleteUser(profileId);
  } catch (err) {
    console.warn('[applicationVault] cleanup warning:', err instanceof Error ? err.message : err);
  }
}

export async function uploadStudentPhotoFile(
  sb: SupabaseClient,
  studentId: number,
  buffer: Buffer,
  mimeType: string,
  ext: string
): Promise<string> {
  await ensureStudentPhotosBucket(sb);
  const objectPath = `students/${studentId}/${Date.now()}-${crypto.randomBytes(3).toString('hex')}.${ext}`;
  const { error } = await sb.storage.from(STUDENT_PHOTOS_BUCKET).upload(objectPath, buffer, {
    contentType: mimeType,
    upsert: true,
  });
  if (error) {
    throw new Error(`Student photo upload failed: ${error.message}`);
  }
  return objectPath;
}

export async function removeStudentPhotoFile(sb: SupabaseClient, storagePath: string | null | undefined): Promise<void> {
  if (!storagePath) return;
  await ensureStudentPhotosBucket(sb);
  await sb.storage.from(STUDENT_PHOTOS_BUCKET).remove([storagePath]).catch(() => {});
}

export async function readStudentPhotoFile(sb: SupabaseClient, storagePath: string): Promise<Buffer | null> {
  await ensureStudentPhotosBucket(sb);
  const { data, error } = await sb.storage.from(STUDENT_PHOTOS_BUCKET).download(storagePath);
  if (error || !data) return null;
  const ab = await data.arrayBuffer();
  return Buffer.from(ab);
}

export async function saveStudentPhotoMeta(sb: SupabaseClient, record: StudentPhotoMetaRecord): Promise<void> {
  await writeJsonToVault(sb, `student-photos/${record.student_id}.json`, record);
  invalidateStudentPhotoCaches(record.student_id);
}

export async function getStudentPhotoMeta(sb: SupabaseClient, studentId: number): Promise<StudentPhotoMetaRecord | null> {
  const cachedSingle = singleStudentPhotoMetaCache.get(studentId);
  if (cachedSingle && Date.now() < cachedSingle.expiresAt) {
    return cachedSingle.value;
  }
  if (studentPhotoMetasCache && Date.now() < studentPhotoMetasCache.expiresAt) {
    return studentPhotoMetasCache.value.get(studentId) ?? null;
  }
  const value = await readJsonFromVault<StudentPhotoMetaRecord>(sb, `student-photos/${studentId}.json`);
  singleStudentPhotoMetaCache.set(studentId, { value, expiresAt: Date.now() + VAULT_CACHE_TTL_MS });
  return value;
}

export async function listStudentPhotoMetas(sb: SupabaseClient): Promise<Map<number, StudentPhotoMetaRecord>> {
  if (studentPhotoMetasCache && Date.now() < studentPhotoMetasCache.expiresAt) {
    return studentPhotoMetasCache.value;
  }
  const result = new Map<number, StudentPhotoMetaRecord>();
  const files = await listAllVaultFiles(sb, 'student-photos');
  if (!files.length) {
    studentPhotoMetasCache = { value: result, expiresAt: Date.now() + VAULT_CACHE_TTL_MS };
    return result;
  }
  const rows = await Promise.all(
    files.map((f) => readJsonFromVault<StudentPhotoMetaRecord>(sb, `student-photos/${f.name}`))
  );
  for (const row of rows) {
    if (row && typeof row.student_id === 'number') {
      result.set(row.student_id, row);
    }
  }
  studentPhotoMetasCache = { value: result, expiresAt: Date.now() + VAULT_CACHE_TTL_MS };
  return result;
}

export async function deleteStudentPhotoCascade(sb: SupabaseClient, studentId: number): Promise<void> {
  const meta = await getStudentPhotoMeta(sb, studentId);
  if (meta?.storage_path) {
    await removeStudentPhotoFile(sb, meta.storage_path);
  }
  await ensureApplicationVaultBucket(sb);
  await sb.storage.from(APPLICATION_VAULT_BUCKET).remove([`student-photos/${studentId}.json`]).catch(() => {});
  invalidateStudentPhotoCaches(studentId);
}

export async function listHonorRoll(sb: SupabaseClient): Promise<HonorRollRecord[]> {
  if (honorRollCache && Date.now() < honorRollCache.expiresAt) {
    return honorRollCache.value;
  }
  const files = await listAllVaultFiles(sb, 'honor-roll');
  if (!files.length) {
    honorRollCache = { value: [], expiresAt: Date.now() + VAULT_CACHE_TTL_MS };
    return [];
  }
  const rows = await Promise.all(
    files.map((f) => readJsonFromVault<HonorRollRecord>(sb, `honor-roll/${f.name}`))
  );
  const sorted = rows
    .filter((r): r is HonorRollRecord => Boolean(r && typeof r.id === 'string' && typeof r.student_id === 'number'))
    .sort((a, b) => (a.rank_order - b.rank_order) || (new Date(b.created_at).getTime() - new Date(a.created_at).getTime()));
  honorRollCache = { value: sorted, expiresAt: Date.now() + VAULT_CACHE_TTL_MS };
  return sorted;
}

export async function getHonorRollEntry(sb: SupabaseClient, id: string): Promise<HonorRollRecord | null> {
  return readJsonFromVault<HonorRollRecord>(sb, `honor-roll/${id}.json`);
}

export async function saveHonorRollEntry(sb: SupabaseClient, record: HonorRollRecord): Promise<void> {
  await writeJsonToVault(sb, `honor-roll/${record.id}.json`, record);
  invalidateHonorRollCache();
}

export async function deleteHonorRollEntry(sb: SupabaseClient, id: string): Promise<void> {
  await ensureApplicationVaultBucket(sb);
  await sb.storage.from(APPLICATION_VAULT_BUCKET).remove([`honor-roll/${id}.json`]).catch(() => {});
  invalidateHonorRollCache();
}

export async function deleteHonorRollForStudent(sb: SupabaseClient, studentId: number): Promise<void> {
  const entries = await listHonorRoll(sb);
  const matching = entries.filter((e) => e.student_id === studentId);
  if (!matching.length) return;
  await removeVaultPathsWithRetry(
    sb,
    matching.map((e) => `honor-roll/${e.id}.json`),
    'honorRollStudent'
  );
  invalidateHonorRollCache();
}

export async function getStudentCodeAuth(sb: SupabaseClient, studentId: number): Promise<StudentCodeAuthRecord | null> {
  if (studentCodeAuthsCache && Date.now() < studentCodeAuthsCache.expiresAt) {
    return studentCodeAuthsCache.value.get(studentId) ?? null;
  }
  return readJsonFromVault<StudentCodeAuthRecord>(sb, `student-code-auth/${studentId}.json`);
}

export async function listStudentCodeAuths(sb: SupabaseClient): Promise<Map<number, StudentCodeAuthRecord>> {
  if (studentCodeAuthsCache && Date.now() < studentCodeAuthsCache.expiresAt) {
    return studentCodeAuthsCache.value;
  }
  const result = new Map<number, StudentCodeAuthRecord>();
  const files = await listAllVaultFiles(sb, 'student-code-auth');
  if (!files.length) {
    studentCodeAuthsCache = { value: result, expiresAt: Date.now() + VAULT_CACHE_TTL_MS };
    return result;
  }
  const rows = await Promise.all(
    files.map((f) => readJsonFromVault<StudentCodeAuthRecord>(sb, `student-code-auth/${f.name}`))
  );
  for (const row of rows) {
    if (row && typeof row.student_id === 'number') {
      result.set(row.student_id, row);
    }
  }
  studentCodeAuthsCache = { value: result, expiresAt: Date.now() + VAULT_CACHE_TTL_MS };
  return result;
}

export async function saveStudentCodeAuth(sb: SupabaseClient, record: StudentCodeAuthRecord): Promise<void> {
  await writeJsonToVault(sb, `student-code-auth/${record.student_id}.json`, record);
  invalidateStudentCodeAuthsCache();
}

export async function deleteStudentCodeAuth(sb: SupabaseClient, studentId: number): Promise<void> {
  await ensureApplicationVaultBucket(sb);
  await sb.storage.from(APPLICATION_VAULT_BUCKET).remove([`student-code-auth/${studentId}.json`]).catch(() => {});
  invalidateStudentCodeAuthsCache();
}

export async function getStudentPrivacy(sb: SupabaseClient, studentId: number): Promise<StudentPrivacyRecord | null> {
  const cachedSingle = singleStudentPrivacyCache.get(studentId);
  if (cachedSingle && Date.now() < cachedSingle.expiresAt) {
    return cachedSingle.value;
  }
  if (studentPrivacyMetasCache && Date.now() < studentPrivacyMetasCache.expiresAt) {
    return studentPrivacyMetasCache.value.get(studentId) ?? null;
  }
  const value = await readJsonFromVault<StudentPrivacyRecord>(sb, `student-privacy/${studentId}.json`);
  singleStudentPrivacyCache.set(studentId, { value, expiresAt: Date.now() + VAULT_CACHE_TTL_MS });
  return value;
}

export async function listStudentPrivacies(sb: SupabaseClient): Promise<Map<number, StudentPrivacyRecord>> {
  if (studentPrivacyMetasCache && Date.now() < studentPrivacyMetasCache.expiresAt) {
    return studentPrivacyMetasCache.value;
  }
  const result = new Map<number, StudentPrivacyRecord>();
  const files = await listAllVaultFiles(sb, 'student-privacy');
  if (!files.length) {
    studentPrivacyMetasCache = { value: result, expiresAt: Date.now() + VAULT_CACHE_TTL_MS };
    return result;
  }
  const rows = await Promise.all(
    files.map((f) => readJsonFromVault<StudentPrivacyRecord>(sb, `student-privacy/${f.name}`))
  );
  for (const row of rows) {
    if (row && typeof row.student_id === 'number') {
      result.set(row.student_id, row);
    }
  }
  studentPrivacyMetasCache = { value: result, expiresAt: Date.now() + VAULT_CACHE_TTL_MS };
  return result;
}

export async function saveStudentPrivacy(sb: SupabaseClient, record: StudentPrivacyRecord): Promise<void> {
  await writeJsonToVault(sb, `student-privacy/${record.student_id}.json`, record);
  invalidateStudentPrivacyCaches(record.student_id);
}

export async function deleteStudentPrivacy(sb: SupabaseClient, studentId: number): Promise<void> {
  await ensureApplicationVaultBucket(sb);
  await sb.storage.from(APPLICATION_VAULT_BUCKET).remove([`student-privacy/${studentId}.json`]).catch(() => {});
  invalidateStudentPrivacyCaches(studentId);
}

export async function savePollResponse(sb: SupabaseClient, record: PollResponseRecord): Promise<void> {
  await writeJsonToVault(sb, `poll-responses/${record.id}.json`, record);
}

export function normalizeSiteSettings(raw: Partial<SiteSettingsRecord> | null | undefined): SiteSettingsRecord {
  return {
    show_strip: raw?.show_strip !== false,
    show_students: raw?.show_students !== false,
    show_teachers: raw?.show_teachers !== false,
    show_courses: raw?.show_courses !== false,
    show_lessons: raw?.show_lessons !== false,
    updated_at: typeof raw?.updated_at === 'string' ? raw.updated_at : '',
    updated_by: typeof raw?.updated_by === 'string' ? raw.updated_by : undefined,
  };
}

export async function getSiteSettings(sb: SupabaseClient): Promise<SiteSettingsRecord> {
  if (siteSettingsCache && Date.now() < siteSettingsCache.expiresAt) {
    return siteSettingsCache.value;
  }
  const raw = await readJsonFromVault<SiteSettingsRecord>(sb, 'site-settings/public-stats.json');
  const normalized = normalizeSiteSettings(raw);
  siteSettingsCache = { value: normalized, expiresAt: Date.now() + VAULT_CACHE_TTL_MS };
  return normalized;
}

export async function saveSiteSettings(sb: SupabaseClient, record: SiteSettingsRecord): Promise<SiteSettingsRecord> {
  const normalized = normalizeSiteSettings(record);
  await writeJsonToVault(sb, 'site-settings/public-stats.json', normalized);
  siteSettingsCache = { value: normalized, expiresAt: Date.now() + VAULT_CACHE_TTL_MS };
  return normalized;
}

const YOUTUBE_ID_REGEX = /^[A-Za-z0-9_-]{11}$/;
const ALLOWED_YOUTUBE_HOSTS = new Set([
  'youtube.com',
  'www.youtube.com',
  'm.youtube.com',
  'music.youtube.com',
  'youtu.be',
  'www.youtu.be',
  'youtube-nocookie.com',
  'www.youtube-nocookie.com',
]);

export function extractYouTubeVideoId(rawInput: string): string | null {
  const trimmed = String(rawInput || '').trim();
  if (!trimmed) return null;
  if (YOUTUBE_ID_REGEX.test(trimmed)) return trimmed;

  const candidateUrl = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(candidateUrl);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
    const host = parsed.hostname.toLowerCase();
    if (!ALLOWED_YOUTUBE_HOSTS.has(host)) return null;

    if (host === 'youtu.be' || host === 'www.youtu.be') {
      const seg = parsed.pathname.split('/').filter(Boolean)[0] || '';
      return YOUTUBE_ID_REGEX.test(seg) ? seg : null;
    }

    const vParam = parsed.searchParams.get('v')?.trim() || '';
    if (YOUTUBE_ID_REGEX.test(vParam)) return vParam;

    const parts = parsed.pathname.split('/').filter(Boolean);
    if (parts.length >= 2 && ['embed', 'shorts', 'live', 'v'].includes(parts[0])) {
      const seg = parts[1];
      return YOUTUBE_ID_REGEX.test(seg) ? seg : null;
    }
  } catch {
    return null;
  }
  return null;
}

function normalizeVideoCategory(val: unknown): VideoCategoryRecord {
  if (val === 'educational' || val === 'awareness' || val === 'recitation' || val === 'activities') {
    return val;
  }
  return 'educational';
}

function normalizeVideoList(raw: unknown): AcademyVideoRecord[] {
  if (!Array.isArray(raw)) return [];
  const items: AcademyVideoRecord[] = [];
  for (const row of raw) {
    if (!row || typeof row !== 'object') continue;
    const r = row as Record<string, unknown>;
    const youtubeId = extractYouTubeVideoId(String(r.youtube_id || r.youtube_url || ''));
    if (!youtubeId || typeof r.id !== 'string' || !r.id.trim()) continue;
    items.push({
      id: r.id.trim(),
      youtube_id: youtubeId,
      youtube_url: typeof r.youtube_url === 'string' && r.youtube_url.trim()
        ? r.youtube_url.trim()
        : `https://www.youtube.com/watch?v=${youtubeId}`,
      title_ar: String(r.title_ar || '').trim(),
      title_en: String(r.title_en || r.title_ar || '').trim(),
      description_ar: String(r.description_ar || '').trim(),
      description_en: String(r.description_en || r.description_ar || '').trim(),
      category: normalizeVideoCategory(r.category),
      duration_label: String(r.duration_label || '').trim(),
      sort_order: Number.isFinite(Number(r.sort_order)) ? Number(r.sort_order) : 1,
      is_published: r.is_published !== false,
      created_by: typeof r.created_by === 'string' ? r.created_by : undefined,
      created_at: typeof r.created_at === 'string' ? r.created_at : new Date().toISOString(),
      updated_at: typeof r.updated_at === 'string' ? r.updated_at : new Date().toISOString(),
    });
  }
  return items.sort((a, b) => a.sort_order - b.sort_order || b.created_at.localeCompare(a.created_at));
}

export async function listVideos(
  sb: SupabaseClient,
  options: { includeUnpublished?: boolean } = {}
): Promise<AcademyVideoRecord[]> {
  let all: AcademyVideoRecord[];
  if (videosCache && Date.now() < videosCache.expiresAt) {
    all = videosCache.value;
  } else {
    const raw = await readJsonFromVault<AcademyVideoRecord[]>(sb, 'videos/library.json');
    all = normalizeVideoList(raw);
    videosCache = { value: all, expiresAt: Date.now() + VAULT_CACHE_TTL_MS };
  }
  if (options.includeUnpublished) return all;
  return all.filter((v) => v.is_published);
}

export async function saveVideoRecord(sb: SupabaseClient, record: AcademyVideoRecord): Promise<AcademyVideoRecord> {
  const existing = await listVideos(sb, { includeUnpublished: true });
  const next = existing.filter((item) => item.id !== record.id);
  next.push(record);
  const normalized = normalizeVideoList(next);
  await writeJsonToVault(sb, 'videos/library.json', normalized);
  videosCache = { value: normalized, expiresAt: Date.now() + VAULT_CACHE_TTL_MS };
  return normalized.find((item) => item.id === record.id) || record;
}

export async function deleteVideoRecord(sb: SupabaseClient, id: string): Promise<boolean> {
  const existing = await listVideos(sb, { includeUnpublished: true });
  const filtered = existing.filter((item) => item.id !== id);
  if (filtered.length === existing.length) return false;
  await writeJsonToVault(sb, 'videos/library.json', filtered);
  videosCache = { value: filtered, expiresAt: Date.now() + VAULT_CACHE_TTL_MS };
  return true;
}

