import { act } from "@testing-library/react";
import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { HydrationLoader } from "@/components/common/hydration-loader";

vi.mock("@/components/common/logo-spinner", () => ({ LogoSpinner: () => <img src="dark.gif" alt="logo" /> }));

describe("SPA hydration fallback", () => {
  it("hydrates the empty prerendered shell before rendering a client-themed spinner", async () => {
    const container = document.createElement("div");
    document.body.append(container);
    container.innerHTML = renderToString(<HydrationLoader />);
    expect(container.innerHTML).toBe("<div></div>");
    const onRecoverableError = vi.fn();
    let root: ReturnType<typeof hydrateRoot>;
    await act(async () => {
      root = hydrateRoot(container, <HydrationLoader />, { onRecoverableError });
    });
    expect(onRecoverableError).not.toHaveBeenCalled();
    expect(container.querySelector("img")?.getAttribute("src")).toBe("dark.gif");
    act(() => root.unmount());
    container.remove();
  });
});
