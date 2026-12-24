'use client';
import {levelLabel,formatNumber} from '@/components/shared/locale';

import Image from 'next/image';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { CatalogShell, courseArtwork, priceLabel, useCatalog } from '@/components/CourseDiscovery';

export default function CourseDetailsPage() {
  const { id } = useParams<{ id: string }>();
  const { courses, state, retry } = useCatalog();
  const course = courses.find(c => c.id === id);
  return <CatalogShell>{en => <main className="course-discovery-main course-details">
    <Link className="course-back" href="/catalog">{en ? '← All courses' : '→ جميع الدورات'}</Link>
    {state === 'loading' && <p role="status">{en ? 'Loading course…' : 'جارٍ تحميل الدورة…'}</p>}
    {state === 'error' && <div className="course-state" role="alert"><p>{en ? 'Course details could not be loaded.' : 'تعذر تحميل تفاصيل الدورة.'}</p><button onClick={retry}>{en ? 'Try again' : 'إعادة المحاولة'}</button></div>}
    {state === 'ready' && !course && <div className="course-state"><h1>{en ? 'Course not found' : 'الدورة غير موجودة'}</h1><Link href="/catalog">{en ? 'Browse courses' : 'استعرض الدورات'}</Link></div>}
    {course && <div className="course-details-grid"><div className="course-details-body"><section className="course-details-hero">{courseArtwork(course) && <Image width={224} height={176} unoptimized loading="eager" src={courseArtwork(course)!} alt="" />}<div><span className="course-pill">{course.ageGroup} {en ? 'years' : 'سنوات'}</span><h1 dir="auto">{course.title}</h1><p dir="auto">{course.description}</p></div></section><section className="course-details-section"><h2>{en ? 'About this course' : 'ماذا سيتعلم طفلك في هذه الدورة؟'}</h2><p dir="auto">{course.description}</p><p>{en ? 'Level' : 'المستوى'}: {levelLabel(course.level || "",en) || (en ? 'Ask the academy' : 'استفسر من الأكاديمية')}</p></section><section className="course-details-section"><h2>{en ? 'Teacher and schedule' : 'المعلم والمواعيد'}</h2><p>{course.teacherName}</p>{course.sessions.length ? <ul>{course.sessions.map(s => <li key={s.scheduledAt}>{new Intl.DateTimeFormat(en?'en':'ar',{dateStyle:'medium',timeStyle:'short',timeZone:course.timeZone}).format(new Date(s.scheduledAt))} · {formatNumber(en?'en':'ar',s.durationMinutes)} {en ? 'minutes' : 'دقيقة'}</li>)}</ul> : <p>{en ? 'Upcoming sessions will be announced.' : 'سيتم الإعلان عن المواعيد القادمة.'}</p>}<small>{course.timeZone}</small></section></div><aside className="course-details-aside"><h2>{en ? 'Enrollment' : 'التسجيل في الدورة'}</h2><div className="course-details-price"><strong>{priceLabel(course,en)}</strong><span>{course.availableSeats > 0 ? (en ? `${formatNumber(en?'en':'ar',course.availableSeats)} seats available` : `${formatNumber(en?'en':'ar',course.availableSeats)} مقاعد متاحة`) : (en ? 'Waitlist' : 'قائمة الانتظار')}</span></div><p>{en ? 'Placement is optional. An application is reviewed by the academy before a seat is confirmed.' : 'تحديد المستوى اختياري. تراجع الأكاديمية طلب التسجيل قبل تأكيد المقعد.'}</p><Link className="course-primary" href={`/select-child?course=${encodeURIComponent(course.id)}`}>{en ? 'Select child' : 'اختر الطفل للتسجيل'}</Link><Link className="course-secondary" href="/placement">{en ? 'Ask about placement' : 'استفسر عن تحديد المستوى'}</Link></aside></div>}
  </main>}</CatalogShell>;
}
