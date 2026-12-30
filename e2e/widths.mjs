// How wide the plugin makes the tabs, inside the desktop app of Obsidian on a vault made for the test.
//   node e2e/widths.mjs <work folder> <folder with the three files> <Obsidian program> <label> [<.obsidian of another vault>]
// With the last one, its settings, snippets and plugins are there as well. The pictures are in the work folder.
import { join } from "node:path";
import { ask, ID, openObsidian, ready, sleep, testVault } from "./obsidian.mjs";

const [work, pluginDir, obsidian, label, settings] = process.argv.slice(2);
const t = testVault(work, label);
const LONG = "a name that is a good deal longer than any tab can be when there are some of them side by side";
for (const file of ["root.md", "work/plan.md", `work/${LONG}.md`]) t.write(file, file);

const app = openObsidian(t, { work, pluginDir, obsidian, settings });
let page = await app.connect();
const run = (body) => ask(page, body);
const picture = async (name) => { await sleep(300); await page.screenshot(join(work, `${name}.png`)); };

try {
  await app.hide(page);
  const plugins = await ready(page);
  t.log("version", await run("return document.title.split(' ').at(-1)"), "plugins", plugins.length);

  const size = (width) => page.send("Emulation.setDeviceMetricsOverride", { width, height: 760, deviceScaleFactor: 1, mobile: false });
  const widths = (width) => run(`
    ${width ? `await plugin.changeSettings({ maxWidth: ${width} });` : ""}
    // A new tab grows to its width, slowly on a busy computer. Until then Obsidian has set how it may grow on it
    do await sleep(300); while (all().some((l) => l.tabHeaderEl.style.flex !== ""));
    return Object.fromEntries(all().filter((l) => l.getRoot() === workspace.rootSplit).map((l) => [pathOf(l) ?? l.getViewState().type, { width: Math.round(l.tabHeaderEl.getBoundingClientRect().width * 10) / 10, cut: l.tabHeaderInnerTitleEl.scrollWidth > l.tabHeaderInnerTitleEl.clientWidth }]));`);
  const near = (is, wanted) => Math.abs(is - wanted) <= 2;
  // Puts the mouse on a tab, or on none. A window that is not in front may miss a move
  const mouse = async (path) => {
    for (let i = 0; i < 20; i++) {
      const [x, y] = path ? await run(`const r = at("${path}").tabHeaderEl.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]`) : [600, 500];
      await page.send("Input.dispatchMouseEvent", { type: "mouseMoved", x: x + i % 2, y });
      await sleep(100);
      if (await run(`return ${path ? `at("${path}").tabHeaderEl.matches(":hover")` : `!document.querySelector(".workspace-tab-header:hover")`}`)) return;
    }
    throw new Error(`the mouse does not get to ${path}`);
  };
  const long = `work/${LONG}.md`;
  await run(`workspace.leftSplit.collapse(); workspace.rightSplit.collapse();
    for (const path of ["root.md", "work/plan.md", "${long}"]) await open(path);
    await (await workspace.getLeaf("tab")).setViewState({ type: "graph" }); workspace.setActiveLeaf(at("root.md"));`);
  await size(1500);
  const wide = await widths();
  t.check("a tab is as wide as its name, and at most 450px", !wide["work/plan.md"].cut && wide["work/plan.md"].width < 130 && !wide.graph.cut && wide["root.md"].width < wide["work/plan.md"].width && near(wide[long].width, 450) && wide[long].cut, wide);
  const wider = await widths(700);
  t.check("a greater width shows the whole name", !wider[long].cut && wider[long].width > 500 && wider["work/plan.md"].width === wide["work/plan.md"].width, wider);
  const narrow = await widths(100);
  t.check("a smaller width cuts it", near(narrow[long].width, 100) && narrow[long].cut, narrow);
  await widths(450);
  await picture("widths");
  await mouse("work/plan.md");
  t.check("the button to close a tab is there under the mouse", await run(`return at("work/plan.md").tabHeaderCloseEl.getBoundingClientRect().width > 10`));
  t.same("no tab changes its width under the mouse", await widths(), wide);
  await mouse(null);
  await run(`workspace.setActiveLeaf(at("work/plan.md"))`);
  t.same("nor when it is the active one", await widths(), wide);
  await run(`at("work/plan.md").setPinned(true)`);
  const pinned = await widths();
  await run(`workspace.setActiveLeaf(at("root.md"))`);
  t.same("nor does a pinned one when it is no longer active", await widths(), pinned);
  await mouse("work/plan.md");
  t.same("nor a pinned one under the mouse", await widths(), pinned);
  await mouse(null);
  await run(`at("work/plan.md").setPinned(false)`);
  await size(700);
  const scarce = await widths();
  t.check("where there is no room, the widest gives way first", scarce["work/plan.md"].width === wide["work/plan.md"].width && scarce["root.md"].width === wide["root.md"].width && scarce[long].width < 450, scarce);
  await size(1500);
  t.same("the tab in another window", await run(`
    const leaf = workspace.openPopoutLeaf(); await leaf.openFile(vault.getFileByPath("${long}")); leaf.containerEl.win.resizeTo(1000, 500); await sleep(1200);
    const { width } = leaf.tabHeaderEl.getBoundingClientRect();
    leaf.detach();
    return Math.abs(width - 450) <= 2;`), true);
  const crowded = await run(`
    window.__more = [];
    for (let i = 0; i < 50; i++) window.__more.push(await open("root.md"));
    await sleep(600);
    const inner = document.querySelector(".mod-root .workspace-tab-header-container-inner");
    return { width: at("work/plan.md").tabHeaderEl.getBoundingClientRect().width, over: inner.scrollWidth - inner.clientWidth };`);
  await mouse("work/plan.md");
  t.check("very many tabs all stay in the row, and none has the button under the mouse", crowded.width < 48 && crowded.over <= 20 && await run(`return at("work/plan.md").tabHeaderCloseEl.getBoundingClientRect().width === 0`), crowded);
  await picture("crowded");
  await mouse(null);
  await run(`for (const leaf of window.__more) leaf.detach()`);
  // What other tabs have, and what these have without the plugin, is what Obsidian gives them
  const others = () => run(`
    const group = at("work/plan.md").parent;
    const width = (l) => Math.round(l.tabHeaderEl.getBoundingClientRect().width);
    const flat = group.children.map(width);
    group.setStacked(true); await sleep(400);
    const stacked = group.children.map((l) => [width(l), getComputedStyle(l.tabHeaderInnerTitleEl).height]);
    group.setStacked(false);
    workspace.leftSplit.expand(); await sleep(500);
    const side = workspace.leftSplit.children[0].children.map(width);
    workspace.leftSplit.collapse(); await sleep(500);
    return { flat, stacked: stacked.map(([w]) => w), side, set: group.children.filter((l) => l.tabHeaderEl.style.cssText.includes("${ID}")).length };`);
  const withIt = await others();
  await run(`await app.plugins.disablePlugin("${ID}")`);
  const without = await others();
  await run(`await app.plugins.enablePlugin("${ID}"); await sleep(300)`);
  t.same("stacked tabs and the sidebar are as they were", [withIt.stacked, withIt.side], [without.stacked, without.side]);
  t.check("turned off, the tabs have the widths of Obsidian", new Set(without.flat).size === 1 && without.set === 0 && withIt.set === without.flat.length, { withIt, without });
  t.same("turned on, those of the names", await widths(), wide);
  t.same("no errors", await run("return window.__errors"), []);

  // The app of a tablet, as far as the desktop app can be one: it has tabs too, of its own, and no mouse
  await run(`setTimeout(() => app.emulateMobile(true), 50)`);
  page.close();
  await sleep(1500);
  page = await app.connect();
  await ready(page);
  await page.send("Emulation.setDeviceMetricsOverride", { width: 1300, height: 900, deviceScaleFactor: 1, mobile: true });
  await page.send("Emulation.setTouchEmulationEnabled", { enabled: true });
  await run(`
    workspace.leftSplit.collapse(); workspace.rightSplit.collapse();
    for (const path of ["root.md", "work/plan.md", "${long}"]) await open(path);
    workspace.setActiveLeaf(at("root.md"));`);
  const tablet = await widths();
  t.same("it is the app of a tablet, without a mouse", await run(`return [document.body.matches(".is-tablet"), matchMedia("(hover: hover)").matches]`), [true, false]);
  t.check("on a tablet, too, a tab is as wide as its name, and at most 450px", !tablet["work/plan.md"].cut && tablet["work/plan.md"].width < 200 && near(tablet[long].width, 450), tablet);
  await run(`workspace.setActiveLeaf(at("work/plan.md"))`);
  t.same("no tab changes its width when it is tapped", await widths(), tablet);
  await picture("tablet");
  t.same("no errors on a tablet", await run("return window.__errors"), []);
} catch (error) {
  t.log("FAIL", error);
  t.failures.push(String(error));
} finally {
  app.stop();
}
t.end();
