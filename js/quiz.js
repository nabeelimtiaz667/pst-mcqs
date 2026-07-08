// Quiz controller: manages state for Simulate, Full (all/selected), and
// per-Topic quiz modes, including per-answer scoring, navigation rules,
// timer, and persistence.

const POINTS_PER_QUESTION = 0.5;
const SIMULATE_COUNT = 100;
const SIMULATE_DURATION_MS = 45 * 60 * 1000;

class QuizController {
  constructor() {
    this.reset();
  }

  reset() {
    this.mode = null; // 'simulate' | 'full' | 'topic'
    this.subtype = null; // for 'full': 'full' | 'selected'
    this.topicFile = null; // for 'topic'
    this.topicName = null; // for 'topic'
    this.questions = [];
    this.currentIndex = 0;
    this.startTime = null;
    this.durationMs = null;
    this.submitted = false;
    this.timerInterval = null;
  }

  // options: { subtype: 'full'|'selected' } for mode 'full',
  //          { topicFile, topicName } for mode 'topic'
  async startNew(mode, allQuestions, options = {}) {
    this.reset();
    this.mode = mode;

    if (mode === 'simulate') {
      // Simulate Quiz is always drawn from the important-slide question pool.
      const candidates = Data.getImportantIndices(allQuestions);
      this.questions = Data.buildQuizSet(allQuestions, candidates, SIMULATE_COUNT);
      this.startTime = Date.now();
      this.durationMs = SIMULATE_DURATION_MS;
    } else if (mode === 'full') {
      this.subtype = options.subtype === 'selected' ? 'selected' : 'full';
      const candidates = this.subtype === 'selected'
        ? Data.getImportantIndices(allQuestions)
        : allQuestions.map((_, i) => i);
      this.questions = Data.buildQuizSet(allQuestions, candidates, candidates.length);
      this.persistFull();
    } else if (mode === 'topic') {
      this.topicFile = options.topicFile;
      this.topicName = options.topicName;
      const candidates = Data.getTopicIndices(allQuestions, options.topicFile);
      this.questions = Data.buildQuizSet(allQuestions, candidates, candidates.length);
      // Topic quizzes are ephemeral: never persisted to a cookie session.
    }

    this.currentIndex = 0;
  }

  resumeFull(rawState, allQuestions) {
    this.reset();
    this.mode = 'full';
    this.subtype = rawState.subtype;
    this.questions = Data.rebuildQuizSet(allQuestions, rawState.entries);
    this.currentIndex = rawState.currentIndex;
  }

  get total() {
    return this.questions.length;
  }

  get currentQuestion() {
    return this.questions[this.currentIndex];
  }

  answerCurrent(optionIndex) {
    const q = this.currentQuestion;
    if (q.userAnswer !== null) return; // locked once answered
    q.userAnswer = optionIndex;
    if (this.mode === 'full') this.persistFull();
  }

  canGoPrev() {
    return (this.mode === 'full' || this.mode === 'topic') && this.currentIndex > 0;
  }

  canGoNext() {
    return this.currentIndex < this.total - 1;
  }

  goPrev() {
    if (this.canGoPrev()) {
      this.currentIndex--;
      if (this.mode === 'full') this.persistFull();
    }
  }

  goNext() {
    if (this.canGoNext()) {
      this.currentIndex++;
      if (this.mode === 'full') this.persistFull();
    }
  }

  remainingMs() {
    if (this.mode !== 'simulate') return null;
    return Math.max(0, this.startTime + this.durationMs - Date.now());
  }

  computeResults() {
    const answered = this.questions.filter(q => q.userAnswer !== null);
    const correct = this.questions.filter(q => q.userAnswer !== null && q.userAnswer === q.correctIndex);
    const result = {
      mode: this.mode,
      total: this.total,
      answeredCount: answered.length,
      correctCount: correct.length
    };
    if (this.mode === 'simulate') {
      result.points = correct.length * POINTS_PER_QUESTION;
      result.maxPoints = this.total * POINTS_PER_QUESTION;
    }
    return result;
  }

  persistFull() {
    Storage.saveFullQuizState(this.questions, this.currentIndex, this.subtype);
  }

  finishFull() {
    Storage.clearFullQuizState();
  }

  finishSimulate() {
    const result = this.computeResults();
    Storage.addSimHistoryEntry({
      correctCount: result.correctCount,
      answeredCount: result.answeredCount,
      total: result.total
    });
    return result;
  }

  // Early exit on a Simulate Quiz is always recorded as a failed 0-point
  // attempt, regardless of how many questions were answered correctly so far.
  exitSimulate() {
    const answered = this.questions.filter(q => q.userAnswer !== null).length;
    Storage.addSimHistoryEntry({
      correctCount: 0,
      answeredCount: answered,
      total: this.total,
      failed: true
    });
    return { mode: 'simulate', total: this.total, answeredCount: answered, correctCount: 0, points: 0, maxPoints: this.total * POINTS_PER_QUESTION, failed: true };
  }
}
