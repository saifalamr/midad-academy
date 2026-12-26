'use client';
import LanguageSwitcher from '@/components/shared/LanguageSwitcher';
import {enrollmentError} from '@/lib/enrollment-errors';
import {formatNumber} from '@/components/shared/locale';
import Image from 'next/image';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { academyApi } from '@/lib/academy-workflow';
import { ParentGate, useFlowParams } from '@/components/EnrollmentFlow';
import { useAuthLanguage } from '@/components/Phase2Auth';
type Question = { id: string; prompt: string; stimulus: string | null; choices: string[]; images: string[] | null };
export default function PlacementTestPage() {
  const params = useFlowParams(); const router = useRouter(); const { language } = useAuthLanguage(); const en = language === 'en';
  const child = params?.get('child') || ''; const course = params?.get('course') || '';
  const [loaded,setLoaded]=useState(false); const [questions,setQuestions] = useState<Question[]>([]); const [index,setIndex] = useState(0); const [answers,setAnswers] = useState<Record<string,number>>({}); const [error,setError] = useState(''); const [busy,setBusy] = useState(false);
  useEffect(() => { academyApi<Question[]>('/placement/questions').then(items=>{setQuestions(items);setLoaded(true);}).catch(e => setError(e.message)); }, []);
  const q = questions[index];
  async function submit() { if (!child) { setError(en ? 'Choose a child first.' : 'اختر طفلاً أولاً'); return; } setBusy(true); setError(''); try { const attempt=await academyApi<{id:string}>('/placement/attempts','POST',{studentId:child,...(course?{courseId:course}:{}),answers:questions.map(item=>({questionId:item.id,choice:answers[item.id]}))});router.push(`/placement/results?attempt=${encodeURIComponent(attempt.id)}`); } catch(e) {setError(e instanceof Error?e.message:(en?'Could not save the assessment.':'تعذر حفظ التقييم'));} finally {setBusy(false);} }
  function skip() { if (index < questions.length-1) setIndex(index+1); else { const first=questions.findIndex(item=>answers[item.id]===undefined); if (first>=0) setIndex(first); else void submit(); } }
  return <div className="placement-test-screen" dir={en?'ltr':'rtl'} lang={language}><ParentGate><header className="placement-test-top"><Link href="/placement" aria-label={en?'Close test':'إغلاق الاختبار'}>×</Link><div className="placement-test-meter"><progress aria-label={en?'Assessment progress':'تقدم التقييم'} value={index+1} max={questions.length||1} /><span>{formatNumber(language,index+1)} / {formatNumber(language,questions.length||0)}</span></div><LanguageSwitcher /></header>{error&&<p role="alert">{enrollmentError(error,en)}</p>}{!q&&!error&&<p role="status">{loaded?(en?'No assessment questions have been published yet.':'لم تُنشر أسئلة التقييم بعد.'):en?'Loading questions…':'جارٍ تحميل الأسئلة…'}</p>}{q&&<main className="placement-test-content"><h1><button type="button" aria-label={en?'Listen to question':'استمع للسؤال'} onClick={()=>{if(!window.speechSynthesis){setError(en?'Audio is unavailable in this browser.':'الصوت غير متاح في هذا المتصفح');return;}window.speechSynthesis.cancel();const utterance=new SpeechSynthesisUtterance(q.stimulus||q.prompt);utterance.lang='ar-SA';window.speechSynthesis.speak(utterance);}}>♪</button><bdi>{q.prompt}</bdi></h1>{q.stimulus&&<p className="placement-test-word" dir="auto">« {q.stimulus} »</p>}<div className="placement-test-cards">{q.choices.map((choice,i)=><button type="button" key={i} className={answers[q.id]===i?'selected':''} onClick={()=>setAnswers(a=>({...a,[q.id]:i}))}>{q.images?.[i]&&<Image width={160} height={160} unoptimized loading="eager" src={q.images[i]} alt="" />}<strong dir="auto">{choice}</strong></button>)}</div><div className="placement-test-bottom"><button type="button" className="course-secondary" onClick={skip}>{en?'Skip question':'تخطي السؤال'}</button>{index<questions.length-1?<button type="button" className="course-primary" disabled={answers[q.id]===undefined} onClick={()=>setIndex(index+1)}>{en?'Next':'التالي'}</button>:<button type="button" className="course-primary" disabled={busy||questions.some(item=>answers[item.id]===undefined)} onClick={submit}>{busy?(en?'Submitting…':'جارٍ الحفظ…'):(en?'Send to teacher':'إرسال التقييم للمعلم')}</button>}</div></main>}</ParentGate></div>;
}
