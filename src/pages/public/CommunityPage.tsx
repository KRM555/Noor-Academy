import React, { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CheckCircle2,
  Lightbulb,
  LogIn,
  MessageSquare,
  Send,
  Star,
  ThumbsUp,
  Trash2,
} from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { apiFetch } from '../../lib/api';
import { queryKeys } from '../../lib/queryClient';
import type { AcademySuggestion, CommunityComment, SuggestionCategory } from '../../types';
import { Card, PrimaryButton, SecondaryButton } from '../../components/ui/CommonUI';
import {
  formatRoleLabel,
  formatSuggestionCategory,
  formatSuggestionStatus,
  suggestionStatusClass,
} from '../../components/dashboard/MyCommunityPanel';

export function CommunityPage({ onNavigate }: { onNavigate: (path: string) => void }) {
  const { lang, user, toast } = useApp();
  const qc = useQueryClient();

  // Real Community Reviews State
  const [commentRating, setCommentRating] = useState(5);
  const [commentBody, setCommentBody] = useState('');
  const [postingComment, setPostingComment] = useState(false);
  const [replyTargetId, setReplyTargetId] = useState<string | null>(null);
  const [replyBody, setReplyBody] = useState('');
  const [postingReply, setPostingReply] = useState(false);

  // Academy Development Suggestions State
  const [sugCategory, setSugCategory] = useState<SuggestionCategory>('platform');
  const [sugTitle, setSugTitle] = useState('');
  const [sugDesc, setSugDesc] = useState('');
  const [postingSug, setPostingSug] = useState(false);

  // 3-Step 5-Star Quick Poll State
  const [pollStep, setPollStep] = useState<0 | 1 | 2>(0);
  const [pollRatings, setPollRatings] = useState({ teaching: 0, platform: 0, communication: 0 });
  const [pollNote, setPollNote] = useState('');
  const [pollSubmitting, setPollSubmitting] = useState(false);
  const [pollSubmitted, setPollSubmitted] = useState(false);

  const { data: commentsData } = useQuery({
    queryKey: queryKeys.publicComments,
    queryFn: () => apiFetch<{ comments: CommunityComment[] }>('/api/public/comments'),
  });
  const { data: suggestionsData } = useQuery({
    queryKey: queryKeys.publicSuggestions,
    queryFn: () => apiFetch<{ suggestions: AcademySuggestion[] }>('/api/public/suggestions'),
  });

  const communityComments = commentsData?.comments || [];
  const suggestions = suggestionsData?.suggestions || [];

  const avgRating =
    communityComments.length > 0
      ? (communityComments.reduce((sum, c) => sum + Number(c.rating || 5), 0) / communityComments.length).toFixed(1)
      : null;

  const refreshCommunity = () => {
    void qc.invalidateQueries({ queryKey: queryKeys.publicComments });
    void qc.invalidateQueries({ queryKey: queryKeys.publicSuggestions });
    if (user) {
      void qc.invalidateQueries({ queryKey: queryKeys.myCommunity(user.id) });
    }
  };

  const handleCreateComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (commentBody.trim().length < 5) {
      toast(lang === 'ar' ? 'يرجى كتابة تعليق لا يقل عن 5 أحرف.' : 'Comment must be at least 5 characters.', 'error');
      return;
    }
    setPostingComment(true);
    try {
      await apiFetch('/api/comments', {
        method: 'POST',
        body: JSON.stringify({ rating: commentRating, content: commentBody.trim() }),
      });
      setCommentBody('');
      setCommentRating(5);
      toast(lang === 'ar' ? 'تم نشر تقييمك وتعليقك بنجاح وحفظه في ملفك الشخصي' : 'Review published & saved to your profile!', 'success');
      refreshCommunity();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Unable to post review', 'error');
    } finally {
      setPostingComment(false);
    }
  };

  const handleReplyComment = async (commentId: string) => {
    if (replyBody.trim().length < 2) return;
    setPostingReply(true);
    try {
      await apiFetch(`/api/comments/${commentId}/replies`, {
        method: 'POST',
        body: JSON.stringify({ content: replyBody.trim() }),
      });
      setReplyTargetId(null);
      setReplyBody('');
      toast(lang === 'ar' ? 'تمت إضافة الرد' : 'Reply added', 'success');
      refreshCommunity();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Unable to reply', 'error');
    } finally {
      setPostingReply(false);
    }
  };

  const handleDeleteComment = async (commentId: string) => {
    try {
      await apiFetch(`/api/comments/${commentId}`, { method: 'DELETE' });
      toast(lang === 'ar' ? 'تم حذف التعليق' : 'Review removed', 'info');
      refreshCommunity();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Delete failed', 'error');
    }
  };

  const handleCreateSuggestion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (sugTitle.trim().length < 4 || sugDesc.trim().length < 10) {
      toast(
        lang === 'ar' ? 'أدخل عنواناً واضحاً (4+ أحرف) وتفاصيل الاقتراح (10+ أحرف).' : 'Enter title (4+ chars) and details (10+ chars).',
        'error'
      );
      return;
    }
    setPostingSug(true);
    try {
      await apiFetch('/api/suggestions', {
        method: 'POST',
        body: JSON.stringify({ category: sugCategory, title: sugTitle.trim(), description: sugDesc.trim() }),
      });
      setSugTitle('');
      setSugDesc('');
      toast(lang === 'ar' ? 'تم تسجيل مقترحك لتطوير الأكاديمية بنجاح' : 'Suggestion submitted successfully!', 'success');
      refreshCommunity();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Unable to submit suggestion', 'error');
    } finally {
      setPostingSug(false);
    }
  };

  const handleToggleVote = async (suggestionId: string) => {
    if (!user) {
      toast(lang === 'ar' ? 'يرجى تسجيل الدخول أولاً للتصويت على المقترحات.' : 'Sign in first to upvote suggestions.', 'info');
      onNavigate('/login');
      return;
    }
    try {
      await apiFetch(`/api/suggestions/${suggestionId}/vote`, { method: 'POST' });
      refreshCommunity();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Vote failed', 'error');
    }
  };

  const handlePollSubmit = async () => {
    if (!pollRatings.teaching || !pollRatings.platform || !pollRatings.communication) {
      toast(lang === 'ar' ? 'يرجى اختيار التقييم بالنجوم للمتابعة' : 'Please select a star rating', 'error');
      return;
    }
    setPollSubmitting(true);
    try {
      await apiFetch('/api/public/poll', {
        method: 'POST',
        body: JSON.stringify({
          teaching_rating: pollRatings.teaching,
          platform_rating: pollRatings.platform,
          communication_rating: pollRatings.communication,
          notes: pollNote.trim(),
        }),
      });
      setPollSubmitted(true);
      toast(lang === 'ar' ? 'شكراً لمشاركتك رأيك! تم استلام التقييم بنجاح.' : 'Thank you for sharing your feedback!', 'success');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Unable to submit poll', 'error');
    } finally {
      setPollSubmitting(false);
    }
  };

  return (
    <div className="space-y-12 pb-8">
      {/* Page Hero */}
      <section className="border-b border-[#E5DEC9] dark:border-[#233C63] bg-[#F2EFE6] dark:bg-[#0D1C36]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div className="space-y-3 max-w-2xl">
            <div className="inline-flex items-center gap-2 text-xs font-bold text-[#0F766E] dark:text-[#2DD4BF]">
              <MessageSquare className="w-4 h-4" />
              <span>{lang === 'ar' ? 'آراء وتقييمات ومقترحات الأعضاء' : 'Verified Member Voices & Feedback'}</span>
            </div>
            <h1 className="text-3xl sm:text-4xl font-extrabold">
              {lang === 'ar' ? 'تقييمات وآراء أسرة أكاديمية نور وبيان' : 'Noor & Bayan Community Reviews & Ratings'}
            </h1>
            <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed">
              {lang === 'ar'
                ? 'شاركنا تقييمك بنظام النجوم الخمسة، وتعرّف على تعليقات طلابنا وأولياء الأمور الفعلية، وساهم بمقترحاتك لتطوير المنصة.'
                : 'Rate your experience with our 5-star system, read real feedback from enrolled families, and propose ideas to improve the academy.'}
            </p>
          </div>

          <Card className="p-4 sm:p-5 bg-white dark:bg-[#0F213E] flex items-center gap-4 shrink-0">
            <div className="w-12 h-12 rounded-2xl bg-[#C98A1E]/15 text-[#C98A1E] flex items-center justify-center">
              <Star className="w-6 h-6 fill-[#C98A1E]" />
            </div>
            <div>
              <div className="flex items-baseline gap-1.5">
                <span className="text-2xl font-extrabold font-mono-tabular">
                  {avgRating ?? '5.0'}
                </span>
                <span className="text-xs text-slate-500">/ 5</span>
              </div>
              <div className="text-xs text-slate-600 dark:text-slate-300 font-semibold">
                {communityComments.length > 0
                  ? lang === 'ar'
                    ? `بناءً على ${communityComments.length} تقييم موثق`
                    : `Based on ${communityComments.length} verified reviews`
                  : lang === 'ar'
                  ? 'التقييم بنظام 5 نجوم'
                  : '5-Star Rating System'}
              </div>
            </div>
          </Card>
        </div>
      </section>

      {/* 1. 5-STAR QUICK SATISFACTION POLL */}
      <section className="max-w-3xl mx-auto px-4 sm:px-6 space-y-5">
        <div className="text-center space-y-2">
          <div className="text-xs font-bold text-[#0F766E] dark:text-[#2DD4BF]">
            {lang === 'ar' ? 'استطلاع الرأي السريع بنظام النجوم الخمسة' : 'Quick 5-Star Satisfaction Poll'}
          </div>
          <h2 className="text-2xl sm:text-3xl font-extrabold">
            {lang === 'ar' ? 'قيّم تجربتك في ثلاث خطوات' : 'Rate Your Experience in Three Steps'}
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
            {lang === 'ar'
              ? 'اختر من 1 إلى 5 نجوم في كل معيار لمساعدتنا على الارتقاء المستمر.'
              : 'Select from 1 to 5 stars on each criterion to help us keep improving.'}
          </p>
        </div>

        <div className="flex items-center justify-center gap-2">
          {[0, 1, 2].map((stepIdx) => (
            <div
              key={stepIdx}
              className={`h-1.5 w-16 rounded-full transition-colors ${
                pollSubmitted || pollStep >= stepIdx
                  ? 'bg-[#0F766E] dark:bg-[#2DD4BF]'
                  : 'bg-[#E5DEC9] dark:bg-[#233C63]'
              }`}
            />
          ))}
        </div>

        <Card className="p-6 sm:p-8 text-center space-y-5 bg-white dark:bg-[#0F213E]">
          {pollSubmitted ? (
            <div className="space-y-3 py-2">
              <CheckCircle2 className="w-10 h-10 text-[#0F766E] dark:text-[#2DD4BF] mx-auto" />
              <h3 className="text-lg font-extrabold">
                {lang === 'ar' ? 'شكراً لك! تم استلام تقييمك بالنجوم بنجاح' : 'Thank You! 5-Star Feedback Recorded'}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {lang === 'ar' ? 'نقدّر مساهمتك المستمرة في الارتقاء بجودة التعليم.' : 'We appreciate your help in advancing our teaching quality.'}
              </p>
            </div>
          ) : (
            (() => {
              const stepConfigs = [
                {
                  key: 'teaching' as const,
                  q_ar: 'كيف تقيّم جودة التدريس والاهتمام بالطلاب في الأكاديمية؟',
                  q_en: 'How do you rate our teaching quality and student care?',
                },
                {
                  key: 'platform' as const,
                  q_ar: 'كيف تقيّم سهولة استخدام المنصة ومتابعة الدروس والاختبارات؟',
                  q_en: 'How easy is it to use the platform for lessons and exams?',
                },
                {
                  key: 'communication' as const,
                  q_ar: 'كيف تقيّم سرعة التواصل مع الإدارة والمتابعة عبر واتساب؟',
                  q_en: 'How satisfied are you with academy communication?',
                },
              ];
              const current = stepConfigs[pollStep];
              const currentVal = pollRatings[current.key];
              return (
                <>
                  <h3 className="text-base sm:text-lg font-extrabold">
                    {lang === 'ar' ? current.q_ar : current.q_en}
                  </h3>
                  <div className="flex items-center justify-center gap-3" role="radiogroup" aria-label={lang === 'ar' ? current.q_ar : current.q_en}>
                    {[1, 2, 3, 4, 5].map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => setPollRatings((prev) => ({ ...prev, [current.key]: n }))}
                        className="p-1.5 cursor-pointer transition-transform hover:scale-110"
                        aria-label={`${n} / 5`}
                      >
                        <Star
                          className={`w-8 h-8 ${
                            n <= currentVal
                              ? 'fill-[#C98A1E] text-[#C98A1E]'
                              : 'text-slate-300 dark:text-slate-600'
                          }`}
                        />
                      </button>
                    ))}
                  </div>
                  {currentVal > 0 && (
                    <div className="text-xs font-bold text-[#C98A1E]">
                      {lang === 'ar' ? `التقييم المختار: ${currentVal} من 5 نجوم` : `Selected: ${currentVal} / 5 stars`}
                    </div>
                  )}

                  {pollStep === 2 && (
                    <textarea
                      rows={2}
                      maxLength={600}
                      value={pollNote}
                      onChange={(e) => setPollNote(e.target.value)}
                      placeholder={lang === 'ar' ? 'ملاحظات إضافية تود مشاركتها معنا (اختياري)...' : 'Optional note for our team...'}
                      className="w-full rounded-xl border border-[#D6CDB4] dark:border-[#294A7D] bg-[#FAF8F3] dark:bg-[#091529] px-3.5 py-2.5 text-sm"
                    />
                  )}

                  <div className="flex items-center justify-center gap-3 pt-1">
                    {pollStep > 0 && (
                      <SecondaryButton
                        type="button"
                        onClick={() => setPollStep((s) => (s > 0 ? ((s - 1) as 0 | 1 | 2) : 0))}
                        className="text-xs whitespace-nowrap"
                      >
                        {lang === 'ar' ? 'السابق' : 'Previous'}
                      </SecondaryButton>
                    )}
                    {pollStep < 2 ? (
                      <PrimaryButton
                        type="button"
                        disabled={!currentVal}
                        onClick={() => {
                          if (!currentVal) return;
                          setPollStep((s) => (s < 2 ? ((s + 1) as 0 | 1 | 2) : 2));
                        }}
                        className="text-xs whitespace-nowrap"
                      >
                        {lang === 'ar' ? 'التالي' : 'Next'}
                      </PrimaryButton>
                    ) : (
                      <PrimaryButton
                        type="button"
                        disabled={!currentVal || pollSubmitting}
                        onClick={() => void handlePollSubmit()}
                        className="text-xs whitespace-nowrap"
                      >
                        {pollSubmitting
                          ? lang === 'ar'
                            ? 'جاري الإرسال...'
                            : 'Sending...'
                          : lang === 'ar'
                          ? 'إرسال التقييم'
                          : 'Submit Rating'}
                      </PrimaryButton>
                    )}
                  </div>
                </>
              );
            })()
          )}
        </Card>
      </section>

      {/* 2. REAL AUTHENTICATED 5-STAR MEMBER REVIEWS */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 space-y-8 overflow-hidden">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="space-y-2 max-w-2xl">
            <div className="inline-flex items-center gap-2 text-xs font-bold text-[#0F766E] dark:text-[#2DD4BF]">
              <Star className="w-4 h-4 fill-current" />
              <span>{lang === 'ar' ? 'تجارب وتقييمات موثقة من أعضاء الأكاديمية' : 'Verified Member Reviews'}</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-extrabold">
              {lang === 'ar' ? 'آراء وتعليقات طلابنا وأولياء الأمور' : 'Community Reviews & Reflections'}
            </h2>
            <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300">
              {lang === 'ar'
                ? 'تعليقات حقيقية وتقييمات بالنجوم الخمسة من الأعضاء المسجلين فقط في الأكاديمية، وتُحفظ تلقائياً في الملف الشخصي مع الردود.'
                : 'Authentic 5-star reviews published exclusively by registered academy members, synced with their profile and replies.'}
            </p>
          </div>
          {!user && (
            <SecondaryButton onClick={() => onNavigate('/login')} className="text-xs shrink-0">
              <LogIn className="w-4 h-4" />
              <span>{lang === 'ar' ? 'سجّل الدخول لإضافة تعليقك وتقييمك' : 'Sign In to Review'}</span>
            </SecondaryButton>
          )}
        </div>

        {user && (
          <Card className="p-5 sm:p-6 space-y-3 bg-white dark:bg-[#0F213E]">
            <form onSubmit={handleCreateComment} className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs font-bold">
                  {lang === 'ar'
                    ? `اكتب تعليقك وتقييمك باسم ${user.full_name} (${formatRoleLabel(user.role, lang)}):`
                    : `Posting as ${user.full_name} (${formatRoleLabel(user.role, lang)}):`}
                </div>
                <div className="inline-flex items-center gap-1" role="radiogroup" aria-label={lang === 'ar' ? 'التقييم بالنجوم الخمسة' : '5-Star Rating'}>
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setCommentRating(n)}
                      className="p-1 cursor-pointer transition-transform hover:scale-110"
                      aria-label={`${n} stars`}
                    >
                      <Star className={`w-5 h-5 ${n <= commentRating ? 'fill-[#C98A1E] text-[#C98A1E]' : 'text-slate-300 dark:text-slate-600'}`} />
                    </button>
                  ))}
                  <span className="text-xs font-bold text-[#C98A1E] ms-1 font-mono-tabular">{commentRating}/5</span>
                </div>
              </div>
              <textarea
                rows={3}
                value={commentBody}
                onChange={(e) => setCommentBody(e.target.value)}
                maxLength={800}
                placeholder={lang === 'ar' ? 'شارك تجربتك مع الحلقات والمعلمين والمتابعة...' : 'Share your honest reflection on classes & teachers...'}
                className="w-full rounded-xl border border-[#D6CDB4] dark:border-[#294A7D] bg-[#FAF8F3] dark:bg-[#091529] px-3.5 py-2.5 text-sm"
              />
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] text-slate-500">
                  {lang === 'ar' ? 'سيظهر تعليقك وتقييمك والردود عليه داخل ملفك الشخصي.' : 'Your review & replies also appear inside your profile.'}
                </span>
                <PrimaryButton type="submit" disabled={postingComment} className="text-xs">
                  <Send className="w-3.5 h-3.5" />
                  <span>{postingComment ? (lang === 'ar' ? 'جاري النشر...' : 'Publishing...') : (lang === 'ar' ? 'نشر التقييم والتعليق' : 'Post Review')}</span>
                </PrimaryButton>
              </div>
            </form>
          </Card>
        )}

        {communityComments.length === 0 ? (
          <Card className="p-8 text-center space-y-3">
            <MessageSquare className="w-8 h-8 text-[#C98A1E] mx-auto" />
            <div className="font-bold text-base">
              {lang === 'ar' ? 'لا توجد تعليقات منشورة بعد — كن أول من يشارك رأيه!' : 'No member reviews published yet — be the first!'}
            </div>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              {lang === 'ar'
                ? 'لضمان المصداقية، تُتاح التعليقات والتقييمات بالنجوم للأعضاء المسجلين في الأكاديمية (الطلاب وأولياء الأمور) فقط.'
                : 'To guarantee authenticity, only registered students and guardians can post reviews.'}
            </p>
          </Card>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {communityComments.map((item) => (
              <Card key={item.id} className="p-6 flex flex-col justify-between space-y-4">
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="inline-flex items-center gap-0.5 text-[#C98A1E]" aria-label={`${item.rating}/5`}>
                      {Array.from({ length: item.rating }).map((_, idx) => (
                        <Star key={idx} className="w-4 h-4 fill-[#C98A1E]" />
                      ))}
                    </div>
                    <span className="text-[11px] font-mono-tabular text-slate-400">{item.created_at.slice(0, 10)}</span>
                  </div>

                  <p className="text-sm sm:text-base leading-relaxed text-[#0F213E] dark:text-[#F8F5EC]">
                    “{item.content}”
                  </p>

                  {item.replies.length > 0 && (
                    <div className="space-y-2 pt-2 border-t border-[#EFEAD8] dark:border-[#1D355B]">
                      {item.replies.map((r) => (
                        <div key={r.id} className="p-2.5 rounded-xl bg-[#FAF8F3] dark:bg-[#13284A] text-xs space-y-1">
                          <div className="font-bold text-[#0F766E] dark:text-[#2DD4BF]">
                            {r.author_name} · {formatRoleLabel(r.author_role, lang)}
                          </div>
                          <p className="text-slate-700 dark:text-slate-200">{r.content}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="pt-3 border-t border-[#EFEAD8] dark:border-[#1D355B] space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <div className="font-bold text-sm">{item.author_name}</div>
                      <div className="text-xs text-[#0F766E] dark:text-[#2DD4BF] font-semibold">
                        {formatRoleLabel(item.author_role, lang)}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 text-xs">
                      {user && (
                        <button
                          type="button"
                          onClick={() => {
                            setReplyTargetId(replyTargetId === item.id ? null : item.id);
                            setReplyBody('');
                          }}
                          className="font-bold text-[#0F766E] dark:text-[#2DD4BF] hover:underline cursor-pointer"
                        >
                          {lang === 'ar' ? 'رد' : 'Reply'}
                        </button>
                      )}
                      {(item.is_mine || user?.role === 'admin') && (
                        <button
                          type="button"
                          onClick={() => void handleDeleteComment(item.id)}
                          className="text-red-600 p-1 rounded hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
                          title={lang === 'ar' ? 'حذف' : 'Delete'}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  {user && replyTargetId === item.id && (
                    <div className="flex gap-2 pt-1">
                      <input
                        value={replyBody}
                        onChange={(e) => setReplyBody(e.target.value)}
                        maxLength={600}
                        placeholder={lang === 'ar' ? 'اكتب رداً...' : 'Write a reply...'}
                        className="flex-1 rounded-xl border border-[#D6CDB4] dark:border-[#294A7D] bg-[#FAF8F3] dark:bg-[#091529] px-3 py-1.5 text-xs"
                      />
                      <PrimaryButton
                        type="button"
                        disabled={postingReply}
                        onClick={() => void handleReplyComment(item.id)}
                        className="text-xs py-1.5"
                      >
                        {lang === 'ar' ? 'إرسال' : 'Send'}
                      </PrimaryButton>
                    </div>
                  )}
                </div>
              </Card>
            ))}
          </div>
        )}
      </section>

      {/* 3. ACADEMY & WEBSITE DEVELOPMENT SUGGESTIONS */}
      <section className="bg-[#F2EFE6] dark:bg-[#0C1A32] border-y border-[#E5DEC9] dark:border-[#233C63]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-14 space-y-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="space-y-2 max-w-2xl">
              <div className="inline-flex items-center gap-2 text-xs font-bold text-[#C98A1E]">
                <Lightbulb className="w-4 h-4" />
                <span>{lang === 'ar' ? 'صوتك يصنع التطوير' : 'Co-Build the Academy'}</span>
              </div>
              <h2 className="text-2xl sm:text-3xl font-extrabold">
                {lang === 'ar' ? 'اقتراحات تطوير الأكاديمية والموقع' : 'Academy & Platform Development Suggestions'}
              </h2>
              <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300">
                {lang === 'ar'
                  ? 'هل لديك فكرة لميزة جديدة في الموقع أو دورة مطلوبة أو تحسين في تجربة التعلم؟ شاركنا مقترحك وتابع حالة تنفيذه.'
                  : 'Have an idea for a new course, website feature, or learning improvement? Share it and vote on community ideas.'}
              </p>
            </div>
            {!user && (
              <SecondaryButton onClick={() => onNavigate('/login')} className="text-xs shrink-0">
                <LogIn className="w-4 h-4" />
                <span>{lang === 'ar' ? 'سجّل الدخول لإرسال مقترح' : 'Sign In to Suggest'}</span>
              </SecondaryButton>
            )}
          </div>

          {user && (
            <Card className="p-5 sm:p-6 bg-white dark:bg-[#0F213E]">
              <form onSubmit={handleCreateSuggestion} className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <select
                    value={sugCategory}
                    onChange={(e) => setSugCategory(e.target.value as SuggestionCategory)}
                    className="rounded-xl border border-[#D6CDB4] dark:border-[#294A7D] bg-[#FAF8F3] dark:bg-[#091529] px-3 py-2 text-xs font-semibold"
                  >
                    <option value="platform">{formatSuggestionCategory('platform', lang)}</option>
                    <option value="curriculum">{formatSuggestionCategory('curriculum', lang)}</option>
                    <option value="experience">{formatSuggestionCategory('experience', lang)}</option>
                    <option value="other">{formatSuggestionCategory('other', lang)}</option>
                  </select>
                  <input
                    value={sugTitle}
                    onChange={(e) => setSugTitle(e.target.value)}
                    maxLength={120}
                    placeholder={lang === 'ar' ? 'عنوان المقترح (مثال: إضافة مسار تجويد مكثف للكبار)' : 'Suggestion title...'}
                    className="sm:col-span-2 rounded-xl border border-[#D6CDB4] dark:border-[#294A7D] bg-[#FAF8F3] dark:bg-[#091529] px-3.5 py-2 text-sm"
                  />
                </div>
                <textarea
                  rows={2}
                  value={sugDesc}
                  onChange={(e) => setSugDesc(e.target.value)}
                  maxLength={1200}
                  placeholder={lang === 'ar' ? 'اشرح المقترح والفائدة المرجوة منه...' : 'Describe your suggestion and how it helps...'}
                  className="w-full rounded-xl border border-[#D6CDB4] dark:border-[#294A7D] bg-[#FAF8F3] dark:bg-[#091529] px-3.5 py-2 text-sm"
                />
                <PrimaryButton type="submit" disabled={postingSug} className="text-xs">
                  <Lightbulb className="w-3.5 h-3.5" />
                  <span>{postingSug ? (lang === 'ar' ? 'جاري الإرسال...' : 'Submitting...') : (lang === 'ar' ? 'إرسال المقترح' : 'Submit Suggestion')}</span>
                </PrimaryButton>
              </form>
            </Card>
          )}

          {suggestions.length === 0 ? (
            <Card className="p-8 text-center space-y-2 bg-white dark:bg-[#0F213E]">
              <Lightbulb className="w-8 h-8 text-[#C98A1E] mx-auto" />
              <div className="font-bold text-base">
                {lang === 'ar' ? 'نرحب بأول مقترح تطويري من طلابنا وأولياء الأمور!' : 'We welcome your first development idea!'}
              </div>
              <p className="text-xs text-slate-500">
                {lang === 'ar'
                  ? 'كل مقترح يُراجع مباشرة من إدارة الأكاديمية مع إظهار حالة التنفيذ.'
                  : 'Every suggestion is reviewed by academy management with transparent status tracking.'}
              </p>
            </Card>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {suggestions.slice(0, 12).map((s) => (
                <Card key={s.id} className="p-5 flex flex-col justify-between space-y-4 bg-white dark:bg-[#0F213E]">
                  <div className="space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className={`px-2 py-0.5 rounded-md border font-bold text-[11px] ${suggestionStatusClass(s.status)}`}>
                        {formatSuggestionStatus(s.status, lang)}
                      </span>
                      <span className="text-slate-500 font-semibold">{formatSuggestionCategory(s.category, lang)}</span>
                    </div>
                    <h3 className="font-extrabold text-base">{s.title}</h3>
                    <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">{s.description}</p>
                    {s.admin_reply && (
                      <div className="p-3 rounded-xl bg-[#FAF8F3] dark:bg-[#13284A] text-xs space-y-1 border border-[#E5DEC9] dark:border-[#233C63]">
                        <div className="font-bold text-[#0F766E] dark:text-[#2DD4BF]">
                          {lang === 'ar' ? 'رد الإدارة:' : 'Director Note:'}
                        </div>
                        <p>{s.admin_reply}</p>
                      </div>
                    )}
                  </div>

                  <div className="pt-3 border-t border-[#EFEAD8] dark:border-[#1D355B] flex items-center justify-between gap-2">
                    <div className="text-xs text-slate-500">
                      <span className="font-bold text-[#0F213E] dark:text-[#F8F5EC]">{s.author_name}</span>
                      {' · '}
                      <span>{formatRoleLabel(s.author_role, lang)}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleToggleVote(s.id)}
                      className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-bold tabular-nums transition-colors cursor-pointer ${
                        s.has_voted
                          ? 'bg-[#0F766E] text-white border-[#0F766E]'
                          : 'bg-[#FAF8F3] dark:bg-[#13284A] border-[#D6CDB4] dark:border-[#294A7D] hover:border-[#C98A1E]'
                      }`}
                    >
                      <ThumbsUp className="w-3.5 h-3.5" />
                      <span>{s.votes_count}</span>
                    </button>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
