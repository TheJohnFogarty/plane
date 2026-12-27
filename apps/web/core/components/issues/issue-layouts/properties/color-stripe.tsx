/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { observer } from "mobx-react";
import type { TIssue } from "@plane/types";
import { useWorkItemColor } from "./work-item-color";

type Props = {
  issue: Pick<TIssue, "color" | "is_epic" | "parent_id" | "parent_summary">;
};

/** The epic color along the leading edge of a work item's row. The row must be positioned. */
export const WorkItemColorStripe = observer(function WorkItemColorStripe({ issue }: Props) {
  const backgroundColor = useWorkItemColor(issue);
  if (!backgroundColor) return null;

  return (
    <span
      data-testid="work-item-color-stripe"
      className="pointer-events-none absolute inset-y-0 start-0 w-[3px]"
      style={{ backgroundColor }}
      aria-hidden="true"
    />
  );
});
