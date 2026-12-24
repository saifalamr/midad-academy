'use client';
import Image from 'next/image';
import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../AuthProvider';
import { gameFetch } from './data';

type Audio = { id: string; label: string; url: string; verifiedAt: string | null };
type World = { id: string; title: string; allowedLevels: string[]; courses: { courseId: string }[]; publishedAt: string | null };
type Game = { id: string; title: string; type: string; worldId: string; versions: { version: number; publishedAt: string | null }[] };
type Manage = { worlds: World[]; courses: { id: string; title: string }[]; games: Game[]; audio: Audio[] };
type Choice = { id: string; label: string; imageUrl: string; audioUrl: string };
type Pair = { id: string; word: string; imageUrl: string; audioUrl: string };
type Question = { id: string; prompt: string; points: number; promptAudioUrl: string; answerId: string; options: Choice[]; pairs: Pair[] };
type Template = 'LETTER_RECOGNITION' | 'LISTENING_SOUND' | 'WORD_MATCHING';
const newQuestion = (): Question => ({ id: crypto.randomUUID(), prompt: '', points: 1, promptAudioUrl: '', answerId: '', options: [{ id: crypto.randomUUID(), label: '', imageUrl: '', audioUrl: '' }, { id: crypto.randomUUID(), label: '', imageUrl: '', audioUrl: '' }], pairs: [{ id: crypto.randomUUID(), word: '', imageUrl: '', audioUrl: '' }, { id: crypto.randomUUID(), word: '', imageUrl: '', audioUrl: '' }] });

