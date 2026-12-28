import {strict as assert} from 'node:assert';
import {test} from 'node:test';
import {countIncompleteNodeTests} from './node-results.mjs';

test('Node summary with no incomplete tests is counted as zero', () => {
  assert.equal(countIncompleteNodeTests('✔ passed\nℹ cancelled 0\nℹ skipped 0\nℹ todo 0\n'), 0);
});

test('Node summary counts all incomplete tests, not summary lines', () => {
  assert.equal(countIncompleteNodeTests('ℹ cancelled 2\nℹ skipped 3\nℹ todo 4\n'), 9);
});

test('Node summary must include every incomplete count', () => {
  assert.throws(() => countIncompleteNodeTests('ℹ skipped 0\nℹ todo 0\n'), /missing cancelled/);
});
