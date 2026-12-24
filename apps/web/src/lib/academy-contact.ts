import { formatDate, type Language } from '@/components/shared/locale';
export const ACADEMY_WHATSAPP = '201039310464';

export type CourseInquiry = {
  title: string;
  month?: string | null;
  monthDisplayName?: string;
  timeZone: string;
  timeZoneDisplayName?: string;
  sessions: { scheduledAt: string; durationMinutes: number }[];
};

export function sessionDate(value: string, timeZone: string, language: Language = 'ar') {
  return formatDate(language, new Date(value), {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone,
  });
}

export function courseInquiryUrl(course: CourseInquiry, language: Language = 'ar') {
  const dates = course.sessions
    .map((s) => sessionDate(s.scheduledAt, course.timeZone, language))
    .join(language === 'en' ? ', ' : '، ');
  const message =
    language === 'en'
      ? `Hello, I’m interested in enrolling my child in “${course.title}”${course.month ? ` for ${course.monthDisplayName || course.month}` : ''}. ${dates ? `Listed times: ${dates} (${course.timeZoneDisplayName || course.timeZone}).` : 'Please let me know the available times.'} Please contact me about enrollment.`
      : `مرحبًا، أنا مهتم بتسجيل ابني في دورة «${course.title}»${course.month ? ` لشهر ${course.monthDisplayName || course.month}` : ''}. ${dates ? `المواعيد المعروضة: ${dates} (بتوقيت ${course.timeZoneDisplayName || course.timeZone}).` : 'أرغب بمعرفة المواعيد المتاحة.'} أرجو التواصل معي لإكمال التسجيل.`;
  return `https://wa.me/${ACADEMY_WHATSAPP}?text=${encodeURIComponent(message)}`;
}

export const academyContactUrl = `https://wa.me/${ACADEMY_WHATSAPP}?text=${encodeURIComponent('مرحبًا، أحتاج مساعدة بخصوص حساب أبنائي وتسجيلهم في الأكاديمية.')}`;
