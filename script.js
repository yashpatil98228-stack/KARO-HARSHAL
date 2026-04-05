/* =========================================================
   KARO — script.js
   Features:
   - Real-time clock + date
   - Phone number stored on onboarding
   - WhatsApp & SMS reminder links for overdue/close tasks
   - Full Task Warrior game (XP, HP, Rank, Level Up, Boss Fight)
   - 1Day / 8Day / 30Day task views + Daily Habits with streaks
   - AI goal breakdown
   - localStorage persistence
   ========================================================= */

// ─────────────────────────── STATE ───────────────────────────
let state = {
    name: '',
    phone: '',        // full number with country code e.g. "919876543210"
    mode: null,
    warrior: {
        level: 1,
        xp: 0,
        hp: 100,
        rank: 'Rookie',  // Rookie → Fighter → Champion → Legend
        totalXP: 0
    },
    tasks: {
        '1day': [],
        '8day': [],
        '30day': []
    },
    habits: [
        { id: 'h1', name: '💧 Drink Water',   streak: 0, lastDone: null },
        { id: 'h2', name: '🏃 Exercise',       streak: 0, lastDone: null },
        { id: 'h3', name: '📖 Reading',        streak: 0, lastDone: null },
        { id: 'h4', name: '🧘 Meditation',     streak: 0, lastDone: null }
    ],
    streak: 0,
    lastActiveDate: null,
    currentTab: '1day',
    goals30: []   // 30-day goals with sub-tasks
};

// ─────────────────────────── MODE CONFIG ─────────────────────
const modeConfig = {
    student: {
        label: 'Student Warrior',
        nudges: [
            '"Ek chapter today. Tum kar sakte ho."',
            '"Exam is coming. Abhi padho, kal relax karo."',
            '"Your Warrior earns XP every time you study!"',
            '"Break the syllabus, not your spirit."',
            '"Study tasks = XP. Level up your Warrior!"'
        ]
    },
    pro: {
        label: 'Professional Champion',
        nudges: [
            '"Abhi karo — your boss will notice the results."',
            '"Don\'t let work eat your personal life. Balance is power."',
            '"One milestone at a time. Shuru karo abhi."',
            '"The best time to finish that task was yesterday. Second best: now."',
            '"Your career won\'t build itself. Abhi!"'
        ]
    },
    parent: {
        label: 'Family Guardian',
        nudges: [
            '"Happy family starts with a happy you."',
            '"Small wins today = big smiles tomorrow."',
            '"You\'re doing amazing. Abhi ek aur task."',
            '"Shared goals, shared joy. Karo abhi!"',
            '"Your family believes in you. Now believe in yourself."'
        ]
    },
    owner: {
        label: 'Empire Builder',
        nudges: [
            '"Milestones today, millions tomorrow. Abhi!"',
            '"Your team follows your energy. Lead with action."',
            '"Revenue goals don\'t chase themselves."',
            '"Delegate, execute, win. Karo abhi!"',
            '"Every task completed = one step closer to your vision."'
        ]
    }
};

// ─────────────────────────── RANKS ───────────────────────────
const RANKS = [
    { name: 'Rookie',   badge: '🥉 Rookie',   minLevel: 1,  class: '' },
    { name: 'Fighter',  badge: '🥈 Fighter',   minLevel: 4,  class: 'rank-fighter' },
    { name: 'Champion', badge: '🥇 Champion',  minLevel: 8,  class: 'rank-champion' },
    { name: 'Legend',   badge: '👑 Legend',    minLevel: 12, class: 'rank-legend' }
];

const XP_PER_LEVEL = 100;

// ─────────────────────────── INIT ─────────────────────────────
function init() {
    const saved = localStorage.getItem('karo_v3');
    if (saved) {
        try { state = JSON.parse(saved); } catch(e) {}
    }

    startClock();

    if (state.mode) {
        showDashboard();
    }

    checkDailyContinuity();
    checkReminders();
}

// ──────────────────── REAL-TIME CLOCK ────────────────────────
function startClock() {
    updateClock();
    setInterval(updateClock, 1000);
}

