import { observable, runInAction } from "mobx";
import { describe, expect, it, vi } from "vitest";
import { IssuesTimeLineStore } from "@/store/timeline/issues-timeline.store";
import { ModulesTimeLineStore } from "@/store/timeline/modules-timeline.store";

vi.mock("@/plane-web/store/timeline/base-timeline.store", () => ({
  BaseTimeLineStore: class {
    rootStore: unknown;
    updateBlocks = vi.fn((getById: (id: string) => unknown) => getById("item"));
    constructor(root: unknown) {
      this.rootStore = root;
    }
  },
}));

describe("timeline reaction lifetime", () => {
  it.each([IssuesTimeLineStore, ModulesTimeLineStore])("stops observing data after its owner is disposed", (Store) => {
    const data = observable({ name: "initial" });
    const getById = () => data.name;
    const root = { issue: { issues: { getIssueById: getById } }, module: { getModuleById: getById } };
    const store = new Store(root as never);
    expect(store.updateBlocks).toHaveBeenCalledTimes(1);
    runInAction(() => {
      data.name = "changed";
    });
    expect(store.updateBlocks).toHaveBeenCalledTimes(2);
    store.dispose();
    store.dispose();
    runInAction(() => {
      data.name = "after disposal";
    });
    expect(store.updateBlocks).toHaveBeenCalledTimes(2);
  });
});
