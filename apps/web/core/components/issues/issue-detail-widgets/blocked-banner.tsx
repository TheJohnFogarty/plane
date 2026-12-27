/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { observer } from "mobx-react";
import { AlertTriangle } from "lucide-react";
// plane imports
import { useTranslation } from "@plane/i18n";
import type { TIssueServiceType } from "@plane/types";
// hooks
import { useIssueDetail } from "@/hooks/store/use-issue-detail";
import { useProjectState } from "@/hooks/store/use-project-state";
// local imports
import { summarizeOpenBlockers } from "../blocked-work-item";

type Props = {
  issueId: string;
  issueServiceType: TIssueServiceType;
};

export const IssueBlockedBanner = observer(function IssueBlockedBanner(props: Props) {
  const { issueId, issueServiceType } = props;
  // hooks
  const { t } = useTranslation();
  const {
    issue: { getIssueById },
    relation: { getRelationByIssueIdRelationType },
  } = useIssueDetail(issueServiceType);
  const { getStateById } = useProjectState();
  // derived values
  const { total, byState } = summarizeOpenBlockers(
    getRelationByIssueIdRelationType(issueId, "blocked_by"),
    getIssueById,
    getStateById
  );

  if (total === 0) return null;

  const isSingleState = byState.length === 1 && byState[0].count === total;
  const message = isSingleState
    ? t("issue.blocked.banner.single_state", { count: total, state: byState[0].name })
    : t("issue.blocked.banner.mixed", { count: total });
  const breakdown = isSingleState ? "" : byState.map(({ name, count }) => `${count} ${name}`).join(", ");

  return (
    <div role="alert" className="flex items-center gap-2 text-16 font-medium text-[var(--red-600)]">
      <AlertTriangle className="size-4 flex-shrink-0" aria-hidden />
      <span>
        {message}
        {breakdown && ` (${breakdown})`}
      </span>
    </div>
  );
});