function updateClock() {
    const now = new Date();
    const timeEl = document.getElementById('live-time');
    const dateEl = document.getElementById('live-date');
    if (!timeEl) return;

    const h = String(now.getHours()).padStart(2, '0');
    const m = String(now.getMinutes()).padStart(2, '0');
    const s = String(now.getSeconds()).padStart(2, '0');
    timeEl.textContent = `${h}:${m}:${s}`;

    const days   = ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
    const months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
    dateEl.textContent = `${days[now.getDay()]}, ${now.getDate()} ${months[now.getMonth()]} ${now.getFullYear()}`;
}

// ─────────────────── ONBOARDING + MODE SELECT ─────────────────
function selectMode(m) {
    const phone = document.getElementById('user-phone').value.trim();
    const code  = document.getElementById('country-code').value;
    const name  = document.getElementById('user-name').value.trim();

    state.name  = name || 'Warrior';
    state.mode  = m;
    state.phone = phone ? `${code}${phone.replace(/\D/g,'')}` : '';
    state.lastActiveDate = todayStr();

    // Visual feedback on card
    document.querySelectorAll('.mode-card').forEach(c => c.classList.remove('selected'));
    document.getElementById(`mc-${m}`)?.classList.add('selected');

    setTimeout(() => {
        saveState();
        showDashboard();
    }, 300);
}

function showDashboard() {
    document.getElementById('onboarding').classList.remove('active');
    document.getElementById('dashboard').classList.add('active');
    
    // Request notification permissions for background reminders
    if ('Notification' in window && Notification.permission !== 'granted' && Notification.permission !== 'denied') {
        Notification.requestPermission();
    }

    renderDashboard();
    renderTab(state.currentTab);
    buildWeekGrid();
}

function switchProfile() {
    if (state.name !== 'Warrior') {
        document.getElementById('user-name').value = state.name;
    }
    if (state.phone) {
        document.getElementById('user-phone').value = state.phone.slice(-10); // Approximation
    }
    
    document.getElementById('dashboard').classList.remove('active');
    document.getElementById('onboarding').classList.add('active');
}

// ─────────────────── RENDER DASHBOARD ────────────────────────
function renderDashboard() {
    // Warrior card
    const w = state.warrior;
    const rankInfo = getRankInfo(w.level);

    document.getElementById('warrior-level-badge').textContent = `Lv ${w.level}`;
    document.getElementById('warrior-name-display').textContent =
        (state.name ? state.name + "'s" : 'My') + ' Warrior';

    const rankBadge = document.getElementById('warrior-rank-badge');
    rankBadge.textContent  = rankInfo.badge;
    rankBadge.className    = `warrior-rank-badge ${rankInfo.class}`;

    const xpPct = Math.min((w.xp / XP_PER_LEVEL) * 100, 100);
    const hpPct = Math.max(0, w.hp);
    document.getElementById('xp-fill').style.width  = xpPct + '%';
    document.getElementById('hp-fill').style.width  = hpPct + '%';
    document.getElementById('xp-val').textContent   = `${w.xp}/${XP_PER_LEVEL}`;
    document.getElementById('hp-val').textContent   = `${Math.round(w.hp)}/100`;

    // Nudge
    const nudges = modeConfig[state.mode]?.nudges || ['"Kal nahi. Abhi."'];
    document.getElementById('nudge-text').textContent =
        nudges[Math.floor(Math.random() * nudges.length)];

    // Streak
    document.getElementById('streak-count').textContent = state.streak;

    // Reminder banner
    checkReminders();
}

function getRankInfo(level) {
    let rank = RANKS[0];
    for (const r of RANKS) {
        if (level >= r.minLevel) rank = r;
    }
    return rank;
}

