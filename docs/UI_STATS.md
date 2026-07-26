# 集計画面UI仕様

## 基本方針

Stats画面では、カテゴリ別の活動時間割合、Recorded activity、Not recorded、睡眠概要を表示する。

活動集計と睡眠集計は混ぜない。Recorded activity と Not recorded は、Wake up から次の Sleep までの計算可能な区間だけを分母にする。Wake up または次の Sleep が未入力で計算できない時間は、分母にも活動時間にも含めない。

UI固定テキストは英語表示にする。カテゴリ名は固定値として日本語のまま表示する。

Stats画面は、最後に表示していた期間種別と対象日をlocalStorageに保存し、再表示時に復元する。

## 表示期間

- Week
- Month
- Year

ユーザーは表示期間を切り替えられる。

## 画面上部

表示する内容:

- 対象期間
- 期間切り替え
- Previous
- Next
- Today

対象期間の例:

    2026-06-01 - 2026-06-08

## 上部サマリー

表示するカード:

- Recorded activity
- Not recorded
- Average sleep
- Sleep entries

Recorded activity:

- 割合を大きく上に表示する。
- 時間を小さく下に表示する。
- 見た目はNot recordedと揃える。

Not recorded:

- 割合を大きく上に表示する。
- 時間を小さく下に表示する。

## 活動集計表示

表示する内容:

- ドーナツグラフ
- ドーナツ中心の入力済み活動合計時間
- カテゴリ凡例
- カテゴリ別表

ドーナツグラフに含めるもの:

- Wake up から次の Sleep までの区間内にある活動時間
- 作業
- 日常
- 娯楽
- 休憩
- 交流
- 運動

ドーナツグラフに含めないもの:

- Wake up から次の Sleep までの区間外にある活動時間
- Wake up または次の Sleep が未入力で区間を計算できない日の活動時間
- 睡眠
- 未記録時間
- go out / get home マーカー

カテゴリ色:

- 作業: 紫
- 日常: 青
- 娯楽: 水色
- 休憩: 緑
- 交流: 黄色
- 運動: オレンジ

## カテゴリ別表

表示する列:

- Category
- Share
- Total time

ShareをTotal timeより先に表示する。

例:

    作業   50.00%   15h 00m
    日常   20.00%    6h 00m
    娯楽   15.00%    4h 30m

## Not recorded表示

カテゴリ別表の下に表示する。

表示する内容:

- Not recorded
- Wake up から次の Sleep までの区間全体に対する割合
- 未記録の合計時間

割合を大きく、時間を小さく表示する。

未記録時間はカテゴリとして扱わない。ドーナツグラフにも含めない。

## 睡眠集計表示

表示する内容:

- Average sleep
- Sleep entries
- Period

例:

    Average sleep: 7h 12m
    Sleep entries: 6 / 7 days

睡眠記録が0件の場合:

    Average sleep: Not recorded
    Sleep entries: 0 / 7 days

## 空状態

活動記録が0件の場合:

- ドーナツグラフは表示しない、または空状態にする。
- `No activity records` と表示する。

睡眠記録が0件の場合:

- Average sleep は `Not recorded` と表示する。

## エラーとローディング

最低限、以下を表示する。

- Loading
- Failed to load
- Retry
