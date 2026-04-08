/**
 * Focus Task Manager - Main Logic
 */

// --- DOM Elements ---
const form = document.getElementById('task-form');
const titleInput = document.getElementById('task-title');
const descInput = document.getElementById('task-desc');
const durationInput = document.getElementById('task-duration');
const taskListCtn = document.getElementById('task-list');
const emptyState = document.getElementById('empty-state');
const activeTaskAlert = document.getElementById('active-task-alert');
const progressBarFill = document.getElementById('progress-bar-fill');
const progressPercentage = document.getElementById('progress-percentage');
const celebrationOverlay = document.getElementById('celebration-overlay');

// --- Global State ---
let tasks = [];
let activeTaskId = null; // ID of the task currently being timed
let timerInterval = null;

// --- Initialize ---
function init() {
    loadTasks();
    renderTasks();
    updateProgress();
    
    form.addEventListener('submit', handleAddTask);
    
    // Resume timer if there was an active task saved (optional, but good UX)
    // For simplicity and accurate tracking across reloads, we'll just not resume 
    // automatically, requiring the user to hit play again.
}

// --- LocalStorage Mgt ---
function loadTasks() {
    const saved = localStorage.getItem('focus-tasks');
    if (saved) {
        try {
            tasks = JSON.parse(saved);
        } catch (e) {
            console.error("Failed to parse tasks", e);
            tasks = [];
        }
    }
}

function saveTasks() {
    localStorage.setItem('focus-tasks', JSON.stringify(tasks));
}

// --- Task Actions ---
function handleAddTask(e) {
    e.preventDefault();
    
    const title = titleInput.value.trim();
    const desc = descInput.value.trim();
    const duration = parseInt(durationInput.value, 10);
    
    if (!title || isNaN(duration) || duration < 1) return;
    
    const newTask = {
        id: Date.now().toString(),
        title,
        desc,
        durationMinutes: duration,
        timeRemaining: duration * 60, // in seconds
        isCompleted: false,
        isActive: false // purely for visual state
    };
    
    tasks.unshift(newTask);
    saveTasks();
    
    // Reset form
    titleInput.value = '';
    descInput.value = '';
    durationInput.value = '25';
    
    renderTasks();
    updateProgress();
}

function deleteTask(id) {
    if (activeTaskId === id) {
        pauseTimer();
    }
    tasks = tasks.filter(t => t.id !== id);
    saveTasks();
    renderTasks();
    updateProgress();
}

function completeTask(id) {
    if (activeTaskId === id) {
        pauseTimer();
    }
    const task = tasks.find(t => t.id === id);
    if (task) {
        task.isCompleted = true;
        saveTasks();
        renderTasks();
        updateProgress();
        showCelebration();
    }
}

// --- Timer Logic ---
function startTimer(id) {
    // If another timer is running, pause it first
    if (activeTaskId && activeTaskId !== id) {
        pauseTimer();
    }
    
    activeTaskId = id;
    const task = tasks.find(t => t.id === id);
    
    if (!task || task.isCompleted) return;
    
    task.isActive = true;
    renderTasks(); // update UI to show active state
    
    timerInterval = setInterval(() => {
        if (task.timeRemaining > 0) {
            task.timeRemaining -= 1;
            updateTaskTimerUI(id, task.timeRemaining);
            saveTasks(); // Persist progress
        } else {
            // Timer Hit Zero
            completeTask(id);
        }
    }, 1000);
}

function pauseTimer() {
    if (timerInterval) {
        clearInterval(timerInterval);
        timerInterval = null;
    }
    if (activeTaskId) {
        const task = tasks.find(t => t.id === activeTaskId);
        if (task) {
            task.isActive = false;
        }
        activeTaskId = null;
        saveTasks();
        renderTasks();
    }
}

function resetTimer(id) {
    if (activeTaskId === id) {
        pauseTimer();
    }
    const task = tasks.find(t => t.id === id);
    if (task) {
        task.timeRemaining = task.durationMinutes * 60;
        task.isActive = false;
        saveTasks();
        renderTasks();
    }
}

