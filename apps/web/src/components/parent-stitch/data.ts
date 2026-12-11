import { useEffect, useState } from 'react';
import { academyApi } from '@/lib/academy-workflow';

export type ParentChild = {
  id: string; name: string; avatarUrl: string | null; age: number; level: string;
  totalPoints: number; coins: number; coursePoints: number;
  lessonsCompleted: number; totalLessons: number;
  materialProgress: { courseId: string; total: number; completed: number }[];
  recentSessions: { id: string; courseId: string; title: string; scheduledAt: string; attended: boolean }[];
  courses: { id: string; title: string; teacherName: string; teacherAvatarUrl: string | null; upcomingSessions: { id: string; title: string; scheduledAt: string; status: string }[] }[];
  reports: { id: string; sessionTitle: string; publishedAt: string; teacherName: string; note?: string | null }[];
  homework: { sessionId: string; title: string; dueAt: string | null; submittedAt: string | null; gradedAt: string | null; feedback: string | null }[];
  pet: { name: string; stage: number; definition: { imageUrl: string } } | null;
  achievements: { id: string; earnedAt: string; badge: { name: string; iconUrl: string } }[];
};
export type ParentChildProfile = { id: string; age: number; dateOfBirth: string | null; homeLanguage: string | null; learningPreferences: string[]; level: string; user: { name: string; username: string | null; avatarUrl: string | null }; availableAvatars: { id: string; name: string; imageUrl: string | null }[] };
export function useParentOverview() {
  const [children, setChildren] = useState<ParentChild[] | null>(null);
  const [error, setError] = useState('');
  useEffect(() => { let live = true; void academyApi<{ children: ParentChild[] }>('/parent/overview').then((value) => { if (live) setChildren(value.children); }).catch((reason) => { if (live) setError(reason instanceof Error ? reason.message : String(reason)); }); return () => { live = false; }; }, []);
  return { children, error };
}
export function progress(child: ParentChild) {
  const totals = child.materialProgress.reduce((value, row) => ({ total: value.total + row.total, completed: value.completed + row.completed }), { total: 0, completed: 0 });
  return totals.total ? Math.round(100 * totals.completed / totals.total) : null;
}
export function attendance(child: ParentChild) { return child.totalLessons ? Math.round(100 * child.lessonsCompleted / child.totalLessons) : null; }
export function homeworkRate(child: ParentChild) { return child.homework.length ? Math.round(100 * child.homework.filter((item) => item.submittedAt).length / child.homework.length) : null; }
export function classDate(value: string, english: boolean) {
  const date = new Date(value);
  const today = new Date();
  const day = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const target = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const offset = Math.round((target.getTime() - day.getTime()) / 86_400_000);
  const time = new Intl.DateTimeFormat(english ? 'en' : 'ar', { timeStyle: 'short' }).format(date);
  if (offset === 0) return `${english ? 'Today' : 'اليوم'} ${time}`;
  if (offset === 1) return `${english ? 'Tomorrow' : 'غدًا'} ${time}`;
  return new Intl.DateTimeFormat(english ? 'en' : 'ar', { dateStyle: 'medium', timeStyle: 'short' }).format(date);
}
export const defaultAvatar = '/stitch/student_avatar_zaid.png';
