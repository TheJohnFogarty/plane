/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { useImperativeHandle } from "react";
import type { MutableRefObject } from "react";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Controller } from "react-hook-form";
import type { Control } from "react-hook-form";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { EditorRefApi } from "@plane/editor";
import type { TIssue, TIssueProperty } from "@plane/types";
import { IssueFormRoot } from "@/components/issues/issue-modal/form";
import { IssueModalProvider } from "@/plane-web/components/issues/issue-modal/provider";
import { CustomPropertiesFields } from "@/plane-web/components/issues/issue-properties/custom-properties-fields";

const fixtures = vi.hoisted(() => ({ properties: [] as TIssueProperty[], scrollIntoView: vi.fn() }));
vi.mock("next/navigation", () => ({ useParams: () => ({ workspaceSlug: "workspace", projectId: "project" }) }));
vi.mock("@plane/i18n", () => ({ useTranslation: () => ({ t: (key: string) => key }) }));
vi.mock("@/hooks/store/use-issue-type", () => {
  const store = {
    fetchedMap: { project: true },
    isIssueTypeEnabled: () => true,
    isTypeInProject: (_project: string, type: string) => type === "type",
    getDefaultIssueTypeId: () => "type",
    getActivePropertiesForType: () => fixtures.properties,
  };
  return { useIssueType: () => store };
});
vi.mock("@/hooks/store/user/user-user", () => ({
  useUser: () => ({ projectsWithCreatePermissions: { project: true } }),
}));
vi.mock("@/hooks/store/workspace-draft", () => ({
  useWorkspaceDraftIssues: () => ({ updateIssue: vi.fn(), moveIssue: vi.fn() }),
}));
vi.mock("@/hooks/store/use-project", () => ({
  useProject: () => ({ getProjectById: () => ({ workspace: "workspace" }) }),
}));
vi.mock("@/hooks/store/use-project-state", () => ({ useProjectState: () => ({ getStateById: vi.fn() }) }));
vi.mock("@/hooks/store/use-issue-detail", () => ({
  useIssueDetail: () => ({ issue: { getIssueById: vi.fn() } }),
}));
vi.mock("@/hooks/use-project-issue-properties", () => ({
  useProjectIssueProperties: () => ({ fetchCycles: vi.fn() }),
}));
vi.mock("@/hooks/use-platform-os", () => ({ usePlatformOS: () => ({ isMobile: false }) }));
vi.mock("@/hooks/use-debounced-duplicate-issues", () => ({
  useDebouncedDuplicateIssues: () => ({ duplicateIssues: [] }),
}));
vi.mock("@/hooks/store/use-member", () => ({
  useMember: () => ({
    getUserDetails: () => ({ display_name: "Alex" }),
    project: { getProjectMemberIds: () => ["member"] },
  }),
}));
vi.mock("@/plane-web/components/de-dupe/de-dupe-button", () => ({ DeDupeButtonRoot: () => null }));
vi.mock("@/plane-web/components/de-dupe/duplicate-modal", () => ({ DuplicateModalRoot: () => null }));
vi.mock("@/plane-web/components/issues/issue-modal", () => ({
  IssueTypeSelect: () => null,
  WorkItemTemplateSelect: () => null,
}));
vi.mock("@/components/issues/issue-modal/components", () => ({
  CreateIssueAttachments: () => null,
  IssueDefaultProperties: () => null,
  IssueParentTag: () => null,
  IssueProjectSelect: () => null,
  IssueTitleInput: ({ control }: { control: Control<TIssue> }) => (
    <Controller name="name" control={control} render={({ field }) => <input aria-label="Title" {...field} />} />
  ),
  IssueDescriptionEditor: ({ editorRef }: { editorRef: MutableRefObject<EditorRefApi | null> }) => {
    useImperativeHandle(
      editorRef,
      () => ({ isEditorReadyToDiscard: () => true, clearEditor: vi.fn() }) as unknown as EditorRefApi
    );
    return null;
  },
}));

function property(id: string, name: string, overrides: Partial<TIssueProperty> = {}): TIssueProperty {
  return {
    id,
    name,
    description: "",
    property_type: "TEXT",
    issue_type_id: "type",
    is_required: true,
    is_active: true,
    sort_order: 1,
    settings: {},
    project_id: "project",
    workspace_id: "workspace",
    options: [],
    ...overrides,
  };
}

function renderForm(onSubmit = vi.fn().mockResolvedValue(undefined), createMore = false) {
  render(
    <IssueModalProvider>
      <IssueFormRoot
        projectId="project"
        isDraft={false}
        issueTitleRef={{ current: null }}
        isCreateMoreToggleEnabled={createMore}
        onCreateMoreToggleChange={vi.fn()}
        onAssetUpload={vi.fn()}
        onClose={vi.fn()}
        onSubmit={onSubmit}
        isDuplicateModalOpen={false}
        handleDuplicateIssueModal={vi.fn()}
      />
    </IssueModalProvider>
  );
  for (const group of screen.queryAllByRole("group")) group.scrollIntoView = fixtures.scrollIntoView;
  return onSubmit;
}

beforeEach(() => {
  fixtures.properties = [property("team", "Team"), property("cost", "Cost", { property_type: "NUMBER" })];
  fixtures.scrollIntoView.mockClear();
});

