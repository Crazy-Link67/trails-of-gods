(function () {
  "use strict";

  const { TILE, TILE_SIZE, CavernMap } = window.ZeldaMap;
  const Entities = window.ZeldaEntities;

  class ZeldaGame {
    constructor() {
      this.canvas = document.getElementById("game-canvas");
      this.ctx = this.canvas.getContext("2d");
      this.renderer3d = window.ZeldaRenderer3D ? new window.ZeldaRenderer3D() : null;
      this.use3D = Boolean(this.renderer3d && this.renderer3d.ready);
      this.orbitDrag = { active: false, lastX: 0, lastY: 0 };

      this.map = new CavernMap();
      this.abilities = new window.ZeldaAbilities(this);
      this.zonai = window.ZeldaZonai ? new window.ZeldaZonai.ZonaiSystem(this) : null;
      this.builtZonaiVehicle = false;
      this.rodeZonaiVehicle = false;

      this.started = false;
      this.paused = false;
      this.time = 0;
      this.lastDt = 0.016;
      this.showTerraGrid = true;

      this.keys = {};
      this.mouse = { screenX: 0, screenY: 0, worldX: 0, worldY: 0, hasMoved: false };
      this.attackHeld = false;

      this.camera = { x: 21.5 * TILE_SIZE, y: 8.5 * TILE_SIZE, yaw: 0, pitch: -0.05, dist: 12.6, mode: "first", shake: 0 };

      this.link = Entities.createLink();
      this.sages = Entities.createSages();
      this.enemies = Entities.createInitialEnemies();
      this.ganondorf = Entities.createGanondorf();
      this.summons = [];
      this.projectiles = [];
      this.pickups = [];
      this.particles = [];
      this.shockwaves = [];
      this.floatingTexts = [];
      this.hitstopTimer = 0;
      this.ambientMotes = Array.from({ length: 48 }, () => ({
        x: (5 + Math.random() * 33) * TILE_SIZE,
        y: (3 + Math.random() * 30) * TILE_SIZE,
        vx: (Math.random() - 0.5) * 14,
        vy: -6 - Math.random() * 14,
        size: 1.4 + Math.random() * 2.2,
        phase: Math.random() * Math.PI * 2,
        gloom: Math.random() < 0.32
      }));

      this.rupees = 20;
      this.inventory = { master_sword: 1, hylian_shield: 1, old_wooden_bow: 1, hearty_apple: 2, hylian_shroom: 1, courser_honey: 1 };
      this.activeVows = new Set(["zelda", "tulin", "sidon", "yunobo", "riju", "mineru"]);
      this.unlockedNewSages = new Set();
      this.unlockedTowers = new Set(["lookout"]);
      this.completedQuests = new Set();
      this.collectedTraces = new Set();
      this.completedShrines = new Set();
      this.completedDungeons = new Set();
      this.completedCaves = new Set();
      this.customPin = null;
      this.hyruleReturnSnapshot = null;

      this.flags = {
        awakeningDone: false,
        crossedRiver: false,
        ganondorfAwakened: false,
        ganondorfDefeated: false,
        eastChestOpened: false,
        skyAwakened: false,
        zeldaLost: false,
        hyruleEntered: false,
        finaleStarted: false,
        gameCompleted: false,
        dinPowerBoost: false
      };

      this.tutorial = {
        active: false,
        skipped: false,
        completed: false,
        done: new Set(),
        hideTimer: 0
      };

      this.cinematicScene = null;
      this.cinematicTimer = 0;
      this.autoSaveTimer = 0;
      this.builtZonaiVehicle = false;
      this.rodeZonaiVehicle = false;
      if (this.zonai) this.zonai.reset();

      // Dialogue queue state
      this.dialogueQueue = [];
      this.dialogueIndex = 0;
      this.dialogueCharCount = 0;
      this.dialogueIsCutscene = false;
      this.dialogueOnComplete = null;
      this.dialogueActive = false;
      this.nearbyPrompt = null;
      this.nearbyInteract = null;

      this.ui = new window.ZeldaUI(this);
      this.resizeCanvas();
      this.applyCloudSettings();
      this.bindInput();
      this.bindAutoSaveLifecycle();
      this.ui.renderHotbar();

      this.lastTimestamp = performance.now();
      requestAnimationFrame((ts) => this.loop(ts));

      if (window.ZeldaCloud && window.ZeldaCloud.isCloudLinked()) {
        window.ZeldaCloud.pullAllFromCloud().then(() => this.ui.refreshContinueButton());
      }
      if (window.ZeldaMultiplayer && window.ZeldaMultiplayer.pendingInviteCode) {
        if (this.ui && this.ui.els.mpJoinCode) {
          this.ui.els.mpJoinCode.value = window.ZeldaMultiplayer.pendingInviteCode;
        }
        setTimeout(() => this.showToast(`Co-op Invite Ready: Room ${window.ZeldaMultiplayer.pendingInviteCode} — Open Online & Host to Join!`), 800);
      }

      let resumedSession = false;
      try {
        const rawUpdate = sessionStorage.getItem("zelda_auto_update_resume_v1");
        if (rawUpdate) {
          sessionStorage.removeItem("zelda_auto_update_resume_v1");
          const info = JSON.parse(rawUpdate);
          if (info && Date.now() - Number(info.ts || 0) < 60000) {
            resumedSession = this.loadGame(true, null);
            if (resumedSession) {
              if (info.paused) this.togglePause(true);
              this.showToast("⚡ Auto-updated to latest version & resumed your journey!");
            }
          }
        } else {
          const rawTab = sessionStorage.getItem("zelda_tab_active_session_v1");
          if (rawTab) {
            const tabInfo = JSON.parse(rawTab);
            if (tabInfo && tabInfo.active) {
              resumedSession = this.loadGame(true, null);
              if (resumedSession) {
                if (tabInfo.paused) this.togglePause(true);
                this.showToast("🔄 Restored your latest autosave!");
              }
            }
          }
        }
      } catch (_) {}

      if (!resumedSession) {
        setTimeout(() => {
          if (!this.started && this.ui.els.creditsScreen && !this.ui.els.creditsScreen.classList.contains("hidden")) {
            this.ui.dismissCredits();
          }
        }, 7000);
      }
    }

    writeActiveTabSession(active) {
      try {
        const key = "zelda_tab_active_session_v1";
        if (!active || !this.started) {
          sessionStorage.removeItem(key);
          return;
        }
        sessionStorage.setItem(key, JSON.stringify({
          active: true,
          paused: Boolean(this.paused),
          ts: Date.now()
        }));
      } catch (_) {}
    }

    bindAutoSaveLifecycle() {
      const flushAutoSave = () => {
        if (!this.started) return;
        this.saveGame("autosave", true, true);
        this.writeActiveTabSession(true);
      };
      window.addEventListener("pagehide", flushAutoSave);
      window.addEventListener("beforeunload", flushAutoSave);
      document.addEventListener("visibilitychange", () => {
        if (document.visibilityState === "hidden") flushAutoSave();
      });
    }

    resizeCanvas() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(1, window.innerWidth || document.documentElement.clientWidth || 1280);
      const h = Math.max(1, window.innerHeight || document.documentElement.clientHeight || 720);
      this.canvas.width = Math.floor(w * dpr);
      this.canvas.height = Math.floor(h * dpr);
      this.canvas.style.width = "100%";
      this.canvas.style.height = "100%";
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      this.viewW = w;
      this.viewH = h;
      if (this.renderer3d) {
        this.renderer3d.resize(w, h, dpr);
      }
      if (this.renderer3d && this.renderer3d.canvas) {
        this.renderer3d.canvas.style.width = "100%";
        this.renderer3d.canvas.style.height = "100%";
        this.renderer3d.canvas.style.display = this.use3D ? "block" : "none";
      }
    }

    toggleFullscreen(force = null) {
      const el = document.documentElement;
      const isFs = Boolean(document.fullscreenElement);
      const wantFs = typeof force === "boolean" ? force : !isFs;
      if (wantFs && !isFs && el.requestFullscreen) {
        Promise.resolve(el.requestFullscreen()).catch(() => {});
      } else if (!wantFs && isFs && document.exitFullscreen) {
        Promise.resolve(document.exitFullscreen()).catch(() => {});
      }
    }

    applyCloudSettings() {
      const c = window.ZeldaCloud;
      if (!c) return;
      const st = c.settings;
      if (typeof st.volume === "number") window.ZeldaAudio.setVolume(st.volume / 100);
      if (typeof st.muted === "boolean") window.ZeldaAudio.setMuted(st.muted);
      if (typeof st.showTerraGrid === "boolean") this.showTerraGrid = st.showTerraGrid;
      if (typeof st.firstPerson === "boolean") {
        this.camera.mode = st.firstPerson ? "first" : "third";
        this.camera.pitch = st.firstPerson ? -0.05 : 0.68;
      }
      if (typeof st.use3D === "boolean") this.set3DMode(st.use3D, true);
      if (this.ui && this.ui.syncSettingsUI) this.ui.syncSettingsUI();
    }

    openPreGameMenu(tabId = "saves") {
      this.releasePointerLock();
      this.ui.showTitle(false);
      this.ui.els.hudOverlay.classList.add("hidden");
      this.paused = true;
      this.ui.setPauseVisible(true);
      this.ui.switchTab(tabId);
    }

    set3DMode(enabled, silent = false) {
      if (enabled && (!this.renderer3d || !this.renderer3d.ready)) {
        if (!silent) this.showToast("WebGL 3D is unavailable in this browser context.");
        this.use3D = false;
      } else {
        this.use3D = Boolean(enabled);
      }
      if (this.renderer3d && this.renderer3d.canvas) {
        this.renderer3d.canvas.style.display = this.use3D ? "block" : "none";
      }
      if (this.ui && this.ui.els.mode3dToggle) {
        this.ui.els.mode3dToggle.checked = this.use3D;
      }
      if (window.ZeldaCloud && !silent) window.ZeldaCloud.saveSettings({ use3D: this.use3D });
      if (!silent) this.showToast(this.use3D ? "3D WebGL Engine Active!" : "2D Classic Mode Active");
    }

    resetCamera3D(forceMode = null) {
      if (forceMode === "first" || forceMode === "third") {
        this.camera.mode = forceMode;
      } else {
        this.camera.mode = this.camera.mode === "first" ? "third" : "first";
      }
      if (this.camera.mode === "third") {
        this.camera.pitch = 0.68;
        this.camera.dist = this.map.region === "cavern" || this.map.region === "depth_finale" ? 11.8 : 13.4;
        if (document.pointerLockElement && document.exitPointerLock) document.exitPointerLock();
        if (!forceMode) this.showToast("Third-Person 3D Camera");
      } else {
        this.camera.pitch = -0.05;
        if (!forceMode) this.showToast("First-Person 3D View — Click screen for 360° Mouse Look!");
      }
      if (window.ZeldaCloud) window.ZeldaCloud.saveSettings({ firstPerson: this.camera.mode === "first" });
      if (this.ui && this.ui.syncSettingsUI) this.ui.syncSettingsUI();
    }

    bindInput() {
      window.addEventListener("resize", () => this.resizeCanvas());
      document.addEventListener("fullscreenchange", () => {
        this.resizeCanvas();
        if (this.ui && this.ui.syncSettingsUI) this.ui.syncSettingsUI();
      });

      window.addEventListener("keydown", (e) => {
        if (this.ui && this.ui.isModalOpen()) {
          if (e.code === "Escape") {
            this.ui.closeAccountModal();
            this.ui.closeCookingModal();
            if (this.ui.closeZonaiModal) this.ui.closeZonaiModal();
          }
          return;
        }
        if (!this.started) {
          if (
            this.ui.els.creditsScreen &&
            !this.ui.els.creditsScreen.classList.contains("hidden") &&
            !e.repeat &&
            (e.code === "Space" || e.code === "Enter" || e.code === "Escape")
          ) {
            e.preventDefault();
            this.ui.dismissCredits();
          }
          return;
        }

        // E toggles Inventory & General Out-of-Game Screen
        if (e.code === "KeyE" && !e.repeat) {
          e.preventDefault();
          if (!this.dialogueActive) {
            this.togglePause();
          }
          return;
        }

        if (e.code === "Escape" && !e.repeat) {
          if (this.paused) {
            this.togglePause(false);
            return;
          }
          if (this.dialogueActive && this.dialogueIsCutscene) {
            this.skipDialogue();
            return;
          }
        }

        if (this.dialogueActive && !e.repeat) {
          if (e.code === "Space" || e.code === "Enter" || e.code === "KeyF") {
            e.preventDefault();
            this.advanceDialogue();
          }
          return;
        }

        if (this.paused) return;

        this.keys[e.code] = true;

        // Shift = Dash
        if ((e.code === "ShiftLeft" || e.code === "ShiftRight") && !e.repeat) {
          e.preventDefault();
          Entities.triggerDash(this);
        }

        // Q = Cast Summon
        if (e.code === "KeyQ" && !e.repeat) {
          this.abilities.castSummon();
        }

        // L = Toggle Side Quest Log
        if (e.code === "KeyL" && !e.repeat) {
          e.preventDefault();
          if (this.ui && this.ui.toggleSideQuestLog) {
            this.ui.toggleSideQuestLog();
          }
        }

        // R = Cast Terraform
        if (e.code === "KeyR" && !e.repeat) {
          this.abilities.castTerraform();
        }

        // U = Toggle Rauru Ultrahand; Y = Cast Sonia Recall; T = Zonai Vehicle / Capsule Menu
        if (e.code === "KeyU" && !e.repeat && this.zonai) {
          e.preventDefault();
          this.zonai.toggleUltrahand();
        }
        if (e.code === "KeyY" && !e.repeat && this.zonai) {
          e.preventDefault();
          this.zonai.castRecall();
        }
        if (e.code === "KeyT" && !e.repeat) {
          e.preventDefault();
          if (this.hasZonaiPowers() && this.ui && this.ui.openZonaiModal) {
            this.ui.openZonaiModal(false);
          } else {
            this.showToast("Rauru's Zonai Builder unlocks on the Great Sky Islands!");
          }
        }

        // 1-4 Select Summon
        if (e.code === "Digit1") this.selectSummon("construct");
        if (e.code === "Digit2") this.selectSummon("wolf");
        if (e.code === "Digit3") this.selectSummon("bomb");
        if (e.code === "Digit4") this.selectSummon("beacon");

        // Z / X Rotate Ultrahand Held Part OR Cycle Terraform Mode
        if ((e.code === "KeyZ" || e.code === "KeyX") && !e.repeat) {
          if (this.zonai && this.zonai.ultrahand.active) {
            this.zonai.rotateHeld(e.code === "KeyX" ? 1 : -1);
          } else if (this.hasSwordPowers()) {
            this.cycleTerraMode(e.code === "KeyX" ? 1 : -1);
          }
        }

        // Tab or B = Toggle Sword / Bow Weapon Mode; Hold G = Quick Bow Shot
        if ((e.code === "Tab" || e.code === "KeyB") && !e.repeat) {
          e.preventDefault();
          Entities.toggleWeaponMode(this);
        }
        if (e.code === "KeyG" && !e.repeat) {
          Entities.startBowDraw(this);
        }

        // H = Quick Heal (Hearty Apple or Fairy Tonic)
        if (e.code === "KeyH" && !e.repeat) {
          this.quickHeal();
        }

        // F5 = Quick Save Adventure
        if (e.code === "F5" && !e.repeat) {
          e.preventDefault();
          this.saveGame();
        }

        // V = Toggle 3D WebGL / 2D Classic Mode; C = Reset 3D Camera; P = Borderless Fullscreen
        if (e.code === "KeyV" && !e.repeat) {
          this.set3DMode(!this.use3D);
        }
        if (e.code === "KeyC" && !e.repeat) {
          this.resetCamera3D();
        }
        if (e.code === "KeyP" && !e.repeat) {
          e.preventDefault();
          this.toggleFullscreen();
        }

        // F = Talk / Open Chest / Use Dispenser / Board or Dismount Zonai Vehicle; Space = Fly/Glide or Hover Vehicle
        if (e.code === "KeyF" && !e.repeat) {
          e.preventDefault();
          if (this.link.mountedVehicleId && this.zonai) {
            this.zonai.dismountVehicle();
          } else if (this.nearbyInteract) {
            this.nearbyInteract();
          }
        }
        if (e.code === "Space" && !e.repeat) {
          e.preventDefault();
          if (this.link.mountedVehicleId) {
            // Space controls vertical hover/lift while piloting a Zonai craft
          } else if (this.link.wingsUnlocked) {
            Entities.toggleFlight(this);
          } else if (this.nearbyInteract) {
            this.nearbyInteract();
          }
        }

        // Keyboard fallback for Sword / Bow (J) & Shield (K)
        if (e.code === "KeyJ" && !e.repeat) {
          if (this.link.mountedVehicleId && this.zonai) {
            this.zonai.fireVehicleWeapon();
          } else if (this.link.weaponMode === "bow") {
            Entities.startBowDraw(this);
          } else {
            this.attackHeld = true;
            this.link.spinCharge = 0;
            Entities.triggerMasterSword(this, false);
          }
        }
        if (e.code === "KeyK") {
          if (this.link.bowDrawing) {
            this.link.bowDrawing = false;
            this.link.bowCharge = 0;
          }
          if (!this.link.shielding) {
            this.link.shielding = true;
            this.link.parryWindow = 0.24;
          }
        }
      });

      window.addEventListener("keyup", (e) => {
        this.keys[e.code] = false;
        if (e.code === "KeyG") {
          Entities.releaseBowArrow(this);
        }
        if (e.code === "KeyJ") {
          if (this.link.bowDrawing) {
            Entities.releaseBowArrow(this);
          } else if (this.attackHeld) {
            this.attackHeld = false;
            if (this.started && !this.paused && !this.dialogueActive && this.link.spinCharge >= 0.55) {
              Entities.triggerMasterSword(this, true);
            }
            this.link.spinCharge = 0;
          }
        }
        if (e.code === "KeyK") {
          this.link.shielding = false;
        }
      });

      this.canvas.addEventListener("mousemove", (e) => {
        const rect = this.canvas.getBoundingClientRect();
        this.mouse.screenX = e.clientX - rect.left;
        this.mouse.screenY = e.clientY - rect.top;
        this.mouse.hasMoved = true;
        if (this.use3D && document.pointerLockElement === this.canvas && !this.paused && !this.dialogueActive) {
          const mx = Math.max(-85, Math.min(85, e.movementX || 0));
          const my = Math.max(-85, Math.min(85, e.movementY || 0));
          this.camera.yaw += mx * 0.0024;
          const minP = this.camera.mode === "first" ? -1.15 : 0.25;
          const maxP = this.camera.mode === "first" ? 1.15 : 1.18;
          const dirSign = this.camera.mode === "first" ? -1 : 1;
          this.camera.pitch = Math.max(minP, Math.min(maxP, (this.camera.pitch ?? -0.05) + my * 0.0022 * dirSign));
        } else if (this.orbitDrag.active && this.use3D) {
          const dx = e.clientX - this.orbitDrag.lastX;
          const dy = e.clientY - this.orbitDrag.lastY;
          this.orbitDrag.lastX = e.clientX;
          this.orbitDrag.lastY = e.clientY;
          this.camera.yaw += dx * 0.008;
          const minP = this.camera.mode === "first" ? -1.15 : 0.25;
          const maxP = this.camera.mode === "first" ? 1.15 : 1.18;
          const dirSign = this.camera.mode === "first" ? -1 : 1;
          this.camera.pitch = Math.max(minP, Math.min(maxP, this.camera.pitch + dy * 0.006 * dirSign));
        }
        this.updateMouseWorld();
      });

      this.canvas.addEventListener("mousedown", (e) => {
        if (!this.started || this.paused || (this.ui && this.ui.isModalOpen())) return;
        if (this.dialogueActive) {
          if (e.button === 0) this.advanceDialogue();
          return;
        }
        if (this.use3D && this.camera.mode === "first" && document.pointerLockElement !== this.canvas && e.button === 0) {
          if (this.canvas.requestPointerLock) {
            try { this.canvas.requestPointerLock(); } catch (_) {}
          }
        }
        if (e.button === 1 || (e.button === 0 && e.altKey)) {
          e.preventDefault();
          this.orbitDrag.active = true;
          this.orbitDrag.lastX = e.clientX;
          this.orbitDrag.lastY = e.clientY;
          return;
        }
        window.ZeldaAudio.ensureContext();
        if (e.button === 0) {
          if (this.link.mountedVehicleId && this.zonai) {
            this.zonai.fireVehicleWeapon();
          } else if (this.link.weaponMode === "bow") {
            Entities.startBowDraw(this);
          } else {
            this.attackHeld = true;
            this.link.spinCharge = 0;
            Entities.triggerMasterSword(this, false);
          }
        } else if (e.button === 2) {
          if (this.link.bowDrawing) {
            this.link.bowDrawing = false;
            this.link.bowCharge = 0;
          }
          this.link.shielding = true;
          this.link.parryWindow = 0.24;
        }
      });

      window.addEventListener("mouseup", (e) => {
        if (this.orbitDrag.active && (e.button === 1 || e.button === 0)) {
          this.orbitDrag.active = false;
        }
        if (e.button === 0) {
          if (this.link.bowDrawing) {
            Entities.releaseBowArrow(this);
          } else if (this.attackHeld) {
            this.attackHeld = false;
            if (this.started && !this.paused && !this.dialogueActive && this.link.spinCharge >= 0.55) {
              Entities.triggerMasterSword(this, true);
            }
            this.link.spinCharge = 0;
          }
        } else if (e.button === 2) {
          this.link.shielding = false;
        }
      });

      this.canvas.addEventListener(
        "wheel",
        (e) => {
          if (!this.started || !this.use3D) return;
          e.preventDefault();
          const cur = this.camera.dist ?? 12.6;
          this.camera.dist = Math.max(6.5, Math.min(24.0, cur + e.deltaY * 0.009));
        },
        { passive: false }
      );

      this.canvas.addEventListener("contextmenu", (e) => e.preventDefault());
    }

    hasSwordPowers() {
      return Boolean(this.link && !this.link.swordBroken);
    }

    selectSummon(id) {
      if (!this.hasSwordPowers()) return;
      this.abilities.selectedSummon = id;
      this.ui.renderHotbar();
    }

    cycleTerraMode(dir = 1) {
      if (!this.hasSwordPowers()) return;
      const modes = window.ZeldaData.TERRA_MODES;
      const idx = modes.findIndex((m) => m.id === this.abilities.selectedTerra);
      const next = (idx + dir + modes.length) % modes.length;
      this.abilities.selectedTerra = modes[next].id;
      this.ui.renderHotbar();
      this.spawnFloatingText(this.link.x, this.link.y - 28, modes[next].name, "#e4c36d");
    }

    updateMouseWorld() {
      if (this.use3D && this.renderer3d && this.renderer3d.ready && this.viewW && this.viewH) {
        const hit = this.renderer3d.screenToWorldFloor(
          this.mouse.screenX,
          this.mouse.screenY,
          this.viewW,
          this.viewH,
          this.link,
          this.camera
        );
        if (hit) {
          this.mouse.worldX = hit.x;
          this.mouse.worldY = hit.y;
          return;
        }
      }
      this.mouse.worldX = this.camera.x - this.viewW / 2 + this.mouse.screenX;
      this.mouse.worldY = this.camera.y - this.viewH / 2 + this.mouse.screenY;
    }

    getTerraformTarget() {
      return this.abilities.getTerraformTarget();
    }

    startNewGame() {
      window.ZeldaAudio.ensureContext();
      window.ZeldaAudio.startAmbient();

      this.map = new CavernMap();
      this.link = Entities.createLink();
      this.sages = Entities.createSages();
      this.enemies = Entities.createInitialEnemies();
      this.ganondorf = Entities.createGanondorf();
      this.summons = [];
      this.projectiles = [];
      this.pickups = [];
      this.particles = [];
      this.shockwaves = [];
      this.floatingTexts = [];
      this.hitstopTimer = 0;
      this.rupees = 20;
      this.inventory = { master_sword: 1, hylian_shield: 1, old_wooden_bow: 1, hearty_apple: 2, hylian_shroom: 1, courser_honey: 1 };
      this.activeVows = new Set(["zelda", "tulin", "sidon", "yunobo", "riju", "mineru"]);
      this.unlockedNewSages = new Set();
      this.unlockedTowers = new Set(["lookout"]);
      this.completedQuests = new Set();
      this.collectedTraces = new Set();
      this.completedShrines = new Set();
      this.completedDungeons = new Set();
      this.completedCaves = new Set();
      this.customPin = null;
      this.hyruleReturnSnapshot = null;
      this.flags = {
        awakeningDone: false,
        crossedRiver: false,
        ganondorfAwakened: false,
        ganondorfDefeated: false,
        eastChestOpened: false,
        skyAwakened: false,
        zeldaLost: false,
        hyruleEntered: false,
        finaleStarted: false,
        gameCompleted: false,
        dinPowerBoost: false
      };
      this.tutorial = {
        active: false,
        skipped: false,
        completed: false,
        done: new Set(),
        hideTimer: 0
      };
      this.cinematicScene = null;
      this.cinematicTimer = 0;
      this.builtZonaiVehicle = false;
      this.rodeZonaiVehicle = false;
      if (this.zonai) this.zonai.reset();

      this.camera.x = this.link.x;
      this.camera.y = this.link.y - 32;
      this.started = true;
      this.paused = false;
      this.autoSaveTimer = 0;
      this.ui.showTitle(false);
      this.ui.setPauseVisible(false);
      this.ui.renderHotbar();
      this.ui.renderTutorial();
      window.ZeldaAudio.setRegionMood("cavern");
      this.writeActiveTabSession(true);
      this.saveGame("autosave", true);

      const startOpeningBattle = () => {
        this.cinematicScene = null;
        this.cinematicTimer = 0;
        this.startDialogue(window.ZeldaData.CUTSCENES.opening_battle, true, () => {
          if (!this.flags.ganondorfAwakened) {
            this.revealGanondorfInOpening();
          }
          this.ganondorf.y = this.ganondorf.targetIntroY || 5.6 * TILE_SIZE;
          this.ganondorf.active = true;
          this.ganondorf.state = "stalk";
          this.ganondorf.stateTimer = 1.8;
          this.link.wakingTimer = 0;
          this.flags.awakeningDone = true;
          this.tutorial.active = true;
          this.ui.renderTutorial();
          this.showToast("Control Mode Active — Battle Ganondorf & follow the Tutorial!");
        });
      };

      const prologue = window.ZeldaData.CUTSCENES && window.ZeldaData.CUTSCENES.story_prologue;
      if (prologue && prologue.length > 0) {
        this.startDialogue(prologue, true, startOpeningBattle);
      } else {
        startOpeningBattle();
      }
    }

    markTutorial(stepId) {
      if (!this.tutorial.active || this.tutorial.skipped || this.tutorial.completed) return;
      if (this.tutorial.done.has(stepId)) return;
      this.tutorial.done.add(stepId);
      window.ZeldaAudio.dialogueBlip(780);
      const total = window.ZeldaData.TUTORIAL_STEPS.length;
      if (this.tutorial.done.size >= total) {
        this.tutorial.completed = true;
        this.tutorial.hideTimer = 2.8;
        this.showToast("Battle Tutorial Complete! Defeat Demon King Ganondorf!");
        window.ZeldaAudio.chestFanfare();
      }
      this.ui.renderTutorial();
    }

    skipTutorial() {
      this.tutorial.skipped = true;
      this.tutorial.active = false;
      this.ui.renderTutorial();
      this.showToast("Tutorial skipped — Ganondorf enters full duel speed!");
    }

    hasZonaiPowers() {
      if (!this.map) return false;
      if (this.map.region !== "cavern") return true;
      return Boolean(this.flags && (this.flags.skyAwakened || this.flags.hyruleEntered));
    }

    releasePointerLock() {
      if (document.pointerLockElement && document.exitPointerLock) {
        try { document.exitPointerLock(); } catch (_) {}
      }
    }

    returnToTitle() {
      this.releasePointerLock();
      if (this.started) {
        this.saveGame("autosave", true);
      }
      this.started = false;
      this.paused = false;
      this.writeActiveTabSession(false);
      this.dialogueActive = false;
      this.cinematicScene = null;
      this.cinematicTimer = 0;
      this.builtZonaiVehicle = false;
      this.rodeZonaiVehicle = false;
      if (this.zonai) this.zonai.reset();
      this.ui.setPauseVisible(false);
      this.ui.renderDialogue(null, "", false);
      this.ui.showTitle(true);
    }

    togglePause(force) {
      if (!this.started) {
        this.paused = false;
        this.ui.setPauseVisible(false);
        this.ui.showTitle(true);
        return;
      }
      this.paused = typeof force === "boolean" ? force : !this.paused;
      this.keys = {};
      this.attackHeld = false;
      this.link.shielding = false;
      if (this.paused) {
        this.releasePointerLock();
        this.markTutorial("menu");
        this.saveGame("autosave", true);
      }
      this.writeActiveTabSession(true);
      this.ui.setPauseVisible(this.paused);
      window.ZeldaAudio.menuToggle(this.paused);
    }

    startDialogue(lines, isCutscene = false, onComplete = null) {
      this.releasePointerLock();
      this.dialogueQueue = lines;
      this.dialogueIndex = 0;
      this.dialogueCharCount = 0;
      this.dialogueIsCutscene = isCutscene;
      this.dialogueOnComplete = onComplete;
      this.dialogueActive = true;
      this.keys = {};
      this.attackHeld = false;
      this.link.shielding = false;
      this.ui.renderTutorial();
      this.refreshDialogueDisplay();
    }

    refreshDialogueDisplay() {
      const line = this.dialogueQueue[this.dialogueIndex];
      if (!line) {
        this.endDialogue();
        return;
      }
      if (line.onShow === "reveal_ganondorf" && !this.flags.ganondorfAwakened) {
        this.revealGanondorfInOpening();
      }
      if (line.scene && line.scene !== this.cinematicScene) {
        this.enterCinematicScene(line.scene);
      }
      const shown = line.text.slice(0, Math.floor(this.dialogueCharCount));
      this.ui.renderDialogue(line, shown, this.dialogueIsCutscene);
    }

    enterCinematicScene(scene) {
      this.cinematicScene = scene;
      this.cinematicTimer = 0;

      if (scene === "cavern_break") {
        this.link.swordBroken = true;
        this.summons = [];
        this.ui.renderHotbar();
        this.ui.updateHUD();
        this.camera.shake = 0.7;
        window.ZeldaAudio.terraform("quake");
        this.spawnBurst(this.link.x, this.link.y, "#4ff2c4", 28);
        this.spawnShockwave(this.link.x, this.link.y, 96, "#ff3b5c", 4);
      } else if (scene === "cavern_scatter") {
        this.camera.shake = 0.85;
        window.ZeldaAudio.ganondorfAppear();
      } else if (scene === "toss_wings") {
        this.link.wingsUnlocked = true;
        window.ZeldaAudio.summon();
      } else if (scene === "wings_glide") {
        this.link.wingsUnlocked = true;
        this.flags.zeldaLost = true;
        window.ZeldaAudio.dash();
      } else if (scene === "landing_weak") {
        this.link.hp = 4; // Weakened down to 1 Heart
        window.ZeldaAudio.hurtLink();
      } else if (scene === "ghostly_hand") {
        window.ZeldaAudio.summon();
      } else if (scene === "sky_memories") {
        if (!this.flags.skyAwakened) {
          this.transitionToSkyIslands();
        }
      }
    }

    transitionToSkyIslands() {
      this.flags.skyAwakened = true;
      this.flags.zeldaLost = true;
      this.map = new CavernMap("sky_islands");
      this.sages = [];
      this.summons = [];
      this.projectiles = [];
      this.pickups = [];
      this.enemies = Entities.createSkyEnemies();
      this.ganondorf.visible = false;
      this.ganondorf.active = false;
      this.tutorial.active = false;
      this.ui.renderTutorial();

      this.link.x = 21.5 * TILE_SIZE;
      this.link.y = 19.2 * TILE_SIZE;
      this.link.lastSafeX = this.link.x;
      this.link.lastSafeY = this.link.y;
      this.link.wakingTimer = 1.3;
      this.link.wingsUnlocked = true;
      this.link.flying = false;
      this.link.flyZ = 0;
      this.link.swordBroken = true;
      this.link.hp = Math.max(this.link.hp, 12); // Restored partially by the ghostly hand
      this.unlockedNewSages.add("rauru");
      this.activeVows.add("rauru");
      this.recalcBatteryMax();
      this.link.energy = this.link.maxEnergy;
      if (this.zonai) {
        this.zonai.reset();
        this.zonai.ensureRegionInitialDevices();
      }

      this.camera.x = this.link.x;
      this.camera.y = this.link.y;
      this.ui.renderHotbar();
      this.ui.updateHUD();
      window.ZeldaAudio.setRegionMood("sky_islands");
      window.ZeldaAudio.chestFanfare();
      this.saveGame("autosave", true);
    }

    recalcBatteryMax() {
      const traceBonus = this.collectedTraces && this.collectedTraces.has("god_trace_nayru") ? 35 : 0;
      this.link.maxEnergy = (this.activeVows.has("purah") ? 140 : 100) + traceBonus;
      this.link.energy = Math.min(this.link.energy, this.link.maxEnergy);
    }

    diveToHyrule() {
      this.map = new CavernMap("hyrule");
      this.enemies = window.ZeldaWorld ? window.ZeldaWorld.createHyruleEnemies(this.map) : [];
      this.sages = [];
      this.summons = [];
      this.projectiles = [];
      this.pickups = [];
      this.ganondorf.visible = false;
      this.ganondorf.active = false;
      this.flags.skyAwakened = true;
      this.flags.zeldaLost = true;
      this.flags.hyruleEntered = true;
      this.unlockedNewSages.add("rauru");
      this.activeVows.add("rauru");
      this.unlockedTowers.add("lookout");
      this.recalcBatteryMax();

      const lookout = (window.ZeldaWorld && window.ZeldaWorld.LANDMARKS && window.ZeldaWorld.LANDMARKS.lookout) || { tx: 180, ty: 180 };
      this.link.x = (lookout.tx + 0.5) * TILE_SIZE;
      this.link.y = (lookout.ty + 1.5) * TILE_SIZE;
      this.link.lastSafeX = this.link.x;
      this.link.lastSafeY = this.link.y;
      this.link.flying = false;
      this.link.flyZ = 0;
      this.link.wingsUnlocked = true;
      this.camera.x = this.link.x;
      this.camera.y = this.link.y;

      window.ZeldaAudio.setRegionMood("hyrule");
      window.ZeldaAudio.chestFanfare();
      this.spawnShockwave(this.link.x, this.link.y, 120, "#4ff2c4", 4);
      this.showToast("Descended to Lookout Landing! Explore Hyrule & Reforge the Master Sword!");
      this.saveGame("autosave", true);
    }

    warpToSkyIslands() {
      this.map = new CavernMap("sky_islands");
      this.enemies = Entities.createSkyEnemies();
      this.sages = [];
      this.summons = [];
      this.projectiles = [];
      this.pickups = [];
      this.ganondorf.visible = false;
      this.ganondorf.active = false;

      this.link.x = 21.5 * TILE_SIZE;
      this.link.y = 19.2 * TILE_SIZE;
      this.link.lastSafeX = this.link.x;
      this.link.lastSafeY = this.link.y;
      this.link.flying = false;
      this.link.flyZ = 0;
      this.camera.x = this.link.x;
      this.camera.y = this.link.y;

      window.ZeldaAudio.setRegionMood("sky_islands");
      window.ZeldaAudio.summon();
      this.spawnShockwave(this.link.x, this.link.y, 96, "#4ff2c4", 3);
      this.showToast("Warped to Great Sky Islands!");
    }

    warpToTower(towerId) {
      if (this.map.region !== "hyrule") {
        this.diveToHyrule();
      }
      const tw = (this.map.towers || []).find((t) => t.id === towerId);
      if (!tw) return;
      this.summons = [];
      this.projectiles = [];
      this.link.x = tw.x;
      this.link.y = tw.y + TILE_SIZE;
      this.link.lastSafeX = this.link.x;
      this.link.lastSafeY = this.link.y;
      this.link.flying = false;
      this.link.flyZ = 0;
      this.camera.x = this.link.x;
      this.camera.y = this.link.y;

      window.ZeldaAudio.summon();
      this.spawnShockwave(this.link.x, this.link.y, 90, "#4ff2c4", 3);
      this.showToast(`Fast Traveled to ${tw.name}!`);
    }

    getHyruleSubregionName() {
      if (this.map.region === "depth_finale") return "DEPTHS · DEMON KING SANCTUM";
      const tx = this.link.x / TILE_SIZE;
      const ty = this.link.y / TILE_SIZE;
      if ((tx < 56 && ty < 96) || (ty < 42 && tx < 145)) return "HEBRA SNOW PEAKS";
      if (tx < 76 && ty >= 72 && ty <= 185) return "RITO VILLAGE · HEBRA";
      if (tx < 144 && ty < 146) return "GREAT HYRULE FOREST";
      if (tx > 218 && ty < 145) return "ELDIN VOLCANO · GORON";
      if (tx >= 148 && tx <= 212 && ty < 105) return "HYRULE CASTLE CHASM";
      if (tx < 144 && ty > 214) return "GERUDO DESERT";
      if (Math.hypot(tx - 318, ty - 208) < 28) return "MOUNT LANAYRU SNOW RIDGE";
      if (tx > 224 && ty > 282) return "HATENO VILLAGE · NECLUDA";
      if (tx > 245 && ty >= 210) return "ZORA'S DOMAIN · LANAYRU";
      if (tx >= 198 && tx <= 255 && ty >= 220) return "KAKARIKO · NECLUDA";
      return "HYRULE FIELD · LOOKOUT";
    }

    diveToDepthsFinale() {
      this.map = new CavernMap("depth_finale");
      this.enemies = window.ZeldaWorld ? window.ZeldaWorld.createDepthsEnemies(this.map) : [];
      this.sages = Entities.createSages().filter((s) => s.id !== "zelda");
      this.summons = [];
      this.projectiles = [];
      this.pickups = [];
      this.ganondorf = Entities.createGanondorf();
      this.ganondorf.visible = false;
      this.ganondorf.active = false;
      this.flags.finaleStarted = false;

      this.link.x = 21.5 * TILE_SIZE;
      this.link.y = 37.5 * TILE_SIZE;
      this.link.lastSafeX = this.link.x;
      this.link.lastSafeY = this.link.y;
      this.link.flying = false;
      this.link.flyZ = 0;
      this.camera.x = this.link.x;
      this.camera.y = this.link.y;
      this.camera.yaw = 0;

      this.ui.renderHotbar();
      this.ui.updateHUD();
      window.ZeldaAudio.setRegionMood("depth_finale");
      window.ZeldaAudio.ganondorfAppear();
      this.saveGame("autosave", true);
      this.startDialogue(window.ZeldaData.CUTSCENES.depths_entry, false);
    }

    advanceDialogue() {
      const line = this.dialogueQueue[this.dialogueIndex];
      if (!line) {
        this.endDialogue();
        return;
      }
      if (this.dialogueCharCount < line.text.length) {
        this.dialogueCharCount = line.text.length;
        this.refreshDialogueDisplay();
        return;
      }
      this.dialogueIndex += 1;
      this.dialogueCharCount = 0;
      if (window.ZeldaAudio && window.ZeldaAudio.dialogueAdvance) {
        window.ZeldaAudio.dialogueAdvance();
      }
      if (this.dialogueIndex >= this.dialogueQueue.length) {
        this.endDialogue();
      } else {
        this.refreshDialogueDisplay();
      }
    }

    skipDialogue() {
      this.endDialogue();
    }

    endDialogue() {
      this.dialogueActive = false;
      this.ui.renderDialogue(null, "", false);
      const cb = this.dialogueOnComplete;
      this.dialogueOnComplete = null;
      if (cb) cb();
    }

    revealGanondorfInOpening() {
      this.flags.ganondorfAwakened = true;
      this.ganondorf.visible = true;
      this.ganondorf.active = false;
      this.ganondorf.x = 21.5 * TILE_SIZE;
      this.ganondorf.y = 3.2 * TILE_SIZE;
      this.ganondorf.targetIntroY = 5.6 * TILE_SIZE;

      // Seal corridor south while Sages rally behind the Gloom barrier
      this.map.setGloomBarriers(true);
      const sageStand = [
        [20.2, 14.3], [21.5, 14.2], [22.8, 14.3],
        [19.2, 15.1], [23.8, 15.1], [21.5, 15.5]
      ];
      this.sages.forEach((s, idx) => {
        s.targetX = sageStand[idx][0] * TILE_SIZE;
        s.targetY = sageStand[idx][1] * TILE_SIZE;
      });

      this.camera.shake = 0.85;
      window.ZeldaAudio.ganondorfAppear();
      this.spawnBurst(this.ganondorf.x, this.ganondorf.y, "#ff3b5c", 36);
      this.spawnShockwave(this.ganondorf.x, this.ganondorf.y, 130, "#ff3b5c", 4);
    }

    onGanondorfDefeated() {
      this.ganondorf.active = false;
      this.projectiles = [];
      this.tutorial.active = false;
      this.ui.renderTutorial();

      if (this.ganondorf.isFinaleForm || this.map.region === "depth_finale") {
        this.ganondorf.visible = false;
        this.flags.gameCompleted = true;
        if (window.ZeldaMultiplayer) {
          window.ZeldaMultiplayer.queueEvent("victory_sync", { hero: true });
        }
        this.spawnBurst(this.ganondorf.x, this.ganondorf.y, "#f4d57a", 56);
        this.spawnShockwave(this.ganondorf.x, this.ganondorf.y, 210, "#4ff2c4", 5);
        window.ZeldaAudio.chestFanfare();
        this.startDialogue(window.ZeldaData.CUTSCENES.victory_finale, true, () => {
          this.cinematicScene = null;
          this.cinematicTimer = 0;
          this.diveToHyrule();
          this.rupees += 500;
          this.showToast("VICTORY! Princess Zelda Saved! Enjoy Free-Roam Hyrule (+500 Rupees)!");
        });
        return;
      }

      this.flags.ganondorfDefeated = true;
      for (const e of this.enemies) {
        if (e.y < 13 * TILE_SIZE && e.hp > 0) {
          e.hp = 0;
          this.spawnBurst(e.x, e.y, "#ff3b5c", 12);
        }
      }

      this.spawnBurst(this.ganondorf.x, this.ganondorf.y, "#ff3b5c", 42);
      this.spawnShockwave(this.ganondorf.x, this.ganondorf.y, 175, "#ff3b5c", 5);
      window.ZeldaAudio.ganondorfAppear();

      this.startDialogue(window.ZeldaData.CUTSCENES.post_battle_cinematic, true, () => {
        if (!this.flags.skyAwakened) {
          this.transitionToSkyIslands();
        }
        this.cinematicScene = null;
        this.cinematicTimer = 0;
        this.link.wakingTimer = 0;
        this.link.wingsUnlocked = true;
        this.link.swordBroken = true;
        this.flags.zeldaLost = true;
        this.ui.renderHotbar();
        this.ui.updateHUD();
        this.showToast("Sky Islands Reached! Press [Space] to Fly with your Wings!");
      });
    }

    damageLink(amount, srcX, srcY, knockback = 150, bypassShield = false) {
      const link = this.link;
      if (link.invulnTimer > 0 || link.dashTimer > 0) return;

      // Shield Check (uses Equipped Shield arc & parry bash!)
      if (link.shielding && !bypassShield) {
        const sDef = Entities.getShieldDef(this);
        const angToSrc = Math.atan2(srcY - link.y, srcX - link.x);
        let diff = angToSrc - link.facingAngle;
        if (Number.isFinite(diff)) {
          diff = (((diff + Math.PI) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
        } else {
          diff = 0;
        }
        if (Math.abs(diff) <= (sDef.blockArc || 1.25)) {
          const parried = link.parryWindow > 0;
          window.ZeldaAudio.shieldBlock(parried);
          this.spawnBurst(link.x + Math.cos(link.facingAngle) * 16, link.y + Math.sin(link.facingAngle) * 16, parried ? "#4ff2c4" : (sDef.color || "#a8d2ff"), 10);
          if (parried) {
            this.spawnShockwave(link.x, link.y, 72, "#4ff2c4", 3);
            this.hitstopTimer = 0.04;
            const bashDmg = sDef.bashDmg || 2.5;
            for (const e of this.enemies) {
              if (e.hp > 0 && Math.hypot(e.x - link.x, e.y - link.y) < 88) {
                this.damageEnemy(e, bashDmg, Math.atan2(e.y - link.y, e.x - link.x), 240, 0.85, true);
              }
            }
          }
          this.spawnFloatingText(link.x, link.y - 24, parried ? "PARRY BASH!" : "Blocked", parried ? "#4ff2c4" : "#a8d2ff");
          link.invulnTimer = 0.25 + (parried ? (sDef.parryBonus || 0) : 0);
          return;
        }
      }

      const mitigated = Math.max(1, amount - (link.armorLevel || 0));
      let rem = mitigated;
      if ((link.bonusHp || 0) > 0) {
        const usedBonus = Math.min(link.bonusHp, rem);
        link.bonusHp -= usedBonus;
        rem -= usedBonus;
      }
      link.hp = Math.max(0, link.hp - rem);
      link.invulnTimer = 0.85;
      this.camera.shake = Math.max(this.camera.shake, 0.38);
      window.ZeldaAudio.hurtLink();
      this.spawnBurst(link.x, link.y, "#ff3b5c", 12);

      if (knockback > 0) {
        const ang = Math.atan2(link.y - srcY, link.x - srcX);
        link.x += Math.cos(ang) * knockback * 0.14;
        link.y += Math.sin(ang) * knockback * 0.14;
        const r = this.map.resolveCircleCollision(link.x, link.y, link.radius, link.flying);
        link.x = r.x;
        link.y = r.y;
      }

      if (link.hp <= 0) {
        if ((this.inventory.fairy_tonic || 0) > 0) {
          this.inventory.fairy_tonic -= 1;
          link.hp = Math.min(link.maxHp, 16);
          this.showToast("Fairy Tonic automatically revived Link!");
          window.ZeldaAudio.chestFanfare();
        } else {
          this.triggerGameOver();
        }
      }
    }

    triggerGameOver() {
      this.releasePointerLock();
      window.ZeldaAudio.ganondorfAppear();
      const hasSave =
        (window.ZeldaCloud && window.ZeldaCloud.hasAnySave()) ||
        (() => {
          try {
            return Boolean(localStorage.getItem(window.ZeldaData.SAVE_KEY));
          } catch (_) {
            return false;
          }
        })();
      const choices = [
        {
          label: "Rise at Safe Sanctuary (Half Hearts)",
          action: () => {
            this.endDialogue();
            this.link.hp = Math.max(4, Math.ceil(this.link.maxHp * 0.5 / 2) * 2);
            this.link.energy = this.link.maxEnergy;
            this.link.flying = false;
            this.link.flyZ = 0;
            this.projectiles = [];
            if (this.map.region === "cavern") {
              this.link.x = 21.5 * TILE_SIZE;
              this.link.y = 11.2 * TILE_SIZE;
              if (this.flags.ganondorfAwakened && !this.flags.ganondorfDefeated) {
                this.ganondorf.hp = this.ganondorf.maxHp;
                this.ganondorf.x = 21.5 * TILE_SIZE;
                this.ganondorf.y = 5.6 * TILE_SIZE;
                this.ganondorf.state = "stalk";
              }
            } else if (this.map.region === "depth_finale") {
              this.link.x = 21.5 * TILE_SIZE;
              this.link.y = 37.5 * TILE_SIZE;
              this.flags.finaleStarted = false;
              this.ganondorf.active = false;
              this.ganondorf.visible = false;
            } else if (this.map.region === "sky_islands") {
              this.link.x = 21.5 * TILE_SIZE;
              this.link.y = 19.2 * TILE_SIZE;
            } else if (this.map.region === "shrine_trial") {
              this.link.x = 14.5 * TILE_SIZE;
              this.link.y = 24.5 * TILE_SIZE;
            } else if (String(this.map.region).startsWith("dungeon_")) {
              this.link.x = 21.5 * TILE_SIZE;
              this.link.y = 37.5 * TILE_SIZE;
            } else {
              const lookout = (window.ZeldaWorld && window.ZeldaWorld.LANDMARKS && window.ZeldaWorld.LANDMARKS.lookout) || { tx: 180, ty: 180 };
              this.link.x = (lookout.tx + 0.5) * TILE_SIZE;
              this.link.y = (lookout.ty + 1.5) * TILE_SIZE;
            }
            this.link.lastSafeX = this.link.x;
            this.link.lastSafeY = this.link.y;
            this.showToast("Restored at Sanctuary with Half Hearts!");
          }
        }
      ];
      if (hasSave) {
        choices.push({
          label: "Load Last Saved Adventure",
          action: () => {
            this.endDialogue();
            this.loadGameAsync(false);
          }
        });
      }
      this.startDialogue(
        [
          {
            speakerId: "narrator",
            name: "YOU FELL IN BATTLE",
            role: "Game Over",
            glyph: "💀",
            color: "#ff3b5c",
            text: "Gloom overwhelmed Link. Choose how to continue your trail (tip: buy Fairy Tonics from village shops for auto-revival!):",
            choices
          }
        ],
        false
      );
    }

    damageEnemy(e, amount, angle, knockback = 180, stun = 0, ignoreArmor = false) {
      let dmg = amount;
      if (e.armored && !ignoreArmor && e.stunTimer <= 0) {
        dmg = Math.max(0.8, amount * 0.55);
      } else if (e.kind === "like_like" && !e.armored) {
        dmg *= 1.65;
      }
      if ((e.kind === "lynel" || e.kind === "gloom_spawn") && this.collectedTraces && this.collectedTraces.size >= 4) {
        dmg *= 1.25;
      }
      e.hp -= dmg;
      e.hitFlash = 0.14;
      e.vx = Math.cos(angle) * knockback;
      e.vy = Math.sin(angle) * knockback;
      if (stun > 0) e.stunTimer = Math.max(e.stunTimer, stun);
      this.spawnBurst(e.x, e.y, "#ff5c7c", 8);
      this.spawnFloatingText(e.x, e.y - 18, `-${Math.round(dmg * 10) / 10}`, e.armored && !ignoreArmor && e.stunTimer <= 0 ? "#b8c8d8" : "#ffd885");
      window.ZeldaAudio.hitEnemy();
      if (window.ZeldaMultiplayer) {
        window.ZeldaMultiplayer.queueEvent("hit_enemy", { enemyId: e.id, dmg, region: this.map.region });
      }

      if (e.hp <= 0) {
        const burstColor =
          e.kind === "captain_construct" || e.kind === "shard_boss"
            ? "#f4d57a"
            : e.kind === "evermean"
            ? "#80f28b"
            : "#ff3b5c";
        this.spawnBurst(e.x, e.y, burstColor, e.kind === "shard_boss" ? 34 : 22);
        if (e.kind === "shard_boss" || e.kind === "lynel") {
          this.spawnShockwave(e.x, e.y, 120, "#f4d57a", 4);
          this.pickups.push({ kind: "rupee", x: e.x - 14, y: e.y, value: e.kind === "lynel" ? 50 : 30 });
          this.pickups.push({ kind: "heart_container", x: e.x + 14, y: e.y });
          this.inventory.golden_apple = (this.inventory.golden_apple || 0) + 1;
          if (e.id && e.id.startsWith("boss_temple_")) {
            this.completedDungeons.add(this.map.region);
            this.showToast(`Temple Cleared! Defeated ${e.bossName}! +1 Golden Apple & Heart Container!`);
          } else {
            this.showToast(`Defeated ${e.bossName || "Guardian"}! Claim the Heart Container & Golden Apple!`);
          }
        } else if (e.kind === "gloom_spawn") {
          this.spawnShockwave(e.x, e.y, 110, "#4ff2c4", 3);
          this.pickups.push({ kind: "rupee", x: e.x - 10, y: e.y, value: 35 });
          this.pickups.push({ kind: "heart", x: e.x + 10, y: e.y });
          this.inventory.sunshroom = (this.inventory.sunshroom || 0) + 1;
          this.showToast("Banished the Gloom Hands Spawn! +1 Sunshroom");
        } else if (e.kind === "captain_construct") {
          this.pickups.push({ kind: "rupee", x: e.x - 10, y: e.y, value: 20 });
          this.pickups.push({ kind: "heart", x: e.x + 10, y: e.y });
          this.inventory.monster_horn = (this.inventory.monster_horn || 0) + 1;
          this.showToast("Defeated the Captain Construct! +1 Horn");
        } else {
          this.pickups.push({ kind: Math.random() < 0.3 ? "arrows" : Math.random() < 0.5 ? "heart" : "rupee", x: e.x, y: e.y, value: Math.random() < 0.3 ? 5 : 8 });
          if (Math.random() < 0.55) {
            const dropPool = ["monster_horn", "hylian_shroom", "mighty_banana", "endura_carrot", "rock_roast", "sunshroom"];
            const dropId = dropPool[Math.floor(Math.random() * dropPool.length)];
            this.inventory[dropId] = (this.inventory[dropId] || 0) + 1;
            const dName = window.ZeldaData.ITEMS[dropId] ? window.ZeldaData.ITEMS[dropId].name : dropId;
            this.spawnFloatingText(e.x, e.y - 30, `+1 ${dName}`, "#80f28b");
          }
        }
        this.link.energy = Math.min(this.link.maxEnergy, this.link.energy + 18);
      }
    }

    damageGanondorf(amount, angle, knockback = 120, isReflectedOrb = false) {
      const g = this.ganondorf;
      if (!g || !g.active || g.hp <= 0) return;
      const traceCount = this.collectedTraces ? this.collectedTraces.size : 0;
      const finalMult = g.isFinaleForm ? (traceCount >= 4 ? 1.35 : 1 + traceCount * 0.06) : 1;
      const hitDmg = amount * finalMult;
      g.hp = Math.max(0, g.hp - hitDmg);
      g.hitFlash = 0.16;
      g.vx = Math.cos(angle) * knockback;
      g.vy = Math.sin(angle) * knockback;
      if (isReflectedOrb) {
        g.stunTimer = 1.25;
        this.hitstopTimer = 0.05;
        this.spawnShockwave(g.x, g.y, 92, "#4ff2c4", 4);
        this.spawnFloatingText(g.x, g.y - 38, `VOLLEY HIT! -${Math.round(hitDmg * 10) / 10}`, "#4ff2c4");
      } else {
        this.spawnFloatingText(g.x, g.y - 34, `-${Math.round(hitDmg * 10) / 10}`, traceCount >= 4 && g.isFinaleForm ? "#fff29a" : "#ffd885");
      }
      this.spawnBurst(g.x, g.y, "#ff3b5c", 14);
      window.ZeldaAudio.hitEnemy();
      if (window.ZeldaMultiplayer) {
        window.ZeldaMultiplayer.queueEvent("hit_ganondorf", { dmg: hitDmg, region: this.map.region });
      }

      if (g.hp <= 0) {
        this.onGanondorfDefeated();
      }
    }

    quickHeal() {
      if (this.link.hp >= this.link.maxHp) {
        this.showToast("Hearts are already full!");
        return;
      }
      if ((this.inventory.hearty_apple || 0) > 0) {
        this.useConsumable("hearty_apple");
      } else if ((this.inventory.fairy_tonic || 0) > 0) {
        this.useConsumable("fairy_tonic");
      } else {
        this.showToast("No Hearty Apples or Fairy Tonics left!");
      }
    }

    cookSelectedIngredients(ingIds) {
      if (!Array.isArray(ingIds) || ingIds.length === 0) return null;
      const meal = window.ZeldaData.cookIngredients(ingIds);
      if (!meal) return null;
      for (const id of ingIds) {
        if ((this.inventory[id] || 0) <= 0) {
          this.showToast("Missing required ingredient!");
          return null;
        }
      }
      for (const id of ingIds) {
        this.inventory[id] = Math.max(0, (this.inventory[id] || 0) - 1);
      }
      this.inventory[meal.id] = (this.inventory[meal.id] || 0) + 1;
      try { window.ZeldaAudio.cookingFanfare(); } catch (_) {}
      this.spawnBurst(this.link.x, this.link.y, "#ffe066", 26);
      this.spawnFloatingText(this.link.x, this.link.y - 28, `Cooked ${meal.name}!`, "#ffe066");
      this.showToast(`Cooked ${meal.icon} ${meal.name}! Stored in your Satchel.`);
      return meal;
    }

    useConsumable(id) {
      const qty = this.inventory[id] || 0;
      const item = window.ZeldaData.ITEMS[id];
      if (qty <= 0 || !item) return;

      const needsHp = item.healHearts && this.link.hp < this.link.maxHp;
      const hasExtraBuff = Boolean(item.bonusHearts || item.attackBuffSec || item.speedBuffSec || item.restoreEnergy || item.restoreStamina);
      if (item.healHearts && !needsHp && !hasExtraBuff) {
        this.showToast("Hearts are already full!");
        return;
      }

      this.inventory[id] = qty - 1;
      if (item.healHearts) {
        this.link.hp = Math.min(this.link.maxHp, this.link.hp + (item.healHearts >= 90 ? this.link.maxHp : item.healHearts * 4));
      }
      if (item.bonusHearts) {
        this.link.bonusHp = Math.max(this.link.bonusHp || 0, item.bonusHearts * 4);
      }
      if (item.restoreEnergy) {
        this.link.energy = Math.min(this.link.maxEnergy, this.link.energy + item.restoreEnergy);
      }
      if (item.restoreStamina) {
        this.link.stamina = this.link.maxStamina;
        this.link.exhausted = false;
      }
      if (item.attackBuffSec) {
        this.link.attackBuffTimer = Math.max(this.link.attackBuffTimer || 0, item.attackBuffSec);
        this.spawnFloatingText(this.link.x, this.link.y - 36, "⚔️ Attack Up!", "#ff9b42");
      }
      if (item.speedBuffSec) {
        this.link.speedBuffTimer = Math.max(this.link.speedBuffTimer || 0, item.speedBuffSec);
        this.spawnFloatingText(this.link.x, this.link.y - 36, "💨 Speed Up!", "#4ff2c4");
      }
      try { window.ZeldaAudio.pickupHeart(); } catch (_) {}
      this.showToast(`Used ${item.icon || ""} ${item.name}!`);
    }

    equipWeapon(itemId, silent = false) {
      const item = window.ZeldaData.ITEMS[itemId];
      if (!item || item.category !== "weapon") return false;
      if (item.slot === "melee") {
        this.link.equippedMelee = itemId;
        this.link.weaponMode = "sword";
      } else if (item.slot === "bow") {
        this.link.equippedBow = itemId;
        this.link.weaponMode = "bow";
      } else if (item.slot === "shield") {
        this.link.equippedShield = itemId;
      }
      if (!silent) {
        try { window.ZeldaAudio.dialogueBlip(660); } catch (_) {}
        this.showToast(`Equipped ${item.icon || ""} ${item.name}!`);
      }
      return true;
    }

    grantLootRewards(rewards) {
      if (!rewards) return [];
      const autoEquipped = [];
      const ITEMS = window.ZeldaData.ITEMS || {};
      if (rewards.rupees) this.rupees += rewards.rupees;
      if (rewards.arrows) this.link.arrows = (this.link.arrows || 0) + rewards.arrows;
      if (rewards.items) {
        Object.entries(rewards.items).forEach(([k, v]) => {
          const def = ITEMS[k];
          if (def && def.category === "weapon") {
            this.inventory[k] = 1;
            const curDef = def.slot === "bow"
              ? Entities.getBowDef(this)
              : def.slot === "shield"
              ? Entities.getShieldDef(this)
              : Entities.getMeleeDef(this);
            if ((def.tier || 0) > ((curDef && curDef.tier) || 0)) {
              this.equipWeapon(k, true);
              autoEquipped.push(def.name);
            }
          } else {
            this.inventory[k] = (this.inventory[k] || 0) + v;
          }
        });
      }
      if (rewards.heartContainer) {
        this.link.maxHp += 4;
        this.link.hp = this.link.maxHp;
      }
      return autoEquipped;
    }

    getSkyGateStatus() {
      const n = this.completedShrines && this.completedShrines.has("sky_shrine_north");
      const e = this.completedShrines && this.completedShrines.has("sky_shrine_east");
      return { unlocked: Boolean(n && e), count: (n ? 1 : 0) + (e ? 1 : 0) };
    }

    getShardGateStatus(shardId) {
      if (!this.completedQuests || !this.completedQuests.has("purah_survey")) {
        return { unlocked: false, reason: "Speak with Director Purah at Lookout Landing first to decode the Sky Shard locations!" };
      }
      const templeReq = {
        shard_forest: ["dungeon_forest", "Forest Temple · Deepwood Sanctum"],
        shard_eldin: ["dungeon_fire", "Fire Temple · Eldin Caldera Vault"],
        shard_gerudo: ["dungeon_lightning", "Lightning Temple · Gerudo Pyramid"]
      }[shardId];
      if (templeReq && (!this.completedDungeons || !this.completedDungeons.has(templeReq[0]))) {
        return { unlocked: false, reason: `A Temple Seal binds this Shard! Clear ${templeReq[1]} first to break the seal.` };
      }
      return { unlocked: true, reason: "" };
    }

    saveHyruleSnapshotForInterior() {
      if (this.map.region !== "hyrule" && this.map.region !== "sky_islands") return;
      this.hyruleReturnSnapshot = {
        returnRegion: this.map.region,
        x: this.link.x,
        y: this.link.y,
        terraDiffs: this.map.serializeTerraDiffs(),
        openedChests: this.map.props.filter((p) => p.type === "chest" && p.opened).map((p) => p.id),
        usedShrines: this.map.props.filter((p) => p.type === "shrine" && p.used).map((p) => p.id),
        foundKoroks: this.map.props.filter((p) => p.type === "korok" && p.found).map((p) => p.id),
        collectedShards: this.map.props.filter((p) => p.type === "sword_shard" && p.collected).map((p) => p.id),
        collectedGeoglyphs: this.map.props.filter((p) => p.type === "geoglyph" && p.collected).map((p) => p.id)
      };
    }

    enterShrineTrial(shrineId) {
      this.saveHyruleSnapshotForInterior();
      this.map = new CavernMap("shrine_trial", { shrineId });
      this.enemies = window.ZeldaWorld.createShrineEnemies(this.map);
      this.sages = [];
      this.summons = [];
      this.projectiles = [];
      this.pickups = [];
      this.link.x = 14.5 * TILE_SIZE;
      this.link.y = 24.5 * TILE_SIZE;
      this.link.lastSafeX = this.link.x;
      this.link.lastSafeY = this.link.y;
      this.link.wakingTimer = 0;
      this.link.flying = false;
      this.link.flyZ = 0;
      this.link.exhausted = false;
      this.link.stamina = this.link.maxStamina;
      this.link.bowDrawing = false;
      this.link.facingAngle = -Math.PI * 0.5;
      if ((this.link.arrows || 0) < 12) {
        this.link.arrows = 12;
      }
      this.camera.x = this.link.x;
      this.camera.y = this.link.y;
      if (this.use3D) {
        this.camera.yaw = 0;
      }
      try { window.ZeldaAudio.shrineChime(); } catch (_) {}
      this.saveGame("autosave", true);
      this.showToast("Entered Zonai Shrine of Light Trial! Solve the puzzle & claim the Light Blessing!");
    }

    enterTempleDungeon(prop) {
      this.saveHyruleSnapshotForInterior();
      this.map = new CavernMap(prop.dungeonKey, { title: prop.title });
      this.enemies = window.ZeldaWorld.createDungeonEnemies(this.map, prop.dungeonKey);
      this.sages = [];
      this.summons = [];
      this.projectiles = [];
      this.pickups = [];
      this.link.x = 21.5 * TILE_SIZE;
      this.link.y = 37.5 * TILE_SIZE;
      this.link.lastSafeX = this.link.x;
      this.link.lastSafeY = this.link.y;
      this.link.flying = false;
      this.link.flyZ = 0;
      this.camera.x = this.link.x;
      this.camera.y = this.link.y;
      try { window.ZeldaAudio.shrineChime(); } catch (_) {}
      this.saveGame("autosave", true);
      this.showToast(`Entered ${prop.title}! Flip 3 Temple Switches to unlock the Sanctum Boss!`);
    }

    enterCaveDungeon(prop) {
      this.saveHyruleSnapshotForInterior();
      this.map = new CavernMap(prop.caveKey, { title: prop.title });
      this.enemies = window.ZeldaWorld.createCaveEnemies(this.map, prop.caveKey);
      this.sages = [];
      this.summons = [];
      this.projectiles = [];
      this.pickups = [];
      this.link.x = 19.5 * TILE_SIZE;
      this.link.y = 28.5 * TILE_SIZE;
      this.link.lastSafeX = this.link.x;
      this.link.lastSafeY = this.link.y;
      this.link.flying = false;
      this.link.flyZ = 0;
      this.camera.x = this.link.x;
      this.camera.y = this.link.y;
      try { window.ZeldaAudio.setRegionMood("cavern"); window.ZeldaAudio.shrineChime(); } catch (_) {}
      this.saveGame("autosave", true);
      this.showToast(`Entered ${prop.title}! Fight deep monsters & seek cracked treasure vaults!`);
    }

    exitInteriorToHyrule() {
      const prevRegion = this.map && this.map.region;
      if (prevRegion && String(prevRegion).startsWith("cave_")) {
        const clearedBoss = this.enemies.some((e) => e.bossName && e.hp <= 0);
        if (clearedBoss) this.completedCaves.add(prevRegion);
      }
      const snap = this.hyruleReturnSnapshot;
      const targetRegion = (snap && snap.returnRegion) || "hyrule";
      this.map = new CavernMap(targetRegion);
      this.enemies = targetRegion === "sky_islands"
        ? Entities.createSkyEnemies()
        : window.ZeldaWorld.createHyruleEnemies(this.map);
      this.sages = [];
      this.summons = [];
      this.projectiles = [];
      this.pickups = [];
      if (snap) {
        this.map.applyTerraDiffs(snap.terraDiffs);
        const op = new Set(snap.openedChests || []);
        const sh = new Set(snap.usedShrines || []);
        const kr = new Set(snap.foundKoroks || []);
        const sd = new Set(snap.collectedShards || []);
        const gg = new Set(snap.collectedGeoglyphs || []);
        for (const p of this.map.props) {
          if (p.type === "chest" && op.has(p.id)) p.opened = true;
          if (p.type === "shrine" && (sh.has(p.id) || this.completedShrines.has(p.id))) p.used = true;
          if (p.type === "korok" && kr.has(p.id)) p.found = true;
          if (p.type === "sword_shard" && sd.has(p.id)) p.collected = true;
          if (p.type === "geoglyph" && gg.has(p.id)) p.collected = true;
          if (p.type === "god_trace" && this.collectedTraces.has(p.id)) p.collected = true;
        }
        const landTx = Math.floor(snap.x / TILE_SIZE);
        const landTy = Math.floor((snap.y + TILE_SIZE * 0.7) / TILE_SIZE);
        this.link.x = snap.x;
        this.link.y = this.map.isWalkableForLink(landTx, landTy) ? snap.y + TILE_SIZE * 0.7 : snap.y;
      } else {
        const lm = window.ZeldaWorld.LANDMARKS.lookout;
        this.link.x = targetRegion === "sky_islands" ? 21.5 * TILE_SIZE : (lm.tx + 0.5) * TILE_SIZE;
        this.link.y = targetRegion === "sky_islands" ? 19.2 * TILE_SIZE : (lm.ty + 1.5) * TILE_SIZE;
      }
      this.link.wakingTimer = 0;
      this.link.exhausted = false;
      this.link.stamina = this.link.maxStamina;
      this.link.lastSafeX = this.link.x;
      this.link.lastSafeY = this.link.y;
      this.link.flying = false;
      this.link.flyZ = 0;
      this.camera.x = this.link.x;
      this.camera.y = this.link.y;
      try { window.ZeldaAudio.setRegionMood(targetRegion); } catch (_) {}
      if (targetRegion === "sky_islands") {
        const skyGate = this.getSkyGateStatus();
        if (skyGate.unlocked && !this.inventory.sky_sigil) {
          this.inventory.sky_sigil = 1;
          this.showToast("Sky Seal Broken! Hyrule Dive Portal is now Open!");
        } else {
          this.showToast(`Returned to Great Sky Islands (${skyGate.count}/2 Sky Shrines)!`);
        }
      } else {
        this.showToast("Returned to Hyrule Open World!");
      }
      this.saveGame("autosave", true);
    }

    activateDungeonSwitch(sw, fromRemote = false) {
      if (!sw || sw.activated) return;
      sw.activated = true;
      try { window.ZeldaAudio.summon(); } catch (_) {}
      this.spawnBurst(sw.x, sw.y, "#4ff2c4", 24);
      this.spawnShockwave(sw.x, sw.y, 90, "#4ff2c4", 3);
      if (!fromRemote && window.ZeldaMultiplayer) {
        window.ZeldaMultiplayer.queueEvent("switch_flip", { switchId: sw.id });
      }
      const switches = this.map.props.filter((p) => p.type === "dungeon_switch");
      const doneCnt = switches.filter((p) => p.activated).length;
      if (doneCnt >= switches.length) {
        this.map.setGatesOpen(true);
        try { window.ZeldaAudio.chestFanfare(); } catch (_) {}
        this.showToast("All Rune Switches Activated! Inner Sanctum Gate Unlocked!");
      } else {
        this.showToast(`Activated ${sw.label || "Rune Switch"} (${doneCnt}/${switches.length})!`);
      }
    }

    claimShrineBlessing(altar) {
      if (altar.claimed) {
        this.exitInteriorToHyrule();
        return;
      }
      altar.claimed = true;
      if (altar.shrineId) this.completedShrines.add(altar.shrineId);
      this.link.lightBlessings = (this.link.lightBlessings || 0) + 1;
      this.link.maxStamina += 25;
      this.link.stamina = this.link.maxStamina;
      this.link.maxHp += 4;
      this.link.hp = this.link.maxHp;
      this.link.energy = this.link.maxEnergy;
      try { window.ZeldaAudio.chestFanfare(); } catch (_) {}
      this.spawnBurst(altar.x, altar.y, "#56f275", 36);
      this.saveGame("autosave", true);
      const returnToSky = this.hyruleReturnSnapshot && this.hyruleReturnSnapshot.returnRegion === "sky_islands";
      this.startDialogue(
        [
          {
            speakerId: "rauru",
            name: "Light of Blessing",
            role: "Goddess Shrine Cleared",
            glyph: "✨",
            color: "#56f275",
            text: "You conquered this Shrine of Light! Link receives +1 Light of Blessing, +1 Heart Container, and +25 Max Stamina!",
            choices: [
              {
                label: returnToSky ? "🪽 Return to Great Sky Islands" : "🌟 Return to Hyrule Outside Shrine",
                action: () => {
                  this.endDialogue();
                  this.exitInteriorToHyrule();
                }
              },
              {
                label: "Stay Inside Shrine",
                action: () => this.endDialogue()
              }
            ]
          }
        ],
        false
      );
    }

    updateProximityInteractables() {
      const link = this.link;
      this.nearbyPrompt = null;
      this.nearbyInteract = null;

      if (link.mountedVehicleId && this.zonai) {
        this.nearbyPrompt = "[F] Dismount Zonai Vehicle";
        this.nearbyInteract = () => this.zonai.dismountVehicle();
        return;
      }

      // Check Chests & Lore Tablets
      for (const p of this.map.props) {
        const d = Math.hypot(p.x - link.x, p.y - link.y);
        if (p.type === "zonai_dispenser" && d < 68) {
          this.nearbyPrompt = "[F] Zonai Capsule Dispenser & Autobuild";
          this.nearbyInteract = () => {
            try { window.ZeldaAudio.dispenserGacha(); } catch (_) {}
            if (this.ui && this.ui.openZonaiModal) {
              this.ui.openZonaiModal(true);
            }
          };
          return;
        }
        if (p.type === "chest" && !p.opened && d < 52) {
          this.nearbyPrompt = "[F] Open Treasure Chest";
          this.nearbyInteract = () => {
            p.opened = true;
            window.ZeldaAudio.chestFanfare();
            this.spawnBurst(p.x, p.y, "#f4d57a", 24);
            const autoEq = this.grantLootRewards(p.rewards);
            if (p.id === "chest_east_trial") {
              this.flags.eastChestOpened = true;
            }
            const extraMsg = autoEq.length > 0 ? ` (Equipped: ${autoEq.join(", ")}!)` : "";
            this.showToast(p.rewardText + extraMsg);
            this.saveGame("autosave", true);
            this.startDialogue([{ speakerId: "chest", name: "Treasure Chest", role: "Relic Found", glyph: "🎁", color: "#f4d57a", text: p.rewardText + extraMsg }], false);
          };
          return;
        }
        if (p.type === "shrine" && d < 56) {
          this.nearbyPrompt = p.used || this.completedShrines.has(p.id)
            ? "[F] Rest at Goddess Shrine"
            : "[F] Enter Shrine of Light Trial";
          this.nearbyInteract = () => {
            this.link.hp = this.link.maxHp;
            this.link.energy = this.link.maxEnergy;
            this.link.stamina = this.link.maxStamina;
            if (!p.used && !this.completedShrines.has(p.id)) {
              this.startDialogue(
                [
                  {
                    speakerId: "rauru",
                    name: "Shrine of Light",
                    role: "Ancient Zonai Trial",
                    glyph: "⛩️",
                    color: "#56f275",
                    text: "A radiant Zonai Shrine stands before you. Step inside to conquer its trial and claim a Light of Blessing (+1 Heart Container & +25 Stamina)?",
                    choices: [
                      {
                        label: "⛩️ Enter Shrine Trial",
                        action: () => {
                          this.endDialogue();
                          this.enterShrineTrial(p.id);
                        }
                      },
                      { label: "Rest Outside Only", action: () => this.endDialogue() }
                    ]
                  }
                ],
                false
              );
            } else {
              window.ZeldaAudio.pickupHeart();
              this.spawnBurst(p.x, p.y, "#4ff2c4", 16);
              this.showToast("Hearts & Energy Restored at the Shrine!");
            }
          };
          return;
        }
        if (p.type === "cooking_pot" && d < 56) {
          this.nearbyPrompt = "[F] Cook at Hyrule Cauldron";
          this.nearbyInteract = () => this.ui.openCookingModal();
          return;
        }
        if (p.type === "dungeon_entrance" && d < 64) {
          const cleared = this.completedDungeons && this.completedDungeons.has(p.dungeonKey);
          this.nearbyPrompt = `[F] Enter ${p.title}${cleared ? " (Cleared)" : ""}`;
          this.nearbyInteract = () => {
            this.startDialogue(
              [
                {
                  speakerId: "rauru",
                  name: p.title,
                  role: "Elemental Hyrule Temple",
                  glyph: "🏛️",
                  color: p.color || "#f4d57a",
                  text: `Ancient energy surges inside ${p.title}. Solve its Rune Switch locks, defeat the Temple Guardian Boss, and claim rare spoils!`,
                  choices: [
                    {
                      label: `🏛️ Enter ${p.title}`,
                      action: () => {
                        this.endDialogue();
                        this.enterTempleDungeon(p);
                      }
                    },
                    { label: "Step Back", action: () => this.endDialogue() }
                  ]
                }
              ],
              false
            );
          };
          return;
        }
        if (p.type === "dungeon_switch" && !p.activated && d < 56) {
          this.nearbyPrompt = `[F] / Sword: Activate ${p.label || "Rune Switch"}`;
          this.nearbyInteract = () => this.activateDungeonSwitch(p);
          return;
        }
        if (p.type === "blessing_altar" && d < 58) {
          this.nearbyPrompt = "[F] Claim Light of Blessing";
          this.nearbyInteract = () => this.claimShrineBlessing(p);
          return;
        }
        if (p.type === "cave_entrance" && d < 62) {
          const cleared = this.completedCaves && this.completedCaves.has(p.caveKey);
          this.nearbyPrompt = `[F] Enter ${p.title}${cleared ? " (Cleared)" : ""}`;
          this.nearbyInteract = () => {
            this.startDialogue(
              [
                {
                  speakerId: "rauru",
                  name: p.title,
                  role: "Subterranean Cavern",
                  glyph: "🕳️",
                  color: p.color || "#4ff2c4",
                  text: `Cool subterranean drafts rise from ${p.title}. Armed monsters and cracked treasure vaults wait below — explore inside?`,
                  choices: [
                    {
                      label: `🕳️ Enter ${p.title}`,
                      action: () => {
                        this.endDialogue();
                        this.enterCaveDungeon(p);
                      }
                    },
                    { label: "Stay Outside", action: () => this.endDialogue() }
                  ]
                }
              ],
              false
            );
          };
          return;
        }
        if (p.type === "pyramid" && d < 105) {
          this.nearbyPrompt = `[F] Inspect ${p.name || "Ancient Desert Pyramid"}`;
          this.nearbyInteract = () => {
            this.startDialogue([{ speakerId: "tablet", name: p.name || "Sand Pyramid", role: "Ancient Monument", glyph: "🔺", color: "#f8e05a", text: "A towering Gerudo step pyramid etched with Zonai filigree! Seek nearby crypts, chests, and Lightning Temple portals around its sands." }], false);
          };
          return;
        }
        if (p.type === "dungeon_exit_portal" && d < 62) {
          const returnToSky = this.hyruleReturnSnapshot && this.hyruleReturnSnapshot.returnRegion === "sky_islands";
          this.nearbyPrompt = returnToSky ? "[F] Return to Sky Islands" : "[F] Exit to Surface";
          this.nearbyInteract = () => this.exitInteriorToHyrule();
          return;
        }
        if (p.type === "korok" && !p.found && d < 50) {
          this.nearbyPrompt = "[F] Examine Shimmering Leaves";
          this.nearbyInteract = () => {
            p.found = true;
            this.rupees += 50;
            this.inventory.hearty_apple = (this.inventory.hearty_apple || 0) + 1;
            window.ZeldaAudio.chestFanfare();
            this.spawnBurst(p.x, p.y, "#f4d57a", 22);
            this.startDialogue(
              [{ speakerId: "korok", name: "Sky Korok", role: "Hidden Spirit", glyph: "🌿", color: "#80f28b", pitch: 760, text: "Yahaha! You found me high in the clouds! Take 50 Rupees and a Hearty Apple!" }],
              false
            );
          };
          return;
        }
        if (p.type === "tablet" && d < 54) {
          this.nearbyPrompt = "[F] Read Ancient Mural";
          this.nearbyInteract = () => {
            this.startDialogue([{ speakerId: "tablet", name: p.title, role: "Ancient Carving", glyph: "◈", color: "#4ff2c4", text: p.text }], false);
          };
          return;
        }
        if (p.type === "dive_portal" && d < 64) {
          const skyGate = this.getSkyGateStatus();
          this.nearbyPrompt = skyGate.unlocked
            ? "[F] Dive Portal to Hyrule Open World"
            : `[F] Cloud Barrier Locked (${skyGate.count}/2 Sky Shrines)`;
          this.nearbyInteract = () => {
            if (!skyGate.unlocked) {
              this.startDialogue(
                [
                  {
                    speakerId: "rauru",
                    name: "Sky Sanctuary Seal",
                    role: "Cloud Barrier Gate",
                    glyph: "⛩️",
                    color: "#f4d57a",
                    text: `The dense cloud barrier seals Hyrule below! Conquer BOTH Shrines of Light on the Sky Archipelago (North Shrine of Memories & Far-East Construct Citadel Shrine) to forge the Sky Seal (${skyGate.count}/2 cleared).`
                  }
                ],
                false
              );
              return;
            }
            this.startDialogue(
              [
                {
                  speakerId: "rauru",
                  text: "The Sky Seal shines bright! Below these clouds stretches Hyrule Open World: report first to Director Purah at Lookout Landing, then brave the Elemental Temples and Traces of Gods. Ready to dive?",
                  choices: [
                    {
                      label: "🪽 Dive to Hyrule Open World",
                      action: () => {
                        this.endDialogue();
                        this.diveToHyrule();
                      }
                    },
                    {
                      label: "Stay on Sky Islands",
                      action: () => this.endDialogue()
                    }
                  ]
                }
              ],
              false
            );
          };
          return;
        }
        if (p.type === "tower" && d < 64) {
          const unlocked = this.unlockedTowers.has(p.towerId);
          this.nearbyPrompt = unlocked
            ? `[F] ${p.towerName} Skyview Pad — Fast Travel`
            : `[F] Activate ${p.towerName} Skyview Tower`;
          this.nearbyInteract = () => {
            if (!this.unlockedTowers.has(p.towerId)) {
              this.unlockedTowers.add(p.towerId);
              const tw = (this.map.towers || []).find((t) => t.id === p.towerId);
              if (tw) tw.unlocked = true;
              window.ZeldaAudio.chestFanfare();
              this.spawnBurst(p.x, p.y, "#4ff2c4", 26);
              this.spawnShockwave(p.x, p.y, 110, "#4ff2c4", 3.5);
              this.showToast(`Skyview Tower Unlocked: ${p.towerName}!`);
              return;
            }
            const choices = (this.map.towers || [])
              .filter((t) => t.id !== p.towerId && this.unlockedTowers.has(t.id))
              .map((t) => ({
                label: `🗼 ${t.name}`,
                action: () => {
                  this.endDialogue();
                  this.warpToTower(t.id);
                }
              }));
            choices.push({
              label: "🪽 Great Sky Islands",
              action: () => {
                this.endDialogue();
                this.warpToSkyIslands();
              }
            });
            choices.push({
              label: "Close",
              action: () => this.endDialogue()
            });
            this.startDialogue(
              [
                {
                  speakerId: "purah",
                  name: `${p.towerName} Skyview Pad`,
                  role: "Purah Pad Fast Travel",
                  glyph: "🗼",
                  color: "#4ff2c4",
                  text: "Select an unlocked Skyview Tower or the Great Sky Islands to warp immediately.",
                  choices
                }
              ],
              false
            );
          };
          return;
        }
        if (p.type === "sword_shard" && !p.collected && d < 58) {
          this.nearbyPrompt = `[F] Claim ${p.shardName}`;
          this.nearbyInteract = () => {
            const guardian = this.enemies.find((en) => en.id === p.bossId && en.hp > 0);
            if (guardian) {
              this.showToast(`Defeat ${guardian.bossName || "the Shard Guardian"} first!`);
              return;
            }
            const gate = this.getShardGateStatus(p.id);
            if (!gate.unlocked) {
              this.startDialogue([{ speakerId: "rauru", name: "Sealed Sword Shard", role: "Forced Quest Seal", glyph: "⛩️", color: "#ff708c", text: gate.reason }], false);
              return;
            }
            p.collected = true;
            this.link.swordShards = Math.min(3, (this.link.swordShards || 0) + 1);
            window.ZeldaAudio.chestFanfare();
            this.spawnBurst(p.x, p.y, "#4ff2c4", 36);
            this.spawnShockwave(p.x, p.y, 130, "#4ff2c4", 4);
            this.saveGame("autosave", true);
            if (this.link.swordShards >= 3) {
              this.link.swordBroken = false;
              this.ui.renderHotbar();
              this.ui.updateHUD();
              this.showToast("All 3 Shards Recovered — Master Sword, Summon & Terraform Restored!");
              this.startDialogue(
                [
                  {
                    speakerId: "rauru",
                    text: `Link! You recovered ${p.shardName}! All three sacred fragments unite in radiant light — the Master Sword is reforged, restoring your Summon [Q] and Terraform [R] powers! Return to Hyrule Castle Chasm north of Lookout Landing when ready to save Princess Zelda.`
                  }
                ],
                false
              );
            } else {
              this.showToast(`Recovered ${p.shardName} (${this.link.swordShards}/3)!`);
              this.startDialogue(
                [
                  {
                    speakerId: "rauru",
                    text: `You reclaimed ${p.shardName} (${this.link.swordShards}/3). Seek the remaining shards across Hyrule's wilderness.`
                  }
                ],
                false
              );
            }
            return;
          };
          return;
        }
        if (p.type === "geoglyph" && !p.collected && d < 64) {
          this.nearbyPrompt = `[F] Touch ${p.title}`;
          this.nearbyInteract = () => {
            p.collected = true;
            if (p.reward === "heart") {
              this.link.maxHp += 4;
              this.link.hp = this.link.maxHp;
              this.spawnFloatingText(link.x, link.y - 24, "+1 Heart Container!", "#ff5e7d");
            } else {
              this.link.maxStamina += 25;
              this.link.stamina = this.link.maxStamina;
              this.spawnFloatingText(link.x, link.y - 24, "+25 Max Stamina!", "#42e88b");
            }
            window.ZeldaAudio.chestFanfare();
            this.spawnBurst(p.x, p.y, "#f4d57a", 34);
            this.spawnShockwave(p.x, p.y, 130, "#f4d57a", 4);
            this.ui.updateHUD();
            this.startDialogue(
              [
                {
                  speakerId: "zelda",
                  name: p.title,
                  role: "Dragon's Tear Memory",
                  glyph: "💧",
                  color: "#f4d57a",
                  text: p.text
                }
              ],
              false
            );
          };
          return;
        }
        if (p.type === "god_trace" && !p.collected && d < 66) {
          this.nearbyPrompt = `[F] Awaken ${p.title}`;
          this.nearbyInteract = () => {
            p.collected = true;
            this.collectedTraces.add(p.id);
            if (p.id === "god_trace_farore") {
              this.link.maxStamina += 30;
              this.link.stamina = this.link.maxStamina;
            } else if (p.id === "god_trace_din") {
              this.flags.dinPowerBoost = true;
            } else if (p.id === "god_trace_nayru") {
              this.recalcBatteryMax();
              this.link.energy = this.link.maxEnergy;
            } else if (p.id === "god_trace_rauru") {
              this.link.maxHp += 4;
              this.link.hp = this.link.maxHp;
            }
            window.ZeldaAudio.chestFanfare();
            this.spawnBurst(p.x, p.y, p.color || "#f4d57a", 38);
            this.spawnShockwave(p.x, p.y, 145, p.color || "#f4d57a", 4);
            this.spawnFloatingText(link.x, link.y - 26, p.rewardText, p.color || "#f4d57a");
            this.ui.updateHUD();
            const count = this.collectedTraces.size;
            this.saveGame("autosave", true);
            this.showToast(
              count >= 4
                ? "ALL 4 TRACES OF GODS UNITED! Tri-Goddess True Strike Awakened against Ganondorf!"
                : `Trace of Gods (${count}/4): ${p.rewardText}`
            );
            this.startDialogue(
              [
                {
                  speakerId: "rauru",
                  name: p.title,
                  role: `Traces of Gods (${count}/4)`,
                  glyph: "🔺",
                  color: p.color || "#f4d57a",
                  text: count >= 4
                    ? `${p.text} All four Traces of Gods now blaze as one! Descend into Hyrule Castle Chasm and destroy Demon King Ganondorf once and for all!`
                    : `${p.text} (${count}/4 Sacred Traces awakened across Hyrule.)`
                }
              ],
              false
            );
          };
          return;
        }
        if (p.type === "depths_portal" && d < 76) {
          this.nearbyPrompt = "[F] Hyrule Castle Chasm (Final Sanctum)";
          this.nearbyInteract = () => this.promptDepthsDive();
          return;
        }
      }

      // Check Hyrule Townspeople, Shops & New Sages
      if (this.map.npcs && this.map.npcs.length > 0) {
        let closestNpc = null;
        let closestNpcDist = 60;
        for (const n of this.map.npcs) {
          const d = Math.hypot(n.x - link.x, n.y - link.y);
          if (d < closestNpcDist) {
            closestNpcDist = d;
            closestNpc = n;
          }
        }
        if (closestNpc) {
          this.nearbyPrompt = closestNpc.shop
            ? `[F] Browse ${closestNpc.name}'s Shop`
            : closestNpc.armorForge
            ? `[F] Upgrade Armor (${closestNpc.name})`
            : `[F] Speak with ${closestNpc.name}`;
          this.nearbyInteract = () => {
            if (closestNpc.shop) {
              this.openShopDialogue(closestNpc);
              return;
            }
            if (closestNpc.armorForge) {
              this.openArmorForge(closestNpc);
              return;
            }
            if (closestNpc.questId && !this.completedQuests.has(closestNpc.questId)) {
              this.completedQuests.add(closestNpc.questId);
              if (closestNpc.unlockSage) {
                this.unlockedNewSages.add(closestNpc.unlockSage);
                this.activeVows.add(closestNpc.unlockSage);
              }
              if (closestNpc.unlockSecondSage) {
                this.unlockedNewSages.add(closestNpc.unlockSecondSage);
                this.activeVows.add(closestNpc.unlockSecondSage);
              }
              if (closestNpc.questId === "hestu_grove") {
                this.inventory.korok_seed = (this.inventory.korok_seed || 0) + 2;
                this.rupees += 30;
              } else if (closestNpc.questId === "hateno_school") {
                this.inventory.fairy_tonic = (this.inventory.fairy_tonic || 0) + 1;
                this.rupees += 40;
              } else if (closestNpc.questId === "rito_gale") {
                this.link.maxStamina += 30;
                this.link.stamina = this.link.maxStamina;
                this.rupees += 60;
              } else if (closestNpc.questId === "penn_gazette") {
                this.inventory.energizing_elixir = (this.inventory.energizing_elixir || 0) + 1;
                this.rupees += 40;
              }
              this.recalcBatteryMax();
              window.ZeldaAudio.chestFanfare();
              this.spawnBurst(closestNpc.x, closestNpc.y, closestNpc.color || "#4ff2c4", 24);
              let rewardToast = `Quest Complete (${closestNpc.name}): +1 Elixir & +40 Rupees!`;
              if (closestNpc.unlockSage) {
                rewardToast = `New Sage Vow Unlocked: ${closestNpc.name}! Check [E] Inventory -> Sages!`;
              } else if (closestNpc.questId === "hestu_grove") {
                rewardToast = "Quest Reward from Hestu: +2 Sky Korok Seeds & +30 Rupees!";
              } else if (closestNpc.questId === "hateno_school") {
                rewardToast = "Reward from Symin: +1 Fairy Tonic & +40 Rupees!";
              } else if (closestNpc.questId === "rito_gale") {
                rewardToast = "Rito Talisman: +30 Max Stamina & +60 Rupees!";
              }
              this.showToast(rewardToast);
            }
            this.startDialogue(
              [
                {
                  speakerId: closestNpc.id,
                  name: closestNpc.name,
                  role: closestNpc.role,
                  glyph: closestNpc.glyph,
                  color: closestNpc.color,
                  text: closestNpc.text
                }
              ],
              false
            );
          };
          return;
        }
      }

      // Check Nearby Assembled Zonai Contraption / Vehicle
      if (this.zonai) {
        const nearVeh = this.zonai.findNearbyVehicleInteract();
        if (nearVeh) {
          this.nearbyPrompt = `[F] Board ${nearVeh.name || "Zonai Craft"}`;
          this.nearbyInteract = () => this.zonai.mountOrToggleVehicle(nearVeh);
          return;
        }
      }

      // Check Hyrule Castle Chasm (in Hyrule Open World)
      const chasmLm = (window.ZeldaWorld && window.ZeldaWorld.LANDMARKS && window.ZeldaWorld.LANDMARKS.chasm) || { tx: 180, ty: 68 };
      if (this.map.region === "hyrule" && Math.hypot(link.x - (chasmLm.tx + 0.5) * TILE_SIZE, link.y - (chasmLm.ty + 0.5) * TILE_SIZE) < 8.5 * TILE_SIZE) {
        this.nearbyPrompt = "[F] Inspect Hyrule Castle Chasm";
        this.nearbyInteract = () => this.promptDepthsDive();
        return;
      }

      // Check North Trial Gate (Cavern only)
      if (this.map.region === "cavern" && link.y < 4.5 * TILE_SIZE && Math.abs(link.x - 21.5 * TILE_SIZE) < 72) {
        this.nearbyPrompt = "[F] Inspect Trial Gate";
        this.nearbyInteract = () => {
          const msg = this.flags.ganondorfDefeated
            ? "The Gate of the First Trail hums with awakened Goddess light! The next chapter of The Legend of Zelda: Trails of Gods awaits what you add next."
            : "The Ancient Trial Gate is sealed by dark Gloom.";
          this.startDialogue([{ speakerId: "gate", name: "Gate of the First Trail", role: "Sanctum Threshold", glyph: "▲", color: "#4ff2c4", text: msg }], false);
        };
        return;
      }

      // Check Zelda & Sages
      let closestSage = null;
      let closestDist = 56;
      for (const s of this.sages) {
        const d = Math.hypot(s.x - link.x, s.y - link.y);
        if (d < closestDist) {
          closestDist = d;
          closestSage = s;
        }
      }
      if (closestSage) {
        this.nearbyPrompt = `[F] Speak with ${closestSage.name}`;
        this.nearbyInteract = () => {
          const stage = this.flags.ganondorfDefeated
            ? "afterBoss"
            : this.flags.ganondorfAwakened
            ? "duringBoss"
            : "beforeBoss";
          this.startDialogue([{ speakerId: closestSage.id, text: closestSage.lines[stage] }], false);
        };
      }
    }

    openShopDialogue(npc) {
      const shopItems = window.ZeldaData.SHOP_ITEMS || [];
      const choices = shopItems.map((entry) => {
        const item = window.ZeldaData.ITEMS[entry.id];
        const held = entry.id === "arrow_bundle_10" ? (this.link.arrows || 0) : (this.inventory[entry.id] || 0);
        return {
          label: `${item.icon} ${item.name} (${entry.price}💎 · x${held})`,
          action: () => {
            if (this.rupees < entry.price) {
              this.showToast(`Need ${entry.price} Rupees!`);
              window.ZeldaAudio.hurtLink();
              return;
            }
            this.rupees -= entry.price;
            if (entry.id === "arrow_bundle_10") {
              this.link.arrows = (this.link.arrows || 0) + (item.arrowCount || 10);
              this.showToast(`Bought +${item.arrowCount || 10} Arrows (Total: ${this.link.arrows})!`);
            } else if (item.category === "weapon") {
              this.inventory[entry.id] = 1;
              this.equipWeapon(entry.id, true);
              this.showToast(`Bought & Equipped ${item.name}!`);
            } else {
              this.inventory[entry.id] = (this.inventory[entry.id] || 0) + 1;
              this.showToast(`Bought ${item.name}!`);
            }
            window.ZeldaAudio.pickupRupee();
            this.openShopDialogue(npc);
          }
        };
      });
      choices.push({
        label: "Leave Shop",
        action: () => this.endDialogue()
      });

      this.startDialogue(
        [
          {
            speakerId: npc.id,
            name: npc.name,
            role: `${npc.role} · Purse: ${this.rupees} Rupees`,
            glyph: npc.glyph,
            color: npc.color,
            text: `[${this.rupees}💎] ${npc.text}`,
            choices
          }
        ],
        false
      );
    }

    openArmorForge(npc) {
      const lv = this.link.armorLevel || 0;
      const costs = [50, 90, 140];
      const choices = [];
      if (lv < 3) {
        const cost = costs[lv];
        choices.push({
          label: `🛡️ Upgrade Champion's Tunic Lv ${lv + 1} (${cost}💎 · -${lv + 1} Damage Taken)`,
          action: () => {
            if (this.rupees < cost) {
              this.showToast(`Need ${cost} Rupees!`);
              window.ZeldaAudio.hurtLink();
              return;
            }
            this.rupees -= cost;
            this.link.armorLevel = lv + 1;
            window.ZeldaAudio.chestFanfare();
            this.spawnBurst(this.link.x, this.link.y, "#4ff2c4", 26);
            this.showToast(`Champion's Tunic Tempered to Level ${this.link.armorLevel}!`);
            this.openArmorForge(npc);
          }
        });
      }
      choices.push({
        label: "Leave Armor Forge",
        action: () => this.endDialogue()
      });

      const statusText =
        lv >= 3
          ? "Your Champion's Tunic is forged to maximum Divine Perfection (Lv 3, -3 incoming damage)!"
          : `[Current Tunic Lv ${lv}/3 · ${this.rupees}💎] ${npc.text}`;

      this.startDialogue(
        [
          {
            speakerId: npc.id,
            name: npc.name,
            role: `${npc.role} · Defense Lv ${lv}`,
            glyph: npc.glyph,
            color: npc.color,
            text: statusText,
            choices
          }
        ],
        false
      );
    }

    promptDepthsDive() {
      const swordReady = !this.link.swordBroken && this.link.swordShards >= 3;
      const tc = this.collectedTraces ? this.collectedTraces.size : 0;
      if (!swordReady || tc < 3) {
        this.startDialogue(
          [
            {
              speakerId: "rauru",
              name: "Abyssal Chasm Barrier",
              role: "Forced Story Seal",
              glyph: "🔥",
              color: "#ff3b5c",
              text: `An impenetrable Gloom Seal wards Hyrule Castle Chasm! You must Reforge all 3 Master Sword Shards (${this.link.swordShards}/3) AND awaken at least 3 of the 4 Traces of Gods (${tc}/3 required) before descending to face Ganondorf!`
            }
          ],
          false
        );
        return;
      }
      const warning = tc >= 4
        ? "The reforged Master Sword AND all 4 Traces of Gods blaze together! Descend into The Depths Sanctum to destroy Ganondorf once and for all and rescue Zelda!"
        : `The Master Sword is reforged (${tc}/4 Traces of Gods awakened). Awakening the final Trace grants full Tri-Goddess True Strike — descend now or gather the 4th Trace first?`;
      this.startDialogue(
        [
          {
            speakerId: "rauru",
            text: warning,
            choices: [
              {
                label: "⚔️ Dive into The Depths (End Ganondorf Forever)",
                action: () => {
                  this.endDialogue();
                  this.diveToDepthsFinale();
                }
              },
              {
                label: "Explore Hyrule & Gather Traces",
                action: () => this.endDialogue()
              }
            ]
          }
        ],
        false
      );
    }

    getCurrentObjective() {
      const tc = this.collectedTraces ? this.collectedTraces.size : 0;
      const dgn = this.completedDungeons ? this.completedDungeons.size : 0;
      if (this.flags.gameCompleted) {
        return "Trails of Gods Fulfilled! Ganondorf Vanquished Forever — Enjoy Free-Roam Hyrule!";
      }
      if (this.map.region === "depth_finale") {
        return "The Depths Sanctum — Shatter Ganondorf's Secret Stone Once and For All!";
      }
      if (this.map.region && String(this.map.region).startsWith("cave_")) {
        const title = (this.map.meta && this.map.meta.title) || "Subterranean Cavern";
        return `Exploring ${title} — Defeat Cave Guardians & Crack Vaults for Rare Weapons!`;
      }
      if (this.map.region === "hyrule" || this.flags.hyruleEntered) {
        if (!this.completedQuests.has("purah_survey")) {
          return "REQUIRED Act III-1: Speak with Director Purah at Lookout Landing to unseal the Sword Shards!";
        }
        if (this.link.swordShards < 3 || tc < 3) {
          return `REQUIRED Act III-2: Temples (${dgn}/3) · Sword Shards (${this.link.swordShards}/3) · Traces of Gods (${tc}/4)`;
        }
        return "Act IV: Sword Reforged & Traces Awakened! Dive Hyrule Castle Chasm to End Ganondorf!";
      }
      if (this.flags.skyAwakened) {
        const sg = this.getSkyGateStatus();
        return sg.unlocked
          ? "Sky Seal Unlocked! Dive South/Runway Portal to Reach Hyrule Open World!"
          : `REQUIRED Act II: Conquer Both Sky Shrines (${sg.count}/2) — North & Far-East Citadel!`;
      }
      if (!this.flags.ganondorfDefeated) {
        return "Act I: Battle Demon King Ganondorf! ([LMB] Sword / [Q] Summon / [R] Terraform / [E] Menu)";
      }
      return "Follow the Abyssal Path...";
    }

    getQuestEntries() {
      const tc = this.collectedTraces ? this.collectedTraces.size : 0;
      const sg = this.getSkyGateStatus();
      const cv = this.completedCaves ? this.completedCaves.size : 0;
      const quests = [
        {
          title: "Clash at the Awakening Sanctum [MAIN]",
          desc: "Wake with Zelda and the Sages and confront Demon King Ganondorf.",
          done: this.flags.ganondorfDefeated
        },
        {
          title: "Battle Tutorial Mastery",
          desc: "Try Move [WASD], Dash [Shift], Master Sword, Summon [Q], Terraform [R], and Menu [E].",
          done: this.tutorial.completed
        }
      ];
      if (this.flags.skyAwakened || this.flags.hyruleEntered) {
        const tearCount = this.map.region === "hyrule"
          ? this.map.props.filter((p) => p.type === "geoglyph" && p.collected).length
          : 0;
        quests.push(
          {
            title: `Unseal the Great Sky Barrier (${sg.count}/2 Shrines) [REQUIRED]`,
            desc: "Glide across the Great Sky Islands to clear North Shrine & Far-East Citadel Shrine before diving to Hyrule.",
            done: sg.unlocked && this.flags.hyruleEntered
          },
          {
            title: "Purah's Lookout Survey [REQUIRED]",
            desc: "Speak with Director Purah at Lookout Landing to unseal the 3 Master Sword Shards (+40 Max Energy).",
            done: this.completedQuests.has("purah_survey")
          },
          {
            title: `Clear Elemental Temples & Gerudo Pyramid (${this.completedDungeons ? this.completedDungeons.size : 0}/4) [REQUIRED]`,
            desc: "Brave Deepwood Forest, Eldin Fire, Gerudo Lightning Pyramid & Stormwind Ark Temples to unseal the Sword Shards.",
            done: Boolean(this.completedDungeons && this.completedDungeons.size >= 3)
          },
          {
            title: `Reforge the Master Sword (${this.link.swordShards}/3 Shards) [REQUIRED]`,
            desc: "After clearing their Elemental Temples, defeat the Shard Guardians and claim all 3 Master Sword fragments.",
            done: this.link.swordShards >= 3
          },
          {
            title: `Follow the Traces of Gods (${tc}/4 Relics) [REQUIRED >=3]`,
            desc: "Awaken the Altars of Farore, Din, Nayru, and Rauru & Sonia across Hyrule to break the Chasm Finale Seal.",
            done: tc >= 3
          },
          {
            title: "Save Princess Zelda & End Ganondorf Forever [FINAL]",
            desc: "With the Reforged Sword & >=3 Traces of Gods, dive into Hyrule Castle Chasm and destroy the Demon King.",
            done: Boolean(this.flags.gameCompleted)
          },
          {
            title: `Deep Hyrule Caves & Vaults (${cv}/7 Cleared)`,
            desc: "Explore mountain grottos, volcanic hollows, and pyramid crypts to loot tier-5 Clubs, Scimitars, Triple-Bows & Shields.",
            done: cv >= 4
          },
          {
            title: "Sheikah Chief Paya & Queen Sonia",
            desc: "Visit Kakariko Village southeast of Hyrule Field to unlock Paya's Speed Vow and Sonia's Time Vow.",
            done: this.completedQuests.has("kakariko_ruins")
          },
          {
            title: "Hestu's Deepwood Warning",
            desc: "Check in with Hestu at Deepwood Korok Grove while dodging disguised Evermean ambush trees.",
            done: this.completedQuests.has("hestu_grove")
          },
          {
            title: "Zora's Domain Alliance",
            desc: "Meet Lady Yona at Zora's Domain to gain the Tide of Renewal Summon Vow (+20% Summon Damage).",
            done: this.completedQuests.has("zora_waters")
          },
          {
            title: "Chief Teba's Rito Wing Trial",
            desc: "Visit Rito Village in northwest Hyrule to earn Teba's Stamina Talisman (+30 Max Stamina & 60 Rupees).",
            done: this.completedQuests.has("rito_gale")
          },
          {
            title: "Hateno Village & Armor Forge",
            desc: "Meet Symin & Grantéson in southeast Hateno Village to inspect Geoglyph lore and upgrade your Champion's Tunic.",
            done: this.completedQuests.has("hateno_school")
          },
          {
            title: "Dragon's Tear Memories (Geoglyphs)",
            desc: `Discover glowing Geoglyphs across Hyrule Field, Eldin, Lanayru, and Gerudo${this.map.region === "hyrule" ? ` (${tearCount}/4 here)` : ""}.`,
            done: this.map.region === "hyrule" && tearCount >= 4
          },
          {
            title: `Activate Skyview Towers (${this.unlockedTowers.size}/8)`,
            desc: "Unlock all 8 Skyview Towers (Lookout, Kakariko, Deepwood, Goron, Zora, Gerudo, Hateno, Rito) for Fast Travel.",
            done: this.unlockedTowers.size >= 8
          },
          {
            title: `Conquer Shrines of Light (${this.completedShrines ? this.completedShrines.size : 0}/8)`,
            desc: "Enter glowing Zonai Shrines across Hyrule, strike the Rune Switches, and claim Light Blessings for permanent Max Hearts.",
            done: Boolean(this.completedShrines && this.completedShrines.size >= 8)
          },
          {
            title: `Clear Elemental Temples (${this.completedDungeons ? this.completedDungeons.size : 0}/4)`,
            desc: "Brave the Wind (Rito), Fire (Death Mt), Lightning (Gerudo), and Forest (Deepwood) Temples to weaken Ganondorf's Depths army.",
            done: Boolean(this.completedDungeons && this.completedDungeons.size >= 4)
          },
          {
            title: "Master Hyrule Cooking & Co-op",
            desc: "Use glowing Cooking Pots [F] or the Cook button in Menu [E] to craft Attack Up, Speed Up, and Extra Heart dishes.",
            done: Boolean(this.inventory && Object.keys(this.inventory).some((k) => k.startsWith("dish_")))
          }
        );
      }
      if (this.hasZonaiPowers()) {
        const vehBuilt = Boolean(this.builtZonaiVehicle || (this.zonai && this.zonai.vehicles.length > 0));
        quests.push({
          id: "zonai_engineering",
          cat: "side",
          done: vehBuilt && Boolean(this.rodeZonaiVehicle),
          title: "Zonai Engineering: Ultrahand & Vehicles",
          progress: vehBuilt ? (this.rodeZonaiVehicle ? "Crafted & Piloted" : "Vehicle Ready [F]") : "Craft or Press [T]",
          desc: "Lift Zonai Parts with Ultrahand [U], snap-fuse custom Hoverbikes & Tanks, rewind hazards with Recall [Y], or Autobuild via [T].",
          hint: "Zonai Dispensers at Sky Isle & Lookout Landing"
        });
      }
      return quests;
    }

    saveGame(slotId = "slot_1", silent = false, keepalive = false) {
      if (!this.started) {
        if (!silent) this.showToast("Start or Continue an adventure first before saving!");
        return false;
      }
      const payload = {
        savedAt: Date.now(),
        mapRegion: this.map.region,
        mapSize: this.map.width,
        interiorMeta: this.map.meta || this.map.interiorMeta || null,
        hyruleReturnSnapshot: this.hyruleReturnSnapshot || null,
        customPin: this.customPin || null,
        link: {
          x: this.link.x,
          y: this.link.y,
          hp: this.link.hp,
          maxHp: this.link.maxHp,
          bonusHp: this.link.bonusHp || 0,
          lightBlessings: this.link.lightBlessings || 0,
          attackBuffTimer: this.link.attackBuffTimer || 0,
          speedBuffTimer: this.link.speedBuffTimer || 0,
          arrows: this.link.arrows ?? 24,
          weaponMode: this.link.weaponMode || "sword",
          equippedMelee: this.link.equippedMelee || "master_sword",
          equippedBow: this.link.equippedBow || "old_wooden_bow",
          equippedShield: this.link.equippedShield || "hylian_shield",
          energy: this.link.energy,
          stamina: this.link.stamina,
          maxStamina: this.link.maxStamina,
          wingsUnlocked: this.link.wingsUnlocked,
          swordBroken: this.link.swordBroken,
          swordShards: this.link.swordShards,
          armorLevel: this.link.armorLevel || 0
        },
        cameraMode: this.camera.mode,
        rupees: this.rupees,
        inventory: this.inventory,
        activeVows: Array.from(this.activeVows),
        unlockedNewSages: Array.from(this.unlockedNewSages),
        unlockedTowers: Array.from(this.unlockedTowers),
        completedQuests: Array.from(this.completedQuests),
        collectedTraces: Array.from(this.collectedTraces || []),
        completedShrines: Array.from(this.completedShrines || []),
        completedDungeons: Array.from(this.completedDungeons || []),
        completedCaves: Array.from(this.completedCaves || []),
        flags: this.flags,
        tutorial: {
          active: this.tutorial.active,
          skipped: this.tutorial.skipped,
          completed: this.tutorial.completed,
          done: Array.from(this.tutorial.done)
        },
        terraDiffs: this.map.serializeTerraDiffs(),
        openedChests: this.map.props.filter((p) => p.type === "chest" && p.opened).map((p) => p.id),
        brokenPots: this.map.props.filter((p) => p.type === "pot" && p.broken).map((p) => p.id),
        brokenOres: this.map.props.filter((p) => p.type === "ore" && p.broken).map((p) => p.id),
        usedShrines: this.map.props.filter((p) => p.type === "shrine" && p.used).map((p) => p.id),
        activatedSwitches: this.map.props.filter((p) => p.type === "dungeon_switch" && p.activated).map((p) => p.id),
        claimedAltars: this.map.props.filter((p) => p.type === "blessing_altar" && p.claimed).map((p) => p.id),
        foundKoroks: this.map.props.filter((p) => p.type === "korok" && p.found).map((p) => p.id),
        collectedShards: this.map.props.filter((p) => p.type === "sword_shard" && p.collected).map((p) => p.id),
        collectedGeoglyphs: this.map.props.filter((p) => p.type === "geoglyph" && p.collected).map((p) => p.id),
        defeatedBossIds: this.enemies.filter((e) => e.hp <= 0 && (e.kind === "shard_boss" || e.kind === "lynel" || e.kind === "gloom_spawn" || e.kind === "captain_construct" || e.id.startsWith("fin_"))).map((e) => e.id),
        builtZonaiVehicle: Boolean(this.builtZonaiVehicle),
        rodeZonaiVehicle: Boolean(this.rodeZonaiVehicle),
        zonaiParts: this.zonai ? this.zonai.parts.map((pt) => ({ id: pt.id, kind: pt.kind, x: pt.x, y: pt.y, angle: pt.angle || 0 })) : [],
        zonaiVehicles: this.zonai ? this.zonai.vehicles.map((v) => ({ id: v.id, name: v.name, parts: v.parts, x: v.x, y: v.y, angle: v.angle || 0 })) : []
      };
      if (window.ZeldaCloud) {
        if (keepalive && typeof window.ZeldaCloud.saveSlotSync === "function") {
          window.ZeldaCloud.saveSlotSync(slotId, payload, true);
        } else {
          window.ZeldaCloud.saveSlot(slotId, payload);
        }
      } else {
        localStorage.setItem(window.ZeldaData.SAVE_KEY, JSON.stringify(payload));
      }
      this.ui.refreshContinueButton();
      if (!silent) {
        const cloudTxt = window.ZeldaCloud && window.ZeldaCloud.isCloudLinked() ? " & Cloud Synced" : "";
        this.showToast(`Saved (${slotId.replace("_", " ").toUpperCase()})${cloudTxt}!`);
      }
      return true;
    }

    async loadGameAsync(fromTitle = false, slotId = null) {
      if (window.ZeldaCloud) {
        if (!slotId && window.ZeldaCloud.isCloudLinked() && navigator.onLine !== false) {
          try { await window.ZeldaCloud.pullAllFromCloud(); } catch (_) {}
        }
        let targetId = slotId;
        const best = !targetId ? window.ZeldaCloud.getLatestSlot() : null;
        if (!targetId) {
          targetId = best && best.slot ? best.slot : "slot_1";
        }
        if (!slotId && best && !best.slot && best.data) {
          return this.applyLoadedPayload(best.data, fromTitle);
        }
        const res = await window.ZeldaCloud.loadSlotFromCloudOrLocal(targetId);
        if (res.ok && res.data) {
          return this.applyLoadedPayload(res.data, fromTitle);
        }
        if (!slotId && best && best.data) {
          return this.applyLoadedPayload(best.data, fromTitle);
        }
      }
      return this.loadGame(fromTitle, slotId);
    }

    loadGame(fromTitle = false, slotId = null) {
      let data = null;
      if (window.ZeldaCloud) {
        if (slotId) {
          data = window.ZeldaCloud.loadSlotData(slotId);
        } else {
          const latest = window.ZeldaCloud.getLatestSlot();
          data = latest ? latest.data : null;
        }
      }
      if (!data) {
        const raw = localStorage.getItem(window.ZeldaData.SAVE_KEY);
        if (!raw) {
          this.showToast("No saved journey found.");
          return false;
        }
        try {
          data = JSON.parse(raw);
        } catch (_) {
          this.showToast("Saved data could not be parsed.");
          return false;
        }
      }
      return this.applyLoadedPayload(data, fromTitle);
    }

    applyLoadedPayload(data, fromTitle = false) {
      try {
        if (fromTitle) {
          window.ZeldaAudio.ensureContext();
          window.ZeldaAudio.startAmbient();
        }
        const region = data.mapRegion || "cavern";
        this.map = new CavernMap(region, data.interiorMeta || undefined);
        const savedSize = data.mapSize || (region === "hyrule" ? 240 : this.map.width);
        if (savedSize === this.map.width) {
          this.map.applyTerraDiffs(data.terraDiffs);
        }
        this.link = Entities.createLink();
        this.link.wakingTimer = 0;
        let loadX = data.link.x;
        let loadY = data.link.y;
        if (region === "hyrule" && savedSize !== this.map.width && savedSize > 0) {
          const coordScale = this.map.width / savedSize;
          loadX *= coordScale;
          loadY *= coordScale;
        }
        const checkTx = Math.floor(loadX / TILE_SIZE);
        const checkTy = Math.floor(loadY / TILE_SIZE);
        if (!this.map.inBounds(checkTx, checkTy) || !this.map.isWalkableForLink(checkTx, checkTy)) {
          const lookout = (window.ZeldaWorld && window.ZeldaWorld.LANDMARKS && window.ZeldaWorld.LANDMARKS.lookout) || { tx: 180, ty: 180 };
          loadX = region === "hyrule" ? (lookout.tx + 0.5) * TILE_SIZE : region === "shrine_trial" ? 14.5 * TILE_SIZE : String(region).startsWith("cave_") ? 19.5 * TILE_SIZE : String(region).startsWith("dungeon_") ? 21.5 * TILE_SIZE : 21.5 * TILE_SIZE;
          loadY = region === "hyrule" ? (lookout.ty + 1.5) * TILE_SIZE : region === "shrine_trial" ? 24.5 * TILE_SIZE : String(region).startsWith("cave_") ? 28.5 * TILE_SIZE : String(region).startsWith("dungeon_") ? 37.5 * TILE_SIZE : 25.5 * TILE_SIZE;
        }
        this.link.x = loadX;
        this.link.y = loadY;
        this.link.lastSafeX = loadX;
        this.link.lastSafeY = loadY;
        this.link.hp = data.link.hp;
        this.link.maxHp = data.link.maxHp;
        this.link.bonusHp = data.link.bonusHp || 0;
        this.link.lightBlessings = data.link.lightBlessings || 0;
        this.link.attackBuffTimer = data.link.attackBuffTimer || 0;
        this.link.speedBuffTimer = data.link.speedBuffTimer || 0;
        this.link.arrows = data.link.arrows ?? 24;
        this.link.weaponMode = data.link.weaponMode || "sword";
        this.link.equippedMelee = data.link.equippedMelee || "master_sword";
        this.link.equippedBow = data.link.equippedBow || "old_wooden_bow";
        this.link.equippedShield = data.link.equippedShield || "hylian_shield";
        this.link.energy = data.link.energy;
        this.link.maxStamina = data.link.maxStamina || 100;
        this.link.stamina = data.link.stamina ?? this.link.maxStamina;
        this.link.wingsUnlocked = Boolean(data.link.wingsUnlocked);
        this.link.swordBroken = Boolean(data.link.swordBroken);
        this.link.swordShards = data.link.swordShards || 0;
        this.link.armorLevel = data.link.armorLevel || 0;
        if (data.cameraMode === "first" || data.cameraMode === "third") {
          this.resetCamera3D(data.cameraMode);
        }

        this.sages =
          region === "cavern"
            ? Entities.createSages()
            : region === "depth_finale"
            ? Entities.createSages().filter((s) => s.id !== "zelda")
            : [];
        this.enemies =
          region === "hyrule" && window.ZeldaWorld
            ? window.ZeldaWorld.createHyruleEnemies(this.map)
            : region === "depth_finale" && window.ZeldaWorld
            ? window.ZeldaWorld.createDepthsEnemies(this.map)
            : region === "shrine_trial" && window.ZeldaWorld
            ? window.ZeldaWorld.createShrineEnemies(this.map)
            : String(region).startsWith("dungeon_") && window.ZeldaWorld
            ? window.ZeldaWorld.createDungeonEnemies(this.map, region)
            : String(region).startsWith("cave_") && window.ZeldaWorld
            ? window.ZeldaWorld.createCaveEnemies(this.map, region)
            : region === "sky_islands"
            ? Entities.createSkyEnemies()
            : Entities.createInitialEnemies();
        const deadBossIds = new Set(data.defeatedBossIds || []);
        for (const e of this.enemies) {
          if (deadBossIds.has(e.id)) e.hp = 0;
        }
        this.ganondorf = Entities.createGanondorf();
        this.summons = [];
        this.projectiles = [];
        this.pickups = [];
        this.shockwaves = [];
        this.hitstopTimer = 0;

        this.rupees = data.rupees ?? 20;
        this.inventory = data.inventory || {};
        this.activeVows = new Set(data.activeVows || []);
        this.unlockedNewSages = new Set(data.unlockedNewSages || []);
        this.unlockedTowers = new Set(data.unlockedTowers || ["lookout"]);
        this.completedQuests = new Set(data.completedQuests || []);
        this.collectedTraces = new Set(data.collectedTraces || []);
        this.completedShrines = new Set(data.completedShrines || []);
        this.completedDungeons = new Set(data.completedDungeons || []);
        this.completedCaves = new Set(data.completedCaves || []);
        this.hyruleReturnSnapshot = data.hyruleReturnSnapshot || null;
        this.customPin = data.customPin || null;
        this.recalcBatteryMax();
        this.flags = { ...this.flags, ...(data.flags || {}) };
        if (region === "hyrule" || region === "sky_islands") {
          for (const p of this.map.props) {
            if (p.type === "shrine" && this.completedShrines.has(p.id)) p.used = true;
          }
        }
        if (data.tutorial) {
          this.tutorial = {
            active: Boolean(data.tutorial.active),
            skipped: Boolean(data.tutorial.skipped),
            completed: Boolean(data.tutorial.completed),
            done: new Set(data.tutorial.done || []),
            hideTimer: 0
          };
        }

        const opened = new Set(data.openedChests || []);
        const broken = new Set(data.brokenPots || []);
        const ores = new Set(data.brokenOres || []);
        const shrines = new Set(data.usedShrines || []);
        const swSet = new Set(data.activatedSwitches || []);
        const altSet = new Set(data.claimedAltars || []);
        const koroks = new Set(data.foundKoroks || []);
        const shards = new Set(data.collectedShards || []);
        const geoglyphs = new Set(data.collectedGeoglyphs || []);
        for (const p of this.map.props) {
          if (p.type === "chest" && opened.has(p.id)) p.opened = true;
          if (p.type === "pot" && broken.has(p.id)) p.broken = true;
          if (p.type === "ore" && ores.has(p.id)) p.broken = true;
          if (p.type === "shrine" && shrines.has(p.id)) p.used = true;
          if (p.type === "dungeon_switch" && swSet.has(p.id)) p.activated = true;
          if (p.type === "blessing_altar" && altSet.has(p.id)) p.claimed = true;
          if (p.type === "korok" && koroks.has(p.id)) p.found = true;
          if (p.type === "sword_shard" && shards.has(p.id)) p.collected = true;
          if (p.type === "geoglyph" && geoglyphs.has(p.id)) p.collected = true;
          if (p.type === "god_trace" && this.collectedTraces.has(p.id)) p.collected = true;
        }
        const switches = this.map.props.filter((p) => p.type === "dungeon_switch");
        if (switches.length > 0 && switches.every((p) => p.activated)) {
          this.map.setGatesOpen(true);
        }
        if (region === "depth_finale" && this.flags.finaleStarted && !this.flags.gameCompleted) {
          this.ganondorf.visible = true;
          this.ganondorf.active = true;
          this.ganondorf.isFinaleForm = true;
          this.ganondorf.hp = 130;
          this.ganondorf.maxHp = 130;
          this.ganondorf.x = 21.5 * TILE_SIZE;
          this.ganondorf.y = 5.4 * TILE_SIZE;
        }
        if (this.map.towers) {
          for (const tw of this.map.towers) {
            if (this.unlockedTowers.has(tw.id)) tw.unlocked = true;
          }
        }

        if (this.flags.ganondorfDefeated) {
          this.ganondorf.visible = false;
          this.map.setGloomBarriers(false);
          const victorySpots = [
            [20.2, 9.8], [22.8, 9.8], [18.8, 10.6],
            [24.2, 10.6], [19.8, 11.4], [23.2, 11.4]
          ];
          this.sages.forEach((s, idx) => {
            s.x = victorySpots[idx][0] * TILE_SIZE;
            s.y = victorySpots[idx][1] * TILE_SIZE;
            s.targetX = s.x;
            s.targetY = s.y;
          });
        } else if (this.flags.ganondorfAwakened) {
          this.ganondorf.visible = true;
          this.ganondorf.active = true;
          this.ganondorf.y = 5.6 * TILE_SIZE;
          this.map.setGloomBarriers(true);
          const sageStand = [
            [20.2, 14.3], [21.5, 14.2], [22.8, 14.3],
            [19.2, 15.1], [23.8, 15.1], [21.5, 15.5]
          ];
          this.sages.forEach((s, idx) => {
            s.x = sageStand[idx][0] * TILE_SIZE;
            s.y = sageStand[idx][1] * TILE_SIZE;
            s.targetX = s.x;
            s.targetY = s.y;
          });
        }

        this.builtZonaiVehicle = Boolean(data.builtZonaiVehicle);
        this.rodeZonaiVehicle = Boolean(data.rodeZonaiVehicle);
        if (this.zonai) {
          this.zonai.reset();
          this.zonai.spawnedForRegion = region;
          if (Array.isArray(data.zonaiParts) && data.zonaiParts.length > 0) {
            this.zonai.parts = data.zonaiParts.map((pt) => ({ ...pt, flyZ: 0, history: [] }));
          }
          if (Array.isArray(data.zonaiVehicles) && data.zonaiVehicles.length > 0) {
            this.zonai.vehicles = data.zonaiVehicles.map((v) => this.zonai.createVehicleObj(v.name, v.parts || [], v.x, v.y, v.angle || 0, 0));
          }
          if ((!data.zonaiParts || data.zonaiParts.length === 0) && (!data.zonaiVehicles || data.zonaiVehicles.length === 0)) {
            this.zonai.spawnedForRegion = null;
            this.zonai.ensureRegionInitialDevices();
          }
        }

        this.camera.x = this.link.x;
        this.camera.y = this.link.y;
        this.started = true;
        this.paused = false;
        this.autoSaveTimer = 0;
        this.dialogueActive = false;
        if (this.ui && this.ui.els && this.ui.els.creditsScreen) {
          this.ui.els.creditsScreen.classList.add("hidden");
        }
        this.ui.showTitle(false);
        this.ui.setPauseVisible(false);
        this.ui.renderHotbar();
        this.ui.updateHUD();
        this.ui.renderTutorial();
        this.writeActiveTabSession(true);
        window.ZeldaAudio.setRegionMood(region);
        this.showToast("Loaded Saved Journey!");
        return true;
      } catch (err) {
        this.showToast("Could not load save file.");
        return false;
      }
    }

    spawnBurst(x, y, color, count = 12) {
      for (let i = 0; i < count; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 40 + Math.random() * 140;
        const life = 0.25 + Math.random() * 0.35;
        this.particles.push({
          x,
          y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          size: 2 + Math.random() * 3,
          color,
          life,
          maxLife: life
        });
      }
    }

    spawnShockwave(x, y, maxRadius = 80, color = "#4ff2c4", lineWidth = 3) {
      this.shockwaves.push({
        x,
        y,
        radius: 10,
        maxRadius,
        color,
        lineWidth,
        life: 0.36,
        maxLife: 0.36
      });
    }

    spawnFloatingText(x, y, text, color = "#ffffff") {
      if (window.ZeldaCloud && window.ZeldaCloud.settings.showDamageNumbers === false) return;
      this.floatingTexts.push({
        x,
        y,
        text,
        color,
        life: 1.05,
        maxLife: 1.05
      });
    }

    showToast(msg) {
      this.ui.showToast(msg);
    }

    update(dt) {
      this.time += dt;
      if (this.cinematicScene) {
        this.cinematicTimer += dt;
      }
      this.map.updateTimers(dt);

      if (this.camera.shake > 0) {
        this.camera.shake = Math.max(0, this.camera.shake - dt * 2.2);
      }

      if (this.dialogueActive) {
        const line = this.dialogueQueue[this.dialogueIndex];
        if (line && this.dialogueCharCount < line.text.length) {
          const prev = Math.floor(this.dialogueCharCount);
          const curCh = line.text[Math.max(0, prev - 1)] || "";
          const cadenceMul = curCh === "." || curCh === "!" || curCh === "?" ? 0.35 : curCh === "," || curCh === "—" ? 0.58 : 1.0;
          this.dialogueCharCount = Math.min(line.text.length, this.dialogueCharCount + dt * 62 * cadenceMul);
          const next = Math.floor(this.dialogueCharCount);
          if (next > prev && next % 3 === 0) {
            const allSages = [...window.ZeldaData.SAGES, ...(window.ZeldaData.NEW_SAGES || [])];
            const sage = allSages.find((s) => s.id === line.speakerId);
            window.ZeldaAudio.dialogueBlip(line.pitch || (sage ? sage.pitch : 520), next);
          }
          this.refreshDialogueDisplay();
        }
      }

      if (this.hitstopTimer > 0) {
        this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
        return;
      }

      if (this.started && !this.paused) {
        if (this.link.wakingTimer > 0) {
          this.link.wakingTimer = Math.max(0, this.link.wakingTimer - dt);
        }
        if (this.dialogueActive && this.flags.ganondorfAwakened && !this.flags.ganondorfDefeated && !this.ganondorf.active) {
          const targetY = this.ganondorf.targetIntroY || 5.8 * TILE_SIZE;
          if (this.ganondorf.y < targetY) {
            this.ganondorf.y = Math.min(targetY, this.ganondorf.y + 85 * dt);
          }
        }
        if (!this.dialogueActive) {
          Entities.updateLink(this, dt);
          if (this.zonai) this.zonai.update(dt);
          Entities.updateSummons(this, dt);
          Entities.updateEnemies(this, dt);
          Entities.updateGanondorf(this, dt);
          Entities.updateProjectiles(this, dt);
          this.updateProximityInteractables();

          // Progress triggers (Cavern river check only applies in Cavern region)
          if (this.map.region === "cavern" && !this.flags.crossedRiver && this.link.y > 23.6 * TILE_SIZE) {
            this.flags.crossedRiver = true;
            this.showToast("Crossed the Subterranean River!");
          }
        }
        if (this.tutorial.completed && this.tutorial.hideTimer > 0 && !this.paused) {
          this.tutorial.hideTimer = Math.max(0, this.tutorial.hideTimer - dt);
          if (this.tutorial.hideTimer === 0) {
            this.tutorial.active = false;
            this.ui.renderTutorial();
          }
        }
        Entities.updateSages(this, dt);
        this.autoSaveTimer = (this.autoSaveTimer || 0) + dt;
        if (this.autoSaveTimer >= 10) {
          this.autoSaveTimer = 0;
          this.saveGame("autosave", true);
          this.writeActiveTabSession(true);
        }
      }

      // Update shockwaves, ambient motes, particles & floating texts
      for (let i = this.shockwaves.length - 1; i >= 0; i--) {
        const sw = this.shockwaves[i];
        sw.life -= dt;
        const pct = 1 - Math.max(0, sw.life / sw.maxLife);
        sw.radius = 10 + (sw.maxRadius - 10) * (1 - Math.pow(1 - pct, 2));
        if (sw.life <= 0) this.shockwaves.splice(i, 1);
      }
      const halfW = this.viewW * 0.62;
      const halfH = this.viewH * 0.62;
      for (const m of this.ambientMotes) {
        m.x += (m.vx + Math.sin(this.time * 0.9 + m.phase) * 6) * dt;
        m.y += m.vy * dt;
        if (m.y < this.camera.y - halfH) m.y = this.camera.y + halfH;
        if (m.y > this.camera.y + halfH) m.y = this.camera.y - halfH;
        if (m.x < this.camera.x - halfW) m.x = this.camera.x + halfW;
        if (m.x > this.camera.x + halfW) m.x = this.camera.x - halfW;
      }
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        p.life -= dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= 0.92;
        p.vy *= 0.92;
        if (p.life <= 0) this.particles.splice(i, 1);
      }
      for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
        const ft = this.floatingTexts[i];
        ft.life -= dt;
        ft.y -= 26 * dt;
        if (ft.life <= 0) this.floatingTexts.splice(i, 1);
      }

      // Trigger Act IV Secret-Stone Ganondorf Final Battle in The Depths Sanctum
      if (this.map.region === "depth_finale" && !this.flags.finaleStarted && !this.flags.gameCompleted && this.link.y < 14.2 * TILE_SIZE) {
        this.flags.finaleStarted = true;
        this.ganondorf.visible = true;
        this.ganondorf.active = true;
        this.ganondorf.isFinaleForm = true;
        this.ganondorf.hp = 130;
        this.ganondorf.maxHp = 130;
        this.ganondorf.x = 21.5 * TILE_SIZE;
        this.ganondorf.y = 5.4 * TILE_SIZE;
        this.ganondorf.state = "stalk";
        this.ganondorf.stateTimer = 0.8;
        this.spawnBurst(this.ganondorf.x, this.ganondorf.y, "#ff3b5c", 48);
        this.spawnShockwave(this.ganondorf.x, this.ganondorf.y, 190, "#ff3b5c", 5);
        window.ZeldaAudio.ganondorfAppear();
        this.startDialogue(
          [
            {
              speakerId: "ganondorf",
              name: "Demon King Ganondorf",
              role: "Secret Stone Unleashed",
              glyph: "🜂",
              color: "#ff3b5c",
              text: "So you reforged that wretched blade and descended into my sanctum! Witness the true power of the Secret Stone — Princess Zelda belongs to darkness!"
            }
          ],
          false
        );
      }

      // Smooth 3D Camera Orbit/Pitch with Arrow Keys
      if (this.use3D && this.started && !this.paused && !this.dialogueActive) {
        const minPitch = this.camera.mode === "first" ? -1.15 : 0.35;
        const maxPitch = this.camera.mode === "first" ? 1.15 : 1.18;
        if (this.keys["ArrowLeft"]) this.camera.yaw = (this.camera.yaw || 0) - 2.2 * dt;
        if (this.keys["ArrowRight"]) this.camera.yaw = (this.camera.yaw || 0) + 2.2 * dt;
        if (this.keys["ArrowUp"]) {
          this.camera.pitch = Math.min(maxPitch, (this.camera.pitch ?? -0.05) + 1.35 * dt);
        }
        if (this.keys["ArrowDown"]) {
          this.camera.pitch = Math.max(minPitch, (this.camera.pitch ?? -0.05) - 1.35 * dt);
        }
      }

      // Smooth camera tracking (focus toward Ganondorf during boss intro)
      let camTargetX = this.link.x;
      let camTargetY = this.link.y;
      if (this.dialogueActive && this.flags.ganondorfAwakened && !this.flags.ganondorfDefeated && this.ganondorf.visible) {
        camTargetX = (this.link.x + this.ganondorf.x) * 0.5;
        camTargetY = (this.link.y + this.ganondorf.y) * 0.5;
      }
      this.camera.x += (camTargetX - this.camera.x) * Math.min(1, dt * 7);
      this.camera.y += (camTargetY - this.camera.y) * Math.min(1, dt * 7);
      this.updateMouseWorld();

      if (window.ZeldaMultiplayer) {
        window.ZeldaMultiplayer.update(dt, this);
      }

      if (this.started) {
        this.ui.updateHUD();
      }
    }

    loop(ts) {
      const dt = Math.min(0.05, Math.max(0.001, (ts - this.lastTimestamp) / 1000));
      this.lastTimestamp = ts;
      this.lastDt = dt;

      try {
        this.update(dt);
        const rendered3D =
          this.use3D &&
          this.renderer3d &&
          this.renderer3d.ready &&
          this.renderer3d.renderScene(this, this.ctx, this.viewW, this.viewH, dt);
        if (!rendered3D) {
          window.ZeldaRenderer.drawWorld(this.ctx, this, this.viewW, this.viewH);
        }
        if (this.started && !this.paused && !this.dialogueActive && this.ui && this.ui.els.compassCanvas && (!window.ZeldaCloud || window.ZeldaCloud.settings.showCompass !== false)) {
          window.ZeldaRenderer.drawCompassTracker(this.ui.els.compassCanvas, this);
        }
      } catch (err) {
        if (!this._frameErrorLogged) {
          this._frameErrorLogged = true;
          console.error("Frame loop error:", err);
        }
      }

      requestAnimationFrame((nextTs) => this.loop(nextTs));
    }
  }

  window.addEventListener("DOMContentLoaded", () => {
    window.zeldaGame = new ZeldaGame();
  });
})();
