const KSF_ANALYTICS = Object.freeze({
  spreadsheet: 'KSF_ANALYTICS_SPREADSHEET',
  state: 'KSF_ANALYTICS_STATE_V1',
  remoteReady: 'KSF_ANALYTICS_REMOTE_READY',
  dayPrefix: 'KSF_ANALYTICS_DAY_',
  publicCache: 'ksf-analytics-public-v1',
  timezone: 'Asia/Tokyo',
  daily: '日別アクセス',
  registry: 'アプリ管理',
  dashboard: 'ダッシュボード',
  summary: '集計表'
});

function ksFactoryIsAppVisit_(event) {
  return Boolean(event && (event.parameter?.action === 'app_visit' ||
    event.parameters?.action?.includes('app_visit')));
}

function ksFactoryHandleAppVisit_(event) {
  const json = ok => ContentService.createTextOutput(JSON.stringify({ ok }))
    .setMimeType(ContentService.MimeType.JSON);
  const params = event.parameters || {};
  if (Object.keys(params).length !== 2 || params.action?.length !== 1 ||
      params.action[0] !== 'app_visit' || params.appId?.length !== 1) return json(false);

  const id = params.appId[0];
  if (!KS_FACTORY_ANALYTICS_CATALOG.some(app => app.id === id)) return json(false);

  const lock = LockService.getScriptLock();
  if (!lock.tryLock(3000)) return json(false);
  try {
    const props = PropertiesService.getScriptProperties();
    const state = JSON.parse(props.getProperty(KSF_ANALYTICS.state) || 'null');
    if (!state || !Object.hasOwn(state.active, id)) return json(false);

    const day = ksFactoryAnalyticsToday_();
    if (day < state.active[id]) return json(false);
    const key = KSF_ANALYTICS.dayPrefix + day;
    const counts = JSON.parse(props.getProperty(key) || '{}');
    const next = (Object.hasOwn(counts, id) ? counts[id] : 0) + 1;
    if (!Number.isSafeInteger(next)) return json(false);
    counts[id] = next;
    props.setProperty(key, JSON.stringify(counts));
    return json(true);
  } catch (error) {
    console.error('Analytics could not record a visit: ' + error.message);
    return json(false);
  } finally {
    lock.releaseLock();
  }
}

function ksFactoryAttachAnalyticsTotals_(event, legacy) {
  if (event?.parameter?.action !== 'analytics_totals' || legacy?.ok !== true) return legacy;
  try {
    const cache = CacheService.getScriptCache();
    const cached = cache.get(KSF_ANALYTICS.publicCache);
    if (cached) return { ...legacy, apps: JSON.parse(cached) };

    const props = PropertiesService.getScriptProperties();
    const state = JSON.parse(props.getProperty(KSF_ANALYTICS.state) || 'null');
    if (!state) return legacy;
    const daily = ksFactoryAnalyticsBook_(props, state).getSheetByName(KSF_ANALYTICS.daily);
    const totals = daily.getRange(2, 2, 1, state.ids.length).getValues()[0];
    const apps = Object.fromEntries(state.ids
      .map((id, index) => [id, totals[index]])
      .filter(([id, value]) => Object.hasOwn(state.active, id) &&
        KS_FACTORY_ANALYTICS_CATALOG.some(app => app.id === id) &&
        Number.isSafeInteger(value) && value >= 0));
    cache.put(KSF_ANALYTICS.publicCache, JSON.stringify(apps), 45);
    return { ...legacy, apps };
  } catch (error) {
    console.error('Analytics could not read app totals: ' + error.message);
    return legacy;
  }
}

function ksFactoryAnalyticsToday_() {
  return Utilities.formatDate(new Date(), KSF_ANALYTICS.timezone, 'yyyy-MM-dd');
}

function ksFactoryAnalyticsSerial_(day) {
  return Date.parse(day + 'T00:00:00Z') / 86400000 + 25569;
}

function ksFactoryAnalyticsBook_(props, state) {
  const id = props.getProperty(KSF_ANALYTICS.spreadsheet);
  if (!id) throw new Error('Set the ID of the dedicated private analytics spreadsheet.');
  if (state && state.spreadsheet !== id) throw new Error('The analytics spreadsheet ID has changed.');
  return SpreadsheetApp.openById(id);
}

function ksFactoryAnalyticsFit_(sheet, rows, columns) {
  const moreRows = rows - sheet.getMaxRows();
  const moreColumns = columns - sheet.getMaxColumns();
  if (moreRows > 0) sheet.insertRowsAfter(sheet.getMaxRows(), moreRows);
  if (moreColumns > 0) sheet.insertColumnsAfter(sheet.getMaxColumns(), moreColumns);
}

function ksFactoryAnalyticsColumn_(index) {
  let name = '';
  while (index > 0) {
    index -= 1;
    name = String.fromCharCode(65 + index % 26) + name;
    index = Math.floor(index / 26);
  }
  return name;
}

function ksFactorySyncAnalytics_() {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) return;
  try {
    const props = PropertiesService.getScriptProperties();
    const snapshot = props.getProperties();
    const state = JSON.parse(snapshot[KSF_ANALYTICS.state] || 'null');
    if (!state) return;
    const today = ksFactoryAnalyticsToday_();
    const cache = CacheService.getScriptCache();
    const syncedToday = KSF_ANALYTICS.dayPrefix + today;
    const keys = Object.keys(snapshot).filter(key => key.startsWith(KSF_ANALYTICS.dayPrefix) &&
      (key !== syncedToday || cache.get(syncedToday) !== snapshot[key])).sort();
    if (!keys.length) return;

    const daily = ksFactoryAnalyticsBook_(props, state).getSheetByName(KSF_ANALYTICS.daily);
    const work = keys.map(key => {
      const day = key.slice(KSF_ANALYTICS.dayPrefix.length);
      const serial = ksFactoryAnalyticsSerial_(day);
      const row = 3 + serial - state.epoch;
      if (!Number.isSafeInteger(row) || row < 3 || day > today) throw new Error('Invalid analytics day.');
      const counts = JSON.parse(snapshot[key]);
      const values = state.ids.map(id => Object.hasOwn(counts, id) ? counts[id] : '');
      return { key, day, row, values: [serial, ...values] };
    });
    const columns = state.ids.length + 1;
    ksFactoryAnalyticsFit_(daily, work[work.length - 1].row, columns);
    for (const day of work) {
      daily.getRange(day.row, 1, 1, columns).setValues([day.values]);
    }
    SpreadsheetApp.flush();

    for (const day of work) {
      // Daily values are absolute. Retrying an interrupted sync replaces the same row.
      if (day.day < today) props.deleteProperty(day.key);
      else cache.put(syncedToday, snapshot[day.key], 21600);
    }
    cache.remove(KSF_ANALYTICS.publicCache);
  } finally {
    lock.releaseLock();
  }
}
