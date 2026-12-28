import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { after } from './after.ts';

interface Counter {
	count: number;
	add: (this: Counter, ...by: unknown[]) => unknown;
}

const counter = (): Counter => ({ count: 0, add(...by) { return this.count += Number(by[0]); } });

describe('after', () => {
	it('follows the method, and gives back what it returns', () => {
		const object = counter();
		const seen: number[] = [];
		after(object, 'add', (self) => seen.push(self.count));
		assert.equal(object.add(2), 2);
		assert.deepEqual(seen, [2]);
	});
	it('leaves the object as it was', () => {
		const object = counter();
		const original = object.add;
		after(object, 'add', () => undefined)();
		assert.equal(object.add, original);
		const heir = Object.create(object) as Counter;
		after(heir, 'add', () => undefined)();
		assert.equal(Object.hasOwn(heir, 'add'), false);
	});
	it('ends also under what another has put over it, which stays', () => {
		const object = counter();
		let seen = 0;
		const end = after(object, 'add', () => seen++);
		const under = object.add;
		const over = function (this: Counter, ...by: unknown[]) { return under.apply(this, by); };
		object.add = over;
		end();
		assert.equal(object.add(1), 1);
		assert.equal(seen, 0);
		assert.equal(object.add, over);
	});
	it('does nothing where there is no such method', () => {
		const object: { gone?: (...args: unknown[]) => unknown } = {};
		after(object, 'gone', () => undefined)();
		assert.deepEqual(object, {});
	});
});
