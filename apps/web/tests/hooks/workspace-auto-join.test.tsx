import { StrictMode } from "react";
import type { ReactNode } from "react";
import { act, render } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import WorkspaceJoinPage from "@/app/(all)/workspace-join/page";

const mocks = vi.hoisted(() => ({ join: vi.fn(), router: { push: vi.fn() } }));
vi.mock("@/services/workspace.service", () => ({
  WorkspaceService: class {
    joinWorkspaceViaInviteLink = mocks.join;
  },
}));
vi.mock("@/hooks/use-app-router", () => ({ useAppRouter: () => mocks.router }));
vi.mock("@/hooks/store/user", () => ({ useUser: () => ({ data: { id: "user" } }) }));
vi.mock("next/navigation", () => ({ useSearchParams: () => new URLSearchParams("slug=workspace&code=invite") }));
vi.mock("swr", () => ({ default: () => ({ data: { role: 15, workspace: { name: "Workspace" } } }) }));
vi.mock("@/lib/wrappers/authentication-wrapper", () => ({
  AuthenticationWrapper: ({ children }: { children: ReactNode }) => <>{children}</>,
}));
vi.mock("@/components/ui/empty-space", () => ({
  EmptySpace: ({ children }: { children: ReactNode }) => <>{children}</>,
  EmptySpaceItem: () => null,
}));

describe("workspace invite auto-join", () => {
  it("submits only once during StrictMode effect replay", async () => {
    mocks.join.mockResolvedValue({ workspace_slug: "workspace" });
    await act(async () => {
      render(
        <StrictMode>
          <WorkspaceJoinPage />
        </StrictMode>
      );
    });
    expect(mocks.join).toHaveBeenCalledExactlyOnceWith("workspace", "invite");
    expect(mocks.router.push).toHaveBeenCalledExactlyOnceWith("/workspace");
  });
});
