// Loading question data and randomization helpers.

const Data = {
  _questions: null,

  async loadQuestions() {
    if (this._questions) return this._questions;
    const res = await fetch('PST_MCQs.json');
    const json = await res.json();
    this._questions = json.questions;
    return this._questions;
  },

  shuffle(array) {
    const arr = array.slice();
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  },

  // Builds a randomized quiz set: picks `count` questions out of `allQuestions`,
  // shuffles question order and, per question, shuffles the answer order.
  // Keeps track of originalIndex + optionOrder so full-quiz state can be
  // persisted compactly (as indices) rather than duplicating question text.
  buildQuizSet(allQuestions, count) {
    const indices = this.shuffle(allQuestions.map((_, i) => i)).slice(0, count);
    return indices.map(originalIndex => {
      const q = allQuestions[originalIndex];
      const optionOrder = this.shuffle([0, 1, 2, 3]);
      const answers = optionOrder.map(i => q.answers[i]);
      const correctIndex = optionOrder.indexOf(q.correct);
      return {
        originalIndex,
        optionOrder,
        question: q.question,
        answers,
        correctIndex,
        source: q.source,
        userAnswer: null
      };
    });
  },

  // Rebuilds a full quiz question set from a compact persisted encoding.
  rebuildQuizSet(allQuestions, entries) {
    return entries.map(({ originalIndex, optionOrder, userAnswer }) => {
      const q = allQuestions[originalIndex];
      const answers = optionOrder.map(i => q.answers[i]);
      const correctIndex = optionOrder.indexOf(q.correct);
      return { originalIndex, optionOrder, question: q.question, answers, correctIndex, source: q.source, userAnswer };
    });
  },

  getUniqueSources(allQuestions) {
    const map = new Map();
    allQuestions.forEach(q => {
      if (!map.has(q.source.file)) {
        map.set(q.source.file, q.source.name);
      }
    });
    return Array.from(map.entries()).map(([file, name]) => ({ file, name }));
  }
};
