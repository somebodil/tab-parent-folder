import { PluginSettingTab } from 'obsidian';
import type { App, Plugin, SettingDefinitionItem } from 'obsidian';

export interface Settings {
	/** How many folders are shown, from the one that the file is in outwards. */
	readonly levels: number;
	/** The end at which a name is cut that is longer than its tab. */
	readonly cut: 'right' | 'left';
}

export const DEFAULT_SETTINGS: Settings = { levels: 1, cut: 'right' };

/** The plugin, as far as the settings tab needs it. */
interface SettingsOwner extends Plugin {
	readonly settings: Settings;
	changeSettings(changed: Partial<Settings>): Promise<void>;
}

export class SettingsPage extends PluginSettingTab {
	private readonly owner: SettingsOwner;

	constructor(app: App, owner: SettingsOwner) {
		super(app, owner);
		this.owner = owner;
	}

	override getControlValue(key: string): unknown {
		return this.owner.settings[key as keyof Settings];
	}

	override setControlValue(key: string, value: unknown): Promise<void> {
		return this.owner.changeSettings({ [key]: value });
	}

	override getSettingDefinitions(): SettingDefinitionItem[] {
		return [
			{
				name: 'Folders to show',
				desc: 'How many folders stand before the name of the file: 1 for the one it is in, 2 for the one around that as well, 0 for none.',
				control: { type: 'slider', key: 'levels', defaultValue: DEFAULT_SETTINGS.levels, min: 0, max: 10, step: 1 },
			},
			{
				name: 'Cut long names',
				desc: 'Where the … goes when folder and name are longer than the tab.',
				control: {
					type: 'dropdown',
					key: 'cut',
					defaultValue: DEFAULT_SETTINGS.cut,
					options: { right: 'On the right: folder/the begi…', left: 'On the left: …der/the name' },
				},
			},
		];
	}
}
