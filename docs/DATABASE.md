# データベース仕様

## 基本方針

DBはSQLiteを使う。Node.jsから `better-sqlite3` で操作する。

SQLiteファイルの想定場所:

    server/data/app.sqlite

SQLiteファイルはGit管理しない。

## テーブル一覧

- activities
- activity_suggestions
- sleep_records

## activities

活動記録を保存する。

カラム:

- id INTEGER PRIMARY KEY AUTOINCREMENT
- date TEXT NOT NULL
- start_minute INTEGER
- end_minute INTEGER
- title TEXT
- memo TEXT
- go_out_minute INTEGER
- get_home_minute INTEGER
- category TEXT
- created_at TEXT NOT NULL
- updated_at TEXT NOT NULL

制約:

- start_minute はNULLまたは0以上
- end_minute はNULLまたは2880以下
- start_minute / end_minute が両方NULLでない場合、start_minute < end_minute
- go_out_minute はNULLまたは0から1439
- get_home_minute はNULLまたは0から1439
- category はNULLまたは固定カテゴリのみ

推奨SQL:

    CREATE TABLE IF NOT EXISTS activities (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      date TEXT NOT NULL,
      start_minute INTEGER,
      end_minute INTEGER,
      title TEXT,
      memo TEXT,
      go_out_minute INTEGER,
      get_home_minute INTEGER,
      category TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      CHECK (start_minute IS NULL OR start_minute >= 0),
      CHECK (end_minute IS NULL OR end_minute <= 2880),
      CHECK (start_minute IS NULL OR end_minute IS NULL OR start_minute < end_minute),
      CHECK (go_out_minute IS NULL OR (go_out_minute >= 0 AND go_out_minute <= 1439)),
      CHECK (get_home_minute IS NULL OR (get_home_minute >= 0 AND get_home_minute <= 1439)),
      CHECK (category IS NULL OR category IN ('作業', '日常', '娯楽', '休憩', '交流', '運動'))
    );

## activity_suggestions

活動名候補を保存する。

カラム:

- id INTEGER PRIMARY KEY AUTOINCREMENT
- title TEXT NOT NULL UNIQUE
- last_category TEXT
- usage_count INTEGER NOT NULL DEFAULT 1
- created_at TEXT NOT NULL
- updated_at TEXT NOT NULL

仕様:

- title は一意にする。
- 同じtitleで保存された場合は重複行を作らず、usage_count と last_category を更新する。

推奨SQL:

    CREATE TABLE IF NOT EXISTS activity_suggestions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL UNIQUE,
      last_category TEXT,
      usage_count INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      CHECK (last_category IS NULL OR last_category IN ('作業', '日常', '娯楽', '休憩', '交流', '運動'))
    );

## sleep_records

睡眠記録を保存する。

カラム:

- id INTEGER PRIMARY KEY AUTOINCREMENT
- wake_date TEXT NOT NULL UNIQUE
- bed_date TEXT NOT NULL
- bedtime_minute INTEGER NOT NULL
- wake_minute INTEGER
- created_at TEXT NOT NULL
- updated_at TEXT NOT NULL

仕様:

- wake_date は一意にする。
- bedtime_minute は24:00超を表すため最大2880まで許可する。
- wake_minute が NULL の行は、就寝時刻だけが入力された未確定の睡眠記録として扱う。
- sleepMinutesはDBカラムとして保存せず、APIレスポンス生成時に計算する。

推奨SQL:

    CREATE TABLE IF NOT EXISTS sleep_records (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      wake_date TEXT NOT NULL UNIQUE,
      bed_date TEXT NOT NULL,
      bedtime_minute INTEGER NOT NULL,
      wake_minute INTEGER,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      CHECK (bedtime_minute >= 0),
      CHECK (bedtime_minute <= 2880),
      CHECK (wake_minute IS NULL OR wake_minute >= 0),
      CHECK (wake_minute IS NULL OR wake_minute <= 1440)
    );

睡眠時間の整合性は、wake_minute が NULL でない場合にZodとアプリ側ロジックで検証する。

## index

推奨index:

    CREATE INDEX IF NOT EXISTS idx_activities_date
    ON activities(date);

    CREATE INDEX IF NOT EXISTS idx_activities_date_time
    ON activities(date, start_minute, end_minute);

    CREATE INDEX IF NOT EXISTS idx_activity_suggestions_title
    ON activity_suggestions(title);

    CREATE INDEX IF NOT EXISTS idx_sleep_records_wake_date
    ON sleep_records(wake_date);

## DB初期化

- サーバー起動時にDBファイルがなければ作成する。
- テーブルがなければ作成する。
- indexがなければ作成する。
- 既存DBにカラムが不足している場合は必要なALTERを適用する。
- 初期化処理は何度実行しても壊れないようにする。
