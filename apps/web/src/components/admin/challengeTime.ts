// datetime-local carries wall time only. Keep the source instant (including
// milliseconds and the original side of a DST fold) when the field is untouched.
export function challengeWall(iso?: string, zone?: string) {
  if (!iso) return '';
  const format = new Intl.DateTimeFormat('en-GB', {
    timeZone: zone || 'UTC',
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
  const p = Object.fromEntries(format.formatToParts(new Date(iso)).map((x) => [x.type, x.value]));
  return p.year + '-' + p.month + '-' + p.day + 'T' + p.hour + ':' + p.minute;
}
export function challengeInstant(local: string, zone?: string, original?: string) {
  if (original && local === challengeWall(original, zone)) return original;
  if (!zone) throw Error('Set academy timezone / اضبط توقيت الأكاديمية');
  const target = Date.parse(local + 'Z');
  const matches = new Set<string>();
  for (const probe of [target - 86400000, target, target + 86400000]) {
    const offset = Date.parse(challengeWall(new Date(probe).toISOString(), zone) + 'Z') - probe;
    const iso = new Date(target - offset).toISOString();
    if (challengeWall(iso, zone) === local) matches.add(iso);
  }
  if (matches.size !== 1)
    throw Error('Ambiguous or missing local time / وقت محلي مكرر أو غير موجود');
  return [...matches][0];
}
