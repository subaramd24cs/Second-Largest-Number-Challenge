(() => {
  const $ = id => document.getElementById(id);
  const screens = ['dashboardScreen', 'gameScreen', 'resultScreen'];
  let data = Storage.load();
  let selectedLevel = data.currentLevel || 'easy';
  let state = {};
  let nextTimer = null;
  let audioContext = null;
  let musicTimer = null;

  function showScreen(name) {
    screens.forEach(id => $(id).classList.toggle('active', id === name));
  }
  function setTheme() {
    document.body.classList.toggle('dark', data.theme === 'dark');
    $('themeToggle').textContent = data.theme === 'dark' ? '☀' : '☾';
  }
  function formatLevel(level) { return level === 'hard' ? 'Hard' : 'Easy'; }

  function renderDashboard() {
    data = Storage.load();
    $('totalScore').textContent = data.totalScore;
    $('bestScore').textContent = data.bestScore;
    $('gamesPlayed').textContent = data.gamesPlayed;
    $('currentLevel').textContent = formatLevel(data.currentLevel);
    document.querySelectorAll('.level-option').forEach(button => button.classList.toggle('active', button.dataset.level === selectedLevel));
    $('soundToggle').textContent = data.sound ? '🔊' : '🔇';
    $('musicToggle').textContent = data.music ? '♫' : '♩';
    setTheme();
    renderBadges();
    renderHistory();
  }
  function renderBadges() {
    const badges = [
      { id: 'first', icon: '★', name: 'First Win' },
      { id: 'perfect', icon: '👑', name: 'Perfect 8' },
      { id: 'five', icon: '🔥', name: '5 Games' },
      { id: 'score', icon: '💎', name: '500 Points' }
    ];
    const unlocked = new Set(data.achievements || []);
    const perfectCount = data.history.filter(item => item.correct === 8).length;
    if (perfectCount) unlocked.add('perfect');
    if (data.gamesPlayed >= 1) unlocked.add('first');
    if (data.gamesPlayed >= 5) unlocked.add('five');
    if (data.totalScore >= 500) unlocked.add('score');
    data.achievements = [...unlocked];
    Storage.save(data);
    $('badges').innerHTML = badges.map(b => `<div class="badge ${unlocked.has(b.id) ? '' : 'locked'}"><span>${b.icon}</span><small>${b.name}</small></div>`).join('');
    $('badgeCount').textContent = `${unlocked.size}/4`;
  }
  function renderHistory() {
    if (!data.history.length) {
      $('history').innerHTML = '<div class="history-empty">Complete a game to see your score history.</div>';
      return;
    }
    $('history').innerHTML = data.history.map(item => {
      const date = new Date(item.date).toLocaleDateString([], { month: 'short', day: 'numeric' });
      return `<div class="history-row"><span>${formatLevel(item.level)} • ${date}</span><b>${item.score} pts • ${item.correct}/8</b></div>`;
    }).join('');
  }

  function ensureAudio() {
    if (!audioContext) audioContext = new (window.AudioContext || window.webkitAudioContext)();
  }
  function tone(freq, duration = .12) {
    if (!data.sound) return;
    ensureAudio();
    const osc = audioContext.createOscillator();
    const gain = audioContext.createGain();
    osc.frequency.value = freq; osc.type = 'sine';
    gain.gain.setValueAtTime(.08, audioContext.currentTime);
    gain.gain.exponentialRampToValueAtTime(.001, audioContext.currentTime + duration);
    osc.connect(gain).connect(audioContext.destination);
    osc.start(); osc.stop(audioContext.currentTime + duration);
  }
  function toggleMusic() {
    data = Storage.update({ music: !data.music });
    renderDashboard();
    if (data.music) startMusic(); else stopMusic();
  }
  function startMusic() {
    stopMusic();
    let step = 0;
    const notes = [262, 330, 392, 330];
    musicTimer = setInterval(() => {
      if (!data.music) return;
      ensureAudio();
      const osc = audioContext.createOscillator(), gain = audioContext.createGain();
      osc.frequency.value = notes[step++ % notes.length]; osc.type = 'triangle';
      gain.gain.setValueAtTime(.018, audioContext.currentTime);
      gain.gain.exponentialRampToValueAtTime(.001, audioContext.currentTime + .7);
      osc.connect(gain).connect(audioContext.destination); osc.start(); osc.stop(audioContext.currentTime + .7);
    }, 850);
  }
  function stopMusic() { if (musicTimer) clearInterval(musicTimer); musicTimer = null; }

  function startGame(level) {
    clearTimeout(nextTimer);
    state = { level, round: 0, score: 0, correct: 0, answered: false, paused: false, signatures: new Set(), daily: false };
    $('gameLevel').textContent = `${level.toUpperCase()} LEVEL`;
    $('gameScore').textContent = '0';
    showScreen('gameScreen');
    nextQuestion();
  }
  function nextQuestion() {
    if (state.round >= 8) { finishGame(); return; }
    if (state.paused) return;
    state.answered = false;
    let question, signature, attempts = 0;
    do {
      question = QuestionBank.generate(state.level);
      signature = [...question.numbers].sort((a,b)=>a-b).join(',');
      attempts++;
    } while (state.signatures.has(signature) && attempts < 30);
    state.signatures.add(signature);
    state.question = question;
    state.round++;
    renderQuestion();
  }
  function renderQuestion() {
    const q = state.question;
    $('roundNumber').textContent = state.round;
    $('progressBar').style.width = `${state.round * 12.5}%`;
    $('numberList').innerHTML = q.numbers.map(n => `<div class="number-chip">${n}</div>`).join('');
    $('options').innerHTML = q.options.map(n => `<button class="option" data-answer="${n}" aria-label="${n}">${n}</button>`).join('');
    $('feedback').textContent = '';
  }
  function answerQuestion(button) {
    if (state.answered || state.paused) return;
    state.answered = true;
    const value = Number(button.dataset.answer);
    const correct = value === state.question.answer;
    [...$('options').children].forEach(option => {
      option.disabled = true;
      if (Number(option.dataset.answer) === state.question.answer) option.classList.add('correct');
    });
    if (correct) {
      state.correct++;
      state.score += state.level === 'easy' ? 10 : 20;
      $('gameScore').textContent = state.score;
      $('feedback').textContent = 'Correct! ✨';
      tone(660);
    } else {
      button.classList.add('wrong');
      $('feedback').textContent = `Not quite — the answer was ${state.question.answer}`;
      tone(180);
    }
    nextTimer = setTimeout(nextQuestion, 1500);
  }

  function finishGame() {
    clearTimeout(nextTimer);
    const won = state.correct === 8;
    data = Storage.recordGame(state.level, state.score, state.correct);
    renderDashboard();
    $('resultStatus').textContent = won ? 'YOU WIN!' : 'TRY AGAIN!';
    $('resultStatus').style.background = won ? 'var(--lavender)' : '#ffd5dc';
    $('resultTitle').textContent = won ? 'Amazing work!' : 'Keep going!';
    $('resultMessage').textContent = won ? 'You found every second-largest number.' : 'Every try makes your number sense sharper.';
    $('resultScore').textContent = state.score;
    $('correctCount').textContent = state.correct;
    $('wrongCount').textContent = 8 - state.correct;
    $('accuracy').textContent = `${Math.round(state.correct / 8 * 100)}%`;
    $('resultBest').textContent = data.bestScore;
    $('resultAnimation').textContent = won ? '🏆' : '🌱';
    $('confetti').innerHTML = won ? Array.from({length: 28}, (_, i) => `<i style="left:${(i*37)%100}%;background:${['#ff8fb8','#dcc6ff','#8bcfad','#ffd166'][i%4]};animation-delay:${(i%7)*.12}s"></i>`).join('') : '';
    showScreen('resultScreen');
  }

  document.querySelectorAll('.level-option').forEach(button => button.addEventListener('click', () => {
    selectedLevel = button.dataset.level;
    data = Storage.update({ currentLevel: selectedLevel });
    renderDashboard();
  }));
  $('playButton').addEventListener('click', () => startGame(selectedLevel));
  $('dailyButton').addEventListener('click', () => startGame(new Date().getDate() % 2 ? 'easy' : 'hard'));
  $('howButton').addEventListener('click', () => $('howModal').classList.add('open'));
  document.querySelectorAll('[data-close]').forEach(button => button.addEventListener('click', () => $(button.dataset.close).classList.remove('open')));
  $('brandButton').addEventListener('click', () => showScreen('dashboardScreen'));
  $('backDashboard').addEventListener('click', () => showScreen('dashboardScreen'));
  $('options').addEventListener('click', event => {
    const button = event.target.closest('.option');
    if (button) answerQuestion(button);
  });
  $('restartButton').addEventListener('click', () => startGame(state.level));
  $('pauseButton').addEventListener('click', () => {
    if (!state.round) return;
    state.paused = true;
    clearTimeout(nextTimer);
    $('pauseModal').classList.add('open');
  });
  $('resumeButton').addEventListener('click', () => {
    state.paused = false;
    $('pauseModal').classList.remove('open');
    if (state.answered) nextTimer = setTimeout(nextQuestion, 500);
  });
  $('playAgain').addEventListener('click', () => startGame(state.level));
  $('resultDashboard').addEventListener('click', () => showScreen('dashboardScreen'));
  $('levelSelection').addEventListener('click', () => showScreen('dashboardScreen'));
  $('soundToggle').addEventListener('click', () => { data = Storage.update({ sound: !data.sound }); renderDashboard(); if (data.sound) tone(520); });
  $('musicToggle').addEventListener('click', toggleMusic);
  $('themeToggle').addEventListener('click', () => { data = Storage.update({ theme: data.theme === 'dark' ? 'light' : 'dark' }); setTheme(); });
  if (data.music) startMusic();
  renderDashboard();
})();
