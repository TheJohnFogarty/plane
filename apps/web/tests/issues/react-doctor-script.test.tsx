import { cleanup, render } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import Script from "../../app/compat/next/script";

afterEach(cleanup);

it("keeps a loaded script mounted across callback and equivalent attribute rerenders", () => {
  const first = vi.fn();
  const second = vi.fn();
  const view = render(<Script id="doctor-script" src="/analytics.js" onLoad={first} defer />);
  const script = document.getElementById("doctor-script")!;
  script.dispatchEvent(new Event("load"));
  expect(first).toHaveBeenCalledOnce();
  view.rerender(<Script id="doctor-script" src="/analytics.js" onLoad={second} defer />);
  expect(document.getElementById("doctor-script")).toBe(script);
  script.dispatchEvent(new Event("load"));
  expect(second).toHaveBeenCalledOnce();
  expect(first).toHaveBeenCalledOnce();
  view.unmount();
  expect(document.getElementById("doctor-script")).toBeNull();
  script.dispatchEvent(new Event("load"));
  expect(second).toHaveBeenCalledOnce();
});

it("replaces the script when a resource-defining attribute changes", () => {
  const view = render(<Script id="doctor-script" src="/first.js" nonce="one" />);
  const first = document.getElementById("doctor-script")!;
  view.rerender(<Script id="doctor-script" src="/second.js" nonce="two" />);
  const second = document.getElementById("doctor-script")!;
  expect(second).not.toBe(first);
  expect(first.isConnected).toBe(false);
  expect(second.getAttribute("src")).toBe("/second.js");
  expect(second.getAttribute("nonce")).toBe("two");
});
