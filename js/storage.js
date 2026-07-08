// Cookie-based persistence (client-side only, no server/global storage).

const Storage = {
  FULL_QUIZ_KEY: 'pst_full_quiz_state',
  SIM_HISTORY_KEY: 'pst_sim_history',
  HISTORY_LIMIT: 20,

  setCookie(name, value, days) {
    const maxAge = days * 24 * 60 * 60;
    document.cookie = `${name}=${encodeURIComponent(value)};max-age=${maxAge};path=/;SameSite=Lax`;
  },

  getCookie(name) {
    const match = document.cookie.match(new RegExp('(?:^|; )' + name + '=([^;]*)'));
    return match ? decodeURIComponent(match[1]) : null;
  },

  deleteCookie(name) {
    document.cookie = `${name}=;max-age=0;path=/;SameSite=Lax`;
  },

  saveJSON(name, obj, days = 30) {
    try {
      this.setCookie(name, JSON.stringify(obj), days);
    } catch (e) {
      console.warn('Failed to save cookie', name, e);
    }
  },

  loadJSON(name) {
    const raw = this.getCookie(name);
    if (!raw) return null;
    try {
      return JSON.parse(raw);
    } catch (e) {
      return null;
    }
  },

  // --- Full quiz resume state ---
  // Cookies are capped at ~4KB, and 150+ questions with full text/answers
  // embedded is ~50KB as JSON. Instead we persist only: a 1-char subtype
  // flag ('f'=full, 's'=selected), current index (3 digits), and per
  // question a fixed-width 8-char block of
  // [originalIndex(3)][answerOrder(4)][userAnswer(1, 'x'=unanswered)].
  // This keeps a 150-question state under ~1.3KB using only [0-9xfs] chars,
  // so no URI-encoding overhead either. Only one Full Quiz session (either
  // subtype) is ever persisted at a time.
  saveFullQuizState(questions, currentIndex, subtype) {
    const subtypeChar = subtype === 'selected' ? 's' : 'f';
    const body = questions.map(q => {
      const oi = String(q.originalIndex).padStart(3, '0');
      const perm = q.optionOrder.join('');
      const ans = q.userAnswer === null ? 'x' : String(q.userAnswer);
      return oi + perm + ans;
    }).join('');
    const encoded = subtypeChar + String(currentIndex).padStart(3, '0') + body;
    this.setCookie(this.FULL_QUIZ_KEY, encoded, 14);
  },

  loadFullQuizStateRaw() {
    const raw = this.getCookie(this.FULL_QUIZ_KEY);
    if (!raw || raw.length < 4 || (raw[0] !== 'f' && raw[0] !== 's')) return null;
    const subtype = raw[0] === 's' ? 'selected' : 'full';
    const currentIndex = parseInt(raw.slice(1, 4), 10);
    const body = raw.slice(4);
    const entries = [];
    for (let pos = 0; pos + 8 <= body.length; pos += 8) {
      const chunk = body.slice(pos, pos + 8);
      entries.push({
        originalIndex: parseInt(chunk.slice(0, 3), 10),
        optionOrder: chunk.slice(3, 7).split('').map(Number),
        userAnswer: chunk[7] === 'x' ? null : parseInt(chunk[7], 10)
      });
    }
    if (!entries.length) return null;
    return { subtype, currentIndex, entries };
  },

  clearFullQuizState() {
    this.deleteCookie(this.FULL_QUIZ_KEY);
  },

  // --- Simulated quiz history ---
  // Compact encoding to avoid JSON's quote/colon/comma URI-encoding overhead:
  // one entry per "epochMs-correctCount-answeredCount-total-failed" block, joined by "_".
  // failed=1 means the attempt was exited early and is recorded as 0 points.
  getSimHistory() {
    const raw = this.getCookie(this.SIM_HISTORY_KEY);
    if (!raw) return [];
    return raw.split('_').filter(Boolean).map(chunk => {
      const [date, correctCount, answeredCount, total, failed] = chunk.split('-').map(Number);
      const isFailed = failed === 1;
      return {
        date,
        correctCount: isFailed ? 0 : correctCount,
        answeredCount,
        total,
        failed: isFailed,
        points: isFailed ? 0 : correctCount * 0.5,
        maxPoints: total * 0.5
      };
    });
  },
  addSimHistoryEntry({ correctCount, answeredCount, total, failed = false }) {
    const history = this.getSimHistory().slice(0, this.HISTORY_LIMIT - 1);
    history.unshift({ date: Date.now(), correctCount, answeredCount, total, failed });
    const encoded = history
      .map(h => `${h.date}-${h.correctCount}-${h.answeredCount}-${h.total}-${h.failed ? 1 : 0}`)
      .join('_');
    this.setCookie(this.SIM_HISTORY_KEY, encoded, 365);
  },
  clearSimHistory() {
    this.deleteCookie(this.SIM_HISTORY_KEY);
  }
};
