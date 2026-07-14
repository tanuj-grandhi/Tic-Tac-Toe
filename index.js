/* ============================================================
   TIC-TAC-TOE — Full Game Logic
   ============================================================ */
(() => {
  'use strict';

  // ── DOM References ──────────────────────────────────────────
  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => document.querySelectorAll(sel);

  const board = $('#board');
  const cells = $$('.cell');
  const statusText = $('#status-text');
  const statusBar = $('#status-bar');
  const scoreXEl = $('#score-x');
  const scoreOEl = $('#score-o');
  const scoreDrawEl = $('#score-draw');
  const scoreXName = $('#score-x-name');
  const scoreOName = $('#score-o-name');

  const btnRestart = $('#btn-restart');
  const btnNewGame = $('#btn-new-game');
  const btnTheme = $('#btn-theme-toggle');
  const btnSound = $('#btn-sound-toggle');
  const themeIcon = $('#theme-icon');
  const soundIcon = $('#sound-icon');

  const btnPvP = $('#btn-pvp');
  const btnPvC = $('#btn-pvc');
  const diffSelector = $('#difficulty-selector');
  const diffBtns = $$('.diff-btn');

  const playerXInput = $('#player-x-name');
  const playerOInput = $('#player-o-name');
  const playerOGroup = $('#player-o-name-group');

  const ftBtns = $$('.ft-btn');
  const mmBtns = $$('.mm-btn');
  const matchProgress = $('#match-progress');
  const matchProgressText = $('#match-progress-text');

  const historyList = $('#history-list');

  // Modals
  const winnerModal = $('#winner-modal');
  const modalTitle = $('#modal-title');
  const modalMessage = $('#modal-message');
  const modalRestart = $('#modal-restart');
  const modalNewGame = $('#modal-new-game');
  const modalConfetti = $('#modal-confetti');

  const matchModal = $('#match-modal');
  const matchModalTitle = $('#match-modal-title');
  const matchModalMessage = $('#match-modal-message');
  const matchModalBtn = $('#match-modal-btn');

  const winLineSvg = $('#win-line-svg');
  const winLine = $('#win-line');

  // ── Game State ──────────────────────────────────────────────
  const state = {
    boardArr: Array(9).fill(''),
    currentPlayer: 'X',
    isActive: true,
    scoreX: 0,
    scoreO: 0,
    scoreDraw: 0,
    mode: 'pvp',           // 'pvp' | 'pvc'
    difficulty: 'medium',  // 'easy' | 'medium' | 'hard'
    firstPlayer: 'X',
    matchMode: 'free',     // 'free' | '3' | '5'
    matchTarget: 0,
    soundEnabled: true,
    history: [],
    computerThinking: false,
  };

  const WIN_COMBOS = [
    [0, 1, 2], [3, 4, 5], [6, 7, 8],  // rows
    [0, 3, 6], [1, 4, 7], [2, 5, 8],  // columns
    [0, 4, 8], [2, 4, 6],             // diagonals
  ];

  // ── Sound System (Web Audio API) ────────────────────────────
  let audioCtx = null;

  function getAudioCtx() {
    if (!audioCtx) {
      audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    }
    return audioCtx;
  }

  function playTone(freq, duration, type = 'sine', volume = 0.12) {
    if (!state.soundEnabled) return;
    try {
      const ctx = getAudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, ctx.currentTime);
      gain.gain.setValueAtTime(volume, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + duration);
    } catch (e) { /* silent fail */ }
  }

  function soundPlace() {
    playTone(state.currentPlayer === 'X' ? 520 : 440, 0.12, 'sine', 0.1);
  }

  function soundWin() {
    const notes = [523, 659, 784, 1047];
    notes.forEach((n, i) => setTimeout(() => playTone(n, 0.2, 'sine', 0.12), i * 100));
  }

  function soundDraw() {
    playTone(330, 0.3, 'triangle', 0.08);
    setTimeout(() => playTone(294, 0.4, 'triangle', 0.08), 150);
  }

  function soundClick() {
    playTone(800, 0.06, 'sine', 0.06);
  }

  // ── Background Particles ───────────────────────────────────
  function createParticles() {
    const container = $('#bg-particles');
    for (let i = 0; i < 25; i++) {
      const el = document.createElement('div');
      el.classList.add('bg-particle');
      const size = Math.random() * 18 + 12;
      el.style.fontSize = size + 'px';
      el.style.left = Math.random() * 100 + '%';
      el.style.animationDuration = (Math.random() * 15 + 10) + 's';
      el.style.animationDelay = (Math.random() * 10) + 's';
      el.textContent = '✕';
      container.appendChild(el);
    }
  }

  function updateParticleSymbols() {
    const symbol = state.currentPlayer === 'X' ? '✕' : '○';
    const particles = document.querySelectorAll('.bg-particle');
    particles.forEach((p) => { p.textContent = symbol; });
  }

  // ── Player Names ────────────────────────────────────────────
  function getPlayerName(symbol) {
    if (symbol === 'X') {
      return playerXInput.value.trim() || 'Player X';
    }
    if (state.mode === 'pvc') return 'Computer';
    return playerOInput.value.trim() || 'Player O';
  }

  function updateScoreNames() {
    scoreXName.textContent = getPlayerName('X');
    scoreOName.textContent = getPlayerName('O');
  }

  // ── UI Updates ──────────────────────────────────────────────
  function updateStatus(text, statusClass = '') {
    statusText.textContent = text;
    statusBar.className = 'status-bar';
    if (statusClass) statusBar.classList.add(statusClass);

    // Clear turn tint on game-end states
    if (statusClass === 'win' || statusClass === 'draw') {
      document.body.classList.remove('turn-x', 'turn-o');
    }
  }

  function updateTurnStatus() {
    const name = getPlayerName(state.currentPlayer);
    updateStatus(`${name}'s Turn`, state.currentPlayer === 'X' ? 'x-turn' : 'o-turn');

    // Tint background based on current turn
    document.body.classList.remove('turn-x', 'turn-o');
    document.body.classList.add(state.currentPlayer === 'X' ? 'turn-x' : 'turn-o');

    // Swap floating symbols
    updateParticleSymbols();
  }

  function updateScoreboard() {
    scoreXEl.textContent = state.scoreX;
    scoreOEl.textContent = state.scoreO;
    scoreDrawEl.textContent = state.scoreDraw;
    updateScoreNames();
  }

  function animateScore(element) {
    element.closest('.score-item').classList.remove('score-pop');
    void element.closest('.score-item').offsetWidth; // reflow
    element.closest('.score-item').classList.add('score-pop');
  }

  function updateHoverPreview() {
    cells.forEach((cell) => {
      cell.classList.remove('hover-x', 'hover-o');
      if (!cell.classList.contains('taken') && state.isActive) {
        cell.classList.add(state.currentPlayer === 'X' ? 'hover-x' : 'hover-o');
      }
    });
  }

  function disableAllCells() {
    cells.forEach((cell) => {
      if (!cell.classList.contains('taken')) {
        cell.classList.add('disabled');
      }
      cell.classList.remove('hover-x', 'hover-o');
    });
  }

  // ── Win Line Drawing ────────────────────────────────────────
  function drawWinLine(combo) {
    const boardRect = board.getBoundingClientRect();
    const wrapperRect = board.parentElement.getBoundingClientRect();

    const getCenter = (index) => {
      const cellEl = cells[index];
      const rect = cellEl.getBoundingClientRect();
      return {
        x: rect.left + rect.width / 2 - wrapperRect.left,
        y: rect.top + rect.height / 2 - wrapperRect.top,
      };
    };

    const start = getCenter(combo[0]);
    const end = getCenter(combo[2]);

    // Extend line slightly beyond cells
    const dx = end.x - start.x;
    const dy = end.y - start.y;
    const len = Math.sqrt(dx * dx + dy * dy);
    const ext = 10;
    const nx = dx / len;
    const ny = dy / len;

    winLine.setAttribute('x1', start.x - nx * ext);
    winLine.setAttribute('y1', start.y - ny * ext);
    winLine.setAttribute('x2', end.x + nx * ext);
    winLine.setAttribute('y2', end.y + ny * ext);

    // Set line color based on winner
    winLine.style.stroke = state.currentPlayer === 'X'
      ? getComputedStyle(document.documentElement).getPropertyValue('--x-color')
      : getComputedStyle(document.documentElement).getPropertyValue('--o-color');

    winLine.classList.add('animate');
  }

  function clearWinLine() {
    winLine.classList.remove('animate');
    winLine.setAttribute('x1', 0);
    winLine.setAttribute('y1', 0);
    winLine.setAttribute('x2', 0);
    winLine.setAttribute('y2', 0);
  }

  // ── Confetti ────────────────────────────────────────────────
  function spawnConfetti() {
    modalConfetti.innerHTML = '';
    const colors = ['#f472b6', '#60a5fa', '#a78bfa', '#fbbf24', '#34d399', '#f87171'];
    for (let i = 0; i < 40; i++) {
      const piece = document.createElement('div');
      piece.classList.add('confetti-piece');
      piece.style.left = Math.random() * 100 + '%';
      piece.style.top = '-10px';
      piece.style.background = colors[Math.floor(Math.random() * colors.length)];
      piece.style.animationDelay = Math.random() * 0.6 + 's';
      piece.style.animationDuration = (1 + Math.random() * 0.8) + 's';
      piece.style.width = (5 + Math.random() * 6) + 'px';
      piece.style.height = (5 + Math.random() * 6) + 'px';
      piece.style.borderRadius = Math.random() > 0.5 ? '50%' : '2px';
      modalConfetti.appendChild(piece);
    }
  }

  // ── Win/Draw Detection ──────────────────────────────────────
  function checkWin() {
    for (const combo of WIN_COMBOS) {
      const [a, b, c] = combo;
      if (
        state.boardArr[a] &&
        state.boardArr[a] === state.boardArr[b] &&
        state.boardArr[a] === state.boardArr[c]
      ) {
        return combo;
      }
    }
    return null;
  }

  function checkDraw() {
    return state.boardArr.every((cell) => cell !== '');
  }

  // ── Game History ────────────────────────────────────────────
  function addHistory(result) {
    state.history.push(result);
    renderHistory();
  }

  function renderHistory() {
    if (state.history.length === 0) {
      historyList.innerHTML = '<p class="history-empty">No games played yet.</p>';
      return;
    }
    historyList.innerHTML = '';
    // Show most recent first
    const reversed = [...state.history].reverse();
    reversed.forEach((item, idx) => {
      const el = document.createElement('div');
      el.classList.add('history-item');

      const num = document.createElement('span');
      num.classList.add('history-number');
      num.textContent = `#${state.history.length - idx}`;

      const result = document.createElement('span');
      result.classList.add('history-result');

      if (item.winner) {
        result.textContent = `${item.winnerName} wins!`;
        result.classList.add(item.winner === 'X' ? 'x-win' : 'o-win');
      } else {
        result.textContent = 'Draw';
        result.classList.add('draw-result');
      }

      el.appendChild(num);
      el.appendChild(result);
      historyList.appendChild(el);
    });
  }

  // ── Match Mode ──────────────────────────────────────────────
  function updateMatchProgress() {
    if (state.matchMode === 'free') {
      matchProgress.classList.add('hidden');
      return;
    }
    matchProgress.classList.remove('hidden');
    const target = state.matchTarget;
    const needed = Math.ceil(target / 2);
    matchProgressText.textContent =
      `Best of ${target} — ${getPlayerName('X')}: ${state.scoreX} | ${getPlayerName('O')}: ${state.scoreO} (First to ${needed})`;
  }

  function checkMatchWinner() {
    if (state.matchMode === 'free') return null;
    const needed = Math.ceil(state.matchTarget / 2);
    if (state.scoreX >= needed) return 'X';
    if (state.scoreO >= needed) return 'O';
    return null;
  }

  function showMatchWinner(winner) {
    const name = getPlayerName(winner);
    matchModalTitle.textContent = '🏆';
    matchModalMessage.textContent = `${name} wins the match!`;
    matchModal.classList.remove('hidden');
  }

  // ── Modals ──────────────────────────────────────────────────
  function showWinModal(winner) {
    const name = getPlayerName(winner);
    modalTitle.textContent = '🎉';
    modalMessage.textContent = `${name} Wins!`;
    spawnConfetti();
    winnerModal.classList.remove('hidden');
  }

  function showDrawModal() {
    modalTitle.textContent = '🤝';
    modalMessage.textContent = "It's a Draw!";
    modalConfetti.innerHTML = '';
    winnerModal.classList.remove('hidden');
  }

  function hideWinnerModal() {
    winnerModal.classList.add('hidden');
  }

  function hideMatchModal() {
    matchModal.classList.add('hidden');
  }

  // ── Core Game Logic ─────────────────────────────────────────
  function handleCellClick(index) {
    // Human player entry point — block if computer is thinking
    if (!state.isActive || state.boardArr[index] || state.computerThinking) return;
    placeMove(index);
  }

  function placeMove(index) {
    if (!state.isActive || state.boardArr[index]) return;

    // Place symbol
    state.boardArr[index] = state.currentPlayer;
    const cell = cells[index];
    cell.classList.add('taken', state.currentPlayer === 'X' ? 'x-cell' : 'o-cell');
    cell.innerHTML = `<span class="cell-content">${state.currentPlayer === 'X' ? '✕' : '○'}</span>`;
    cell.setAttribute('aria-label', `Cell ${index + 1}, ${state.currentPlayer}`);
    soundPlace();

    // Check win
    const winCombo = checkWin();
    if (winCombo) {
      handleWin(winCombo);
      return;
    }

    // Check draw
    if (checkDraw()) {
      handleDraw();
      return;
    }

    // Switch turn
    state.currentPlayer = state.currentPlayer === 'X' ? 'O' : 'X';
    updateTurnStatus();
    updateHoverPreview();

    // Computer move
    if (state.mode === 'pvc' && state.currentPlayer === 'O' && state.isActive) {
      state.computerThinking = true;
      disableAllCells();
      setTimeout(() => {
        computerMove();
        state.computerThinking = false;
        if (state.isActive) {
          updateHoverPreview();
        }
      }, 400 + Math.random() * 300);
    }
  }

  function handleWin(combo) {
    state.isActive = false;
    const winner = state.currentPlayer;

    // Highlight winning cells
    combo.forEach((idx) => {
      cells[idx].classList.add('win-cell');
    });
    drawWinLine(combo);
    disableAllCells();

    // Update score
    if (winner === 'X') {
      state.scoreX++;
      animateScore(scoreXEl);
    } else {
      state.scoreO++;
      animateScore(scoreOEl);
    }
    updateScoreboard();
    updateMatchProgress();

    const name = getPlayerName(winner);
    updateStatus(`${name} Wins! 🎉`, 'win');
    soundWin();

    addHistory({ winner, winnerName: name });

    // Show modal with delay
    setTimeout(() => {
      // Check match winner first
      const matchWinner = checkMatchWinner();
      if (matchWinner) {
        showMatchWinner(matchWinner);
      } else {
        showWinModal(winner);
      }
    }, 900);
  }

  function handleDraw() {
    state.isActive = false;
    state.scoreDraw++;
    animateScore(scoreDrawEl);
    updateScoreboard();
    updateMatchProgress();
    disableAllCells();

    updateStatus("It's a Draw!", 'draw');
    soundDraw();

    addHistory({ winner: null });

    setTimeout(() => {
      showDrawModal();
    }, 700);
  }

  // ── Computer AI ─────────────────────────────────────────────
  function computerMove() {
    if (!state.isActive) return;

    let move;
    switch (state.difficulty) {
      case 'easy':
        move = aiEasy();
        break;
      case 'medium':
        move = aiMedium();
        break;
      case 'hard':
        move = aiHard();
        break;
      default:
        move = aiMedium();
    }

    if (move !== null && move !== undefined) {
      placeMove(move);
    }
  }

  function getEmptyCells() {
    return state.boardArr
      .map((val, idx) => (val === '' ? idx : null))
      .filter((val) => val !== null);
  }

  // Easy: purely random
  function aiEasy() {
    const empty = getEmptyCells();
    return empty[Math.floor(Math.random() * empty.length)];
  }

  // Medium: block wins, take wins, otherwise random with center preference
  function aiMedium() {
    const empty = getEmptyCells();

    // Check for winning move
    for (const idx of empty) {
      state.boardArr[idx] = 'O';
      if (checkWin()) { state.boardArr[idx] = ''; return idx; }
      state.boardArr[idx] = '';
    }

    // Block opponent winning move
    for (const idx of empty) {
      state.boardArr[idx] = 'X';
      if (checkWin()) { state.boardArr[idx] = ''; return idx; }
      state.boardArr[idx] = '';
    }

    // Take center
    if (empty.includes(4)) return 4;

    // Take a corner
    const corners = [0, 2, 6, 8].filter((i) => empty.includes(i));
    if (corners.length) return corners[Math.floor(Math.random() * corners.length)];

    // Random remaining
    return empty[Math.floor(Math.random() * empty.length)];
  }

  // Hard: Minimax algorithm
  function aiHard() {
    const result = minimax(state.boardArr.slice(), 'O', 0);
    return result.index;
  }

  function minimax(board, player, depth) {
    const empty = board
      .map((val, idx) => (val === '' ? idx : null))
      .filter((val) => val !== null);

    // Terminal states
    const winner = getWinnerFromBoard(board);
    if (winner === 'O') return { score: 10 - depth };
    if (winner === 'X') return { score: depth - 10 };
    if (empty.length === 0) return { score: 0 };

    const moves = [];

    for (const idx of empty) {
      const move = { index: idx };
      board[idx] = player;

      const result = minimax(board, player === 'O' ? 'X' : 'O', depth + 1);
      move.score = result.score;

      board[idx] = '';
      moves.push(move);
    }

    let best;
    if (player === 'O') {
      let bestScore = -Infinity;
      for (const m of moves) {
        if (m.score > bestScore) { bestScore = m.score; best = m; }
      }
    } else {
      let bestScore = Infinity;
      for (const m of moves) {
        if (m.score < bestScore) { bestScore = m.score; best = m; }
      }
    }

    return best;
  }

  function getWinnerFromBoard(board) {
    for (const [a, b, c] of WIN_COMBOS) {
      if (board[a] && board[a] === board[b] && board[a] === board[c]) {
        return board[a];
      }
    }
    return null;
  }

  // ── Reset Functions ─────────────────────────────────────────
  function restartRound() {
    state.boardArr = Array(9).fill('');
    state.currentPlayer = state.firstPlayer;
    state.isActive = true;
    state.computerThinking = false;

    cells.forEach((cell) => {
      cell.className = 'cell';
      cell.innerHTML = '';
      cell.setAttribute('aria-label', `Cell ${parseInt(cell.dataset.index) + 1}, empty`);
    });

    clearWinLine();
    hideWinnerModal();
    updateTurnStatus();
    updateHoverPreview();
    updateScoreNames();

    // If computer starts
    if (state.mode === 'pvc' && state.currentPlayer === 'O') {
      state.computerThinking = true;
      disableAllCells();
      setTimeout(() => {
        computerMove();
        state.computerThinking = false;
        if (state.isActive) {
          updateHoverPreview();
        }
      }, 500);
    }
  }

  function newGame() {
    state.scoreX = 0;
    state.scoreO = 0;
    state.scoreDraw = 0;
    state.history = [];
    renderHistory();
    updateScoreboard();
    updateMatchProgress();
    hideMatchModal();
    restartRound();
  }

  // ── Event Listeners ─────────────────────────────────────────

  // Cell clicks
  cells.forEach((cell) => {
    cell.addEventListener('click', () => {
      handleCellClick(parseInt(cell.dataset.index));
    });
  });

  // Restart & New Game
  btnRestart.addEventListener('click', () => { soundClick(); restartRound(); });
  btnNewGame.addEventListener('click', () => { soundClick(); newGame(); });
  modalRestart.addEventListener('click', () => { soundClick(); restartRound(); });
  modalNewGame.addEventListener('click', () => { soundClick(); newGame(); });
  matchModalBtn.addEventListener('click', () => { soundClick(); newGame(); });

  // Mode selection
  btnPvP.addEventListener('click', () => {
    soundClick();
    state.mode = 'pvp';
    btnPvP.classList.add('active');
    btnPvC.classList.remove('active');
    diffSelector.classList.add('hidden');
    playerOGroup.querySelector('.name-label').textContent = '○';
    playerOInput.placeholder = 'Player O';
    playerOInput.disabled = false;
    newGame();
  });

  btnPvC.addEventListener('click', () => {
    soundClick();
    state.mode = 'pvc';
    btnPvC.classList.add('active');
    btnPvP.classList.remove('active');
    diffSelector.classList.remove('hidden');
    playerOInput.value = '';
    playerOInput.placeholder = 'Computer';
    playerOInput.disabled = true;
    newGame();
  });

  // Difficulty
  diffBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      soundClick();
      diffBtns.forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      state.difficulty = btn.dataset.difficulty;
      newGame();
    });
  });

  // Player name changes
  playerXInput.addEventListener('input', updateScoreNames);
  playerOInput.addEventListener('input', updateScoreNames);

  // First turn
  ftBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      soundClick();
      ftBtns.forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      state.firstPlayer = btn.dataset.first;
      restartRound();
    });
  });

  // Match mode
  mmBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      soundClick();
      mmBtns.forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      state.matchMode = btn.dataset.match;
      state.matchTarget = btn.dataset.match === 'free' ? 0 : parseInt(btn.dataset.match);
      newGame();
    });
  });

  // Theme toggle
  btnTheme.addEventListener('click', () => {
    soundClick();
    const html = document.documentElement;
    const isDark = html.getAttribute('data-theme') === 'dark';
    html.setAttribute('data-theme', isDark ? 'light' : 'dark');
    themeIcon.textContent = isDark ? '☀️' : '🌙';
  });

  // Sound toggle
  btnSound.addEventListener('click', () => {
    state.soundEnabled = !state.soundEnabled;
    soundIcon.textContent = state.soundEnabled ? '🔊' : '🔇';
    if (state.soundEnabled) soundClick();
  });

  // Close modal on backdrop click
  winnerModal.addEventListener('click', (e) => {
    if (e.target === winnerModal) { hideWinnerModal(); }
  });
  matchModal.addEventListener('click', (e) => {
    if (e.target === matchModal) { hideMatchModal(); }
  });

  // Keyboard support
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      hideWinnerModal();
      hideMatchModal();
    }
    // Numpad / number keys 1-9 for cell selection
    const num = parseInt(e.key);
    if (num >= 1 && num <= 9) {
      handleCellClick(num - 1);
    }
  });

  // ── Initialization ─────────────────────────────────────────
  function init() {
    createParticles();
    updateTurnStatus();
    updateScoreboard();
    updateHoverPreview();
    renderHistory();
    updateMatchProgress();
  }

  init();
})();
