/**
 * Forms marked [data-form].
 *
 * - No endpoint configured (PUBLIC_FORM_ENDPOINT empty): nothing is sent and nothing pretends to
 *   be. The form says it is not connected and offers a prepared email instead.
 * - Endpoint configured: multipart POST over HTTPS; success is shown only for a 2xx response.
 * - Spam protection: a hidden honeypot field, a minimum fill time, and Cloudflare Turnstile when
 *   PUBLIC_TURNSTILE_SITE_KEY is set (the backend must verify the token with the secret key).
 */
type Kind = 'off' | 'ok' | 'err' | 'spam' | 'captcha' | 'sending';
const MIN_MS = 3000;
const TIMEOUT_MS = 30000;

declare global { interface Window { turnstile?: { render: (el: HTMLElement, o: Record<string, unknown>) => string; reset: (id?: string) => void } } }

function loadTurnstile(form: HTMLFormElement, key: string) {
  const box = form.querySelector<HTMLElement>('[data-turnstile]');
  if (!box) return;
  box.hidden = false;
  const s = document.createElement('script');
  s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
  s.async = true;
  s.onload = () => window.turnstile?.render(box, { sitekey: key, theme: 'light' });
  document.head.appendChild(s);
}

/** a plain-text summary of the form, for the email fallback */
function summary(form: HTMLFormElement) {
  const lines: string[] = [];
  form.querySelectorAll<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>('[name]').forEach((el) => {
    if (el.type === 'hidden' || el.type === 'file' || el.closest('[data-hp]') || !el.name || el.name.startsWith('cf-')) return;
    if ((el.type === 'radio' || el.type === 'checkbox') && !(el as HTMLInputElement).checked) return;
    const label = form.querySelector(`label[for="${el.id}"]`)?.textContent?.trim() || el.closest('fieldset')?.querySelector('legend')?.textContent?.trim() || el.name;
    const value = el instanceof HTMLSelectElement ? el.selectedOptions[0]?.textContent || '' : el.type === 'checkbox' ? 'yes' : el.value;
    if (value) lines.push(`${label}: ${value}`);
  });
  const aoi = form.querySelector<HTMLInputElement>('[name="aoi_summary"]')?.value;
  if (aoi) lines.push(`AOI: ${aoi}`);
  return lines.join('\n');
}

export function initForms() {
  document.querySelectorAll<HTMLFormElement>('form[data-form]').forEach((form) => {
    const msg = form.querySelector<HTMLElement>('[data-form-msg]');
    const btn = form.querySelector<HTMLButtonElement>('button[type="submit"]');
    const label = btn?.querySelector<HTMLElement>('[data-label]');
    const idle = label?.textContent || '';
    const endpoint = form.dataset.endpoint || '';
    const key = form.dataset.turnstile || '';
    const started = Date.now();
    if (key && endpoint) loadTurnstile(form, key);

    const show = (kind: Kind | null) => {
      if (!msg) return;
      if (!kind) { delete msg.dataset.kind; msg.querySelectorAll<HTMLElement>('[data-msg]').forEach((el) => (el.hidden = true)); return; }
      msg.dataset.kind = kind;
      msg.querySelectorAll<HTMLElement>('[data-msg]').forEach((el) => (el.hidden = el.dataset.msg !== kind));
      if (kind !== 'sending') msg.focus({ preventScroll: false });
    };
    const busy = (on: boolean) => {
      if (!btn) return;
      btn.disabled = on;
      btn.setAttribute('aria-busy', String(on));
      if (label) label.textContent = on ? form.dataset.sending || idle : idle;
    };

    form.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      if (!form.reportValidity()) return;
      // a custom check (such as an invalid AOI file) can veto sending
      const veto = form.querySelector<HTMLInputElement>('[data-invalid="true"]');
      if (veto) { veto.focus(); return; }
      const hp = form.querySelector<HTMLInputElement>('[data-hp] input');
      if ((hp && hp.value) || Date.now() - started < MIN_MS) return show('spam');

      if (!endpoint) {
        const mail = msg?.querySelector<HTMLAnchorElement>('[data-mailto]');
        if (mail) {
          const to = mail.dataset.mailto!;
          mail.href = `mailto:${to}?subject=${encodeURIComponent(form.dataset.subject || 'Feasibility request')}&body=${encodeURIComponent(summary(form))}`;
        }
        return show('off');
      }
      const data = new FormData(form);
      if (key && !data.get('cf-turnstile-response')) return show('captcha');

      busy(true);
      show('sending');
      const ctrl = new AbortController();
      const timer = window.setTimeout(() => ctrl.abort(), TIMEOUT_MS);
      try {
        const res = await fetch(endpoint, { method: 'POST', body: data, headers: { Accept: 'application/json' }, signal: ctrl.signal, credentials: 'omit' });
        if (!res.ok) throw new Error(String(res.status));
        form.reset();
        form.dispatchEvent(new CustomEvent('form:sent'));
        show('ok');
      } catch {
        show('err');
        if (key) window.turnstile?.reset();
      } finally {
        clearTimeout(timer);
        busy(false);
      }
    });
  });
}
