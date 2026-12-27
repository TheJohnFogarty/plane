/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { useState } from "react";
import type { MouseEvent } from "react";
import { observer } from "mobx-react";
import Link from "next/link";
import { AlertCircle } from "lucide-react";
import { CloseIcon } from "@plane/propel/icons";
// ui
import { Tooltip } from "@plane/propel/tooltip";
import {
  convertBytesToSize,
  getFileExtension,
  getFileName,
  getFileURL,
  isPreviewableImage,
  renderFormattedDate,
  truncateText,
} from "@plane/utils";
// components
import { AttachmentPreviewModal } from "@/components/issues/attachment/attachment-preview-modal";
import { AttachmentThumbnail } from "@/components/issues/attachment/attachment-thumbnail";
import { IssueAttachmentDeleteModal } from "@/components/issues/attachment/delete-attachment-modal";
// helpers
// hooks
import { useIssueDetail } from "@/hooks/store/use-issue-detail";
import { useMember } from "@/hooks/store/use-member";
import { usePlatformOS } from "@/hooks/use-platform-os";
// types
import type { TAttachmentHelpers } from "../issue-detail-widgets/attachments/helper";
import { useTranslation } from "@plane/i18n";

type TAttachmentOperationsRemoveModal = Exclude<TAttachmentHelpers, "create">;

type TIssueAttachmentsDetail = {
  attachmentId: string;
  attachmentHelpers: TAttachmentOperationsRemoveModal;
  disabled?: boolean;
};

export const IssueAttachmentsDetail = observer(function IssueAttachmentsDetail(props: TIssueAttachmentsDetail) {
  const { t } = useTranslation();
  // props
  const { attachmentId, attachmentHelpers, disabled } = props;
  // store hooks
  const { getUserDetails } = useMember();
  const {
    attachment: { getAttachmentById },
  } = useIssueDetail();
  // state
  const [isDeleteIssueAttachmentModalOpen, setIsDeleteIssueAttachmentModalOpen] = useState(false);
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  // derived values
  const attachment = attachmentId ? getAttachmentById(attachmentId) : undefined;
  const fullFileName = attachment?.attributes.name ?? "";
  const fileName = getFileName(fullFileName);
  const fileExtension = getFileExtension(fullFileName);
  const displayName = `${fileName}.${fileExtension}`;
  const fileURL = getFileURL(attachment?.asset_url ?? "");
  const canPreview = isPreviewableImage(fullFileName);
  // hooks
  const { isMobile } = usePlatformOS();

  if (!attachment) return <></>;

  const handlePreviewClick = (e: MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsPreviewOpen(true);
  };

  const attachmentContent = (
    <div className="flex items-center gap-3">
      <AttachmentThumbnail fileURL={fileURL ?? ""} fileExtension={fileExtension} size={28} canPreview={canPreview} />
      <div className="flex flex-col gap-1">
        <div className="flex items-center gap-2">
          <Tooltip tooltipContent={fileName} isMobile={isMobile}>
            <span className="text-13">{truncateText(`${fileName}`, 10)}</span>
          </Tooltip>
          <Tooltip
            isMobile={isMobile}
            tooltipContent={`${
              getUserDetails(attachment.updated_by)?.display_name ?? ""
            } uploaded on ${renderFormattedDate(attachment.updated_at)}`}
          >
            <span>
              <AlertCircle className="h-3 w-3" />
            </span>
          </Tooltip>
        </div>

        <div className="flex items-center gap-3 text-11 text-secondary">
          <span>{fileExtension.toUpperCase()}</span>
          <span>{convertBytesToSize(attachment.attributes.size)}</span>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {isDeleteIssueAttachmentModalOpen && (
        <IssueAttachmentDeleteModal
          isOpen={isDeleteIssueAttachmentModalOpen}
          onClose={() => setIsDeleteIssueAttachmentModalOpen(false)}
          attachmentOperations={attachmentHelpers.operations}
          attachmentId={attachmentId}
        />
      )}
      {canPreview && (
        <AttachmentPreviewModal
          isOpen={isPreviewOpen}
          onClose={() => setIsPreviewOpen(false)}
          fileName={displayName}
          fileURL={fileURL ?? ""}
        />
      )}
      <div className="flex h-[60px] items-center justify-between gap-1 rounded-md border-[2px] border-subtle bg-surface-1 px-4 py-2 text-13">
        {canPreview ? (
          <button type="button" onClick={handlePreviewClick} className="text-left">
            {attachmentContent}
          </button>
        ) : (
          <Link href={fileURL ?? ""} target="_blank" rel="noopener noreferrer">
            {attachmentContent}
          </Link>
        )}

        {!disabled && (
          <button
            aria-label={t("attachment.delete")}
            type="button"
            onClick={() => setIsDeleteIssueAttachmentModalOpen(true)}
          >
            <CloseIcon className="h-4 w-4 text-secondary hover:text-primary" />
          </button>
        )}
      </div>
    </>
  );
});
