# tab-parent-folder

A plugin for [Obsidian](https://obsidian.md) that shows the folder of a file in the name of its tab: `work/plan` and `home/plan` instead of `plan` twice. It also makes each tab as wide as its name, up to a width that you choose.

![The same tabs without the plugin, with it, and with long names cut on the left](docs/tabs.png)

It works in every tab that shows a file (notes, canvases, bases, images, PDFs), in the sidebars, in other windows, in stacked tabs, in the list of the tabs of a group, and in the list of open tabs on a phone. The folder is a little fainter than the name. A file that is in no folder has only its name.

The tabs of the editors, in every window, are as wide as their names need. A long name gets the room that short ones leave, up to 450 pixels, where Obsidian makes all tabs equally wide and stops at 320. Where there is no room for all tabs, the widest become narrower first. This is so for tabs without a file, too. The sidebars, stacked tabs, and the list of tabs on a phone keep their widths.

Only what the tabs show changes. Your files, the saved layout, and the history of a tab stay as Obsidian writes them, and when you turn the plugin off, the tabs have their own names and widths again at once.

## Settings

| Setting | What it does | Default |
| --- | --- | --- |
| Folders to show | How many folders stand before the name: `1` for the one the file is in, `2` for the one around that as well, `0` for none. A file with fewer folders shows those it has. | `1` |
| Widest tab | How many pixels wide a tab may become, from `100` to `1000`. | `450` |
| Cut long names | Where the … goes when folder and name are longer than the tab: on the right (`folder/the na…`) or on the left (`…der/the name`). | On the right |

A change shows in the open tabs at once.

## Limits

- The title of the window and the picture under the mouse while you drag a tab show the name alone.
- A tab that says something other than the name of its file, such as **Backlinks for plan**, or a tab that another plugin has given a name, stays as it is.
- Obsidian has no documented way to name a tab or to set its width. If a later version changes how it does that, the tabs show the names and widths of Obsidian until the plugin is mended.
- With very many tabs open, all of them become narrow, whatever the settings say.
- A theme or a CSS snippet that sets the width of tabs itself may win over this plugin, or lose to it.
- In Obsidian 1.13.4, a tab from before a restart that you have not opened yet keeps its old name when its folder is renamed, with this plugin and without it. In 1.16.2 it follows.

## Requirements

- Obsidian 1.13.4 or later, on a computer, a phone or a tablet

## Installation

tab-parent-folder is in the community plugin directory of Obsidian.

1. In Obsidian, go to **Settings → Community plugins**. If community plugins are still turned off, turn them on.
2. Select **Browse** and search for **tab-parent-folder**.
3. Select **Install**, and then **Enable**.

Obsidian tells you when there is a newer version, and installs it for you.

### By hand

1. Download `main.js`, `manifest.json`, and `styles.css` from the [latest release](https://github.com/somebodil/tab-parent-folder/releases/latest).
2. In your vault, create the folder `.obsidian/plugins/tab-parent-folder/` and put the three files in it. `.obsidian` is a hidden folder.
3. Restart Obsidian.
4. Go to **Settings → Community plugins** and switch on **tab-parent-folder** in the list of installed plugins.

To update, replace the three files with the ones from a newer release and restart Obsidian.

## Similar plugins

These also put folders into the names of tabs. As of December 2026:

- [Tab File Path](https://github.com/johnburnett/obsidian-tab-file-path) shows the whole path, in the tabs of notes that have the same name as another open one.
- [Unique Tab Labels](https://github.com/stephencarboni/obsidian-unique-tab-labels) adds as many folders as it takes to make the names of the open tabs differ.
- [Path in Tab Title](https://github.com/d9k/obsidian-path-in-tab-title) shows the folder after the name, in the tab you are in.
- [Tab Title](https://github.com/bridger-herman/obsidian-tab-title-plugin) shows the whole path in the tabs of notes, and can shorten it in the middle to a number of characters.

This one always shows the number of folders you choose, before the name, in the tab of any file, and cuts what does not fit on the side you choose.

## Development

```sh
npm install
npm run check   # types, lint, unit tests
npm run build   # main.js
```

`node e2e/tabs.mjs <work folder> . <Obsidian program> <label>` tries the names in the desktop app, in a vault and a profile of its own, and leaves pictures in the work folder. `e2e/widths.mjs`, called the same way, tries the widths; the two can run side by side, each in a work folder of its own. They pass in Obsidian 1.13.4 and 1.16.2 on macOS, there also with the app switched to its layout for a phone (the names) and for a tablet (the widths). The names were also tried by hand in the Android app, version 1.15.1.

## License

[MIT](LICENSE)
