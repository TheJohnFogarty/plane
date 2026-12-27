/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import type { ComponentProps } from "react";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ISSUE_DISPLAY_FILTERS_BY_PAGE, SPREADSHEET_PROPERTY_LIST } from "@plane/constants";
import type { IIssueDisplayProperties, TIssue } from "@plane/types";
import { getComputedDisplayProperties } from "@plane/utils";
import { CalendarIssueBlock } from "@/components/issues/issue-layouts/calendar/issue-block";
import { IssueGanttSidebarBlock } from "@/components/issues/issue-layouts/gantt/blocks";
import { IssueBlock } from "@/components/issues/issue-layouts/list/block";
import { WorkItemColorStripe } from "@/components/issues/issue-layouts/properties/color-stripe";
import { SpreadsheetIssueRow } from "@/components/issues/issue-layouts/spreadsheet/issue-row";

const { state } = vi.hoisted(() => ({
  state: { displayProperties: {} as IIssueDisplayProperties, epic: undefined as TIssue | undefined },
}));

const issue = {
  id: "child",
  name: "Mount the camera",
  project_id: "project",
  sequence_id: 7,
  parent_id: "epic",
  parent_summary: {
    id: "epic",
    name: "Integration",
    color: "#8250df",
    sequence_id: 42,
    project_identifier: "ROBOT",
    project_id: "project",
  },
} as TIssue;

vi.mock("@plane/i18n", () => ({ useTranslation: () => ({ t: (key: string) => key }) }));
vi.mock("next/navigation", () => ({ useParams: () => ({ workspaceSlug: "ws", projectId: "project" }) }));
vi.mock("@/hooks/store/use-issues", () => ({
  useIssueById: (id: string) => (id === "child" ? issue : id === "epic" ? state.epic : undefined),
  useIssues: () => ({ issuesFilter: { issueFilters: { displayProperties: state.displayProperties } } }),
}));
vi.mock("@/hooks/store/use-project", () => ({ useProject: () => ({ getProjectIdentifierById: () => "ROBOT" }) }));
vi.mock("@/hooks/store/use-project-state", () => ({ useProjectState: () => ({ getProjectStates: () => [] }) }));
vi.mock("@/hooks/store/use-issue-detail", () => ({
  useIssueDetail: () => ({
    getIsIssuePeeked: () => false,
    issue: { getIssueById: () => issue },
    subIssues: { subIssuesByIssueId: () => undefined },
  }),
}));
vi.mock("@/hooks/store/use-issue-type", () => ({ useIssueType: () => ({ isIssueTypeEnabled: () => true }) }));
vi.mock("@/hooks/use-issues-actions", () => ({ useIssuesActions: () => ({ updateIssue: vi.fn() }) }));
vi.mock("@/components/core/render-if-visible-HOC", () => ({
  default: ({ children }: { children: React.ReactNode }) => <tr>{children}</tr>,
}));
vi.mock("@/components/issues/issue-modal/modal", () => ({ CreateUpdateIssueModal: () => null }));
vi.mock("@/components/issues/issue-layouts/spreadsheet/issue-column", () => ({ IssueColumn: () => null }));
vi.mock("@/hooks/store/use-app-theme", () => ({ useAppTheme: () => ({ sidebarCollapsed: false }) }));
vi.mock("@/hooks/use-issue-layout-store", () => ({ useIssueStoreType: () => "PROJECT" }));
vi.mock("@/hooks/use-issue-peek-overview-redirection", () => ({ default: () => ({ handleRedirection: vi.fn() }) }));
vi.mock("@/hooks/use-platform-os", () => ({ usePlatformOS: () => ({ isMobile: false }) }));
vi.mock("@/plane-web/components/issues/issue-details/issue-identifier", () => ({ IssueIdentifier: () => null }));
vi.mock("@/plane-web/components/issues/issue-layouts/issue-stats", () => ({ IssueStats: () => null }));
vi.mock("@/components/issues/preview-card", () => ({ WorkItemPreviewCard: () => null }));
vi.mock("@/components/core/multiple-select", () => ({ MultipleSelectEntityAction: () => null }));
vi.mock("@/components/gantt-chart/contexts", () => ({ useGanttSidebarWidth: () => ({ sidebarWidth: 360 }) }));
vi.mock("@/components/issues/issue-layouts/utils", () => ({
  bindStopPropagation: () => undefined,
  calculateIdentifierWidth: () => 0,
  getBlockViewDetails: () => ({ blockStyle: {} }),
  isIssueNew: () => false,
  SpreadSheetPropertyIcon: () => null,
}));
vi.mock("@/components/issues/issue-layouts/properties", async () => ({
  ...(await vi.importActual<object>("@/components/issues/issue-layouts/properties/parent-badge")),
  ...(await vi.importActual<object>("@/components/issues/issue-layouts/properties/color-stripe")),
  IssueProperties: () => null,
}));

const listProps = {
  issueId: "child",
  groupId: "group",
  updateIssue: undefined,
  quickActions: () => null,
  canEditProperties: () => true,
  selectionHelpers: { getIsEntitySelected: () => false, getIsEntityActive: () => false, isSelectionDisabled: true },
  isCurrentBlockDragging: false,
  setIsCurrentBlockDragging: vi.fn(),
  canDrag: false,
} as unknown as ComponentProps<typeof IssueBlock>;

