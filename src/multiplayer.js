(function () {
  "use strict";

  class ZeldaMultiplayerManager {
    constructor() {
      this.mode = "offline"; // "offline" | "hosting" | "joined"
      this.roomCode = "";
      this.roomName = "";
      this.hostId = "";
      this.isHost = false;
      this.peers = new Map();
      this.publicRooms = [];
      this.friends = [];
      this.incomingRequests = [];
      this.outgoingRequests = [];
      this.chatLog = [];
      this.pendingEvents = [];
      this.lastSeq = 0;
      this.syncTimer = 0;
      this.friendsPollTimer = 0;
      this.inFlight = false;
      this.listeners = new Set();
      this.sharedWorld = null;
      this.pendingInviteCode = "";

      try {
        const params = new URLSearchParams(window.location.search || "");
        const rm = (params.get("room") || "").trim().toUpperCase();
        if (rm) this.pendingInviteCode = rm;
      } catch (_) {}

      this.bc = null;
      if (typeof BroadcastChannel !== "undefined") {
        try {
          this.bc = new BroadcastChannel("trails_of_gods_mp_v1");
          this.bc.onmessage = (e) => this.handleBroadcast(e.data);
        } catch (_) {}
      }
    }

    onChange(fn) {
      this.listeners.add(fn);
      return () => this.listeners.delete(fn);
    }

    emit() {
      for (const fn of this.listeners) {
        try { fn(this); } catch (_) {}
      }
    }

    apiUrl(path) {
      return window.ZeldaCloud ? window.ZeldaCloud.getApiUrl(path) : path;
    }

    getProfile() {
      return (window.ZeldaCloud && window.ZeldaCloud.profile) || {
        accountId: "local_hero",
        displayName: "Hero",
        username: "hero",
        avatarIcon: "🗡️",
        tunicColor: "#238be0"
      };
    }

    async ensureRegisteredOnServer() {
      const p = this.getProfile();
      try {
        await fetch(this.apiUrl("/api/account/link"), {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(p)
        });
      } catch (_) {}
    }

    async hostServer({ roomName, maxPlayers = 4, isPublic = true, region = "hyrule" }) {
      await this.ensureRegisteredOnServer();
      const prof = this.getProfile();
      try {
        const res = await fetch(this.apiUrl("/api/mp/host"), {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            accountId: prof.accountId,
            profile: prof,
            roomName: (roomName || `${prof.displayName}'s Hyrule`).trim(),
            maxPlayers,
            isPublic,
            region
          })
        });
        const data = await res.json();
        if (!res.ok || !data.ok) return { ok: false, error: data.error || "Could not create room." };
        this.mode = "hosting";
        this.roomCode = data.room.code;
        this.roomName = data.room.name;
        this.hostId = data.room.hostId;
        this.isHost = true;
        this.lastSeq = 0;
        this.peers.clear();
        this.chatLog = [{ name: "System", avatar: "✨", text: `Hosting server [${this.roomCode}]! Share code or link with friends.` }];
        this.emit();
        return { ok: true, room: data.room };
      } catch (err) {
        return { ok: false, error: "Multiplayer server offline. Start via server.ps1 or configured Cloud URL." };
      }
    }

    async joinRoom(code) {
      const clean = String(code || "").trim().toUpperCase();
      if (!clean) return { ok: false, error: "Enter a 6-character Room Code." };
      await this.ensureRegisteredOnServer();
      const prof = this.getProfile();
      try {
        const res = await fetch(this.apiUrl("/api/mp/join"), {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ code: clean, accountId: prof.accountId, profile: prof })
        });
        const data = await res.json();
        if (!res.ok || !data.ok) return { ok: false, error: data.error || "Could not join server." };
        this.mode = "joined";
        this.roomCode = data.room.code;
        this.roomName = data.room.name;
        this.hostId = data.room.hostId;
        this.isHost = this.hostId === prof.accountId;
        this.sharedWorld = data.room.sharedWorld || null;
        this.lastSeq = 0;
        this.peers.clear();
        this.chatLog = [{ name: "System", avatar: "🌐", text: `Joined ${this.roomName} [${this.roomCode}]!` }];
        this.emit();
        return { ok: true, room: data.room };
      } catch (_) {
        return { ok: false, error: "Could not reach Multiplayer server." };
      }
    }

    async leaveRoom() {
      const code = this.roomCode;
      const prof = this.getProfile();
      this.mode = "offline";
      this.roomCode = "";
      this.roomName = "";
      this.isHost = false;
      this.peers.clear();
      this.emit();
      if (code) {
        try {
          await fetch(this.apiUrl("/api/mp/leave"), {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ code, accountId: prof.accountId })
          });
        } catch (_) {}
      }
    }

    async refreshPublicRooms() {
      const prof = this.getProfile();
      try {
        const res = await fetch(this.apiUrl(`/api/mp/rooms?accountId=${encodeURIComponent(prof.accountId)}`));
        const data = await res.json();
        if (res.ok && data.ok) {
          this.publicRooms = data.rooms || [];
          this.emit();
          return true;
        }
      } catch (_) {}
      return false;
    }

    async refreshFriends() {
      await this.ensureRegisteredOnServer();
      const prof = this.getProfile();
      try {
        const res = await fetch(this.apiUrl(`/api/friends/list?accountId=${encodeURIComponent(prof.accountId)}`));
        const data = await res.json();
        if (res.ok && data.ok) {
          this.friends = data.friends || [];
          this.incomingRequests = data.incoming || [];
          this.outgoingRequests = data.outgoing || [];
          this.emit();
          return { ok: true };
        }
      } catch (_) {}
      return { ok: false };
    }

    async sendFriendRequest(targetQuery) {
      await this.ensureRegisteredOnServer();
      const prof = this.getProfile();
      try {
        const res = await fetch(this.apiUrl("/api/friends/request"), {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ fromAccountId: prof.accountId, targetQuery })
        });
        const data = await res.json();
        if (res.ok && data.ok) {
          await this.refreshFriends();
        }
        return data;
      } catch (_) {
        return { ok: false, error: "Could not reach server for Friend Request." };
      }
    }

    async respondFriendRequest(fromAccountId, accept) {
      const prof = this.getProfile();
      try {
        const res = await fetch(this.apiUrl("/api/friends/respond"), {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ accountId: prof.accountId, fromAccountId, accept })
        });
        const data = await res.json();
        await this.refreshFriends();
        return data;
      } catch (_) {
        return { ok: false };
      }
    }

    async removeFriend(friendId) {
      const prof = this.getProfile();
      try {
        await fetch(this.apiUrl("/api/friends/remove"), {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ accountId: prof.accountId, friendId })
        });
        await this.refreshFriends();
      } catch (_) {}
    }

    queueEvent(type, payload) {
      if (this.mode === "offline") return;
      const prof = this.getProfile();
      const ev = { type, payload };
      this.pendingEvents.push(ev);
      if (this.bc && this.roomCode) {
        try {
          this.bc.postMessage({ kind: "event", code: this.roomCode, from: prof.accountId, ev, profile: prof });
        } catch (_) {}
      }
    }

    sendChat(text) {
      const clean = String(text || "").trim().slice(0, 120);
      if (!clean || this.mode === "offline") return;
      const prof = this.getProfile();
      this.chatLog.push({ name: prof.displayName, avatar: prof.avatarIcon, text: clean, ts: Date.now() });
      if (this.chatLog.length > 30) this.chatLog.shift();
      this.queueEvent("chat", { text: clean });
      this.emit();
    }

    handleBroadcast(msg) {
      if (!msg || !this.roomCode || msg.code !== this.roomCode) return;
      const selfId = this.getProfile().accountId;
      if (msg.from === selfId) return;
      if (msg.kind === "state" && msg.state) {
        this.mergePeerState(msg.state);
      } else if (msg.kind === "event" && msg.ev && window.zeldaGame) {
        this.applyRemoteEvent(msg.ev, window.zeldaGame);
      }
    }

    mergePeerState(rp) {
      if (!rp || !rp.accountId) return;
      const existing = this.peers.get(rp.accountId);
      if (existing) {
        existing.targetX = rp.x;
        existing.targetY = rp.y;
        existing.targetFlyZ = rp.flyZ || 0;
        existing.angle = rp.angle || 0;
        existing.region = rp.region || "hyrule";
        existing.hp = rp.hp;
        existing.maxHp = rp.maxHp;
        existing.attacking = Boolean(rp.attacking);
        existing.shielding = Boolean(rp.shielding);
        existing.flying = Boolean(rp.flying);
        existing.swordBroken = Boolean(rp.swordBroken);
        existing.displayName = rp.displayName;
        existing.username = rp.username;
        existing.avatarIcon = rp.avatarIcon;
        existing.tunicColor = rp.tunicColor;
        existing.updatedAt = Date.now();
      } else {
        this.peers.set(rp.accountId, {
          ...rp,
          targetX: rp.x,
          targetY: rp.y,
          targetFlyZ: rp.flyZ || 0,
          updatedAt: Date.now()
        });
      }
    }

    applyRemoteEvent(ev, game) {
      if (!ev || !ev.type || !game) return;
      const p = ev.payload || {};
      if (ev.type === "hit_enemy" && p.enemyId) {
        const en = game.enemies.find((e) => e.id === p.enemyId);
        if (en && en.hp > 0 && game.map.region === p.region) {
          en.hp = Math.max(0, en.hp - (p.dmg || 2));
          en.hitFlash = 0.14;
          game.spawnBurst(en.x, en.y, "#4ff2c4", 6);
          game.spawnFloatingText(en.x, en.y - 20, `Ally -${Math.round((p.dmg || 2) * 10) / 10}`, "#56f2c8");
          if (en.hp <= 0 && (en.kind === "shard_boss" || en.kind === "lynel")) {
            game.showToast(`Co-op Ally defeated ${en.bossName || "Guardian"}!`);
          }
        }
      } else if (ev.type === "hit_ganondorf" && game.ganondorf && game.ganondorf.visible) {
        if (game.map.region === p.region && game.ganondorf.hp > 0) {
          game.ganondorf.hp = Math.max(0, game.ganondorf.hp - (p.dmg || 2));
          game.ganondorf.hitFlash = 0.14;
          game.spawnBurst(game.ganondorf.x, game.ganondorf.y, "#ff5c7c", 10);
          game.spawnFloatingText(game.ganondorf.x, game.ganondorf.y - 36, `Ally -${Math.round((p.dmg || 2) * 10) / 10}`, "#4ff2c4");
          if (game.ganondorf.hp <= 0 && !game.flags.gameCompleted && !game.flags.ganondorfDefeated) {
            game.onGanondorfDefeated();
          }
        }
      } else if (ev.type === "switch_flip" && p.switchId) {
        const sw = game.map.props.find((pr) => pr.id === p.switchId);
        if (sw && !sw.activated && game.activateDungeonSwitch) {
          game.activateDungeonSwitch(sw, true);
        }
      } else if (ev.type === "victory_sync" && !game.flags.gameCompleted) {
        game.flags.gameCompleted = true;
        game.showToast("Victory Achieved Together in Co-op!");
      }
    }

    getVisiblePeers(region) {
      const now = Date.now();
      const out = [];
      for (const [id, rp] of this.peers.entries()) {
        if (now - (rp.updatedAt || 0) > 12000) {
          this.peers.delete(id);
          continue;
        }
        if (rp.region === region) out.push(rp);
      }
      return out;
    }

    update(dt, game) {
      if (!game) return;
      // Smoothly interpolate all visible remote co-op players every render frame
      const lerpR = Math.min(1, (dt || 0.016) * 14);
      for (const rp of this.peers.values()) {
        if (typeof rp.targetX === "number") rp.x += (rp.targetX - rp.x) * lerpR;
        if (typeof rp.targetY === "number") rp.y += (rp.targetY - rp.y) * lerpR;
        if (typeof rp.targetFlyZ === "number") rp.flyZ = (rp.flyZ || 0) + (rp.targetFlyZ - (rp.flyZ || 0)) * lerpR;
      }

      if (this.mode === "offline" || !this.roomCode) return;
      const prof = this.getProfile();
      const l = game.link;
      const localState = {
        accountId: prof.accountId,
        displayName: prof.displayName,
        username: prof.username,
        avatarIcon: prof.avatarIcon,
        tunicColor: prof.tunicColor,
        region: game.map.region,
        x: Math.round(l.x * 10) / 10,
        y: Math.round(l.y * 10) / 10,
        flyZ: Math.round((l.flyZ || 0) * 10) / 10,
        angle: Math.round((l.facingAngle || 0) * 100) / 100,
        hp: l.hp,
        maxHp: l.maxHp,
        attacking: l.attackTimer > 0,
        shielding: Boolean(l.shielding),
        flying: Boolean(l.flying),
        swordBroken: Boolean(l.swordBroken)
      };

      if (this.bc) {
        try { this.bc.postMessage({ kind: "state", code: this.roomCode, from: prof.accountId, state: localState }); } catch (_) {}
      }

      this.syncTimer += dt;
      if (this.syncTimer >= 0.14 && !this.inFlight) {
        this.syncTimer = 0;
        this.inFlight = true;
        const eventsToSend = this.pendingEvents.splice(0, 20);
        const worldPatch = {
          region: this.isHost ? game.map.region : undefined,
          gameCompleted: Boolean(game.flags && game.flags.gameCompleted),
          collectedTraces: game.collectedTraces ? Array.from(game.collectedTraces) : []
        };
        fetch(this.apiUrl("/api/mp/sync"), {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            code: this.roomCode,
            accountId: prof.accountId,
            playerState: localState,
            sinceSeq: this.lastSeq,
            events: eventsToSend,
            worldPatch
          })
        })
          .then((r) => r.json().then((d) => ({ ok: r.ok, d })))
          .then(({ ok, d }) => {
            if (!ok || !d.ok) return;
            this.lastSeq = Math.max(this.lastSeq, d.seq || 0);
            this.hostId = d.hostId || this.hostId;
            this.isHost = Boolean(d.isHost);
            this.sharedWorld = d.sharedWorld || this.sharedWorld;
            const prevCount = this.peers.size;
            const seen = new Set();
            (d.peers || []).forEach((rp) => {
              seen.add(rp.accountId);
              this.mergePeerState(rp);
            });
            for (const k of this.peers.keys()) {
              if (!seen.has(k)) this.peers.delete(k);
            }
            (d.events || []).forEach((ev) => this.applyRemoteEvent(ev, game));
            if (Array.isArray(d.chat)) this.chatLog = d.chat;
            if (prevCount !== this.peers.size) this.emit();
          })
          .catch(() => {})
          .finally(() => {
            this.inFlight = false;
          });
      }
    }
  }

  window.ZeldaMultiplayer = new ZeldaMultiplayerManager();
})();
