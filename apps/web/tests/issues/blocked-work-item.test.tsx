import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { TStateGroups } from "@plane/types";
import { EIssueServiceType } from "@plane/types";
import {
  isBlockedCompletionError,
  isCircularBlockerError,
  notifyBlockedCompletion,
  summarizeOpenBlockers,
} from "@/components/issues/blocked-work-item";
import { IssueBlockedBanner } from "@/components/issues/issue-detail-widgets/blocked-banner";

const setToast = vi.hoisted(() => vi.fn());
const store = vi.hoisted(() => ({
  blockers: [] as string[],
  issues: {} as Record<string, { state_id: string | null; state__group?: TStateGroups | null }>,
  states: {} as Record<string, { name: string; group: TStateGroups }>,
}));

vi.mock("@plane/propel/toast", () => ({ TOAST_TYPE: { ERROR: "error" }, setToast }));
vi.mock("@plane/i18n", () => ({
  useTranslation: () => ({
    t: (key: string, options?: Record<string, unknown>) => (options ? `${key} ${JSON.stringify(options)}` : key),
  }),
}));
vi.mock("@/hooks/store/use-issue-detail", () => ({
  useIssueDetail: () => ({
    issue: { getIssueById: (id: string) => store.issues[id] },
    relation: {
      getRelationByIssueIdRelationType: (_id: string, type: string) =>
        type === "blocked_by" ? store.blockers : undefined,
    },
  }),
}));
vi.mock("@/hooks/store/use-project-state", () => ({
  useProjectState: () => ({ getStateById: (id: string | null | undefined) => (id ? store.states[id] : undefined) }),
}));

const t = (key: string) => key;
const getIssue = (id: string) => store.issues[id];
const getState = (id: string | null | undefined) => (id ? store.states[id] : undefined);

beforeEach(() => {
  setToast.mockClear();
  store.blockers = ["a", "b", "c", "d"];
  store.issues = {
    a: { state_id: "todo" },
    b: { state_id: "todo" },
    c: { state_id: "done" },
    d: { state_id: "dropped" },
  };
  store.states = {
    todo: { name: "Todo", group: "unstarted" },
    doing: { name: "In Progress", group: "started" },
    done: { name: "Done", group: "completed" },
    dropped: { name: "Cancelled", group: "cancelled" },
  };
});

describe("summarizeOpenBlockers", () => {
  it("counts only blockers that are neither completed nor cancelled", () => {
    expect(summarizeOpenBlockers(store.blockers, getIssue, getState)).toEqual({
      total: 2,
      byState: [{ name: "Todo", count: 2 }],
    });
  });

  it("groups open blockers by state and counts states that are not loaded in the total only", () => {
    store.issues.c = { state_id: "doing" };
    store.issues.d = { state_id: "not-loaded", state__group: "started" };
    expect(summarizeOpenBlockers(store.blockers, getIssue, getState)).toEqual({
      total: 4,
      byState: [
        { name: "Todo", count: 2 },
        { name: "In Progress", count: 1 },
      ],
    });
  });

  it("uses the state group sent with the relation when the state is not loaded", () => {
    store.issues.a = { state_id: "other-project-done", state__group: "completed" };
    store.issues.b = { state_id: "unknown" };
    expect(summarizeOpenBlockers(store.blockers, getIssue, getState).total).toBe(0);
  });

  it("prefers the loaded state over an older group sent with the relation", () => {
    store.issues.a = { state_id: "done", state__group: "started" };
    expect(summarizeOpenBlockers(["a"], getIssue, getState).total).toBe(0);
  });

  it("counts a blocker without a state, as the server does", () => {
    store.issues.a = { state_id: null };
    expect(summarizeOpenBlockers(["a"], getIssue, getState).total).toBe(1);
  });

  it("ignores blockers that are not loaded and handles no relations", () => {
    expect(summarizeOpenBlockers(["missing"], getIssue, getState).total).toBe(0);
    expect(summarizeOpenBlockers(undefined, getIssue, getState).total).toBe(0);
  });
});

describe("blocker error helpers", () => {
  it("recognises the server codes as returned by the API", () => {
    expect(isBlockedCompletionError({ code: ["BLOCKED_BY_OPEN_WORK_ITEMS"] })).toBe(true);
    expect(isBlockedCompletionError({ code: "BLOCKED_BY_OPEN_WORK_ITEMS" })).toBe(true);
    expect(isCircularBlockerError({ code: "CIRCULAR_BLOCKER_RELATION" })).toBe(true);
    expect(isBlockedCompletionError({ error: "State is not valid" })).toBe(false);
    expect(isBlockedCompletionError(undefined)).toBe(false);
  });

  it("toasts only for a blocked completion", () => {
    expect(notifyBlockedCompletion({ detail: "nope" }, t)).toBe(false);
    expect(setToast).not.toHaveBeenCalled();
    expect(notifyBlockedCompletion({ code: ["BLOCKED_BY_OPEN_WORK_ITEMS"] }, t)).toBe(true);
    expect(setToast).toHaveBeenCalledWith(
      expect.objectContaining({ type: "error", message: "issue.blocked.completion_refused.message" })
    );
  });
});

describe("IssueBlockedBanner", () => {
  const renderBanner = () => render(<IssueBlockedBanner issueId="task" issueServiceType={EIssueServiceType.ISSUES} />);

  it("names the status when every open blocker shares it", () => {
    renderBanner();
    expect(screen.getByRole("alert").textContent).toBe('issue.blocked.banner.single_state {"count":2,"state":"Todo"}');
  });

  it("lists a breakdown when open blockers are in different statuses", () => {
    store.issues.c = { state_id: "doing" };
    renderBanner();
    expect(screen.getByRole("alert").textContent).toBe(
      'issue.blocked.banner.mixed {"count":3} (2 Todo, 1 In Progress)'
    );
  });

  it("renders nothing once every blocker is finished", () => {
    store.issues.a = { state_id: "done" };
    store.issues.b = { state_id: "dropped" };
    renderBanner();
    expect(screen.queryByRole("alert")).toBeNull();
  });
});
