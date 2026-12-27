import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import type { IExportData } from "@plane/types";
import { SingleExport } from "@/components/exporter/single-export";

afterEach(cleanup);

it("exposes a completed export as one native download link", () => {
  const service = {
    provider: "csv",
    status: "completed",
    created_at: new Date().toISOString(),
    url: "https://example.test/export.csv",
  } as IExportData;
  render(<SingleExport service={service} refreshing={false} />);
  const link = screen.getByRole("link", { name: "Download" });
  expect(link.getAttribute("href")).toBe(service.url);
  expect(link.getAttribute("rel")).toContain("noopener");
  expect(link.querySelector("button")).toBeNull();
  expect(screen.queryByRole("button")).toBeNull();
});
