export type Language = 'ar' | 'en';
export function languageOf(value: unknown): Language | undefined {
  return value === 'ar' || value === 'en' ? value : undefined;
}
export const direction = (language: Language) => (language === 'ar' ? 'rtl' : 'ltr');
export const formatNumber = (
  language: Language,
  value: number,
  options?: Intl.NumberFormatOptions
) => new Intl.NumberFormat(language, options).format(value);
export const formatDate = (language: Language, value: Date, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat(language, options).format(value);

export type Messages<Key extends string> = Record<Language, Record<Key, string>>;
export const languageLabels = {
  ar: 'Switch to English',
  en: 'Switch to Arabic',
} satisfies Record<Language, string>;
