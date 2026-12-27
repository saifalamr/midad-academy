import type { Pricing } from '@/components/Discount';
import type { Language } from '@/components/shared/locale';
import { API_URL } from './config';
export const statusLabels: Record<string, string> = {
  PENDING: 'قيد مراجعة الإدارة',
  PAYMENT_READY: 'بانتظار الدفع',
  WAITLIST: 'قائمة الانتظار',
  APPROVED: 'التسجيل مؤكد',
  REJECTED: 'لم يعتمد الطلب',
  CANCELLED: 'ملغى',
  OPEN: 'بانتظار الرد',
  RESOLVED: 'تمت المعالجة',
  DECLINED: 'لم يعتمد',
  PAID: 'مدفوع',
  UNPAID: 'لم يسجل دفع',
  REVIEW:'قيد التسوية',
  PROMOTIONAL:'خصم كامل',
  WAIVED: 'مجاني / إعفاء معتمد',
  REFUNDED: 'سُجل استرجاع فعلي',
  ACTIVE: 'مسجل',
  PAUSED: 'متوقف',
  COMPLETED: 'مكتملة',
  SCHEDULED: 'قادمة',
  LIVE: 'مباشرة الآن',
  NOT_STARTED: 'لم يبدأ',
  PRACTICING: 'يتدرّب',
  MASTERED: 'أتقن المهارة',
  ABSENCE: 'إبلاغ غياب',
  MAKEUP: 'طلب تعويض',
  WITHDRAWAL: 'طلب انسحاب',
  REFUND: 'طلب استرجاع',
  SUPPORT: 'طلب مساعدة',
  NEW: 'تسجيل جديد',
  RENEWAL: 'تجديد للشهر القادم',
};
export const englishStatusLabels: Record<string, string> = {
  PENDING: 'Pending',
  PAYMENT_READY: 'Ready for payment',
  WAITLIST: 'Waitlist',
  APPROVED: 'Approved',
  REJECTED: 'Rejected',
  CANCELLED: 'Cancelled',
  OPEN: 'Awaiting reply',
  RESOLVED: 'Resolved',
  DECLINED: 'Declined',
  PAID: 'Paid',
  UNPAID: 'Unpaid',
  REVIEW:'Under review',
  PROMOTIONAL:'Fully discounted',
  WAIVED: 'Waived',
  REFUNDED: 'Refunded',
  ACTIVE: 'Enrolled',
  PAUSED: 'Paused',
  COMPLETED: 'Completed',
  SCHEDULED: 'Scheduled',
  LIVE: 'Live now',
  NOT_STARTED: 'Not started',
  PRACTICING: 'Practicing',
  MASTERED: 'Mastered',
  ABSENCE: 'Report absence',
  MAKEUP: 'Makeup request',
  WITHDRAWAL: 'Withdrawal',
  REFUND: 'Refund',
  SUPPORT: 'Support',
  NEW: 'New enrollment',
  RENEWAL: 'Renewal for next month',
};
export function enrollmentStatus(key: string, english: boolean) {
  const labels = english ? englishStatusLabels : statusLabels;
  return Object.hasOwn(labels, key) ? labels[key] : english ? 'Unknown' : 'غير معروف';
}
export async function academyApi<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
  const token = localStorage.getItem('token') ?? sessionStorage.getItem('token');
  const res = await fetch(`${API_URL}/api${path}`, {
    method,
    cache: 'no-store',
    headers: { Authorization: `Bearer ${token}`, ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}) },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
  const json = await res.json();
  if (!res.ok)
    throw new Error(
      json.issues?.map((x: { message: string }) => x.message).join('، ') ||
        json.error ||
        'تعذر إكمال العملية. حاول مجددًا.'
    );
  return json.data;
}
export function localTime(value: string, language: Language = 'ar') {
  return new Intl.DateTimeFormat(language, { dateStyle: 'medium', timeStyle: 'short' }).format(
    new Date(value)
  );
}
export function courseEnd(month: string | null, language: Language = 'ar') {
  if (!month) return language === 'en' ? 'See course schedule' : 'حسب جدول الدورة';
  const [y, m] = month.split('-').map(Number);
  return new Intl.DateTimeFormat(language, { dateStyle: 'medium', timeZone: 'UTC' }).format(
    new Date(Date.UTC(y, m, 0))
  );
}
export type Child = {
  id: string;
  age: number;
  level: string;
  user: { name: string; username: string | null };
};
export type Course = {
  id: string;
  title: string;
  month: string | null;
  price: number;
  currency: string;
  ageGroup: string;
  timeZone: string;
  availableSeats?: number;
  format?: string;
  onlinePaymentEnabled?: boolean;
  bankTransferEnabled?: boolean;
  bankTransferInstructions?: string;
  teacher?: { user: { name: string } };
  classSessions?: { scheduledAt: string; durationMinutes: number }[];
  enrollments?: { studentId: string; status: string; student: { user: { name: string } } }[];
};
export type ScheduleItem = {
  id: string;
  title: string;
  scheduledAt: string;
  durationMinutes: number;
  status: string;
  changeReason: string | null;
  makeupForId: string | null;
  course: Pick<Course, 'id' | 'title' | 'month' | 'timeZone'>;
};
export type Application = {
  pricing?:Pricing|null;
  couponState?:string|null;
  id: string;
  version: number;
  status: string;
  kind: string;
  preferredTime: string;
  needsAssessment: boolean;
  levelNotes: string;
  response: string;
  quotedAmount: number;
  currency: string;
  paymentStatus: string;
  paymentReference: string;
  bankTransferReference: string;
  bankTransferSubmittedAt: string | null;
  paidAt: string | null;
  course: Course;
  student: { id: string; age: number; user: { name: string; username: string | null } };
  parent: { user: { name: string; email: string } };
};
export type ServiceRequest = {
  id: string;
  version: number;
  createdAt: string;
  updatedAt: string;
  kind: string;
  reason: string;
  response: string;
  status: string;
  student: { user: { name: string } };
  course: { title: string };
  session: { title: string; scheduledAt: string } | null;
};
export type Notice = {
  id: string;
  title: string;
  body: string;
  href: string;
  readAt: string | null;
  createdAt: string;
};
export type Policy = { content: string; published: boolean; version: number };
export type Skills = {
  course: { id: string; title: string };
  students: { id: string; level: string; user: { name: string } }[];
  skills: {
    id: string;
    title: string;
    progress: { studentId: string; status: string; note: string; version: number }[];
  }[];
};
