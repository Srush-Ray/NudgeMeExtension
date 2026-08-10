# 🌿 LoopBreaker — Smart Wellness Multi-Timer for Chrome

> A modular, health-focused multi-timer Chrome Extension built on **Manifest V3**. Stay hydrated, protect your eyes, and maintain posture with context-aware smart automation.

![Manifest V3](https://img.shields.io/badge/Manifest-V3-10B981?style=for-the-badge&logo=googlechrome&logoColor=white)
![Vanilla JS](https://img.shields.io/badge/JavaScript-Vanilla%20ES6+-F7DF1E?style=for-the-badge&logo=javascript&logoColor=black)
![License](https://img.shields.io/badge/License-MIT-blue?style=for-the-badge)

---

## ✨ Key Features

- 💧 **Multi-Timer Wellness Dashboard**: Set custom concurrent reminders for Hydration, Eye Care (20-20-20 rule), Movement/Stretching, Posture Checks, and Mindfulness.
- ⚡ **Preset Wellness Profiles**: Switch seamlessly between **Regular Day**, **Focus Mode** (longer intervals for deep work), and **Custom** profile timers.
- 💤 **Smart Idle Detection (`chrome.idle`)**: Automatically pauses timer nudges when you're away from your keyboard so alerts don't pile up while you're away.
- 🔇 **Media & Meeting Suppression**: Automatically detects active Google Meet, Zoom web calls, YouTube, or audio playback to prevent awkward interruptions.
- 📅 **Work Hours Scheduler**: Configure active working hours (e.g. 9:00 AM – 6:00 PM) and workdays (Mon–Fri) so nudges run only during your work schedule.
- 🔔 **Native Browser Alert + 2-Second Audio Chime**: Displays native browser prompts on active tabs with **[ OK ]** and **[ End Timer ]** choices alongside a 2-second synthesized Web Audio chime.
- 🎨 **Artisan Matte Dark UI**: Raycast & Linear-inspired UI design (`Plus Jakarta Sans`), segmented profile sliders, smooth iOS-style switches, and minimal toolbar dot badges.

---

## 🛠️ Architecture & Technical Workflow

NudgeMe is engineered for high reliability and low memory usage using Chrome Extension Manifest V3 standard APIs.

```
                  ┌────────────────────────┐
                  │   chrome.storage.local │
                  └───────────┬────────────┘
                              │ (Timers & Settings)
                              ▼
                   ┌──────────────────────┐
                   │  chrome.alarms API   │
                   └──────────┬───────────┘
                              │ Alarm Fire Event
                              ▼
               ┌──────────────────────────────┐
               │   background.js (MV3 SW)     │
               └──────────────┬───────────────┘
                              │
          ┌───────────────────┼───────────────────┐
          ▼                   ▼                   ▼
┌──────────────────┐  ┌───────────────┐  ┌────────────────┐
│ chrome.offscreen │  │ chrome.idle   │  │ chrome.tabs    │
│ 2s Audio Chime   │  │ Away Check    │  │ Media Check    │
└──────────────────┘  └───────────────┘  └────────────────┘
                              │ All Rules Pass
                              ▼
               ┌──────────────────────────────┐
               │ chrome.scripting.executeScript│
               │ Native Browser Alert Prompt  │
               └──────────────────────────────┘
```

---

## 📁 Repository File Structure

```text
nudge/
├── manifest.json       # Manifest V3 specification & permissions
├── background.js       # Service worker handling alarms, idle, media & alerts
├── popup.html          # Extension dashboard markup
├── popup.js            # Client-side timer CRUD & settings logic
├── styles.css          # Artisan matte dark design system
├── offscreen.html      # MV3 Audio service page
├── offscreen.js        # Web Audio API 2-second chime synthesizer
├── icons/              # Extension icons (16px, 48px, 128px)
├── STORE_LISTING.md    # Ready-to-use Chrome Web Store copy
└── README.md           # Documentation
```

---

## 🚀 Getting Started / Installation

1. **Clone the Repository**:
   ```bash
   git clone https://github.com/Srush-Ray/NudgeMeExtension.git
   ```

2. **Load into Google Chrome**:
   - Open Chrome and navigate to `chrome://extensions/`.
   - Enable **Developer mode** using the toggle switch in the upper-right corner.
   - Click **Load unpacked**.
   - Select the `nudge` project folder.

3. **Start Using NudgeMe**:
   - Click the NudgeMe icon in your Chrome toolbar.
   - Click **⚡ Test Alert** to test the 2-second chime and native prompt.

4. **Developer Setup (Git Hooks & Packaging)**:
   - **Install Git Pre-Push Hook** (blocks direct pushes to `main`):
     ```bash
     chmod +x .githooks/pre-push && cp .githooks/pre-push .git/hooks/pre-push
     ```
   - **Build Store Package**:
     ```bash
     ./scripts/package-extension.sh
     ```

---

## 📄 License

Distributed under the MIT License. See [LICENSE](LICENSE) for more information.

