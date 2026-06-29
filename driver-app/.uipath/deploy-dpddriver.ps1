param(
  [Parameter(Position = 0)]
  [string]$Version = "1.0.0",
  [string]$ConfigPath = ".uipath/deploy-config.staging.json",
  [string]$Branch = "main",
  [switch]$SkipLogin,
  [switch]$SkipGitPull
)

$ErrorActionPreference = "Stop"

function Invoke-Step {
  param(
    [Parameter(Mandatory = $true)]
    [string]$Title,
    [Parameter(Mandatory = $true)]
    [scriptblock]$Action
  )
  Write-Host ""
  Write-Host "==> $Title" -ForegroundColor Cyan
  & $Action
}

if (-not (Test-Path $ConfigPath)) {
  throw "Config file not found: $ConfigPath"
}

$cfg = Get-Content $ConfigPath -Raw | ConvertFrom-Json
if (-not $cfg.organization -or -not $cfg.tenant -or -not $cfg.projectId) {
  throw "Config $ConfigPath must contain: organization, tenant, projectId"
}

Write-Host ""
Write-Host "========================================" -ForegroundColor White
Write-Host "  DPD Driver App - Deploy to UiPath     " -ForegroundColor White
Write-Host "========================================" -ForegroundColor White
Write-Host "  Branch:       $Branch"
Write-Host "  Version:      $Version"
Write-Host "  Organization: $($cfg.organization)"
Write-Host "  Tenant:       $($cfg.tenant)"
Write-Host "  Project ID:   $($cfg.projectId)"
Write-Host "========================================" -ForegroundColor White

if (-not $SkipGitPull) {
  Invoke-Step "Git pull ($Branch)" {
    git fetch origin $Branch
    git checkout $Branch
    git pull origin $Branch
  }
}

Invoke-Step "Build coded app" {
  npm install
  npm run build
}

if (-not $SkipLogin) {
  Invoke-Step "UiPath login (opens browser)" {
    uip login --organization $cfg.organization --tenant $cfg.tenant --base-url https://staging.uipath.com
  }
}

Invoke-Step "Push to Studio Web" {
  $env:UIPATH_PROJECT_ID = $cfg.projectId
  uip codedapp push 2>&1 | ForEach-Object { Write-Host $_ }
  if ($LASTEXITCODE -ne 0) { throw "uip codedapp push failed (exit $LASTEXITCODE)" }
}

Invoke-Step "Publish to hosted URL" {
  $env:UIPATH_PROJECT_ID = $cfg.projectId
  uip codedapp publish 2>&1 | ForEach-Object { Write-Host $_ }
  if ($LASTEXITCODE -ne 0) { throw "uip codedapp publish failed (exit $LASTEXITCODE)" }
}

Write-Host ""
Write-Host "========================================" -ForegroundColor Green
Write-Host "  Deploy complete!" -ForegroundColor Green
if ($cfg.hostedUrl) {
  Write-Host "  URL: $($cfg.hostedUrl)" -ForegroundColor Green
}
Write-Host "========================================" -ForegroundColor Green
