# 実装タスク

## 進め方

- 詳細仕様は `docs/` 配下を参照する。
- 各フェーズは小さく完了させる。
- 各フェーズ完了後に、可能な範囲で build / typecheck / test / lint を実行する。
- パッケージ操作とscripts実行は pnpm を使う。
- このファイルは現在の実装済み範囲も示す。

## 実装済み範囲

以下は実装済み。

- React + TypeScript + Vite のclient構成
- Node.js + Express + TypeScript のserver構成
- SQLite + better-sqlite3 のDB初期化
- ZodによるAPIバリデーション
- Activities API
- Sleep Records API
- Activity Suggestions API
- Categories API
- Stats API
- Record画面のDay / Week / Month / Year表示
- Stats画面のWeek / Month / Year表示
- Add Activityモーダル
- Wake & Sleepモーダル
- 活動候補とカテゴリ候補のキーボード操作
- 空白時間クリックによる活動追加
- Wake up / Sleep / go out / get home ライン表示
- SleepからWake upまでのSleeping塗りつぶし
- Compact mode
- Record / Stats表示状態のlocalStorage保存
- ダークモードUI
- CORS許可Origin制限
- セキュリティヘッダー付与
- 型チェック、lint、テスト、ビルド用scripts

## Phase 0: ドキュメント確認

目的:

- 仕様と作業方針を固定する。

状態:

- 実装済み。

## Phase 1: プロジェクト土台

目的:

- React + Node.js + SQLite の基本構成を作る。

状態:

- 実装済み。

想定コマンド:

- pnpm dev
- pnpm dev:client
- pnpm dev:server
- pnpm build
- pnpm typecheck
- pnpm lint
- pnpm test

## Phase 2: DB初期化

状態:

- 実装済み。

内容:

- activities テーブル
- activity_suggestions テーブル
- sleep_records テーブル
- 必要なindex
- 既存DB向けの不足カラム追加

## Phase 3: 共通ユーティリティ

状態:

- 実装済み。

内容:

- 固定カテゴリ定義
- 時刻変換
- 24:00 / 48:00対応
- week / month / year 期間計算
- 月曜始まりの週計算
- 睡眠時間計算

## Phase 4: Activities API

状態:

- 実装済み。

内容:

- `GET /api/activities`
- `POST /api/activities`
- `PUT /api/activities/:id`
- `DELETE /api/activities/:id`
- Zodバリデーション
- 日跨ぎ対応
- 重複チェック
- marker-only記録
- activity_suggestions 更新

## Phase 5: Sleep Records API

状態:

- 実装済み。

内容:

- `GET /api/sleep-records`
- `GET /api/sleep-records/:date`
- `POST /api/sleep-records`
- `PUT /api/sleep-records/:date`
- `DELETE /api/sleep-records/:date`
- bedDate対応
- 25:00から48:00のSleep入力対応
- 未確定睡眠記録
- 睡眠時間計算
- Zodバリデーション

## Phase 6: Suggestions / Categories API

状態:

- 実装済み。

内容:

- `GET /api/activity-suggestions`
- `POST /api/activity-suggestions`
- `DELETE /api/activity-suggestions/:id`
- `GET /api/categories`

## Phase 7: Stats API

状態:

- 実装済み。

内容:

- `GET /api/stats`
- Wake up から次の Sleep までの区間を分母にする活動集計
- 未記録時間計算
- 未記録割合計算
- 平均睡眠時間計算
- 睡眠記録日数計算

## Phase 8: フロントエンド基本構成

状態:

- 実装済み。

内容:

- API client
- 共通型
- レイアウト
- Record画面
- Stats画面
- ローディングとエラー表示

## Phase 9: 入力モーダル

状態:

- 実装済み。

内容:

- Add Activityモーダル
- 活動の追加/編集/削除
- Activity候補
- Category候補
- Wake & Sleepモーダル
- 睡眠の追加/編集/削除
- 16時間超の睡眠警告
- Date前後移動ボタン
- Ctrl + Enter保存

## Phase 10: Record画面

状態:

- 実装済み。

内容:

- Day表示
- Week表示
- Month表示
- Year表示
- 日付移動
- 空白時間クリック追加
- 睡眠と活動の重なり警告
- Wake up / Sleep / go out / get home ライン
- Sleeping塗りつぶし
- Compact mode
- 表示状態保存

## Phase 11: Stats画面

状態:

- 実装済み。

内容:

- Week / Month / Year切り替え
- ドーナツグラフ
- カテゴリ別表
- Recorded activity
- Not recorded
- 平均睡眠時間
- 表示状態保存

## Phase 12: 仕上げ

状態:

- 実装済み。

内容:

- README更新
- 空状態表示
- エラー表示
- build / typecheck / lint / test
- Git管理対象確認

## Phase 13: Tailscale運用向けセキュリティ

状態:

- 実装済み。

内容:

- 認証機能は追加しない。
- CORS許可Origin制限を追加する。
- セキュリティヘッダーを追加する。
- `X-Powered-By` を無効化する。
- SQL注入風入力、巨大JSON、CORS拒否、セキュリティヘッダーのテストを追加する。
