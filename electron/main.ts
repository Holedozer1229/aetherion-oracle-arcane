import { app, BrowserWindow, ipcMain, shell } from "electron";
import path from "path";
import { fileURLToPath } from "url";

// Resolve __dirname in ESM
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// ── State ──────────────────────────────────────────────────────────────
let mainWindow: BrowserWindow | null = null;
let isQuitting = false;

// ── Environment detection ──────────────────────────────────────────────
const isDev = !app.isPackaged;

// ── Window creation ────────────────────────────────────────────────────
const createWindow = () => {
  const iconPath = process.platform === "win32"
    ? path.join(__dirname, "../public/favicon.ico")
    : path.join(__dirname, "../public/brand/aetherion-logo.png");

  mainWindow = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 800,
    minHeight: 600,
    title: "Aetherion Oracle",
    show: false,
    autoHideMenuBar: process.platform !== "darwin",
    titleBarStyle: process.platform === "darwin" ? "hiddenInset" : "default",
    trafficLightPosition: { x: 16, y: 16 },
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
    icon: iconPath,
  });

  // Show window when ready to prevent white flash
  mainWindow.once("ready-to-show", () => {
    mainWindow?.show();
  });

  // Open external links in user's default browser instead of electron window
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith("http:") || url.startsWith("https:")) {
      shell.openExternal(url);
    }
    return { action: "deny" };
  });

  // Handle window close — on macOS, closing the window hides it unless quitting
  mainWindow.on("close", (event) => {
    if (process.platform === "darwin" && !isQuitting) {
      event.preventDefault();
      mainWindow?.hide();
    }
  });

  if (isDev) {
    mainWindow.loadURL("http://localhost:8080");
    mainWindow.webContents.openDevTools();
  } else {
    mainWindow.loadFile(path.join(__dirname, "../dist/index.html"));
  }
};

// ── App lifecycle ──────────────────────────────────────────────────────
app.whenReady().then(() => {
  createWindow();

  app.on("activate", () => {
    // On macOS, re-create window when dock icon is clicked and no windows are open
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    } else {
      mainWindow?.show();
    }
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") {
    app.quit();
  }
});

app.on("before-quit", () => {
  isQuitting = true;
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
