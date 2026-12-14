(function () {
  "use strict";

  const { TILE, TILE_SIZE } = window.ZeldaMap;

  class ZeldaUI {
    constructor(game) {
      this.game = game;
      this.selectedItemId = "master_sword";
      this.currentTab = "inventory";

      this.els = {
        creditsScreen: document.getElementById("credits-screen"),
        btnEnterTitle: document.getElementById("btn-enter-title"),
        btnViewCredits: document.getElementById("btn-view-credits"),
        titleScreen: document.getElementById("title-screen"),
        btnNewGame: document.getElementById("btn-new-game"),
        btnContinue: document.getElementById("btn-continue-game"),
        hudOverlay: document.getElementById("hud-overlay"),
        objectiveText: document.getElementById("objective-text"),
        flyControlHint: document.getElementById("fly-control-hint"),
        tutorialPanel: document.getElementById("tutorial-panel"),
        tutorialActiveHint: document.getElementById("tutorial-active-hint"),
        tutorialSteps: document.getElementById("tutorial-steps"),
        btnSkipTutorial: document.getElementById("btn-skip-tutorial"),
        summonSlots: document.getElementById("summon-slots"),
        terraSlots: document.getElementById("terra-slots"),
        bossHud: document.getElementById("boss-hud"),
        bossHpFill: document.getElementById("boss-hp-fill"),
        dialogueOverlay: document.getElementById("dialogue-overlay"),
        dialoguePortrait: document.getElementById("dialogue-portrait"),
        dialogueSpeaker: document.getElementById("dialogue-speaker"),
        dialogueRole: document.getElementById("dialogue-role"),
        dialogueText: document.getElementById("dialogue-text"),
        dialogueChoices: document.getElementById("dialogue-choices"),
        dialogueHint: document.getElementById("dialogue-hint"),
        btnSkipCutscene: document.getElementById("btn-skip-cutscene"),
        pauseScreen: document.getElementById("pause-screen"),
        btnCloseMenu: document.getElementById("btn-close-menu"),
        menuResources: document.getElementById("menu-resources"),
        gearGrid: document.getElementById("gear-grid"),
        consumableGrid: document.getElementById("consumable-grid"),
        itemDetailCard: document.getElementById("item-detail-card"),
        sageList: document.getElementById("sage-list"),
        summonDetailList: document.getElementById("summon-detail-list"),
        terraDetailList: document.getElementById("terra-detail-list"),
        mapHeading: document.getElementById("map-heading"),
        menuMapCanvas: document.getElementById("menu-map-canvas"),
        fastTravelBar: document.getElementById("fast-travel-bar"),
        questList: document.getElementById("quest-list"),
        btnSave: document.getElementById("btn-save-game"),
        btnLoad: document.getElementById("btn-load-game"),
        btnRestart: document.getElementById("btn-restart-game"),
        btnTitle: document.getElementById("btn-return-title"),
        volumeSlider: document.getElementById("volume-slider"),
        volumeValue: document.getElementById("volume-value"),
        muteToggle: document.getElementById("mute-toggle"),
        gridToggle: document.getElementById("grid-toggle"),
        toastContainer: document.getElementById("toast-container")
      };

      this.bindEvents();
      this.refreshContinueButton();
    }

    bindEvents() {
      this.els.btnEnterTitle.addEventListener("click", () => this.dismissCredits());
      this.els.creditsScreen.addEventListener("click", (e) => {
        if (e.target === this.els.creditsScreen) this.dismissCredits();
      });
      this.els.btnViewCredits.addEventListener("click", () => this.showCredits());

      this.els.btnNewGame.addEventListener("click", () => this.game.startNewGame());
      this.els.btnContinue.addEventListener("click", () => this.game.loadGame(true));
      this.els.btnCloseMenu.addEventListener("click", () => this.game.togglePause(false));
      this.els.btnSkipTutorial.addEventListener("click", (e) => {
        e.stopPropagation();
        this.game.skipTutorial();
      });

      this.els.btnSkipCutscene.addEventListener("click", (e) => {
        e.stopPropagation();
        this.game.skipDialogue();
      });

      this.els.dialogueOverlay.addEventListener("click", (e) => {
        e.stopPropagation();
        this.game.advanceDialogue();
      });

      document.querySelectorAll(".tab-btn").forEach((btn) => {
        btn.addEventListener("click", () => {
          this.switchTab(btn.dataset.tab);
        });
      });

      this.els.btnSave.addEventListener("click", () => this.game.saveGame());
      this.els.btnLoad.addEventListener("click", () => {
        if (this.game.loadGame(false)) {
          this.game.togglePause(false);
        }
      });
      this.els.btnRestart.addEventListener("click", () => {
        this.game.togglePause(false);
        this.game.startNewGame();
      });
      this.els.btnTitle.addEventListener("click", () => this.game.returnToTitle());

      this.els.volumeSlider.addEventListener("input", (e) => {
        const val = Number(e.target.value);
        this.els.volumeValue.textContent = `${val}%`;
        window.ZeldaAudio.setVolume(val / 100);
      });

      this.els.muteToggle.addEventListener("change", (e) => {
        window.ZeldaAudio.setMuted(e.target.checked);
      });

      this.els.gridToggle.addEventListener("change", (e) => {
        this.game.showTerraGrid = e.target.checked;
      });
    }

    refreshContinueButton() {
      const hasSave = Boolean(localStorage.getItem(window.ZeldaData.SAVE_KEY));
      this.els.btnContinue.classList.toggle("hidden", !hasSave);
    }

    showCredits() {
      this.els.creditsScreen.classList.remove("hidden");
      this.els.titleScreen.classList.add("hidden");
    }

    dismissCredits() {
      this.els.creditsScreen.classList.add("hidden");
      this.showTitle(true);
    }

    showTitle(show) {
      if (show) this.els.creditsScreen.classList.add("hidden");
      this.els.titleScreen.classList.toggle("hidden", !show);
      this.els.hudOverlay.classList.toggle("hidden", show);
      if (show) {
        this.els.bossHud.classList.add("hidden");
        this.els.tutorialPanel.classList.add("hidden");
        this.refreshContinueButton();
      }
    }

    setPauseVisible(show) {
      this.els.pauseScreen.classList.toggle("hidden", !show);
      if (show) {
        this.renderPauseMenu();
      }
    }

    switchTab(tabId) {
      this.currentTab = tabId;
      document.querySelectorAll(".tab-btn").forEach((b) => {
        b.classList.toggle("active", b.dataset.tab === tabId);
      });
      document.querySelectorAll(".tab-pane").forEach((p) => {
        p.classList.toggle("active", p.id === `tab-${tabId}`);
      });
      if (tabId === "map") this.renderMenuMap();
    }

    renderHotbar() {
      const ab = this.game.abilities;

      this.els.summonSlots.innerHTML = "";
      window.ZeldaData.SUMMONS.forEach((s) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = `ability-slot${ab.selectedSummon === s.id ? " active" : ""}`;
        btn.innerHTML = `<span class="slot-key">${s.key}</span><span>${s.icon}</span><span>${s.name}</span>`;
        btn.addEventListener("click", (e) => {
          e.stopPropagation();
          ab.selectedSummon = s.id;
          this.renderHotbar();
        });
        this.els.summonSlots.appendChild(btn);
      });

      this.els.terraSlots.innerHTML = "";
      window.ZeldaData.TERRA_MODES.forEach((t) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = `ability-slot terra${ab.selectedTerra === t.id ? " active" : ""}`;
        btn.innerHTML = `<span>${t.icon}</span><span>${t.name}</span>`;
        btn.addEventListener("click", (e) => {
          e.stopPropagation();
          ab.selectedTerra = t.id;
          this.renderHotbar();
        });
        this.els.terraSlots.appendChild(btn);
      });
    }

    renderTutorial() {
      const tut = this.game.tutorial;
      const shouldShow =
        this.game.started &&
        !this.game.dialogueActive &&
        tut &&
        tut.active &&
        !tut.skipped &&
        (!tut.completed || tut.hideTimer > 0);

      this.els.tutorialPanel.classList.toggle("hidden", !shouldShow);
      if (!shouldShow) return;

      const steps = window.ZeldaData.TUTORIAL_STEPS;
      const currentStep = steps.find((s) => !tut.done.has(s.id));

      if (tut.completed) {
        this.els.tutorialActiveHint.textContent =
          "All controls mastered! Defeat Ganondorf with your Sword, Summons [Q], and Terraform [R]!";
      } else if (currentStep) {
        this.els.tutorialActiveHint.textContent = currentStep.hint;
      }

      this.els.tutorialSteps.innerHTML = "";
      steps.forEach((s) => {
        const isDone = tut.done.has(s.id);
        const isCurrent = currentStep && currentStep.id === s.id;
        const li = document.createElement("li");
        li.className = `tutorial-step${isDone ? " done" : isCurrent ? " current" : ""}`;
        li.innerHTML = `
          <span><span class="tutorial-check">${isDone ? "✓" : isCurrent ? "▶" : "○"}</span> ${s.label}</span>
          <kbd>${s.key}</kbd>
        `;
        this.els.tutorialSteps.appendChild(li);
      });
    }

    updateHUD() {
      this.els.objectiveText.textContent = this.game.getCurrentObjective();
      if (this.els.flyControlHint) {
        this.els.flyControlHint.classList.toggle("hidden", !this.game.link.wingsUnlocked);
      }

      const g = this.game.ganondorf;
      const bossActive = Boolean(g && g.visible && g.active && g.hp > 0);
      this.els.bossHud.classList.toggle("hidden", !bossActive);
      if (bossActive) {
        const pct = Math.max(0, Math.min(100, (g.hp / g.maxHp) * 100));
        this.els.bossHpFill.style.width = `${pct}%`;
      }
      this.renderTutorial();
    }

    renderDialogue(line, displayedText, isCutscene) {
      if (!line) {
        this.els.dialogueOverlay.classList.add("hidden");
        this.els.dialogueChoices.classList.add("hidden");
        this.els.dialogueChoices.innerHTML = "";
        this.els.hudOverlay.classList.toggle("hidden", !this.game.started);
        return;
      }
      this.els.dialogueOverlay.classList.remove("hidden");
      this.els.hudOverlay.classList.toggle("hidden", Boolean(isCutscene));

      const allSages = [...window.ZeldaData.SAGES, ...(window.ZeldaData.NEW_SAGES || [])];
      const sage = allSages.find((s) => s.id === line.speakerId);
      const name = line.name || (sage ? sage.name : "Ancient Inscription");
      const role = line.role || (sage ? sage.role : "Forgotten Sanctum");
      const glyph = line.glyph || (sage ? sage.glyph : "◈");
      const color = line.color || (sage ? sage.color : "#4ff2c4");

      this.els.dialoguePortrait.textContent = glyph;
      this.els.dialoguePortrait.style.color = color;
      this.els.dialoguePortrait.style.borderColor = color;
      this.els.dialogueSpeaker.textContent = name;
      this.els.dialogueSpeaker.style.color = color;
      this.els.dialogueRole.textContent = role;
      this.els.dialogueText.textContent = displayedText;
      this.els.btnSkipCutscene.classList.toggle("hidden", !isCutscene);

      // Render interactive choices (Shops, Fast Travel, Sky Dive)
      if (line.choices && line.choices.length > 0) {
        if (this.els.dialogueChoices.dataset.key !== `${this.game.dialogueIndex}_${line.text.slice(0, 12)}`) {
          this.els.dialogueChoices.dataset.key = `${this.game.dialogueIndex}_${line.text.slice(0, 12)}`;
          this.els.dialogueChoices.innerHTML = "";
          line.choices.forEach((c) => {
            const btn = document.createElement("button");
            btn.type = "button";
            btn.className = "zelda-btn small primary";
            btn.textContent = c.label;
            btn.addEventListener("click", (e) => {
              e.stopPropagation();
              c.action();
            });
            this.els.dialogueChoices.appendChild(btn);
          });
        }
        this.els.dialogueChoices.classList.remove("hidden");
      } else {
        this.els.dialogueChoices.classList.add("hidden");
        this.els.dialogueChoices.innerHTML = "";
        this.els.dialogueChoices.dataset.key = "";
      }
    }

    renderPauseMenu() {
      const link = this.game.link;
      const heartsText = `${(link.hp / 4).toFixed(link.hp % 4 === 0 ? 0 : 1)} / ${link.maxHp / 4} Hearts`;
      this.els.menuResources.innerHTML = `
        <span class="resource-pill">❤️ ${heartsText}</span>
        <span class="resource-pill">⚡ ${Math.floor(link.stamina)}/${link.maxStamina} Stamina</span>
        <span class="resource-pill">🔮 ${Math.floor(link.energy)} Battery</span>
        <span class="resource-pill">💎 ${this.game.rupees} Rupees</span>
      `;

      // Gear
      this.els.gearGrid.innerHTML = "";
      const gearIds = [
        link.swordBroken ? "broken_master_sword" : "master_sword",
        "hylian_shield",
        "summon_sigil",
        "terra_crest"
      ];
      if (link.wingsUnlocked) gearIds.push("divine_wings");
      if (this.game.flags.skyAwakened) gearIds.push("ghostly_hand_seal");
      if (this.selectedItemId === "master_sword" && link.swordBroken) {
        this.selectedItemId = "broken_master_sword";
      }

      gearIds.forEach((id) => {
        const item = window.ZeldaData.ITEMS[id];
        const card = this.createInvCard(item, "Equipped");
        card.addEventListener("click", () => {
          this.selectedItemId = id;
          this.renderPauseMenu();
        });
        this.els.gearGrid.appendChild(card);
      });

      // Consumables
      this.els.consumableGrid.innerHTML = "";
      Object.entries(this.game.inventory).forEach(([id, qty]) => {
        if (qty <= 0) return;
        const item = window.ZeldaData.ITEMS[id];
        if (!item) return;
        const card = this.createInvCard(item, `x${qty}`);
        card.addEventListener("click", () => {
          this.selectedItemId = id;
          this.game.useConsumable(id);
          this.renderPauseMenu();
        });
        this.els.consumableGrid.appendChild(card);
      });

      if (this.els.consumableGrid.children.length === 0) {
        this.els.consumableGrid.innerHTML = `<p class="muted">No consumable items in satchel yet. Open cavern chests or smash pots!</p>`;
      }

      // Item Detail
      const selected = window.ZeldaData.ITEMS[this.selectedItemId];
      if (selected) {
        this.els.itemDetailCard.innerHTML = `
          <div style="display:flex;align-items:center;gap:10px;margin-bottom:6px;">
            <span style="font-size:22px">${selected.icon}</span>
            <strong style="color:#f5df94;font-size:15px">${selected.name}</strong>
          </div>
          <p style="margin:0;color:#d6e2ec">${selected.desc}</p>
        `;
      }

      // Sages List & Vows (ToTK Sages + Unlocked New Hyrule Sages!)
      this.els.sageList.innerHTML = "";
      const visibleSages = [
        ...window.ZeldaData.SAGES,
        ...(window.ZeldaData.NEW_SAGES || []).filter((ns) => this.game.unlockedNewSages.has(ns.id))
      ];
      visibleSages.forEach((s) => {
        const active = this.game.activeVows.has(s.id);
        const row = document.createElement("div");
        row.className = "sage-card";
        row.innerHTML = `
          <div>
            <div style="font-weight:700;color:${s.color}">${s.glyph} ${s.name} <span class="muted">(${s.vowName})</span></div>
            <div class="muted">${s.vowDesc}</div>
          </div>
          <button class="zelda-btn small ${active ? "primary" : ""}" type="button">${active ? "Vow Active" : "Activate"}</button>
        `;
        row.querySelector("button").addEventListener("click", () => {
          if (active) this.game.activeVows.delete(s.id);
          else {
            this.game.activeVows.add(s.id);
            if (s.id === "purah") {
              this.game.recalcBatteryMax();
            }
          }
          if (s.id === "purah" && active) {
            this.game.recalcBatteryMax();
          }
          this.renderPauseMenu();
        });
        this.els.sageList.appendChild(row);
      });

      // Powers Tab
      this.els.summonDetailList.innerHTML = "";
      window.ZeldaData.SUMMONS.forEach((s) => {
        const active = this.game.abilities.selectedSummon === s.id;
        const el = document.createElement("div");
        el.className = `power-card${active ? " active" : ""}`;
        el.innerHTML = `
          <div>
            <div style="font-weight:700">${s.icon} ${s.name} <span class="muted">[Key ${s.key}] · ${s.cost} Energy</span></div>
            <div class="muted">${s.desc}</div>
          </div>
          <span style="color:var(--teal);font-size:12px">${active ? "Equipped" : "Select"}</span>
        `;
        el.addEventListener("click", () => {
          this.game.abilities.selectedSummon = s.id;
          this.renderHotbar();
          this.renderPauseMenu();
        });
        this.els.summonDetailList.appendChild(el);
      });

      this.els.terraDetailList.innerHTML = "";
      window.ZeldaData.TERRA_MODES.forEach((t) => {
        const active = this.game.abilities.selectedTerra === t.id;
        const el = document.createElement("div");
        el.className = `power-card${active ? " active" : ""}`;
        el.innerHTML = `
          <div>
            <div style="font-weight:700">${t.icon} ${t.name} <span class="muted">· ${t.cost} Energy</span></div>
            <div class="muted">${t.desc}</div>
          </div>
          <span style="color:var(--gold);font-size:12px">${active ? "Equipped" : "Select"}</span>
        `;
        el.addEventListener("click", () => {
          this.game.abilities.selectedTerra = t.id;
          this.renderHotbar();
          this.renderPauseMenu();
        });
        this.els.terraDetailList.appendChild(el);
      });

      // Quests
      this.els.questList.innerHTML = "";
      this.game.getQuestEntries().forEach((q) => {
        const card = document.createElement("div");
        card.className = `quest-card${q.done ? " done" : ""}`;
        card.innerHTML = `
          <div>
            <div style="font-weight:700;color:${q.done ? "#4ff2c4" : "#f4d57a"}">${q.done ? "✓" : "◆"} ${q.title}</div>
            <div class="muted">${q.desc}</div>
          </div>
          <span class="muted">${q.done ? "Completed" : "Active"}</span>
        `;
        this.els.questList.appendChild(card);
      });

      if (this.currentTab === "map") {
        this.renderMenuMap();
      }
    }

    createInvCard(item, qtyLabel) {
      const card = document.createElement("div");
      card.className = `inv-card${this.selectedItemId === item.id ? " selected" : ""}`;
      card.innerHTML = `
        <div class="inv-card-top">
          <span class="inv-icon">${item.icon}</span>
          <span class="inv-qty">${qtyLabel}</span>
        </div>
        <div class="inv-name">${item.name}</div>
      `;
      return card;
    }

    renderMenuMap() {
      const canvas = this.els.menuMapCanvas;
      if (!canvas) return;
      const ctx = canvas.getContext("2d");
      const map = this.game.map;
      ctx.fillStyle = map.region === "sky_islands" ? "#102840" : "#06090e";
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      if (this.els.mapHeading) {
        this.els.mapHeading.textContent =
          map.region === "hyrule"
            ? "Hyrule Open World (240×240)"
            : map.region === "sky_islands"
            ? "Great Sky Islands"
            : "Forgotten Depths Cavern";
      }

      const cw = canvas.width / map.width;
      const ch = canvas.height / map.height;

      if (map.minimapCanvas) {
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(map.minimapCanvas, 0, 0, canvas.width, canvas.height);
        ctx.imageSmoothingEnabled = true;
      }

      // Chests, Shrines, Towers & Shards
      for (const p of map.props) {
        if (p.type === "chest" && !p.opened) {
          ctx.fillStyle = "#58b8ff";
          ctx.fillRect((p.x / TILE_SIZE) * cw - 2.5, (p.y / TILE_SIZE) * ch - 2.5, 5, 5);
        } else if (p.type === "shrine") {
          ctx.fillStyle = "#56f275";
          ctx.beginPath();
          ctx.arc((p.x / TILE_SIZE) * cw, (p.y / TILE_SIZE) * ch, 3.5, 0, Math.PI * 2);
          ctx.fill();
        } else if (p.type === "sword_shard" && !p.collected) {
          ctx.fillStyle = "#ffffff";
          ctx.beginPath();
          ctx.arc((p.x / TILE_SIZE) * cw, (p.y / TILE_SIZE) * ch, 4.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      if (map.towers) {
        ctx.font = "600 10px Segoe UI, sans-serif";
        ctx.textAlign = "center";
        for (const tw of map.towers) {
          const unlocked = this.game.unlockedTowers.has(tw.id);
          const tx = (tw.x / TILE_SIZE) * cw;
          const ty = (tw.y / TILE_SIZE) * ch;
          ctx.fillStyle = unlocked ? "#4ff2c4" : "#ff9b42";
          ctx.fillRect(tx - 3.5, ty - 3.5, 7, 7);
          ctx.fillStyle = "#fff6dc";
          ctx.fillText(tw.name.split(" ")[0], tx, ty - 6);
        }
      }

      // Sages
      ctx.fillStyle = "#f3d277";
      for (const s of this.game.sages) {
        ctx.beginPath();
        ctx.arc((s.x / TILE_SIZE) * cw, (s.y / TILE_SIZE) * ch, 3.5, 0, Math.PI * 2);
        ctx.fill();
      }
      // Link
      ctx.fillStyle = "#4ff2c4";
      ctx.beginPath();
      ctx.arc(
        (this.game.link.x / TILE_SIZE) * cw,
        (this.game.link.y / TILE_SIZE) * ch,
        5,
        0,
        Math.PI * 2
      );
      ctx.fill();

      // Fast Travel buttons when on Sky Islands or Hyrule
      if (this.els.fastTravelBar) {
        this.els.fastTravelBar.innerHTML = "";
        if (this.game.flags.skyAwakened) {
          const skyBtn = document.createElement("button");
          skyBtn.type = "button";
          skyBtn.className = "zelda-btn small";
          skyBtn.textContent = "🪽 Sky Islands";
          skyBtn.addEventListener("click", () => {
            this.game.warpToSkyIslands();
            this.game.togglePause(false);
          });
          this.els.fastTravelBar.appendChild(skyBtn);

          const hyBtn = document.createElement("button");
          hyBtn.type = "button";
          hyBtn.className = "zelda-btn small primary";
          hyBtn.textContent = "🌍 Hyrule (Lookout)";
          hyBtn.addEventListener("click", () => {
            if (this.game.map.region !== "hyrule") {
              this.game.diveToHyrule();
            } else {
              this.game.warpToTower("lookout");
            }
            this.game.togglePause(false);
          });
          this.els.fastTravelBar.appendChild(hyBtn);

          if (this.game.map.region === "hyrule" && this.game.map.towers) {
            this.game.map.towers.forEach((tw) => {
              if (tw.id === "lookout" || !this.game.unlockedTowers.has(tw.id)) return;
              const b = document.createElement("button");
              b.type = "button";
              b.className = "zelda-btn small";
              b.textContent = `🗼 ${tw.name}`;
              b.addEventListener("click", () => {
                this.game.warpToTower(tw.id);
                this.game.togglePause(false);
              });
              this.els.fastTravelBar.appendChild(b);
            });
          }
        }
      }
    }

    showToast(msg) {
      const el = document.createElement("div");
      el.className = "toast";
      el.textContent = msg;
      this.els.toastContainer.appendChild(el);
      setTimeout(() => {
        el.remove();
      }, 3200);
    }
  }

  window.ZeldaUI = ZeldaUI;
})();
