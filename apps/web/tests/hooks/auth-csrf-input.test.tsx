import { act, render } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { AuthUniqueCodeForm } from "@/components/account/auth-forms/unique-code";
import { EAuthModes } from "@/helpers/authentication.helper";

const mocks = vi.hoisted(() => ({ requestCSRFToken: vi.fn() }));
vi.mock("@/services/auth.service", () => ({
  AuthService: class {
    requestCSRFToken = mocks.requestCSRFToken;
  },
}));
vi.mock("@plane/i18n", () => ({ useTranslation: () => ({ t: (key: string) => key }) }));

describe("authentication CSRF input", () => {
  it("keeps the hidden input controlled while the CSRF token loads", async () => {
    let resolveToken!: (value: { csrf_token: string }) => void;
    mocks.requestCSRFToken.mockReturnValue(
      new Promise<{ csrf_token: string }>((resolve) => {
        resolveToken = resolve;
      })
    );
    const errors = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      const { container } = render(
        <AuthUniqueCodeForm
          mode={EAuthModes.SIGN_IN}
          email="person@example.com"
          isExistingEmail
          handleEmailClear={vi.fn()}
          generateEmailUniqueCode={vi.fn()}
          nextPath={undefined}
        />
      );
      const form = container.querySelector("form")!;
      expect(new FormData(form).get("csrfmiddlewaretoken")).toBe("");
      await act(async () => resolveToken({ csrf_token: "loaded-token" }));
      expect(new FormData(form).get("csrfmiddlewaretoken")).toBe("loaded-token");
      expect(errors.mock.calls.flat().join(" ")).not.toMatch(/uncontrolled input to be controlled/);
    } finally {
      errors.mockRestore();
    }
  });
});
