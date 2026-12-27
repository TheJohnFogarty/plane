/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { useState } from "react";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useForm } from "react-hook-form";
import { afterEach, describe, expect, it } from "vitest";
import type { TIssue } from "@plane/types";
import { DEFAULT_WORK_ITEM_FORM_VALUES } from "@plane/constants";
import { getUpdateFormDataForReset } from "@plane/utils";
import { useIssueFormReset, useIssueProjectChange } from "@/components/issues/issue-modal/use-issue-form-reset";

afterEach(cleanup);

function FormHarness({
  name = "",
  projectId = "project-one",
  resetKey = "initial",
}: {
  name?: string;
  projectId?: string;
  resetKey?: string;
}) {
  const [, setChanges] = useState(0);
  const { register, reset, watch } = useForm<TIssue>({ defaultValues: { name, project_id: projectId } });
  // The modal supplies new objects when reporting unsaved changes to its parent.
  useIssueFormReset({ name, description_html: "<p>Brief</p>", project_id: null }, projectId, reset, [resetKey]);
  return (
    <form onChange={() => setChanges((count) => count + 1)}>
      <input aria-label="Title" {...register("name")} />
      <select aria-label="Project" {...register("project_id")}>
        <option value="project-one">First project</option>
        <option value="project-two">Second project</option>
      </select>
      <output data-testid="project">{watch("project_id")}</output>
    </form>
  );
}

describe("issue form initialization", () => {
  it("keeps typed titles through form and parent rerenders", async () => {
    const user = userEvent.setup();
    const { rerender } = render(<FormHarness />);
    await user.type(screen.getByRole("textbox", { name: "Title" }), "Build drivetrain");
    rerender(<FormHarness />);
    expect((screen.getByRole("textbox", { name: "Title" }) as HTMLInputElement).value).toBe("Build drivetrain");
  });

  it("loads changed source data when switching work items", () => {
    const { rerender } = render(<FormHarness name="First task" />);
    rerender(<FormHarness name="Second task" />);
    expect((screen.getByRole("textbox", { name: "Title" }) as HTMLInputElement).value).toBe("Second task");
  });

  it("applies a changed project", () => {
    const { rerender } = render(<FormHarness />);
    rerender(<FormHarness projectId="project-two" />);
    expect(screen.getByTestId("project").textContent).toBe("project-two");
  });

  it("preserves a user-selected project on parent rerenders", async () => {
    const user = userEvent.setup();
    const { rerender } = render(<FormHarness />);
    await user.selectOptions(screen.getByRole("combobox", { name: "Project" }), "project-two");
    rerender(<FormHarness />);
    expect(screen.getByTestId("project").textContent).toBe("project-two");
  });

  it("honors an explicit reset trigger", async () => {
    const user = userEvent.setup();
    const { rerender } = render(<FormHarness name="Initial" />);
    await user.type(screen.getByRole("textbox", { name: "Title" }), " edited");
    rerender(<FormHarness name="Initial" resetKey="next" />);
    expect((screen.getByRole("textbox", { name: "Title" }) as HTMLInputElement).value).toBe("Initial");
  });
});

function ProjectChangeHarness() {
  const [, forceRerender] = useState(0);
  const {
    register,
    reset,
    watch,
    getValues,
    setValue,
    formState: { isDirty },
  } = useForm<TIssue>({ defaultValues: { ...DEFAULT_WORK_ITEM_FORM_VALUES, project_id: "project-one" } });
  const projectId = watch("project_id");
  useIssueProjectChange(projectId, () => {
    if (isDirty) reset(getUpdateFormDataForReset(projectId, getValues()));
  });

  return (
    <form>
      <input aria-label="Title" {...register("name")} />
      <select aria-label="Project" {...register("project_id")}>
        <option value="project-one">First project</option>
        <option value="project-two">Second project</option>
      </select>
      <button type="button" onClick={() => setValue("assignee_ids", ["member-one"], { shouldDirty: true })}>
        Assign member
      </button>
      <button type="button" onClick={() => setValue("label_ids", ["label-one"], { shouldDirty: true })}>
        Add label
      </button>
      <button type="button" onClick={() => forceRerender((value) => value + 1)}>
        Refresh context
      </button>
      <output data-testid="assignees">{watch("assignee_ids")?.join(",")}</output>
      <output data-testid="labels">{watch("label_ids")?.join(",")}</output>
    </form>
  );
}

describe("issue project changes", () => {
  it("retains a title, assignee and label through edits and context rerenders", async () => {
    const user = userEvent.setup();
    render(<ProjectChangeHarness />);
    await user.type(screen.getByRole("textbox", { name: "Title" }), "Keep selected fields");
    await user.click(screen.getByRole("button", { name: "Assign member" }));
    await user.click(screen.getByRole("button", { name: "Add label" }));
    await user.click(screen.getByRole("button", { name: "Refresh context" }));
    expect((screen.getByRole("textbox", { name: "Title" }) as HTMLInputElement).value).toBe("Keep selected fields");
    expect(screen.getByTestId("assignees").textContent).toBe("member-one");
    expect(screen.getByTestId("labels").textContent).toBe("label-one");
  });

  it("clears project-specific selections on a real project switch while retaining the title", async () => {
    const user = userEvent.setup();
    render(<ProjectChangeHarness />);
    await user.type(screen.getByRole("textbox", { name: "Title" }), "Move this work item");
    await user.click(screen.getByRole("button", { name: "Assign member" }));
    await user.click(screen.getByRole("button", { name: "Add label" }));
    await user.selectOptions(screen.getByRole("combobox", { name: "Project" }), "project-two");
    expect((screen.getByRole("textbox", { name: "Title" }) as HTMLInputElement).value).toBe("Move this work item");
    expect(screen.getByTestId("assignees").textContent).toBe("");
    expect(screen.getByTestId("labels").textContent).toBe("");
    // Further edits in the new project must not reset selections again.
    await user.click(screen.getByRole("button", { name: "Assign member" }));
    expect(screen.getByTestId("assignees").textContent).toBe("member-one");
  });
});
