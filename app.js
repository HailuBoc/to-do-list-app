// c:\Projects\to-do-list\app.js
// Implements add, edit/update, delete, toggle complete, localStorage persistence

const STORAGE_KEY = "todo.tasks.v1";

let tasks = [];
let filter = "all"; // 'all' | 'active' | 'completed'

/* ----- Helpers ----- */
const $ = (sel) => document.querySelector(sel);
const qs = (sel, el = document) => el.querySelector(sel);

function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

function save() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
}

function load() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    tasks = raw ? JSON.parse(raw) : [];
  } catch (e) {
    tasks = [];
    console.error("Failed to load tasks", e);
  }
}

function escapeHtml(s) {
  return String(s)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

/* ----- Operations ----- */
function addTask(text) {
  text = text.trim();
  if (!text) return;
  const t = {
    id: uid(),
    text,
    completed: false,
    createdAt: Date.now(),
  };
  tasks.unshift(t);
  save();
  render();
}

function toggleTask(id) {
  const t = tasks.find((x) => x.id === id);
  if (t) t.completed = !t.completed;
  save();
  render();
}

function deleteTask(id) {
  tasks = tasks.filter((x) => x.id !== id);
  save();
  render();
}

function updateTaskText(id, newText) {
  newText = newText.trim();
  if (!newText) {
    // if emptied, treat as delete (or you could cancel). We'll cancel here.
    return;
  }
  const t = tasks.find((x) => x.id === id);
  if (t) t.text = newText;
  save();
  render();
}

function clearCompleted() {
  tasks = tasks.filter((x) => !x.completed);
  save();
  render();
}

/* ----- Rendering ----- */
function render() {
  const list = $("#task-list");
  list.innerHTML = "";

  const filtered = tasks.filter((t) => {
    if (filter === "active") return !t.completed;
    if (filter === "completed") return t.completed;
    return true;
  });

  if (filtered.length === 0) {
    const li = document.createElement("li");
    li.className = "task-item";
    li.innerHTML = `<div class="label"><div class="task-text" style="color:var(--muted)">No tasks</div></div>`;
    list.appendChild(li);
  } else {
    for (const t of filtered) {
      const li = document.createElement("li");
      li.className = "task-item";
      li.dataset.id = t.id;

      li.innerHTML = `
        <div class="label">
          <button class="checkbox ${
            t.completed ? "checked" : ""
          }" aria-pressed="${t.completed}" aria-label="${
        t.completed ? "Mark as incomplete" : "Mark as complete"
      }"></button>
          <div style="flex:1">
            <div class="task-text ${t.completed ? "completed" : ""}" data-id="${
        t.id
      }">${escapeHtml(t.text)}</div>
            <small class="meta">${new Date(
              t.createdAt
            ).toLocaleString()}</small>
          </div>
        </div>
        <div class="actions">
          <button class="icon-btn edit-btn" aria-label="Edit task">✏️</button>
          <button class="icon-btn delete-btn" aria-label="Delete task">🗑</button>
        </div>
      `;

      // checkbox toggle
      qs(".checkbox", li).addEventListener("click", () => toggleTask(t.id));

      // delete
      qs(".delete-btn", li).addEventListener("click", () => {
        if (confirm("Delete this task?")) deleteTask(t.id);
      });

      // edit: open inline input
      qs(".edit-btn", li).addEventListener("click", () => startEdit(li, t));

      // allow double-click on text to edit
      qs(".task-text", li).addEventListener("dblclick", () => startEdit(li, t));

      list.appendChild(li);
    }
  }

  updateCount();
  updateFilterButtons();
  makeListItemsFocusable();
}

function updateCount() {
  const countEl = $("#task-count");
  const total = tasks.length;
  const remaining = tasks.filter((t) => !t.completed).length;
  countEl.textContent = `${remaining} active • ${total} total`;
}

function updateFilterButtons() {
  document
    .querySelectorAll(".filter-btn")
    .forEach((btn) => btn.classList.remove("active"));
  if (filter === "all") $("#filter-all").classList.add("active");
  if (filter === "active") $("#filter-active").classList.add("active");
  if (filter === "completed") $("#filter-completed").classList.add("active");
}

function makeListItemsFocusable() {
  document.querySelectorAll(".task-item").forEach((li) => {
    li.tabIndex = 0;
  });
}

/* ----- Edit flow ----- */
function startEdit(li, task) {
  const textWrapper = qs(".task-text", li);
  // create input field
  const input = document.createElement("input");
  input.type = "text";
  input.className = "edit-input";
  input.value = task.text;
  input.setAttribute("aria-label", "Edit task");
  // replace the text element with input
  textWrapper.replaceWith(input);
  input.focus();
  // move cursor to end
  input.setSelectionRange(input.value.length, input.value.length);

  function finish(saveChanges) {
    if (saveChanges) {
      const val = input.value.trim();
      if (val) updateTaskText(task.id, val);
      else {
        // empty -> confirm delete
        if (confirm("Empty task text. Delete this task?")) deleteTask(task.id);
        else render(); // revert
      }
    } else {
      render(); // revert
    }
    cleanup();
  }

  function onKey(e) {
    if (e.key === "Enter") {
      finish(true);
    } else if (e.key === "Escape") {
      finish(false);
    }
  }

  function onBlur() {
    // Save on blur
    finish(true);
  }

  input.addEventListener("keydown", onKey);
  input.addEventListener("blur", onBlur);

  function cleanup() {
    input.removeEventListener("keydown", onKey);
    input.removeEventListener("blur", onBlur);
  }
}

/* ----- Init and events ----- */
function init() {
  load();
  render();

  const form = $("#task-form");
  const input = $("#task-input");

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    addTask(input.value);
    input.value = "";
    input.focus();
  });

  $("#filter-all").addEventListener("click", () => {
    filter = "all";
    render();
  });
  $("#filter-active").addEventListener("click", () => {
    filter = "active";
    render();
  });
  $("#filter-completed").addEventListener("click", () => {
    filter = "completed";
    render();
  });

  $("#clear-completed").addEventListener("click", () => {
    if (confirm("Clear all completed tasks?")) clearCompleted();
  });

  // keyboard: Delete key removes focused list item
  document.addEventListener("keydown", (e) => {
    if (e.key === "Delete") {
      const active = document.activeElement;
      const li = active && active.closest && active.closest(".task-item");
      if (li && li.dataset.id) {
        if (confirm("Delete selected task?")) deleteTask(li.dataset.id);
      }
    }
  });
}

document.addEventListener("DOMContentLoaded", init);
