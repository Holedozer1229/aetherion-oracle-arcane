import { app, BrowserWindow, ipcMain } from "electron";
import path from "path";
import { fileURLToPath } from "url";

// Resolve __dirname in ESM
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// ── State ──────────────────────────────────────────────────────────────
let mainWindow: BrowserWindow | null = null;

// ── Environment detection ──────────────────────────────────────────────
const isDev = !app.isPackaged;

// In dev mode, load the Vite dev server; in production, load the built files
const getStartUrl = () => {
  if (isDev) {
    return "http://localhost:8080";
  }
  // Production: load the built HTML from the dist/ folder bundled by electron-builder
  return `file://${path.join(__dirname, "../dist/index.html")}`;
};

// ── Window creation ────────────────────────────────────────────────────
const createWindow = () => {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 800,
    minHeight: 600,
    title: "Aetherion Oracle",
    show: false,
    autoHideMenuBar: true,
    titleBarStyle: "hiddenInset",
    trafficLightPosition: { x: 16, y: 16 },
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
    icon: path.join(__dirname, "../public/favicon.ico"),
  });

  // Show window when ready to prevent white flash
  mainWindow.once("ready-to-show", () => {
    mainWindow?.show();
  });

  // Handle window close — on macOS, closing the window doesn't quit the app
  mainWindow.on("close", (event) => {
    if (process.platform === "darwin") {
      event.preventDefault();
      mainWindow?.hide();
    }
  });

  mainWindow.loadURL(getStartUrl());

  // Open dev tools in dev mode
  if (isDev) {
    mainWindow.webContents.openDevTools();
  }
};

// ── App lifecycle ──────────────────────────────────────────────────────
app.whenReady().then(() => {
  createWindow();

  app.on("activate", () => {
    // On macOS, re-create window when dock icon is clicked and no windows are open
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") {
    app.quit();
  }
});

app.on("before-quit", () => {
  // Clean shutdown
  mainWindow = null;
});

// ── IPC handlers ───────────────────────────────────────────────────────
// Allow the renderer to query app state
ipcMain.handle("get-app-version", () => {
  return app.getVersion();
});

ipcMain.handle("get-is-packaged", () => {
  return app.isPackaged;
});

ipcMain.handle("get-platform", () => {
  return process.platform;
});
