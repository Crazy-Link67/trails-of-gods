(function () {
  "use strict";

  const { TILE, TILE_SIZE } = window.ZeldaMap;

  class ZonaiSystem {
    constructor(game) {
      this.game = game;
      this.parts = [];
      this.vehicles = [];
      this.ultrahand = {
        active: false,
        heldKind: null, // "part" | "vehicle"
        heldId: null,
        dist: 82,
        rotOffset: 0,
        snapTarget: null
      };
      this.recallWaveTimer = 0;
      this.histTick = 0;
      this.spawnedForRegion = null;
    }

    reset() {
      this.parts = [];
      this.vehicles = [];
      this.ultrahand = { active: false, heldKind: null, heldId: null, dist: 82, rotOffset: 0, snapTarget: null };
      this.recallWaveTimer = 0;
      this.histTick = 0;
      this.spawnedForRegion = null;
    }

    ensureRegionInitialDevices() {
      const game = this.game;
      if (!game.map) return;
      const reg = game.map.region;
      if (this.spawnedForRegion === reg) return;
      this.spawnedForRegion = reg;

      // Seed loose ready-to-assemble Zonai Tech parts on Sky Islands & Lookout Landing!
      if (reg === "sky_islands") {
        const starters = [
          { kind: "wing", tx: 23.2, ty: 22.0 },
          { kind: "fan", tx: 24.4, ty: 21.4 },
          { kind: "fan", tx: 24.4, ty: 22.6 },
          { kind: "stick", tx: 22.4, ty: 22.6 },
          { kind: "wheel", tx: 18.2, ty: 22.2 },
          { kind: "sled", tx: 17.5, ty: 21.2 }
        ];
        starters.forEach((s, i) => {
          this.spawnLoosePart(s.kind, s.tx * TILE_SIZE, s.ty * TILE_SIZE, 0, `sky_z_${i}`);
        });
      } else if (reg === "hyrule" && this.parts.length === 0 && this.vehicles.length === 0) {
        const LM = (window.ZeldaWorld && window.ZeldaWorld.LANDMARKS && window.ZeldaWorld.LANDMARKS.lookout) || { tx: 180, ty: 180 };
        const starters = [
          { kind: "sled", tx: LM.tx + 3.8, ty: LM.ty + 2.4 },
          { kind: "stick", tx: LM.tx + 5.0, ty: LM.ty + 2.4 },
          { kind: "fan", tx: LM.tx + 4.4, ty: LM.ty + 3.6 },
          { kind: "wheel", tx: LM.tx + 5.8, ty: LM.ty + 3.6 },
          { kind: "flame", tx: LM.tx + 3.2, ty: LM.ty + 3.6 }
        ];
        starters.forEach((s, i) => {
          this.spawnLoosePart(s.kind, s.tx * TILE_SIZE, s.ty * TILE_SIZE, 0, `hy_z_${i}`);
        });
      }
    }

    getPartDef(kind) {
      return (window.ZeldaData.ZONAI_PARTS || []).find((p) => p.id === kind) || { id: kind, name: kind, icon: "⚙️", cost: 6 };
    }

    spawnLoosePart(kind, x, y, angle = 0, fixedId = null) {
      if (fixedId && this.parts.some((p) => p.id === fixedId)) return null;
      if (this.parts.length >= 26) this.parts.shift();
      const pt = {
        id: fixedId || `zp_${Date.now()}_${Math.floor(Math.random() * 9999)}`,
        kind,
        x,
        y,
        flyZ: 0,
        angle,
        history: []
      };
      this.parts.push(pt);
      return pt;
    }

    spawnBlueprintVehicle(bpId) {
      const game = this.game;
      if (!game.hasZonaiPowers()) {
        game.showToast("Unlock Rauru's Hand on the Sky Islands first!");
        return false;
      }
      const bp = (window.ZeldaData.ZONAI_BLUEPRINTS || []).find((b) => b.id === bpId);
      if (!bp) return false;
      const cost = game.activeVows.has("rauru") ? Math.max(4, Math.round(bp.cost * 0.8)) : bp.cost;
      if (game.link.energy < cost) {
        game.spawnFloatingText(game.link.x, game.link.y - 26, `Need ${cost} Battery Energy!`, "#ff708c");
        return false;
      }
      if (this.vehicles.length >= 5) {
        this.vehicles.shift();
      }
      game.link.energy -= cost;
      const ang = game.link.facingAngle || 0;
      const dist = 62;
      let vx = game.link.x + Math.cos(ang) * dist;
      let vy = game.link.y + Math.sin(ang) * dist;
      const res = game.map.resolveCircleCollision(vx, vy, 16, true);
      vx = res.x;
      vy = res.y;

      const veh = this.createVehicleObj(bp.name, bp.parts.map((p) => ({ ...p })), vx, vy, ang, Math.max(0, game.link.flyZ || 0));
      this.vehicles.push(veh);
      game.builtZonaiVehicle = true;
      game.spawnBurst(vx, vy, "#52ff75", 22);
      game.spawnShockwave(vx, vy, 78, "#4ff2c4", 3);
      game.spawnFloatingText(vx, vy - 26, `Autobuilt ${bp.name}!`, "#6bff8b");
      try { window.ZeldaAudio.ultrahandFuse(); } catch (_) {}
      return veh;
    }

    dropCapsulePart(kind, costMult = 1.0) {
      const game = this.game;
      if (!game.hasZonaiPowers()) {
        game.showToast("Unlock Rauru's Hand on the Sky Islands first!");
        return false;
      }
      const def = this.getPartDef(kind);
      const baseCost = costMult < 1 ? Math.max(2, Math.floor(def.cost * costMult)) : def.cost;
      const cost = game.activeVows.has("rauru") ? Math.max(2, Math.round(baseCost * 0.8)) : baseCost;
      if (game.link.energy < cost) {
        game.spawnFloatingText(game.link.x, game.link.y - 26, `Need ${cost} Energy!`, "#ff708c");
        return false;
      }
      game.link.energy -= cost;
      const ang = game.link.facingAngle || 0;
      const px = game.link.x + Math.cos(ang) * 52;
      const py = game.link.y + Math.sin(ang) * 52;
      const part = this.spawnLoosePart(kind, px, py, ang);
      game.spawnBurst(px, py, "#4ff2c4", 12);
      game.spawnFloatingText(px, py - 20, `Dropped ${def.name}!`, "#4ff2c4");
      try { window.ZeldaAudio.summon(); } catch (_) {}
      return part;
    }

    createVehicleObj(name, parts, x, y, angle = 0, flyZ = 0) {
      return {
        id: `zv_${Date.now()}_${Math.floor(Math.random() * 9999)}`,
        name: name || "Custom Zonai Craft",
        parts,
        x,
        y,
        vx: 0,
        vy: 0,
        flyZ,
        angle,
        active: false,
        emitTimer: 0,
        shockTimer: 0,
        cannonCooldown: 0,
        recalledTimer: 0,
        history: []
      };
    }

    fireVehicleWeapon() {
      const game = this.game;
      const link = game.link;
      if (!link || !link.mountedVehicleId) return false;
      const v = this.vehicles.find((vh) => vh.id === link.mountedVehicleId);
      if (!v || (v.cannonCooldown || 0) > 0) return false;
      const stats = this.getVehicleStats(v);
      const cost = 3;
      if (link.energy < cost) {
        game.spawnFloatingText(v.x, v.y - 26, "Low Zonai Battery!", "#ff708c");
        return false;
      }
      link.energy = Math.max(0, link.energy - cost);
      v.cannonCooldown = 0.34;
      const ang = v.angle || link.facingAngle || 0;
      const fx = v.x + Math.cos(ang) * 32;
      const fy = v.y + Math.sin(ang) * 32;
      const useShock = stats.shocks > 0 && stats.flames === 0;
      const dmg = (useShock ? 4.2 * Math.max(1, stats.shocks) : 4.0 * Math.max(1, stats.flames));
      game.projectiles.push({
        kind: useShock ? "player_shock" : "player_flame",
        fromPlayer: true,
        x: fx,
        y: fy,
        vx: Math.cos(ang) * 700,
        vy: Math.sin(ang) * 700,
        dmg,
        life: 1.45
      });
      if (stats.flames > 0 && stats.shocks > 0) {
        game.projectiles.push({
          kind: "player_shock",
          fromPlayer: true,
          x: fx + Math.cos(ang + 0.35) * 10,
          y: fy + Math.sin(ang + 0.35) * 10,
          vx: Math.cos(ang) * 720,
          vy: Math.sin(ang) * 720,
          dmg: 3.4 * stats.shocks,
          life: 1.4
        });
      }
      game.spawnBurst(fx, fy, useShock ? "#68e8ff" : "#ff9b30", 9);
      try { window.ZeldaAudio.bowShoot(true); } catch (_) {}
      return true;
    }

    getVehicleStats(v) {
      let fans = 0, wheels = 0, wings = 0, balloons = 0, flames = 0, shocks = 0, sticks = 0;
      for (const p of v.parts) {
        if (p.kind === "fan") fans++;
        else if (p.kind === "wheel") wheels++;
        else if (p.kind === "wing") wings++;
        else if (p.kind === "balloon") balloons++;
        else if (p.kind === "flame") flames++;
        else if (p.kind === "shock") shocks++;
        else if (p.kind === "stick") sticks++;
      }
      const canFly = fans > 0 || wings > 0 || balloons > 0;
      const maxSpeed = Math.min(390, 175 + fans * 52 + wheels * 38 + wings * 44);
      return { fans, wheels, wings, balloons, flames, shocks, sticks, canFly, maxSpeed };
    }

    getUltrahandTargetPos() {
      const link = this.game.link;
      const ang = link.facingAngle || 0;
      return {
        x: link.x + Math.cos(ang) * this.ultrahand.dist,
        y: link.y + Math.sin(ang) * this.ultrahand.dist,
        flyZ: Math.max(0.5, (link.flyZ || 0) + 2.6),
        angle: ang + this.ultrahand.rotOffset
      };
    }

    getHeldObject() {
      if (!this.ultrahand.active) return null;
      if (this.ultrahand.heldKind === "part") {
        return this.parts.find((p) => p.id === this.ultrahand.heldId) || null;
      }
      if (this.ultrahand.heldKind === "vehicle") {
        return this.vehicles.find((v) => v.id === this.ultrahand.heldId) || null;
      }
      return null;
    }

    toggleUltrahand() {
      const game = this.game;
      const link = game.link;
      if (!game.hasZonaiPowers()) {
        game.showToast("Ultrahand awakens with Rauru's Hand on the Great Sky Islands!");
        return false;
      }
      if (link.mountedVehicleId) {
        game.showToast("Dismount vehicle [F] first before using Ultrahand!");
        return false;
      }

      if (this.ultrahand.active) {
        const held = this.getHeldObject();
        const snap = this.ultrahand.snapTarget;
        if (held && snap) {
          this.fuseHeldWithSnap(held, snap);
        } else if (held) {
          held.flyZ = 0;
          game.spawnBurst(held.x, held.y, "#52ff75", 10);
          game.spawnFloatingText(held.x, held.y - 20, "Released", "#a8ff96");
          try { window.ZeldaAudio.land(); } catch (_) {}
        }
        this.ultrahand.active = false;
        this.ultrahand.heldKind = null;
        this.ultrahand.heldId = null;
        this.ultrahand.snapTarget = null;
        return true;
      }

      // Grab nearest loose Zonai part or nearby unmounted Zonai Vehicle along Link's gaze
      const aimX = link.x + Math.cos(link.facingAngle) * 68;
      const aimY = link.y + Math.sin(link.facingAngle) * 68;
      let best = null;
      let bestKind = null;
      let bestScore = Infinity;

      for (const p of this.parts) {
        const dLink = Math.hypot(p.x - link.x, p.y - link.y);
        if (dLink > 235) continue;
        const dAim = Math.hypot(p.x - aimX, p.y - aimY);
        if (dAim < bestScore) {
          bestScore = dAim;
          best = p;
          bestKind = "part";
        }
      }
      for (const v of this.vehicles) {
        const dLink = Math.hypot(v.x - link.x, v.y - link.y);
        if (dLink > 245) continue;
        const dAim = Math.hypot(v.x - aimX, v.y - aimY);
        if (dAim < bestScore) {
          bestScore = dAim;
          best = v;
          bestKind = "vehicle";
        }
      }

      if (!best) {
        game.showToast("Aim near a Zonai Part/Vehicle [U] — or press [T] to Drop Parts / Build!");
        return false;
      }

      this.ultrahand.active = true;
      this.ultrahand.heldKind = bestKind;
      this.ultrahand.heldId = best.id;
      this.ultrahand.rotOffset = 0;
      this.ultrahand.dist = Math.max(54, Math.min(115, Math.hypot(best.x - link.x, best.y - link.y)));
      if (bestKind === "vehicle") best.active = false;
      game.spawnBurst(best.x, best.y, "#52ff75", 14);
      try { window.ZeldaAudio.ultrahandGrab(); } catch (_) {}
      return true;
    }

    fuseHeldWithSnap(held, snap) {
      const game = this.game;
      if (this.ultrahand.heldKind === "part") {
        // Remove loose held part
        const idx = this.parts.indexOf(held);
        if (idx >= 0) this.parts.splice(idx, 1);

        if (snap.kind === "vehicle") {
          const v = snap.obj;
          if (v.parts.length >= 10) {
            game.showToast("Contraption at max 10 parts!");
            return;
          }
          const angleIdx = v.parts.length;
          const slotOffsets = [
            [0, 0.25, 0],
            [0, 0.1, 0.56],
            [0, 0.1, -0.56],
            [-0.52, 0.08, 0],
            [0.52, 0.08, 0],
            [-0.52, 0.08, 0.52],
            [0.52, 0.08, 0.52],
            [-0.52, 0.08, -0.52],
            [0.52, 0.08, -0.52],
            [0, 0.65, 0]
          ];
          const slot = slotOffsets[angleIdx % slotOffsets.length];
          v.parts.push({
            kind: held.kind,
            ox: held.kind === "balloon" ? 0 : slot[0],
            oy: held.kind === "balloon" ? 0.92 : held.kind === "stick" ? 0.34 : slot[1],
            oz: held.kind === "balloon" ? -0.1 : slot[2]
          });
          v.flyZ = 0;
          game.builtZonaiVehicle = true;
          game.spawnBurst(v.x, v.y, "#6bff8b", 20);
          game.spawnShockwave(v.x, v.y, 72, "#52ff75", 3);
          game.spawnFloatingText(v.x, v.y - 26, `Fused ${this.getPartDef(held.kind).name}!`, "#6bff8b");
          try { window.ZeldaAudio.ultrahandFuse(); } catch (_) {}
        } else if (snap.kind === "part") {
          const other = snap.obj;
          const oIdx = this.parts.indexOf(other);
          if (oIdx >= 0) this.parts.splice(oIdx, 1);
          const pA = {
            kind: other.kind,
            ox: other.kind === "stick" ? 0 : other.kind === "balloon" ? 0 : 0,
            oy: other.kind === "stick" ? 0.28 : other.kind === "balloon" ? 0.92 : 0.1,
            oz: other.kind === "stick" ? 0 : -0.34
          };
          const pB = {
            kind: held.kind,
            ox: held.kind === "stick" ? 0 : held.kind === "balloon" ? 0 : 0,
            oy: held.kind === "stick" ? 0.28 : held.kind === "balloon" ? 0.92 : 0.1,
            oz: held.kind === "stick" ? 0 : 0.42
          };
          const veh = this.createVehicleObj("Custom Zonai Rig", [pA, pB], other.x, other.y, game.link.facingAngle || 0, 0);
          this.vehicles.push(veh);
          game.builtZonaiVehicle = true;
          game.spawnBurst(veh.x, veh.y, "#6bff8b", 22);
          game.spawnShockwave(veh.x, veh.y, 74, "#52ff75", 3);
          game.spawnFloatingText(veh.x, veh.y - 26, "Ultrahand Fused! Keep adding parts or press [F]!", "#6bff8b");
          try { window.ZeldaAudio.ultrahandFuse(); } catch (_) {}
        }
      }
    }

    rotateHeld(dir = 1) {
      if (!this.ultrahand.active) return false;
      this.ultrahand.rotOffset += dir * (Math.PI * 0.25);
      return true;
    }

    castRecall() {
      const game = this.game;
      const link = game.link;
      if (!game.hasZonaiPowers()) {
        game.showToast("Recall awakens with Rauru's Hand on the Great Sky Islands!");
        return false;
      }
      if (link.energy < 10) {
        game.spawnFloatingText(link.x, link.y - 26, "Not enough Energy for Recall!", "#ff708c");
        return false;
      }
      link.energy -= 10;
      this.recallWaveTimer = 1.4;
      try { window.ZeldaAudio.recallCast(); } catch (_) {}
      game.spawnShockwave(link.x, link.y, 175, "#f4d57a", 3.5);

      let rewoundCount = 0;
      const maxRange = 295;

      // 1. Reverse enemy projectiles right back at them in Golden Recall glow!
      for (const pr of game.projectiles) {
        if (pr.fromPlayer || pr.recalled) continue;
        if (Math.hypot(pr.x - link.x, pr.y - link.y) <= maxRange) {
          pr.vx = -pr.vx * 1.45;
          pr.vy = -pr.vy * 1.45;
          pr.fromPlayer = true;
          pr.reflected = true;
          pr.recalled = true;
          pr.dmg = (pr.dmg || 2) * 2.5;
          pr.life = 2.6;
          rewoundCount++;
          game.spawnBurst(pr.x, pr.y, "#f4d57a", 12);
        }
      }

      // 2. Rewind nearest moving/moved Zonai Vehicle or Part along its time-history!
      let bestTarget = null;
      let bestDist = maxRange;
      for (const v of this.vehicles) {
        const d = Math.hypot(v.x - link.x, v.y - link.y);
        if (d < bestDist && v.history.length > 2) {
          bestDist = d;
          bestTarget = v;
        }
      }
      for (const pt of this.parts) {
        const d = Math.hypot(pt.x - link.x, pt.y - link.y);
        if (d < bestDist && pt.history.length > 2) {
          bestDist = d;
          bestTarget = pt;
        }
      }
      if (bestTarget) {
        bestTarget.recalledTimer = 4.2;
        rewoundCount++;
        game.spawnBurst(bestTarget.x, bestTarget.y, "#f4d57a", 18);
      }

      // 3. Apply golden temporal slow/stasis briefly to nearby monsters!
      let stunnedFoes = 0;
      for (const e of game.enemies) {
        if (e.hp > 0 && Math.hypot(e.x - link.x, e.y - link.y) <= 185) {
          e.stunTimer = Math.max(e.stunTimer || 0, 1.8);
          stunnedFoes++;
        }
      }

      if (rewoundCount > 0) {
        game.spawnFloatingText(link.x, link.y - 32, "RECALL! Time Reversed!", "#ffe270");
      } else if (stunnedFoes > 0) {
        game.spawnFloatingText(link.x, link.y - 32, `RECALL! Temporal Stasis (${stunnedFoes} foes)`, "#ffe270");
      } else {
        game.spawnFloatingText(link.x, link.y - 32, "Recall Chrono Pulse!", "#ffe270");
      }
      return true;
    }

    mountOrToggleVehicle(v) {
      const game = this.game;
      const link = game.link;
      if (!v) return false;
      if (link.mountedVehicleId === v.id) {
        this.dismountVehicle();
        return true;
      }
      if (this.ultrahand.active) {
        this.ultrahand.active = false;
        this.ultrahand.heldKind = null;
        this.ultrahand.heldId = null;
      }
      link.flying = false;
      link.dashTimer = 0;
      link.mountedVehicleId = v.id;
      v.active = true;
      game.rodeZonaiVehicle = true;
      game.spawnBurst(v.x, v.y, "#4ff2c4", 16);
      game.showToast(`Driving ${v.name}! [WASD] Steer · [LMB/J] Fire Cannon · [Space] Boost/Lift · [F] Dismount`);
      try { window.ZeldaAudio.ultrahandGrab(); } catch (_) {}
      return true;
    }

    dismountVehicle() {
      const game = this.game;
      const link = game.link;
      const v = this.vehicles.find((vh) => vh.id === link.mountedVehicleId);
      link.mountedVehicleId = null;
      if (v) {
        v.active = false;
        v.vx *= 0.2;
        v.vy *= 0.2;
        // Step off cleanly onto walkable ground or launch into Wings if mid-air!
        const stPos = game.map.worldToTile(v.x, v.y);
        if (v.flyZ > 3.5 && link.wingsUnlocked && link.stamina > 12) {
          link.flying = true;
          link.flyZ = v.flyZ;
        } else if (!game.map.isWalkableForLink(stPos.tx, stPos.ty)) {
          link.x = link.lastSafeX;
          link.y = link.lastSafeY;
          link.flyZ = 0;
        } else {
          link.x = v.x + 24;
          link.y = v.y;
          const res = game.map.resolveCircleCollision(link.x, link.y, link.radius, false);
          link.x = res.x;
          link.y = res.y;
          link.flyZ = 0;
        }
      }
      try { window.ZeldaAudio.land(); } catch (_) {}
    }

    findNearbyVehicleInteract() {
      const game = this.game;
      const link = game.link;
      if (!link || link.mountedVehicleId) return null;
      let best = null;
      let bestD = 70;
      for (const v of this.vehicles) {
        const d = Math.hypot(v.x - link.x, v.y - link.y);
        if (d < bestD) {
          bestD = d;
          best = v;
        }
      }
      return best;
    }

    update(dt) {
      const game = this.game;
      if (!game.started || game.paused || game.dialogueActive) return;

      this.ensureRegionInitialDevices();
      if (this.recallWaveTimer > 0) this.recallWaveTimer = Math.max(0, this.recallWaveTimer - dt);

      const link = game.link;
      this.histTick += dt;
      const recordHistory = this.histTick >= 0.05;
      if (recordHistory) this.histTick = 0;

      // 1. Update Ultrahand-levitated object + snap detection
      if (this.ultrahand.active) {
        const held = this.getHeldObject();
        if (!held) {
          this.ultrahand.active = false;
        } else {
          const tgt = this.getUltrahandTargetPos();
          held.x += (tgt.x - held.x) * Math.min(1, dt * 16);
          held.y += (tgt.y - held.y) * Math.min(1, dt * 16);
          held.flyZ += (tgt.flyZ - (held.flyZ || 0)) * Math.min(1, dt * 12);
          held.angle = tgt.angle;

          // Scan for adhesive snap target if holding a loose part
          let snap = null;
          let snapDist = 68;
          if (this.ultrahand.heldKind === "part") {
            for (const v of this.vehicles) {
              const d = Math.hypot(v.x - held.x, v.y - held.y);
              if (d < snapDist) {
                snapDist = d;
                snap = { kind: "vehicle", obj: v };
              }
            }
            for (const pt of this.parts) {
              if (pt.id === held.id) continue;
              const d = Math.hypot(pt.x - held.x, pt.y - held.y);
              if (d < snapDist) {
                snapDist = d;
                snap = { kind: "part", obj: pt };
              }
            }
          }
          this.ultrahand.snapTarget = snap;
        }
      }

      // 2. Update loose parts (Recall rewind + history)
      for (const pt of this.parts) {
        if (pt.recalledTimer > 0) {
          pt.recalledTimer -= dt;
          if (pt.history.length > 0) {
            const prev = pt.history.pop();
            pt.x = prev.x;
            pt.y = prev.y;
            pt.flyZ = prev.flyZ;
            pt.angle = prev.angle;
          } else {
            pt.recalledTimer = 0;
          }
        } else if (recordHistory) {
          const last = pt.history[pt.history.length - 1];
          if (!last || Math.hypot(pt.x - last.x, pt.y - last.y) > 2 || Math.abs((pt.flyZ || 0) - last.flyZ) > 0.2) {
            pt.history.push({ x: pt.x, y: pt.y, flyZ: pt.flyZ || 0, angle: pt.angle || 0 });
            if (pt.history.length > 120) pt.history.shift();
          }
        }
      }

      // 3. Update Assembled Zonai Vehicles (Steering, Flight, Collision, Flame/Shock Emitters, Recall)
      for (const v of this.vehicles) {
        if ((v.cannonCooldown || 0) > 0) v.cannonCooldown = Math.max(0, v.cannonCooldown - dt);
        const isHeld = this.ultrahand.active && this.ultrahand.heldKind === "vehicle" && this.ultrahand.heldId === v.id;
        const isMounted = link.mountedVehicleId === v.id;
        const stats = this.getVehicleStats(v);

        if (v.recalledTimer > 0 && !isHeld) {
          v.recalledTimer -= dt;
          if (v.history.length > 0) {
            const prev = v.history.pop();
            v.x = prev.x;
            v.y = prev.y;
            v.flyZ = prev.flyZ;
            v.angle = prev.angle;
          } else {
            v.recalledTimer = 0;
          }
        } else if (isMounted && !isHeld) {
          // Player Steering Controls!
          const fwdIn = (game.keys["KeyW"] ? 1 : 0) - (game.keys["KeyS"] ? 1 : 0);
          const turnIn = (game.keys["KeyD"] ? 1 : 0) - (game.keys["KeyA"] ? 1 : 0);
          const turnSign = fwdIn < 0 ? -1 : 1;
          if (game.use3D && game.camera && game.camera.mode === "first") {
            // Smooth camera alignment + turn assist in 1P
            const targetAng = (game.camera.yaw || 0) - Math.PI * 0.5;
            let diff = targetAng - v.angle;
            while (diff > Math.PI) diff -= Math.PI * 2;
            while (diff < -Math.PI) diff += Math.PI * 2;
            v.angle += diff * Math.min(1, dt * 6.5);
          } else {
            v.angle += turnIn * 2.85 * turnSign * dt;
          }

          const hasBattery = link.energy > 0.5;
          const thrust = hasBattery ? fwdIn : fwdIn * 0.25;
          const targetSpd = thrust * stats.maxSpeed;
          const curSpd = Math.hypot(v.vx, v.vy) * (v.vx * Math.cos(v.angle) + v.vy * Math.sin(v.angle) >= 0 ? 1 : -1);
          const nextSpd = curSpd + (targetSpd - curSpd) * Math.min(1, dt * 5.2);
          v.vx = Math.cos(v.angle) * nextSpd;
          v.vy = Math.sin(v.angle) * nextSpd;

          if (Math.abs(fwdIn) > 0 && hasBattery) {
            link.energy = Math.max(0, link.energy - (stats.canFly ? 6.5 : 4.2) * dt);
          }

          // Hover / Flight Lift with Space + Fan/Wing/Balloon
          if (stats.canFly && hasBattery) {
            const wantLift = game.keys["Space"] ? 1 : 0;
            const targetZ = wantLift ? 18 : stats.wings > 0 || stats.fans >= 2 ? 7.5 : 4.2;
            v.flyZ += (targetZ - (v.flyZ || 0)) * Math.min(1, dt * 3.8);
            if (wantLift) link.energy = Math.max(0, link.energy - 5.0 * dt);
          } else {
            v.flyZ = Math.max(0, (v.flyZ || 0) - 24 * dt);
          }

          v.x += v.vx * dt;
          v.y += v.vy * dt;
          const resolved = game.map.resolveCircleCollision(v.x, v.y, 18, stats.canFly || (v.flyZ || 0) > 1.5);
          v.x = resolved.x;
          v.y = resolved.y;

          // Ramming damage when moving fast on wheeled/armored crafts
          const absSpd = Math.hypot(v.vx, v.vy);
          if (absSpd > 110 && (v.flyZ || 0) < 4) {
            for (const e of game.enemies) {
              if (e.hp > 0 && Math.hypot(e.x - v.x, e.y - v.y) < e.radius + 24 && e.hitFlash <= 0) {
                const dmg = 3 + stats.wheels * 1.2 + Math.floor(absSpd / 120);
                game.damageEnemy(e, dmg, v.angle, 240, 0.55);
              }
            }
          }

          // Attached Flame & Shock Emitters shoot long-range blasts while driving!
          if (hasBattery && (stats.flames > 0 || stats.shocks > 0)) {
            if (stats.flames > 0) {
              v.emitTimer += dt;
              if (v.emitTimer >= 0.24) {
                v.emitTimer = 0;
                const fx = v.x + Math.cos(v.angle) * 30;
                const fy = v.y + Math.sin(v.angle) * 30;
                game.projectiles.push({
                  kind: "player_flame",
                  fromPlayer: true,
                  x: fx,
                  y: fy,
                  vx: Math.cos(v.angle) * 620,
                  vy: Math.sin(v.angle) * 620,
                  dmg: 2.6 * stats.flames,
                  life: 1.35
                });
                game.spawnBurst(fx, fy, "#ff8c2a", 4);
              }
            }
            if (stats.shocks > 0) {
              v.shockTimer += dt;
              if (v.shockTimer >= 0.52) {
                v.shockTimer = 0;
                let targetEnemy = null;
                let bestD = 340;
                for (const e of game.enemies) {
                  if (e.hp > 0) {
                    const d = Math.hypot(e.x - v.x, e.y - v.y);
                    if (d < bestD) {
                      bestD = d;
                      targetEnemy = e;
                    }
                  }
                }
                const boltAng = targetEnemy
                  ? Math.atan2(targetEnemy.y - v.y, targetEnemy.x - v.x)
                  : v.angle;
                const sx = v.x + Math.cos(v.angle) * 28;
                const sy = v.y + Math.sin(v.angle) * 28;
                game.projectiles.push({
                  kind: "player_shock",
                  fromPlayer: true,
                  x: sx,
                  y: sy,
                  vx: Math.cos(boltAng) * 660,
                  vy: Math.sin(boltAng) * 660,
                  dmg: 3.4 * stats.shocks,
                  life: 1.25
                });
                game.spawnBurst(sx, sy, "#68e8ff", 5);
                if (targetEnemy && bestD < 260) {
                  game.damageEnemy(targetEnemy, 3.2 * stats.shocks, boltAng, 140, 0.9);
                  game.spawnShockwave(targetEnemy.x, targetEnemy.y, 48, "#68e8ff", 2);
                }
              }
            }
          }

          if (recordHistory) {
            v.history.push({ x: v.x, y: v.y, flyZ: v.flyZ || 0, angle: v.angle || 0 });
            if (v.history.length > 120) v.history.shift();
          }
        } else if (!isHeld) {
          // Passive decay to rest when unmounted
          v.vx *= 0.86;
          v.vy *= 0.86;
          v.flyZ = Math.max(0, (v.flyZ || 0) - 18 * dt);
          if (recordHistory) {
            const last = v.history[v.history.length - 1];
            if (!last || Math.hypot(v.x - last.x, v.y - last.y) > 2 || Math.abs((v.flyZ || 0) - last.flyZ) > 0.2) {
              v.history.push({ x: v.x, y: v.y, flyZ: v.flyZ || 0, angle: v.angle || 0 });
              if (v.history.length > 120) v.history.shift();
            }
          }
        }

        // Keep mounted Link riding smoothly on the Steering Stick!
        if (isMounted) {
          link.x = v.x;
          link.y = v.y;
          link.flyZ = v.flyZ || 0;
          link.facingAngle = v.angle;
          link.isMoving = Math.hypot(v.vx, v.vy) > 15;
          const stTile = game.map.worldToTile(v.x, v.y);
          if (game.map.isWalkableForLink(stTile.tx, stTile.ty)) {
            link.lastSafeX = v.x;
            link.lastSafeY = v.y;
          }
        }
      }
    }
  }

  window.ZeldaZonai = { ZonaiSystem };
})();
