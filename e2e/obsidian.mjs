// What the tests inside Obsidian share: a vault made for the test, the desktop app of Obsidian on it with a
// debugging port, and ways to ask the app things and to check what came out.
import { execFileSync, spawn } from "node:child_process";
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";

export const ID = "tab-parent-folder";
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export function testVault(work, label) {
  rmSync(work, { recursive: true, force: true });
  const vault = join(work, "vault");
  const log = (...parts) => console.log(`[${label}]`, ...parts);
  const failures = [];
  return {
    vault,
    log,
    failures,
    write(file, content) {
      mkdirSync(join(vault, file, ".."), { recursive: true });
      writeFileSync(join(vault, file), content);
    },
    check(what, ok, detail) {
      log(ok ? "ok  " : "FAIL", what, ok ? "" : JSON.stringify(detail)?.slice(0, 600));
      if (!ok) failures.push(what);
    },
    same(what, is, wanted) {
      this.check(what, JSON.stringify(is) === JSON.stringify(wanted), { is, wanted });
    },
    end() {
      log(failures.length === 0 ? "all passed" : `${failures.length} failed`);
      process.exit(failures.length === 0 ? 0 : 1);
    },
  };
}

// Puts the plugin into the vault, beside the settings and plugins of another vault if there are any, opens the vault in
// Obsidian, and returns the app and a way to stop it
export function openObsidian(t, { work, pluginDir, obsidian, settings }) {
  if (settings) cpSync(settings, join(t.vault, ".obsidian"), { recursive: true });
  const kept = (file, without) => settings && existsSync(join(settings, file)) ? JSON.parse(readFileSync(join(settings, file), "utf8")) : without;
  t.write(".obsidian/community-plugins.json", JSON.stringify([...new Set([...kept("community-plugins.json", []), ID])]));
  t.write(".obsidian/app.json", JSON.stringify({ ...kept("app.json", {}), nativeMenus: false, settingsPopoutWindow: false }));
  for (const file of ["main.js", "manifest.json", "styles.css"]) {
    t.write(`.obsidian/plugins/${ID}/${file}`, readFileSync(join(pluginDir, file)));
  }
  const profile = join(work, "profile");
  mkdirSync(profile, { recursive: true });
  writeFileSync(join(profile, "obsidian.json"), JSON.stringify({ vaults: { e2e0000000000004: { path: t.vault, ts: Date.now(), open: true } }, updateDisabled: true }));
  const child = spawn(obsidian, [`--user-data-dir=${profile}`, "--remote-debugging-port=0", "--remote-allow-origins=*", "--disable-renderer-backgrounding", "--disable-background-timer-throttling", "--disable-backgrounding-occluded-windows", "--no-first-run"], { stdio: "ignore", detached: true });
  return {
    connect: () => connect(profile),
    // Keeps the window of the test out of the way, clear as glass: a minimized one is not drawn, and gives no screenshot.
    // Linux has no such windows, and there it would not be drawn either
    hide: (page) =>
      process.platform !== "linux" && page.eval(`(async () => {
        while (!require("electron").remote) await new Promise((r) => setTimeout(r, 20));
        const win = require("electron").remote.getCurrentWindow();
        win.setOpacity(0);
        win.setIgnoreMouseEvents(true);
        win.showInactive();
        return true;
      })()`),
    stop() {
      try {
        if (process.platform === "win32") execFileSync("taskkill", ["/PID", String(child.pid), "/F"], { stdio: "ignore" });
        else process.kill(-child.pid, "SIGKILL");
      } catch {}
    },
  };
}

// Connects to the page of Obsidian behind its debugging port: a free one that it has taken itself, and written into its
// profile, so that several can run side by side
async function connect(profile) {
  for (let i = 0; i < 240; i++) {
    try {
      const [port] = readFileSync(join(profile, "DevToolsActivePort"), "utf8").split("\n");
      const list = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
      const target = list.find((t) => t.type === "page" && t.url.startsWith("app://obsidian.md/index.html"));
      if (target?.webSocketDebuggerUrl) {
        return await new Promise((resolve, reject) => {
          const ws = new WebSocket(target.webSocketDebuggerUrl);
          let id = 0;
          const waiting = new Map();
          ws.onmessage = (event) => {
            const msg = JSON.parse(event.data);
            if (msg.id !== undefined && waiting.has(msg.id)) {
              waiting.get(msg.id)(msg);
              waiting.delete(msg.id);
            }
          };
          ws.onerror = reject;
          const send = async (method, params) => {
            const n = ++id;
            const answer = new Promise((r) => waiting.set(n, r));
            ws.send(JSON.stringify({ id: n, method, params }));
            const msg = await answer;
            if (msg.error) throw new Error(JSON.stringify(msg.error));
            return msg.result;
          };
          ws.onopen = () =>
            resolve({
              async eval(expression) {
                const ask = () => send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
                // On Windows the page may load once more at the start
                const result = await ask().catch((error) => String(error).includes("context was destroyed") ? sleep(1000).then(ask) : Promise.reject(error));
                if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description ?? JSON.stringify(result.exceptionDetails));
                return result.result.value;
              },
              send,
              async screenshot(file) {
                const result = await send("Page.captureScreenshot", { format: "png" });
                writeFileSync(file, Buffer.from(result.data, "base64"));
              },
              close: () => ws.close(),
            });
        });
      }
    } catch {
      // not yet
    }
    await sleep(250);
  }
  throw new Error("Obsidian did not open the vault");
}

// Waits for the vault, says yes to trusting its author, and turns the plugin on.
export const ready = (page) =>
  page.eval(`(async () => {
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    while (typeof app === "undefined" || !app.workspace || !app.vault) await sleep(50);
    await new Promise((r) => app.workspace.onLayoutReady(r));
    const close = () => document.querySelectorAll(".modal-container .modal-close-button").forEach((b) => b.click());
    for (let i = 0; i < 30; i++) {
      const trust = [...document.querySelectorAll(".modal-container button")].find((b) => b.textContent === "Trust author and enable plugins");
      if (trust) { trust.click(); await sleep(500); break; }
      await sleep(100);
    }
    close();
    // Obsidian loads the plugin itself after the trust. Loading it here as well while that runs makes
    // two of it: Obsidian checks for a loaded one before it reads main.js, and keeps the second.
    for (let i = 0; i < 50 && !app.plugins.plugins["${ID}"]; i++) await sleep(100);
    if (!app.plugins.plugins["${ID}"]) {
      await app.plugins.loadManifests();
      await app.plugins.setEnable(true);
      if (!app.plugins.plugins["${ID}"]) await app.plugins.enablePlugin("${ID}");
    }
    close();
    await sleep(500);
    window.__errors = [];
    window.addEventListener("error", (e) => window.__errors.push(String(e.message)));
    window.addEventListener("unhandledrejection", (e) => window.__errors.push(String(e.reason)));
    return Object.keys(app.plugins.plugins);
  })()`);

// Runs the body of a function in the page, with what the tests ask for at hand
export const ask = (page, body) => page.eval(`(async () => {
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
