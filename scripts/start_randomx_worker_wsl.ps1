[CmdletBinding()]
param(
    [string]$Distro = "Ubuntu",
    [string]$ListenAddress = "127.0.0.1",
    [ValidateRange(1, 65535)]
    [int]$Port = 9999,
    [switch]$LightMemory
)

$ErrorActionPreference = "Stop"

$address = [System.Net.IPAddress]::Parse($ListenAddress)
if ($address.AddressFamily -ne [System.Net.Sockets.AddressFamily]::InterNetwork) {
    throw "The worker supports IPv4 listen addresses only."
}

function ConvertTo-BashSingleQuotedString {
    param([string]$Value)
    return "'" + $Value.Replace("'", "'\''") + "'"
}

function Invoke-WslBash {
    param([string]$Command)

    & wsl.exe '-d' $Distro '--' 'bash' '-lc' $Command
    if ($LASTEXITCODE -ne 0) {
        throw "WSL command failed with exit code $LASTEXITCODE."
    }
}

$repoRoot = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$linuxRepoRoot = (& wsl.exe '-d' $Distro '--' 'wslpath' '-a' $repoRoot | Out-String).Trim()
if ($LASTEXITCODE -ne 0 -or -not $linuxRepoRoot) {
    throw "Could not locate the project inside WSL distro '$Distro'."
}

$setupCommand = @'
if ! test -x ~/randomx-venv/bin/python || ! ~/randomx-venv/bin/python -c 'import randomx' >/dev/null 2>&1; then
    sudo apt-get update &&
    sudo apt-get install -y build-essential python3-dev python3-pip python3-venv &&
    python3 -m venv ~/randomx-venv &&
    ~/randomx-venv/bin/python -m pip install --upgrade pip setuptools wheel &&
    ~/randomx-venv/bin/python -m pip install randomx || exit $?
fi
~/randomx-venv/bin/python -c 'import randomx'
'@
Invoke-WslBash $setupCommand

$quotedRepoRoot = ConvertTo-BashSingleQuotedString $linuxRepoRoot
$fullMemorySetting = if ($LightMemory) { '0' } else { '1' }
$memoryMode = if ($LightMemory) { 'light' } else { 'full' }
$workerCommand = "cd $quotedRepoRoot && SCALARWAZE_RANDOMX_FULL_MEM=$fullMemorySetting exec ~/randomx-venv/bin/python scripts/scalarwaze_randomx_worker.py --host $($address.ToString()) --port $Port"
Write-Host "Starting the RandomX worker in WSL on $ListenAddress`:$Port. Stop it with Ctrl+C."
Write-Host "RandomX memory mode: $memoryMode. Use -LightMemory if WSL has limited RAM."
if (-not $LightMemory) {
    Write-Warning "Full memory mode needs about 2.5 GiB of RAM for the RandomX dataset, plus operating-system memory."
}
if ($ListenAddress -ne '127.0.0.1') {
    Write-Warning "The worker has no authentication. Restrict access with the Windows firewall; WSL2 may also need LAN networking configuration."
}
Invoke-WslBash $workerCommand