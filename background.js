/**
 * LoopBreaker Service Worker (background.js)
 * Manages background multi-timers using chrome.alarms, idle state tracking,
 * media tab audio detection, offscreen 2-second audio chimes, and in-tab browser alerts.
 */

// Default Configuration & Profile Presets
const DEFAULT_TIMERS = [
  // Regular Day Profile Timers
  {
    id: "timer-eye-care",
    title: "20-20-20 Eye Care",
    message: "Look at an object 20 feet away for 20 seconds to give your eyes a break! 👀",
    intervalMinutes: 20,
    enabled: true,
    profile: "regular",
    category: "eyecare"
  },
  {
    id: "timer-stretch",
    title: "Move & Stretch",
    message: "Stand up, stretch your arms, and take a quick 2-minute movement break! 🏃‍♂️",
    intervalMinutes: 30,
    enabled: true,
    profile: "regular",
    category: "activity"
  },
  {
    id: "timer-water",
    title: "Drink Water",
    message: "Time for a fresh glass of water! Stay hydrated. 💧",
    intervalMinutes: 45,
    enabled: true,
    profile: "regular",
    category: "hydration"
  },

  // Focus Mode Timers
  {
    id: "timer-focus-posture",
    title: "Posture Check",
    message: "Sit up straight, relax your shoulders, and uncross your legs. 🧘‍♀️",
    intervalMinutes: 60,
    enabled: true,
    profile: "focus",
    category: "posture"
  },
  {
    id: "timer-focus-water",
    title: "Hydration Check",
    message: "Take a sip of water while keeping up your high focus! 💧",
    intervalMinutes: 90,
    enabled: true,
    profile: "focus",
    category: "hydration"
  },

  // Custom Profile Default Timers
  {
    id: "timer-custom-default",
    title: "Quick Wellness Break",
    message: "Take a step back, breathe deeply, and reset for 1 minute! 🌿",
    intervalMinutes: 45,
    enabled: true,
    profile: "custom",
    category: "mindfulness"
  }
];

const DEFAULT_SETTINGS = {
  masterEnabled: true,
  activeProfile: "regular", // "focus" | "regular" | "custom"
  idleThresholdSeconds: 300, // 5 minutes
  pauseOnIdle: false, // Default false for max out-of-the-box reliability
  mediaSuppression: false, // Default false
  schedule: {
    enabled: false, // Default false so nudges work 24/7 until explicitly enabled
    startTime: "09:00",
    endTime: "18:00",
    workDays: [1, 2, 3, 4, 5] // 1=Mon, 2=Tue, 3=Wed, 4=Thu, 5=Fri
  }
};

// Initialize Storage on Extension Install or Startup
chrome.runtime.onInstalled.addListener(async (details) => {
  console.log("[LoopBreaker] Extension Installed/Updated:", details.reason);
  
  const existing = await chrome.storage.local.get(["timers", "settings", "masterEnabled", "activeProfile"]);
  
  if (!existing.timers) {
    await chrome.storage.local.set({ timers: DEFAULT_TIMERS });
  }
  
  // Clean default settings migration
  let settings = existing.settings;
  if (!settings) {
    settings = DEFAULT_SETTINGS;
  } else {
    if (settings.schedule && settings.schedule._userConfigured !== true) {
      settings.schedule.enabled = false;
    }
  }
  await chrome.storage.local.set({ settings });

  if (existing.masterEnabled === undefined) {
    await chrome.storage.local.set({ masterEnabled: true });
  }
  if (!existing.activeProfile) {
    await chrome.storage.local.set({ activeProfile: "regular" });
  }

  // Set default idle detection threshold
  chrome.idle.setDetectionInterval(DEFAULT_SETTINGS.idleThresholdSeconds);

  // Sync alarms immediately
  await syncAlarms();
});

// Re-sync alarms on Chrome startup
chrome.runtime.onStartup.addListener(async () => {
  console.log("[LoopBreaker] Service worker starting up...");
  await syncAlarms();
});

/**
 * Synchronizes chrome.alarms based on stored timers & current profile.
 * Intelligently updates alarms without clearing active countdown progress unless modified.
 */
