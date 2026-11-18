// electron-builder.config.cjs
// Unified cross-platform configuration for Windows, macOS, and Linux production builds.

module.exports = {
  appId: "com.aetherion.oracle",
  productName: "Aetherion Oracle",
  npmRebuild: false,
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
    target: ["dir", "nsis", "portable"],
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
  mac: {
    target: ["zip", "dmg"],
    icon: "public/brand/aetherion-logo.png",
    category: "public.app-category.productivity",
    artifactName: "Aetherion-Oracle-${version}-mac-${arch}.${ext}",
    hardenedRuntime: false,
    gatekeeperAssess: false,
  },
  dmg: {
    title: "Aetherion Oracle Installer",
    artifactName: "Aetherion-Oracle-Setup-${version}.dmg",
    contents: [
      {
        x: 130,
        y: 220,
      },
      {
        x: 410,
        y: 220,
        type: "link",
        path: "/Applications",
      },
    ],
  },
  linux: {
    target: ["AppImage", "deb", "tar.gz"],
    icon: "public/brand/aetherion-logo.png",
    category: "Utility;Office;",
    artifactName: "Aetherion-Oracle-${version}-linux-${arch}.${ext}",
  },
};
