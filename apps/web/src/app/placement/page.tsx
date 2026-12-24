'use client';
import Image from 'next/image';
import Link from 'next/link';
import { useState } from 'react';
import { FlowShell, ParentGate, useParentChildren, useFlowParams } from '@/components/EnrollmentFlow';

export default function PlacementIntroPage() {
  const params = useFlowParams();
  const { children } = useParentChildren();
  const [child, setChild] = useState('');
  const chosen = child || params?.get('child') || '';
  const course = params?.get('course') || '';
  return <FlowShell variant="placement-intro" eyebrow="تحديد المستوى · خطوة اختيارية" title="اكتشف مستوى طفلك في العربية بمتعة" eyebrowEn="Free optional placement" titleEn="Discover your child’s Arabic level through play">{en => <div className="flow-hero"><div><p>{en ? 'A free interactive assessment helps the teacher understand your child’s Arabic level. The teacher reviews the answers and recommends a suitable level.' : 'اختبار تفاعلي مجاني يساعد المعلم على التعرف إلى مستوى طفلك. يراجع المعلم النتائج ويقترح المستوى المناسب.'}</p><ul><li>{en ? 'Completely free' : 'مجاني تماماً'}</li><li>{en ? 'Book a teacher assessment if needed' : 'يمكن حجز تقييم مع معلم عند الحاجة'}</li><li>{en ? 'Enroll directly without a test' : 'يمكن التسجيل في الدورة مباشرة دون اختبار'}</li></ul><ParentGate><label className="flow-label">{en ? 'Choose a child' : 'اختر الطفل'}<select value={chosen} onChange={e => setChild(e.target.value)}><option value="">{en ? 'Choose a child' : 'اختر طفلاً'}</option>{children.map(c => <option key={c.id} value={c.id}>{c.user.name}</option>)}</select></label>{chosen && <div className="flow-actions"><Link className="course-primary" href={`/placement/test?child=${encodeURIComponent(chosen)}${course ? `&course=${encodeURIComponent(course)}` : ''}`}>{en ? 'Start free assessment' : 'ابدأ الاختبار المجاني'}</Link><Link className="course-secondary" href={`/placement/book?child=${encodeURIComponent(chosen)}`}>{en ? 'Book a teacher assessment' : 'احجز تقييم معلم'}</Link></div>}</ParentGate><Link className="course-back" href={course ? `/catalog/${encodeURIComponent(course)}` : '/catalog'}>{en ? 'Enroll without a test' : 'التسجيل مباشرة دون اختبار'}</Link></div><Image width={951} height={694} sizes="(max-width: 768px) 100vw, 50vw" loading="eager" src="/stitch/hero_mascot_art.png" alt={en ? 'MIDAD child and fox' : 'طفل مداد والثعلب'} /></div>}</FlowShell>;
}
