/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { describe, expect, it } from "vitest";
import {
  EIssueGroupByToServerOptions,
  EServerGroupByToFilterOptions,
  ISSUE_DISPLAY_FILTERS_BY_PAGE,
  ISSUE_GROUP_BY_OPTIONS,
} from "@plane/constants";
import type { IGroupByColumn, TIssue } from "@plane/types";
import { getGroupByColumns, getSubGroupIssueIds, withLoadedEpicColumns } from "@/components/issues/issue-layouts/utils";
import { ISSUE_FILTER_DEFAULT_DATA, ISSUE_GROUP_BY_KEY } from "@/store/issue/helpers/base-issues.store";
import {
  setProjectEpicGroupOptions,
  withDerivedEpicId,
  withParentSummary,
} from "@/store/issue/helpers/epic-group-options";

const parentSummary = (id: string, name: string): TIssue["parent_summary"] => ({
  id,
  name,
  color: "",
  sequence_id: 1,
  project_id: "project-1",
  project_identifier: "PRJ",
});

const getIdentifier = () => "PRJ";

describe("group by epic wiring", () => {
  it("is offered for the project work items list", () => {
    expect(ISSUE_GROUP_BY_OPTIONS.some((option) => option.key === "epic")).toBe(true);
    expect(ISSUE_DISPLAY_FILTERS_BY_PAGE.issues.layoutOptions.list.display_filters.group_by).toContain("epic");
  });

  it("groups on the server by epic_id and loads one group with the epic param", () => {
    expect(EIssueGroupByToServerOptions.epic).toBe("epic_id");
    expect(EServerGroupByToFilterOptions[EIssueGroupByToServerOptions.epic]).toBe("epic");
  });

  it("reads the group from epic_id and regroups by writing parent_id", () => {
    expect(ISSUE_GROUP_BY_KEY.epic).toBe("epic_id");
    expect(ISSUE_FILTER_DEFAULT_DATA.epic).toBe("parent_id");
  });
});

describe("epic group columns", () => {
  it("lists every project epic, then None, and prefills the parent for new work items", () => {
    setProjectEpicGroupOptions("project-1", [
      { id: "epic-1", name: "Checkout", sequence_id: 1 },
      { id: "epic-2", name: "Onboarding", sequence_id: 2 },
    ]);

    const columns = getGroupByColumns({
      groupBy: "epic",
      includeNone: true,
      isWorkspaceLevel: false,
      projectId: "project-1",
    });

    expect(columns?.map((column) => [column.id, column.name])).toEqual([
      ["epic-1", "Checkout"],
      ["epic-2", "Onboarding"],
      ["None", "None"],
    ]);
    expect(columns?.[0].payload).toEqual({ parent_id: "epic-1", epic_id: "epic-1" });
    expect(columns?.[2].payload).toEqual({});
  });

  it("only has the None group before the epics are loaded", () => {
    const columns = getGroupByColumns({
      groupBy: "epic",
      includeNone: true,
      isWorkspaceLevel: false,
      projectId: "project-without-epics",
    });
    expect(columns?.map((column) => column.id)).toEqual(["None"]);
  });
});

describe("withLoadedEpicColumns", () => {
  const columns: IGroupByColumn[] = [
    { id: "epic-1", name: "Checkout", icon: undefined, payload: {} },
    { id: "None", name: "None", icon: undefined, payload: {} },
  ];
  const issues: Record<string, Pick<TIssue, "parent_summary">> = {
    "issue-1": { parent_summary: parentSummary("epic-1", "Checkout") },
    "issue-2": { parent_summary: parentSummary("epic-9", "Not in the fetched list") },
    "issue-3": { parent_summary: null },
  };
  const getIssueById = (issueId: string) => issues[issueId];

  it("adds a group the epic list does not cover, named from its work items, before None", () => {
    const result = withLoadedEpicColumns(
      columns,
      { "epic-1": ["issue-1"], "epic-9": ["issue-2"], None: ["issue-3"] },
      getIssueById
    );
    expect(result.map((column) => [column.id, column.name])).toEqual([
      ["epic-1", "Checkout"],
      ["epic-9", "Not in the fetched list"],
      ["None", "None"],
    ]);
  });

  it("returns the same columns when every group is already known", () => {
    expect(withLoadedEpicColumns(columns, { "epic-1": ["issue-1"], None: [] }, getIssueById)).toBe(columns);
    expect(withLoadedEpicColumns(columns, undefined, getIssueById)).toBe(columns);
  });

  it("covers the swimlanes of a sub-grouped board", () => {
    const grouped = { todo: { "epic-1": ["issue-1"] }, done: { "epic-9": ["issue-2"], None: ["issue-3"] } };
    expect(getSubGroupIssueIds(grouped)).toEqual({
      "epic-1": ["issue-1"],
      "epic-9": ["issue-2"],
      None: ["issue-3"],
    });
    const result = withLoadedEpicColumns(columns, getSubGroupIssueIds(grouped), getIssueById);
    expect(result.map((column) => column.id)).toEqual(["epic-1", "epic-9", "None"]);
    expect(getSubGroupIssueIds({ todo: ["issue-1"] })).toEqual({});
    expect(getSubGroupIssueIds(undefined)).toEqual({});
  });

  it("skips empty groups it cannot name", () => {
    expect(withLoadedEpicColumns(columns, { "epic-7": [] }, getIssueById)).toBe(columns);
  });
});

