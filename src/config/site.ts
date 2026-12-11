/**
 * Company facts in one place.
 * Anything wrapped in [[double brackets]] is a placeholder: it renders as a
 * highlighted chip while `draft` is true. Replace the text, keep the quotes.
 */
export const SITE = {
  /** Working brand name (proposal). Change here and in public/brand/ if you pick another. */
  name: 'SARV',
  nameFa: 'سرو',
  legalName: { en: '[[Registered company name]]', fa: '[[نام ثبتی شرکت]]' },
  registration: { en: '[[Registration no. 000000]]', fa: '[[شمارهٔ ثبت ۰۰۰۰۰۰]]' },
  domain: 'example.com',
  email: '[[hello@your-domain.com]]',
  phone: '[[+00 00 0000 0000]]',
  address: { en: '[[Office address, City, Country]]', fa: '[[نشانی دفتر، شهر، کشور]]' },
  hours: { en: '[[Sat–Wed, 09:00–17:00 (UTC+3:30)]]', fa: '[[شنبه تا چهارشنبه، ۹ تا ۱۷]]' },
  social: [
    { id: 'linkedin', label: 'LinkedIn', href: '#' },
    { id: 'x', label: 'X', href: '#' },
    { id: 'telegram', label: 'Telegram', href: '#' },
  ],
  /** Form backend (Formspree, Getform, your API…). Empty = forms explain they are not connected yet. */
  formEndpoint: '',
  /** Free snapshot offer, used across the site */
  snapshot: { maxKm2: '[[25]]', days: '[[5]]' },
  /**
   * Persian (فارسی) version. Off for now: no /fa/ pages and no language switch.
   * To bring it back: set true, rename src/pages/_fa to src/pages/fa, and check that
   * src/i18n/fa.ts has every string that src/i18n/en.ts has.
   */
  persian: false,
  /** true = placeholders are highlighted. Set to false before launch. */
  draft: true,
  year: 2026,
} as const;
