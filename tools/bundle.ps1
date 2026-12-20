$ErrorActionPreference='Stop'
$base=(Resolve-Path -LiteralPath "$PSScriptRoot/..").Path
& "$PSScriptRoot/verify.ps1"
$files=@('README.md','manifest.json','dbx-plugin.toml','assets/plugin.svg','ui/index.html','backend/main.go','backend/session.go','LICENSE','backend/main_test.go','backend/go.mod','backend/viewer_gen.go','backend/standalone.html',
'dist/com.zhenzk.prototype-studio-0.2.1-windows-x64.dbxp','dist/com.zhenzk.prototype-studio-0.2.1-windows-x64.artifact.json',
'output/青屿书刊.html','output/playwright/gallery.png','output/青屿图书馆.html','output/青屿图书馆.json','output/playwright/library.png','output/playwright/library-mobile.png',
'output/原型工作室.html','output/项目管理示例.html','output/项目管理示例.json','output/工作坊预约示例.html','output/工作坊预约示例.json',
'output/playwright/results.json','output/playwright/studio.png','output/playwright/form.png','output/playwright/dark-mobile.png',
'tests/core.test.cjs','tests/sandbox.cjs','tests/booking.json',
'tools/local.ps1','tools/verify.ps1','tools/bundle.ps1','tools/demo.cjs','tools/mock.cjs','tools/build.cjs',
'src/bindings.js','src/model.js','src/samples.js','src/standalone.js','src/studio.css','src/studio.html','src/studio.js','src/viewer.css','src/viewer.js')
$dest=[IO.Path]::GetFullPath((Join-Path $base 'dist/DBX-Prototype-Studio-0.2.1-local.zip'))
if ((Test-Path -LiteralPath $dest) -and (Resolve-Path -LiteralPath $dest).Path -ne $dest){throw 'Unexpected zip path'}
if(!$dest.StartsWith("$base\dist\")){throw 'Bad output'}
$bytes=[IO.MemoryStream]::new()
$zip=[IO.Compression.ZipArchive]::new($bytes,[IO.Compression.ZipArchiveMode]::Create,$true,[Text.Encoding]::UTF8)
try {
  foreach ($file in $files) {
    $src=(Resolve-Path -LiteralPath "$base/$file").Path
    if(!$src.StartsWith("$base\")){throw 'Bad bundle input'}
    [void][IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip,$src,$file)
  }
} finally {$zip.Dispose()}
[IO.File]::WriteAllBytes($dest,$bytes.ToArray())
$bytes.Dispose()
$check=[IO.Compression.ZipFile]::OpenRead($dest)
try {
  if($check.Entries.Count -ne $files.Count){throw 'Missing bundle content'}
  foreach ($file in $files) {
    $stream=$check.GetEntry($file).Open()
    $hash=(Get-FileHash -InputStream $stream -Algorithm SHA256).Hash
    $stream.Dispose()
    if($hash -ne (Get-FileHash -LiteralPath "$base/$file").Hash){throw "Bad bundle entry $file"}
  }
} finally {$check.Dispose()}
Write-Host "$($files.Count) files checked in $dest"