async function syncAlarms() {
  const data = await chrome.storage.local.get(["timers", "settings", "masterEnabled"]);
  const masterEnabled = data.masterEnabled !== false;
  const timers = data.timers || [];

  if (!masterEnabled) {
    console.log("[LoopBreaker] Master switch disabled. All alarms cleared.");
    await chrome.alarms.clearAll();
    return;
  }

  // All enabled timers across all profiles should run background alarms
  const activeTimers = timers.filter(t => t.enabled !== false);

  const activeIds = new Set(activeTimers.map(t => t.id));
  const existingAlarms = await chrome.alarms.getAll();
  const existingMap = new Map(existingAlarms.map(a => [a.name, a]));

  // Clear alarms for disabled or deleted timers
  for (const alarm of existingAlarms) {
    if (!alarm.name.endsWith("_snooze") && !activeIds.has(alarm.name)) {
      await chrome.alarms.clear(alarm.name);
      console.log(`[LoopBreaker] Cleared inactive alarm: ${alarm.name}`);
    }
  }

  // Create or preserve active timer alarms
  for (const timer of activeTimers) {
    const intervalMinutes = Math.max(1, parseInt(timer.intervalMinutes, 10) || 15);
    const existing = existingMap.get(timer.id);

    // Only create/reset alarm if it doesn't exist or interval changed
    if (!existing || Math.round(existing.periodInMinutes) !== intervalMinutes) {
      chrome.alarms.create(timer.id, {
        delayInMinutes: intervalMinutes,
        periodInMinutes: intervalMinutes
      });
      console.log(`[LoopBreaker] Alarm set: '${timer.title}' (${timer.id}) every ${intervalMinutes} min.`);
    } else {
      console.log(`[LoopBreaker] Alarm '${timer.title}' already active, preserving remaining time.`);
    }
  }
}

/**
 * Checks if current local time is within user-configured work hours and work days.
 */
function isWithinWorkSchedule(schedule) {
  if (!schedule || !schedule.enabled) return true; // Schedule disabled means 24/7 active

  const now = new Date();
  const currentDay = now.getDay(); // 0 = Sun, 1 = Mon, ..., 6 = Sat

  // Check if today is a scheduled work day
  if (!schedule.workDays || !schedule.workDays.includes(currentDay)) {
    return false;
  }

  // Parse start and end hours/minutes
  const [startH, startM] = (schedule.startTime || "09:00").split(":").map(Number);
  const [endH, endM] = (schedule.endTime || "18:00").split(":").map(Number);

  const currentMinutes = now.getHours() * 60 + now.getMinutes();
  const startMinutes = startH * 60 + startM;
  const endMinutes = endH * 60 + endM;

  if (startMinutes <= endMinutes) {
    return currentMinutes >= startMinutes && currentMinutes <= endMinutes;
  } else {
    // Overnight shift (e.g. 22:00 to 06:00)
    return currentMinutes >= startMinutes || currentMinutes <= endMinutes;
  }
}

/**
 * Checks if any tab is currently playing audio (YouTube, Meet, Zoom web, Spotify, etc.)
 */
async function isMediaPlaying() {
  try {
    const audibleTabs = await chrome.tabs.query({ audible: true });
    return audibleTabs && audibleTabs.length > 0;
  } catch (err) {
    console.warn("[LoopBreaker] Could not check audible tabs:", err);
    return false;
  }
}

/**
 * Plays 2-Second Audio Chime using Offscreen Document
 */
async function playAudioChime() {
  try {
    const hasOffscreen = await chrome.offscreen.hasDocument();
    if (!hasOffscreen) {
      await chrome.offscreen.createDocument({
        url: "offscreen.html",
        reasons: ["AUDIO_PLAYBACK"],
        justification: "Play LoopBreaker audio alert chime"
      });
    }
    chrome.runtime.sendMessage({ action: "play_chime" });
  } catch (err) {
    console.warn("[LoopBreaker] Could not trigger offscreen audio:", err);
  }
}

// Active Pending Alert Tracker
let activePendingAlert = null;

/**
 * Injected function that renders a high-visibility, glassmorphic dark-mode alert banner directly on the webpage DOM
 */
