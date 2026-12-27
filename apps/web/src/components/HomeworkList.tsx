'use client';
import {AttemptHistory,type PublishedAttempt,type Availability} from './AcademicControls';
import {deadlineLabel} from './DeadlineEditor';
import { teacherText } from '@/components/teacher/teacher-localization';
import { enrollmentError } from '@/lib/enrollment-errors';
import { useLanguage } from '@/components/shared/LanguageProvider';
import { studentText } from '@/components/student-stitch/localization';
import { PopupNotice } from '@/components/FeedbackProvider';
import { AudioPlayback } from './AudioAnswer';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useAuth } from './AuthProvider';
import { homeworkApi } from '@/lib/homework';
import './homework.css';
import WritingHomework from './WritingHomework';
type Item = Availability & {
  history:PublishedAttempt[];
  id: string;
  title: string;
  sessionTitle: string;
  courseTitle: string;
  status?: string;
  studentName?: string;
  submittedAt?: string;
  publishedAt?: string | null;
  grades?: Record<string, number>;
  feedback?: string;
  maxPoints?: number;
  audioAnswers?: string[];
  pending?: number;
  submissions?: number;
};
export default function HomeworkList() {
  const { english: en, dir } = useLanguage();
  const { user } = useAuth();
  const [items, setItems] = useState<Item[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError('');
    homeworkApi('', { signal: controller.signal })
      .then((data) => {
        if (!controller.signal.aborted) setItems(data);
      })
      .catch((e) => {
        if (!controller.signal.aborted) setError(e.message);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [retry]);
  return (
    <main className="homework-page" dir={dir}>
      <header>
        <span className="tag">{en ? 'Learning progress' : 'متابعة التعلم'}</span>
        <h1>
          {user?.role === 'TEACHER'
            ? teacherText('تصحيح واجبات الحصص', en)
            : user?.role === 'PARENT'
              ? en
                ? 'My children’s homework'
                : 'واجبات أبنائي'
              : studentText('واجباتي', en)}
        </h1>
        <p>
          {user?.role === 'PARENT'
            ? en
              ? 'Submissions and teacher-approved results for each child.'
              : 'التسليم والنتائج المعتمدة من المعلم، لكل ابن على حدة.'
            : en
              ? 'Homework from completed classes. Results appear after teacher approval.'
              : 'واجبات الحصص المنتهية. تظهر النتيجة بعد اعتماد المعلم.'}
        </p>
      </header>
      {loading && <p role="status">{studentText('جارٍ تحميل الواجبات…', en)}</p>}
      {error && (
        <PopupNotice role="alert" className="homework-error">
          {enrollmentError(error, en)}
          <button className="btn btn-outline btn-sm" onClick={() => setRetry((n) => n + 1)}>
            {studentText('إعادة المحاولة', en)}
          </button>
        </PopupNotice>
      )}
      {!loading && !error && !items.length && (
        <section className="card pad">
          <p>
            {user?.role === 'PARENT'
              ? en
                ? 'No class homework available for your children yet.'
                : 'لا توجد واجبات حصص متاحة للأبناء بعد.'
              : en
                ? 'No class homework available yet.'
                : 'لا توجد واجبات حصص متاحة بعد.'}
          </p>
        </section>
      )}
      <div className="homework-grid">
        {items.map((item) => (
          <article className="card pad" key={item.id}>
            <span className="tag">{item.studentName ?? item.courseTitle}</span>
            <h2><bdi dir="auto">{item.title}</bdi></h2>
            <p>
              <bdi dir="auto">{item.sessionTitle}</bdi> · <bdi dir="auto">{item.courseTitle}</bdi>
            </p>
            {user?.role === 'PARENT' ? (
              <>
                <p>
                  {item.publishedAt
                    ? `${en ? 'Score:' : 'الدرجة:'} ${Object.values(item.grades ?? {}).reduce((sum, v) => sum + v, 0)} / ${item.maxPoints}`
                    : item.status === 'NOT_SUBMITTED'
                      ? en
                        ? 'Homework not submitted yet'
                        : 'لم يسلم الواجب بعد'
                      : en
                        ? 'Submitted · Awaiting teacher review'
                        : 'تم التسليم · بانتظار مراجعة المعلم'}
                </p>
                <p>{item.extended&&(en?'Extended · ':'تم التمديد · ')}{deadlineLabel(item,en)}</p>
                <AttemptHistory history={item.history}/>
                {item.publishedAt &&
                  item.audioAnswers?.map((id) => <AudioPlayback key={id} audioId={id} />)}
                {item.publishedAt && item.feedback && (
                  <p className="homework-feedback"><bdi dir="auto">{item.feedback}</bdi></p>
                )}
              </>
            ) : (
              <>
                <p>
                  {user?.role === 'TEACHER'
                    ? `${item.submissions} ${teacherText('تسليم ·', en)} ${item.pending} ${teacherText('بانتظار الاعتماد', en)}`
                    : (
                        {
                          NOT_SUBMITTED: en ? 'Not submitted yet' : 'لم تسلم بعد',
                          PENDING: en
                            ? 'Submitted · Awaiting teacher'
                            : 'تم التسليم · بانتظار المعلم',
                          GRADED: en ? 'Approved result' : 'نتيجة معتمدة',
                        } as Record<string, string>
                      )[item.status ?? '']}
                </p>
                <Link
                  className="btn btn-gold"
                  href={`/${user?.role === 'TEACHER' ? 'teacher' : 'student'}/homework/${item.id}`}
                >
                  {user?.role === 'TEACHER'
                    ? teacherText('مراجعة وتسليم الدرجات', en)
                    : item.status === 'NOT_SUBMITTED'
                      ? en
                        ? 'Do homework'
                        : 'حل الواجب'
                      : en
                        ? 'View homework and result'
                        : 'عرض الواجب والنتيجة'}
                </Link>
              </>
            )}
          </article>
        ))}
      </div>
      <p>
        {en ? 'Showing the latest 100 classes or submissions.' : 'تُعرض أحدث ١٠٠ حصة أو تسليم.'}
      </p>
      <WritingHomework />
    </main>
  );
}
