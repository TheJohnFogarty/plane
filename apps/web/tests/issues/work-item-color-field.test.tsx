/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import type { ReactNode } from "react";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import type { TIssueOperations } from "@/components/issues/issue-detail";
import { WorkItemPropertyEditor } from "@/components/issues/work-item-property-editor";

const { state } = vi.hoisted(() => ({ state: { isEpic: false } }));

vi.mock("@plane/i18n", () => ({ useTranslation: () => ({ t: (key: string) => key }) }));
vi.mock("@/hooks/store/estimates", () => ({
  useProjectEstimates: () => ({ areEstimateEnabledByProjectId: () => false }),
}));
vi.mock("@/hooks/store/use-issue-detail", () => ({
  useIssueDetail: () => ({
    issue: { getIssueById: () => ({ id: "item", project_id: "project", color: "#8250df", is_epic: state.isEpic }) },
  }),
}));
vi.mock("@/hooks/store/use-member", () => ({ useMember: () => ({ getUserDetails: () => undefined }) }));
vi.mock("@/hooks/store/use-project", () => ({ useProject: () => ({ getProjectById: () => undefined }) }));
vi.mock("@/hooks/store/use-project-state", () => ({ useProjectState: () => ({ getStateById: () => undefined }) }));
vi.mock("@/components/common/layout/sidebar/property-list-item", () => ({
  SidebarPropertyListItem: ({ label, children }: { label: string; children: ReactNode }) => (
    <div>
      {label}
      {children}
    </div>
  ),
}));
vi.mock("@/components/dropdowns/date", () => ({ DateDropdown: () => null }));
vi.mock("@/components/dropdowns/estimate", () => ({ EstimateDropdown: () => null }));
vi.mock("@/components/dropdowns/member/avatar", () => ({ ButtonAvatars: () => null }));
vi.mock("@/components/dropdowns/member/dropdown", () => ({ MemberDropdown: () => null }));
vi.mock("@/components/dropdowns/priority", () => ({ PriorityDropdown: () => null }));
vi.mock("@/components/dropdowns/state/dropdown", () => ({ StateDropdown: () => null }));
vi.mock("@/plane-web/components/issues/issue-details/additional-properties", () => ({
  WorkItemAdditionalSidebarProperties: () => null,
}));
vi.mock("@/plane-web/components/issues/issue-details/parent-select-root", () => ({
  IssueParentSelectRoot: () => null,
}));
vi.mock("@/plane-web/components/issues/issue-details/sidebar/date-alert", () => ({ DateAlert: () => null }));
vi.mock("@/plane-web/components/issues/issue-details/sidebar/transfer-hop-info", () => ({
  TransferHopInfo: () => null,
}));
vi.mock("@/plane-web/components/issues/worklog/property", () => ({ IssueWorklogProperty: () => null }));
vi.mock("@/components/issues/peek-overview/loader", () => ({ IssuePeekOverviewLoader: () => null }));
vi.mock("@/components/issues/issue-detail/cycle-select", () => ({ IssueCycleSelect: () => null }));
vi.mock("@/components/issues/issue-detail/label", () => ({ IssueLabel: () => null }));
vi.mock("@/components/issues/issue-detail/module-select", () => ({ IssueModuleSelect: () => null }));

const open = (variant: "peek" | "detail") =>
  render(
    <WorkItemPropertyEditor
      workspaceSlug="ws"
      projectId="project"
      issueId="item"
      issueOperations={{} as TIssueOperations}
      disabled={false}
      variant={variant}
    />
  );

afterEach(cleanup);

it.each(["peek", "detail"] as const)("offers the color field on epics but not tasks in the %s view", (variant) => {
  state.isEpic = true;
  open(variant);
  expect(screen.getByLabelText("background_color")).toBeTruthy();
  cleanup();

  state.isEpic = false;
  open(variant);
  expect(screen.getByText("common.parent")).toBeTruthy();
  expect(screen.queryByLabelText("background_color")).toBeNull();
});
