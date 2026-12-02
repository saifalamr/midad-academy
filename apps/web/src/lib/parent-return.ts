export function safeParentReturn(value: string | null) {
  if (!value || !value.startsWith('/') || value.startsWith('//')) return null;
  try {
    const url = new URL(value, 'https://midad.invalid');
    if (url.origin !== 'https://midad.invalid') return null;
    if (!['/academy', '/select-child', '/placement', '/placement/test', '/placement/book', '/placement/results', '/enrollment', '/enrollment/payment', '/enrollment/confirmation'].includes(url.pathname)) return null;
    return url.pathname + url.search;
  } catch { return null; }
}
