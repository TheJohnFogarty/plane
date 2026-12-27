import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { TopNavPowerK } from "@/components/navigation/top-nav-power-k";

const mocks = vi.hoisted(() => ({ setActivePage: vi.fn(), setTopNavInputRef: vi.fn(), router: {} }));
vi.mock("@plane/i18n", () => ({ useTranslation: () => ({ t: (key: string) => key }) }));
vi.mock("next/navigation", () => ({ useParams: () => ({ projectId: "project" }) }));
vi.mock("@/hooks/use-app-router", () => ({ useAppRouter: () => mocks.router }));
vi.mock("@/hooks/store/use-power-k", () => ({
  usePowerK: () => ({
    activeContext: "project",
    activePage: null,
    setActivePage: mocks.setActivePage,
    setTopNavInputRef: mocks.setTopNavInputRef,
  }),
}));
vi.mock("@/hooks/store/user", () => ({ useUser: () => ({ data: { id: "user" } }) }));
vi.mock("@/hooks/store/use-issue-detail", () => ({
  useIssueDetail: () => ({ issue: { getIssueById: () => undefined, getIssueIdByIdentifier: () => undefined } }),
}));
vi.mock("@/components/power-k/ui/modal/commands-list", () => ({ ProjectsAppPowerKCommandsList: () => null }));
vi.mock("@/components/power-k/ui/modal/footer", () => ({ PowerKModalFooter: () => null }));

describe("top navigation search controls", () => {
  it("provides separate labeled input and clear controls without nested interactive elements", async () => {
    const user = userEvent.setup();
    const view = render(<TopNavPowerK />);
    const input = screen.getByRole("textbox", { name: "search" });
    await user.click(screen.getByText("search", { selector: "span" }));
    expect(document.activeElement).toBe(input);
    fireEvent.change(input, { target: { value: "task" } });
    const clear = screen.getByRole("button", { name: "power_k.search_menu.clear_search" });
    expect(input.closest("button")).toBeNull();
    expect(clear.parentElement?.closest("button")).toBeNull();
    await user.click(clear);
    expect((input as HTMLInputElement).value).toBe("");
    expect(document.activeElement).toBe(input);
    view.unmount();
  });
});
