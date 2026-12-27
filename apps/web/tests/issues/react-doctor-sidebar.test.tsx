import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { ResizableSidebar } from "@/components/sidebar/resizable-sidebar";

vi.mock("@plane/hooks", () => ({ usePlatformOS: () => ({ isMobile: false }) }));

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

it("cancels every pending peek timeout when repeated leave events are followed by unmount", () => {
  vi.useFakeTimers();
  const togglePeek = vi.fn();
  const { unmount } = render(
    <ResizableSidebar
      width={280}
      setWidth={vi.fn()}
      isCollapsed
      showPeek
      togglePeek={togglePeek}
      toggleCollapsed={vi.fn()}
    />
  );
  const peek = screen.getByRole("complementary", { name: "Sidebar peek view" });
  fireEvent.mouseLeave(peek);
  vi.advanceTimersByTime(100);
  fireEvent.mouseLeave(peek);
  unmount();
  vi.runAllTimers();
  expect(togglePeek).not.toHaveBeenCalled();
});
