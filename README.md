# K's Factory 教育アプリ

学校やおうちで使える教育アプリのポータルサイトです。

公開先: https://ks-factory1979.github.io/

## アプリの追加・変更

1. `apps.json` の `apps` に作品情報を追加します。
2. 公開済みの作品は `status` を `published` にして、HTTPSのゲームURLを設定します。
3. 紹介画像を同じフォルダーに置き、`cover` にファイル名を指定します。
4. Node.jsで `node build.cjs` を実行すると `index.html` が更新されます。
5. 更新したファイルをGitHubへ登録すると、GitHub Pagesに反映されます。

`status` が `coming-soon` の作品は、名前と「準備中」だけを表示します。その他の状態の作品は表示しません。未公開のゲームURLや運営用の情報をこのリポジトリへ入れないでください。

掲載する作品の記録保存やアクセス条件は、それぞれのアプリに依存します。この紹介ページには利用者の入力フォームやCookie・ローカル保存を使う独自処理を設けていません。アクセス集計が保存するのは回数と集計に必要な日付・アプリIDです。GitHub・Google側の標準ログとは別です。

タイピング村のゲーム本体・GAS管理コード・管理シート・認証情報は、このリポジトリには含みません。紹介画像は同作品の提供素材から使用しています。

「ひらがなタウンをつくろう！」のゲーム本体は `hiragana-town/` にあります。GASへの接続を外し、GitHub Pagesだけで動く形に移植しています。町の記録は端末・ブラウザ内に保存されます。GAS版からの引き継ぎやファイル構成は [ゲームの説明](hiragana-town/README.md) を参照してください。リポジトリを一括更新するときは、このフォルダーも含めてください。

「ひっぱれ！けいさんバトル」のゲーム本体は `calculation-battle/` にあります。ゲーム画面はGitHub Pagesから配信し、公式記録・月間王者・ゴーストはK's Factory一般公開バックエンドへ保存します。Googleログインは不要です。一般公開版の保存先は学校版GAS・学校版スプレッドシートと分離され、氏名・メールアドレスは保存しません。通常CPU戦と2人対戦は共有サーバーへ接続できない場合も遊べます。詳しい構成は [ゲームの説明](calculation-battle/README.md) を参照してください。

「10の塔」のゲーム本体は `tower-of-ten/` にあります。画面・素材・音をGitHub Pagesで配信し、共有記録と2〜4人のオンライン対戦はそれぞれ別の一般公開用GASへ接続します。自己ベストと設定は端末・ブラウザ内に保存し、氏名・メールアドレスは保存しません。構成・更新・ロールバックは [ゲームの説明](tower-of-ten/README.md) を参照してください。

## Google検索向けの設定

`build.cjs` は、検索用のタイトル・説明・正式URL・WebSite構造化データを含むHTMLに加えて、`robots.txt` と `sitemap.xml` を生成します。サイトマップには、このサイトで公開しているページの正式URLだけを載せます。別の配信先にあるゲーム本体のURLや、準備中の作品は入れていません。

`googleSiteVerification` は、Search Consoleで運営者の所有権を確認するため、ページ内へ公開する専用の確認コードです。ログイン用のパスワードやAPIキーではありません。確認後も削除せず、サイトの更新時に引き継ぎます。

検索への掲載や掲載順位はGoogleの判断によります。Search Consoleで登録状況を確認し、ページを追加した際はサイトマップも更新してください。

## K’s Factory Analytics

トップページの既存累計と、各アプリを開いた延べ回数を別々に集計します。各アプリへの直リンクと再読み込みを含みます。アプリ内の画面遷移やリンクのクリックには加算処理を置いていません。端末ID、Cookie、IPアドレス、名前、閲覧履歴は集計データに含めません。正式環境の1ページにつき送信は1回で、通信に失敗しても再送せず、ゲームはそのまま起動します。

### アプリ・掲載情報を追加する

