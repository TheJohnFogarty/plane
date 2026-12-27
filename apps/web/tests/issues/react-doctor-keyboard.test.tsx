import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { GanttSidebarResizeHandle } from "@/components/gantt-chart/sidebar/resize-handle";
import { WebhookOptions } from "@/components/web-hooks/form/event-types";
import { SIDEBAR_MIN_WIDTH, SIDEBAR_MAX_WIDTH } from "@/components/gantt-chart/constants";

vi.mock("@plane/i18n", () => ({ useTranslation: () => ({ t: (key: string) => key }) }));
afterEach(cleanup);

it("supports bounded keyboard resizing and Home/End on the work item pane", () => {
  const setWidth = vi.fn();
  render(<GanttSidebarResizeHandle sidebarWidth={SIDEBAR_MIN_WIDTH} setSidebarWidth={setWidth} />);
  const handle = screen.getByRole("separator", { name: "Resize work item pane" });
  expect(handle.tabIndex).toBe(0);
  fireEvent.keyDown(handle, { key: "ArrowLeft" });
  expect(setWidth).toHaveBeenLastCalledWith(SIDEBAR_MIN_WIDTH);
  fireEvent.keyDown(handle, { key: "ArrowRight", shiftKey: true });
  expect(setWidth).toHaveBeenLastCalledWith(SIDEBAR_MIN_WIDTH + 50);
  fireEvent.keyDown(handle, { key: "End" });
  expect(setWidth).toHaveBeenLastCalledWith(SIDEBAR_MAX_WIDTH);
  fireEvent.keyDown(handle, { key: "Home" });
  expect(setWidth).toHaveBeenLastCalledWith(SIDEBAR_MIN_WIDTH);
});

it("gives each webhook form an independent named radio group with associated labels", () => {
  render(
    <>
      <WebhookOptions value="all" onChange={vi.fn()} />
      <WebhookOptions value="individual" onChange={vi.fn()} />
    </>
  );
  const radios = screen.getAllByRole<HTMLInputElement>("radio");
  expect(radios[0].name).not.toBe("");
  expect(radios[0].name).toBe(radios[1].name);
  expect(radios[2].name).toBe(radios[3].name);
  expect(radios[0].name).not.toBe(radios[2].name);
  expect(new Set(radios.map((radio) => radio.id)).size).toBe(4);
  for (const radio of radios) expect(radio.labels?.length).toBe(1);
});
