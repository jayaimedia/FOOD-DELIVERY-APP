# Copies the newest server backup to this computer. The files hold customers' details: keep them private.
#   .\infrastructure\pull-backup.ps1 -Server root@SERVER_IP
param(
  [Parameter(Mandatory)] [string] $Server,
  [string] $Key = "$HOME\.ssh\oorilo_deploy",
  [string] $To = "$HOME\OORILO-backups"
)
$ErrorActionPreference = 'Stop'
New-Item -ItemType Directory -Force $To | Out-Null
$newest = ssh -i $Key $Server 'ls -1t /root/backups/nightly/oorilo-*.db | head -1'
if ($LASTEXITCODE -ne 0 -or -not $newest) { throw 'No backup found on the server.' }
scp -q -i $Key "${Server}:$newest" $To
if ($LASTEXITCODE -ne 0) { throw 'Copying the database failed.' }
# Photos and form messages exist only once there are some.
ssh -i $Key $Server 'test -d /root/backups/photos'
if ($LASTEXITCODE -eq 0) { scp -q -r -i $Key "${Server}:/root/backups/photos" $To }
ssh -i $Key $Server 'test -f /root/backups/enquiries.json'
if ($LASTEXITCODE -eq 0) { scp -q -i $Key "${Server}:/root/backups/enquiries.json" $To }
Write-Host "Saved to $To"