// ─────────────────── TABS ────────────────────────────────────
function switchTab(tab) {
    state.currentTab = tab;
    saveState();

    document.querySelectorAll('.nav-item').forEach(b => b.classList.remove('active'));
    document.getElementById(`nav-${tab}`)?.classList.add('active');

    document.querySelectorAll('.tab-view').forEach(v => v.classList.remove('active-view'));
    document.getElementById(`view-${tab}`)?.classList.add('active-view');

    const titles = {
        '1day':   ['1 Day Focus',      'Your 3 most important tasks today'],
        '8day':   ['8 Day Roadmap',    'Week view — reschedule with ease'],
        '30day':  ['30 Day Goals',     'Big dreams, broken into daily actions'],
        'habits': ['Daily Habits',     'Build streaks. Build yourself.']
    };
    const [title, sub] = titles[tab] || ['Tasks', ''];
    document.getElementById('tab-title').textContent = title;
    document.getElementById('tab-sub').textContent   = sub;

    // Hide normal add button for habits — they have their own
    document.getElementById('add-fab-btn').style.display =
        tab === 'habits' ? 'none' : '';

    renderTab(tab);
}

function renderTab(tab) {
    if (tab === '1day')   render1Day();
    else if (tab === '8day')   render8Day();
    else if (tab === '30day')  render30Day();
    else if (tab === 'habits') renderHabits();
}

// ─────────────────── 1 DAY VIEW ──────────────────────────────
function render1Day() {
    const list  = document.getElementById('tasks-1day');
    const empty = document.getElementById('empty-1day');
    const tasks = state.tasks['1day'];
    list.innerHTML = '';

    toggleEmpty(empty, tasks.length === 0);
    tasks.forEach(t => list.appendChild(makeTaskEl(t, '1day')));
}

// ─────────────────── 8 DAY VIEW ──────────────────────────────
function buildWeekGrid() {
    const grid  = document.getElementById('week-grid');
    if (!grid) return;
    const days  = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
    const now   = new Date();
    const today = now.getDay();
    grid.innerHTML = '';

    for (let i = 0; i < 7; i++) {
        const d = new Date(now);
        d.setDate(now.getDate() - today + i);
        const isToday = (i === today);
        const hasTasks = state.tasks['8day'].some(t => t.dayIndex === i);

        const cell = document.createElement('div');
        cell.className = `week-day ${isToday ? 'today' : ''} ${hasTasks ? 'has-task' : ''}`;
        cell.innerHTML = `<div class="wd-day">${days[i]}</div><div class="wd-date">${d.getDate()}</div>`;
        cell.onclick = () => filterWeekDay(i);
        grid.appendChild(cell);
    }
}

function filterWeekDay(dayIndex) {
    state._weekFilter = dayIndex;
    render8Day();
}

function render8Day() {
    const list  = document.getElementById('tasks-8day');
    const empty = document.getElementById('empty-8day');
    const tasks = state.tasks['8day'];
    list.innerHTML = '';

    const filtered = state._weekFilter !== undefined
        ? tasks.filter(t => t.dayIndex === state._weekFilter)
        : tasks;

    toggleEmpty(empty, filtered.length === 0);
    filtered.forEach(t => list.appendChild(makeTaskEl(t, '8day')));
    buildWeekGrid();
}

// ─────────────────── 30 DAY VIEW ─────────────────────────────
function render30Day() {
    const container = document.getElementById('tasks-30day');
    const empty     = document.getElementById('empty-30day');
    container.innerHTML = '';

    toggleEmpty(empty, state.goals30.length === 0);
    state.goals30.forEach((g, gi) => {
        const done = g.subs.filter(s => s.done).length;
        const pct  = g.subs.length ? Math.round((done / g.subs.length) * 100) : 0;

        const card = document.createElement('div');
        card.className = 'goal-card';
        card.innerHTML = `
            <div class="goal-card-title">🎯 ${g.title}</div>
            <div class="goal-progress-bar"><div class="goal-progress-fill" style="width:${pct}%"></div></div>
            <div class="goal-progress-text">${done}/${g.subs.length} milestones · ${pct}% complete</div>
            <div class="goal-subtasks" id="subs-${gi}"></div>
        `;
        container.appendChild(card);

        const subsEl = document.getElementById(`subs-${gi}`);
        g.subs.forEach((sub, si) => {
            const s = document.createElement('div');
            s.className = `goal-sub ${sub.done ? 'done' : ''}`;
            s.innerHTML = `<div class="goal-sub-check">${sub.done ? '✓' : ''}</div><span>${sub.text}</span>`;
            s.onclick = () => toggleGoalSub(gi, si);
            subsEl.appendChild(s);
        });
    });
}

