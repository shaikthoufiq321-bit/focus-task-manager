// --- State Management ---
let tasks = JSON.parse(localStorage.getItem('tasks')) || [];
let timerInterval = null;

// --- DOM Elements ---
const taskForm = document.getElementById('taskForm');
const taskTitleInput = document.getElementById('taskTitle');
const taskDescriptionInput = document.getElementById('taskDescription');
const taskDurationInput = document.getElementById('taskDuration');
const taskListContainer = document.getElementById('taskList');
const emptyState = document.getElementById('emptyState');
const progressSection = document.getElementById('progressSection');
const progressBarFill = document.getElementById('progressBarFill');
const progressText = document.getElementById('progressText');
const toast = document.getElementById('toast');

// --- Icons (SVG) ---
const playIcon = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="5 3 19 12 5 21 5 3"></polygon></svg> Start`;
const pauseIcon = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="6" y="4" width="4" height="16"></rect><rect x="14" y="4" width="4" height="16"></rect></svg> Pause`;
const resetIcon = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"></path><polyline points="3 3 3 8 8 8"></polyline></svg> Reset`;
const checkIcon = `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>`;
const trashIcon = `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>`;

// --- Core Logic ---

function saveTasks() {
    localStorage.setItem('tasks', JSON.stringify(tasks));
    updateProgress();
}

