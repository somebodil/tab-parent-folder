import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { foldersOf, saysFile } from './folders.ts';

describe('foldersOf', () => {
	it('takes the nearest folders, the outer one first', () => {
		assert.deepEqual(foldersOf('a/b/c/note.md', 1), ['c']);
		assert.deepEqual(foldersOf('a/b/c/note.md', 2), ['b', 'c']);
	});
	it('takes as many as there are', () => {
		assert.deepEqual(foldersOf('a/note.md', 9), ['a']);
		assert.deepEqual(foldersOf('note.md', 1), []);
		assert.deepEqual(foldersOf('a/b/note.md', 0), []);
	});
	it('takes the path of a file outside the vault', () => {
		assert.deepEqual(foldersOf('/home/me/note.md', 1), ['me']);
		assert.deepEqual(foldersOf('/note.md', 1), []);
	});
});

describe('saysFile', () => {
	it('knows the name with and without the extension', () => {
		assert.equal(saysFile('note', 'a/note.md'), true);
		assert.equal(saysFile('a.ts', 'src/a.ts'), true);
		assert.equal(saysFile('v1.2 plan', 'a/v1.2 plan.md'), true);
		assert.equal(saysFile('.gitignore', 'a/.gitignore'), true);
	});
	it('leaves out what says more or something else', () => {
		assert.equal(saysFile('Backlinks for note', 'a/note.md'), false);
		assert.equal(saysFile('Outline', 'a/note.md'), false);
		assert.equal(saysFile('', 'a/.gitignore'), false);
	});
});
