'use client';
import { useEffect, useState } from 'react';
import { academyApi } from '@/lib/academy-workflow';
import { useLanguage } from './shared/LanguageProvider';
const labels: Record<string, [string, string]> = {
  EMAIL: ['البريد الإلكتروني', 'Email'],
  WHATSAPP: ['واتساب', 'WhatsApp'],
  COMMUNICATION_RULE: ['تعديل قاعدة الإرسال', 'Delivery rule updated'],
  NOTIFICATION_ATTEMPT: ['محاولة إرسال', 'Dispatch attempt'],
  NOTIFICATION_RETRY: ['طلب إعادة المحاولة', 'Retry requested'],
  WHATSAPP_STATUS: ['تحديث حالة واتساب', 'WhatsApp status update'],
  'Provider rejection': ['رفض المزود الرسالة', 'Provider rejection'],
  'Provider delivery failure': ['تعذر التسليم لدى المزود', 'Provider delivery failure'],
  'Interrupted dispatch': ['انقطعت عملية الإرسال', 'Interrupted dispatch'],
  'Unconfirmed transport outcome': ['لم تتأكد نتيجة الإرسال', 'Unconfirmed transport outcome'],
  WELCOME: ['حساب جديد', 'New account'],
  ENROLLMENT: ['تأكيد التسجيل', 'Enrollment confirmation'],
  PAYMENT: ['تأكيد الدفع', 'Payment confirmed'],
  REFUND: ['تأكيد الاسترداد', 'Confirmed refund'],
  RECEIPT: ['إيصال عادي', 'Ordinary receipt'],
  RENEWED: ['تأكيد التجديد اليدوي', 'Manual renewal confirmed'],
  REMINDER: ['تذكير الحصة', 'Lesson reminder'],
  CHANGE: ['تغيير الموعد', 'Schedule change'],
  CANCEL: ['إلغاء الحصة', 'Lesson cancelled'],
  HOMEWORK: ['واجب جديد', 'New homework'],
  DEADLINE: ['تغيير الموعد النهائي', 'Deadline changed'],
  EXTEND: ['تمديد الواجب', 'Homework extension'],
  REOPEN: ['إعادة فتح الواجب', 'Homework reopened'],
  AUTHORIZE: ['إذن الإعادة', 'Retake authorization'],
  GRADE: ['نتيجة الواجب', 'Published grade'],
  GAME_GRADE: ['تقييم اللعبة', 'Published game result'],
  REPORT: ['تقرير منشور', 'Published report'],
  EXPIRING: ['قرب انتهاء الاشتراك', 'Upcoming expiration'],
  EXPIRED: ['انتهاء الاشتراك', 'Subscription expired'],
  RENEWAL: ['توفر التجديد اليدوي', 'Manual renewal available'],
  ANNOUNCEMENT: ['إعلانات الأكاديمية', 'Academy announcements'],
};
export function eventLabel(kind: string, en: boolean) {
  return labels[kind]?.[en ? 1 : 0] ?? kind;
}
const states: Record<string, [string, string]> = {
  PENDING: ['في قائمة الانتظار', 'Queued'],
  SENDING: ['قيد المعالجة', 'Processing'],
  ACCEPTED: ['قبله المزود', 'Provider accepted'],
  DELIVERED: ['تأكد التسليم', 'Delivery confirmed'],
  UNKNOWN: ['بانتظار التحقق', 'Uncertain'],
  FAILED: ['فشل', 'Failed'],
  SKIPPED: ['مستبعد', 'Suppressed'],
  CANCELLED: ['ملغى', 'Cancelled'],
};
export function stateLabel(status: string, en: boolean) {
  return states[status]?.[en ? 1 : 0] ?? status;
}
type Rule = {
  kind: string;
  ar: string;
  en: string;
  inApp: boolean;
  whatsapp: boolean;
  email: boolean;
  templateAr: string;
  templateEn: string;
  limit: number;
  minutes: number | null;
  arConfigured: boolean;
  enConfigured: boolean;
};
type Rules = {
  rules: Rule[];
  email: boolean;
  webhook: boolean;
  whatsapp: boolean;
  history: {
    id: string;
    action: string;
    targetId: string;
    createdAt: string;
    details: { status?: string; attempt?: number };
  }[];
};
type Options = { language?: string; email?: boolean; events?: string[] };
const optional = [
  'PAYMENT',
  'REFUND',
  'REMINDER',
  'HOMEWORK',
  'DEADLINE',
  'EXTEND',
  'REOPEN',
  'AUTHORIZE',
  'GRADE',
  'GAME_GRADE',
  'REPORT',
  'EXPIRING',
  'EXPIRED',
  'RENEWAL',
  'ANNOUNCEMENT',
];
const input = 'input max-w-full min-w-0 w-full';
export default function CommunicationSettings({ admin = false }: { admin?: boolean }) {
  const { english: en, language } = useLanguage();
  const [rules, setRules] = useState<Rules>();
  const [options, setOptions] = useState<Options>();
  const [kind, choose] = useState('WELCOME');
  const [version, reload] = useState(0);
  const [state, set] = useState('loading');
  useEffect(() => {
    let current = true;
    async function load() {
      try {
        if (admin) {
          const data = await academyApi<Rules>('/notifications/rules');
          if (current) setRules(data);
        } else {
          const data = await academyApi<{ communication?: Options; whatsappOptIn: boolean }>(
            '/notifications/preferences'
          );
          if (current)
            setOptions(
              data.communication ?? {
                events: data.whatsappOptIn ? ['REMINDER', 'GRADE', 'REPORT'] : [],
              }
            );
        }
        if (current) set(version ? 'saved' : 'ready');
      } catch {
        if (current) set('error');
      }
    }
    void load();
    return () => {
      current = false;
    };
  }, [admin, version]);
  const selected = rules?.rules.find((r) => r.kind === kind);
  async function save(form: HTMLFormElement) {
    const f = new FormData(form);
    set('loading');
    try {
      if (admin && selected) {
        const body = {
          ar: f.get('ar'),
          en: f.get('en'),
          inApp: f.has('inApp'),
          email: f.has('email'),
          whatsapp: f.has('whatsapp'),
          templateAr: f.get('templateAr') ?? '',
          templateEn: f.get('templateEn') ?? '',
          minutes: f.get('minutes') ? Number(f.get('minutes')) : null,
          limit: Number(f.get('limit')),
        };
        await academyApi('/notifications/rules/' + kind, 'PUT', body);
      } else if (!admin) {
        await academyApi('/notifications/options', 'PUT', {
          language: f.get('language') || undefined,
          email: f.has('email'),
          events: f.getAll('events'),
        });
      }
      reload((v) => v + 1);
    } catch {
      set('error');
    }
  }
  const ready = (ok: boolean) =>
    ok ? (en ? 'Configured, unverified' : 'مهيأ دون تحقق') : en ? 'Setup required' : 'بحاجة لإعداد';
  return (
    <details className="card pad min-w-0 max-w-full my-4" style={{ overflowWrap: 'anywhere' }}>
      <summary className="cursor-pointer">
        {admin
          ? en
            ? 'Delivery rules and templates'
            : 'قواعد الإرسال والقوالب'
          : en
            ? 'Optional notifications and language'
            : 'الإشعارات الاختيارية واللغة'}
      </summary>
      {state === 'loading' && <p role="status">{en ? 'Loading…' : 'جارٍ التحميل…'}</p>}
      {state === 'error' && (
        <p role="alert">
          {en ? 'Unable to load or save. Check the fields.' : 'تعذر التحميل أو الحفظ. راجع الحقول.'}
        </p>
      )}
      {state === 'saved' && <p role="status">{en ? 'Preferences saved' : 'تم حفظ التفضيلات'}</p>}
      {rules && (
        <>
          <p>
            SMTP · {ready(rules.email)}
            <br />
            WhatsApp · {ready(rules.whatsapp)}
            <br />
            {en ? 'Delivery callbacks' : 'تأكيدات التسليم'} · {ready(rules.webhook)}
          </p>
          <label>
            {en ? 'Event' : 'الحدث'}
            <select
              className={input}
              value={kind}
              onChange={(e) => {
                choose(e.target.value);
                set('ready');
              }}
            >
              {rules.rules.map((r) => (
                <option key={r.kind} value={r.kind}>
                  {eventLabel(r.kind, en)}
                </option>
              ))}
            </select>
          </label>
        </>
      )}
      <form
        key={kind + version}
        className="grid gap-3 my-3 min-w-0"
        onSubmit={(e) => {
          e.preventDefault();
          void save(e.currentTarget);
        }}
      >
        {selected && (
          <>
            <label>
              <input type="checkbox" name="inApp" defaultChecked={selected.inApp} />
              {en ? 'In app' : 'داخل التطبيق'}
            </label>
            <label>
              <input type="checkbox" name="email" defaultChecked={selected.email} />
              {en ? 'Transactional email' : 'بريد المعاملات'}
            </label>
            {!['WELCOME', 'RECEIPT'].includes(kind) && (
              <>
                <label>
                  <input type="checkbox" name="whatsapp" defaultChecked={selected.whatsapp} />{' '}
                  WhatsApp
                </label>
                <p>
                  {en
                    ? 'Use only Meta-approved four-parameter template names. Provider approval is verified separately.'
                    : 'أدخل أسماء قوالب ميتا المعتمدة بأربعة متغيرات فقط. يلزم التحقق من الاعتماد لدى المزود.'}
                </p>
                {(['Ar', 'En'] as const).map((l) => (
                  <label key={l}>
                    WhatsApp {l} · {ready(selected[l === 'Ar' ? 'arConfigured' : 'enConfigured'])}
                    <input
                      dir="ltr"
                      name={'template' + l}
                      className={input}
                      pattern="[a-z0-9_]*"
                      defaultValue={selected[l === 'Ar' ? 'templateAr' : 'templateEn']}
                    />
                  </label>
                ))}
              </>
            )}
            {(['ar', 'en'] as const).map((l) => (
              <Preview key={l} locale={l} text={selected[l]} />
            ))}
            {['REMINDER', 'EXPIRING'].includes(kind) && (
              <label>
                {en
                  ? 'Minutes before event (blank disables schedule)'
                  : 'الدقائق قبل الحدث (فارغ لإيقاف الجدولة)'}
                <input
                  type="number"
                  name="minutes"
                  min={1}
                  max={525600}
                  className={input}
                  defaultValue={selected.minutes ?? ''}
                />
              </label>
            )}
            <label>
              {en ? 'Maximum attempts including first' : 'الحد شامل المحاولة الأولى'}
              <input
                className={input}
                required
                name="limit"
                type="number"
                min={1}
                max={10}
                defaultValue={selected.limit}
              />
            </label>
          </>
        )}
        {options && (
          <>
            <label>
              {en ? 'Message language' : 'لغة الرسائل'}
              <select name="language" className={input} defaultValue={options.language ?? ''}>
                <option value="">{en ? 'Academy default' : 'لغة الأكاديمية'}</option>
                <option value="ar">العربية</option>
                <option value="en">English</option>
              </select>
            </label>
            <label>
              <input type="checkbox" name="email" defaultChecked={options.email} />
              {en ? 'Optional email' : 'البريد الاختياري'}
            </label>
            <p>
              {en
                ? 'Payment and refund choices apply only to WhatsApp. Select optional updates. WhatsApp also requires account consent. Security messages are independent.'
                : 'خيارات الدفع والاسترداد تخص واتساب فقط. اختر التحديثات الاختيارية. يشترط واتساب موافقة الحساب أيضًا. رسائل الأمان مستقلة.'}
            </p>
            {optional.map((k) => (
              <label key={k}>
                <input
                  type="checkbox"
                  name="events"
                  value={k}
                  defaultChecked={options.events?.includes(k)}
                />
                {eventLabel(k, en)}
              </label>
            ))}
          </>
        )}
        {(selected || options) && (
          <button disabled={state === 'loading'} className="btn btn-gold">
            {en ? 'Save delivery preferences' : 'حفظ تفضيلات الإرسال'}
          </button>
        )}
      </form>
      {rules && (
        <details>
          <summary>{en ? 'Delivery audit' : 'سجل الإرسال'}</summary>
          {rules.history.map((h) => (
            <p key={h.id}>
              {new Date(h.createdAt).toLocaleString(language)} · {eventLabel(h.action, en)} ·{' '}
              {eventLabel(h.targetId, en)} {h.details.status && stateLabel(h.details.status, en)}{' '}
              {h.details.attempt?.toLocaleString(language)}
            </p>
          ))}
        </details>
      )}
    </details>
  );
}
function Preview({ locale, text }: { locale: 'ar' | 'en'; text: string }) {
  const [copy, set] = useState(text);
  return (
    <label dir={locale === 'ar' ? 'rtl' : 'ltr'} lang={locale}>
      {locale === 'ar' ? 'نص الإشعار' : 'Message text'}
      <input
        required
        name={locale}
        className={input}
        maxLength={500}
        value={copy}
        onChange={(e) => set(e.target.value)}
      />
      <span>
        {locale === 'ar' ? 'معاينة' : 'Preview'} · {copy}
      </span>
    </label>
  );
}
