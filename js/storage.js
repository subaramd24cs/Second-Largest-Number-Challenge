const Storage = (() => {
  const KEY = 'secondLargestGame';
  const defaults = {
    totalScore: 0, bestScore: 0, gamesPlayed: 0, currentLevel: 'easy',
    history: [], achievements: [], sound: true, music: false, theme: 'light'
  };
  function load() {
    try { return { ...defaults, ...(JSON.parse(localStorage.getItem(KEY)) || {}) }; }
    catch (_) { return { ...defaults }; }
  }
  function save(data) { localStorage.setItem(KEY, JSON.stringify(data)); }
  function update(patch) { const data = { ...load(), ...patch }; save(data); return data; }
  function recordGame(level, score, correct) {
    const data = load();
    data.totalScore += score;
    data.bestScore = Math.max(data.bestScore, score);
    data.gamesPlayed += 1;
    data.currentLevel = level;
    data.history = [{ level, score, correct, date: new Date().toISOString() }, ...data.history].slice(0, 5);
    save(data);
    return data;
  }
  return { load, save, update, recordGame, defaults };
})();
