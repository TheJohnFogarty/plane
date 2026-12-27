/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { useLayoutEffect, useCallback, useMemo, useRef, useState } from "react";
import { debounce } from "lodash-es";
import { observer } from "mobx-react";
import { Minimize2 } from "lucide-react";
// plane types
import type { TSticky } from "@plane/types";
// plane utils
import { cn } from "@plane/utils";
// hooks
import { useSticky } from "@/hooks/use-stickies";
// components
import { STICKY_COLORS_LIST } from "../../editor/sticky-editor/color-palette";
import { StickyDeleteModal } from "../delete-modal";
import { StickyInput } from "./inputs";
import { getRandomStickyColor, useStickyOperations } from "./use-operations";
import { useTranslation } from "@plane/i18n";

type TProps = {
  onClose?: () => void;
  workspaceSlug: string;
  className?: string;
  stickyId: string | undefined;
  showToolbar?: boolean;
  handleLayout?: () => void;
};
export const StickyNote = observer(function StickyNote(props: TProps) {
  const { t } = useTranslation();
  const { onClose, workspaceSlug, className = "", stickyId, showToolbar, handleLayout } = props;
  // navigation
  // const pathName = usePathname();
  // states
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  // store hooks
  const { stickies } = useSticky();
  // sticky operations
  const { stickyOperations } = useStickyOperations({ workspaceSlug });
  // derived values
  const [fallbackStickyColor] = useState(getRandomStickyColor);
  const stickyData: Partial<TSticky> = stickyId ? stickies[stickyId] : { background_color: fallbackStickyColor };
  const stickyDataRef = useRef(stickyData);

  useLayoutEffect(() => {
    stickyDataRef.current = stickyData;
  });
  // const isStickiesPage = pathName?.includes("stickies");
  const backgroundColor =
    STICKY_COLORS_LIST.find((c) => c.key === stickyData?.background_color)?.backgroundColor ||
    STICKY_COLORS_LIST[0].backgroundColor;

  const handleChange = useCallback(
    async (payload: Partial<TSticky>) => {
      if (stickyId) {
        await stickyOperations.update(stickyId, payload);
      } else {
        await stickyOperations.create({
          ...stickyDataRef.current,
          ...payload,
        });
      }
    },
    [stickyId, stickyOperations]
  );

  const debouncedFormSave = useMemo(
    () =>
      debounce(async (payload: Partial<TSticky>) => {
        await handleChange(payload);
      }, 500),
    [handleChange]
  );

  const handleDelete = async () => {
    if (!stickyId) return;
    onClose?.();
    stickyOperations.remove(stickyId);
  };

  return (
    <>
      <StickyDeleteModal
        isOpen={isDeleteModalOpen}
        handleSubmit={handleDelete}
        handleClose={() => setIsDeleteModalOpen(false)}
      />
      <div
        className={cn("group/sticky flex h-fit w-full flex-col overflow-y-scroll rounded-sm", className)}
        style={{
          backgroundColor,
        }}
      >
        {/* {isStickiesPage && <StickyItemDragHandle isDragging={false} />}{" "} */}
        {onClose && (
          <button
            aria-label={t("close")}
            type="button"
            className="flex flex-shrink-0 justify-end p-2.5"
            onClick={onClose}
          >
            <Minimize2 className="size-4" />
          </button>
        )}
        {/* inputs */}
        <div className="-mt-2">
          <StickyInput
            stickyData={stickyData}
            workspaceSlug={workspaceSlug}
            handleUpdate={(payload) => {
              handleLayout?.();
              debouncedFormSave(payload);
            }}
            stickyId={stickyId}
            handleDelete={() => setIsDeleteModalOpen(true)}
            handleChange={handleChange}
            showToolbar={showToolbar}
          />
        </div>
      </div>
    </>
  );
});