const spreadsheetProps = {
  issueId: "child",
  isEstimateEnabled: false,
  quickActions: () => null,
  canEditProperties: () => true,
  updateIssue: undefined,
  portalElement: { current: null },
  isScrolled: { current: false },
  containerRef: { current: null },
  spreadsheetColumnsList: [],
  selectionHelpers: { getIsEntitySelected: () => false, getIsEntityActive: () => false, isSelectionDisabled: true },
} as unknown as ComponentProps<typeof SpreadsheetIssueRow>;

const renderSpreadsheetRow = (nestingLevel: number) => (
  <table>
    <tbody>
      <SpreadsheetIssueRow
        {...spreadsheetProps}
        nestingLevel={nestingLevel}
        displayProperties={state.displayProperties}
      />
    </tbody>
  </table>
);

const layouts = {
  list: () => <IssueBlock {...listProps} displayProperties={state.displayProperties} />,
  calendar: () => <CalendarIssueBlock issue={issue} quickActions={() => null} />,
  spreadsheet: () => renderSpreadsheetRow(0),
  gantt_chart: () => <IssueGanttSidebarBlock issueId="child" />,
};

afterEach(() => {
  cleanup();
  state.epic = undefined;
});

describe("parent color tag across layouts", () => {
  it.each(Object.entries(layouts))("shows the epic's color and label in the %s layout", (_layout, renderLayout) => {
    state.displayProperties = getComputedDisplayProperties({});
    render(renderLayout());
    expect(screen.getByTitle("Integration").style.borderColor).toBe("rgb(130, 80, 223)");
  });

  it.each(Object.entries(layouts))("hides the tag in the %s layout when Parent is off", (_layout, renderLayout) => {
    state.displayProperties = getComputedDisplayProperties({ parent: false });
    render(renderLayout());
    expect(screen.getByText("Mount the camera")).toBeTruthy();
    expect(screen.queryByTitle("Integration")).toBeNull();
  });

  it.each([
    ["spreadsheet", () => renderSpreadsheetRow(1)],
    ["gantt_chart", () => <IssueGanttSidebarBlock issueId="child" isNested />],
  ])("does not repeat the epic's label on rows nested under it in the %s layout", (_layout, renderNested) => {
    state.displayProperties = getComputedDisplayProperties({});
    render(renderNested());
    expect(screen.getByText("Mount the camera")).toBeTruthy();
    expect(screen.queryByTitle("Integration")).toBeNull();
  });

  it("keeps the epic's color on nested spreadsheet rows", () => {
    state.displayProperties = getComputedDisplayProperties({});
    render(renderSpreadsheetRow(1));
    expect(screen.getByTestId("work-item-color-stripe").style.backgroundColor).toBe("rgb(130, 80, 223)");
  });

  it("has no Parent column in the spreadsheet", () => {
    expect(SPREADSHEET_PROPERTY_LIST).not.toContain("parent");
  });

  it.each(["profile_issues", "archived_issues", "my_issues", "issues"])("offers a Parent toggle on %s", (page) => {
    for (const layout of Object.values(ISSUE_DISPLAY_FILTERS_BY_PAGE[page].layoutOptions))
      expect(layout.display_properties).toContain("parent");
  });

  it("marks an epic with its own color and leaves uncolored epics plain", () => {
    const epic = { ...issue, is_epic: true, parent_id: null, parent_summary: null };
    const { rerender } = render(<WorkItemColorStripe issue={{ ...epic, color: "#f07400" }} />);
    expect(screen.getByTestId("work-item-color-stripe").style.backgroundColor).toBe("rgb(240, 116, 0)");
    for (const color of ["", undefined, "url(evil)"]) {
      rerender(<WorkItemColorStripe issue={{ ...epic, color }} />);
      expect(screen.queryByTestId("work-item-color-stripe")).toBeNull();
    }
  });

  it("marks a task with its parent epic's color, never its own", () => {
    const { rerender } = render(<WorkItemColorStripe issue={{ ...issue, color: "#f07400" }} />);
    expect(screen.getByTestId("work-item-color-stripe").style.backgroundColor).toBe("rgb(130, 80, 223)");

    rerender(<WorkItemColorStripe issue={{ ...issue, color: "#f07400", parent_id: null, parent_summary: null }} />);
    expect(screen.queryByTestId("work-item-color-stripe")).toBeNull();
  });

  it("follows live edits to the epic's color", () => {
    state.epic = { id: "epic", is_epic: true, color: "#123456" } as TIssue;
    const { rerender } = render(<WorkItemColorStripe issue={issue} />);
    expect(screen.getByTestId("work-item-color-stripe").style.backgroundColor).toBe("rgb(18, 52, 86)");

    state.epic = { ...state.epic, color: "" };
    rerender(<WorkItemColorStripe issue={{ ...issue }} />);
    expect(screen.queryByTestId("work-item-color-stripe")).toBeNull();
  });

  it("shows the inherited color on list rows", () => {
    render(layouts.list());
    expect(screen.getByTestId("work-item-color-stripe").style.backgroundColor).toBe("rgb(130, 80, 223)");
  });

  it("keeps the saved Parent choice and defaults it on", () => {
    expect(getComputedDisplayProperties({ parent: false }).parent).toBe(false);
    expect(getComputedDisplayProperties({}).parent).toBe(true);
  });
});
