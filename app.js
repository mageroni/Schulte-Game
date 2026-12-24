import { MAX_LEVEL, levelSettings, shuffledNumbers, rotateSection, newProgress, normalizeProgress, recordWin } from './game.js';
import { firebaseConfig } from './firebase-config.js';

const $ = id => document.getElementById(id);
const elements = Object.fromEntries([
  'level-stat', 'score-stat', 'streak-stat', 'freeze-stat', 'level-title', 'level-select',
  'rules', 'target', 'timer', 'mistakes', 'board', 'message', 'start', 'auto-freeze',
  'account-status', 'account', 'retry'
].map(id => [id, $(id)]));

let progress = loadLocal('guest');
let storageKey = 'guest';
let account = null;
let cloud = null;
let busy = false;
let unsaved = false;
let game = null;
let interval = null;

function loadLocal(key) {
  try { return normalizeProgress(JSON.parse(localStorage.getItem(`schulte:${key}`))); }
  catch { return newProgress(); }
}

function saveLocal() {
  try { localStorage.setItem(`schulte:${storageKey}`, JSON.stringify(progress)); return true; }
  catch { return false; }
}

async function saveProgress() {
  const localSaved = saveLocal();
  if (!account || !cloud) {
    if (!localSaved) elements.message.textContent = 'Progress could not be saved in this browser.';
    return;
  }
  busy = true;
  updateControls();
  try {
    await cloud.setDoc(cloud.doc(cloud.db, 'users', account.uid), progress);
    unsaved = false;
    elements['account-status'].textContent = `Signed in as ${account.displayName || account.email || 'Google user'}. Progress synced.`;
  } catch {
    unsaved = true;
    elements['account-status'].textContent = 'Could not sync progress. Retry before continuing or signing out.';
  } finally {
    busy = false;
    updateControls();
  }
}

function updateControls() {
  elements['level-select'].disabled = Boolean(game) || busy || unsaved;
  elements['auto-freeze'].disabled = Boolean(game) || busy || unsaved;
  elements.account.disabled = Boolean(game) || busy || unsaved;
  elements.start.disabled = busy || unsaved;
  elements.retry.hidden = !unsaved;
  elements.retry.disabled = busy;
}

function renderProgress() {
  elements['level-stat'].textContent = `Level ${progress.level}`;
  elements['score-stat'].textContent = progress.score.toLocaleString();
  elements['streak-stat'].textContent = progress.streak;
  elements['freeze-stat'].textContent = `${progress.freezes} / 2`;
  elements['auto-freeze'].checked = progress.autoFreeze;
  const selected = Math.min(Number(elements['level-select'].value) || progress.level, progress.level);
  elements['level-select'].replaceChildren(...Array.from({ length: progress.level }, (_, i) => {
    const option = document.createElement('option');
    option.value = i + 1;
    option.textContent = `${i + 1}`;
    return option;
  }));
  elements['level-select'].value = selected;
  describeLevel();
  updateControls();
}

function describeLevel() {
  const level = Number(elements['level-select'].value);
  const settings = levelSettings(level);
  elements['level-title'].textContent = `Level ${level}`;
  elements.rules.textContent = `${settings.size} × ${settings.size} numbers · ${settings.seconds} seconds per number · ${settings.reverse ? 'descending' : 'ascending'} order · ${settings.mistakes} mistakes allowed${settings.rotation ? ` · top-left 2 × 2 rotates every ${settings.rotation / 1000}s` : ''}.`;
}

function renderBoard() {
  const focused = document.activeElement?.dataset.number;
  elements.board.style.setProperty('--size', game.settings.size);
  elements.board.replaceChildren(...game.numbers.map(number => {
    const button = document.createElement('button');
    button.className = `tile${game.found.has(number) ? ' found' : ''}`;
    button.type = 'button';
    button.textContent = number;
    button.dataset.number = number;
    button.disabled = game.found.has(number);
    button.addEventListener('click', () => selectNumber(number));
    return button;
  }));
  if (focused) elements.board.querySelector(`[data-number="${focused}"]`)?.focus();
}

function startGame() {
  if (game) {
    endGame('Level stopped. Try again when you are ready.');
    return;
  }
  const level = Number(elements['level-select'].value);
  const settings = levelSettings(level);
  const now = performance.now();
  game = {
    level, settings, numbers: shuffledNumbers(settings.size), found: new Set(),
    target: settings.reverse ? settings.size ** 2 : 1,
    mistakes: 0, deadline: now + settings.seconds * 1000,
    nextRotation: now + settings.rotation
  };
  elements.start.textContent = 'Give up';
  elements.message.textContent = 'Find the highlighted target before the time runs out.';
  elements.target.textContent = game.target;
  elements.mistakes.textContent = `0 / ${settings.mistakes}`;
  elements.timer.textContent = `${settings.seconds.toFixed(1)}s`;
  renderBoard();
  updateControls();
  interval = setInterval(tick, 100);
}