function toggleGoalSub(gi, si) {
    const sub = state.goals30[gi].subs[si];
    sub.done = !sub.done;

    if (sub.done) {
        gainXP(15);
        gainHP(5);
    } else {
        loseHP(10);
    }

    // Check if 30-day goal 100% done → Boss Fight Victory!
    const g = state.goals30[gi];
    if (g.subs.every(s => s.done)) {
        triggerBossFight(g.title);
    }

    saveState();
    render30Day();
    renderDashboard();
}

// ─────────────────── HABITS ──────────────────────────────────
function renderHabits() {
    const list = document.getElementById('habits-list');
    list.innerHTML = '';

    state.habits.forEach((h, idx) => {
        const doneToday = h.lastDone === todayStr();
        const card = document.createElement('div');
        card.className = 'habit-card';
        card.innerHTML = `
            <div class="habit-left">
                <div class="habit-name">${h.name}</div>
                <div class="habit-streak">🔥 ${h.streak} day streak</div>
            </div>
            <button class="habit-tap-btn ${doneToday ? 'done-today' : ''}"
                    onclick="tapHabit(${idx})">${doneToday ? '✅' : '⭕'}</button>
        `;
        list.appendChild(card);
    });
}

function tapHabit(idx) {
    const h = state.habits[idx];
    if (h.lastDone === todayStr()) {
        showToast('Already done today! Come back tomorrow. 💪');
        return;
    }
    h.streak++;
    h.lastDone = todayStr();
    gainXP(20);
    gainHP(5);
    saveState();
    renderHabits();
    renderDashboard();
    showToast(`+20 XP! ${h.name} streak: ${h.streak} days 🔥`);
}

function openAddHabitModal() {
    document.getElementById('habit-modal').classList.add('open');
    setTimeout(() => document.getElementById('habit-input')?.focus(), 100);
}

function closeHabitModal() {
    document.getElementById('habit-modal').classList.remove('open');
    document.getElementById('habit-input').value = '';
}

function submitHabit() {
    const val = document.getElementById('habit-input').value.trim();
    if (!val) { showToast('Please type a habit name!'); return; }
    state.habits.push({ id: 'h' + Date.now(), name: val, streak: 0, lastDone: null });
    saveState();
    closeHabitModal();
    renderHabits();
    showToast('New habit added! Start today — abhi! 🙌');
}

// ─────────────────── TASK CRUD ───────────────────────────────
// Track selected priority in modal
let _selectedPriority = 'medium';

function setPriority(p) {
    _selectedPriority = p;
    ['low','medium','high'].forEach(x => {
        document.getElementById(`chip-${x}`)?.classList.remove('selected-chip');
    });
    document.getElementById(`chip-${p}`)?.classList.add('selected-chip');
}

function openModal() {
    const tab = state.currentTab;
    const hints = {
        '1day':  'Type a task for today — pick a time and we\'ll remind you!',
        '8day':  'Type a task for this week — schedule it with date & time.',
        '30day': 'Type a big goal — AI will break it into milestones!'
    };
    document.getElementById('modal-title').textContent =
        tab === '30day' ? '🎯 Add 30-Day Goal' :
        tab === '8day'  ? '📅 Add Weekly Task' : '📌 Add Today\'s Task';
    document.getElementById('modal-hint').textContent = hints[tab] || '';
    document.getElementById('ai-preview').classList.add('hidden');
    document.getElementById('goal-input').value = '';

    // Pre-fill today's date and current time rounded to next 30m
    const now = new Date();
    const yyyy = now.getFullYear();
    const mm   = String(now.getMonth()+1).padStart(2,'0');
    const dd   = String(now.getDate()).padStart(2,'0');
    document.getElementById('task-date').value = `${yyyy}-${mm}-${dd}`;

    const mins = now.getMinutes() < 30 ? 30 : 0;
    const hrs  = now.getMinutes() < 30 ? now.getHours() : (now.getHours() + 1) % 24;
    document.getElementById('task-time').value =
        `${String(hrs).padStart(2,'0')}:${String(mins).padStart(2,'0')}`;

    // Reset priority to medium
    setPriority('medium');

    document.getElementById('task-modal').classList.add('open');
    setTimeout(() => document.getElementById('goal-input')?.focus(), 100);
}

