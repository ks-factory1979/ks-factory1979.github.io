const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const root = path.join(__dirname, '..');
const read = name => fs.readFileSync(path.join(root, name), 'utf8');
const catalog = JSON.parse(read('apps.json'));
const published = catalog.apps.filter(app => app.status === 'published');
const settle = () => new Promise(resolve => setImmediate(resolve));

test('published app entry points use one shared script and upcoming apps are excluded', () => {
  for (const app of published.filter(app => app.url.startsWith(catalog.siteUrl))) {
    const page = read(app.id + '/index.html');
    assert.equal((page.match(/src="\.\.\/app-access\.js"/g) || []).length, 1);
    assert.match(page, new RegExp('data-app-id="' + app.id + '" async'));
  }
  const portal = read('index.html');
  for (const app of catalog.apps) {
    assert.equal(portal.includes('data-access-app="' + app.id + '"'), app.status === 'published');
  }
  assert.match(portal, /トップページ累計/);
  assert.match(portal, /再読み込みを含み/);
  assert.equal((portal.match(/src="counter\.js\?v=[a-f0-9]{12}"/g) || []).length, 1);
});

function startApp(url, dataset, options = {}) {
  const sent = [];
  const events = new Map();
  const document = {
    currentScript: { dataset },
    prerendering: Boolean(options.prerender),
    addEventListener(event, handler, settings) { events.set(event, { handler, settings }); }
  };
  const window = { location: { href: url } };
  const context = vm.createContext({
    window, document, URL, URLSearchParams,
    fetch(endpoint, request) {
      sent.push({ endpoint, request });
      return options.offline ? Promise.reject(new Error('offline')) : Promise.resolve({});
    }
  });
  const loadScript = () => vm.runInContext(read('app-access.js'), context);
  loadScript();
  return { sent, events, loadScript };
}

test('direct load sends one anonymous event per document even if the tag runs twice', async () => {
  const observed = startApp(catalog.siteUrl + 'hiragana-town/?classroom=1#play', { appId: 'hiragana-town' });
  observed.loadScript();
  await settle();
  assert.equal(observed.sent.length, 1);
  const { endpoint, request } = observed.sent[0];
  assert.equal(endpoint, catalog.counterUrl);
  assert.equal(request.method, 'POST');
  assert.equal(request.credentials, 'omit');
  assert.equal(request.referrerPolicy, 'no-referrer');
  assert.deepEqual(Object.fromEntries(request.body), { action: 'app_visit', appId: 'hiragana-town' });
  const reload = startApp(catalog.siteUrl + 'hiragana-town/index.html', { appId: 'hiragana-town' });
  await settle();
  assert.equal(reload.sent.length, 1);
});

test('development and wrong routes are ignored', async () => {
  const app = { appId: 'chizu-kigou-ninja' };
  for (const href of [
    'http://localhost:8080/chizu-kigou-ninja/',
    'file:///tmp/chizu-kigou-ninja/index.html',
    catalog.siteUrl + 'chizu-kigou-ninja/?dev=1',
    catalog.siteUrl + 'chizu-kigou-ninja/?symbol-check=1',
    catalog.siteUrl + 'chizu-kigou-ninja/preview.html',
    catalog.siteUrl + 'tower-of-ten/'
  ]) {
    const observed = startApp(href, app);
    await settle();
    assert.equal(observed.sent.length, 0, href);
  }
});

test('GAS iframe needs the production marker and an HTTPS Google user-content host', async () => {
  const iframe = 'https://preview-script.googleusercontent.com/userCodeAppPanel';
  const dataset = { appId: 'typing-village', gasProduction: 'true' };
  const ready = startApp(iframe, dataset);
  const preview = startApp(iframe, { appId: 'typing-village' });
  const other = startApp('https://googleusercontent.com.example.net/', dataset);
  await settle();
  assert.equal(ready.sent.length, 1);
  assert.equal(preview.sent.length, 0);
  assert.equal(other.sent.length, 0);
});

