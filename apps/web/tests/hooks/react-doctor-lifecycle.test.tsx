import { StrictMode, Suspense, startTransition } from "react";
import type { ReactNode } from "react";
import { act, fireEvent, render, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import useAutoSave from "@/hooks/use-auto-save";
import useIntegrationPopup from "@/hooks/use-integration-popup";
import { useObjectURL } from "@/hooks/use-object-url";

const mocks = vi.hoisted(() => ({ mutate: vi.fn() }));
vi.mock("next/navigation", () => ({ useParams: () => ({ workspaceSlug: "workspace" }) }));
vi.mock("swr", () => ({ mutate: mocks.mutate }));

beforeEach(() => {
  vi.useFakeTimers();
  mocks.mutate.mockReset();
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("autosave lifecycle", () => {
  it("uses the latest committed callback without restarting its interval", () => {
    const first = vi.fn();
    const next = vi.fn();
    const view = renderHook(({ save }) => useAutoSave(save), { initialProps: { save: first } });
    act(() => vi.advanceTimersByTime(15000));
    view.rerender({ save: next });
    act(() => vi.advanceTimersByTime(15000));
    expect(first).not.toHaveBeenCalled();
    expect(next).toHaveBeenCalledTimes(1);
    view.unmount();
    expect(vi.getTimerCount()).toBe(0);
  });

  it("does not expose a callback from a suspended, uncommitted render", async () => {
    const first = vi.fn();
    const abandoned = vi.fn();
    const pending = new Promise<void>(() => undefined);
    function Harness({ save, suspend }: { save: () => void; suspend: boolean }) {
      useAutoSave(save);
      if (suspend) throw pending;
      return null;
    }
    const view = render(
      <Suspense fallback={null}>
        <Harness save={first} suspend={false} />
      </Suspense>
    );
    await act(async () => {
      startTransition(() =>
        view.rerender(
          <Suspense fallback={null}>
            <Harness save={abandoned} suspend />
          </Suspense>
        )
      );
    });
    act(() => vi.advanceTimersByTime(30000));
    expect(first).toHaveBeenCalledTimes(1);
    expect(abandoned).not.toHaveBeenCalled();
    view.unmount();
  });

  it("cancels a pending manual save on unmount", () => {
    const save = vi.fn();
    const view = renderHook(() => useAutoSave(save));
    fireEvent.keyDown(window, { key: "s", ctrlKey: true });
    view.unmount();
    act(() => vi.advanceTimersByTime(30000));
    expect(save).not.toHaveBeenCalled();
    expect(vi.getTimerCount()).toBe(0);
  });
});

describe("integration popup lifecycle", () => {
  it("keeps one poller across repeated starts and releases it on unmount", () => {
    vi.spyOn(window, "open").mockReturnValue({ closed: false } as Window);
    const view = renderHook(() => useIntegrationPopup({ provider: "github", github_app_name: "plane" }));
    act(() => view.result.current.startAuth());
    act(() => view.result.current.startAuth());
    expect(vi.getTimerCount()).toBe(1);
    view.unmount();
    expect(vi.getTimerCount()).toBe(0);
    expect(mocks.mutate).not.toHaveBeenCalled();
  });

  it("refreshes integration caches when the popup closes", () => {
    const popup = { closed: false };
    vi.spyOn(window, "open").mockReturnValue(popup as Window);
    const view = renderHook(() => useIntegrationPopup({ provider: "github", github_app_name: "plane" }));
    act(() => view.result.current.startAuth());
    expect(view.result.current.isConnecting).toBe(true);
    popup.closed = true;
    act(() => vi.advanceTimersByTime(1000));
    expect(view.result.current.isConnecting).toBe(false);
    expect(mocks.mutate).toHaveBeenCalledTimes(3);
    expect(vi.getTimerCount()).toBe(0);
    view.unmount();
  });
});

describe("object URL lifecycle", () => {
  it("allocates once per file and releases each URL on replacement and unmount", () => {
    const createObjectURL = vi.fn().mockReturnValueOnce("blob:first").mockReturnValueOnce("blob:second");
    const revokeObjectURL = vi.fn();
    vi.stubGlobal("URL", { createObjectURL, revokeObjectURL });
    const first = new Blob(["first"]);
    const second = new Blob(["second"]);
    const view = renderHook(({ file }: { file: Blob | null }) => useObjectURL(file), {
      initialProps: { file: first as Blob | null },
    });
    expect(view.result.current).toBe("blob:first");
    view.rerender({ file: first });
    expect(createObjectURL).toHaveBeenCalledTimes(1);
    view.rerender({ file: second });
    expect(view.result.current).toBe("blob:second");
    expect(revokeObjectURL).toHaveBeenCalledWith("blob:first");
    view.rerender({ file: null });
    expect(view.result.current).toBeUndefined();
    expect(revokeObjectURL).toHaveBeenCalledWith("blob:second");
    view.unmount();
    expect(revokeObjectURL).toHaveBeenCalledTimes(2);
  });

  it("releases every allocation during StrictMode effect replay", () => {
    const createObjectURL = vi.fn().mockReturnValueOnce("blob:replay").mockReturnValueOnce("blob:committed");
    const revokeObjectURL = vi.fn();
    vi.stubGlobal("URL", { createObjectURL, revokeObjectURL });
    const file = new Blob(["preview"]);
    const view = renderHook(() => useObjectURL(file), {
      wrapper: ({ children }: { children: ReactNode }) => <StrictMode>{children}</StrictMode>,
    });
    expect(view.result.current).toBe("blob:committed");
    expect(revokeObjectURL).toHaveBeenCalledWith("blob:replay");
    view.unmount();
    expect(revokeObjectURL).toHaveBeenCalledWith("blob:committed");
  });
});