1. `apps.json` に正式なアプリID・公開URLを登録します。確認できた公開日・バージョン・最終更新日を `analytics.publishedOn`・`analytics.version`・`analytics.updatedOn` に記入します。日付は `YYYY-MM-DD` です。
2. GitHub Pagesで配信するアプリのHTMLに `<script src="../app-access.js" data-app-id="アプリID" async></script>` を追加します。HTMLからサイトルートの `app-access.js` へ届く相対パスを指定します。
3. `node build.cjs` を実行します。生成された `analytics/AnalyticsCatalog.gs` をカウンターGASへ反映し、エディタから `ksFactorySetupAnalytics` を実行します。既存の登録順とデータを保持したまま、追加・更新した情報がダッシュボードへ入ります。
4. GASの既存デプロイに新しい版を割り当てた後に、GitHub Pagesへ反映します。GAS配信の作品は、ゲーム側への組み込みも確認してから、カウンターのスクリプトプロパティ `KSF_ANALYTICS_REMOTE_READY` に対象IDをカンマ区切りで登録します。

### 初回設定と復旧

- カウンターとタイピング村は、`apps.json` の `/exec` とプロジェクト内のデプロイIDを照合します。公開版のコード・現行デプロイのバージョン・トップ累計の保存先と集計開始日をバックアップします。学校用のプロジェクトやシートは対象外です。
- 運営アカウントの非公開スプレッドシート `K’s Factory Analytics` のIDをカウンターGASのスクリプトプロパティ `KSF_ANALYTICS_SPREADSHEET` に設定します。シートはリンク公開せず、管理用IDはリポジトリへ入れません。
- カウンターGASに `analytics/` の3つの `.gs` ファイルを追加します。既存 `doPost(e)` の先頭で `if (ksFactoryIsAppVisit_(e)) return ksFactoryHandleAppVisit_(e);` を追加します。既存 `doGet(e)` が累計のペイロードをJSONP化する箇所で `ksFactoryAttachAnalyticsTotals_(e, payload)` を通します。コールバック名 `ksFactoryCounter` と従来の `visit` 処理は保持します。
- カウンターGASの `appsscript.json` でOAuth権限を明示している場合は、既存の権限を保持して `https://www.googleapis.com/auth/spreadsheets` と `https://www.googleapis.com/auth/script.scriptapp` を追加し、運営アカウントで承認します。前者は専用シートの読み書き、後者はこのプロジェクトの定期実行設定に使います。
- `ksFactorySetupAnalytics` をエディタで実行し、非公開シートの集計・グラフと5分おきの反映トリガーを作成します。導入後はカウンターの `analytics_totals` 応答に有効なアプリの累計が付くことを少数のアクセスで確認します。既存の `/exec` とアクセス権は維持します。
- タイピング村は、公開・プレイ画面を返す処理にだけ、同じ `app-access.js` をHTTPSの絶対URLで組み込みます。サーバー側で `ScriptApp.getService().getUrl()` が対象の公開 `/exec` と一致する場合だけ、`data-app-id="typing-village" data-gas-production="true" referrerpolicy="no-referrer" async` を付けたscriptタグを出力します。テスト配信・管理・ランキング起動口は従来の処理を使います。
- 切り戻す場合は、先にGitHub Pagesを更新前の版へ戻して加算コードの配信を止めます。カウンターGASとタイピング村GASを記録済みの旧バージョンに戻します。既存保存先と集計シート、未反映の日次件数を保持します。シート内の「日別アクセス」は行位置が日付に対応するため、閲覧や並べ替えはダッシュボードを使います。

集計シートには通常約5分おきに反映します。集計値の表示には短いキャッシュがあり、未取得は「—」、取得済みの0件は「0」と表示します。校内ネットワークの通信制限、GASの同時実行・利用上限、機械的なアクセスにより、実際の回数と差が出る場合があります。

「地図記号忍者」のゲーム本体は `chizu-kigou-ninja/` にあります。地図記号60種類をスワイプで見分ける学習アクションです。学習記録・小判・購入済みの刀と装備は同じ端末・ブラウザ内に保存します。共有端末・URL変更時の保存範囲はゲーム内の「記録の保存」に案内しています。詳しくは [ゲームの説明](chizu-kigou-ninja/README.md) をご覧ください。
