import { useStudentLanguage } from './student-stitch/localization';
export type Timing = {
  dueAt?: string | null;
  deadlineZone?: string | null;
  deadlineMode?: string | null;
  latePolicy?: string;
};
export type TimingEdit = { deadline?: { mode: string; value?: string }; latePolicy?: string };
export function deadlineLabel(t: Timing, en: boolean) {
  if (!t.dueAt) return en ? 'No deadline' : 'بدون موعد نهائي';
  const timeZone = t.deadlineZone || 'UTC';
  return (
    new Date(t.dueAt).toLocaleString(en ? 'en' : 'ar-u-ca-gregory', {
      timeZone,
      dateStyle: 'medium',
      timeStyle: t.deadlineMode === 'DAY' ? undefined : 'medium',
    }) +
    ' · ' +
    timeZone
  );
}
export function DeadlineEditor({
  original,
  edit,
  change,
}: {
  original?: Timing | null;
  edit: TimingEdit;
  change: (value: TimingEdit) => void;
}) {
  const en = useStudentLanguage();
  const mode = edit.deadline?.mode;
  return (
    <div className="field grid gap-2">
      <label>
        {en ? 'Deadline (academy time)' : 'تاريخ الاستحقاق بتوقيت الأكاديمية'}
        <select
          className="input"
          value={mode ?? ''}
          onChange={(e) =>
            change({ ...edit, deadline: e.target.value ? { mode: e.target.value } : undefined })
          }
        >
          <option value="">{deadlineLabel(original ?? {}, en)}</option>
          <option value="DAY">{en ? 'End of day' : 'نهاية اليوم'}</option>
          <option value="EXACT">{en ? 'Exact date and time' : 'تاريخ ووقت محددان'}</option>
          {original?.dueAt && (
            <option value="NONE">{en ? 'Remove deadline' : 'إلغاء الموعد'}</option>
          )}
        </select>
      </label>
      {(mode === 'DAY' || mode === 'EXACT') && (
        <input
          aria-label={en ? 'Due date' : 'موعد التسليم'}
          className="input"
          required
          type={mode === 'DAY' ? 'date' : 'datetime-local'}
          value={edit.deadline?.value ?? ''}
          onChange={(e) => change({ ...edit, deadline: { mode, value: e.target.value } })}
        />
      )}
      <label>
        {en ? 'Late work' : 'التسليم المتأخر'}
        <select
          className="input"
          value={edit.latePolicy ?? original?.latePolicy ?? 'ACCEPT'}
          onChange={(e) => change({ ...edit, latePolicy: e.target.value })}
        >
          <option value="ACCEPT">{en ? 'Accept and flag' : 'قبول مع تسجيل التأخير'}</option>
          <option value="REJECT">{en ? 'Reject after deadline' : 'منع التسليم بعد الموعد'}</option>
        </select>
      </label>
    </div>
  );
}
