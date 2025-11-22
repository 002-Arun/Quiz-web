function lgn() {
  const id = document.getElementById("studentId").value;
  const pass = document.getElementById("password").value;
  if (id === "" || pass === "") {
    alert("Please fill all fields!");
    return;
  }
  if (id === "Arun" && pass === "arun@123") {
    alert("Login Successful! Redirecting to Quiz...");
    window.location.href = "index.html";
  } else {
    alert("Invalid Student ID or Password!");
  }
}

const qs = (sel) => document.querySelector(sel);
const qsa = (sel) => Array.from(document.querySelectorAll(sel));
function randShuffle(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function formatTime(secs) {
  const m = Math.floor(secs / 60)
    .toString()
    .padStart(2, "0");
  const s = (secs % 60).toString().padStart(2, "0");
  return `${m}:${s}`;
}

function nowISO() {
  return new Date().toLocaleString();
}

const THEME_KEY = "quiz_theme";
const SOUND_KEY = "quiz_sound";

let questionsDB = null;
let currentCategory = null;
let allQuestions = [];
let questionOrder = [];
let currentIndex = 0;
let answers = {};
let skipped = new Set();
let startTime = null;
let timeLeft = 0;
let totalTime = 0;
let timerInterval = null;

const startScreen = qs("#startScreen");
const quizScreen = qs("#quizScreen");
const resultScreen = qs("#resultScreen");

const userNameEl = qs("#userName");
const categorySelect = qs("#categorySelect");
const questionCountEl = qs("#questionCount");
const timePerQEl = qs("#timePerQ");
const startBtn = qs("#startBtn");

const userDisplay = qs("#userDisplay");
const categoryDisplay = qs("#categoryDisplay");

const qIndexEl = qs("#qIndex");
const qTypeEl = qs("#qType");
const qTextEl = qs("#qText");
const qImageWrap = qs("#qImageWrap");
const qImage = qs("#qImage");
const optionsForm = qs("#optionsForm");

const prevBtn = qs("#prevBtn");
const nextBtn = qs("#nextBtn");
const skipBtn = qs("#skipBtn");

const timerEl = qs("#timer");
const timerBarFill = qs("#timerBarFill");

const progressFill = qs("#progressFill");
const progressText = qs("#progressText");

const reviewSkippedBtn = qs("#reviewSkippedBtn");
const submitBtn = qs("#submitBtn");

const leaderboardModal = qs("#leaderboardModal");
const leaderboardContent = qs("#leaderboardContent");
const viewLeaderboard = qs("#viewLeaderboard");
const closeLeaderboard = qs("#closeLeaderboard");
const clearLeaderboard = qs("#clearLeaderboard");

const skippedModal = qs("#skippedModal");
const skippedList = qs("#skippedList");
const closeSkipped = qs("#closeSkipped");
const reviewListEl = qs("#reviewList");
const sampleModal = qs("#sampleModal");
const sampleContent = qs("#sampleContent");
const openSample = qs("#openSample");
const closeSample = qs("#closeSample");

const saveScoreBtn = qs("#saveScoreBtn");
const restartBtn = qs("#restartBtn");
const goHomeBtn = qs("#goHomeBtn");

const themeToggle = qs("#themeToggle");
const soundToggle = qs("#soundToggle");

const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
let soundEnabled = (localStorage.getItem(SOUND_KEY) || "true") === "true";
soundToggle.checked = soundEnabled;

function beep(freq = 440, duration = 0.12, type = "sine", gain = 0.15) {
  if (!soundEnabled) return;
  try {
    const o = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    o.type = type;
    o.frequency.value = freq;
    g.gain.value = gain;
    o.connect(g);
    g.connect(audioCtx.destination);
    o.start();
    g.gain.exponentialRampToValueAtTime(
      0.0001,
      audioCtx.currentTime + duration
    );
    o.stop(audioCtx.currentTime + duration + 0.02);
  } catch (e) {}
}

function soundCorrect() {
  beep(880, 0.15, "triangle", 0.12);
}
function soundWrong() {
  beep(220, 0.2, "sawtooth", 0.12);
}
function soundClick() {
  beep(700, 0.06, "sine", 0.05);
}

function applyTheme(theme) {
  if (theme === "dark") document.body.classList.add("dark");
  else document.body.classList.remove("dark");
  localStorage.setItem(THEME_KEY, theme);
}

const savedTheme = localStorage.getItem(THEME_KEY) || "light";
applyTheme(savedTheme);

themeToggle.addEventListener("click", () => {
  const t = document.body.classList.contains("dark") ? "light" : "dark";
  applyTheme(t);
  soundClick();
});

soundToggle.addEventListener("change", () => {
  soundEnabled = soundToggle.checked;
  localStorage.setItem(SOUND_KEY, soundEnabled);
  soundClick();
});

async function loadQuestionsJSON() {
  try {
    const res = await fetch("question.json");
    if (!res.ok) throw new Error("Failed to load question.json");
    const questionsArray = await res.json();
    const categoriesMap = {};
    questionsArray.forEach((q) => {
      const catName = q.category || "Uncategorized";
      if (!categoriesMap[catName]) {
        categoriesMap[catName] = {
          id: catName.toLowerCase().replace(/\s+/g, "-"),
          name: catName,
          questions: [],
        };
      }
      const transformedQ = {
        id: q.id,
        type: q.type === "tf" ? "truefalse" : q.type,
        question: q.question,
        options: q.options || [],
        image: q.image || null,
      };
      if (q.type === "tf" || q.type === "truefalse") {
        transformedQ.answer = q.answer === true ? 0 : 1;
      } else if (Array.isArray(q.answer) && q.answer.length > 0) {
        if (q.type === "multi") {
          transformedQ.answer = q.answer
            .map((ans) => {
              const idx = q.options.indexOf(ans);
              return idx >= 0 ? idx : null;
            })
            .filter((idx) => idx !== null);
        } else {
          const idx = q.options.indexOf(q.answer[0]);
          transformedQ.answer = idx >= 0 ? idx : 0;
        }
      } else {
        transformedQ.answer = 0;
      }
      categoriesMap[catName].questions.push(transformedQ);
    });

    questionsDB = Object.values(categoriesMap);
    populateCategorySelect();
    sampleContent.textContent = JSON.stringify(
      { categories: questionsDB },
      null,
      2
    );
  } catch (err) {
    console.error(err);
    alert("Could not load question.json. Run a local server.");
  }
}

function populateCategorySelect() {
  categorySelect.innerHTML = "";
  questionsDB.forEach((cat) => {
    const opt = document.createElement("option");
    opt.value = cat.id;
    opt.textContent = cat.name;
    categorySelect.appendChild(opt);
  });
}

startBtn.addEventListener("click", startQuiz);

function startQuiz() {
  const name = userNameEl.value.trim() || "Player";
  const catId = categorySelect.value;
  const qCount = parseInt(questionCountEl.value, 10) || 10;
  const timeSec = parseInt(timePerQEl.value, 10) || 120;

  soundClick();
  if (!catId || !questionsDB) return alert("Choose a category.");

  currentCategory = questionsDB.find((c) => c.id === catId);
  if (!currentCategory) return alert("Category not found.");

  const sourceQs = JSON.parse(JSON.stringify(currentCategory.questions || []));
  if (!sourceQs.length) return alert("No questions available in selected category.");

  allQuestions = randShuffle(sourceQs).slice(
    0,
    Math.min(qCount, sourceQs.length)
  );
  allQuestions.forEach((q) => {
    if (q.options && Array.isArray(q.options)) {
      q._origOptions = [...q.options];
      const idxs = q.options.map((_, i) => i);
      randShuffle(idxs);
      q.options = idxs.map((i) => q._origOptions[i]);
      if (typeof q.answer === "number") {
        const origCorrectValue = q._origOptions[q.answer];
        q._correctIndex = q.options.indexOf(origCorrectValue);
      } else if (Array.isArray(q.answer)) {
        if (q.answer.length > 0 && typeof q.answer[0] === "number") {
          const origCorrectValues = q.answer.map((i) => q._origOptions[i]);
          q._correctIndex = origCorrectValues
            .map((v) => q.options.indexOf(v))
            .filter((i) => i >= 0);
        } else {
          q._correctIndex = q.answer
            .map((v) => q.options.indexOf(v))
            .filter((i) => i >= 0);
        }
      }
    }
  });

  answers = {};
  skipped = new Set();
  questionOrder = allQuestions.map((_, i) => i);
  currentIndex = 0;

  userDisplay.textContent = name;
  categoryDisplay.textContent = currentCategory.name;
  startScreen.classList.add("hidden");
  quizScreen.classList.remove("hidden");
  resultScreen.classList.add("hidden");

  totalTime = timeSec;
  timeLeft = timeSec;
  startTime = Date.now();
  startTimer();

  renderQuestion();
  updateProgress();
}

function startTimer() {
  clearInterval(timerInterval);
  updateTimerUI();
  timerInterval = setInterval(() => {
    timeLeft--;
    if (timeLeft <= 0) {
      clearInterval(timerInterval);
      timeLeft = 0;
      updateTimerUI();
      autoSubmit();
      return;
    }
    updateTimerUI();
  }, 1000);
}

function updateTimerUI() {
  timerEl.textContent = formatTime(timeLeft);
  const pct = Math.max(0, Math.min(1, timeLeft / totalTime));
  timerBarFill.style.width = pct * 100 + "%";
  const el = timerEl;
  el.style.background = "";
  if (pct > 0.6) {
    el.style.background =
      "linear-gradient(90deg, rgba(16,185,129,0.12), transparent)";
  } else if (pct > 0.3) {
    el.style.background =
      "linear-gradient(90deg, rgba(253,224,71,0.12), transparent)";
  } else {
    el.style.background =
      "linear-gradient(90deg, rgba(255,99,71,0.12), transparent)";
  }
}

function autoSubmit() {
  alert("Time's up! Submitting your quiz.");
  soundWrong();
  finishQuiz();
}

function renderQuestion() {
  const qObj = allQuestions[currentIndex];
  if (!qObj) return;

  qIndexEl.textContent = `${currentIndex + 1} / ${allQuestions.length}`;
  qTypeEl.textContent = qObj.type.toUpperCase();
  qTextEl.textContent = qObj.question || "";

  if (qObj.type === "image" && qObj.image) {
    qImageWrap.classList.remove("hidden");
    qImage.src = qObj.image;
  } else {
    qImageWrap.classList.add("hidden");
    qImage.src = "";
  }

  optionsForm.innerHTML = "";
  if (qObj.type === "truefalse") {
    ["True", "False"].forEach((label, idx) => {
      const el = createOptionEl(qObj, label, idx, "radio");
      optionsForm.appendChild(el);
    });
  } else if (qObj.options && qObj.options.length) {
    const inputType = qObj.type === "multi" ? "checkbox" : "radio";
    qObj.options.forEach((opt, i) => {
      const el = createOptionEl(qObj, opt, i, inputType);
      optionsForm.appendChild(el);
    });
  } else {
    const el = document.createElement("div");
    el.textContent = "No options for this question.";
    optionsForm.appendChild(el);
  }

  applySelectionUI();
  prevBtn.disabled = currentIndex === 0;
  nextBtn.disabled = currentIndex === allQuestions.length - 1;

  const card = qs("#questionCard");
  card.classList.remove("fade-out");
  void card.offsetWidth;
  card.classList.add("fade-in");
}

function createOptionEl(qObj, label, idx, inputType = "radio") {
  const wrapper = document.createElement("label");
  wrapper.className = "option";
  wrapper.dataset.index = idx;

  const input = document.createElement("input");
  input.type = inputType;
  input.name = "option";
  input.value = idx;

  if (inputType === "checkbox") input.name = `opt_${idx}`;

  const span = document.createElement("span");
  span.textContent = label;

  wrapper.appendChild(input);
  wrapper.appendChild(span);

  wrapper.addEventListener("click", (e) => {
    soundClick();
    setTimeout(() => {
      saveAnswerFromUI();
    }, 10);
  });

  return wrapper;
}

function saveAnswerFromUI(markSkipped = false) {
  const qIdx = currentIndex;
  const qObj = allQuestions[qIdx];
  const inputs = Array.from(optionsForm.querySelectorAll("input"));
  if (!inputs.length) return;

  if (qObj.type === "multi") {
    const selected = inputs
      .filter((i) => i.checked)
      .map((i) => parseInt(i.value, 10));
    answers[qIdx] = {
      selected,
      skipped: !!markSkipped && selected.length === 0,
    };
  } else {
    const sel = inputs.find((i) => i.checked);
    if (sel) {
      answers[qIdx] = { selected: parseInt(sel.value, 10), skipped: false };
    } else {
      answers[qIdx] = { selected: null, skipped: markSkipped === true };
    }
  }

  if (markSkipped) skipped.add(qIdx);
  else skipped.delete(qIdx);

  updateProgress();
}

function applySelectionUI() {
  const qIdx = currentIndex;
  const saved = answers[qIdx];
  const inputs = Array.from(optionsForm.querySelectorAll("input"));
  if (!inputs.length) return;

  if (!saved) {
    inputs.forEach((i) => (i.checked = false));
    Array.from(optionsForm.children).forEach((ch) =>
      ch.classList.remove("selected")
    );
    return;
  }

  if (Array.isArray(saved.selected)) {
    inputs.forEach((i) => {
      i.checked = saved.selected.includes(parseInt(i.value, 10));
    });
  } else {
    inputs.forEach((i) => {
      i.checked = parseInt(i.value, 10) === saved.selected;
    });
  }

  Array.from(optionsForm.children).forEach((ch) => {
    const input = ch.querySelector("input");
    if (!input) return;
    ch.classList.toggle("selected", input.checked);
  });
}

nextBtn.addEventListener("click", () => {
  saveAnswerFromUI();
  goToIndex(currentIndex + 1);
  soundClick();
});

prevBtn.addEventListener("click", () => {
  saveAnswerFromUI();
  goToIndex(currentIndex - 1);
  soundClick();
});

skipBtn.addEventListener("click", () => {
  saveAnswerFromUI(true);
  goToIndex(Math.min(allQuestions.length - 1, currentIndex + 1));
  soundClick();
});

function goToIndex(i) {
  if (i < 0 || i >= allQuestions.length) return;
  const card = qs("#questionCard");
  card.classList.remove("fade-in");
  card.classList.add("fade-out");
  setTimeout(() => {
    currentIndex = i;
    renderQuestion();
  }, 160);
}

function updateProgress() {
  const total = allQuestions.length;
  const answeredCount = Object.keys(answers).filter((k) => {
    const a = answers[k];
    return (
      a &&
      a.selected !== null &&
      ((Array.isArray(a.selected) && a.selected.length > 0) ||
        (!Array.isArray(a.selected) && a.selected !== null))
    );
  }).length;
  const percent = Math.round((answeredCount / total) * 100);
  progressFill.style.width = percent + "%";
  progressText.textContent = `${answeredCount} / ${total}`;
}

reviewSkippedBtn.addEventListener("click", () => {
  populateSkippedList();
  skippedModal.classList.remove("hidden");
  soundClick();
});

function populateSkippedList() {
  skippedList.innerHTML = "";
  const s = Array.from(skipped);
  if (!s.length) {
    skippedList.innerHTML = "<div class='muted'>No skipped questions</div>";
    return;
  }
  s.forEach((i) => {
    const item = document.createElement("div");
    item.className = "review-item";
    item.innerHTML = `<div><strong>Q${i + 1}</strong> - ${
      allQuestions[i].question
    }</div>`;
    const btn = document.createElement("button");
    btn.className = "btn";
    btn.textContent = "Go";
    btn.addEventListener("click", () => {
      skippedModal.classList.add("hidden");
      goToIndex(i);
    });
    item.appendChild(btn);
    skippedList.appendChild(item);
  });
}

closeSkipped.addEventListener("click", () => {
  skippedModal.classList.add("hidden");
  soundClick();
});

submitBtn.addEventListener("click", () => {
  saveAnswerFromUI();
  const notAnswered = allQuestions
    .map((q, i) => i)
    .filter((i) => {
      const a = answers[i];
      if (
        !a ||
        a.selected === null ||
        (Array.isArray(a.selected) && a.selected.length === 0)
      )
        return true;
      return false;
    });
  if (
    notAnswered.length &&
    !confirm(
      `You have ${notAnswered.length} unanswered questions. Submit anyway?`
    )
  ) {
    return;
  }
  finishQuiz();
});

function finishQuiz() {
  clearInterval(timerInterval);
  computeResults();
  quizScreen.classList.add("hidden");
  resultScreen.classList.remove("hidden");
  soundClick();
}

function computeResults() {
  const total = allQuestions.length;
  let correct = 0,
    wrong = 0,
    skippedCount = 0;

  const reviewItems = [];

  allQuestions.forEach((q, idx) => {
    const user = answers[idx];
    let userSelected = null;
    if (
      !user ||
      user.selected === null ||
      (Array.isArray(user.selected) && user.selected.length === 0)
    ) {
      skippedCount++;
      reviewItems.push({ q, idx, status: "skipped", userSelected: null });
      return;
    }

    if (q.type === "multi") {
      let correctIdxs = [];
      if (q._correctIndex !== undefined) {
        correctIdxs = Array.isArray(q._correctIndex)
          ? q._correctIndex
          : [q._correctIndex];
      } else if (Array.isArray(q.answer)) {
        correctIdxs = q.answer;
      } else {
        correctIdxs = [q.answer];
      }
      const u = Array.isArray(user.selected)
        ? user.selected.sort()
        : [user.selected];
      const match = arraysEqual(u.sort(), correctIdxs.sort());
      if (match) {
        correct++;
        reviewItems.push({ q, idx, status: "correct", userSelected: u });
      } else {
        wrong++;
        reviewItems.push({ q, idx, status: "wrong", userSelected: u });
      }
    } else if (q.type === "truefalse") {
      const correctAnswer = q.answer === 0;
      const u = user.selected === 0;
      if (u === correctAnswer) {
        correct++;
        reviewItems.push({ q, idx, status: "correct", userSelected: u });
      } else {
        wrong++;
        reviewItems.push({ q, idx, status: "wrong", userSelected: u });
      }
    } else {
      const correctIdx =
        q._correctIndex !== undefined
          ? q._correctIndex
          : Array.isArray(q.answer)
          ? q.answer[0]
          : q.answer;
      if (parseInt(user.selected, 10) === parseInt(correctIdx, 10)) {
        correct++;
        reviewItems.push({
          q,
          idx,
          status: "correct",
          userSelected: user.selected,
        });
      } else {
        wrong++;
        reviewItems.push({
          q,
          idx,
          status: "wrong",
          userSelected: user.selected,
        });
      }
    }
  });

  const totalAnswered = total - skippedCount;
  const accuracy = totalAnswered
    ? Math.round((correct / totalAnswered) * 100)
    : 0;
  const timeTaken = totalTime - timeLeft;

  const summary = qs("#summary");
  summary.innerHTML = `
    <div class="small muted" style="margin-bottom:16px">Category: <strong>${
      currentCategory.name
    }</strong></div>
    <div style="display:flex;gap:20px;flex-wrap:wrap;justify-content:space-around">
      <div style="flex:1;min-width:120px;text-align:center;padding:16px;background:rgba(108,92,231,0.08);border-radius:10px">
        <div style="font-size:0.85rem;color:var(--muted);margin-bottom:8px;font-weight:600">Score</div>
        <div style="font-size:2rem;font-weight:700;color:var(--accent)">${correct} / ${total}</div>
      </div>
      <div style="flex:1;min-width:120px;text-align:center;padding:16px;background:rgba(16,185,129,0.08);border-radius:10px">
        <div style="font-size:0.85rem;color:var(--muted);margin-bottom:8px;font-weight:600">Accuracy</div>
        <div style="font-size:2rem;font-weight:700;color:var(--success)">${accuracy}%</div>
      </div>
      <div style="flex:1;min-width:120px;text-align:center;padding:16px;background:rgba(59,130,246,0.08);border-radius:10px">
        <div style="font-size:0.85rem;color:var(--muted);margin-bottom:8px;font-weight:600">Answered</div>
        <div style="font-size:1.8rem;font-weight:700;color:var(--info)">${totalAnswered}</div>
      </div>
      <div style="flex:1;min-width:120px;text-align:center;padding:16px;background:rgba(245,158,11,0.08);border-radius:10px">
        <div style="font-size:0.85rem;color:var(--muted);margin-bottom:8px;font-weight:600">Skipped</div>
        <div style="font-size:1.8rem;font-weight:700;color:var(--warning)">${skippedCount}</div>
      </div>
      <div style="flex:1;min-width:120px;text-align:center;padding:16px;background:rgba(0,184,148,0.08);border-radius:10px">
        <div style="font-size:0.85rem;color:var(--muted);margin-bottom:8px;font-weight:600">Time</div>
        <div style="font-size:1.8rem;font-weight:700;color:var(--accent-2)">${formatTime(
          timeTaken
        )}</div>
      </div>
    </div>
  `;

  resultScreen.dataset.score = correct;
  resultScreen.dataset.total = total;
  resultScreen.dataset.accuracy = accuracy;
  resultScreen.dataset.time = timeTaken;
  resultScreen.dataset.review = JSON.stringify(reviewItems);

  populateReviewList(reviewItems);

  if (correct >= wrong) soundCorrect();
  else soundWrong();
}

function arraysEqual(a, b) {
  if (!a || !b || a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
}

function populateReviewList(items) {
  reviewListEl.innerHTML = "";
  items.forEach((it) => {
    const el = document.createElement("div");
    el.className =
      "review-item " +
      (it.status === "correct"
        ? "correct"
        : it.status === "wrong"
        ? "wrong"
        : "");
    const q = it.q;
    const userAns = it.userSelected;
    let correctText = "";
    if (q.type === "truefalse") {
      correctText = q.answer === 0 ? "True" : "False";
    } else if (q.options) {
      let correctIdx =
        q._correctIndex !== undefined
          ? q._correctIndex
          : Array.isArray(q.answer)
          ? q.answer
          : [q.answer];
      if (Array.isArray(correctIdx)) {
        correctText = correctIdx
          .map((i) => q.options[i])
          .filter((t) => t !== undefined)
          .join(", ");
      } else {
        correctText = q.options[correctIdx] || String(correctIdx);
      }
    } else {
      correctText = Array.isArray(q.answer)
        ? q.answer.join(", ")
        : String(q.answer);
    }

    const userText = (() => {
      if (userAns === null) return "<em>Skipped</em>";
      if (q.type === "truefalse") return userAns ? "True" : "False";
      if (q.type === "multi")
        return userAns.map((i) => q.options[i]).join(", ");
      if (q.options) return q.options[userAns];
      return userAns;
    })();

    el.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center">
        <div>
          <div><strong>Q${it.idx + 1}:</strong> ${q.question}</div>
          ${
            q.type === "image" && q.image
              ? `<div style="margin-top:8px"><img src="${q.image}" style="max-width:180px;border-radius:6px" /></div>`
              : ""
          }
          <div class="muted small" style="margin-top:6px">Correct: ${correctText} · Your answer: ${userText}</div>
        </div>
        <div style="text-align:right">
          <div style="font-weight:700">${
            it.status === "correct"
              ? "Correct"
              : it.status === "wrong"
              ? "Wrong"
              : "Skipped"
          }</div>
        </div>
      </div>
    `;
    reviewListEl.appendChild(el);
  });
}

viewLeaderboard.addEventListener("click", () => {
  populateLeaderboard();
  leaderboardModal.classList.remove("hidden");
  soundClick();
});

closeLeaderboard.addEventListener("click", () => {
  leaderboardModal.classList.add("hidden");
  soundClick();
});

clearLeaderboard.addEventListener("click", () => {
  if (!confirm("Clear leaderboard for this category?")) return;
  localStorage.removeItem(leaderboardKey());
  populateLeaderboard();
});

function leaderboardKey() {
  return `quiz_leaderboard_${currentCategory ? currentCategory.id : "global"}`;
}

function saveScoreToLeaderboard() {
  const name = userNameEl.value.trim() || userDisplay.textContent || "Player";
  const score = resultScreen.dataset.score || 0;
  const total = resultScreen.dataset.total || 0;
  const accuracy = resultScreen.dataset.accuracy || 0;
  const time = resultScreen.dataset.time || 0;
  const entry = {
    name,
    score: Number(score),
    total: Number(total),
    accuracy: Number(accuracy),
    time: Number(time),
    date: nowISO(),
    category: currentCategory ? currentCategory.id : "unknown",
  };

  const key = leaderboardKey();
  const arr = JSON.parse(localStorage.getItem(key) || "[]");
  arr.push(entry);
  arr.sort(
    (a, b) => b.score - a.score || b.accuracy - a.accuracy || a.time - b.time
  );
  localStorage.setItem(key, JSON.stringify(arr.slice(0, 20)));
  populateLeaderboard();
  alert("Saved to leaderboard!");
  soundClick();
}

saveScoreBtn.addEventListener("click", saveScoreToLeaderboard);

function populateLeaderboard() {
  const key = leaderboardKey();
  const arr = JSON.parse(localStorage.getItem(key) || "[]");
  if (!arr.length) {
    leaderboardContent.innerHTML =
      "<div class='muted'>No scores yet for this category.</div>";
    return;
  }
  const rows = arr
    .map(
      (
        e,
        i
      ) => `<div style="display:flex;justify-content:space-between;padding:8px 0;border-bottom:1px solid rgba(0,0,0,0.04)">
    <div><strong>${i + 1}. ${e.name}</strong><div class="muted small">${
        e.date
      }</div></div>
    <div style="text-align:right">${e.score}/${e.total} · ${e.accuracy}%</div>
  </div>`
    )
    .join("");
  leaderboardContent.innerHTML = rows;
}

restartBtn.addEventListener("click", () => {
  resultScreen.classList.add("hidden");
  startScreen.classList.remove("hidden");
  quizScreen.classList.add("hidden");
  soundClick();
});

goHomeBtn.addEventListener("click", () => {
  location.reload();
});

openSample.addEventListener("click", () => {
  sampleModal.classList.remove("hidden");
  soundClick();
});
closeSample.addEventListener("click", () => {
  sampleModal.classList.add("hidden");
  soundClick();
});

loadQuestionsJSON();

closeLeaderboard.addEventListener("click", () =>
  leaderboardModal.classList.add("hidden")
);

optionsForm.addEventListener("change", () => {
  Array.from(optionsForm.children).forEach((ch) => {
    const input = ch.querySelector("input");
    if (!input) return;
    ch.classList.toggle("selected", input.checked);
  });
  saveAnswerFromUI();
});

function indicateWrong() {
  const card = qs("#questionCard");
  card.classList.add("shake");
  setTimeout(() => card.classList.remove("shake"), 600);
}

window.addEventListener("beforeunload", (e) => {
  if (!quizScreen.classList.contains("hidden")) {
    (e || window.event).returnValue = "You have an active quiz. Leave page?";
    return "You have an active quiz. Leave page?";
  }
});
