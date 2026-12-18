(function () {
  "use strict";

  const PROFILE_KEY = "zelda_trails_account_profile_v1";
  const SETTINGS_KEY = "zelda_trails_settings_v1";
  const SLOTS_KEY_PREFIX = "zelda_trails_slots_";
  const PENDING_SYNC_KEY = "zelda_trails_pending_sync_v1";
  const CONFIG_KEY = "zelda_trails_cloud_config_v1";

  const SAVE_SLOTS = [
    { id: "autosave", label: "Autosave Slot", desc: "Updated automatically on transitions & Cloud Sync" },
    { id: "slot_1", label: "Adventure Slot 1", desc: "Primary Hero Save File" },
    { id: "slot_2", label: "Adventure Slot 2", desc: "Secondary Expedition Save" },
    { id: "slot_3", label: "Adventure Slot 3", desc: "Endgame / Master Reserve" }
  ];

  const memStorage = {};
  function lsGet(k) {
    try {
      return localStorage.getItem(k);
    } catch (_) {
      return Object.prototype.hasOwnProperty.call(memStorage, k) ? memStorage[k] : null;
    }
  }
  function lsSet(k, v) {
    try {
      localStorage.setItem(k, v);
    } catch (_) {
      memStorage[k] = String(v);
    }
  }
  function lsRemove(k) {
    try {
      localStorage.removeItem(k);
    } catch (_) {
      delete memStorage[k];
    }
  }

  const DEFAULT_SETTINGS = {
    volume: 65,
    muted: false,
    showTerraGrid: true,
    use3D: true,
    firstPerson: true,
    autoCloudSync: true,
    highDetail: true,
    showMinimap: true,
    showCompass: true,
    showDamageNumbers: true
  };

  function safeParse(raw, fallback) {
    try {
      return raw ? JSON.parse(raw) : fallback;
    } catch (_) {
      return fallback;
    }
  }

  function decodeJwtPayload(token) {
    try {
      const part = String(token || "").split(".")[1];
      if (!part) return null;
      const b64 = part.replace(/-/g, "+").replace(/_/g, "/");
      const pad = b64 + "=".repeat((4 - (b64.length % 4)) % 4);
      const bin = atob(pad);
      const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
      return JSON.parse(new TextDecoder().decode(bytes));
    } catch (_) {
      return null;
    }
  }

  function makeDeviceId() {
    const existing = lsGet("zelda_trails_device_uid");
    if (existing) return existing;
    const rnd = `dev_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
    lsSet("zelda_trails_device_uid", rnd);
    return rnd;
  }

  const APP_WATCH_ASSETS = [
    "./sw.js",
    "./manifest.webmanifest",
    "./index.html",
    "./src/data.js",
    "./src/game.js"
  ];
  const AUTO_UPDATE_TS_KEY = "zelda_last_auto_update_ts";
  const AUTO_UPDATE_RESUME_KEY = "zelda_auto_update_resume_v1";

  function hashStringFNV(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return (h >>> 0).toString(16);
  }

  class ZeldaCloudManager {
    constructor() {
      this.config = {
        apiBase: window.location.protocol.startsWith("http") ? "" : "http://localhost:8080",
        googleClientId: "",
        ...safeParse(lsGet(CONFIG_KEY), {})
      };

      const devId = makeDeviceId();
      const loadedProf = safeParse(lsGet(PROFILE_KEY), {});
      const baseHandle = (loadedProf.username || loadedProf.displayName || `hero_${devId.slice(-4)}`)
        .toLowerCase()
        .replace(/[^a-z0-9_]/g, "_")
        .replace(/^_+|_+$/g, "") || `hero_${devId.slice(-4)}`;
      this.profile = {
        accountId: devId,
        provider: "device", // "device" | "cloud" | "google"
        displayName: "Local Hero",
        username: baseHandle,
        avatarIcon: "🗡️",
        tunicColor: "#238be0",
        heroTitle: "Champion of Hyrule",
        email: "",
        googleSub: "",
        oauthVerified: false,
        createdAt: Date.now(),
        ...loadedProf
      };

      this.settings = {
        ...DEFAULT_SETTINGS,
        ...safeParse(lsGet(SETTINGS_KEY), {})
      };

      this.syncState = this.profile.provider === "device" ? "device" : navigator.onLine ? "idle" : "offline";
      this.lastSyncAt = null;
      this.deferredInstallPrompt = null;
      this.swReady = false;
      this.swRegistration = null;
      this.autoUpdateActive = window.location.protocol.startsWith("http");
      this.updateAvailable = false;
      this.isUpdating = false;
      this._assetStamps = {};
      this._lastUpdateCheckAt = 0;
      this.cloudOnline = false;
      this.listeners = new Set();

      this.initPWA();
      this.initAutoUpdater();
      this.migrateLegacySaveIfNeeded();

      window.addEventListener("online", () => {
        this.flushPendingSync();
        this.emit();
      });
      window.addEventListener("offline", () => {
        this.syncState = this.profile.provider === "device" ? "device" : "offline";
        this.emit();
      });
    }

    onChange(fn) {
      this.listeners.add(fn);
      return () => this.listeners.delete(fn);
    }

    emit() {
      for (const fn of this.listeners) {
        try {
          fn(this);
        } catch (_) {}
      }
    }

    initPWA() {
      window.addEventListener("beforeinstallprompt", (e) => {
        e.preventDefault();
        this.deferredInstallPrompt = e;
        this.emit();
      });
      window.addEventListener("appinstalled", () => {
        this.deferredInstallPrompt = null;
        this.emit();
      });
      if ("serviceWorker" in navigator && window.location.protocol.startsWith("http")) {
        let hadController = Boolean(navigator.serviceWorker.controller);
        navigator.serviceWorker.addEventListener("controllerchange", () => {
          if (hadController) {
            this.applyLiveUpdate("Service Worker updated to latest build");
          } else {
            hadController = true;
          }
        });
        navigator.serviceWorker.addEventListener("message", (event) => {
          if (event.data && event.data.type === "SW_UPDATED" && hadController) {
            this.applyLiveUpdate(`Updated cache (${event.data.version || "latest"})`);
          }
        });

        navigator.serviceWorker
          .register("./sw.js", { updateViaCache: "none" })
          .then((reg) => {
            this.swRegistration = reg;
            this.swReady = true;
            if (reg.waiting && navigator.serviceWorker.controller) {
              reg.waiting.postMessage({ type: "SKIP_WAITING" });
            }
            reg.addEventListener("updatefound", () => {
              const nw = reg.installing;
              if (!nw) return;
              nw.addEventListener("statechange", () => {
                if (nw.state === "installed" && navigator.serviceWorker.controller) {
                  nw.postMessage({ type: "SKIP_WAITING" });
                }
              });
            });
            this.emit();
          })
          .catch(() => {});
      }
    }

    initAutoUpdater() {
      if (!window.location.protocol.startsWith("http")) return;
      setTimeout(() => {
        this.captureAssetStamps();
      }, 1400);

      const triggerCheck = () => {
        if (!document.hidden && !document.pointerLockElement && navigator.onLine !== false) {
          this.checkForAppUpdate(false);
        }
      };
      document.addEventListener("visibilitychange", triggerCheck);
      window.addEventListener("focus", triggerCheck);
      window.addEventListener("online", () => this.checkForAppUpdate(true));
      this._updateTimer = setInterval(() => {
        if (!document.hidden && navigator.onLine !== false) {
          this.checkForAppUpdate(false);
        }
      }, 60000);
    }

    async fetchAssetStamp(url) {
      const stampFromHeaders = (headers) => {
        const etag = headers.get("etag") || "";
        const lm = headers.get("last-modified") || "";
        return etag || lm ? `${etag}|${lm}` : null;
      };
      try {
        const headRes = await fetch(url, { method: "HEAD", cache: "no-store" });
        if (headRes.ok) {
          const hs = stampFromHeaders(headRes.headers);
          if (hs) return hs;
        }
      } catch (_) {}
      try {
        const getRes = await fetch(url, { method: "GET", cache: "no-store" });
        if (!getRes.ok) return null;
        return stampFromHeaders(getRes.headers) || `h:${hashStringFNV(await getRes.text())}`;
      } catch (_) {
        return null;
      }
    }

    async captureAssetStamps() {
      if (!window.location.protocol.startsWith("http") || navigator.onLine === false) return;
      await Promise.all(
        APP_WATCH_ASSETS.map(async (url) => {
          const stamp = await this.fetchAssetStamp(url);
          if (stamp) this._assetStamps[url] = stamp;
        })
      );
    }

    async checkForAppUpdate(force = false) {
      if (!window.location.protocol.startsWith("http") || navigator.onLine === false || this.isUpdating) {
        return false;
      }
      const now = Date.now();
      if (!force && now - this._lastUpdateCheckAt < 20000) return false;
      this._lastUpdateCheckAt = now;

      if (this.swRegistration) {
        this.swRegistration.update().catch(() => {});
      }

      const results = await Promise.all(
        APP_WATCH_ASSETS.map(async (url) => {
          const stamp = await this.fetchAssetStamp(url);
          if (!stamp) return false;
          const prev = this._assetStamps[url];
          if (!prev) {
            this._assetStamps[url] = stamp;
            return false;
          }
          return prev !== stamp;
        })
      );
      if (results.some(Boolean)) {
        this.applyLiveUpdate("New game files detected");
        return true;
      }
      return false;
    }

    applyLiveUpdate(reason = "New update ready") {
      if (this.isUpdating) return;
      const now = Date.now();
      let lastTs = 0;
      try {
        lastTs = Number(sessionStorage.getItem(AUTO_UPDATE_TS_KEY) || 0);
      } catch (_) {}
      if (now - lastTs < 15000) return;

      this.isUpdating = true;
      this.updateAvailable = true;
      try {
        sessionStorage.setItem(AUTO_UPDATE_TS_KEY, String(now));
      } catch (_) {}
      this.emit();

      const g = window.zeldaGame;
      if (g && g.started) {
        try {
          g.saveGame("autosave", true);
          sessionStorage.setItem(
            AUTO_UPDATE_RESUME_KEY,
            JSON.stringify({ ts: now, paused: Boolean(g.paused) })
          );
        } catch (_) {}
      }
      if (g && typeof g.showToast === "function") {
        g.showToast(`✨ ${reason} — saving & auto-updating...`);
      }

      setTimeout(async () => {
        try {
          if ("caches" in window) {
            const keys = await caches.keys();
            await Promise.all(keys.map((k) => caches.delete(k)));
          }
        } catch (_) {}
        window.location.reload();
      }, 750);
    }

    async promptPWAInstall() {
      if (!this.deferredInstallPrompt) {
        return { ok: false, reason: "Use your browser menu ('Install app' or 'Add to Home Screen') if already prompted." };
      }
      this.deferredInstallPrompt.prompt();
      const res = await this.deferredInstallPrompt.userChoice;
      this.deferredInstallPrompt = null;
      this.emit();
      return { ok: res && res.outcome === "accepted" };
    }

    isStandalonePWA() {
      return Boolean(
        (window.matchMedia && window.matchMedia("(display-mode: standalone)").matches) ||
        window.navigator.standalone
      );
    }

    saveConfig(partial) {
      this.config = { ...this.config, ...partial };
      lsSet(CONFIG_KEY, JSON.stringify(this.config));
      this.emit();
    }

    saveSettings(partial) {
      this.settings = { ...this.settings, ...partial };
      lsSet(SETTINGS_KEY, JSON.stringify(this.settings));
      this.emit();
    }

    getSlotsStorageKey(accountId = this.profile.accountId) {
      return `${SLOTS_KEY_PREFIX}${accountId}`;
    }

    getLocalSlotsMap(accountId = this.profile.accountId) {
      return safeParse(lsGet(this.getSlotsStorageKey(accountId)), {});
    }

    setLocalSlotsMap(map, accountId = this.profile.accountId) {
      lsSet(this.getSlotsStorageKey(accountId), JSON.stringify(map));
    }

    migrateLegacySaveIfNeeded() {
      const legacyKey = window.ZeldaData ? window.ZeldaData.SAVE_KEY : "zelda_trails_of_gods_save_v1";
      const legacyRaw = lsGet(legacyKey);
      if (!legacyRaw) return;
      const slots = this.getLocalSlotsMap();
      if (!slots.slot_1 && !slots.autosave) {
        const data = safeParse(legacyRaw, null);
        if (data && data.link) {
          slots.slot_1 = {
            slot: "slot_1",
            updatedAt: Date.now(),
            summary: this.buildSummary(data),
            data,
            synced: false
          };
          this.setLocalSlotsMap(slots);
        }
      }
    }

    buildSummary(payload) {
      const regionNames = {
        cavern: "Awakening Sanctum",
        sky_islands: "Great Sky Islands",
        hyrule: "Hyrule Open World",
        depth_finale: "The Depths Sanctum"
      };
      const hpHearts = Math.max(0, Math.round(((payload.link && payload.link.hp) || 0) / 4 * 10) / 10);
      const maxHearts = Math.max(1, Math.round(((payload.link && payload.link.maxHp) || 24) / 4));
      return {
        region: payload.mapRegion || "cavern",
        regionLabel: regionNames[payload.mapRegion || "cavern"] || "Hyrule",
        hearts: `${hpHearts}/${maxHearts}`,
        shards: (payload.link && payload.link.swordShards) || 0,
        traces: Array.isArray(payload.collectedTraces) ? payload.collectedTraces.length : 0,
        rupees: payload.rupees ?? 0,
        towers: Array.isArray(payload.unlockedTowers) ? payload.unlockedTowers.length : 1,
        completed: Boolean(payload.flags && payload.flags.gameCompleted)
      };
    }

    getApiUrl(path) {
      const base = String(this.config.apiBase || "").replace(/\/+$/, "");
      return `${base}${path}`;
    }

    async checkCloudHealth() {
      try {
        const res = await fetch(this.getApiUrl("/api/health"), { method: "GET" });
        const json = await res.json();
        this.cloudOnline = Boolean(res.ok && json && json.ok);
      } catch (_) {
        this.cloudOnline = false;
      }
      this.emit();
      return this.cloudOnline;
    }

    isCloudLinked() {
      return this.profile.provider === "cloud" || this.profile.provider === "google";
    }

    async updateProfileCustom({ displayName, username, avatarIcon, tunicColor, heroTitle }) {
      const cleanHandle = String(username || this.profile.username || "hero")
        .toLowerCase()
        .replace(/[^a-z0-9_]/g, "")
        .slice(0, 20) || `hero_${String(this.profile.accountId).slice(-4)}`;
      this.profile = {
        ...this.profile,
        displayName: (displayName || this.profile.displayName || "Hero").trim().slice(0, 32) || "Hero",
        username: cleanHandle,
        avatarIcon: avatarIcon || this.profile.avatarIcon || "🗡️",
        tunicColor: tunicColor || this.profile.tunicColor || "#238be0",
        heroTitle: (heroTitle || this.profile.heroTitle || "Champion of Hyrule").trim().slice(0, 40),
        updatedAt: Date.now()
      };
      lsSet(PROFILE_KEY, JSON.stringify(this.profile));
      if (navigator.onLine) {
        try {
          await fetch(this.getApiUrl("/api/account/link"), {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(this.profile)
          });
        } catch (_) {}
      }
      this.emit();
      return { ok: true, profile: this.profile };
    }

    async linkAccount({ provider, displayName, username, avatarIcon, tunicColor, heroTitle, email, googleCredential, migrateDeviceSaves = true }) {
      const prevAccountId = this.profile.accountId;
      const prevSlots = migrateDeviceSaves ? this.getLocalSlotsMap(prevAccountId) : {};

      let nextId = makeDeviceId();
      let cleanEmail = (email || "").trim().toLowerCase();
      let cleanName = (displayName || "").trim();
      let googleSub = "";
      let oauthVerified = false;

      if (provider === "google") {
        if (googleCredential) {
          const decoded = decodeJwtPayload(googleCredential);
          if (decoded && decoded.sub) {
            googleSub = String(decoded.sub);
            cleanEmail = String(decoded.email || cleanEmail).toLowerCase();
            cleanName = String(decoded.name || cleanName || cleanEmail);
            oauthVerified = true;
          }
        }
        if (!cleanEmail) {
          return { ok: false, error: "Please enter your Google email address or sign in with Google." };
        }
        nextId = googleSub ? `goog_${googleSub}` : `goog_${cleanEmail.replace(/[^a-z0-9._-]/g, "_")}`;
        if (!cleanName) cleanName = cleanEmail.split("@")[0];
      } else if (provider === "cloud") {
        const handle = cleanEmail || cleanName || "hero";
        nextId = `cld_${handle.toLowerCase().replace(/[^a-z0-9._-]/g, "_")}`;
        if (!cleanName) cleanName = handle;
      } else {
        provider = "device";
        nextId = makeDeviceId();
        if (!cleanName) cleanName = "Local Hero";
      }

      const cleanHandle = String(username || cleanName || `hero_${nextId.slice(-4)}`)
        .toLowerCase()
        .replace(/[^a-z0-9_]/g, "")
        .slice(0, 20) || `hero_${nextId.slice(-4)}`;

      this.profile = {
        ...this.profile,
        accountId: nextId,
        provider,
        displayName: cleanName.slice(0, 32),
        username: cleanHandle,
        avatarIcon: avatarIcon || this.profile.avatarIcon || "🗡️",
        tunicColor: tunicColor || this.profile.tunicColor || "#238be0",
        heroTitle: (heroTitle || this.profile.heroTitle || "Champion of Hyrule").trim().slice(0, 40),
        email: cleanEmail,
        googleSub,
        oauthVerified,
        updatedAt: Date.now()
      };
      lsSet(PROFILE_KEY, JSON.stringify(this.profile));

      // Carry over device slots if requested so progress is preserved cleanly
      if (migrateDeviceSaves && nextId !== prevAccountId) {
        const targetSlots = this.getLocalSlotsMap(nextId);
        let merged = false;
        Object.entries(prevSlots).forEach(([slotId, rec]) => {
          if (!targetSlots[slotId] || (rec.updatedAt || 0) > (targetSlots[slotId].updatedAt || 0)) {
            targetSlots[slotId] = { ...rec, synced: false };
            merged = true;
          }
        });
        if (merged) this.setLocalSlotsMap(targetSlots, nextId);
      }

      if (this.isCloudLinked()) {
        this.syncState = "syncing";
        this.emit();
        try {
          const r = await fetch(this.getApiUrl("/api/account/link"), {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(this.profile)
          });
          this.cloudOnline = r.ok;
          if (r.ok) {
            await this.pushAllLocalToCloud();
            await this.pullAllFromCloud();
            this.syncState = "synced";
            this.lastSyncAt = Date.now();
          } else {
            this.syncState = "offline";
          }
        } catch (_) {
          this.cloudOnline = false;
          this.syncState = "offline";
        }
      } else {
        this.syncState = "device";
      }

      this.refreshLegacyPointer();
      this.emit();
      return { ok: true, profile: this.profile };
    }

    refreshLegacyPointer() {
      const legacyKey = window.ZeldaData ? window.ZeldaData.SAVE_KEY : "zelda_trails_of_gods_save_v1";
      const latest = this.getLatestSlot();
      if (latest && latest.data) {
        lsSet(legacyKey, JSON.stringify(latest.data));
      } else {
        lsRemove(legacyKey);
      }
    }

    getSlotDefinitions() {
      return SAVE_SLOTS;
    }

    getAllLocalSlots() {
      const map = this.getLocalSlotsMap();
      return SAVE_SLOTS.map((def) => {
        const rec = map[def.id] || null;
        return {
          ...def,
          exists: Boolean(rec && rec.data),
          updatedAt: rec ? rec.updatedAt : null,
          summary: rec ? rec.summary : null,
          synced: rec ? Boolean(rec.synced) : false,
          source: rec ? (rec.synced ? "local+cloud" : "device") : "empty"
        };
      });
    }

    getLatestSlot() {
      const map = this.getLocalSlotsMap();
      let best = null;
      Object.values(map).forEach((rec) => {
        if (rec && rec.data && (!best || (rec.updatedAt || 0) > (best.updatedAt || 0))) {
          best = rec;
        }
      });
      const legacyKey = window.ZeldaData ? window.ZeldaData.SAVE_KEY : "zelda_trails_of_gods_save_v1";
      const legacyData = safeParse(lsGet(legacyKey), null);
      if (legacyData && legacyData.link) {
        const legacyTs = Number(legacyData.savedAt || legacyData.updatedAt || 1);
        if (!best || legacyTs > (best.updatedAt || 0)) {
          best = {
            slot: null,
            updatedAt: legacyTs,
            summary: this.buildSummary(legacyData),
            data: legacyData,
            synced: false
          };
        }
      }
      return best;
    }

    hasAnySave() {
      return Boolean(this.getLatestSlot());
    }

    saveSlotSync(slotId, payload, keepalive = false) {
      const updatedAt = Number(payload && payload.savedAt) || Date.now();
      const summary = this.buildSummary(payload);
      const record = {
        slot: slotId,
        updatedAt,
        summary,
        data: payload,
        synced: false
      };

      const map = this.getLocalSlotsMap();
      map[slotId] = record;
      this.setLocalSlotsMap(map);
      this.refreshLegacyPointer();

      if (this.isCloudLinked() && this.settings.autoCloudSync && navigator.onLine) {
        if (keepalive) {
          this.uploadSlotToCloud(slotId, record, true);
        } else {
          this.syncState = "syncing";
          this.emit();
          this.uploadSlotToCloud(slotId, record, false).then((pushed) => {
            if (!pushed) this.enqueuePendingSync(slotId);
          });
        }
      } else {
        this.syncState = this.isCloudLinked() ? (navigator.onLine ? "idle" : "offline") : "device";
        this.emit();
      }
      return record;
    }

    async saveSlot(slotId, payload) {
      const updatedAt = Number(payload && payload.savedAt) || Date.now();
      const summary = this.buildSummary(payload);
      const record = {
        slot: slotId,
        updatedAt,
        summary,
        data: payload,
        synced: false
      };

      const map = this.getLocalSlotsMap();
      map[slotId] = record;
      this.setLocalSlotsMap(map);
      this.refreshLegacyPointer();

      if (this.isCloudLinked() && this.settings.autoCloudSync) {
        this.syncState = navigator.onLine ? "syncing" : "offline";
        this.emit();
        const pushed = await this.uploadSlotToCloud(slotId, record, false);
        if (!pushed) {
          this.enqueuePendingSync(slotId);
        }
      } else {
        this.syncState = this.isCloudLinked() ? "idle" : "device";
        this.emit();
      }
      return record;
    }

    loadSlotData(slotId) {
      const map = this.getLocalSlotsMap();
      const rec = map[slotId];
      return rec && rec.data ? rec.data : null;
    }

    async loadSlotFromCloudOrLocal(slotId) {
      const localRec = this.getLocalSlotsMap()[slotId];
      if (!this.isCloudLinked() || !navigator.onLine) {
        return localRec && localRec.data ? { ok: true, data: localRec.data, source: "device" } : { ok: false };
      }
      try {
        const res = await fetch(
          this.getApiUrl(`/api/save?accountId=${encodeURIComponent(this.profile.accountId)}&slot=${encodeURIComponent(slotId)}`)
        );
        if (res.ok) {
          const cloudRec = await res.json();
          if (cloudRec && cloudRec.data && (!localRec || (cloudRec.updatedAt || 0) >= (localRec.updatedAt || 0))) {
            const map = this.getLocalSlotsMap();
            map[slotId] = {
              slot: slotId,
              updatedAt: cloudRec.updatedAt,
              summary: cloudRec.summary || this.buildSummary(cloudRec.data),
              data: cloudRec.data,
              synced: true
            };
            this.setLocalSlotsMap(map);
            this.refreshLegacyPointer();
            this.emit();
            return { ok: true, data: cloudRec.data, source: "cloud" };
          }
        }
      } catch (_) {}
      return localRec && localRec.data ? { ok: true, data: localRec.data, source: "device" } : { ok: false };
    }

    async deleteSlot(slotId) {
      const map = this.getLocalSlotsMap();
      delete map[slotId];
      this.setLocalSlotsMap(map);
      this.refreshLegacyPointer();

      if (this.isCloudLinked() && navigator.onLine) {
        try {
          await fetch(
            this.getApiUrl(`/api/save?accountId=${encodeURIComponent(this.profile.accountId)}&slot=${encodeURIComponent(slotId)}`),
            { method: "DELETE" }
          );
        } catch (_) {}
      }
      this.emit();
    }

    enqueuePendingSync(slotId) {
      const q = new Set(safeParse(lsGet(PENDING_SYNC_KEY), []));
      q.add(`${this.profile.accountId}::${slotId}`);
      lsSet(PENDING_SYNC_KEY, JSON.stringify(Array.from(q)));
    }

    async flushPendingSync() {
      if (!this.isCloudLinked() || !navigator.onLine) return;
      const list = safeParse(lsGet(PENDING_SYNC_KEY), []);
      const remaining = [];
      for (const item of list) {
        const [acc, slot] = String(item).split("::");
        if (acc === this.profile.accountId) {
          const rec = this.getLocalSlotsMap()[slot];
          if (rec) {
            const ok = await this.uploadSlotToCloud(slot, rec);
            if (!ok) remaining.push(item);
          }
        } else {
          remaining.push(item);
        }
      }
      lsSet(PENDING_SYNC_KEY, JSON.stringify(remaining));
    }

    async uploadSlotToCloud(slotId, rec, keepalive = false) {
      if (!this.isCloudLinked()) return false;
      try {
        const res = await fetch(this.getApiUrl("/api/save"), {
          method: "POST",
          keepalive: Boolean(keepalive),
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            accountId: this.profile.accountId,
            slot: slotId,
            updatedAt: rec.updatedAt,
            summary: rec.summary,
            data: rec.data
          })
        });
        if (!res.ok) {
          this.syncState = "offline";
          this.cloudOnline = false;
          this.emit();
          return false;
        }
        const map = this.getLocalSlotsMap();
        if (map[slotId]) {
          map[slotId].synced = true;
          this.setLocalSlotsMap(map);
        }
        this.cloudOnline = true;
        this.syncState = "synced";
        this.lastSyncAt = Date.now();
        this.emit();
        return true;
      } catch (_) {
        this.cloudOnline = false;
        this.syncState = "offline";
        this.emit();
        return false;
      }
    }

    async pushAllLocalToCloud() {
      if (!this.isCloudLinked()) return { ok: false, count: 0 };
      const map = this.getLocalSlotsMap();
      let count = 0;
      this.syncState = "syncing";
      this.emit();
      try {
        await fetch(this.getApiUrl("/api/account/link"), {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(this.profile)
        });
      } catch (_) {}
      for (const [slotId, rec] of Object.entries(map)) {
        if (rec && rec.data) {
          const ok = await this.uploadSlotToCloud(slotId, rec);
          if (ok) count++;
        }
      }
      return { ok: true, count };
    }

    async pullAllFromCloud() {
      if (!this.isCloudLinked()) return { ok: false, updated: 0 };
      this.syncState = "syncing";
      this.emit();
      try {
        const listRes = await fetch(
          this.getApiUrl(`/api/saves?accountId=${encodeURIComponent(this.profile.accountId)}`)
        );
        if (!listRes.ok) {
          this.syncState = "offline";
          this.cloudOnline = false;
          this.emit();
          return { ok: false, updated: 0 };
        }
        const meta = await listRes.json();
        const saves = (meta && meta.saves) || [];
        const localMap = this.getLocalSlotsMap();
        let updated = 0;
        for (const item of saves) {
          const cur = localMap[item.slot];
          if (!cur || (item.updatedAt || 0) > (cur.updatedAt || 0)) {
            const slotRes = await fetch(
              this.getApiUrl(`/api/save?accountId=${encodeURIComponent(this.profile.accountId)}&slot=${encodeURIComponent(item.slot)}`)
            );
            if (slotRes.ok) {
              const cloudRec = await slotRes.json();
              if (cloudRec && cloudRec.data) {
                localMap[item.slot] = {
                  slot: item.slot,
                  updatedAt: cloudRec.updatedAt,
                  summary: cloudRec.summary || this.buildSummary(cloudRec.data),
                  data: cloudRec.data,
                  synced: true
                };
                updated++;
              }
            }
          }
        }
        this.setLocalSlotsMap(localMap);
        this.refreshLegacyPointer();
        this.cloudOnline = true;
        this.syncState = "synced";
        this.lastSyncAt = Date.now();
        this.emit();
        return { ok: true, updated };
      } catch (_) {
        this.cloudOnline = false;
        this.syncState = "offline";
        this.emit();
        return { ok: false, updated: 0 };
      }
    }
  }

  window.ZeldaCloud = new ZeldaCloudManager();
})();
