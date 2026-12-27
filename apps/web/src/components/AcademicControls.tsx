import { useState } from 'react';
import { homeworkApi } from '@/lib/homework';
import { useLanguage } from './shared/LanguageProvider';
import { deadlineLabel, type Timing } from './DeadlineEditor';

export type Availability = Timing & {
  closed: boolean;
  extended: boolean;
  allowedThrough: number;
  maxAttempts: number;
};
type Settings = Timing & {
  assessed: boolean;
  maxAttempts: number;
  students: (Availability & { studentId: string; name: string })[];
  history: {
    id: string;
    createdAt: string;
    action: string;
    details: { reason: string; details: { studentId?: string; before?: Timing; after?: Timing } };
  }[];
};
export function AvailabilityText({ timing, count }: { timing: Availability; count: number }) {
  const { english: en, language } = useLanguage();
  const remaining = Math.max(0, timing.allowedThrough - count);
  return (
    <p>
      {timing.extended && (en ? 'Extended · ' : 'تم التمديد · ')}
      {deadlineLabel(timing, en)} ·{' '}
      {timing.closed
        ? en
          ? 'Closed'
          : 'مغلق'
        : timing.latePolicy === 'REJECT'
          ? en
            ? 'Late submissions blocked'
            : 'لا يقبل التأخير'
          : en
            ? 'Late submissions flagged'
            : 'يُسجل التأخير'}{' '}
      · {en ? 'Remaining attempts' : 'المحاولات المتبقية'} {remaining.toLocaleString(language)} /{' '}
      {timing.maxAttempts.toLocaleString(language)}
    </p>
  );
}
export function AcademicControls({
  kind,
  id,
  publication,
  refresh,
}: {
  kind: 'work' | 'game';
  id: string;
  publication?: { studentId: string; attemptId: string };
  refresh?: () => void;
}) {
  const { english: en, language } = useLanguage();
  const [settings, set] = useState<Settings>();
  const [error, fail] = useState(false);
  const [busy, wait] = useState(false);
  const [done, saved] = useState(false);
  const [action, choose] = useState(publication ? 'PUBLISH' : 'CONFIGURE');
  const url = '/academic/' + kind + '/' + id;
  const actions: Record<string, string> = {
    CONFIGURE: en ? 'Class settings' : 'إعدادات الصف',
    EXTEND: en ? 'Extend deadline' : 'تمديد الموعد',
    REOPEN: en ? 'Reopen' : 'إعادة الفتح',
    AUTHORIZE: en ? 'Allow retakes up to limit' : 'السماح بالإعادة حتى الحد',
    REVOKE: en ? 'Revoke retakes' : 'إلغاء الإعادة',
    PUBLISH: en ? 'Publish highest verified performance' : 'نشر أعلى نتيجة موثقة',
    GRADE: en ? 'Grade published' : 'اعتماد النتيجة',
  };
  async function load(body?: object) {
    fail(false);
    wait(true);
    saved(false);
    try {
      if (body) {
        await homeworkApi(url, { method: 'POST', body: JSON.stringify(body) });
        saved(true);
        refresh?.();
      }
      set(await homeworkApi(url));
    } catch {
      fail(true);
    } finally {
      wait(false);
    }
  }
  const config = action === 'CONFIGURE',
    publish = action === 'PUBLISH';
  return (
    <details
      className="my-2 min-w-0"
      onToggle={(e) => {
        if (e.currentTarget.open && !settings && !busy) void load();
      }}
    >
      <summary className="cursor-pointer">
        {en ? 'Deadlines and assessment' : 'المواعيد والتقييم'}
      </summary>
      {busy && <p role="status">{en ? 'Loading…' : 'جارٍ التحميل…'}</p>}
      {error && (
        <p role="alert">
          {en
            ? 'Check eligibility, attempt limit and academy dates.'
            : 'راجع الأهلية وحد المحاولات وتواريخ الأكاديمية.'}
        </p>
      )}
      {done && !busy && <p role="status">{en ? 'Saved' : 'تم الحفظ'}</p>}
      {settings && <p>{deadlineLabel(settings, en)}</p>}
      {settings && (
        <form
          className="grid gap-2 max-w-sm"
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            const studentId = publish
              ? publication?.studentId
              : String(f.get('studentId') || '') || undefined;
            if (
              !studentId &&
              !window.confirm(
                en
                  ? 'Apply to the entire eligible class?'
                  : 'تطبيق التغيير على جميع الطلاب المؤهلين؟'
              )
            )
              return;
            const value = f.get('date') || f.get('exact');
            void load({
              action,
              reason: f.get('reason'),
              studentId,
              confirmClass: studentId ? undefined : true,
              ...(config ? { maxAttempts: Number(f.get('max')), latePolicy: f.get('policy') } : {}),
              ...(publish
                ? { attemptId: publication?.attemptId, feedback: f.get('feedback') }
                : {}),
              deadline: value ? { mode: f.get('date') ? 'DAY' : 'EXACT', value } : undefined,
            });
          }}
        >
          <label>
            {en ? 'Action' : 'الإجراء'}
            <select
              className="input"
              value={action}
              onChange={(e) => {
                choose(e.target.value);
                saved(false);
              }}
            >
              {Object.entries(actions)
                .filter(
                  ([key]) =>
                    key !== 'GRADE' &&
                    (key !== 'PUBLISH' || publication) &&
                    (settings.assessed || !['AUTHORIZE', 'REVOKE'].includes(key))
                )
                .map(([key, label]) => (
                  <option key={key} value={key}>
                    {label}
                  </option>
                ))}
            </select>
          </label>
          {config ? (
            <>
              <label>
                {en ? 'Attempt limit including first' : 'الحد شامل المحاولة الأولى'}
                <input
                  className="input"
                  name="max"
                  type="number"
                  min="1"
                  max={settings.assessed ? undefined : 1}
                  defaultValue={settings.maxAttempts}
                  required
                />
              </label>
              <label>
                {en ? 'Late work' : 'التأخير'}
                <select className="input" name="policy" defaultValue={settings.latePolicy}>
                  <option value="ACCEPT">{en ? 'Accept and flag' : 'قبول مع تسجيل التأخير'}</option>
                  <option value="REJECT">{en ? 'Reject' : 'رفض'}</option>
                </select>
              </label>
            </>
          ) : publish ? (
            <label>
              {en ? 'Published feedback' : 'التعليق المنشور'}
              <textarea className="input" name="feedback" />
            </label>
          ) : (
            <label>
              {en ? 'Student' : 'الطالب'}
              <select className="input" name="studentId">
                <option value="">{en ? 'Entire eligible class' : 'كل المؤهلين'}</option>
                {settings.students.map((s) => (
                  <option key={s.studentId} value={s.studentId}>
                    {s.name} · {deadlineLabel(s, en)}
                  </option>
                ))}
              </select>
            </label>
          )}
          {['EXTEND', 'REOPEN', 'AUTHORIZE'].includes(action) && (
            <Cutoff key={action} optional={action === 'AUTHORIZE'} />
          )}
          <label>
            {en ? 'Reason for change' : 'سبب التغيير'}
            <input name="reason" className="input" required maxLength={1000} />
          </label>
          <button className="btn" disabled={busy}>
            {en ? 'Confirm' : 'تأكيد'}
          </button>
        </form>
      )}
      {settings?.history.map((h) => {
        const d = h.details.details ?? {};
        return (
          <p key={h.id}>
            {new Date(h.createdAt).toLocaleString(language)} · {actions[h.action.slice(9)]} ·{' '}
            {settings.students.find((s) => s.studentId === d.studentId)?.name} ·{' '}
            {h.action === 'ACADEMIC_GRADE' && h.details.reason === 'Highest published total' && !en
              ? 'أعلى مجموع منشور'
              : h.details.reason}{' '}
            {d.before && d.after && (
              <>
                {deadlineLabel(d.before, en)} → {deadlineLabel(d.after, en)}
              </>
            )}
          </p>
        );
      })}
    </details>
  );
}
function Cutoff({ optional }: { optional: boolean }) {
  const [exact, set] = useState(false);
  const { english: en } = useLanguage();
  return (
    <>
      <label>
        <input type="checkbox" checked={exact} onChange={(e) => set(e.target.checked)} />
        {en ? 'Exact time' : 'وقت محدد'}
      </label>
      <label>
        {optional
          ? en
            ? 'Authorization expires (optional)'
            : 'انتهاء الإذن (اختياري)'
          : en
            ? 'New deadline'
            : 'الموعد الجديد'}{' '}
        · {en ? 'Academy time' : 'توقيت الأكاديمية'}
        <input
          className="input"
          type={exact ? 'datetime-local' : 'date'}
          name={exact ? 'exact' : 'date'}
          required={!optional}
        />
      </label>
    </>
  );
}

export type PublishedAttempt = {
  attemptNo: number;
  late: boolean | null;
  grades?: Record<string, number>;
  feedback?: string;
  accepted?: boolean;
};
export function AttemptHistory({ history }: { history: PublishedAttempt[] }) {
  const { language, english: en } = useLanguage();
  return (
    <>
      {history.map((a) => (
        <p key={a.attemptNo}>
          {en ? 'Attempt' : 'المحاولة'} {a.attemptNo.toLocaleString(language)}
          {a.late !== null && (
            <> · {a.late ? (en ? 'Late' : 'متأخر') : en ? 'On time' : 'في الموعد'}</>
          )}
          {a.grades && (
            <>
              {' '}
              ·{' '}
              {Object.values(a.grades)
                .reduce((x, y) => x + y, 0)
                .toLocaleString(language)}
            </>
          )}
          {a.accepted && (en ? ' · Accepted' : ' · معتمدة')}
          {!a.accepted && a.feedback && (
            <>
              {' '}
              · <bdi dir="auto">{a.feedback}</bdi>
            </>
          )}
        </p>
      ))}
    </>
  );
}
