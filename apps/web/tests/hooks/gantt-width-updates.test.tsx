import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ChartViewRoot } from "@/components/gantt-chart/chart/root";

const mocks = vi.hoisted(() => ({
  state: { key: "week", data: { startDate: new Date(2026, 0, 1), currentDate: new Date(2026, 0, 1) }, dayWidth: 10 },
}));
vi.mock("@/hooks/store/user", () => ({ useUserProfile: () => ({ data: {} }) }));
vi.mock("@/hooks/use-timeline-chart", () => ({
  useTimeLineChartStore: () => ({
    currentView: "week",
    currentViewData: mocks.state,
    renderView: [],
    updateCurrentView: vi.fn(),
    updateCurrentViewData: vi.fn(),
    updateRenderView: vi.fn(),
    updateAllBlocksOnChartChangeWhileDragging: vi.fn(),
  }),
}));
vi.mock("@/components/gantt-chart/contexts", () => ({ useGanttSidebarWidth: () => ({ sidebarWidth: 100 }) }));
vi.mock("@/components/gantt-chart/data", () => ({ currentViewDataWithView: () => mocks.state }));
vi.mock("@/components/gantt-chart/views", () => {
  const helper = {
    generateChart: (_state: unknown, side: string | null) => ({
      payload: [],
      state: mocks.state,
      scrollWidth: side ? 20 : 100,
    }),
    mergeRenderPayloads: () => [],
  };
  return { weekView: helper, monthView: helper, quarterView: helper, getNumberOfDaysBetweenTwoDates: () => 0 };
});
vi.mock("@/components/gantt-chart", () => ({
  GanttChartHeader: () => null,
  GanttChartMainContent: ({
    itemsContainerWidth,
    updateCurrentViewRenderPayload,
  }: {
    itemsContainerWidth: number;
    updateCurrentViewRenderPayload: (side: "left" | "right", view: "week") => void;
  }) => (
    <>
      <output>{itemsContainerWidth}</output>
      <button
        onClick={() => {
          updateCurrentViewRenderPayload("left", "week");
          updateCurrentViewRenderPayload("right", "week");
        }}
      >
        Extend both sides
      </button>
    </>
  ),
}));
afterEach(() => vi.useRealTimers());

describe("gantt width updates", () => {
  it("retains both width increments in one event batch", () => {
    vi.useFakeTimers();
    render(
      <ChartViewRoot
        border={false}
        title="Chart"
        loaderTitle="Loading"
        blockIds={[]}
        blockUpdateHandler={vi.fn()}
        blockToRender={() => null}
        sidebarToRender={() => null}
        enableBlockLeftResize={false}
        enableBlockRightResize={false}
        enableBlockMove={false}
        enableReorder={false}
        enableAddBlock={false}
        enableSelection={false}
        enableDependency={false}
        bottomSpacing={false}
        showAllBlocks={false}
        showToday={false}
      />
    );
    expect(screen.getByText("100")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Extend both sides" }));
    expect(screen.getByText("140")).toBeTruthy();
  });
});
