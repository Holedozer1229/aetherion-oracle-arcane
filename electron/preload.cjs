const { contextBridge, ipcRenderer } = require("electron");

// Expose protected methods that allow the renderer process to use
// a limited subset of Electron APIs.
contextBridge.exposeInMainWorld("electron", {
  // App info
  getAppVersion: () => ipcRenderer.invoke("get-app-version"),
  getIsPackaged: () => ipcRenderer.invoke("get-is-packaged"),
  getPlatform: () => ipcRenderer.invoke("get-platform"),

  // Version info for the UI
  isElectron: true,
});
