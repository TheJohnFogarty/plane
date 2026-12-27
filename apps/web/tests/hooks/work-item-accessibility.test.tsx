import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { AppliedPriorityFilters } from "@/components/issues/issue-layouts/filters/applied-filters/priority";
import { LiteToolbar } from "@/components/editor/lite-text/lite-toolbar";

vi.mock("@plane/editor", () => ({ IMAGE_ITEM: { name: "Image", key: "image" } }));
vi.mock("@plane/i18n", () => ({ useTranslation: () => ({ t: (key: string) => key }) }));

describe("work item accessible controls", () => {
  it("distinguishes filter removal by its value and removes only the chosen value", () => {
    const remove = vi.fn();
    render(<AppliedPriorityFilters values={["high", "low"]} handleRemove={remove} editable />);
    fireEvent.click(screen.getByRole("button", { name: "remove: low" }));
    expect(remove).toHaveBeenCalledExactlyOnceWith("low");
  });

  it("names comment attachments and submission without changing their actions", () => {
    const execute = vi.fn();
    const submit = vi.fn();
    const view = render(
      <LiteToolbar executeCommand={execute} onSubmit={submit} isEmpty={false} isSubmitting={false} />
    );
    fireEvent.click(screen.getByRole("button", { name: "attachment.add" }));
    expect(execute).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole("button", { name: "submit" }));
    expect(submit).toHaveBeenCalledTimes(1);
    view.rerender(<LiteToolbar executeCommand={execute} onSubmit={submit} isEmpty isSubmitting={false} />);
    expect((screen.getByRole("button", { name: "submit" }) as HTMLButtonElement).disabled).toBe(true);
  });
});
