/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { render, screen, cleanup } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { TIssue } from "@plane/types";
import { IssueParentBadge } from "@/components/issues/issue-layouts/properties/parent-badge";

const { getParent } = vi.hoisted(() => ({ getParent: vi.fn() }));
vi.mock("@/hooks/store/use-issues", () => ({ useIssueById: getParent }));
const issue = {
  parent_id: "parent",
  parent_summary: {
    id: "parent",
    name: "Integration",
    color: "#8250df",
    sequence_id: 42,
    project_identifier: "ROBOT",
    project_id: "project",
  },
} as TIssue;

afterEach(() => {
  cleanup();
  getParent.mockReset();
});

describe("work item parent badge", () => {
  it("shows a colored, named parent without fetching a filtered-out epic", () => {
    render(<IssueParentBadge issue={issue} />);
    const badge = screen.getByTitle("Integration");
    expect(badge.style.borderColor).toBe("rgb(130, 80, 223)");
  });
  it("reflects edits to a loaded parent's name and color", () => {
    getParent.mockReturnValue({ name: "Controls", color: "#123456" });
    render(<IssueParentBadge issue={issue} />);
    expect(screen.getByTitle("Controls").style.borderColor).toBe("rgb(18, 52, 86)");
  });
  it("retains the saved color when a lightweight parent is cached after the board loads", () => {
    const { rerender } = render(<IssueParentBadge issue={issue} />);
    expect(screen.getByTitle("Integration").style.borderColor).toBe("rgb(130, 80, 223)");

    getParent.mockReturnValue({ id: "parent", name: "Integration" });
    rerender(<IssueParentBadge issue={{ ...issue }} />);
    expect(screen.getByTitle("Integration").style.borderColor).toBe("rgb(130, 80, 223)");
  });
  it("uses the summary name and color when the cached parent only has an ID", () => {
    getParent.mockReturnValue({ id: "parent" });
    render(<IssueParentBadge issue={issue} />);
    expect(screen.getByTitle("Integration").style.borderColor).toBe("rgb(130, 80, 223)");
  });
  it("does not restore the summary color after the saved color is explicitly cleared", () => {
    getParent.mockReturnValue({ id: "parent", name: "Integration", color: "" });
    render(<IssueParentBadge issue={issue} />);
    expect(screen.getByTitle("Integration").style.borderColor).toBe("");
  });
  it("shows only the parent's name, without a caption or work item number", () => {
    const { container } = render(<IssueParentBadge issue={issue} />);
    expect(container.textContent).toBe("Integration");
  });
  it("uses a stored parent when the row carries no parent summary", () => {
    getParent.mockReturnValue({ name: "Integration", color: "#8250df" });
    render(<IssueParentBadge issue={{ parent_id: "parent" }} />);
    expect(screen.getByTitle("Integration").style.borderColor).toBe("rgb(130, 80, 223)");
  });
  it("omits stale parent data after changing the relationship", () => {
    const { container } = render(<IssueParentBadge issue={{ ...issue, parent_id: "new-parent" }} />);
    expect(container.textContent).toBe("");
  });
  it("omits parentless items", () => {
    const { container } = render(<IssueParentBadge issue={{ ...issue, parent_id: null }} />);
    expect(container.textContent).toBe("");
  });
  it("keeps uncolored parents readable", () => {
    render(<IssueParentBadge issue={{ ...issue, parent_summary: { ...issue.parent_summary!, color: "" } }} />);
    expect(screen.getByTitle("Integration").style.borderColor).toBe("");
  });
});
