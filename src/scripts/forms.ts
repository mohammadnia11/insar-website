/**
 * Forms marked [data-form]. With no endpoint configured (SITE.formEndpoint is empty) they never
 * pretend to send: they show the "not connected yet" message with the direct email address.
 * With an endpoint they POST the form data and report success or failure honestly.
 */
export function initForms() {
  document.querySelectorAll<HTMLFormElement>('form[data-form]').forEach((form) => {
    const msg = form.querySelector<HTMLElement>('[data-form-msg]');
    const show = (kind: 'off' | 'ok' | 'err') => {
      if (!msg) return;
      msg.dataset.kind = kind;
      msg.querySelectorAll<HTMLElement>('[data-msg]').forEach((el) => (el.hidden = el.dataset.msg !== kind));
    };
    form.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      if (!form.reportValidity()) return;
      const endpoint = form.dataset.endpoint || '';
      if (!endpoint) return show('off');
      const btn = form.querySelector<HTMLButtonElement>('button[type="submit"]');
      if (btn) btn.disabled = true;
      try {
        const res = await fetch(endpoint, { method: 'POST', body: new FormData(form), headers: { Accept: 'application/json' } });
        if (!res.ok) throw new Error(String(res.status));
        form.reset();
        show('ok');
      } catch {
        show('err');
      } finally {
        if (btn) btn.disabled = false;
      }
    });
  });
}
