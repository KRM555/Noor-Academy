import React, { useState, useEffect } from 'react';
import { GraduationCap, MessageCircle, X, Calendar, Clock } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { tField } from '../../i18n/translations';
import { Card } from '../ui/CommonUI';
import { PhoneInputWithCode } from '../ui/PhoneInputWithCode';
import type { Teacher } from '../../types';

const TIMEZONE_OPTIONS = [
  { value: 'توقيت مصر (القاهرة)', label_ar: 'EG توقيت مصر (القاهرة)', label_en: 'Egypt Time (Cairo)' },
  { value: 'توقيت السعودية (الرياض)', label_ar: 'SA توقيت السعودية (الرياض)', label_en: 'Saudi Arabia (Riyadh)' },
  { value: 'توقيت الإمارات (دبي)', label_ar: 'AE توقيت الإمارات (دبي)', label_en: 'UAE (Dubai)' },
  { value: 'توقيت الكويت', label_ar: 'KW توقيت الكويت', label_en: 'Kuwait Time' },
  { value: 'توقيت قطر (الدوحة)', label_ar: 'QA توقيت قطر (الدوحة)', label_en: 'Qatar (Doha)' },
  { value: 'توقيت الأردن (عمّان)', label_ar: 'JO توقيت الأردن (عمّان)', label_en: 'Jordan (Amman)' },
  { value: 'توقيت المغرب (الرباط)', label_ar: 'MA توقيت المغرب (الرباط)', label_en: 'Morocco (Rabat)' },
  { value: 'توقيت بريطانيا (لندن)', label_ar: 'UK توقيت بريطانيا (لندن)', label_en: 'UK (London)' },
  { value: 'توقيت أمريكا الشرقي (نيويورك)', label_ar: 'US توقيت أمريكا الشرقي (نيويورك)', label_en: 'US Eastern (New York)' },
];

export function TeacherAvatar({
  avatarUrl,
  name,
  size = 'md',
}: {
  avatarUrl?: string | null;
  name: string;
  size?: 'sm' | 'md' | 'lg';
}) {
  const [broken, setBroken] = useState(false);
  const cleanUrl = (avatarUrl || '').trim();
  const useCustomImage = Boolean(cleanUrl && !cleanUrl.includes('teacher_portrait_1') && !broken);

  const dims =
    size === 'lg'
      ? 'w-28 h-28'
      : size === 'sm'
      ? 'w-14 h-14'
      : 'w-24 h-24';
  const iconDims =
    size === 'lg'
      ? 'w-12 h-12'
      : size === 'sm'
      ? 'w-6 h-6'
      : 'w-10 h-10';

  if (useCustomImage) {
    return (
      <div
        className={`${dims} mx-auto rounded-full p-1 bg-gradient-to-br from-[#0F766E] via-[#C98A1E] to-[#0F213E] shadow-sm shrink-0`}
      >
        <div className="w-full h-full rounded-full overflow-hidden bg-white dark:bg-[#0F213E]">
          <img
            src={cleanUrl}
            alt={name}
            loading="lazy"
            decoding="async"
            referrerPolicy="no-referrer"
            onError={() => setBroken(true)}
            className="w-full h-full object-cover object-top"
          />
        </div>
      </div>
    );
  }

  return (
    <div
      className={`${dims} mx-auto rounded-full p-1 bg-gradient-to-br from-[#0F766E] via-[#C98A1E] to-[#0F213E] shadow-sm shrink-0`}
      aria-label={name}
    >
      <div className="w-full h-full rounded-full bg-gradient-to-br from-[#0F213E] to-[#114A47] flex items-center justify-center border border-[#F8F5EC]/20">
        <GraduationCap className={`${iconDims} text-[#FBBF24]`} strokeWidth={1.8} />
      </div>
    </div>
  );
}

