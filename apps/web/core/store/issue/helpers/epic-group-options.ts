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
    .map(({ id, name, sequence_id }) => ({ id, name, sequence_id }))
    .toSorted((a, b) => a.sequence_id - b.sequence_id);
  setProjectEpicGroupOptions(projectId, options);
  return options;
};

const isKnownEpicGroupOption = (issueId: string): boolean => {
  for (const options of epicGroupOptions.values()) {
    if (options.some((option) => option.id === issueId)) return true;
  }
  return false;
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
  const isEpic = getIssueById(parentId)?.is_epic || isKnownEpicGroupOption(parentId);
  return { ...data, epic_id: isEpic ? parentId : null };
};
