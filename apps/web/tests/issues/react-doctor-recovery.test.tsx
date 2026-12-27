import type { ReactNode } from "react";
import { act, cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { IssueCycleSelect } from "@/components/issues/issue-detail/cycle-select";
import { IssueModuleSelect } from "@/components/issues/issue-detail/module-select";
import { PageSyncingBadge } from "@/components/pages/header/syncing-badge";
import { currentViewDataWithView } from "@/components/gantt-chart/data";

type DropdownProps = { disabled: boolean; onChange: (value: never) => Promise<void> };
const state = vi.hoisted(() => ({
  cycle: undefined as DropdownProps | undefined,
  module: undefined as DropdownProps | undefined,
}));
vi.mock("@plane/i18n", () => ({ useTranslation: () => ({ t: (key: string) => key }) }));
vi.mock("@/hooks/store/use-issue-detail", () => ({
  useIssueDetail: () => ({ issue: { getIssueById: () => ({ id: "task", cycle_id: null, module_ids: [] }) } }),
}));
vi.mock("@/components/dropdowns/cycle", () => ({
  CycleDropdown: (props: DropdownProps) => {
    state.cycle = props;
    return null;
  },
}));
vi.mock("@/components/dropdowns/module/dropdown", () => ({
  ModuleDropdown: (props: DropdownProps) => {
    state.module = props;
    return null;
  },
}));
vi.mock("@plane/propel/tooltip", () => ({ Tooltip: ({ children }: { children: ReactNode }) => children }));
vi.mock("@plane/propel/badge", () => ({ Badge: ({ children }: { children: ReactNode }) => <span>{children}</span> }));
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("task property failure recovery", () => {
  it.each(["cycle", "module"] as const)("reenables %s selection when its request rejects", async (kind) => {
    let rejectRequest!: (error: Error) => void;
    const request = new Promise<void>((_resolve, reject) => {
      rejectRequest = reject;
    });
    const operations = { addCycleToIssue: () => request, changeModulesInIssue: () => request };
    const Component = kind === "cycle" ? IssueCycleSelect : IssueModuleSelect;
    render(<Component workspaceSlug="ws" projectId="project" issueId="task" issueOperations={operations as never} />);
    let pending!: Promise<void>;
    act(() => {
      pending = state[kind]!.onChange((kind === "cycle" ? "cycle" : ["module"]) as never);
    });
    expect(state[kind]!.disabled).toBe(true);
    await act(async () => {
      rejectRequest(new Error("Network failed"));
      await expect(pending).rejects.toThrow("Network failed");
    });
    expect(state[kind]!.disabled).toBe(false);
  });
});

it("shows a new sync error immediately after a synced transition without pending timers", () => {
  vi.useFakeTimers();
  const view = render(<PageSyncingBadge syncStatus="syncing" />);
  view.rerender(<PageSyncingBadge syncStatus="synced" />);
  expect(view.container.textContent).toBe("");
  view.rerender(<PageSyncingBadge syncStatus="error" />);
  act(() => vi.advanceTimersByTime(500));
  expect(view.container.textContent).toContain("Connection lost");
  expect(vi.getTimerCount()).toBe(0);
});

it("initializes new Gantt views with today's date and isolated mutable ranges", () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-09-12T12:00:00Z"));
  const first = currentViewDataWithView("month")!;
  vi.setSystemTime(new Date("2026-09-13T12:00:00Z"));
  const second = currentViewDataWithView("month")!;
  expect(first.data.currentDate.toISOString()).toBe("2026-09-12T12:00:00.000Z");
  expect(second.data.currentDate.toISOString()).toBe("2026-09-13T12:00:00.000Z");
  second.data.startDate.setFullYear(2000);
  expect(second.data.currentDate.getFullYear()).toBe(2026);
  expect(first.data.startDate.getFullYear()).toBe(2026);
});
