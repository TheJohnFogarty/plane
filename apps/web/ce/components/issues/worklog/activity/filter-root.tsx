/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

// plane imports
import type { TActivityFilters, TActivityFilterOption } from "@plane/constants";
import { ACTIVITY_FILTER_TYPE_OPTIONS, EActivityFilterType } from "@plane/constants";
// components
import { ActivityFilter } from "@/components/issues/issue-detail/issue-activity";

export type TActivityFilterRoot = {
  selectedFilters: TActivityFilters[];
  toggleFilter: (filter: TActivityFilters) => void;
  projectId: string;
  isIntakeIssue?: boolean;
};

export function ActivityFilterRoot(props: TActivityFilterRoot) {
  const { selectedFilters, toggleFilter } = props;

  // comments are always shown in their own section
  const filters: TActivityFilterOption[] = Object.entries(ACTIVITY_FILTER_TYPE_OPTIONS)
    .filter(([key]) => key !== EActivityFilterType.COMMENT)
    .map(([key, value]) => {
      const filterKey = key as TActivityFilters;
      return {
        key: filterKey,
        labelTranslationKey: value.labelTranslationKey,
        isSelected: selectedFilters.includes(filterKey),
        onClick: () => toggleFilter(filterKey),
      };
    });

  return <ActivityFilter selectedFilters={selectedFilters} filterOptions={filters} />;
}
