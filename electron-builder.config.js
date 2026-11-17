// electron-builder.config.js
// Standalone config file so electron-builder can read it without
// conflicting with the package.json "build" key.

module.exports = {
  appId: "com.aetherion.oracle",
  productName: "Aetherion Oracle",
  directories: {
    output: "release",
  },
  files: [
    "dist/**/*",
    "dist-electron/**/*",
    "public/**/*",
  ],
  extraResources: [
    {
      from: "bin/",
      to: "bin/",
      filter: ["*.ts"],
    },
  ],
  win: {
    target: ["nsis", "portable"],
    icon: "public/favicon.ico",
    artifactName: "Aetherion-Oracle-${version}-${arch}.${ext}",
  },
  nsis: {
    oneClick: false,
    allowToChangeInstallationDirectory: true,
    installerIcon: "public/favicon.ico",
    uninstallerIcon: "public/favicon.ico",
    installerHeaderIcon: "public/favicon.ico",
    createDesktopShortcut: true,
    createStartMenuShortcut: true,
    shortcutName: "Aetherion Oracle",
    artifactName: "Aetherion-Oracle-Setup-${version}.exe",
  },
  portable: {
    artifactName: "Aetherion-Oracle-Portable-${version}.exe",
  },
};