test('prerendering waits for activation and a rejected request is sent only once', async () => {
  const observed = startApp(catalog.siteUrl + 'tower-of-ten/', { appId: 'tower-of-ten' }, {
    prerender: true, offline: true
  });
  observed.loadScript();
  await settle();
  assert.equal(observed.sent.length, 0);
  const onActivation = observed.events.get('prerenderingchange');
  assert.equal(onActivation.settings.once, true);
  onActivation.handler();
  await settle();
  assert.equal(observed.sent.length, 1);
});

test('portal writes once, retries a partial read, and distinguishes zero from missing', async () => {
  const fromUrl = new URL(catalog.siteUrl);
  const topCounter = { dataset: { endpoint: catalog.counterUrl, siteOrigin: fromUrl.origin } };
  const total = { textContent: '—' };
  const status = { textContent: '' };
  const makeBadge = app => ({
    dataset: { accessApp: app }, label: { textContent: '—' },
    querySelector() { return this.label; }, setAttribute(name, value) { this[name] = value; }
  });
  const badges = ['hiragana-town', 'tower-of-ten', 'typing-village'].map(makeBadge);
  const injected = [];
  const posts = [];
  const timers = new Map();
  let timerId = 0;
  const window = {};
  const document = {
    getElementById: id => ({
      'access-counter': topCounter, 'access-count': total, 'access-count-status': status
    })[id],
    querySelectorAll: () => badges,
    createElement: () => ({ remove() {} }),
    head: { appendChild: script => injected.push(script) }
  };
  const context = vm.createContext({
    window, document, location: fromUrl, URL, URLSearchParams,
    setTimeout: (callback, delay) => {
      timers.set(++timerId, { callback, delay });
      return timerId;
    },
    clearTimeout: id => timers.delete(id),
    fetch: (endpoint, request) => { posts.push([endpoint, request]); return Promise.resolve({}); }
  });
  vm.runInContext(read('counter.js'), context);
  vm.runInContext(read('counter.js'), context);
  await settle();
  assert.equal(posts.length, 1);
  assert.deepEqual(Object.fromEntries(posts[0][1].body), { action: 'visit' });
  assert.equal(injected.length, 1);
  assert.equal(new URL(injected[0].src).searchParams.get('action'), 'analytics_totals');
  window.ksFactoryCounter({ ok: true, total: 5432, startedOn: '2026-09-07' });
  assert.equal(total.textContent, '5,432');
  const retry = [...timers.values()].find(timer => timer.delay === 1500);
  assert.ok(retry);
  retry.callback();
  assert.equal(injected.length, 2);
  assert.equal(new URL(injected[1].src).searchParams.get('action'), 'analytics_totals');
  assert.equal(posts.length, 1);
  window.ksFactoryCounter({
    ok: true, total: 5432, startedOn: '2026-09-07', apps: { 'hiragana-town': 0, 'tower-of-ten': 1234 }
  });
  assert.equal(total.textContent, '5,432');
  assert.equal(status.textContent, '2026/09/07 からの合計');
  assert.deepEqual(badges.map(badge => badge.label.textContent), ['0', '1,234', '—']);
});

