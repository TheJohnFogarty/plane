import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { ChartDataType, IGanttBlock, TGanttViews } from "@plane/types";
import { EStartOfTheWeek } from "@plane/types";
import { currentViewDataWithView } from "@/components/gantt-chart/data";
import { getItemPositionWidth, getWeekNumberByDate } from "@/components/gantt-chart/views/helpers";
import type { IWeekBlock } from "@/components/gantt-chart/views/week-view";
import { getWeeksBetweenTwoDates, weekView } from "@/components/gantt-chart/views/week-view";
import { monthView } from "@/components/gantt-chart/views/month-view";

const originalTimezone = process.env.TZ;

const toDateString = (date: Date) =>
  [date.getFullYear(), date.getMonth() + 1, date.getDate()].map((part) => String(part).padStart(2, "0")).join("-");

const getChartData = (view: TGanttViews, currentDate: Date): ChartDataType => {
  const chartData = currentViewDataWithView(view);
  if (!chartData) throw new Error(`Missing chart data for ${view}`);
  return { ...chartData, data: { ...chartData.data, currentDate } };
};

const getBlock = (startDate: string, targetDate: string) =>
  ({ id: "block", start_date: startDate, target_date: targetDate }) as IGanttBlock;

/** Dates of the header columns that a block is drawn underneath */
const getColumnsUnderBlock = (chartData: ChartDataType, weeks: IWeekBlock[], block: IGanttBlock) => {
  const position = getItemPositionWidth(chartData, block);
  if (!position) throw new Error("Block has no position");
  const columns = weeks.flatMap((week) => week.children ?? []);
  const firstColumn = position.marginLeft / chartData.data.dayWidth;
  const columnCount = position.width / chartData.data.dayWidth;
  return columns.slice(firstColumn, firstColumn + columnCount).map((column) => toDateString(column.date));
};

// The clocks change on different dates, and in opposite directions, across these zones.
describe.each(["America/Los_Angeles", "Europe/London", "Australia/Sydney", "Asia/Tokyo", "UTC"])(
  "gantt date alignment in %s",
  (timezone) => {
    beforeAll(() => {
      process.env.TZ = timezone;
    });

    afterAll(() => {
      if (originalTimezone === undefined) delete process.env.TZ;
      else process.env.TZ = originalTimezone;
    });

    it("runs in the requested timezone", () => {
      expect(new Intl.DateTimeFormat().resolvedOptions().timeZone).toBe(timezone);
    });

    it("draws a single day item under its own date when the clocks changed since the chart start", () => {
      const { state, payload } = weekView.generateChart(getChartData("week", new Date(2026, 11, 26)), null);

      expect(getColumnsUnderBlock(state, payload, getBlock("2027-01-09", "2027-01-09"))).toEqual(["2027-01-09"]);
    });

    it.each([
      ["2026-10-31", "2026-11-02"],
      ["2027-03-13", "2027-03-15"],
      ["2027-03-27", "2027-03-29"],
      ["2027-04-03", "2027-04-05"],
      ["2026-10-24", "2026-10-26"],
      ["2026-10-03", "2026-10-05"],
    ])("spans exactly the days from %s to %s", (startDate, targetDate) => {
      const { state, payload } = weekView.generateChart(getChartData("week", new Date(2026, 11, 26)), null);
      const columns = getColumnsUnderBlock(state, payload, getBlock(startDate, targetDate));

      expect(columns).toHaveLength(3);
      expect(columns[0]).toBe(startDate);
      expect(columns[2]).toBe(targetDate);
    });

    it.each([EStartOfTheWeek.SUNDAY, EStartOfTheWeek.MONDAY, EStartOfTheWeek.SATURDAY])(
      "generates consecutive days with matching weekday labels when weeks start on %s",
      (startOfWeek) => {
        const weeks = getWeeksBetweenTwoDates(new Date(2026, 0, 1), new Date(2027, 11, 31), true, startOfWeek);
        const days = weeks.flatMap((week) => week.children ?? []);

        days.forEach((day, index) => {
          const expected = new Date(
            days[0].date.getFullYear(),
            days[0].date.getMonth(),
            days[0].date.getDate() + index
          );
          expect(toDateString(day.date)).toBe(toDateString(expected));
          expect(day.dayData.key).toBe(day.date.getDay());
        });
        weeks.forEach((week) => {
          expect(week.startDate.getDay()).toBe(startOfWeek);
          expect(toDateString(week.endDate)).toBe(toDateString(week.children![6].date));
        });
      }
    );

    it("stays aligned after extending the chart in both directions", () => {
      const initial = weekView.generateChart(getChartData("week", new Date(2026, 11, 26)), null);
      const right = weekView.generateChart(initial.state, "right");
      const left = weekView.generateChart(right.state, "left");
      const weeks = [...left.payload, ...initial.payload, ...right.payload];

      for (const date of ["2026-07-04", "2027-01-09", "2027-07-04"])
        expect(getColumnsUnderBlock(left.state, weeks, getBlock(date, date))).toEqual([date]);
    });

    it("starts every month view week on a Sunday", () => {
      const { payload } = monthView.generateChart(getChartData("month", new Date(2026, 11, 26)), null);

      expect(payload.weeks.every((week) => week.startDate.getDay() === 0)).toBe(true);
      expect(payload.weeks.every((week) => week.endDate.getDay() === 6)).toBe(true);
    });

    it("numbers weeks without skipping or repeating across clock changes", () => {
      // 2026 starts on a Thursday, so week 2 begins on Sunday Jan 4
      const weekNumbers = Array.from({ length: 51 }, (_, index) =>
        getWeekNumberByDate(new Date(2026, 0, 4 + index * 7))
      );

      expect(weekNumbers).toEqual(Array.from({ length: 51 }, (_, index) => index + 2));
    });
  }
);