describe("withDerivedEpicId", () => {
  const issues: Record<string, Pick<TIssue, "id" | "is_epic">> = {
    "epic-1": { id: "epic-1", is_epic: true },
    "task-1": { id: "task-1", is_epic: false },
  };
  const getIssueById = (issueId: string) => issues[issueId];

  it("leaves updates that do not touch the parent alone", () => {
    const data = { name: "Renamed" };
    expect(withDerivedEpicId(data, getIssueById)).toBe(data);
  });

  it("follows the parent when it is an epic", () => {
    expect(withDerivedEpicId({ parent_id: "epic-1" }, getIssueById)).toEqual({
      parent_id: "epic-1",
      epic_id: "epic-1",
    });
  });

  it("clears the epic for a non-epic parent or no parent", () => {
    expect(withDerivedEpicId({ parent_id: "task-1" }, getIssueById).epic_id).toBeNull();
    expect(withDerivedEpicId({ parent_id: null }, getIssueById).epic_id).toBeNull();
  });

  it("recognises an epic that is only known from the group list", () => {
    setProjectEpicGroupOptions("project-2", [{ id: "epic-unloaded", name: "Unloaded", sequence_id: 3 }]);
    expect(withDerivedEpicId({ parent_id: "epic-unloaded" }, getIssueById).epic_id).toBe("epic-unloaded");
  });

  it("keeps an explicit epic_id", () => {
    const data = { parent_id: "epic-5", epic_id: "epic-5" };
    expect(withDerivedEpicId(data, getIssueById)).toBe(data);
  });
});

describe("withParentSummary", () => {
  const issues: Record<string, Partial<TIssue>> = {
    "epic-1": { id: "epic-1", name: "Checkout", color: "#112233", sequence_id: 4, project_id: "project-1" },
    // expanded parents are stored without their color
    "epic-light": { id: "epic-light", name: "Light", sequence_id: 5, project_id: "project-3" },
  };
  const getIssueById = (issueId: string) => issues[issueId];

  it("leaves updates that do not touch the parent alone", () => {
    const data = { name: "Renamed" };
    expect(withParentSummary(data, getIssueById, getIdentifier)).toBe(data);
  });

  it("describes the new parent from the store", () => {
    expect(withParentSummary({ parent_id: "epic-1" }, getIssueById, getIdentifier).parent_summary).toEqual({
      id: "epic-1",
      name: "Checkout",
      color: "#112233",
      sequence_id: 4,
      project_id: "project-1",
      project_identifier: "PRJ",
    });
  });

  it("falls back to the epic group list, also for a color the store lacks", () => {
    setProjectEpicGroupOptions("project-3", [
      { id: "epic-listed", name: "Listed", sequence_id: 7, color: "#445566" },
      { id: "epic-light", name: "Light", sequence_id: 5, color: "#778899" },
    ]);
    expect(withParentSummary({ parent_id: "epic-listed" }, getIssueById, getIdentifier).parent_summary).toMatchObject({
      id: "epic-listed",
      name: "Listed",
      color: "#445566",
      project_id: "project-3",
    });
    expect(withParentSummary({ parent_id: "epic-light" }, getIssueById, getIdentifier).parent_summary?.color).toBe(
      "#778899"
    );
  });

  it("clears the summary with the parent and keeps it for an unknown parent", () => {
    expect(withParentSummary({ parent_id: null }, getIssueById, getIdentifier).parent_summary).toBeNull();
    expect(withParentSummary({ parent_id: "unknown" }, getIssueById, getIdentifier)).toEqual({ parent_id: "unknown" });
  });
});
