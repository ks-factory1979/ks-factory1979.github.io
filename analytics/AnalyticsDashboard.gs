/** Run from the existing counter project's editor with a dedicated private sheet. */
function ksFactorySetupAnalytics() {
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const props = PropertiesService.getScriptProperties();
    const previous = JSON.parse(props.getProperty(KSF_ANALYTICS.state) || 'null');
    const book = ksFactoryAnalyticsBook_(props, previous);
    if (book.getName() !== 'K’s Factory Analytics') throw new Error('Open the dedicated K’s Factory Analytics spreadsheet.');
    const today = ksFactoryAnalyticsToday_();
    const ready = new Set((props.getProperty(KSF_ANALYTICS.remoteReady) || '').split(',').map(id => id.trim()));
    const tabs = Object.fromEntries(['dashboard', 'registry', 'daily', 'summary'].map(key => [
      key, book.getSheetByName(KSF_ANALYTICS[key]) || book.insertSheet(KSF_ANALYTICS[key])
    ]));
    const registry = tabs.registry;
    const existing = registry.getLastRow() > 1
      ? registry.getRange(2, 1, registry.getLastRow() - 1, 8).getDisplayValues()
      : [];
    const current = new Map(KS_FACTORY_ANALYTICS_CATALOG.map(app => [app.id, app]));
    const byId = new Map(existing.map(row => [row[0], row]));
    const ids = [...new Set([...existing.map(row => row[0]), ...current.keys()])];
    if (previous && previous.ids.some((id, index) => ids[index] !== id)) {
      throw new Error('The app registry row order has changed.');
    }

    book.setSpreadsheetTimeZone(KSF_ANALYTICS.timezone);
    book.setRecalculationInterval(SpreadsheetApp.RecalculationInterval.HOUR);
    const active = Object.create(null);
    const rows = ids.map(id => {
      const app = current.get(id);
      const old = byId.get(id);
      const enabled = app && (!app.remote || ready.has(id));
      const activeSince = enabled ? (old?.[7] || today) : '';
      if (enabled) active[id] = activeSince;
      const start = old?.[5] || activeSince;
      if (!app) return [id, ...old.slice(1, 6), false, ''];
      const title = app.title.startsWith('=') ? "'" + app.title : app.title;
      return [id, title, app.publishedOn, app.version, app.updatedOn, start, true, activeSince];
    });

    ksFactoryAnalyticsFit_(registry, rows.length + 1, 8);
    registry.getRange('A:H').setNumberFormat('@');
    registry.getRange(1, 1, rows.length + 1, 8).setValues([[
      'アプリID', 'アプリ名', '公開日', 'バージョン', '最終更新日', '集計開始日', '公開状態', '比較期間の起点'
    ], ...rows.map(row => [...row.slice(0, 6), row[6] ? '公開中' : '非公開', row[7]])]);
    ksFactoryAnalyticsHeader_(registry.getRange('A1:H1'));
    registry.setFrozenRows(1);
    registry.setColumnWidths(1, 8, 130);
    registry.setColumnWidth(2, 240);

    const daily = tabs.daily;
    ksFactoryAnalyticsFit_(daily, 3, ids.length + 1);
    daily.getRange(1, 1, 2, ids.length + 1).setValues([
      ['日付（日本時間）', ...ids],
      ['累計', ...ids.map((id, index) => {
        const column = ksFactoryAnalyticsColumn_(index + 2);
        return '=SUM(' + column + '3:' + column + ')';
      })]
    ]);
    daily.getRange('A3:A').setNumberFormat('yyyy/mm/dd');
    ksFactoryAnalyticsHeader_(daily.getRange(1, 1, 1, ids.length + 1));
    daily.setFrozenRows(2);
    daily.setFrozenColumns(1);
    daily.setColumnWidth(1, 150);
    daily.setColumnWidths(2, ids.length, 160);

    ksFactoryBuildAnalyticsDashboard_(tabs, rows);
    book.setActiveSheet(tabs.dashboard);
    tabs.summary.hideSheet();
    SpreadsheetApp.flush();

    const state = { ids, active, epoch: previous?.epoch ?? ksFactoryAnalyticsSerial_(today), spreadsheet: book.getId() };
    props.setProperty(KSF_ANALYTICS.state, JSON.stringify(state));
    const cache = CacheService.getScriptCache();
    cache.remove(KSF_ANALYTICS.publicCache);
    cache.remove(KSF_ANALYTICS.dayPrefix + today);
    if (!ScriptApp.getProjectTriggers().some(trigger => trigger.getHandlerFunction() === 'ksFactorySyncAnalytics_')) {
      ScriptApp.newTrigger('ksFactorySyncAnalytics_').timeBased().everyMinutes(5).create();
    }
    console.log(book.getUrl());
    return book.getUrl();
  } finally {
    lock.releaseLock();
  }
}

