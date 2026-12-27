import { runInAction } from "mobx";
import { describe, expect, it, vi } from "vitest";
import type { TPaginationInfo, TProjectMembership, TSticky } from "@plane/types";
import { getDifference } from "@/store/issue/helpers/base-issues-utils";
import { EIssueGroupedAction } from "@/store/issue/helpers/base-issues.store";
import { filterProjectMembersByRole, filterWorkspaceMembersByRole } from "@/store/member/utils";
import { StickyStore } from "@/store/sticky/sticky.store";

vi.mock("@/lib/store-context", () => ({ store: {} }));

describe("indexed store lookups", () => {
  it("preserves array difference order, duplicate handling and action mode", () => {
    expect(getDifference(["shared", "new", "new"], ["gone", "shared", "gone"])).toEqual({
      [EIssueGroupedAction.ADD]: ["new", "new"],
      [EIssueGroupedAction.DELETE]: ["gone", "gone"],
    });
    expect(getDifference(["new", "new"], ["gone"], EIssueGroupedAction.ADD)).toEqual({
      [EIssueGroupedAction.ADD]: ["new"],
      [EIssueGroupedAction.DELETE]: [],
    });
  });

  it("preserves role fallback and keeps suspended filters separate from active roles", () => {
    const projectMembers = [
      { id: "fallback", role: null, original_role: 20 },
      { id: "explicit", role: 10, original_role: 20 },
    ] as unknown as TProjectMembership[];
    expect(filterProjectMembersByRole(projectMembers, ["20"]).map((member) => member.id)).toEqual(["fallback"]);
    const workspaceMembers = [
      { id: "active", role: "20", is_active: true },
      { id: "suspended", role: "10", is_active: false },
      { id: "other", role: "10" },
    ];
    expect(filterWorkspaceMembersByRole(workspaceMembers, ["20", "suspended"]).map((member) => member.id)).toEqual([
      "active",
      "suspended",
    ]);
    expect(filterWorkspaceMembersByRole(workspaceMembers, [])).toBe(workspaceMembers);
  });

  it("appends each new sticky once while applying the latest record from a page", async () => {
    const store = new StickyStore();
    runInAction(() => {
      store.workspaceStickies.workspace = ["existing"];
      store.paginationInfo = { next_cursor: "next", next_page_results: true } as unknown as TPaginationInfo;
    });
    const latest = { id: "new", name: "latest" } as unknown as TSticky;
    vi.spyOn(store.stickyService, "getStickies").mockResolvedValue({
      results: [{ id: "existing" }, { id: "new", name: "first" }, latest, { id: "last" }],
      next_cursor: "done",
      next_page_results: false,
    } as unknown as Awaited<ReturnType<typeof store.stickyService.getStickies>>);
    await store.fetchNextWorkspaceStickies("workspace");
    expect(store.workspaceStickies.workspace).toEqual(["existing", "new", "last"]);
    expect(store.stickies.new).toMatchObject({ name: "latest" });
  });
});
