# Creates the key that signs Play Store builds, and gives it to GitHub as secrets. Run it once, yourself.
# Needs Java (winget install EclipseAdoptium.Temurin.21.JDK) and the GitHub CLI signed in.
# Keep the .jks file and its password somewhere safe: every later update must be signed with them.
$ErrorActionPreference = 'Stop'
$file = "$HOME\oorilo-upload.jks"
if (Test-Path $file) { throw "$file already exists. It was not changed." }
$keytool = (Get-Command keytool -ErrorAction SilentlyContinue).Source
if (-not $keytool) { $keytool = (Get-ChildItem "$env:ProgramFiles\Eclipse Adoptium\*\bin\keytool.exe" -ErrorAction SilentlyContinue | Select-Object -First 1).FullName }
if (-not $keytool) { throw 'keytool not found. Install Java, then open a new PowerShell window.' }

Write-Host 'keytool now asks for a password (6 or more characters) and your name and town.'
& $keytool -genkeypair -keystore $file -alias upload -keyalg RSA -keysize 2048 -validity 10000
if ($LASTEXITCODE -ne 0) { throw 'The key was not created.' }

[Convert]::ToBase64String([IO.File]::ReadAllBytes($file)) | gh secret set PLAY_KEYSTORE_BASE64
Write-Host 'Type the same password again, for GitHub:'
gh secret set PLAY_KEYSTORE_PASSWORD
Write-Host "Done. Back up $file."
