# 🛒 Chrome Web Store Listing Package — NudgeMe

Use this document to quickly copy and paste all required store fields, justifications, and policies into the Chrome Web Store Developer Dashboard.

---

## 📌 1. Single Purpose Description
> **Field location:** Privacy practices tab -> Single Purpose section

```text
NudgeMe provides a context-aware health and wellness multi-timer to help users schedule hydration, eye care (20-20-20 rule), posture checks, and movement breaks during their workday with smart idle detection and media suppression.
```

---

## 🔒 2. Permission Justifications (Copy & Paste for each permission)
> **Field location:** Privacy practices tab -> Permissions Justification section

### `alarms`
```text
Used to schedule periodic background timer alarms (such as 20-minute eye care or 45-minute hydration reminders) without keeping persistent background service worker memory active.
```

### `host_permissions` (`http://*/*`, `https://*/*`)
```text
Used solely to inject native in-tab browser confirmation alerts on the active tab when a scheduled wellness nudge fires, ensuring users notice their break reminders regardless of which web page they are viewing.
```

### `idle`
```text
Used to detect keyboard/mouse inactivity so scheduled wellness timer nudges automatically pause when the user is away from their computer, preventing notifications from piling up during breaks or stepping away.
```

### `notifications`
```text
Used to display native desktop alert notifications with interactive 'Done' and 'Snooze' buttons when a wellness break reminder triggers.
```

### `offscreen`
```text
Used in Manifest V3 to play a gentle 2-second Web Audio chime sound when a wellness nudge fires, alerting the user audibly without requiring DOM audio in the background worker.
```

### `scripting`
```text
Used to execute in-tab alert prompts (`window.confirm`) on the user's current active browser tab when a wellness nudge fires.
```

### `storage`
```text
Used to save user preferences, custom timer intervals, active profile presets (Regular, Focus, Custom), and work schedule configurations locally on the device (`chrome.storage.local`).
```

### `host_permissions` / `tabs`
```text
Used to query if any browser tab is currently playing audio (`audible: true`) in order to suppress wellness nudges during active video meetings (Google Meet, Zoom) or media playback.
```

---

## 💻 3. Remote Code Justification
> **Field location:** Privacy practices tab -> Remote Code section

Select option: **"No, I am not using remote code."**

*(If a text box is present, copy-paste:)*
```text
NudgeMe does NOT use any remote code. All code (HTML, CSS, JavaScript) is 100% packaged locally within the extension archive.
```

---

## 🛡️ 4. Data Usage Certification
> **Field location:** Privacy practices tab -> Data Usage section

- Select **"No, I do not collect or store user data."**
- Check the certification box: **"I certify that my data usage complies with the Developer Program Policies."**

---

## ✉️ 5. Publisher Contact Email Verification
> **Field location:** Developer Console Settings (Left Sidebar -> Account / Settings)

1. Click **Settings** in the left sidebar of the Chrome Web Store Developer Console.
2. Enter your email address under **Publisher Contact Email**.
3. Click **Save** and then click **Send Verification Email**.
4. Check your email inbox and click the verification link sent by Google.
