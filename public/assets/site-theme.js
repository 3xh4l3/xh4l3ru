(() => {
  const root = document.documentElement;
  const storageKey = 'xh4l3-theme';
  const isDemo = root.classList.contains('site-demo');
  let toggle;
  let themeColor;

  function syncDemoControls() {
    const body = document.body;
    if (!isDemo || !body?.classList.contains('g-root')) return;
    const light = root.dataset.theme === 'light';
    body.classList.toggle('g-root_theme_light', light);
    body.classList.toggle('g-root_theme_dark', !light);
  }

  function applyTheme(theme) {
    const light = theme === 'light';
    root.dataset.theme = light ? 'light' : 'dark';
    if (toggle) {
      toggle.setAttribute('aria-pressed', String(light));
      toggle.title = light ? 'Включить тёмную тему' : 'Включить светлую тему';
    }
    if (themeColor) themeColor.content = getComputedStyle(root).getPropertyValue('--site-bg').trim();
    syncDemoControls();
  }

  let parentRoot;
  if (window.parent !== window) {
    try {
      parentRoot = window.parent.document.documentElement;
    } catch {
      // The demo may be embedded by a different origin.
    }
  }

  function restoreTheme() {
    try {
      applyTheme(parentRoot?.dataset.theme ?? localStorage.getItem(storageKey));
    } catch {
      // Keep the current theme when storage is disabled.
    }
  }

  restoreTheme();

  if (parentRoot) {
    new MutationObserver(restoreTheme).observe(parentRoot, { attributeFilter: ['data-theme'] });
  }

  window.addEventListener('storage', (event) => {
    if (event.key === storageKey || event.key === null) restoreTheme();
  });
  window.addEventListener('pageshow', (event) => {
    if (event.persisted) restoreTheme();
  });

  document.addEventListener('DOMContentLoaded', () => {
    toggle = document.querySelector('[data-theme-toggle]');
    themeColor = document.querySelector('meta[name="theme-color"]');
    if (isDemo) {
      // Some imported demos apply the Gravity UI theme after mounting.
      new MutationObserver(syncDemoControls).observe(document.body, { attributeFilter: ['class'] });
    }
    applyTheme(root.dataset.theme);
    if (!toggle) return;

    toggle.hidden = false;
    toggle.addEventListener('click', () => {
      const theme = root.dataset.theme === 'light' ? 'dark' : 'light';
      applyTheme(theme);
      try {
        localStorage.setItem(storageKey, theme);
      } catch {
        // The switch still works for the open page.
      }
    });
  }, { once: true });
})();
