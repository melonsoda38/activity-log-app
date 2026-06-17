# Activity Log App 開発指示

## 基本方針

- このプロジェクトは、毎日の活動と睡眠を記録・集計する個人用Webアプリである。
- 詳細仕様は `docs/` 配下のMarkdownを正本とする。
- 全体仕様は `docs/SPEC.md` を入口にする。
- 実装タスクと実装済み範囲は `docs/TASKS.md` を参照する。
- ユーザー指示とdocsが矛盾する場合は、まずdocsを更新してから実装する。
- 要件を黙って変更しない。
- 大きな変更は小さなフェーズに分ける。

## 技術構成

- Package Manager: pnpm
- Frontend: React + TypeScript + Vite
- Backend: Node.js + Express + TypeScript
- Database: SQLite + better-sqlite3
- Validation: Zod
- ReactからSQLiteを直接操作しない。
- ReactはNode.jsのREST API経由でデータを操作する。

## 重要ルール

- 活動記録と睡眠記録は別々に管理する。
- 睡眠は活動カテゴリに含めない。
- 睡眠はカテゴリ別円グラフ・カテゴリ別表に含めない。
- 活動集計は、Wake up から次の Sleep までの計算可能な区間だけを分母にする。
- Wake up または次の Sleep が未入力で計算できない時間は、活動集計の分母にも活動時間にも含めない。
- 活動カテゴリは固定値のみ。
  - 作業
  - 日常
  - 娯楽
  - 休憩
  - 交流
- ユーザー作成カテゴリは実装しない。
- 活動記録は最大で翌日24:00、つまり48:00まで日跨ぎ可能。
- 睡眠記録は前回就寝日時と起床日時の差分で計算する。
- 前回就寝記録がない状態でWakeのみを保存することはできない。
- 認証機能は実装しない。Tailscaleでアクセス制御する前提とする。
- ブラウザからのAPIアクセスはCORS許可Originで制限し、APIレスポンスにはセキュリティヘッダーを付与する。

## 参照すべきdocs

- `docs/SPEC.md`: 全体概要、構成、非実装機能
- `docs/DOMAIN_ACTIVITY.md`: 活動記録仕様
- `docs/DOMAIN_SLEEP.md`: 睡眠記録仕様
- `docs/STATS.md`: 集計仕様
- `docs/UI_RECORD.md`: 記録画面仕様
- `docs/UI_STATS.md`: 集計画面仕様
- `docs/API.md`: REST API仕様
- `docs/DATABASE.md`: SQLite仕様
- `docs/TASKS.md`: 実装済み範囲と作業フェーズ

## 実装しない機能

- ログイン
- 複数ユーザー対応
- クラウド同期
- Googleカレンダー連携
- AI分類
- ユーザー作成カテゴリ
- スマホアプリ化
- 外部有料API連携
- 通知機能
- SNS共有

## Gitとローカルファイル

- 明示的に依頼されない限りコミットしない。
- SQLiteファイル、ビルド結果、依存パッケージ、キャッシュ、ログ、ローカル環境ファイルをGit管理しない。
- pnpmのロックファイル `pnpm-lock.yaml` はGit管理する。
- `.gitignore` に以下を含める。
  - server/data/*.sqlite
  - server/data/*.sqlite-wal
  - server/data/*.sqlite-shm
  - node_modules/
  - dist/
  - .env
  - *.log

## 検証

変更後は利用可能な範囲で実行する。

- pnpm build
- pnpm typecheck
- pnpm test
- pnpm lint

scripts が存在しない場合は、適切な scripts を `package.json` に追加する。
