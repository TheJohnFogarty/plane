/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { ExternalLink, GitBranch, GitBranchPlus, GitPullRequest } from "lucide-react";
import { getButtonStyling } from "@plane/propel/button";
import type { TIssueServiceType, TWorkItemWidgets } from "@plane/types";
import { cn } from "@plane/utils";
import { IssueDetailWidgetButton } from "@/components/issues/issue-detail-widgets/widget-button";
import { useIssueGithubDevelopment } from "@/plane-web/hooks/use-issue-github-development";
import { connectCodeModalStore } from "@/plane-web/store/connect-code-modal.store";

export type TWorkItemAdditionalWidgetActionButtonsProps = {
  disabled: boolean;
  hideWidgets: TWorkItemWidgets[];
  issueServiceType: TIssueServiceType;
  projectId: string;
  workItemId: string;
  workspaceSlug: string;
};

export function WorkItemAdditionalWidgetActionButtons(props: TWorkItemAdditionalWidgetActionButtonsProps) {
  const { disabled, hideWidgets, projectId, workItemId, workspaceSlug } = props;
  const isHidden = hideWidgets?.includes("development");
  const { data } = useIssueGithubDevelopment(workspaceSlug, projectId, workItemId, !isHidden);

  if (isHidden) return null;

  const branches = (data?.branches ?? []).filter((branch) => branch.url);
  const pullRequests = (data?.pull_requests ?? []).filter((pr) => pr.html_url);
  const linkClassName = cn(
    getButtonStyling("secondary", "lg"),
    "focus-visible:ring-2 focus-visible:ring-accent-strong"
  );

  if (pullRequests.length > 0) {
    return (
      <>
        {pullRequests.map((pr) => (
          <a
            key={pr.id}
            href={pr.html_url}
            target="_blank"
            rel="noopener noreferrer"
            title={
              pr.repository_detail
                ? `${pr.repository_detail.owner}/${pr.repository_detail.name} #${pr.number}: ${pr.title}`
                : `#${pr.number}: ${pr.title}`
            }
            className={linkClassName}
          >
            <GitPullRequest className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span className="text-body-xs-medium">
              {pullRequests.length === 1 ? "Open PR" : `Open PR #${pr.number}`}
            </span>
            <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
          </a>
        ))}
      </>
    );
  }

  if (branches.length > 0) {
    return (
      <>
        {branches.map((branch) => (
          <a
            key={branch.id}
            href={branch.url}
            target="_blank"
            rel="noopener noreferrer"
            title={
              branch.repository_detail
                ? `${branch.repository_detail.owner}/${branch.repository_detail.name}: ${branch.name}`
                : branch.name
            }
            className={linkClassName}
          >
            <GitBranch className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span className="max-w-48 truncate text-body-xs-medium">
              {branches.length === 1 ? "Open branch" : `Open branch: ${branch.name}`}
            </span>
            <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
          </a>
        ))}
      </>
    );
  }

  return (
    <IssueDetailWidgetButton
      title="Connect code"
      icon={<GitBranchPlus className="h-3.5 w-3.5 flex-shrink-0" strokeWidth={2} />}
      disabled={disabled}
      onClick={() => connectCodeModalStore.open(workItemId, "create_branch")}
    />
  );
}
