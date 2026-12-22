param([Parameter(Mandatory)][ValidateSet('real-browser','browser-request','browser-runtime','browser-source-maps')][string]$Journey)
$ErrorActionPreference = 'Stop'
if ($env:REA_RUNNER_ENVIRONMENT -ne 'github-hosted' -or $env:RUNNER_OS -ne 'Windows') {
    throw 'Only supported on disposable GitHub-hosted Windows runners'
}
# Chrome and the verifier must both run with a genuine standard user token.
$name = 'rea' + [guid]::NewGuid().ToString('N').Substring(0, 12)
$password = ConvertTo-SecureString ([guid]::NewGuid().ToString('N') + 'aA9!') -AsPlainText -Force
$user = New-LocalUser -Name $name -Password $password
try {
    if ($user.SID -notin (Get-LocalGroupMember -SID 'S-1-5-32-545').SID) {
        Add-LocalGroupMember -SID 'S-1-5-32-545' -Member $user
    }
    $credential = [pscredential]::new("$env:COMPUTERNAME\$name", $password)
    $workspace = $env:GITHUB_WORKSPACE
    icacls.exe $workspace /grant "*$($user.SID.Value):(OI)(CI)M" | Out-Null
    if ($LASTEXITCODE) { throw 'Could not grant access to the checkout' }
    $granted = $true
    $scratch = Join-Path $workspace ".cache\$name"
    New-Item -ItemType Directory -Path $scratch -Force | Out-Null
    $stderr = Join-Path $scratch 'verifier.stderr'
    # The child inherits the runner's environment. Chrome resolves its default
    # data directory from these, and refuses remote debugging when the standard
    # user cannot read the runner's profile.
    $local = Join-Path $scratch 'AppData\Local'
    $roaming = Join-Path $scratch 'AppData\Roaming'
    New-Item -ItemType Directory -Path $local, $roaming -Force | Out-Null
    $options = @{
        FilePath = (Get-Command node.exe).Source
        Credential = $credential
        LoadUserProfile = $true
        Environment = @{
            TEMP = $scratch
            TMP = $scratch
            HOME = $scratch
            USERPROFILE = $scratch
            LOCALAPPDATA = $local
            APPDATA = $roaming
        }
        WorkingDirectory = $workspace
        WindowStyle = 'Hidden'
        ArgumentList = "scripts/verify-$Journey.mjs"
        RedirectStandardError = $stderr
        PassThru = $true
        Wait = $true
    }
    $child = Start-Process @options
    if ($child.ExitCode -ne 0) {
        # Limit diagnostic volume and keep child output out of the Actions command channel.
        $stop = [guid]::NewGuid().ToString('N')
        Write-Output "::stop-commands::$stop"
        try {
            Get-Content -LiteralPath $stderr -Tail 20 | ForEach-Object {
                Write-Output $_.Substring(0, [Math]::Min($_.Length, 512))
            }
        } finally {
            Write-Output "::${stop}::"
        }
        throw "$Journey exited with $($child.ExitCode)"
    }
} finally {
    try {
        if ($granted) {
            icacls.exe $workspace /remove:g "*$($user.SID.Value)" | Out-Null
            if ($LASTEXITCODE) { throw 'Could not remove workspace grant' }
        }
    } finally {
        Remove-LocalUser -SID $user.SID
    }
}
