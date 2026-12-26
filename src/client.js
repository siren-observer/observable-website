const themeButton = document.querySelector('[data-theme-toggle]');
const storageKey = 're8ch-product-theme';
const mq = window.matchMedia('(prefers-color-scheme: dark)');

function getStoredTheme() {
  const value = localStorage.getItem(storageKey);
  return value === 'light' || value === 'dark' ? value : 'system';
}

function resolveTheme(value) {
  return value === 'system' ? (mq.matches ? 'dark' : 'light') : value;
}

function applyTheme(value) {
  const resolved = resolveTheme(value);
  document.documentElement.dataset.theme = resolved;
  document.documentElement.dataset.themePreference = value;
  if (themeButton) {
    themeButton.setAttribute('aria-pressed', resolved === 'dark' ? 'true' : 'false');
    themeButton.dataset.tooltip = value === 'system' ? `Theme: system (${resolved})` : `Theme: ${resolved}`;
  }
  document.querySelectorAll('re8ch-footer').forEach((footer) => {
    footer.setAttribute('theme', resolved);
  });
  window.dispatchEvent(new CustomEvent('re8ch-theme-change', { detail: { theme: resolved, preference: value } }));
}

let themePreference = document.documentElement.dataset.themeLock || getStoredTheme();
applyTheme(themePreference);

mq.addEventListener('change', () => {
  if (themePreference === 'system') applyTheme(themePreference);
});

if (themeButton) {
  themeButton.addEventListener('click', () => {
    const current = resolveTheme(themePreference);
    themePreference = current === 'dark' ? 'light' : 'dark';
    localStorage.setItem(storageKey, themePreference);
    applyTheme(themePreference);
  });
}

const selector = document.querySelector('[data-language-select]');
if (selector) {
  selector.addEventListener('change', (event) => {
    const locale = event.target.value;
    window.location.href = `/${locale}/`;
  });
}

if (location.hostname === 'observable.re8ch.com') {
  for (const link of document.querySelectorAll('a[href^="https://re8ch.com/inquire?site=srn.observer&"]')) {
    const target = new URL(link.href);
    target.searchParams.set('site', location.hostname);
    link.href = target.href;
  }
}