function tick() {
  if (!game) return;
  const now = performance.now();
  if (now >= game.deadline) {
    endGame('Time is up. Give this level another try.');
    return;
  }
  elements.timer.textContent = `${((game.deadline - now) / 1000).toFixed(1)}s`;
  if (game.settings.rotation && now >= game.nextRotation) {
    const rotations = Math.floor((now - game.nextRotation) / game.settings.rotation) + 1;
    for (let i = 0; i < rotations % 4; i++) game.numbers = rotateSection(game.numbers, game.settings.size);
    game.nextRotation += rotations * game.settings.rotation;
    renderBoard();
  }
}

function selectNumber(number) {
  if (!game) return;
  if (performance.now() >= game.deadline) {
    endGame('Time is up. Give this level another try.');
    return;
  }
  if (number !== game.target) {
    game.mistakes++;
    elements.mistakes.textContent = `${game.mistakes} / ${game.settings.mistakes}`;
    if (game.mistakes >= game.settings.mistakes) endGame('Too many mistakes. Try again!');
    else elements.message.textContent = `Not quite. Find ${game.target}.`;
    return;
  }
  game.found.add(number);
  if (game.found.size === game.numbers.length) {
    const { level, settings, mistakes } = game;
    const result = recordWin(progress, level, settings.size ** 2 * 10 + (settings.mistakes - mistakes) * 5);
    progress = result.progress;
    endGame(`Level complete!${result.usedFreeze ? ' A freeze protected your streak.' : ''}${result.earnedFreeze ? ' You earned a streak freeze!' : ''}${level === MAX_LEVEL ? ' You completed all levels!' : ''}`);
    elements['level-select'].value = progress.level;
    renderProgress();
    void saveProgress();
    return;
  }
  game.target += game.settings.reverse ? -1 : 1;
  game.deadline = performance.now() + game.settings.seconds * 1000;
  elements.target.textContent = game.target;
  elements.message.textContent = 'Nice! Keep going.';
  renderBoard();
}

function endGame(message) {
  clearInterval(interval);
  interval = null;
  game = null;
  elements.board.replaceChildren();
  elements.target.textContent = '—';
  elements.timer.textContent = '—';
  elements.mistakes.textContent = '—';
  elements.message.textContent = message;
  elements.start.textContent = 'Start level';
  updateControls();
}

elements.start.addEventListener('click', startGame);
elements['level-select'].addEventListener('change', describeLevel);
elements['auto-freeze'].addEventListener('change', () => {
  progress.autoFreeze = elements['auto-freeze'].checked;
  void saveProgress();
});
elements.retry.addEventListener('click', () => void saveProgress());
renderProgress();

async function initAccounts() {
  if (!firebaseConfig.apiKey || !firebaseConfig.authDomain || !firebaseConfig.projectId || !firebaseConfig.appId) return;
  busy = true;
  updateControls();
  try {
    const [{ initializeApp }, auth, firestore] = await Promise.all([
      import('https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js'),
      import('https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js'),
      import('https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js')
    ]);
    const app = initializeApp(firebaseConfig);
    const authInstance = auth.getAuth(app);
    cloud = { ...firestore, db: firestore.getFirestore(app) };
    elements.account.hidden = false;
    elements.account.addEventListener('click', async () => {
      busy = true;
      updateControls();
      try {
        if (account) await auth.signOut(authInstance);
        else await auth.signInWithPopup(authInstance, new auth.GoogleAuthProvider());
      } catch {
        elements['account-status'].textContent = 'Sign-in or sign-out failed. Please try again.';
        busy = false;
        updateControls();
      }
    });
    auth.onAuthStateChanged(authInstance, async user => {
      busy = true;
      if (game) endGame('Your account changed. Start the level again.');
      updateControls();
      account = user;
      storageKey = user ? `user:${user.uid}` : 'guest';
      unsaved = false;
      if (user) {
        try {
          const snapshot = await cloud.getDoc(cloud.doc(cloud.db, 'users', user.uid));
          progress = snapshot.exists() ? normalizeProgress(snapshot.data()) : newProgress();
          saveLocal();
          elements['account-status'].textContent = `Signed in as ${user.displayName || user.email || 'Google user'}.`;
        } catch {
          progress = loadLocal(storageKey);
          unsaved = true;
          elements['account-status'].textContent = 'Could not load cloud progress. Reconnect and reload before playing.';
          // Retrying a failed read must not overwrite progress stored in the cloud.
          elements.retry.hidden = true;
        }
      } else {
        progress = loadLocal('guest');
        elements['account-status'].textContent = 'Playing as a guest on this device.';
      }
      elements.account.textContent = user ? 'Sign out' : 'Sign in with Google';
      elements['level-select'].replaceChildren();
      busy = false;
      renderProgress();
      if (unsaved) elements.retry.hidden = true;
    });
  } catch {
    busy = false;
    elements['account-status'].textContent = 'Account service unavailable. Guest progress is still available.';
    updateControls();
  }
}

void initAccounts();
