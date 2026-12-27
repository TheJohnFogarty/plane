/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { useLayoutEffect, useState, useEffect, useCallback, useRef } from "react";
import { observer } from "mobx-react";
import { useTranslation } from "@plane/i18n";
import type { TNameDescriptionLoader } from "@plane/types";
// components
import { TextArea } from "@plane/ui";
// types
import { cn } from "@plane/utils";
import useDebounce from "@/hooks/use-debounce";
import type { TIssueOperations } from "./issue-detail";
// hooks

export type IssueTitleInputProps = {
  disabled?: boolean;
  value: string | undefined | null;
  workspaceSlug: string;
  isSubmitting: TNameDescriptionLoader;
  setIsSubmitting: (value: TNameDescriptionLoader) => void;
  issueOperations: TIssueOperations;
  projectId: string;
  issueId: string;
  className?: string;
  containerClassName?: string;
};

export const IssueTitleInput = observer(function IssueTitleInput(props: IssueTitleInputProps) {
  const {
    disabled,
    value,
    workspaceSlug,
    isSubmitting,
    setIsSubmitting,
    issueId,
    issueOperations,
    projectId,
    className,
    containerClassName,
  } = props;
  const { t } = useTranslation();
  // states
  const [title, setTitle] = useState(value || "");
  const [isLengthVisible, setIsLengthVisible] = useState(false);
  // ref to track if there are unsaved changes
  const hasUnsavedChanges = useRef(false);
  // ref to store current title value for cleanup function
  const currentTitleRef = useRef(title);
  const persistTitleRef = useRef({
    issueId,
    issueOperations,
    projectId,
    setIsSubmitting,
    title,
    value,
    workspaceSlug,
  });
  useLayoutEffect(() => {
    persistTitleRef.current = {
      issueId,
      issueOperations,
      projectId,
      setIsSubmitting,
      title,
      value,
      workspaceSlug,
    };
  }, [issueId, issueOperations, projectId, setIsSubmitting, title, value, workspaceSlug]);
  // hooks
  const debouncedValue = useDebounce(title, 1500);

  useEffect(() => {
    if (value) {
      setTitle(value);
      currentTitleRef.current = value;
      // Reset unsaved changes flag when value is set from props
      hasUnsavedChanges.current = false;
    }
  }, [value]);

  useEffect(() => {
    const textarea = document.querySelector("#title-input");
    const persist = persistTitleRef.current;
    if (debouncedValue && debouncedValue !== persist.value) {
      if (debouncedValue.trim().length > 0) {
        persist.issueOperations
          .update(persist.workspaceSlug, persist.projectId, persist.issueId, { name: debouncedValue })
          .finally(() => {
            persist.setIsSubmitting("saved");
            hasUnsavedChanges.current = false;
            if (textarea && !textarea.matches(":focus")) {
              const trimmedTitle = debouncedValue.trim();
              if (trimmedTitle !== persist.title) setTitle(trimmedTitle);
            }
          });
      } else {
        setTitle(persist.value || "");
        persist.setIsSubmitting("saved");
        hasUnsavedChanges.current = false;
      }
    }
  }, [debouncedValue]);

  // Save on unmount if there are unsaved changes
  useEffect(
    () => () => {
      if (hasUnsavedChanges.current && currentTitleRef.current.trim().length > 0) {
        const persist = persistTitleRef.current;
        persist.issueOperations
          .update(persist.workspaceSlug, persist.projectId, persist.issueId, { name: currentTitleRef.current.trim() })
          .catch((error) => {
            console.error("Failed to save title on unmount:", error);
          })
          .finally(() => {
            persist.setIsSubmitting("saved");
            hasUnsavedChanges.current = false;
          });
      }
    },
    []
  );

  const handleTitleChange = useCallback(
    (e: React.ChangeEvent<HTMLTextAreaElement>) => {
      setIsSubmitting("submitting");
      const titleFromEvent = e.target.value;
      setTitle(titleFromEvent);
      currentTitleRef.current = titleFromEvent;
      hasUnsavedChanges.current = true;
    },
    [setIsSubmitting]
  );

  if (disabled) return <div className="text-20 font-medium whitespace-pre-line">{title}</div>;

  return (
    <div className="flex flex-col gap-1.5">
      <div className={cn("relative", containerClassName)}>
        <TextArea
          id="title-input"
          className={cn(
            "block w-full resize-none overflow-hidden rounded-sm border-none bg-transparent px-3 py-0 text-20 font-medium ring-0 outline-none",
            {
              "mx-2.5 ring-1 ring-danger-strong": title?.length === 0,
            },
            className
          )}
          disabled={disabled}
          value={title}
          onChange={handleTitleChange}
          maxLength={255}
          placeholder={t("issue.title.label")}
          onFocus={() => setIsLengthVisible(true)}
          onBlur={() => {
            setIsLengthVisible(false);
            const trimmedTitle = title.trim();
            if (trimmedTitle !== title && isSubmitting !== "submitting") {
              if (trimmedTitle.length > 0) {
                setTitle(trimmedTitle);
                setIsSubmitting("submitting");
                hasUnsavedChanges.current = true;
              } else {
                setTitle(value || "");
                setIsSubmitting("saved");
                hasUnsavedChanges.current = false;
              }
            }
          }}
        />
        <div
          className={cn(
            "pointer-events-none absolute right-1 bottom-1 z-[2] rounded-sm bg-surface-1 p-0.5 text-11 text-secondary opacity-0 transition-opacity",
            {
              "opacity-100": isLengthVisible,
            }
          )}
        >
          <span className={`${title.length === 0 || title.length > 255 ? "text-danger-primary" : ""}`}>
            {title.length}
          </span>
          /255
        </div>
      </div>
      {title?.length === 0 && (
        <span className="text-13 font-medium text-danger-primary">{t("form.title.required")}</span>
      )}
    </div>
  );
});
