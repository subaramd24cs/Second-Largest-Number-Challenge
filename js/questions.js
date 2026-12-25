const QuestionBank = (() => {
  function shuffle(items) {
    const copy = [...items];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }
  function uniqueRandom(count, min, max) {
    const pool = [];
    for (let n = min; n <= max && pool.length < count * 3; n++) pool.push(n);
    if (pool.length < count) throw new Error('Number range is too small');
    return shuffle(pool).slice(0, count);
  }
  function generate(level) {
    const count = level === 'hard' ? 8 + Math.floor(Math.random() * 3) : 5;
    const range = level === 'hard' ? [100, 999] : [1, 99];
    const numbers = uniqueRandom(count, range[0], range[1]).sort(() => Math.random() - .5);
    const sorted = [...numbers].sort((a, b) => b - a);
    const answer = sorted[1];
    const distractors = new Set();
    while (distractors.size < 3) {
      let candidate;
      if (level === 'hard' && Math.random() < .35) {
        candidate = answer + (distractors.size % 2 ? -1 : 1) * (1 + Math.floor(Math.random() * 10));
      } else {
        candidate = range[0] + Math.floor(Math.random() * (range[1] - range[0] + 1));
      }
      if (candidate !== answer && !numbers.includes(candidate) && candidate >= range[0] && candidate <= range[1]) distractors.add(candidate);
    }
    return { numbers, answer, options: shuffle([answer, ...distractors]) };
  }
  return { generate, shuffle };
})();
