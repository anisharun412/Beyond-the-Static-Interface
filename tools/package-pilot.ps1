#Requires -Version 7.0
# Run from the repository root after npm run pilot. Package only the named materials.
$ErrorActionPreference = 'Stop'
$sheet = @(Import-Csv -LiteralPath 'docs/pilot/allocation-template.csv')
if ($sheet.Count -ne 36) { throw 'Expected 36 blank assignments.' }
for ($i = 0; $i -lt 36; $i++) {
    $row = $sheet[$i]
    $block = [math]::Floor($i / 6)
    if ($row.status -cne 'unused' -or $row.block -cne [string]($block+1) -or
        $row.position -cne [string](1+$i%6) -or $row.sequence -cnotmatch '^(0|[1-9]|[12][0-9]|3[0-5])$' -or
        [math]::Floor([int]$row.sequence / 6) -ne $block) { throw "Invalid assignment at row $($i+1)" }
}
if (($sheet.sequence | Sort-Object -Unique).Count -ne 36) { throw 'Repeated sequence.' }
# Reconstruct just the four verified columns. Never copy an expanded private log.
$blank = ($sheet | Select-Object block,position,sequence,status | ConvertTo-Csv) -join "`r`n"
$guide = (ConvertFrom-Markdown -Path 'docs/pilot/field-guide.md').Html
$guide = $guide.Replace('href="consent-form.docx"', 'href="Participant/consent-form.docx"').
    Replace('href="participant-instructions.docx"', 'href="Participant/participant-instructions.docx"').
    Replace('href="allocation-template.csv"', 'href="Researcher/allocation-template.csv"').
    Replace('<code>target/interruption-pilot.html</code>', '<a href="Participant/interruption-pilot.html">Participant task</a>').
    Replace('<code>target/pilot-results.html</code>', '<a href="Researcher/pilot-results.html">Researcher dashboard</a>')
$start = @"
<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>DyUI | Pilot field guide</title>
<style>
body{margin:3em auto;padding:0 5%;max-width:49em;color:#132f40;font:17px/1.55 system-ui}
a,h3{color:#006962}h1,h2,h3{line-height:1.2;text-wrap:balance;break-after:avoid}
h3{margin-top:2em;border-top:1px solid #aac6be;padding-top:1em;font-size:1.35em}
li{margin:.65em 0}blockquote,aside{background:#edf6f2;border-left:4px solid #006962;margin:1.3em 0;padding:.35em 1em}
code{overflow-wrap:anywhere}pre{white-space:pre-wrap}table{border-collapse:collapse}
th,td{border-bottom:1px solid #aac6be;text-align:left;padding:.6em;vertical-align:top}
@media print{body{margin:0;padding:0;font-size:10pt}blockquote,tr{break-inside:avoid}}
</style><body><aside><b>Researcher rehearsal kit</b> · Extract all files before opening. Complete the consent template and confirm local review arrangements before recruiting.</aside>
$guide</body></html>
"@
$files = @{
    'Participant/interruption-pilot.html' = 'target/interruption-pilot.html'
    'Participant/consent-form.docx' = 'docs/pilot/consent-form.docx'
    'Participant/participant-instructions.docx' = 'docs/pilot/participant-instructions.docx'
    'Researcher/pilot-results.html' = 'target/pilot-results.html'
}
foreach ($path in $files.Values) {
    if (!(Test-Path -LiteralPath $path -PathType Leaf)) { throw "Missing $path. Run npm run pilot first." }
}
$destination = Join-Path (Get-Location) 'target/human-pilot-kit.zip'
$stream = [IO.File]::Open($destination, [IO.FileMode]::Create)
try {
    $zip = [IO.Compression.ZipArchive]::new($stream, [IO.Compression.ZipArchiveMode]::Create)
    try {
        foreach ($entry in $files.GetEnumerator()) {
            $source = (Resolve-Path -LiteralPath $entry.Value).Path
            [void][IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip,$source,$entry.Key)
        }
        foreach ($item in @{'START-HERE.html'=$start; 'Researcher/allocation-template.csv'=$blank}.GetEnumerator()) {
            $writer = [IO.StreamWriter]::new($zip.CreateEntry($item.Key).Open())
            try { $writer.WriteLine($item.Value) } finally { $writer.Dispose() }
        }
    } finally { $zip.Dispose() }
} finally { $stream.Dispose() }
Write-Output "Extract $destination and open START-HERE.html."
