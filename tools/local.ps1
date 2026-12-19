param(
  [ValidateSet('dev','demo','test','package','mock','build','browser','e2e')] [string]$Task='dev',
  [int]$Port=5190
)
$ErrorActionPreference='Stop'
$root=(Resolve-Path (Join-Path $PSScriptRoot '..')).Path
Set-Location -LiteralPath $root
if (Test-Path "$env:NVM_HOME/v22.12.0/node.exe") { $env:Path="$env:NVM_HOME\v22.12.0;$env:Path" }
$env:GOPROXY='off'
$env:GOSUMDB='off'
$env:GOTOOLCHAIN='local'
$env:GOWORK='off'
$env:npm_config_offline='true'
$env:DBX_PROTOTYPE_EXPORT_DIR=Join-Path $root 'output/exports'
$cache=Join-Path $env:LOCALAPPDATA 'npm-cache/_npx'
$pkg=$env:DBX_LOCAL_CLI_DIR
if (!$pkg) { $pkg=(Get-ChildItem -Path "$cache/*/node_modules/@dbx-app/plugin-cli/package.json" | Where-Object { (Get-Content -Raw -LiteralPath $_.FullName | ConvertFrom-Json).version -eq '0.1.11' } | Select-Object -First 1).DirectoryName }
if (!$pkg) {throw 'Missing local @dbx-app/plugin-cli 0.1.11. Set DBX_LOCAL_CLI_DIR to an existing copy.'}
$env:DBX_PLUGIN_SDK_ROOT=(Resolve-Path -LiteralPath "$pkg/sdk-root").Path
$env:DBX_PLUGIN_NODE=(Get-Command node.exe).Source
if ([int](node -p 'process.versions.node.split(".")[0]') -lt 22) { throw 'Use local Node 22+' }
function Invoke-LocalNode {
   & $env:DBX_PLUGIN_NODE @args
   if ($LASTEXITCODE -ne 0) {throw "Node process failed ($LASTEXITCODE)"}
}
if ($Task -eq 'mock') {Invoke-LocalNode tools/mock.cjs $Port; exit 0}
Invoke-LocalNode tools/build.cjs
if ($Task -eq 'build') {exit 0}
if ($Task -eq 'demo') {Invoke-LocalNode tools/demo.cjs $Port; exit 0}
if ($Task -eq 'test') {
  $work=Join-Path $root 'go.work'
  $sdk=(Resolve-Path "$pkg/sdk-root/plugins/sdk/go/dbx-plugin-sdk").Path.Replace('\','/')
  [IO.File]::WriteAllText($work,"go 1.22"+[char]10+"use ("+[char]10+"  ./backend"+[char]10+'  "'+$sdk+'"'+[char]10+")"+[char]10)
  $env:GOWORK=$work
  go test -count=1 ./backend
  if ($LASTEXITCODE -ne 0) {throw 'Go test failed'}
  Invoke-LocalNode --test tests/core.test.cjs
} elseif ($Task -in 'browser','e2e') {
  $env:STUDIO_PLAYWRIGHT=(Get-ChildItem -Path "$cache/*/node_modules/@playwright/cli/package.json" | Select-Object -First 1).Directory.Parent.Parent.FullName
  if (!$env:STUDIO_PLAYWRIGHT) { throw 'No cached Playwright' }
  if ($Task -eq 'browser') {Invoke-LocalNode "$env:STUDIO_PLAYWRIGHT/@playwright/cli/playwright-cli.js" -s=studio open "http://127.0.0.1:$Port/"}
  else { & ./tools/verify.ps1; Invoke-LocalNode tests/sandbox.cjs }
} elseif ($Task -eq 'package') {
  Invoke-LocalNode "$pkg/bin/dbx-plugin.js" package . --target windows-x64
  & ./tools/verify.ps1
} else {
  Invoke-LocalNode "$pkg/bin/dbx-plugin.js" dev --path . --port $Port
}
