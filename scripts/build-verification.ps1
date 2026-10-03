$ErrorActionPreference = 'Stop'
$projectRoot = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
Push-Location $projectRoot
try {
  & npx.cmd expo prebuild --platform android --no-install
  if ($LASTEXITCODE -ne 0) { throw 'Expo prebuild failed.' }
  $gradlePath = (Resolve-Path android/app/build.gradle).Path
  $stringsPath = (Resolve-Path android/app/src/main/res/values/strings.xml).Path
  $gradleBytes = [IO.File]::ReadAllBytes($gradlePath)
  $stringsBytes = [IO.File]::ReadAllBytes($stringsPath)
  if ($env:WR_RELEASE_STORE_FILE) { throw 'Clear local release signing environment variables before building the verification app.' }
  try {
    $gradleText = [IO.File]::ReadAllText($gradlePath).Replace("applicationId 'pl.konta.weatherradar'", "applicationId 'pl.konta.weatherradar.verification'")
    [IO.File]::WriteAllText($gradlePath, $gradleText)
    [IO.File]::WriteAllText($stringsPath, [IO.File]::ReadAllText($stringsPath).Replace('>Weather Radar<', '>Weather Radar Test<'))
    Push-Location android
    try { & .\gradlew.bat app:assembleRelease --no-daemon; $buildCode = $LASTEXITCODE } finally { Pop-Location }
    if ($buildCode -ne 0) { throw 'Verification build failed.' }
    New-Item -ItemType Directory -Force -Path artifacts | Out-Null
    Copy-Item -LiteralPath android/app/build/outputs/apk/release/app-release.apk -Destination artifacts/weather-radar-test.apk
  } finally {
    [IO.File]::WriteAllBytes($gradlePath, $gradleBytes)
    [IO.File]::WriteAllBytes($stringsPath, $stringsBytes)
  }
} finally { Pop-Location }
