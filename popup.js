/**
 * LoopBreaker Popup Dashboard Logic (popup.js)
 * Manages timer UI, profile presets, work schedule, smart rules, and CRUD operations for timers.
 */

document.addEventListener("DOMContentLoaded", async () => {
  // UI Elements
  const masterToggle = document.getElementById("masterToggle");
  const statusBar = document.getElementById("statusBar");
  const statusText = document.getElementById("statusText");

  const profilePills = document.querySelectorAll(".profile-pill");
  const navTabs = document.querySelectorAll(".nav-tab");
  const tabContents = document.querySelectorAll(".tab-content");

  const timerList = document.getElementById("timerList");
  const btnOpenAddModal = document.getElementById("btnOpenAddModal");

  // Modal elements
  const timerModal = document.getElementById("timerModal");
  const modalTitle = document.getElementById("modalTitle");
  const timerForm = document.getElementById("timerForm");
  const timerIdInput = document.getElementById("timerId");
  const timerTitleInput = document.getElementById("timerTitle");
  const timerCategoryInput = document.getElementById("timerCategory");
  const timerIntervalInput = document.getElementById("timerInterval");
  const timerMessageInput = document.getElementById("timerMessage");
  const btnCloseModal = document.getElementById("btnCloseModal");
  const btnCancelModal = document.getElementById("btnCancelModal");

  // Schedule elements
  const schedEnabled = document.getElementById("schedEnabled");
  const schedStartTime = document.getElementById("schedStartTime");
  const schedEndTime = document.getElementById("schedEndTime");
  const dayPills = document.querySelectorAll(".day-pill");
  const btnSaveSchedule = document.getElementById("btnSaveSchedule");

  // Smart Rules elements
  const triggerIdlePause = document.getElementById("triggerIdlePause");
  const triggerIdleThreshold = document.getElementById("triggerIdleThreshold");
  const triggerMediaSuppression = document.getElementById("triggerMediaSuppression");

  const toast = document.getElementById("toast");

  // Category Icons Map
  const CATEGORY_EMOJIS = {
    hydration: "💧",
    activity: "🏃",
    eyecare: "👀",
    posture: "🧘",
    mindfulness: "☮️",
    other: "🔔"
  };

  // Global State in Popup Memory
  let currentProfile = "regular";
  let timersData = [];
  let settingsData = {};

  // Register event listeners immediately
  setupEventListeners();

  // Load state from local storage asynchronously
  loadState().catch(err => console.error("Error loading state:", err));

  async function loadState() {
    const data = await chrome.storage.local.get(["timers", "settings", "masterEnabled", "activeProfile"]);

    // Set Master Toggle
    masterToggle.checked = data.masterEnabled !== false;

    // Set Active Profile
    currentProfile = data.activeProfile || "regular";
    updateProfilePillsUI(currentProfile);

    // Set Timers and Settings
    timersData = data.timers || [];
    settingsData = data.settings || {};

    // Render Timers List and sync alarms
    renderTimers();
    chrome.runtime.sendMessage({ action: "sync_alarms" }, () => {
      calculateTimeLeft();
    });

    // Populate Schedule Form
    if (settingsData.schedule) {
      schedEnabled.checked = settingsData.schedule.enabled !== false;
      schedStartTime.value = settingsData.schedule.startTime || "09:00";
      schedEndTime.value = settingsData.schedule.endTime || "18:00";

      const workDays = settingsData.schedule.workDays || [1, 2, 3, 4, 5];
      dayPills.forEach(pill => {
        const day = parseInt(pill.getAttribute("data-day"), 10);
        if (workDays.includes(day)) {
          pill.classList.add("selected");
        } else {
          pill.classList.remove("selected");
        }
      });
    }

    // Populate Smart Rules Form
    triggerIdlePause.checked = settingsData.pauseOnIdle !== false;
    triggerIdleThreshold.value = (settingsData.idleThresholdSeconds || 300).toString();
    triggerMediaSuppression.checked = settingsData.mediaSuppression !== false;

    // Fetch live status from background service worker
    updateLiveStatus();
  }

  function updateLiveStatus() {
    chrome.runtime.sendMessage({ action: "get_status" }, (res) => {
      if (chrome.runtime.lastError || !res) {
        statusText.textContent = "System Ready";
        return;
      }

      if (!res.masterEnabled) {
        setStatus("red", "Master Switch Disabled");
      } else if (!res.isWithinWorkHours) {
        setStatus("yellow", "Outside Scheduled Work Hours");
      } else if (res.idleState === "idle") {
        setStatus("yellow", "Paused (User Idle Away)");
      } else if (res.isMediaPlaying) {
        setStatus("yellow", "Paused (Audio/Meeting Active)");
      } else {
        setStatus("green", `Active Mode (${capitalize(res.activeProfile)})`);
      }
    });
  }

  function setStatus(color, text) {
    const dot = statusBar.querySelector(".status-dot");
    dot.className = `status-dot ${color}`;
    statusText.textContent = text;
  }

  function capitalize(str) {
    return str.charAt(0).toUpperCase() + str.slice(1);
  }

  function setupEventListeners() {
    // Navigation Tabs Handler
    navTabs.forEach(tab => {
      tab.addEventListener("click", () => {
        const targetId = tab.getAttribute("data-tab");

        navTabs.forEach(t => t.classList.remove("active"));
        tabContents.forEach(c => c.classList.remove("active"));

        tab.classList.add("active");
        const targetSection = document.getElementById(targetId);
        if (targetSection) {
          targetSection.classList.add("active");
        }
        if (targetId === "tabTimers") {
          calculateTimeLeft();
        }
      });
    });

    // Profile Preset Switcher
    profilePills.forEach(pill => {
      pill.addEventListener("click", async () => {
        const selectedProfile = pill.getAttribute("data-profile");
        currentProfile = selectedProfile;
        updateProfilePillsUI(currentProfile);

        await chrome.storage.local.set({ activeProfile: currentProfile });
        chrome.runtime.sendMessage({ action: "sync_alarms" }, () => {
          renderTimers();
        });
        showToast(`Switched to ${capitalize(currentProfile)} Profile`);
        updateLiveStatus();
      });
    });

    // Master Switch Handler
    masterToggle.addEventListener("change", async () => {
      const isEnabled = masterToggle.checked;
      if (!isEnabled) {
        // Disabling master switch disables all timers
        timersData.forEach(t => {
          t.enabled = false;
        });
        await chrome.storage.local.set({ masterEnabled: false, timers: timersData });
      } else {
        await chrome.storage.local.set({ masterEnabled: true });
      }

      chrome.runtime.sendMessage({ action: "sync_alarms" }, () => {
        renderTimers();
      });
      showToast(isEnabled ? "Master Switch Enabled ✅" : "Master Switch & All Timers Paused 🛑");
      updateLiveStatus();
    });
  }

  function updateProfilePillsUI(activeProfileName) {
    profilePills.forEach(pill => {
      if (pill.getAttribute("data-profile") === activeProfileName) {
        pill.classList.add("active");
      } else {
        pill.classList.remove("active");
      }
    });
  }

  // --------------------------------------------------------------------------
  // Render Timers List & Actions (CRUD)
  // --------------------------------------------------------------------------
  function renderTimers() {
    timerList.innerHTML = "";

    // Filter timers by current active profile
    const visibleTimers = timersData.filter(t => {
      if (currentProfile === "custom") return t.profile === "custom";
      return t.profile === currentProfile || t.profile === "all";
    });

    if (visibleTimers.length === 0) {
      timerList.innerHTML = `
        <div class="card" style="text-align: center; color: var(--text-muted); padding: 24px;">
          <div style="font-size: 24px; margin-bottom: 6px;">🔔</div>
          <div>No nudges created for this profile yet.</div>
          <button class="btn btn-primary btn-sm" id="btnEmptyAdd" style="margin-top: 10px;">+ Add Custom Nudge</button>
        </div>
      `;
      document.getElementById("btnEmptyAdd")?.addEventListener("click", openAddModal);
      return;
    }

    visibleTimers.forEach(timer => {
      const emoji = CATEGORY_EMOJIS[timer.category] || "🔔";

      const card = document.createElement("div");
      card.className = `timer-card ${!timer.enabled ? "disabled" : ""}`;

      card.innerHTML = `
        <div class="timer-card-header">
          <div class="timer-info">
            <div class="category-icon">${emoji}</div>
            <div class="timer-details">
              <div class="title"></div>
              <div class="meta">
                <span>Every ${parseInt(timer.intervalMinutes, 10) || 15} mins</span>
                <span class="badge">${timer.enabled ? "Active" : "Paused"}</span>
              </div>
              <div class="countdown-badge" id="countdown-${timer.id}" style="display:none;"></div>
            </div>
          </div>
          <label class="switch">
            <input type="checkbox" class="timer-toggle" data-id="${timer.id}" ${timer.enabled ? "checked" : ""}>
            <span class="slider round"></span>
          </label>
        </div>
        <div class="timer-actions">
          <div class="timer-msg"></div>
          <div class="action-btns">
            <button class="btn-icon edit" data-id="${timer.id}" title="Edit Nudge">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 20h9"></path><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"></path></svg>
            </button>
            <button class="btn-icon delete" data-id="${timer.id}" title="Delete Nudge">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>
            </button>
          </div>
        </div>
      `;

      // Set user text safely via textContent to guarantee XSS immunity
      card.querySelector(".title").textContent = timer.title || "Nudge";
      card.querySelector(".timer-msg").textContent = timer.message || "";

      // Attach card event listeners
      const toggle = card.querySelector(".timer-toggle");
      toggle.addEventListener("change", () => toggleTimerEnabled(timer.id, toggle.checked));

      const editBtn = card.querySelector(".btn-icon.edit");
      editBtn.addEventListener("click", () => openEditModal(timer.id));

      const deleteBtn = card.querySelector(".btn-icon.delete");
      deleteBtn.addEventListener("click", () => deleteTimer(timer.id));

      timerList.appendChild(card);
    });

    calculateTimeLeft();
  }

  // Calculate Time Left Snapshot (Runs once when opening the extension)
  async function calculateTimeLeft() {
    try {
      const alarms = await chrome.alarms.getAll();
      const alarmMap = {};
      alarms.forEach(a => {
        alarmMap[a.name] = a.scheduledTime;
      });

      timersData.forEach(timer => {
        const el = document.getElementById(`countdown-${timer.id}`);
        if (!el) return;

        if (!timer.enabled) {
          el.textContent = "";
          el.style.display = "none";
          return;
        }

        const scheduledTime = alarmMap[timer.id];
        if (!scheduledTime) {
          el.textContent = "";
          el.style.display = "none";
          return;
        }

        const remainingMs = scheduledTime - Date.now();
        if (remainingMs > 0) {
          const totalSeconds = Math.floor(remainingMs / 1000);
          const mins = Math.floor(totalSeconds / 60);
          const secs = totalSeconds % 60;
          let text = "";
          if (mins > 0) {
            text = `⏳ ~${mins}m ${secs}s left`;
          } else {
            text = `⏳ ~${secs}s left`;
          }
          el.textContent = text;
          el.classList.remove("due");
          el.style.display = "inline-flex";
        } else {
          el.textContent = "⏳ Due soon";
          el.classList.add("due");
          el.style.display = "inline-flex";
        }
      });
    } catch (err) {
      console.warn("Error calculating time left:", err);
    }
  }

  // Toggle Timer Enabled State
  async function toggleTimerEnabled(id, isEnabled) {
    const timer = timersData.find(t => t.id === id);
    if (timer) {
      timer.enabled = isEnabled;

      // Enabling any single timer automatically turns ON the Master Switch if it was off
      if (isEnabled && !masterToggle.checked) {
        masterToggle.checked = true;
        await chrome.storage.local.set({ masterEnabled: true, timers: timersData });
      } else {
        await chrome.storage.local.set({ timers: timersData });
      }

      chrome.runtime.sendMessage({ action: "sync_alarms" }, () => {
        renderTimers();
      });
      showToast(isEnabled ? `Enabled '${timer.title}'` : `Paused '${timer.title}'`);
      updateLiveStatus();
    }
  }

  // Delete Timer Handler
  async function deleteTimer(id) {
    const timer = timersData.find(t => t.id === id);
    if (!timer) return;

    if (confirm(`Are you sure you want to delete "${timer.title}"?`)) {
      timersData = timersData.filter(t => t.id !== id);
      await chrome.storage.local.set({ timers: timersData });
      chrome.runtime.sendMessage({ action: "sync_alarms" });
      renderTimers();
      showToast(`Deleted '${timer.title}'`);
    }
  }

  // Test Alert Button Handler
  const btnTestNudge = document.getElementById("btnTestNudge");
  btnTestNudge?.addEventListener("click", () => {
    chrome.runtime.sendMessage({ action: "test_nudge" });
    showToast("Test alert triggered! 🔔");
  });

  // --------------------------------------------------------------------------
  // Add / Edit Modal Controls
  // --------------------------------------------------------------------------
  btnOpenAddModal.addEventListener("click", openAddModal);
  btnCloseModal.addEventListener("click", closeModal);
  btnCancelModal.addEventListener("click", closeModal);

  function openAddModal() {
    modalTitle.textContent = "Create New Nudge";
    timerIdInput.value = "";
    timerTitleInput.value = "";
    timerCategoryInput.value = "hydration";
    timerIntervalInput.value = "30";
    timerMessageInput.value = "";
    timerModal.classList.add("active");
  }

  function openEditModal(id) {
    const timer = timersData.find(t => t.id === id);
    if (!timer) return;

    modalTitle.textContent = "Edit Nudge";
    timerIdInput.value = timer.id;
    timerTitleInput.value = timer.title;
    timerCategoryInput.value = timer.category || "other";
    timerIntervalInput.value = timer.intervalMinutes;
    timerMessageInput.value = timer.message || "";
    timerModal.classList.add("active");
  }

  function closeModal() {
    timerModal.classList.remove("active");
  }

  // Save Nudge Form Submit Handler
  timerForm.addEventListener("submit", async (e) => {
    e.preventDefault();

    const id = timerIdInput.value;
    const title = timerTitleInput.value.trim();
    const category = timerCategoryInput.value;
    const intervalMinutes = parseInt(timerIntervalInput.value, 10) || 30;
    const message = timerMessageInput.value.trim();

    if (!title || intervalMinutes < 1) {
      alert("Please provide a valid title and interval.");
      return;
    }

    if (id) {
      // Update Existing Timer
      const timer = timersData.find(t => t.id === id);
      if (timer) {
        timer.title = title;
        timer.category = category;
        timer.intervalMinutes = intervalMinutes;
        timer.message = message;
        // Clear existing alarm to restart countdown from now
        await chrome.alarms.clear(id);
      }
    } else {
      // Create New Timer
      const newTimer = {
        id: `timer-custom-${Date.now()}`,
        title,
        message: message || "Time for a healthy wellness nudge!",
        intervalMinutes,
        enabled: true,
        profile: currentProfile,
        category
      };
      timersData.push(newTimer);
    }

    await chrome.storage.local.set({ timers: timersData });
    closeModal();
    renderTimers();
    showToast(id ? "Nudge updated!" : "New nudge created!");
  });

  // --------------------------------------------------------------------------
  // Schedule Form Handler
  // --------------------------------------------------------------------------
  dayPills.forEach(pill => {
    pill.addEventListener("click", () => {
      pill.classList.toggle("selected");
    });
  });

  btnSaveSchedule.addEventListener("click", async () => {
    const selectedDays = [];
    dayPills.forEach(pill => {
      if (pill.classList.contains("selected")) {
        selectedDays.push(parseInt(pill.getAttribute("data-day"), 10));
      }
    });

    const newSchedule = {
      enabled: schedEnabled.checked,
      startTime: schedStartTime.value,
      endTime: schedEndTime.value,
      workDays: selectedDays
    };

    settingsData.schedule = newSchedule;
    await chrome.storage.local.set({ settings: settingsData });
    showToast("Work Schedule saved!");
    updateLiveStatus();
  });

  // --------------------------------------------------------------------------
  // Smart Rules Form Handler
  // --------------------------------------------------------------------------
  triggerIdlePause.addEventListener("change", saveSmartRules);
  triggerIdleThreshold.addEventListener("change", saveSmartRules);
  triggerMediaSuppression.addEventListener("change", saveSmartRules);

  async function saveSmartRules() {
    settingsData.pauseOnIdle = triggerIdlePause.checked;
    settingsData.idleThresholdSeconds = parseInt(triggerIdleThreshold.value, 10);
    settingsData.mediaSuppression = triggerMediaSuppression.checked;

    await chrome.storage.local.set({ settings: settingsData });

    // Update idle threshold in background
    chrome.idle.setDetectionInterval(settingsData.idleThresholdSeconds);

    showToast("Smart Rules updated!");
    updateLiveStatus();
  }

  // Helper Utilities
  function showToast(msg) {
    toast.textContent = msg;
    toast.classList.add("show");
    setTimeout(() => {
      toast.classList.remove("show");
    }, 2200);
  }

  function escapeHtml(str) {
    return str
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  }
});
