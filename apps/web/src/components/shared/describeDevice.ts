// Display hints only. User-agent strings are untrusted and often omit device details.
export function describeDevice(agent: string | null, language: 'ar' | 'en') {
  const ua = agent ?? '';
  const en = language === 'en';
  const os = /iPad/i.test(ua)
    ? 'iPadOS'
    : /iPhone|iPod/i.test(ua)
      ? 'iOS'
      : /Android/i.test(ua)
        ? 'Android'
        : /Windows/i.test(ua)
          ? 'Windows'
          : /CrOS/i.test(ua)
            ? 'ChromeOS'
            : /Macintosh|Mac OS X/i.test(ua)
              ? 'macOS'
              : /Linux/i.test(ua)
                ? 'Linux'
                : null;
  const device =
    /iPad|Tablet/i.test(ua) || (os === 'Android' && !/Mobile/i.test(ua))
      ? en
        ? 'Tablet'
        : 'جهاز لوحي'
      : /Mobile|iPhone|iPod/i.test(ua)
        ? en
          ? 'Phone'
          : 'هاتف'
        : os
          ? en
            ? 'Computer'
            : 'حاسوب'
          : en
            ? 'Unknown device'
            : 'جهاز غير معروف';
  const browser = /Edg(e|A|iOS)?\//i.test(ua)
    ? 'Microsoft Edge'
    : /OPR\/|Opera/i.test(ua)
      ? 'Opera'
      : /SamsungBrowser\//i.test(ua)
        ? 'Samsung Internet'
        : /Firefox\/|FxiOS\//i.test(ua)
          ? 'Firefox'
          : /Chrome\/|CriOS\//i.test(ua)
            ? 'Chrome'
            : /Safari\//i.test(ua)
              ? 'Safari'
              : null;
  return [device, browser, os].filter(Boolean).join(' · ');
}
