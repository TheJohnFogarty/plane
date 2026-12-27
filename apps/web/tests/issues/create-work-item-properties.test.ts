/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { afterEach, describe, expect, it, vi } from "vitest";
import { AxiosHeaders } from "axios";
import type { TIssue } from "@plane/types";
import { createWorkItem } from "@/helpers/create-work-item";
import { getWorkItemPropertyErrors } from "@/helpers/work-item-property-errors";
import { IssueService } from "@/services/issue/issue.service";

const fallbackCreate = vi.hoisted(() => vi.fn());
vi.mock("@/lib/store-context", () => ({
  store: { issue: { projectIssues: { createIssue: fallbackCreate } } },
}));

afterEach(() => vi.restoreAllMocks());

describe("atomic custom properties in work item creation", () => {
  for (const path of ["collection", "fallback"] as const) {
    it(`sends current required and optional values in the initial ${path} request`, async () => {
      const service = new IssueService();
      const post = vi.spyOn(service, "post").mockResolvedValue({
        data: { id: "created", project_id: "new-project", type_id: "new-type" },
        status: 201,
        statusText: "Created",
        headers: {},
        config: { headers: new AxiosHeaders() },
      });
      fallbackCreate.mockImplementation((workspace, project, payload) =>
        service.createIssue(workspace, project, payload)
      );
      const propertyValues = {
        "required-dropdown": "selected-option",
        "required-number": 0,
        "optional-text": "extra detail",
        "optional-boolean": false,
        "optional-multi": ["first", "second"],
      };
      const payload = {
        name: "Generic project task",
        project_id: "new-project",
        type_id: "new-type",
        property_values: { "stale-previous-type": "discard this" },
      };
      const updateProperties = vi.fn();
      await createWorkItem({
        workspaceSlug: "workspace",
        payload,
        isDraft: false,
        uploadedAssetIds: [],
        pendingAttachments: [],
        issuePropertyValues: propertyValues,
        handleCreateUpdatePropertyValues: updateProperties,
        handleCreateSubWorkItem: vi.fn(),
        createIssue:
          path === "collection" ? (project, data) => service.createIssue("workspace", project, data) : undefined,
      });
      expect(post).toHaveBeenCalledExactlyOnceWith("/api/workspaces/workspace/projects/new-project/issues/", {
        ...payload,
        property_values: propertyValues,
      });
      expect(updateProperties).not.toHaveBeenCalled();
      expect(payload.property_values).toEqual({ "stale-previous-type": "discard this" });
    });
  }

  it("sends an empty property map for a project without custom values", async () => {
    const createIssue = vi.fn().mockResolvedValue({ id: "created", project_id: "plain-project" });
    await createWorkItem({
      workspaceSlug: "workspace",
      payload: { project_id: "plain-project", name: "Plain task" },
      isDraft: false,
      uploadedAssetIds: [],
      pendingAttachments: [],
      issuePropertyValues: {},
      handleCreateUpdatePropertyValues: vi.fn(),
      handleCreateSubWorkItem: vi.fn(),
      createIssue,
    });
    expect(createIssue).toHaveBeenCalledWith("plain-project", {
      project_id: "plain-project",
      name: "Plain task",
      property_values: {},
    });
  });

  it("preserves API field errors for inline feedback without running post-create effects", async () => {
    const service = new IssueService();
    const errors = { "custom-required": "Property is required", "custom-option": ["Option is no longer active"] };
    vi.spyOn(service, "post").mockRejectedValue({ response: { data: { errors } } });
    const subWorkItem = vi.fn();
    const payload: Partial<TIssue> = { project_id: "project", name: "Keep this title" };
    let receivedError: unknown;
    try {
      await createWorkItem({
        workspaceSlug: "workspace",
        payload,
        isDraft: false,
        uploadedAssetIds: [],
        pendingAttachments: [],
        issuePropertyValues: { "custom-option": "stale-option" },
        handleCreateUpdatePropertyValues: vi.fn(),
        handleCreateSubWorkItem: subWorkItem,
        createIssue: (project, data) => service.createIssue("workspace", project, data),
      });
    } catch (error) {
      receivedError = error;
    }
    expect(getWorkItemPropertyErrors(receivedError)).toEqual({
      "custom-required": "Property is required",
      "custom-option": "Option is no longer active",
    });
    expect(subWorkItem).not.toHaveBeenCalled();
    expect(payload.name).toBe("Keep this title");
    expect(getWorkItemPropertyErrors({ error: "Network failed" })).toEqual({});
  });
});
