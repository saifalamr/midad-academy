'use client';
import {AcademicControls} from '../AcademicControls';
import { deadlineLabel, DeadlineEditor, type TimingEdit, type Timing } from '@/components/DeadlineEditor';
import { teacherError, teacherText, localizeTeacher } from '@/components/teacher/teacher-localization';
import { answerLabel } from '@/lib/homework';
import { levelLabel, formatNumber } from '../shared/locale';
import { GameHomeworkReport } from '../game-city/GameHomework';
import Image from 'next/image';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AudioPlayback } from '@/components/AudioAnswer';
import { Shell, icon, request, useData } from './TeacherBatchA';
import { useStudentLanguage } from '@/components/student-stitch/localization';

type Material = {
  id: string;
  contentId?: string;
  title: string;
  description: string;
  type: string;
  category?: string | null;
  contentUrl: string;
};
type Game = {
  id: string;
  title: string;
  description: string;
  imageUrl: string | null;
  difficulty: string | null;
  type: string;
  world: { title: string };
};
type Question = {
  id: string;
  text: string;
  type: 'MCQ' | 'TRUE_FALSE' | 'MATCHING' | 'ORDERING' | 'AUDIO';
  points: number;
  options?: string[];
  correctAnswer?: string;
  correctOrder?: string[];
  pairs?: { left: string; right: string }[];
  maxSeconds?: number;
};
type Submission = {
  attemptNo:number;late:boolean|null;accepted:boolean;
  id: string;
  studentId: string;
  studentName?: string;
  answers: Record<string, string | string[]>;
  grades: Record<string, number>;
  feedback: string;
  reviewedAudio: string[];
  version: number;
  publishedAt: string | null;
  submittedAt: string;
};
type Homework = {
  title: string;
  instructions: string;
  dueAt: string | null;
  questions: Question[];
  version: number;
  publishedAt: string | null;
  submissions?: Submission[];
};
type Session = {
  id: string;
  courseId: string;
  teacherId: string;
  title: string;
  description?: string | null;
  scheduledAt: string;
  status: string;
  materialsVersion: number;
  individualStudentId: string | null;
  individualStudent?: { user: { name: string } } | null;
  course: {
    title: string;
    level?: string;
    timeZone: string;
    enrollments: { studentId: string; student: { user: { name: string } } }[];
  };
  materials: Material[];
  teacherGames: {
    id: string;
    mode: string;
    game: { title: string };
    student?: { user: { name: string } } | null;
  }[];
  homework: Homework | null;
};
const root = '/api/teacher/batch-b';
const main =
  'flex-1 max-w-[1240px] w-full mx-auto px-page-margin lg:px-gutter-xl pt-gutter-lg pb-28 lg:pb-section-sm flex flex-col gap-gutter-lg';
const card =
  'bg-light-surface-container-lowest dark:bg-dark-surface-container rounded-2xl p-gutter-lg border border-light-outline-variant/40 flex flex-col gap-gutter-md';
const navy =
  'inline-flex items-center justify-center min-h-11 px-gutter-md rounded-full bg-primary-navy text-light-on-primary font-label text-label-sm';
const soft =
  'inline-flex items-center justify-center min-h-11 px-gutter-md rounded-full bg-soft-blue text-primary-navy font-label text-label-sm';
const gold =
  'inline-flex items-center justify-center gap-gutter-xs min-h-12 px-gutter-xl rounded-full bg-primary-gold text-deep-navy font-label text-label-lg shadow-[0_3px_0_#C9810B]';
const input =
  'min-h-12 px-gutter-md rounded-md bg-light-surface dark:bg-dark-surface-container border border-light-outline-variant text-body-md';
const textarea =
  'p-gutter-md rounded-md bg-light-surface dark:bg-dark-surface-container border border-light-outline-variant text-body-md';
