/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { observer } from "mobx-react";
import type { TIssue } from "@plane/types";
import { cn } from "@plane/utils";
import { useIssueById } from "@/hooks/store/use-issues";
import { getParentColor } from "./work-item-color";

type Props = {
  issue: Pick<TIssue, "parent_id" | "parent_summary">;
  className?: string;
};

/** Color and name of a work item's parent, shared by every work item layout. */
export const IssueParentBadge = observer(function IssueParentBadge(props: Props) {
  const { issue, className } = props;
  const storedParent = useIssueById(issue.parent_id);
  // A parent may be excluded from this layout's filters or pagination.
  const summary = issue.parent_summary?.id === issue.parent_id ? issue.parent_summary : undefined;
  const name = storedParent?.name ?? summary?.name;
  if (!issue.parent_id || !name) return null;

  const color = getParentColor(issue, storedParent);

  return (
    <div
      title={name}
      className={cn(
        "flex w-fit max-w-full min-w-0 items-center gap-1.5 rounded-sm border border-subtle px-1.5 py-0.5 text-11 text-primary",
        className
      )}
      style={color ? { borderColor: color, backgroundColor: `${color}18` } : undefined}
    >
      <span className="size-2.5 shrink-0 rounded-xs bg-layer-3" style={{ backgroundColor: color }} aria-hidden="true" />
      <span className="truncate">{name}</span>
    </div>
  );
});
