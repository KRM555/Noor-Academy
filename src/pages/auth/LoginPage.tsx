import React, { useEffect, useState } from 'react';
import {
  LogIn,
  ShieldCheck,
  Users,
  KeyRound,
  AlertCircle,
  CheckCircle2,
  ArrowRight,
  ArrowLeft,
  Eye,
  EyeOff,
  MessageCircle,
  UserPlus,
} from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { ApiError, apiFetch } from '../../lib/api';
import { getBrowserSupabase } from '../../lib/supabase';
import { ACADEMY_CONTACTS } from '../../components/ui/SocialBrandIcons';
import { PhoneInputWithCode } from '../../components/ui/PhoneInputWithCode';
import { TurnstileWidget } from '../../components/ui/TurnstileWidget';
import { Card, PrimaryButton, SecondaryButton, AcademyLogo } from '../../components/ui/CommonUI';

type PortalChoice = 'family' | 'admin';
type FamilyAuthMode = 'code' | 'password' | 'register_guardian';

export function LoginPage({
  onSuccess,
  onNavigateAdmission,
}: {
  onSuccess: () => void;
  onNavigateAdmission?: (role?: 'student') => void;
}) {
  const { lang, loginWithCredentials, loginWithStudentCode, toast } = useApp();
  const [selectedPortal, setSelectedPortal] = useState<PortalChoice>('family');
  const [familyMode, setFamilyMode] = useState<FamilyAuthMode>('code');

  const [studentCode, setStudentCode] = useState('');
  const [studentPin, setStudentPin] = useState('');
  const [showStudentPin, setShowStudentPin] = useState(false);
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [pendingNotice, setPendingNotice] = useState(false);

  const [guardianPendingInfo, setGuardianPendingInfo] = useState<{ student_code: string; email: string } | null>(null);
  const [showGuardianPassword, setShowGuardianPassword] = useState(false);
  const [showGuardianConfirm, setShowGuardianConfirm] = useState(false);
  const [guardianForm, setGuardianForm] = useState({
    full_name: '',
    student_code: '',
    email: '',
    phone: '',
    password: '',
    confirmPassword: '',
  });

  const [forgotOpen, setForgotOpen] = useState(false);
  const [forgotEmail, setForgotEmail] = useState('');
  const [forgotLoading, setForgotLoading] = useState(false);
  const [forgotMessage, setForgotMessage] = useState<string | null>(null);

  const [recoveryToken, setRecoveryToken] = useState<string | null>(null);
  const [resetNewPassword, setResetNewPassword] = useState('');
  const [resetConfirmPassword, setResetConfirmPassword] = useState('');
  const [showResetNew, setShowResetNew] = useState(false);
  const [showResetConfirm, setShowResetConfirm] = useState(false);
  const [resetSaving, setResetSaving] = useState(false);
  const [resetDoneMessage, setResetDoneMessage] = useState<string | null>(null);

  const [emailConfirmedNotice, setEmailConfirmedNotice] = useState(false);
  const [emailNotConfirmedFor, setEmailNotConfirmedFor] = useState<string | null>(null);
  const [resendLoading, setResendLoading] = useState(false);
  const [resendFeedback, setResendFeedback] = useState<string | null>(null);
  const [resendCooldownSec, setResendCooldownSec] = useState(0);

  const [turnstileSiteKey, setTurnstileSiteKey] = useState<string | null>(null);
  const [loginTurnstileToken, setLoginTurnstileToken] = useState<string | null>(null);
  const [loginTurnstileReset, setLoginTurnstileReset] = useState(0);
  const [forgotTurnstileToken, setForgotTurnstileToken] = useState<string | null>(null);
  const [forgotTurnstileReset, setForgotTurnstileReset] = useState(0);
  const [resendTurnstileToken, setResendTurnstileToken] = useState<string | null>(null);
  const [resendTurnstileReset, setResendTurnstileReset] = useState(0);
  const [guardianTurnstileToken, setGuardianTurnstileToken] = useState<string | null>(null);
  const [guardianTurnstileReset, setGuardianTurnstileReset] = useState(0);

  useEffect(() => {
    fetch('/api/auth/config')
      .then((r) => (r.ok ? r.json() : {}))
      .then((d: { turnstileEnabled?: boolean; turnstileSiteKey?: string | null }) => {
        if (d.turnstileEnabled && d.turnstileSiteKey) {
          setTurnstileSiteKey(d.turnstileSiteKey);
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    let active = true;
    async function inspectRecoveryUrl() {
      try {
        const hashParams = new URLSearchParams((window.location.hash || '').replace(/^#/, ''));
        const searchParams = new URLSearchParams(window.location.search || '');
        const hashToken = hashParams.get('access_token');
        const hashType = hashParams.get('type');
        const queryMode = searchParams.get('mode');
        const pkceCode = searchParams.get('code');

        if (searchParams.get('confirmed') === '1') {
          if (active) setEmailConfirmedNotice(true);
          if (window.location.hash || pkceCode || searchParams.get('type') === 'signup') {
            window.history.replaceState({}, '', '/login?confirmed=1');
          }
          return;
        }

        if (hashToken && (hashType === 'recovery' || queryMode === 'reset-password')) {
          if (active) setRecoveryToken(hashToken);
          window.history.replaceState({}, '', '/login?mode=reset-password');
          return;
        }

        if (pkceCode && (queryMode === 'reset-password' || searchParams.get('type') === 'recovery')) {
          const sb = getBrowserSupabase();
          if (sb) {
            const { data } = await sb.auth.exchangeCodeForSession(pkceCode);
            if (active && data?.session?.access_token) {
              setRecoveryToken(data.session.access_token);
              window.history.replaceState({}, '', '/login?mode=reset-password');
            }
          }
        }
      } catch {
        // ignore URL parse issues
      }
    }
    void inspectRecoveryUrl();

    const sb = getBrowserSupabase();
    const subscription = sb?.auth.onAuthStateChange((event, session) => {
      if (event === 'PASSWORD_RECOVERY' && session?.access_token && active) {
        setRecoveryToken(session.access_token);
      }
    });

    return () => {
      active = false;
      subscription?.data?.subscription?.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (resendCooldownSec <= 0) return;
    const timer = window.setInterval(() => {
      setResendCooldownSec((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [resendCooldownSec]);

  const formatAuthError = (err: unknown): string => {
    const raw = err instanceof Error ? err.message : 'Login failed';
    const lower = raw.toLowerCase();
    const apiCode = err instanceof ApiError ? err.code : undefined;

    if (
      (err instanceof ApiError && (err.status === 429 || err.code === 'ACCOUNT_LOCKED')) ||
      lower.includes('too many') ||
      lower.includes('rate limit')
    ) {
      return lang === 'ar'
        ? 'تم تجاوز الحد المسموح لمحاولات الدخول مؤقتاً. يرجى الانتظار بضع دقائق ثم المحاولة مجدداً.'
        : raw;
    }
    if (apiCode === 'CODE_LOGIN_DISABLED') {
      setFamilyMode('password');
      if (studentCode.trim()) setIdentifier(studentCode.trim().toUpperCase());
      return lang === 'ar'
        ? 'هذا الحساب مفعّل للدخول بكلمة المرور الخاصة. يرجى إدخال كلمة المرور الخاصة بك.'
        : 'Custom password login is enabled for this account. Please enter your password.';
    }
    if (apiCode === 'PIN_NOT_CONFIGURED') {
      return lang === 'ar'
        ? 'لم يتم إصدار رمز التحقق (PIN) لهذا الحساب بعد. سجّل الدخول بكلمة المرور لتعيينه من الملف الشخصي أو اطلبه من الإدارة عبر واتساب.'
        : 'Student PIN is not configured yet. Sign in with password or contact administration via WhatsApp.';
    }
    if (
      apiCode === 'INVALID_STUDENT_CREDENTIALS' ||
      apiCode === 'INVALID_STUDENT_CODE' ||
      lower.includes('invalid student code')
    ) {
      return lang === 'ar'
        ? 'كود الطالب أو رمز التحقق (PIN) غير صحيح. تأكد من كتابتهما كما استلمتهما من الإدارة.'
        : 'Invalid student code or 4-digit PIN. Please check the credentials issued by the Academy.';
    }
    if (lower.includes('pending administrator approval') || apiCode === 'APPLICATION_PENDING') {
      setPendingNotice(true);
      return lang === 'ar'
        ? 'حسابك ما زال قيد المراجعة من إدارة الأكاديمية. ستتمكن من الدخول فور التفعيل.'
        : raw;
    }
    if (apiCode === 'EMAIL_NOT_CONFIRMED' || raw.includes('EMAIL_NOT_CONFIRMED')) {
      const targetEmail = identifier.includes('@') ? identifier.trim().toLowerCase() : '';
      if (targetEmail) setEmailNotConfirmedFor(targetEmail);
      setResendFeedback(null);
      return lang === 'ar'
        ? 'يرجى تأكيد بريدك الإلكتروني عبر رابط التفعيل المرسل إليك قبل تسجيل الدخول.'
        : 'Please confirm your email address via the verification link sent to you before signing in.';
    }
    if (apiCode === 'PORTAL_ROLE_MISMATCH' || raw.includes('PORTAL_ROLE_MISMATCH')) {
      return lang === 'ar'
        ? 'هذا الحساب يتبع بوابة أخرى. تأكد من اختيار (ولي الأمر والطالب) أو (بوابة الإدارة).'
        : 'This account belongs to the other portal. Please switch portals.';
    }
    if (lower === 'invalid credentials') {
      return lang === 'ar'
        ? 'بيانات الدخول غير صحيحة. تأكد من الكود أو البريد وكلمة المرور.'
        : 'Invalid credentials. Please check your student code/email and password.';
    }
    return raw;
  };

  const handleCodeLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!studentCode.trim()) return;
    if (!/^\d{4}$/.test(studentPin.trim())) {
      toast(
        lang === 'ar' ? 'يرجى إدخال رمز التحقق (PIN) المكون من 4 أرقام' : 'Please enter the 4-digit PIN',
        'error'
      );
      return;
    }
    if (turnstileSiteKey && !loginTurnstileToken) {
      toast(lang === 'ar' ? 'يرجى إتمام التحقق الأمني أولاً' : 'Please complete the security verification first', 'error');
      return;
    }
    setLoading(true);
    setPendingNotice(false);
    try {
      await loginWithStudentCode(studentCode, studentPin, loginTurnstileToken);
      toast(lang === 'ar' ? 'أهلاً بكم في بوابة نور وبيان' : 'Welcome to Noor & Bayan Portal', 'success');
      onSuccess();
    } catch (err: unknown) {
      setLoginTurnstileReset((n) => n + 1);
      toast(formatAuthError(err), 'error');
    } finally {
      setLoading(false);
    }
  };

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (turnstileSiteKey && !loginTurnstileToken) {
      toast(lang === 'ar' ? 'يرجى إتمام التحقق الأمني أولاً' : 'Please complete the security verification first', 'error');
      return;
    }
    setLoading(true);
    setPendingNotice(false);
    setEmailNotConfirmedFor(null);
    setResendFeedback(null);
    try {
      await loginWithCredentials(
        identifier,
        password,
        selectedPortal === 'admin' ? 'admin' : 'family',
        loginTurnstileToken
      );
      toast(lang === 'ar' ? 'تم تسجيل الدخول بنجاح' : 'Signed in successfully', 'success');
      onSuccess();
    } catch (err: unknown) {
      setLoginTurnstileReset((n) => n + 1);
      toast(formatAuthError(err), 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleResendConfirmation = async () => {
    const targetEmail = (emailNotConfirmedFor || (identifier.includes('@') ? identifier : '')).trim().toLowerCase();
    if (!targetEmail) {
      toast(lang === 'ar' ? 'أدخل بريدك الإلكتروني أولاً' : 'Please enter your email address first', 'error');
      return;
    }
    if (turnstileSiteKey && !resendTurnstileToken) {
      toast(lang === 'ar' ? 'يرجى إتمام التحقق الأمني قبل إعادة الإرسال' : 'Please complete the security check first', 'error');
      return;
    }
    setResendLoading(true);
    setResendFeedback(null);
    try {
      await apiFetch<{ ok: boolean; message: string }>('/api/auth/resend-confirmation', {
        method: 'POST',
        body: JSON.stringify({
          email: targetEmail,
          ...(resendTurnstileToken ? { turnstileToken: resendTurnstileToken } : {}),
        }),
      });
      setResendCooldownSec(60);
      setResendFeedback(
        lang === 'ar'
          ? 'تم إرسال طلب رابط التفعيل إلى بريدك الإلكتروني.'
          : 'Verification email link request sent.'
      );
      toast(lang === 'ar' ? 'تم إرسال رابط التفعيل بنجاح' : 'Confirmation email sent', 'success');
    } catch (err: unknown) {
      setResendTurnstileReset((n) => n + 1);
      toast(formatAuthError(err), 'error');
    } finally {
      setResendLoading(false);
    }
  };

  const handleForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!forgotEmail.trim()) return;
    if (turnstileSiteKey && !forgotTurnstileToken) {
      toast(lang === 'ar' ? 'يرجى إتمام التحقق الأمني أولاً' : 'Please complete the security verification first', 'error');
      return;
    }
    setForgotLoading(true);
    setForgotMessage(null);
    try {
      const res = await apiFetch<{ ok: boolean; emailSentViaSupabase: boolean }>('/api/auth/forgot-password', {
        method: 'POST',
        body: JSON.stringify({
          email: forgotEmail.trim(),
          ...(forgotTurnstileToken ? { turnstileToken: forgotTurnstileToken } : {}),
        }),
      });
      setForgotMessage(
        res.emailSentViaSupabase
          ? lang === 'ar'
            ? 'تم إرسال رابط استعادة كلمة المرور إلى بريدك الإلكتروني.'
            : 'Password reset link sent to your email.'
          : lang === 'ar'
          ? 'إذا كان هذا البريد مسجّلاً، يرجى مراجعة البريد الوارد أو التواصل مع إدارة الأكاديمية.'
          : 'If registered, check your inbox or contact academy administration.'
      );
    } catch (err: unknown) {
      setForgotTurnstileReset((n) => n + 1);
      toast(err instanceof Error ? err.message : 'Unable to process reset request', 'error');
    } finally {
      setForgotLoading(false);
    }
  };

  const handleCompleteRecovery = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!recoveryToken) return;
    if (resetNewPassword.length < 8) {
      toast(lang === 'ar' ? 'كلمة المرور يجب أن لا تقل عن 8 أحرف' : 'Password must be at least 8 characters', 'error');
      return;
    }
    if (resetNewPassword !== resetConfirmPassword) {
      toast(lang === 'ar' ? 'كلمتا المرور غير متطابقتين' : 'Passwords do not match', 'error');
      return;
    }
    setResetSaving(true);
    try {
      const res = await apiFetch<{ ok: boolean; email: string }>('/api/auth/complete-password-reset', {
        method: 'POST',
        body: JSON.stringify({ access_token: recoveryToken, newPassword: resetNewPassword }),
      });
      setIdentifier(res.email || '');
      setRecoveryToken(null);
      setFamilyMode('password');
      setResetNewPassword('');
      setResetConfirmPassword('');
      window.history.replaceState({}, '', '/login');
      setResetDoneMessage(
        lang === 'ar'
          ? `تم تحديث كلمة المرور بنجاح لحساب (${res.email}). يمكنك الآن تسجيل الدخول.`
          : `Password updated for ${res.email}. You can sign in now.`
      );
      toast(lang === 'ar' ? 'تم تعيين كلمة المرور الجديدة' : 'Password updated successfully', 'success');
    } catch (err: unknown) {
      toast(err instanceof Error ? err.message : 'Failed to complete password reset', 'error');
    } finally {
      setResetSaving(false);
    }
  };

  const handleGuardianRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (guardianForm.password.length < 8) {
      toast(lang === 'ar' ? 'كلمة المرور يجب أن تكون 8 أحرف على الأقل' : 'Password must be at least 8 characters', 'error');
      return;
    }
    if (guardianForm.password !== guardianForm.confirmPassword) {
      toast(lang === 'ar' ? 'كلمتا المرور غير متطابقتين' : 'Passwords do not match', 'error');
      return;
    }
    if (turnstileSiteKey && !guardianTurnstileToken) {
      toast(lang === 'ar' ? 'يرجى إتمام التحقق الأمني أولاً' : 'Please complete security verification first', 'error');
      return;
    }
    setLoading(true);
    try {
      const res = await apiFetch<{ status: string; student_code: string; email: string }>('/api/auth/register-guardian', {
        method: 'POST',
        body: JSON.stringify({
          full_name: guardianForm.full_name,
          student_code: guardianForm.student_code.trim().toUpperCase(),
          email: guardianForm.email.trim(),
          phone: guardianForm.phone,
          password: guardianForm.password,
          ...(guardianTurnstileToken ? { turnstileToken: guardianTurnstileToken } : {}),
        }),
      });
      setGuardianPendingInfo({ student_code: res.student_code, email: res.email });
      setGuardianForm({ full_name: '', student_code: '', email: '', phone: '', password: '', confirmPassword: '' });
      toast(lang === 'ar' ? 'تم إرسال طلب تفعيل حساب ولي الأمر بنجاح' : 'Guardian activation request submitted', 'success');
    } catch (err: unknown) {
      setGuardianTurnstileReset((n) => n + 1);
      toast(formatAuthError(err), 'error');
    } finally {
      setLoading(false);
    }
  };

  if (recoveryToken) {
    return (
      <div className="max-w-md mx-auto px-4 py-14">
        <Card className="p-7 space-y-5">
          <div className="text-center space-y-2">
            <AcademyLogo className="w-11 h-11 mx-auto" />
            <h1 className="text-xl font-extrabold">
              {lang === 'ar' ? 'تعيين كلمة مرور جديدة' : 'Set Your New Password'}
            </h1>
          </div>
          <form onSubmit={handleCompleteRecovery} className="space-y-4">
            <div className="space-y-1">
              <label className="text-xs font-bold">{lang === 'ar' ? 'كلمة المرور الجديدة (8+ أحرف)' : 'New Password (8+ chars)'}</label>
              <div className="relative">
                <input
                  type={showResetNew ? 'text' : 'password'}
                  dir="ltr"
                  required
                  minLength={8}
                  value={resetNewPassword}
                  onChange={(e) => setResetNewPassword(e.target.value)}
                  className="w-full rounded-xl border border-[#D6CDB4] dark:border-[#294A7D] bg-[#FAF8F3] dark:bg-[#091529] pl-3.5 pr-10 py-2.5 text-sm"
                />
                <button
                  type="button"
                  onClick={() => setShowResetNew((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 cursor-pointer"
                >
                  {showResetNew ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>
            <div className="space-y-1">
              <label className="text-xs font-bold">{lang === 'ar' ? 'تأكيد كلمة المرور' : 'Confirm Password'}</label>
              <div className="relative">
                <input
                  type={showResetConfirm ? 'text' : 'password'}
                  dir="ltr"
                  required
                  minLength={8}
                  value={resetConfirmPassword}
                  onChange={(e) => setResetConfirmPassword(e.target.value)}
                  className="w-full rounded-xl border border-[#D6CDB4] dark:border-[#294A7D] bg-[#FAF8F3] dark:bg-[#091529] pl-3.5 pr-10 py-2.5 text-sm"
                />
                <button
                  type="button"
                  onClick={() => setShowResetConfirm((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 cursor-pointer"
                >
                  {showResetConfirm ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>
            <PrimaryButton type="submit" disabled={resetSaving} className="w-full">
              <KeyRound className="w-4 h-4" />
              <span>{resetSaving ? (lang === 'ar' ? 'جاري الحفظ...' : 'Saving...') : lang === 'ar' ? 'حفظ كلمة المرور' : 'Save New Password'}</span>
            </PrimaryButton>
          </form>
        </Card>
      </div>
    );
  }

  return (
    <div className="max-w-lg mx-auto px-4 py-12">
      <Card className="p-6 sm:p-8 space-y-6 border-t-4 border-t-[#C98A1E]">
        <div className="text-center space-y-2">
          <AcademyLogo className="w-12 h-12 mx-auto" />
          <h1 className="text-2xl font-extrabold text-[#0F213E] dark:text-[#F8F5EC]">
            {selectedPortal === 'admin'
              ? lang === 'ar' ? 'بوابة إدارة الأكاديمية' : 'Academy Administration Portal'
              : lang === 'ar' ? 'بوابة ولي الأمر والطالب' : 'Guardian & Student Portal'}
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            {selectedPortal === 'admin'
              ? lang === 'ar'
                ? 'إدارة الحلقات والطلاب والمعلمين ولوحة الشرف'
                : 'Manage academy classes, students, teachers, and honor roll'
              : lang === 'ar'
              ? 'متابعة الدروس والاختبارات والتسميع والشهادات والصور في مكان واحد'
              : 'Track lessons, exams, recitations, certificates, and student photos in one unified portal'}
          </p>
        </div>

        {/* Portal Switcher Cards */}
        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => {
              setSelectedPortal('family');
              setPendingNotice(false);
              setEmailNotConfirmedFor(null);
              setLoginTurnstileToken(null);
              setLoginTurnstileReset((n) => n + 1);
            }}
            className={`p-3.5 rounded-xl border text-start transition-all cursor-pointer ${
              selectedPortal === 'family'
                ? 'border-[#0F766E] bg-[#0F766E]/10 dark:bg-[#0F766E]/20 ring-2 ring-[#0F766E]/30'
                : 'border-[#E5DEC9] dark:border-[#233C63] bg-[#FAF8F3] dark:bg-[#091529] hover:border-[#C98A1E]'
            }`}
          >
            <div className="flex items-center gap-2 font-extrabold text-sm text-[#0F213E] dark:text-[#F8F5EC]">
              <Users className="w-4 h-4 text-[#0F766E] dark:text-[#2DD4BF]" />
              <span>{lang === 'ar' ? 'ولي الأمر / الطالب' : 'Guardian / Student'}</span>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
              {lang === 'ar' ? 'الدخول بكود الطالب أو كلمة المرور' : 'Sign in with code or password'}
            </p>
          </button>

          <button
            type="button"
            onClick={() => {
              setSelectedPortal('admin');
              setPendingNotice(false);
              setEmailNotConfirmedFor(null);
              setLoginTurnstileToken(null);
              setLoginTurnstileReset((n) => n + 1);
            }}
            className={`p-3.5 rounded-xl border text-start transition-all cursor-pointer ${
              selectedPortal === 'admin'
                ? 'border-[#C98A1E] bg-[#C98A1E]/10 dark:bg-[#C98A1E]/20 ring-2 ring-[#C98A1E]/30'
                : 'border-[#E5DEC9] dark:border-[#233C63] bg-[#FAF8F3] dark:bg-[#091529] hover:border-[#C98A1E]'
            }`}
          >
            <div className="flex items-center gap-2 font-extrabold text-sm text-[#0F213E] dark:text-[#F8F5EC]">
              <ShieldCheck className="w-4 h-4 text-[#C98A1E]" />
              <span>{lang === 'ar' ? 'بوابة الإدارة' : 'Administration'}</span>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
              {lang === 'ar' ? 'دخول المدير العام والمشرفين' : 'Academy director & staff sign in'}
            </p>
          </button>
        </div>

        {resetDoneMessage && (
          <div className="p-3.5 rounded-xl border border-[#0F766E]/40 bg-[#0F766E]/10 text-xs flex items-start gap-2.5">
            <CheckCircle2 className="w-4 h-4 text-[#0F766E] dark:text-[#2DD4BF] shrink-0 mt-0.5" />
            <span>{resetDoneMessage}</span>
          </div>
        )}

        {emailConfirmedNotice && (
          <div className="p-3.5 rounded-xl border border-[#0F766E]/40 bg-[#0F766E]/10 text-xs flex items-start gap-2.5">
            <CheckCircle2 className="w-4 h-4 text-[#0F766E] dark:text-[#2DD4BF] shrink-0 mt-0.5" />
            <span>
              {lang === 'ar'
                ? 'تم تأكيد بريدك الإلكتروني بنجاح! يمكنك تسجيل الدخول الآن.'
                : 'Email confirmed successfully! You can sign in now.'}
            </span>
          </div>
        )}

        {pendingNotice && (
          <div className="p-3.5 rounded-xl border border-[#C98A1E]/50 bg-[#C98A1E]/10 text-xs flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 text-[#C98A1E] shrink-0 mt-0.5" />
            <span>
              {lang === 'ar'
                ? 'هذا الحساب بانتظار موافقة إدارة الأكاديمية للتفعيل.'
                : 'This account is awaiting administrator approval.'}
            </span>
          </div>
        )}

        {emailNotConfirmedFor && (
          <div className="p-3.5 rounded-xl border border-[#C98A1E]/50 bg-[#C98A1E]/10 space-y-2.5 text-xs">
            <p className="font-bold text-[#0F213E] dark:text-[#F8F5EC]">
              {lang === 'ar'
                ? `حسابك (${emailNotConfirmedFor}) يحتاج لتأكيد البريد الإلكتروني أولاً.`
                : `Your account (${emailNotConfirmedFor}) requires email confirmation first.`}
            </p>
            <TurnstileWidget
              siteKey={turnstileSiteKey}
              onToken={setResendTurnstileToken}
              resetKey={resendTurnstileReset}
            />
            <SecondaryButton
              type="button"
              disabled={resendLoading || resendCooldownSec > 0}
              onClick={handleResendConfirmation}
              className="text-xs"
            >
              <span>
                {resendCooldownSec > 0
                  ? lang === 'ar'
                    ? `أعد المحاولة بعد ${resendCooldownSec} ثانية`
                    : `Retry in ${resendCooldownSec}s`
                  : lang === 'ar'
                  ? 'إعادة إرسال رابط التفعيل'
                  : 'Resend Confirmation Email'}
              </span>
            </SecondaryButton>
            {resendFeedback && <p className="text-[#0F766E] dark:text-[#2DD4BF] font-semibold">{resendFeedback}</p>}
          </div>
        )}

        {selectedPortal === 'family' ? (
          guardianPendingInfo ? (
            <div className="p-5 rounded-xl border border-[#0F766E]/40 bg-[#0F766E]/10 space-y-4 text-center">
              <CheckCircle2 className="w-10 h-10 text-[#0F766E] dark:text-[#2DD4BF] mx-auto" />
              <div className="space-y-1.5">
                <h2 className="text-base font-extrabold">
                  {lang === 'ar' ? 'تم استلام طلب تفعيل ولي الأمر' : 'Guardian Activation Request Sent'}
                </h2>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  {lang === 'ar'
                    ? `تم ربط الطلب مبدئياً بالطالب (${guardianPendingInfo.student_code}) بالبريد (${guardianPendingInfo.email}). ستتمكن من الدخول فور موافقة الإدارة.`
                    : `Linked request for student (${guardianPendingInfo.student_code}) with (${guardianPendingInfo.email}).`}
                </p>
              </div>
              <SecondaryButton
                type="button"
                onClick={() => {
                  setGuardianPendingInfo(null);
                  setFamilyMode('code');
                }}
              >
                {lang === 'ar' ? 'العودة للدخول بكود الطالب' : 'Back to Code Sign-In'}
              </SecondaryButton>
            </div>
          ) : (
            <div className="space-y-5">
              {/* Sub-mode tabs inside unified family portal */}
              <div className="grid grid-cols-2 rounded-xl bg-[#F2EFE6] dark:bg-[#091529] p-1 border border-[#E5DEC9] dark:border-[#233C63]">
                <button
                  type="button"
                  onClick={() => {
                    setFamilyMode('code');
                    setLoginTurnstileToken(null);
                    setLoginTurnstileReset((n) => n + 1);
                  }}
                  className={`py-2 px-3 rounded-lg text-xs font-extrabold transition-colors cursor-pointer whitespace-nowrap ${
                    familyMode === 'code'
                      ? 'bg-[#0F766E] text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-300 hover:text-[#0F213E] dark:hover:text-white'
                  }`}
                >
                  {lang === 'ar' ? 'دخول بكود الطالب' : 'Sign In with Student Code'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setFamilyMode('password');
                    setLoginTurnstileToken(null);
                    setLoginTurnstileReset((n) => n + 1);
                  }}
                  className={`py-2 px-3 rounded-lg text-xs font-extrabold transition-colors cursor-pointer whitespace-nowrap ${
                    familyMode === 'password'
                      ? 'bg-[#0F766E] text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-300 hover:text-[#0F213E] dark:hover:text-white'
                  }`}
                >
                  {lang === 'ar' ? 'دخول بكلمة المرور' : 'Sign In with Password'}
                </button>
              </div>

              {familyMode === 'code' && (
                <form onSubmit={handleCodeLogin} className="space-y-4">
                  <div className="rounded-xl p-4 bg-[#FAF8F3] dark:bg-[#091529] border border-[#E5DEC9] dark:border-[#233C63] space-y-3">
                    <div className="flex items-center gap-2 text-sm font-extrabold text-[#0F766E] dark:text-[#2DD4BF]">
                      <KeyRound className="w-4 h-4 shrink-0" />
                      <span>{lang === 'ar' ? 'كود الطالب ورمز التحقق (PIN)' : 'Student Code & 4-Digit PIN'}</span>
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                      {lang === 'ar'
                        ? 'أدخل كود الطالب ورمز التحقق المكوّن من 4 أرقام اللذين استلمتهما من الأكاديمية للدخول الفوري الآمن إلى بوابة الطالب وولي الأمر.'
                        : 'Enter both your Academy student code and 4-digit security PIN to access the unified Student & Guardian portal.'}
                    </p>
                    <div className="space-y-2.5">
                      <input
                        type="text"
                        required
                        dir="ltr"
                        autoComplete="off"
                        value={studentCode}
                        onChange={(e) => setStudentCode(e.target.value.toUpperCase())}
                        placeholder="NB-2026-XXXXXX"
                        className="w-full rounded-xl border border-[#D6CDB4] dark:border-[#294A7D] bg-white dark:bg-[#0F213E] px-4 py-3 text-center text-base font-extrabold font-mono-tabular uppercase tracking-wider focus:outline-none focus:ring-2 focus:ring-[#0F766E]"
                      />
                      <div className="relative">
                        <input
                          type={showStudentPin ? 'text' : 'password'}
                          required
                          dir="ltr"
                          inputMode="numeric"
                          pattern="\d{4}"
                          maxLength={4}
                          autoComplete="one-time-code"
                          value={studentPin}
                          onChange={(e) => setStudentPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                          placeholder={lang === 'ar' ? 'رمز PIN (4 أرقام)' : '4-Digit PIN'}
                          className="w-full rounded-xl border border-[#D6CDB4] dark:border-[#294A7D] bg-white dark:bg-[#0F213E] px-10 py-3 text-center text-base font-extrabold font-mono-tabular tracking-[0.45em] focus:outline-none focus:ring-2 focus:ring-[#0F766E]"
                        />
                        <button
                          type="button"
                          onClick={() => setShowStudentPin((v) => !v)}
                          aria-label={showStudentPin ? 'Hide PIN' : 'Show PIN'}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 cursor-pointer"
                        >
                          {showStudentPin ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>
                  </div>

                  <TurnstileWidget
                    siteKey={turnstileSiteKey}
                    onToken={setLoginTurnstileToken}
                    resetKey={loginTurnstileReset}
                  />

                  <PrimaryButton
                    type="submit"
                    disabled={loading || !studentCode.trim() || !/^\d{4}$/.test(studentPin.trim())}
                    className="w-full py-3"
                  >
                    <LogIn className="w-4 h-4" />
                    <span>
                      {loading
                        ? lang === 'ar' ? 'جاري التحقق...' : 'Verifying...'
                        : lang === 'ar' ? 'دخول ملف الطالب وولي الأمر' : 'Enter Unified Portal'}
                    </span>
                  </PrimaryButton>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
                    <a
                      href={`${ACADEMY_CONTACTS.whatsappUrl}?text=${encodeURIComponent(
                        'السلام عليكم، أرجو تزويدي بكود دخول الطالب في أكاديمية نور وبيان.'
                      )}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 font-semibold text-[#0F766E] dark:text-[#2DD4BF] hover:underline"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      <span>{lang === 'ar' ? 'لا تعرف الكود؟ تواصل مع الإدارة عبر واتساب' : "Don't know the code? Contact WhatsApp"}</span>
                    </a>
                    <button
                      type="button"
                      onClick={() => setFamilyMode('register_guardian')}
                      className="font-semibold text-slate-500 hover:text-[#0F213E] dark:hover:text-white hover:underline cursor-pointer"
                    >
                      {lang === 'ar' ? 'ربط حساب ولي أمر منفصل؟' : 'Separate guardian activation?'}
                    </button>
                  </div>
                </form>
              )}

              {familyMode === 'password' && (
                <div className="space-y-4">
                  <form onSubmit={handlePasswordSubmit} className="space-y-3.5">
                    <div className="space-y-1">
                      <label className="text-xs font-bold">
                        {lang === 'ar' ? 'كود الطالب أو البريد الإلكتروني' : 'Student Code or Email'}
                      </label>
                      <input
                        type="text"
                        dir="ltr"
                        required
                        autoComplete="username"
                        value={identifier}
                        onChange={(e) => setIdentifier(e.target.value)}
                        placeholder="NB-2026-XXXXXX or name@example.com"
                        className="w-full rounded-xl border border-[#D6CDB4] dark:border-[#294A7D] bg-[#FAF8F3] dark:bg-[#091529] px-3.5 py-2.5 text-sm"
                      />
                    </div>
                    <div className="space-y-1">
                      <div className="flex items-center justify-between">
                        <label className="text-xs font-bold">{lang === 'ar' ? 'كلمة المرور' : 'Password'}</label>
                        <button
                          type="button"
                          onClick={() => {
                            setForgotOpen((v) => !v);
                            if (!forgotEmail && identifier.includes('@')) setForgotEmail(identifier);
                          }}
                          className="text-[11px] font-semibold text-[#0F766E] dark:text-[#2DD4BF] hover:underline cursor-pointer"
                        >
                          {lang === 'ar' ? 'نسيت كلمة المرور؟' : 'Forgot password?'}
                        </button>
                      </div>
                      <div className="relative">
                        <input
                          type={showPassword ? 'text' : 'password'}
                          dir="ltr"
                          required
                          autoComplete="current-password"
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          placeholder="••••••••"
                          className="w-full rounded-xl border border-[#D6CDB4] dark:border-[#294A7D] bg-[#FAF8F3] dark:bg-[#091529] pl-3.5 pr-10 py-2.5 text-sm"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword((v) => !v)}
                          aria-label={showPassword ? 'Hide password' : 'Show password'}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 cursor-pointer"
                        >
                          {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>

                    <TurnstileWidget
                      siteKey={turnstileSiteKey}
                      onToken={setLoginTurnstileToken}
                      resetKey={loginTurnstileReset}
                    />

                    <PrimaryButton type="submit" disabled={loading} className="w-full">
                      <LogIn className="w-4 h-4" />
                      <span>{loading ? (lang === 'ar' ? 'جاري الدخول...' : 'Signing in...') : lang === 'ar' ? 'تسجيل الدخول' : 'Sign In'}</span>
                    </PrimaryButton>
                  </form>

                  {forgotOpen && (
                    <form onSubmit={handleForgotPassword} className="p-3.5 rounded-xl border border-[#E5DEC9] dark:border-[#233C63] bg-[#FAF8F3] dark:bg-[#091529] space-y-2.5">
                      <label className="text-xs font-bold block">
                        {lang === 'ar' ? 'أدخل بريدك الإلكتروني لاستعادة كلمة المرور' : 'Enter your email to reset password'}
                      </label>
                      <div className="flex gap-2">
                        <input
                          type="email"
                          dir="ltr"
                          required
                          value={forgotEmail}
                          onChange={(e) => setForgotEmail(e.target.value)}
                          placeholder="name@example.com"
                          className="flex-1 rounded-xl border border-[#D6CDB4] dark:border-[#294A7D] bg-white dark:bg-[#0F213E] px-3 py-2 text-xs"
                        />
                        <SecondaryButton type="submit" disabled={forgotLoading} className="text-xs">
                          {forgotLoading ? '...' : lang === 'ar' ? 'إرسال' : 'Send'}
                        </SecondaryButton>
                      </div>
                      <TurnstileWidget
                        siteKey={turnstileSiteKey}
                        onToken={setForgotTurnstileToken}
                        resetKey={forgotTurnstileReset}
                      />
                      {forgotMessage && <p className="text-xs text-[#0F766E] dark:text-[#2DD4BF] font-semibold">{forgotMessage}</p>}
                    </form>
                  )}
                </div>
              )}

              {familyMode === 'register_guardian' && (
                <form onSubmit={handleGuardianRegister} className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h2 className="text-sm font-extrabold flex items-center gap-1.5">
                      <UserPlus className="w-4 h-4 text-[#0F766E] dark:text-[#2DD4BF]" />
                      <span>{lang === 'ar' ? 'تفعيل حساب ولي أمر منفصل بكود الطالب' : 'Separate Guardian Activation'}</span>
                    </h2>
                    <button
                      type="button"
                      onClick={() => setFamilyMode('code')}
                      className="text-xs font-bold text-[#0F766E] dark:text-[#2DD4BF] hover:underline inline-flex items-center gap-1 cursor-pointer"
                    >
                      {lang === 'ar' ? <ArrowRight className="w-3.5 h-3.5" /> : <ArrowLeft className="w-3.5 h-3.5" />}
                      <span>{lang === 'ar' ? 'رجوع' : 'Back'}</span>
                    </button>
                  </div>
                  <input
                    type="text"
                    required
                    placeholder={lang === 'ar' ? 'اسم ولي الأمر الكامل *' : 'Guardian Full Name *'}
                    value={guardianForm.full_name}
                    onChange={(e) => setGuardianForm({ ...guardianForm, full_name: e.target.value })}
                    className="w-full rounded-xl border border-[#D6CDB4] dark:border-[#294A7D] bg-[#FAF8F3] dark:bg-[#091529] px-3.5 py-2 text-sm"
                  />
                  <input
                    type="text"
                    required
                    dir="ltr"
                    placeholder="NB-2026-XXXXXX"
                    value={guardianForm.student_code}
                    onChange={(e) => setGuardianForm({ ...guardianForm, student_code: e.target.value.toUpperCase() })}
                    className="w-full rounded-xl border border-[#D6CDB4] dark:border-[#294A7D] bg-[#FAF8F3] dark:bg-[#091529] px-3.5 py-2 text-sm font-mono-tabular uppercase"
                  />
                  <PhoneInputWithCode
                    value={guardianForm.phone}
                    onChange={(nextPhone) => setGuardianForm({ ...guardianForm, phone: nextPhone })}
                    placeholder="1012345678"
                  />
                  <input
                    type="email"
                    dir="ltr"
                    required
                    placeholder={lang === 'ar' ? 'البريد المسجّل لدى الأكاديمية *' : 'Registered Email *'}
                    value={guardianForm.email}
                    onChange={(e) => setGuardianForm({ ...guardianForm, email: e.target.value })}
                    className="w-full rounded-xl border border-[#D6CDB4] dark:border-[#294A7D] bg-[#FAF8F3] dark:bg-[#091529] px-3.5 py-2 text-sm"
                  />
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div className="relative">
                      <input
                        type={showGuardianPassword ? 'text' : 'password'}
                        dir="ltr"
                        required
                        minLength={8}
                        placeholder={lang === 'ar' ? 'كلمة المرور (8+ أحرف)' : 'Password (8+)'}
                        value={guardianForm.password}
                        onChange={(e) => setGuardianForm({ ...guardianForm, password: e.target.value })}
                        className="w-full rounded-xl border border-[#D6CDB4] dark:border-[#294A7D] bg-[#FAF8F3] dark:bg-[#091529] pl-3 pr-9 py-2 text-sm"
                      />
                      <button
                        type="button"
                        onClick={() => setShowGuardianPassword((v) => !v)}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 cursor-pointer"
                      >
                        {showGuardianPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                    <div className="relative">
                      <input
                        type={showGuardianConfirm ? 'text' : 'password'}
                        dir="ltr"
                        required
                        minLength={8}
                        placeholder={lang === 'ar' ? 'تأكيد كلمة المرور' : 'Confirm Password'}
                        value={guardianForm.confirmPassword}
                        onChange={(e) => setGuardianForm({ ...guardianForm, confirmPassword: e.target.value })}
                        className="w-full rounded-xl border border-[#D6CDB4] dark:border-[#294A7D] bg-[#FAF8F3] dark:bg-[#091529] pl-3 pr-9 py-2 text-sm"
                      />
                      <button
                        type="button"
                        onClick={() => setShowGuardianConfirm((v) => !v)}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 cursor-pointer"
                      >
                        {showGuardianConfirm ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>
                  <TurnstileWidget
                    siteKey={turnstileSiteKey}
                    onToken={setGuardianTurnstileToken}
                    resetKey={guardianTurnstileReset}
                  />
                  <PrimaryButton type="submit" disabled={loading} className="w-full">
                    <ShieldCheck className="w-4 h-4" />
                    <span>{loading ? (lang === 'ar' ? 'جاري الإرسال...' : 'Submitting...') : lang === 'ar' ? 'إرسال طلب التفعيل' : 'Submit Activation'}</span>
                  </PrimaryButton>
                </form>
              )}

              {onNavigateAdmission && (
                <div className="pt-3 border-t border-[#EFEAD8] dark:border-[#1D355B] text-center">
                  <button
                    type="button"
                    onClick={() => onNavigateAdmission('student')}
                    className="text-xs font-bold text-[#C98A1E] hover:underline cursor-pointer"
                  >
                    {lang === 'ar' ? 'طالب جديد؟ قدّم طلب التحاق بالأكاديمية الآن' : 'New student? Submit an admission application'}
                  </button>
                </div>
              )}
            </div>
          )
        ) : (
          <div className="space-y-4">
            <form onSubmit={handlePasswordSubmit} className="space-y-3.5">
              <div className="space-y-1">
                <label className="text-xs font-bold">{lang === 'ar' ? 'البريد الإلكتروني للإدارة' : 'Administrator Email'}</label>
                <input
                  type="email"
                  dir="ltr"
                  required
                  autoComplete="email"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="admin@noorwbayan-academy.com"
                  className="w-full rounded-xl border border-[#D6CDB4] dark:border-[#294A7D] bg-[#FAF8F3] dark:bg-[#091529] px-3.5 py-2.5 text-sm"
                />
              </div>
              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold">{lang === 'ar' ? 'كلمة المرور' : 'Password'}</label>
                  <button
                    type="button"
                    onClick={() => {
                      setForgotOpen((v) => !v);
                      if (!forgotEmail && identifier.includes('@')) setForgotEmail(identifier);
                    }}
                    className="text-[11px] font-semibold text-[#C98A1E] hover:underline cursor-pointer"
                  >
                    {lang === 'ar' ? 'نسيت كلمة المرور؟' : 'Forgot password?'}
                  </button>
                </div>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    dir="ltr"
                    required
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full rounded-xl border border-[#D6CDB4] dark:border-[#294A7D] bg-[#FAF8F3] dark:bg-[#091529] pl-3.5 pr-10 py-2.5 text-sm"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <TurnstileWidget
                siteKey={turnstileSiteKey}
                onToken={setLoginTurnstileToken}
                resetKey={loginTurnstileReset}
              />

              <PrimaryButton type="submit" disabled={loading} className="w-full">
                <ShieldCheck className="w-4 h-4" />
                <span>{loading ? (lang === 'ar' ? 'جاري التحقق...' : 'Signing in...') : lang === 'ar' ? 'دخول لوحة الإدارة' : 'Sign In to Admin'}</span>
              </PrimaryButton>
            </form>

            {forgotOpen && (
              <form onSubmit={handleForgotPassword} className="p-3.5 rounded-xl border border-[#E5DEC9] dark:border-[#233C63] bg-[#FAF8F3] dark:bg-[#091529] space-y-2.5">
                <label className="text-xs font-bold block">
                  {lang === 'ar' ? 'أدخل بريد الإدارة لاستعادة كلمة المرور' : 'Enter admin email to reset password'}
                </label>
                <div className="flex gap-2">
                  <input
                    type="email"
                    dir="ltr"
                    required
                    value={forgotEmail}
                    onChange={(e) => setForgotEmail(e.target.value)}
                    placeholder="admin@noorwbayan-academy.com"
                    className="flex-1 rounded-xl border border-[#D6CDB4] dark:border-[#294A7D] bg-white dark:bg-[#0F213E] px-3 py-2 text-xs"
                  />
                  <SecondaryButton type="submit" disabled={forgotLoading} className="text-xs">
                    {forgotLoading ? '...' : lang === 'ar' ? 'إرسال' : 'Send'}
                  </SecondaryButton>
                </div>
                <TurnstileWidget
                  siteKey={turnstileSiteKey}
                  onToken={setForgotTurnstileToken}
                  resetKey={forgotTurnstileReset}
                />
                {forgotMessage && <p className="text-xs text-[#0F766E] dark:text-[#2DD4BF] font-semibold">{forgotMessage}</p>}
              </form>
            )}
          </div>
        )}
      </Card>
    </div>
  );
}
