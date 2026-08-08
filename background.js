/**
 * NudgeMe Service Worker (background.js)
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
  console.log("[NudgeMe] Extension Installed/Updated:", details.reason);
  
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
  console.log("[NudgeMe] Service worker starting up...");
  await syncAlarms();
});

/**
 * Synchronizes chrome.alarms based on stored timers & current profile.
 * Intelligently updates alarms without clearing active countdown progress unless modified.
 */
async function syncAlarms() {
  const data = await chrome.storage.local.get(["timers", "settings", "masterEnabled", "activeProfile"]);
  const masterEnabled = data.masterEnabled !== false;
  const activeProfile = data.activeProfile || "regular";
  const timers = data.timers || [];

  if (!masterEnabled) {
    console.log("[NudgeMe] Master switch disabled. All alarms cleared.");
    await chrome.alarms.clearAll();
    return;
  }

  // Filter timers matching current active profile (or custom timers if profile is 'custom')
  const activeTimers = timers.filter(t => {
    if (!t.enabled) return false;
    if (activeProfile === "custom") {
      return t.profile === "custom";
    }
    return t.profile === activeProfile || t.profile === "all";
  });

  const activeIds = new Set(activeTimers.map(t => t.id));
  const existingAlarms = await chrome.alarms.getAll();
  const existingMap = new Map(existingAlarms.map(a => [a.name, a]));

  // Clear alarms for disabled or removed timers
  for (const alarm of existingAlarms) {
    if (!alarm.name.endsWith("_snooze") && !activeIds.has(alarm.name)) {
      await chrome.alarms.clear(alarm.name);
      console.log(`[NudgeMe] Cleared inactive alarm: ${alarm.name}`);
    }
  }

  // Create or update active timer alarms
  for (const timer of activeTimers) {
    const intervalMinutes = Math.max(1, parseInt(timer.intervalMinutes, 10) || 15);
    const existing = existingMap.get(timer.id);

    // Only create/reset alarm if it doesn't exist or interval changed
    if (!existing || Math.round(existing.periodInMinutes) !== intervalMinutes) {
      chrome.alarms.create(timer.id, {
        delayInMinutes: intervalMinutes,
        periodInMinutes: intervalMinutes
      });
      console.log(`[NudgeMe] Alarm set: '${timer.title}' (${timer.id}) every ${intervalMinutes} min.`);
    } else {
      console.log(`[NudgeMe] Alarm '${timer.title}' already active, preserving remaining time.`);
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
    console.warn("[NudgeMe] Could not check audible tabs:", err);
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
        justification: "Play NudgeMe audio alert chime"
      });
    }
    chrome.runtime.sendMessage({ action: "play_chime" });
  } catch (err) {
    console.warn("[NudgeMe] Could not trigger offscreen audio:", err);
  }
}

/**
 * Injected function that displays native browser confirm alert dialog on active browser tab
 */
function triggerNativeConfirmAlert(timerId, title, message) {
  const promptText = `🌿 NudgeMe: ${title}\n\n${message}\n\n` +
    `----------------------------------------\n` +
    `• Click [ OK ] to dismiss alert.\n` +
    `• Click [ Cancel ] to END this timer.`;
  
  const userClickedOk = window.confirm(promptText);
  if (!userClickedOk) {
    // User clicked Cancel -> End/Disable this timer!
    chrome.runtime.sendMessage({ action: "end_timer", timerId: timerId });
  }
}

/**
 * Trigger Nudge Alert: Plays 2s sound, sets minimal badge, and shows native browser alert box
 */
async function triggerNudgeAlert(title, message, timerId, isSnooze = false) {
  const notificationId = `${timerId}_${Date.now()}`;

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
    title: isSnooze ? `⏰ [Snoozed] ${title}` : `🌿 NudgeMe: ${title}`,
    message: message || "Time for a healthy wellness break!",
    priority: 2,
    requireInteraction: false,
    buttons: [
      { title: "Done ✅" },
      { title: "Snooze 5m ⏰" }
    ]
  }, (createdId) => {
    if (chrome.runtime.lastError) {
      console.error("[NudgeMe] Notification error:", chrome.runtime.lastError.message);
    }
  });

  // 4. Optionally Display In-Tab Browser Alert Dialog if scripting API available
  if (chrome.scripting && typeof triggerNativeConfirmAlert === "function") {
    try {
      const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
      let targetTab = (tabs && tabs.length > 0) ? tabs[0] : null;

      if (!targetTab) {
        const allActive = await chrome.tabs.query({ active: true });
        if (allActive && allActive.length > 0) targetTab = allActive[0];
      }

      if (targetTab && targetTab.id && targetTab.url) {
        const isValidWebPage = targetTab.url.startsWith("http://") || 
                               targetTab.url.startsWith("https://") || 
                               targetTab.url.startsWith("file://");
        
        if (isValidWebPage) {
          await chrome.scripting.executeScript({
            target: { tabId: targetTab.id },
            func: triggerNativeConfirmAlert,
            args: [timerId, title, message]
          });
          console.log("[NudgeMe] Native browser alert triggered on tab:", targetTab.id);
        }
      }
    } catch (err) {
      console.warn("[NudgeMe] Could not trigger native browser alert on active tab:", err);
    }
  }
}

/**
 * Listener for Chrome Alarm Fire Events
 */
chrome.alarms.onAlarm.addListener(async (alarm) => {
  console.log(`[NudgeMe] Alarm fired: ${alarm.name}`);

  const data = await chrome.storage.local.get(["timers", "settings", "masterEnabled"]);
  if (data.masterEnabled === false) return;

  const settings = data.settings || DEFAULT_SETTINGS;

  // 1. Check Working Hours Schedule
  if (!isWithinWorkSchedule(settings.schedule)) {
    console.log("[NudgeMe] Suppressed nudge: Outside working hours.");
    return;
  }

  // 2. Check Smart Idle State
  if (settings.pauseOnIdle) {
    const idleState = await new Promise((resolve) => {
      chrome.idle.queryState(settings.idleThresholdSeconds || 300, resolve);
    });

    if (idleState === "idle" || idleState === "locked") {
      console.log(`[NudgeMe] Suppressed nudge: User is currently '${idleState}'.`);
      return;
    }
  }

  // 3. Check Smart Media/Meeting Suppression
  if (settings.mediaSuppression) {
    const mediaPlaying = await isMediaPlaying();
    if (mediaPlaying) {
      console.log("[NudgeMe] Suppressed nudge: Audio/Media playing in browser tab.");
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
  if (request.action === "sync_alarms") {
    syncAlarms().then(() => sendResponse({ status: "success" }));
    return true;
  }

  // End Timer Action (Disables timer in storage and clears background alarm completely)
  if (request.action === "end_timer") {
    const timerId = request.timerId;
    console.log(`[NudgeMe] Ending/Disabling timer: ${timerId}`);

    chrome.storage.local.get(["timers"], async (data) => {
      let timers = data.timers || [];
      const timer = timers.find(t => t.id === timerId);
      if (timer) {
        timer.enabled = false;
        await chrome.storage.local.set({ timers });
        await chrome.alarms.clear(timerId);
        await syncAlarms();
        console.log(`[NudgeMe] Timer disabled and alarm cleared: ${timer.title}`);
      }
      sendResponse({ status: "disabled" });
    });
    return true;
  }

  if (request.action === "test_nudge") {
    triggerNudgeAlert("Test Nudge Alert", "This is a live test of NudgeMe in-tab alert & 2-second audio chime! 🔔", "test-timer", false);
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
