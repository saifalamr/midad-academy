'use client';
import Link from 'next/link';
import { useState } from 'react';
import { FlowShell, ParentGate, useParentChildren, useFlowParams } from '@/components/EnrollmentFlow';

export default function PlacementIntroPage() {
  const params = useFlowParams();
  const { children } = useParentChildren();
  const [child, setChild] = useState('');
  const chosen = child || params?.get('child') || '';
  const course = params?.get('course') || '';
  return <FlowShell variant="placement-intro" eyebrow="تحديد المستوى · خطوة اختيارية" title="اكتشف مستوى طفلك في العربية بمتعة" eyebrowEn="Free optional placement" titleEn="Discover your child’s Arabic level through play"><div className="flow-hero"><div><p>اختبار تفاعلي مجاني يساعد المعلم على التعرف إلى مستوى طفلك. يراجع المعلم النتائج ويقترح المستوى المناسب.</p><ul><li>مجاني تماماً</li><li>يمكن حجز تقييم مع معلم عند الحاجة</li><li>يمكن التسجيل في الدورة مباشرة دون اختبار</li></ul><ParentGate><label className="flow-label">اختر الطفل<select value={chosen} onChange={e => setChild(e.target.value)}><option value="">اختر طفلاً</option>{children.map(c => <option key={c.id} value={c.id}>{c.user.name}</option>)}</select></label>{chosen && <div className="flow-actions"><Link className="course-primary" href={`/placement/test?child=${encodeURIComponent(chosen)}${course ? `&course=${encodeURIComponent(course)}` : ''}`}>ابدأ الاختبار المجاني</Link><Link className="course-secondary" href={`/placement/book?child=${encodeURIComponent(chosen)}`}>احجز تقييم معلم</Link></div>}</ParentGate><Link className="course-back" href={course ? `/catalog/${encodeURIComponent(course)}` : '/catalog'}>التسجيل مباشرة دون اختبار</Link></div><img src="/stitch/hero_mascot_art.png" alt="طفل مداد والثعلب" /></div></FlowShell>;
}
