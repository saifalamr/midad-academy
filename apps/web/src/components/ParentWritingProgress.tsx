'use client';
import { enrollmentError } from '@/lib/enrollment-errors';
import { useLanguage } from '@/components/shared/LanguageProvider';
import { studentText } from '@/components/student-stitch/localization';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { academyApi } from '@/lib/academy-workflow';
import { writingVerdict, type writingVerdicts } from '@/lib/writing';

type WritingProgress = {
  studentId: string;
  taskId: string;
  title: string;
  useAs: 'ACTIVITY' | 'HOMEWORK';
  sessionTitle: string;
  courseTitle: string;
  submittedAt: string;
  verdict: keyof typeof writingVerdicts;
};

export default function ParentWritingProgress({
  studentId,
  studentName,
}: {
  studentId: string;
  studentName: string;
}) {
  const { english: en } = useLanguage();
  const [items, setItems] = useState<WritingProgress[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    setItems([]);
    academyApi<WritingProgress[]>(
      `/writing/parent-progress?studentId=${encodeURIComponent(studentId)}`
    )
      .then((data) => {
        if (active) setItems(data);
      })
      .catch(() => {
        if (active)
          setError(en ? 'Could not load writing practice.' : 'تعذر تحميل تدريبات الكتابة.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [studentId, retry, en]);
  const own = items.filter((item) => item.studentId === studentId);
  return (
    <section
      className="card pad"
      aria-label={`${en ? 'Writing practice for' : 'تدريبات الكتابة للطفل'} ${studentName}`}
    >
      <h2>
        {en ? 'Writing practice ·' : 'تدريبات الكتابة ·'} {studentName}
      </h2>
      <p className="muted">
        {en
          ? 'Your child’s submitted activities and homework from completed classes.'
          : 'محاولات الطفل المسلّمة في الحصص المكتملة، سواء كانت نشاطًا أو واجبًا.'}
      </p>
      {loading ? (
        <p role="status">{en ? 'Loading writing practice…' : 'جارٍ تحميل تدريبات الكتابة…'}</p>
      ) : error ? (
        <p role="alert">
          {enrollmentError(error, en)}{' '}
          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={() => setRetry((value) => value + 1)}
          >
            {studentText('إعادة المحاولة', en)}
          </button>
        </p>
      ) : !own.length ? (
        <p>
          {en
            ? 'No writing practice submitted for completed classes yet.'
            : 'لم يسلّم الطفل تدريب كتابة في حصة مكتملة بعد.'}
        </p>
      ) : (
        <ul className="family-list">
          {own.map((item) => (
            <li key={item.taskId}>
              <div>
                <b>{item.title}</b>
                <span>
                  {item.useAs === 'ACTIVITY'
                    ? en
                      ? 'Class activity'
                      : 'نشاط داخل الحصة'
                    : en
                      ? 'Writing homework'
                      : 'واجب كتابة'}{' '}
                  · {item.sessionTitle} · {item.courseTitle}
                </span>
                <small>
                  {en ? 'Submitted' : 'سُلّم'}{' '}
                  {new Intl.DateTimeFormat(en ? 'en' : 'ar', {
                    dateStyle: 'medium',
                    timeStyle: 'short',
                  }).format(new Date(item.submittedAt))}
                </small>
              </div>
              <span className="family-status">{writingVerdict(item.verdict, en)}</span>
              <Link className="btn btn-outline btn-sm" href={`/writing/${item.taskId}`}>
                {en ? 'View child’s writing' : 'عرض كتابة الطفل'}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
