import type { ComponentType } from "react";
import { StrictMode } from "react";
import { act, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";

vi.mock("../../../../packages/editor/src/core/extensions/custom-image/components/block", () => ({
  CustomImageBlock: ({ src }: { src: string }) => <img src={src} alt="Resolved upload" />,
}));
vi.mock("../../../../packages/editor/src/core/extensions/custom-image/components/uploader", () => ({
  CustomImageUploader: () => <div>Uploading</div>,
}));

type ImageProps = {
  editor: { storage: Record<string, unknown> };
  extension: {
    options: {
      getImageSource?: (id: string) => Promise<string>;
      getImageDownloadSource?: (id: string) => Promise<string>;
      duplicateImage?: (id: string) => Promise<string>;
    };
  };
  node: { attrs: { id: string; src: string; status: string } };
  updateAttributes: (attributes: { src?: string; status?: string }) => void;
};
const { CustomImageNodeView } = await vi.importActual<{ CustomImageNodeView: ComponentType<ImageProps> }>(
  "../../../../packages/editor/src/core/extensions/custom-image/components/node-view"
);

function deferredString() {
  let resolve!: (value: string) => void;
  const promise = new Promise<string>((resolvePromise) => {
    resolve = resolvePromise;
  });
  return { promise, resolve };
}

it("ignores image URL results for a source that was replaced while loading", async () => {
  const oldSource = deferredString();
  const nextSource = deferredString();
  const options = {
    getImageSource: (id: string) => (id === "old" ? oldSource.promise : nextSource.promise),
  };
  const props: ImageProps = {
    editor: { storage: {} },
    extension: { options },
    node: { attrs: { id: "image", src: "old", status: "uploaded" } },
    updateAttributes: vi.fn(),
  };
  const { rerender } = render(<CustomImageNodeView {...props} />);
  rerender(<CustomImageNodeView {...props} node={{ attrs: { ...props.node.attrs, src: "next" } }} />);
  await act(async () => nextSource.resolve("https://example.com/next.png"));
  expect(screen.getByRole("img").getAttribute("src")).toBe("https://example.com/next.png");
  await act(async () => oldSource.resolve("https://example.com/old.png"));
  expect(screen.getByRole("img").getAttribute("src")).toBe("https://example.com/next.png");
});

it("reuses a duplication request across StrictMode effect replay and ignores stale completion", async () => {
  const result = deferredString();
  const duplicateImage = vi.fn(() => result.promise);
  const updateAttributes = vi.fn();
  const props: ImageProps = {
    editor: { storage: {} },
    extension: { options: { duplicateImage } },
    node: { attrs: { id: "image", src: "original", status: "duplicating" } },
    updateAttributes,
  };
  const { rerender } = render(
    <StrictMode>
      <CustomImageNodeView {...props} />
    </StrictMode>
  );
  await act(async () => {});
  expect(duplicateImage).toHaveBeenCalledOnce();
  rerender(
    <StrictMode>
      <CustomImageNodeView {...props} node={{ attrs: { id: "image", src: "replacement", status: "uploaded" } }} />
    </StrictMode>
  );
  await act(async () => result.resolve("duplicated-old-asset"));
  expect(updateAttributes).not.toHaveBeenCalled();
});
