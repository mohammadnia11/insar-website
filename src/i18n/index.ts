import en from './en';
import fa from './fa';

export type Lang = 'en' | 'fa';
export type Dict = typeof en;

/** Persian falls back to English for any string not yet translated */
const merge = (base: any, over: any): any => {
  if (Array.isArray(base)) return Array.isArray(over) && over.length === base.length ? over.map((v, i) => merge(base[i], v)) : base;
  if (base && typeof base === 'object') {
    const out: any = {};
    for (const k of Object.keys(base)) out[k] = over && k in over ? merge(base[k], over[k]) : base[k];
    return out;
  }
  return over ?? base;
};
export const dicts: Record<Lang, Dict> = { en, fa: merge(en, fa) };
export const getDict = (lang: Lang): Dict => dicts[lang];

/** Localised route: path('fa', '/services/') -> '/fa/services/' */
export function path(lang: Lang, p: string): string {
  const clean = p.startsWith('/') ? p : `/${p}`;
  return lang === 'fa' ? (clean === '/' ? '/fa/' : `/fa${clean}`) : clean;
}

/** The same page in the other language */
export function altPath(lang: Lang, current: string): string {
  const base = current.replace(/^\/fa(?=\/|$)/, '') || '/';
  return path(lang === 'fa' ? 'en' : 'fa', base);
}

const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/**
 * Inline markup for dictionary strings:
 *   [[text]]  -> placeholder chip (content you still have to supply)
 *   **text**  -> strong
 *   _text_    -> nowrap span (units, numbers that must not break)
 */
export function rich(s: string): string {
  return esc(s)
    .replace(/\[\[(.+?)\]\]/g, '<span class="ph" title="Placeholder">$1</span>')
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/(^|[\s(])_(.+?)_(?=[\s).,،:;]|$)/g, '$1<span class="nw">$2</span>');
}

/** Strip placeholder markers for attributes, titles and meta tags */
export const plain = (s: string) => s.replace(/\[\[(.+?)\]\]/g, '$1').replace(/\*\*|_/g, '');

/** Persian digits for the Persian pages (keeps any [[placeholder]] markers) */
export const digits = (lang: Lang, s: string) => (lang === 'fa' ? s.replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[+d]) : s);

export const fmt = (lang: Lang, n: number, opts?: Intl.NumberFormatOptions) =>
  new Intl.NumberFormat(lang === 'fa' ? 'fa-IR' : 'en-GB', opts).format(n);
