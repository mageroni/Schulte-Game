export const MAX_LEVEL = 20;

export function levelSettings(level) {
  const n = Math.max(1, Math.min(MAX_LEVEL, Math.floor(level)));
  return {
    size: Math.min(7, 3 + Math.floor((n - 1) / 4)),
    seconds: Math.max(2, 7 - Math.floor((n - 1) / 4)),
    reverse: n % 2 === 0,
    rotation: n >= 9 ? (n >= 17 ? 3000 : 5000) : 0,
    mistakes: n >= 13 ? 2 : 3
  };
}

export function shuffledNumbers(size, random = Math.random) {
  const numbers = Array.from({ length: size * size }, (_, i) => i + 1);
  for (let i = numbers.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [numbers[i], numbers[j]] = [numbers[j], numbers[i]];
  }
  return numbers;
}

// Rotate the upper-left 2×2 section without changing the other cells.
export function rotateSection(numbers, size) {
  const result = [...numbers];
  [result[0], result[1], result[size + 1], result[size]] =
    [numbers[size], numbers[0], numbers[1], numbers[size + 1]];
  return result;
}

export function newProgress() {
  return { level: 1, score: 0, streak: 0, lastPlayed: null, freezes: 0, activeDays: 0, autoFreeze: true };
}

export function normalizeProgress(value) {
  const defaults = newProgress();
  if (!value || typeof value !== 'object') return defaults;
  const integer = (v, min, max) => Number.isInteger(v) && v >= min && v <= max;
  return {
    level: integer(value.level, 1, MAX_LEVEL) ? value.level : defaults.level,
    score: integer(value.score, 0, Number.MAX_SAFE_INTEGER) ? value.score : 0,
    streak: integer(value.streak, 0, Number.MAX_SAFE_INTEGER) ? value.streak : 0,
    lastPlayed: typeof value.lastPlayed === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value.lastPlayed) && !Number.isNaN(Date.parse(`${value.lastPlayed}T00:00:00Z`)) ? value.lastPlayed : null,
    freezes: integer(value.freezes, 0, 2) ? value.freezes : 0,
    activeDays: integer(value.activeDays, 0, Number.MAX_SAFE_INTEGER) ? value.activeDays : 0,
    autoFreeze: typeof value.autoFreeze === 'boolean' ? value.autoFreeze : true
  };
}

export function recordWin(progress, level, points, date = new Date()) {
  const next = { ...normalizeProgress(progress) };
  const today = date.toISOString().slice(0, 10);
  const days = next.lastPlayed === null ? null :
    Math.round((Date.parse(`${today}T00:00:00Z`) - Date.parse(`${next.lastPlayed}T00:00:00Z`)) / 86400000);
  let usedFreeze = false;
  let earnedFreeze = false;
  if (days === null || days > 0) {
    if (days === 1) next.streak++;
    else if (days === 2 && next.autoFreeze && next.freezes > 0) {
      next.freezes--;
      next.streak++;
      usedFreeze = true;
    } else next.streak = 1;
    next.lastPlayed = today;
    next.activeDays++;
    if (next.activeDays % 3 === 0 && next.freezes < 2) {
      next.freezes++;
      earnedFreeze = true;
    }
  }
  next.score += points;
  next.level = Math.max(next.level, Math.min(MAX_LEVEL, level + 1));
  return { progress: next, usedFreeze, earnedFreeze };
}
