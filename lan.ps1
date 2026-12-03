param([string]$Address)
$ErrorActionPreference='Stop'
Set-Location $PSScriptRoot
if (!$Address) {$Address=(node -p "Object.values(require('os').networkInterfaces()).flat().find(x=>x.family==='IPv4'&&!x.internal).address")}
New-Item -ItemType Directory -Force .lan | Out-Null

if (!(Test-Path .lan/server.pfx) -or (Get-Content .lan/address -ErrorAction SilentlyContinue) -ne $Address) {
  $rsa=[System.Security.Cryptography.RSA]::Create(2048)
  $req=[System.Security.Cryptography.X509Certificates.CertificateRequest]::new("CN=handGame LAN",$rsa,[System.Security.Cryptography.HashAlgorithmName]::SHA256,[System.Security.Cryptography.RSASignaturePadding]::Pkcs1)
  $san=[System.Security.Cryptography.X509Certificates.SubjectAlternativeNameBuilder]::new()
  $san.AddIpAddress([ipaddress]$Address)
  $san.AddDnsName('localhost')
  $req.CertificateExtensions.Add($san.Build())
  $cert=$req.CreateSelfSigned([datetimeoffset]::Now.AddDays(-1),[datetimeoffset]::Now.AddDays(60))
  [IO.File]::WriteAllBytes("$PSScriptRoot/.lan/server.pfx",$cert.Export('Pfx',''))
  [IO.File]::WriteAllBytes("$PSScriptRoot/.lan/handGame.cer",$cert.Export('Cert'))
  Set-Content .lan/address $Address
}
$env:LAN_TLS='1'
npm.cmd run dev -- --port 3443 --strictPort

