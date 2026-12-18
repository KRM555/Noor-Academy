import React, { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Film,
  Plus,
  Play,
  Pencil,
  Trash2,
  Eye,
  EyeOff,
  ExternalLink,
  CheckCircle2,
  X,
  HelpCircle,
} from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { apiFetch } from '../../lib/api';
import { queryKeys } from '../../lib/queryClient';
import type { AcademyVideoItem, VideoCategory } from '../../types';
import { Card, PrimaryButton, SecondaryButton } from '../ui/CommonUI';
import { AdminTableSkeleton } from './AdminListToolbar';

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

function extractClientYouTubeId(rawInput: string): string | null {
  const trimmed = String(rawInput || '').trim();
  if (!trimmed) return null;
  if (YOUTUBE_ID_REGEX.test(trimmed)) return trimmed;
  const candidateUrl = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(candidateUrl);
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

const CATEGORY_OPTIONS: Array<{ value: VideoCategory; label_ar: string; label_en: string }> = [
  { value: 'educational', label_ar: 'شروحات تعليمية', label_en: 'Educational Lessons' },
  { value: 'awareness', label_ar: 'توعية وإرشاد تربوي', label_en: 'Awareness & Parenting' },
  { value: 'recitation', label_ar: 'تلاوات ونماذج طلاب', label_en: 'Student Recitations' },
  { value: 'activities', label_ar: 'أنشطة وحصص نموذجية', label_en: 'Activities & Demos' },
];

export function AdminVideosManager() {
  const { lang, toast } = useApp();
  const qc = useQueryClient();

  const { data, isLoading } = useQuery({
    queryKey: queryKeys.adminVideos,
    queryFn: () => apiFetch<{ items: AcademyVideoItem[] }>('/api/admin/videos'),
  });

  const videos = data?.items || [];

  const [editingId, setEditingId] = useState<string | null>(null);
  const [previewVideo, setPreviewVideo] = useState<AcademyVideoItem | null>(null);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const [form, setForm] = useState<{
    youtube_url: string;
    title_ar: string;
    title_en: string;
    description_ar: string;
    description_en: string;
    category: VideoCategory;
    duration_label: string;
    sort_order: string;
    is_published: boolean;
  }>({
    youtube_url: '',
    title_ar: '',
    title_en: '',
    description_ar: '',
    description_en: '',
    category: 'educational',
    duration_label: '',
    sort_order: '1',
    is_published: true,
  });

  const detectedPreviewId = extractClientYouTubeId(form.youtube_url);

  const resetForm = () => {
    setEditingId(null);
    setForm({
      youtube_url: '',
      title_ar: '',
      title_en: '',
      description_ar: '',
      description_en: '',
      category: 'educational',
      duration_label: '',
      sort_order: String(videos.length + 1),
      is_published: true,
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!detectedPreviewId) {
      toast(
        lang === 'ar'
          ? 'يرجى لصق رابط يوتيوب صحيح (مثل: youtube.com/watch?v=... أو youtu.be/...).'
          : 'Please enter a valid YouTube link.',
        'error'
      );
      return;
    }
    setSaving(true);
    try {
      const payload = {
        youtube_url: form.youtube_url.trim(),
        title_ar: form.title_ar.trim(),
        title_en: form.title_en.trim() || undefined,
        description_ar: form.description_ar.trim(),
        description_en: form.description_en.trim() || undefined,
        category: form.category,
        duration_label: form.duration_label.trim(),
        sort_order: Number(form.sort_order) || 1,
        is_published: form.is_published,
      };
      if (editingId) {
        await apiFetch(`/api/admin/videos/${editingId}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
        toast(lang === 'ar' ? 'تم تحديث بيانات الفيديو بنجاح' : 'Video updated successfully', 'success');
      } else {
        await apiFetch('/api/admin/videos', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        toast(lang === 'ar' ? 'تمت إضافة الفيديو إلى المكتبة بنجاح' : 'Video added to library', 'success');
      }
      resetForm();
      void qc.invalidateQueries({ queryKey: queryKeys.adminVideos });
      void qc.invalidateQueries({ queryKey: queryKeys.publicVideos });
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Failed to save video', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleTogglePublished = async (video: AcademyVideoItem) => {
    try {
      await apiFetch(`/api/admin/videos/${video.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ is_published: !video.is_published }),
      });
      toast(
        !video.is_published
          ? lang === 'ar' ? 'تم إظهار الفيديو في الصفحة العامة' : 'Video published'
          : lang === 'ar' ? 'تم إخفاء الفيديو مؤقتاً' : 'Video hidden',
        'info'
      );
      void qc.invalidateQueries({ queryKey: queryKeys.adminVideos });
      void qc.invalidateQueries({ queryKey: queryKeys.publicVideos });
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Update failed', 'error');
    }
  };

  const handleDelete = async (id: string) => {
    setDeletingId(id);
    try {
      await apiFetch(`/api/admin/videos/${id}`, { method: 'DELETE' });
      toast(lang === 'ar' ? 'تم حذف الفيديو من المكتبة' : 'Video deleted', 'info');
      setConfirmDeleteId(null);
      if (previewVideo?.id === id) setPreviewVideo(null);
      if (editingId === id) resetForm();
      void qc.invalidateQueries({ queryKey: queryKeys.adminVideos });
      void qc.invalidateQueries({ queryKey: queryKeys.publicVideos });
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Delete failed', 'error');
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header & Public Preview Link */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-1">
          <h2 className="text-xl font-extrabold flex items-center gap-2">
            <Film className="w-5 h-5 text-[#C98A1E]" />
            <span>
              {lang === 'ar' ? 'إدارة صفحة «فيديوهات تعليمية وتوعية»' : 'Manage Educational & Awareness Videos'}
            </span>
          </h2>
          <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
            {lang === 'ar'
              ? 'الصق رابط أي فيديو من قناة الأكاديمية على يوتيوب، وسيظهر في الموقع بصورة خفيفة ويشتغل مباشرة داخل الصفحة عند الضغط عليه دون تحويل الزائر إلى يوتيوب.'
              : 'Paste any YouTube link from your academy channel. Visitors see lightweight thumbnails and watch videos directly inside the academy page without leaving.'}
          </p>
        </div>
        <a
          href="/videos"
          className="inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold bg-[#F2EFE6] hover:bg-[#E5DEC9] text-[#0F213E] dark:bg-[#162C4E] dark:hover:bg-[#1E3A66] dark:text-[#F8F5EC] border border-[#E5DEC9] dark:border-[#233C63] whitespace-nowrap shrink-0 transition-colors"
        >
          <ExternalLink className="w-3.5 h-3.5 text-[#C98A1E]" />
          <span>{lang === 'ar' ? 'معاينة صفحة الفيديوهات' : 'View Public Videos Page'}</span>
        </a>
      </div>

      {/* Add / Edit Video Card */}
      <Card className="p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-extrabold">
            {editingId
              ? lang === 'ar' ? 'تعديل بيانات الفيديو' : 'Edit Video'
              : lang === 'ar' ? 'إضافة فيديو جديد للموقع' : 'Add New Video'}
          </h3>
          {editingId && (
            <button type="button" onClick={resetForm} className="text-xs text-slate-500 hover:underline cursor-pointer">
              {lang === 'ar' ? 'إلغاء التعديل' : 'Cancel Edit'}
            </button>
          )}
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
            <div className="lg:col-span-8 space-y-3">
              <div className="space-y-1">
                <label className="text-xs font-bold">
                  {lang === 'ar' ? 'رابط الفيديو من يوتيوب' : 'YouTube Video URL'}
                </label>
                <input
                  type="text"
                  dir="ltr"
                  required
                  placeholder="https://www.youtube.com/watch?v=... or https://youtu.be/..."
                  value={form.youtube_url}
                  onChange={(e) => setForm({ ...form, youtube_url: e.target.value })}
                  className="w-full rounded-xl border border-[#D6CDB4] dark:border-[#294A7D] bg-[#FAF8F3] dark:bg-[#091529] px-3.5 py-2 text-sm"
                />
                <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
                  <HelpCircle className="w-3.5 h-3.5 shrink-0 text-[#0F766E] dark:text-[#2DD4BF]" />
                  <span>
                    {lang === 'ar'
                      ? 'يدعم الروابط العادية وروابط المشاركة (youtu.be) والمقاطع القصيرة (Shorts) — ويتم استخراج الصورة تلقائياً بدون رفع ملفات ثقيلة.'
                      : 'Supports standard, shortened (youtu.be), and Shorts links; thumbnails load automatically.'}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-bold">{lang === 'ar' ? 'عنوان الفيديو بالعربية' : 'Arabic Title'}</label>
                  <input
                    type="text"
                    required
                    placeholder={lang === 'ar' ? 'مثال: طريقة نور البيان في تأسيس القراءة' : 'Arabic title'}
                    value={form.title_ar}
                    onChange={(e) => setForm({ ...form, title_ar: e.target.value })}
                    className="w-full rounded-xl border border-[#D6CDB4] dark:border-[#294A7D] bg-[#FAF8F3] dark:bg-[#091529] px-3 py-2 text-sm"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold">
                    {lang === 'ar' ? 'عنوان الفيديو بالإنجليزية (اختياري)' : 'English Title (Optional)'}
                  </label>
                  <input
                    type="text"
                    dir="ltr"
                    placeholder="Optional English title"
                    value={form.title_en}
                    onChange={(e) => setForm({ ...form, title_en: e.target.value })}
                    className="w-full rounded-xl border border-[#D6CDB4] dark:border-[#294A7D] bg-[#FAF8F3] dark:bg-[#091529] px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-bold">{lang === 'ar' ? 'التصنيف' : 'Category'}</label>
                  <select
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value as VideoCategory })}
                    className="w-full rounded-xl border border-[#D6CDB4] dark:border-[#294A7D] bg-[#FAF8F3] dark:bg-[#091529] px-3 py-2 text-sm"
                  >
                    {CATEGORY_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {lang === 'ar' ? opt.label_ar : opt.label_en}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold">{lang === 'ar' ? 'المدة (اختياري)' : 'Duration (Optional)'}</label>
                  <input
                    type="text"
                    dir="ltr"
                    placeholder="04:30"
                    value={form.duration_label}
                    onChange={(e) => setForm({ ...form, duration_label: e.target.value })}
                    className="w-full rounded-xl border border-[#D6CDB4] dark:border-[#294A7D] bg-[#FAF8F3] dark:bg-[#091529] px-3 py-2 text-sm font-mono-tabular"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold">{lang === 'ar' ? 'الترتيب (1 أولاً)' : 'Display Order'}</label>
                  <input
                    type="number"
                    min={1}
                    max={999}
                    value={form.sort_order}
                    onChange={(e) => setForm({ ...form, sort_order: e.target.value })}
                    className="w-full rounded-xl border border-[#D6CDB4] dark:border-[#294A7D] bg-[#FAF8F3] dark:bg-[#091529] px-3 py-2 text-sm tabular-nums"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold">
                  {lang === 'ar' ? 'وصف مختصر يظهر أسفل الفيديو (اختياري)' : 'Short Description (Optional)'}
                </label>
                <textarea
                  rows={2}
                  placeholder={lang === 'ar' ? 'نبذة موجزة توضح فائدة الفيديو للطفل أو لولي الأمر...' : 'Brief overview for families...'}
                  value={form.description_ar}
                  onChange={(e) => setForm({ ...form, description_ar: e.target.value })}
                  className="w-full rounded-xl border border-[#D6CDB4] dark:border-[#294A7D] bg-[#FAF8F3] dark:bg-[#091529] px-3 py-2 text-sm"
                />
              </div>
            </div>

            {/* Live Thumbnail Preview */}
            <div className="lg:col-span-4 space-y-2">
              <div className="text-xs font-bold">{lang === 'ar' ? 'معاينة الصورة المصغرة' : 'Thumbnail Preview'}</div>
              <div className="aspect-video w-full rounded-xl border border-[#E5DEC9] dark:border-[#233C63] bg-[#091529] overflow-hidden flex items-center justify-center">
                {detectedPreviewId ? (
                  <img
                    src={`https://i.ytimg.com/vi/${detectedPreviewId}/hqdefault.jpg`}
                    alt="YouTube Preview"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="text-center p-4 space-y-1.5 text-slate-400">
                    <Film className="w-7 h-7 mx-auto opacity-70" />
                    <div className="text-[11px]">
                      {lang === 'ar' ? 'ستظهر صورة الفيديو هنا فور لصق الرابط' : 'Preview appears once link is pasted'}
                    </div>
                  </div>
                )}
              </div>
              {detectedPreviewId && (
                <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#0F766E] dark:text-[#2DD4BF]">
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                  <span>{lang === 'ar' ? 'تم التعرف على الفيديو بنجاح' : 'Valid YouTube video detected'}</span>
                </div>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <label className="inline-flex items-center gap-2 text-xs font-bold cursor-pointer">
              <input
                type="checkbox"
                checked={form.is_published}
                onChange={(e) => setForm({ ...form, is_published: e.target.checked })}
                className="w-4 h-4 accent-[#0F766E]"
              />
              <span>{lang === 'ar' ? 'نشر وإظهار في صفحة الفيديوهات فوراً' : 'Publish on public Videos page'}</span>
            </label>

            <div className="flex flex-wrap gap-2">
              {editingId && (
                <SecondaryButton type="button" onClick={resetForm} className="text-xs">
                  {lang === 'ar' ? 'إلغاء' : 'Cancel'}
                </SecondaryButton>
              )}
              <PrimaryButton type="submit" disabled={saving || !detectedPreviewId} className="text-xs">
                <Plus className="w-4 h-4" />
                <span>
                  {saving
                    ? lang === 'ar' ? 'جاري الحفظ...' : 'Saving...'
                    : editingId
                    ? lang === 'ar' ? 'حفظ التعديلات' : 'Save Changes'
                    : lang === 'ar' ? 'إضافة الفيديو' : 'Add Video'}
                </span>
              </PrimaryButton>
            </div>
          </div>
        </form>
      </Card>

      {/* Inline Preview Test Modal / Card inside Admin */}
      {previewVideo && (
        <Card className="p-5 space-y-3 border-[#C98A1E]">
          <div className="flex items-center justify-between gap-3">
            <h3 className="text-sm font-extrabold">
              {lang === 'ar' ? `تجربة التشغيل داخل الموقع: ${previewVideo.title_ar}` : `Inline Preview: ${previewVideo.title_en || previewVideo.title_ar}`}
            </h3>
            <button
              type="button"
              onClick={() => setPreviewVideo(null)}
              className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-bold bg-[#F2EFE6] dark:bg-[#162C4E] cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
              <span>{lang === 'ar' ? 'إغلاق' : 'Close'}</span>
            </button>
          </div>
          <div className="aspect-video w-full max-w-2xl mx-auto rounded-xl overflow-hidden bg-black">
            <iframe
              src={`https://www.youtube-nocookie.com/embed/${previewVideo.youtube_id}?autoplay=1&rel=0&modestbranding=1`}
              title={previewVideo.title_ar}
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
              allowFullScreen
              className="w-full h-full border-0"
            />
          </div>
        </Card>
      )}

      {/* Existing Videos List */}
      <Card className="p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-extrabold">
            {lang === 'ar' ? 'الفيديوهات المضافة حالياً' : 'Saved Videos'}
          </h3>
          <span className="text-xs font-mono-tabular font-bold text-[#0F766E] dark:text-[#2DD4BF]">
            {videos.length}
          </span>
        </div>

        {isLoading ? (
          <AdminTableSkeleton rows={4} />
        ) : videos.length === 0 ? (
          <div className="text-center py-8 text-xs text-slate-500">
            {lang === 'ar'
              ? 'لا توجد فيديوهات مضافة بعد. أضف أول فيديو من النموذج بالأعلى ليظهر فوراً في صفحة «فيديوهات تعليمية وتوعية».'
              : 'No videos added yet. Use the form above to add your first video.'}
          </div>
        ) : (
          <div className="space-y-3">
            {videos.map((v) => {
              const catLabel = CATEGORY_OPTIONS.find((c) => c.value === v.category);
              return (
                <div
                  key={v.id}
                  className="p-3.5 rounded-xl border border-[#E5DEC9] dark:border-[#233C63] bg-[#FAF8F3] dark:bg-[#091529] flex flex-col md:flex-row md:items-center justify-between gap-4"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <div className="w-28 aspect-video rounded-lg overflow-hidden bg-[#091529] shrink-0 border border-[#E5DEC9] dark:border-[#233C63]">
                      <img
                        src={`https://i.ytimg.com/vi/${v.youtube_id}/hqdefault.jpg`}
                        alt={v.title_ar}
                        loading="lazy"
                        decoding="async"
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold">
                        <span className="text-[#0F766E] dark:text-[#2DD4BF]">
                          {catLabel ? (lang === 'ar' ? catLabel.label_ar : catLabel.label_en) : v.category}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono-tabular text-slate-500">#{v.sort_order}</span>
                        {v.duration_label && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono-tabular text-slate-500">{v.duration_label}</span>
                          </>
                        )}
                      </div>
                      <div className="font-extrabold text-sm truncate">{v.title_ar}</div>
                      {v.description_ar && (
                        <div className="text-xs text-slate-500 dark:text-slate-400 line-clamp-1">
                          {v.description_ar}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => setPreviewVideo(v)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#D6CDB4] dark:border-[#294A7D] bg-white dark:bg-[#0F213E] text-[11px] font-bold hover:border-[#C98A1E] cursor-pointer"
                    >
                      <Play className="w-3.5 h-3.5 text-[#C98A1E]" />
                      <span>{lang === 'ar' ? 'تجربة التشغيل' : 'Test Play'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => void handleTogglePublished(v)}
                      className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold cursor-pointer ${
                        v.is_published
                          ? 'bg-[#0F766E] text-white'
                          : 'bg-slate-200 dark:bg-[#162C4E] text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {v.is_published ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                      <span>{v.is_published ? (lang === 'ar' ? 'منشور' : 'Published') : (lang === 'ar' ? 'مخفي' : 'Hidden')}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setEditingId(v.id);
                        setForm({
                          youtube_url: v.youtube_url,
                          title_ar: v.title_ar,
                          title_en: v.title_en || '',
                          description_ar: v.description_ar || '',
                          description_en: v.description_en || '',
                          category: v.category,
                          duration_label: v.duration_label || '',
                          sort_order: String(v.sort_order),
                          is_published: v.is_published,
                        });
                      }}
                      className="p-1.5 text-[#0F766E] dark:text-[#2DD4BF] hover:bg-[#0F766E]/10 rounded-lg cursor-pointer"
                      title={lang === 'ar' ? 'تعديل' : 'Edit'}
                    >
                      <Pencil className="w-4 h-4" />
                    </button>

                    {confirmDeleteId === v.id ? (
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          disabled={deletingId === v.id}
                          onClick={() => void handleDelete(v.id)}
                          className="px-2.5 py-1 rounded-lg bg-red-600 text-white text-[11px] font-bold cursor-pointer"
                        >
                          {deletingId === v.id
                            ? lang === 'ar' ? 'جاري الحذف...' : 'Deleting...'
                            : lang === 'ar' ? 'تأكيد الحذف' : 'Confirm'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="px-2 py-1 rounded-lg text-[11px] font-bold text-slate-500 cursor-pointer"
                        >
                          {lang === 'ar' ? 'تراجع' : 'Cancel'}
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(v.id)}
                        className="p-1.5 text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 rounded-lg cursor-pointer"
                        title={lang === 'ar' ? 'حذف' : 'Delete'}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>
    </div>
  );
}
