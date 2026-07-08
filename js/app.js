// App controller: view routing and DOM wiring.

const views = {
  home: document.getElementById('view-home'),
  quiz: document.getElementById('view-quiz'),
  result: document.getElementById('view-result'),
  sourcesList: document.getElementById('view-sources-list'),
  sourceReader: document.getElementById('view-source-reader')
};

let allQuestions = [];
const quiz = new QuizController();
let lastResult = null;

function showView(name) {
  Object.values(views).forEach(v => v.classList.add('hidden'));
  views[name].classList.remove('hidden');
  window.scrollTo(0, 0);
}

let modalOpen = false;

function showModal(text) {
  if (modalOpen) return Promise.resolve(false);
  modalOpen = true;
  return new Promise(resolve => {
    const overlay = document.getElementById('modal-overlay');
    const textEl = document.getElementById('modal-text');
    const confirmBtn = document.getElementById('modal-confirm');
    const cancelBtn = document.getElementById('modal-cancel');
    textEl.textContent = text;
    overlay.classList.remove('hidden');

    function cleanup(result) {
      overlay.classList.add('hidden');
      confirmBtn.removeEventListener('click', onConfirm);
      cancelBtn.removeEventListener('click', onCancel);
      modalOpen = false;
      resolve(result);
    }
    function onConfirm() { cleanup(true); }
    function onCancel() { cleanup(false); }
    confirmBtn.addEventListener('click', onConfirm);
    cancelBtn.addEventListener('click', onCancel);
  });
}

// ---------- HOME ----------

function renderHome() {
  const resumeState = Storage.loadFullQuizStateRaw();
  const banner = document.getElementById('resume-banner');
  if (resumeState && resumeState.entries.length) {
    const label = resumeState.subtype === 'selected' ? 'Selected Quiz' : 'Full Quiz';
    const answered = resumeState.entries.filter(e => e.userAnswer !== null).length;
    banner.querySelector('strong').textContent = `You have a paused ${label}`;
    document.getElementById('resume-progress-text').textContent =
      `Question ${resumeState.currentIndex + 1} of ${resumeState.entries.length} · ${answered} answered`;
    banner.classList.remove('hidden');
  } else {
    banner.classList.add('hidden');
  }
}

// ---------- SIMULATED QUIZ HISTORY MODAL ----------

function renderHistoryModal() {
  const list = document.getElementById('history-modal-list');
  const history = Storage.getSimHistory();
  list.innerHTML = '';

  if (!history.length) {
    list.innerHTML = '<p class="history-empty">No simulated quiz attempts yet.</p>';
    return;
  }

  history.forEach(entry => {
    const item = document.createElement('div');
    item.className = 'history-item' + (entry.failed ? ' h-failed' : '');
    const date = new Date(entry.date);
    const dateStr = date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
    const label = entry.failed
      ? `${dateStr} &middot; Exited early`
      : `${dateStr} &middot; ${entry.correctCount}/${entry.total} correct`;
    item.innerHTML = `
      <span class="h-date">${label}</span>
      <span class="h-score">${entry.points.toFixed(1)} / ${entry.maxPoints.toFixed(1)} pts</span>
    `;
    list.appendChild(item);
  });
}

function openHistoryModal() {
  renderHistoryModal();
  document.getElementById('history-modal-overlay').classList.remove('hidden');
}

function closeHistoryModal() {
  document.getElementById('history-modal-overlay').classList.add('hidden');
}

document.getElementById('btn-view-history').addEventListener('click', openHistoryModal);
document.getElementById('btn-close-history').addEventListener('click', closeHistoryModal);

document.getElementById('btn-clear-history').addEventListener('click', async () => {
  const ok = await showModal('Clear your simulated quiz history? This cannot be undone.');
  if (ok) {
    Storage.clearSimHistory();
    renderHistoryModal();
  }
});

document.getElementById('btn-simulate-quiz').addEventListener('click', async () => {
  await quiz.startNew('simulate', allQuestions);
  enterQuiz();
});

// ---------- FULL QUIZ CHOICE MODAL ----------

