import { formatMinutes } from "./format";
import { getCategoryTotalsForDate, getMonthCalendarCells, getMonthDays, isCompleteActivity } from "./RecordCalculations";
import type { Activity } from "./types";

export function MonthCalendar({ activities, date, onDateClick }: { activities: Activity[]; date: string; onDateClick: (date: string) => void }) {
  const cells = getMonthCalendarCells(date);
  const currentMonth = date.slice(0, 7);

  return (
    <section className="panel activity-panel record-mode-panel">
      <div className="panel-heading">
        <h2>{currentMonth}</h2>
      </div>
      <div className="calendar-weekdays">
        {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((day) => (
          <span key={day}>{day}</span>
        ))}
      </div>
      <div className="calendar-grid">
        {cells.map((cell) => {
          const totals = getCategoryTotalsForDate(activities, cell.date);
          const outside = !cell.date.startsWith(currentMonth);
          return (
            <button className={`calendar-day${outside ? " outside" : ""}`} key={cell.date} onClick={() => onDateClick(cell.date)} type="button">
              <strong>{Number(cell.date.slice(8, 10))}</strong>
              <div className="calendar-totals">
                {totals.slice(0, 3).map((item) => (
                  <span key={item.category}>
                    {item.category} {formatMinutes(item.minutes)}
                  </span>
                ))}
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}

export function YearCalendar({
  activities,
  date,
  onDateClick,
  onMonthClick
}: {
  activities: Activity[];
  date: string;
  onDateClick: (date: string) => void;
  onMonthClick: (date: string) => void;
}) {
  const year = Number(date.slice(0, 4));
  const recordedDates = new Set(activities.filter(isCompleteActivity).map((activity) => activity.date));

  return (
    <section className="panel activity-panel record-mode-panel">
      <div className="panel-heading">
        <h2>{year}</h2>
      </div>
      <div className="year-grid">
        {Array.from({ length: 12 }, (_, index) => {
          const month = `${year}-${String(index + 1).padStart(2, "0")}`;
          const monthStart = `${month}-01`;
          return (
            <section className="month-mini" key={month}>
              <button className="month-mini-title" onClick={() => onMonthClick(monthStart)} type="button">
                {formatMonthName(index)}
              </button>
              <div className="day-dot-grid">
                {getMonthDays(monthStart).map((day) => (
                  <button className={recordedDates.has(day) ? "day-dot recorded" : "day-dot"} key={day} onClick={() => onDateClick(day)} title={day} type="button">
                    {Number(day.slice(8, 10))}
                  </button>
                ))}
              </div>
            </section>
          );
        })}
      </div>
    </section>
  );
}

function formatMonthName(index: number): string {
  const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  return monthNames[index];
}
