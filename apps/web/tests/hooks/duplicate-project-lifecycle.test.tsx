import type { ReactNode } from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DuplicateProjectModal } from "@/components/project/duplicate-project-modal";

vi.mock("@plane/i18n", () => ({ useTranslation: () => ({ t: (key: string) => key }) }));
vi.mock("@plane/ui", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@plane/ui")>()),
  ModalCore: ({ children, isOpen }: { children: ReactNode; isOpen: boolean }) => (isOpen ? <>{children}</> : null),
}));
vi.mock("@/hooks/use-app-router", () => ({ useAppRouter: () => ({ push: vi.fn() }) }));
vi.mock("@/hooks/store/use-project", () => ({ useProject: () => ({ duplicateProject: vi.fn() }) }));
afterEach(() => vi.useRealTimers());

describe("duplicate project draft lifecycle", () => {
  it("does not clear a newly reopened draft when the previous close animation ends", () => {
    vi.useFakeTimers();
    const props = {
      project: { id: "project", name: "Original", identifier: "ORIG" },
      workspaceSlug: "workspace",
      onClose: vi.fn(),
    };
    const view = render(<DuplicateProjectModal {...props} isOpen />);
    fireEvent.click(screen.getByRole("button", { name: "cancel" }));
    view.rerender(<DuplicateProjectModal {...props} isOpen={false} />);
    view.rerender(<DuplicateProjectModal {...props} isOpen />);
    const name = screen.getByRole("textbox", { name: "project_name" }) as HTMLInputElement;
    fireEvent.change(name, { target: { value: "New draft" } });
    act(() => vi.advanceTimersByTime(400));
    expect(name.value).toBe("New draft");
    view.unmount();
    expect(vi.getTimerCount()).toBe(0);
  });

  it("preserves a manually edited identifier when the project name changes", () => {
    render(
      <DuplicateProjectModal
        project={{ id: "project", name: "Original", identifier: "ORIG" }}
        workspaceSlug="workspace"
        onClose={vi.fn()}
        isOpen
      />
    );
    fireEvent.change(screen.getByRole("textbox", { name: "project_id" }), { target: { value: "CUSTOM" } });
    fireEvent.change(screen.getByRole("textbox", { name: "project_name" }), { target: { value: "Other name" } });
    expect((screen.getByRole("textbox", { name: "project_id" }) as HTMLInputElement).value).toBe("CUSTOM");
  });
});
