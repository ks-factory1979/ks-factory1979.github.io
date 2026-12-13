(() => {
  'use strict';
  const config = /* ANALYTICS_CONFIG */ null;
  const script = document.currentScript;
  if (!config?.endpoint || !script || window.ksFactoryAppVisitQueued) return;

  const appId = script.dataset.appId;
  if (!Object.hasOwn(config.urls, appId)) return;
  const canonical = new URL(config.urls[appId]);
  const current = new URL(window.location.href);
  const development = ['dev', 'test', 'preview', 'layoutPreview', 'positionEdit', 'symbol-check']
    .some(name => current.searchParams.get(name) === '1') || current.searchParams.get('layout') === 'edit';
  if (development) return;

  if (canonical.origin === config.siteOrigin) {
    if (current.origin !== canonical.origin) return;
    if (current.pathname !== canonical.pathname && current.pathname !== canonical.pathname + 'index.html') return;
  } else {
    // The GAS template supplies this marker only for the confirmed public deployment.
    if (script.dataset.gasProduction !== 'true' || current.protocol !== 'https:' ||
        !current.hostname.endsWith('.googleusercontent.com')) return;
  }

  window.ksFactoryAppVisitQueued = true;
  const recordVisit = () => {
    // The response may be lost after the write. Send at most once per document.
    Promise.resolve().then(() => fetch(config.endpoint, {
      method: 'POST',
      mode: 'no-cors',
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      keepalive: true,
      body: new URLSearchParams({ action: 'app_visit', appId })
    })).catch(() => {});
  };
  if (document.prerendering) {
    document.addEventListener('prerenderingchange', recordVisit, { once: true });
  } else {
    recordVisit();
  }
})();
