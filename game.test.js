import { test } from 'node:test';
import { deepStrictEqual, equal, ok } from 'node:assert/strict';
import { levelSettings, shuffledNumbers, rotateSection, newProgress, normalizeProgress, recordWin } from './game.js';

test('levels increase difficulty and alternate order', () => {
  const first = levelSettings(1);
  const last = levelSettings(20);
  ok(last.size > first.size);
  ok(last.seconds < first.seconds);
  equal(levelSettings(2).reverse, true);
  equal(levelSettings(3).reverse, false);
  equal(levelSettings(8).rotation, 0);
  ok(levelSettings(9).rotation > 0);
  ok(last.rotation < levelSettings(9).rotation);
  ok(last.mistakes < first.mistakes);
});

test('shuffling retains every number and rotation affects only the section', () => {
  const numbers = shuffledNumbers(3, () => 0);
  deepStrictEqual([...numbers].sort((a, b) => a - b), [1, 2, 3, 4, 5, 6, 7, 8, 9]);
  deepStrictEqual(rotateSection([1, 2, 3, 4, 5, 6, 7, 8, 9], 3), [4, 1, 3, 5, 2, 6, 7, 8, 9]);
});

test('wins unlock levels and count only one streak day per UTC date', () => {
  let state = recordWin(newProgress(), 1, 100, new Date('2026-01-01T23:59:00Z')).progress;
  equal(state.level, 2);
  state = recordWin(state, 1, 20, new Date('2026-01-01T23:59:30Z')).progress;
  equal(state.streak, 1);
  equal(state.activeDays, 1);
  equal(state.score, 120);
  state = recordWin(state, 2, 100, new Date('2026-01-02T00:00:00Z')).progress;
  equal(state.streak, 2);
  state = recordWin(state, 3, 100, new Date('2026-01-03T00:00:00Z')).progress;
  equal(state.freezes, 1);
  equal(state.level, 4);
});

test('freeze protects exactly one missed day; longer gaps or disabled protection reset streak', () => {
  const state = { ...newProgress(), streak: 3, activeDays: 3, lastPlayed: '2026-01-03', freezes: 1 };
  const protectedWin = recordWin(state, 1, 10, new Date('2026-01-05T00:00:00Z'));
  equal(protectedWin.progress.streak, 4);
  equal(protectedWin.progress.freezes, 0);
  equal(protectedWin.usedFreeze, true);
  equal(recordWin(state, 1, 10, new Date('2026-01-06T00:00:00Z')).progress.streak, 1);
  equal(recordWin({ ...state, autoFreeze: false }, 1, 10, new Date('2026-01-05T00:00:00Z')).progress.streak, 1);
});

test('progress is bounded and level 20 stays unlocked', () => {
  equal(normalizeProgress({ level: 99, freezes: -1 }).level, 1);
  equal(normalizeProgress({ level: 99, freezes: -1 }).freezes, 0);
  equal(recordWin({ ...newProgress(), level: 20 }, 20, 1).progress.level, 20);
});
