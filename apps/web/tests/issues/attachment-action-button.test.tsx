import type { ReactNode } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { EIssueServiceType } from "@plane/types";
import { IssueAttachmentActionButton } from "@/components/issues/issue-detail-widgets/attachments/quick-action-button";

vi.mock("@plane/i18n", () => ({ useTranslation: () => ({ t: (key: string) => key }) }));
vi.mock("@/hooks/use-file-size", () => ({ useFileSize: () => ({ maxFileSize: 5 * 1024 * 1024 }) }));
vi.mock("@/hooks/store/use-issue-detail", () => ({
  useIssueDetail: () => ({
    setLastWidgetAction: vi.fn(),
    fetchActivities: vi.fn(),
    attachment: {
      createAttachment: vi.fn(),
      removeAttachment: vi.fn(),
      getAttachmentsUploadStatusByIssueId: () => undefined,
    },
  }),
}));

const buttonProps = {
  workspaceSlug: "acme",
  projectId: "project-1",
  issueId: "issue-1",
  issueServiceType: EIssueServiceType.ISSUES,
};

const renderButton = (customButton?: ReactNode) => {
  const parentClick = vi.fn();
  render(
    // Stands in for the collapsible header that must not receive the click.
    // oxlint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions
    <div onClick={parentClick}>
      <IssueAttachmentActionButton {...buttonProps} customButton={customButton} />
    </div>
  );
  const input = document.querySelector('input[type="file"]');
  if (!(input instanceof HTMLInputElement)) throw new Error("file input missing");
  return { parentClick, inputClick: vi.spyOn(input, "click") };
};

describe("IssueAttachmentActionButton", () => {
  it("opens the file input from the plus control without notifying the parent", () => {
    const { parentClick, inputClick } = renderButton();

    fireEvent.click(screen.getByRole("button", { name: "attachment.add" }));

    expect(inputClick).toHaveBeenCalledOnce();
    expect(parentClick).not.toHaveBeenCalled();
  });

  it("opens the file input from the nested attach chip", () => {
    const { parentClick, inputClick } = renderButton(<button type="button">Attach</button>);

    fireEvent.click(screen.getByRole("button", { name: "Attach" }));

    expect(inputClick).toHaveBeenCalledOnce();
    expect(parentClick).not.toHaveBeenCalled();
  });
});
