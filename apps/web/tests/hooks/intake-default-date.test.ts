import { afterEach, describe, expect, it, vi } from "vitest";
import { createDefaultIssueData } from "@/components/inbox/modals/create-modal/default-issue-data";

afterEach(() => vi.useRealTimers());

describe("intake defaults", () => {
  it("uses the current day for each new form, including after midnight", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 8, 12, 23, 59));
    const first = createDefaultIssueData();
    vi.setSystemTime(new Date(2026, 8, 13, 0, 1));
    const second = createDefaultIssueData();
    expect(first.start_date).toBe("2026-09-12");
    expect(second.start_date).toBe("2026-09-13");
    expect(second.label_ids).not.toBe(first.label_ids);
  });
});