function formatTime(seconds) {
    const m = Math.floor(seconds / 60).toString().padStart(2, '0');
    const s = (seconds % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
}

function showToast() {
    toast.classList.remove('hidden');
    // Force reflow
    void toast.offsetWidth;
    toast.classList.add('show');
    
    setTimeout(() => {
        toast.classList.remove('show');
        setTimeout(() => toast.classList.add('hidden'), 400); // Wait for transition
    }, 3000);
}

function playCompletionSound() {
    // A simple beep using Web Audio API to satisfy "Show a message or visual feedback"
    // Audio is a nice touch for a premium feel
    try {
        const ctx = new (window.AudioContext || window.webkitAudioContext)();
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.type = 'sine';
        osc.frequency.setValueAtTime(523.25, ctx.currentTime); // C5
        gain.gain.setValueAtTime(0, ctx.currentTime);
        gain.gain.linearRampToValueAtTime(0.5, ctx.currentTime + 0.05);
        gain.gain.linearRampToValueAtTime(0, ctx.currentTime + 0.5);
        osc.start();
        osc.stop(ctx.currentTime + 0.5);
    } catch(e) {
        console.log("Audio not supported");
    }
}

function updateProgress() {
    if (tasks.length === 0) {
        progressSection.style.display = 'none';
        return;
    }
    
    progressSection.style.display = 'block';
    const completedCount = tasks.filter(t => t.isCompleted).length;
    const percentage = Math.round((completedCount / tasks.length) * 100);
    
    progressBarFill.style.width = `${percentage}%`;
    progressText.textContent = `${percentage}% (${completedCount}/${tasks.length})`;
}

// Global Timer
function startGlobalTimer() {
    if (timerInterval) clearInterval(timerInterval);
    
    timerInterval = setInterval(() => {
        let needsSave = false;
        let needsRender = false;

        const activeTaskIndex = tasks.findIndex(t => t.isRunning && !t.isCompleted);
        
        if (activeTaskIndex !== -1) {
            const task = tasks[activeTaskIndex];
            task.timeRemaining--;
            needsSave = true;

            // DOM Updates (avoid full render for performance)
            const timerDisplay = document.getElementById(`timer-text-${task.id}`);
            const progressFill = document.getElementById(`timer-progress-${task.id}`);
            
            if (timerDisplay) {
                timerDisplay.textContent = formatTime(task.timeRemaining);
            }
            if (progressFill) {
                const totalSeconds = task.durationMinutes * 60;
                const progressPct = ((totalSeconds - task.timeRemaining) / totalSeconds) * 100;
                progressFill.style.width = `${progressPct}%`;
            }

            if (task.timeRemaining <= 0) {
                task.isCompleted = true;
                task.isRunning = false;
                task.timeRemaining = 0;
                showToast();
                playCompletionSound();
                needsRender = true; // Need to move to completed state visually
            }
        }

        if (needsSave) saveTasks();
        if (needsRender) renderTasks();

    }, 1000);
}

// --- Event Handlers ---

function onAddTask(e) {
    e.preventDefault();
    const title = taskTitleInput.value.trim();
    const desc = taskDescriptionInput.value.trim();
    const duration = parseInt(taskDurationInput.value.trim() || '25', 10);

    if (!title) return;

    const newTask = {
        id: Date.now().toString(),
        title: title,
        description: desc,
        durationMinutes: duration,
        timeRemaining: duration * 60,
        isRunning: false,
        isCompleted: false
    };

    tasks.unshift(newTask);
    saveTasks();
    renderTasks();
    
    taskForm.reset();
    taskDurationInput.value = '25'; // Reset to default
}

function toggleTimer(id) {
    const task = tasks.find(t => t.id === id);
    if (!task || task.isCompleted) return;

    if (task.isRunning) {
        // Pause it
        task.isRunning = false;
    } else {
        // Pause all other tasks (Only one active timer)
        tasks.forEach(t => {
            if (t.id !== id) t.isRunning = false;
        });
        // Start this one
        task.isRunning = true;
    }
    
    saveTasks();
    renderTasks();
}

function resetTimer(id) {
    const task = tasks.find(t => t.id === id);
    if (!task || task.isCompleted) return;

    task.isRunning = false;
    task.timeRemaining = task.durationMinutes * 60;
    
    saveTasks();
    renderTasks();
}

function markCompleted(id) {
    const task = tasks.find(t => t.id === id);
    if (!task) return;

    task.isCompleted = !task.isCompleted;
    if (task.isCompleted) {
        task.isRunning = false;
    }
    
    saveTasks();
    renderTasks();
}

function deleteTask(id) {
    tasks = tasks.filter(t => t.id !== id);
    saveTasks();
    renderTasks();
}

// --- Render Logic ---

function renderTasks() {
    // Sort: incomplete first, then completed
    const sortedTasks = [...tasks].sort((a, b) => {
        if (a.isCompleted === b.isCompleted) return 0;
        return a.isCompleted ? 1 : -1;
    });

    if (sortedTasks.length === 0) {
        emptyState.style.display = 'flex';
        taskListContainer.style.display = 'none';
        updateProgress();
        return;
    }

    emptyState.style.display = 'none';
    taskListContainer.style.display = 'flex';
    taskListContainer.innerHTML = '';

    sortedTasks.forEach(task => {
        const totalSeconds = task.durationMinutes * 60;
        const progressPct = task.isCompleted ? 100 : ((totalSeconds - task.timeRemaining) / totalSeconds) * 100;

        const card = document.createElement('div');
        card.className = `task-card ${task.isRunning ? 'active' : ''} ${task.isCompleted ? 'completed' : ''}`;
        
        let descHtml = task.description ? `<p class="task-desc">${task.description}</p>` : '';
        
        // Buttons
        let timerControlsHtml = '';
        if (!task.isCompleted) {
            timerControlsHtml = `
                <div class="timer-controls">
                    <button class="btn-timer ${task.isRunning ? 'pause' : 'play'}" onclick="toggleTimer('${task.id}')">
                        ${task.isRunning ? pauseIcon : playIcon}
                    </button>
                    ${task.timeRemaining < totalSeconds && !task.isRunning ? 
                        `<button class="btn-timer reset" onclick="resetTimer('${task.id}')">${resetIcon}</button>` : 
                        ''
                    }
                </div>
            `;
        }

        card.innerHTML = `
            <div class="task-header">
                <div class="task-info">
                    <h3 class="task-title">${task.title}</h3>
                    ${descHtml}
                </div>
                <div class="task-actions">
                    <button class="icon-btn complete-btn" title="${task.isCompleted ? 'Unmark' : 'Mark Complete'}" onclick="markCompleted('${task.id}')">
                        ${checkIcon}
                    </button>
                    <button class="icon-btn delete-btn" title="Delete" onclick="deleteTask('${task.id}')">
                        ${trashIcon}
                    </button>
                </div>
            </div>
            
            <div class="timer-section">
                <div class="timer-display" id="timer-text-${task.id}">
                    ${formatTime(task.timeRemaining)}
                </div>
                ${timerControlsHtml}
            </div>
            
            <div class="timer-progress-bg">
                <div class="timer-progress-fill" id="timer-progress-${task.id}" style="width: ${progressPct}%"></div>
            </div>
        `;
        
        taskListContainer.appendChild(card);
    });

    updateProgress();
}

// --- Initialization ---
taskForm.addEventListener('submit', onAddTask);
renderTasks();
startGlobalTimer();
