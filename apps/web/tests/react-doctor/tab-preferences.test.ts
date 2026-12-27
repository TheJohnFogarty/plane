import { afterEach, expect, it } from "vitest";
import { getTabPreferences, saveTabPreferences, TAB_PREFS_KEY } from "@/components/navigation/tab-navigation-utils";

afterEach(() => localStorage.clear());

it("reads legacy preferences and carries every project into the versioned key on save", () => {
  const legacy = {
    first: { defaultTab: "work_items", hiddenTabs: ["pages"] },
    second: { defaultTab: "list", hiddenTabs: [] },
  };
  localStorage.setItem("plane_tab_prefs", JSON.stringify(legacy));
  expect(getTabPreferences("first")).toEqual(legacy.first);
  saveTabPreferences("second", { defaultTab: "calendar", hiddenTabs: ["cycles"] });
  expect(JSON.parse(localStorage.getItem(TAB_PREFS_KEY)!)).toEqual({
    ...legacy,
    second: { defaultTab: "calendar", hiddenTabs: ["cycles"] },
  });
  expect(getTabPreferences("second").defaultTab).toBe("calendar");
});

it("normalizes malformed saved shapes and allows replacing corrupt JSON", () => {
  localStorage.setItem(
    TAB_PREFS_KEY,
    JSON.stringify({ first: { defaultTab: 8, hiddenTabs: [false, "pages"] }, second: "invalid" })
  );
  expect(getTabPreferences("first")).toEqual({ defaultTab: "list", hiddenTabs: ["pages"] });
  expect(getTabPreferences("second")).toEqual({ defaultTab: "list", hiddenTabs: [] });
  localStorage.setItem(TAB_PREFS_KEY, "{");
  saveTabPreferences("first", { defaultTab: "board", hiddenTabs: [] });
  expect(getTabPreferences("first")).toEqual({ defaultTab: "board", hiddenTabs: [] });
});
