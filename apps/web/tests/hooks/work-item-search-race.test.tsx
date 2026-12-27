import type { ReactNode } from "react";
import { act, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ExistingIssuesListModal } from "@/components/core/modals/existing-issues-list-modal";

vi.mock("@plane/i18n", () => ({ useTranslation: () => ({ t: (key: string) => key }) }));
vi.mock("@plane/ui", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@plane/ui")>()),
  ModalCore: ({ children }: { children: ReactNode }) => <>{children}</>,
}));
vi.mock("@/hooks/use-platform-os", () => ({ usePlatformOS: () => ({ isMobile: false }) }));
vi.mock("@/plane-web/components/issues/issue-details/issue-identifier", () => ({ IssueIdentifier: () => null }));
vi.mock("@/services/project", () => ({
  ProjectService: class {
    projectIssuesSearch = vi.fn();
  },
}));

describe("work item search responses", () => {
  it("ignores an older project's search after the project changes", async () => {
    const responses: ((issues: unknown[]) => void)[] = [];
    const search = vi.fn(
      () => new Promise<never[]>((resolve) => responses.push(resolve as (issues: unknown[]) => void))
    );
    const props = {
      workspaceSlug: "workspace",
      isOpen: true,
      handleClose: vi.fn(),
      handleOnSubmit: vi.fn(),
      searchParams: {},
      workItemSearchServiceCallback: search,
    };
    const view = render(<ExistingIssuesListModal {...props} projectId="old" />);
    view.rerender(<ExistingIssuesListModal {...props} projectId="new" />);
    expect(search).toHaveBeenCalledTimes(2);
    await act(async () =>
      responses[1]([
        { id: "new", project_id: "new", name: "Latest result", project__identifier: "NEW", sequence_id: 1 },
      ])
    );
    expect(screen.getByText("Latest result")).toBeTruthy();
    await act(async () =>
      responses[0]([{ id: "old", project_id: "old", name: "Stale result", project__identifier: "OLD", sequence_id: 1 }])
    );
    expect(screen.queryByText("Stale result")).toBeNull();
    expect(screen.getByText("Latest result")).toBeTruthy();
  });
});
