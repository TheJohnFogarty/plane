/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { TGroupedIssues, TIssueGroupByOptions, TSubGroupedIssues } from "@plane/types";
import { KanBan } from "@/components/issues/issue-layouts/kanban/default";
import { KanBanSwimLanes } from "@/components/issues/issue-layouts/kanban/swimlanes";
import { setProjectEpicGroupOptions } from "@/store/issue/helpers/epic-group-options";

vi.mock("@/lib/store-context", () => ({
  store: {
    projectRoot: { project: { currentProjectDetails: { id: "project" } } },
    state: { projectStates: [{ id: "todo", name: "Todo", color: "#000000", group: "unstarted" }] },
  },
}));
vi.mock("@/hooks/store/use-issue-detail", () => ({
  useIssueDetail: () => ({
    issue: {
      getIssueById: (id: string) =>
        id === "old-card" ? { parent_summary: { id: "epic-old", name: "Oldest epic" } } : { parent_summary: null },
    },
  }),
}));
vi.mock("@/hooks/store/use-kanban-view", () => ({ useKanbanView: () => ({ getCanUserDragDrop: () => true }) }));
vi.mock("@/hooks/use-issue-layout-store", () => ({ useIssueStoreType: () => "PROJECT" }));
vi.mock("@/plane-web/components/workflow", () => ({
  useWorkFlowFDragNDrop: () => ({ getIsWorkflowWorkItemCreationDisabled: () => false }),
}));
vi.mock("@/components/core/render-if-visible-HOC", () => ({
  default: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));
vi.mock("@/components/issues/issue-layouts/kanban/headers/group-by-card", () => ({
  HeaderGroupByCard: ({ title }: { title: string }) => <h2>{title}</h2>,
}));
vi.mock("@/components/issues/issue-layouts/kanban/headers/sub-group-by-card", () => ({
  HeaderSubGroupByCard: ({ title }: { title: string }) => <h3>{title}</h3>,
}));
vi.mock("@/components/issues/issue-layouts/kanban/kanban-group", () => ({
  KanbanGroup: (props: {
    groupId: string;
    sub_group_id: string;
    groupedIssueIds: Record<string, string[] | Record<string, string[]>>;
  }) => {
    const group = props.groupedIssueIds[props.groupId];
    const ids = Array.isArray(group) ? group : (group?.[props.sub_group_id] ?? []);
    return <div>{ids.join(",")}</div>;
  },
}));

const boardProps = (
  groupedIssueIds: TGroupedIssues | TSubGroupedIssues,
  group_by: TIssueGroupByOptions,
  sub_group_by: TIssueGroupByOptions
) => ({
  groupedIssueIds,
  group_by,
  sub_group_by,
  getGroupIssueCount: () => 1,
  displayProperties: {},
  orderBy: "sort_order" as const,
  updateIssue: undefined,
  quickActions: () => null,
  collapsedGroups: { group_by: [], sub_group_by: [] },
  handleCollapsedGroups: vi.fn(),
  loadMoreIssues: vi.fn(),
  canEditProperties: () => true,
  handleOnDrop: vi.fn(),
  enableQuickIssueCreate: false,
  showEmptyGroup: true,
});

beforeEach(() => {
  setProjectEpicGroupOptions("project", [{ id: "epic-1", name: "Newest epic", sequence_id: 200 }]);
});

describe("board grouped by epic", () => {
  it("shows a column for an epic that is missing from the epic list", () => {
    render(<KanBan {...boardProps({ "epic-1": [], "epic-old": ["old-card"], None: [] }, "epic", null)} />);
    expect(screen.getAllByRole("heading", { level: 2 }).map((heading) => heading.textContent)).toEqual([
      "Newest epic",
      "Oldest epic",
      "None",
    ]);
    expect(screen.getByText("old-card")).toBeTruthy();
  });

  it("does the same for the columns and swimlanes of a sub-grouped board", () => {
    const { unmount } = render(
      <KanBanSwimLanes {...boardProps({ "epic-old": { todo: ["old-card"] } }, "epic", "state")} />
    );
    expect(screen.getByRole("heading", { level: 2, name: "Oldest epic" })).toBeTruthy();
    expect(screen.getByText("old-card")).toBeTruthy();
    unmount();

    render(<KanBanSwimLanes {...boardProps({ todo: { "epic-old": ["old-card"] } }, "state", "epic")} />);
    expect(screen.getByRole("heading", { level: 3, name: "Oldest epic" })).toBeTruthy();
    expect(screen.getByText("old-card")).toBeTruthy();
  });
});
