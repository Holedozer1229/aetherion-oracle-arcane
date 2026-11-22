import { app, BrowserWindow, ipcMain, shell } from "electron";
import path from "path";
import fs from "fs";
import { fileURLToPath } from "url";

// Resolve __dirname in ESM
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// ── State ──────────────────────────────────────────────────────────────
let mainWindow: BrowserWindow | null = null;
let isQuitting = false;

// ── Environment detection ──────────────────────────────────────────────
const isDev = !app.isPackaged && process.env.ELECTRON_PROD?.trim() !== "1";

app.commandLine.appendSwitch("allow-file-access-from-files");

const getLogPath = () => {
  try {
    return path.join(app.getPath("userData"), "electron-debug.log");
  } catch {
    return path.join(process.cwd(), "electron-debug.log");
  }
};

const log = (msg: string) => {
  try {
    const line = `[${new Date().toISOString()}] ${msg}\n`;
    fs.appendFileSync(getLogPath(), line);
    console.log(line.trim());
  } catch {}
};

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
    show: true,
    autoHideMenuBar: process.platform !== "darwin",
    titleBarStyle: process.platform === "darwin" ? "hiddenInset" : "default",
    trafficLightPosition: { x: 16, y: 16 },
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
      webSecurity: false,
    },
    icon: iconPath,
  });

  log(`Window creating. isDev=${isDev}, __dirname=${__dirname}`);

  mainWindow.webContents.on("did-fail-load", (_event, errorCode, errorDescription, validatedURL) => {
    log(`did-fail-load: code=${errorCode}, desc=${errorDescription}, url=${validatedURL}`);
  });

  mainWindow.webContents.on("render-process-gone", (_event, details) => {
    log(`render-process-gone: reason=${details.reason}, exitCode=${details.exitCode}`);
  });

  mainWindow.webContents.on("console-message", (_event, level, message, line, sourceId) => {
    log(`renderer console: [lvl ${level}] ${message} (${sourceId}:${line})`);
  });

  // Show window when ready to prevent white flash
  mainWindow.once("ready-to-show", () => {
    log("ready-to-show fired. Showing and focusing window.");
    mainWindow?.center();
    mainWindow?.show();
    mainWindow?.focus();
  });

  // Fallback: show window after 2 seconds if ready-to-show didn't fire
  setTimeout(() => {
    if (mainWindow) {
      mainWindow.center();
      mainWindow.show();
      mainWindow.focus();
    }
  }, 2000);

  // Open external links in user's default browser instead of electron window
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith("http:") || url.startsWith("https:")) {
      shell.openExternal(url);
    }
    return { action: "deny" };
  });

  // Handle window close — on macOS, closing the window hides it unless quitting
  mainWindow.on("close", (event) => {
    log("window close event");
    if (process.platform === "darwin" && !isQuitting) {
      event.preventDefault();
      mainWindow?.hide();
    }
  });

  if (isDev) {
    log("Loading http://localhost:8080");
    mainWindow.loadURL("http://localhost:8080");
    mainWindow.webContents.openDevTools();
  } else {
    const targetFile = path.join(__dirname, "../dist/index.html");
    log(`Loading file: ${targetFile}`);
    mainWindow.loadFile(targetFile, { hash: "/" });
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
  log("app window-all-closed event fired");
  if (process.platform !== "darwin") {
    app.quit();
  }
});

app.on("before-quit", () => {
  log("app before-quit event fired");
  isQuitting = true;
  mainWindow = null;
});

app.on("will-quit", () => {
  log("app will-quit event fired");
});

process.on("uncaughtException", (error) => {
  log(`uncaughtException: ${error?.stack || error}`);
});

process.on("unhandledRejection", (reason) => {
  log(`unhandledRejection: ${reason}`);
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