function openFullQuizModal() {
  const optionsEl = document.getElementById('fullquiz-options');
  optionsEl.innerHTML = '';
  const importantCount = Data.getImportantIndices(allQuestions).length;

  const fullOpt = document.createElement('button');
  fullOpt.className = 'choice-option';
  fullOpt.innerHTML = `<span>Attempt Quiz (All Slides)</span><span class="choice-count">${allQuestions.length} questions</span>`;
  fullOpt.addEventListener('click', () => selectFullQuizSubtype('full'));

  const selectedOpt = document.createElement('button');
  selectedOpt.className = 'choice-option';
  selectedOpt.innerHTML = `<span>Attempt Quiz (Important Slides)</span><span class="choice-count">${importantCount} questions</span>`;
  selectedOpt.addEventListener('click', () => selectFullQuizSubtype('selected'));

  optionsEl.appendChild(fullOpt);
  optionsEl.appendChild(selectedOpt);
  document.getElementById('fullquiz-modal-overlay').classList.remove('hidden');
}

function closeFullQuizModal() {
  document.getElementById('fullquiz-modal-overlay').classList.add('hidden');
}

async function selectFullQuizSubtype(subtype) {
  closeFullQuizModal();
  const existing = Storage.loadFullQuizStateRaw();
  if (existing && existing.entries.length) {
    const label = existing.subtype === 'selected' ? 'Selected Quiz' : 'Full Quiz';
    const ok = await showModal(`Starting a new Full Quiz will discard your paused ${label} progress. Continue? (Only one Full Quiz session is kept at a time.)`);
    if (!ok) return;
  }
  await quiz.startNew('full', allQuestions, { subtype });
  enterQuiz();
}

document.getElementById('btn-full-quiz').addEventListener('click', openFullQuizModal);
document.getElementById('btn-fullquiz-cancel').addEventListener('click', closeFullQuizModal);

document.getElementById('btn-resume-full').addEventListener('click', () => {
  const state = Storage.loadFullQuizStateRaw();
  if (!state) return;
  quiz.resumeFull(state, allQuestions);
  enterQuiz();
});

// ---------- TOPIC QUIZ CHOICE MODAL ----------

function openTopicModal() {
  const optionsEl = document.getElementById('topic-options');
  optionsEl.innerHTML = '';
  const sources = Data.getUniqueSources(allQuestions);

  sources.forEach(src => {
    const count = Data.getTopicIndices(allQuestions, src.file).length;
    const btn = document.createElement('button');
    btn.className = 'choice-option';
    btn.innerHTML = `<span>${src.name}</span><span class="choice-count">${count} questions</span>`;
    btn.addEventListener('click', () => startTopicQuiz(src));
    optionsEl.appendChild(btn);
  });

  document.getElementById('topic-modal-overlay').classList.remove('hidden');
}

function closeTopicModal() {
  document.getElementById('topic-modal-overlay').classList.add('hidden');
}

async function startTopicQuiz(src) {
  closeTopicModal();
  await quiz.startNew('topic', allQuestions, { topicFile: src.file, topicName: src.name });
  enterQuiz();
}

document.getElementById('btn-topic-quiz').addEventListener('click', openTopicModal);
document.getElementById('btn-topic-cancel').addEventListener('click', closeTopicModal);

document.getElementById('btn-read-sources').addEventListener('click', () => {
  renderSourcesList();
  showView('sourcesList');
});

document.getElementById('btn-back-home').addEventListener('click', () => {
  renderHome();
  showView('home');
});

// ---------- QUIZ ----------

function enterQuiz() {
  renderQuestion();
  showView('quiz');
  startTimerIfNeeded();
}

function startTimerIfNeeded() {
  stopTimer();
  const timerEl = document.getElementById('quiz-timer');
  if (quiz.mode !== 'simulate') {
    timerEl.classList.add('hidden');
    return;
  }
  timerEl.classList.remove('hidden');
  updateTimerDisplay();
  quiz.timerInterval = setInterval(() => {
    const remaining = quiz.remainingMs();
    updateTimerDisplay();
    if (remaining <= 0) {
      stopTimer();
      submitQuiz(true);
    }
  }, 1000);
}

