/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { beforeEach, describe, expect, it, vi } from "vitest";
import type { TIssue } from "@plane/types";
import { IssueStore } from "@/store/issue/issue.store";
import { ProjectIssues } from "@/store/issue/project/issue.store";
import { getProjectEpicGroupOptions, setProjectEpicGroupOptions } from "@/store/issue/helpers/epic-group-options";

const search = vi.hoisted(() => vi.fn());
vi.mock("@/lib/store-context", () => ({
  store: {},
  rootStore: { projectRoot: { project: { getProjectIdentifierById: () => "PRJ" } } },
}));
vi.mock("@/services/project/project.service", () => ({
  ProjectService: class {
    projectIssuesSearch = search;
  },
}));

const epicA = { id: "epic-a", name: "Epic A", sequence_id: 1, color: "#111111" };
const epicB = { id: "epic-b", name: "Epic B", sequence_id: 2, color: "#222222" };

const setup = () => {
  const issues = new IssueStore();
  const project = { getProjectIdentifierById: () => "PRJ", fetchProjectDetails: vi.fn() };
  const rootIssueStore = {
    issues,
    projectId: "project",
    rootStore: { router: { projectId: "project" }, projectRoot: { project } },
  };
  const store = new ProjectIssues(rootIssueStore as never, {} as never);
  store.issueService = {
    createIssue: vi.fn((_ws: string, _project: string, data: Partial<TIssue>) => Promise.resolve(data)),
    patchIssue: vi.fn(() => Promise.resolve()),
    deleteIssue: vi.fn(() => Promise.resolve()),
  } as never;
  issues.addIssue([
    { id: "epic-a", name: "Epic A", is_epic: true, type_id: "epic", project_id: "project" },
    {
      id: "task",
      name: "Task",
      is_epic: false,
      type_id: "task",
      project_id: "project",
      parent_id: "epic-a",
      parent_summary: { ...epicA, project_id: "project", project_identifier: "PRJ" },
    },
  ] as TIssue[]);
  return { issues, store };
};

beforeEach(() => {
  search.mockReset().mockResolvedValue([epicA, epicB]);
  setProjectEpicGroupOptions("project", [epicA]);
});

describe("epic groups follow epic changes", () => {
  it("reloads after an epic is created, renamed or deleted", async () => {
    const { store } = setup();

    await store.createIssue("ws", "project", { id: "epic-b", name: "Epic B", is_epic: true });
    await vi.waitFor(() => expect(getProjectEpicGroupOptions("project")).toEqual([epicA, epicB]));

    await store.updateIssue("ws", "project", "epic-a", { name: "Renamed" });
    expect(search).toHaveBeenCalledTimes(2);

    await store.removeIssue("ws", "project", "epic-a");
    expect(search).toHaveBeenCalledTimes(3);
  });

  it("reloads when a work item changes type", async () => {
    const { store } = setup();
    await store.updateIssue("ws", "project", "task", { type_id: "epic" });
    expect(search).toHaveBeenCalledTimes(1);
  });

  it("does not reload for other changes or projects that were never grouped by epic", async () => {
    const { store } = setup();
    await store.createIssue("ws", "project", { id: "task-2", name: "Task", is_epic: false });
    await store.updateIssue("ws", "project", "task", { name: "Renamed", type_id: "task" });
    await store.updateIssue("ws", "project", "epic-a", { priority: "high" });
    await store.createIssue("ws", "other-project", { id: "epic-c", name: "Epic C", is_epic: true });
    expect(search).not.toHaveBeenCalled();
  });
});

describe("moving a work item to another epic", () => {
  const move = { parent_id: "epic-b", epic_id: "epic-b" };

  it("switches the epic tag at once, using the group list for an epic that is not loaded", async () => {
    setProjectEpicGroupOptions("project", [epicA, epicB]);
    const { issues, store } = setup();

    await store.updateIssue("ws", "project", "task", move);

    expect(issues.getIssueById("task")?.parent_summary).toMatchObject({
      id: "epic-b",
      name: "Epic B",
      color: "#222222",
    });
    // only the requested fields go to the server
    expect(store.issueService.patchIssue).toHaveBeenCalledWith("ws", "project", "task", move);
  });

  it("restores the previous tag when the server refuses", async () => {
    setProjectEpicGroupOptions("project", [epicA, epicB]);
    const { issues, store } = setup();
    vi.mocked(store.issueService.patchIssue).mockRejectedValue(new Error("nope"));

    await expect(store.updateIssue("ws", "project", "task", move)).rejects.toThrow("nope");
    expect(issues.getIssueById("task")?.parent_summary?.id).toBe("epic-a");
  });
});
