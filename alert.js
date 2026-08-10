/**
 * LoopBreaker Standalone Alert Window Logic (alert.js)
 * Displays on-screen popup alert with OK (close) and End Timer (stop timer) actions.
 */

document.addEventListener("DOMContentLoaded", async () => {
  const alertEmoji = document.getElementById("alertEmoji");
  const alertTitle = document.getElementById("alertTitle");
  const alertMessage = document.getElementById("alertMessage");
  const btnOkAlert = document.getElementById("btnOkAlert");
  const btnStopTimer = document.getElementById("btnStopTimer");

  const CATEGORY_EMOJIS = {
    hydration: "💧",
    activity: "🏃‍♂️",
    eyecare: "👀",
    posture: "🧘‍♀️",
    mindfulness: "☮️",
    other: "🔔"
  };

  // Parse URL Parameters
  const params = new URLSearchParams(window.location.search);
  const timerId = params.get("id") || "";
  const paramTitle = params.get("title") || "Wellness Break";
  const paramMessage = params.get("message") || "Time for a healthy wellness break!";

  // Set default values from URL parameters
  alertTitle.textContent = paramTitle;
  alertMessage.textContent = paramMessage;

  // Query storage for full timer category info if available
  if (timerId && timerId !== "test-timer") {
    const data = await chrome.storage.local.get(["timers"]);
    const timers = data.timers || [];
    const timer = timers.find(t => t.id === timerId);
    if (timer && timer.category) {
      alertEmoji.textContent = CATEGORY_EMOJIS[timer.category] || "🌿";
    }
  }

  // Button 1: OK ✅ -> Simply close popup window
  btnOkAlert.addEventListener("click", () => {
    window.close();
  });

  // Button 2: End Timer 🛑 -> Disable timer in storage, clear alarm, and close popup window
  btnStopTimer.addEventListener("click", async () => {
    if (timerId && timerId !== "test-timer") {
      const data = await chrome.storage.local.get(["timers"]);
      let timers = data.timers || [];
      
      const timer = timers.find(t => t.id === timerId);
      if (timer) {
        timer.enabled = false;
        await chrome.storage.local.set({ timers });
        console.log(`[LoopBreaker Alert] Disabled timer: ${timer.title}`);
        
        // Notify background service worker to update alarms
        chrome.runtime.sendMessage({ action: "sync_alarms" });
      }
    }
    window.close();
  });
});
