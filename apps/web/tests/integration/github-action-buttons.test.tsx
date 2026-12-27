import type { PropsWithChildren } from "react";
import { act, render, renderHook, screen, waitFor } from "@testing-library/react";
import { SWRConfig, useSWRConfig } from "swr";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ISSUE_GITHUB_DEVELOPMENT } from "@plane/constants";
import { EIssueServiceType } from "@plane/types";
import type { TIssueGithubBranch, TIssueGithubDevelopment, TIssueGithubPullRequest } from "@plane/types";
import { WorkItemAdditionalWidgetActionButtons } from "@/plane-web/components/issues/issue-detail-widgets/action-buttons";
import type { TWorkItemAdditionalWidgetActionButtonsProps } from "@/plane-web/components/issues/issue-detail-widgets/action-buttons";

const mocks = vi.hoisted(() => ({ getDevelopment: vi.fn() }));

vi.mock("@/services/issue", () => ({
  IssueGithubService: class {
    getDevelopment = mocks.getDevelopment;
  },
}));

const branch: TIssueGithubBranch = {
  id: "branch-id",
  name: "feature/task-links",
  head_sha: "abc123",
  url: "https://github.com/makeplane/plane/tree/feature/task-links",
  status: "active",
  repository: "repository-id",
  issue: "issue-id",
};

const pullRequest: TIssueGithubPullRequest = {
  id: "pr-id",
  number: 42,
  title: "Add task links",
  state: "open",
  draft: false,
  merged: false,
  html_url: "https://github.com/makeplane/plane/pull/42",
  head_branch: branch.name,
  base_branch: "main",
  repository: branch.repository,
  issue: branch.issue,
};

const emptyDevelopment: TIssueGithubDevelopment = {
  repositories: [],
  branches: [],
  pull_requests: [],
  commits: [],
};

const defaultProps: TWorkItemAdditionalWidgetActionButtonsProps = {
  disabled: false,
  hideWidgets: [],
  issueServiceType: EIssueServiceType.ISSUES,
  projectId: "project-id",
  workItemId: "issue-id",
  workspaceSlug: "workspace",
};

function renderActions(props: Partial<TWorkItemAdditionalWidgetActionButtonsProps> = {}) {
  const cache = new Map();
  const wrapper = ({ children }: PropsWithChildren) => (
    <SWRConfig value={{ provider: () => cache, dedupingInterval: 0 }}>{children}</SWRConfig>
  );
  const { result } = renderHook(() => useSWRConfig(), { wrapper });
  return {
    ...render(<WorkItemAdditionalWidgetActionButtons {...defaultProps} {...props} />, { wrapper }),
    mutate: result.current.mutate,
  };
}

beforeEach(() => {
  mocks.getDevelopment.mockReset().mockResolvedValue(emptyDevelopment);
});

