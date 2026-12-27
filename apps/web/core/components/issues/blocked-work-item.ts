/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { TOAST_TYPE, setToast } from "@plane/propel/toast";
import type { IState, TIssue } from "@plane/types";

export const BLOCKED_COMPLETION_ERROR_CODE = "BLOCKED_BY_OPEN_WORK_ITEMS";
export const CIRCULAR_BLOCKER_ERROR_CODE = "CIRCULAR_BLOCKER_RELATION";

const RESOLVED_STATE_GROUPS = new Set(["completed", "cancelled"]);

type TTranslator = (key: string, options?: Record<string, unknown>) => string;

const hasErrorCode = (error: unknown, expected: string): boolean => {
  if (!error || typeof error !== "object") return false;
  const code = (error as { code?: unknown }).code;
  return Array.isArray(code) ? code.includes(expected) : code === expected;
};

/** The server refused to complete a work item because unfinished work items block it. */
export const isBlockedCompletionError = (error: unknown): boolean => hasErrorCode(error, BLOCKED_COMPLETION_ERROR_CODE);

/** The server refused a relation because it would make work items block each other in a loop. */
export const isCircularBlockerError = (error: unknown): boolean => hasErrorCode(error, CIRCULAR_BLOCKER_ERROR_CODE);

/** Shows the blocked-completion toast when the error is one. Returns whether it was handled. */
export const notifyBlockedCompletion = (error: unknown, t: TTranslator): boolean => {
  if (!isBlockedCompletionError(error)) return false;
  setToast({
    type: TOAST_TYPE.ERROR,
    title: t("issue.blocked.completion_refused.title"),
    message: t("issue.blocked.completion_refused.message"),
  });
  return true;
};

/** Shows the circular-blocker toast when the error is one. Returns whether it was handled. */
export const notifyCircularBlocker = (error: unknown, t: TTranslator): boolean => {
  if (!isCircularBlockerError(error)) return false;
  setToast({
    type: TOAST_TYPE.ERROR,
    title: t("issue.blocked.circular.title"),
    message: t("issue.blocked.circular.message"),
  });
  return true;
};

export type TOpenBlockerSummary = {
  /** Number of blockers that are neither completed nor cancelled */
  total: number;
  /** Open blockers per state name, in first-seen order. Blockers whose state is not loaded are only in `total`. */
  byState: { name: string; count: number }[];
};

/**
 * Counts the blockers of a work item that are not finished yet, grouped by state.
 * States of projects the viewer has not joined are not loaded, so the group sent with the
 * relation is used for those. A blocker whose state group is unknown is not counted.
 */
export const summarizeOpenBlockers = (
  blockerIds: string[] | undefined,
  getIssueById: (issueId: string) => Pick<TIssue, "state_id" | "state__group"> | undefined,
  getStateById: (stateId: string | null | undefined) => Pick<IState, "name" | "group"> | undefined
): TOpenBlockerSummary => {
  const counts = new Map<string, number>();
  let total = 0;
  for (const blockerId of blockerIds ?? []) {
    const blocker = getIssueById(blockerId);
    if (!blocker) continue;
    const state = getStateById(blocker.state_id);
    const stateGroup = state?.group ?? blocker.state__group;
    if (blocker.state_id && (!stateGroup || RESOLVED_STATE_GROUPS.has(stateGroup))) continue;
    total += 1;
    if (state) counts.set(state.name, (counts.get(state.name) ?? 0) + 1);
  }
  return { total, byState: [...counts].map(([name, count]) => ({ name, count })) };
};
