'use client';
import { enrollmentError } from '@/lib/enrollment-errors';
import { useLanguage } from '@/components/shared/LanguageProvider';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { academyApi as api } from '@/lib/academy-workflow';
import { writingVerdict, type writingVerdicts } from '@/lib/writing';
import './writing.css';
import { useAuth } from './AuthProvider';
type Item = {
  id: string;
  title: string;
  word: string;
  courseTitle: string;
  studentName: string | null;
  submitted: string | null;
  verdict: keyof typeof writingVerdicts | null;
};
export default function WritingHomework() {
  const { english: en } = useLanguage();
  const { user } = useAuth();
  const [items, setItems] = useState<Item[]>([]),
    [error, setError] = useState(''),
    [revision, setRevision] = useState(0),
    [loading, setLoading] = useState(true);
  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    api<Item[]>('/writing/homework')
      .then((d) => {
        if (active) setItems(d);
      })
      .catch((e) => {
        if (active) setError(e.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [revision]);
  return (
    <section className="writing-homework" aria-label={en ? 'Writing homework' : 'واجبات الكتابة'}>
      <h2>{en ? 'Writing homework' : 'واجبات الكتابة'}</h2>
      {loading ? (
        <p role="status">{en ? 'Loading writing exercises…' : 'جارٍ تحميل تمارين الكتابة…'}</p>
      ) : error ? (
        <p role="alert">
          {enrollmentError(error, en)}{' '}
          <button className="btn btn-outline" onClick={() => setRevision((v) => v + 1)}>
            {en ? 'Reload writing exercises' : 'إعادة تحميل الكتابة'}
          </button>
        </p>
      ) : !items.length ? (
        <p>{en ? 'No writing homework available yet.' : 'لا توجد واجبات كتابة متاحة بعد.'}</p>
      ) : (
        items.map((t, i) => (
          <article key={t.id + ':' + i} className="card pad">
            <h3>{t.title}</h3>
            <p>
              {t.courseTitle}
              {t.studentName ? ' · ' + t.studentName : ''}
            </p>
            <p>
              {t.verdict
                ? writingVerdict(t.verdict, en)
                : t.studentName
                  ? en
                    ? 'Awaiting student attempt'
                    : 'بانتظار محاولة الطالب'
                  : en
                    ? 'Review student attempts'
                    : 'مراجعة محاولات الطلاب'}
            </p>
            <Link
              className="btn btn-outline"
              href={(user?.role === 'STUDENT' ? '/student/handwriting/' : '/writing/') + t.id}
            >
              {en ? 'Open writing homework' : 'فتح واجب الكتابة'}
            </Link>
          </article>
        ))
      )}
    </section>
  );
}