function triggerInPageAlertBanner(timerId, title, message) {
  // Remove existing alert container if present
  const existing = document.getElementById("loopbreaker-alert-overlay");
  if (existing) existing.remove();

  // Create overlay container
  const container = document.createElement("div");
  container.id = "loopbreaker-alert-overlay";
  container.style.cssText = `
    position: fixed !important;
    top: 24px !important;
    right: 24px !important;
    z-index: 2147483647 !important;
    width: 380px !important;
    max-width: calc(100vw - 48px) !important;
    background: #0B0F17 !important;
    color: #F3F4F6 !important;
    border: 1.5px solid #10B981 !important;
    border-radius: 14px !important;
    box-shadow: 0 12px 40px rgba(0, 0, 0, 0.65), 0 0 24px rgba(16, 185, 129, 0.3) !important;
    padding: 18px 20px !important;
    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif !important;
    font-size: 14px !important;
    line-height: 1.4 !important;
    box-sizing: border-box !important;
    animation: loopbreakerSlideIn 0.35s cubic-bezier(0.16, 1, 0.3, 1) !important;
  `;

  // Add animation styles if not present
  if (!document.getElementById("loopbreaker-alert-styles")) {
    const styleEl = document.createElement("style");
    styleEl.id = "loopbreaker-alert-styles";
    styleEl.textContent = `
      @keyframes loopbreakerSlideIn {
        from { transform: translateY(-24px) scale(0.95); opacity: 0; }
        to { transform: translateY(0) scale(1); opacity: 1; }
      }
      .lb-btn {
        border: none !important;
        border-radius: 8px !important;
        padding: 8px 14px !important;
        font-size: 12px !important;
        font-weight: 600 !important;
        cursor: pointer !important;
        transition: all 0.2s ease !important;
      }
      .lb-btn-primary {
        background: #10B981 !important;
        color: #FFFFFF !important;
      }
      .lb-btn-primary:hover {
        background: #059669 !important;
      }
      .lb-btn-secondary {
        background: rgba(255, 255, 255, 0.08) !important;
        color: #D1D5DB !important;
        border: 1px solid rgba(255, 255, 255, 0.12) !important;
      }
      .lb-btn-secondary:hover {
        background: rgba(255, 255, 255, 0.15) !important;
        color: #FFFFFF !important;
      }
    `;
    document.head.appendChild(styleEl);
  }

  const safeTitle = String(title).replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const safeMsg = String(message || "").replace(/</g, "&lt;").replace(/>/g, "&gt;");

  container.innerHTML = `
    <div style="display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; margin-bottom: 10px;">
      <div style="display: flex; align-items: center; gap: 8px; font-weight: 700; font-size: 15px; color: #10B981;">
        <span>🌿</span>
        <span>${safeTitle}</span>
      </div>
      <button id="lb-close-btn" style="background: none; border: none; color: #9CA3AF; cursor: pointer; font-size: 18px; line-height: 1; padding: 0;">&times;</button>
    </div>
    <div style="color: #D1D5DB; margin-bottom: 16px; font-size: 13px;">${safeMsg}</div>
    <div style="display: flex; gap: 8px; justify-content: flex-end;">
      <button class="lb-btn lb-btn-secondary" id="lb-disable-btn">Pause Timer 🛑</button>
      <button class="lb-btn lb-btn-primary" id="lb-dismiss-btn">Dismiss ✅</button>
    </div>
  `;

  document.body.appendChild(container);

  const dismissAlert = () => {
    container.remove();
    chrome.runtime.sendMessage({ action: "dismiss_alert" });
  };

  container.querySelector("#lb-close-btn").addEventListener("click", dismissAlert);
  container.querySelector("#lb-dismiss-btn").addEventListener("click", dismissAlert);
  container.querySelector("#lb-disable-btn").addEventListener("click", () => {
    container.remove();
    chrome.runtime.sendMessage({ action: "end_timer", timerId: timerId });
  });
}

/**
 * Trigger Nudge Alert: Plays 2s sound, sets minimal badge, and shows native browser alert box
 */
