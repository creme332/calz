import assert from 'node:assert/strict';
import { test } from 'node:test';
import { openDatabase } from '../../src/infrastructure/database.ts';

test('waits up to 5 seconds for a write lock held by another process', () => {
  const row = openDatabase(':memory:').prepare('PRAGMA busy_timeout').get();
  assert.equal(row?.timeout, 5000);
});