export default function GameCityAdmin() {
  const { user } = useAuth();
  const [manage, setManage] = useState<Manage | null>(null);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [worldTitle, setWorldTitle] = useState('');
  const [worldDescription, setWorldDescription] = useState('');
  const [worldSlug, setWorldSlug] = useState('');
  const [levels, setLevels] = useState('');
  const [worldCourses, setWorldCourses] = useState<string[]>([]);
  const [worldId, setWorldId] = useState('');
  const [existingGameId, setExistingGameId] = useState('');
  const [template, setTemplate] = useState<Template>('LETTER_RECOGNITION');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [instructions, setInstructions] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [rewardXp, setRewardXp] = useState('');
  const [rewardCoins, setRewardCoins] = useState('');
  const [rewardCoursePoints, setRewardCoursePoints] = useState('');
  const [assignCourseId, setAssignCourseId] = useState('');
  const [questions, setQuestions] = useState<Question[]>([]);
  const refresh = useCallback(async () => {
    const response = await gameFetch('/manage'); const body = await response.json();
    if (!response.ok) throw new Error(body.error || 'تعذر تحميل إدارة الألعاب');
    setManage(body.data);
  }, []);
  useEffect(() => { setQuestions((old) => old.length ? old : [newQuestion()]); }, []);
  useEffect(() => { if (user?.role === 'ADMIN') refresh().catch((cause) => setError(String(cause))); }, [user, refresh]);
  const api = async (path: string, method: string, body?: unknown) => {
    const response = await gameFetch(path, { method, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
    const json = await response.json();
    if (!response.ok) throw new Error(json.error || `Request failed: ${response.status}`);
    return json.data;
  };
  const upload = async (file: File, audio: boolean) => {
    const form = new FormData(); form.append('file', file);
    const response = await fetch(audio ? '/api/game-city/audio/upload' : '/api/upload', { method: 'POST', credentials: 'include', body: form });
    const body = await response.json();
    if (!response.ok) throw new Error(body.error || 'تعذر رفع الملف');
    await refresh();
    return body.data.url as string;
  };
  const mutateQuestion = (index: number, patch: Partial<Question>) => setQuestions((old) => old.map((item, position) => position === index ? { ...item, ...patch } : item));
  const mutateChoice = (index: number, choiceId: string, patch: Partial<Choice>) => mutateQuestion(index, { options: questions[index].options.map((choice) => choice.id === choiceId ? { ...choice, ...patch } : choice) });
  const mutatePair = (index: number, pairId: string, patch: Partial<Pair>) => mutateQuestion(index, { pairs: questions[index].pairs.map((pair) => pair.id === pairId ? { ...pair, ...patch } : pair) });
  const createWorld = async () => {
    setBusy(true); setError(''); setMessage('');
    try {
      const world = await api('/worlds', 'POST', { slug: worldSlug, title: worldTitle, description: worldDescription, allowedLevels: levels.split(',').map((value) => value.trim()).filter(Boolean), courseIds: worldCourses });
      await api(`/worlds/${world.id}/publish`, 'POST');
      await refresh(); setWorldId(world.id); setMessage('نُشر العالم التعليمي.');
    } catch (cause) { setError(cause instanceof Error ? cause.message : String(cause)); }
    finally { setBusy(false); }
  };
  const publishGame = async () => {
    setBusy(true); setError(''); setMessage('');
    try {
      const target = existingGameId ? manage?.games.find((game) => game.id === existingGameId) : null;
      const selectedType = target?.type || template;
      const game = target || await api('/games', 'POST', { worldId, type: selectedType, title, description, instructions, imageUrl: imageUrl || null });
      const content = { type: selectedType, items: questions.map((question) => selectedType === 'WORD_MATCHING' ? { id: question.id, prompt: question.prompt, points: question.points, pairs: question.pairs.map((pair) => ({ id: pair.id, word: pair.word, imageUrl: pair.imageUrl, ...(pair.audioUrl ? { audioUrl: pair.audioUrl } : {}) })) } : { id: question.id, prompt: question.prompt, points: question.points, ...(question.promptAudioUrl ? { promptAudioUrl: question.promptAudioUrl } : {}), options: question.options.map((choice) => ({ id: choice.id, label: choice.label, ...(choice.imageUrl ? { imageUrl: choice.imageUrl } : {}), ...(choice.audioUrl ? { audioUrl: choice.audioUrl } : {}) })), answerId: question.answerId }) };
      const reward = [rewardXp, rewardCoins, rewardCoursePoints].every((value) => value !== '') ? { xp: Number(rewardXp), coins: Number(rewardCoins), coursePoints: Number(rewardCoursePoints) } : undefined;
      const version = await api(`/games/${game.id}/versions`, 'POST', { content, ...(reward ? { reward } : {}) });
      await api(`/games/${game.id}/versions/${version.version}/publish`, 'POST');
      if (assignCourseId) await api(`/games/${game.id}/assignments/${assignCourseId}`, 'POST');
      await refresh(); setExistingGameId(''); setQuestions([newQuestion()]); setMessage(`نُشرت النسخة ${version.version} من اللعبة. يمكن إنشاء لعبة أخرى الآن.`);
    } catch (cause) { setError(cause instanceof Error ? cause.message : String(cause)); }
    finally { setBusy(false); }
  };
  if (user?.role !== 'ADMIN') return <main role="alert">إدارة الألعاب متاحة للإدارة فقط.</main>;
  const verifiedAudio = manage?.audio.filter((asset) => asset.verifiedAt) ?? [];
  const selectedWorld = manage?.worlds.find((world) => world.id === worldId);
  return <main dir="rtl" className="midad wrap py-8 space-y-6"><h1 className="text-3xl font-bold">إدارة مدينة الألعاب</h1><p>أنشئ عوالم وألعاباً وأسئلة متعددة من القوالب الجاهزة. تُراجع ملفات النطق قبل النشر.</p>{error && <p role="alert" className="p-4 rounded-xl bg-red-100 text-red-900">{error}</p>}{message && <p role="status" className="p-4 rounded-xl bg-green-100 text-green-900">{message}</p>}
    <section className="rounded-2xl bg-white p-6 space-y-4"><h2 className="text-xl font-bold">العوالم والدورات</h2><div className="grid md:grid-cols-2 gap-3"><label>معرّف العالم<input className="w-full border rounded-lg p-2" value={worldSlug} onChange={(event) => setWorldSlug(event.target.value)} placeholder="letters-world" /></label><label>اسم العالم<input className="w-full border rounded-lg p-2" value={worldTitle} onChange={(event) => setWorldTitle(event.target.value)} /></label><label>الوصف<input className="w-full border rounded-lg p-2" value={worldDescription} onChange={(event) => setWorldDescription(event.target.value)} /></label><label>المستويات المعتمدة (مفصولة بفاصلة)<input className="w-full border rounded-lg p-2" value={levels} onChange={(event) => setLevels(event.target.value)} /></label></div><fieldset><legend>الدورات المسموح لها</legend><div className="flex flex-wrap gap-3">{manage?.courses.map((course) => <label key={course.id} className="flex items-center gap-1"><input type="checkbox" checked={worldCourses.includes(course.id)} onChange={(event) => setWorldCourses((old) => event.target.checked ? [...old, course.id] : old.filter((id) => id !== course.id))} />{course.title}</label>)}</div></fieldset><button type="button" disabled={busy} onClick={() => void createWorld()} className="btn btn-gold">إنشاء ونشر العالم</button></section>
    <section className="rounded-2xl bg-white p-6 space-y-4"><h2 className="text-xl font-bold">التسجيلات الصوتية الموثّقة</h2><label className="block">ارفع نطقاً عربياً أصلياً<input type="file" accept="audio/mpeg,audio/wav,audio/ogg,audio/webm,audio/mp4" className="block mt-2" onChange={(event) => { const file = event.target.files?.[0]; if (file) upload(file, true).then(() => setMessage('رُفع الصوت. استمع إليه ثم وثّقه.')).catch((cause) => setError(String(cause))); }} /></label><div className="space-y-2">{manage?.audio.map((asset) => <div key={asset.id} className="flex flex-wrap items-center gap-3 border rounded-lg p-2"><span>{asset.label}</span><audio src={asset.url} controls preload="none" />{asset.verifiedAt ? <span>موثّق</span> : <button type="button" onClick={() => { api(`/audio/${asset.id}/verify`, 'POST').then(refresh).catch((cause) => setError(String(cause))); }} className="btn">توثيق النطق بعد المراجعة</button>}</div>)}</div></section>
    <section className="rounded-2xl bg-white p-6 space-y-5"><h2 className="text-xl font-bold">تأليف لعبة</h2><div className="grid md:grid-cols-2 gap-3"><label>العالم<select className="w-full border rounded-lg p-2" value={worldId} onChange={(event) => setWorldId(event.target.value)}><option value="">اختر عالماً</option>{manage?.worlds.map((world) => <option key={world.id} value={world.id}>{world.title}</option>)}</select></label><label>تحديث لعبة منشورة (اختياري)<select className="w-full border rounded-lg p-2" value={existingGameId} onChange={(event) => { setExistingGameId(event.target.value); const game = manage?.games.find((candidate) => candidate.id === event.target.value); if (game) { setWorldId(game.worldId); setTemplate(game.type as Template); } }}><option value="">لعبة جديدة</option>{manage?.games.filter((game) => ['LETTER_RECOGNITION', 'LISTENING_SOUND', 'WORD_MATCHING'].includes(game.type)).map((game) => <option key={game.id} value={game.id}>{game.title}</option>)}</select></label><label>القالب<select disabled={Boolean(existingGameId)} className="w-full border rounded-lg p-2" value={template} onChange={(event) => setTemplate(event.target.value as Template)}><option value="LETTER_RECOGNITION">تمييز الحروف</option><option value="LISTENING_SOUND">الاستماع والصوت</option><option value="WORD_MATCHING">مطابقة الكلمات والصور</option></select></label><label>عنوان اللعبة<input className="w-full border rounded-lg p-2" value={title} onChange={(event) => setTitle(event.target.value)} /></label><label>الوصف<input className="w-full border rounded-lg p-2" value={description} onChange={(event) => setDescription(event.target.value)} /></label><label>التعليمات<input className="w-full border rounded-lg p-2" value={instructions} onChange={(event) => setInstructions(event.target.value)} /></label><label>صورة الغلاف<input type="file" accept="image/*" className="block" onChange={(event) => { const file = event.target.files?.[0]; if (file) upload(file, false).then(setImageUrl).catch((cause) => setError(String(cause))); }} />{imageUrl && <small>{imageUrl}</small>}</label><label>التعيين للدورة<select className="w-full border rounded-lg p-2" value={assignCourseId} onChange={(event) => setAssignCourseId(event.target.value)}><option value="">اختر دورة</option>{manage?.courses.filter((course) => selectedWorld?.courses.some((link) => link.courseId === course.id)).map((course) => <option key={course.id} value={course.id}>{course.title}</option>)}</select></label><label>XP عند الإكمال<input type="number" min="0" className="w-full border rounded-lg p-2" value={rewardXp} onChange={(event) => setRewardXp(event.target.value)} /></label><label>العملات عند الإكمال<input type="number" min="0" className="w-full border rounded-lg p-2" value={rewardCoins} onChange={(event) => setRewardCoins(event.target.value)} /></label><label>نقاط الدورة عند الإكمال<input type="number" min="0" className="w-full border rounded-lg p-2" value={rewardCoursePoints} onChange={(event) => setRewardCoursePoints(event.target.value)} /></label></div>
    {questions.map((question, index) => <fieldset key={question.id} className="rounded-xl border p-4 space-y-3"><legend className="font-bold">السؤال {index + 1}</legend><div className="grid md:grid-cols-2 gap-3"><label>النص أو الحرف<input className="w-full border rounded-lg p-2" value={question.prompt} onChange={(event) => mutateQuestion(index, { prompt: event.target.value })} /></label><label>نقاط السؤال {template === 'WORD_MATCHING' ? 'لكل زوج' : ''}<input type="number" min="1" max="1000" className="w-full border rounded-lg p-2" value={question.points} onChange={(event) => mutateQuestion(index, { points: Number(event.target.value) })} /></label></div>{template === 'LISTENING_SOUND' || template === 'LETTER_RECOGNITION' ? <><label>صوت السؤال الموثّق<select className="w-full border rounded-lg p-2" value={question.promptAudioUrl} onChange={(event) => mutateQuestion(index, { promptAudioUrl: event.target.value })}><option value="">{template === 'LISTENING_SOUND' ? 'اختر صوتاً موثّقاً' : 'بدون صوت'}</option>{verifiedAudio.map((asset) => <option key={asset.id} value={asset.url}>{asset.label}</option>)}</select></label><div className="grid md:grid-cols-2 gap-3">{question.options.map((choice) => <div key={choice.id} className="border rounded-xl p-3 space-y-2"><label className="flex items-center gap-2"><input type="radio" name={`answer-${question.id}`} checked={question.answerId === choice.id} onChange={() => mutateQuestion(index, { answerId: choice.id })} />الإجابة الصحيحة</label><input placeholder="نص الخيار" className="w-full border rounded-lg p-2" value={choice.label} onChange={(event) => mutateChoice(index, choice.id, { label: event.target.value })} /><label>الصورة<input type="file" accept="image/*" className="block" onChange={(event) => { const file = event.target.files?.[0]; if (file) upload(file, false).then((url) => mutateChoice(index, choice.id, { imageUrl: url })).catch((cause) => setError(String(cause))); }} /></label>{choice.imageUrl && <Image width={80} height={80} unoptimized loading="eager" src={choice.imageUrl} alt="" className="w-20 h-20 object-cover" />}<label>صوت الخيار الموثّق<select className="w-full border rounded-lg p-2" value={choice.audioUrl} onChange={(event) => mutateChoice(index, choice.id, { audioUrl: event.target.value })}><option value="">بدون صوت</option>{verifiedAudio.map((asset) => <option key={asset.id} value={asset.url}>{asset.label}</option>)}</select></label></div>)}</div><button type="button" className="btn" onClick={() => mutateQuestion(index, { options: [...question.options, { id: crypto.randomUUID(), label: '', imageUrl: '', audioUrl: '' }] })}>إضافة خيار</button></> : <div className="space-y-3">{question.pairs.map((pair) => <div key={pair.id} className="grid md:grid-cols-2 gap-3 border rounded-xl p-3"><input placeholder="الكلمة العربية" className="border rounded-lg p-2" value={pair.word} onChange={(event) => mutatePair(index, pair.id, { word: event.target.value })} /><label>صورتها<input type="file" accept="image/*" className="block" onChange={(event) => { const file = event.target.files?.[0]; if (file) upload(file, false).then((url) => mutatePair(index, pair.id, { imageUrl: url })).catch((cause) => setError(String(cause))); }} />{pair.imageUrl && <Image width={80} height={80} unoptimized loading="eager" src={pair.imageUrl} alt="" className="w-20 h-20 object-cover" />}</label><label>نطق الكلمة الموثّق<select className="w-full border rounded-lg p-2" value={pair.audioUrl} onChange={(event) => mutatePair(index, pair.id, { audioUrl: event.target.value })}><option value="">بدون صوت</option>{verifiedAudio.map((asset) => <option key={asset.id} value={asset.url}>{asset.label}</option>)}</select></label></div>)}<button type="button" className="btn" onClick={() => mutateQuestion(index, { pairs: [...question.pairs, { id: crypto.randomUUID(), word: '', imageUrl: '', audioUrl: '' }] })}>إضافة زوج</button></div>}<button type="button" className="btn" onClick={() => setQuestions((old) => old.filter((_, position) => position !== index))} disabled={questions.length === 1}>حذف السؤال</button></fieldset>)}<div className="flex flex-wrap gap-3"><button type="button" className="btn" onClick={() => setQuestions((old) => [...old, newQuestion()])}>إضافة سؤال</button><button type="button" disabled={busy || !worldId} className="btn btn-gold" onClick={() => void publishGame()}>إنشاء اللعبة ونشر الأسئلة وتعيين الدورة</button></div></section>
  </main>;
}
