// What the plugin does to the names of the tabs, inside the desktop app of Obsidian on a vault made for the test.
//   node e2e/tabs.mjs <work folder> <folder with the three files> <Obsidian program> <label> [<.obsidian of another vault>]
// With the last one, its settings, snippets and plugins are there as well. The pictures are in the work folder.
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { ID, openObsidian, ready, sleep, testVault } from "./obsidian.mjs";

const [work, pluginDir, obsidian, label, settings] = process.argv.slice(2);
const t = testVault(work, label);
const LONG = "a name that is a good deal longer than any tab can be when there are some of them side by side";
const NOTES = {
  "root.md": "root",
  "work/plan.md": "plan",
  "home/plan.md": "plan at home",
  "deep/one/two/three.md": "three",
  "회의록/2026-12-28 (1).md": "회의",
  "회의록/아주 긴 이름의 노트가 있으면 탭에서 어디가 잘리는지 보려고 만든 회의록 (최종) 2.md": "긴 이름",
  "עברית/שלום עולם (2).md": "rtl",
  "work/مرحبا بالعالم.md": "rtl",
  [`work/${LONG}.md`]: "long",
  "work/board.canvas": "{\"nodes\":[],\"edges\":[]}",
  "work/table.base": "views:\n  - type: table\n    name: Table\n",
  "work/v1.2 plan.md": "dots",
};
for (const [file, text] of Object.entries(NOTES)) t.write(file, text);
t.write("work/dot.png", Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64"));
t.write("work/paper.pdf", "%PDF-1.1\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj\n3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 200 200]>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF\n");

const app = openObsidian(t, { work, pluginDir, obsidian, port: 9400 + Math.floor(Math.random() * 400), settings });
let page = await app.connect();
const run = (body) => page.eval(`(async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const { workspace, vault, fileManager } = app;
  const plugin = app.plugins.plugins["${ID}"];
  const nameOf = (leaf) => leaf.tabHeaderInnerTitleEl.textContent;
  const all = () => { const out = []; workspace.iterateAllLeaves((l) => { out.push(l); }); return out; };
  const pathOf = (leaf) => leaf.view.getState().file;
  const names = () => Object.fromEntries(all().filter(pathOf).map((l) => [pathOf(l), nameOf(l)]));
  const at = (path) => all().find((l) => pathOf(l) === path);
  const open = async (path, where = "tab") => { const leaf = workspace.getLeaf(where); await leaf.openFile(vault.getFileByPath(path)); return leaf; };
  ${body}
})()`);
const same = (what, is, wanted) => t.check(what, JSON.stringify(is) === JSON.stringify(wanted), { is, wanted });
const picture = async (name) => { await sleep(300); await page.screenshot(join(work, `${name}.png`)); };

try {
  await app.hide(page);
  const plugins = await ready(page);
  t.log("version", await run("return document.title.split(' ').at(-1)"), "plugins", plugins.length);

  // Every kind of file, and tabs without one
  const files = await run(`
    for (const path of ["root.md", "work/plan.md", "home/plan.md", "deep/one/two/three.md", "회의록/2026-12-28 (1).md", "work/board.canvas", "work/table.base", "work/dot.png", "work/paper.pdf", "work/v1.2 plan.md", "עברית/שלום עולם (2).md"]) await open(path);
    const empty = workspace.getLeaf("tab");
    await sleep(300);
    return { names: names(), empty: nameOf(empty), says: empty.getDisplayText() };`);
  same("every tab of a file has the folder in its name", files.names, {
    "root.md": "root", "work/plan.md": "work/plan", "home/plan.md": "home/plan", "deep/one/two/three.md": "two/three",
    "회의록/2026-12-28 (1).md": "회의록/2026-12-28 (1)", "work/board.canvas": "work/board", "work/table.base": "work/table",
    "work/dot.png": "work/dot", "work/paper.pdf": "work/paper", "work/v1.2 plan.md": "work/v1.2 plan", "עברית/שלום עולם (2).md": "עברית/שלום עולם (2)",
  });
  same("a tab without a file is as it was", files.empty, files.says);
  await picture("1-tabs");

  // What Obsidian keeps has no folders in it
  same("what is saved has the names of Obsidian", await run(`
    const titles = [];
    const walk = (item) => { if (item.type === "leaf" && item.state.state?.file) titles.push(item.state.title); (item.children ?? []).forEach(walk); };
    walk(workspace.getLayout().main);
    return titles.filter((title) => title.includes("/"));`), []);
  same("so has the history of a tab", await run(`
    const leaf = await open("work/plan.md");
    await leaf.openFile(vault.getFileByPath("home/plan.md"));
    const out = [leaf.history.backHistory.at(-1).title, nameOf(leaf)];
    leaf.detach();
    return out;`), ["plan", "home/plan"]);
  t.check("the title of the note itself is as it was", await run(`return !at("work/plan.md").view.titleEl.textContent.includes("/")`));

  // Renamed and moved, the file and the folders around it
  same("a renamed file", await run(`await fileManager.renameFile(vault.getFileByPath("home/plan.md"), "home/plans.md"); await sleep(200); return nameOf(at("home/plans.md"))`), "home/plans");
  same("a moved file", await run(`await fileManager.renameFile(vault.getFileByPath("home/plans.md"), "deep/plans.md"); await sleep(200); return nameOf(at("deep/plans.md"))`), "deep/plans");
  same("a file moved to the top", await run(`await fileManager.renameFile(vault.getFileByPath("deep/plans.md"), "plans.md"); await sleep(200); return nameOf(at("plans.md"))`), "plans");
  same("a renamed folder", await run(`await fileManager.renameFile(vault.getFolderByPath("deep/one/two"), "deep/one/zwei"); await sleep(300); return nameOf(at("deep/one/zwei/three.md"))`), "zwei/three");

  // Settings, at once in the open tabs
  const three = () => run(`await sleep(100); return [nameOf(at("deep/one/zwei/three.md")), nameOf(at("root.md"))]`);
  await run(`await plugin.changeSettings({ levels: 2 })`);
  same("two folders", await three(), ["one/zwei/three", "root"]);
  same("a renamed folder further out", await run(`await fileManager.renameFile(vault.getFolderByPath("deep/one"), "deep/eins"); await sleep(300); return nameOf(at("deep/eins/zwei/three.md"))`), "eins/zwei/three");
  await run(`await fileManager.renameFile(vault.getFolderByPath("deep/eins"), "deep/one"); await plugin.changeSettings({ levels: 10 })`);
  same("more folders than there are", await three(), ["deep/one/zwei/three", "root"]);
  await run(`await plugin.changeSettings({ levels: 0 })`);
  same("no folder", await three(), ["three", "root"]);
  await run(`await plugin.changeSettings({ levels: 1 })`);
  same("the settings are shown", await run(`
    app.setting.open(); app.setting.openTabById("${ID}"); await sleep(500);
    const tab = app.setting.activeTab.containerEl;
    const out = [...tab.querySelectorAll(".setting-item-name")].map((e) => e.textContent);
    const select = tab.querySelector("select"); select.value = "left"; select.dispatchEvent(new Event("change")); await sleep(300);
    out.push(plugin.settings.cut, (await plugin.loadData()).cut);
    return out;`), ["Folders to show", "Cut long names", "left", "left"]);
  await picture("2-settings");
  await run(`app.setting.close(); await plugin.changeSettings({ cut: "right" })`);

  // Cut on either side: what is seen of the name, from the places of its letters
  const seen = () => run(`
    await sleep(1000); // A new tab grows to its width, slowly on a busy computer
    const out = {};
    for (const leaf of all().filter(pathOf)) {
      const el = leaf.tabHeaderInnerTitleEl;
      const box = el.getBoundingClientRect();
      if (box.width === 0) continue;
      const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      const range = document.createRange();
      let first = null, last = null;
      for (let node = walker.nextNode(); node; node = walker.nextNode()) for (let i = 0; i < node.length; i++) {
        range.setStart(node, i); range.setEnd(node, i + 1);
        const r = range.getBoundingClientRect();
        if (first === null) first = r;
        last = r;
      }
      out[pathOf(leaf)] = { cut: el.scrollWidth > el.clientWidth, start: first.left >= box.left - 1, end: last.right <= box.right + 1, dots: getComputedStyle(el).textOverflow, mask: getComputedStyle(el).webkitMaskImage };
    }
    return out;`);
  await run(`for (const path of ["work/${LONG}.md", "회의록/아주 긴 이름의 노트가 있으면 탭에서 어디가 잘리는지 보려고 만든 회의록 (최종) 2.md"]) await open(path)`);
  for (const [cut, at] of [["right", "start"], ["left", "end"]]) {
    await run(`await plugin.changeSettings({ cut: "${cut}" })`);
    const tabs = await seen();
    const long = Object.entries(tabs).filter(([path]) => /a name|아주/.test(path)).map(([, tab]) => tab);
    t.check(`a long name cut on the ${cut} shows its ${at}`, long.length === 2 && long.every((tab) => tab.cut && tab[at] && !tab[at === "start" ? "end" : "start"] && tab.dots === "ellipsis" && tab.mask === "none"), tabs);
    await picture(`3-cut-${cut}`);
    await run(`for (const leaf of all().filter((l) => pathOf(l) && !/a name|아주|2026|root/.test(pathOf(l)) && l.getRoot() === workspace.rootSplit).slice(0, 7)) { (window.__put ??= []).push(pathOf(leaf)); leaf.detach(); }`);
    await picture(`4-wide-${cut}`);
    await run(`for (const path of window.__put.splice(0)) await open(path)`);
  }
  await run(`await plugin.changeSettings({ cut: "right" })`);

  // Pinned, split, in a window of its own, at the side, stacked
  same("a pinned tab", await run(`const leaf = at("work/plan.md"); leaf.setPinned(true); await sleep(100); const name = nameOf(leaf); leaf.setPinned(false); return name`), "work/plan");
  same("a tab that goes from a file to something else", await run(`
    const leaf = await open("work/plan.md"); await leaf.setViewState({ type: "graph" }); await sleep(200);
    const out = [nameOf(leaf) === leaf.getDisplayText(), leaf.tabHeaderInnerTitleEl.matches(".tab-parent-folder")];
    leaf.detach();
    return out;`), [true, false]);
  same("a split", await run(`const leaf = await open("work/plan.md", "split"); const name = nameOf(leaf); leaf.detach(); return name`), "work/plan");
  same("another window", await run(`
    const leaf = workspace.openPopoutLeaf(); await leaf.openFile(vault.getFileByPath("work/plan.md")); await sleep(800);
    const el = leaf.tabHeaderInnerTitleEl;
    const out = [nameOf(leaf), el.ownerDocument !== document, el.ownerDocument.defaultView.getComputedStyle(el.querySelector(".tab-parent-folder-folders")).opacity];
    leaf.detach();
    return out;`), ["work/plan", true, "0.75"]);
  same("the sidebar", await run(`
    const leaf = workspace.getRightLeaf(false); await leaf.openFile(vault.getFileByPath("work/plan.md"), { active: false }); await sleep(200);
    const links = workspace.getRightLeaf(false); await links.setViewState({ type: "backlink", state: { file: "work/plan.md" } }); await sleep(200);
    const out = [nameOf(leaf), nameOf(links) === links.getDisplayText(), !links.tabHeaderInnerTitleEl.matches(".tab-parent-folder")];
    leaf.detach(); links.detach();
    return out;`), ["work/plan", true, true]);
  for (const cut of ["right", "left"]) {
    await run(`await plugin.changeSettings({ cut: "${cut}" }); const group = at("work/plan.md").parent; group.setStacked(true); workspace.setActiveLeaf(at("work/plan.md")); await sleep(500)`);
    await picture(`5-stacked-${cut}`);
  }
  await run(`at("work/plan.md").parent.setStacked(false); await plugin.changeSettings({ cut: "right" })`);

  // The list of the tabs of a group
  same("the list of tabs", await run(`
    document.querySelector(".mod-root .workspace-tab-header-tab-list .clickable-icon").click(); await sleep(300);
    const items = [...document.querySelectorAll(".menu .menu-item-title")].map((e) => e.textContent);
    return [items.includes("work/plan"), items.includes("root"), items.includes("plan"), all().some((l) => Object.hasOwn(l.view, "getDisplayText"))];`), [true, true, false, false]);
  await picture("6-list");
  await run(`document.querySelector(".mod-root .workspace-tab-header-tab-list .clickable-icon").click(); document.querySelectorAll(".menu").forEach((m) => m.remove())`);

  // Many tabs
  const cost = await run(`
    const tabs = [];
    for (let i = 0; i < 60; i++) tabs.push(await open(["work/plan.md", "root.md", "deep/one/zwei/three.md"][i % 3]));
    const time = () => { const from = performance.now(); for (let n = 0; n < 20; n++) for (const l of tabs) l.updateHeader(); return (performance.now() - from) / 20 / tabs.length; };
    time(); const on = time();
    await app.plugins.disablePlugin("${ID}"); time(); const off = time();
    const left = [names(), document.querySelectorAll(".tab-parent-folder").length];
    await app.plugins.enablePlugin("${ID}");
    const back = nameOf(tabs[0]);
    for (const l of tabs) l.detach();
    return { on, off, left, back };`);
  t.log(`ms for the name of a tab: ${cost.on.toFixed(4)}, without the plugin ${cost.off.toFixed(4)}`);
  t.check("the name of a tab is written in less than a tenth of a millisecond more", cost.on - cost.off < 0.1, cost);
  t.check("turned off, every name is as it was", cost.left[1] === 0 && Object.values(cost.left[0]).every((name) => !name.includes("/")), cost.left);
  same("turned on, the folders are there at once", cost.back, "work/plan");
  same("no errors", await run("return window.__errors"), []);

  // After a start: tabs whose content Obsidian has not loaded
  const again = async (reload) => {
    await run(`await workspace.saveLayout?.(); await sleep(500); setTimeout(() => ${reload}, 50)`);
    page.close();
    await sleep(1500);
    page = await app.connect();
    await ready(page);
  };
  await again("location.reload()");
  const deferred = await run(`
    const waiting = all().filter((l) => l.isDeferred && pathOf(l));
    const out = { count: waiting.length, names: Object.fromEntries(waiting.map((l) => [pathOf(l), nameOf(l)])) };
    const leaf = waiting.find((l) => pathOf(l) === "work/plan.md");
    await fileManager.renameFile(vault.getFolderByPath("work"), "arbeit"); await sleep(400);
    // Obsidian 1.13.4 does not tell such a tab: it keeps the old path until it is loaded, and the old name with it
    out.renamed = [leaf.isDeferred, nameOf(leaf) === pathOf(leaf).replace(/\\.md$/, ""), nameOf(leaf)];
    return out;`);
  t.check("tabs that are not loaded yet have their folders", deferred.count > 5 && deferred.names["work/plan.md"] === "work/plan" && deferred.names["root.md"] !== "/root", deferred);
  t.check("and the name says the path that the tab has after a folder is renamed", deferred.renamed[0] && deferred.renamed[1], deferred.renamed);
  t.log("a tab not loaded, after its folder was renamed:", deferred.renamed[2]);

  // The app of a phone, as far as the desktop app can be one
  await again("app.emulateMobile(true)");
  await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 800, deviceScaleFactor: 2, mobile: true });
  const phone = await run(`
    await sleep(500);
    for (const path of ["root.md", "arbeit/plan.md", "arbeit/${LONG}.md", "회의록/2026-12-28 (1).md"]) await open(path);
    app.mobileTabSwitcher.show(); await sleep(800);
    return [...document.querySelectorAll(".mobile-tab-title")].map((e) => e.textContent);`);
  t.check("the list of tabs on a phone", phone.includes("arbeit/plan") && phone.includes("root") && !phone.includes("plan"), phone);
  await picture("7-phone");
  same("turned off on a phone", await run(`
    app.mobileTabSwitcher.hide(); await sleep(500); await app.plugins.disablePlugin("${ID}"); await app.mobileTabSwitcher.show(); await sleep(500);
    return [...document.querySelectorAll(".mobile-tab-title")].filter((e) => e.textContent.includes("/")).length + document.querySelectorAll(".tab-parent-folder").length`), 0);
  same("no errors on a phone", await run("return window.__errors"), []);
} catch (error) {
  t.log("FAIL", error);
  t.failures.push(String(error));
} finally {
  app.stop();
}
writeFileSync(join(work, "result.json"), JSON.stringify(t.failures));
t.log(t.failures.length === 0 ? "all passed" : `${t.failures.length} failed`);
process.exit(t.failures.length === 0 ? 0 : 1);
