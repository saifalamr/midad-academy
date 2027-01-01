'use client';
import { PetSupport, PetArtInput } from './PetSupport';
import {ExplorerAssets} from './ExplorerAssets'
import AdminMobileNav from './AdminMobileNav';
import ContentStudio,{type Source} from './ContentStudio'
import StudioPreview,{studio} from './StudioPreview'
import SceneEditor,{emptyBook} from '../game-city/SceneEditor'
import SpatialEditor,{blankBoard} from '../game-city/SpatialEditor'
import type {Board} from '../game-city/SpatialBoard'
import PathEditor from '../game-city/PathEditor';
import AccountMenu from '@/components/shared/AccountMenu';
import LanguageSwitcher from '@/components/shared/LanguageSwitcher';
import { useAdminLabels } from '@/components/admin/admin-labels';
import MidadLogo from '@/components/MidadLogo';
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { API_URL } from '@/lib/config';
import './admin-stitch.css';

import {challengeInstant,challengeWall} from './challengeTime';
import { EconomySupport } from './EconomySupport';
type Row = Record<string, any>;
type Overview = {
  worlds: Row[];
  courses: Row[];
  games: Row[];
  audio: Row[];
  challenges: Row[];
  settings: Row | null;
  rules: Row[];
  items: Row[];
  pets: Row[];
  cards: Row[];
  ranks: Row[];
  cosmetics: Row[];
  badges: Row[];
};
const pages = ['game-city', 'game-builder', 'gamification', 'store', 'pets'];
const titles = [
  'إدارة مدينة الألعاب التعليمية',
  'منشئ محتوى الألعاب التعليمية',
  'إدارة نظام التحفيز والنقاط',
  'إدارة متجر المكافآت',
  'إدارة المرافقين الافتراضيين',
];
const descriptions = [
  'تفعيل العوالم التعليمية، ضبط التحديات اليومية، ومراقبة تفاعل الطلاب.',
  'إعداد قوالب الألعاب التعليمية ونشر الأسئلة والمحتوى المعتمد.',
  'ضبط المكافآت والرتب التعليمية وفق القواعد المعتمدة.',
  'تنظيم العناصر الافتراضية وتسعيرها بعملات مداد.',
  'إدارة المرافقين الافتراضيين ومراحل النمو التعليمية.',
];
const types = [
  'LETTER_RECOGNITION',
  'LISTENING_SOUND',
  'WORD_MATCHING',
  'SENTENCE_BUILDING',
  'VOWEL_MADD',
  'MEMORY_MATCHING','LANGUAGE_MAZE','WORD_RACING','INTERACTIVE_STORY','TREASURE_HUNT',
];
const kinds = [
  'AVATAR',
  'FRAME',
  'TITLE',
  'BACKGROUND',
  'CELEBRATION',
  'PET',
  'PET_ACCESSORY',
  'CARD',
  'NAME_EFFECT',
];
const kindLabels: Record<string, string> = {
  AVATAR: 'الصور الرمزية',
  FRAME: 'إطارات الملف',
  TITLE: 'الألقاب',
  BACKGROUND: 'خلفيات الملف',
  CELEBRATION: 'تأثيرات الاحتفال',
  PET: 'المرافقون',
  PET_ACCESSORY: 'إكسسوارات المرافق',
  CARD: 'البطاقات',
  NAME_EFFECT: 'تأثيرات الاسم',
};
const panel =
  'bg-light-surface-container-lowest dark:bg-dark-surface-container rounded-2xl border border-light-outline-variant/50 dark:border-dark-outline-variant/50';
const gold =
  'min-h-10 px-gutter-md rounded-full bg-primary-gold text-deep-navy font-label text-label-sm inline-flex items-center justify-center';
const outline =
  'min-h-9 px-gutter-sm rounded-lg border border-light-outline-variant text-primary-navy dark:text-dark-on-surface font-label text-label-sm inline-flex items-center justify-center';
const field =
  'min-h-11 w-full rounded-xl border border-light-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container px-gutter-sm font-body text-body-md';
const url = (page: string, id?: string) =>
  `/admin?screen=${page}${id ? `&id=${encodeURIComponent(id)}` : ''}`;
const icon = (v: string) => (
  <span className="material-symbols-outlined" aria-hidden="true">
    {v}
  </span>
);
const value = (f: FormData, name: string) => String(f.get(name) ?? '').trim();
const n = (f: FormData, name: string) => Number(f.get(name) || 0);
const maybe = (f: FormData, name: string) => (value(f, name) ? n(f, name) : null);
const list = (v: string) =>
  v
    .split(/[,،\n]/)
    .map((x) => x.trim())
    .filter(Boolean);