function formatTime(seconds) {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
}

// --- UI Rendering ---
function renderTasks() {
    taskListCtn.innerHTML = '';
    
    if (tasks.length === 0) {
        emptyState.classList.remove('hidden');
        activeTaskAlert.classList.add('hidden');
        return;
    }
    
    emptyState.classList.add('hidden');
    
    // Determine if any task is active (for global alert)
    const hasActiveTask = tasks.some(t => t.id === activeTaskId);
    if (hasActiveTask) {
        activeTaskAlert.classList.remove('hidden');
    } else {
        activeTaskAlert.classList.add('hidden');
    }
    
    tasks.forEach(task => {
        const isRunning = task.id === activeTaskId;
        const cardStyle = task.isCompleted ? 'completed' : (isRunning ? 'active' : '');
        
        const card = document.createElement('div');
        card.className = `task-card ${cardStyle}`;
        card.id = `task-${task.id}`;
        
        card.innerHTML = `
            <div class="task-info">
                <h3 class="task-title">${escapeHTML(task.title)}</h3>
                ${task.desc ? `<p class="task-desc">${escapeHTML(task.desc)}</p>` : ''}
                <div class="task-meta">
                    <span class="task-meta-item">
                        <i data-lucide="clock"></i> ${task.durationMinutes} min
                    </span>
                </div>
            </div>
            
            <div class="timer-display" id="timer-${task.id}">
                ${formatTime(task.timeRemaining)}
            </div>
            
            <div class="task-controls">
                <div class="controls-left">
                    <button class="btn-icon play" title="Start Timer" 
                            onclick="startTimer('${task.id}')"
                            ${isRunning || task.isCompleted || (activeTaskId && !isRunning) ? 'disabled' : ''}>
                        <i data-lucide="play"></i>
                    </button>
                    <button class="btn-icon pause" title="Pause Timer" 
                            onclick="pauseTimer()"
                            ${!isRunning || task.isCompleted ? 'disabled' : ''}>
                        <i data-lucide="pause"></i>
                    </button>
                    <button class="btn-icon reset" title="Reset Timer" 
                            onclick="resetTimer('${task.id}')"
                            ${task.isCompleted ? 'disabled' : ''}>
                        <i data-lucide="rotate-ccw"></i>
                    </button>
                </div>
                <div class="controls-right">
                    <button class="btn-icon complete" title="Mark as Completed" 
                            onclick="completeTask('${task.id}')"
                            ${task.isCompleted ? 'disabled' : ''}>
                        <i data-lucide="check"></i>
                    </button>
                    <button class="btn-icon delete" title="Delete Task" 
                            onclick="deleteTask('${task.id}')">
                        <i data-lucide="trash-2"></i>
                    </button>
                </div>
            </div>
        `;
        taskListCtn.appendChild(card);
    });
    
    // Re-initialize lucide icons for dynamically added elements
    lucide.createIcons();
}

function updateTaskTimerUI(id, timeRemainingSeconds) {
    const timerDisplay = document.getElementById(`timer-${id}`);
    if (timerDisplay) {
        timerDisplay.textContent = formatTime(timeRemainingSeconds);
    }
}

function updateProgress() {
    if (tasks.length === 0) {
        progressBarFill.style.width = '0%';
        progressPercentage.textContent = '0%';
        return;
    }
    
    const completedCount = tasks.filter(t => t.isCompleted).length;
    const progress = Math.round((completedCount / tasks.length) * 100);
    
    progressBarFill.style.width = `${progress}%`;
    progressPercentage.textContent = `${progress}%`;
}

function showCelebration() {
    celebrationOverlay.classList.remove('hidden');
    setTimeout(() => {
        celebrationOverlay.classList.add('hidden');
    }, 3000); // hide after 3 seconds
}

// Minimal utility to escape HTML
function escapeHTML(str) {
    return str
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
}

// Start application
init();
