# Copies a package from out\ to the rooted TV and installs it.
# With no -Package, it installs the newest package in out\.
# The TV must be on. The app is installed and is not opened.
# The first run asks ssh to remember the TV's host key in your known_hosts file.
# -TvHost is the TV's address. Without it, the script reads the environment variable LG_TV_HOST.
# -KeyPath is the SSH private key that the TV accepts for root. Without it, the script reads LG_TV_KEY.
param(
    [string]$Package,
    [string]$TvHost = $env:LG_TV_HOST,
    [string]$KeyPath = $env:LG_TV_KEY
)

$ErrorActionPreference = "Stop"

if (-not $TvHost) {
    throw "No TV address. Pass -TvHost, or set the environment variable LG_TV_HOST, for example to 192.168.1.50."
}
if (-not $KeyPath) {
    throw "No SSH key. Pass -KeyPath, or set the environment variable LG_TV_KEY to the path of the private key."
}

if ($Package) {
    $ipk = Get-Item $Package
} else {
    $ipk = Get-ChildItem (Join-Path $PSScriptRoot "..\out\*.ipk") | Sort-Object LastWriteTime | Select-Object -Last 1
}
if (-not $ipk) {
    throw "No .ipk file found in out\. Run 'npm run package' first."
}

$sshOptions = @("-i", $KeyPath, "-o", "ConnectTimeout=6", "-o", "StrictHostKeyChecking=accept-new")
$installScript = Join-Path $PSScriptRoot "install-on-tv.sh"

scp @sshOptions $ipk.FullName $installScript "root@${TvHost}:/tmp/"
if ($LASTEXITCODE -ne 0) {
    throw "Could not copy $($ipk.Name) to the TV at $TvHost. scp exit code: $LASTEXITCODE."
}

ssh @sshOptions "root@$TvHost" "sh /tmp/install-on-tv.sh /tmp/$($ipk.Name)"
if ($LASTEXITCODE -ne 0) {
    throw "The TV did not report ""installed"" for $($ipk.Name) within 60 seconds. Its install log is shown above."
}

Write-Host "Installed $($ipk.Name) on the TV at $TvHost."