function stopTimer() {
  if (quiz.timerInterval) {
    clearInterval(quiz.timerInterval);
    quiz.timerInterval = null;
  }
}

function updateTimerDisplay() {
  const timerEl = document.getElementById('quiz-timer');
  const remaining = quiz.remainingMs();
  const totalSeconds = Math.ceil(remaining / 1000);
  const mm = Math.floor(totalSeconds / 60).toString().padStart(2, '0');
  const ss = (totalSeconds % 60).toString().padStart(2, '0');
  timerEl.textContent = `${mm}:${ss}`;
  timerEl.classList.toggle('low-time', totalSeconds <= 300);
}

function renderQuestion() {
  const q = quiz.currentQuestion;
  const progressText = quiz.mode === 'topic'
    ? `${quiz.topicName} · ${quiz.currentIndex + 1} out of ${quiz.total}`
    : `${quiz.currentIndex + 1} out of ${quiz.total}`;
  document.getElementById('quiz-progress').textContent = progressText;
  document.getElementById('question-text').textContent = q.question;

  const answersList = document.getElementById('answers-list');
  answersList.innerHTML = '';
  const letters = ['A', 'B', 'C', 'D'];

  q.answers.forEach((answerText, idx) => {
    const btn = document.createElement('button');
    btn.className = 'answer-option';
    btn.innerHTML = `<span class="opt-letter">${letters[idx]}</span><span>${answerText}</span>`;

    if (q.userAnswer !== null) {
      btn.disabled = true;
      if (idx === q.correctIndex) btn.classList.add('correct');
      else if (idx === q.userAnswer) btn.classList.add('incorrect');
    } else {
      btn.addEventListener('click', () => {
        quiz.answerCurrent(idx);
        renderQuestion();
      });
    }
    answersList.appendChild(btn);
  });

  const sourceInfo = document.getElementById('source-info');
  if (q.userAnswer !== null) {
    sourceInfo.classList.remove('hidden');
    sourceInfo.innerHTML = `<strong>Source:</strong> ${q.source.name} &middot; Slide ${q.source.slide}`;
  } else {
    sourceInfo.classList.add('hidden');
    sourceInfo.innerHTML = '';
  }

  const prevBtn = document.getElementById('btn-prev');
  const nextBtn = document.getElementById('btn-next');
  if (quiz.mode === 'full' || quiz.mode === 'topic') {
    prevBtn.classList.remove('hidden');
    prevBtn.disabled = !quiz.canGoPrev();
  } else {
    prevBtn.classList.add('hidden');
  }
  nextBtn.disabled = !quiz.canGoNext();
}

document.getElementById('btn-prev').addEventListener('click', () => {
  quiz.goPrev();
  renderQuestion();
});

document.getElementById('btn-next').addEventListener('click', () => {
  quiz.goNext();
  renderQuestion();
});

document.getElementById('btn-exit-quiz').addEventListener('click', async () => {
  if (quiz.mode === 'full' || quiz.mode === 'topic') {
    // Full quiz progress is already persisted after every answer/navigation,
    // so users can leave and resume later without any confirmation. Topic
    // quizzes aren't persisted at all, so leaving is just as casual.
    renderHome();
    showView('home');
    return;
  }

  // Simulate quiz: exiting early always counts as a failed, 0-point attempt.
  stopTimer();
  const ok = await showModal('Exiting now will end this Simulate Quiz and record it as a failed attempt worth 0 points. Continue?');
  if (!ok) {
    startTimerIfNeeded();
    return;
  }
  lastResult = quiz.exitSimulate();
  renderResult();
  showView('result');
});

document.getElementById('btn-submit-quiz').addEventListener('click', async () => {
  const result = quiz.computeResults();
  const unanswered = result.total - result.answeredCount;
  const msg = unanswered > 0
    ? `You have ${unanswered} unanswered question(s). Submit the quiz now?`
    : 'Submit the quiz now?';
  const ok = await showModal(msg);
  if (ok) submitQuiz(false);
});