async function triggerNudgeAlert(title, message, timerId, isSnooze = false) {
  const notificationId = `${timerId}_${Date.now()}`;

  // Store active pending alert so it follows tab switches and page navigations until dismissed
  activePendingAlert = {
    timerId,
    title,
    message,
    timestamp: Date.now()
  };

  // 1. Play 2-Second Audio Chime
  playAudioChime();

  // 2. Set Chrome Extension Toolbar Badge (Minimal Circle Dot)
  chrome.action.setBadgeText({ text: "•" });
  chrome.action.setBadgeBackgroundColor({ color: "#10B981" });

  // Clear badge after 30 seconds
  setTimeout(() => {
    chrome.action.setBadgeText({ text: "" });
  }, 30000);

  // 3. Display Native Desktop Notification
  chrome.notifications.create(notificationId, {
    type: "basic",
    iconUrl: chrome.runtime.getURL("icons/icon128.png"),
    title: isSnooze ? `⏰ [Snoozed] ${title}` : `🌿 LoopBreaker: ${title}`,
    message: message || "Time for a healthy wellness break!",
    priority: 2,
    requireInteraction: false,
    buttons: [
      { title: "Done ✅" },
      { title: "Snooze 5m ⏰" }
    ]
  }, (createdId) => {
    if (chrome.runtime.lastError) {
      console.error("[LoopBreaker] Notification error:", chrome.runtime.lastError.message);
    }
  });

  // 4. Display In-Tab Browser Alert Banner directly inside current working webpage DOM
  try {
    // Query active tab in the user's currently focused working browser window
    const focusedTabs = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
    let workingTab = (focusedTabs && focusedTabs.length > 0) ? focusedTabs[0] : null;

    // If focused window tab is not a webpage (e.g. system tab or popup), find first active webpage tab
    if (!workingTab || !workingTab.url || (!workingTab.url.startsWith("http://") && !workingTab.url.startsWith("https://") && !workingTab.url.startsWith("file://"))) {
      const allActive = await chrome.tabs.query({ active: true });
      workingTab = allActive.find(t => t.url && (t.url.startsWith("http://") || t.url.startsWith("https://") || t.url.startsWith("file://")));
    }

    if (workingTab && workingTab.id) {
      await chrome.scripting.executeScript({
        target: { tabId: workingTab.id },
        func: triggerInPageAlertBanner,
        args: [timerId, title, message]
      });
      console.log("[LoopBreaker] In-page alert banner injected into current working tab:", workingTab.id, workingTab.url);
    } else {
      console.warn("[LoopBreaker] No open working webpage tabs found to inject alert banner.");
    }
  } catch (err) {
    console.warn("[LoopBreaker] Could not inject in-page alert banner:", err);
  }
}

// Tab Activation Listener: Re-inject active pending alert banner when switching tabs
chrome.tabs.onActivated.addListener(async (activeInfo) => {
  if (!activePendingAlert) return;

  // Active alert expires after 2 minutes if not dismissed
  if (Date.now() - activePendingAlert.timestamp < 120000) {
    try {
      const tab = await chrome.tabs.get(activeInfo.tabId);
      if (tab && tab.url && (tab.url.startsWith("http://") || tab.url.startsWith("https://") || tab.url.startsWith("file://"))) {
        await chrome.scripting.executeScript({
          target: { tabId: tab.id },
          func: triggerInPageAlertBanner,
          args: [activePendingAlert.timerId, activePendingAlert.title, activePendingAlert.message]
        });
      }
    } catch (err) {}
  } else {
    activePendingAlert = null;
  }
});

// Tab Navigation Listener: Re-inject active pending alert banner when navigating to a new page
chrome.tabs.onUpdated.addListener(async (tabId, changeInfo, tab) => {
  if (changeInfo.status === "complete" && activePendingAlert) {
    if (Date.now() - activePendingAlert.timestamp < 120000) {
      if (tab && tab.url && (tab.url.startsWith("http://") || tab.url.startsWith("https://") || tab.url.startsWith("file://"))) {
        try {
          await chrome.scripting.executeScript({
            target: { tabId: tab.id },
            func: triggerInPageAlertBanner,
            args: [activePendingAlert.timerId, activePendingAlert.title, activePendingAlert.message]
          });
        } catch (err) {}
      }
    } else {
      activePendingAlert = null;
    }
  }
});

/**
 * Listener for Chrome Alarm Fire Events
 */
chrome.alarms.onAlarm.addListener(async (alarm) => {
  console.log(`[LoopBreaker] Alarm fired: ${alarm.name}`);

  const data = await chrome.storage.local.get(["timers", "settings", "masterEnabled"]);
  if (data.masterEnabled === false) return;

  const settings = data.settings || DEFAULT_SETTINGS;

  // Rule 1: Work Hours Schedule Check
  if (!isWithinWorkSchedule(settings.schedule)) {
    console.log("[LoopBreaker] Work schedule active: current time is outside allowed work hours/days. Skipping nudge.");
    return;
  }

  // Rule 2: Smart Idle Detection Check
  if (settings.pauseOnIdle) {
    const idleState = await new Promise((res) => chrome.idle.queryState(settings.idleThresholdSeconds || 300, res));
    if (idleState !== "active") {
      console.log("[LoopBreaker] User is idle. Pausing nudge alert.");
      return;
    }
  }

  // Rule 3: Media & Meeting Suppression Check
  if (settings.mediaSuppression) {
    const mediaPlaying = await isMediaPlaying();
    if (mediaPlaying) {
      console.log("[LoopBreaker] Media/Meeting active. Suppressing nudge alert.");
      return;
    }
  }

  // Handle Snooze Alarm vs Regular Alarm
  let timerId = alarm.name;
  let isSnooze = false;

  if (timerId.endsWith("_snooze")) {
    timerId = timerId.replace("_snooze", "");
    isSnooze = true;
  }

  const timers = data.timers || [];
  const timer = timers.find((t) => t.id === timerId);

  if (!timer) {
    console.warn(`[NudgeMe] Timer not found for alarm: ${alarm.name}`);
    return;
  }

  triggerNudgeAlert(timer.title, timer.message, timer.id, isSnooze);
});

