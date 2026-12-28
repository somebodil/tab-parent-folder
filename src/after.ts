/** Methods that can be followed, by their names. */
type Followed<K extends string> = Partial<Record<K, (...args: unknown[]) => unknown>>;

/**
 * Calls `then` each time after a method of an object, with what the method was called on. Returns how to end that.
 * Where there is no such method, as in a version of Obsidian that has changed, nothing happens.
 */
export function after<K extends string, T extends Followed<K>>(object: T, name: K, then: (self: T) => void): () => void {
	const original = object[name];
	if (typeof original !== 'function') return () => undefined;
	const own = Object.hasOwn(object, name);
	let ended = false;
	const followed = function (this: T, ...args: unknown[]): unknown {
		const result = original.apply(this, args);
		if (!ended) then(this);
		return result;
	};
	const methods = object as Followed<string>;
	methods[name] = followed;
	return () => {
		ended = true;
		// Another plugin may have put its own over this one. Then it stays under that, and does nothing.
		if (methods[name] !== followed) return;
		if (own) methods[name] = original;
		else delete methods[name];
	};
}
