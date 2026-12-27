import { render } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AllIssueLayoutRoot } from "@/components/issues/issue-layouts/roots/all-issue-layout-root";

const mocks = vi.hoisted(() => ({
  fetchFilters: vi.fn(),
  fetchIssues: vi.fn(),
  fetchers: new Map<string, () => Promise<void>>(),
}));
vi.mock("swr", () => ({
  default: (key: string, fetcher: () => Promise<void>) => {
    mocks.fetchers.set(key, fetcher);
    return { isLoading: false };
  },
}));
vi.mock("next/navigation", () => ({
  useParams: () => ({ workspaceSlug: "workspace", globalViewId: "all-issues" }),
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("@/hooks/use-app-router", () => ({ useAppRouter: () => ({ push: vi.fn() }) }));
vi.mock("@/hooks/store/use-global-view", () => ({
  useGlobalView: () => ({ fetchAllGlobalViews: vi.fn(), getViewDetailsById: () => ({}) }),
}));
vi.mock("@/hooks/store/use-issues", () => ({
  useIssues: () => ({
    issuesFilter: {
      filters: {},
      fetchFilters: mocks.fetchFilters,
      hydrateFilters: vi.fn(),
      updateFilterExpression: vi.fn(),
    },
    issues: { groupedIssueIds: undefined, fetchIssues: mocks.fetchIssues, fetchNextIssues: vi.fn() },
  }),
}));
vi.mock("@/hooks/use-workspace-issue-properties", () => ({ useWorkspaceIssueProperties: vi.fn() }));
vi.mock("@/components/issues/issue-layouts/issue-layout-HOC", () => ({ ActiveLoader: () => null }));
vi.mock("@/components/issues/issue-layouts/issue-layout-shell", () => ({ IssueLayoutShell: () => null }));
vi.mock("@/components/views/helper", () => ({ WorkspaceActiveLayout: () => null }));

describe("global view request loading", () => {
  beforeEach(() => {
    mocks.fetchers.clear();
    mocks.fetchFilters.mockReset().mockResolvedValue(undefined);
    mocks.fetchIssues.mockReset().mockResolvedValue(undefined);
  });

  it.each(["filters", "issues"])(
    "clears loading if fetching %s fails and preserves the failure for SWR",
    async (stage) => {
      const failure = new Error("request failed");
      (stage === "filters" ? mocks.fetchFilters : mocks.fetchIssues).mockRejectedValue(failure);
      const toggleLoading = vi.fn();
      render(<AllIssueLayoutRoot isDefaultView toggleLoading={toggleLoading} />);
      const fetcher = mocks.fetchers.get("WORKSPACE_GLOBAL_VIEW_ISSUES_workspace_all-issues")!;
      await expect(fetcher()).rejects.toBe(failure);
      expect(toggleLoading.mock.calls).toEqual([[true], [false]]);
      expect(mocks.fetchIssues).toHaveBeenCalledTimes(stage === "filters" ? 0 : 1);
    }
  );
});
