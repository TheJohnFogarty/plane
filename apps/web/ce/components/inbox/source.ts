/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { EInboxIssueSource } from "@plane/types";

export function isIntakeFormSource(source?: EInboxIssueSource) {
  return source === EInboxIssueSource.FORM || source === EInboxIssueSource.FORMS;
}