async function api<T>(base: string, path: string, method = 'GET', body?: unknown): Promise<T> {
  const res = await fetch(`${API_URL}${base}${path}`, {
    method,
    cache: 'no-store',
    headers: {
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      Authorization: `Bearer ${localStorage.getItem('token') ?? sessionStorage.getItem('token') ?? ''}`,
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  const json = await res.json();
  if (!res.ok) throw new Error(json.issues?.[0]?.message || json.error || 'تعذر إتمام العملية');
  return json.data as T;
}
function Input({
  name,
  label,
  type = 'text',
  initial,
  required = true,
}: {
  name: string;
  label: string;
  type?: string;
  initial?: string | number | null;
  required?: boolean;
}) {
  return (
    <label className="font-label text-label-sm text-primary-navy dark:text-dark-on-surface flex flex-col gap-1">
      {label}
      <input dir={type === "text" ? "auto" : undefined}
        className={field}
        name={name}
        type={type}
        defaultValue={initial ?? ''}
        required={required}
      />
    </label>
  );
}
function Select({
  name,
  label,
  children,
  initial,
  multiple,
}: {
  name: string;
  label: string;
  children: React.ReactNode;
  initial?: string | string[] | null;
  multiple?: boolean;
}) {
  return (
    <label className="font-label text-label-sm text-primary-navy dark:text-dark-on-surface flex flex-col gap-1">
      {label}
      <select
        className={`${field} ${multiple ? 'min-h-28' : ''}`}
        name={name}
        defaultValue={initial ?? (multiple ? [] : '')}
        multiple={multiple}
      >
        {children}
      </select>
    </label>
  );
}
function Check({ name, label, initial }: { name: string; label: string; initial?: boolean }) {
  return (
    <label className="flex items-center gap-2 font-label text-label-sm">
      <input type="checkbox" name={name} defaultChecked={initial} />
      {label}
    </label>
  );
}
function Empty() {
  const { ui } = useAdminLabels();
  return (
    <div className={`${panel} p-gutter-lg text-center text-light-on-surface-variant`}>
      {ui("لا توجد سجلات بعد.")}
    </div>
  );
}
function QuestionEditor({ type, onAdd,checkpoint }: { checkpoint:boolean;type: string; onAdd: (entry: Row) => void }) {
  const { ui,dir } = useAdminLabels();
  const choices = !['WORD_MATCHING', 'MEMORY_MATCHING', 'SENTENCE_BUILDING'].includes(type);
  const sentence = type === 'SENTENCE_BUILDING';
  const submit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const f = new FormData(event.currentTarget);
    const basic = { id: value(f, 'id'), prompt: value(f, 'prompt'), points: n(f, 'points') };
    const rows = value(f, 'rows')
      .split('\n')
      .map((x) => x.trim())
      .filter(Boolean)
      .map((line) => line.split('|').map((x) => x.trim()));
    let entry: Row;
    if (choices)
      entry = {
        ...basic,
        options: rows.map(([id, label, imageUrl, audioUrl]) => ({
          id,
          label,
          ...(imageUrl ? { imageUrl } : {}),
          ...(audioUrl ? { audioUrl } : {}),
        })),
        answerId: value(f, 'answerId'),
        ...(checkpoint&&(type==='LISTENING_SOUND'||type==='VOWEL_MADD')?{activity:type}:{}),
        ...(value(f, 'promptAudioUrl') ? { promptAudioUrl: value(f, 'promptAudioUrl') } : {}),
      };
    else if (sentence) {
      const tokens = rows.map(([id, text]) => ({ id, text }));
      entry = {
        ...basic,
        imageUrl: value(f, 'imageUrl'),
        tokens,
        correctOrder: list(value(f, 'correctOrder')),
        ...(value(f,'acceptedOrders') ? {acceptedOrders:value(f,'acceptedOrders').split('\n').filter(line=>line.trim()).map(line=>list(line))}:{}),
        ...(value(f, 'promptAudioUrl') ? { audioUrl: value(f, 'promptAudioUrl') } : {}),
      };
    } else if (type === 'WORD_MATCHING')
      entry = {
        ...basic,
        pairs: rows.map(([id, word, imageUrl, audioUrl]) => ({
          id,
          word,
          imageUrl,
          ...(audioUrl ? { audioUrl } : {}),
        })),
      };
    else
      entry = {
        ...basic,
        pairs: rows.map(([id, front, back, imageUrl]) => ({ id, front, back, imageUrl })),
      };
    onAdd(entry);
    event.currentTarget.reset();
  };
  return (
    <form
      className="grid grid-cols-1 sm:grid-cols-2 gap-2 rounded-xl bg-soft-canvas dark:bg-dark-surface-container-high p-gutter-md"
      onSubmit={submit}
    >
      <Input name="id" label={ui("معرّف السؤال الفريد")} />
      <Input name="prompt" label={ui("نص السؤال")} />
      <Input name="points" label={ui("نقاط الإجابة الصحيحة")} type="number" initial={1} />
      {(sentence || type === 'WORD_MATCHING' || type === 'MEMORY_MATCHING') && (
        <Input name="imageUrl" label={ui("رابط الصورة")} required={!sentence ? false : true} />
      )}
      {(type === 'LISTENING_SOUND' || type === 'VOWEL_MADD' || sentence) && (
        <Input name="promptAudioUrl" label={ui("رابط تسجيل النطق المعتمد")} required={!sentence} />
      )}
      <label className="sm:col-span-2 font-label text-label-sm">
        {choices
          ? ui('الخيارات، سطر لكل خيار: معرّف | النص | رابط الصورة اختياري | رابط الصوت اختياري')
          : sentence
            ? ui('الكلمات، سطر لكل كلمة: معرّف | نص الكلمة')
            : type === 'WORD_MATCHING'
              ? ui('الأزواج: معرّف | الكلمة | رابط الصورة | رابط الصوت اختياري')
              : ui('الأزواج: معرّف | الوجه الأمامي | الوجه الخلفي | رابط الصورة')}
        <textarea dir="auto" className={`${field} min-h-28`} name="rows" required />
      </label>
      {choices && <Input name="answerId" label={ui("معرّف الإجابة الصحيحة")} />}
      {sentence && <label>{dir==='ltr'?'Approved alternative orders (optional, comma-separated IDs, one order per line)':'ترتيبات بديلة معتمدة (اختياري، معرّفات مفصولة بفواصل، ترتيب واحد في كل سطر)'}<textarea dir="ltr" className={field} name="acceptedOrders"/></label>}
      {sentence && <Input name="correctOrder"  label={ui("ترتيب المعرّفات الصحيح، مفصول بفواصل")} />}
      <button className={`${outline} sm:col-span-2`}>{ui("إضافة السؤال إلى الإصدار")}</button>
    </form>
  );
}
export function AdminBatchC() {
  const { errorText, ui, dir, language, code, number } = useAdminLabels();
  const templates: Record<string, string> = {
    LETTER_RECOGNITION: ui('تمييز الحرف والصوت'),
    LISTENING_SOUND: ui('الاستماع'),
    WORD_MATCHING: ui('مطابقة الكلمات'),
    SENTENCE_BUILDING: ui('ترتيب الجمل'),
    VOWEL_MADD: ui('الحركات والمدود'),
    LANGUAGE_MAZE:dir==='ltr'?'Language Maze':'متاهة اللغة',
    INTERACTIVE_STORY:dir==='ltr'?'Interactive Stories':'قصص تفاعلية',
    TREASURE_HUNT:dir==='ltr'?'Treasure Hunt':'البحث عن الكنز',
    WORD_RACING:dir==='ltr'?'Word Racing':'سباق الكلمات',
    MEMORY_MATCHING: ui('ألعاب الذاكرة'),
  };
  const params = useSearchParams();
  const screen = params.get('screen') || pages[0];
  const index = Math.max(0, pages.indexOf(screen));
  const [data, setData] = useState<Overview | null>(null),
    [error, setError] = useState(''),
    [message, setMessage] = useState(''),
    [modal, setModal] = useState(''),
    [editing, setEditing] = useState(''),
    [busy, setBusy] = useState(false),
    [refresh, setRefresh] = useState(0),
    [filter, setFilter] = useState('');
  const [gameType, setGameType] = useState(types[0]),
    [questions, setQuestions] = useState<Row[]>([]),
    [questionText, setQuestionText] = useState('');
  const reload = useCallback(() => setRefresh((x) => x + 1), []);
  useEffect(() => {
    let live = true;
    api<Overview>('/api/admin', '/batch-c/overview')
      .then((x) => {
        if (live) setData(x);
      })
      .catch((e) => {
        if (live) setError((e as Error).message);
      });
    return () => {
      live = false;
    };
  }, [refresh]);
  const [layout,setLayout]=useState<Board>(()=>blankBoard(false))
  const [activity,chooseActivity]=useState('LETTER_RECOGNITION')
  const [book,setBook]=useState(emptyBook)
  const scenes=['INTERACTIVE_STORY','TREASURE_HUNT'].includes(gameType)
  const spatial=scenes||gameType==='WORD_RACING'||gameType==='LANGUAGE_MAZE'
  const [sources,bind]=useState<Source[]>([])
 const [studioNote,note]=useState('')
 const config={type:gameType,items:questions,...(spatial?{board:scenes?book:layout}:{})}
 const en=dir==='ltr'
 async function keep(kind:'ACTIVITY'|'CONFIG',q?:Row){
 const title=(document.getElementById('library-title') as HTMLInputElement)?.value.trim()
 if(!title){note(en?'Enter a library title':'أدخل عنوان المكتبة');return}
 try{
 const payload=q?{type:spatial?q.tokens?'SENTENCE_BUILDING':q.activity??'LETTER_RECOGNITION':gameType,items:[Object.fromEntries(Object.entries(q).filter(([key])=>key!=='activity'))]}:config
 const documentData={schema:1,title,kind,category:payload.type,metadata:{},payload}
 await studio('exchange',{save:true,document:documentData})
 note(en?'Library draft saved':'تم حفظ مسودة المكتبة');reload()
 }catch(e){note((e as Error).message)}
 }
 const open = (name: string, id = '') => {
    if(name==='version'){
      bind([]);note('')
      const target=data?.games.find(g=>g.id===id)
      setBook(target?.versions[0]?.content?.board??emptyBook())
      setLayout(target?.versions[0]?.content?.board??blankBoard(target?.type==='WORD_RACING'))
      chooseActivity('LETTER_RECOGNITION')
    }
    setModal(name);
    setEditing(id);
    setError('');
  };
  const run = async (fn: () => Promise<unknown>) => {
    setBusy(true);
    setError('');
    setMessage('');
    try {
      await fn();
      setMessage('تم حفظ التغييرات');
      setModal('');
      reload();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const row = (array: Row[] | undefined) => array?.find((x) => x.id === editing);
  const world = row(data?.worlds),
    game = row(data?.games),
    challenge = row(data?.challenges),
    item = row(data?.items),
    pet = row(data?.pets),
    card = row(data?.cards),
    rank = row(data?.ranks);
  const rules = data?.rules || [];
  const selectedGame = data?.games.find((g) => g.type === gameType);
  const save = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const f = new FormData(event.currentTarget);
    void run(async () => {
      if (modal === 'world')
        await api(
          '/api/game-city',
          editing ? `/worlds/${editing}` : '/worlds',
          editing ? 'PATCH' : 'POST',
          {
            slug: value(f, 'slug'),
            title: value(f, 'title'),
            description: value(f, 'description'),
            imageUrl: value(f, 'imageUrl') || null,
            sortOrder: n(f, 'sortOrder'),
            allowedLevels: list(value(f, 'allowedLevels')),
            courseIds: f.getAll('courseIds').map(String),
          }
        );
      if (modal === 'game')
        await api('/api/game-city', '/games', 'POST', {
          worldId: value(f, 'worldId'),
          type: value(f, 'type'),
          title: value(f, 'title'),
          description: value(f, 'description'),
          imageUrl: value(f, 'imageUrl') || null,
          difficulty: value(f, 'difficulty') || null,
          instructions: value(f, 'instructions'),
          instructionAudioUrl: value(f, 'instructionAudioUrl') || null,
        });
      if (modal === 'challenge')
        await api(
          editing ? '/api/admin' : '/api/game-city',
          editing ? `/batch-c/challenges/${editing}` : '/challenges',
          editing ? 'PUT' : 'POST',
          {
            title: value(f, 'title'),
            description: value(f, 'description'),
            cadence: value(f, 'cadence'),
            metric: value(f, 'metric'),
            target: n(f, 'target'),
            rewardRuleEvent: value(f, 'rewardRuleEvent') || null,
            worldId: value(f, 'worldId') || null,
            activeFrom: challengeInstant(value(f,'activeFrom'),data?.settings?.timeZone,challenge?.activeFrom),
            activeUntil: challengeInstant(value(f,'activeUntil'),data?.settings?.timeZone,challenge?.activeUntil),
          }
        );
      if (modal === 'timezone')
        await api('/api/game-city', '/settings', 'PUT', { timeZone: value(f, 'timeZone') });
      if (modal === 'rule')
        await api('/api/student-experience', `/reward-rules/${value(f, 'event')}`, 'PUT', {
          xp: n(f, 'xp'),
          coins: n(f, 'coins'),
          coursePoints: n(f, 'coursePoints'),
          enabled: f.has('enabled'),
        });
      if (modal === 'store')
        await api(
          '/api/reward-store',
          editing ? `/admin/items/${editing}` : '/admin/items',
          editing ? 'PATCH' : 'POST',
          {
            kind: value(f, 'kind'),
            name: value(f, 'name'),
            description: value(f, 'description'),
            imageUrl: value(f, 'imageUrl') || null,
            priceCoins: maybe(f, 'priceCoins'),
            allowedLevels: list(value(f, 'allowedLevels')),
            cosmeticItemId: value(f, 'cosmeticItemId') || null,
            published: f.has('published'),
          }
        );
      if (modal === 'pet')
        await api(
          '/api/pets',
          editing ? `/admin/definitions/${editing}` : '/admin/definitions',
          editing ? 'PATCH' : 'POST',
          {
            name: value(f, 'name'),
            description: value(f, 'description'),
            imageUrl: value(f, 'imageUrl'),
            habitatUrl: value(f, 'habitatUrl') || null,
            starterEligible: f.has('starterEligible'),
            published: f.has('published'),
            storeItemId: value(f, 'storeItemId') || null,
          }
        );
      if (modal === 'stage')
        await api(
          '/api/reward-collection',
          `/admin/pets/${editing}/stages/${n(f, 'stage')}`,
          'PUT',
          {
            title: value(f, 'title'),
            description: value(f, 'description'),
            imageUrl: value(f, 'imageUrl'),
            minimumXp: maybe(f, 'minimumXp'),
            minimumLessons: maybe(f, 'minimumLessons'),
            minimumGames: maybe(f, 'minimumGames'),
            requiredBadgeIds: f.getAll('badgeIds').map(String),
            rewardCoins: n(f, 'rewardCoins'),
            rewardCosmeticItemId: value(f, 'rewardCosmeticItemId') || null,
            published: f.has('published'),
          }
        );
      if (modal === 'card')
        await api(
          '/api/reward-collection',
          editing ? `/admin/cards/${editing}` : '/admin/cards',
          editing ? 'PUT' : 'POST',
          {
            name: value(f, 'name'),
            category: value(f, 'category'),
            rarity: value(f, 'rarity'),
            description: value(f, 'description'),
            imageUrl: value(f, 'imageUrl'),
            audioUrl: value(f, 'audioUrl') || null,
            audioVerified: Boolean(value(f, 'audioUrl')),
            minimumXp: maybe(f, 'minimumXp'),
            minimumLessons: maybe(f, 'minimumLessons'),
            minimumGames: maybe(f, 'minimumGames'),
            requiredBadgeIds: f.getAll('badgeIds').map(String),
            published: f.has('published'),
            storeItemId: value(f, 'storeItemId') || null,
          }
        );
      if (modal === 'assign')
        await api(
          '/api/game-city',
          `/games/${editing}/assignments/${value(f, 'courseId')}`,
          'POST'
        );
      if (modal === 'rank')
        await api(
          '/api/reward-inventory',
          editing ? `/admin/ranks/${editing}` : '/admin/ranks',
          editing ? 'PUT' : 'POST',
          {
            name: value(f, 'name'),
            description: value(f, 'description'),
            minimumXp: n(f, 'minimumXp'),
            published: f.has('published'),
          }
        );
    });
  };
  const addQuestion = () => {
    try {
      const q = JSON.parse(questionText) as Row;
      if (!q.id || !q.prompt || !q.points) throw new Error('السؤال يحتاج معرّفًا ونصًا ونقاطًا');
      setQuestions([...questions, q]);
      setQuestionText('');
      setError('');
    } catch (e) {
      setError((e as Error).message);
    }
  };
  const publishVersion = () => {
    if (!questions.length) {
      setError('أضف سؤالًا على الأقل');
      return;
    }
    void run(async () => {
      const amounts=['xp','coins','points'].map(id=>(document.getElementById(id) as HTMLInputElement).value);
      if(amounts.some(Boolean)&&!amounts.every(Boolean))throw Error(en?'Enter all three amounts or leave all blank':'أكمل القيم الثلاث أو اتركها فارغة');
      await api('/api/game-city', `/games/${editing}/versions`, 'POST', {
        content: config,sources,
        stageOnly:(document.getElementById('stageOnly') as HTMLInputElement)?.checked??false,
        reward:amounts.every(Boolean)?{xp:Number(amounts[0]),coins:Number(amounts[1]),coursePoints:Number(amounts[2])}:undefined,
      });
      setQuestions([]);
    });
  };
  return (
    <div
      className="admin-stitch min-h-screen bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface font-body antialiased"
      dir={dir}
    >
      <div className="min-h-screen flex flex-col">
        <header className="sticky top-0 z-30 bg-light-surface dark:bg-dark-surface border-b border-light-outline-variant/40">
          <div className="admin-action-bar max-w-[1440px] mx-auto px-page-margin lg:px-gutter-lg h-16 flex items-center justify-between gap-gutter-md">
            <div className="flex items-center gap-gutter-sm">
              <Link href="/admin">
                <MidadLogo className="h-9 w-auto" />
              </Link>
              <LanguageSwitcher />
              <details className="relative">
                <summary className="px-gutter-md py-0.5 rounded-full bg-primary-navy text-light-on-primary font-label text-label-sm cursor-pointer list-none">
                  {ui("الإدارة")}
                </summary>
                <div className="absolute top-full start-0 mt-2 z-40 w-64 rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container shadow-xl border border-light-outline-variant p-2 flex flex-col">
                  {pages.map((p, i) => (
                    <Link
                      className="p-2 rounded-lg hover:bg-soft-blue font-label text-label-sm"
                      href={url(p)}
                      key={p}
                    >
                      {ui(titles[i])}
                    </Link>
                  ))}
                </div>
              </details>
            </div>
            <button
              className={gold}
              onClick={() => open(['challenge', 'game', 'rule', 'store', 'pet'][index])}
            >
              + {[ui('تحدي جديد'), ui('لعبة جديدة'), ui('قاعدة مكافأة'), ui('عنصر جديد'), ui('مرافق جديد')][index]}
            </button>
            <AccountMenu />
          </div>
        </header>
        <div className="flex-1 max-w-[1440px] w-full mx-auto flex">
          <aside className="hidden lg:flex w-64 shrink-0 flex-col gap-gutter-xs p-gutter-md border-l border-light-outline-variant/40 bg-light-surface-container-lowest dark:bg-dark-surface-container">
            {[
              ['dashboard', ui('نظرة عامة'), '/admin'],
              ['group', ui('المستخدمون'), '/admin?screen=students'],
              ['school', ui('التعليم'), '/admin?screen=curricula'],
              ['calendar_month', ui('الجدولة والفصول'), '/admin?screen=scheduling'],
              ['sports_esports', ui('الألعاب والمكافآت'), url('game-city')],
              ['payments', ui('المالية'), '/admin?screen=finance'],
              ['support_agent', ui('التواصل والدعم'), '/admin?screen=communication'],
              ['bar_chart', ui('التقارير'), '/admin?screen=reports'],
              ['settings', ui('الإعدادات والأمان'), '/admin?screen=security'],
            ].map(([i, label, href]) => (
              <Link
                key={label}
                href={href}
                className={`flex items-center gap-gutter-sm min-h-11 px-gutter-md rounded-xl font-label text-label-lg ${label === 'الألعاب والمكافآت' ? 'bg-soft-blue text-primary-navy' : 'text-light-on-surface-variant'}`}
              >
                {icon(i)}
                {label}
              </Link>
            ))}
          </aside>
          <main className="flex-1 px-page-margin lg:px-gutter-xl pt-gutter-lg pb-28 lg:pb-section-sm flex flex-col gap-gutter-lg min-w-0">
            <div>
              <h1 className="font-headline text-headline-lg-mobile lg:text-headline-lg text-primary-navy">
                {ui(titles[index])}
              </h1>
              <p className="font-body text-body-md text-light-on-surface-variant">
                {ui(descriptions[index])}
              </p>
            </div>
            {error && (
              <div
                role="alert"
                className="rounded-xl bg-light-error-container text-light-on-error-container p-gutter-md"
              >
                {errorText(error)}
              </div>
            )}
            {message && (
              <div
                role="status"
                className="rounded-xl bg-light-success-container text-light-on-success-container p-gutter-md"
              >
                {ui(message)}
              </div>
            )}
            {!data ? (
              !error && <p role="status">{ui("جارٍ تحميل البيانات…")}</p>
            ) : screen === 'game-city' ? (
              <>
                <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-gutter-md">
                  {data.worlds.length ? (
                    data.worlds.map((w) => (
                      <div
                        className={`${panel} p-gutter-md flex flex-col gap-gutter-sm`}
                        key={w.id}
                      >
                        <div className="flex items-center justify-between">
                          <h2 className="font-title text-title-md text-primary-navy">{w.title}</h2>
                          <span className="px-gutter-sm py-0.5 rounded-full bg-light-success-container text-light-on-success-container font-label text-label-sm">
                            {w.publishedAt ? ui('نشط') : ui('مسودة')}
                          </span>
                        </div>
                        <p className="font-body text-body-md text-light-on-surface-variant tabular-nums">
                          {number(w._count.games)} {ui("لعبة •")} {number(w.courses.length)} {ui("دورة")}
                        </p>
                        <PathEditor en={dir==="ltr"} id={w.id}/>
                        <div className="flex gap-2">
                          <button className={outline} onClick={() => open('world', w.id)}>
                            {ui("إدارة العالم")}
                          </button>
                          <Link className={outline} href={url('game-builder')}>
                            {ui("إدارة المحتوى")}
                          </Link>
                          {w.publishedAt ? (
                            <button
                              className={outline}
                              onClick={() =>
                                void run(() =>
                                  api('/api/admin', `/batch-c/worlds/${w.id}/unpublish`, 'POST')
                                )
                              }
                            >
                              {ui("إيقاف")}
                            </button>
                          ) : (
                            <button
                              className={outline}
                              onClick={() =>
                                void run(() =>
                                  api('/api/game-city', `/worlds/${w.id}/publish`, 'POST')
                                )
                              }
                            >
                              {ui("نشر")}
                            </button>
                          )}
                        </div>
                      </div>
                    ))
                  ) : (
                    <Empty />
                  )}
                </section>
                <section className={`${panel} p-gutter-md flex flex-col gap-gutter-sm`}>
                  <div className="flex justify-between">
                    <h2 className="font-title text-title-lg text-primary-navy">
                      {ui("التحديات اليومية والأسبوعية")}
                    </h2>
                    <button className={outline} onClick={() => open('timezone')}>
                      {data.settings?.timeZone || ui('ضبط المنطقة الزمنية')}
                    </button>
                  </div>
                  {data.challenges.map((c) => (
                    <div
                      key={c.id}
                      className="flex flex-wrap items-center justify-between border-t border-light-outline-variant/40 py-2 gap-2"
                    >
                      <span>
                        {c.title} • {code(c.cadence)} • {number(c.target)} {code(c.metric)}
                      </span>
                      <div className="flex gap-2">
                        <button className={outline} onClick={() => open('challenge', c.id)}>
                          {ui("تعديل")}
                        </button>
                        <button
                          className={outline}
                          onClick={() =>
                            void run(() =>
                              api(
                                c.publishedAt ? '/api/admin' : '/api/game-city',
                                c.publishedAt
                                  ? `/batch-c/challenges/${c.id}/unpublish`
                                  : `/challenges/${c.id}/publish`,
                                'POST'
                              )
                            )
                          }
                        >
                          {c.publishedAt ? ui('إيقاف') : ui('نشر')}
                        </button>
                      </div>
                    </div>
                  ))}
                </section>
                <button className={`${gold} self-start`} onClick={() => open('world')}>
                  {ui("+ إضافة عالم تعليمي")}
                </button>
              </>
            ) : screen === 'game-builder' ? (
              <>
                <ContentStudio en={en} templates={templates} refresh={refresh}
 publish={async(id,version)=>{await api('/api/game-city','/games/'+id+'/versions/'+version+'/publish','POST');reload()}}/>
                <section className="flex flex-wrap gap-gutter-sm" aria-label={ui("قوالب الألعاب")}>
                  {types.map((t) => (
                    <button
                      key={t}
                      className={`${t === gameType ? 'bg-primary-navy text-light-on-primary' : 'text-primary-navy'} min-h-9 px-gutter-sm rounded-full font-label text-label-sm`}
                      onClick={() => setGameType(t)}
                    >
                      {templates[t]}
                    </button>
                  ))}
                </section>
                <section className={`${panel} p-gutter-md flex flex-col gap-gutter-md`}>
                  <h2 className="font-title text-title-lg text-primary-navy">
                    {ui("إعدادات القالب المختار")}
                  </h2>
                  <div className="grid grid-cols-2 gap-gutter-md">
                    <div className="font-label text-label-sm text-primary-navy">
                      {ui("عنوان اللعبة")}
                      <p className="font-title text-title-md">
                        {selectedGame?.title || ui('لا توجد لعبة لهذا القالب')}
                      </p>
                    </div>
                    <div className="font-label text-label-sm text-primary-navy">
                      {ui("العالم المرتبط")}
                      <p className="font-title text-title-md">
                        {data.worlds.find((w) => w.id === selectedGame?.worldId)?.title || '—'}
                      </p>
                    </div>
                    <div className="font-label text-label-sm text-primary-navy">
                      {ui("الصعوبة")}<p>{selectedGame?.difficulty || '—'}</p>
                    </div>
                    <div className="font-label text-label-sm text-primary-navy">
                      {ui("ملفات النطق")}
                      <p>
                        {selectedGame?.instructionAudioUrl
                          ? `${data.audio.filter((a) => a.verifiedAt).length} ${ui("ملفات صوتية جاهزة")}`
                          : ui('لا يوجد')}
                      </p>
                    </div>
                  </div>
                  {selectedGame && (
                    <button
                      className={`${outline} self-start`}
                      onClick={() => {
                        setGameType(selectedGame.type);
                        setQuestions(
                          Array.isArray(selectedGame.versions[0]?.content?.items)
                            ? selectedGame.versions[0].content.items
                            : []
                        );
                        open('version', selectedGame.id);
                      }}
                    >
                      {ui("إعداد الأسئلة")}
                    </button>
                  )}
                </section>
                <section className={`${panel} p-gutter-md flex flex-col gap-gutter-md`}>
                  <h2 className="font-title text-title-lg text-primary-navy">
                    {ui("مكافآت الإتمام والمعاينة")}
                  </h2>
                  <div className="grid grid-cols-2 gap-gutter-md">
                    <div className="p-gutter-md rounded-xl bg-soft-canvas">
                      <span className="font-label text-label-sm text-light-on-surface-variant">
                        {ui("نقاط الخبرة (XP)")}
                      </span>
                      <p className="font-headline text-headline-md text-primary-navy">
                        {selectedGame?.versions[0]?.rewardXp ?? '—'} XP
                      </p>
                    </div>
                    <div className="p-gutter-md rounded-xl bg-soft-canvas">
                      <span className="font-label text-label-sm text-light-on-surface-variant">
                        {ui("عملات مداد")}
                      </span>
                      <p className="font-headline text-headline-md text-light-warning">
                        {selectedGame?.versions[0]?.rewardCoins ?? '—'} {ui("عملة")}
                      </p>
                    </div>
                  </div>
                  {selectedGame && (
                    <button className={outline} onClick={() => open('preview', selectedGame.id)}>
                      {ui("معاينة تفاعلية للقالب")}
                    </button>
                  )}
                </section>
                <section className={`${panel} p-gutter-md flex flex-col gap-gutter-md`}>
                  <div className="flex justify-between gap-2">
                    <select
                      className={field}
                      value={filter}
                      onChange={(e) => setFilter(e.target.value)}
                      aria-label={ui("العالم")}
                    >
                      <option value="">{ui("كل العوالم")}</option>
                      {data.worlds.map((w) => (
                        <option key={w.id} value={w.id}>
                          {w.title}
                        </option>
                      ))}
                    </select>
                    <button className={outline} onClick={() => open('audio')}>
                      {ui("رفع تسجيل نطق")}
                    </button>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-gutter-md">
                    {data.games
                      .filter((g) => !filter || g.worldId === filter)
                      .map((g) => (
                        <div
                          key={g.id}
                          className={`${panel} p-gutter-md flex flex-col gap-gutter-sm`}
                        >
                          <h2 className="font-title text-title-md text-primary-navy">{g.title}</h2>
                          <p className="font-body text-body-md text-light-on-surface-variant">
                            {templates[g.type] || g.type} •{' '}
                            {g.versions[0] ? `${ui("الإصدار")} ${g.versions[0].version}` : ui('بلا إصدار')} •{' '}
                            {g._count.assignments} {ui("تعيين")}
                          </p>
                          <div className="flex gap-2">
                            <button
                              data-testid={'edit-version-'+g.id}
                              className={outline}
                              onClick={() => {
                                setGameType(g.type);
                                setQuestions(
                                  Array.isArray(g.versions[0]?.content?.items)
                                    ? g.versions[0].content.items
                                    : []
                                );
                                open('version', g.id);
                              }}
                            >
                              {ui("إعداد الأسئلة")}
                            </button>
                            {g.versions[0] && !g.versions[0].publishedAt && (
                              <button
                                className={outline}
                                onClick={() =>
                                  void run(() =>
                                    api(
                                      '/api/game-city',
                                      `/games/${g.id}/versions/${g.versions[0].version}/publish`,
                                      'POST'
                                    )
                                  )
                                }
                              >
                                {ui("نشر")}
                              </button>
                            )}
                            {g.versions.some((v: Row) => v.publishedAt) && (
                              <button
                                className={outline}
                                onClick={() =>
                                  void run(() =>
                                    api('/api/admin', `/batch-c/games/${g.id}/unpublish`, 'POST')
                                  )
                                }
                              >
                                {ui("إيقاف")}
                              </button>
                            )}
                            <button className={outline} onClick={() => open('assign', g.id)}>
                              {ui("إسناد لدورة")}
                            </button>
                          </div>
                        </div>
                      ))}
                  </div>
                </section>
                <section className={`${panel} p-gutter-md`}>
                  <h2 className="font-title text-title-lg text-primary-navy">{ui("ملفات النطق العربي")}</h2>
                  {data.audio.map((a) => (
                    <div
                      key={a.id}
                      className="flex justify-between border-t border-light-outline-variant/40 py-2"
                    >
                      <span>
                        {a.label} • {a.verifiedAt ? ui('معتمد') : ui('بانتظار المراجعة')}
                      </span>
                      {!a.verifiedAt && (
                        <button
                          className={outline}
                          onClick={() =>
                            void run(() => api('/api/game-city', `/audio/${a.id}/verify`, 'POST'))
                          }
                        >
                          {ui("اعتماد")}
                        </button>
                      )}
                    </div>
                  ))}
                </section>
              </>
            ) : screen === 'gamification' ? (
              <>
                <section className="grid grid-cols-1 md:grid-cols-3 gap-gutter-md">
                  {[
                    [ui('نقاط الخبرة (XP)'), ui('تراكمية مدى الحياة'), ui('خبرة تعليمية لا تُنفق')],
                    [
                      ui('عملات مداد'),
                      ui('عملة متجر المكافآت'),
                      rules.find((r) => r.event === 'game_complete')?.enabled
                        ? `${ui("إكمال اللعبة: +")}${rules.find((r) => r.event === 'game_complete')?.coins} ${ui("عملة")}`
                        : ui('رصيد افتراضي للمتجر'),
                    ],
                    [
                      ui('نقاط الدورة'),
                      ui('تقييم التقدم الأكاديمي'),
                      rules.find((r) => r.event === 'lesson_completed')?.enabled
                        ? `${ui("إكمال الدرس: +")}${rules.find((r) => r.event === 'lesson_completed')?.coursePoints} ${ui("نقطة")}`
                        : ui('ترتيب خاص بالدورة'),
                    ],
                  ].map(([name, title, description]) => (
                    <div key={name} className={`${panel} p-gutter-md flex flex-col gap-1`}>
                      <span className="font-label text-label-sm text-light-on-surface-variant">
                        {name}
                      </span>
                      <h2 className="font-title text-title-lg text-primary-navy">{title}</h2>
                      <p className="font-body text-body-md text-light-on-surface-variant">
                        {description}
                      </p>
                    </div>
                  ))}
                </section>
                <section className={`${panel} p-gutter-md flex flex-col gap-2`}>
                  <div className="flex justify-between">
                    <h2 className="font-title text-title-lg text-primary-navy">
                      {ui("عتبات الرتب التعليمية")}
                    </h2>
                    <button className={outline} onClick={() => open('rank')}>
                      {ui("إضافة رتبة")}
                    </button>
                  </div>
                  {data.ranks.map((r, i) => (
                    <button
                      key={r.id}
                      className="bg-soft-canvas dark:bg-dark-surface-container-high rounded-xl p-gutter-md text-start flex flex-col gap-0.5"
                      onClick={() => open('rank', r.id)}
                    >
                      <span className="font-title text-title-md text-primary-navy">{r.name}</span>
                      <span className="font-label text-label-sm text-light-on-surface-variant tabular-nums">
                        {r.minimumXp.toLocaleString(language)} –{' '}
                        {data.ranks[i + 1]
                          ? (data.ranks[i + 1].minimumXp - 1).toLocaleString(language)
                          : '∞'}{' '}
                        XP{r.published ? '' : ui(' • مسودة')}
                      </span>
                    </button>
                  ))}
                </section>
                <section className={`${panel} overflow-x-auto`}>
                  <h2 className="p-gutter-md font-title text-title-lg text-primary-navy">
                    {ui("قواعد المكافآت")}
                  </h2>
                  <table className="w-full text-start">
                    <thead className="bg-soft-canvas">
                      <tr>
                        {[ui('الحدث'), 'XP', ui('العملات'), ui('نقاط الدورة'), ui('الحالة'), ''].map((h) => (
                          <th className="p-gutter-md" key={h}>
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {rules.map((r) => (
                        <tr key={r.event} className="border-t border-light-outline-variant/40">
                          <td className="p-gutter-md">{code(r.event)}</td>
                          <td className="p-gutter-md">{number(r.xp)}</td>
                          <td className="p-gutter-md">{number(r.coins)}</td>
                          <td className="p-gutter-md">{number(r.coursePoints)}</td>
                          <td className="p-gutter-md">{r.enabled ? ui('مفعّل') : ui('متوقف')}</td>
                          <td className="p-gutter-md">
                            <button className={outline} onClick={() => open('rule', r.event)}>
                              {ui("تعديل")}
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </section>
              </>
            ) : screen === 'store' ? (
              <>
                <EconomySupport en={en} api={api} cards={data.cards} badges={data.badges} refresh={reload}/>
                <ExplorerAssets en={en} api={api} refresh={async()=>setRefresh(n=>n+1)}/>
                <section className={`${panel} overflow-x-auto`}>
                  <table className="w-full text-start">
                    <thead className="bg-soft-canvas border-b border-light-outline-variant/40">
                      <tr>
                        {[
                          ui('العنصر'),
                          ui('الفئة'),
                          ui('السعر (عملات مداد)'),
                          ui('مرات الاستبدال'),
                          ui('الحالة'),
                          '',
                        ].map((h) => (
                          <th
                            key={h}
                            className="p-gutter-md font-label text-label-sm whitespace-nowrap"
                          >
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-light-outline-variant/30">
                      {data.items.map((x) => (
                        <tr key={x.id}>
                          <td className="p-gutter-md font-title text-title-md text-primary-navy">
                            {x.name}
                          </td>
                          <td className="p-gutter-md">{ui(kindLabels[x.kind] || x.kind)}</td>
                          <td className="p-gutter-md tabular-nums text-light-warning">
                            {x.priceCoins ?? ui('غير محدد')}
                          </td>
                          <td className="p-gutter-md">{number(x._count.purchases)}</td>
                          <td className="p-gutter-md">{x.published ? ui('منشور') : ui('مسودة')}</td>
                          <td className="p-gutter-md">
                            <button className={outline} onClick={() => open('store', x.id)}>
                              {ui("تعديل")}
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {!data.items.length && <Empty />}
                </section>
                <section className={`${panel} p-gutter-md flex flex-col gap-2`}>
                  <div className="flex justify-between">
                    <h2 className="font-title text-title-lg text-primary-navy">
                      {ui("البطاقات القابلة للجمع")}
                    </h2>
                    <button className={outline} onClick={() => open('card')}>
                      {ui("إضافة بطاقة")}
                    </button>
                  </div>
                  {data.cards.map((c) => (
                    <div
                      key={c.id}
                      className="flex justify-between border-t border-light-outline-variant/40 py-2"
                    >
                      <span>
                        {c.name} • {c.category} • {c.rarity}
                      </span>
                      <button className={outline} onClick={() => open('card', c.id)}>
                        {ui("تعديل")}
                      </button>
                    </div>
                  ))}
                </section>
              </>
            ) : (
              <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-gutter-md">
                {data.pets.length ? (
                  data.pets.map((p) => (
                    <div key={p.id} className={`${panel} p-gutter-md flex flex-col gap-gutter-sm`}>
                      <div className="flex justify-between">
                        <h2 className="font-title text-title-md text-primary-navy">{p.name}</h2>
                        <span className="px-gutter-sm py-0.5 rounded-full bg-soft-blue text-primary-navy font-label text-label-sm">
                          {p.starterEligible
                            ? ui('افتراضي')
                            : data.items.find((i) => i.id === p.storeItemId)?.priceCoins != null
                              ? `${data.items.find((i) => i.id === p.storeItemId)?.priceCoins} ${ui("عملة")}`
                              : ui('إضافي')}
                        </span>
                      </div>
                      <p className="font-body text-body-md text-light-on-surface-variant">
                        {number(p.stages.length)} {ui("مراحل نمو •")} {number(p._count.studentPets)} {ui("طالب يمتلكونه")}
                      </p>
                      <div className="flex gap-2">
                        <button className={outline} onClick={() => open('pet', p.id)}>
                          {ui("تعديل")}
                        </button>
                        <button className={outline} onClick={() => open('stage', p.id)}>
                          {ui("مراحل النمو")}
                        </button>
                      </div><PetSupport api={api} en={en} id={p.id} src={p.imageUrl} published={p.published}/>
                    </div>
                  ))
                ) : (
                  <Empty />
                )}
              </section>
            )}
          </main>
        </div>
        <AdminMobileNav />
      </div>
      {modal && (
        <div
          className="fixed inset-0 z-50 bg-black/50 grid place-items-center p-3"
          onClick={() => setModal('')}
        >
          <div
            className="admin-stitch bg-light-surface dark:bg-dark-surface rounded-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto p-gutter-lg flex flex-col gap-gutter-md"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex justify-between">
              <h2 className="font-title text-title-lg text-primary-navy">
                {modal === 'version'
                  ? ui('إعداد أسئلة اللعبة')
                  : modal === 'audio'
                    ? ui('ملف النطق العربي')
                    : ui('إعدادات ') + modal}
              </h2>
              <button onClick={() => setModal('')} aria-label={ui("إغلاق")}>
                {icon('close')}
              </button>
            </div>
            {error && (
              <div role="alert" className="text-light-error">
                {errorText(error)}
              </div>
            )}
            {modal === 'preview' ? (
              <div className="flex flex-col gap-2">
                <p>
                  {game?.title} • {game?.type && (templates[game.type] || game.type)}
                </p>
                {(Array.isArray(game?.versions[0]?.content?.items)
                  ? game.versions[0].content.items
                  : []
                ).map((q: Row) => (
                  <div className={`${panel} p-gutter-sm`} key={q.id}>
                    <strong>{q.prompt}</strong>
                    {q.options?.map((o: Row) => (
                      <p key={o.id}>{o.label}</p>
                    ))}
                  </div>
                ))}
              </div>
            ) : modal === 'audio' ? (
              <form
                className="flex flex-col gap-3"
                onSubmit={(e) => {
                  e.preventDefault();
                  const file = new FormData(e.currentTarget).get('file');
                  if (!(file instanceof File)) return;
                  void run(async () => {
                    const f = new FormData();
                    f.append('file', file);
                    const r = await fetch(`${API_URL}/api/game-city/audio/upload`, {
                      method: 'POST',
                      headers: {
                        Authorization: `Bearer ${localStorage.getItem('token') ?? sessionStorage.getItem('token') ?? ''}`,
                      },
                      body: f,
                    });
                    if (!r.ok) throw new Error((await r.json()).error || ui('فشل الرفع'));
                  });
                }}
              >
                <p>{ui("ارفع تسجيل النطق الأصلي ثم راجعه واعتمده قبل استخدامه.")}</p>
                <input
                  type="file"
                  name="file"
                  accept="audio/mpeg,audio/wav,audio/ogg,audio/webm,audio/mp4"
                  required
                />
                <button className={gold}>{ui("رفع التسجيل")}</button>
              </form>
            ) : modal === 'version' ? (
              <div className="flex flex-col gap-3">
                <p>
                  {ui("نوع القالب:")} {templates[gameType]}{ui(". أضف سؤالًا ببيانات القالب المعتمد؛ يتحقق الخادم من الإجابات والتسجيلات قبل النشر.")}
                </p>
                <ContentStudio en={en} engine={gameType} templates={templates} refresh={refresh} select={({id,kind,payload})=>{
 if(kind==='CONFIG'){
 if(questions.length&&!window.confirm(en?'Replace the unsaved editor contents?':'استبدال المحتوى غير المحفوظ؟'))return
 setQuestions(payload.items as Row[])
 if(scenes)setBook(payload.board as typeof book)
 else if(spatial)setLayout(payload.board as Board)
 bind([{revisionId:id}])
 }else if(kind==='ACTIVITY'){
 const q=(payload.items as Row[])[0]
 if((!spatial&&payload.type!==gameType)||(spatial&&q.pairs)||questions.some(v=>v.id===q.id)){note(en?'Check template or duplicate ID':'تحقق من القالب أو المعرّف المكرر');return}
 setQuestions([...questions,q]);bind([...sources,{revisionId:id,itemId:q.id}])
 }else if(!sources.some(x=>x.revisionId===id))bind([...sources,{revisionId:id}])
 note(en?'Linked to this draft':'تم الربط بالمسودة')
 }}/>
 <section className="studio">
 <label>{en?'Library title':'عنوان المكتبة'}<input id="library-title" maxLength={200}/></label>
 <button type="button" onClick={()=>void keep('CONFIG')}>{en?'Save configuration to library':'حفظ الإعداد في المكتبة'}</button>
 {questions.map((q,i)=><details key={i}><summary>{q.id} · {q.prompt}</summary>
 <pre dir="auto">{JSON.stringify(q,null,2)}</pre>
 <button type="button" onClick={()=>void keep('ACTIVITY',q)}>{en?'Save activity to library':'حفظ النشاط في المكتبة'}</button>
 {!spatial&&<button type="button" onClick={()=>{setQuestions(questions.filter((_,j)=>i!==j));bind(sources.filter(v=>v.itemId!==q.id))}}>{en?'Remove from draft':'حذف من المسودة'}</button>}
 </details>)}
 {sources.map(v=><button key={v.revisionId} type="button" onClick={()=>bind(sources.filter(u=>u!==v))}>{en?'Unlink':'فصل'} · {v.itemId??v.revisionId}</button>)}
 <p role="status">{studioNote}</p>
 </section>
 {!spatial&&<StudioPreview key={JSON.stringify(questions)} config={config} en={en}/>}
                {spatial&&<>
                  {scenes?<SceneEditor key={questions.length} type={gameType} book={book} onChange={setBook} en={dir==='ltr'} items={questions} remove={index=>setQuestions(q=>q.filter((_,i)=>i!==index))}/>:<SpatialEditor key={questions.length} type={gameType} board={layout} onChange={setLayout} en={dir==='ltr'} items={questions} remove={index=>setQuestions(q=>q.filter((_,i)=>i!==index))}/>}
                  <label>{dir==='ltr'?'Checkpoint activity':'نشاط المحطة'}
                    <select className={field} value={activity} onChange={e=>chooseActivity(e.target.value)}>
                    {['LETTER_RECOGNITION','LISTENING_SOUND','SENTENCE_BUILDING','VOWEL_MADD'].map(t=><option key={t} value={t}>{templates[t]}</option>)}
                    </select>
                  </label>
                </>}
                <QuestionEditor checkpoint={spatial} key={activity}
                  type={spatial?activity:gameType}
                  onAdd={(entry) => {
                    setQuestions((q) => [...q, entry]);
                    setError('');
                  }}
                />
                <details>
                  <summary>{ui("إدخال بيانات سؤال متقدم")}</summary>
                  <textarea dir="auto"
                    className={`${field} min-h-36`}
                    aria-label={ui("بيانات السؤال")}
                    value={questionText}
                    onChange={(e) => setQuestionText(e.target.value)}
                    placeholder='{"id":"q1","prompt":"...","points":10,"options":[...],"answerId":"..."}'
                  />
                  <button className={outline} onClick={addQuestion}>
                    {ui("إضافة السؤال المتقدم")}
                  </button>
                </details>
                <label><input type="checkbox" id="stageOnly" defaultChecked={spatial&&Boolean(game?.versions[0]?.stageOnly)} /> {dir==='ltr'?'Stage content only (exclude from free play and assignments)':'محتوى المرحلة فقط (لا يظهر في اللعب المستقل أو التكليفات)'}</label>
                <p>{en?"All blank uses the configured rule. Zero explicitly awards none.":"اترك القيم الثلاث فارغة لتطبيق القاعدة. الصفر يعني عدم منح المكافأة."}</p><span>{number(questions.length)} {ui("سؤال في الإصدار الحالي")}</span>
                <label>
                  XP
                  <input id="xp" type="number" min="0" placeholder={en?"Default":"القاعدة"} className={field} />
                </label>
                <label>
                  {ui("العملات")}
                  <input id="coins" type="number" min="0" placeholder={en?"Default":"القاعدة"} className={field} />
                </label>
                <label>
                  {ui("نقاط الدورة")}
                  <input id="points" type="number" min="0" placeholder={en?"Default":"القاعدة"} className={field} />
                </label>
                <button className={gold} data-testid="save-version" onClick={publishVersion} disabled={busy}>
                  {ui("حفظ إصدار اللعبة")}
                </button>
              </div>
            ) : (
              <form className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md" onSubmit={save}>
                {modal === 'world' && (
                  <>
                    <Input name="slug" label={ui("المعرّف اللاتيني")} initial={world?.slug} />
                    <Input name="title" label={ui("اسم العالم")} initial={world?.title} />
                    <Input name="description" label={ui("الوصف")} initial={world?.description} />
                    <Input
                      name="imageUrl"
                      label={ui("رابط الصورة")}
                      initial={world?.imageUrl}
                      required={false}
                    />
                    <Input
                      name="sortOrder"
                      label={ui("الترتيب")}
                      type="number"
                      initial={world?.sortOrder ?? 0}
                    />
                    <Input
                      name="allowedLevels"
                      label={ui("المستويات المسموحة")}
                      initial={world?.allowedLevels.join(', ')}
                    />
                    <Select
                      name="courseIds"
                      label={ui("الدورات المسموحة")}
                      initial={world?.courses.map((c: Row) => c.courseId)}
                      multiple
                    >
                      {data?.courses.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.title}
                        </option>
                      ))}
                    </Select>
                  </>
                )}
                {modal === 'game' && (
                  <>
                    <Select name="worldId" label={ui("العالم")}>
                      <option value="">{ui("اختر العالم")}</option>
                      {data?.worlds.map((w) => (
                        <option key={w.id} value={w.id}>
                          {w.title}
                        </option>
                      ))}
                    </Select>
                    <Select name="type" label={ui("القالب")}>
                      {types.map((t) => (
                        <option key={t} value={t}>{templates[t]}</option>
                      ))}
                    </Select>
                    <Input name="title" label={ui("اسم اللعبة")} />
                    <Input name="description" label={ui("الوصف")} />
                    <Input name="difficulty" label={ui("الصعوبة")} required={false} />
                    <Input name="imageUrl" label={ui("رابط الصورة")} required={false} />
                    <Input name="instructions" label={ui("التعليمات")} />
                    <Select name="instructionAudioUrl" label={ui("تسجيل التعليمات")}>
                      <option value="">{ui("بدون")}</option>
                      {data?.audio
                        .filter((a) => a.verifiedAt)
                        .map((a) => (
                          <option key={a.id} value={a.url}>
                            {a.label}
                          </option>
                        ))}
                    </Select>
                  </>
                )}
                {modal === 'challenge' && (
                  <>
                    <p>{en?"Academy time":"توقيت الأكاديمية"} · {data?.settings?.timeZone||'—'}</p>
                    <Input name="title" label={ui("اسم التحدي")} initial={challenge?.title} />
                    <Input name="description" label={ui("الوصف")} initial={challenge?.description} />
                    <Select name="cadence" label={ui("التكرار")} initial={challenge?.cadence}>
                      <option value="DAILY">{ui("يومي")}</option>
                      <option value="WEEKLY">{ui("أسبوعي")}</option>
                    </Select>
                    <Select name="metric" label={ui("الهدف")} initial={challenge?.metric}>
                      <option value="GAMES_COMPLETED">{ui("ألعاب مكتملة")}</option>
                      <option value="EARNED_XP">{ui("XP مكتسب")}</option>
                    </Select>
                    <Input
                      name="target"
                      label={ui("العدد المستهدف")}
                      type="number"
                      initial={challenge?.target}
                    />
                    <Select name="worldId" label={ui("العالم")} initial={challenge?.worldId}>
                      <option value="">{ui("كل الأكاديمية")}</option>
                      {data?.worlds
                        .filter((w) => w.publishedAt)
                        .map((w) => (
                          <option key={w.id} value={w.id}>
                            {w.title}
                          </option>
                        ))}
                    </Select>
                    <Select
                      name="rewardRuleEvent"
                      label={ui("قاعدة المكافأة")}
                      initial={challenge?.rewardRuleEvent}
                    >
                      <option value="">{ui("بدون")}</option>
                      {rules
                        .filter((r) => r.enabled)
                        .map((r) => (
                          <option key={r.event} value={r.event}>
                            {code(r.event)}
                          </option>
                        ))}
                    </Select>
                    <Input
                      name="activeFrom"
                      label={ui("البداية")}
                      type="datetime-local"
                      initial={challengeWall(challenge?.activeFrom,data?.settings?.timeZone)}
                    />
                    <Input
                      name="activeUntil"
                      label={ui("النهاية")}
                      type="datetime-local"
                      initial={challengeWall(challenge?.activeUntil,data?.settings?.timeZone)}
                    />
                  </>
                )}
                {modal === 'timezone' && (
                  <Input
                    name="timeZone"
                    label={ui("المنطقة الزمنية للأكاديمية")}
                    initial={data?.settings?.timeZone}
                  />
                )}
                {modal === 'rule' && (
                  <>
                    <Input name="event" label={ui("مفتاح الحدث")} initial={editing} />
                    <Input
                      name="xp"
                      label="XP"
                      type="number"
                      initial={rules.find((r) => r.event === editing)?.xp ?? 0}
                    />
                    <Input
                      name="coins"
                      label={ui("عملات مداد")}
                      type="number"
                      initial={rules.find((r) => r.event === editing)?.coins ?? 0}
                    />
                    <Input
                      name="coursePoints"
                      label={ui("نقاط الدورة")}
                      type="number"
                      initial={rules.find((r) => r.event === editing)?.coursePoints ?? 0}
                    />
                    <Check
                      name="enabled"
                      label={ui("مفعّل")}
                      initial={rules.find((r) => r.event === editing)?.enabled}
                    />
                  </>
                )}
                {modal === 'store' && (
                  <>
                    <p>{en?'For pets and cards, save a draft first. Link a published definition from Pets or Cards, then publish this product.':'للحيوانات والبطاقات احفظ مسودة أولاً، ثم اربط بها تعريفاً منشوراً من قسم الحيوانات أو البطاقات، ثم انشر المنتج.'}</p>
                    <Select name="kind" label={ui("الفئة")} initial={item?.kind}>
                      {kinds.map((k) => (
                        <option key={k} value={k}>{ui(kindLabels[k] || k)}</option>
                      ))}
                    </Select>
                    <Input name="name" label={ui("اسم العنصر")} initial={item?.name} />
                    <Input name="description" label={ui("الوصف")} initial={item?.description} />
                    <Input
                      name="imageUrl"
                      label={ui("رابط الصورة")}
                      initial={item?.imageUrl}
                      required={false}
                    />
                    <details><summary className="min-h-11">{en?'Pet accessory bindings':'رسومات زينة الرفيق'}</summary>
                    <p>{en?'For PET_ACCESSORY only. Choose a layer for the fox. Teal fits only the cub.':'لفئة إكسسوارات المرافق فقط. اختر زينة للثعلب، والفيروزي للصغير فقط.'}</p>
                    {['wardrobe-teal','wardrobe-gold','travel-badge','wardrobe-compass'].map(k=><button key={k} className="min-h-11 underline" type="button" onClick={e=>{const form=e.currentTarget.form;if(form?.kind.value==='PET_ACCESSORY')form.imageUrl.value='/game-art/v1/'+k+'.webp'}}>{k}</button>)}</details>
                    <Input
                      name="priceCoins"
                      label={ui("السعر بالعملات")}
                      type="number"
                      initial={item?.priceCoins}
                      required={false}
                    />
                    <Input
                      name="allowedLevels"
                      label={ui("المستويات المتاحة")}
                      initial={item?.allowedLevels.join(', ')}
                      required={false}
                    />
                    <Select
                      name="cosmeticItemId"
                      label={ui("عنصر تجميلي معتمد")}
                      initial={item?.cosmeticItemId}
                    >
                      <option value="">{ui("بدون")}</option>
                      {data?.cosmetics.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name} ({ui(kindLabels[c.kind] || c.kind)})
                        </option>
                      ))}
                    </Select>
                    <Check name="published" label={ui("منشور")} initial={item?.published} />
                  </>
                )}
                {modal === 'pet' && (
                  <>
                    <Input name="name" label={ui("اسم المرافق")} initial={pet?.name} />
                    <Input name="description" label={ui("الوصف")} initial={pet?.description} />
                    <PetArtInput en={en} initial={pet?.imageUrl}/>
                    <Input
                      name="habitatUrl"
                      label={ui("رابط البيئة")}
                      initial={pet?.habitatUrl}
                      required={false}
                    />
                    <Select name="storeItemId" label={ui("عنصر المتجر")} initial={pet?.storeItemId}>
                      <option value="">{ui("بدون")}</option>
                      {data?.items
                        .filter((x) => x.kind === 'PET')
                        .map((x) => (
                          <option key={x.id} value={x.id}>
                            {x.name}
                          </option>
                        ))}
                    </Select>
                    <Check
                      name="starterEligible"
                      label={ui("مرافق أولي")}
                      initial={pet?.starterEligible}
                    />
                    <Check name="published" label={ui("منشور")} initial={pet?.published} />
                  </>
                )}
                {modal === 'stage' && (
                  <>
                    <Input
                      name="stage"
                      label={ui("رقم المرحلة")}
                      type="number"
                      initial={(pet?.stages.length || 0) + 2}
                    />
                    <Input name="title" label={ui("عنوان المرحلة")} />
                    <Input name="description" label={ui("الوصف")} />
                    <PetArtInput en={en}/>
                    <Input name="minimumXp" label={ui("حد XP الأدنى")} type="number" required={false} />
                    <Input
                      name="minimumLessons"
                      label={ui("الدروس المكتملة")}
                      type="number"
                      required={false}
                    />
                    <Input
                      name="minimumGames"
                      label={ui("الألعاب المكتملة")}
                      type="number"
                      required={false}
                    />
                    <Input name="rewardCoins" label={ui("مكافأة العملات")} type="number" initial={0} />
                    <Select name="rewardCosmeticItemId" label={ui("عنصر تجميلي")}>
                      <option value="">{ui("بدون")}</option>
                      {data?.cosmetics.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </Select>
                    <Select name="badgeIds" label={ui("الإنجازات المطلوبة")} multiple>
                      {data?.badges.map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.name}
                        </option>
                      ))}
                    </Select>
                    <Check name="published" label={ui("منشور")} />
                  </>
                )}
                {modal === 'card' && (
                  <>
                    <Input name="name" label={ui("اسم البطاقة")} initial={card?.name} />
                    <Input name="category" label={ui("الفئة")} initial={card?.category} />
                    <Input name="rarity" label={ui("الندرة المعتمدة")} initial={card?.rarity} />
                    <Input name="description" label={ui("الوصف التعليمي")} initial={card?.description} />
                    <Input name="imageUrl" label={ui("رابط الصورة")} initial={card?.imageUrl} />
                    <Select name="audioUrl" label={ui("تسجيل نطق معتمد")} initial={card?.audioUrl}>
                      <option value="">{ui("بدون")}</option>
                      {data?.audio
                        .filter((a) => a.verifiedAt)
                        .map((a) => (
                          <option key={a.id} value={a.url}>
                            {a.label}
                          </option>
                        ))}
                    </Select>
                    <Select name="storeItemId" label={ui("عنصر المتجر")} initial={card?.storeItemId}>
                      <option value="">{ui("بدون")}</option>
                      {data?.items
                        .filter((x) => x.kind === 'CARD')
                        .map((x) => (
                          <option key={x.id} value={x.id}>
                            {x.name}
                          </option>
                        ))}
                    </Select>
                    <Input
                      name="minimumXp"
                      label={ui("حد XP الأدنى")}
                      type="number"
                      initial={card?.minimumXp}
                      required={false}
                    />
                    <Input
                      name="minimumLessons"
                      label={ui("الدروس المكتملة")}
                      type="number"
                      initial={card?.minimumLessons}
                      required={false}
                    />
                    <Input
                      name="minimumGames"
                      label={ui("الألعاب المكتملة")}
                      type="number"
                      initial={card?.minimumGames}
                      required={false}
                    />
                    <Select
                      name="badgeIds"
                      label={ui("الإنجازات المطلوبة")}
                      initial={card?.requiredBadgeIds}
                      multiple
                    >
                      {data?.badges.map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.name}
                        </option>
                      ))}
                    </Select>
                    <Check name="published" label={ui("منشورة")} initial={card?.published} />
                  </>
                )}
                {modal === 'assign' && (
                  <Select name="courseId" label={ui("دورة مرتبطة بالعالم")}>
                    <option value="">{ui("اختر الدورة")}</option>
                    {data?.courses
                      .filter((c) =>
                        data.worlds
                          .find((w) => w.id === game?.worldId)
                          ?.courses.some((x: Row) => x.courseId === c.id)
                      )
                      .map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.title}
                        </option>
                      ))}
                  </Select>
                )}
                {modal === 'rank' && (
                  <>
                    <Input name="name" label={ui("اسم الرتبة")} initial={rank?.name} />
                    <Input name="description" label={ui("الوصف")} initial={rank?.description} />
                    <Input
                      name="minimumXp"
                      label={ui("حد XP الأدنى")}
                      type="number"
                      initial={rank?.minimumXp}
                    />
                    <Check name="published" label={ui("منشورة")} initial={rank?.published} />
                  </>
                )}
                <button className={`${gold} sm:col-span-2`} disabled={busy}>
                  {ui("حفظ")}
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
