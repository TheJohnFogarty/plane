/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { useEffect } from "react";
import { useParams } from "next/navigation";
import { fetchProjectEpicGroupOptions } from "@/store/issue/helpers/epic-group-options";

/**
 * Loads the project's epics when a layout is grouped by epic, so every epic
 * (including ones with no matching work items) can be shown as a group.
 */
export const useEpicGroupOptions = (...groupings: (string | null | undefined)[]) => {
  const { workspaceSlug, projectId } = useParams();
  const isGroupedByEpic = groupings.includes("epic");

  useEffect(() => {
    if (!isGroupedByEpic || !workspaceSlug || !projectId) return;
    fetchProjectEpicGroupOptions(workspaceSlug.toString(), projectId.toString()).catch(() => {
      // list groups still render from the parent summary on loaded work items
    });
  }, [isGroupedByEpic, workspaceSlug, projectId]);
};
