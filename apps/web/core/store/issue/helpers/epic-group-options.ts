/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { observable, runInAction } from "mobx";
import type { TIssue } from "@plane/types";
import { ProjectService } from "@/services/project/project.service";

export type TEpicGroupOption = {
  id: string;
  name: string;
  sequence_id: number;
  color?: string;
};

/**
 * Epics per project, used as the group headers when a layout is grouped by epic.
 * Kept outside the issue maps so empty epics can still be listed as groups.
 */
const epicGroupOptions = observable.map<string, TEpicGroupOption[]>({}, { deep: false });
const projectService = new ProjectService();

export const getProjectEpicGroupOptions = (projectId: string | undefined | null): TEpicGroupOption[] | undefined =>
  projectId ? epicGroupOptions.get(projectId) : undefined;

export const setProjectEpicGroupOptions = (projectId: string, options: TEpicGroupOption[]) => {
  runInAction(() => {
    epicGroupOptions.set(projectId, options);
  });
};

export const fetchProjectEpicGroupOptions = async (workspaceSlug: string, projectId: string) => {
  const epics = await projectService.projectIssuesSearch(workspaceSlug, projectId, {
    search: "",
    workspace_search: false,
    epic: true,
  });
  const options = epics
    .map(({ id, name, sequence_id, color }) => ({ id, name, sequence_id, color }))
    .toSorted((a, b) => a.sequence_id - b.sequence_id);
  setProjectEpicGroupOptions(projectId, options);
  return options;
};

/** Reloads a project's epic groups after one of its epics changed, if they were loaded before. */
export const refreshProjectEpicGroupOptions = (workspaceSlug: string, projectId: string) => {
  if (!epicGroupOptions.has(projectId)) return;
  fetchProjectEpicGroupOptions(workspaceSlug, projectId).catch(() => {
    // the groups already loaded stay in place
  });
};

const findEpicGroupOption = (issueId: string): (TEpicGroupOption & { project_id: string }) | undefined => {
  for (const [project_id, options] of epicGroupOptions) {
    const option = options.find(({ id }) => id === issueId);
    if (option) return { ...option, project_id };
  }
  return undefined;
};

type TEpicLookup = (issueId: string) => Pick<TIssue, "id" | "is_epic"> | undefined;

/**
 * `epic_id` is derived by the server from `parent_id`. When a local update changes the
 * parent, derive it the same way so the work item moves between epic groups immediately.
 */
export const withDerivedEpicId = (data: Partial<TIssue>, getIssueById: TEpicLookup): Partial<TIssue> => {
  if (!("parent_id" in data) || "epic_id" in data) return data;
  const parentId = data.parent_id;
  if (!parentId) return { ...data, epic_id: null };
  const isEpic = getIssueById(parentId)?.is_epic || !!findEpicGroupOption(parentId);
  return { ...data, epic_id: isEpic ? parentId : null };
};

type TParentLookup = (
  issueId: string
) => Partial<Pick<TIssue, "name" | "color" | "sequence_id" | "project_id">> | undefined;

/**
 * `parent_summary` is sent by the server with each work item. When a local update changes the
 * parent, rebuild it from what is loaded so the epic tag and color follow immediately.
 */
export const withParentSummary = (
  data: Partial<TIssue>,
  getIssueById: TParentLookup,
  getProjectIdentifierById: (projectId: string) => string | undefined
): Partial<TIssue> => {
  if (!("parent_id" in data) || "parent_summary" in data) return data;
  const parentId = data.parent_id;
  if (!parentId) return { ...data, parent_summary: null };
  const parent = getIssueById(parentId);
  const option = findEpicGroupOption(parentId);
  const name = parent?.name ?? option?.name;
  const projectId = parent?.project_id ?? option?.project_id;
  if (!name || !projectId) return data;
  return {
    ...data,
    parent_summary: {
      id: parentId,
      name,
      color: parent?.color ?? option?.color ?? "",
      sequence_id: parent?.sequence_id ?? option?.sequence_id ?? 0,
      project_id: projectId,
      project_identifier: getProjectIdentifierById(projectId) ?? "",
    },
  };
};