describe("GitHub task action links", () => {
  it("keeps Connect code available when no code is linked", async () => {
    renderActions();

    await waitFor(() => expect(mocks.getDevelopment).toHaveBeenCalledWith("workspace", "project-id", "issue-id"));
    expect(screen.getByRole("button", { name: "Connect code" })).toBeTruthy();
    expect(screen.queryAllByRole("link")).toHaveLength(0);
  });

  it("opens a linked branch directly in a new tab without opening Development", async () => {
    mocks.getDevelopment.mockResolvedValue({ ...emptyDevelopment, branches: [branch] });
    const { container } = renderActions();

    const link = await screen.findByRole("link", { name: "Open branch" });
    expect(link.getAttribute("href")).toBe(branch.url);
    expect(link.getAttribute("target")).toBe("_blank");
    expect(link.getAttribute("rel")).toBe("noopener noreferrer");
    expect(link.getAttribute("title")).toBe(branch.name);
    expect(screen.queryByRole("link", { name: "Open PR" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Connect code" })).toBeNull();
    expect(container.querySelector("button a, a button")).toBeNull();
  });

  it.each([
    { state: "open", draft: false, merged: false },
    { state: "open", draft: true, merged: false },
    { state: "closed", draft: false, merged: false },
    { state: "closed", draft: false, merged: true },
  ])("opens the PR instead of the branch for a $state PR (draft: $draft, merged: $merged)", async (status) => {
    mocks.getDevelopment.mockResolvedValue({
      ...emptyDevelopment,
      branches: [branch],
      pull_requests: [{ ...pullRequest, ...status }],
    });
    renderActions();

    const link = await screen.findByRole("link", { name: "Open PR" });
    expect(link.getAttribute("href")).toBe(pullRequest.html_url);
    expect(link.getAttribute("target")).toBe("_blank");
    expect(link.getAttribute("rel")).toBe("noopener noreferrer");
    expect(screen.queryByRole("link", { name: "Open branch" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Connect code" })).toBeNull();
  });

  it("opens a PR even when no branch is linked", async () => {
    mocks.getDevelopment.mockResolvedValue({ ...emptyDevelopment, pull_requests: [pullRequest] });
    renderActions();

    expect((await screen.findByRole("link", { name: "Open PR" })).getAttribute("href")).toBe(pullRequest.html_url);
    expect(screen.queryByRole("link", { name: "Open branch" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Connect code" })).toBeNull();
  });

  it("distinguishes multiple linked branches when no pull request is linked", async () => {
    const secondBranch = { ...branch, id: "second-branch", name: "fix/task-links", url: `${branch.url}-fix` };
    mocks.getDevelopment.mockResolvedValue({
      ...emptyDevelopment,
      branches: [branch, secondBranch],
    });
    renderActions();

    expect((await screen.findByRole("link", { name: `Open branch: ${branch.name}` })).getAttribute("href")).toBe(
      branch.url
    );
    expect(screen.getByRole("link", { name: `Open branch: ${secondBranch.name}` }).getAttribute("href")).toBe(
      secondBranch.url
    );
    expect(screen.queryByRole("button", { name: "Connect code" })).toBeNull();
  });

  it("distinguishes multiple linked pull requests and hides branches", async () => {
    const secondBranch = { ...branch, id: "second-branch", name: "fix/task-links", url: `${branch.url}-fix` };
    const secondPr = { ...pullRequest, id: "second-pr", number: 43, html_url: `${pullRequest.html_url}3` };
    mocks.getDevelopment.mockResolvedValue({
      ...emptyDevelopment,
      branches: [branch, secondBranch],
      pull_requests: [pullRequest, secondPr],
    });
    renderActions();

    expect((await screen.findByRole("link", { name: "Open PR #42" })).getAttribute("href")).toBe(pullRequest.html_url);
    expect(screen.getByRole("link", { name: "Open PR #43" }).getAttribute("href")).toBe(secondPr.html_url);
    expect(screen.queryByRole("link", { name: `Open branch: ${branch.name}` })).toBeNull();
    expect(screen.queryByRole("button", { name: "Connect code" })).toBeNull();
  });

  it("refreshes the links after code is linked or unlinked", async () => {
    const { mutate } = renderActions();
    await waitFor(() => expect(mocks.getDevelopment).toHaveBeenCalledOnce());

    mocks.getDevelopment.mockResolvedValue({ ...emptyDevelopment, branches: [branch], pull_requests: [pullRequest] });
    await act(() => mutate(ISSUE_GITHUB_DEVELOPMENT("issue-id")));
    expect(screen.getByRole("link", { name: "Open PR" })).toBeTruthy();
    expect(screen.queryByRole("link", { name: "Open branch" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Connect code" })).toBeNull();

    mocks.getDevelopment.mockResolvedValue(emptyDevelopment);
    await act(() => mutate(ISSUE_GITHUB_DEVELOPMENT("issue-id")));
    expect(screen.queryAllByRole("link")).toHaveLength(0);
    expect(screen.getByRole("button", { name: "Connect code" })).toBeTruthy();
  });

  it("keeps navigation available when editing is disabled", async () => {
    mocks.getDevelopment.mockResolvedValue({ ...emptyDevelopment, branches: [branch], pull_requests: [pullRequest] });
    renderActions({ disabled: true });

    expect((await screen.findByRole("link", { name: "Open PR" })).getAttribute("href")).toBe(pullRequest.html_url);
    expect(screen.queryByRole("link", { name: "Open branch" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Connect code" })).toBeNull();
  });

  it("disables Connect code when editing is disabled and nothing is linked", () => {
    renderActions({ disabled: true });

    expect(screen.getByRole("button", { name: "Connect code" }).hasAttribute("disabled")).toBe(true);
  });

  it("does not fetch or render development actions when the widget is hidden", () => {
    const { container } = renderActions({ hideWidgets: ["development"] });

    expect(container.childElementCount).toBe(0);
    expect(mocks.getDevelopment).not.toHaveBeenCalled();
  });

  it("does not render links without URLs", async () => {
    mocks.getDevelopment.mockResolvedValue({
      ...emptyDevelopment,
      branches: [{ ...branch, url: "" }],
      pull_requests: [{ ...pullRequest, html_url: "" }],
    });
    renderActions();

    await waitFor(() => expect(mocks.getDevelopment).toHaveBeenCalledOnce());
    expect(screen.queryAllByRole("link")).toHaveLength(0);
    expect(screen.getByRole("button", { name: "Connect code" })).toBeTruthy();
  });

  it("keeps Connect code usable if development cannot be loaded", async () => {
    mocks.getDevelopment.mockRejectedValue(new Error("Unable to load development"));
    renderActions();

    await waitFor(() => expect(mocks.getDevelopment).toHaveBeenCalledOnce());
    expect(screen.getByRole("button", { name: "Connect code" }).hasAttribute("disabled")).toBe(false);
    expect(screen.queryAllByRole("link")).toHaveLength(0);
  });
});
