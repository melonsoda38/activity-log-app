# Activity Log App 仕様入口

## 概要

このアプリは、毎日の活動と睡眠を記録し、時間の使い方を振り返るための個人用Webアプリである。

ローカルDBを使うが、Tailscale経由で別端末からアクセスする運用を想定する。認証機能はアプリ内には持たず、アクセス制御はTailscale側で行う。

## 目的

- 過去の活動を振り返る。
- 固定カテゴリごとの活動時間を確認する。
- Wake up から次の Sleep までの計算可能な時間のうち、活動として記録できている割合を確認する。
- 睡眠時間を活動記録とは別枠で管理する。
- 週/月/年ごとの平均睡眠時間を確認する。

## 技術構成

- Package Manager: pnpm
- Frontend: React + TypeScript + Vite
- Backend: Node.js + Express + TypeScript
- Database: SQLite + better-sqlite3
- Validation: Zod

## 構成ルール

- ReactからSQLiteを直接操作しない。
- ReactはNode.jsのREST API経由でデータを操作する。
- DBファイルはローカル保存する。
- 外部の有料APIは使わない。
- pnpm workspace で、ルートから client / server を操作できるようにする。
- APIにはCORS許可Origin制限と基本的なセキュリティヘッダーを適用する。
- APIには基本的なレート制限、JSON bodyサイズ制限、入力文字列長制限を適用する。
- CORSは認証の代替ではないため、Tailscale ACLやfirewallで到達元を制限する。
- 本番運用では `pnpm build` 後にExpressサーバーからclientのビルド成果物も配信し、画面とAPIを1ポートで提供できるようにする。

## UI方針

- UIの固定テキストは英語表示にする。
- ユーザーが入力した活動名・メモなどの記録内容は、入力言語のまま表示する。
- 全体はダークモード配色にする。
- Record画面とStats画面は、最後に開いていた表示単位や対象日をlocalStorageに保存し、再表示時に復元する。

## docs構成

- `DOMAIN_ACTIVITY.md`: 活動記録、カテゴリ、入力補助
- `DOMAIN_SLEEP.md`: 睡眠記録、就寝日、睡眠計算
- `STATS.md`: 活動集計、未記録時間、睡眠集計
- `UI_RECORD.md`: 記録画面、日/週/月/年表示、入力モーダル
- `UI_STATS.md`: 集計画面
- `API.md`: REST API仕様、CORS、エラー方針
- `DATABASE.md`: SQLite仕様
- `TASKS.md`: 実装済み範囲と作業フェーズ

## Git管理しないファイル

`.gitignore` に以下を含める。

    server/data/*.sqlite
    server/data/*.sqlite-wal
    server/data/*.sqlite-shm
    node_modules/
    dist/
    .env
    *.log

## Git管理するファイル

- ソースコード
- docs配下の仕様書
- README.md
- AGENTS.md
- package.json
- pnpm-lock.yaml
- pnpm-workspace.yaml
- tsconfigなどの設定ファイル

## 実装しない機能

- ログイン機能
- 複数ユーザー対応
- クラウド同期
- Googleカレンダー連携
- AIによる活動分類
- ユーザー作成カテゴリ
- スマホアプリ化
- 外部有料API連携
- SNS共有
- 通知機能

## 完了条件

機能が完了したと判断する条件:

- 関連docsの仕様に一致している。
- TypeScriptの型エラーがない。
- ビルドまたは型チェックが通る。
- バックエンド側に必要なバリデーションがある。
- UIに最低限のローディング表示とエラー表示がある。
- READMEまたはdocsが必要に応じて更新されている。
- SQLiteファイルなどのローカルデータをGit管理していない。