function ksFactoryAnalyticsHeader_(range) {
  return range.setBackground('#214766').setFontColor('#ffffff').setFontWeight('bold').setWrap(true);
}

function ksFactoryBuildAnalyticsDashboard_(tabs, rows) {
  const board = tabs.dashboard;
  const summary = tabs.summary;
  const headers = ['アプリ名', '公開日', 'バージョン', '最終更新日', '集計開始日',
    '累計', '今日', '直近7日', '直近30日', '前の30日', '増減率'];
  const last = rows.length + 1;
  const registry = "'アプリ管理'";
  const daily = "'日別アクセス'";
  const ref = "'集計表'";
  const dash = "'ダッシュボード'";
  const selection = dash + '!$B$6';
  const clock = 'TODAY()';
  const dates = daily + '!$A$3:$A';
  const dataRows = rows.map((row, i) => {
    const rowNumber = i + 2;
    const column = ksFactoryAnalyticsColumn_(i + 2);
    const source = c => registry + '!' + c + rowNumber;
    const value = c => '=IF(' + source(c) + '="","未確認",' + source(c) + ')';
    const counts = daily + '!' + column + '3:' + column;
    const sum = (start, end) => 'SUMIFS(' + counts + ',' + dates + ',">="&' + start +
      ',' + dates + ',"<="&' + end + ')';
    const whenCounting = formula => '=IF(E' + rowNumber + '="","",' + formula + ')';
    const activeSince = source('H');
    return [
      '=' + source('B'), value('C'), value('D'), value('E'), '=IF(' + source('F') + '="","",' + source('F') + ')',
      whenCounting(daily + '!' + column + '2'),
      whenCounting(sum(clock, clock)),
      whenCounting(sum(clock + '-6', clock)),
      whenCounting(sum(clock + '-29', clock)),
      '=IF(OR(' + activeSince + '="",IFERROR(DATEVALUE(' + activeSince + '),1E9)>' + clock +
        '-59),"集計期間不足",' + sum(clock + '-59', clock + '-30') + ')',
      '=IF(ISTEXT(J' + rowNumber + '),J' + rowNumber + ',IF(J' + rowNumber +
        '=0,"比較なし（前期0）",I' + rowNumber + '/J' + rowNumber + '-1))',
      '=IF(ISNUMBER(I' + rowNumber + '),I' + rowNumber + ',-1)'
    ];
  });

  ksFactoryAnalyticsFit_(summary, Math.max(last, 91), 17);
  summary.clearContents();
  summary.getRange(1, 1, 1, 12).setValues([[...headers, '並べ替え用']]);
  summary.getRange(2, 1, dataRows.length, 12).setFormulas(dataRows);

  summary.getRange('N1:Q1').setValues([['日付', 'アクセス回数', '月', 'アクセス回数']]);
  const lastColumn = ksFactoryAnalyticsColumn_(last);
  const idColumn = 'MATCH(' + selection + ',' + daily + '!$B$1:$' + lastColumn + '$1,0)';
  const selectedCounts = 'INDEX(' + daily + '!$B$3:$' + lastColumn + ',0,' + idColumn + ')';
  const firstDay = 'IFERROR(DATEVALUE(VLOOKUP(' + selection + ',' + registry + '!A2:F' + last + ',6,FALSE)),1E9)';
  const dailyPoints = Array.from({ length: 90 }, (_, index) => {
    const row = index + 2;
    return ['=' + clock + '-' + (89 - index), '=IF(N' + row + '<' + firstDay +
      ',"",SUMIF(' + dates + ',N' + row + ',' + selectedCounts + '))'];
  });
  const monthlyPoints = Array.from({ length: 24 }, (_, index) => {
    const row = index + 2;
    return ['=EOMONTH(' + clock + ',' + (index - 24) + ')+1', '=IF(EOMONTH(P' + row +
      ',0)<' + firstDay + ',"",SUMIFS(' + selectedCounts + ',' + dates +
      ',">="&P' + row + ',' + dates + ',"<"&EDATE(P' + row + ',1)))'];
  });
  summary.getRange(2, 14, dailyPoints.length, 2).setFormulas(dailyPoints);
  summary.getRange(2, 16, monthlyPoints.length, 2).setFormulas(monthlyPoints);
  summary.getRange('N2:N91').setNumberFormat('m/d');
  summary.getRange('P2:P25').setNumberFormat('yyyy/mm');

  const selected = board.getRange('B6').getValue();
  board.clearContents();
  board.getRange('A1:K8').breakApart();
  board.setHiddenGridlines(true);
  board.setFrozenRows(9);
  board.setColumnWidths(2, 10, 107);
  board.setColumnWidth(1, 235);
  board.setColumnWidth(11, 155);
  board.setRowHeights(1, 9, 29);
  board.setRowHeight(4, 42);
  board.getRange('A1:K1').merge().setValue('K’s Factory Analytics')
    .setBackground('#142b49').setFontColor('#ffffff').setFontWeight('bold').setFontSize(18);
  board.getRange('A2:K2').merge().setValue('アプリを開いた延べ回数（再読み込みを含む）｜日本時間｜トップページの累計は集計対象外');
  const metrics = [
    ['全アプリ累計', '=SUM(F10:F)'],
    ['直近30日', '=SUM(I10:I)'],
    ['直近7日', '=SUM(H10:H)'],
    ['今日', '=SUM(G10:G)'],
    ['公開アプリ数', '=COUNTIF(' + registry + '!G2:G,"公開中")']
  ];
  metrics.forEach(([label, formula], index) => {
    const col = index * 2 + 1;
    board.getRange(3, col, 1, 2).merge().setValue(label).setBackground('#eaf3f8').setFontWeight('bold');
    board.getRange(4, col, 1, 2).merge().setFormula(formula).setNumberFormat('#,##0')
      .setBackground('#eaf3f8').setFontColor('#142b49').setFontWeight('bold').setFontSize(21);
  });
  board.getRange('A6').setValue('推移を見るアプリ');
  const choices = rows.filter(row => row[6]).map(row => row[0]);
  const defaultApp = rows.find(row => row[6] && row[7])?.[0] || choices[0];
  board.getRange('B6:C6').merge().setDataValidation(SpreadsheetApp.newDataValidation()
    .requireValueInList(choices, true).setAllowInvalid(false).build())
    .setValue(choices.includes(selected) ? selected : defaultApp).setBackground('#e5f5f2');
  board.getRange('D6:K6').merge().setFormula('=IFERROR(VLOOKUP(B6,' + registry + '!A2:B' + last + ',2,FALSE),"")');
  board.getRange('A7:K7').merge()
    .setValue('直近7日・30日は今日を含みます。増減率は連続60日分から。日別表への反映は通常約5分ごとです。');
  board.getRange('A8:K8').merge()
    .setValue('全アプリは集計中の実績を合算しています。空欄は集計開始前です。推移は日別90日、月別24か月です。');
  board.getRange(9, 1, 1, headers.length).setValues([headers]);
  ksFactoryAnalyticsHeader_(board.getRange('A9:K9'));
  const visible = registry + '!G2:G' + last + '="公開中"';
  board.getRange('A10').setFormula('=SORT(FILTER(' + ref + '!A2:K' + last + ',' + visible +
    '),FILTER(' + ref + '!L2:L' + last + ',' + visible + '),FALSE,1,TRUE)');
  board.getRange(10, 6, choices.length, 5).setNumberFormat('#,##0');
  board.getRange(10, 11, choices.length, 1).setNumberFormat('+0.0%;-0.0%;0.0%');
  ksFactoryBuildAnalyticsCharts_(board, summary, choices.length);
}

