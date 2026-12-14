(function () {
  "use strict";

  const { TILE, TILE_SIZE, CavernMap } = window.ZeldaMap;
  const Entities = window.ZeldaEntities;

  class ZeldaGame {
    constructor() {
      this.canvas = document.getElementById("game-canvas");
      this.ctx = this.canvas.getContext("2d");

      this.map = new CavernMap();
      this.abilities = new window.ZeldaAbilities(this);
      this.ui = new window.ZeldaUI(this);

      this.started = false;
      this.paused = false;
      this.time = 0;
      this.showTerraGrid = true;

      this.keys = {};
      this.mouse = { screenX: 0, screenY: 0, worldX: 0, worldY: 0, hasMoved: false };
      this.attackHeld = false;

      this.camera = { x: 21.5 * TILE_SIZE, y: 8.5 * TILE_SIZE, shake: 0 };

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
      this.inventory = { hearty_apple: 2 };
      this.activeVows = new Set(["zelda", "tulin", "sidon", "yunobo", "riju", "mineru"]);

      this.flags = {
        awakeningDone: false,
        crossedRiver: false,
        ganondorfAwakened: false,
        ganondorfDefeated: false,
        eastChestOpened: false,
        skyAwakened: false,
        zeldaLost: false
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

      // Dialogue queue state
      this.dialogueQueue = [];
      this.dialogueIndex = 0;
      this.dialogueCharCount = 0;
      this.dialogueIsCutscene = false;
      this.dialogueOnComplete = null;
      this.dialogueActive = false;
      this.nearbyPrompt = null;
      this.nearbyInteract = null;

      this.resizeCanvas();
      this.bindInput();
      this.ui.renderHotbar();

      this.lastTimestamp = performance.now();
      requestAnimationFrame((ts) => this.loop(ts));
    }

    resizeCanvas() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = window.innerWidth;
      const h = window.innerHeight;
      this.canvas.width = Math.floor(w * dpr);
      this.canvas.height = Math.floor(h * dpr);
      this.canvas.style.width = `${w}px`;
      this.canvas.style.height = `${h}px`;
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      this.viewW = w;
      this.viewH = h;
    }

    bindInput() {
      window.addEventListener("resize", () => this.resizeCanvas());

      window.addEventListener("keydown", (e) => {
        if (!this.started) return;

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

        // R = Cast Terraform
        if (e.code === "KeyR" && !e.repeat) {
          this.abilities.castTerraform();
        }

        // 1-4 Select Summon
        if (e.code === "Digit1") this.selectSummon("construct");
        if (e.code === "Digit2") this.selectSummon("wolf");
        if (e.code === "Digit3") this.selectSummon("bomb");
        if (e.code === "Digit4") this.selectSummon("beacon");

        // Z / X Cycle Terraform Mode
        if ((e.code === "KeyZ" || e.code === "KeyX") && !e.repeat) {
          this.cycleTerraMode(e.code === "KeyX" ? 1 : -1);
        }

        // H = Quick Heal (Hearty Apple or Fairy Tonic)
        if (e.code === "KeyH" && !e.repeat) {
          this.quickHeal();
        }

        // F = Talk / Open Chest / Read Mural / Pray at Shrine; Space = Fly/Glide (once Wings unlocked) or Interact
        if (e.code === "KeyF" && !e.repeat) {
          e.preventDefault();
          if (this.nearbyInteract) {
            this.nearbyInteract();
          }
        }
        if (e.code === "Space" && !e.repeat) {
          e.preventDefault();
          if (this.link.wingsUnlocked) {
            Entities.toggleFlight(this);
          } else if (this.nearbyInteract) {
            this.nearbyInteract();
          }
        }

        // Keyboard fallback for Sword (J) & Shield (K)
        if (e.code === "KeyJ" && !e.repeat) {
          this.attackHeld = true;
          this.link.spinCharge = 0;
          Entities.triggerMasterSword(this, false);
        }
        if (e.code === "KeyK") {
          if (!this.link.shielding) {
            this.link.shielding = true;
            this.link.parryWindow = 0.24;
          }
        }
      });

      window.addEventListener("keyup", (e) => {
        this.keys[e.code] = false;
        if (e.code === "KeyJ" && this.attackHeld) {
          this.attackHeld = false;
          if (this.started && !this.paused && !this.dialogueActive && this.link.spinCharge >= 0.55) {
            Entities.triggerMasterSword(this, true);
          }
          this.link.spinCharge = 0;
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
        this.updateMouseWorld();
      });

      this.canvas.addEventListener("mousedown", (e) => {
        if (!this.started || this.paused) return;
        if (this.dialogueActive) {
          if (e.button === 0) this.advanceDialogue();
          return;
        }
        window.ZeldaAudio.ensureContext();
        if (e.button === 0) {
          this.attackHeld = true;
          this.link.spinCharge = 0;
          Entities.triggerMasterSword(this, false);
        } else if (e.button === 2) {
          this.link.shielding = true;
          this.link.parryWindow = 0.24;
        }
      });

      window.addEventListener("mouseup", (e) => {
        if (e.button === 0 && this.attackHeld) {
          this.attackHeld = false;
          if (this.started && !this.paused && !this.dialogueActive && this.link.spinCharge >= 0.55) {
            Entities.triggerMasterSword(this, true);
          }
          this.link.spinCharge = 0;
        } else if (e.button === 2) {
          this.link.shielding = false;
        }
      });

      this.canvas.addEventListener("contextmenu", (e) => e.preventDefault());
    }

    selectSummon(id) {
      this.abilities.selectedSummon = id;
      this.ui.renderHotbar();
    }

    cycleTerraMode(dir = 1) {
      const modes = window.ZeldaData.TERRA_MODES;
      const idx = modes.findIndex((m) => m.id === this.abilities.selectedTerra);
      const next = (idx + dir + modes.length) % modes.length;
      this.abilities.selectedTerra = modes[next].id;
      this.ui.renderHotbar();
      this.spawnFloatingText(this.link.x, this.link.y - 28, modes[next].name, "#e4c36d");
    }

    updateMouseWorld() {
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
      this.inventory = { hearty_apple: 2 };
      this.activeVows = new Set(["zelda", "tulin", "sidon", "yunobo", "riju", "mineru"]);
      this.flags = {
        awakeningDone: false,
        crossedRiver: false,
        ganondorfAwakened: false,
        ganondorfDefeated: false,
        eastChestOpened: false,
        skyAwakened: false,
        zeldaLost: false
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

      this.camera.x = this.link.x;
      this.camera.y = this.link.y - 32;
      this.started = true;
      this.paused = false;
      this.ui.showTitle(false);
      this.ui.setPauseVisible(false);
      this.ui.renderHotbar();
      this.ui.renderTutorial();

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

    returnToTitle() {
      this.started = false;
      this.paused = false;
      this.dialogueActive = false;
      this.cinematicScene = null;
      this.cinematicTimer = 0;
      this.ui.setPauseVisible(false);
      this.ui.renderDialogue(null, "", false);
      this.ui.showTitle(true);
    }

    togglePause(force) {
      this.paused = typeof force === "boolean" ? force : !this.paused;
      this.keys = {};
      this.attackHeld = false;
      this.link.shielding = false;
      if (this.paused) {
        this.markTutorial("menu");
      }
      this.ui.setPauseVisible(this.paused);
      window.ZeldaAudio.menuToggle(this.paused);
    }

    startDialogue(lines, isCutscene = false, onComplete = null) {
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
      this.link.energy = this.link.maxEnergy;

      this.camera.x = this.link.x;
      this.camera.y = this.link.y;
      window.ZeldaAudio.chestFanfare();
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
      this.flags.ganondorfDefeated = true;
      this.projectiles = [];
      this.tutorial.active = false;
      this.ui.renderTutorial();

      // Clear remaining arena gloom minions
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
        this.showToast("Sky Islands Reached! Press [Space] to Fly with your Wings!");
      });
    }

    damageLink(amount, srcX, srcY, knockback = 150, bypassShield = false) {
      const link = this.link;
      if (link.invulnTimer > 0 || link.dashTimer > 0) return;

      // Shield Check
      if (link.shielding && !bypassShield) {
        const angToSrc = Math.atan2(srcY - link.y, srcX - link.x);
        let diff = angToSrc - link.facingAngle;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        if (Math.abs(diff) <= 1.25) {
          const parried = link.parryWindow > 0;
          window.ZeldaAudio.shieldBlock(parried);
          this.spawnBurst(link.x + Math.cos(link.facingAngle) * 16, link.y + Math.sin(link.facingAngle) * 16, parried ? "#4ff2c4" : "#a8d2ff", 10);
          if (parried) {
            this.spawnShockwave(link.x, link.y, 64, "#4ff2c4", 3);
            this.hitstopTimer = 0.04;
          }
          this.spawnFloatingText(link.x, link.y - 24, parried ? "PARRY!" : "Blocked", parried ? "#4ff2c4" : "#a8d2ff");
          link.invulnTimer = 0.25;
          return;
        }
      }

      link.hp = Math.max(0, link.hp - amount);
      link.invulnTimer = 0.85;
      this.camera.shake = Math.max(this.camera.shake, 0.35);
      window.ZeldaAudio.hurtLink();
      this.spawnBurst(link.x, link.y, "#ff3b5c", 10);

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
          // Graceful Zelda revival so player never loses progress unfairly
          link.hp = link.maxHp;
          link.energy = link.maxEnergy;
          if (this.flags.ganondorfAwakened && !this.flags.ganondorfDefeated) {
            link.x = 21.5 * TILE_SIZE;
            link.y = 11.2 * TILE_SIZE;
            this.ganondorf.hp = this.ganondorf.maxHp;
            this.ganondorf.x = 21.5 * TILE_SIZE;
            this.ganondorf.y = 5.6 * TILE_SIZE;
            this.ganondorf.state = "stalk";
          } else if (this.map.region === "sky_islands") {
            link.x = 21.5 * TILE_SIZE;
            link.y = 19.2 * TILE_SIZE;
            link.flying = false;
            link.flyZ = 0;
          } else {
            link.x = 21.5 * TILE_SIZE;
            link.y = 9.4 * TILE_SIZE;
          }
          this.showToast("Zelda's Light restored Link! Rise again, hero.");
          window.ZeldaAudio.pickupHeart();
        }
      }
    }

    damageEnemy(e, amount, angle, knockback = 180, stun = 0) {
      e.hp -= amount;
      e.hitFlash = 0.14;
      e.vx = Math.cos(angle) * knockback;
      e.vy = Math.sin(angle) * knockback;
      if (stun > 0) e.stunTimer = Math.max(e.stunTimer, stun);
      this.spawnBurst(e.x, e.y, "#ff5c7c", 8);
      this.spawnFloatingText(e.x, e.y - 18, `-${Math.round(amount * 10) / 10}`, "#ffd885");
      window.ZeldaAudio.hitEnemy();

      if (e.hp <= 0) {
        this.spawnBurst(e.x, e.y, e.kind === "captain_construct" ? "#f4d57a" : "#ff3b5c", 22);
        if (e.kind === "captain_construct") {
          this.pickups.push({ kind: "rupee", x: e.x - 10, y: e.y, value: 20 });
          this.pickups.push({ kind: "heart", x: e.x + 10, y: e.y });
          this.showToast("Defeated the Captain Construct!");
        } else if (Math.random() < 0.5) {
          this.pickups.push({ kind: "heart", x: e.x, y: e.y });
        } else {
          this.pickups.push({ kind: "rupee", x: e.x, y: e.y, value: 5 });
        }
        this.link.energy = Math.min(this.link.maxEnergy, this.link.energy + 18);
      }
    }

    damageGanondorf(amount, angle, knockback = 120, isReflectedOrb = false) {
      const g = this.ganondorf;
      if (!g || !g.active || g.hp <= 0) return;
      g.hp = Math.max(0, g.hp - amount);
      g.hitFlash = 0.16;
      g.vx = Math.cos(angle) * knockback;
      g.vy = Math.sin(angle) * knockback;
      if (isReflectedOrb) {
        g.stunTimer = 1.25;
        this.hitstopTimer = 0.05;
        this.spawnShockwave(g.x, g.y, 92, "#4ff2c4", 4);
        this.spawnFloatingText(g.x, g.y - 38, `VOLLEY HIT! -${amount}`, "#4ff2c4");
      } else {
        this.spawnFloatingText(g.x, g.y - 34, `-${Math.round(amount * 10) / 10}`, "#ffd885");
      }
      this.spawnBurst(g.x, g.y, "#ff3b5c", 14);
      window.ZeldaAudio.hitEnemy();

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

    useConsumable(id) {
      const qty = this.inventory[id] || 0;
      const item = window.ZeldaData.ITEMS[id];
      if (qty <= 0 || !item) return;

      if (item.healHearts && this.link.hp >= this.link.maxHp && !item.restoreEnergy) {
        this.showToast("Hearts are already full!");
        return;
      }

      this.inventory[id] = qty - 1;
      if (item.healHearts) {
        this.link.hp = Math.min(this.link.maxHp, this.link.hp + item.healHearts * 4);
      }
      if (item.restoreEnergy) {
        this.link.energy = Math.min(this.link.maxEnergy, this.link.energy + item.restoreEnergy);
      }
      if (item.restoreStamina) {
        this.link.stamina = this.link.maxStamina;
        this.link.exhausted = false;
      }
      window.ZeldaAudio.pickupHeart();
      this.showToast(`Used ${item.name}!`);
    }

    updateProximityInteractables() {
      const link = this.link;
      this.nearbyPrompt = null;
      this.nearbyInteract = null;

      // Check Chests & Lore Tablets
      for (const p of this.map.props) {
        const d = Math.hypot(p.x - link.x, p.y - link.y);
        if (p.type === "chest" && !p.opened && d < 52) {
          this.nearbyPrompt = "[F] Open Treasure Chest";
          this.nearbyInteract = () => {
            p.opened = true;
            window.ZeldaAudio.chestFanfare();
            this.spawnBurst(p.x, p.y, "#f4d57a", 24);
            if (p.rewards.rupees) this.rupees += p.rewards.rupees;
            if (p.rewards.items) {
              Object.entries(p.rewards.items).forEach(([k, v]) => {
                this.inventory[k] = (this.inventory[k] || 0) + v;
              });
            }
            if (p.rewards.heartContainer) {
              this.link.maxHp += 4;
              this.link.hp = this.link.maxHp;
            }
            if (p.id === "chest_east_trial") {
              this.flags.eastChestOpened = true;
            }
            this.showToast(p.rewardText);
            this.startDialogue([{ speakerId: "chest", name: "Treasure Chest", role: "Relic Found", glyph: "🎁", color: "#f4d57a", text: p.rewardText }], false);
          };
          return;
        }
        if (p.type === "shrine" && d < 56) {
          this.nearbyPrompt = p.used ? "[F] Rest at Goddess Shrine" : "[F] Claim Stamina Vessel";
          this.nearbyInteract = () => {
            this.link.hp = this.link.maxHp;
            this.link.energy = this.link.maxEnergy;
            this.link.stamina = this.link.maxStamina;
            if (!p.used) {
              p.used = true;
              this.link.maxStamina += 30;
              this.link.stamina = this.link.maxStamina;
              window.ZeldaAudio.chestFanfare();
              this.spawnBurst(p.x, p.y, "#56f275", 26);
              this.spawnShockwave(p.x, p.y, 90, "#56f275", 3.5);
              this.showToast("Goddess Blessing: Max Stamina Increased (+30) & Hearts Restored!");
            } else {
              window.ZeldaAudio.pickupHeart();
              this.spawnBurst(p.x, p.y, "#4ff2c4", 16);
              this.showToast("Hearts & Energy Restored at the Shrine!");
            }
          };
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
      }

      // Check North Trial Gate
      if (link.y < 4.5 * TILE_SIZE && Math.abs(link.x - 21.5 * TILE_SIZE) < 72) {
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

    getCurrentObjective() {
      if (this.flags.skyAwakened) {
        return `Save Zelda — Recover Master Sword Pieces (${this.link.swordShards}/3) & Fly [Space] across Sky Islands`;
      }
      if (!this.flags.ganondorfDefeated) {
        return "Battle Demon King Ganondorf! ([LMB] Sword / [Q] Summon / [R] Terraform / [E] Menu)";
      }
      return "Follow the Abyssal Path...";
    }

    getQuestEntries() {
      const quests = [
        {
          title: "Clash at the Awakening Sanctum",
          desc: "Wake with Zelda and the Sages and confront Demon King Ganondorf.",
          done: this.flags.ganondorfDefeated
        },
        {
          title: "Battle Tutorial Mastery",
          desc: "Try Move [WASD], Dash [Shift], Master Sword, Summon [Q], Terraform [R], and Menu [E].",
          done: this.tutorial.completed
        }
      ];
      if (this.flags.skyAwakened) {
        quests.push(
          {
            title: "Save Princess Zelda",
            desc: "Zelda fell into the chasm tossing you the Divine Wings. Find the path back to save her before it's too late.",
            done: false
          },
          {
            title: `Reforge the Master Sword (${this.link.swordShards}/3 Shards)`,
            desc: "Ganondorf shattered the Master Sword into 3 pieces and scattered them across Hyrule.",
            done: this.link.swordShards >= 3
          },
          {
            title: "Soar Above the Sky Islands",
            desc: "Press [Space] to fly/glide between the North Shrine, East Forge Outpost, and West Overlook.",
            done: false
          }
        );
      }
      return quests;
    }

    saveGame() {
      const payload = {
        mapRegion: this.map.region,
        link: {
          x: this.link.x,
          y: this.link.y,
          hp: this.link.hp,
          maxHp: this.link.maxHp,
          energy: this.link.energy,
          stamina: this.link.stamina,
          maxStamina: this.link.maxStamina,
          wingsUnlocked: this.link.wingsUnlocked,
          swordBroken: this.link.swordBroken,
          swordShards: this.link.swordShards
        },
        rupees: this.rupees,
        inventory: this.inventory,
        activeVows: Array.from(this.activeVows),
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
        foundKoroks: this.map.props.filter((p) => p.type === "korok" && p.found).map((p) => p.id)
      };
      localStorage.setItem(window.ZeldaData.SAVE_KEY, JSON.stringify(payload));
      this.ui.refreshContinueButton();
      this.showToast("Adventure Saved!");
    }

    loadGame(fromTitle = false) {
      const raw = localStorage.getItem(window.ZeldaData.SAVE_KEY);
      if (!raw) {
        this.showToast("No saved journey found.");
        return false;
      }
      try {
        const data = JSON.parse(raw);
        if (fromTitle) {
          window.ZeldaAudio.ensureContext();
          window.ZeldaAudio.startAmbient();
        }
        const region = data.mapRegion || "cavern";
        this.map = new CavernMap(region);
        this.map.applyTerraDiffs(data.terraDiffs);
        this.link = Entities.createLink();
        this.link.wakingTimer = 0;
        this.link.x = data.link.x;
        this.link.y = data.link.y;
        this.link.lastSafeX = data.link.x;
        this.link.lastSafeY = data.link.y;
        this.link.hp = data.link.hp;
        this.link.maxHp = data.link.maxHp;
        this.link.energy = data.link.energy;
        this.link.maxStamina = data.link.maxStamina || 100;
        this.link.stamina = data.link.stamina ?? this.link.maxStamina;
        this.link.wingsUnlocked = Boolean(data.link.wingsUnlocked);
        this.link.swordBroken = Boolean(data.link.swordBroken);
        this.link.swordShards = data.link.swordShards || 0;

        this.sages = region === "sky_islands" ? [] : Entities.createSages();
        this.enemies = region === "sky_islands" ? Entities.createSkyEnemies() : Entities.createInitialEnemies();
        this.ganondorf = Entities.createGanondorf();
        this.summons = [];
        this.projectiles = [];
        this.pickups = [];
        this.shockwaves = [];
        this.hitstopTimer = 0;

        this.rupees = data.rupees ?? 20;
        this.inventory = data.inventory || {};
        this.activeVows = new Set(data.activeVows || []);
        this.flags = { ...this.flags, ...(data.flags || {}) };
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
        const koroks = new Set(data.foundKoroks || []);
        for (const p of this.map.props) {
          if (p.type === "chest" && opened.has(p.id)) p.opened = true;
          if (p.type === "pot" && broken.has(p.id)) p.broken = true;
          if (p.type === "ore" && ores.has(p.id)) p.broken = true;
          if (p.type === "shrine" && shrines.has(p.id)) p.used = true;
          if (p.type === "korok" && koroks.has(p.id)) p.found = true;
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

        this.camera.x = this.link.x;
        this.camera.y = this.link.y;
        this.started = true;
        this.paused = false;
        this.dialogueActive = false;
        this.ui.showTitle(false);
        this.ui.renderHotbar();
        this.ui.renderTutorial();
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
          this.dialogueCharCount = Math.min(line.text.length, this.dialogueCharCount + dt * 56);
          const next = Math.floor(this.dialogueCharCount);
          if (next > prev && next % 3 === 0) {
            const sage = window.ZeldaData.SAGES.find((s) => s.id === line.speakerId);
            window.ZeldaAudio.dialogueBlip(line.pitch || (sage ? sage.pitch : 520));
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
      }

      // Update shockwaves, ambient motes, particles & floating texts
      for (let i = this.shockwaves.length - 1; i >= 0; i--) {
        const sw = this.shockwaves[i];
        sw.life -= dt;
        const pct = 1 - Math.max(0, sw.life / sw.maxLife);
        sw.radius = 10 + (sw.maxRadius - 10) * (1 - Math.pow(1 - pct, 2));
        if (sw.life <= 0) this.shockwaves.splice(i, 1);
      }
      for (const m of this.ambientMotes) {
        m.x += (m.vx + Math.sin(this.time * 0.9 + m.phase) * 6) * dt;
        m.y += m.vy * dt;
        if (m.y < 2 * TILE_SIZE) m.y = 33 * TILE_SIZE;
        if (m.x < 4 * TILE_SIZE) m.x = 38 * TILE_SIZE;
        if (m.x > 39 * TILE_SIZE) m.x = 5 * TILE_SIZE;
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

      if (this.started) {
        this.ui.updateHUD();
      }
    }

    loop(ts) {
      const dt = Math.min(0.05, (ts - this.lastTimestamp) / 1000);
      this.lastTimestamp = ts;

      this.update(dt);
      window.ZeldaRenderer.drawWorld(this.ctx, this, this.viewW, this.viewH);

      requestAnimationFrame((nextTs) => this.loop(nextTs));
    }
  }

  window.addEventListener("DOMContentLoaded", () => {
    window.zeldaGame = new ZeldaGame();
  });
})();
