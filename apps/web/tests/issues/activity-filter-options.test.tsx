/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { render } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import type { TActivityFilterOption } from "@plane/constants";
import { EActivityFilterType } from "@plane/constants";
import { ActivityFilterRoot } from "@/plane-web/components/issues/worklog/activity/filter-root";

const captured = vi.hoisted(() => ({ options: [] as TActivityFilterOption[] }));
vi.mock("@/components/issues/issue-detail/issue-activity", () => ({
  ActivityFilter: (props: { filterOptions: TActivityFilterOption[] }) => {
    captured.options = props.filterOptions;
    return null;
  },
}));

it("does not offer comments as an activity filter", () => {
  render(<ActivityFilterRoot projectId="project" selectedFilters={[]} toggleFilter={vi.fn()} />);
  expect(captured.options.map(({ key }) => key)).toEqual([
    EActivityFilterType.ACTIVITY,
    EActivityFilterType.STATE,
    EActivityFilterType.ASSIGNEE,
  ]);
});
