import type { ComponentType, ReactNode } from "react";
import { StrictMode } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { ICycle } from "@plane/types";
// Load source modules at runtime without expanding the web composite project's
// TypeScript file graph into packages that have their own typecheck targets.
const { ImageFullScreenModal } = await vi.importActual<{
  ImageFullScreenModal: ComponentType<{
    aspectRatio: number;
    isFullScreenEnabled: boolean;
    isTouchDevice: boolean;
    downloadSrc: string;
    src: string;
    toggleFullScreenMode: (enabled: boolean) => void;
    width: string;
  }>;
}>("../../../../packages/editor/src/core/extensions/custom-image/components/toolbar/full-screen/modal");
const { ModalPortal } = await vi.importActual<{
  ModalPortal: ComponentType<{ isOpen: boolean; "aria-label": string; children: ReactNode }>;
}>("../../../../packages/propel/src/portal/modal-portal");
const { AnimatedCounter } = await vi.importActual<{ AnimatedCounter: ComponentType<{ count: number }> }>(
  "../../../../packages/propel/src/animated-counter/animated-counter"
);
const { FavoriteStar } = await vi.importActual<{
  FavoriteStar: ComponentType<{ selected: boolean; onClick: () => void }>;
}>("../../../../packages/ui/src/favorite-star");
const { checkIfArraysHaveSameElements } = await vi.importActual<{
  checkIfArraysHaveSameElements: (first: unknown[] | null, second: unknown[] | null) => boolean;
}>("../../../../packages/utils/src/array");
const { filterValidIds, partitionValidIds } = await vi.importActual<{
  filterValidIds: (ids: string[], validIds: string[]) => string[];
  partitionValidIds: (ids: string[], validIds: string[]) => { valid: string[]; invalid: string[] };
}>("../../../../packages/utils/src/common");
const { updateDistribution } = await vi.importActual<{
  updateDistribution: (
    cycle: ICycle,
    updates: {
      pathUpdates: { path: string[]; value: number }[];
      assigneeUpdates: {
        id: string;
        total_issues: number;
        completed_issues?: number;
        pending_issues?: number;
        total_estimates: number;
      }[];
      labelUpdates: [];
    }
  ) => void;
}>("../../../../packages/utils/src/distribution-update");

describe("shared component React Doctor regressions", () => {
  it("omits count animations when the user prefers reduced motion", () => {
    vi.mocked(window.matchMedia).mockReturnValue({
      matches: true,
      media: "(prefers-reduced-motion)",
      onchange: null,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(),
    });
    const { rerender, container } = render(<AnimatedCounter count={1} />);
    rerender(<AnimatedCounter count={2} />);
    expect(container.textContent).toBe("2");
    expect(container.querySelector('[class*="animate-"]')).toBeNull();
    vi.mocked(window.matchMedia).mockReturnValue({
      matches: false,
      media: "(prefers-reduced-motion)",
      onchange: null,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(),
    });
  });

  it("resets a panned image when zoom returns to 100% under StrictMode", () => {
    render(
      <StrictMode>
        <ImageFullScreenModal
          aspectRatio={1}
          isFullScreenEnabled
          isTouchDevice={false}
          downloadSrc="https://example.com/download.png"
          src="https://example.com/image.png"
          toggleFullScreenMode={vi.fn()}
          width="2000px"
        />
      </StrictMode>
    );
    const image = screen.getByRole("dialog").querySelector("img")!;
    Object.defineProperties(image, {
      offsetWidth: { value: 2000 },
      offsetHeight: { value: 2000 },
    });
    fireEvent.click(screen.getByRole("button", { name: "Zoom in" }));
    fireEvent.mouseDown(image, { clientX: 0, clientY: 0 });
    fireEvent.mouseMove(document, { clientX: 150, clientY: 75 });
    fireEvent.mouseUp(document);
    expect(image.style.left).not.toBe("0px");
    fireEvent.click(screen.getByRole("button", { name: "Zoom out" }));
    expect(image.style.transform).toBe("scale(1)");
    expect(image.style.left).toBe("0px");
    expect(image.style.top).toBe("0px");
  });

  it("opens image destinations without granting access to the opener", () => {
    const open = vi.spyOn(window, "open").mockImplementation(() => null);
    render(
      <ImageFullScreenModal
        aspectRatio={1}
        isFullScreenEnabled
        isTouchDevice={false}
        downloadSrc="https://example.com/download.png"
        src="https://example.com/image.png"
        toggleFullScreenMode={vi.fn()}
        width="200px"
      />
    );
    fireEvent.click(screen.getByRole("button", { name: "Open image in new tab" }));
    expect(open).toHaveBeenCalledWith("https://example.com/image.png", "_blank", "noopener");
    open.mockRestore();
  });

  it("exposes a caller-supplied accessible dialog name", () => {
    render(
      <ModalPortal isOpen aria-label="Work items">
        Content
      </ModalPortal>
    );
    expect(screen.getByRole("dialog", { name: "Work items" })).toBeTruthy();
  });

  it("announces the favorite action and selected state", () => {
    const onClick = vi.fn();
    const { rerender } = render(<FavoriteStar selected={false} onClick={onClick} />);
    fireEvent.click(screen.getByRole("button", { name: "Add to favorites" }));
    expect(onClick).toHaveBeenCalledOnce();
    rerender(<FavoriteStar selected onClick={onClick} />);
    expect(screen.getByRole("button", { name: "Remove from favorites" }).getAttribute("aria-pressed")).toBe("true");
  });
});

describe("indexed collection operations", () => {
  it("preserves order and duplicates when filtering and partitioning IDs", () => {
    const ids = ["b", "missing", "a", "b"];
    expect(filterValidIds(ids, ["a", "b"])).toEqual(["b", "a", "b"]);
    expect(partitionValidIds(ids, ["a", "b"])).toEqual({ valid: ["b", "a", "b"], invalid: ["missing"] });
  });

  it("preserves SameValueZero membership and existing duplicate semantics", () => {
    expect(checkIfArraysHaveSameElements([NaN, -0], [0, NaN])).toBe(true);
    expect(checkIfArraysHaveSameElements([1, 1], [1, 2])).toBe(true);
    expect(checkIfArraysHaveSameElements([1], [1, 2])).toBe(false);
    expect(checkIfArraysHaveSameElements(null, [])).toBe(false);
  });

  it("updates the first duplicate ID and accumulates repeated updates", () => {
    const first = { assignee_id: "a", completed_issues: 0, pending_issues: 0, total_issues: 0 };
    const duplicate = { ...first };
    const distribution = { distribution: { assignees: [first, duplicate], labels: [] } } as unknown as ICycle;
    updateDistribution(distribution, {
      pathUpdates: [],
      assigneeUpdates: [
        { id: "a", total_issues: 1, completed_issues: 1, total_estimates: 0 },
        { id: "a", total_issues: 2, pending_issues: 2, total_estimates: 0 },
        { id: "missing", total_issues: 9, total_estimates: 0 },
      ],
      labelUpdates: [],
    });
    expect(first).toMatchObject({ completed_issues: 1, pending_issues: 2, total_issues: 3 });
    expect(duplicate.total_issues).toBe(0);
  });
});