function Notice({ error, message }: { error?: string; message?: string }) {
  const english = useStudentLanguage();
  return error ? (
    <p role="alert" className="text-light-error">
      {teacherError(error, english)}
    </p>
  ) : message ? (
    <p role="status" className="text-light-success">
      {teacherText(message, english)}
    </p>
  ) : null;
}
function Intro({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md">
      <div>
        <h1 className="font-headline text-headline-lg-mobile lg:text-headline-lg text-primary-navy">
          {title}
        </h1>
        <p className="font-body text-body-md text-light-on-surface-variant">{description}</p>
      </div>
      {children}
    </div>
  );
}
function sessionTime(session: Session, english: boolean) {
  const zone = session.course.timeZone;
  const date = new Date(session.scheduledAt);
  const day = date.toLocaleDateString('en-CA', { timeZone: zone });
  const today = new Date().toLocaleDateString('en-CA', { timeZone: zone });
  const locale = english ? 'en' : 'ar';
  const time = date.toLocaleTimeString(locale, {timeZone:zone, timeStyle:'short'});
  const label = day === today ? teacherText('اليوم', english) : date.toLocaleDateString(locale,{timeZone:zone, dateStyle:'medium'});
  const kind = teacherText(session.individualStudentId ? 'فردية' : 'جماعية', english);
  return teacherText('الحصة القادمة •', english) + ' ' + label + ' ' + time + ' (' + kind + ')';
}
function loading(error: string, busy: boolean) {
  return <TeacherLoading busy={busy} error={error} />;
}
function TeacherLoading({ busy, error }: { busy: boolean; error: string }) {
  const english = useStudentLanguage();
  return busy ? <p role="status">{english ? 'Loading data…' : 'جارٍ تحميل البيانات…'}</p> : error ? <Notice error={error} /> : null;
}
export function TeacherSessionPicker({ kind, courseId }: { kind: 'library' | 'games'; courseId?: string | null }) {
  const {
    data,
    error,
    loading: busy,
  } = useData<{
    sessions: { id: string; courseId: string; title: string; status: string; course: { title: string } }[];
  }>('/api/teacher/experience');
  return (
    <Shell active="content">
      <main className={main}>
        <Intro
          title="اختر الحصة"
          description="اختر حصة مسندة إليك لإعداد المواد والأنشطة المعتمدة."
        />
        {loading(error, busy)}
        <section className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md">
          {data?.sessions
            .filter((row) => row.status === 'SCHEDULED' && (!courseId || row.courseId === courseId))
            .map((row) => (
              <Link key={row.id} href={`/teacher/${kind}?sessionId=${row.id}`} className={card}>
                <h2 className="font-title text-title-md text-primary-navy"><bdi dir="auto">{row.title}</bdi></h2>
                <p><bdi dir="auto">{row.course.title}</bdi></p>
              </Link>
            ))}
        </section>
        {!busy && data && !error && !data.sessions.some((row) => row.status === 'SCHEDULED' && (!courseId || row.courseId === courseId)) && (
          <p>لا توجد حصص قادمة لإعدادها.</p>
        )}
      </main>
    </Shell>
  );
}
export function LessonPreparation({ sessionId }: { sessionId: string }) {
  const english = useStudentLanguage();
  const { data, error, loading: busy } = useData<Session>(`${root}/sessions/${sessionId}/prepare`);
  const router = useRouter();
  const [startError, setStartError] = useState('');
  const [starting, setStarting] = useState(false);
  async function start() {
    if (!data || starting) return;
    setStarting(true);
    setStartError('');
    try {
      if (data.status !== 'LIVE')
        await request(`/api/sessions/${sessionId}/start`, { method: 'PATCH' });
      router.push(`/classroom/${data.courseId}`);
    } catch (e) {
      setStartError((e as Error).message);
      setStarting(false);
    }
  }
  return (
    <Shell
      active="schedule"
      contextual={{
        title: `${teacherText('تحضير الدرس:', english)} ${data?.title ?? ''}`,
        naturalTitle: true,
        back: '/teacher/calendar',
        backLabel: 'العودة',
        action: (
          <div className="flex items-center gap-gutter-sm">
            <Link href={`/teacher/sessions/${sessionId}/materials`} className={soft}>
              حفظ التحضير
            </Link>
            <button
              type="button"
              disabled={starting || (data?.status !== 'SCHEDULED' && data?.status !== 'LIVE')}
              onClick={() => void start()}
              className="min-h-11 px-gutter-lg rounded-full bg-primary-gold text-deep-navy font-label text-label-sm shadow-[0_3px_0_#C9810B]"
            >
              بدء الفصل الدراسي
            </button>
          </div>
        ),
      }}
    >
      <main className="flex-1 max-w-[1240px] w-full mx-auto px-page-margin lg:px-gutter-xl py-gutter-lg grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-start">
        {loading(error || startError, busy)}
        {data && (
          <>
            <section className="lg:col-span-7 flex flex-col gap-gutter-md">
              <div className="bg-warm-cream rounded-2xl p-gutter-lg border border-primary-gold/30 flex flex-col gap-gutter-xs">
                <span className="font-label text-label-sm text-light-secondary">
                  {sessionTime(data, english)}
                </span>
                <h2 className="font-title text-title-lg text-primary-navy">
                  {data.individualStudent?.user.name
                    ? `${data.individualStudent.user.name} — `
                    : ''}
                  <bdi dir="auto">{data.title}</bdi>
                </h2>
                <p className="font-body text-body-md text-light-on-surface-variant">
                  <bdi dir="auto">{data.description || data.course.title}</bdi>
                </p>
              </div>
              <div className={card}>
                <div className="flex items-center justify-between gap-gutter-xs">
                  <h2 className="font-title text-title-md text-primary-navy">
                    المواد التعليمية المختارة
                  </h2>
                  <Link
                    className="inline-flex items-center justify-center min-h-10 px-gutter-md rounded-full bg-soft-blue text-primary-navy font-label text-label-sm"
                    href={`/teacher/library?sessionId=${sessionId}`}
                  >
                    + إضافة من المكتبة
                  </Link>
                </div>
                <div className="flex flex-col gap-gutter-xs">
                  {data.materials.length ? (
                    data.materials.map((item) => (
                      <div
                        key={item.id}
                        className="p-gutter-md rounded-xl bg-soft-canvas flex items-center justify-between"
                      >
                        <span className="font-title text-title-md text-primary-navy">
                          <bdi dir="auto">{item.title}</bdi>
                        </span>
                        <span
                          className={`px-gutter-sm py-0.5 rounded-full font-label text-label-sm ${item.type === 'VIDEO' ? 'bg-soft-blue text-primary-navy' : 'bg-pastel-mint text-on-pastel-mint'}`}
                        >
                          {item.type === 'IMAGE'
                            ? 'عرض تفاعلي'
                            : item.type === 'VIDEO'
                              ? 'ملف صوتي'
                              : 'ورقة عمل'}
                        </span>
                      </div>
                    ))
                  ) : (
                    <p>لم تُضف مواد للحصة بعد.</p>
                  )}
                </div>
              </div>
            </section>
            <aside className="lg:col-span-5 flex flex-col gap-gutter-md">
              <div className={`${card} gap-gutter-sm`}>
                <div className="flex items-center justify-between">
                  <h2 className="font-title text-title-md text-primary-navy">
                    ألعاب تعليمية للحصة
                  </h2>
                  <Link
                    href={`/teacher/games?sessionId=${sessionId}`}
                    className="font-label text-label-sm text-primary-navy"
                  >
                    اختيار لعبة
                  </Link>
                </div>
                {data.teacherGames.length ? (
                  data.teacherGames.map((row) => (
                    <div
                      key={row.id}
                      className="p-gutter-md rounded-xl bg-pastel-butter text-on-pastel-butter flex items-center justify-between"
                    >
                      <div>
                        <p className="font-title text-title-md"><bdi dir="auto">{row.game.title}</bdi></p>
                        <span className="font-label text-label-sm">
                          {row.mode === 'CLASSROOM' ? 'نشاط الفصل' : 'واجب منزلي'}
                          {row.student ? ` • ${row.student.user.name}` : ''}
                        </span>
                      </div>
                      {icon('sports_esports')}
                    </div>
                  ))
                ) : (
                  <p>لم تُسند ألعاب لهذه الحصة.</p>
                )}
              </div>
              <div className={`${card} gap-gutter-sm`}>
                <h2 className="font-title text-title-md text-primary-navy">
                  الواجب المقترح بعد الحصة
                </h2>
                <p className="font-body text-body-md text-light-on-surface-variant">
                  {data.homework?.title ?? 'لم يجهز واجب لهذه الحصة بعد.'}
                </p>
                <Link className={navy} href={`/teacher/homework/new?sessionId=${sessionId}`}>
                  تجهيز وإسناد الواجب
                </Link>
              </div>
            </aside>
          </>
        )}
      </main>
    </Shell>
  );
}
export function EducationalContentLibrary({ sessionId }: { sessionId: string }) {
  const english = useStudentLanguage();
  const {
    data,
    error,
    loading: busy,
    setData,
  } = useData<{ session: Session; content: Material[] }>(`${root}/library?sessionId=${sessionId}`);
  const [filter, setFilter] = useState('الكل');
  const [message, setMessage] = useState('');
  const [actionError, setActionError] = useState('');
  const [saving, setSaving] = useState('');
  const categories = ['الكل', 'الحروف والمفردات', 'القراءة', 'الصوتيات', 'أوراق عمل'];
  const categoryIds: Record<string, string> = {
    'الحروف والمفردات': 'LETTERS_VOCABULARY',
    القراءة: 'READING',
    الصوتيات: 'AUDIO',
    'أوراق عمل': 'WORKSHEET',
  };
  const visible =
    data?.content.filter((row) => filter === 'الكل' || row.category === categoryIds[filter]) ?? [];
  async function add(item: Material) {
    if (!data) return;
    setSaving(item.id);
    setActionError('');
    try {
      const ids = [
        ...new Set(
          [...data.session.materials.map((row) => row.contentId), item.id].filter(
            (value): value is string => !!value
          )
        ),
      ];
      const result = await request<Session>(`${root}/sessions/${sessionId}/materials`, {
        method: 'PUT',
        body: JSON.stringify({ version: data.session.materialsVersion, contentIds: ids }),
      });
      setData({
        ...data,
        session: {
          ...data.session,
          materials: result.materials,
          materialsVersion: result.materialsVersion,
        },
      });
      setMessage('أضيفت المادة إلى الدرس');
    } catch (e) {
      setActionError((e as Error).message);
    } finally {
      setSaving('');
    }
  }
  return (
    <Shell active="content">
      <main className={main}>
        <Intro
          title="مكتبة المحتوى التعليمي"
          description="مواد معتمدة من إدارة الأكاديمية: حروف، مفردات، قراءة، صوتيات، وأوراق عمل."
        >
          <div className="flex flex-wrap gap-gutter-xs">
            {categories.map((name) => (
              <button
                key={name}
                type="button"
                className={`min-h-10 px-gutter-md rounded-full font-label text-label-sm ${filter === name ? 'bg-primary-navy text-light-on-primary' : 'bg-soft-blue text-primary-navy'}`}
                onClick={() => setFilter(name)}
              >
                {name}
              </button>
            ))}
          </div>
        </Intro>
        <Notice error={actionError || error} message={message} />
        {loading('', busy)}
        {data && (
          <section className={card} aria-label="مواد الحصة المرتبة">
            <h2 className="font-title text-title-lg text-primary-navy"><bdi dir="auto">{data.session.title}</bdi></h2>
            <ol className="flex flex-col gap-gutter-sm">
              {data.session.materials.map((item) => (
                <li key={item.id} className="flex flex-wrap items-center justify-between gap-gutter-sm">
                  <span><bdi dir="auto">{item.title}</bdi></span>
                  <a href={item.contentUrl} target="_blank" rel="noopener noreferrer" className={soft}>
                    فتح المادة
                  </a>
                </li>
              ))}
            </ol>
          </section>
        )}
        <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-gutter-md items-stretch">
          {visible.map((row) => (
            <article key={row.id} className={`${card} h-full`}>
              <div className="flex items-center justify-between">
                <span className="px-gutter-sm py-0.5 rounded-full bg-pastel-mint text-on-pastel-mint font-label text-label-sm">
                  {row.category === 'LETTERS_VOCABULARY'
                    ? `${teacherText('حروف ومفردات •', english)} ${levelLabel(data?.session.course.level ?? '', english)}`
                    : row.category === 'AUDIO'
                      ? `${teacherText('صوتيات •', english)} ${levelLabel(data?.session.course.level ?? '', english)}`
                      : row.category === 'READING'
                        ? 'قراءة'
                        : row.category === 'WORKSHEET'
                          ? 'أوراق عمل'
                          : 'غير مصنف'}
                </span>
                {icon(row.type === 'VIDEO' ? 'graphic_eq' : 'style')}
              </div>
              <h2 className="font-title text-title-md text-primary-navy"><bdi dir="auto">{row.title}</bdi></h2>
              <p className="font-body text-body-md text-light-on-surface-variant">
                <bdi dir="auto">{row.description}</bdi>
              </p>
              <div className="mt-auto flex gap-gutter-sm">
                <a href={row.contentUrl} target="_blank" rel="noopener noreferrer" className={soft}>
                  {row.type === 'VIDEO' ? 'استماع' : 'معاينة'}
                </a>
                <button
                  type="button"
                  disabled={!!saving || data?.session.status !== 'SCHEDULED'}
                  className={`flex-1 ${navy}`}
                  onClick={() => void add(row)}
                >
                  {data?.session.materials.some((item) => item.contentId === row.id)
                    ? 'مضافة للدرس'
                    : 'إضافة للدرس'}
                </button>
              </div>
            </article>
          ))}
        </section>
        {!busy && data && !error && !visible.length && <p>لا توجد مواد معتمدة في هذا القسم.</p>}
      </main>
    </Shell>
  );
}
const gameTypes: Record<string, [string, string]> = {
  LETTER_RECOGNITION: ['تمييز الحرف والصوت', 'Letter recognition'],
  LISTENING_SOUND: ['الاستماع', 'Listening'],
  WORD_MATCHING: ['مطابقة الكلمات', 'Word matching'],
  SENTENCE_BUILDING: ['ترتيب الجمل', 'Sentence building'],
  VOWEL_MADD: ['الحركات والمدود', 'Vowels and long vowels'],
  LANGUAGE_MAZE:['متاهة اللغة','Language Maze'],INTERACTIVE_STORY:['قصص تفاعلية','Interactive Stories'],TREASURE_HUNT:['البحث عن الكنز','Treasure Hunt'],WORD_RACING:['سباق الكلمات','Word Racing'],
  MEMORY_MATCHING: ['ألعاب الذاكرة', 'Memory matching'],
};

