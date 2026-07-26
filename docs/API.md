# API仕様

## 基本方針

ReactはREST APIを通してデータを操作する。ReactからSQLiteを直接操作しない。

APIサーバーは Node.js + Express + TypeScript で実装する。入力値検証には Zod を使う。

## 共通ルール

日付形式:

    YYYY-MM-DD

期間指定:

- `from` は含む。
- `to` は含まない。

例:

    from=2026-06-01
    to=2026-07-01

## CORSとセキュリティヘッダー

ブラウザからのAPIアクセスはCORSで許可Originを制限する。

- 許可Originは環境変数 `ALLOWED_ORIGINS` にカンマ区切りで指定する。
- 未指定時は開発用として `http://localhost:49582`, `http://127.0.0.1:49582`, `http://localhost:58234`, `http://127.0.0.1:58234` を許可する。
- Tailscale経由で別端末からアクセスする場合は、実際にブラウザで開くURLのOriginを `ALLOWED_ORIGINS` に追加する。
- 許可されていないOriginからのブラウザリクエストは403を返す。
- OPTIONS preflight は許可Originの場合204を返す。
- CORSはブラウザのOrigin制御であり、APIへの直接到達を防ぐ認証機能ではない。到達元の制限はTailscale ACLやfirewallで行う。
- APIには基本的なレート制限を適用する。標準では1分あたり300リクエストを上限とする。
- JSON bodyは32KBを上限とする。

APIレスポンスには以下のセキュリティヘッダーを付与する。

- Content-Security-Policy
- Cross-Origin-Resource-Policy
- Permissions-Policy
- Referrer-Policy
- X-Content-Type-Options
- X-Frame-Options

`X-Powered-By` は無効化する。

CSPは同一Originのビルド済みJS/CSSだけを読み込める方針にする。新しいUIを追加する場合も、インラインscriptやインラインstyleに依存しない。

## 画面配信

本番運用では `pnpm build` 後、Expressサーバーが `client/dist` の静的ファイルを配信する。
この場合、ブラウザで開く画面と `/api/*` は同じOriginになり、開放するポートはExpressサーバーのポートのみでよい。

`/api/*` 以外のGETリクエストは、React Routerや画面リロードに対応するため `index.html` にフォールバックする。

## Health API

### GET /api/health

サーバーの簡易状態を返す。

Response:

    {
      "status": "ok"
    }

## Activities API

### GET /api/activities

指定期間の活動記録を取得する。

Query:

- from
- to

### POST /api/activities

活動記録を作成する。

文字列長の上限:

- title: 200文字
- memo: 2000文字

`startMinute` に1440を指定した場合は、内部で1439として保存する。

`goOutMinute` と `getHomeMinute` は任意の単発時刻マーカーで、指定する場合は0から1439までの分数を送る。活動時間や集計には含めない。

goOutMinute または getHomeMinute を指定する場合は、date以外の活動項目を `null` にして保存できる。

`endMinute` はWake & SleepのSleep入力と同じく2880まで許可する。例: 25:00 は `1500`、48:00 は `2880`。

Request body:

    {
      "date": "2026-06-04",
      "startMinute": 540,
      "endMinute": 1500,
      "title": "React学習",
      "memo": "useStateを復習",
      "goOutMinute": 540,
      "getHomeMinute": 1110,
      "category": "作業"
    }

Marker-only request example:

    {
      "date": "2026-06-04",
      "startMinute": null,
      "endMinute": null,
      "title": null,
      "memo": null,
      "goOutMinute": 540,
      "getHomeMinute": null,
      "category": null
    }

### PUT /api/activities/:id

活動記録を更新する。

### DELETE /api/activities/:id

活動記録を削除する。

## Sleep Records API

### GET /api/sleep-records

指定期間の睡眠記録を取得する。

Query:

- from
- to

### GET /api/sleep-records/:date

指定日の睡眠記録を取得する。date は wakeDate を指す。

### POST /api/sleep-records

睡眠記録を作成する。

Request body:

    {
      "wakeDate": "2026-06-04",
      "bedDate": "2026-06-02",
      "bedtimeMinute": 1410,
      "wakeMinute": 430
    }

睡眠時間は `bedDate + bedtimeMinute` から `wakeDate + wakeMinute` までの差分で計算する。

Sleep欄で24:00を過ぎた就寝時刻を表すため、`bedtimeMinute` は2880まで許可する。例: 25:00 は `1500`、48:00 は `2880`。

就寝時刻だけを保存する場合は、`wakeMinute` に `null` を指定する。

    {
      "wakeDate": "2026-06-05",
      "bedDate": "2026-06-04",
      "bedtimeMinute": 1410,
      "wakeMinute": null
    }

`wakeMinute` が `null` の睡眠記録は未確定として扱い、`sleepMinutes` も `null` を返す。

### PUT /api/sleep-records/:date

指定日の睡眠記録を更新する。

未確定の睡眠記録に起床時刻を追加する場合も、このAPIで `wakeMinute` を設定する。

### DELETE /api/sleep-records/:date

指定日の睡眠記録を削除する。

## Stats API

### GET /api/stats

集計データを取得する。

Query:

- type: week | month | year
- date: YYYY-MM-DD

Response structure:

`activity.recordedMinutes` は、Wake up から次の Sleep までの計算可能な区間内にある活動記録の合計分数を返す。

`activity.unrecordedMinutes` は、その区間内で活動記録がない分数を返す。

`activity.unrecordedPercentageOfWhole` は、対象期間全体ではなく、Wake up から次の Sleep までの計算可能な区間全体に対する未記録割合を返す。

Wake up または次の Sleep が未入力で区間を計算できない時間は、分母にも活動時間にも含めない。

睡眠は `activity.categories` には含めず、睡眠概要は `sleep` で別途返す。

    {
      "period": {
        "type": "week",
        "startDate": "2026-06-01",
        "endDate": "2026-06-08",
        "totalDays": 7
      },
      "activity": {
        "recordedMinutes": 1815,
        "unrecordedMinutes": 8265,
        "unrecordedPercentageOfWhole": 81.99,
        "categories": []
      },
      "sleep": {
        "averageSleepMinutes": 432,
        "recordedDays": 6,
        "totalDays": 7
      }
    }

## Activity Suggestions API

### GET /api/activity-suggestions

活動名候補を取得する。

### POST /api/activity-suggestions

titleは1文字以上200文字以下とする。

活動名候補を作成または更新する。

Request body:

    {
      "title": "React学習",
      "lastCategory": "作業"
    }

同じtitleは重複登録せず、usageCountとlastCategoryを更新する。

### DELETE /api/activity-suggestions/:id

活動名候補を削除する。

## Categories API

### GET /api/categories

固定カテゴリ一覧を返す。

Response:

    [
      "作業",
      "日常",
      "娯楽",
      "休憩",
      "交流",
      "運動"
    ]

## エラー方針

バリデーションエラー:

- HTTP status: 400

CORS拒否:

- HTTP status: 403

重複エラー:

- HTTP status: 409

リクエストボディが大きすぎる場合:

- HTTP status: 413

サーバー内部エラー:

- HTTP status: 500
- 詳細すぎる内部情報は返さない。
