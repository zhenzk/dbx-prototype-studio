$ErrorActionPreference='Stop'
$project=(Resolve-Path -LiteralPath "$PSScriptRoot/..").Path
$meta=Get-Content -LiteralPath "$project/dist/com.zhenzk.prototype-studio-0.1.0-windows-x64.artifact.json" -Raw | ConvertFrom-Json
if($meta.url -ne 'com.zhenzk.prototype-studio-0.1.0-windows-x64.dbxp' -or $meta.target -ne 'windows-x64'){throw 'Unexpected package'}
$archive=Get-Item -LiteralPath "$project/dist/$($meta.url)"
if($archive.Length -ne $meta.size -or (Get-FileHash -LiteralPath $archive.FullName -Algorithm SHA256).Hash -ne $meta.sha256){throw 'Package integrity failure'}
$zip=[IO.Compression.ZipFile]::OpenRead($archive.FullName)
$dir=Join-Path $project 'output/verified'
$allowed=@('assets/plugin.svg','manifest.json','bin/windows-x64/dbx-plugin-dbx-prototype-studio.exe','ui/index.html')
try {
  if($zip.Entries.Count -ne 5 -or (Compare-Object ($allowed+'checksums.json') @($zip.Entries.FullName))){throw 'Unexpected archive content'}
  $reader=[IO.StreamReader]::new($zip.GetEntry('checksums.json').Open())
  $checks=($reader.ReadToEnd()|ConvertFrom-Json).files
  $reader.Dispose()
  foreach($file in $allowed){
    $entry=$zip.GetEntry($file)
    $stream=$entry.Open()
    $hash=(Get-FileHash -InputStream $stream -Algorithm SHA256).Hash
    $stream.Dispose()
    if($hash -ne $checks.$file){throw "Bad checksum for $file"}
    if($file -in 'ui/index.html','assets/plugin.svg' -and $hash -ne (Get-FileHash -LiteralPath "$project/$file").Hash){ throw 'Rebuild package first' }
    $target=[IO.Path]::GetFullPath((Join-Path $dir $file))
    if(!$target.StartsWith("$dir\")){throw 'Unexpected output path'}
    [void][IO.Directory]::CreateDirectory([IO.Path]::GetDirectoryName($target))
    if(Test-Path -LiteralPath $target){
      if((Resolve-Path -LiteralPath $target).Path -ne $target){throw 'Invalid target'}
      if((Get-FileHash -LiteralPath $target).Hash -eq $hash){continue}
    }
    [IO.Compression.ZipFileExtensions]::ExtractToFile($entry,$target,$true)
  }
} finally {$zip.Dispose()}
$manifest=Get-Content -LiteralPath "$dir/manifest.json" -Raw|ConvertFrom-Json
if($manifest.id -ne 'com.zhenzk.prototype-studio' -or $manifest.permissions.Count -ne 0 -or $manifest.entrypoints.backend.executable -ne $allowed[2]){throw 'Manifest mismatch'}
Write-Host "Windows x64 package verified. $($meta.size) bytes. SHA256 $($meta.sha256)"