export function EducationalGameLibrary({ sessionId }: { sessionId: string }) {
  const english = useStudentLanguage();
  const {
    data,
    error,
    loading: busy,
    setData,
  } = useData<{ session: Session; games: Game[] }>(`${root}/games?sessionId=${sessionId}`);
  const [studentId, setStudentId] = useState('');
  const [assessment,setAssessment]=useState(false);
  const [timing,setTiming]=useState<TimingEdit>({});
  const [limit,setLimit]=useState(1);
  const [pending, setPending] = useState<{ gameId: string; mode: 'CLASSROOM' | 'HOMEWORK' } | null>(
    null
  );
  const [message, setMessage] = useState('');
  const [actionError, setActionError] = useState('');
  const [saving, setSaving] = useState('');
  async function assign(gameId: string, mode: 'CLASSROOM' | 'HOMEWORK') {
    if (!data) return;
    setSaving(gameId);
    setActionError('');
    try {
      const result = await request<Session>(`${root}/sessions/${sessionId}/games`, {
        method: 'POST',
        body: JSON.stringify({ gameId, mode,...(mode==='HOMEWORK'?{...timing,assessed:assessment,maxAttempts:assessment?limit:1}:{}), studentId: studentId || null }),
      });
      setData({ ...data, session: result });
      setMessage(mode === 'HOMEWORK' ? 'أُسندت اللعبة كواجب' : 'أُسندت اللعبة للحصة');
    } catch (e) {
      setActionError((e as Error).message);
    } finally {
      setSaving('');
    }
  }
  return (
    <Shell active="content">
      <main className={main}>
        <Intro
          title="مكتبة الألعاب التعليمية"
          description="اختر من الألعاب المعتمدة من الأكاديمية لتشغيلها في الفصل أو إسنادها كواجب منزلي."
        />
        <Notice error={actionError || error} message={message} />
        {loading('', busy)}
        <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-gutter-lg items-stretch">
          {data?.games.map((game) => (
            <article
              key={game.id}
              className="bg-light-surface-container-lowest dark:bg-dark-surface-container rounded-2xl overflow-hidden border border-light-outline-variant/40 flex flex-col h-full"
            >
              <Image width={640} height={176} unoptimized loading="eager"
                src={game.imageUrl || '/stitch/game_world_letters.png'}
                alt=""
                className="w-full h-44 object-cover"
              />
              <div className="p-gutter-lg flex flex-col gap-gutter-sm flex-1">
                <div className="flex items-center justify-between">
                  <span className="px-gutter-sm py-0.5 rounded-full bg-pastel-mint text-on-pastel-mint font-label text-label-sm">
                    <bdi dir="auto">{game.world.title}</bdi>
                  </span>
                  <span className="font-label text-label-sm text-light-on-surface-variant">
                    {game.difficulty ? teacherText('صعوبة:', english) + ' ' + game.difficulty : gameTypes[game.type]?.[english ? 1 : 0] ?? game.type}
                  </span>
                </div>
                <h2 className="font-title text-title-md text-primary-navy"><bdi dir="auto">{game.title}</bdi></h2>
                <p className="font-body text-body-md text-light-on-surface-variant">
                  <bdi dir="auto">{game.description}</bdi>
                </p>
                <div className="mt-auto flex flex-wrap gap-gutter-xs pt-gutter-sm">
                  {!['LANGUAGE_MAZE','WORD_RACING','INTERACTIVE_STORY','TREASURE_HUNT'].includes(game.type)&&(<button
                    type="button"
                    disabled={!!saving || data.session.status !== 'SCHEDULED'}
                    className={`flex-1 ${navy}`}
                    onClick={() => setPending({ gameId: game.id, mode: 'CLASSROOM' })}
                  >
                    إضافة للحصة
                  </button>)}
                  <button
                    type="button"
                    disabled={!!saving || data.session.status !== 'SCHEDULED'}
                    className={soft}
                    onClick={() => {setAssessment(false);setTiming({});setLimit(1);setPending({ gameId: game.id, mode: 'HOMEWORK' })}}
                  >
                    إسناد كواجب
                  </button>
                </div>
              </div>
            </article>
          ))}
        </section>
        {!busy && data && !error && !data.games.length && <p>لا توجد ألعاب منشورة ومعتمدة لهذه الدورة بعد.</p>}
        {pending && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label="إسناد اللعبة"
            className="fixed inset-0 z-50 bg-deep-navy/50 flex items-center justify-center p-gutter-lg"
          >
            <div className={`${card} w-full max-w-md max-h-[90dvh] overflow-y-auto`}>
              <h2 className="font-title text-title-lg">إسناد اللعبة</h2>
              {pending.mode==='HOMEWORK'&&<>
                <DeadlineEditor edit={timing} change={setTiming}/>
                <label><input type="checkbox" checked={assessment} onChange={e=>setAssessment(e.target.checked)}/>{english?'Formal assessment':'تقييم أكاديمي'}</label>
                {assessment&&<label>{english?'Attempt limit including first':'الحد شامل المحاولة الأولى'}<input type="number" min={1} className={input} value={limit} onChange={e=>setLimit(Number(e.target.value))}/></label>}
              </>}
              <label className="flex flex-col gap-gutter-xs">
                إسناد إلى
                <select
                  className={input}
                  value={studentId}
                  onChange={(e) => setStudentId(e.target.value)}
                >
                  <option value="">جميع طلاب الحصة</option>
                  {data?.session.course.enrollments.map((row) => (
                    <option dir="auto" key={row.studentId} value={row.studentId}>
                      {row.student.user.name}
                    </option>
                  ))}
                </select>
              </label>
              <div className="flex gap-gutter-xs">
                <button
                  type="button"
                  className={navy}
                  onClick={() => {
                    void assign(pending.gameId, pending.mode);
                    setPending(null);
                  }}
                >
                  تأكيد الإسناد
                </button>
                <button type="button" className={soft} onClick={() => setPending(null)}>
                  إلغاء
                </button>
              </div>
            </div>
          </div>
        )}
      </main>
    </Shell>
  );
}
export function HomeworkManagement() {
  const en=useStudentLanguage();
  const { data, error, loading: busy } = useData<Session[]>(`${root}/homework`);
  const [tab, setTab] = useState('بانتظار التصحيح');
  const rows: { session: Session; submission: Submission | null; homework: Homework }[] = (
    data ?? []
  ).flatMap<{ session: Session; submission: Submission | null; homework: Homework }>((session) =>
    session.homework
      ? session.homework.submissions?.length
        ? session.homework.submissions.map((submission) => ({
            session,
            submission,
            homework: session.homework!,
          }))
        : [{ session, submission: null, homework: session.homework }]
      : []
  );
  function status(row: (typeof rows)[number]) {
    return !row.homework.publishedAt
      ? 'مسودة'
      : row.submission
        ? row.submission.publishedAt
          ? 'منشورة النتائج'
          : 'بانتظار التصحيح'
        : 'مسندة';
  }
  const tabs = ['بانتظار التصحيح', 'مسندة', 'مسودة', 'منشورة النتائج'];
  return (
    <Shell active="content">
      <main className={main}>
        <Intro
          title="إدارة الواجبات"
          description="متابعة التسليمات، تصحيح الأنشطة، ونشر النتائج للطلاب وأولياء الأمور."
        >
          <Link href="/teacher/homework/new" className={gold}>
            {icon('add')} إنشاء واجب جديد
          </Link>
        </Intro>
        <div className="flex flex-wrap gap-gutter-xs">
          {tabs.map((name) => (
            <button
              key={name}
              type="button"
              className={`min-h-10 px-gutter-md rounded-full font-label text-label-sm ${name === tab ? 'bg-primary-navy text-light-on-primary' : 'bg-soft-blue text-primary-navy'}`}
              onClick={() => setTab(name)}
            >
              {name} ({rows.filter((row) => status(row) === name).length})
            </button>
          ))}
        </div>
        {loading(error, busy)}
        <GameHomeworkReport params={{}} />
        <section className="flex flex-col gap-gutter-sm">
          {rows
            .filter((row) => status(row) === tab)
            .map((row) => (
              <article
                key={`${row.session.id}:${row.submission?.id || 'none'}`}
                className={`bg-light-surface-container-lowest rounded-2xl p-gutter-lg ${tab === 'بانتظار التصحيح' ? 'border-2 border-primary-gold/40' : 'border border-light-outline-variant/40'} flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md`}
              >
                <div>
                  <div className="flex items-center gap-gutter-xs">
                    <span className="px-gutter-sm py-0.5 rounded-full bg-light-warning-container text-light-on-warning-container font-label text-label-sm">
                      {status(row)}
                    </span>
                    <span className="font-label text-label-sm text-light-on-surface-variant">
                      <bdi dir="auto">{row.session.course.title}</bdi>
                      {row.submission?.studentName ? ` • ${row.submission.studentName}` : ''}
                    </span>
                  </div>
                  <h2 className="font-title text-title-md text-primary-navy mt-1">
                    <bdi dir="auto">{row.homework.title}</bdi>
                  </h2>
                  <p>{deadlineLabel(row.homework,en)}</p>
                  {row.submission&&<p>{en?'Attempt':'المحاولة'} {row.submission.attemptNo} {row.submission.late===null?'':row.submission.late?(en?'Late':'متأخر'):(en?'On time':'في الموعد')} {row.submission.accepted&&row.submission.publishedAt&&(en?'Accepted':'معتمدة')}</p>}
                  {row.homework.publishedAt&&<AcademicControls kind="work" id={row.session.id}/>}
                </div>
                <Link
                  href={
                    row.submission
                      ? `/teacher/homework/${row.session.id}/grade?submissionId=${row.submission.id}`
                      : `/teacher/homework/new?sessionId=${row.session.id}`
                  }
                  className={tab === 'بانتظار التصحيح' ? navy : soft}
                >
                  {row.submission ? 'تصحيح الواجب' : 'عرض الواجب'}
                </Link>
              </article>
            ))}
        </section>
        {!busy && !rows.some((row) => status(row) === tab) && <p>لا توجد واجبات في هذا القسم.</p>}
      </main>
    </Shell>
  );
}
const questionTypes = [
  ['MCQ', 'اختيار من متعدد'],
  ['MATCHING', 'مطابقة كلمات'],
  ['ORDERING', 'ترتيب جمل'],
  ['AUDIO', 'نشاط صوتي'],
  ['TRUE_FALSE', 'صح أو خطأ'],
] as const;
function makeQuestion(type: Question['type']): Question {
  return {
    id: crypto.randomUUID(),
    type,
    text: '',
    points: 10,
    ...(type === 'MCQ'
      ? { options: ['', ''], correctAnswer: '' }
      : type === 'MATCHING'
        ? {
            pairs: [
              { left: '', right: '' },
              { left: '', right: '' },
            ],
          }
        : type === 'ORDERING'
          ? { options: ['', ''], correctOrder: ['', ''] }
          : type === 'TRUE_FALSE'
            ? { correctAnswer: 'true' }
            : { maxSeconds: 60 }),
  };
}
function QuestionEditor({
  question,
  update,
  remove,
}: {
  question: Question;
  update: (value: Question) => void;
  remove: () => void;
}) {
  const english = useStudentLanguage();
  const change = (patch: Partial<Question>) => update({ ...question, ...patch });
  return localizeTeacher(
    <article className={card}>
      <div className="flex items-center justify-between">
        <label className="font-title text-title-md text-primary-navy">
          نوع السؤال{' '}
          <select
            className={input}
            value={question.type}
            onChange={(e) =>
              update({ ...makeQuestion(e.target.value as Question['type']), id: question.id })
            }
          >
            {questionTypes.map(([type, label]) => (
              <option key={type} value={type}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <button type="button" className={soft} onClick={remove}>
          حذف
        </button>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md">
        <label className="flex flex-col gap-gutter-xs">
          نص السؤال
          <textarea
            className={textarea}
            value={question.text}
            onChange={(e) => change({ text: e.target.value })}
          />
        </label>
        <label className="flex flex-col gap-gutter-xs">
          الدرجة
          <input
            type="number"
            min="1"
            max="100"
            className={input}
            value={question.points}
            onChange={(e) => change({ points: Number(e.target.value) })}
          />
        </label>
      </div>
      {(question.type === 'MCQ' || question.type === 'ORDERING') && (
        <label className="flex flex-col gap-gutter-xs">
          الخيارات — كل خيار بسطر
          <textarea
            className={textarea}
            rows={3}
            value={question.options?.join('\n') ?? ''}
            onChange={(e) => change({ options: e.target.value.split('\n') })}
          />
        </label>
      )}
      {question.type === 'MCQ' && (
        <label className="flex flex-col gap-gutter-xs">
          الإجابة الصحيحة
          <select
            className={input}
            value={question.correctAnswer ?? ''}
            onChange={(e) => change({ correctAnswer: e.target.value })}
          >
            <option value="">اختر</option>
            {question.options?.filter(Boolean).map((option) => (
              <option dir="auto" key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
        </label>
      )}
      {question.type === 'TRUE_FALSE' && (
        <label className="flex flex-col gap-gutter-xs">
          الإجابة الصحيحة
          <select
            className={input}
            value={question.correctAnswer}
            onChange={(e) => change({ correctAnswer: e.target.value })}
          >
            <option value="true">صحيح</option>
            <option value="false">خطأ</option>
          </select>
        </label>
      )}
      {question.type === 'ORDERING' && (
        <label className="flex flex-col gap-gutter-xs">
          الترتيب الصحيح — كل كلمة بسطر
          <textarea
            className={textarea}
            rows={3}
            value={question.correctOrder?.join('\n') ?? ''}
            onChange={(e) => change({ correctOrder: e.target.value.split('\n') })}
          />
        </label>
      )}
      {question.type === 'MATCHING' && (
        <label className="flex flex-col gap-gutter-xs">
          الأزواج الصحيحة — كل زوج بسطر، مثل: أ = أسد
          <textarea
            className={textarea}
            rows={3}
            value={question.pairs?.map((pair) => `${pair.left} = ${pair.right}`).join('\n') ?? ''}
            onChange={(e) =>
              change({
                pairs: e.target.value.split('\n').map((line) => {
                  const [left, ...right] = line.split('=');
                  return { left: left.trim(), right: right.join('=').trim() };
                }),
              })
            }
          />
        </label>
      )}
      {question.type === 'AUDIO' && (
        <label className="flex flex-col gap-gutter-xs">
          الحد الأقصى للتسجيل بالثواني
          <input
            type="number"
            min="10"
            max="120"
            className={input}
            value={question.maxSeconds ?? 60}
            onChange={(e) => change({ maxSeconds: Number(e.target.value) })}
          />
        </label>
      )}
    </article>,
    english
  );
}
export function HomeworkCreation({ initialSessionId }: { initialSessionId?: string }) {
  const router = useRouter();
  const overview = useData<{
    sessions: {
      id: string;
      title: string;
      scheduledAt: string;
      status: string;
      course: { title: string };
    }[];
  }>('/api/teacher/experience');
  const [sessionId, setSessionId] = useState(initialSessionId ?? '');
  const [preview, setPreview] = useState(false);
  const [title, setTitle] = useState('');
  const [instructions, setInstructions] = useState('');
  const [timing,setTiming]=useState<TimingEdit>({});
  const [originalTiming,setOriginalTiming]=useState<Timing|null>(null);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [version, setVersion] = useState(0);
  const [loaded, setLoaded] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const selected =
    sessionId || overview.data?.sessions.find((row) => row.status === 'SCHEDULED')?.id || '';
  useEffect(() => {
    if (!selected) return;
    let current=true;
    setLoaded('');
    setError('');
    void request<Session>(`${root}/sessions/${selected}/prepare`)
      .then((row) => {
        if(!current)return;
        setLoaded(selected);
        setTitle(row.homework?.title ?? '');
        setInstructions(row.homework?.instructions ?? '');
        setTiming({});setOriginalTiming(row.homework ?? null);
        setQuestions(row.homework?.questions ?? []);
        setVersion(row.homework?.version ?? 0);
      })
      .catch((e) => {if(current)setError((e as Error).message)});
    return ()=>{current=false};
  }, [selected]);
  const ready=!!selected&&loaded===selected;
  async function save(publish: boolean) {
    if (!ready || saving) return;
    setSaving(true);
    setError('');
    setMessage('');
    try {
      const result = await request<Homework>(`${root}/sessions/${selected}/homework`, {
        method: 'PUT',
        body: JSON.stringify({
          version,
          title,
          instructions,
          ...timing,
          questions,
          publish,
        }),
      });
      setOriginalTiming(result);setTiming({});setVersion(result.version);
      setMessage(publish ? 'نُشر الواجب وأُسند للطلاب' : 'حُفظت المسودة');
      if (publish) router.push('/teacher/homework');
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSaving(false);
    }
  }
  return (
    <Shell
      active="content"
      contextual={{
        title: 'إنشاء واجب جديد',
        back: '/teacher/homework',
        backLabel: 'إدارة الواجبات',
        width: 960,
        action: (
          <button type="button" className={soft} disabled={!ready} onClick={() => setPreview(true)}>
            معاينة
          </button>
        ),
      }}
    >
      <main className="flex-1 max-w-[960px] w-full mx-auto px-page-margin lg:px-gutter-lg py-gutter-xl flex flex-col gap-gutter-lg">
        <Notice error={error || overview.error} message={message} />
        <section className={card}>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md">
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-lg text-primary-navy">عنوان الواجب</span>
              <input disabled={!ready} className={input} value={title} onChange={(e) => setTitle(e.target.value)} />
            </label>
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-lg text-primary-navy">إسناد إلى</span>
              <select
                className={input}
                disabled={saving} value={selected}
                onChange={(e) => setSessionId(e.target.value)}
              >
                <option value="">اختر الحصة</option>
                {overview.data?.sessions
                  .filter((row) => row.status === 'SCHEDULED')
                  .map((row) => (
                    <option dir="auto" key={row.id} value={row.id}>
                      {row.title} — {row.course.title}
                    </option>
                  ))}
              </select>
            </label>
          </div>
          <label className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-lg text-primary-navy">تعليمات الواجب للطفل</span>
            <textarea
              rows={2}
              className={textarea}
              disabled={!ready} value={instructions}
              onChange={(e) => setInstructions(e.target.value)}
            />
          </label>
          {ready&&<DeadlineEditor original={originalTiming} edit={timing} change={setTiming}/>}
        </section>
        <section inert={!ready} className={card}>
          <h2 className="font-title text-title-md text-primary-navy">مكوّنات الواجب والأنشطة</h2>
          <div className="flex flex-wrap gap-gutter-sm">
            {questionTypes
              .filter(([type]) => type !== 'TRUE_FALSE')
              .map(([type, label]) => (
                <button
                  key={type}
                  type="button"
                  className={type === 'MCQ' ? navy : soft}
                  onClick={() => setQuestions((old) => [...old, makeQuestion(type)])}
                >
                  + {label}
                </button>
              ))}
            <button
              type="button"
              className={soft}
              onClick={() =>
                selected
                  ? router.push(`/teacher/sessions/${selected}/writing?embedded=1`)
                  : setError('اختر الحصة أولًا')
              }
            >
              + تمرين خط يدوي
            </button>
            <button
              type="button"
              onClick={() =>
                selected
                  ? router.push(`/teacher/games?sessionId=${selected}`)
                  : setError('اختر الحصة أولًا')
              }
              className="min-h-11 px-gutter-md rounded-full bg-pastel-butter text-on-pastel-butter font-label text-label-sm inline-flex items-center"
            >
              + لعبة تعليمية
            </button>
          </div>
          {questions.map((question) => (
            <QuestionEditor
              key={question.id}
              question={question}
              update={(value) =>
                setQuestions((old) => old.map((row) => (row.id === value.id ? value : row)))
              }
              remove={() => setQuestions((old) => old.filter((row) => row.id !== question.id))}
            />
          ))}
        </section>
        <div className="flex justify-end gap-gutter-sm">
          <button type="button" disabled={!ready || saving} className={soft} onClick={() => void save(false)}>
            حفظ كمسودة
          </button>
          <button type="button" disabled={!ready || saving} className={gold} onClick={() => void save(true)}>
            نشر وإسناد الواجب
          </button>
        </div>
        {preview && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label="معاينة الواجب"
            className="fixed inset-0 z-50 bg-deep-navy/50 flex items-center justify-center p-gutter-lg"
          >
            <div className={`${card} w-full max-w-xl max-h-[85vh] overflow-y-auto`}>
              <h2 className="font-title text-title-lg">{title || 'معاينة الواجب'}</h2>
              <p>{instructions}</p>
              {questions.map((q, i) => (
                <p key={q.id}>
                  {i + 1}. <bdi dir="auto">{q.text}</bdi>
                </p>
              ))}
              <button type="button" className={soft} onClick={() => setPreview(false)}>
                إغلاق
              </button>
            </div>
          </div>
        )}
      </main>
    </Shell>
  );
}
export function HomeworkGrading({
  sessionId,
  submissionId,
}: {
  sessionId: string;
  submissionId: string;
}) {
  const english = useStudentLanguage();
  const router = useRouter();
  const {
    data,
    error: loadError,
    loading: busy,
  } = useData<{ session: Session; homework: Homework; submissions: Submission[] }>(
    `/api/homework/${sessionId}`
  );
  const submission = data?.submissions.find((row) => row.id === submissionId);
  const [expanded, setExpanded] = useState(false);
  const [grades, setGrades] = useState<Record<string, number> | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [reviewed, setReviewed] = useState<string[] | null>(null);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const effectiveGrades = grades ?? submission?.grades ?? {};
  const effectiveFeedback = feedback ?? submission?.feedback ?? '';
  const effectiveReviewed = reviewed ?? submission?.reviewedAudio ?? [];
  async function save(publish: boolean) {
    if (!submission || !data?.homework) return;
    setSaving(true);
    setError('');
    try {
      await request(`/api/homework/submissions/${submission.id}/grade`, {
        method: 'PUT',
        body: JSON.stringify({
          version: submission.version,
          revisionReason:publish&&data.submissions.some(s=>s.studentId===submission.studentId&&s.accepted&&s.publishedAt)?window.prompt(english?'Revision reason if the accepted result changes':'سبب التعديل عند تغيير النتيجة المعتمدة')||undefined:undefined,
          grades: effectiveGrades,
          feedback: effectiveFeedback,
          publish,
          reviewedAudio: effectiveReviewed,
        }),
      });
      setMessage(publish ? 'نُشرت النتيجة للطالب وولي الأمر' : 'حُفظ التصحيح كمسودة');
      if (publish) router.push('/teacher/homework');
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSaving(false);
    }
  }
  return (
    <Shell
      active="content"
      contextual={{
        title: `${teacherText('تصحيح واجب:', english)} ${submission?.studentName ?? ''}`,
        back: '/teacher/homework',
        backLabel: 'الواجبات',
        width: 1040,
        action: (
          <span className="px-gutter-md py-gutter-xs rounded-full bg-pastel-mint text-on-pastel-mint font-label text-label-sm tabular-nums">
            الأسئلة المقيمة: {Object.keys(effectiveGrades).length} /{' '}
            {data?.homework.questions.length ?? 0}
          </span>
        ),
      }}
    >
      <main className="flex-1 max-w-[1040px] w-full mx-auto px-page-margin lg:px-gutter-lg py-gutter-xl grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-start">
        {loading(loadError, busy)}
        <Notice error={error} message={message} />
        {data && !submission && <p>لم يوجد هذا التسليم ضمن حصصك.</p>}
        {submission && data?.homework && (
          <>
            <section className="lg:col-span-7 flex flex-col gap-gutter-md">
              {data.homework.questions.map((question, index) => (
                <div key={question.id} className={`${card} gap-gutter-sm`}>
                  <div className="flex items-center justify-between">
                    <span className="font-title text-title-md text-primary-navy">
                      السؤال {formatNumber(english ? 'en' : 'ar', index + 1)} — <bdi dir="auto">{question.text}</bdi>
                    </span>
                    <span className="px-gutter-sm py-0.5 rounded-full bg-light-info-container text-light-on-info-container font-label text-label-sm">
                      {effectiveGrades[question.id] === question.points
                        ? 'إجابة صحيحة'
                        : 'يحتاج مراجعة'}
                    </span>
                  </div>
                  {question.type === 'AUDIO' ? (
                    <>
                      <AudioPlayback audioId={submission.answers[question.id] as string} />
                      <label>
                        <input
                          type="checkbox"
                          checked={effectiveReviewed.includes(question.id)}
                          onChange={(e) =>
                            setReviewed(
                              e.target.checked
                                ? [...effectiveReviewed, question.id]
                                : effectiveReviewed.filter((row) => row !== question.id)
                            )
                          }
                        />{' '}
                        استمعت للتسجيل وراجعت درجته
                      </label>
                    </>
                  ) : (
                    <p className="font-body text-body-md text-light-on-surface-variant">
                      إجابة الطالب:{' '}
                      <bdi dir="auto">{Array.isArray(submission.answers[question.id])
                        ? (submission.answers[question.id] as string[]).join(english ? ', ' : '، ')
                        : question.type === 'TRUE_FALSE' ? answerLabel(submission.answers[question.id], english) : submission.answers[question.id]}</bdi>
                      {question.type === 'MCQ' ? ` ${teacherText('— الصحيح:', english)} ${question.correctAnswer ?? ''}` : ''}
                    </p>
                  )}
                  {expanded && (
                    <label className="flex flex-col gap-gutter-xs">
                      درجة السؤال من {question.points}
                      <input
                        type="number"
                        min="0"
                        max={question.points}
                        className={input}
                        value={effectiveGrades[question.id] ?? 0}
                        onChange={(e) =>
                          setGrades({ ...effectiveGrades, [question.id]: Number(e.target.value) })
                        }
                      />
                    </label>
                  )}
                </div>
              ))}
            </section>
            <aside className={`lg:col-span-5 ${card}`}>
              <div className="flex items-center justify-between gap-gutter-xs">
                <h2 className="font-title text-title-lg text-primary-navy">
                  الدرجة النهائية والملاحظات
                </h2>
                <button
                  type="button"
                  className="font-label text-label-sm text-primary-navy"
                  onClick={() => setExpanded(!expanded)}
                >
                  {expanded ? 'إخفاء' : 'تعديل الأسئلة'}
                </button>
              </div>
              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-lg text-primary-navy">الدرجة المعتمدة</span>
                <input
                  type="number"
                  readOnly
                  className={input}
                  value={Object.values(effectiveGrades).reduce((a, b) => a + b, 0)}
                  aria-label="الدرجة النهائية من مجموع درجات الأسئلة"
                />
              </label>
              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-lg text-primary-navy">
                  ملاحظة المعلم للطالب وولي الأمر
                </span>
                <textarea
                  rows={3}
                  className={textarea}
                  value={effectiveFeedback}
                  onChange={(e) => setFeedback(e.target.value)}
                />
              </label>
              <div className="flex flex-col gap-gutter-xs">
                <button
                  type="button"
                  disabled={saving || !!submission.publishedAt}
                  className={`w-full ${gold}`}
                  onClick={() => void save(true)}
                >
                  نشر النتيجة
                </button>
                <button
                  type="button"
                  disabled={saving || !!submission.publishedAt}
                  className={`w-full ${soft}`}
                  onClick={() => void save(false)}
                >
                  حفظ كمسودة
                </button>
              </div>
            </aside>
          </>
        )}
      </main>
    </Shell>
  );
}
