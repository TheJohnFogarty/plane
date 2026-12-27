/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { act, render } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { TIssue } from "@plane/types";
import { EIssuesStoreType } from "@plane/types";
import { CreateUpdateIssueModalBase } from "@/components/issues/issue-modal/base";
import { useIssuesActions } from "@/hooks/use-issues-actions";

const blockedError = { error: ["blocked"], code: ["BLOCKED_BY_OPEN_WORK_ITEMS"] };
const mocks = vi.hoisted(() => ({
  setToast: vi.fn(),
  t: (key: string) => key,
  updateIssue: vi.fn(),
  saveProperties: vi.fn(),
  addIssueToCycle: vi.fn(),
  submit: undefined as ((payload: Partial<TIssue>) => Promise<void>) | undefined,
}));

vi.mock("@plane/propel/toast", () => ({
  TOAST_TYPE: { ERROR: "error", SUCCESS: "success", WARNING: "warning" },
  setToast: mocks.setToast,
}));
vi.mock("@plane/i18n", () => ({ useTranslation: () => ({ t: mocks.t }) }));
vi.mock("react-router", () => ({ useParams: () => ({ workspaceSlug: "ws", projectId: "project" }) }));
vi.mock("@/store/issue/helpers/collection-ops", () => ({
  bindCollectionOps: () => ({ updateIssue: mocks.updateIssue }),
}));
vi.mock("@/hooks/store/use-issues", () => ({
  useIssues: () => ({ issues: { addIssueToCycle: mocks.addIssueToCycle }, issuesFilter: {} }),
}));
vi.mock("@/hooks/store/use-cycle", () => ({ useCycle: () => ({ fetchCycleDetails: vi.fn() }) }));
vi.mock("@/hooks/store/use-issue-detail", () => ({ useIssueDetail: () => ({ fetchIssue: vi.fn() }) }));
vi.mock("@/hooks/store/use-project", () => ({ useProject: () => ({ getProjectByIdentifier: () => undefined }) }));
vi.mock("@/hooks/use-issue-layout-store", () => ({ useIssueStoreType: () => "PROJECT" }));
vi.mock("@/hooks/context/use-issue-modal", () => ({
  useIssueModal: () => ({
    allowedProjectIds: ["project"],
    handleCreateUpdatePropertyValues: mocks.saveProperties,
    handleCreateSubWorkItem: vi.fn(),
    issuePropertyValues: {},
  }),
}));
vi.mock("@/helpers/create-work-item", () => ({ createWorkItem: vi.fn() }));
vi.mock("@/components/issues/issue-modal/draft-issue-layout", () => ({ DraftIssueLayout: () => null }));
vi.mock("@/components/issues/issue-modal/form", () => ({
  IssueFormRoot: (props: { onSubmit: (payload: Partial<TIssue>) => Promise<void> }) => {
    mocks.submit = props.onSubmit;
    return null;
  },
}));

const renderModal = () => {
  const onClose = vi.fn();
  render(
    <CreateUpdateIssueModalBase
      isOpen
      onClose={onClose}
      data={{ id: "task", project_id: "project", cycle_id: null }}
      storeType={EIssuesStoreType.PROJECT}
      withDraftIssueWrapper={false}
      fetchIssueDetails={false}
    />
  );
  return onClose;
};
const payload = { project_id: "project", name: "Renamed", state_id: "done", cycle_id: "cycle" };

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("edit modal when a blocked work item cannot be completed", () => {
  it("shows one error, saves nothing else, stays open and keeps the form", async () => {
    mocks.updateIssue.mockRejectedValue(blockedError);
    const onClose = renderModal();

    // the form only keeps its values when the submit rejects
    await act(() => expect(mocks.submit?.(payload)).rejects.toBe(blockedError));

    expect(mocks.setToast).toHaveBeenCalledTimes(1);
    expect(mocks.setToast).toHaveBeenCalledWith(
      expect.objectContaining({ type: "error", title: "issue.blocked.completion_refused.title" })
    );
    expect(mocks.saveProperties).not.toHaveBeenCalled();
    expect(mocks.addIssueToCycle).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
  });

  it("still saves, reports success and closes otherwise", async () => {
    mocks.updateIssue.mockResolvedValue(undefined);
    const onClose = renderModal();

    await act(() => mocks.submit?.(payload));

    expect(mocks.setToast).toHaveBeenCalledWith(expect.objectContaining({ type: "success" }));
    expect(mocks.saveProperties).toHaveBeenCalledTimes(1);
    expect(onClose).toHaveBeenCalled();
  });
});

describe("useIssuesActions", () => {
  it("keeps handling the refusal with a toast for the layouts", async () => {
    mocks.updateIssue.mockRejectedValue(blockedError);
    let updateIssue: ReturnType<typeof useIssuesActions>["updateIssue"];
    function Layout() {
      updateIssue = useIssuesActions(EIssuesStoreType.PROJECT).updateIssue;
      return null;
    }
    render(<Layout />);

    await expect(updateIssue?.("project", "task", { state_id: "done" })).resolves.toBeUndefined();
    expect(mocks.setToast).toHaveBeenCalledTimes(1);
  });
});
