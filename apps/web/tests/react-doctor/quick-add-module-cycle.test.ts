/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import ts from "typescript";
import { expect, it } from "vitest";

it("loads quick-add through its layout barrel before the form bindings initialize", () => {
  const directory = mkdtempSync(join(tmpdir(), "plane-quick-add-cycle-"));
  try {
    const source = readFileSync(join(process.cwd(), "ce/components/issues/quick-add/root.tsx"), "utf8");
    const compiled = ts.transpileModule(source, {
      compilerOptions: { module: ts.ModuleKind.ESNext, jsx: ts.JsxEmit.ReactJSX },
    }).outputText;
    // Native ESM recreates the production barrel cycle. The forms remain in
    // their temporal dead zone while the actual quick-add module evaluates.
    writeFileSync(
      join(directory, "root.mjs"),
      compiled.replace(/from "([^"]+)"/g, (_match, module: string) =>
        module === "@/components/issues/issue-layouts/quick-add" ? 'from "./layouts.mjs"' : 'from "./runtime.mjs"'
      )
    );
    writeFileSync(
      join(directory, "layouts.mjs"),
      `import { QuickAddIssueFormRoot } from "./root.mjs";
export const ListQuickAddIssueForm = () => null;
export const KanbanQuickAddIssueForm = () => null;
export const CalendarQuickAddIssueForm = () => null;
export const GanttQuickAddIssueForm = () => null;
export const SpreadsheetQuickAddIssueForm = () => null;
for (const [layout, expected] of Object.entries({
  list: ListQuickAddIssueForm, kanban: KanbanQuickAddIssueForm,
  calendar: CalendarQuickAddIssueForm, gantt: GanttQuickAddIssueForm,
  spreadsheet: SpreadsheetQuickAddIssueForm,
})) {
  const element = QuickAddIssueFormRoot({layout, projectId: "project", setFocus() {}, onClose() {}});
  if (element.type !== expected) throw new Error("Wrong quick-add layout: " + layout);
}
`
    );
    writeFileSync(
      join(directory, "runtime.mjs"),
      `export const observer = (component) => component;
export const useEffect = () => {};
export const useRef = () => ({current: null});
export const useOutsideClickDetector = () => {};
export const useProject = () => ({getProjectById: () => ({id: "project"})});
export default function useKeypress() {}
export const EIssueLayoutTypes = {LIST: "list", KANBAN: "kanban", CALENDAR: "calendar", GANTT: "gantt", SPREADSHEET: "spreadsheet"};
export const jsx = (type, props) => ({type, props});
export const jsxs = jsx;
export const Fragment = "fragment";
`
    );
    expect(() => execFileSync(process.execPath, [join(directory, "layouts.mjs")], { stdio: "pipe" })).not.toThrow();
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});