function closeModal() {
    document.getElementById('task-modal').classList.remove('open');
}

function submitGoal() {
    const text = document.getElementById('goal-input').value.trim();
    if (!text) { showToast('Please type something first!'); return; }

    const tab = state.currentTab;

    if (tab === '30day') {
        add30DayGoal(text);
    } else {
        addTask(tab, text);
        renderTab(tab);
        renderDashboard();
    }

    closeModal();
    saveState();
}

function addTask(type, text) {
    const dateVal  = document.getElementById('task-date')?.value || todayStr();
    const timeVal  = document.getElementById('task-time')?.value || '';
    const remBefore = parseInt(document.getElementById('remind-before')?.value || '30');
    const priority  = _selectedPriority || 'medium';

    // Build full ISO datetime if time is provided
    const scheduledAt = timeVal ? `${dateVal}T${timeVal}` : null;

    const task = {
        id: Date.now() + Math.random(),
        text: text,
        completed: false,
        createdAt: new Date().toISOString(),
        dueDate: dateVal,
        dayIndex: new Date(dateVal).getDay(),
        scheduledAt: scheduledAt,   // e.g. '2026-04-06T14:30'
        remindBefore: remBefore,    // minutes before reminder
        priority: priority,
        reminded: false             // flag to avoid duplicate reminders
    };
    state.tasks[type].push(task);
}

function toggleTask(id, type) {
    const task = state.tasks[type].find(t => t.id === id);
    if (!task) return;
    task.completed = !task.completed;
    if (task.completed) {
        gainXP(10);
        gainHP(3);
        updateDayStreak();
    } else {
        loseHP(5);
    }
    checkReminders();
    saveState();
    renderTab(type);
    renderDashboard();
}

function deleteTask(id, type) {
    state.tasks[type] = state.tasks[type].filter(t => t.id !== id);
    saveState();
    renderTab(type);
}

function makeTaskEl(task, type) {
    const item = document.createElement('div');
    const overdue = !task.completed && task.dueDate && task.dueDate < todayStr();
    const priorityClass = task.priority ? `priority-${task.priority}` : 'priority-medium';
    item.className = `task-item ${task.completed ? 'completed' : ''} ${overdue ? 'overdue' : ''} ${priorityClass}`;

    // Schedule row (time + countdown)
    const scheduleHtml = task.scheduledAt && !task.completed
        ? `<div class="task-schedule">${formatSchedule(task.scheduledAt)} ${getTimeChip(task.scheduledAt)}</div>`
        : '';

    // Date tag
    const tag = task.completed
        ? `<span class="task-tag" style="color:var(--success)">✅ Done</span>`
        : overdue
        ? `<span class="task-tag overdue-tag">⚠️ Overdue</span>`
        : task.dueDate === todayStr()
        ? `<span class="task-tag today-tag">📌 Today</span>`
        : `<span class="task-tag">📅 ${formatDateLabel(task.dueDate)}</span>`;

    // Priority badge
    const priLabel = {high:'🔥 High', medium:'⚡ Medium', low:'🌿 Low'};
    const priColor  = {high:'var(--danger)', medium:'var(--primary)', low:'var(--success)'};
    const priBadge  = task.priority
        ? `<span class="task-tag" style="color:${priColor[task.priority]}">${priLabel[task.priority]}</span>`
        : '';

    item.innerHTML = `
        <div class="task-check" onclick="toggleTask(${task.id},'${type}')">${task.completed ? '✓' : ''}</div>
        <div class="task-body">
            <div class="task-text">${task.text}</div>
            <div class="task-meta">${tag}${priBadge}</div>
            ${scheduleHtml}
        </div>
        <button class="task-delete" onclick="deleteTask(${task.id},'${type}')">🗑</button>
    `;
    return item;
}

