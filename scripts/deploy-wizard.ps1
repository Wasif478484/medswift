# Interactive deployment wizard for MedSwift.
# Run from the repo root in PowerShell. Secrets are read with Read-Host -AsSecureString
# and applied through the Vercel CLI; they are never printed.

$ErrorActionPreference = 'Stop'

function Require-Command($name) {
  if (-not (Get-Command $name -ErrorAction SilentlyContinue)) {
    throw "$name is required but was not found."
  }
}

Require-Command vercel
Require-Command npm

$secure = Read-Host 'Neon DATABASE_URL' -AsSecureString
$databaseUrl = [Runtime.InteropServices.Marshal]::PtrToStringAuto([Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure))

$authSecret = Read-Host 'AUTH_SECRET (leave blank to generate)'
if (-not $authSecret) {
  $authSecret = [Convert]::ToBase64String((New-Object Security.Cryptography.RNGCryptoServiceProvider).GetBytes(32))
  Write-Host 'Generated AUTH_SECRET.'
}

$secure = Read-Host 'Resend API key (optional)' -AsSecureString
$resend = [Runtime.InteropServices.Marshal]::PtrToStringAuto([Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure))

$secure = Read-Host 'Vercel Blob token (optional)' -AsSecureString
$blob = [Runtime.InteropServices.Marshal]::PtrToStringAuto([Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure))

$env:DATABASE_URL = $databaseUrl
npm run db:seed

"Value" | Out-Null
echo $databaseUrl | vercel env add DATABASE_URL production
echo $authSecret | vercel env add AUTH_SECRET production
echo 'true' | vercel env add AUTH_TRUST_HOST production
if ($resend) { echo $resend | vercel env add RESEND_API_KEY production }
if ($blob) { echo $blob | vercel env add BLOB_READ_WRITE_TOKEN production }

vercel --prod --yes
Write-Host 'Deployment finished. Check the URL above.'