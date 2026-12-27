import { act, renderHook } from "@testing-library/react";
import { expect, it, vi } from "vitest";

vi.mock("../../../../packages/editor/src/core/plugins/drop", () => ({ insertFilesSafely: vi.fn() }));

const { useUploader } = await vi.importActual<{
  useUploader: (options: {
    acceptedMimeTypes: string[];
    editorCommand: (file: File) => Promise<string>;
    loadFileFromFileSystem: (data: string) => void;
    maxFileSize: number;
    onInvalidFile: () => void;
    onUpload: () => void;
  }) => { isUploading: boolean; uploadFile: (file: File) => Promise<void> };
}>("../../../../packages/editor/src/core/hooks/use-file-upload");

it("aborts an unfinished preview reader and detaches its callbacks when the uploader unmounts", async () => {
  const readers: PreviewReader[] = [];
  class PreviewReader extends EventTarget {
    result = "data:image/png;base64,preview";
    readAsDataURL = vi.fn();
    abort = vi.fn(() => this.dispatchEvent(new Event("loadend")));
    constructor() {
      super();
      readers.push(this);
    }
  }
  vi.stubGlobal("FileReader", PreviewReader);
  try {
    const preview = vi.fn();
    const { result, unmount } = renderHook(() =>
      useUploader({
        acceptedMimeTypes: ["image/png"],
        editorCommand: async () => "asset-id",
        loadFileFromFileSystem: preview,
        maxFileSize: 1000,
        onInvalidFile: vi.fn(),
        onUpload: vi.fn(),
      })
    );
    await act(() => result.current.uploadFile(new File(["image"], "image.png", { type: "image/png" })));
    expect(readers).toHaveLength(1);
    unmount();
    expect(readers[0].abort).toHaveBeenCalledOnce();
    readers[0].dispatchEvent(new Event("load"));
    expect(preview).not.toHaveBeenCalled();
  } finally {
    vi.unstubAllGlobals();
  }
});
