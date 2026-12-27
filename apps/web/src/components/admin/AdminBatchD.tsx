'use client';
import { RefundActions } from './RefundActions';
import AccountMenu from '@/components/shared/AccountMenu';
import LanguageSwitcher from '@/components/shared/LanguageSwitcher';
import { useAdminLabels } from '@/components/admin/admin-labels';
import MidadLogo from '@/components/MidadLogo';
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { API_URL } from '@/lib/config';
import './admin-stitch.css';

type Row = Record<string, any>;
type Amounts=Record<string,number>;
type Data = { waived:Amounts; pending:Amounts; manual:Amounts; partial:Amounts; full:Amounts; underReview:Amounts; monthly:Amounts; net:Amounts; refunded:Amounts; byFormat:Record<string,Amounts>; manualIds:string[]; refunds:Row[]; currencies:string[]; timeZone:string|null; payments: Row[]; applications: Row[]; enrollments: Row[]; consents: Row[]; invoices: Row[]; courses: Row[]; coupons: Row[]; verified: Row[]; totals: Record<string, number> };
const pages = ['finance', 'payments', 'subscriptions', 'coupons'];
const titles = ['لوحة الإدارة المالية', 'إدارة المدفوعات والفواتير', 'إدارة الاشتراكات والباقات', 'إدارة الخصومات والكوبونات'];
const descriptions = ['مراقبة إيرادات الاشتراكات والمدفوعات والاستردادات. ملاحظة: تتم إدارة مستحقات المعلمين خارج المنصة.', 'سجل العمليات المالية، وسائل الدفع، حالة التحصيل، ومعالجة طلبات الاسترداد.', 'إدارة باقات الاشتراك وحدود التجديد والموافقات الفعلية.', 'إنشاء أكواد الخصم الترويجية وحدود الاستخدام. تطبيق الخصومات في الدفع ينتظر اعتماد القواعد.'];
const link = (s: string) => `/admin?screen=${s}`;
const cls = 'bg-light-surface-container-lowest dark:bg-dark-surface-container rounded-2xl border border-light-outline-variant/50 dark:border-dark-outline-variant/50';
const input = 'min-h-10 w-full rounded-xl border border-light-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container px-gutter-sm font-body text-body-md';
const icon = (s: string) => <span className="material-symbols-outlined" aria-hidden="true">{s}</span>;
async function api<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
  const response = await fetch(`${API_URL}${path}`, { method, cache: 'no-store', headers: { ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}), Authorization: `Bearer ${localStorage.getItem('token') ?? sessionStorage.getItem('token') ?? ''}` }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
  const json = await response.json();
  if (!response.ok) throw new Error(json.issues?.[0]?.message || json.error || 'تعذر إتمام العملية');
  return json.data as T;
}
export function AdminBatchD() {
  const { errorText, ui, dir, language, code, number } = useAdminLabels();
  const t=(ar:string,en:string)=>language==='ar'?ar:en;
  const money = (v: number, currency: string) => `${number(Number(v))} ${currency}`;
  const date = (v: string | null) => v ? new Date(v).toLocaleDateString(language === 'ar' ? 'ar-SA' : 'en',{timeZone:data?.timeZone??undefined}) : '—';
  const screen = useSearchParams().get('screen') || 'finance';
  const index = Math.max(0, pages.indexOf(screen));
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [editing, setEditing] = useState<Row | null>(null);
  const load = useCallback(async () => { try { setData(await api<Data>('/api/admin/batch-d/overview')); setError(''); } catch (e) { setError((e as Error).message); } }, []);
  useEffect(() => { void load(); }, [load]);
  async function submit(path:string,body:object){
    setNotice(''); setError('');
    await api(path,'POST',body);
    setNotice(t('تم تحديث السجل المالي','Financial record updated'));
    await load();
  }
  async function saveCoupon(form: FormData) {
    try {
      const body = { code: String(form.get('code') || '').toUpperCase(), description: String(form.get('description') || ''), kind: String(form.get('kind')), value: Number(form.get('value')), currency: form.get('currency') || null, courseId: form.get('courseId') || null, startsAt: form.get('startsAt') ? new Date(String(form.get('startsAt'))).toISOString() : null, endsAt: form.get('endsAt') ? new Date(String(form.get('endsAt'))).toISOString() : null, maxRedemptions: form.get('maxRedemptions') ? Number(form.get('maxRedemptions')) : null, published: form.get('published') === 'on' };
      await api(`/api/admin/batch-d/coupons${editing ? `/${editing.id}` : ''}`, editing ? 'PUT' : 'POST', body); setEditing(null); setNotice('تم حفظ إعداد الكوبون'); await load();
    } catch (e) { setError((e as Error).message); }
  }
  async function saveCourse(form: FormData, course: Row) {
    try {
      await api(`/api/admin/courses/${course.id}`, 'PATCH', { currency:String(form.get('currency')),price: Number(form.get('price')), billingPeriod: String(form.get('billingPeriod')), includedLessons: form.get('includedLessons') ? Number(form.get('includedLessons')) : null, subscriptionEndsAt: form.get('subscriptionEndsAt')===course.subscriptionEndsAt?.slice(0,10)?course.subscriptionEndsAt:form.get('subscriptionEndsAt') ? new Date(String(form.get('subscriptionEndsAt'))).toISOString() : null, renewalOpenAt: form.get('renewalOpenAt')===course.renewalOpenAt?.slice(0,10)?course.renewalOpenAt:form.get('renewalOpenAt') ? new Date(String(form.get('renewalOpenAt'))).toISOString() : null, renewalCourseId: form.get('renewalCourseId') || null });
      setEditing(null); setNotice('تم تحديث شروط الدورة'); await load();
    } catch (e) { setError((e as Error).message); }
  }
  function printReceipt(form:HTMLFormElement){
    const values=new FormData(form);
    const id=String(values.get('paymentId'));
    const row=eligible.find(p=>p.id===id)??manual.find(a=>'application:'+a.id===id);
    const receipt=String(values.get('invoiceNumber')||'').trim();
    if(!row||receipt.length<3){setError(t('اختر الدفعة وأدخل رقم الإيصال','Choose a payment and enter a receipt number'));return}
    const frame=document.createElement('iframe');
    frame.style.cssText='position:fixed;left:-2000px;width:800px;height:1000px';
    document.body.appendChild(frame);
    const doc=frame.contentDocument!;
    doc.documentElement.lang=language;
    doc.documentElement.dir=dir;
    doc.title=receipt;
    doc.body.style.cssText='font:18px/1.7 sans-serif;padding:32px;color:#142c4a;overflow-wrap:anywhere';
    for(const text of [t('أكاديمية مداد • إيصال دفع','MIDAD Academy • Payment receipt'),receipt,row.user?.name??row.parent?.user?.name,row.course.title,money(row.amount??row.quotedAmount,row.currency),date(row.paidAt??row.createdAt),row.id,t('إيصال عادي غير ضريبي','Ordinary receipt, not a tax invoice')]){
      const line=doc.createElement('p');line.textContent=text;doc.body.appendChild(line);
    }
    frame.contentWindow!.print();
    window.setTimeout(()=>frame.remove(),60000);
  }
  async function uploadInvoice(form: FormData) {
    try {
      const file = form.get('pdf') as File; if (!file || file.type !== 'application/pdf') throw new Error('اختر ملف PDF');
      const pdfBase64 = await new Promise<string>((resolve, reject) => { const reader = new FileReader(); reader.onload = () => resolve(String(reader.result).split(',')[1]); reader.onerror = reject; reader.readAsDataURL(file); });
      const selected=String(form.get('paymentId'));
      await api('/api/parent/invoices', 'POST', { ...(selected.startsWith('application:')?{applicationId:selected.slice(12)}:{paymentId:selected}), invoiceNumber: String(form.get('invoiceNumber')), pdfBase64 });
      setNotice('تم حفظ الفاتورة المعتمدة'); await load();
    } catch (e) { setError((e as Error).message); }
  }
  async function download(id: string) {
    try {
      const response = await fetch(`${API_URL}/api/admin/batch-d/invoices/${id}/download`, { headers: { Authorization: `Bearer ${localStorage.getItem('token') ?? sessionStorage.getItem('token') ?? ''}` } });
      if (!response.ok) throw new Error('تعذر تنزيل الفاتورة'); const href = URL.createObjectURL(await response.blob()); const a = document.createElement('a'); a.href = href; a.download = `invoice-${id}.pdf`; a.click(); URL.revokeObjectURL(href);
    } catch (e) { setError((e as Error).message); }
  }
  function exportCsv() {
    if (!data) return;
    const rows = index===1 ? [
      ...data.payments.map(p=>[p.id,p.invoice?.invoiceNumber||'',p.user?.name||'',p.provider,p.amount,p.currency,p.requiresReview?'REVIEW':p.refunds.some((r:Row)=>r.state==='CONFIRMED')&&p.status==='COMPLETED'?'PARTIAL_REFUND':p.status,p.createdAt]),
      ...manual.map(a=>[a.id,'',a.parent.user.name,'APPLICATION',a.quotedAmount,a.currency,'PAID',a.paidAt]),
      ...data.refunds.map(r=>[r.id,'','','REFUND',-r.amount,r.currency,'CONFIRMED',r.date])
    ] : [
      ...data.verified.map(r=>[r.id,'','',r.source,r.amount,r.currency,'GROSS',r.date]),
      ...data.refunds.map(r=>[r.id,'','','REFUND',-r.amount,r.currency,'CONFIRMED',r.date])
    ];
    const csv = ['id,invoice,person,provider,amount,currency,status,date', ...rows.map(row=>row.map(cell=>{
      const value=String(cell??'').replaceAll('"','""');
      return '"'+(typeof cell==='string'&&/^[\s]*[=+@-]/.test(value)?"'":"")+value+'"';
    }).join(','))].join('\n');
    const href = URL.createObjectURL(new Blob(['\uFEFF',csv],{type:'text/csv;charset=utf-8'})); const a=document.createElement('a'); a.href=href; a.download=index===1?'midad-payments.csv':'midad-finance.csv'; a.click(); URL.revokeObjectURL(href);
  }
  const verified = data?.verified || [];
  const manual=data?.applications.filter(a=>data.manualIds.includes(a.id))??[];
  const eligible=data?.payments.filter(p=>p.status==='COMPLETED'&&!p.requiresReview&&!p.invoice)??[];
  const displayAmounts = (amounts: Record<string, number>) => Object.entries(amounts).map(([c,v]) => money(v,c)).join(language === 'ar' ? '، ' : ', ') || ui('لا توجد بيانات');
  const nav = [ ['overview',ui('نظرة عامة'),'dashboard'], ['users',ui('المستخدمون'),'group'], ['courses',ui('التعليم'),'school'], ['scheduling',ui('الجدولة والفصول'),'calendar_month'], ['game-city',ui('الألعاب والمكافآت'),'sports_esports'], ['finance',ui('المالية'),'payments'], ['communication',ui('التواصل والدعم'),'support_agent'], ['reports',ui('التقارير'),'bar_chart'], ['academy-settings',ui('إعدادات الأكاديمية'),'settings'], ['settings',ui('أمان الحساب'),'lock'] ];
  return <div dir={dir} className="admin-stitch min-h-screen flex flex-col bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface font-body antialiased">
    <header className="sticky top-0 z-30 bg-light-surface dark:bg-dark-surface border-b border-light-outline-variant/40"><div className="admin-action-bar max-w-[1440px] mx-auto px-page-margin lg:px-gutter-lg h-16 flex items-center justify-between gap-gutter-md"><div className="flex items-center gap-gutter-sm"><MidadLogo className="h-9 w-auto" /><span className="px-gutter-md py-0.5 rounded-full bg-primary-navy text-light-on-primary font-label text-label-sm">{ui("الإدارة")}</span></div><div className="flex gap-2"><LanguageSwitcher /><button type="button" onClick={() => index<2 ? exportCsv() : index===2 ? window.location.assign(link('course-builder')) : document.getElementById('coupon-form')?.scrollIntoView({behavior:'smooth'})} className={`min-h-10 px-gutter-md rounded-full font-label text-label-sm ${index<2?'border border-light-outline-variant text-primary-navy':'bg-primary-gold text-deep-navy'}`}>{[ui('تصدير التقرير المالي'),ui('تصدير الفواتير'),ui('+ باقة اشتراك جديدة'),ui('+ إنشاء كوبون خصم')][index]}</button>{pages.map((p,i)=><Link key={p} href={link(p)} className={`hidden sm:inline-flex min-h-10 px-gutter-md rounded-full border border-light-outline-variant items-center font-label text-label-sm ${i===index?'bg-soft-blue text-primary-navy':'text-primary-navy'}`}>{ui(titles[i])}</Link>)}</div><AccountMenu /></div></header>
    <div className="flex-1 max-w-[1440px] w-full mx-auto flex"><aside className="hidden lg:flex w-64 shrink-0 flex-col gap-gutter-xs p-gutter-md border-l border-light-outline-variant/40 bg-light-surface-container-lowest dark:bg-dark-surface-container">{nav.map(([p,t,i])=><Link key={p} href={link(p)} className={`flex items-center gap-gutter-sm min-h-11 px-gutter-md rounded-xl font-label text-label-lg ${p==='finance'?'bg-soft-blue text-primary-navy':'text-light-on-surface-variant'}`}>{icon(i)}<span>{t}</span></Link>)}</aside>
    <main className="flex-1 px-page-margin lg:px-gutter-xl pt-gutter-lg pb-28 lg:pb-section-sm flex flex-col gap-gutter-lg min-w-0"><div><h1 className="font-headline text-headline-lg-mobile lg:text-headline-lg text-primary-navy dark:text-dark-on-surface">{ui(titles[index])}</h1><p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">{ui(descriptions[index])}</p></div>
    {error && <p role="alert" className="text-light-error">{errorText(error)}</p>}{notice && <p role="status" className="text-light-success">{ui(notice)}</p>}{!data && !error && <p>{ui("جار التحميل...")}</p>}
    {data && index===0 && <><p className="font-title">{t('صافي المقبوضات','Net receipts')} • {displayAmounts(data.net)} • {data.timeZone}</p>
 <details className={cls+' p-gutter-md'}>
 <summary className="cursor-pointer">{t('تفاصيل المبالغ حسب العملة','Amounts by currency')}</summary>
 <dl>{([
 [t('دفعات يدوية مؤكدة','Confirmed manual receipts'),data.manual],
 [t('قيد المراجعة','Under review'),data.underReview],
 [t('دفعات معلقة','Pending payments'),data.pending],
 [t('إعفاءات','Waivers'),data.waived],
 [t('استردادات جزئية','Partial refunds'),data.partial],
 [t('استردادات كاملة','Full refunds'),data.full]
 ] as const).map(([label,values])=><div className="flex flex-wrap justify-between gap-2 py-2" key={label}><dt>{label}</dt><dd>{displayAmounts(values)}</dd></div>)}</dl></details><section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-gutter-md">{[[t('صافي الشهر الحالي','Monthly net receipts'),data.timeZone?displayAmounts(data.monthly):t('اضبط المنطقة الزمنية','Set academy timezone')],[t('إجمالي المقبوضات المؤكدة','Gross confirmed receipts'),displayAmounts(data.totals)],[ui('المدفوعات المكتملة'),String(verified.length)],[ui('المبالغ المستردة'),displayAmounts(data.refunded)]].map(([label,value])=><div key={label} className={`p-gutter-md ${cls}`}><span className="font-label text-label-sm text-light-on-surface-variant">{label}</span><p className="font-headline text-headline-md text-primary-navy dark:text-dark-on-surface tabular-nums mt-1 break-words">{value}</p></div>)}</section><section className={`p-gutter-lg ${cls} flex flex-col gap-gutter-md`}><h2 className="font-title text-title-lg text-primary-navy">{ui("توزيع الإيرادات حسب نوع الدورة")}</h2><div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md">{[['INDIVIDUAL',ui('الدورات الفردية (1:1)')],['GROUP',ui('الدورات الجماعية')]].map(([format,title])=><div key={format} className="p-gutter-md rounded-xl bg-soft-canvas dark:bg-dark-surface-container-high flex items-center justify-between gap-3"><div><p className="font-title text-title-md text-primary-navy">{title}</p><p className="font-body text-body-md text-light-on-surface-variant tabular-nums">{number(data.enrollments.filter(e=>e.accessStatus==='ACTIVE' && e.course.format===format).length)} {ui("اشتراك نشط")}</p></div><span className="font-headline text-headline-md text-primary-navy tabular-nums break-words">{displayAmounts(data.byFormat[format]||{})}</span></div>)}</div></section></>}
    {data && index===1 && <><section className={`${cls} overflow-x-auto`}><table className="w-full text-start min-w-[680px]"><thead className="bg-soft-canvas border-b border-light-outline-variant/40"><tr>{[ui('رقم الفاتورة'),ui('ولي الأمر'),ui('الوسيلة'),ui('المبلغ'),ui('الحالة'),ui('إجراء')].map(h=><th key={h} className="p-gutter-md font-label text-label-sm text-primary-navy">{h}</th>)}</tr></thead><tbody className="divide-y divide-light-outline-variant/30">{data.payments.map(p=><tr key={p.id}><td className="p-gutter-md font-label text-label-sm text-primary-navy">{p.invoice?.invoiceNumber || p.id.slice(-8)}</td><td className="p-gutter-md font-title text-title-md">{p.user?.name || '—'}</td><td className="p-gutter-md font-body text-body-md">{p.provider ? code(p.provider) : '—'}</td><td className="p-gutter-md font-label text-label-sm">{money(p.amount,p.currency)}</td><td className="p-gutter-md">{p.requiresReview ? ui('قيد المراجعة') : code(p.status)}{p.status==='COMPLETED'&&p.refunds.some((r:Row)=>r.state==='CONFIRMED')&&<p>{t('استرداد جزئي','Partially refunded')}</p>}</td><td className="p-gutter-md">{p.invoice ? <button type="button" onClick={()=>void download(p.invoice.id)} className="text-primary-navy underline">{ui("تنزيل الفاتورة")}</button> : '—'}{(p.status==='COMPLETED'||p.refunds.length>0)&&<RefundActions id={p.id} course={p.course.title} enrollmentName={id=>data.enrollments.find(e=>e.id===id)?.student.user.name} closed={p.status!=='COMPLETED'} currency={p.currency} online={p.provider==='stripe'} review={p.requiresReview} refunds={p.refunds} submit={submit}/>}</td></tr>)}
 {manual.map(a=><tr key={a.id}><td>{a.id.slice(-8)}</td><td>{a.parent.user.name}</td><td>{t('يدوي','Manual')}</td><td>{money(a.quotedAmount,a.currency)}</td><td>{code('PAID')}</td><td><RefundActions id={a.id} course={a.course.title} application currency={a.currency} submit={submit}/></td></tr>)}</tbody></table>{!manual.length&&!data.payments.length && <p className="p-gutter-md">{ui("لا توجد مدفوعات مسجلة")}</p>}</section><div className={`${cls} p-gutter-md`}><h2 className="font-title text-title-lg">{ui("طلبات الدفع والتحويلات البنكية")}</h2>{data.applications.filter(a=>a.paymentStatus==='UNPAID').map(a=><p key={a.id} className="py-2 border-b"><span>{a.parent?.user?.name} — {a.course?.title} — {code(a.paymentStatus)}</span> <Link className="underline text-primary-navy" href={`/admin?screen=applications&id=${a.id}`}>{ui("مراجعة الطلب")}</Link></p>)}{!data.applications.some(a=>a.paymentStatus==='UNPAID') && <p>{ui("لا توجد طلبات دفع معلقة")}</p>}</div><form className={`${cls} p-gutter-md flex flex-wrap items-end gap-3`} onSubmit={e=>{e.preventDefault(); void uploadInvoice(new FormData(e.currentTarget));}}><p className="w-full">{t('إيصال دفع عادي، وليس فاتورة ضريبية','Ordinary payment receipt, not a tax invoice')}</p><label>{ui("دفعة مكتملة")}<select name="paymentId" required className={input}><option value="">{ui("اختر الدفعة")}</option>{eligible.map(p=><option key={p.id} value={p.id}>{p.user?.name} — {p.id.slice(-8)} — {money(p.amount,p.currency)}</option>)}{manual.map(a=><option key={a.id} value={'application:'+a.id}>{a.parent.user.name} — {money(a.quotedAmount,a.currency)} — {a.id.slice(-8)}</option>)}</select></label><label>{ui("رقم الفاتورة")}<input name="invoiceNumber" required className={input}/></label><button className="underline" type="button" onClick={e=>printReceipt(e.currentTarget.form!)}>{t('طباعة الإيصال أو حفظ PDF','Print receipt or save PDF')}</button><label>{ui("PDF معتمد")}<input name="pdf" type="file" accept="application/pdf" required className={input}/></label><button className="min-h-10 px-4 rounded-full bg-primary-gold text-deep-navy">{ui("حفظ الفاتورة")}</button></form></>}
    {data && index===2 && <section className="grid grid-cols-1 md:grid-cols-3 gap-gutter-md">{data.courses.map(c=><article key={c.id} className={`p-gutter-md ${cls} flex flex-col gap-gutter-xs`}><h2 className="font-title text-title-md text-primary-navy">{c.title}</h2><p className="font-headline text-headline-md text-primary-navy tabular-nums">{money(c.price,c.currency)} / {code(c.billingPeriod)}</p><p className="font-body text-body-md text-light-on-surface-variant">{number(data.enrollments.filter(e=>e.courseId===c.id&&e.status==='ACTIVE').length)} {ui("مشترك نشط •")} {number(data.consents.filter(x=>x.courseId===c.id&&!x.revokedAt).length)} {ui("موافقة تجديد")}</p><p className="text-sm">{ui("انتهاء الاشتراك:")} {!c.subscriptionEndsAt?'—':data.timeZone?new Intl.DateTimeFormat(language==='ar'?'ar':'en',{dateStyle:'medium',timeStyle:'long',timeZone:data.timeZone}).format(new Date(c.subscriptionEndsAt)):c.subscriptionEndsAt}</p>
 <details><summary className="cursor-pointer">{t('حالة الوصول','Enrollment access')}</summary>
 {data.enrollments.filter(e=>e.courseId===c.id).map(e=><p key={e.id}><bdi>{e.student.user.name}</bdi> · {e.accessStatus==='EXPIRED'?t('انتهى الاشتراك','Subscription expired'):code(e.accessStatus)}</p>)}
 {!data.enrollments.some(e=>e.courseId===c.id)&&<p>{t('لا توجد تسجيلات','No enrollments')}</p>}</details><button type="button" className="text-primary-navy underline self-start" onClick={()=>setEditing(c)}>{ui("إعداد شروط الدورة")}</button>{editing?.id===c.id && <form className="grid gap-2" onSubmit={e=>{e.preventDefault();void saveCourse(new FormData(e.currentTarget),c);}}><label>{ui("السعر")}<input className={input} name="price" step="any" type="number" min="0" defaultValue={c.price} required/></label><label>{t('العملة','Currency')}<select name="currency" className={input} defaultValue={c.currency}>{Array.from(new Set([c.currency,...data.currencies])).map(v=><option key={v}>{v}</option>)}</select></label><label>{ui("الفترة")}<input className={input} name="billingPeriod" defaultValue={code(c.billingPeriod)} required/></label><label>{ui("عدد الحصص")}<input className={input} name="includedLessons" type="number" min="0" defaultValue={c.includedLessons??''}/></label><label>{ui("نهاية الاشتراك")}<input className={input} name="subscriptionEndsAt" type="date" defaultValue={c.subscriptionEndsAt?.slice(0,10)}/></label><label>{ui("فتح التجديد")}<input className={input} name="renewalOpenAt" type="date" defaultValue={c.renewalOpenAt?.slice(0,10)}/></label><label>{ui("دورة التجديد")}<select className={input} name="renewalCourseId" defaultValue={c.renewalCourseId||''}><option value="">{ui("لا توجد")}</option>{data.courses.filter(x=>x.id!==c.id).map(x=><option key={x.id} value={x.id}>{x.title}</option>)}</select></label><button className="rounded-full bg-primary-gold px-4 py-2">{ui("حفظ")}</button></form>}</article>)}{!data.courses.length&&<p>{ui("لا توجد دورات منشورة أو مسودة")}</p>}</section>}
    {data && index===3 && <><section className={`${cls} overflow-x-auto`}><table className="w-full text-start min-w-[650px]"><thead className="bg-soft-canvas border-b"><tr>{[ui('الكود / القاعدة'),ui('قيمة الخصم'),ui('حد الاستخدام'),ui('تاريخ الانتهاء'),ui('الحالة'),ui('إجراء')].map(h=><th key={h} className="p-gutter-md font-label text-label-sm text-primary-navy">{h}</th>)}</tr></thead><tbody className="divide-y divide-light-outline-variant/30">{data.coupons.map(c=><tr key={c.id}><td className="p-gutter-md font-title text-title-md">{c.code}</td><td className="p-gutter-md">{c.kind==='PERCENT'?`${number(c.value)}%`:money(c.value,c.currency)}</td><td className="p-gutter-md">{c.maxRedemptions == null ? '—' : number(c.maxRedemptions)}</td><td className="p-gutter-md">{date(c.endsAt)}</td><td className="p-gutter-md">{c.published?ui('معد للنشر'):ui('مسودة')}</td><td className="p-gutter-md"><button type="button" className="underline" onClick={()=>setEditing(c)}>{ui("تعديل")}</button></td></tr>)}</tbody></table>{!data.coupons.length&&<p className="p-gutter-md">{ui("لم يتم إعداد كوبونات بعد")}</p>}</section><form id="coupon-form" key={editing?.id||'new'} className={`${cls} p-gutter-md grid gap-3 sm:grid-cols-2`} onSubmit={e=>{e.preventDefault();void saveCoupon(new FormData(e.currentTarget));}}><h2 className="font-title text-title-lg sm:col-span-2">{editing?ui('تعديل الكوبون'):ui('إعداد كوبون جديد')}</h2><label>{ui("الرمز")}<input name="code" className={input} defaultValue={editing?.code} required/></label><label>{ui("الوصف")}<input dir="auto" name="description" className={input} defaultValue={editing?.description}/></label><label>{ui("النوع")}<select name="kind" className={input} defaultValue={editing?.kind||'PERCENT'}><option value="PERCENT">{ui("نسبة مئوية")}</option><option value="FIXED">{ui("قيمة ثابتة")}</option></select></label><label>{ui("القيمة")}<input name="value" type="number" min="0.01" step="0.01" className={input} defaultValue={editing?.value} required/></label><label>{ui("العملة للقيمة الثابتة")}<input name="currency" maxLength={3} className={input} defaultValue={editing?.currency}/></label><label>{ui("الدورة")}<select name="courseId" className={input} defaultValue={editing?.courseId||''}><option value="">{ui("كل الدورات")}</option>{data.courses.map(c=><option key={c.id} value={c.id}>{c.title}</option>)}</select></label><label>{ui("تاريخ البداية")}<input name="startsAt" type="date" className={input} defaultValue={editing?.startsAt?.slice(0,10)}/></label><label>{ui("تاريخ النهاية")}<input name="endsAt" type="date" className={input} defaultValue={editing?.endsAt?.slice(0,10)}/></label><label>{ui("الحد الأقصى للاستخدام")}<input name="maxRedemptions" type="number" min="1" className={input} defaultValue={editing?.maxRedemptions}/></label><label className="flex items-center gap-2"><input name="published" type="checkbox" defaultChecked={editing?.published}/>{ui("معد للنشر")}</label><button className="rounded-full bg-primary-gold px-4 py-2">{ui("حفظ الإعداد")}</button><p className="text-sm sm:col-span-2">{ui("يحتاج تطبيق الكوبون عند الدفع إلى اعتماد قواعد الخصم والتجميع. لا تؤثر هذه الإعدادات على المدفوعات الحالية.")}</p></form></>}
    </main></div><nav className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-light-surface dark:bg-dark-surface border-t border-light-outline-variant/40 px-gutter-sm h-20 grid grid-cols-5 items-center" aria-label={ui("تنقل الجوال للإدارة")}>{[['overview',ui('الرئيسية'),'dashboard'],['users',ui('الحسابات'),'group'],['courses',ui('التعليم'),'school'],['finance',ui('المالية'),'payments'],['settings',ui('المزيد'),'tune']].map(([p,t,i])=><Link key={p} href={link(p)} className={`flex flex-col items-center justify-center gap-1 min-h-12 ${p==='finance'?'text-primary-navy':'text-light-on-surface-variant'}`}>{icon(i)}<span className="font-label text-label-sm">{t}</span></Link>)}</nav>
  </div>;
}
