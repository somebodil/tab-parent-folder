/** The nearest folders that the file of a path lies in, at most `levels` of them, from the outer one to the inner. */
export function foldersOf(path: string, levels: number): string[] {
	const folders = path.split('/').filter(Boolean).slice(0, -1);
	return folders.slice(Math.max(0, folders.length - levels));
}

/** Whether a tab says the name of its file and nothing else, with or without the extension. */
export function saysFile(text: string, path: string): boolean {
	const name = path.slice(path.lastIndexOf('/') + 1);
	const dot = name.lastIndexOf('.');
	return text !== '' && (text === name || (dot > 0 && text === name.slice(0, dot)));
}