function makeGas() {
  const props = new Map([['LEGACY_TOTAL', '4532'], ['LEGACY_STARTED_ON', '2026-09-07']]);
  const sheetRows = new Map();
  const cache = new Map();
  const dates = { today: '2026-12-13', timezone: '' };
  const failure = { busy: false, flush: false };
  let locked = false;
  const context = vm.createContext({
    console: { error() {} },
    LockService: { getScriptLock: () => ({
      tryLock() {
        if (locked || failure.busy) return false;
        locked = true;
        return true;
      },
      releaseLock() {
        assert.ok(locked);
        locked = false;
      }
    }) },
    ContentService: {
      MimeType: { JSON: 'json' },
      createTextOutput: text => ({ setMimeType: () => JSON.parse(text) })
    },
    Utilities: { formatDate: (date, timezone) => { dates.timezone = timezone; return dates.today; } },
    PropertiesService: { getScriptProperties: () => ({
      getProperty: key => props.get(key) ?? null,
      getProperties: () => Object.fromEntries(props),
      setProperty: (key, value) => { assert.ok(locked); props.set(key, value); },
      deleteProperty: key => { assert.ok(locked); props.delete(key); }
    }) },
    CacheService: { getScriptCache: () => ({
      get: key => cache.get(key),
      put: (key, value) => cache.set(key, value),
      remove: key => cache.delete(key)
    }) },
    SpreadsheetApp: {
      openById: id => {
        assert.equal(id, 'private-sheet');
        return { getSheetByName: name => {
          assert.equal(name, '日別アクセス');
          return {
            getMaxRows: () => 1000,
            getMaxColumns: () => 26,
            getRange: (row, col, height, width) => ({
              setValues: ([values]) => {
                assert.ok(locked);
                assert.equal(col, 1);
                assert.equal(height, 1);
                assert.equal(width, values.length);
                sheetRows.set(row, Array.from(values));
              },
              getValues: () => {
                assert.equal(row, 2);
                return [Array.from({ length: width }, (_, i) => [...sheetRows.values()]
                  .reduce((total, values) => total + (values[i + 1] || 0), 0))];
              }
            })
          };
        } };
      },
      flush: () => { if (failure.flush) throw new Error('temporary spreadsheet error'); }
    }
  });
  const core = vm.runInContext([
    read('analytics/AnalyticsCatalog.gs'), read('analytics/Analytics.gs'), read('analytics/AnalyticsDashboard.gs'),
    '({ config: KSF_ANALYTICS, serial: ksFactoryAnalyticsSerial_, column: ksFactoryAnalyticsColumn_, ' +
      'recognize: ksFactoryIsAppVisit_, visit: ksFactoryHandleAppVisit_, totals: ksFactoryAttachAnalyticsTotals_, sync: ksFactorySyncAnalytics_, dashboard: ksFactoryBuildAnalyticsDashboard_ })'
  ].join('\n'), context);
  const ids = published.map(app => app.id);
  const active = Object.fromEntries(ids.filter(id => id !== 'typing-village').map(id => [id, dates.today]));
  props.set(core.config.spreadsheet, 'private-sheet');
  props.set(core.config.state, JSON.stringify({
    ids, active, spreadsheet: 'private-sheet', epoch: core.serial(dates.today)
  }));
  const legacy = { ok: true, total: 4532, startedOn: '2026-09-07' };
  const totals = () => core.totals({ parameter: { action: 'analytics_totals' } }, legacy);
  const event = appId => ({ parameters: { action: ['app_visit'], appId: [appId] } });
  return { core, event, totals, props, sheetRows, dates, failure, legacy };
}

test('GAS accepts only enabled app IDs and a single increment with no extra parameters', () => {
  const gas = makeGas();
  for (const id of ['coloring-logic', 'typing-village', '__proto__', 'unknown']) {
    assert.equal(gas.core.visit(gas.event(id)).ok, false);
  }
  assert.equal(gas.core.recognize({ parameter: { action: 'visit' }, parameters: { action: ['visit', 'app_visit'] } }), true);
  assert.equal(gas.core.visit({ parameters: { ...gas.event('tower-of-ten').parameters, total: ['999'] } }).ok, false);
  assert.equal(gas.core.visit({ parameters: { action: ['app_visit'], appId: ['tower-of-ten', 'tower-of-ten'] } }).ok, false);
  assert.equal(gas.core.visit(gas.event('tower-of-ten')).ok, true);
  assert.equal(gas.dates.timezone, 'Asia/Tokyo');
  assert.equal(gas.props.get('LEGACY_TOTAL'), '4532');
  assert.equal(gas.props.get('LEGACY_STARTED_ON'), '2026-09-07');
});

test('daily aggregation batches writes, and public reads return only totals without counting', async () => {
  const gas = makeGas();
  await Promise.all(Array.from({ length: 40 }, () => Promise.resolve().then(() => {
    assert.equal(gas.core.visit(gas.event('chizu-kigou-ninja')).ok, true);
  })));
  gas.failure.busy = true;
  assert.equal(gas.core.visit(gas.event('chizu-kigou-ninja')).ok, false);
  gas.failure.busy = false;
  assert.equal(gas.totals().apps['chizu-kigou-ninja'], 0);
  gas.core.sync();
  const first = gas.totals();
  assert.equal(first.apps['chizu-kigou-ninja'], 40);
  assert.equal(first.apps['tower-of-ten'], 0);
  assert.equal(Object.hasOwn(first.apps, 'typing-village'), false);
  assert.equal(first.total, 4532);
  assert.deepEqual(Object.keys(first).sort(), ['apps', 'ok', 'startedOn', 'total']);
  assert.equal(gas.core.totals({ parameter: {} }, gas.legacy), gas.legacy);
  assert.equal(gas.totals().apps['chizu-kigou-ninja'], 40);
  assert.equal(gas.sheetRows.size, 1);
});

