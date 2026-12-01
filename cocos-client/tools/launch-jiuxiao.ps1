$ErrorActionPreference = "SilentlyContinue"
$projectDir = "D:\xx-scratch\jiuxiao-analysis\九霄问道\cocos-client"
$creatorExe = "D:\九霄问道工具\CocosCreator-3.8.7\editor\CocosCreator.exe"
$previewUrl = "http://localhost:7456/"

function Test-PreviewReady {
  try {
    $resp = Invoke-WebRequest -Uri $previewUrl -UseBasicParsing -TimeoutSec 2
    return ($resp.StatusCode -eq 200)
  } catch {
    return $false
  }
}

if (-not (Test-PreviewReady)) {
  if (Test-Path $creatorExe) {
    Start-Process -FilePath $creatorExe -ArgumentList "--project", "`"$projectDir`"" -WindowStyle Minimized
    for ($i = 0; $i -lt 45; $i++) {
      Start-Sleep -Seconds 1
      if (Test-PreviewReady) { break }
    }
  }
}

$edgeCandidates = @(
  "C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe",
  "C:\Program Files\Microsoft\Edge\Application\msedge.exe",
  "C:\Program Files\Google\Chrome\Application\chrome.exe"
)
$browser = $edgeCandidates | Where-Object { Test-Path $_ } | Select-Object -First 1

if ($browser) {
  $appArgs = @(
    "--app=$previewUrl",
    "--window-size=430,890",
    "--window-position=520,50"
  )
  Start-Process -FilePath $browser -ArgumentList $appArgs
} else {
  Start-Process $previewUrl
}
