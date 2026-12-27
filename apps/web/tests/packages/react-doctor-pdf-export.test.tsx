import type { ButtonHTMLAttributes, ReactNode } from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
import type { EditorRefApi } from "@plane/editor";
import { ExportPageModal } from "@/components/pages/modals/export-page-modal";

const mocks = vi.hoisted(() => ({
  rendererLoaded: vi.fn(),
  documentLoaded: vi.fn(),
  toBlob: vi.fn(),
  toast: vi.fn(),
}));
vi.mock("@react-pdf/renderer", () => {
  mocks.rendererLoaded();
  return { pdf: () => ({ toBlob: mocks.toBlob }) };
});
vi.mock("@/components/editor/pdf/document", () => {
  mocks.documentLoaded();
  return { PDFDocument: () => null };
});
vi.mock("react-router", () => ({ useParams: () => ({ workspaceSlug: "workspace", projectId: "project" }) }));
vi.mock("@/hooks/use-parse-editor-content", () => ({
  useParseEditorContent: () => ({
    replaceCustomComponentsFromHTMLContent: async ({ htmlContent }: { htmlContent: string }) => htmlContent,
    replaceCustomComponentsFromMarkdownContent: ({ markdownContent }: { markdownContent: string }) => markdownContent,
  }),
}));
vi.mock("@plane/propel/toast", () => ({ TOAST_TYPE: { SUCCESS: "success", ERROR: "error" }, setToast: mocks.toast }));
vi.mock("@plane/propel/button", () => ({
  Button: ({ loading, children, onClick }: ButtonHTMLAttributes<HTMLButtonElement> & { loading?: boolean }) => (
    <button disabled={loading} onClick={onClick}>
      {children}
    </button>
  ),
}));
vi.mock("@plane/ui", () => {
  const CustomSelect = Object.assign(
    ({ value, onChange, children }: { value: string; onChange: (value: string) => void; children: ReactNode }) => (
      <select value={value} onChange={(event) => onChange(event.target.value)}>
        {children}
      </select>
    ),
    {
      Option: ({ value, children }: { value: string; children: ReactNode }) => (
        <option value={value}>{children}</option>
      ),
    }
  );
  return {
    CustomSelect,
    EModalPosition: { CENTER: "center" },
    EModalWidth: { SM: "sm" },
    ModalCore: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  };
});
const editorRef = {
  getDocument: () => ({ html: "<p>Text</p>" }),
  getMarkDown: () => "Text",
} as unknown as EditorRefApi;
beforeEach(() => {
  mocks.toast.mockClear();
  Object.defineProperty(URL, "createObjectURL", { configurable: true, value: vi.fn(() => "blob:export") });
  Object.defineProperty(URL, "revokeObjectURL", { configurable: true, value: vi.fn() });
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
});

it("does not load PDF code when opening the modal or exporting Markdown", async () => {
  const onClose = vi.fn();
  render(<ExportPageModal editorRef={editorRef} isOpen onClose={onClose} pageTitle="Page" />);
  expect(mocks.rendererLoaded).not.toHaveBeenCalled();
  expect(mocks.documentLoaded).not.toHaveBeenCalled();
  fireEvent.change(screen.getAllByRole("combobox")[0], { target: { value: "markdown" } });
  fireEvent.click(screen.getByRole("button", { name: "Export" }));
  await waitFor(() => expect(onClose).toHaveBeenCalledOnce());
  expect(mocks.rendererLoaded).not.toHaveBeenCalled();
  expect(mocks.documentLoaded).not.toHaveBeenCalled();
});

it("loads PDF code on demand and keeps retry available after export failure", async () => {
  mocks.toBlob.mockRejectedValueOnce(new Error("export failed")).mockResolvedValueOnce(new Blob(["PDF"]));
  const onClose = vi.fn();
  const error = vi.spyOn(console, "error").mockImplementation(() => {});
  render(<ExportPageModal editorRef={editorRef} isOpen onClose={onClose} pageTitle="Page" />);
  fireEvent.click(screen.getByRole("button", { name: "Export" }));
  await waitFor(() => expect(mocks.toast).toHaveBeenCalledWith(expect.objectContaining({ type: "error" })));
  expect(mocks.rendererLoaded).toHaveBeenCalledOnce();
  expect(mocks.documentLoaded).toHaveBeenCalledOnce();
  expect(onClose).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Export" }));
  await waitFor(() => expect(onClose).toHaveBeenCalledOnce());
  error.mockRestore();
});