// Format a scheduled ISO string: "⏰ Mon, 7 — 2:30 PM"
function formatSchedule(iso) {
    const d = new Date(iso);
    const days = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
    const h12  = d.getHours() % 12 || 12;
    const mn   = String(d.getMinutes()).padStart(2,'0');
    const sfx  = d.getHours() >= 12 ? 'PM' : 'AM';
    return `⏰ ${days[d.getDay()]} ${d.getDate()} — ${h12}:${mn} ${sfx}`;
}

// Format a date string like "2026-04-07" → "7 Apr"
function formatDateLabel(ds) {
    if (!ds) return '';
    const d = new Date(ds + 'T00:00:00');
    const months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
    return `${d.getDate()} ${months[d.getMonth()]}`;
}

// Returns coloured countdown chip based on time remaining
function getTimeChip(iso) {
    if (!iso) return '';
    const now  = Date.now();
    const due  = new Date(iso).getTime();
    const diff = due - now;
    const mins = Math.round(diff / 60000);
    if (diff < 0)   return `<span class="time-chip chip-now">🔴 ${Math.abs(mins)}m overdue</span>`;
    if (mins <= 15) return `<span class="time-chip chip-now">🔴 ${mins}m left!</span>`;
    if (mins <= 60) return `<span class="time-chip chip-soon">🟠 ${mins}m</span>`;
    if (mins <= 180) return `<span class="time-chip chip-soon">🟡 ${Math.round(mins/60*10)/10}h</span>`;
    return              `<span class="time-chip chip-upcoming">🔵 ${Math.round(mins/60)}h</span>`;
}


// ─────────────────── 30-DAY AI GOAL BREAKDOWN ────────────────
function add30DayGoal(title) {
    const words = title.split(' ');
    const topic = words.slice(0, 3).join(' ');

    // Simulated AI breakdown — 6 milestones
    const subs = [
        { text: `Week 1: Research & plan for "${topic}"`,    done: false },
        { text: `Week 1: Set up resources for "${topic}"`,   done: false },
        { text: `Week 2: First 25% progress on "${topic}"`,  done: false },
        { text: `Week 2-3: Midpoint check — refine "${topic}"`, done: false },
        { text: `Week 3-4: 75% done — final push for "${topic}"`, done: false },
        { text: `Week 4: Complete & celebrate "${topic}"!`,  done: false }
    ];

    state.goals30.push({ title, subs });

    // Show AI preview in modal
    const preview = document.getElementById('ai-preview');
    preview.classList.remove('hidden');
    preview.innerHTML = `
        <h4>🤖 AI-Generated Plan</h4>
        ${subs.map(s => `• ${s.text}`).join('<br>')}
    `;

    render30Day();
    showToast('30-Day goal broken into 6 milestones! 🎯');
}

// ─────────────────── WARRIOR GAME ────────────────────────────
function gainXP(amount) {
    const w = state.warrior;
    w.xp += amount;
    w.totalXP += amount;

    if (w.xp >= XP_PER_LEVEL) {
        w.xp -= XP_PER_LEVEL;
        w.level++;
        w.rank = getRankInfo(w.level).name;
        triggerLevelUp();
    }
}

function loseHP(amount) {
    state.warrior.hp = Math.max(0, state.warrior.hp - amount);
    if (state.warrior.hp <= 0) {
        state.warrior.hp = 50; // Respawn with half HP
        showToast('⚠️ Warrior ko chot lagi! Complete tasks to regain HP!');
    }
}

function gainHP(amount) {
    state.warrior.hp = Math.min(100, state.warrior.hp + amount);
}

