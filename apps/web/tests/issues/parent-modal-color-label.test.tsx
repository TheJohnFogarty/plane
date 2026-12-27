/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { cleanup, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, expect, it, vi } from "vitest";
import { ParentIssuesListModal } from "@/components/issues/parent-issues-list-modal";

const { search } = vi.hoisted(() => ({ search: vi.fn() }));
vi.mock("next/navigation", () => ({ useParams: () => ({ workspaceSlug: "ws" }) }));
vi.mock("@plane/i18n", () => ({ useTranslation: () => ({ t: (key: string) => key }) }));
vi.mock("@plane/propel/icons", () => ({ SearchIcon: () => null }));
vi.mock("@plane/ui", () => ({
  Loader: Object.assign(({ children }: { children: ReactNode }) => <div>{children}</div>, { Item: () => null }),
  EModalPosition: {},
  EModalWidth: {},
  ModalCore: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}));
vi.mock("@/components/core/modals/issue-search-modal-empty-state", () => ({
  IssueSearchModalEmptyState: () => null,
}));
vi.mock("@/hooks/use-debounce", () => ({ default: (value: string) => value }));
vi.mock("@/hooks/use-platform-os", () => ({ usePlatformOS: () => ({ isMobile: false }) }));
vi.mock("@/plane-web/components/issues/issue-details/issue-identifier", () => ({ IssueIdentifier: () => null }));
vi.mock("@/services/project", () => ({
  ProjectService: class {
    projectIssuesSearch = search;
  },
}));

const epic = { project_id: "p", project__identifier: "ROBOT", state__color: "#999999", type_id: null };

afterEach(() => {
  cleanup();
  search.mockReset();
});

it("shows epics with a saved color as a colored label and leaves the rest plain", async () => {
  search.mockResolvedValue([
    { ...epic, id: "1", sequence_id: 1, name: "Integration", color: "#8250df" },
    { ...epic, id: "2", sequence_id: 2, name: "Controls", color: "" },
  ]);
  render(<ParentIssuesListModal isOpen handleClose={vi.fn()} onChange={vi.fn()} projectId="p" searchEpic />);

  const colored = (await screen.findByText("Integration")).parentElement as HTMLElement;
  expect(colored.dataset.testid).toBe("parent-option-color-label");
  expect(colored.style.borderColor).toBe("rgb(130, 80, 223)");
  expect(screen.getAllByTestId("parent-option-color-label")).toHaveLength(1);
  expect((screen.getByText("Controls").parentElement as HTMLElement).style.borderColor).toBe("");
});
