# 🛒 Chrome Web Store Listing Package — NudgeMe

Use this document to quickly fill out your store listing details when publishing **NudgeMe** on the Chrome Web Store Developer Dashboard.

---

## 📌 Basic Information

### Extension Title
`NudgeMe — Smart Wellness & Hydration Multi-Timer`

### Short Description (Max 132 Characters)
`Modular health multi-timer for hydration, eye care & posture with smart idle detection, media meeting suppression, and work schedules.`

---

## 📝 Detailed Description (For Chrome Web Store Page)

```text
🌿 NudgeMe: Your Intelligent Desktop Wellness Companion

Say goodbye to multiple separate reminder extensions. NudgeMe is a modular, health-focused multi-timer Chrome extension that helps you stay hydrated, protect your eyes, and maintain good posture throughout your workday—without interrupting your flow.

Unlike basic alarm apps that blindly pop up during video calls or while you're away from your desk, NudgeMe features context-aware smart automation. It knows when you're in a meeting, playing media, or stepped away, ensuring your reminders arrive at the perfect moment.

---

✨ KEY FEATURES

💧 Custom Multi-Timers
Set concurrent reminders for Hydration, Eye Care (20-20-20 rule), Movement/Stretching, Posture Checks, and Mindfulness. Create, edit, and disable timers with custom repeat intervals and personalized alert messages.

⚡ Preset Wellness Profiles
Switch instantly between 3 profile modes:
- Regular Day: Balanced intervals for daily work routines.
- Focus Mode: Longer intervals tailored for deep work sessions.
- Custom: Tailor your own personalized nudge schedule.

💤 Smart Idle Detection
NudgeMe monitors your input activity. If you step away from your keyboard (configurable 1–15 min threshold), active timers pause automatically so notifications don't stack up while you're away.

🔇 Media & Meeting Suppression
Never get interrupted mid-presentation again! NudgeMe automatically detects active Google Meet, Zoom web calls, YouTube videos, or audio playback and defers nudges until your session finishes.

📅 Work Hours Scheduler
Set your active working hours (e.g. 9:00 AM – 6:00 PM) and select your active workdays (Mon–Fri). NudgeMe runs automatically during your workday and stays quiet off-clock.

🔔 In-Tab Browser Alerts + 2-Second Audio Chime
When a nudge triggers, NudgeMe plays a soothing 2-second Web Audio chime and displays an on-screen native prompt directly on your active tab with quick [ OK ] and [ End Timer ] choices.

🎨 Artisan Matte Dark Design
Designed with a sleek obsidian dark theme, Raycast/Linear-style typography, custom toggle switches, and a minimal green dot toolbar badge.

---

🔒 PRIVACY FIRST
NudgeMe operates 100% locally on your computer using Chrome's local storage. Zero data tracking, zero analytics collection, and zero external server calls. Your schedules and timers stay private on your device.

Start building healthier work habits today with NudgeMe! 🌿
```

---

## 🏷️ Category & Search Keywords

- **Category**: `Productivity` (Secondary: `Lifestyle`)
- **Language**: `English (United States)`
- **Search Keywords / Tags**:
  - `hydration reminder`
  - `water tracker`
  - `eye care 20-20-20`
  - `posture check`
  - `break timer`
  - `wellness timer`
  - `stretch reminder`

---

## 🔒 Privacy & Permissions Justification (For Store Review)

| Permission | Justification for Google Reviewer |
| :--- | :--- |
| `alarms` | Used to schedule background timer checks efficiently without keeping persistent memory active. |
| `notifications` | Used to display native desktop alerts when wellness nudges trigger. |
| `storage` | Used to store user timers, work schedule preferences, and active profiles locally on device. |
| `idle` | Used to detect when the user is away from keyboard so alarms pause automatically. |
| `tabs` | Used to query audible tabs (`audible: true`) for meeting/media suppression. |
| `offscreen` | Used to play Web Audio chime sound via Manifest V3 offscreen API. |
| `scripting` | Used to display in-tab native alert prompts on active browser tabs. |

---

## 🎨 Recommended Screenshot Checklist

1. **Screenshot 1 (Main Dashboard)**: Popup UI showing active Nudge cards and master toggle switch.
2. **Screenshot 2 (Profiles & Timers)**: Switching between Regular Day, Focus Mode, and Custom profiles.
3. **Screenshot 3 (Work Schedule)**: Schedule tab showing work hours picker and workday selector.
4. **Screenshot 4 (Smart Rules)**: Smart Triggers tab displaying Idle Detection and Media Suppression settings.
5. **Screenshot 5 (In-Tab Alert)**: Demonstration of the native browser prompt and 2-second audio chime.
