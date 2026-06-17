# Activity Log App

毎日の活動と睡眠を記録・集計するローカルWebアプリです。

## 技術構成

- Frontend: React + TypeScript + Vite
- Backend: Node.js + Express + TypeScript
- Database: SQLite + better-sqlite3
- Validation: Zod
- Package Manager: pnpm

## 前提環境

- Ubuntu 24.04 LTS
- Node.js 24
- pnpm 9系

`.nvmrc` を使う場合:

```sh
nvm use
```

pnpm が未導入の場合:

```sh
corepack enable
corepack prepare pnpm@9.15.9 --activate
```

## セットアップ

```sh
pnpm install
```

## 開発サーバー起動

client と server を同時に起動します。

```sh
pnpm dev
```

起動後に以下を開きます。

- client: http://localhost:5173
- server health check: http://localhost:3000/api/health

## 個別起動

```sh
pnpm dev:client
pnpm dev:server
```

## 使い方

1. `pnpm dev` を実行する。
2. ブラウザで http://localhost:5173 を開く。
3. 「記録」画面で活動と睡眠を追加する。
4. 「集計」画面で週/月/年の活動集計と睡眠集計を確認する。

## データ保存先

SQLiteの実データは以下に作成されます。

```txt
server/data/app.sqlite
```

このDBファイルとSQLiteのWAL/SHMファイルはGit管理対象外です。

## 確認コマンド

```sh
pnpm typecheck
pnpm lint
pnpm build
pnpm test
```

`pnpm test` は server 側の自動テストを実行します。client 側のテストは現時点では未整備です。

## 実装対象外

- ログイン
- 複数ユーザー対応
- クラウド同期
- Googleカレンダー連携
- AI分類
- ユーザー作成カテゴリ
- 通知機能
- SNS共有
