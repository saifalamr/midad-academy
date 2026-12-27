'use client';
import {AcademicControls,AvailabilityText,AttemptHistory} from './AcademicControls';
import { DeadlineEditor, type TimingEdit, type Timing } from '@/components/DeadlineEditor';
import { useAdminLabels } from '@/components/admin/admin-labels';
import { localizeTeacher, teacherText } from '@/components/teacher/teacher-localization';
import { useStudentLanguage } from '@/components/student-stitch/localization';
import { enrollmentError } from '@/lib/enrollment-errors';
import { useLanguage } from '@/components/shared/LanguageProvider';
import { studentText } from '@/components/student-stitch/localization';
import Image from 'next/image';
import { PopupNotice } from '@/components/FeedbackProvider';
import AudioAnswer, { AudioPlayback } from './AudioAnswer';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useAuth } from './AuthProvider';
import {
  homeworkApi,
  answerLabel,
  type HomeworkData,
  type HomeworkQuestion,
  type HomeworkAnswer,
  type Submission,
} from '@/lib/homework';
import './homework.css';
import MatchingAnswer from './MatchingAnswer';
const kind = {
  MCQ: 'اختيارات',
  TRUE_FALSE: 'صح أو خطأ',
  MATCHING: 'توصيل',
  ORDERING: 'ترتيب الكلمات',
  AUDIO: 'تسجيل صوتي',
};
export default function HomeworkWorkspace({ sessionId }: { sessionId: string }) {
  const { english: en, dir } = useLanguage();
  const { user } = useAuth();
  const [data, setData] = useState<HomeworkData | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError('');
    setData(null);
    homeworkApi('/' + sessionId, { signal: controller.signal })
      .then((result) => {
        if (!controller.signal.aborted) setData(result);
      })
      .catch((e) => {
        if (!controller.signal.aborted) setError(e.message);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [sessionId, retry]);
  return (
    <main className="homework-page" dir={dir}>
      <Link
        href={
          user?.role === 'ADMIN'
            ? `/admin/sessions/${sessionId}/details`
            : user?.role === 'TEACHER'
              ? '/teacher/homework'
              : '/student/homework'
        }
        className="btn btn-outline btn-sm"
      >
        {studentText('العودة', en)}
      </Link>
      <header>
        <span className="tag">{studentText('واجب الحصة', en)}</span>
        <h1>{data?.session.title ?? studentText('واجب الحصة', en)}</h1>
        <p><bdi dir="auto">{data?.session.course.title}</bdi></p>
      </header>
      {loading && <p role="status">{en ? 'Loading homework…' : 'جارٍ تحميل الواجب…'}</p>}
      {error && (
        <PopupNotice className="homework-error" role="alert">
          {enrollmentError(error, en)}
          <button className="btn btn-outline btn-sm" onClick={() => setRetry((v) => v + 1)}>
            {studentText('إعادة المحاولة', en)}
          </button>
        </PopupNotice>
      )}
      {data &&
        (user?.role === 'ADMIN' ? (
          <HomeworkEditor key={sessionId + ':' + retry} data={data} sessionId={sessionId} />
        ) : user?.role === 'STUDENT' ? (
          <HomeworkSolver
            key={sessionId + ':' + retry}
            data={data}
            sessionId={sessionId}
            userId={user.id}
          />
        ) : user?.role === 'TEACHER' ? localizeTeacher(
          <>
            <h2>
              {data.homework?.title ? <bdi dir="auto">{data.homework.title}</bdi> :
                (en ? 'No homework for this class' : 'لا يوجد واجب لهذه الحصة')}
            </h2>
            {data.homework&&<AcademicControls kind="work" id={sessionId}/>}
            <p>
              الدرجات المقترحة محسوبة تلقائيًا. راجع الإجابات ثم اعتمد النتيجة لولي الأمر والطالب.
            </p>
            {!data.submissions?.length && <p>لم يسلم الطلاب واجباتهم بعد.</p>}
            {data.homework &&
              data.submissions?.map((submission) => (
                <GradeEditor
                  key={submission.id}
                  initial={submission}
                  multiple={data.submissions!.filter(s=>s.studentId===submission.studentId).length>1}
                  questions={data.homework!.questions}
                />
              ))}
          </>, en
        ) : null)}
    </main>
  );
}
function HomeworkEditor({ data, sessionId }: { data: HomeworkData; sessionId: string }) {
  const { errorText, ui, language, number } = useAdminLabels();
  const [title, setTitle] = useState(data.homework?.title ?? 'واجب ' + data.session.title);
  const [timing,setTiming]=useState<TimingEdit>({});
  const [originalTiming,setOriginalTiming]=useState<Timing|null>(data.homework ?? null);
  const [questions, setQuestions] = useState<HomeworkQuestion[]>(data.homework?.questions ?? []);
  const [matchingText, setMatchingText] = useState<Record<string, string>>({});
  const [version, setVersion] = useState(data.homework?.version ?? 0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [dirty, setDirty] = useState(false);
  const readOnly = data.session.status !== 'SCHEDULED';
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);
  const change = (id: string, values: Partial<HomeworkQuestion>) => {
    setQuestions((qs) => qs.map((q) => (q.id === id ? { ...q, ...values } : q)));
    setDirty(true);
    setMessage('');
  };
  async function save() {
    if (busy) return;
    setBusy(true);
    setError('');
    setMessage('');
    try {
      const result = await homeworkApi('/' + sessionId, {
        method: 'PUT',
        body: JSON.stringify({
          title,
          ...timing,
          questions,
          version,
        }),
      });
      setOriginalTiming(result);setTiming({});setVersion(result.version);
      setQuestions(result.questions);
      setMatchingText({});
      setDirty(false);
      setMessage('حُفظ الواجب. يفتح للطلاب بعد انتهاء الحصة.');
    } catch (e) {
      setError(e instanceof Error ? e.message : ui('تعذر الحفظ؛ بياناتك باقية'));
    } finally {
      setBusy(false);
    }
  }
  return (
    <section aria-label={ui("إعداد واجب الحصة")}>
      <p>
        {readOnly
          ? ui('الحصة بدأت؛ الواجب محفوظ للعرض فقط.')
          : ui('جهز الواجب قبل بداية الحصة. كل سؤال له درجة، والواجب يُسلم مرة واحدة.')}
      </p>
      {error && (
        <PopupNotice className="homework-error" role="alert">
          {errorText(error)}
        </PopupNotice>
      )}
      {message && (
        <p role="status" className="homework-success">
          {ui(message)}
        </p>
      )}
      <fieldset disabled={readOnly || busy} className="homework-fields">
        <label className="field">
          {ui("عنوان الواجب")}
          <input dir="auto"
            className="input"
            value={title}
            maxLength={200}
            onChange={(e) => {
              setTitle(e.target.value);
              setDirty(true);
              setMessage('');
            }}
          />
        </label>
        <DeadlineEditor original={originalTiming} edit={timing} change={(edit)=>{setTiming(edit);setDirty(true)}}/>
        {questions.map((q, index) => (
          <article
            key={q.id}
            className="card pad homework-question"
            aria-label={`${ui("سؤال")} ${index + 1}`}
          >
            <h2>{ui("السؤال")} {number(index + 1)}</h2>
            <div className="homework-row">
              <label className="field">
                {ui("نوع السؤال")}
                <select
                  className="input"
                  value={q.type}
                  onChange={(e) =>
                    change(q.id, {
                      type: e.target.value as HomeworkQuestion['type'],
                      correctAnswer:
                        e.target.value === 'TRUE_FALSE' ? 'true' : (q.options?.[0] ?? ''),
                      pairs: q.pairs ?? [
                        { left: '', right: '' },
                        { left: '', right: '' },
                      ],
                    })
                  }
                >
                  {Object.entries(kind).map(([key, label]) => (
                    <option key={key} value={key}>
                      {ui(label)}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field">
                {ui("الدرجة")}
                <input
                  className="input"
                  type="number"
                  min={1}
                  max={100}
                  value={q.points}
                  onChange={(e) => change(q.id, { points: Number(e.target.value) })}
                />
              </label>
            </div>
            <label className="field">
              {ui("نص السؤال")}
              <textarea dir="auto"
                className="input"
                rows={2}
                value={q.text}
                maxLength={2000}
                onChange={(e) => change(q.id, { text: e.target.value })}
              />
            </label>
            {(q.type === 'MCQ' || q.type === 'ORDERING') && (
              <label className="field">
                {ui("الخيارات — كل خيار بسطر")}
                <textarea dir="auto"
                  className="input"
                  rows={4}
                  value={q.options?.join('\n') ?? ''}
                  onChange={(e) => change(q.id, { options: e.target.value.split('\n') })}
                />
              </label>
            )}
            {q.type === 'MCQ' &&
              q.options?.filter(Boolean).map((option) => (
                <label key={option} className="field">
                  {ui("صورة «")}{option}{ui("» (اختيارية)")}
                  <select
                    className="input"
                    value={q.optionImages?.[option] ?? ''}
                    onChange={(e) =>
                      change(q.id, {
                        optionImages: {
                          ...q.optionImages,
                          [option]: e.target.value || undefined,
                        } as Record<string, string>,
                      })
                    }
                  >
                    <option value="">{ui("نص فقط")}</option>
                    {data.session.materials?.map((material) => (
                      <option key={material.contentUrl} value={material.contentUrl}>
                        {material.title}
                      </option>
                    ))}
                  </select>
                </label>
              ))}
            {q.type === 'ORDERING' ? (
              <label className="field">
                {ui("الترتيب الصحيح — كل كلمة بسطر")}
                <textarea dir="auto"
                  className="input"
                  rows={4}
                  value={q.correctOrder?.join('\n') ?? ''}
                  onChange={(e) => change(q.id, { correctOrder: e.target.value.split('\n') })}
                />
              </label>
            ) : q.type === 'AUDIO' ? (
              <label className="field">
                {ui("الحد الأقصى للتسجيل بالثواني")}
                <input
                  className="input"
                  type="number"
                  min={10}
                  max={120}
                  value={q.maxSeconds ?? 60}
                  onChange={(e) => change(q.id, { maxSeconds: Number(e.target.value) })}
                />
                <small>{ui("التسجيل يصححه المعلم يدويًا بعد الاستماع.")}</small>
              </label>
            ) : q.type === 'MATCHING' ? (
              <div>
                <label className="field">
                  {ui("الأزواج الصحيحة — كل زوج بسطر، مثل: أ = أسد")}
                  <textarea dir="auto"
                    className="input"
                    rows={4}
                    value={
                      matchingText[q.id] ??
                      q.pairs?.map((p) => `${p.left} = ${p.right}`).join('\n') ??
                      ''
                    }
                    onChange={(e) => {
                      setMatchingText((old) => ({ ...old, [q.id]: e.target.value }));
                      change(q.id, {
                        pairs: e.target.value.split('\n').map((line, index) => {
                          const at = line.indexOf('=');
                          const left = (at < 0 ? line : line.slice(0, at)).trim();
                          const right = (at < 0 ? '' : line.slice(at + 1)).trim();
                          return {
                            left,
                            right,
                            ...(q.pairs?.[index]?.right === right && q.pairs[index].rightImageUrl
                              ? { rightImageUrl: q.pairs[index].rightImageUrl }
                              : {}),
                          };
                        }),
                      });
                    }}
                  />
                  <small>
                    {ui("من زوجين إلى ٨ أزواج، بدون تكرار. يمكن ربط المقابل بصورة من مواد هذه الحصة.")}
                  </small>
                </label>
                {q.pairs?.map(
                  (pair, index) =>
                    pair.right && (
                      <label className="field" key={index}>
                        {ui("صورة «")}{pair.right}{ui("» (اختيارية)")}
                        <select
                          className="input"
                          value={pair.rightImageUrl ?? ''}
                          onChange={(e) =>
                            change(q.id, {
                              pairs: q.pairs!.map((item, i) =>
                                i === index
                                  ? { ...item, rightImageUrl: e.target.value || undefined }
                                  : item
                              ),
                            })
                          }
                        >
                          <option value="">{ui("نص فقط")}</option>
                          {data.session.materials?.map((material) => (
                            <option key={material.contentUrl} value={material.contentUrl}>
                              {material.title}
                            </option>
                          ))}
                        </select>
                        {pair.rightImageUrl && (
                          // Images are selected from this lesson's admin-assigned materials.
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            className="matching-preview"
                            src={pair.rightImageUrl}
                            alt={`${ui("معاينة صورة")} ${pair.right}`}
                          />
                        )}
                      </label>
                    )
                )}
              </div>
            ) : (
              <label className="field">
                {ui("الإجابة الصحيحة")}
                <select
                  className="input"
                  value={q.correctAnswer ?? ''}
                  onChange={(e) => change(q.id, { correctAnswer: e.target.value })}
                >
                  <option value="" disabled>
                    {ui("اختر الإجابة")}
                  </option>
                  {(q.type === 'TRUE_FALSE' ? ['true', 'false'] : (q.options ?? []))
                    .filter(Boolean)
                    .map((v, i) => (
                      <option key={i} value={v.trim()}>
                        {answerLabel(v.trim(), language === 'en')}
                      </option>
                    ))}
                </select>
              </label>
            )}
            {!readOnly && (
              <button
                className="btn btn-outline btn-sm"
                onClick={() => {
                  setQuestions((qs) => qs.filter((item) => item.id !== q.id));
                  setDirty(true);
                  setMessage('');
                }}
              >
                {ui("حذف السؤال")} {number(index + 1)}
              </button>
            )}
          </article>
        ))}
        {!readOnly && (
          <div className="homework-actions">
            <button
              className="btn btn-outline"
              disabled={questions.length >= 30}
              onClick={() => {
                setQuestions((qs) => [
                  ...qs,
                  {
                    id: crypto.randomUUID(),
                    text: '',
                    type: 'MCQ',
                    points: 1,
                    options: ['', ''],
                    correctAnswer: '',
                  },
                ]);
                setDirty(true);
                setMessage('');
              }}
            >
              {ui("إضافة سؤال")}
            </button>
            <button
              className="btn btn-gold"
              disabled={!dirty || !questions.length}
              onClick={() => void save()}
            >
              {busy ? ui('جارٍ الحفظ…') : ui('حفظ الواجب')}
            </button>
          </div>
        )}
        {dirty && <p>{ui("تعديلاتك لم تُحفظ بعد.")}</p>}
      </fieldset>
    </section>
  );
}
function HomeworkSolver({
  data,
  sessionId,
  userId,
}: {
  data: HomeworkData;
  sessionId: string;
  userId: string;
}) {
  const { english: en } = useLanguage();
  const hw = data.homework!;
  const [history,setHistory]=useState(data.history);
  const attemptNo=history.length+1;
  const storageKey = `midad.homework:${userId}:${sessionId}:${hw.version}`+(attemptNo>1?':'+attemptNo:'');
  const [answers, setAnswers] = useState<Record<string, HomeworkAnswer>>(
    data.submission?.answers ?? {}
  );
  const [submission, setSubmission] = useState(data.submission ?? null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [restored, setRestored] = useState(false);
  const [audioBusy, setAudioBusy] = useState<Record<string, boolean>>({});
  useEffect(() => {
    if (!data.submission) {
      try {
        const raw = JSON.parse(localStorage.getItem(storageKey) ?? 'null');
        if (raw && typeof raw === 'object' && !Array.isArray(raw)) setAnswers(raw);
      } catch {
        /* invalid local draft */
      }
    }
    setRestored(true);
  }, [storageKey, data.submission]);
  useEffect(() => {
    if (!restored || submission) return;
    try {
      localStorage.setItem(storageKey, JSON.stringify(answers));
    } catch {
      /* memory state still works */
    }
  }, [answers, restored, submission, storageKey]);
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy || Object.values(audioBusy).some(Boolean)) return;
    setBusy(true);
    setError('');
    try {
      const result = await homeworkApi('/' + sessionId + '/submit', {
        method: 'POST',
        body: JSON.stringify({ version: hw.version, answers,attemptNo }),
      });
      setSubmission(result);setHistory([...history,result]);
      try {
        localStorage.removeItem(storageKey);
      } catch {}
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : en
            ? 'Could not submit. Your answers are saved. Try again'
            : 'تعذر التسليم. إجاباتك باقية؛ أعد المحاولة'
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <section aria-label={en ? 'Do class homework' : 'حل واجب الحصة'}>
      <h2>{hw.title}</h2>
      <AvailabilityText timing={data.timing} count={history.length}/>
      <AttemptHistory history={history}/>
      {submission&&!data.timing.closed&&attemptNo<=data.timing.allowedThrough&&<button className="btn btn-outline" onClick={()=>{setAnswers({});setSubmission(null)}}>{en?'Start authorized retake':'بدء الإعادة المصرح بها'}</button>}
      {!submission && (
        <p>
          {en
            ? 'Your answers are automatically saved on this device. Review them before submitting. You cannot change them afterwards.'
            : 'إجاباتك تحفظ تلقائيًا على هذا الجهاز. راجعها قبل التسليم؛ لا يمكن تغييرها بعد التسليم.'}
        </p>
      )}
      {submission && (
        <div role="status" className="homework-success">
          {submission.publishedAt
            ? `${en ? 'Teacher-approved result:' : 'اعتمد المعلم نتيجتك:'} ${Object.values(submission.grades ?? {}).reduce((a, b) => a + b, 0)} / ${hw.questions.reduce((sum, q) => sum + q.points, 0)}`
            : en
              ? 'Homework submitted. Awaiting teacher review.'
              : 'تم تسليم الواجب. بانتظار مراجعة المعلم.'}
        </div>
      )}
      {submission?.publishedAt && submission.feedback && (
        <p className="card pad">
          {en ? 'Teacher feedback:' : 'ملاحظة المعلم:'} {submission.feedback}
        </p>
      )}
      {error && (
        <PopupNotice role="alert" className="homework-error">
          {enrollmentError(error, en)}
        </PopupNotice>
      )}
      <form onSubmit={submit}>
        <fieldset disabled={busy || !restored} className="homework-fields">
          {hw.questions.map((q, index) => (
            <fieldset key={q.id} className="card pad homework-question">
              <legend>
                {index + 1}. {q.text}{' '}
                <small>
                  ({q.points} {en ? 'points)' : 'درجات)'}
                </small>
              </legend>
              {q.type === 'AUDIO' ? (
                <AudioAnswer
                  sessionId={sessionId}
                  questionId={q.id}
                  maxSeconds={q.maxSeconds ?? 60}
                  audioId={
                    typeof answers[q.id] === 'string' ? (answers[q.id] as string) : undefined
                  }
                  disabled={!!submission}
                  onUploaded={(id) => setAnswers((old) => ({ ...old, [q.id]: id }))}
                  onBusy={(value) =>
                    setAudioBusy((old) => (old[q.id] === value ? old : { ...old, [q.id]: value }))
                  }
                />
              ) : q.type === 'ORDERING' ? (
                <div className="homework-ordering">
                  <div>
                    {(Array.isArray(answers[q.id]) ? (answers[q.id] as string[]) : []).map(
                      (word, i) => (
                        <button
                          type="button"
                          key={word}
                          disabled={!!submission}
                          onClick={() =>
                            setAnswers((old) => ({
                              ...old,
                              [q.id]: (old[q.id] as string[]).filter((_, at) => at !== i),
                            }))
                          }
                        >
                          {word} ×
                        </button>
                      )
                    )}
                  </div>
                  <div>
                    {q
                      .options!.filter(
                        (word) =>
                          !(
                            Array.isArray(answers[q.id]) ? (answers[q.id] as string[]) : []
                          ).includes(word)
                      )
                      .map((word) => (
                        <button
                          type="button"
                          key={word}
                          disabled={!!submission}
                          onClick={() =>
                            setAnswers((old) => ({
                              ...old,
                              [q.id]: [
                                ...(Array.isArray(old[q.id]) ? (old[q.id] as string[]) : []),
                                word,
                              ],
                            }))
                          }
                        >
                          {word}
                        </button>
                      ))}
                  </div>
                </div>
              ) : q.type === 'MATCHING' ? (
                <MatchingAnswer
                  left={q.left!}
                  options={q.options!}
                  images={q.optionImages}
                  value={Array.isArray(answers[q.id]) ? (answers[q.id] as string[]) : []}
                  disabled={!!submission}
                  onChange={(value) => setAnswers((old) => ({ ...old, [q.id]: value }))}
                />
              ) : (
                q.options!.map((v) => (
                  <label key={v} className="homework-choice">
                    <input
                      type="radio"
                      disabled={!!submission}
                      required
                      name={q.id}
                      value={v}
                      checked={answers[q.id] === v}
                      onChange={() => setAnswers((old) => ({ ...old, [q.id]: v }))}
                    />
                    <span>
                      {q.optionImages?.[v] && (
                        <Image
                          width={96}
                          height={72}
                          unoptimized
                          loading="eager"
                          src={q.optionImages[v]}
                          alt={v}
                          className="matching-preview"
                        />
                      )}
                      {answerLabel(v, en)}
                    </span>
                  </label>
                ))
              )}
              {submission?.publishedAt && (
                <p>
                  {en ? 'Your score:' : 'درجتك:'} {submission.grades?.[q.id]} / {q.points}
                </p>
              )}
            </fieldset>
          ))}
          {!submission && (
            <button
              className="btn btn-gold"
              type="submit"
              disabled={data.timing.closed||Object.values(audioBusy).some(Boolean)}
            >
              {busy
                ? en
                  ? 'Submitting homework…'
                  : 'جارٍ تسليم الواجب…'
                : studentText('تسليم الواجب', en)}
            </button>
          )}
        </fieldset>
      </form>
    </section>
  );
}
function GradeEditor({
  multiple,
  initial,
  questions,
}: {
  multiple:boolean;
  initial: Submission;
  questions: HomeworkQuestion[];
}) {
  const english = useStudentLanguage();
  const [submission, setSubmission] = useState(initial);
  const [grades, setGrades] = useState(initial.grades ?? {});
  const [feedback, setFeedback] = useState(initial.feedback ?? '');
  const [reviewedAudio, setReviewedAudio] = useState(initial.reviewedAudio ?? []);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  async function save(publish: boolean) {
    if (busy) return;
    if (
      publish &&
      !window.confirm(teacherText('اعتماد النتيجة وإظهارها للطالب وولي الأمر؟ بعد الاعتماد لا يمكن تعديلها.', english))
    )
      return;
    setBusy(true);
    setError('');
    setMessage('');
    try {
      const saved = await homeworkApi('/submissions/' + submission.id + '/grade', {
        method: 'PUT',
        body: JSON.stringify({
          version: submission.version,revisionReason:publish&&multiple?window.prompt(english?"Revision reason if the accepted result changes":"سبب التعديل عند تغيير النتيجة المعتمدة")||undefined:undefined,
          grades,
          feedback,
          publish,
          reviewedAudio,
        }),
      });
      setSubmission(saved);
      setMessage(publish ? 'اعتمدت النتيجة وأصبحت ظاهرة للأسرة' : 'حُفظت مسودة التصحيح');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'تعذر الحفظ');
    } finally {
      setBusy(false);
    }
  }
  return localizeTeacher(
    <article className="card pad homework-question" aria-label={`${teacherText('تصحيح', english)} ${initial.studentName}`}>
      <h2><bdi dir="auto">{initial.studentName}</bdi></h2>
      <p>{english?'Attempt':'المحاولة'} {initial.attemptNo} {initial.late===null?'':initial.late?(english?'Late':'متأخر'):(english?'On time':'في الموعد')}</p>
      <p>
        {submission.publishedAt ? 'نتيجة معتمدة' : 'بانتظار الاعتماد'} ·{' '}
        {new Date(initial.submittedAt).toLocaleString(english ? 'en' : 'ar')}
      </p>
      {error && (
        <PopupNotice role="alert" className="homework-error">
          {error}
        </PopupNotice>
      )}
      {message && (
        <p role="status" className="homework-success">
          {message}
        </p>
      )}
      <fieldset disabled={busy} className="homework-fields">
        {questions.map((q) => (
          <div className="homework-grade" key={q.id}>
            <b><bdi dir="auto">{q.text}</bdi></b>
            {q.type === 'AUDIO' ? (
              <>
                <AudioPlayback audioId={initial.answers[q.id] as string} />
                <label>
                  <input
                    type="checkbox"
                    disabled={!!submission.publishedAt}
                    checked={reviewedAudio.includes(q.id)}
                    onChange={(e) =>
                      setReviewedAudio((ids) =>
                        e.target.checked ? [...ids, q.id] : ids.filter((id) => id !== q.id)
                      )
                    }
                  />{' '}
                  استمعت للتسجيل وراجعت درجته
                </label>
              </>
            ) : (
              <p>إجابة الطالب: {answerLabel(initial.answers[q.id], english)}</p>
            )}
            <p>
              الإجابة الصحيحة:{' '}
              {q.type === 'AUDIO'
                ? 'تصحيح يدوي بعد الاستماع'
                : q.type === 'MATCHING'
                  ? q.pairs!.map((p) => `${p.left} ← ${p.right}`).join(' · ')
                  : answerLabel(q.correctAnswer!, english)}
            </p>
            <label className="field">
              الدرجة — <bdi dir="auto">{q.text}</bdi>
              <input
                className="input"
                type="number"
                min={0}
                max={q.points}
                disabled={!!submission.publishedAt}
                value={grades[q.id] ?? 0}
                onChange={(e) => setGrades((g) => ({ ...g, [q.id]: Number(e.target.value) }))}
              />
              <small>من {q.points}</small>
            </label>
          </div>
        ))}
        <label className="field">
          ملاحظة للطالب وولي الأمر
          <textarea
            className="input"
            rows={3}
            maxLength={3000}
            disabled={!!submission.publishedAt}
            value={feedback}
            onChange={(e) => setFeedback(e.target.value)}
          />
        </label>
        {!submission.publishedAt && (
          <div className="homework-actions">
            <button className="btn btn-outline" onClick={() => void save(false)}>
              حفظ مسودة التصحيح
            </button>
            <button className="btn btn-gold" onClick={() => void save(true)}>
              اعتماد النتيجة
            </button>
          </div>
        )}
      </fieldset>
    </article>,
    english
  );
}
