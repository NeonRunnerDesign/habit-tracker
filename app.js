(() => {
  'use strict';

  const STORAGE_KEY = 'neon_habit_tracker_v1';

  const MONTH_NAMES = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];
  const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const DAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const CHECK_ICON = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>`;
  const NOTE_ICON = `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg>`;
  const EDIT_ICON = `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>`;
  const TRASH_ICON = `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg>`;

  // ============================================================
  // Date Utilities (Local Timezone Safe)
  // ============================================================
  function pad(n) {
    return String(n).padStart(2, '0');
  }

  function toDateKey(date) {
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
  }

  function parseDateKey(key) {
    const [y, m, d] = key.split('-').map(Number);
    return new Date(y, m - 1, d);
  }

  function addDays(date, delta) {
    const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
    d.setDate(d.getDate() + delta);
    return d;
  }

  function getToday() {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), now.getDate());
  }

  function getMondayOfWeek(date) {
    const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
    const day = d.getDay(); // 0=Sun, 1=Mon...
    const diff = day === 0 ? -6 : 1 - day;
    d.setDate(d.getDate() + diff);
    return d;
  }

  function daysInMonth(year, monthIndex) {
    return new Date(year, monthIndex + 1, 0).getDate();
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  // ============================================================
  // State & Persistence
  // ============================================================
  const THEME_LABELS = {
    'cyberpunk': 'Cyberpunk Neon',
    'star-trek': 'Star Trek',
    'zen-garden': 'Japanese Zen Garden',
    'pastel': 'Pastel Colours',
    'paper-craft': 'Paper Craft'
  };

  let state = {
    version: 1,
    habits: [],
    logs: {}, // { "YYYY-MM-DD": { [habitId]: true } }
    notes: {}, // { "YYYY-MM-DD": { [habitId]: "note text" } }
    todos: [], // [{ id, text, done, createdAt }]
    settings: {
      promptNoteOnCheckin: true,
      theme: 'cyberpunk'
    }
  };

  let ui = {
    activeView: 'daily',
    selectedDate: getToday(),
    frontCalYear: getToday().getFullYear(),
    frontCalMonth: getToday().getMonth(),
    weekStart: getMondayOfWeek(getToday()),
    monthYear: getToday().getFullYear(),
    monthIndex: getToday().getMonth(),
    annualYear: getToday().getFullYear(),
    monthlyHabitFilter: 'all',
    annualHabitFilter: 'all',
    selectedColor: 'cyan'
  };

  function generateId() {
    return 'h_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 7);
  }

  function buildDemoData() {
    const today = getToday();
    const habits = [
      { id: 'h_hydrate', name: 'Hydrate 2.5L Water', category: 'Health', color: 'cyan', createdAt: toDateKey(addDays(today, -90)) },
      { id: 'h_deepwork', name: 'Deep Work (60 min)', category: 'Focus', color: 'magenta', createdAt: toDateKey(addDays(today, -90)) },
      { id: 'h_workout', name: 'Strength / Cardio', category: 'Fitness', color: 'lime', createdAt: toDateKey(addDays(today, -90)) },
      { id: 'h_read', name: 'Read 20 Pages', category: 'Mind', color: 'violet', createdAt: toDateKey(addDays(today, -90)) }
    ];

    const logs = {};
    // Seed realistic history over the past 65 days so weekly/monthly/annual views shine immediately
    for (let offset = 65; offset >= 1; offset--) {
      const d = addDays(today, -offset);
      const key = toDateKey(d);
      const dayLog = {};

      // Deterministic pseudo-random pattern per day/habit
      const seed = d.getDate() * 13 + (d.getMonth() + 1) * 7;
      if (offset <= 6 || seed % 5 !== 0) dayLog.h_hydrate = true;
      if (offset <= 4 || seed % 4 !== 1) dayLog.h_deepwork = true;
      if (offset <= 3 || (seed + offset) % 3 !== 0) dayLog.h_workout = true;
      if (offset <= 9 || (seed + 2) % 4 !== 0) dayLog.h_read = true;

      if (Object.keys(dayLog).length > 0) {
        logs[key] = dayLog;
      }
    }

    // Mark first habit done today as an example
    const todayKey = toDateKey(today);
    logs[todayKey] = { h_hydrate: true };
    const notes = {
      [todayKey]: {
        h_hydrate: 'Hit 2.5L before 6pm — felt super focused.'
      }
    };

    const todos = [
      { id: 't_1', text: 'Review weekly goals & priorities', done: false, createdAt: todayKey },
      { id: 't_2', text: 'Prep workout gear for tomorrow', done: true, createdAt: todayKey }
    ];

    return {
      version: 1,
      habits,
      logs,
      notes,
      todos,
      settings: { promptNoteOnCheckin: true, theme: 'cyberpunk' }
    };
  }

  function sanitizeTheme(themeId) {
    return Object.prototype.hasOwnProperty.call(THEME_LABELS, themeId) ? themeId : 'cyberpunk';
  }

  const THEME_BAR_COLORS = {
    'cyberpunk': '#06080f',
    'star-trek': '#000000',
    'zen-garden': '#f3efe6',
    'pastel': '#fdf7ff',
    'paper-craft': '#efe6d5'
  };

  function applyTheme(themeId) {
    const clean = sanitizeTheme(themeId);
    if (clean === 'cyberpunk') {
      document.documentElement.removeAttribute('data-theme');
    } else {
      document.documentElement.setAttribute('data-theme', clean);
    }
    const metaTheme = document.getElementById('meta-theme-color');
    if (metaTheme) {
      metaTheme.setAttribute('content', THEME_BAR_COLORS[clean] || '#06080f');
    }
    document.querySelectorAll('#theme-grid .theme-option').forEach((btn) => {
      const isMatch = btn.dataset.themeChoice === clean;
      btn.classList.toggle('active', isMatch);
      btn.setAttribute('aria-checked', String(isMatch));
    });
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        state = buildDemoData();
        saveState();
        return;
      }
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.habits) && typeof parsed.logs === 'object') {
        state = {
          version: 1,
          habits: parsed.habits,
          logs: parsed.logs || {},
          notes: parsed.notes && typeof parsed.notes === 'object' ? parsed.notes : {},
          todos: Array.isArray(parsed.todos) ? parsed.todos : [],
          settings: {
            promptNoteOnCheckin: parsed.settings && typeof parsed.settings.promptNoteOnCheckin === 'boolean'
              ? parsed.settings.promptNoteOnCheckin
              : true,
            theme: sanitizeTheme(parsed.settings && parsed.settings.theme)
          }
        };
      } else {
        state = buildDemoData();
        saveState();
      }
    } catch {
      state = buildDemoData();
    }
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (err) {
      showToast('Warning: Could not save to localStorage');
      console.error(err);
    }
  }

  // ============================================================
  // Core Habit & Streak Logic
  // ============================================================
  function isLogged(dateKey, habitId) {
    return Boolean(state.logs[dateKey] && state.logs[dateKey][habitId]);
  }

  function getNote(dateKey, habitId) {
    return (state.notes[dateKey] && state.notes[dateKey][habitId]) || '';
  }

  function setNote(dateKey, habitId, text) {
    const trimmed = String(text || '').trim();
    if (!state.notes[dateKey]) {
      state.notes[dateKey] = {};
    }
    if (trimmed) {
      state.notes[dateKey][habitId] = trimmed;
    } else {
      delete state.notes[dateKey][habitId];
      if (Object.keys(state.notes[dateKey]).length === 0) {
        delete state.notes[dateKey];
      }
    }
    saveState();
    renderAll();
  }

  function toggleLog(dateKey, habitId) {
    if (!state.logs[dateKey]) {
      state.logs[dateKey] = {};
    }
    let checkedOn = false;
    if (state.logs[dateKey][habitId]) {
      delete state.logs[dateKey][habitId];
      if (Object.keys(state.logs[dateKey]).length === 0) {
        delete state.logs[dateKey];
      }
    } else {
      state.logs[dateKey][habitId] = true;
      checkedOn = true;
    }
    saveState();
    renderAll();

    if (checkedOn && state.settings.promptNoteOnCheckin) {
      openNoteModal(dateKey, habitId);
    }
  }

  function getCurrentStreak(habitId) {
    const today = getToday();
    const todayKey = toDateKey(today);
    let cursor = isLogged(todayKey, habitId) ? today : addDays(today, -1);
    let streak = 0;

    while (isLogged(toDateKey(cursor), habitId)) {
      streak++;
      cursor = addDays(cursor, -1);
    }
    return streak;
  }

  function getBestStreak(habitId) {
    const dates = Object.keys(state.logs)
      .filter((k) => state.logs[k] && state.logs[k][habitId])
      .sort();

    if (dates.length === 0) return 0;

    let best = 1;
    let current = 1;

    for (let i = 1; i < dates.length; i++) {
      const prev = parseDateKey(dates[i - 1]);
      const curr = parseDateKey(dates[i]);
      const diffDays = Math.round((curr - prev) / 86400000);
      if (diffDays === 1) {
        current++;
        if (current > best) best = current;
      } else if (diffDays > 1) {
        current = 1;
      }
    }
    return best;
  }

  function getDayCompletion(dateKey, habitFilter = 'all') {
    if (state.habits.length === 0) return { done: 0, total: 0, ratio: 0 };

    if (habitFilter !== 'all') {
      const done = isLogged(dateKey, habitFilter) ? 1 : 0;
      return { done, total: 1, ratio: done };
    }

    const total = state.habits.length;
    let done = 0;
    for (const h of state.habits) {
      if (isLogged(dateKey, h.id)) done++;
    }
    return { done, total, ratio: total > 0 ? done / total : 0 };
  }

  function ratioToLevel(ratio) {
    if (ratio <= 0) return 0;
    if (ratio < 0.35) return 1;
    if (ratio < 0.65) return 2;
    if (ratio < 1) return 3;
    return 4;
  }

  // ============================================================
  // Rendering: Top Stats Strip
  // ============================================================
  function renderStats() {
    const today = getToday();
    const todayKey = toDateKey(today);
    const totalHabits = state.habits.length;

    // Today's sync
    const todayComp = getDayCompletion(todayKey);
    const todayPct = totalHabits > 0 ? Math.round(todayComp.ratio * 100) : 0;
    document.getElementById('stat-today-pct').textContent = `${todayPct}%`;
    document.getElementById('stat-today-count').textContent = `${todayComp.done} / ${todayComp.total}`;
    document.getElementById('stat-today-bar').style.width = `${todayPct}%`;

    // Top active streak
    let topStreak = 0;
    let topName = '—';
    for (const h of state.habits) {
      const s = getCurrentStreak(h.id);
      if (s > topStreak) {
        topStreak = s;
        topName = h.name;
      }
    }
    document.getElementById('stat-top-streak').textContent = `${topStreak}d`;
    document.getElementById('stat-top-streak-name').textContent = topStreak > 0 ? topName : 'Start a streak';

    // 7-day consistency
    let weekDone = 0;
    const weekPossible = totalHabits * 7;
    for (let i = 0; i < 7; i++) {
      const k = toDateKey(addDays(today, -i));
      for (const h of state.habits) {
        if (isLogged(k, h.id)) weekDone++;
      }
    }
    const weekPct = weekPossible > 0 ? Math.round((weekDone / weekPossible) * 100) : 0;
    document.getElementById('stat-week-pct').textContent = `${weekPct}%`;
    document.getElementById('stat-week-count').textContent = `${weekDone} logs`;

    // All-time check-ins
    let allTime = 0;
    const activeIds = new Set(state.habits.map((h) => h.id));
    for (const dayObj of Object.values(state.logs)) {
      for (const id of Object.keys(dayObj)) {
        if (dayObj[id] && activeIds.has(id)) allTime++;
      }
    }
    document.getElementById('stat-total-logs').textContent = allTime.toLocaleString();
    document.getElementById('stat-active-habits').textContent = `${totalHabits} ${totalHabits === 1 ? 'habit' : 'habits'}`;
  }

  // ============================================================
  // Rendering: Daily View
  // ============================================================
  function renderDaily() {
    const dateKey = toDateKey(ui.selectedDate);
    const todayKey = toDateKey(getToday());
    const yesterdayKey = toDateKey(addDays(getToday(), -1));

    let label = `${DAY_SHORT[ui.selectedDate.getDay()]}, ${MONTH_SHORT[ui.selectedDate.getMonth()]} ${ui.selectedDate.getDate()}`;
    if (dateKey === todayKey) label = 'Today';
    else if (dateKey === yesterdayKey) label = 'Yesterday';

    document.getElementById('daily-date-label').textContent = label;
    document.getElementById('daily-date-sub').textContent = `${MONTH_NAMES[ui.selectedDate.getMonth()]} ${ui.selectedDate.getDate()}, ${ui.selectedDate.getFullYear()}`;

    const container = document.getElementById('daily-habit-list');
    renderFrontCalendar();
    renderTodos();

    if (state.habits.length === 0) {
      container.innerHTML = `
        <div class="empty-state">
          <h3>NO HABITS INITIALIZED</h3>
          <p>Create your first daily habit to begin tracking streaks and long-term progress.</p>
          <button class="btn btn-primary" id="empty-add-btn">+ Add First Habit</button>
        </div>
      `;
      document.getElementById('empty-add-btn').addEventListener('click', () => openHabitModal());
      return;
    }

    container.innerHTML = state.habits.map((habit) => {
      const done = isLogged(dateKey, habit.id);
      const streak = getCurrentStreak(habit.id);
      const best = getBestStreak(habit.id);
      const note = getNote(dateKey, habit.id);

      // Build mini 7-day spark bar ending on selectedDate
      let dotsHtml = '';
      for (let i = 6; i >= 0; i--) {
        const dKey = toDateKey(addDays(ui.selectedDate, -i));
        const dDone = isLogged(dKey, habit.id);
        dotsHtml += `<span class="mini-dot ${dDone ? 'done' : ''}" title="${dKey}"></span>`;
      }

      return `
        <article class="habit-card ${done ? 'completed' : ''}" data-accent="${escapeHtml(habit.color || 'cyan')}" data-id="${escapeHtml(habit.id)}">
          <div class="habit-check" aria-hidden="true">${CHECK_ICON}</div>
          <div class="habit-info">
            <div class="habit-title-row">
              <span class="habit-name">${escapeHtml(habit.name)}</span>
              ${habit.category ? `<span class="habit-tag">${escapeHtml(habit.category)}</span>` : ''}
            </div>
            <div class="habit-mini-week">
              ${dotsHtml}
              <span class="mini-week-label">7D</span>
            </div>
            ${note ? `
              <div class="habit-note-preview" data-action="note" data-id="${escapeHtml(habit.id)}" title="Click to view or edit note">
                <span class="habit-note-prefix">//</span>
                <span class="habit-note-body">${escapeHtml(note)}</span>
              </div>
            ` : ''}
          </div>
          <div class="habit-streaks">
            <div class="streak-box">
              <span class="streak-num ${streak > 0 ? 'hot' : ''}">⚡ ${streak}d</span>
              <span class="streak-lbl">STREAK</span>
            </div>
            <div class="streak-box">
              <span class="streak-num">${best}d</span>
              <span class="streak-lbl">BEST</span>
            </div>
          </div>
          <div class="habit-actions">
            <button type="button" class="habit-action-btn note ${note ? 'has-note' : ''}" data-action="note" data-id="${escapeHtml(habit.id)}" title="${note ? 'View / edit note' : 'Add check-in note'}" aria-label="Note for ${escapeHtml(habit.name)}">${NOTE_ICON}</button>
            <button type="button" class="habit-action-btn edit" data-action="edit" data-id="${escapeHtml(habit.id)}" title="Edit habit" aria-label="Edit ${escapeHtml(habit.name)}">${EDIT_ICON}</button>
            <button type="button" class="habit-action-btn delete" data-action="delete" data-id="${escapeHtml(habit.id)}" title="Delete habit" aria-label="Delete ${escapeHtml(habit.name)}">${TRASH_ICON}</button>
          </div>
        </article>
      `;
    }).join('');

    // Wire clicks
    container.querySelectorAll('.habit-card').forEach((card) => {
      card.addEventListener('click', (e) => {
        const noteTrigger = e.target.closest('[data-action="note"]');
        if (noteTrigger) {
          e.stopPropagation();
          openNoteModal(dateKey, noteTrigger.dataset.id);
          return;
        }
        const actionBtn = e.target.closest('.habit-action-btn');
        if (actionBtn) {
          e.stopPropagation();
          const id = actionBtn.dataset.id;
          if (actionBtn.dataset.action === 'edit') openHabitModal(id);
          if (actionBtn.dataset.action === 'delete') deleteHabit(id);
          return;
        }
        toggleLog(dateKey, card.dataset.id);
      });
    });
  }

  // ============================================================
  // Rendering: Front-Page Monthly Calendar & Simple To-Do List
  // ============================================================
  function syncFrontCalendarToSelectedDate() {
    ui.frontCalYear = ui.selectedDate.getFullYear();
    ui.frontCalMonth = ui.selectedDate.getMonth();
  }

  function renderFrontCalendar() {
    const year = ui.frontCalYear;
    const month = ui.frontCalMonth;
    const totalDays = daysInMonth(year, month);
    const todayKey = toDateKey(getToday());
    const selectedKey = toDateKey(ui.selectedDate);

    document.getElementById('front-cal-title').textContent = `${MONTH_SHORT[month]} ${year}`;

    const firstDow = new Date(year, month, 1).getDay();
    const startOffset = firstDow === 0 ? 6 : firstDow - 1;

    let html = '';
    for (let i = 0; i < startOffset; i++) {
      html += `<div class="mini-cal-day empty"></div>`;
    }

    for (let day = 1; day <= totalDays; day++) {
      const key = `${year}-${pad(month + 1)}-${pad(day)}`;
      const comp = getDayCompletion(key, 'all');
      const lvl = ratioToLevel(comp.ratio);
      const isToday = key === todayKey;
      const isSelected = key === selectedKey;

      html += `
        <button type="button"
          class="mini-cal-day lvl-${lvl} ${isToday ? 'is-today' : ''} ${isSelected ? 'is-selected' : ''}"
          data-date="${key}"
          title="${key}: ${comp.done}/${comp.total} habits completed">
          ${day}
        </button>
      `;
    }

    const gridEl = document.getElementById('front-cal-grid');
    gridEl.innerHTML = html;

    gridEl.querySelectorAll('.mini-cal-day:not(.empty)').forEach((btn) => {
      btn.addEventListener('click', () => {
        ui.selectedDate = parseDateKey(btn.dataset.date);
        renderDaily();
      });
    });
  }

  function renderTodos() {
    const listEl = document.getElementById('todo-list');
    const countEl = document.getElementById('todo-count');
    const clearBtn = document.getElementById('todo-clear-done');

    const total = state.todos.length;
    const doneCount = state.todos.filter((t) => t.done).length;
    countEl.textContent = `${doneCount}/${total}`;
    clearBtn.hidden = doneCount === 0;

    if (total === 0) {
      listEl.innerHTML = `<li class="todo-empty">No tasks queued. Add one above.</li>`;
      return;
    }

    listEl.innerHTML = state.todos.map((todo) => `
      <li class="todo-item ${todo.done ? 'done' : ''}" data-id="${escapeHtml(todo.id)}">
        <button type="button" class="todo-check" data-action="toggle" aria-label="Toggle task">
          ${CHECK_ICON}
        </button>
        <span class="todo-text" data-action="toggle">${escapeHtml(todo.text)}</span>
        <button type="button" class="todo-del-btn" data-action="delete" aria-label="Delete task" title="Delete task">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
        </button>
      </li>
    `).join('');

    listEl.querySelectorAll('.todo-item').forEach((item) => {
      item.addEventListener('click', (e) => {
        const id = item.dataset.id;
        const delBtn = e.target.closest('[data-action="delete"]');
        if (delBtn) {
          state.todos = state.todos.filter((t) => t.id !== id);
          saveState();
          renderTodos();
          return;
        }
        const toggleEl = e.target.closest('[data-action="toggle"]');
        if (toggleEl) {
          const t = state.todos.find((x) => x.id === id);
          if (t) {
            t.done = !t.done;
            saveState();
            renderTodos();
          }
        }
      });
    });
  }

  // ============================================================
  // Rendering: Weekly View
  // ============================================================
  function renderWeekly() {
    const start = ui.weekStart;
    const end = addDays(start, 6);
    const todayKey = toDateKey(getToday());

    const rangeText = `${MONTH_SHORT[start.getMonth()]} ${start.getDate()} — ${MONTH_SHORT[end.getMonth()]} ${end.getDate()}, ${end.getFullYear()}`;
    document.getElementById('weekly-range-label').textContent = rangeText;

    const days = [];
    for (let i = 0; i < 7; i++) {
      days.push(addDays(start, i));
    }

    let totalDone = 0;
    const totalPossible = state.habits.length * 7;
    for (const d of days) {
      const k = toDateKey(d);
      for (const h of state.habits) {
        if (isLogged(k, h.id)) totalDone++;
      }
    }
    const overallPct = totalPossible > 0 ? Math.round((totalDone / totalPossible) * 100) : 0;
    document.getElementById('weekly-summary-sub').textContent = `${totalDone} / ${totalPossible} completed (${overallPct}%)`;

    const wrap = document.getElementById('weekly-matrix-wrap');
    if (state.habits.length === 0) {
      wrap.innerHTML = `<div class="empty-state"><h3>NO HABITS TO DISPLAY</h3><p>Add a habit to view your 7-day interactive matrix.</p></div>`;
      return;
    }

    const headCols = days.map((d) => {
      const k = toDateKey(d);
      const isToday = k === todayKey;
      return `<th class="${isToday ? 'is-today' : ''}">${DAY_SHORT[d.getDay()].toUpperCase()}<span class="week-day-num">${d.getDate()}</span></th>`;
    }).join('');

    const rows = state.habits.map((h) => {
      let rowDone = 0;
      const cells = days.map((d) => {
        const k = toDateKey(d);
        const done = isLogged(k, h.id);
        const note = getNote(k, h.id);
        if (done) rowDone++;
        const isFuture = k > todayKey;
        const tooltip = note ? `${h.name} (${k})\nNote: ${note}` : `${h.name} (${k})`;
        return `
          <td>
            <button type="button" class="matrix-cell-btn ${done ? 'done' : ''} ${isFuture ? 'future' : ''} ${note ? 'has-note' : ''}"
              data-habit="${escapeHtml(h.id)}" data-date="${k}" title="${escapeHtml(tooltip)}" aria-label="${escapeHtml(h.name)} on ${k}">
              ${CHECK_ICON}
            </button>
          </td>
        `;
      }).join('');

      const pct = Math.round((rowDone / 7) * 100);
      return `
        <tr data-accent="${escapeHtml(h.color || 'cyan')}">
          <td class="col-habit">
            <div class="matrix-habit-name">
              <span class="color-pip"></span>
              <span>${escapeHtml(h.name)}</span>
            </div>
          </td>
          ${cells}
          <td class="weekly-pct-cell">${pct}%</td>
        </tr>
      `;
    }).join('');

    wrap.innerHTML = `
      <table class="weekly-table">
        <thead>
          <tr>
            <th class="col-habit">HABIT</th>
            ${headCols}
            <th>RATE</th>
          </tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>
    `;

    wrap.querySelectorAll('.matrix-cell-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        toggleLog(btn.dataset.date, btn.dataset.habit);
      });
    });
  }

  // ============================================================
  // Rendering: Monthly View
  // ============================================================
  function populateHabitFilter(selectId, currentVal) {
    const select = document.getElementById(selectId);
    const options = [`<option value="all">All Habits</option>`].concat(
      state.habits.map((h) => `<option value="${escapeHtml(h.id)}">${escapeHtml(h.name)}</option>`)
    );
    select.innerHTML = options.join('');
    if (currentVal !== 'all' && !state.habits.some((h) => h.id === currentVal)) {
      select.value = 'all';
      return 'all';
    }
    select.value = currentVal;
    return currentVal;
  }

  function renderMonthly() {
    ui.monthlyHabitFilter = populateHabitFilter('monthly-habit-filter', ui.monthlyHabitFilter);

    const year = ui.monthYear;
    const month = ui.monthIndex;
    const totalDays = daysInMonth(year, month);
    const todayKey = toDateKey(getToday());

    document.getElementById('monthly-label').textContent = `${MONTH_NAMES[month]} ${year}`;

    // First day offset (Monday = 0 .. Sunday = 6)
    const firstDow = new Date(year, month, 1).getDay();
    const startOffset = firstDow === 0 ? 6 : firstDow - 1;

    let monthDone = 0;
    let monthPossible = 0;
    let gridHtml = '';

    for (let i = 0; i < startOffset; i++) {
      gridHtml += `<div class="cal-day empty"></div>`;
    }

    for (let day = 1; day <= totalDays; day++) {
      const key = `${year}-${pad(month + 1)}-${pad(day)}`;
      const comp = getDayCompletion(key, ui.monthlyHabitFilter);
      const lvl = ratioToLevel(comp.ratio);
      monthDone += comp.done;
      monthPossible += comp.total;

      const isToday = key === todayKey;
      const ratioText = comp.total > 0
        ? (ui.monthlyHabitFilter === 'all' ? `${comp.done}/${comp.total}` : (comp.done ? 'DONE' : '—'))
        : '—';

      gridHtml += `
        <button type="button" class="cal-day lvl-${lvl} ${isToday ? 'is-today' : ''}" data-date="${key}" title="${key}: ${comp.done}/${comp.total}">
          <span class="cal-day-num">${day}</span>
          <span class="cal-day-ratio">${ratioText}</span>
        </button>
      `;
    }

    const monthPct = monthPossible > 0 ? Math.round((monthDone / monthPossible) * 100) : 0;
    document.getElementById('monthly-summary-sub').textContent = `${monthDone} check-ins • ${monthPct}% completion`;

    const gridEl = document.getElementById('monthly-grid');
    gridEl.innerHTML = gridHtml;

    gridEl.querySelectorAll('.cal-day:not(.empty)').forEach((cell) => {
      cell.addEventListener('click', () => {
        ui.selectedDate = parseDateKey(cell.dataset.date);
        syncFrontCalendarToSelectedDate();
        switchView('daily');
      });
    });

    // Monthly per-habit breakdown sidebar
    const breakdownEl = document.getElementById('monthly-habit-stats');
    if (state.habits.length === 0) {
      breakdownEl.innerHTML = `<p class="panel-hint">No habits yet.</p>`;
      return;
    }

    breakdownEl.innerHTML = state.habits.map((h) => {
      let count = 0;
      for (let d = 1; d <= totalDays; d++) {
        const k = `${year}-${pad(month + 1)}-${pad(d)}`;
        if (isLogged(k, h.id)) count++;
      }
      const pct = Math.round((count / totalDays) * 100);
      return `
        <div class="breakdown-item" data-accent="${escapeHtml(h.color || 'cyan')}">
          <div class="breakdown-top">
            <span class="breakdown-name"><span class="color-pip"></span>${escapeHtml(h.name)}</span>
            <span class="breakdown-stat">${count}/${totalDays} (${pct}%)</span>
          </div>
          <div class="breakdown-bar-bg">
            <div class="breakdown-bar-fill" style="width: ${pct}%"></div>
          </div>
        </div>
      `;
    }).join('');
  }

  // ============================================================
  // Rendering: Annual View
  // ============================================================
  function renderAnnual() {
    ui.annualHabitFilter = populateHabitFilter('annual-habit-filter', ui.annualHabitFilter);

    const year = ui.annualYear;
    document.getElementById('annual-label').textContent = String(year);

    const jan1 = new Date(year, 0, 1);
    const dec31 = new Date(year, 11, 31);
    const totalDaysInYear = Math.round((dec31 - jan1) / 86400000) + 1;
    const startDow = jan1.getDay(); // 0=Sun..6=Sat
    const mondayOffset = startDow === 0 ? 6 : startDow - 1;
    const gridStart = addDays(jan1, -mondayOffset);
    const totalCols = Math.ceil((mondayOffset + totalDaysInYear) / 7);

    let totalDone = 0;
    let totalPossible = 0;
    const monthDoneArr = new Array(12).fill(0);
    const monthPossArr = new Array(12).fill(0);

    // Build weeks x 7 days
    let cellsHtml = '';
    const monthLabelCols = new Array(totalCols).fill('');
    let lastLabeledMonth = -1;

    for (let col = 0; col < totalCols; col++) {
      for (let row = 0; row < 7; row++) {
        const d = addDays(gridStart, col * 7 + row);
        if (d < jan1 || d > dec31) {
          cellsHtml += `<div class="heat-cell outside"></div>`;
          continue;
        }

        if (d.getMonth() !== lastLabeledMonth && d.getDate() <= 7) {
          monthLabelCols[col] = MONTH_SHORT[d.getMonth()];
          lastLabeledMonth = d.getMonth();
        }

        const key = toDateKey(d);
        const comp = getDayCompletion(key, ui.annualHabitFilter);
        const lvl = ratioToLevel(comp.ratio);

        totalDone += comp.done;
        totalPossible += comp.total;
        monthDoneArr[d.getMonth()] += comp.done;
        monthPossArr[d.getMonth()] += comp.total;

        cellsHtml += `<div class="heat-cell lvl-${lvl}" data-date="${key}" title="${key}: ${comp.done}/${comp.total} completed"></div>`;
      }
    }

    const yearPct = totalPossible > 0 ? Math.round((totalDone / totalPossible) * 100) : 0;
    document.getElementById('annual-summary-sub').textContent = `${totalDone.toLocaleString()} check-ins • ${yearPct}% annual rate`;

    const monthLabelsEl = document.getElementById('annual-month-labels');
    monthLabelsEl.style.gridTemplateColumns = `repeat(${totalCols}, 14px)`;
    monthLabelsEl.innerHTML = monthLabelCols
      .map((lbl) => `<span>${lbl}</span>`)
      .join('');

    const heatmapEl = document.getElementById('annual-heatmap');
    heatmapEl.innerHTML = cellsHtml;

    heatmapEl.querySelectorAll('.heat-cell:not(.outside)').forEach((cell) => {
      cell.addEventListener('click', () => {
        ui.selectedDate = parseDateKey(cell.dataset.date);
        syncFrontCalendarToSelectedDate();
        switchView('daily');
      });
    });

    // Monthly bar chart
    const barsEl = document.getElementById('annual-bars');
    barsEl.innerHTML = MONTH_SHORT.map((mName, idx) => {
      const pct = monthPossArr[idx] > 0 ? Math.round((monthDoneArr[idx] / monthPossArr[idx]) * 100) : 0;
      return `
        <div class="bar-col" title="${MONTH_NAMES[idx]}: ${pct}% (${monthDoneArr[idx]}/${monthPossArr[idx]})">
          <span class="bar-val">${pct > 0 ? pct + '%' : ''}</span>
          <div class="bar-track">
            <div class="bar-fill" style="height: ${pct}%"></div>
          </div>
          <span class="bar-lbl">${mName}</span>
        </div>
      `;
    }).join('');

    // Annual habit performance leaderboard
    const listEl = document.getElementById('annual-habit-list');
    if (state.habits.length === 0) {
      listEl.innerHTML = `<p class="panel-hint">No habits yet.</p>`;
      return;
    }

    const habitTotals = state.habits.map((h) => {
      let count = 0;
      for (let m = 0; m < 12; m++) {
        const dim = daysInMonth(year, m);
        for (let d = 1; d <= dim; d++) {
          const k = `${year}-${pad(m + 1)}-${pad(d)}`;
          if (isLogged(k, h.id)) count++;
        }
      }
      return { habit: h, count, pct: Math.round((count / totalDaysInYear) * 100) };
    }).sort((a, b) => b.count - a.count);

    listEl.innerHTML = habitTotals.map(({ habit, count, pct }) => `
      <div class="breakdown-item" data-accent="${escapeHtml(habit.color || 'cyan')}">
        <div class="breakdown-top">
          <span class="breakdown-name"><span class="color-pip"></span>${escapeHtml(habit.name)}</span>
          <span class="breakdown-stat">${count}d (${pct}%)</span>
        </div>
        <div class="breakdown-bar-bg">
          <div class="breakdown-bar-fill" style="width: ${pct}%"></div>
        </div>
      </div>
    `).join('');
  }

  // ============================================================
  // View Switching & Render Orchestrator
  // ============================================================
  function switchView(viewName) {
    ui.activeView = viewName;
    document.querySelectorAll('.tab-btn').forEach((btn) => {
      const active = btn.dataset.view === viewName;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-selected', String(active));
    });
    document.querySelectorAll('.view-panel').forEach((panel) => {
      panel.classList.toggle('active', panel.id === `view-${viewName}`);
    });
    renderAll();
  }

  function renderAll() {
    renderStats();
    if (ui.activeView === 'daily') renderDaily();
    else if (ui.activeView === 'weekly') renderWeekly();
    else if (ui.activeView === 'monthly') renderMonthly();
    else if (ui.activeView === 'annual') renderAnnual();
  }

  // ============================================================
  // Modals: Add / Edit Habit & Data Backup
  // ============================================================
  const habitModal = document.getElementById('habit-modal');
  const noteModal = document.getElementById('note-modal');
  const dataModal = document.getElementById('data-modal');

  function openNoteModal(dateKey, habitId) {
    const habit = state.habits.find((x) => x.id === habitId);
    if (!habit) return;
    const existing = getNote(dateKey, habitId);
    const d = parseDateKey(dateKey);
    const formattedDate = `${MONTH_SHORT[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}`;

    document.getElementById('note-habit-id').value = habitId;
    document.getElementById('note-date-key').value = dateKey;
    document.getElementById('note-modal-meta').textContent = `${habit.name} • ${formattedDate}`;
    const textarea = document.getElementById('note-text');
    textarea.value = existing;
    document.getElementById('note-clear').hidden = !existing;

    noteModal.hidden = false;
    setTimeout(() => {
      textarea.focus();
      textarea.setSelectionRange(textarea.value.length, textarea.value.length);
    }, 20);
  }

  function closeNoteModal() {
    noteModal.hidden = true;
  }

  function setPickerColor(color) {
    ui.selectedColor = color;
    document.querySelectorAll('#color-picker .color-swatch').forEach((s) => {
      s.classList.toggle('active', s.dataset.color === color);
    });
  }

  function openHabitModal(habitId = null) {
    const titleEl = document.getElementById('habit-modal-title');
    const idInput = document.getElementById('habit-id');
    const nameInput = document.getElementById('habit-name');
    const catInput = document.getElementById('habit-category');

    if (habitId) {
      const h = state.habits.find((x) => x.id === habitId);
      if (!h) return;
      titleEl.textContent = 'EDIT HABIT';
      idInput.value = h.id;
      nameInput.value = h.name;
      catInput.value = h.category || '';
      setPickerColor(h.color || 'cyan');
    } else {
      titleEl.textContent = 'NEW HABIT';
      idInput.value = '';
      nameInput.value = '';
      catInput.value = '';
      setPickerColor('cyan');
    }

    habitModal.hidden = false;
    setTimeout(() => nameInput.focus(), 20);
  }

  function closeHabitModal() {
    habitModal.hidden = true;
  }

  function deleteHabit(habitId) {
    const h = state.habits.find((x) => x.id === habitId);
    if (!h) return;
    if (!confirm(`Delete "${h.name}" and its tracked history?`)) return;

    state.habits = state.habits.filter((x) => x.id !== habitId);
    for (const dateKey of Object.keys(state.logs)) {
      if (state.logs[dateKey][habitId]) {
        delete state.logs[dateKey][habitId];
        if (Object.keys(state.logs[dateKey]).length === 0) {
          delete state.logs[dateKey];
        }
      }
    }
    for (const dateKey of Object.keys(state.notes)) {
      if (state.notes[dateKey][habitId]) {
        delete state.notes[dateKey][habitId];
        if (Object.keys(state.notes[dateKey]).length === 0) {
          delete state.notes[dateKey];
        }
      }
    }
    saveState();
    renderAll();
    showToast(`Deleted "${h.name}"`);
  }

  let toastTimer = null;
  function showToast(msg) {
    const el = document.getElementById('toast');
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 2600);
  }

  // ============================================================
  // Event Listeners
  // ============================================================
  function bindEvents() {
    // View tabs
    document.querySelectorAll('.tab-btn').forEach((btn) => {
      btn.addEventListener('click', () => switchView(btn.dataset.view));
    });

    // Topbar actions
    const settingsModal = document.getElementById('settings-modal');
    document.getElementById('btn-settings').addEventListener('click', () => {
      applyTheme(state.settings.theme);
      document.getElementById('settings-note-prompt').checked = Boolean(state.settings.promptNoteOnCheckin);
      settingsModal.hidden = false;
    });
    document.getElementById('settings-modal-close').addEventListener('click', () => { settingsModal.hidden = true; });
    document.getElementById('settings-done').addEventListener('click', () => { settingsModal.hidden = true; });
    settingsModal.addEventListener('click', (e) => { if (e.target === settingsModal) settingsModal.hidden = true; });

    document.querySelectorAll('#theme-grid .theme-option').forEach((btn) => {
      btn.addEventListener('click', () => {
        const chosen = sanitizeTheme(btn.dataset.themeChoice);
        state.settings.theme = chosen;
        applyTheme(chosen);
        saveState();
        showToast(`Theme: ${THEME_LABELS[chosen]}`);
      });
    });

    document.getElementById('btn-add-habit').addEventListener('click', () => openHabitModal());
    document.getElementById('btn-backup').addEventListener('click', () => { dataModal.hidden = false; });

    // Habit modal
    document.getElementById('habit-modal-close').addEventListener('click', closeHabitModal);
    document.getElementById('habit-cancel').addEventListener('click', closeHabitModal);
    habitModal.addEventListener('click', (e) => { if (e.target === habitModal) closeHabitModal(); });

    document.querySelectorAll('#color-picker .color-swatch').forEach((swatch) => {
      swatch.addEventListener('click', () => setPickerColor(swatch.dataset.color));
    });

    document.getElementById('habit-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const id = document.getElementById('habit-id').value.trim();
      const name = document.getElementById('habit-name').value.trim();
      const category = document.getElementById('habit-category').value.trim();
      if (!name) return;

      if (id) {
        const h = state.habits.find((x) => x.id === id);
        if (h) {
          h.name = name;
          h.category = category;
          h.color = ui.selectedColor;
          showToast(`Updated "${name}"`);
        }
      } else {
        state.habits.push({
          id: generateId(),
          name,
          category,
          color: ui.selectedColor,
          createdAt: toDateKey(getToday())
        });
        showToast(`Added "${name}"`);
      }

      saveState();
      closeHabitModal();
      renderAll();
    });

    // Note prompt toggles (Daily header + Settings modal kept in sync)
    const noteToggle = document.getElementById('toggle-note-prompt');
    const settingsNoteToggle = document.getElementById('settings-note-prompt');
    function syncNotePromptToggles(enabled, notify = false) {
      state.settings.promptNoteOnCheckin = Boolean(enabled);
      noteToggle.checked = state.settings.promptNoteOnCheckin;
      settingsNoteToggle.checked = state.settings.promptNoteOnCheckin;
      saveState();
      if (notify) {
        showToast(state.settings.promptNoteOnCheckin ? 'Note prompt enabled on tick' : 'Note prompt muted (use note icon anytime)');
      }
    }
    noteToggle.checked = Boolean(state.settings.promptNoteOnCheckin);
    settingsNoteToggle.checked = Boolean(state.settings.promptNoteOnCheckin);
    noteToggle.addEventListener('change', (e) => syncNotePromptToggles(e.target.checked, true));
    settingsNoteToggle.addEventListener('change', (e) => syncNotePromptToggles(e.target.checked, true));

    // Note modal
    document.getElementById('note-modal-close').addEventListener('click', closeNoteModal);
    document.getElementById('note-skip').addEventListener('click', closeNoteModal);
    noteModal.addEventListener('click', (e) => { if (e.target === noteModal) closeNoteModal(); });

    document.getElementById('note-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const habitId = document.getElementById('note-habit-id').value;
      const dateKey = document.getElementById('note-date-key').value;
      const text = document.getElementById('note-text').value;
      setNote(dateKey, habitId, text);
      closeNoteModal();
      showToast(text.trim() ? 'Check-in note saved' : 'Note cleared');
    });

    document.getElementById('note-clear').addEventListener('click', () => {
      const habitId = document.getElementById('note-habit-id').value;
      const dateKey = document.getElementById('note-date-key').value;
      setNote(dateKey, habitId, '');
      closeNoteModal();
      showToast('Note cleared');
    });

    document.getElementById('note-text').addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault();
        document.getElementById('note-form').requestSubmit();
      }
    });

    // Data modal
    document.getElementById('data-modal-close').addEventListener('click', () => { dataModal.hidden = true; });
    dataModal.addEventListener('click', (e) => { if (e.target === dataModal) dataModal.hidden = true; });

    document.getElementById('btn-export-json').addEventListener('click', () => {
      const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `neon-habit-backup-${toDateKey(getToday())}.json`;
      a.click();
      URL.revokeObjectURL(url);
      showToast('Backup exported');
    });

    document.getElementById('input-import-json').addEventListener('change', (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const parsed = JSON.parse(String(reader.result));
          if (!parsed || !Array.isArray(parsed.habits) || typeof parsed.logs !== 'object') {
            throw new Error('Invalid format');
          }
          state = {
            version: 1,
            habits: parsed.habits,
            logs: parsed.logs,
            notes: parsed.notes && typeof parsed.notes === 'object' ? parsed.notes : {},
            todos: Array.isArray(parsed.todos) ? parsed.todos : [],
            settings: {
              promptNoteOnCheckin: parsed.settings && typeof parsed.settings.promptNoteOnCheckin === 'boolean'
                ? parsed.settings.promptNoteOnCheckin
                : state.settings.promptNoteOnCheckin,
              theme: sanitizeTheme((parsed.settings && parsed.settings.theme) || state.settings.theme)
            }
          };
          document.getElementById('toggle-note-prompt').checked = state.settings.promptNoteOnCheckin;
          document.getElementById('settings-note-prompt').checked = state.settings.promptNoteOnCheckin;
          applyTheme(state.settings.theme);
          saveState();
          dataModal.hidden = true;
          renderAll();
          showToast('Progress imported successfully');
        } catch {
          showToast('Invalid backup JSON file');
        }
      };
      reader.readAsText(file);
      e.target.value = '';
    });

    document.getElementById('btn-reset-demo').addEventListener('click', () => {
      if (!confirm('Replace current data with sample habits and history?')) return;
      const keepTheme = state.settings.theme;
      state = buildDemoData();
      state.settings.theme = keepTheme;
      document.getElementById('toggle-note-prompt').checked = state.settings.promptNoteOnCheckin;
      document.getElementById('settings-note-prompt').checked = state.settings.promptNoteOnCheckin;
      applyTheme(state.settings.theme);
      saveState();
      dataModal.hidden = true;
      renderAll();
      showToast('Sample data loaded');
    });

    document.getElementById('btn-clear-all').addEventListener('click', () => {
      if (!confirm('Permanently delete all habits and logged progress?')) return;
      state = {
        version: 1,
        habits: [],
        logs: {},
        notes: {},
        todos: [],
        settings: {
          promptNoteOnCheckin: state.settings.promptNoteOnCheckin,
          theme: state.settings.theme
        }
      };
      saveState();
      dataModal.hidden = true;
      renderAll();
      showToast('All data wiped');
    });

    // Daily navigation
    document.getElementById('daily-prev').addEventListener('click', () => {
      ui.selectedDate = addDays(ui.selectedDate, -1);
      syncFrontCalendarToSelectedDate();
      renderDaily();
    });
    document.getElementById('daily-next').addEventListener('click', () => {
      ui.selectedDate = addDays(ui.selectedDate, 1);
      syncFrontCalendarToSelectedDate();
      renderDaily();
    });
    document.getElementById('daily-today').addEventListener('click', () => {
      ui.selectedDate = getToday();
      syncFrontCalendarToSelectedDate();
      renderDaily();
    });

    // Front-page monthly calendar navigation
    document.getElementById('front-cal-prev').addEventListener('click', () => {
      ui.frontCalMonth--;
      if (ui.frontCalMonth < 0) { ui.frontCalMonth = 11; ui.frontCalYear--; }
      renderFrontCalendar();
    });
    document.getElementById('front-cal-next').addEventListener('click', () => {
      ui.frontCalMonth++;
      if (ui.frontCalMonth > 11) { ui.frontCalMonth = 0; ui.frontCalYear++; }
      renderFrontCalendar();
    });

    // Simple to-do list events
    document.getElementById('todo-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const input = document.getElementById('todo-input');
      const text = input.value.trim();
      if (!text) return;
      state.todos.unshift({
        id: 't_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 6),
        text,
        done: false,
        createdAt: toDateKey(getToday())
      });
      input.value = '';
      saveState();
      renderTodos();
    });

    document.getElementById('todo-clear-done').addEventListener('click', () => {
      state.todos = state.todos.filter((t) => !t.done);
      saveState();
      renderTodos();
      showToast('Completed tasks cleared');
    });

    // Weekly navigation
    document.getElementById('weekly-prev').addEventListener('click', () => {
      ui.weekStart = addDays(ui.weekStart, -7);
      renderWeekly();
    });
    document.getElementById('weekly-next').addEventListener('click', () => {
      ui.weekStart = addDays(ui.weekStart, 7);
      renderWeekly();
    });
    document.getElementById('weekly-current').addEventListener('click', () => {
      ui.weekStart = getMondayOfWeek(getToday());
      renderWeekly();
    });

    // Monthly navigation & filter
    document.getElementById('monthly-prev').addEventListener('click', () => {
      ui.monthIndex--;
      if (ui.monthIndex < 0) { ui.monthIndex = 11; ui.monthYear--; }
      renderMonthly();
    });
    document.getElementById('monthly-next').addEventListener('click', () => {
      ui.monthIndex++;
      if (ui.monthIndex > 11) { ui.monthIndex = 0; ui.monthYear++; }
      renderMonthly();
    });
    document.getElementById('monthly-current').addEventListener('click', () => {
      const t = getToday();
      ui.monthYear = t.getFullYear();
      ui.monthIndex = t.getMonth();
      renderMonthly();
    });
    document.getElementById('monthly-habit-filter').addEventListener('change', (e) => {
      ui.monthlyHabitFilter = e.target.value;
      renderMonthly();
    });

    // Annual navigation & filter
    document.getElementById('annual-prev').addEventListener('click', () => {
      ui.annualYear--;
      renderAnnual();
    });
    document.getElementById('annual-next').addEventListener('click', () => {
      ui.annualYear++;
      renderAnnual();
    });
    document.getElementById('annual-current').addEventListener('click', () => {
      ui.annualYear = getToday().getFullYear();
      renderAnnual();
    });
    document.getElementById('annual-habit-filter').addEventListener('change', (e) => {
      ui.annualHabitFilter = e.target.value;
      renderAnnual();
    });

    // Escape key closes modals
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        closeHabitModal();
        closeNoteModal();
        closeWeatherModal();
        settingsModal.hidden = true;
        dataModal.hidden = true;
      }
    });
  }

  // ============================================================
  // Live Clock & Daily Weather Telemetry (Open-Meteo, No API Key)
  // ============================================================
  const WEATHER_STORAGE_KEY = 'neon_habit_weather_v1';
  const WEATHER_CACHE_TTL_MS = 15 * 60 * 1000;
  const weatherModal = document.getElementById('weather-modal');

  let weatherState = {
    city: '',
    lat: null,
    lon: null,
    unit: 'C',
    cache: null // { tempC, maxC, minC, code, fetchedAt }
  };

  function loadWeatherState() {
    try {
      const raw = localStorage.getItem(WEATHER_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          weatherState = {
            city: parsed.city || '',
            lat: typeof parsed.lat === 'number' ? parsed.lat : null,
            lon: typeof parsed.lon === 'number' ? parsed.lon : null,
            unit: parsed.unit === 'F' ? 'F' : 'C',
            cache: parsed.cache || null
          };
        }
      }
    } catch {
      // ignore storage parse errors
    }
  }

  function saveWeatherState() {
    try {
      localStorage.setItem(WEATHER_STORAGE_KEY, JSON.stringify(weatherState));
    } catch {
      // ignore storage errors
    }
  }

  function formatTemp(tempC) {
    if (typeof tempC !== 'number' || Number.isNaN(tempC)) return '--°';
    const val = weatherState.unit === 'F' ? Math.round((tempC * 9) / 5 + 32) : Math.round(tempC);
    return `${val}°${weatherState.unit}`;
  }

  function decodeWeatherCode(code) {
    if (code === 0) return { icon: '☀', label: 'Clear Sky' };
    if (code === 1) return { icon: '🌤', label: 'Mainly Clear' };
    if (code === 2) return { icon: '⛅', label: 'Partly Cloudy' };
    if (code === 3) return { icon: '☁', label: 'Overcast' };
    if (code === 45 || code === 48) return { icon: '🌫', label: 'Foggy' };
    if (code >= 51 && code <= 57) return { icon: '🌦', label: 'Drizzle' };
    if ((code >= 61 && code <= 67) || (code >= 80 && code <= 82)) return { icon: '🌧', label: 'Rain' };
    if ((code >= 71 && code <= 77) || code === 85 || code === 86) return { icon: '❄', label: 'Snow' };
    if (code >= 95 && code <= 99) return { icon: '⚡', label: 'Thunderstorm' };
    return { icon: '◈', label: 'Conditions' };
  }

  function renderClock() {
    const now = new Date();
    const timeStr = `${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`;
    const dateStr = `${DAY_SHORT[now.getDay()]} • ${MONTH_SHORT[now.getMonth()]} ${pad(now.getDate())}, ${now.getFullYear()}`;
    document.getElementById('hud-time').textContent = timeStr;
    document.getElementById('hud-date').textContent = dateStr;
  }

  function renderWeather(statusText = null) {
    const iconEl = document.getElementById('weather-icon');
    const tempEl = document.getElementById('weather-temp');
    const descEl = document.getElementById('weather-desc');
    const rangeEl = document.getElementById('weather-range');
    const cityEl = document.getElementById('weather-city');
    const unitBtn = document.getElementById('btn-weather-unit');

    unitBtn.textContent = `°${weatherState.unit}`;
    cityEl.textContent = weatherState.city || 'Set Location';

    if (statusText) {
      descEl.textContent = statusText;
      return;
    }

    if (!weatherState.cache) {
      iconEl.textContent = '◈';
      tempEl.textContent = '--°';
      descEl.textContent = 'Set city for live weather';
      rangeEl.textContent = '';
      return;
    }

    const { tempC, maxC, minC, code } = weatherState.cache;
    const decoded = decodeWeatherCode(code);
    iconEl.textContent = decoded.icon;
    tempEl.textContent = formatTemp(tempC);
    descEl.textContent = decoded.label;
    rangeEl.textContent = typeof maxC === 'number' && typeof minC === 'number'
      ? `H:${formatTemp(maxC)} L:${formatTemp(minC)}`
      : '';
  }

  async function fetchWeatherForCoords(lat, lon, cityLabel) {
    const refreshBtn = document.getElementById('btn-weather-refresh');
    refreshBtn.classList.add('spinning');
    renderWeather('Syncing weather...');

    try {
      const url = `https://api.open-meteo.com/v1/forecast?latitude=${encodeURIComponent(lat)}&longitude=${encodeURIComponent(lon)}&current=temperature_2m,weather_code&daily=temperature_2m_max,temperature_2m_min&timezone=auto&forecast_days=1`;
      const res = await fetch(url);
      if (!res.ok) throw new Error('Weather API unavailable');
      const data = await res.json();

      const tempC = data.current && typeof data.current.temperature_2m === 'number' ? data.current.temperature_2m : null;
      const code = data.current && typeof data.current.weather_code === 'number' ? data.current.weather_code : -1;
      const maxC = data.daily && Array.isArray(data.daily.temperature_2m_max) ? data.daily.temperature_2m_max[0] : null;
      const minC = data.daily && Array.isArray(data.daily.temperature_2m_min) ? data.daily.temperature_2m_min[0] : null;

      weatherState.lat = lat;
      weatherState.lon = lon;
      if (cityLabel) weatherState.city = cityLabel;
      weatherState.cache = { tempC, maxC, minC, code, fetchedAt: Date.now() };
      saveWeatherState();
      renderWeather();
    } catch {
      renderWeather(weatherState.cache ? null : 'Weather offline');
      showToast('Could not fetch live weather');
    } finally {
      refreshBtn.classList.remove('spinning');
    }
  }

  async function searchAndSetCity(query) {
    const trimmed = String(query || '').trim();
    if (!trimmed) return;
    renderWeather('Locating city...');

    try {
      const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(trimmed)}&count=1&language=en&format=json`;
      const res = await fetch(url);
      if (!res.ok) throw new Error('Geocoding failed');
      const data = await res.json();

      if (!data.results || data.results.length === 0) {
        renderWeather();
        showToast(`City "${trimmed}" not found`);
        return;
      }

      const place = data.results[0];
      const label = place.country_code ? `${place.name}, ${place.country_code}` : place.name;
      closeWeatherModal();
      await fetchWeatherForCoords(place.latitude, place.longitude, label);
      showToast(`Weather synced: ${label}`);
    } catch {
      renderWeather();
      showToast('Could not look up city');
    }
  }

  function requestBrowserLocation(silent = false) {
    if (!('geolocation' in navigator)) {
      if (!silent) showToast('Geolocation not supported in this browser');
      renderWeather();
      return;
    }

    renderWeather('Detecting location...');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        closeWeatherModal();
        fetchWeatherForCoords(pos.coords.latitude, pos.coords.longitude, 'Local');
      },
      () => {
        if (!silent) showToast('Location access denied — enter a city instead');
        renderWeather();
      },
      { timeout: 6000, maximumAge: 600000 }
    );
  }

  function openWeatherModal() {
    const input = document.getElementById('weather-city-input');
    input.value = weatherState.city && weatherState.city !== 'Local' ? weatherState.city : '';
    weatherModal.hidden = false;
    setTimeout(() => input.focus(), 20);
  }

  function closeWeatherModal() {
    weatherModal.hidden = true;
  }

  function initTelemetry() {
    renderClock();
    setInterval(renderClock, 1000);

    loadWeatherState();
    renderWeather();

    document.getElementById('btn-weather-location').addEventListener('click', openWeatherModal);
    document.getElementById('weather-modal-close').addEventListener('click', closeWeatherModal);
    document.getElementById('weather-cancel').addEventListener('click', closeWeatherModal);
    weatherModal.addEventListener('click', (e) => { if (e.target === weatherModal) closeWeatherModal(); });

    document.getElementById('weather-form').addEventListener('submit', (e) => {
      e.preventDefault();
      searchAndSetCity(document.getElementById('weather-city-input').value);
    });

    document.getElementById('btn-weather-gps').addEventListener('click', () => {
      requestBrowserLocation(false);
    });

    document.getElementById('btn-weather-unit').addEventListener('click', () => {
      weatherState.unit = weatherState.unit === 'C' ? 'F' : 'C';
      saveWeatherState();
      renderWeather();
    });

    document.getElementById('btn-weather-refresh').addEventListener('click', () => {
      if (typeof weatherState.lat === 'number' && typeof weatherState.lon === 'number') {
        fetchWeatherForCoords(weatherState.lat, weatherState.lon, weatherState.city);
      } else {
        openWeatherModal();
      }
    });

    // Auto-sync weather on load
    const hasCoords = typeof weatherState.lat === 'number' && typeof weatherState.lon === 'number';
    const cacheFresh = weatherState.cache && (Date.now() - weatherState.cache.fetchedAt < WEATHER_CACHE_TTL_MS);
    if (hasCoords && !cacheFresh) {
      fetchWeatherForCoords(weatherState.lat, weatherState.lon, weatherState.city);
    } else if (!hasCoords) {
      requestBrowserLocation(true);
    }
  }

  // ============================================================
  // PWA: Service Worker, Install Prompt & Offline Awareness
  // ============================================================
  function initPWA() {
    const installBtn = document.getElementById('btn-install-app');
    const installHint = document.getElementById('pwa-install-hint');
    let deferredPrompt = null;

    const isStandalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
    const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    if (isStandalone && installHint) {
      installHint.textContent = 'Running in installed standalone app mode.';
    } else if (isIOS && installBtn) {
      installBtn.hidden = false;
    }

    if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.protocol === 'http:')) {
      window.addEventListener('load', () => {
        navigator.serviceWorker.register('./sw.js', { scope: './' }).catch(() => {
          // Ignore registration errors in restricted contexts
        });
      });
    }

    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      deferredPrompt = e;
      if (installBtn && !isStandalone) {
        installBtn.hidden = false;
      }
    });

    if (installBtn) {
      installBtn.addEventListener('click', async () => {
        if (deferredPrompt) {
          deferredPrompt.prompt();
          try {
            const choice = await deferredPrompt.userChoice;
            if (choice && choice.outcome === 'accepted') {
              installBtn.hidden = true;
            }
          } catch {
            // ignore prompt dismissal errors
          }
          deferredPrompt = null;
        } else if (isIOS) {
          showToast('In Safari: tap Share (↑) → Add to Home Screen');
        }
      });
    }

    window.addEventListener('appinstalled', () => {
      deferredPrompt = null;
      if (installBtn) installBtn.hidden = true;
      if (installHint) installHint.textContent = 'App installed! Launch it anytime from your home screen.';
      showToast('NEON//HABIT installed');
    });

    window.addEventListener('offline', () => {
      showToast('Offline mode — habits & notes still save locally');
    });

    window.addEventListener('online', () => {
      showToast('Back online');
    });
  }

  // ============================================================
  // Initialize
  // ============================================================
  loadState();
  applyTheme(state.settings.theme);
  bindEvents();
  renderAll();
  initTelemetry();
  initPWA();
})();
