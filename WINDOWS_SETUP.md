# Deal Tracker — Windows Setup & Build Guide

Complete instructions to install, run, and build the Deal Tracker desktop application on Windows.

---

## Prerequisites

| Requirement | Details |
|---|---|
| **Node.js** (v18+) | Download LTS from [nodejs.org](https://nodejs.org) |
| **npm** | Comes bundled with Node.js |
| **Visual Studio Build Tools** *(if `sqlite3` fails to install)* | See [Troubleshooting](#troubleshooting) |

### Verify installation

Open **Command Prompt** or **PowerShell** and run:

```bash
node --version
npm --version
```

Both should return version numbers (e.g., `v18.x.x` and `9.x.x`).

---

## Step 1 — Install Dependencies

Open a terminal in the project folder and run:

```bash
npm install
```

This installs all required packages including React, Electron, SQLite3, and Tailwind CSS.

> **Note:** `sqlite3` is a native module that requires compilation. If it fails, see the [Troubleshooting](#troubleshooting) section below.

---

## Step 2 — Run the App

### Option A: Run as Desktop App (Recommended)

```bash
npm start
```

This does two things simultaneously:
1. Starts the React dev server on `http://localhost:3001`
2. Once the server is ready, launches the **Electron desktop window**

The app opens as a native desktop window with full SQLite database support. All data is stored locally.

### Option B: Use the Batch File

Simply double-click `run-app.bat` or `start-desktop.bat` in the project folder.

### Option C: Run in Browser Only (No Database)

```bash
npm run react-start
```

Opens at `http://localhost:3001` in your browser with **mock data** (no SQLite, useful for UI testing only).

---

## Step 3 — Build a Windows `.exe` Installer

When you're ready to distribute the app or install it permanently:

### Using electron-builder (Recommended)

```bash
npm run dist-win
```

Or equivalently:

```bash
npm run build-installer
```

This will:
1. Build the React app into the `build/` folder
2. Package everything with `electron-builder` into an **NSIS installer**
3. Output the `.exe` installer to the `dist/` folder

### What the installer includes

- ✅ Desktop shortcut
- ✅ Start Menu shortcut
- ✅ Custom install directory option
- ✅ Uninstaller (Add/Remove Programs)

### Alternative: Package without installer

```bash
npm run pack
```

This creates a portable folder (no installer) in `dist/`.

---

## Step 4 — Install & Run

1. Navigate to the `dist/` folder
2. Run the generated **`Deal Tracker Setup X.X.X.exe`**
3. Follow the installation wizard
4. Launch from the **Desktop shortcut** or **Start Menu**

The app works **fully offline** — no internet needed after installation.

---

## Quick Reference

| Goal | Command |
|---|---|
| Install dependencies | `npm install` |
| Run as desktop app (dev mode) | `npm start` |
| Run in browser only (mock data) | `npm run react-start` |
| Build Windows `.exe` installer | `npm run dist-win` |
| Build + package (alternative) | `npm run build-installer` |
| Package without installer | `npm run pack` |

---

## Data Location

Your database is stored at:

```
<project-folder>/data/broker.db
```

> **⚠️ Back up this file regularly!** It contains all your deals, suppliers, buyers, and brokerage records.

---

## System Requirements

- **OS:** Windows 10 or later
- **RAM:** 4 GB minimum
- **Disk:** ~1 GB free space
- **Node.js:** v18 or later (for development/building only; not needed after `.exe` installation)

---

## Troubleshooting

### `sqlite3` fails to install

`sqlite3` is a native C++ module. If `npm install` fails on it:

1. **Install Windows Build Tools** (run PowerShell as Administrator):
   ```bash
   npm install --global windows-build-tools
   ```

2. **Or install Visual Studio Build Tools manually:**
   - Download from [Visual Studio Build Tools](https://visualstudio.microsoft.com/visual-cpp-build-tools/)
   - Select **"Desktop development with C++"** workload
   - Restart your terminal and run `npm install` again

### `npm start` shows a blank window

- Wait a few seconds — the React dev server needs time to start
- Check if `http://localhost:3001` loads in your browser
- If not, run `npm run react-start` separately first, then `npm run electron` in another terminal

### Port 3001 is already in use

- Close any other dev servers running on port 3001
- Or change the port in `package.json` → `react-start` script

### Electron window doesn't open

- Make sure `npm run react-start` is working first
- Try running Electron separately: `npm run electron`
- Check for errors in the terminal output

### Build/dist fails

- Ensure `npm run build` succeeds first (React build)
- Make sure no antivirus is blocking `electron-builder`
- Try running the terminal as **Administrator**
