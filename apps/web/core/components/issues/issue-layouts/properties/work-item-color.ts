/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import type { TIssue } from "@plane/types";
import { useIssueById } from "@/hooks/store/use-issues";

type TWorkItemWithParent = Pick<TIssue, "parent_id" | "parent_summary">;

/** The saved color when it is a usable hex value, else undefined. */
const getValidColor = (color: string | null | undefined): string | undefined =>
  color && /^#[0-9a-f]{6}$/i.test(color) ? color : undefined;

export const getParentColor = (issue: TWorkItemWithParent, storedParent: TIssue | undefined): string | undefined => {
  const summary = issue.parent_summary?.id === issue.parent_id ? issue.parent_summary : undefined;
  // Expanded parent records are lightweight and may omit color. An empty string,
  // however, is an explicit color removal and must override the server summary.
  return getValidColor(storedParent?.color ?? summary?.color);
};

/**
 * Only epics own a color. Every other work item strictly inherits its parent epic's,
 * read live so recoloring an epic or moving a work item is reflected immediately.
 */
export const useWorkItemColor = (
  issue: (TWorkItemWithParent & Pick<TIssue, "color" | "is_epic">) | undefined
): string | undefined => {
  const storedParent = useIssueById(issue?.parent_id);
  if (!issue) return undefined;
  return issue.is_epic ? getValidColor(issue.color) : getParentColor(issue, storedParent);
};