/**
 * Notification Button Click Listener
 */
chrome.notifications.onButtonClicked.addListener(async (notificationId, buttonIndex) => {
  console.log(`[NudgeMe] Notification ${notificationId} button clicked: ${buttonIndex}`);
  chrome.action.setBadgeText({ text: "" });

  const parts = notificationId.split("_");
  parts.pop();
  const timerId = parts.join("_");

  // Button 0: Done ✅
  if (buttonIndex === 0) {
    chrome.notifications.clear(notificationId);
    console.log("[NudgeMe] Nudge acknowledged as done.");
  }
  // Button 1: Snooze 5m ⏰
  else if (buttonIndex === 1) {
    chrome.notifications.clear(notificationId);
    const snoozeAlarmId = `${timerId}_snooze`;
    chrome.alarms.create(snoozeAlarmId, { delayInMinutes: 5 });
    console.log(`[NudgeMe] Snoozed '${timerId}' for 5 minutes.`);
  }
});

/**
 * Idle State Listener
 */
chrome.idle.onStateChanged.addListener((newState) => {
  console.log(`[NudgeMe] Idle state changed to: ${newState}`);
  if (newState === "active") {
    syncAlarms();
  }
});

/**
 * Storage changes listener
 */
chrome.storage.onChanged.addListener((changes, areaName) => {
  if (areaName === "local") {
    if (changes.timers || changes.settings || changes.masterEnabled || changes.activeProfile) {
      console.log("[NudgeMe] Storage change detected. Re-synchronizing alarms...");
      syncAlarms();
    }
  }
});

/**
 * Message Listener for Popup UI interactions, End Timer actions & Status Requests
 */
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (!request || typeof request !== "object" || typeof request.action !== "string") {
    return false;
  }

  if (request.action === "dismiss_alert") {
    activePendingAlert = null;
    sendResponse({ status: "dismissed" });
    return true;
  }

  if (request.action === "sync_alarms") {
    syncAlarms().then(() => sendResponse({ status: "success" }));
    return true;
  }

  // End Timer Action (Disables timer in storage and clears background alarm completely)
  if (request.action === "end_timer") {
    const timerId = request.timerId;
    if (typeof timerId !== "string" || !timerId) {
      sendResponse({ status: "invalid_id" });
      return false;
    }

    console.log(`[LoopBreaker] Ending/Disabling timer: ${timerId}`);

    chrome.storage.local.get(["timers"], async (data) => {
      let timers = data.timers || [];
      const timer = timers.find(t => t.id === timerId);
      if (timer) {
        timer.enabled = false;
        await chrome.storage.local.set({ timers });
        await chrome.alarms.clear(timerId);
        await syncAlarms();
        console.log(`[LoopBreaker] Timer disabled and alarm cleared: ${timer.title}`);
      }
      sendResponse({ status: "disabled" });
    });
    return true;
  }

  if (request.action === "test_nudge") {
    triggerNudgeAlert("Test Nudge Alert", "This is a live test of LoopBreaker in-tab alert & 2-second audio chime! 🔔", "test-timer", false);
    sendResponse({ status: "success" });
    return true;
  }

  if (request.action === "get_status") {
    chrome.storage.local.get(["masterEnabled", "activeProfile", "settings"], async (data) => {
      const isMedia = await isMediaPlaying();
      const idleState = await new Promise((res) => chrome.idle.queryState(300, res));
      const inWorkHours = isWithinWorkSchedule(data.settings?.schedule);
      sendResponse({
        masterEnabled: data.masterEnabled !== false,
        activeProfile: data.activeProfile || "regular",
        isMediaPlaying: isMedia,
        idleState: idleState,
        isWithinWorkHours: inWorkHours
      });
    });
    return true;
  }
});
