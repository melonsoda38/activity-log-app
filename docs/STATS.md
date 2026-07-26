# 集計仕様

## 集計対象

集計画面では以下の単位で集計する。

- 週
- 月
- 年

## 期間ルール

- 週の開始日は月曜日。
- 週は 月曜00:00 から 翌週月曜00:00未満。
- 月は その月の1日00:00 から 翌月1日00:00未満。
- 年は 1月1日00:00 から 翌年1月1日00:00未満。

## 活動集計

活動集計では、Wake up から次の Sleep までの時間を記録対象時間として扱う。Wake up または次の Sleep が未入力で区間を計算できない時間は、分母に含めない。

含めるもの:

- Wake up から次の Sleep までの区間内にある活動時間
- 作業
- 日常
- 娯楽
- 休憩
- 交流
- 運動

含めないもの:

- Wake up から次の Sleep までの区間外にある活動時間
- Wake up または次の Sleep が未入力で区間を計算できない日の活動時間
- 睡眠時間
- go out / get home マーカー
- 未記録時間

カテゴリ別割合:

    categoryPercentage = categoryMinutes / recordedActivityMinutes * 100

入力済み活動時間が0分の場合:

- 円グラフは表示しない、または空状態を表示する。
- カテゴリ別割合は0%として扱う。
- `No activity records` と表示する。

## Recorded activity

Recorded activity は、Wake up から次の Sleep までの計算可能な区間内にある活動記録の合計時間である。

Recorded activity の割合:

    recordedPercentage = 100 - unrecordedPercentage

分母は対象期間全体ではなく、Wake up から次の Sleep までの計算可能な区間合計である。

## 未記録時間

空白時間は許可する。

集計画面では、未記録時間をカテゴリとして扱わない。ただし、カテゴリ別表の下に Not recorded として表示する。

表示する内容:

- Wake up から次の Sleep までの区間内で未記録だった合計時間
- Wake up から次の Sleep までの区間全体に対する割合

計算:

    recordableMinutes = Wake up から次の Sleep までの区間合計
    recordedActivityMinutes = recordableMinutes 内にある活動記録の合計
    unrecordedMinutes = recordableMinutes - recordedActivityMinutes
    unrecordedPercentage = recordableMinutes が0分なら0、それ以外は unrecordedMinutes / recordableMinutes * 100

注意:

- 睡眠時間は活動時間とは別枠で、活動カテゴリには含めない。
- Wake up または次の Sleep が未入力で区間を計算できない場合、その時間は分母にも分子にも含めない。
- 睡眠は睡眠集計として別途表示する。

## 睡眠集計

集計画面では、週/月/年ごとに平均睡眠時間を表示する。

表示する内容:

- Average sleep
- Sleep entries
- Period

平均睡眠時間:

- wakeMinute が入力済みの睡眠記録だけを対象にする。
- 睡眠記録が存在する日だけを分母にする。
- 睡眠記録がない日を0分として扱わない。

計算:

    averageSleepMinutes = totalSleepMinutes / sleepRecordedDays

睡眠記録が0件の場合:

- 平均睡眠時間は `Not recorded` と表示する。
- Sleep entries は `0 / 対象期間日数 days` と表示する。

## Stats APIの構造

Stats APIでは活動集計と睡眠集計を分ける。

構造:

    {
      period: {...},
      activity: {...},
      sleep: {...}
    }

活動と睡眠を同じカテゴリ配列に混ぜない。
