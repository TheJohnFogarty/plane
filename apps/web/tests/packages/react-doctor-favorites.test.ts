import { runInAction } from "mobx";
import { describe, expect, it } from "vitest";
import type { IFavorite } from "@plane/types";
import { FavoriteStore } from "@/store/favorite.store";
import type { CoreRootStore } from "@/store/root.store";

function createStore() {
  return new FavoriteStore({
    workspaceRoot: { currentWorkspace: { id: "workspace" } },
    projectRoot: { project: {} },
    projectView: {},
    module: {},
    cycle: {},
    projectPages: {},
  } as unknown as CoreRootStore);
}

const favorite = (id: string, parent: string | null, workspaceId = "workspace") =>
  ({ id, parent, workspace_id: workspaceId, name: id, children: [] }) as unknown as IFavorite;

describe("favorite grouping with observable source data", () => {
  it("clones nested children before grouping without mutating the observable store", () => {
    const store = createStore();
    runInAction(() => {
      store.favoriteMap = {
        folder: favorite("folder", null),
        child: favorite("child", "folder"),
        other: favorite("other", null, "other-workspace"),
      };
    });
    const grouped = store.groupedFavorites;
    expect(grouped.folder.children.map((item) => item.id)).toEqual(["child"]);
    expect(store.favoriteMap.folder.children).toEqual([]);
    expect(grouped.other).toBeUndefined();
    grouped.folder.children[0].name = "Changed copy";
    expect(store.favoriteMap.child.name).toBe("child");
    expect(store.groupedFavorites.folder.children.map((item) => item.id)).toEqual(["child"]);
  });

  it("keeps an existing child only once and isolates its nested data", () => {
    const store = createStore();
    const child = favorite("child", "folder");
    const folder = favorite("folder", null);
    folder.children = [child];
    runInAction(() => {
      store.favoriteMap = { folder, child };
    });
    const grouped = store.groupedFavorites;
    expect(grouped.folder.children).toHaveLength(1);
    grouped.folder.children[0].name = "Copied child";
    expect(store.favoriteMap.folder.children[0].name).toBe("child");
  });
});
