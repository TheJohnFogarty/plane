import type { ReactNode } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { PowerKMembersMenu } from "@/components/power-k/menus/members";

vi.mock("cmdk", () => ({ Command: { Group: ({ children }: { children: ReactNode }) => <div>{children}</div> } }));
vi.mock("@/hooks/store/use-member", () => ({
  useMember: () => ({ getUserDetails: (id: string) => ({ display_name: id, avatar_url: null }) }),
}));
vi.mock("@/components/power-k/ui/modal/command-item", () => ({
  PowerKModalCommandItem: ({
    label,
    isSelected,
    onSelect,
  }: {
    label: string;
    isSelected: boolean;
    onSelect: () => void;
  }) => (
    <button aria-pressed={isSelected} onClick={onSelect}>
      {label}
    </button>
  ),
}));

it("updates indexed member selection without changing option order or click IDs", () => {
  const onSelect = vi.fn();
  const { rerender } = render(<PowerKMembersMenu userIds={["b", "a"]} value={["a", "a"]} handleSelect={onSelect} />);
  expect(screen.getAllByRole("button").map((button) => button.textContent)).toEqual(["b", "a"]);
  expect(screen.getByRole("button", { name: "a" }).getAttribute("aria-pressed")).toBe("true");
  expect(screen.getByRole("button", { name: "b" }).getAttribute("aria-pressed")).toBe("false");
  fireEvent.click(screen.getByRole("button", { name: "b" }));
  expect(onSelect).toHaveBeenCalledWith("b");
  rerender(<PowerKMembersMenu userIds={["b", "a"]} value={["b"]} handleSelect={onSelect} />);
  expect(screen.getByRole("button", { name: "a" }).getAttribute("aria-pressed")).toBe("false");
  expect(screen.getByRole("button", { name: "b" }).getAttribute("aria-pressed")).toBe("true");
});