function submitQuiz(timeUp) {
  stopTimer();
  if (quiz.mode === 'simulate') {
    lastResult = quiz.finishSimulate();
  } else if (quiz.mode === 'full') {
    lastResult = quiz.computeResults();
    quiz.finishFull();
  } else {
    // Topic quizzes are ephemeral: nothing was persisted, nothing to clear.
    lastResult = quiz.computeResults();
    lastResult.topicName = quiz.topicName;
  }
  lastResult.timeUp = timeUp;
  renderResult();
  showView('result');
}

// ---------- RESULT ----------

function renderResult() {
  const r = lastResult;
  const titleEl = document.getElementById('result-title');
  const scoreEl = document.getElementById('result-score');
  const detailsEl = document.getElementById('result-details');

  if (r.failed) {
    titleEl.textContent = 'Quiz Exited';
  } else {
    titleEl.textContent = r.timeUp ? "Time's Up! Quiz Submitted" : 'Quiz Completed!';
  }

  if (r.mode === 'simulate') {
    scoreEl.textContent = `${r.points.toFixed(1)} / ${r.maxPoints.toFixed(1)} points`;
    detailsEl.innerHTML = r.failed
      ? `<span>Exited early &mdash; recorded as a failed attempt (0 points)</span>
         <span>${r.answeredCount} of ${r.total} questions had been answered</span>`
      : `<span>${r.correctCount} correct out of ${r.total} questions</span>
         <span>${r.answeredCount} of ${r.total} questions answered</span>`;
  } else {
    scoreEl.textContent = `${r.correctCount} / ${r.total} correct`;
    const modeLabel = r.mode === 'topic' ? `${r.topicName} quiz` : 'Full Quiz mode';
    detailsEl.innerHTML = `
      <span>${r.answeredCount} of ${r.total} questions answered</span>
      <span>${modeLabel} is not scored with points</span>
    `;
  }
}

// ---------- SOURCES ----------

function renderSourcesList() {
  const grid = document.getElementById('sources-grid');
  grid.innerHTML = '';
  const sources = Data.getUniqueSources(allQuestions);
  sources.forEach(src => {
    const btn = document.createElement('button');
    btn.className = 'option-card';
    btn.innerHTML = `<span class="option-title">${src.name}</span><span class="option-desc">Read full lecture content</span>`;
    btn.addEventListener('click', () => openSourceReader(src));
    grid.appendChild(btn);
  });
}

let readerFile = null;
let readerSlides = [];

async function openSourceReader(src) {
  document.getElementById('reader-title').textContent = src.name;
  const contentEl = document.getElementById('reader-content');
  contentEl.innerHTML = '<p class="slide-line">Loading...</p>';
  showView('sourceReader');

  readerFile = src.file;
  readerSlides = await Sources.fetchSlides(src.file);
  renderReaderContent();
}

function renderReaderContent() {
  const contentEl = document.getElementById('reader-content');
  const onlyImportant = document.getElementById('filter-important-toggle').checked;
  const slidesToShow = onlyImportant
    ? readerSlides.filter(s => Data.isImportantSlide(readerFile, s.number))
    : readerSlides;

  contentEl.innerHTML = '';
  if (!slidesToShow.length) {
    contentEl.innerHTML = '<p class="slide-line">No important slides are marked for this lecture.</p>';
    return;
  }
  contentEl.appendChild(Sources.renderSlides(slidesToShow, readerFile));
}

document.getElementById('filter-important-toggle').addEventListener('change', renderReaderContent);

document.getElementById('btn-sources-back-home').addEventListener('click', () => {
  renderHome();
  showView('home');
});

document.getElementById('btn-reader-back').addEventListener('click', () => {
  renderSourcesList();
  showView('sourcesList');
});

// ---------- INIT ----------

(async function init() {
  // Render home immediately from cookies alone (no network dependency) so
  // buttons don't shift position once the questions fetch resolves.
  renderHome();
  showView('home');
  allQuestions = await Data.loadQuestions();
})();
