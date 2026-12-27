/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import type { TIssuePropertyValueErrors } from "@plane/types";

export function getWorkItemPropertyErrors(error: unknown): TIssuePropertyValueErrors {
  if (!error || typeof error !== "object" || !("errors" in error)) return {};
  const errors = error.errors;
  if (!errors || typeof errors !== "object" || Array.isArray(errors)) return {};
  const propertyErrors: TIssuePropertyValueErrors = {};
  for (const [propertyId, message] of Object.entries(errors)) {
    if (typeof message === "string") propertyErrors[propertyId] = message;
    else if (Array.isArray(message) && message.every((item) => typeof item === "string")) {
      propertyErrors[propertyId] = message.join(" ");
    }
  }
  return propertyErrors;
}