test('failed sheet sync can be retried without double counting across JST dates', () => {
  const gas = makeGas();
  assert.equal(gas.core.visit(gas.event('calculation-battle')).ok, true);
  gas.dates.today = '2026-12-14';
  assert.equal(gas.core.visit(gas.event('calculation-battle')).ok, true);
  const previous = gas.core.config.dayPrefix + '2026-12-13';
  gas.failure.flush = true;
  assert.throws(() => gas.core.sync(), /temporary spreadsheet error/);
  assert.ok(gas.props.has(previous));
  gas.failure.flush = false;
  gas.core.sync();
  gas.core.sync();
  assert.equal(gas.totals().apps['calculation-battle'], 2);
  assert.equal(gas.props.has(previous), false);
  assert.equal(gas.sheetRows.size, 2);
  assert.equal(gas.sheetRows.get(4)[0], gas.sheetRows.get(3)[0] + 1);
  assert.equal(gas.core.column(31), 'AE');
});

test('dashboard formulas use disjoint dates and offer one series across 90 days and 24 months', () => {
  const recorded = new Map();
  let charts = 0;
  const chain = new Proxy({}, {
    get(target, method) {
      if (method === 'then') return undefined;
      return () => chain;
    }
  });
  const makeSheet = tab => ({
    getName: () => tab,
    getMaxRows: () => 1000,
    getMaxColumns: () => 26,
    getCharts: () => [],
    clearContents() {},
    setHiddenGridlines() {},
    setFrozenRows() {},
    setColumnWidths() {},
    setColumnWidth() {},
    setRowHeights() {},
    setRowHeight() {},
    newChart: () => chain,
    insertChart() { charts += 1; },
    getRange: (...args) => {
      const key = [tab, ...args].join(':');
      return new Proxy({}, { get(target, method) {
        if (method === 'getValue') return () => '';
        if (['setFormula', 'setFormulas'].includes(method)) {
          return value => { recorded.set(key, value); return chain; };
        }
        return () => chain;
      } });
    }
  });
  const build = vm.runInNewContext([
    read('analytics/Analytics.gs'), read('analytics/AnalyticsDashboard.gs'), 'ksFactoryBuildAnalyticsDashboard_'
  ].join('\n'), {
    SpreadsheetApp: { newDataValidation: () => chain },
    Charts: {
      ChartType: { BAR: 'BAR', LINE: 'LINE' },
      ChartMergeStrategy: { MERGE_COLUMNS: 'columns' },
      ChartHiddenDimensionStrategy: { SHOW_BOTH: 'both' }
    }
  });
  const rows = [
    ['tower-of-ten', '10の塔', '', '', '', '2026-10-03', true, '2026-10-03'],
    ['typing-village', 'タイピング村', '', '', '', '', true, '']
  ];
  build({ dashboard: makeSheet('dashboard'), summary: makeSheet('summary') }, rows);
  const formula = recorded.get('summary:2:1:2:12')[0];
  assert.match(formula[7], /TODAY\(\)-6/);
  assert.match(formula[8], /TODAY\(\)-29/);
  assert.match(formula[9], /TODAY\(\)-59.*集計期間不足.*TODAY\(\)-59.*TODAY\(\)-30/);
  assert.match(formula[10], /J2=0.*比較なし/);
  assert.match(recorded.get('dashboard:A10'), /SORT\(FILTER.*G2:G3="公開中".*FALSE,1,TRUE\)/);
  assert.equal(recorded.get('summary:2:14:90:2').length, 90);
  assert.equal(recorded.get('summary:2:16:24:2').length, 24);
  assert.equal(charts, 4);
});
