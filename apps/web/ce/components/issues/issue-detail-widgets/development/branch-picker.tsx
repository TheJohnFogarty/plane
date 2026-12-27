/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { useMemo } from "react";
import type { TIssueGithubRemoteBranch } from "@plane/types";
import { CustomSearchSelect } from "@plane/ui";

type Props = {
  id: string;
  label: string;
  labelClassName?: string;
  value: string;
  branches?: TIssueGithubRemoteBranch[];
  onChange: (value: string) => void;
  truncated?: boolean;
  placeholder?: string;
};

const DEFAULT_LABEL_CLASS = "text-sm mb-1 block text-secondary";
const EMPTY_REMOTE_BRANCHES: TIssueGithubRemoteBranch[] = [];

const TRUNCATED_FOOTER = (
  <p className="px-2 py-1 text-center text-10 text-secondary">Showing the first 2000 branches.</p>
);

function BranchOptionName(props: { name: string }) {
  return <span className="truncate [content-visibility:auto]">{props.name}</span>;
}

export function ConnectCodeBranchPicker(props: Props) {
  const {
    id,
    label,
    labelClassName = DEFAULT_LABEL_CLASS,
    value,
    branches = EMPTY_REMOTE_BRANCHES,
    onChange,
    truncated = false,
    placeholder = "Select a branch",
  } = props;

  const options = useMemo(
    () =>
      branches.map((branch) => ({
        value: branch.name,
        query: branch.name,
        content: <BranchOptionName name={branch.name} />,
      })),
    [branches]
  );

  const labelId = `${id}-label`;

  return (
    <div className="min-w-0" role="group" aria-labelledby={labelId}>
      <div id={labelId} className={labelClassName}>
        {label}
      </div>
      <CustomSearchSelect
        id={id}
        value={value}
        options={options}
        onChange={(branchName: string) => {
          if (branchName) onChange(branchName);
        }}
        input
        className="w-full"
        buttonClassName="w-full border-subtle bg-surface-1 text-sm"
        optionsClassName="w-80"
        maxHeight="lg"
        searchPlaceholder="Search branches"
        noResultsMessage="No matching branches"
        label={
          value ? <span className="truncate">{value}</span> : <span className="text-placeholder">{placeholder}</span>
        }
        footerOption={truncated ? TRUNCATED_FOOTER : null}
      />
    </div>
  );
}
