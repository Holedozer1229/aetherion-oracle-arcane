import fs from "fs";
import path from "path";
import { execSync } from "child_process";

const desktopDir = path.join(process.env.USERPROFILE || "C:\\Users\\gregj", "Desktop");
const lnkPath = path.join(desktopDir, "Aetherion Oracle.lnk");
const targetExe = path.resolve("release/win-unpacked/Aetherion Oracle.exe");
const iconPath = path.resolve("build/icon.ico");
const workDir = path.resolve("release/win-unpacked");

const psScript = `
$WshShell = New-Object -ComObject WScript.Shell;
$Shortcut = $WshShell.CreateShortcut('${lnkPath.replace(/\\/g, "\\\\")}');
$Shortcut.TargetPath = '${targetExe.replace(/\\/g, "\\\\")}';
$Shortcut.WorkingDirectory = '${workDir.replace(/\\/g, "\\\\")}';
$Shortcut.IconLocation = '${iconPath.replace(/\\/g, "\\\\")}';
$Shortcut.Description = 'Aetherion Oracle';
$Shortcut.Save();
`;

execSync(`powershell -NoProfile -Command "${psScript.replace(/\r?\n/g, "")}"`);
console.log(`Shortcut created: ${fs.existsSync(lnkPath)} at ${lnkPath}`);
