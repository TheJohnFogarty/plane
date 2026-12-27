import { createRef } from "react";
import { render } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { EditorRefApi } from "@plane/editor";
import type { TIssueOperations } from "@/components/issues/issue-operations";
import { PeekOverviewIssueDetails } from "@/components/issues/peek-overview/issue-detail";

const mocks = vi.hoisted(() => ({
  description: undefined as string | null | undefined,
  received: vi.fn(),
  alert: vi.fn(),
}));
vi.mock("@/hooks/store/use-issue-detail", () => ({
  useIssueDetail: () => ({
    issue: {
      getIssueById: () => ({ id: "issue", name: "Issue", project_id: "project", description_html: mocks.description }),
    },
  }),
}));
vi.mock("@/hooks/store/use-project", () => ({
  useProject: () => ({ getProjectById: () => ({ id: "project", workspace: "workspace" }) }),
}));
vi.mock("@/hooks/store/use-member", () => ({ useMember: () => ({ getUserDetails: () => undefined }) }));
vi.mock("@/hooks/store/user", () => ({ useUser: () => ({}) }));
vi.mock("@/hooks/use-reload-confirmation", () => ({ default: () => ({ setShowAlert: mocks.alert }) }));
vi.mock("@/hooks/use-debounced-duplicate-issues", () => ({
  useDebouncedDuplicateIssues: () => ({ duplicateIssues: [] }),
}));
vi.mock("@/components/editor/rich-text/description-input", () => ({
  DescriptionInput: ({ initialValue }: { initialValue: string | undefined }) => {
    mocks.received(initialValue);
    return null;
  },
}));
vi.mock("@/components/core/description-versions", () => ({ DescriptionVersionsRoot: () => null }));
vi.mock("@/plane-web/components/de-dupe/duplicate-popover", () => ({ DeDupeIssuePopoverRoot: () => null }));
vi.mock("@/plane-web/components/issues/issue-details/issue-type-switcher", () => ({ IssueTypeSwitcher: () => null }));
vi.mock("@/components/issues/issue-detail/parent", () => ({ IssueParentDetail: () => null }));
vi.mock("@/components/issues/issue-detail/reactions", () => ({ IssueReaction: () => null }));
vi.mock("@/components/issues/title-input", () => ({ IssueTitleInput: () => null }));
vi.mock("@/services/issue", () => ({
  WorkItemVersionService: class {
    listDescriptionVersions = vi.fn();
    retrieveDescriptionVersion = vi.fn();
  },
}));

describe("peek description initialization", () => {
  it.each([
    [null, undefined],
    [undefined, undefined],
    ["", "<p></p>"],
    ["<p>Text</p>", "<p>Text</p>"],
  ] as const)("normalizes %s for the description input", (value, expected) => {
    mocks.description = value;
    mocks.received.mockClear();
    render(
      <PeekOverviewIssueDetails
        editorRef={createRef<EditorRefApi>()}
        workspaceSlug="workspace"
        projectId="project"
        issueId="issue"
        issueOperations={{} as TIssueOperations}
        disabled
        isArchived={false}
        isSubmitting="saved"
        setIsSubmitting={vi.fn()}
      />
    );
    expect(mocks.received).toHaveBeenLastCalledWith(expected);
  });
});
