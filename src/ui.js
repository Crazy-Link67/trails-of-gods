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
        sideQuestLog: document.getElementById("side-quest-log"),
        btnToggleQuestLog: document.getElementById("btn-toggle-quest-log"),
        sideQuestCount: document.getElementById("side-quest-count"),
        sideQuestChevron: document.getElementById("side-quest-chevron"),
        sideQuestItems: document.getElementById("side-quest-items"),
        abilityBar: document.getElementById("ability-bar"),
        swordSummonGroup: document.getElementById("sword-summon-group"),
        swordTerraGroup: document.getElementById("sword-terra-group"),
        swordAbilityDivider: document.getElementById("sword-ability-divider"),
        zonaiDivider: document.getElementById("zonai-divider"),
        zonaiAbilityRow: document.getElementById("zonai-ability-row"),
        btnHudUltrahand: document.getElementById("btn-hud-ultrahand"),
        btnHudRecall: document.getElementById("btn-hud-recall"),
        btnHudZonai: document.getElementById("btn-hud-zonai"),
        summonControlHint: document.getElementById("summon-control-hint"),
        terraControlHint: document.getElementById("terra-control-hint"),
        zonaiControlHint: document.getElementById("zonai-control-hint"),
        flyControlHint: document.getElementById("fly-control-hint"),
        tutorialPanel: document.getElementById("tutorial-panel"),
        tutorialActiveHint: document.getElementById("tutorial-active-hint"),
        tutorialSteps: document.getElementById("tutorial-steps"),
        btnSkipTutorial: document.getElementById("btn-skip-tutorial"),
        summonSlots: document.getElementById("summon-slots"),
        terraSlots: document.getElementById("terra-slots"),
        bossHud: document.getElementById("boss-hud"),
        bossName: document.getElementById("boss-name"),
        bossSubtitle: document.getElementById("boss-subtitle"),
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
        btnTitleLoad: document.getElementById("btn-title-load"),
        btnTitleSettings: document.getElementById("btn-title-settings"),
        btnTitleAccount: document.getElementById("btn-title-account"),
        titleAccountPill: document.getElementById("title-account-pill"),
        btnInstallPwa: document.getElementById("btn-install-pwa"),
        btnMenuInstallPwa: document.getElementById("btn-menu-install-pwa"),
        savesAccountName: document.getElementById("saves-account-name"),
        savesAccountMeta: document.getElementById("saves-account-meta"),
        savesSyncBadge: document.getElementById("saves-sync-badge"),
        btnOpenAccountModal: document.getElementById("btn-open-account-modal"),
        btnSyncPush: document.getElementById("btn-sync-push"),
        btnSyncPull: document.getElementById("btn-sync-pull"),
        btnSavesNewGame: document.getElementById("btn-saves-new-game"),
        btnSavesContinue: document.getElementById("btn-saves-continue"),
        btnSavesToTitle: document.getElementById("btn-saves-to-title"),
        pwaStatusText: document.getElementById("pwa-status-text"),
        saveSlotsList: document.getElementById("save-slots-list"),
        volumeSlider: document.getElementById("volume-slider"),
        volumeValue: document.getElementById("volume-value"),
        muteToggle: document.getElementById("mute-toggle"),
        gridToggle: document.getElementById("grid-toggle"),
        mode3dToggle: document.getElementById("mode-3d-toggle"),
        fpViewToggle: document.getElementById("fp-view-toggle"),
        autosyncToggle: document.getElementById("autosync-toggle"),
        highdetailToggle: document.getElementById("highdetail-toggle"),
        minimapToggle: document.getElementById("minimap-toggle"),
        compassToggle: document.getElementById("compass-toggle"),
        dmgToggle: document.getElementById("dmg-toggle"),
        fullscreenToggle: document.getElementById("fullscreen-toggle"),
        btnTitleFullscreen: document.getElementById("btn-title-fullscreen"),
        compassBar: document.getElementById("compass-bar"),
        compassCanvas: document.getElementById("compass-canvas"),
        menuVersion: document.getElementById("menu-version"),
        creditsVersion: document.getElementById("credits-version"),
        titleVersion: document.getElementById("title-version"),
        btnTitleOnline: document.getElementById("btn-title-online"),
        btnOpenCookMenu: document.getElementById("btn-open-cook-menu"),
        accountModal: document.getElementById("account-modal"),
        btnCloseAccountModal: document.getElementById("btn-close-account-modal"),
        providerExplain: document.getElementById("provider-explain"),
        accountNameInput: document.getElementById("account-name-input"),
        accountUsernameInput: document.getElementById("account-username-input"),
        accountTitleInput: document.getElementById("account-title-input"),
        avatarPicker: document.getElementById("avatar-picker"),
        tunicPicker: document.getElementById("tunic-picker"),
        accountEmailRow: document.getElementById("account-email-row"),
        accountEmailLabel: document.getElementById("account-email-label"),
        accountEmailInput: document.getElementById("account-email-input"),
        googleOauthBox: document.getElementById("google-oauth-box"),
        googleGsiBtn: document.getElementById("google-gsi-btn"),
        accountMigrateChk: document.getElementById("account-migrate-chk"),
        cloudApiUrlInput: document.getElementById("cloud-api-url-input"),
        googleClientIdInput: document.getElementById("google-client-id-input"),
        btnTestCloud: document.getElementById("btn-test-cloud"),
        cloudHealthLabel: document.getElementById("cloud-health-label"),
        btnLinkAccountSubmit: document.getElementById("btn-link-account-submit"),
        cookingModal: document.getElementById("cooking-modal"),
        btnCloseCooking: document.getElementById("btn-close-cooking"),
        cookSlots: document.getElementById("cook-slots"),
        cookPreview: document.getElementById("cook-preview"),
        btnCookNow: document.getElementById("btn-cook-now"),
        btnCookClear: document.getElementById("btn-cook-clear"),
        cookIngredientsGrid: document.getElementById("cook-ingredients-grid"),
        zonaiModal: document.getElementById("zonai-modal"),
        btnCloseZonai: document.getElementById("btn-close-zonai"),
        btnZonaiDisassemble: document.getElementById("btn-zonai-disassemble"),
        zonaiBlueprintsGrid: document.getElementById("zonai-blueprints-grid"),
        zonaiPartsGrid: document.getElementById("zonai-parts-grid"),
        mpStatusTitle: document.getElementById("mp-status-title"),
        mpStatusMeta: document.getElementById("mp-status-meta"),
        btnMpCopyLink: document.getElementById("btn-mp-copy-link"),
        btnMpLeave: document.getElementById("btn-mp-leave"),
        mpRoomName: document.getElementById("mp-room-name"),
        mpMaxPlayers: document.getElementById("mp-max-players"),
        mpPublicChk: document.getElementById("mp-public-chk"),
        btnMpHost: document.getElementById("btn-mp-host"),
        mpJoinCode: document.getElementById("mp-join-code"),
        btnMpJoin: document.getElementById("btn-mp-join"),
        btnMpRefreshRooms: document.getElementById("btn-mp-refresh-rooms"),
        mpRoomsList: document.getElementById("mp-rooms-list"),
        friendSearchInput: document.getElementById("friend-search-input"),
        btnFriendAdd: document.getElementById("btn-friend-add"),
        btnFriendsRefresh: document.getElementById("btn-friends-refresh"),
        mpFriendRequests: document.getElementById("mp-friend-requests"),
        mpFriendsList: document.getElementById("mp-friends-list"),
        mpChatFeed: document.getElementById("mp-chat-feed"),
        mpChatInput: document.getElementById("mp-chat-input"),
        btnMpChatSend: document.getElementById("btn-mp-chat-send"),
        toastContainer: document.getElementById("toast-container")
      };

      this.selectedProvider = (window.ZeldaCloud && window.ZeldaCloud.profile.provider) || "device";
      this.selectedAvatar = (window.ZeldaCloud && window.ZeldaCloud.profile.avatarIcon) || "🗡️";
      this.selectedTunicColor = (window.ZeldaCloud && window.ZeldaCloud.profile.tunicColor) || "#238be0";
      this.cookPotItems = [];

      const ver = (window.ZeldaData && window.ZeldaData.APP_VERSION) || "v0.9.0-pre";
      if (this.els.menuVersion) this.els.menuVersion.textContent = ver;
      if (this.els.creditsVersion) this.els.creditsVersion.textContent = ver;
      if (this.els.titleVersion) this.els.titleVersion.textContent = ver;

      this.bindEvents();
      try {
        this.syncSettingsUI();
        this.renderCloudUI();
        this.refreshContinueButton();
      } catch (err) {
        console.error("ZeldaUI initial sync warning:", err);
      }
      if (window.ZeldaCloud) {
        window.ZeldaCloud.onChange(() => {
          this.renderCloudUI();
          this.refreshContinueButton();
        });
      }
      if (window.ZeldaMultiplayer) {
        window.ZeldaMultiplayer.onChange(() => this.renderOnlineTab());
      }
    }

    safeOn(el, evt, fn) {
      if (el && typeof el.addEventListener === "function") {
        el.addEventListener(evt, fn);
      }
    }

    isModalOpen() {
      const aOpen = this.els.accountModal && !this.els.accountModal.classList.contains("hidden");
      const cOpen = this.els.cookingModal && !this.els.cookingModal.classList.contains("hidden");
      const zOpen = this.els.zonaiModal && !this.els.zonaiModal.classList.contains("hidden");
      return Boolean(aOpen || cOpen || zOpen);
    }

    bindEvents() {
      const on = (el, ev, fn) => this.safeOn(el, ev, fn);

      on(this.els.btnEnterTitle, "click", () => this.dismissCredits());
      on(this.els.creditsScreen, "click", (e) => {
        if (e.target === this.els.creditsScreen) this.dismissCredits();
      });
      on(this.els.btnViewCredits, "click", () => this.showCredits());

      on(this.els.btnNewGame, "click", () => this.game.startNewGame());
      on(this.els.btnContinue, "click", async () => {
        await this.game.loadGameAsync(true);
      });
      on(this.els.btnCloseMenu, "click", () => this.game.togglePause(false));
      on(this.els.btnSkipTutorial, "click", (e) => {
        e.stopPropagation();
        this.game.skipTutorial();
      });

      on(this.els.btnToggleQuestLog, "click", (e) => {
        e.stopPropagation();
        this.toggleSideQuestLog();
      });

      on(this.els.btnSkipCutscene, "click", (e) => {
        e.stopPropagation();
        this.game.skipDialogue();
      });

      on(this.els.dialogueOverlay, "click", (e) => {
        e.stopPropagation();
        this.game.advanceDialogue();
      });

      // Delegated + Direct Tab Buttons so menu navigation ALWAYS works cleanly
      const tabsNav = document.querySelector(".menu-tabs");
      on(tabsNav, "click", (e) => {
        const btn = e.target && e.target.closest ? e.target.closest(".tab-btn") : null;
        if (btn && btn.dataset && btn.dataset.tab) {
          this.switchTab(btn.dataset.tab);
        }
      });

      // Click backdrop to close pause / account / cooking modals cleanly
      if (this.els.pauseScreen) {
        const bd = this.els.pauseScreen.querySelector(".menu-backdrop");
        on(bd, "click", () => this.game.togglePause(false));
      }
      if (this.els.accountModal) {
        const bd = this.els.accountModal.querySelector(".menu-backdrop");
        on(bd, "click", () => this.closeAccountModal());
      }
      if (this.els.cookingModal) {
        const bd = this.els.cookingModal.querySelector(".menu-backdrop");
        on(bd, "click", () => this.closeCookingModal());
      }
      if (this.els.zonaiModal) {
        const bd = this.els.zonaiModal.querySelector(".menu-backdrop");
        on(bd, "click", () => this.closeZonaiModal());
      }
      on(this.els.btnCloseZonai, "click", () => this.closeZonaiModal());
      on(this.els.btnHudUltrahand, "click", (e) => {
        e.stopPropagation();
        if (this.game.zonai) this.game.zonai.toggleUltrahand();
        this.renderHotbar();
      });
      on(this.els.btnHudRecall, "click", (e) => {
        e.stopPropagation();
        if (this.game.zonai) this.game.zonai.castRecall();
      });
      on(this.els.btnHudZonai, "click", (e) => {
        e.stopPropagation();
        this.openZonaiModal(false);
      });
      on(this.els.btnZonaiDisassemble, "click", () => {
        if (!this.game.zonai) return;
        const mountedId = this.game.link.mountedVehicleId;
        this.game.zonai.parts = [];
        this.game.zonai.vehicles = this.game.zonai.vehicles.filter((v) => v.id === mountedId);
        this.game.zonai.ultrahand.active = false;
        this.game.zonai.ultrahand.heldId = null;
        this.showToast("Cleared loose Zonai parts & parked rigs!");
        this.renderZonaiModal();
      });

      on(this.els.btnSave, "click", () => this.game.saveGame("slot_1"));
      on(this.els.btnLoad, "click", async () => {
        const ok = await this.game.loadGameAsync(!this.game.started);
        if (ok) this.game.togglePause(false);
      });
      on(this.els.btnRestart, "click", () => {
        this.game.togglePause(false);
        this.game.startNewGame();
      });
      on(this.els.btnTitle, "click", () => this.game.returnToTitle());

      on(this.els.btnTitleOnline, "click", () => this.game.openPreGameMenu("online"));
      on(this.els.btnTitleLoad, "click", () => this.game.openPreGameMenu("saves"));
      on(this.els.btnTitleSettings, "click", () => this.game.openPreGameMenu("system"));
      on(this.els.btnTitleAccount, "click", () => this.openAccountModal());
      on(this.els.btnTitleFullscreen, "click", () => this.game.toggleFullscreen());
      on(this.els.btnInstallPwa, "click", () => this.handlePwaInstall());
      on(this.els.btnMenuInstallPwa, "click", () => this.handlePwaInstall());
      on(this.els.btnOpenAccountModal, "click", () => this.openAccountModal());
      on(this.els.btnCloseAccountModal, "click", () => this.closeAccountModal());

      on(this.els.btnOpenCookMenu, "click", () => this.openCookingModal());
      on(this.els.btnCloseCooking, "click", () => this.closeCookingModal());
      on(this.els.btnCookClear, "click", () => {
        this.cookPotItems = [];
        this.renderCookingModal();
      });
      on(this.els.btnCookNow, "click", () => {
        if (this.cookPotItems.length === 0) {
          this.showToast("Select at least 1 ingredient first!");
          return;
        }
        const meal = this.game.cookSelectedIngredients(this.cookPotItems);
        if (meal) {
          this.cookPotItems = [];
          this.renderCookingModal();
          this.renderPauseMenu();
        }
      });

      // Custom World Map Tracker Pin Click
      on(this.els.menuMapCanvas, "click", (e) => {
        const canvas = this.els.menuMapCanvas;
        const rect = canvas.getBoundingClientRect();
        const fx = (e.clientX - rect.left) / Math.max(1, rect.width);
        const fy = (e.clientY - rect.top) / Math.max(1, rect.height);
        const map = this.game.map;
        this.game.customPin = {
          region: map.region,
          x: Math.max(2, Math.min(map.width - 2, fx * map.width)) * TILE_SIZE,
          y: Math.max(2, Math.min(map.height - 2, fy * map.height)) * TILE_SIZE
        };
        this.renderMenuMap();
        this.showToast("Placed Compass Star Pin [⭐] on map!");
      });

      // Online Co-op & Friends Event Bindings
      on(this.els.btnMpHost, "click", async () => {
        if (!window.ZeldaMultiplayer) return;
        const rName = (this.els.mpRoomName && this.els.mpRoomName.value) || "";
        const maxP = Number((this.els.mpMaxPlayers && this.els.mpMaxPlayers.value) || 4);
        const isPub = this.els.mpPublicChk ? this.els.mpPublicChk.checked : true;
        const res = await window.ZeldaMultiplayer.hostServer({
          roomName: rName,
          maxPlayers: maxP,
          isPublic: isPub,
          region: this.game.map.region
        });
        if (!res.ok) {
          this.showToast(res.error || "Failed to host server.");
          return;
        }
        this.showToast(`Hosting Co-op Room [${res.room.code}]!`);
        this.renderOnlineTab();
        if (!this.game.started) {
          this.game.togglePause(false);
          this.game.startNewGame();
        }
      });

      on(this.els.btnMpJoin, "click", async () => {
        if (!window.ZeldaMultiplayer) return;
        const code = (this.els.mpJoinCode && this.els.mpJoinCode.value) || "";
        const res = await window.ZeldaMultiplayer.joinRoom(code);
        if (!res.ok) {
          this.showToast(res.error || "Could not join room.");
          return;
        }
        this.showToast(`Joined ${res.room.name} [${res.room.code}]!`);
        this.renderOnlineTab();
        if (!this.game.started) {
          this.game.togglePause(false);
          if (res.room.region === "hyrule") {
            this.game.startNewGame();
            this.game.diveToHyrule();
          } else {
            this.game.startNewGame();
          }
        }
      });

      on(this.els.btnMpLeave, "click", async () => {
        if (window.ZeldaMultiplayer) {
          await window.ZeldaMultiplayer.leaveRoom();
          this.showToast("Disconnected from Co-op Server.");
          this.renderOnlineTab();
        }
      });

      on(this.els.btnMpCopyLink, "click", () => {
        if (!window.ZeldaMultiplayer || !window.ZeldaMultiplayer.roomCode) return;
        const url = `${window.location.origin}${window.location.pathname}?room=${window.ZeldaMultiplayer.roomCode}`;
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(url).catch(() => {});
        }
        this.showToast(`Invite Code [${window.ZeldaMultiplayer.roomCode}] copied!`);
      });

      on(this.els.btnMpRefreshRooms, "click", async () => {
        if (window.ZeldaMultiplayer) {
          await window.ZeldaMultiplayer.refreshPublicRooms();
          this.renderOnlineTab();
        }
      });

      on(this.els.btnFriendAdd, "click", async () => {
        if (!window.ZeldaMultiplayer) return;
        const q = (this.els.friendSearchInput && this.els.friendSearchInput.value || "").trim();
        if (!q) {
          this.showToast("Enter a Hero @username or Account ID.");
          return;
        }
        const r = await window.ZeldaMultiplayer.sendFriendRequest(q);
        if (!r.ok) {
          this.showToast(r.error || "Friend request failed.");
          return;
        }
        if (this.els.friendSearchInput) this.els.friendSearchInput.value = "";
        this.showToast(
          r.status === "accepted"
            ? "Mutual Friend Added!"
            : r.status === "already_friends"
            ? "Already in your Friends List!"
            : `Friend Request sent to ${r.targetName || q}!`
        );
        this.renderOnlineTab();
      });

      on(this.els.btnFriendsRefresh, "click", async () => {
        if (window.ZeldaMultiplayer) {
          await window.ZeldaMultiplayer.refreshFriends();
          this.renderOnlineTab();
        }
      });

      on(this.els.btnMpChatSend, "click", () => {
        if (!window.ZeldaMultiplayer || !this.els.mpChatInput) return;
        const txt = this.els.mpChatInput.value;
        if (!txt.trim()) return;
        window.ZeldaMultiplayer.sendChat(txt);
        this.els.mpChatInput.value = "";
        this.renderOnlineTab();
      });
      on(this.els.mpChatInput, "keydown", (e) => {
        if (e.key === "Enter" && this.els.btnMpChatSend) {
          e.preventDefault();
          this.els.btnMpChatSend.click();
        }
      });

      on(this.els.btnSyncPush, "click", async () => {
        if (!window.ZeldaCloud || !window.ZeldaCloud.isCloudLinked()) {
          this.openAccountModal("cloud");
          return;
        }
        const r = await window.ZeldaCloud.pushAllLocalToCloud();
        this.showToast(r.ok ? `Uploaded ${r.count} save slot(s) to Cloud!` : "Cloud server unreachable.");
      });
      on(this.els.btnSyncPull, "click", async () => {
        if (!window.ZeldaCloud || !window.ZeldaCloud.isCloudLinked()) {
          this.openAccountModal("cloud");
          return;
        }
        const r = await window.ZeldaCloud.pullAllFromCloud();
        this.showToast(r.ok ? `Pulled ${r.updated} newer save(s) from Cloud!` : "Cloud server unreachable.");
        this.renderSaveSlots();
      });
      on(this.els.btnSavesNewGame, "click", () => {
        this.game.togglePause(false);
        this.game.startNewGame();
      });
      on(this.els.btnSavesContinue, "click", async () => {
        const ok = await this.game.loadGameAsync(!this.game.started);
        if (ok) this.game.togglePause(false);
      });
      on(this.els.btnSavesToTitle, "click", () => this.game.returnToTitle());

      document.querySelectorAll(".provider-btn").forEach((btn) => {
        on(btn, "click", () => this.selectProvider(btn.dataset.provider));
      });
      on(this.els.btnTestCloud, "click", async () => {
        if (!window.ZeldaCloud) return;
        window.ZeldaCloud.saveConfig({
          apiBase: (this.els.cloudApiUrlInput.value || "").trim(),
          googleClientId: (this.els.googleClientIdInput.value || "").trim()
        });
        const ok = await window.ZeldaCloud.checkCloudHealth();
        this.els.cloudHealthLabel.textContent = ok ? "Connected · Cloud API Online" : "Offline / API Unreachable";
        this.els.cloudHealthLabel.style.color = ok ? "#4ff2c4" : "#ff9b58";
        if (this.selectedProvider === "google") this.renderGoogleSignInButton();
      });
      on(this.els.btnLinkAccountSubmit, "click", async () => {
        if (!window.ZeldaCloud) return;
        window.ZeldaCloud.saveConfig({
          apiBase: (this.els.cloudApiUrlInput.value || "").trim(),
          googleClientId: (this.els.googleClientIdInput.value || "").trim()
        });
        const res = await window.ZeldaCloud.linkAccount({
          provider: this.selectedProvider,
          displayName: this.els.accountNameInput.value,
          username: this.els.accountUsernameInput ? this.els.accountUsernameInput.value : "",
          heroTitle: this.els.accountTitleInput ? this.els.accountTitleInput.value : "",
          avatarIcon: this.selectedAvatar,
          tunicColor: this.selectedTunicColor,
          email: this.els.accountEmailInput.value,
          migrateDeviceSaves: Boolean(this.els.accountMigrateChk.checked)
        });
        if (!res.ok) {
          this.showToast(res.error || "Could not link account.");
          return;
        }
        this.closeAccountModal();
        this.showToast(`Profile Updated: ${res.profile.avatarIcon} ${res.profile.displayName} (@${res.profile.username})`);
        this.renderCloudUI();
      });

      on(this.els.volumeSlider, "input", (e) => {
        const val = Number(e.target.value);
        if (this.els.volumeValue) this.els.volumeValue.textContent = `${val}%`;
        window.ZeldaAudio.setVolume(val / 100);
        if (window.ZeldaCloud) window.ZeldaCloud.saveSettings({ volume: val });
      });

      on(this.els.muteToggle, "change", (e) => {
        window.ZeldaAudio.setMuted(e.target.checked);
        if (window.ZeldaCloud) window.ZeldaCloud.saveSettings({ muted: e.target.checked });
      });

      on(this.els.gridToggle, "change", (e) => {
        this.game.showTerraGrid = e.target.checked;
        if (window.ZeldaCloud) window.ZeldaCloud.saveSettings({ showTerraGrid: e.target.checked });
      });

      on(this.els.mode3dToggle, "change", (e) => {
        this.game.set3DMode(e.target.checked);
        if (window.ZeldaCloud) window.ZeldaCloud.saveSettings({ use3D: e.target.checked });
      });
      on(this.els.fpViewToggle, "change", (e) => {
        this.game.resetCamera3D(e.target.checked ? "first" : "third");
      });
      on(this.els.autosyncToggle, "change", (e) => {
        if (window.ZeldaCloud) window.ZeldaCloud.saveSettings({ autoCloudSync: e.target.checked });
        this.showToast(e.target.checked ? "Auto-Save & Cloud Sync Enabled" : "Manual Save Mode");
      });
      on(this.els.highdetailToggle, "change", (e) => {
        if (window.ZeldaCloud) window.ZeldaCloud.saveSettings({ highDetail: e.target.checked });
      });
      on(this.els.minimapToggle, "change", (e) => {
        if (window.ZeldaCloud) window.ZeldaCloud.saveSettings({ showMinimap: e.target.checked });
      });
      on(this.els.compassToggle, "change", (e) => {
        if (window.ZeldaCloud) window.ZeldaCloud.saveSettings({ showCompass: e.target.checked });
        if (this.els.compassBar) this.els.compassBar.classList.toggle("hidden", !e.target.checked);
      });
      on(this.els.dmgToggle, "change", (e) => {
        if (window.ZeldaCloud) window.ZeldaCloud.saveSettings({ showDamageNumbers: e.target.checked });
      });
      on(this.els.fullscreenToggle, "change", (e) => {
        this.game.toggleFullscreen(e.target.checked);
      });
    }

    refreshContinueButton() {
      const hasSave = window.ZeldaCloud
        ? window.ZeldaCloud.hasAnySave()
        : Boolean(localStorage.getItem(window.ZeldaData.SAVE_KEY));
      this.els.btnContinue.classList.toggle("hidden", !hasSave);
      if (this.els.btnSavesContinue) {
        this.els.btnSavesContinue.disabled = !hasSave;
      }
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
      else if (tabId === "online") {
        this.renderOnlineTab();
        if (window.ZeldaMultiplayer) {
          window.ZeldaMultiplayer.refreshPublicRooms();
          window.ZeldaMultiplayer.refreshFriends();
        }
      } else if (tabId === "saves") {
        this.renderCloudUI();
      }
    }

    renderHotbar() {
      const ab = this.game.abilities;
      const unlocked = this.game.hasSwordPowers();
      const hasZonai = this.game.hasZonaiPowers ? this.game.hasZonaiPowers() : false;

      if (this.els.abilityBar) {
        this.els.abilityBar.classList.toggle("hidden", !unlocked && !hasZonai);
      }
      if (this.els.swordSummonGroup) this.els.swordSummonGroup.classList.toggle("hidden", !unlocked);
      if (this.els.swordTerraGroup) this.els.swordTerraGroup.classList.toggle("hidden", !unlocked);
      if (this.els.swordAbilityDivider) this.els.swordAbilityDivider.classList.toggle("hidden", !unlocked);
      if (this.els.zonaiAbilityRow) this.els.zonaiAbilityRow.classList.toggle("hidden", !hasZonai);
      if (this.els.zonaiDivider) this.els.zonaiDivider.classList.toggle("hidden", !(unlocked && hasZonai));
      if (this.els.btnHudUltrahand) {
        const uOn = Boolean(this.game.zonai && this.game.zonai.ultrahand && this.game.zonai.ultrahand.active);
        this.els.btnHudUltrahand.classList.toggle("active", uOn);
      }

      this.els.summonSlots.innerHTML = "";
      window.ZeldaData.SUMMONS.forEach((s) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = `ability-slot${ab.selectedSummon === s.id ? " active" : ""}`;
        btn.innerHTML = `<span class="slot-key">${s.key}</span><span>${s.icon}</span><span>${s.name}</span>`;
        btn.addEventListener("click", (e) => {
          e.stopPropagation();
          if (!this.game.hasSwordPowers()) return;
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
          if (!this.game.hasSwordPowers()) return;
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
      const hasPowers = this.game.hasSwordPowers();
      const hasZonai = this.game.hasZonaiPowers ? this.game.hasZonaiPowers() : false;
      if (this.els.abilityBar) {
        this.els.abilityBar.classList.toggle("hidden", !hasPowers && !hasZonai);
      }
      if (this.els.swordSummonGroup) this.els.swordSummonGroup.classList.toggle("hidden", !hasPowers);
      if (this.els.swordTerraGroup) this.els.swordTerraGroup.classList.toggle("hidden", !hasPowers);
      if (this.els.swordAbilityDivider) this.els.swordAbilityDivider.classList.toggle("hidden", !hasPowers);
      if (this.els.zonaiAbilityRow) this.els.zonaiAbilityRow.classList.toggle("hidden", !hasZonai);
      if (this.els.zonaiDivider) this.els.zonaiDivider.classList.toggle("hidden", !(hasPowers && hasZonai));
      if (this.els.zonaiControlHint) this.els.zonaiControlHint.classList.toggle("hidden", !hasZonai);
      if (this.els.btnHudUltrahand) {
        const uOn = Boolean(this.game.zonai && this.game.zonai.ultrahand && this.game.zonai.ultrahand.active);
        this.els.btnHudUltrahand.classList.toggle("active", uOn);
      }
      if (this.els.compassBar) {
        const showC = !window.ZeldaCloud || window.ZeldaCloud.settings.showCompass !== false;
        this.els.compassBar.classList.toggle("hidden", !showC || !this.game.started);
      }
      if (this.els.summonControlHint) {
        this.els.summonControlHint.classList.toggle("hidden", !hasPowers);
      }
      if (this.els.terraControlHint) {
        this.els.terraControlHint.classList.toggle("hidden", !hasPowers);
      }
      if (this.els.flyControlHint) {
        this.els.flyControlHint.classList.toggle("hidden", !this.game.link.wingsUnlocked);
      }

      const g = this.game.ganondorf;
      const bossActive = Boolean(g && g.visible && g.active && g.hp > 0);
      this.els.bossHud.classList.toggle("hidden", !bossActive);
      if (bossActive) {
        const pct = Math.max(0, Math.min(100, (g.hp / g.maxHp) * 100));
        this.els.bossHpFill.style.width = `${pct}%`;
        if (this.els.bossName) {
          this.els.bossName.textContent = g.isFinaleForm
            ? "DEMON KING GANONDORF (SECRET STONE)"
            : "DEMON KING GANONDORF";
        }
        if (this.els.bossSubtitle) {
          this.els.bossSubtitle.textContent = g.isFinaleForm
            ? "Lord of the Depths · Final Sanctum"
            : "Shadow Out of the Dark";
        }
      }
      this.renderTutorial();
      this.renderSideQuestLog();
    }

    toggleSideQuestLog(forceState) {
      if (!this.els.sideQuestLog) return;
      const collapsed = forceState !== undefined ? Boolean(forceState) : !this.els.sideQuestLog.classList.contains("collapsed");
      this.els.sideQuestLog.classList.toggle("collapsed", collapsed);
      if (this.els.sideQuestChevron) {
        this.els.sideQuestChevron.textContent = collapsed ? "▸" : "▾";
      }
    }

    renderSideQuestLog() {
      if (!this.els.sideQuestLog || !this.els.sideQuestItems) return;
      const shouldShow = this.game.started && !this.game.dialogueActive && !this.game.paused;
      this.els.sideQuestLog.classList.toggle("hidden", !shouldShow);
      if (!shouldShow) return;

      const entries = this.game.getQuestEntries();
      const doneCnt = entries.filter((q) => q.done).length;
      const activeList = entries.filter((q) => !q.done);
      const doneList = entries.filter((q) => q.done);
      // Pin up to 5 active quests (Main + top trail quests) + last 2 finished quests so log stays crisp!
      const shown = [...activeList.slice(0, 5), ...doneList.slice(-2)];
      const key = `${doneCnt}/${entries.length}|` + shown.map((q) => `${q.title}:${q.done ? 1 : 0}`).join("|");
      if (this._lastSideQuestKey === key) return;
      this._lastSideQuestKey = key;

      if (this.els.sideQuestCount) {
        this.els.sideQuestCount.textContent = `${doneCnt}/${entries.length}`;
      }
      this.els.sideQuestItems.innerHTML = "";
      shown.forEach((q, idx) => {
        const isReq = String(q.title || "").includes("[REQUIRED]") || String(q.title || "").includes("[MAIN]") || String(q.title || "").includes("[FINAL]");
        const isMain = !q.done && (idx === 0 || isReq);
        const row = document.createElement("div");
        row.className = `sq-entry${q.done ? " done" : isMain ? " main" : ""}`;
        const tag = q.done ? "Done" : isReq ? "Req" : isMain ? "Main" : "Side";
        row.innerHTML = `
          <div class="sq-title-row">
            <span>${q.done ? "✓" : "◆"} ${q.title}</span>
            <span class="sq-tag">${tag}</span>
          </div>
          ${!q.done ? `<div class="sq-desc">${q.desc}</div>` : ""}
        `;
        row.addEventListener("click", (e) => {
          e.stopPropagation();
          this.game.showToast(`${q.title}: ${q.desc}`);
        });
        this.els.sideQuestItems.appendChild(row);
      });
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

      const box = this.els.dialogueOverlay.querySelector(".dialogue-box");
      if (box) {
        const isDone = displayedText.length >= line.text.length;
        box.classList.toggle("typing-done", isDone);
        box.dataset.mood =
          line.speakerId === "ganondorf" ? "gloom"
            : line.speakerId === "rauru" || line.speakerId === "mineru" || line.speakerId === "tablet" || line.speakerId === "gate"
            ? "zonai"
            : "sage";
      }

      this.els.dialoguePortrait.textContent = glyph;
      this.els.dialoguePortrait.style.color = color;
      this.els.dialoguePortrait.style.borderColor = color;
      this.els.dialoguePortrait.style.boxShadow = `0 0 18px ${color}44, inset 0 0 10px ${color}22`;
      this.els.dialogueSpeaker.textContent = name;
      this.els.dialogueSpeaker.style.color = color;
      this.els.dialogueRole.textContent = role;
      this.els.dialogueText.textContent = displayedText;
      if (this.els.dialogueHint && this.game.dialogueQueue) {
        const total = this.game.dialogueQueue.length;
        const pageStr = total > 1 ? ` · ${this.game.dialogueIndex + 1}/${total}` : "";
        this.els.dialogueHint.textContent =
          displayedText.length < line.text.length
            ? `[Space / Click] Fast-forward${pageStr}`
            : `[Space / Click] Continue${pageStr}`;
      }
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
      const heartsText = `${(link.hp / 4).toFixed(link.hp % 4 === 0 ? 0 : 1)} / ${link.maxHp / 4}${link.bonusHp ? ` (+${(link.bonusHp / 4).toFixed(0)})` : ""} Hearts`;
      this.els.menuResources.innerHTML = `
        <span class="resource-pill">❤️ ${heartsText}</span>
        <span class="resource-pill">⚡ ${Math.floor(link.stamina)}/${link.maxStamina} Stamina</span>
        <span class="resource-pill">🔮 ${Math.floor(link.energy)} Battery</span>
        <span class="resource-pill">✨ ${link.lightBlessings || 0} Blessings</span>
        <span class="resource-pill">🛡️ Tunic Lv ${link.armorLevel || 0}</span>
        <span class="resource-pill">🏹 ${link.arrows ?? 0} Arrows</span>
        <span class="resource-pill">🔺 Traces ${(this.game.collectedTraces && this.game.collectedTraces.size) || 0}/4</span>
        <span class="resource-pill">🏛️ Temples ${(this.game.completedDungeons && this.game.completedDungeons.size) || 0}/4</span>
        <span class="resource-pill">💎 ${this.game.rupees} Rupees</span>
      `;

      // Gear & Armory (Equippable Weapons, Bows, Shields + Ancient Relics)
      this.els.gearGrid.innerHTML = "";
      const hasPowers = this.game.hasSwordPowers();
      const weaponSlots = ["master_sword", "travelers_sword", "boko_club", "soldiers_broadsword", "spiked_moblin_club", "feathered_edge", "zonai_saber", "boulder_breaker", "royal_broadsword", "scimitar_of_seven", "lynel_crusher", "old_wooden_bow", "boko_bow", "construct_bow", "swallow_bow", "royal_bow", "great_eagle_bow", "savage_lynel_bow", "hylian_shield", "travelers_shield", "zonai_wing_shield", "royal_shield"];
      weaponSlots.forEach((wid) => {
        const owned = wid === "master_sword" || wid === "hylian_shield" || wid === "old_wooden_bow" || (this.game.inventory && this.game.inventory[wid] > 0);
        if (!owned) return;
        const itemId = wid === "master_sword" && link.swordBroken ? "broken_master_sword" : wid;
        const item = window.ZeldaData.ITEMS[itemId];
        if (!item) return;
        const isEquipped =
          (item.slot === "melee" && (link.equippedMelee || "master_sword") === wid) ||
          (item.slot === "bow" && (link.equippedBow || "old_wooden_bow") === wid) ||
          (item.slot === "shield" && (link.equippedShield || "hylian_shield") === wid);
        const card = this.createInvCard(item, isEquipped ? "Equipped" : "Equip");
        if (isEquipped) card.style.borderColor = "#4ff2c4";
        card.addEventListener("click", () => {
          this.selectedItemId = item.id;
          this.game.equipWeapon(wid);
          this.renderPauseMenu();
        });
        this.els.gearGrid.appendChild(card);
      });

      const relicIds = ["hero_bow"];
      if (hasPowers) {
        relicIds.push("summon_sigil", "terra_crest");
      } else if (this.selectedItemId === "summon_sigil" || this.selectedItemId === "terra_crest") {
        this.selectedItemId = "broken_master_sword";
      }
      if (this.game.hasZonaiPowers && this.game.hasZonaiPowers()) {
        relicIds.push("ultrahand_crest", "recall_watch");
      }
      if (link.wingsUnlocked) relicIds.push("divine_wings");
      if (this.game.flags.skyAwakened) relicIds.push("ghostly_hand_seal");
      if (this.game.inventory && this.game.inventory.sky_sigil) relicIds.push("sky_sigil");
      if (this.game.collectedTraces) {
        ["god_trace_farore", "god_trace_din", "god_trace_nayru", "god_trace_rauru"].forEach((tid) => {
          if (this.game.collectedTraces.has(tid)) relicIds.push(tid);
        });
      }

      relicIds.forEach((id) => {
        const item = window.ZeldaData.ITEMS[id];
        if (!item) return;
        const card = this.createInvCard(item, "Relic");
        card.addEventListener("click", () => {
          this.selectedItemId = id;
          this.renderPauseMenu();
        });
        this.els.gearGrid.appendChild(card);
      });

      // Inventory Tab: Consumable Meals vs Raw Ingredients
      this.els.consumableGrid.innerHTML = "";
      Object.entries(this.game.inventory).forEach(([id, qty]) => {
        if (qty <= 0) return;
        const item = window.ZeldaData.ITEMS[id];
        if (!item || item.category === "weapon") return;
        const card = this.createInvCard(item, `x${qty}`);
        card.addEventListener("click", () => {
          this.selectedItemId = id;
          if (item.category === "ingredient" && item.id !== "hearty_apple") {
            this.game.showToast(`${item.name}: Cook in a 🍲 Cauldron or click Open Cooking Pot!`);
          } else {
            this.game.useConsumable(id);
          }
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
      if (!hasPowers) {
        const sealedS = document.createElement("p");
        sealedS.className = "muted";
        sealedS.style.color = "#ff708c";
        sealedS.textContent = "Sealed — Lost with the Master Sword. Reforge all 3 Shards across Hyrule to restore Summon.";
        this.els.summonDetailList.appendChild(sealedS);
      }
      window.ZeldaData.SUMMONS.forEach((s) => {
        const active = hasPowers && this.game.abilities.selectedSummon === s.id;
        const el = document.createElement("div");
        el.className = `power-card${active ? " active" : ""}`;
        if (!hasPowers) el.style.opacity = "0.45";
        el.innerHTML = `
          <div>
            <div style="font-weight:700">${s.icon} ${s.name} <span class="muted">[Key ${s.key}] · ${s.cost} Energy</span></div>
            <div class="muted">${s.desc}</div>
          </div>
          <span style="color:${hasPowers ? "var(--teal)" : "#ff708c"};font-size:12px">${hasPowers ? (active ? "Equipped" : "Select") : "Sealed"}</span>
        `;
        el.addEventListener("click", () => {
          if (!this.game.hasSwordPowers()) {
            this.game.showToast("Summon is sealed until the Master Sword is reforged!");
            return;
          }
          this.game.abilities.selectedSummon = s.id;
          this.renderHotbar();
          this.renderPauseMenu();
        });
        this.els.summonDetailList.appendChild(el);
      });

      this.els.terraDetailList.innerHTML = "";
      if (!hasPowers) {
        const sealedT = document.createElement("p");
        sealedT.className = "muted";
        sealedT.style.color = "#ff708c";
        sealedT.textContent = "Sealed — Lost with the Master Sword. Reforge all 3 Shards across Hyrule to restore Terraform.";
        this.els.terraDetailList.appendChild(sealedT);
      }
      window.ZeldaData.TERRA_MODES.forEach((t) => {
        const active = hasPowers && this.game.abilities.selectedTerra === t.id;
        const el = document.createElement("div");
        el.className = `power-card${active ? " active" : ""}`;
        if (!hasPowers) el.style.opacity = "0.45";
        el.innerHTML = `
          <div>
            <div style="font-weight:700">${t.icon} ${t.name} <span class="muted">· ${t.cost} Energy</span></div>
            <div class="muted">${t.desc}</div>
          </div>
          <span style="color:${hasPowers ? "var(--gold)" : "#ff708c"};font-size:12px">${hasPowers ? (active ? "Equipped" : "Select") : "Sealed"}</span>
        `;
        el.addEventListener("click", () => {
          if (!this.game.hasSwordPowers()) {
            this.game.showToast("Terraform is sealed until the Master Sword is reforged!");
            return;
          }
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
      } else if (this.currentTab === "saves") {
        this.renderCloudUI();
      } else if (this.currentTab === "online") {
        this.renderOnlineTab();
      }
      this.syncSettingsUI();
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
            ? `Hyrule Open World (${map.width}×${map.height})`
            : map.region === "depth_finale"
            ? "The Depths · Final Sanctum"
            : map.region === "sky_islands"
            ? "Great Sky Islands"
            : map.region === "shrine_trial"
            ? "Zonai Shrine of Light Trial"
            : String(map.region).startsWith("dungeon_")
            ? ((map.meta && map.meta.title) || (map.interiorMeta && map.interiorMeta.title) || "Elemental Temple")
            : String(map.region).startsWith("cave_")
            ? ((map.meta && map.meta.title) || (map.interiorMeta && map.interiorMeta.title) || "Subterranean Cavern")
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
        } else if (p.type === "god_trace" && !p.collected) {
          ctx.fillStyle = p.color || "#ffe066";
          ctx.beginPath();
          ctx.arc((p.x / TILE_SIZE) * cw, (p.y / TILE_SIZE) * ch, 5.2, 0, Math.PI * 2);
          ctx.fill();
        } else if (p.type === "geoglyph" && !p.collected) {
          ctx.strokeStyle = "#f4d57a";
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.arc((p.x / TILE_SIZE) * cw, (p.y / TILE_SIZE) * ch, 4.5, 0, Math.PI * 2);
          ctx.stroke();
        } else if (p.type === "depths_portal") {
          ctx.fillStyle = "#ff3b5c";
          ctx.beginPath();
          ctx.arc((p.x / TILE_SIZE) * cw, (p.y / TILE_SIZE) * ch, 4.5, 0, Math.PI * 2);
          ctx.fill();
        } else if (p.type === "dungeon_entrance") {
          const dx = (p.x / TILE_SIZE) * cw;
          const dy = (p.y / TILE_SIZE) * ch;
          const done = this.game.completedDungeons && this.game.completedDungeons.has(p.dungeonKey);
          ctx.fillStyle = done ? "#4ff2c4" : "#ff9e44";
          ctx.fillRect(dx - 4.5, dy - 4.5, 9, 9);
          ctx.strokeStyle = "#ffe066";
          ctx.lineWidth = 1.2;
          ctx.strokeRect(dx - 4.5, dy - 4.5, 9, 9);
        } else if (p.type === "cave_entrance") {
          const cxp = (p.x / TILE_SIZE) * cw;
          const cyp = (p.y / TILE_SIZE) * ch;
          const cleared = this.game.completedCaves && this.game.completedCaves.has(p.caveKey);
          ctx.fillStyle = cleared ? "#4ff2c4" : (p.color || "#68d8ff");
          ctx.beginPath();
          ctx.arc(cxp, cyp, 4.2, 0, Math.PI * 2);
          ctx.fill();
        } else if (p.type === "pyramid") {
          const pxp = (p.x / TILE_SIZE) * cw;
          const pyp = (p.y / TILE_SIZE) * ch;
          ctx.fillStyle = "#f8e05a";
          ctx.beginPath();
          ctx.moveTo(pxp, pyp - 5);
          ctx.lineTo(pxp + 5, pyp + 4);
          ctx.lineTo(pxp - 5, pyp + 4);
          ctx.closePath();
          ctx.fill();
        } else if (p.type === "cooking_pot") {
          ctx.fillStyle = "#ffb44d";
          ctx.beginPath();
          ctx.arc((p.x / TILE_SIZE) * cw, (p.y / TILE_SIZE) * ch, 2.8, 0, Math.PI * 2);
          ctx.fill();
        } else if (p.type === "dungeon_switch") {
          ctx.fillStyle = p.activated ? "#56f275" : "#49d2ff";
          ctx.beginPath();
          ctx.arc((p.x / TILE_SIZE) * cw, (p.y / TILE_SIZE) * ch, 4.5, 0, Math.PI * 2);
          ctx.fill();
        } else if (p.type === "blessing_altar") {
          ctx.fillStyle = p.claimed ? "#8899aa" : "#ffe066";
          ctx.beginPath();
          ctx.arc((p.x / TILE_SIZE) * cw, (p.y / TILE_SIZE) * ch, 5.2, 0, Math.PI * 2);
          ctx.fill();
        } else if (p.type === "dungeon_exit_portal") {
          ctx.fillStyle = "#4ff2c4";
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
      // Custom Compass Pin on Map
      if (this.game.customPin && this.game.customPin.region === map.region) {
        ctx.font = "14px Segoe UI Emoji";
        ctx.textAlign = "center";
        ctx.fillText("⭐", (this.game.customPin.x / TILE_SIZE) * cw, (this.game.customPin.y / TILE_SIZE) * ch + 5);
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
            if (!this.game.flags.hyruleEntered && !(this.game.getSkyGateStatus && this.game.getSkyGateStatus().unlocked)) {
              this.showToast("Sky Seal Locked! Conquer 2 Sky Island Shrines before diving to Hyrule!");
              return;
            }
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

          if (!this.game.link.swordBroken && this.game.link.swordShards >= 3 && this.game.map.region !== "depth_finale") {
            const chasmBtn = document.createElement("button");
            chasmBtn.type = "button";
            chasmBtn.className = "zelda-btn small danger";
            chasmBtn.textContent = "🕳️ Depths Finale";
            chasmBtn.addEventListener("click", () => {
              this.game.diveToDepthsFinale();
              this.game.togglePause(false);
            });
            this.els.fastTravelBar.appendChild(chasmBtn);
          }
        }
      }
    }

    async handlePwaInstall() {
      if (!window.ZeldaCloud) return;
      const res = await window.ZeldaCloud.promptPWAInstall();
      if (res.ok) {
        this.showToast("Trails of Gods installed as a Standalone App!");
      } else {
        this.showToast(res.reason || "Check browser address bar '+' or Menu -> Install App.");
      }
    }

    syncSettingsUI() {
      const st = (window.ZeldaCloud && window.ZeldaCloud.settings) || {};
      if (this.els.volumeSlider && st.volume !== undefined) {
        this.els.volumeSlider.value = st.volume;
        this.els.volumeValue.textContent = `${st.volume}%`;
      }
      if (this.els.muteToggle && st.muted !== undefined) this.els.muteToggle.checked = Boolean(st.muted);
      if (this.els.gridToggle && st.showTerraGrid !== undefined) this.els.gridToggle.checked = Boolean(st.showTerraGrid);
      if (this.els.mode3dToggle) this.els.mode3dToggle.checked = Boolean(this.game.use3D);
      if (this.els.fpViewToggle) this.els.fpViewToggle.checked = this.game.camera ? this.game.camera.mode === "first" : true;
      if (this.els.autosyncToggle) this.els.autosyncToggle.checked = st.autoCloudSync !== false;
      if (this.els.highdetailToggle) this.els.highdetailToggle.checked = st.highDetail !== false;
      if (this.els.minimapToggle) this.els.minimapToggle.checked = st.showMinimap !== false;
      if (this.els.compassToggle) this.els.compassToggle.checked = st.showCompass !== false;
      if (this.els.dmgToggle) this.els.dmgToggle.checked = st.showDamageNumbers !== false;
      const isFs = Boolean(document.fullscreenElement);
      if (this.els.fullscreenToggle) this.els.fullscreenToggle.checked = isFs;
      if (this.els.btnTitleFullscreen) {
        this.els.btnTitleFullscreen.textContent = isFs ? "⛶ Exit Fullscreen" : "⛶ Fullscreen";
      }
    }

    renderCloudUI() {
      const c = window.ZeldaCloud;
      if (!c) return;
      const p = c.profile;
      const badgeClass = p.provider === "google" ? "sync-badge google" : c.syncState === "offline" ? "sync-badge offline" : "sync-badge";
      const icon = p.avatarIcon || (p.provider === "google" ? "🔵" : p.provider === "cloud" ? "☁️" : "📱");
      const statusTxt =
        p.provider === "device"
          ? "Device"
          : c.syncState === "synced"
          ? "Cloud Synced"
          : c.syncState === "syncing"
          ? "Syncing..."
          : c.syncState === "offline"
          ? "Offline Queued"
          : "Cloud";

      if (this.els.titleAccountPill) {
        this.els.titleAccountPill.className = badgeClass;
        this.els.titleAccountPill.textContent = `${icon} ${p.displayName} (@${p.username || "hero"} · ${statusTxt})`;
      }
      if (this.els.savesAccountName) {
        this.els.savesAccountName.textContent = `${icon} ${p.displayName} (@${p.username || "hero"})`;
      }
      if (this.els.savesAccountMeta) {
        const titleStr = p.heroTitle ? `${p.heroTitle} · ` : "";
        this.els.savesAccountMeta.textContent =
          p.provider === "google"
            ? `${titleStr}Google Account · ${p.email}${p.oauthVerified ? " (Verified OAuth)" : ""}`
            : p.provider === "cloud"
            ? `${titleStr}Device + Cloud Sync · ID: ${p.accountId}`
            : `${titleStr}Device Only · Local ID: ${p.accountId}`;
      }
      if (this.els.savesSyncBadge) {
        this.els.savesSyncBadge.className = badgeClass;
        this.els.savesSyncBadge.textContent = statusTxt;
      }
      if (this.els.btnInstallPwa) {
        this.els.btnInstallPwa.classList.toggle("hidden", !c.deferredInstallPrompt);
      }
      if (this.els.pwaStatusText) {
        const modeTxt = c.isUpdating
          ? "Updating App Automatically to Latest Version..."
          : c.isStandalonePWA()
          ? "Installed Standalone PWA · Live Auto-Update Active"
          : c.swReady
          ? "PWA Service Worker + Live Auto-Update Active"
          : c.autoUpdateActive
          ? "Live Auto-Update Active (Checks Every 45s & On Focus)"
          : "PWA Offline & Auto-Update Available over http(s)://";
        this.els.pwaStatusText.textContent = modeTxt;
      }
      this.renderSaveSlots();
    }

    renderSaveSlots() {
      const c = window.ZeldaCloud;
      const container = this.els.saveSlotsList;
      if (!c || !container) return;
      const slots = c.getAllLocalSlots();
      container.innerHTML = "";
      slots.forEach((slot) => {
        const card = document.createElement("div");
        card.className = `save-slot-card${slot.exists ? " active" : ""}`;
        const timeStr = slot.updatedAt ? new Date(slot.updatedAt).toLocaleString() : "Empty Slot";
        const srcBadge = !slot.exists ? "Empty" : slot.synced ? "📱+☁️ Synced" : "📱 Device";
        const sum = slot.summary;
        const metaLine = sum
          ? `${sum.regionLabel} · ❤️ ${sum.hearts} · 🗡️ ${sum.shards}/3 · 🔺 ${sum.traces}/4 · 💎 ${sum.rupees}`
          : slot.desc;

        card.innerHTML = `
          <div class="save-slot-head">
            <span class="save-slot-title">${slot.label}</span>
            <span class="sync-badge ${slot.synced ? "" : "offline"}">${srcBadge}</span>
          </div>
          <div class="save-slot-meta">${metaLine}<br/><span class="muted">${timeStr}</span></div>
          <div class="save-slot-actions"></div>
        `;
        const row = card.querySelector(".save-slot-actions");

        const saveBtn = document.createElement("button");
        saveBtn.type = "button";
        saveBtn.className = "zelda-btn small primary";
        saveBtn.textContent = slot.exists ? "Overwrite Save" : "Save Here";
        saveBtn.disabled = !this.game.started;
        saveBtn.addEventListener("click", () => {
          this.game.saveGame(slot.id);
          this.renderSaveSlots();
        });
        row.appendChild(saveBtn);

        const loadBtn = document.createElement("button");
        loadBtn.type = "button";
        loadBtn.className = "zelda-btn small";
        loadBtn.textContent = "Load";
        loadBtn.disabled = !slot.exists && !c.isCloudLinked();
        loadBtn.addEventListener("click", async () => {
          const ok = await this.game.loadGameAsync(!this.game.started, slot.id);
          if (ok) this.game.togglePause(false);
        });
        row.appendChild(loadBtn);

        if (slot.exists) {
          const delBtn = document.createElement("button");
          delBtn.type = "button";
          delBtn.className = "zelda-btn small danger";
          delBtn.textContent = "Delete";
          delBtn.addEventListener("click", async () => {
            await c.deleteSlot(slot.id);
            this.renderSaveSlots();
            this.refreshContinueButton();
            this.showToast(`Deleted ${slot.label}`);
          });
          row.appendChild(delBtn);
        }

        container.appendChild(card);
      });
    }

    openAccountModal(forceProvider = null) {
      if (!this.els.accountModal || !window.ZeldaCloud) return;
      this.game.releasePointerLock();
      const c = window.ZeldaCloud;
      this.selectedAvatar = c.profile.avatarIcon || "🗡️";
      this.selectedTunicColor = c.profile.tunicColor || "#238be0";
      this.els.accountNameInput.value = c.profile.displayName || "";
      if (this.els.accountUsernameInput) this.els.accountUsernameInput.value = c.profile.username || "";
      if (this.els.accountTitleInput) this.els.accountTitleInput.value = c.profile.heroTitle || "Champion of Hyrule";
      this.els.accountEmailInput.value = c.profile.email || "";
      this.els.cloudApiUrlInput.value = c.config.apiBase || "";
      this.els.googleClientIdInput.value = c.config.googleClientId || "";
      this.renderProfilePickers();
      this.els.accountModal.classList.remove("hidden");
      this.selectProvider(forceProvider || c.profile.provider || "device");
      c.checkCloudHealth().then((ok) => {
        if (this.els.cloudHealthLabel) {
          this.els.cloudHealthLabel.textContent = ok ? "Connected · Cloud API Online" : "Offline / API Unreachable";
          this.els.cloudHealthLabel.style.color = ok ? "#4ff2c4" : "#ff9b58";
        }
      });
    }

    renderProfilePickers() {
      const avatars = (window.ZeldaData && window.ZeldaData.HERO_AVATARS) || ["🗡️", "🛡️", "🧝", "🦅", "🔥"];
      const tunics = (window.ZeldaData && window.ZeldaData.TUNIC_COLORS) || [{ hex: "#238be0", name: "Blue" }];
      if (this.els.avatarPicker) {
        this.els.avatarPicker.innerHTML = "";
        avatars.forEach((av) => {
          const b = document.createElement("button");
          b.type = "button";
          b.className = `avatar-btn${this.selectedAvatar === av ? " active" : ""}`;
          b.textContent = av;
          b.addEventListener("click", () => {
            this.selectedAvatar = av;
            this.renderProfilePickers();
          });
          this.els.avatarPicker.appendChild(b);
        });
      }
      if (this.els.tunicPicker) {
        this.els.tunicPicker.innerHTML = "";
        tunics.forEach((tc) => {
          const b = document.createElement("button");
          b.type = "button";
          b.title = tc.name;
          b.className = `color-dot-btn${this.selectedTunicColor === tc.hex ? " active" : ""}`;
          b.style.background = tc.hex;
          b.addEventListener("click", () => {
            this.selectedTunicColor = tc.hex;
            this.renderProfilePickers();
          });
          this.els.tunicPicker.appendChild(b);
        });
      }
    }

    closeAccountModal() {
      if (this.els.accountModal) this.els.accountModal.classList.add("hidden");
    }

    openCookingModal() {
      if (!this.els.cookingModal) return;
      this.game.releasePointerLock();
      this.cookPotItems = [];
      this.renderCookingModal();
      this.els.cookingModal.classList.remove("hidden");
    }

    closeCookingModal() {
      if (this.els.cookingModal) this.els.cookingModal.classList.add("hidden");
    }

    openZonaiModal(fromDispenser = false) {
      if (!this.els.zonaiModal) return;
      if (!this.game.hasZonaiPowers || !this.game.hasZonaiPowers()) {
        this.showToast("Unlock Rauru's Hand on the Great Sky Islands first!");
        return;
      }
      this.game.releasePointerLock();
      this.renderZonaiModal(fromDispenser);
      this.els.zonaiModal.classList.remove("hidden");
    }

    closeZonaiModal() {
      if (this.els.zonaiModal) this.els.zonaiModal.classList.add("hidden");
    }

    renderZonaiModal(fromDispenser = false) {
      if (!this.els.zonaiBlueprintsGrid || !this.els.zonaiPartsGrid) return;
      const rauruDiscount = this.game.activeVows && this.game.activeVows.has("rauru");
      this.els.zonaiBlueprintsGrid.innerHTML = "";
      (window.ZeldaData.ZONAI_BLUEPRINTS || []).forEach((bp) => {
        const cost = rauruDiscount ? Math.max(4, Math.round(bp.cost * 0.8)) : bp.cost;
        const card = document.createElement("button");
        card.type = "button";
        card.className = "inv-card zonai-card";
        card.innerHTML = `
          <div class="inv-icon">${bp.icon}</div>
          <div class="inv-name">${bp.name}</div>
          <div class="inv-qty">⚡ ${cost} Energy</div>
        `;
        card.title = bp.desc;
        card.addEventListener("click", () => {
          if (this.game.zonai && this.game.zonai.spawnBlueprintVehicle(bp.id)) {
            this.closeZonaiModal();
            this.updateHUD();
          }
        });
        this.els.zonaiBlueprintsGrid.appendChild(card);
      });

      this.els.zonaiPartsGrid.innerHTML = "";
      (window.ZeldaData.ZONAI_PARTS || []).forEach((pt) => {
        const baseCost = fromDispenser ? Math.max(2, Math.floor(pt.cost * 0.6)) : pt.cost;
        const cost = rauruDiscount ? Math.max(2, Math.round(baseCost * 0.8)) : baseCost;
        const card = document.createElement("button");
        card.type = "button";
        card.className = "inv-card zonai-card";
        card.innerHTML = `
          <div class="inv-icon">${pt.icon}</div>
          <div class="inv-name">${pt.name}</div>
          <div class="inv-qty">⚡ ${cost} Energy</div>
        `;
        card.title = pt.desc;
        card.addEventListener("click", () => {
          if (this.game.zonai && this.game.zonai.dropCapsulePart(pt.id, fromDispenser ? 0.6 : 1.0)) {
            this.closeZonaiModal();
            this.updateHUD();
          }
        });
        this.els.zonaiPartsGrid.appendChild(card);
      });
    }

    renderCookingModal() {
      if (!this.els.cookSlots || !this.els.cookIngredientsGrid) return;
      this.els.cookSlots.innerHTML = "";
      for (let i = 0; i < 5; i++) {
        const slot = document.createElement("button");
        slot.type = "button";
        const itemId = this.cookPotItems[i];
        const def = itemId ? window.ZeldaData.ITEMS[itemId] : null;
        slot.className = `cook-slot${def ? " filled" : ""}`;
        slot.textContent = def ? def.icon : "+";
        slot.title = def ? `${def.name} (Click to remove)` : "Empty Pot Slot";
        if (def) {
          slot.addEventListener("click", () => {
            this.cookPotItems.splice(i, 1);
            this.renderCookingModal();
          });
        }
        this.els.cookSlots.appendChild(slot);
      }

      if (this.els.cookPreview) {
        const meal = window.ZeldaData.cookIngredients(this.cookPotItems);
        this.els.cookPreview.innerHTML = meal
          ? `<strong style="color:#f4d57a">${meal.icon} ${meal.name}</strong><div class="muted">${meal.desc}</div>`
          : "Pick ingredients below to simmer a restorative Tears of the Kingdom dish!";
      }

      this.els.cookIngredientsGrid.innerHTML = "";
      const usedCounts = {};
      this.cookPotItems.forEach((id) => { usedCounts[id] = (usedCounts[id] || 0) + 1; });

      Object.entries(this.game.inventory).forEach(([id, qty]) => {
        const item = window.ZeldaData.ITEMS[id];
        if (!item || (item.category !== "ingredient" && item.id !== "hearty_apple")) return;
        const avail = qty - (usedCounts[id] || 0);
        if (avail <= 0) return;
        const card = this.createInvCard(item, `x${avail}`);
        card.addEventListener("click", () => {
          if (this.cookPotItems.length >= 5) {
            this.showToast("Cooking Cauldron holds at most 5 ingredients!");
            return;
          }
          this.cookPotItems.push(id);
          this.renderCookingModal();
        });
        this.els.cookIngredientsGrid.appendChild(card);
      });
      if (this.els.cookIngredientsGrid.children.length === 0) {
        this.els.cookIngredientsGrid.innerHTML = `<p class="muted">Break village pots, defeat monsters, or visit shops for Shrooms, Apples, Carrots &amp; Honey!</p>`;
      }
    }

    renderOnlineTab() {
      const mp = window.ZeldaMultiplayer;
      if (!mp) return;
      const inRoom = mp.mode !== "offline" && mp.roomCode;

      if (this.els.mpStatusTitle) {
        this.els.mpStatusTitle.textContent = inRoom
          ? `${mp.isHost ? "👑 Hosting" : "🌐 Joined"}: ${mp.roomName} [Code: ${mp.roomCode}]`
          : "Offline Solo";
      }
      if (this.els.mpStatusMeta) {
        const cnt = mp.peers.size + 1;
        this.els.mpStatusMeta.textContent = inRoom
          ? `${cnt} Hero(es) Connected · Shared Boss & Temple Progress Active`
          : "Host your own Hyrule Server or enter a friend's Room Code to beat Ganondorf together!";
      }
      if (this.els.btnMpCopyLink) this.els.btnMpCopyLink.classList.toggle("hidden", !inRoom);
      if (this.els.btnMpLeave) this.els.btnMpLeave.classList.toggle("hidden", !inRoom);

      if (this.els.mpRoomsList) {
        this.els.mpRoomsList.innerHTML = "";
        if (!mp.publicRooms || mp.publicRooms.length === 0) {
          this.els.mpRoomsList.innerHTML = `<p class="muted">No active public servers right now. Click Host Co-op Server above or enter a code!</p>`;
        } else {
          mp.publicRooms.forEach((rm) => {
            const card = document.createElement("div");
            card.className = "coop-card online";
            card.innerHTML = `
              <div class="coop-row">
                <div>
                  <strong>${rm.hostAvatar || "👑"} ${rm.name}</strong>
                  <div class="muted">Host: ${rm.hostName} · Code: <b>${rm.code}</b> · ${rm.playerCount}/${rm.maxPlayers} · ${rm.region}</div>
                </div>
                <button class="zelda-btn small primary" type="button">${rm.code === mp.roomCode ? "Joined" : "Join"}</button>
              </div>
            `;
            const btn = card.querySelector("button");
            btn.disabled = rm.code === mp.roomCode;
            btn.addEventListener("click", async () => {
              if (this.els.mpJoinCode) this.els.mpJoinCode.value = rm.code;
              if (this.els.btnMpJoin) this.els.btnMpJoin.click();
            });
            this.els.mpRoomsList.appendChild(card);
          });
        }
      }

      if (this.els.mpFriendRequests) {
        this.els.mpFriendRequests.innerHTML = "";
        (mp.incomingRequests || []).forEach((req) => {
          const row = document.createElement("div");
          row.className = "coop-card";
          row.innerHTML = `
            <div class="coop-row">
              <span>${req.avatarIcon || "🗡️"} <strong>${req.displayName}</strong> <span class="muted">(@${req.username}) wants to be friends</span></span>
              <div style="display:flex;gap:5px;">
                <button class="zelda-btn small primary" data-act="yes" type="button">Accept</button>
                <button class="zelda-btn small danger" data-act="no" type="button">Decline</button>
              </div>
            </div>
          `;
          row.querySelector('[data-act="yes"]').addEventListener("click", () => mp.respondFriendRequest(req.accountId, true));
          row.querySelector('[data-act="no"]').addEventListener("click", () => mp.respondFriendRequest(req.accountId, false));
          this.els.mpFriendRequests.appendChild(row);
        });
      }

      if (this.els.mpFriendsList) {
        this.els.mpFriendsList.innerHTML = "";
        if ((!mp.friends || mp.friends.length === 0) && (!mp.outgoingRequests || mp.outgoingRequests.length === 0)) {
          this.els.mpFriendsList.innerHTML = `<p class="muted">No friends added yet. Search by @username above!</p>`;
        } else {
          (mp.friends || []).forEach((fr) => {
            const card = document.createElement("div");
            card.className = `coop-card${fr.online ? " online" : ""}`;
            const statusStr = fr.roomCode ? `🟢 In Server [${fr.roomCode}]` : fr.online ? "🟢 Online" : "⚫ Offline";
            card.innerHTML = `
              <div class="coop-row">
                <div>
                  <strong>${fr.avatarIcon || "🗡️"} ${fr.displayName}</strong> <span class="muted">@${fr.username}</span>
                  <div class="muted">${fr.heroTitle || "Hero"} · ${statusStr}</div>
                </div>
                <div style="display:flex;gap:5px;">
                  ${fr.roomCode ? `<button class="zelda-btn small primary" data-act="join" type="button">Join</button>` : ""}
                  <button class="zelda-btn small danger" data-act="rm" type="button">✕</button>
                </div>
              </div>
            `;
            const jBtn = card.querySelector('[data-act="join"]');
            if (jBtn) {
              jBtn.addEventListener("click", () => {
                if (this.els.mpJoinCode) this.els.mpJoinCode.value = fr.roomCode;
                if (this.els.btnMpJoin) this.els.btnMpJoin.click();
              });
            }
            card.querySelector('[data-act="rm"]').addEventListener("click", () => mp.removeFriend(fr.accountId));
            this.els.mpFriendsList.appendChild(card);
          });
          (mp.outgoingRequests || []).forEach((og) => {
            const d = document.createElement("div");
            d.className = "muted";
            d.textContent = `⏳ Pending Friend Request: ${og.displayName} (@${og.username})`;
            this.els.mpFriendsList.appendChild(d);
          });
        }
      }

      if (this.els.mpChatFeed) {
        const msgs = mp.chatLog || [];
        if (msgs.length > 0) {
          this.els.mpChatFeed.innerHTML = msgs
            .map((m) => `<div><strong>${m.avatar || "🗡️"} ${m.name}:</strong> ${String(m.text).replace(/[<>&]/g, "")}</div>`)
            .join("");
          this.els.mpChatFeed.scrollTop = this.els.mpChatFeed.scrollHeight;
        }
      }
    }

    selectProvider(provider) {
      this.selectedProvider = provider;
      document.querySelectorAll(".provider-btn").forEach((b) => {
        b.classList.toggle("active", b.dataset.provider === provider);
      });
      const isDev = provider === "device";
      const isGoog = provider === "google";
      this.els.accountEmailRow.classList.toggle("hidden", isDev);
      this.els.googleOauthBox.classList.toggle("hidden", !isGoog);
      this.els.accountEmailLabel.textContent = isGoog ? "Google Email Address" : "Cloud Hero Email / Handle";
      this.els.accountEmailInput.placeholder = isGoog ? "you@gmail.com" : "hero@trails.local";
      this.els.providerExplain.textContent = isDev
        ? "Device Only: saves stay locally in your browser & PWA storage on this device."
        : isGoog
        ? "Google Account: links your save slots to your Google profile and syncs across Cloud Storage when online."
        : "Device + Cloud: saves offline on your device and syncs all slots with the Cloud Save Server whenever connected.";
      if (isGoog) this.renderGoogleSignInButton();
    }

    renderGoogleSignInButton() {
      const box = this.els.googleGsiBtn;
      if (!box || !window.ZeldaCloud) return;
      box.innerHTML = "";
      const cid = (this.els.googleClientIdInput.value || window.ZeldaCloud.config.googleClientId || "").trim();
      if (!cid) return;

      const initGsi = () => {
        if (!window.google || !window.google.accounts || !window.google.accounts.id) return;
        window.google.accounts.id.initialize({
          client_id: cid,
          callback: async (resp) => {
            if (!resp || !resp.credential) return;
            const res = await window.ZeldaCloud.linkAccount({
              provider: "google",
              googleCredential: resp.credential,
              migrateDeviceSaves: Boolean(this.els.accountMigrateChk.checked)
            });
            if (res.ok) {
              this.closeAccountModal();
              this.showToast(`Signed in with Google: ${res.profile.email}`);
            }
          }
        });
        window.google.accounts.id.renderButton(box, { theme: "filled_black", size: "large", width: 280 });
      };

      if (window.google && window.google.accounts) {
        initGsi();
      } else if (!document.getElementById("gsi-client-script")) {
        const sc = document.createElement("script");
        sc.id = "gsi-client-script";
        sc.src = "https://accounts.google.com/gsi/client";
        sc.async = true;
        sc.defer = true;
        sc.onload = initGsi;
        document.head.appendChild(sc);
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
