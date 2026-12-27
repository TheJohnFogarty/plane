/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { useMemo, useState } from "react";
import uniq from "lodash-es/uniq";
import { ChevronRight } from "lucide-react";
import { observer } from "mobx-react";
// plane package imports
import type { TActivityFilters } from "@plane/constants";
import { E_SORT_ORDER, EActivityFilterType, defaultActivityFilters, EUserPermissions } from "@plane/constants";
import { useLocalStorage } from "@plane/hooks";
// i18n
import { useTranslation } from "@plane/i18n";
//types
import type { TFileSignedURLResponse, TIssueComment } from "@plane/types";
// components
import { CommentCreate } from "@/components/comments/comment-create";
// hooks
import { useIssueDetail } from "@/hooks/store/use-issue-detail";
import { useProject } from "@/hooks/store/use-project";
import { useUser, useUserPermissions } from "@/hooks/store/user";
// plane web components
import { ActivityFilterRoot } from "@/plane-web/components/issues/worklog/activity/filter-root";
import { IssueActivityWorklogCreateButton } from "@/plane-web/components/issues/worklog/activity/worklog-create-button";
import { IssueActivityCommentRoot } from "./activity-comment-root";
import { useWorkItemCommentOperations } from "./helper";
import { ActivitySortRoot } from "./sort-root";

type TIssueActivity = {
  workspaceSlug: string;
  projectId: string;
  issueId: string;
  disabled?: boolean;
  isIntakeIssue?: boolean;
};

export type TActivityOperations = {
  createComment: (data: Partial<TIssueComment>) => Promise<TIssueComment>;
  updateComment: (commentId: string, data: Partial<TIssueComment>) => Promise<void>;
  removeComment: (commentId: string) => Promise<void>;
  uploadCommentAsset: (blockId: string, file: File, commentId?: string) => Promise<TFileSignedURLResponse>;
};

const COMMENT_ONLY_FILTERS: TActivityFilters[] = [EActivityFilterType.COMMENT];

export const IssueActivity = observer(function IssueActivity(props: TIssueActivity) {
  const { workspaceSlug, projectId, issueId, disabled = false, isIntakeIssue = false } = props;
  // i18n
  const { t } = useTranslation();
  // hooks
  const { setValue: setFilterValue, storedValue: selectedFilters } = useLocalStorage(
    "issue_activity_filters",
    defaultActivityFilters
  );
  const { setValue: setSortOrder, storedValue: sortOrder } = useLocalStorage("activity_sort_order", E_SORT_ORDER.ASC);
  const [isActivityOpen, setIsActivityOpen] = useState(false);
  // store hooks
  const {
    issue: { getIssueById },
  } = useIssueDetail();

  const { getProjectRoleByWorkspaceSlugAndProjectId } = useUserPermissions();
  const { getProjectById } = useProject();
  const { data: currentUser } = useUser();
  // derived values
  const issue = issueId ? getIssueById(issueId) : undefined;
  const currentUserProjectRole = getProjectRoleByWorkspaceSlugAndProjectId(workspaceSlug, projectId);
  const isAdmin = currentUserProjectRole === EUserPermissions.ADMIN;
  const isGuest = currentUserProjectRole === EUserPermissions.GUEST;
  const isAssigned = issue?.assignee_ids && currentUser?.id ? issue?.assignee_ids.includes(currentUser?.id) : false;
  const isWorklogButtonEnabled = !isIntakeIssue && !isGuest && (isAdmin || isAssigned);
  // toggle filter
  const toggleFilter = (filter: TActivityFilters) => {
    if (!selectedFilters) return;
    let _filters = [];
    if (selectedFilters.includes(filter)) {
      if (selectedFilters.length === 1) return selectedFilters; // Ensure at least one filter is applied
      _filters = selectedFilters.filter((f) => f !== filter);
    } else {
      _filters = [...selectedFilters, filter];
    }

    setFilterValue(uniq(_filters));
  };

  const toggleSortOrder = () => {
    setSortOrder(sortOrder === E_SORT_ORDER.ASC ? E_SORT_ORDER.DESC : E_SORT_ORDER.ASC);
  };

  // helper hooks
  const activityOperations = useWorkItemCommentOperations(workspaceSlug, projectId, issueId);

  const project = getProjectById(projectId);
  const renderCommentCreationBox = useMemo(
    () => (
      <CommentCreate
        workspaceSlug={workspaceSlug}
        entityId={issueId}
        activityOperations={activityOperations}
        showToolbarInitially
        projectId={projectId}
      />
    ),
    [workspaceSlug, issueId, activityOperations, projectId]
  );
  if (!project) return <></>;

  const filters = selectedFilters || defaultActivityFilters;
  const showComments = filters.includes(EActivityFilterType.COMMENT);
  const historyFilters = filters.filter((filter) => filter !== EActivityFilterType.COMMENT);

  return (
    <div className="space-y-4">
      {/* comments */}
      <div className="flex items-center justify-between">
        <div className="text-h5-medium text-primary">{t("common.comments")}</div>
        <div className="flex items-center gap-2">
          {isWorklogButtonEnabled && (
            <IssueActivityWorklogCreateButton
              workspaceSlug={workspaceSlug}
              projectId={projectId}
              issueId={issueId}
              disabled={disabled}
            />
          )}
          <ActivitySortRoot sortOrder={sortOrder || E_SORT_ORDER.ASC} toggleSort={toggleSortOrder} />
        </div>
      </div>
      <div className="space-y-3">
        {!disabled && sortOrder === E_SORT_ORDER.DESC && renderCommentCreationBox}
        {showComments && (
          <IssueActivityCommentRoot
            projectId={projectId}
            workspaceSlug={workspaceSlug}
            isIntakeIssue={isIntakeIssue}
            issueId={issueId}
            selectedFilters={COMMENT_ONLY_FILTERS}
            commentsOnly
            activityOperations={activityOperations}
            showAccessSpecifier={!!project.anchor}
            disabled={disabled}
            sortOrder={sortOrder || E_SORT_ORDER.ASC}
          />
        )}
        {!disabled && sortOrder !== E_SORT_ORDER.DESC && renderCommentCreationBox}
      </div>

      {/* activity history, collapsed by default */}
      <div className="flex items-center justify-between">
        <button
          type="button"
          aria-expanded={isActivityOpen}
          onClick={() => setIsActivityOpen((prev) => !prev)}
          className="flex items-center gap-1.5 text-h5-medium text-primary"
        >
          <ChevronRight
            className={`size-4 shrink-0 text-tertiary transition-transform ${isActivityOpen ? "rotate-90" : ""}`}
          />
          {t("common.activity")}
        </button>
        {isActivityOpen && (
          <ActivityFilterRoot
            selectedFilters={filters}
            toggleFilter={toggleFilter}
            isIntakeIssue={isIntakeIssue}
            projectId={projectId}
          />
        )}
      </div>
      {isActivityOpen && (
        <IssueActivityCommentRoot
          projectId={projectId}
          workspaceSlug={workspaceSlug}
          isIntakeIssue={isIntakeIssue}
          issueId={issueId}
          selectedFilters={historyFilters}
          activityOperations={activityOperations}
          showAccessSpecifier={!!project.anchor}
          disabled={disabled}
          sortOrder={sortOrder || E_SORT_ORDER.ASC}
        />
      )}
    </div>
  );
});