function triggerLevelUp() {
    // Animate warrior sprite
    const wrap = document.getElementById('warrior-wrap');
    wrap?.classList.add('leveling');
    setTimeout(() => wrap?.classList.remove('leveling'), 900);

    const w = state.warrior;
    const toast = document.getElementById('levelup-toast');
    toast.textContent = `⚔️ Level ${w.level}! ${getRankInfo(w.level).badge}`;
    toast.classList.remove('hidden');
    setTimeout(() => toast.classList.add('hidden'), 3000);

    renderDashboard();
}

function triggerBossFight(goalTitle) {
    const colors = ['#F7B731','#FD9644','#45AAF2','#26DE81','#EB3B5A','#A55EEA'];
    const modal = document.getElementById('boss-modal');
    const area  = document.getElementById('confetti-area');
    area.innerHTML = '';

    // Generate confetti
    for (let i = 0; i < 40; i++) {
        const c = document.createElement('div');
        c.className = 'confetti-piece';
        c.style.cssText = `
            left: ${Math.random() * 100}%;
            top: ${Math.random() * 40}%;
            background: ${colors[Math.floor(Math.random() * colors.length)]};
            width: ${6 + Math.random() * 8}px;
            height: ${6 + Math.random() * 8}px;
            animation-delay: ${Math.random() * 0.5}s;
            animation-duration: ${1 + Math.random()}s;
        `;
        area.appendChild(c);
    }

    document.getElementById('boss-title').textContent = '🏆 Boss Defeated!';
    document.getElementById('boss-msg').textContent =
        `You crushed the 30-day goal: "${goalTitle}". Your Warrior gains massive XP!`;

    modal.classList.add('open');
    gainXP(200); // Big XP reward for completing a 30-day goal
    renderDashboard();
}

function closeBossModal() {
    document.getElementById('boss-modal').classList.remove('open');
}

// ─────────────────── STREAK LOGIC ────────────────────────────
function updateDayStreak() {
    const today    = todayStr();
    const yesterday = dateStr(new Date(Date.now() - 86400000));

    if (state.lastActiveDate === yesterday) {
        state.streak++;
    } else if (state.lastActiveDate !== today) {
        state.streak = 1;
    }
    state.lastActiveDate = today;
}

function checkDailyContinuity() {
    const today    = todayStr();
    const yesterday = dateStr(new Date(Date.now() - 86400000));

    if (state.lastActiveDate && state.lastActiveDate !== today && state.lastActiveDate !== yesterday) {
        // Missed days — HP penalty
        const daysMissed = Math.min(daysBetween(state.lastActiveDate, today) - 1, 5);
        if (daysMissed > 0) {
            loseHP(daysMissed * 10);
            state.streak = 0;
            showToast(`⚠️ Missed ${daysMissed} day(s)! Warrior lost HP. Wapas karo!`);
        }
    }
    state.lastActiveDate = today;
    saveState();
}

// ─────────────────── REMINDERS ───────────────────────────────
function checkReminders() {
    const today = todayStr();
    const allTasks = [
        ...state.tasks['1day'],
        ...state.tasks['8day']
    ];

    const overdue = allTasks.filter(t => !t.completed && t.dueDate && t.dueDate < today);
    const dueToday = allTasks.filter(t => !t.completed && t.dueDate === today);
    const pending  = [...overdue, ...dueToday];

    const banner  = document.getElementById('reminder-banner');
    const remText = document.getElementById('reminder-text');

    if (banner) {
        if (pending.length > 0) {
            banner.classList.remove('hidden');
            if (overdue.length > 0) {
                remText.textContent = `⚠️ ${overdue.length} overdue task(s) + ${dueToday.length} due today! Abhi karo!`;
            } else {
                remText.textContent = `📌 ${dueToday.length} task(s) due today — Abhi shuru karo!`;
            }
            buildReminderMessage(pending);
        } else {
            banner.classList.add('hidden');
        }
    }

    // Check specific scheduled times for notifications
    const now = Date.now();
    allTasks.forEach(t => {
        if (!t.completed && t.scheduledAt && !t.reminded && state.phone) {
            const dueTime = new Date(t.scheduledAt).getTime();
            const minsLeft = (dueTime - now) / 60000;

            if (minsLeft > 0 && minsLeft <= (t.remindBefore || 0)) {
                triggerNotification(t);
                t.reminded = true;
                saveState();
            } else if (minsLeft <= 0 && !t.reminded) {
                // If they already missed it without getting reminded
                triggerNotification(t, true);
                t.reminded = true;
                saveState();
            }
        }
    });

    renderTab(state.currentTab);
}