describe("required custom property feedback on creation", () => {
  it("lists every missing field beside Save, focuses the first, and preserves entered values", async () => {
    const user = userEvent.setup();
    const onSubmit = renderForm();
    await user.type(screen.getByRole("textbox", { name: "Title" }), "Build the drivetrain");
    expect(screen.queryByRole("alert")).toBeNull();
    await user.click(screen.getByRole("button", { name: "save" }));
    const summary = await screen.findByRole("alert");
    expect(summary.textContent).toContain("Team is required");
    expect(summary.textContent).toContain("Cost is required");
    expect(onSubmit).not.toHaveBeenCalled();
    const team = screen.getByRole("textbox", { name: "Team" });
    expect(document.activeElement).toBe(team);
    expect(team.getAttribute("aria-invalid")).toBe("true");
    expect(document.getElementById(team.getAttribute("aria-describedby")!)?.textContent).toBe("Team is required");
    expect(fixtures.scrollIntoView).toHaveBeenCalled();
    expect((screen.getByRole("textbox", { name: "Title" }) as HTMLInputElement).value).toBe("Build the drivetrain");

    await user.type(team, "Hardware");
    expect(document.activeElement).toBe(team);
    expect(summary.textContent).not.toContain("Team is required");
    expect(team.getAttribute("aria-invalid")).not.toBe("true");
    await user.click(within(summary).getByRole("button", { name: /Cost/ }));
    const cost = screen.getByRole("spinbutton", { name: "Cost" });
    expect(document.activeElement).toBe(cost);
    await user.type(cost, "0");
    expect(screen.queryByRole("alert")).toBeNull();
    await user.click(screen.getByRole("button", { name: "save" }));
    await waitFor(() => expect(onSubmit).toHaveBeenCalledOnce());
  });

  it("focuses missing fields again on a repeated submit", async () => {
    const onSubmit = renderForm();
    const form = screen.getByRole("button", { name: "save" }).closest("form")!;
    fireEvent.submit(form);
    await screen.findByRole("alert");
    screen.getByRole("textbox", { name: "Title" }).focus();
    fireEvent.submit(form);
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole("textbox", { name: "Team" })));
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("rejects whitespace and focuses a required dropdown", async () => {
    const user = userEvent.setup();
    fixtures.properties = [property("choice", "Discipline", { property_type: "DROPDOWN" }), property("team", "Team")];
    const onSubmit = renderForm();
    await user.type(screen.getByRole("textbox", { name: "Team" }), "   ");
    await user.click(screen.getByRole("button", { name: "save" }));
    const summary = await screen.findByRole("alert");
    expect(summary.textContent).toContain("Discipline is required");
    expect(summary.textContent).toContain("Team is required");
    const dropdown = screen.getByRole("group", { name: "Discipline" });
    expect(document.activeElement).toBe(within(dropdown).getByRole("button"));
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("allows optional empty fields, false booleans, readonly text and defaults", async () => {
    fixtures.properties = [
      property("optional", "Optional", { is_required: false }),
      property("flag", "Flag", { property_type: "BOOLEAN" }),
      property("note", "Note", { settings: { display_format: "readonly", readonly_value: "Fixed" } }),
      property("cost", "Cost", { property_type: "NUMBER", settings: { default_value: 0 } }),
    ];
    const onSubmit = renderForm();
    fireEvent.submit(screen.getByRole("button", { name: "save" }).closest("form")!);
    await waitFor(() => expect(onSubmit).toHaveBeenCalledOnce());
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("shows server property errors with the field name and keeps the form editable", async () => {
    fixtures.properties = [property("team", "Team", { settings: { default_value: "Hardware" } })];
    const onSubmit = vi.fn().mockRejectedValue({ errors: { team: "This value is no longer allowed" } });
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      renderForm(onSubmit);
      fireEvent.submit(screen.getByRole("button", { name: "save" }).closest("form")!);
      const summary = await screen.findByRole("alert");
      expect(summary.textContent).toContain("Team");
      expect(summary.textContent).toContain("This value is no longer allowed");
      expect(document.activeElement).toBe(screen.getByRole("textbox", { name: "Team" }));
      expect((document.activeElement as HTMLInputElement).value).toBe("Hardware");
    } finally {
      log.mockRestore();
    }
  });

  it("starts create-more with clean feedback and validates the new item's empty defaults", async () => {
    const user = userEvent.setup();
    fixtures.properties = [property("team", "Team")];
    const onSubmit = renderForm(undefined, true);
    await user.type(screen.getByRole("textbox", { name: "Team" }), "Hardware");
    await user.click(screen.getByRole("button", { name: "save" }));
    await waitFor(() => expect(onSubmit).toHaveBeenCalledOnce());
    expect(screen.queryByRole("alert")).toBeNull();
    expect((screen.getByRole("textbox", { name: "Team" }) as HTMLInputElement).value).toBe("");
    await user.click(screen.getByRole("button", { name: "save" }));
    expect((await screen.findByRole("alert")).textContent).toContain("Team is required");
    expect(onSubmit).toHaveBeenCalledOnce();
  });
});

describe("custom property field accessibility", () => {
  it.each([
    ["single-line", { property_type: "TEXT" }],
    ["multi-line", { property_type: "TEXT", settings: { display_format: "multi_line" } }],
    ["number", { property_type: "NUMBER" }],
    ["date", { property_type: "DATE" }],
    ["URL", { property_type: "URL" }],
    ["dropdown", { property_type: "DROPDOWN" }],
    ["multi-select", { property_type: "DROPDOWN", settings: { is_multi: true } }],
    ["member", { property_type: "MEMBER" }],
  ] satisfies [string, Partial<TIssueProperty>][])(
    "identifies and highlights an invalid %s field",
    (_name, overrides) => {
      render(
        <CustomPropertiesFields
          projectId="project"
          properties={[property("field", "Required field", overrides)]}
          values={{}}
          errors={{ field: "Required field is required" }}
          onChange={vi.fn()}
        />
      );
      const group = screen.getByRole("group", { name: "Required field" });
      expect(group.className).toContain("border-danger");
      expect(document.getElementById(group.getAttribute("aria-describedby")!)?.textContent).toBe(
        "Required field is required"
      );
    }
  );
});
