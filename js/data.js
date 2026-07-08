// Loading question data and randomization helpers.

// Slides identified as the primary source for quiz questions, per lecture.
// Used to build the Simulate Quiz pool, the "Selected" Full Quiz variant,
// per-topic quizzes, and to badge these slides in the Read Sources view.
const IMPORTANT_SLIDES = {
  'PST_Lecture-15.md': [2, 3, 5, 6, 8, 9],       // Pakistan's Foreign Policy
  'PST_Lecture-14.md': [2, 3, 4],                 // Pakistan's Current Economic Landscape
  'PST_Lecture-13.md': [4, 5, 7, 8, 9, 10],       // Resources of Pakistan
  'PST_Lecture-16.md': [3, 4, 5, 6, 7, 8, 9, 10, 11, 12], // Environment of Pakistan
  'PST_Lecture-12.md': [2, 6, 7, 8, 12, 13, 14, 15],      // Political Dynamics of Pakistan
  'PST_Lecture-10.md': [2, 6, 7, 8]               // Ideological Foundations of Pakistan
};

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

  isImportantSlide(file, slide) {
    const slides = IMPORTANT_SLIDES[file];
    return !!slides && slides.includes(slide);
  },

  // Indices (into allQuestions) of every question sourced from an important slide.
  getImportantIndices(allQuestions) {
    const indices = [];
    allQuestions.forEach((q, i) => {
      if (this.isImportantSlide(q.source.file, q.source.slide)) indices.push(i);
    });
    return indices;
  },

  // Indices (into allQuestions) of important-slide questions for one specific lecture file.
  getTopicIndices(allQuestions, file) {
    const indices = [];
    allQuestions.forEach((q, i) => {
      if (q.source.file === file && this.isImportantSlide(file, q.source.slide)) indices.push(i);
    });
    return indices;
  },

  // Builds a randomized quiz set: picks `count` questions out of the given
  // `candidateIndices` (indices into allQuestions), shuffles question order
  // and, per question, shuffles the answer order. Keeps track of
  // originalIndex + optionOrder so full-quiz state can be persisted compactly
  // (as indices) rather than duplicating question text.
  buildQuizSet(allQuestions, candidateIndices, count) {
    const indices = this.shuffle(candidateIndices).slice(0, count);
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