function ksFactoryBuildAnalyticsCharts_(board, summary, appCount) {
  board.getCharts().forEach(chart => board.removeChart(chart));
  const firstRow = 12 + appCount;
  const names = board.getRange(9, 1, appCount + 1, 1);
  const barHeight = Math.max(280, 24 * appCount + 90);
  const lowerRow = firstRow + Math.ceil(barHeight / 20) + 2;
  const charts = [
    ['アプリ別累計アクセス数', Charts.ChartType.BAR, [names, board.getRange(9, 6, appCount + 1, 1)], firstRow, 1, barHeight],
    ['直近30日のアクセス数', Charts.ChartType.BAR, [names, board.getRange(9, 9, appCount + 1, 1)], firstRow, 5, barHeight],
    ['日別アクセス（選択したアプリ）', Charts.ChartType.LINE, [summary.getRange('N1:O91')], lowerRow, 1, 280],
    ['月別アクセス（選択したアプリ）', Charts.ChartType.LINE, [summary.getRange('P1:Q25')], lowerRow, 5, 280]
  ];
  for (const [title, type, ranges, row, column, height] of charts) {
    const chart = board.newChart().setChartType(type).setNumHeaders(1)
      .setMergeStrategy(Charts.ChartMergeStrategy.MERGE_COLUMNS)
      .setHiddenDimensionStrategy(Charts.ChartHiddenDimensionStrategy.SHOW_BOTH)
      .setPosition(row, column, 0, 0)
      .setOption('title', title).setOption('width', 535).setOption('height', height)
      .setOption('colors', ['#007c83']).setOption('legend', { position: 'none' });
    ranges.forEach(range => chart.addRange(range));
    board.insertChart(chart.build());
  }
}
