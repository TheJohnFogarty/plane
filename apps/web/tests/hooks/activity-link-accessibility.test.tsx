import type { ReactNode } from "react";
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { IssueLinkActivity } from "@/components/issues/issue-detail/issue-activity/activity/actions/link";

const mocks = vi.hoisted(() => ({
  activity: { verb: "created", new_value: "https://example.com/new", old_value: "https://example.com/old" },
}));
vi.mock("@/hooks/store/use-issue-detail", () => ({
  useIssueDetail: () => ({ activity: { getActivityById: () => mocks.activity } }),
}));
vi.mock("@/components/issues/issue-detail/issue-activity/activity/actions/helpers/activity-block", () => ({
  IssueActivityBlockComponent: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}));
vi.mock("@/components/issues/issue-detail/issue-activity/activity/actions/helpers/issue-link", () => ({
  IssueLink: () => null,
}));

describe("activity link destinations", () => {
  it.each(["created", "updated", "deleted"])("names the destination of a %s link", (verb) => {
    mocks.activity.verb = verb;
    render(<IssueLinkActivity activityId="activity" ends={undefined} />);
    const destination = verb === "created" ? mocks.activity.new_value : mocks.activity.old_value;
    const link = screen.getByRole("link", { name: destination });
    expect(link.getAttribute("href")).toBe(destination);
    expect(link.textContent?.trim()).toBe(destination);
  });
});