export function TrialBookingModal({
  teacher,
  onClose,
}: {
  teacher: Teacher | null;
  onClose: () => void;
}) {
  const { lang } = useApp();
  const [parentName, setParentName] = useState('');
  const [parentPhone, setParentPhone] = useState('');
  const [studentName, setStudentName] = useState('');
  const [studentAge, setStudentAge] = useState('');
  const [grade, setGrade] = useState('');
  const [term, setTerm] = useState('الفصل الأول');
  const [subject, setSubject] = useState('');
  const [preferredDate, setPreferredDate] = useState('');
  const [preferredTime, setPreferredTime] = useState('');
  const [timezone, setTimezone] = useState(TIMEZONE_OPTIONS[0].value);
  const [validationError, setValidationError] = useState<string | null>(null);

  useEffect(() => {
    if (teacher) {
      setSubject(tField(teacher as unknown as Record<string, unknown>, 'specialty', lang) || '');
      setValidationError(null);
    }
  }, [teacher, lang]);

  if (!teacher) return null;

  const teacherName = tField(teacher as unknown as Record<string, unknown>, 'name', lang);
  const canSubmit = Boolean(parentName.trim() && parentPhone.trim().length >= 8 && studentName.trim());

  const whatsappText = [
    `السلام عليكم إدارة أكاديمية نور وبيان، أرغب في حجز حصة تجريبية مجانية:`,
    `• المعلم المطلوب: ${teacherName}`,
    `• اسم ولي الأمر: ${parentName.trim() || 'غير محدد'}`,
    `• واتساب ولي الأمر: ${parentPhone.trim() || 'غير محدد'}`,
    `• اسم الطالب: ${studentName.trim() || 'غير محدد'}${studentAge ? ` (العمر: ${studentAge} سنة)` : ''}`,
    grade ? `• الصف الدراسي: ${grade}` : null,
    term ? `• الفصل الدراسي: ${term}` : null,
    subject ? `• المادة الدراسية: ${subject}` : null,
    preferredDate || preferredTime
      ? `• الموعد المفضل: ${preferredDate || 'مرن'} ${preferredTime ? `الساعة ${preferredTime}` : ''} (${timezone})`
      : `• المنطقة الزمنية: ${timezone}`,
  ]
    .filter(Boolean)
    .join('\n');

  const whatsappUrl = `https://wa.me/201080937383?text=${encodeURIComponent(whatsappText)}`;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="trial-booking-title"
    >
      <Card className="w-full max-w-xl p-6 sm:p-7 space-y-5 relative my-auto">
        <div className="flex items-start justify-between gap-3 border-b border-[#E5DEC9] dark:border-[#233C63] pb-4">
          <div className="space-y-1">
            <div className="text-xs font-bold text-[#0F766E] dark:text-[#2DD4BF]">
              {lang === 'ar' ? 'طلب حصة تجريبية مجانية' : 'Free Trial Lesson Request'}
            </div>
            <h2 id="trial-booking-title" className="text-xl font-extrabold text-[#0F213E] dark:text-[#F8F5EC]">
              {lang === 'ar' ? `مع أ. ${teacherName}` : `With ${teacherName}`}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={lang === 'ar' ? 'إغلاق' : 'Close'}
            className="p-2 rounded-xl border border-[#E5DEC9] dark:border-[#233C63] text-slate-500 hover:text-[#0F213E] dark:hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-sm">
          <div className="space-y-1">
            <label className="text-xs font-bold">{lang === 'ar' ? 'اسم ولي الأمر *' : 'Parent Name *'}</label>
            <input
              value={parentName}
              onChange={(e) => {
                setParentName(e.target.value);
                setValidationError(null);
              }}
              placeholder={lang === 'ar' ? 'اسم ولي الأمر' : 'Parent name'}
              className="w-full rounded-xl border border-[#D6CDB4] dark:border-[#294A7D] bg-[#FAF8F3] dark:bg-[#091529] px-3.5 py-2 text-sm"
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs font-bold">{lang === 'ar' ? 'رقم واتساب ولي الأمر *' : 'Parent WhatsApp *'}</label>
            <PhoneInputWithCode
              value={parentPhone}
              onChange={(next) => {
                setParentPhone(next);
                setValidationError(null);
              }}
              placeholder={lang === 'ar' ? 'رقم الواتساب' : 'WhatsApp number'}
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs font-bold">{lang === 'ar' ? 'اسم الطالب *' : 'Student Name *'}</label>
            <input
              value={studentName}
              onChange={(e) => {
                setStudentName(e.target.value);
                setValidationError(null);
              }}
              placeholder={lang === 'ar' ? 'اسم الطالب' : 'Student name'}
              className="w-full rounded-xl border border-[#D6CDB4] dark:border-[#294A7D] bg-[#FAF8F3] dark:bg-[#091529] px-3.5 py-2 text-sm"
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs font-bold">{lang === 'ar' ? 'العمر' : 'Age'}</label>
            <input
              type="number"
              min={4}
              max={60}
              value={studentAge}
              onChange={(e) => setStudentAge(e.target.value)}
              placeholder={lang === 'ar' ? 'العمر بالسنين' : 'Age in years'}
              className="w-full rounded-xl border border-[#D6CDB4] dark:border-[#294A7D] bg-[#FAF8F3] dark:bg-[#091529] px-3.5 py-2 text-sm tabular-nums"
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs font-bold">{lang === 'ar' ? 'الصف الدراسي' : 'Grade'}</label>
            <input
              value={grade}
              onChange={(e) => setGrade(e.target.value)}
              placeholder={lang === 'ar' ? 'مثال: رابع ابتدائي' : 'e.g. Grade 4'}
              className="w-full rounded-xl border border-[#D6CDB4] dark:border-[#294A7D] bg-[#FAF8F3] dark:bg-[#091529] px-3.5 py-2 text-sm"
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs font-bold">{lang === 'ar' ? 'الفصل الدراسي' : 'Term'}</label>
            <input
              value={term}
              onChange={(e) => setTerm(e.target.value)}
              placeholder={lang === 'ar' ? 'الفصل الأول / الثاني' : 'Term 1 / Term 2'}
              className="w-full rounded-xl border border-[#D6CDB4] dark:border-[#294A7D] bg-[#FAF8F3] dark:bg-[#091529] px-3.5 py-2 text-sm"
            />
          </div>

          <div className="space-y-1 sm:col-span-2">
            <label className="text-xs font-bold">{lang === 'ar' ? 'المادة الدراسية' : 'Subject'}</label>
            <input
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder={lang === 'ar' ? 'المادة المطلوبة' : 'Requested subject'}
              className="w-full rounded-xl border border-[#D6CDB4] dark:border-[#294A7D] bg-[#FAF8F3] dark:bg-[#091529] px-3.5 py-2 text-sm"
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs font-bold flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-[#0F766E]" />
              <span>{lang === 'ar' ? 'التاريخ المفضل' : 'Preferred Date'}</span>
            </label>
            <input
              type="date"
              dir="ltr"
              value={preferredDate}
              onChange={(e) => setPreferredDate(e.target.value)}
              className="w-full rounded-xl border border-[#D6CDB4] dark:border-[#294A7D] bg-[#FAF8F3] dark:bg-[#091529] px-3.5 py-2 text-sm font-mono-tabular"
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs font-bold flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-[#C98A1E]" />
              <span>{lang === 'ar' ? 'الوقت المفضل' : 'Preferred Time'}</span>
            </label>
            <input
              type="time"
              dir="ltr"
              value={preferredTime}
              onChange={(e) => setPreferredTime(e.target.value)}
              className="w-full rounded-xl border border-[#D6CDB4] dark:border-[#294A7D] bg-[#FAF8F3] dark:bg-[#091529] px-3.5 py-2 text-sm font-mono-tabular"
            />
          </div>

          <div className="space-y-1 sm:col-span-2">
            <label className="text-xs font-bold">{lang === 'ar' ? 'المنطقة الزمنية' : 'Timezone'}</label>
            <select
              value={timezone}
              onChange={(e) => setTimezone(e.target.value)}
              className="w-full rounded-xl border border-[#D6CDB4] dark:border-[#294A7D] bg-[#FAF8F3] dark:bg-[#091529] px-3.5 py-2.5 text-sm"
            >
              {TIMEZONE_OPTIONS.map((tz) => (
                <option key={tz.value} value={tz.value}>
                  {lang === 'ar' ? tz.label_ar : tz.label_en}
                </option>
              ))}
            </select>
          </div>
        </div>

        {validationError && (
          <p className="text-xs font-bold text-red-600 dark:text-red-400">{validationError}</p>
        )}

        <div className="pt-1">
          {canSubmit ? (
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={onClose}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#0F766E] hover:bg-[#0B5A54] text-white px-5 py-3 text-sm font-bold transition-colors whitespace-nowrap"
            >
              <MessageCircle className="w-4 h-4" />
              <span>{lang === 'ar' ? 'تأكيد الحجز والإرسال عبر واتساب' : 'Confirm & Send via WhatsApp'}</span>
            </a>
          ) : (
            <button
              type="button"
              onClick={() =>
                setValidationError(
                  lang === 'ar'
                    ? 'يرجى كتابة اسم ولي الأمر ورقم الواتساب واسم الطالب أولاً.'
                    : 'Please fill in parent name, WhatsApp number, and student name first.'
                )
              }
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#0F766E] hover:bg-[#0B5A54] text-white px-5 py-3 text-sm font-bold transition-colors cursor-pointer whitespace-nowrap"
            >
              <MessageCircle className="w-4 h-4" />
              <span>{lang === 'ar' ? 'تأكيد الحجز والإرسال عبر واتساب' : 'Confirm & Send via WhatsApp'}</span>
            </button>
          )}
        </div>
      </Card>
    </div>
  );
}
