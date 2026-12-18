param(
  [string]$Root = $PSScriptRoot,
  [int]$StartPort = 8080
)

$mimeTypes = @{
  ".html"        = "text/html; charset=utf-8"
  ".css"         = "text/css; charset=utf-8"
  ".js"          = "application/javascript; charset=utf-8"
  ".json"        = "application/json; charset=utf-8"
  ".webmanifest" = "application/manifest+json; charset=utf-8"
  ".svg"         = "image/svg+xml"
  ".png"         = "image/png"
  ".jpg"         = "image/jpeg"
  ".ico"         = "image/x-icon"
}

$rootFull = [System.IO.Path]::GetFullPath($Root)
$cloudRoot = Join-Path $rootFull ".cloud-data\accounts"
$socialRoot = Join-Path $rootFull ".cloud-data\social"
if (-not (Test-Path -LiteralPath $cloudRoot)) {
  New-Item -ItemType Directory -Path $cloudRoot -Force | Out-Null
}
if (-not (Test-Path -LiteralPath $socialRoot)) {
  New-Item -ItemType Directory -Path $socialRoot -Force | Out-Null
}
$usersIndexFile = Join-Path $socialRoot "users.json"

function Load-UsersIndex {
  $map = @{}
  if (Test-Path -LiteralPath $usersIndexFile -PathType Leaf) {
    try {
      $obj = Get-Content -LiteralPath $usersIndexFile -Raw | ConvertFrom-Json
      foreach ($p in $obj.PSObject.Properties) {
        $map[$p.Name] = $p.Value
      }
    } catch {}
  }
  return $map
}

function Save-UsersIndex($map) {
  try { $map | ConvertTo-Json -Depth 10 | Set-Content -LiteralPath $usersIndexFile -Encoding UTF8 } catch {}
}

function Get-FriendsDoc([string]$accId) {
  $fp = Join-Path $socialRoot "$accId.friends.json"
  if (Test-Path -LiteralPath $fp -PathType Leaf) {
    try {
      $raw = Get-Content -LiteralPath $fp -Raw | ConvertFrom-Json
      return @{
        friends = @($raw.friends)
        incoming = @($raw.incoming)
        outgoing = @($raw.outgoing)
      }
    } catch {}
  }
  return @{ friends = @(); incoming = @(); outgoing = @() }
}

function Save-FriendsDoc([string]$accId, $doc) {
  $fp = Join-Path $socialRoot "$accId.friends.json"
  $doc | ConvertTo-Json -Depth 10 | Set-Content -LiteralPath $fp -Encoding UTF8
}

$script:rooms = @{}
$script:usersIndex = Load-UsersIndex

