# Builds one production jar that contains the Angular site + Spring Boot API.
# Usage (PowerShell, from the repo root):   .\build-prod.ps1
# Result: backend\target\logitrack-backend-1.0.0.jar   ->  java -jar backend\target\logitrack-backend-1.0.0.jar
$ErrorActionPreference = 'Stop'
$env:NG_CLI_ANALYTICS = 'false'

Push-Location "$PSScriptRoot\frontend"
try {
    if (-not (Test-Path node_modules)) {
        npm ci --no-audit --no-fund
        if ($LASTEXITCODE -ne 0) { throw 'npm ci failed' }
    }
    npx ng build --configuration production
    if ($LASTEXITCODE -ne 0) { throw 'Angular build failed' }
    # robocopy handles long Windows paths; exit codes 0-7 mean success
    robocopy dist\frontend\browser ..\backend\src\main\resources\static /MIR /NJH /NJS /NFL /NDL | Out-Null
    if ($LASTEXITCODE -ge 8) { throw 'Copying the Angular build failed' }
}
finally { Pop-Location }

Push-Location "$PSScriptRoot\backend"
try {
    # the Maven wrapper breaks on user folders with spaces (C:\Users\First Last) - use the short path
    if (-not $env:MAVEN_USER_HOME) {
        $short = (New-Object -ComObject Scripting.FileSystemObject).GetFolder($env:USERPROFILE).ShortPath
        $env:MAVEN_USER_HOME = "$short\.m2"
    }
    .\mvnw.cmd -B -q -DskipTests package
    if ($LASTEXITCODE -ne 0) { throw 'Maven package failed' }
}
finally { Pop-Location }

Write-Host "Done: backend\target\logitrack-backend-1.0.0.jar" -ForegroundColor Green
