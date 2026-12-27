/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { afterEach, describe, expect, it, vi } from "vitest";
import { EInboxIssueSource } from "@plane/types";
import { passwordsMismatch } from "@/components/onboarding/steps/profile/password-validation";
import { formatKeySequenceForDisplay, formatShortcutForDisplay } from "@/components/power-k/ui/modal/shortcut-format";
import { isIntakeFormSource } from "@/plane-web/components/inbox/source";

afterEach(() => vi.unstubAllGlobals());

describe("password confirmation", () => {
  it("waits for confirmation before reporting a mismatch", () => {
    expect(passwordsMismatch("secret", "")).toBe(false);
    expect(passwordsMismatch("secret", "secret")).toBe(false);
    expect(passwordsMismatch("secret", "different")).toBe(true);
  });
});

describe("intake form sources", () => {
  it("accepts both form source spellings and rejects missing or unrelated sources", () => {
    expect(isIntakeFormSource(EInboxIssueSource.FORM)).toBe(true);
    expect(isIntakeFormSource(EInboxIssueSource.FORMS)).toBe(true);
    expect(isIntakeFormSource(undefined)).toBe(false);
    for (const source of Object.values(EInboxIssueSource)) {
      if (source !== EInboxIssueSource.FORM && source !== EInboxIssueSource.FORMS) {
        expect(isIntakeFormSource(source)).toBe(false);
      }
    }
  });
});

describe("shortcut display", () => {
  it("preserves Mac modifier and navigation symbols", () => {
    vi.stubGlobal("navigator", { platform: "MacIntel" });
    expect(formatShortcutForDisplay("cmd+shift+,")).toBe("⌘⇧,");
    expect(formatShortcutForDisplay("ctrl+alt+arrowup")).toBe("⌃⌥↑");
  });

  it("preserves non-Mac modifiers and missing input behavior", () => {
    vi.stubGlobal("navigator", { platform: "Win32" });
    expect(formatShortcutForDisplay("meta+shift+enter")).toBe("CtrlShift↵");
    expect(formatShortcutForDisplay(undefined)).toBeNull();
    expect(formatKeySequenceForDisplay("gm")).toBe("G then M");
    expect(formatKeySequenceForDisplay(undefined)).toBe("");
  });

  it("can format before a browser window exists", () => {
    vi.stubGlobal("window", undefined);
    expect(formatShortcutForDisplay("cmd+k")).toBe("CtrlK");
  });
});
