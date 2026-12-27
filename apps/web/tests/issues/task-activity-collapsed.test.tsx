import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { IssueActivity } from "@/components/issues/issue-detail/issue-activity/root";

vi.mock("@plane/i18n", () => ({ useTranslation: () => ({ t: (key: string) => key }) }));
vi.mock("@/hooks/store/use-issue-detail", () => ({
  useIssueDetail: () => ({ issue: { getIssueById: () => ({ assignee_ids: [] }) } }),
}));
vi.mock("@/hooks/store/use-project", () => ({ useProject: () => ({ getProjectById: () => ({ id: "project" }) }) }));
vi.mock("@/hooks/store/user", () => ({
  useUser: () => ({ data: { id: "user" } }),
  useUserPermissions: () => ({ getProjectRoleByWorkspaceSlugAndProjectId: () => undefined }),
}));
vi.mock("@/components/comments/comment-create", () => ({ CommentCreate: () => <div data-testid="comment-box" /> }));
vi.mock("@/plane-web/components/issues/worklog/activity/filter-root", () => ({
  ActivityFilterRoot: (props: { selectedFilters: string[]; toggleFilter: (filter: string) => void }) => (
    <button type="button" data-testid="activity-filter" onClick={() => props.toggleFilter("STATE")}>
      {props.selectedFilters.join(",")}
    </button>
  ),
}));
vi.mock("@/plane-web/components/issues/worklog/activity/worklog-create-button", () => ({
  IssueActivityWorklogCreateButton: () => null,
}));
vi.mock("@/components/issues/issue-detail/issue-activity/helper", () => ({ useWorkItemCommentOperations: () => ({}) }));
vi.mock("@/components/issues/issue-detail/issue-activity/sort-root", () => ({ ActivitySortRoot: () => null }));
vi.mock("@/components/issues/issue-detail/issue-activity/activity-comment-root", () => ({
  IssueActivityCommentRoot: (props: { commentsOnly?: boolean; selectedFilters: string[] }) => (
    <div data-testid={props.commentsOnly ? "comments" : "history"}>{props.selectedFilters.join(",")}</div>
  ),
}));

describe("task activity", () => {
  it("keeps the history collapsed below the comment box until it is expanded", async () => {
    render(<IssueActivity workspaceSlug="ws" projectId="project" issueId="task" />);
    const toggle = screen.getByRole("button", { name: "common.activity" });
    expect(toggle.getAttribute("aria-expanded")).toBe("false");
    expect(screen.queryByTestId("history")).toBeNull();
    expect(screen.getByTestId("comments").textContent).toBe("COMMENT");
    expect(
      screen.getByTestId("comment-box").compareDocumentPosition(toggle) & Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy();

    await userEvent.click(toggle);
    expect(toggle.getAttribute("aria-expanded")).toBe("true");
    expect(screen.getByTestId("history").textContent).not.toContain("COMMENT");
    expect(screen.getByTestId("activity-filter")).toBeTruthy();
  });

  it("shows comments even when a saved filter excludes them", () => {
    localStorage.setItem("issue_activity_filters", JSON.stringify(["ACTIVITY"]));
    render(<IssueActivity workspaceSlug="ws" projectId="project" issueId="task" />);
    expect(screen.getByTestId("comments").textContent).toBe("COMMENT");
  });

  it("shows the whole history when only comments were saved, and keeps at least one filter on", async () => {
    localStorage.setItem("issue_activity_filters", JSON.stringify(["COMMENT"]));
    render(<IssueActivity workspaceSlug="ws" projectId="project" issueId="task" />);
    await userEvent.click(screen.getByRole("button", { name: "common.activity" }));
    expect(screen.getByTestId("history").textContent).toBe("ACTIVITY,STATE,ASSIGNEE");

    await userEvent.click(screen.getByTestId("activity-filter"));
    expect(screen.getByTestId("history").textContent).toBe("ACTIVITY,ASSIGNEE");
  });
});
