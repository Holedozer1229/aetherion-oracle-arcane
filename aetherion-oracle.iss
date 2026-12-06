; Aetherion Oracle - Windows Installer Inno Setup Script
; Generates clean installer for the Aetherion Oracle agentic chat desktop application

#define AppName "Aetherion Oracle"
#ifndef InstallerVersion
  #define InstallerVersion 0.5.1
#endif
#define AppVersion InstallerVersion
#define AppPublisher "Aetherion Oracle"
#define AppURL "https://www.aetherion-oracle.com"
#define AppExeName "Aetherion Oracle.exe"

[Setup]
AppId={{74D82C0E-921A-4EE1-A0E5-9BD79DFD8801}
AppName={#AppName}
AppVersion={#AppVersion}
AppPublisher={#AppPublisher}
AppPublisherURL={#AppURL}
AppSupportURL={#AppURL}
AppUpdatesURL={#AppURL}
DefaultDirName={autopf}\{#AppName}
DefaultGroupName={#AppName}
OutputDir=release
OutputBaseFilename=Aetherion-Oracle-InnoSetup-{#AppVersion}
Compression=lzma2/fast
SolidCompression=yes
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
SetupIconFile=public\favicon.ico
UninstallDisplayIcon={app}\{#AppExeName}
WizardStyle=modern dynamic
PrivilegesRequired=lowest

[Languages]
Name: "english"; MessagesFile: "compiler:Default.isl"

[Tasks]
Name: "desktopicon"; Description: "{cm:CreateDesktopIcon}"; GroupDescription: "{cm:AdditionalIcons}"
Name: "quicklaunchicon"; Description: "Create a Start Menu Shortcut"; GroupDescription: "{cm:AdditionalIcons}"

[Files]
Source: "release\win-unpacked\*"; DestDir: "{app}"; Flags: ignoreversion recursesubdirs createallsubdirs

[Icons]
Name: "{autodesktop}\{#AppName}"; Filename: "{app}\{#AppExeName}"; Tasks: desktopicon
Name: "{autoprograms}\{#AppName}"; Filename: "{app}\{#AppExeName}"; Tasks: quicklaunchicon
Name: "{group}\{#AppName}"; Filename: "{app}\{#AppExeName}"
Name: "{group}\Uninstall {#AppName}"; Filename: "{uninstallexe}"

[Run]
Filename: "{app}\{#AppExeName}"; Description: "{cm:LaunchProgram,{#AppName}}"; Flags: nowait postinstall skipifsilent
