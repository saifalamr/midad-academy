'use client';
import { useEffect, useState } from 'react';
import { API_URL } from '@/lib/config';

export type StudentContent = { id: string; title: string; description: string; order: number; type: 'VIDEO' | 'PDF' | 'IMAGE' | 'EXERCISE'; duration: number; completed: boolean; unlocked: boolean; contentUrl?: string | null; quiz?: { id: string; title: string } | null };
export type StudentCourse = { id: string; title: string; description: string; level?: string; format?: string; coverImageUrl?: string | null; teacherName: string; teacherAvatarUrl?: string | null; contents: StudentContent[]; completed: number; total: number; next: StudentContent | null };
export type StudentOverview = {
  student: { id: string; level: string; totalPoints: number; uiLanguage?: 'ar' | 'en'; uiTheme?: 'light' | 'dark'; autoSpeak?: boolean; user: { name: string; avatarUrl: string | null } };
  courses: StudentCourse[];
  rewards: { lifetimeXp: number; coins: number; coursePoints: number };
  notifications: { id: string; title: string; body: string; href: string | null; readAt: string | null; createdAt: string }[];
  unreadCount: number;
  achievements: { id: string; badge: { name: string; description: string; iconUrl: string } }[];
  achievementCount?: number;
  upcoming: { id: string; courseId: string; title: string; scheduledAt: string; status: string; course: { title: string }; teacher: { user: { name: string } } }[];
};
export function studentFetch(path: string, options: RequestInit = {}) {
  const token = typeof window === 'undefined' ? null : localStorage.getItem('token') ?? sessionStorage.getItem('token');
  return fetch(`${API_URL}/api/student-experience${path}`, { ...options, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}), ...options.headers } });
}
export function useStudentOverview() {
  const [data, setData] = useState<StudentOverview | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const reload = () => {
    setLoading(true);
    studentFetch('/overview').then(async res => { const body = await res.json(); if (!res.ok) throw new Error(body.error || 'تعذر تحميل البيانات');
      const student = body.data.student as StudentOverview['student'];
      if (student.uiLanguage) localStorage.setItem('midad-auth-language', student.uiLanguage);
      if (student.uiTheme) { localStorage.setItem('midad-home-theme', student.uiTheme); document.documentElement.dataset.midadTheme = student.uiTheme; }
      if (student.autoSpeak !== undefined) localStorage.setItem('midad-student-auto-speak', String(student.autoSpeak));
      if (student.uiLanguage) window.dispatchEvent(new Event('midad-student-preferences'));
      setData(body.data); setError(''); }).catch(err => setError(err.message)).finally(() => setLoading(false));
  };
  useEffect(() => { reload(); }, []);
  return { data, error, loading, reload };
}
