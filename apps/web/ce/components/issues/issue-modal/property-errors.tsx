/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { useEffect, useRef } from "react";
import type { RefObject } from "react";
import { observer } from "mobx-react";
import { useFormContext } from "react-hook-form";
import { useTranslation } from "@plane/i18n";
import type { TIssue } from "@plane/types";
import { useIssueModal } from "@/hooks/context/use-issue-modal";
import { useIssueType } from "@/hooks/store/use-issue-type";

function focusProperty(form: HTMLFormElement | null, propertyId: string) {
  const field = Array.from(form?.querySelectorAll<HTMLElement>("[data-property-id]") ?? []).find(
    (element) => element.dataset.propertyId === propertyId
  );
  if (!field) return;
  const control = field.querySelector<HTMLElement>(
    "input:not(:disabled), textarea:not(:disabled), button:not(:disabled)"
  );
  (control ?? field).focus({ preventScroll: true });
  field.scrollIntoView({ block: "nearest" });
}

/** Keep validation feedback visible beside Save, even when the fields are scrolled out of view. */
export const WorkItemModalPropertyErrors = observer(function WorkItemModalPropertyErrors({
  formRef,
  validationAttempt,
}: {
  formRef: RefObject<HTMLFormElement>;
  validationAttempt: number;
}) {
  const { t } = useTranslation();
  const { watch } = useFormContext<TIssue>();
  const { issuePropertyValueErrors } = useIssueModal();
  const issueTypeStore = useIssueType();
  const lastFocusedAttempt = useRef(0);
  const projectId = watch("project_id");
  const typeId = watch("type_id");
  const effectiveTypeId = issueTypeStore.isTypeInProject(projectId, typeId)
    ? typeId
    : issueTypeStore.getDefaultIssueTypeId(projectId);
  const properties = issueTypeStore.getActivePropertiesForType(projectId, effectiveTypeId);
  const errors = properties.filter((property) => issuePropertyValueErrors[property.id]);

  useEffect(() => {
    // Editing a field clears its error; only a failed save should move focus.
    if (lastFocusedAttempt.current === validationAttempt) return;
    lastFocusedAttempt.current = validationAttempt;
    if (errors[0]) focusProperty(formRef.current, errors[0].id);
  }, [errors, formRef, validationAttempt]);

  if (!errors.length) return null;

  return (
    <div role="alert" className="mb-3 rounded-md border border-danger-subtle bg-danger-subtle p-3 text-danger-primary">
      <p className="text-caption-sm-medium">{t("error")}</p>
      <ul className="mt-1 max-h-28 list-inside list-disc overflow-y-auto text-caption-sm-regular">
        {errors.map((property) => {
          const message = issuePropertyValueErrors[property.id];
          if (!message) return null;
          return (
            <li key={property.id}>
              <button
                type="button"
                className="text-left underline underline-offset-2"
                onClick={() => focusProperty(formRef.current, property.id)}
              >
                {message.startsWith(`${property.name} `) ? message : `${property.name}: ${message}`}
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
});
