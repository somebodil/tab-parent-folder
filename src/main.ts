import { Plugin, WorkspaceLeaf } from 'obsidian';
import type { App } from 'obsidian';
import { after } from './after';
import { foldersOf, saysFile } from './folders';
import { DEFAULT_SETTINGS, SettingsPage } from './settings';
import type { Settings } from './settings';

// What Obsidian does not document. All of it may be missing: then the tabs keep the names that Obsidian gives them.

/** A tab, which writes its name into its header at each change. */
type Tab = WorkspaceLeaf & {
	tabHeaderEl?: HTMLElement;
	tabHeaderInnerTitleEl?: HTMLElement;
	updateHeader?(): void;
};

/** The list of the open tabs on a phone, which writes their names when it is shown. */
interface PhoneTabs {
	tabPreviews?: Map<string, { leaf: WorkspaceLeaf; titleEl: HTMLElement }>;
	render?(): void;
}

declare module 'obsidian' {
	interface Workspace {
		/** The menu of a group of tabs is made, and the names of the tabs come into it next. */
		on(name: 'tab-group-menu', callback: (menu: Menu, group: WorkspaceLeaf['parent']) => void): EventRef;
	}
}

/** Takes off what `write` marks an element with. Obsidian writes only its text anew. */
const clear = (titleEl: HTMLElement): void => titleEl.removeClass('tab-parent-folder', 'mod-cut-left');

/** What `styles.css` reads the greatest width of a tab from. On each tab, so it is there in every window. */
const MAX_WIDTH = '--tab-parent-folder-max-width';

export default class TabParentFolderPlugin extends Plugin {
	override settings = DEFAULT_SETTINGS;

	override async onload(): Promise<void> {
		await this.readSettings();
		this.addSettingTab(new SettingsPage(this.app, this));
		// Registered first, so it runs last: the names of Obsidian come back when nothing follows it any more.
		this.register(() => {
			this.writeAll();
			this.app.workspace.iterateAllLeaves((tab: Tab) => {
				tab.tabHeaderEl?.style.removeProperty(MAX_WIDTH);
				if (tab.tabHeaderInnerTitleEl) clear(tab.tabHeaderInnerTitleEl);
			});
		});
		this.register(after(WorkspaceLeaf.prototype as Tab, 'updateHeader', (tab) => {
			tab.tabHeaderEl?.style.setProperty(MAX_WIDTH, `${this.settings.maxWidth}px`);
			if (tab.tabHeaderInnerTitleEl) this.write(tab, tab.tabHeaderInnerTitleEl);
		}));
		const phone = (this.app as App & { mobileTabSwitcher?: PhoneTabs | null }).mobileTabSwitcher;
		if (phone) {
			this.register(() => { for (const { titleEl } of phone.tabPreviews?.values() ?? []) clear(titleEl); });
			this.register(after(phone, 'render', ({ tabPreviews }) => {
				for (const { leaf, titleEl } of tabPreviews?.values() ?? []) this.write(leaf, titleEl);
			}));
		}
		this.registerEvent(this.app.workspace.on('tab-group-menu', (_menu, group) => this.nameInMenu(group)));
		this.writeAll();
	}

	/** Obsidian calls this when sync or another program has written the settings file. */
	override async onExternalSettingsChange(): Promise<void> {
		await this.readSettings();
		this.writeAll();
	}

	changeSettings(changed: Partial<Settings>): Promise<void> {
		this.settings = { ...this.settings, ...changed };
		this.writeAll();
		return this.saveData(this.settings);
	}

	private async readSettings(): Promise<void> {
		this.settings = { ...DEFAULT_SETTINGS, ...await this.loadData() as Partial<Settings> | null };
	}

	/** Has every tab write its name anew. */
	private writeAll(): void {
		this.app.workspace.iterateAllLeaves((tab: Tab) => { tab.updateHeader?.(); });
	}

	/**
	 * The folders to show before what a tab says, or null for a tab that says something other than the name of its
	 * file. The path comes from the state, which a tab has also before Obsidian loads what is in it.
	 */
	private foldersBefore(tab: WorkspaceLeaf, says: string): string[] | null {
		const path = tab.view?.getState().file;
		return typeof path === 'string' && saysFile(says, path) ? foldersOf(path, this.settings.levels) : null;
	}

	/** Writes the name of a tab into an element that has it without the folders. */
	private write(tab: WorkspaceLeaf, titleEl: HTMLElement): void {
		const says = tab.getDisplayText();
		const folders = this.foldersBefore(tab, says);
		clear(titleEl);
		if (!folders) return;
		titleEl.empty();
		titleEl.addClass('tab-parent-folder');
		titleEl.toggleClass('mod-cut-left', this.settings.cut === 'left');
		// `bdi`: a name that is written from right to left stays in its place among the others.
		titleEl.createSpan({ cls: 'tab-parent-folder-whole' }, (whole) => {
			if (folders.length > 0) {
				whole.createSpan({ cls: 'tab-parent-folder-folders' }, (before) => {
					for (const folder of folders) {
						before.createEl('bdi', { text: folder });
						before.appendText('/');
					}
				});
			}
			whole.createEl('bdi', { text: says });
		});
	}

	/** Has the tabs of a group say their folders, too, until the menu that is being made has asked them. */
	private nameInMenu(group: WorkspaceLeaf['parent']): void {
		this.app.workspace.iterateAllLeaves((tab) => {
			const { view } = tab;
			if (tab.parent !== group || !view || Object.hasOwn(view, 'getDisplayText')) return;
			const says = tab.getDisplayText();
			const folders = this.foldersBefore(tab, says);
			if (!folders) return;
			view.getDisplayText = () => [...folders, says].join('/');
			queueMicrotask(() => Reflect.deleteProperty(view, 'getDisplayText'));
		});
	}
}