function NowMs { return [DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds() }

function Prune-Rooms {
  $now = NowMs
  $deadRooms = @()
  foreach ($code in @($script:rooms.Keys)) {
    $rm = $script:rooms[$code]
    foreach ($pidKey in @($rm.players.Keys)) {
      if (($now - $rm.players[$pidKey].lastSeen) -gt 18000) {
        $rm.players.Remove($pidKey)
      }
    }
    if ($rm.players.Count -eq 0 -and ($now - $rm.createdAt) -gt 240000) {
      $deadRooms += $code
    } elseif ($rm.players.Count -gt 0 -and -not $rm.players.ContainsKey($rm.hostId)) {
      $nextHost = @($rm.players.Keys)[0]
      $rm.hostId = $nextHost
      $rm.hostName = $rm.players[$nextHost].displayName
    }
  }
  foreach ($dc in $deadRooms) { $script:rooms.Remove($dc) }
}

function New-RoomCode {
  $chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
  for ($try = 0; $try -lt 20; $try++) {
    $c = -join (1..6 | ForEach-Object { $chars[(Get-Random -Maximum $chars.Length)] })
    if (-not $script:rooms.ContainsKey($c)) { return $c }
  }
  return "HYR$(Get-Random -Minimum 100 -Maximum 999)"
}

function Sanitize-Key([string]$v) {
  if ([string]::IsNullOrWhiteSpace($v)) { return "" }
  return [regex]::Replace($v.Trim(), '[^a-zA-Z0-9._@-]', '_')
}

function Send-Json($res, [int]$status, $obj) {
  $json = $obj | ConvertTo-Json -Depth 15 -Compress
  $bytes = [System.Text.Encoding]::UTF8.GetBytes($json)
  $res.StatusCode = $status
  $res.ContentType = "application/json; charset=utf-8"
  $res.ContentLength64 = $bytes.Length
  $res.OutputStream.Write($bytes, 0, $bytes.Length)
  $res.Close()
}

function Read-Body($req) {
  $sr = New-Object System.IO.StreamReader($req.InputStream, [System.Text.Encoding]::UTF8)
  $raw = $sr.ReadToEnd()
  $sr.Close()
  if ([string]::IsNullOrWhiteSpace($raw)) { return $null }
  return $raw | ConvertFrom-Json
}

$listener = $null
$boundPort = 0

for ($p = $StartPort; $p -lt ($StartPort + 15); $p++) {
  $cand = New-Object System.Net.HttpListener
  $cand.Prefixes.Add("http://localhost:$p/")
  $cand.Prefixes.Add("http://127.0.0.1:$p/")
  try {
    $cand.Start()
    $listener = $cand
    $boundPort = $p
    break
  } catch {
    try { $cand.Close() } catch {}
  }
}

if (-not $listener) {
  Write-Error "Could not bind any localhost port starting at $StartPort"
  exit 1
}

Write-Output "SERVER_READY: http://localhost:$boundPort/ (serving $rootFull + Cloud Sync API)"
[Console]::Out.Flush()

try {
  while ($listener.IsListening) {
    $ctx = $listener.GetContext()
    $req = $ctx.Request
    $res = $ctx.Response
    $res.Headers["Cache-Control"] = "no-store, no-cache, must-revalidate"
    $res.Headers["Pragma"] = "no-cache"
    $res.Headers["Access-Control-Allow-Origin"] = "*"
    $res.Headers["Access-Control-Allow-Methods"] = "GET, POST, DELETE, OPTIONS"
    $res.Headers["Access-Control-Allow-Headers"] = "Content-Type"

    if ($req.HttpMethod -eq "OPTIONS") {
      $res.StatusCode = 204
      $res.Close()
      continue
    }

    $reqPath = [Uri]::UnescapeDataString($req.Url.AbsolutePath)

    # ---- Cloud Account & Cloud Save REST Endpoints (/api/*) ----
    if ($reqPath.StartsWith("/api/")) {
      try {
        if ($reqPath -eq "/api/health" -and $req.HttpMethod -eq "GET") {
          Send-Json $res 200 @{ ok = $true; service = "TrailsOfGodsCloud"; version = 2; appVersion = "v0.9.7-pre" }
          continue
        }

        if ($reqPath -eq "/api/account/link" -and $req.HttpMethod -eq "POST") {
          $body = Read-Body $req
          $accId = Sanitize-Key $body.accountId
          if (-not $accId) { Send-Json $res 400 @{ ok = $false; error = "Missing accountId" }; continue }
          $accDir = Join-Path $cloudRoot $accId
          $savesDir = Join-Path $accDir "saves"
          if (-not (Test-Path -LiteralPath $savesDir)) {
            New-Item -ItemType Directory -Path $savesDir -Force | Out-Null
          }
          $cleanUser = ([regex]::Replace($(if ($body.username) { "$($body.username)" } else { "$($body.displayName)" }), '[^a-zA-Z0-9_]', '')).ToLowerInvariant()
          if ([string]::IsNullOrWhiteSpace($cleanUser)) { $cleanUser = "hero_" + $accId.Substring([Math]::Max(0, $accId.Length - 4)) }
          $nowMs = NowMs
          $metaPath = Join-Path $accDir "profile.json"
          $meta = @{
            accountId = $accId
            provider = if ($body.provider) { "$($body.provider)" } else { "cloud" }
            displayName = if ($body.displayName) { "$($body.displayName)" } else { $accId }
            username = $cleanUser
            avatarIcon = if ($body.avatarIcon) { "$($body.avatarIcon)" } else { "🗡️" }
            tunicColor = if ($body.tunicColor) { "$($body.tunicColor)" } else { "#238be0" }
            heroTitle = if ($body.heroTitle) { "$($body.heroTitle)" } else { "Champion of Hyrule" }
            email = if ($body.email) { "$($body.email)" } else { "" }
            googleSub = if ($body.googleSub) { "$($body.googleSub)" } else { "" }
            oauthVerified = [bool]$body.oauthVerified
            updatedAt = $nowMs
            lastSeenAt = $nowMs
          }
          $meta | ConvertTo-Json -Depth 5 | Set-Content -LiteralPath $metaPath -Encoding UTF8
          $script:usersIndex[$accId] = $meta
          Save-UsersIndex $script:usersIndex
          Send-Json $res 200 @{ ok = $true; profile = $meta }
          continue
        }

        # ---- Social & Friends REST Endpoints (/api/friends/*) ----
        if ($reqPath -eq "/api/friends/list" -and $req.HttpMethod -eq "GET") {
          $accId = Sanitize-Key $req.QueryString["accountId"]
          if (-not $accId) { Send-Json $res 400 @{ ok = $false; error = "Missing accountId" }; continue }
          Prune-Rooms
          $nowMs = NowMs
          if ($script:usersIndex.ContainsKey($accId)) { $script:usersIndex[$accId].lastSeenAt = $nowMs }
          $doc = Get-FriendsDoc $accId
          $roomByPlayer = @{}
          foreach ($code in $script:rooms.Keys) {
            $rm = $script:rooms[$code]
            foreach ($pidKey in $rm.players.Keys) { $roomByPlayer[$pidKey] = $code }
          }
          $friendsOut = @()
          foreach ($fid in $doc.friends) {
            $u = $script:usersIndex["$fid"]
            if ($u) {
              $friendsOut += @{
                accountId = $u.accountId
                username = $u.username
                displayName = $u.displayName
                avatarIcon = $u.avatarIcon
                tunicColor = $u.tunicColor
                heroTitle = $u.heroTitle
                online = ($nowMs - [int64]($u.lastSeenAt)) -lt 35000 -or $roomByPlayer.ContainsKey($u.accountId)
                roomCode = if ($roomByPlayer.ContainsKey($u.accountId)) { $roomByPlayer[$u.accountId] } else { "" }
              }
            }
          }
          $inOut = @()
          foreach ($reqId in $doc.incoming) {
            $u = $script:usersIndex["$reqId"]
            $inOut += @{
              accountId = "$reqId"
              username = if ($u) { $u.username } else { "$reqId" }
              displayName = if ($u) { $u.displayName } else { "$reqId" }
              avatarIcon = if ($u) { $u.avatarIcon } else { "🗡️" }
            }
          }
          $outList = @()
          foreach ($oid in $doc.outgoing) {
            $u = $script:usersIndex["$oid"]
            $outList += @{
              accountId = "$oid"
              username = if ($u) { $u.username } else { "$oid" }
              displayName = if ($u) { $u.displayName } else { "$oid" }
            }
          }
          Send-Json $res 200 @{ ok = $true; friends = $friendsOut; incoming = $inOut; outgoing = $outList }
          continue
        }

        if ($reqPath -eq "/api/friends/request" -and $req.HttpMethod -eq "POST") {
          $body = Read-Body $req
          $fromId = Sanitize-Key $body.fromAccountId
          $q = ("" + $body.targetQuery).Trim().TrimStart("@").ToLowerInvariant()
          if (-not $fromId -or -not $q) { Send-Json $res 400 @{ ok = $false; error = "Enter a @username or Account ID." }; continue }

          # Find matching user in usersIndex
          $targetId = $null
          foreach ($k in $script:usersIndex.Keys) {
            $u = $script:usersIndex[$k]
            $uName = ("" + $u.username).ToLowerInvariant()
            $dName = ("" + $u.displayName).ToLowerInvariant()
            if ($k.ToLowerInvariant() -eq $q -or $uName -eq $q -or $dName -eq $q) {
              $targetId = $k
              break
            }
          }
          if (-not $targetId) {
            Send-Json $res 404 @{ ok = $false; error = "No Hero '@$q' found on server. Ensure they activated their profile!" }
            continue
          }
          if ($targetId -eq $fromId) {
            Send-Json $res 400 @{ ok = $false; error = "You cannot add yourself as a friend." }
            continue
          }
          $fromDoc = Get-FriendsDoc $fromId
          $tgtDoc = Get-FriendsDoc $targetId
          if ($fromDoc.friends -contains $targetId) {
            Send-Json $res 200 @{ ok = $true; status = "already_friends" }
            continue
          }
          if ($fromDoc.incoming -contains $targetId) {
            $fromDoc.incoming = @($fromDoc.incoming | Where-Object { $_ -ne $targetId })
            $tgtDoc.outgoing = @($tgtDoc.outgoing | Where-Object { $_ -ne $fromId })
            if ($fromDoc.friends -notcontains $targetId) { $fromDoc.friends += $targetId }
            if ($tgtDoc.friends -notcontains $fromId) { $tgtDoc.friends += $fromId }
            Save-FriendsDoc $fromId $fromDoc
            Save-FriendsDoc $targetId $tgtDoc
            Send-Json $res 200 @{ ok = $true; status = "accepted" }
            continue
          }
          if ($tgtDoc.incoming -notcontains $fromId) { $tgtDoc.incoming += $fromId }
          if ($fromDoc.outgoing -notcontains $targetId) { $fromDoc.outgoing += $targetId }
          Save-FriendsDoc $fromId $fromDoc
          Save-FriendsDoc $targetId $tgtDoc
          Send-Json $res 200 @{ ok = $true; status = "requested"; targetName = $script:usersIndex[$targetId].displayName }
          continue
        }

        if ($reqPath -eq "/api/friends/respond" -and $req.HttpMethod -eq "POST") {
          $body = Read-Body $req
          $accId = Sanitize-Key $body.accountId
          $fromId = Sanitize-Key $body.fromAccountId
          $accept = [bool]$body.accept
          if (-not $accId -or -not $fromId) { Send-Json $res 400 @{ ok = $false; error = "Missing params" }; continue }
          $accDoc = Get-FriendsDoc $accId
          $fromDoc = Get-FriendsDoc $fromId
          $accDoc.incoming = @($accDoc.incoming | Where-Object { $_ -ne $fromId })
          $fromDoc.outgoing = @($fromDoc.outgoing | Where-Object { $_ -ne $accId })
          if ($accept) {
            if ($accDoc.friends -notcontains $fromId) { $accDoc.friends += $fromId }
            if ($fromDoc.friends -notcontains $accId) { $fromDoc.friends += $accId }
          }
          Save-FriendsDoc $accId $accDoc
          Save-FriendsDoc $fromId $fromDoc
          Send-Json $res 200 @{ ok = $true; accepted = $accept }
          continue
        }

        if ($reqPath -eq "/api/friends/remove" -and $req.HttpMethod -eq "POST") {
          $body = Read-Body $req
          $accId = Sanitize-Key $body.accountId
          $fid = Sanitize-Key $body.friendId
          if (-not $accId -or -not $fid) { Send-Json $res 400 @{ ok = $false; error = "Missing params" }; continue }
          $d1 = Get-FriendsDoc $accId
          $d2 = Get-FriendsDoc $fid
          $d1.friends = @($d1.friends | Where-Object { $_ -ne $fid })
          $d2.friends = @($d2.friends | Where-Object { $_ -ne $accId })
          Save-FriendsDoc $accId $d1
          Save-FriendsDoc $fid $d2
          Send-Json $res 200 @{ ok = $true }
          continue
        }

        # ---- Online Co-op Hosting, Lobby Browser & Sync (/api/mp/*) ----
        if ($reqPath -eq "/api/mp/host" -and $req.HttpMethod -eq "POST") {
          $body = Read-Body $req
          $accId = Sanitize-Key $body.accountId
          if (-not $accId) { Send-Json $res 400 @{ ok = $false; error = "Missing accountId" }; continue }
          Prune-Rooms
          $code = New-RoomCode
          $nowMs = NowMs
          $prof = $body.profile
          $players = @{}
          $players[$accId] = @{
            accountId = $accId
            displayName = if ($prof -and $prof.displayName) { "$($prof.displayName)" } else { "Host Hero" }
            username = if ($prof -and $prof.username) { "$($prof.username)" } else { "host" }
            avatarIcon = if ($prof -and $prof.avatarIcon) { "$($prof.avatarIcon)" } else { "👑" }
            tunicColor = if ($prof -and $prof.tunicColor) { "$($prof.tunicColor)" } else { "#238be0" }
            region = if ($body.region) { "$($body.region)" } else { "cavern" }
            x = 0; y = 0; flyZ = 0; angle = 0; hp = 20; maxHp = 20
            attacking = $false; shielding = $false; flying = $false
            lastSeen = $nowMs
          }
          $room = @{
            code = $code
            name = if ($body.roomName) { "$($body.roomName)" } else { "Hyrule Expedition" }
            hostId = $accId
            hostName = $players[$accId].displayName
            hostAvatar = $players[$accId].avatarIcon
            isPublic = if ($null -eq $body.isPublic) { $true } else { [bool]$body.isPublic }
            maxPlayers = if ($body.maxPlayers) { [Math]::Max(2, [Math]::Min(8, [int]$body.maxPlayers)) } else { 4 }
            createdAt = $nowMs
            seq = 0
            events = @()
            chat = @()
            players = $players
            sharedWorld = @{
              region = if ($body.region) { "$($body.region)" } else { "cavern" }
              defeatedBossIds = @()
              collectedShards = @()
              collectedTraces = @()
              gameCompleted = $false
            }
          }
          $script:rooms[$code] = $room
          Send-Json $res 200 @{
            ok = $true
            room = @{
              code = $room.code; name = $room.name; hostId = $room.hostId; hostName = $room.hostName
              maxPlayers = $room.maxPlayers; isPublic = $room.isPublic; playerCount = $room.players.Count
              region = $room.sharedWorld.region
            }
          }
          continue
        }

        if ($reqPath -eq "/api/mp/rooms" -and $req.HttpMethod -eq "GET") {
          $accId = Sanitize-Key $req.QueryString["accountId"]
          Prune-Rooms
          $fDoc = if ($accId) { Get-FriendsDoc $accId } else { @{ friends = @() } }
          $list = @()
          foreach ($code in $script:rooms.Keys) {
            $rm = $script:rooms[$code]
            $isFriendRoom = $fDoc.friends -contains $rm.hostId
            if ($rm.isPublic -or $isFriendRoom -or $rm.hostId -eq $accId) {
              $list += @{
                code = $rm.code
                name = $rm.name
                hostId = $rm.hostId
                hostName = $rm.hostName
                hostAvatar = $rm.hostAvatar
                isPublic = $rm.isPublic
                isFriend = $isFriendRoom
                playerCount = $rm.players.Count
                maxPlayers = $rm.maxPlayers
                region = $rm.sharedWorld.region
                gameCompleted = $rm.sharedWorld.gameCompleted
              }
            }
          }
          Send-Json $res 200 @{ ok = $true; rooms = $list }
          continue
        }

        if ($reqPath -eq "/api/mp/join" -and $req.HttpMethod -eq "POST") {
          $body = Read-Body $req
          $code = ("" + $body.code).Trim().ToUpperInvariant()
          $accId = Sanitize-Key $body.accountId
          Prune-Rooms
          if (-not $code -or -not $script:rooms.ContainsKey($code)) {
            Send-Json $res 404 @{ ok = $false; error = "Server room '$code' not found or closed." }
            continue
          }
          $rm = $script:rooms[$code]
          if (-not $rm.players.ContainsKey($accId) -and $rm.players.Count -ge $rm.maxPlayers) {
            Send-Json $res 409 @{ ok = $false; error = "Server room '$code' is full ($($rm.maxPlayers)/$($rm.maxPlayers))." }
            continue
          }
          $prof = $body.profile
          $rm.players[$accId] = @{
            accountId = $accId
            displayName = if ($prof -and $prof.displayName) { "$($prof.displayName)" } else { "Hero Ally" }
            username = if ($prof -and $prof.username) { "$($prof.username)" } else { "ally" }
            avatarIcon = if ($prof -and $prof.avatarIcon) { "$($prof.avatarIcon)" } else { "🗡️" }
            tunicColor = if ($prof -and $prof.tunicColor) { "$($prof.tunicColor)" } else { "#2ea864" }
            region = $rm.sharedWorld.region
            x = 0; y = 0; flyZ = 0; angle = 0; hp = 20; maxHp = 20
            attacking = $false; shielding = $false; flying = $false
            lastSeen = NowMs
          }
          Send-Json $res 200 @{
            ok = $true
            room = @{
              code = $rm.code; name = $rm.name; hostId = $rm.hostId; hostName = $rm.hostName
              maxPlayers = $rm.maxPlayers; isPublic = $rm.isPublic; playerCount = $rm.players.Count
              region = $rm.sharedWorld.region; sharedWorld = $rm.sharedWorld
            }
          }
          continue
        }

        if ($reqPath -eq "/api/mp/sync" -and $req.HttpMethod -eq "POST") {
          $body = Read-Body $req
          $code = ("" + $body.code).Trim().ToUpperInvariant()
          $accId = Sanitize-Key $body.accountId
          Prune-Rooms
          if (-not $code -or -not $script:rooms.ContainsKey($code)) {
            Send-Json $res 404 @{ ok = $false; error = "Room ended" }
            continue
          }
          $rm = $script:rooms[$code]
          $nowMs = NowMs
          if ($script:usersIndex.ContainsKey($accId)) { $script:usersIndex[$accId].lastSeenAt = $nowMs }

          $ps = $body.playerState
          if ($ps) {
            $rm.players[$accId] = @{
              accountId = $accId
              displayName = if ($ps.displayName) { "$($ps.displayName)" } else { "Ally" }
              username = if ($ps.username) { "$($ps.username)" } else { "ally" }
              avatarIcon = if ($ps.avatarIcon) { "$($ps.avatarIcon)" } else { "🗡️" }
              tunicColor = if ($ps.tunicColor) { "$($ps.tunicColor)" } else { "#2ea864" }
              region = if ($ps.region) { "$($ps.region)" } else { "hyrule" }
              x = [double]$ps.x; y = [double]$ps.y; flyZ = [double]$ps.flyZ; angle = [double]$ps.angle
              hp = [double]$ps.hp; maxHp = [double]$ps.maxHp
              attacking = [bool]$ps.attacking; shielding = [bool]$ps.shielding; flying = [bool]$ps.flying
              swordBroken = [bool]$ps.swordBroken
              lastSeen = $nowMs
            }
          }

          $wp = $body.worldPatch
          if ($wp) {
            if ($accId -eq $rm.hostId -and $wp.region) { $rm.sharedWorld.region = "$($wp.region)" }
            if ($wp.gameCompleted) { $rm.sharedWorld.gameCompleted = $true }
            if ($wp.defeatedBossIds) {
              foreach ($bid in $wp.defeatedBossIds) {
                if ($rm.sharedWorld.defeatedBossIds -notcontains "$bid") { $rm.sharedWorld.defeatedBossIds += "$bid" }
              }
            }
            if ($wp.collectedShards) {
              foreach ($sid in $wp.collectedShards) {
                if ($rm.sharedWorld.collectedShards -notcontains "$sid") { $rm.sharedWorld.collectedShards += "$sid" }
              }
            }
            if ($wp.collectedTraces) {
              foreach ($tid in $wp.collectedTraces) {
                if ($rm.sharedWorld.collectedTraces -notcontains "$tid") { $rm.sharedWorld.collectedTraces += "$tid" }
              }
            }
          }

          if ($body.events) {
            foreach ($ev in $body.events) {
              $rm.seq++
              $evObj = @{ seq = $rm.seq; from = $accId; type = "$($ev.type)"; payload = $ev.payload; ts = $nowMs }
              $rm.events += $evObj
              if ($ev.type -eq "chat" -and $ev.payload -and $ev.payload.text) {
                $rm.chat += @{
                  from = $accId
                  name = if ($ps -and $ps.displayName) { "$($ps.displayName)" } else { "Hero" }
                  avatar = if ($ps -and $ps.avatarIcon) { "$($ps.avatarIcon)" } else { "🗡️" }
                  text = "$($ev.payload.text)"
                  ts = $nowMs
                }
                if ($rm.chat.Count -gt 30) { $rm.chat = @($rm.chat | Select-Object -Last 30) }
              }
            }
            if ($rm.events.Count -gt 90) { $rm.events = @($rm.events | Select-Object -Last 90) }
          }

          $sinceSeq = if ($body.sinceSeq) { [int]$body.sinceSeq } else { 0 }
          $newEvents = @($rm.events | Where-Object { $_.seq -gt $sinceSeq -and $_.from -ne $accId })
          $peers = @($rm.players.Values | Where-Object { $_.accountId -ne $accId })

          Send-Json $res 200 @{
            ok = $true
            code = $rm.code
            hostId = $rm.hostId
            isHost = ($rm.hostId -eq $accId)
            seq = $rm.seq
            peers = $peers
            events = $newEvents
            chat = $rm.chat
            sharedWorld = $rm.sharedWorld
          }
          continue
        }

        if ($reqPath -eq "/api/mp/leave" -and $req.HttpMethod -eq "POST") {
          $body = Read-Body $req
          $code = ("" + $body.code).Trim().ToUpperInvariant()
          $accId = Sanitize-Key $body.accountId
          if ($code -and $script:rooms.ContainsKey($code)) {
            $rm = $script:rooms[$code]
            $rm.players.Remove($accId)
            if ($rm.players.Count -eq 0) { $script:rooms.Remove($code) }
          }
          Send-Json $res 200 @{ ok = $true }
          continue
        }

        if ($reqPath -eq "/api/saves" -and $req.HttpMethod -eq "GET") {
          $accId = Sanitize-Key $req.QueryString["accountId"]
          if (-not $accId) { Send-Json $res 400 @{ ok = $false; error = "Missing accountId" }; continue }
          $savesDir = Join-Path (Join-Path $cloudRoot $accId) "saves"
          $list = @()
          if (Test-Path -LiteralPath $savesDir) {
            foreach ($f in (Get-ChildItem -LiteralPath $savesDir -Filter "*.json")) {
              try {
                $obj = Get-Content -LiteralPath $f.FullName -Raw | ConvertFrom-Json
                $list += @{
                  slot = $obj.slot
                  updatedAt = $obj.updatedAt
                  summary = $obj.summary
                }
              } catch {}
            }
          }
          Send-Json $res 200 @{ ok = $true; accountId = $accId; saves = $list }
          continue
        }

        if ($reqPath -eq "/api/save" -and $req.HttpMethod -eq "GET") {
          $accId = Sanitize-Key $req.QueryString["accountId"]
          $slot = Sanitize-Key $req.QueryString["slot"]
          if (-not $accId -or -not $slot) { Send-Json $res 400 @{ ok = $false; error = "Missing params" }; continue }
          $file = Join-Path (Join-Path (Join-Path $cloudRoot $accId) "saves") "$slot.json"
          if (-not (Test-Path -LiteralPath $file -PathType Leaf)) {
            Send-Json $res 404 @{ ok = $false; error = "Save slot not found" }
            continue
          }
          $raw = Get-Content -LiteralPath $file -Raw
          $bytes = [System.Text.Encoding]::UTF8.GetBytes($raw)
          $res.StatusCode = 200
          $res.ContentType = "application/json; charset=utf-8"
          $res.ContentLength64 = $bytes.Length
          $res.OutputStream.Write($bytes, 0, $bytes.Length)
          $res.Close()
          continue
        }

        if ($reqPath -eq "/api/save" -and $req.HttpMethod -eq "POST") {
          $body = Read-Body $req
          $accId = Sanitize-Key $body.accountId
          $slot = Sanitize-Key $body.slot
          if (-not $accId -or -not $slot -or -not $body.data) {
            Send-Json $res 400 @{ ok = $false; error = "Missing save payload" }
            continue
          }
          $savesDir = Join-Path (Join-Path $cloudRoot $accId) "saves"
          if (-not (Test-Path -LiteralPath $savesDir)) {
            New-Item -ItemType Directory -Path $savesDir -Force | Out-Null
          }
          $record = @{
            ok = $true
            accountId = $accId
            slot = $slot
            updatedAt = if ($body.updatedAt) { [int64]$body.updatedAt } else { [DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds() }
            summary = $body.summary
            data = $body.data
          }
          $file = Join-Path $savesDir "$slot.json"
          $record | ConvertTo-Json -Depth 15 | Set-Content -LiteralPath $file -Encoding UTF8
          Send-Json $res 200 @{ ok = $true; accountId = $accId; slot = $slot; updatedAt = $record.updatedAt }
          continue
        }

        if ($reqPath -eq "/api/save" -and $req.HttpMethod -eq "DELETE") {
          $accId = Sanitize-Key $req.QueryString["accountId"]
          $slot = Sanitize-Key $req.QueryString["slot"]
          if (-not $accId -or -not $slot) { Send-Json $res 400 @{ ok = $false; error = "Missing params" }; continue }
          $file = Join-Path (Join-Path (Join-Path $cloudRoot $accId) "saves") "$slot.json"
          if (Test-Path -LiteralPath $file -PathType Leaf) {
            Remove-Item -LiteralPath $file -Force
          }
          Send-Json $res 200 @{ ok = $true; deleted = $slot }
          continue
        }

        Send-Json $res 404 @{ ok = $false; error = "Unknown endpoint" }
        continue
      } catch {
        Send-Json $res 500 @{ ok = $false; error = "$($_.Exception.Message)" }
        continue
      }
    }

    # ---- Static App Assets + Service Worker ----
    if ($reqPath -eq "/" -or $reqPath -eq "") { $reqPath = "/index.html" }
    $rel = $reqPath.TrimStart('/').Replace('/', '\')
    $full = [System.IO.Path]::GetFullPath((Join-Path $rootFull $rel))

    if (-not $full.StartsWith($rootFull, [StringComparison]::OrdinalIgnoreCase) -or -not (Test-Path -LiteralPath $full -PathType Leaf)) {
      $res.StatusCode = 404
      $msg = [System.Text.Encoding]::UTF8.GetBytes("Not Found")
      $res.OutputStream.Write($msg, 0, $msg.Length)
      $res.Close()
      continue
    }

    $ext = [System.IO.Path]::GetExtension($full).ToLowerInvariant()
    $res.ContentType = if ($mimeTypes.ContainsKey($ext)) { $mimeTypes[$ext] } else { "application/octet-stream" }
    $fileInfo = Get-Item -LiteralPath $full
    $lastWrite = $fileInfo.LastWriteTimeUtc
    $res.Headers["Last-Modified"] = $lastWrite.ToString("R")
    $res.Headers["ETag"] = '"' + $lastWrite.Ticks.ToString("x") + "-" + $fileInfo.Length.ToString("x") + '"'
    $res.StatusCode = 200
    if ($req.HttpMethod -eq "HEAD") {
      $res.ContentLength64 = $fileInfo.Length
      $res.Close()
      continue
    }
    $bytes = [System.IO.File]::ReadAllBytes($full)
    $res.ContentLength64 = $bytes.Length
    $res.OutputStream.Write($bytes, 0, $bytes.Length)
    $res.Close()
  }
} finally {
  $listener.Stop()
  $listener.Close()
}
