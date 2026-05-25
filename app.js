(() => {
  const STORAGE_KEYS = {
    checked: "dental-wordbook.checked.v2",
    chapterColors: "dental-wordbook.chapter-colors.v1",
    banner: "dental-wordbook.pwa-banner-dismissed"
  };

  const chapters = Array.isArray(window.DENTAL_CHAPTERS) ? window.DENTAL_CHAPTERS : [];
  const terms = Array.isArray(window.DENTAL_TERMS) ? window.DENTAL_TERMS : [];
  const COLOR_THEMES = [
    { id: "classic", label: "Classic", colors: ["#6b7f99", "#7d8f69", "#8c7a8f", "#9a8f7a", "#6f8f8c", "#a87979", "#b08a6f", "#9aa3b2"] },
    { id: "pastel", label: "Pastel", colors: ["#b7c9e2", "#c9d8b6", "#e4c7d1", "#d8c7e8", "#f2d6b3", "#b9dede", "#d6d6d6", "#f5e8b8"] },
    { id: "study", label: "Study", colors: ["#4f6f8f", "#5f7f71", "#8a6f4d", "#7b6f92", "#b48b5f", "#6e7f80", "#9b6b6b", "#798086"] },
    { id: "mono", label: "Mono", colors: ["#1f2933", "#374151", "#4b5563", "#6b7280", "#9ca3af", "#cbd5e1"] },
    { id: "bright", label: "Bright", colors: ["#5b8def", "#59c98c", "#ff7aa2", "#ffb84d", "#8b7dff", "#3ec7c1", "#f76e6e", "#ffd93d"] }
  ];
  const DEFAULT_CHAPTER_COLORS = ["#374151", "#4b5563", "#6b7280"];

  const state = {
    chapterId: null,
    categoryId: "all",
    mode: "table",
    practiceMode: "multiple",
    quizDirection: "eng-to-kor",
    paletteChapterId: null,
    paletteTheme: "classic",
    checkedOnly: false,
    checkedCollapsedChapters: new Set(),
    quiz: null
  };

  const els = {
    backButton: document.getElementById("backButton"),
    checkedButton: document.getElementById("checkedButton"),
    checkedCount: document.getElementById("checkedCount"),
    screenTitle: document.getElementById("screenTitle"),
    chapterScreen: document.getElementById("chapterScreen"),
    studyScreen: document.getElementById("studyScreen"),
    chapterMeta: document.getElementById("chapterMeta"),
    chapterTitle: document.getElementById("chapterTitle"),
    chapterAccent: document.getElementById("chapterAccent"),
    categoryFilter: document.getElementById("categoryFilter"),
    content: document.getElementById("content")
  };

  function readSet(key) {
    try {
      const value = JSON.parse(localStorage.getItem(key) || "[]");
      return new Set(Array.isArray(value) ? value : []);
    } catch {
      return new Set();
    }
  }

  function writeSet(key, set) {
    localStorage.setItem(key, JSON.stringify([...set]));
  }

  function readObject(key) {
    try {
      const value = JSON.parse(localStorage.getItem(key) || "{}");
      return value && typeof value === "object" && !Array.isArray(value) ? value : {};
    } catch {
      return {};
    }
  }

  function writeObject(key, value) {
    localStorage.setItem(key, JSON.stringify(value));
  }

  const checkedTerms = readSet(STORAGE_KEYS.checked);
  const chapterColors = readObject(STORAGE_KEYS.chapterColors);

  function escapeHtml(value = "") {
    return String(value).replace(/[&<>"']/g, (char) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#039;"
    }[char]));
  }

  function shuffle(items) {
    const copy = items.slice();
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  function normalizeAnswer(value) {
    return String(value || "").toLowerCase().replace(/[^a-z0-9가-힣]/g, "");
  }

  function getChapter() {
    return chapters.find((chapter) => chapter.id === state.chapterId) || chapters[0];
  }

  function getChapterTerms(chapterId = state.chapterId) {
    return terms
      .filter((term) => term.chapterId === chapterId)
      .sort((a, b) => a.order - b.order);
  }

  function getVisibleTerms() {
    if (state.checkedOnly) {
      return terms.filter((term) => checkedTerms.has(term.id));
    }

    let list = getChapterTerms();
    if (state.categoryId !== "all") {
      list = list.filter((term) => term.categoryId === state.categoryId);
    }
    return list;
  }

  function getCheckedChapterGroups() {
    return chapters
      .map((chapter) => ({
        chapter,
        items: getChapterTerms(chapter.id).filter((term) => checkedTerms.has(term.id))
      }))
      .filter((group) => group.items.length);
  }

  function updateCheckedCount() {
    els.checkedCount.textContent = checkedTerms.size;
    els.checkedButton.classList.toggle("active", checkedTerms.size > 0);
  }

  function getCategory(chapter, categoryId) {
    return chapter?.categories?.find((category) => category.id === categoryId);
  }

  function getChapterColor(chapterId) {
    const chapterIndex = Math.max(0, chapters.findIndex((item) => item.id === chapterId));
    return chapterColors[chapterId] || DEFAULT_CHAPTER_COLORS[chapterIndex % DEFAULT_CHAPTER_COLORS.length] || "#374151";
  }

  function setChapterColor(chapter) {
    const color = getChapterColor(chapter?.id);
    document.documentElement.style.setProperty("--chapter-color", color);
  }

  function renderPalettePanel() {
    const chapter = chapters.find((item) => item.id === state.paletteChapterId);
    if (!chapter) return "";
    const activeTheme = COLOR_THEMES.find((theme) => theme.id === state.paletteTheme) || COLOR_THEMES[0];
    const currentColor = getChapterColor(chapter.id).toLowerCase();

    return `
      <div class="palette-backdrop" data-palette-backdrop>
        <section class="palette-panel" data-palette-panel aria-label="챕터 색상 선택">
          <div class="palette-head">
            <div>
              <p class="eyebrow">Chapter ${chapter.id}</p>
              <h3>${escapeHtml(chapter.title)} 색상</h3>
            </div>
            <button class="palette-reset" type="button" data-color-reset="${chapter.id}">기본색</button>
          </div>
          <div class="palette-tabs">
            ${COLOR_THEMES.map((theme) => `
              <button type="button" class="${theme.id === activeTheme.id ? "active" : ""}" data-color-theme="${theme.id}">
                ${theme.label}
              </button>
            `).join("")}
          </div>
          <div class="palette-swatches">
            ${activeTheme.colors.map((color) => `
              <button
                type="button"
                class="palette-swatch ${color.toLowerCase() === currentColor ? "selected" : ""}"
                style="--swatch:${color}"
                data-color-choice="${color}"
                aria-label="${color}"
              >
                ${color.toLowerCase() === currentColor ? "✓" : ""}
              </button>
            `).join("")}
          </div>
        </section>
      </div>
    `;
  }

  function renderChapterScreen() {
    els.screenTitle.textContent = "치의학용어 단어장";
    els.backButton.classList.add("hidden");
    els.chapterScreen.classList.add("active");
    els.studyScreen.classList.remove("active");
    state.checkedOnly = false;

    const totalTerms = Math.max(735, terms.length);
    els.chapterScreen.innerHTML = `
      <div class="hero-panel">
        <p class="eyebrow">치의학용어 단어장</p>
        <h2>챕터를 선택하고 바로 학습하세요.</h2>
        <p>정리표, 카드, 퀴즈로 시험 전까지 가볍게 반복 학습해요.</p>
        <div class="hero-badges">
          <span class="hero-badge">총 12개 챕터</span>
          <span class="hero-badge">${totalTerms}개 용어</span>
          <span class="hero-badge">체크 · 퀴즈 기능</span>
        </div>
      </div>
      <div class="chapter-list">
        ${chapters.map((chapter) => {
          const count = getChapterTerms(chapter.id).length;
          return `
            <div class="chapter-card" role="button" tabindex="0" data-chapter="${chapter.id}" style="--chapter-color:${getChapterColor(chapter.id)}">
              <span class="chapter-number">${chapter.id}</span>
              <span>
                <h3>${escapeHtml(chapter.title)}</h3>
                <p>${escapeHtml(chapter.description)} · ${count}개</p>
              </span>
              <button class="chapter-color-chip" type="button" data-color-chip="${chapter.id}" style="--chip:${getChapterColor(chapter.id)}" aria-label="${chapter.title} 색상 선택"></button>
              <span class="chapter-arrow">›</span>
            </div>
          `;
        }).join("")}
      </div>
      ${renderPalettePanel()}
    `;
  }

  function openChapter(chapterId) {
    state.chapterId = chapterId;
    state.categoryId = "all";
    state.mode = "table";
    state.practiceMode = "multiple";
    state.checkedOnly = false;
    state.quiz = null;
    showStudyScreen();
  }

  function showStudyScreen() {
    const chapter = getChapter();
    if (!chapter) {
      renderError("챕터를 불러오지 못했습니다. 잠시 후 다시 열어주세요.");
      return;
    }

    setChapterColor(chapter);
    els.screenTitle.textContent = state.checkedOnly ? "체크한 단어" : chapter.title;
    els.backButton.classList.remove("hidden");
    els.chapterScreen.classList.remove("active");
    els.studyScreen.classList.add("active");
    els.chapterMeta.textContent = state.checkedOnly ? "내가 체크한 용어" : `${chapter.id}단원`;
    els.chapterTitle.textContent = state.checkedOnly ? "체크한 단어 모아보기" : chapter.title;
    els.chapterAccent.classList.toggle("hidden", state.checkedOnly);

    renderTabs();
    renderCategoryFilter();
    renderContent();
  }

  function renderTabs() {
    document.querySelectorAll(".tab-button").forEach((button) => {
      button.classList.toggle("active", button.dataset.mode === state.mode);
    });
  }

  function renderCategoryFilter() {
    if (state.checkedOnly || state.mode === "practice") {
      els.categoryFilter.innerHTML = "";
      return;
    }

    const chapter = getChapter();
    const buttons = [{ id: "all", label: "전체" }, ...(chapter.categories || [])];
    els.categoryFilter.innerHTML = buttons.map((category) => `
      <button type="button" class="${state.categoryId === category.id ? "active" : ""}" data-category="${category.id}">
        ${escapeHtml(category.label)}
      </button>
    `).join("");
  }

  function renderContent() {
    if (state.mode === "table") {
      renderTable();
      return;
    }
    if (state.mode === "cards") {
      renderCards();
      return;
    }
    renderPractice();
  }

  function renderTable() {
    const visible = getVisibleTerms();
    if (!visible.length) {
      renderEmpty("표시할 단어가 없습니다.");
      return;
    }

    if (state.checkedOnly) {
      renderCheckedNotebook();
      return;
    }

    const chapter = getChapter();
    const grouped = (chapter.categories || [])
      .map((category) => ({ category, items: visible.filter((term) => term.categoryId === category.id) }))
      .filter((group) => group.items.length);

    els.content.innerHTML = grouped.map((group) => `
      <section>
        <div class="section-title">
          <span class="category-badge">${escapeHtml(group.category.badge)}</span>
          <h3>${escapeHtml(group.category.label)}</h3>
        </div>
        <div class="term-list">${group.items.map(renderTermRow).join("")}</div>
      </section>
    `).join("");
  }

  function renderCheckedNotebook() {
    const groups = getCheckedChapterGroups();
    if (!groups.length) {
      renderEmpty("체크한 단어가 없습니다.");
      return;
    }

    els.content.innerHTML = `
      <div class="checked-notebook">
        ${groups.map(renderCheckedChapterGroup).join("")}
      </div>
    `;
  }

  function renderCheckedChapterGroup(group) {
    const { chapter, items } = group;
    const collapsed = state.checkedCollapsedChapters.has(chapter.id);
    const chapterColor = getChapterColor(chapter.id);
    return `
      <section class="checked-chapter-section" style="--chapter-color:${chapterColor}">
        <button class="checked-section-header" type="button" data-checked-section="${chapter.id}" aria-expanded="${collapsed ? "false" : "true"}">
          <span class="checked-section-main">
            <span class="checked-section-caret" aria-hidden="true">${collapsed ? "▶" : "▼"}</span>
            <span class="checked-section-title">${escapeHtml(chapter.id)} ${escapeHtml(chapter.title)}</span>
          </span>
          <span class="checked-section-count">[${items.length}]</span>
        </button>
        ${collapsed ? "" : `<div class="term-list">${items.map(renderTermRow).join("")}</div>`}
      </section>
    `;
  }

  function renderTermRow(term) {
    const marked = checkedTerms.has(term.id);
    return `
      <article class="term-row ${term.indent ? "indent" : ""} ${marked ? "marked-row" : ""}">
        <div class="term-word">
          <div class="term-eng">${term.indent ? `<span class="indent-arrow" aria-hidden="true">↳</span> ` : ""}${escapeHtml(term.term)}</div>
          ${term.pronunciation ? `<div class="term-pron">[${escapeHtml(term.pronunciation)}]</div>` : ""}
        </div>
        <div class="term-meaning">
          <div class="term-kor">${escapeHtml(term.meaning)}</div>
          ${term.description ? `<div class="term-desc">${escapeHtml(term.description)}</div>` : ""}
          ${term.example ? `<div class="term-desc">예: ${escapeHtml(term.example)}</div>` : ""}
        </div>
        <button class="mark-button ${marked ? "marked" : ""}" type="button" data-mark="${term.id}" aria-label="${marked ? "체크 해제" : "체크"}">
          ✓
        </button>
      </article>
    `;
  }

  function renderCards() {
    const visible = getVisibleTerms();
    if (!visible.length) {
      renderEmpty("암기카드로 볼 단어가 없습니다.");
      return;
    }

    els.content.innerHTML = `
      <div class="card-list">
        ${visible.map((term) => {
          const marked = checkedTerms.has(term.id);
          return `
            <article class="flash-card" data-flip-card>
              <button class="mark-button ${marked ? "marked" : ""}" type="button" data-mark="${term.id}" aria-label="${marked ? "체크 해제" : "체크"}">
                ✓
              </button>
              <div class="term-eng">${escapeHtml(term.term)}</div>
              ${term.pronunciation ? `<div class="term-pron">[${escapeHtml(term.pronunciation)}]</div>` : ""}
              <div class="term-desc">카드를 누르면 뜻을 확인합니다.</div>
              <div class="answer">
                <div class="term-kor">${escapeHtml(term.meaning)}</div>
                ${term.description ? `<div class="term-desc">${escapeHtml(term.description)}</div>` : ""}
              </div>
            </article>
          `;
        }).join("")}
      </div>
    `;
  }

  function renderPractice() {
    if (!state.quiz || state.quiz.type !== state.practiceMode) {
      startQuiz(state.practiceMode);
      return;
    }
    renderQuizQuestion();
  }

  function renderPracticeSwitch() {
    return `
      <div class="practice-switch" aria-label="시험 유형">
        <button type="button" class="${state.practiceMode === "multiple" ? "active" : ""}" data-practice="multiple">객관식</button>
        <button type="button" class="${state.practiceMode === "spelling" ? "active" : ""}" data-practice="spelling">스펠링</button>
      </div>
    `;
  }

  function renderDirectionSwitch() {
    if (state.practiceMode !== "multiple") return "";
    return `
      <div class="direction-switch" aria-label="객관식 문제 방향">
        <button type="button" class="${state.quizDirection === "eng-to-kor" ? "active" : ""}" data-direction="eng-to-kor">영어 → 한글</button>
        <button type="button" class="${state.quizDirection === "kor-to-eng" ? "active" : ""}" data-direction="kor-to-eng">한글 → 영어</button>
      </div>
    `;
  }

  function startQuiz(type) {
    const pool = getVisibleTerms().filter((term) => term.term && term.meaning);
    if (!pool.length) {
      state.quiz = null;
      renderPracticeEmpty("시험에 사용할 단어가 없습니다.");
      return;
    }

    state.quiz = {
      type,
      items: shuffle(pool),
      index: 0,
      score: 0,
      answered: false,
      feedback: ""
    };
    renderQuizQuestion();
  }

  function currentQuizItem() {
    return state.quiz?.items?.[state.quiz.index];
  }

  function renderPracticeEmpty(message) {
    els.content.innerHTML = `${renderPracticeSwitch()}${renderDirectionSwitch()}<div class="empty-panel">${escapeHtml(message)}</div>`;
  }

  function renderQuizQuestion() {
    const quiz = state.quiz;
    if (!quiz) {
      renderPracticeEmpty("시험을 시작할 수 없습니다.");
      return;
    }

    if (quiz.index >= quiz.items.length) {
      renderQuizResult();
      return;
    }

    const item = currentQuizItem();
    const progress = Math.round((quiz.index / quiz.items.length) * 100);
    const isSpelling = quiz.type === "spelling";
    const isKorToEng = state.quizDirection === "kor-to-eng";
    const label = isSpelling ? "뜻에 맞는 영어 용어를 입력하세요" : isKorToEng ? "뜻에 맞는 영어 용어를 고르세요" : "영어 용어의 뜻을 고르세요";
    const prompt = isSpelling || isKorToEng ? item.meaning : item.term;
    const hintTarget = isSpelling || isKorToEng ? item.term : item.meaning;

    els.content.innerHTML = `
      ${renderPracticeSwitch()}
      ${renderDirectionSwitch()}
      <section class="quiz-panel">
        <div class="progress-line"><span style="width:${progress}%"></span></div>
        <div class="quiz-status">
          <span>${quiz.index + 1} / ${quiz.items.length}</span>
          <span>점수 ${quiz.score}</span>
        </div>
        <div class="question-card">
          <div class="question-label">${label}</div>
          <div class="question-term">${escapeHtml(prompt)}</div>
          ${item.pronunciation && !isSpelling && !isKorToEng ? `<div class="term-pron">[${escapeHtml(item.pronunciation)}]</div>` : ""}
        </div>
        <div class="hint-row">
          <span class="hint-pill">글자 수 ${hintTarget.length}</span>
          <span class="hint-pill">첫 글자 ${escapeHtml(hintTarget.trim().charAt(0) || "-")}</span>
        </div>
        ${isSpelling ? renderInputQuiz(item) : renderChoiceQuiz(item)}
        <div class="feedback ${quiz.feedbackClass || ""}">${escapeHtml(quiz.feedback)}</div>
      </section>
    `;
  }

  function renderChoiceQuiz(item) {
    const answerKey = state.quizDirection === "kor-to-eng" ? "term" : "meaning";
    const correctAnswer = item[answerKey];
    const wrongChoices = shuffle(terms.filter((term) => term.id !== item.id && term[answerKey]))
      .slice(0, 3)
      .map((term) => term[answerKey]);
    const choices = shuffle([...wrongChoices, correctAnswer]);
    return `
      <div class="choice-grid">
        ${choices.map((choice) => `
          <button class="choice-button" type="button" data-answer-choice="${escapeHtml(choice)}">${escapeHtml(choice)}</button>
        `).join("")}
      </div>
      <div class="action-row">
        <button class="action-button" type="button" data-skip>건너뛰기</button>
        <button class="action-button primary" type="button" data-next disabled>다음</button>
      </div>
    `;
  }

  function renderInputQuiz(item) {
    if (state.quiz?.answered) {
      return `
        <div class="term-desc">정답 기준: ${escapeHtml(item.term)}</div>
        <div class="action-row">
          <button class="action-button" type="button" data-skip>건너뛰기</button>
          <button class="action-button primary" type="button" data-next>다음</button>
        </div>
      `;
    }

    return `
      <input class="answer-input" type="text" inputmode="text" autocomplete="off" placeholder="영어 용어 입력" data-answer-input>
      <div class="action-row">
        <button class="action-button" type="button" data-skip>건너뛰기</button>
        <button class="action-button primary" type="button" data-submit-answer>확인</button>
      </div>
      <div class="term-desc">정답 기준: ${escapeHtml(item.term)}</div>
    `;
  }

  function answerChoice(selected) {
    const item = currentQuizItem();
    const correctAnswer = state.quizDirection === "kor-to-eng" ? item.term : item.meaning;
    const correct = selected === correctAnswer;
    finishAnswer(correct, selected);
    document.querySelectorAll("[data-answer-choice]").forEach((button) => {
      button.disabled = true;
      if (button.textContent.trim() === correctAnswer) button.classList.add("correct");
      if (button.textContent.trim() === selected && !correct) button.classList.add("wrong");
    });
    const feedback = document.querySelector(".feedback");
    if (feedback) {
      feedback.textContent = state.quiz.feedback;
      feedback.className = `feedback ${state.quiz.feedbackClass || ""}`;
    }
    const next = document.querySelector("[data-next]");
    if (next) next.disabled = false;
  }

  function submitInputAnswer() {
    const input = document.querySelector("[data-answer-input]");
    const item = currentQuizItem();
    const target = state.quiz.type === "spelling" ? item.term : item.meaning;
    const correct = normalizeAnswer(input?.value) === normalizeAnswer(target);
    finishAnswer(correct, input?.value || "");
    renderQuizQuestion();
  }

  function finishAnswer(correct) {
    const quiz = state.quiz;
    const item = currentQuizItem();
    if (!quiz || quiz.answered) return;
    quiz.answered = true;
    if (correct) {
      quiz.score += 1;
      quiz.feedback = "정답입니다.";
      quiz.feedbackClass = "correct";
    } else {
      const correctAnswer = quiz.type === "spelling" || state.quizDirection === "kor-to-eng" ? item.term : item.meaning;
      quiz.feedback = `오답입니다. 정답: ${correctAnswer}`;
      quiz.feedbackClass = "wrong";
    }
  }

  function nextQuestion() {
    if (!state.quiz) return;
    state.quiz.index += 1;
    state.quiz.answered = false;
    state.quiz.feedback = "";
    state.quiz.feedbackClass = "";
    renderQuizQuestion();
  }

  function skipQuestion() {
    if (!state.quiz) return;
    nextQuestion();
  }

  function renderQuizResult() {
    const quiz = state.quiz;
    const percent = quiz.items.length ? Math.round((quiz.score / quiz.items.length) * 100) : 0;
    els.content.innerHTML = `
      ${renderPracticeSwitch()}
      ${renderDirectionSwitch()}
      <section class="result-panel">
        <h3>시험 완료</h3>
        <div class="result-score">${percent}%</div>
        <p>${quiz.items.length}문항 중 ${quiz.score}개 정답</p>
        <div class="action-row">
          <button class="action-button" type="button" data-retry>다시 풀기</button>
          <button class="action-button primary" type="button" data-mode-go="table">정리표 보기</button>
        </div>
      </section>
    `;
  }

  function renderEmpty(message) {
    els.content.innerHTML = `<div class="empty-panel">${escapeHtml(message)}</div>`;
  }

  function renderError(message) {
    els.chapterScreen.innerHTML = `<div class="empty-panel">${escapeHtml(message)}</div>`;
  }

  function toggleMark(termId) {
    if (checkedTerms.has(termId)) {
      checkedTerms.delete(termId);
    } else {
      checkedTerms.add(termId);
    }
    writeSet(STORAGE_KEYS.checked, checkedTerms);
    updateCheckedCount();
    renderContent();
  }

  function saveChapterColor(chapterId, color) {
    chapterColors[chapterId] = color;
    writeObject(STORAGE_KEYS.chapterColors, chapterColors);
    state.paletteChapterId = null;
    if (state.chapterId) {
      showStudyScreen();
    } else {
      renderChapterScreen();
    }
  }

  function resetChapterColor(chapterId) {
    delete chapterColors[chapterId];
    writeObject(STORAGE_KEYS.chapterColors, chapterColors);
    state.paletteChapterId = null;
    if (state.chapterId) {
      showStudyScreen();
    } else {
      renderChapterScreen();
    }
  }

  function openCheckedScreen() {
    if (!checkedTerms.size) {
      alert("체크한 단어가 아직 없습니다.");
      return;
    }
    const first = terms.find((term) => checkedTerms.has(term.id));
    state.chapterId = first?.chapterId || chapters[0]?.id;
    state.categoryId = "all";
    state.mode = "table";
    state.practiceMode = "multiple";
    state.checkedOnly = true;
    state.quiz = null;
    showStudyScreen();
  }

  function goBack() {
    if (state.checkedOnly || state.chapterId) {
      state.checkedOnly = false;
      state.chapterId = null;
      state.quiz = null;
      renderChapterScreen();
      return;
    }
    renderChapterScreen();
  }

  function bindEvents() {
    els.chapterScreen.addEventListener("click", (event) => {
      const chip = event.target.closest("[data-color-chip]");
      if (chip) {
        event.stopPropagation();
        state.paletteChapterId = chip.dataset.colorChip;
        state.paletteTheme = state.paletteTheme || "classic";
        renderChapterScreen();
        return;
      }

      const theme = event.target.closest("[data-color-theme]");
      if (theme) {
        event.stopPropagation();
        state.paletteTheme = theme.dataset.colorTheme;
        renderChapterScreen();
        return;
      }

      const choice = event.target.closest("[data-color-choice]");
      if (choice) {
        event.stopPropagation();
        saveChapterColor(state.paletteChapterId, choice.dataset.colorChoice);
        return;
      }

      const reset = event.target.closest("[data-color-reset]");
      if (reset) {
        event.stopPropagation();
        resetChapterColor(reset.dataset.colorReset);
        return;
      }

      if (event.target.closest("[data-palette-panel]")) {
        return;
      }

      const card = event.target.closest("[data-chapter]");
      if (card) openChapter(card.dataset.chapter);
    });

    els.backButton.addEventListener("click", goBack);
    els.checkedButton.addEventListener("click", openCheckedScreen);

    document.querySelectorAll(".tab-button").forEach((button) => {
      button.addEventListener("click", () => {
        state.mode = button.dataset.mode;
        state.quiz = null;
        renderTabs();
        renderCategoryFilter();
        renderContent();
      });
    });

    els.categoryFilter.addEventListener("click", (event) => {
      const button = event.target.closest("[data-category]");
      if (!button) return;
      state.categoryId = button.dataset.category;
      state.quiz = null;
      renderCategoryFilter();
      renderContent();
    });

    els.content.addEventListener("click", (event) => {
      const section = event.target.closest("[data-checked-section]");
      if (section) {
        const chapterId = section.dataset.checkedSection;
        if (state.checkedCollapsedChapters.has(chapterId)) {
          state.checkedCollapsedChapters.delete(chapterId);
        } else {
          state.checkedCollapsedChapters.add(chapterId);
        }
        renderContent();
        return;
      }

      const mark = event.target.closest("[data-mark]");
      if (mark) {
        event.stopPropagation();
        toggleMark(mark.dataset.mark);
        return;
      }

      const card = event.target.closest("[data-flip-card]");
      if (card) {
        card.classList.toggle("flipped");
        return;
      }

      const choice = event.target.closest("[data-answer-choice]");
      if (choice) {
        answerChoice(choice.textContent.trim());
        return;
      }

      if (event.target.closest("[data-submit-answer]")) {
        submitInputAnswer();
        return;
      }

      if (event.target.closest("[data-next]")) {
        nextQuestion();
        return;
      }

      if (event.target.closest("[data-skip]")) {
        skipQuestion();
        return;
      }

      if (event.target.closest("[data-retry]")) {
        startQuiz(state.practiceMode);
        return;
      }

      const practice = event.target.closest("[data-practice]");
      if (practice) {
        state.practiceMode = practice.dataset.practice;
        state.quiz = null;
        renderContent();
        return;
      }

      const direction = event.target.closest("[data-direction]");
      if (direction) {
        state.quizDirection = direction.dataset.direction;
        state.quiz = null;
        renderContent();
        return;
      }

      const modeGo = event.target.closest("[data-mode-go]");
      if (modeGo) {
        state.mode = modeGo.dataset.modeGo;
        state.quiz = null;
        renderTabs();
        renderCategoryFilter();
        renderContent();
      }
    });

    els.content.addEventListener("keydown", (event) => {
      if (event.key === "Enter" && event.target.matches("[data-answer-input]")) {
        submitInputAnswer();
      }
    });

    document.addEventListener("click", (event) => {
      if (!state.paletteChapterId) return;
      if (event.target.closest("[data-palette-panel]") || event.target.closest("[data-color-chip]")) return;
      state.paletteChapterId = null;
      renderChapterScreen();
    });
  }

  function installPwaFeeling() {
    if ("serviceWorker" in navigator && location.protocol !== "file:") {
      const code = `
        self.addEventListener('install', event => self.skipWaiting());
        self.addEventListener('activate', event => event.waitUntil(clients.claim()));
        self.addEventListener('fetch', event => {
          event.respondWith(caches.open('dental-wordbook-v2').then(cache =>
            cache.match(event.request).then(hit => hit || fetch(event.request).then(response => {
              cache.put(event.request, response.clone());
              return response;
            }).catch(() => hit))
          ));
        });
      `;
      const url = URL.createObjectURL(new Blob([code], { type: "application/javascript" }));
      navigator.serviceWorker.register(url).catch(() => {});
    }
  }

  function init() {
    if (!chapters.length || !terms.length) {
      renderError("단어장 데이터를 불러오지 못했습니다. 잠시 후 다시 열어주세요.");
      return;
    }
    bindEvents();
    updateCheckedCount();
    renderChapterScreen();
    installPwaFeeling();
  }

  init();
})();
