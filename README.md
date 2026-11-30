# To do

A simple, installable to-do list that sorts tasks by priority and shows how much time everything will take. It works offline and can sync between devices.

**Open the app:** https://sameersyed1207.github.io/todo/

## Features

- **Your own lists**: tap **Edit lists** to rename them, pick a colour, add a short description, reorder, add or remove them, right where they are.
- **Time estimates**: give each task a time (15m, 30m, 1h, 2h, 3h, your own number of minutes or "Not sure"). The top of the app shows the total time left and a bar split by list.
- **Columns on computers**: on a computer with a mouse, lists sit side by side; phones and tablets keep them stacked.
- **Drag and drop**: hold the handle on the right of a task to reorder it or move it to another list. Dragging over a folded list opens it while you choose a spot.
- **Fold lists**: tap a list's name to hide its tasks.
- **Done and undo**: tap the circle to finish a task. Deleting or clearing can be undone for a few seconds.
- **Works offline**: changes are saved on the device and sync when you're back online.
- **Sync (optional)**: sign in with an email and password to have the same list on all your devices. Each account has its own private list.
- **Feels like an app**: opens full-screen from its icon, with zooming turned off.
- **Backup**: save or copy a backup of your list, and restore it on any device (Settings ⚙ → Backup).

## Install it

| Device | How |
|---|---|
| iPhone / iPad | Open the link in **Safari** → Share → **Add to Home Screen** |
| Android | Open the link in **Chrome** → ⋮ menu → **Add to home screen** / **Install app** |
| Windows / Mac | Open the link in **Edge** or **Chrome** → click the **install icon** in the address bar |

Then open it from its icon and tap **Turn on sync** (or Settings ⚙ → Sync) to sign in.

## Files

| File | What it does |
|---|---|
| `index.html` | The app itself |
| `sync.js` | Sign-in and syncing with Firebase |
| `firebase-config.txt` | This project's Firebase settings (see the note below) |
| `sw.js` | Makes the app work offline |
| `manifest.webmanifest` | App name and icons for installing |
| `apple-touch-icon.png`, `icon-192.png`, `icon-512.png` | App icons |

## How sync works

Tasks are stored in a Firebase (Cloud Firestore) database. Each signed-in person can only read and write their own list. Sign-in is by email and password.

These are the database rules set in Firebase (Firestore Database → Rules):

```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /users/{uid}/{document=**} {
      allow read, write: if request.auth != null && request.auth.uid == uid;
    }
  }
}
```

**About the Firebase key:** GitHub may flag the key in `firebase-config.txt` as a secret. A Firebase web key only identifies the project and is meant to be public. Your data is protected by the sign-in and the database rules, not by the key.

**Free plan limits** (shared by all accounts): 1 GiB of storage, 50,000 reads, 20,000 writes and 20,000 deletes per day. That's far more than a to-do list needs. If a limit is ever reached, syncing pauses until the daily reset and the app keeps working on each device.

## Updating the app

1. Upload the changed files to this repository (Add file → Upload files).
2. In `sw.js`, change `VERSION` (for example `todo-v10` → `todo-v11`) so every device picks up the new version.
3. Wait a minute or two, then close and reopen the app.

To let new people create an account, make sure sign-ups are on in Firebase: **Authentication → Settings → User actions → Enable create (sign-up)**.