function triggerNotification(task, isOverdue = false) {
    const title = isOverdue ? '⚠️ Overdue Task: KARO' : '⏰ Task Reminder: KARO';
    const body = `KAL NAHI ABHI! "${task.text}" is ${isOverdue ? 'overdue' : 'starting soon'}. Let's get it done!`;

    // 1. Browser Notification
    if (Notification && Notification.permission === 'granted') {
        new Notification(title, { body, icon: 'https://cdn-icons-png.flaticon.com/512/825/825590.png' });
    } else if (Notification && Notification.permission !== 'denied') {
        Notification.requestPermission().then(p => {
            if (p === 'granted') new Notification(title, { body, icon: 'https://cdn-icons-png.flaticon.com/512/825/825590.png' });
        });
    }

    // 2. Huge In-App Modal Alert (as requested by Harshal Patil)
    const alertModal = document.getElementById('alert-modal');
    if (alertModal) {
        document.getElementById('alert-task-name').textContent = `"${task.text}"`;
        alertModal.classList.add('open');
    }

    // 3. In-App Toast
    showToast(body);
}

let _reminderMsg = '';

function buildReminderMessage(tasks) {
    const list = tasks.slice(0, 5).map((t, i) => `${i + 1}. ${t.text}`).join('\n');
    _reminderMsg = `KARO Reminder — Kal nahi, Abhi!\n\nPending tasks:\n${list}\n\nOpen the app and crush them now! 💪`;
}

function openWhatsApp() {
    if (!state.phone) {
        showToast('No phone number saved. Go back to onboarding to add it.');
        return;
    }
    const msg = encodeURIComponent(_reminderMsg);
    window.open(`https://wa.me/${state.phone}?text=${msg}`, '_blank');
}

function openSMS() {
    if (!state.phone) {
        showToast('No phone number saved. Go back to onboarding to add it.');
        return;
    }
    const msg = encodeURIComponent(_reminderMsg);
    window.open(`sms:+${state.phone}?body=${msg}`, '_blank');
}

// ─────────────────── HELPERS ─────────────────────────────────
function todayStr() { return dateStr(new Date()); }

function dateStr(d) {
    return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
}

function daysBetween(d1, d2) {
    return Math.abs((new Date(d2) - new Date(d1)) / 86400000);
}

function toggleEmpty(el, show) {
    el.classList.toggle('show', show);
}

function outsideClose(e, modalId) {
    if (e.target === document.getElementById(modalId)) {
        document.getElementById(modalId).classList.remove('open');
    }
}

function openGameGuide() {
    document.getElementById('game-modal').classList.add('open');
}

function closeGameGuide() {
    document.getElementById('game-modal').classList.remove('open');
}

function showToast(msg) {
    const toast = document.getElementById('levelup-toast');
    toast.textContent = msg;
    toast.classList.remove('hidden');
    clearTimeout(window._toastTimer);
    window._toastTimer = setTimeout(() => toast.classList.add('hidden'), 3500);
}

function saveState() {
    try { localStorage.setItem('karo_v3', JSON.stringify(state)); } catch(e) {}
}

// ─────────────────── AUTO REMINDER CHECK EVERY 30 MIN ────────
setInterval(() => {
    checkReminders();
    checkDailyContinuity();
}, 30 * 60 * 1000);

// ─────────────────── BOOT ────────────────────────────────────
init();
