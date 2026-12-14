(function () {
  "use strict";

  const { TILE, TILE_SIZE } = window.ZeldaMap;

  class AbilityManager {
    constructor(game) {
      this.game = game;
      this.TERRA_RANGE = 4.6 * TILE_SIZE;
      this.SUMMON_RANGE = 4.2 * TILE_SIZE;
      this.selectedSummon = "construct";
      this.selectedTerra = "smart";
    }

    getSummonDef(id = this.selectedSummon) {
      return window.ZeldaData.SUMMONS.find((s) => s.id === id) || window.ZeldaData.SUMMONS[0];
    }

    getTerraDef(id = this.selectedTerra) {
      return window.ZeldaData.TERRA_MODES.find((t) => t.id === id) || window.ZeldaData.TERRA_MODES[0];
    }

    getAimPoint(maxRange) {
      const link = this.game.link;
      if (this.game.mouse.hasMoved) {
        const dx = this.game.mouse.worldX - link.x;
        const dy = this.game.mouse.worldY - link.y;
        const dist = Math.hypot(dx, dy);
        if (dist <= maxRange) {
          return { x: this.game.mouse.worldX, y: this.game.mouse.worldY };
        }
        return {
          x: link.x + (dx / dist) * maxRange,
          y: link.y + (dy / dist) * maxRange
        };
      }
      return {
        x: link.x + Math.cos(link.facingAngle) * Math.min(maxRange, TILE_SIZE * 1.15),
        y: link.y + Math.sin(link.facingAngle) * Math.min(maxRange, TILE_SIZE * 1.15)
      };
    }

    getCost(rawCost) {
      return this.game.activeVows.has("rauru") ? Math.max(4, Math.round(rawCost * 0.8)) : rawCost;
    }

    getTerraformTarget() {
      if (!this.game.hasSwordPowers()) return null;
      const pt = this.getAimPoint(this.TERRA_RANGE);
      const { tx, ty } = this.game.map.worldToTile(pt.x, pt.y);
      if (!this.game.map.inBounds(tx, ty)) return null;
      const tile = this.game.map.getTile(tx, ty);
      const mode = this.selectedTerra;

      let valid = false;
      if (mode === "smart") {
        valid =
          tile === TILE.FLOOR ||
          tile === TILE.DAIS ||
          tile === TILE.SKY_GRASS ||
          tile === TILE.FOREST_GRASS ||
          tile === TILE.SAND ||
          tile === TILE.ROAD ||
          tile === TILE.VOLCANIC ||
          tile === TILE.SNOW ||
          tile === TILE.HIGHLAND ||
          tile === TILE.WATER ||
          tile === TILE.LAVA ||
          tile === TILE.CHASM ||
          tile === TILE.SKY_VOID ||
          tile === TILE.GLOOM ||
          tile === TILE.PILLAR ||
          tile === TILE.CRACKED_ROCK ||
          tile === TILE.BRIDGE;
      } else if (mode === "pillar") {
        valid =
          tile === TILE.FLOOR ||
          tile === TILE.DAIS ||
          tile === TILE.SKY_GRASS ||
          tile === TILE.FOREST_GRASS ||
          tile === TILE.SAND ||
          tile === TILE.ROAD ||
          tile === TILE.VOLCANIC ||
          tile === TILE.SNOW ||
          tile === TILE.HIGHLAND ||
          tile === TILE.BRIDGE ||
          tile === TILE.PILLAR;
      } else if (mode === "bridge") {
        valid =
          tile === TILE.WATER ||
          tile === TILE.LAVA ||
          tile === TILE.CHASM ||
          tile === TILE.SKY_VOID ||
          tile === TILE.GLOOM;
      } else if (mode === "quake") {
        valid = tile !== TILE.WALL && tile !== TILE.GATE && tile !== TILE.GLOOM_BARRIER;
      }

      return { tx, ty, tile, valid };
    }

    entityOverlapsTile(tx, ty) {
      const left = tx * TILE_SIZE;
      const right = left + TILE_SIZE;
      const top = ty * TILE_SIZE;
      const bottom = top + TILE_SIZE;

      const check = (ent, pad = 10) =>
        ent.x + pad > left && ent.x - pad < right && ent.y + pad > top && ent.y - pad < bottom;

      if (check(this.game.link, 11)) return true;
      for (const s of this.game.sages) {
        if (check(s, 11)) return true;
      }
      if (this.game.ganondorf && this.game.ganondorf.visible && check(this.game.ganondorf, 14)) {
        return true;
      }
      return false;
    }

    castSummon() {
      const game = this.game;
      const link = game.link;
      if (!game.hasSwordPowers()) {
        game.spawnFloatingText(link.x, link.y - 26, "Summon sealed — Master Sword lost!", "#ff708c");
        game.showToast("Summon is lost with the Master Sword! Reforge all 3 Shards to restore it.");
        return false;
      }
      const def = this.getSummonDef();
      const cost = this.getCost(def.cost);
      if (link.energy < cost) {
        game.spawnFloatingText(link.x, link.y - 26, "Not enough Energy!", "#ff708c");
        return false;
      }

      let pt = this.getAimPoint(this.SUMMON_RANGE);
      let { tx, ty } = game.map.worldToTile(pt.x, pt.y);
      if (!game.map.isWalkableForLink(tx, ty)) {
        pt = {
          x: link.x + Math.cos(link.facingAngle) * 32,
          y: link.y + Math.sin(link.facingAngle) * 32
        };
        const resolved = game.map.resolveCircleCollision(pt.x, pt.y, 12);
        pt.x = resolved.x;
        pt.y = resolved.y;
      }

      // Enforce per-kind summon cap
      const sameKind = game.summons.filter((s) => s.kind === def.id);
      if (sameKind.length >= def.maxCount) {
        const oldest = sameKind[0];
        const idx = game.summons.indexOf(oldest);
        if (idx >= 0) {
          game.spawnBurst(oldest.x, oldest.y, def.color, 10);
          game.summons.splice(idx, 1);
        }
      }

      link.energy -= cost;
      const mineruActive = game.activeVows.has("mineru");
      const yonaBoost = game.activeVows.has("yona") ? 1.2 : 1;
      const durationMult = mineruActive && def.id !== "bomb" ? 1.35 : 1;

      game.summons.push({
        id: `sum_${Date.now()}_${Math.random()}`,
        kind: def.id,
        x: pt.x,
        y: pt.y,
        vx: 0,
        vy: 0,
        radius: 12,
        life: def.duration * durationMult,
        maxLife: def.duration * durationMult,
        cooldown: 0.25,
        healTick: 0.5,
        attackBoost: (mineruActive ? 1.25 : 1) * yonaBoost
      });

      game.spawnBurst(pt.x, pt.y, def.color, 18);
      game.spawnShockwave(pt.x, pt.y, 58, def.color, 2.5);
      game.spawnFloatingText(pt.x, pt.y - 20, `Summoned ${def.name}!`, def.color);
      window.ZeldaAudio.summon();
      game.markTutorial("summon");
      return true;
    }

    castTerraform() {
      const game = this.game;
      const link = game.link;
      if (!game.hasSwordPowers()) {
        game.spawnFloatingText(link.x, link.y - 26, "Terraform sealed — Master Sword lost!", "#ff708c");
        game.showToast("Terraform is lost with the Master Sword! Reforge all 3 Shards to restore it.");
        return false;
      }
      const def = this.getTerraDef();
      const cost = this.getCost(def.cost);
      const target = this.getTerraformTarget();
      if (!target) return false;

      if (link.energy < cost) {
        game.spawnFloatingText(link.x, link.y - 26, "Not enough Energy!", "#ff708c");
        return false;
      }

      const { tx, ty, tile } = target;
      const center = game.map.tileCenter(tx, ty);
      const mode = this.selectedTerra;

      if (mode === "quake") {
        link.energy -= cost;
        this.executeTerraQuake(tx, ty, center);
        game.markTutorial("terraform");
        return true;
      }

      if (
        mode === "bridge" ||
        (mode === "smart" &&
          (tile === TILE.WATER ||
            tile === TILE.LAVA ||
            tile === TILE.CHASM ||
            tile === TILE.SKY_VOID ||
            tile === TILE.GLOOM))
      ) {
        if (
          tile !== TILE.WATER &&
          tile !== TILE.LAVA &&
          tile !== TILE.CHASM &&
          tile !== TILE.SKY_VOID &&
          tile !== TILE.GLOOM
        ) {
          game.spawnFloatingText(center.x, center.y - 14, "Target water, lava, chasm, sky gap, or gloom", "#98a8b8");
          return false;
        }
        link.energy -= cost;
        game.map.setTile(tx, ty, TILE.BRIDGE, true);
        game.spawnBurst(center.x, center.y, "#4ff2c4", 16);
        game.spawnShockwave(center.x, center.y, 52, "#4ff2c4", 2.5);
        game.spawnFloatingText(
          center.x,
          center.y - 18,
          tile === TILE.GLOOM ? "Gloom Purified!" : "Bridge Raised!",
          "#4ff2c4"
        );
        window.ZeldaAudio.terraform("bridge");
        game.markTutorial("terraform");
        return true;
      }

      if (mode === "smart" && tile === TILE.CRACKED_ROCK) {
        link.energy -= cost;
        const base = game.map.baseTiles[ty][tx];
        const fallback = game.map.region === "sky_islands" ? TILE.SKY_GRASS : TILE.FLOOR;
        game.map.setTile(tx, ty, base === TILE.CRACKED_ROCK ? fallback : base, true);
        game.spawnBurst(center.x, center.y, "#ffb44d", 20);
        game.camera.shake = Math.max(game.camera.shake, 0.35);
        window.ZeldaAudio.terraform("quake");
        game.markTutorial("terraform");
        return true;
      }

      if (tile === TILE.PILLAR && (mode === "smart" || mode === "pillar")) {
        link.energy -= cost;
        const base = game.map.baseTiles[ty][tx];
        const restoreTile = base === TILE.PILLAR ? TILE.FLOOR : base;
        game.map.setTile(tx, ty, restoreTile, true);
        game.spawnBurst(center.x, center.y, "#e4c36d", 16);
        this.damageAroundPoint(center.x, center.y, 68, 2.5, 190);
        window.ZeldaAudio.terraform("pillar");
        game.markTutorial("terraform");
        return true;
      }

      if (
        (mode === "pillar" || mode === "smart") &&
        (tile === TILE.FLOOR ||
          tile === TILE.DAIS ||
          tile === TILE.SKY_GRASS ||
          tile === TILE.FOREST_GRASS ||
          tile === TILE.SAND ||
          tile === TILE.ROAD ||
          tile === TILE.VOLCANIC ||
          tile === TILE.SNOW ||
          tile === TILE.HIGHLAND ||
          tile === TILE.BRIDGE)
      ) {
        if (this.entityOverlapsTile(tx, ty)) {
          game.spawnFloatingText(center.x, center.y - 18, "Clear tile before raising pillar!", "#ffd275");
          return false;
        }
        link.energy -= cost;
        game.map.setTile(tx, ty, TILE.PILLAR, true);
        game.spawnBurst(center.x, center.y, "#e4c36d", 16);
        game.spawnShockwave(center.x, center.y, 68, "#e4c36d", 3);
        game.camera.shake = Math.max(game.camera.shake, 0.25);
        this.damageAroundPoint(center.x, center.y, 66, 2, 220);
        window.ZeldaAudio.terraform("pillar");
        game.markTutorial("terraform");
        return true;
      }

      game.spawnFloatingText(center.x, center.y - 16, "Cannot shape that tile", "#98a8b8");
      return false;
    }

    executeTerraQuake(cx, cy, center) {
      const game = this.game;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const tx = cx + dx;
          const ty = cy + dy;
          if (!game.map.inBounds(tx, ty)) continue;
          const t = game.map.getTile(tx, ty);
          if (t === TILE.CRACKED_ROCK || t === TILE.PILLAR) {
            const base = game.map.baseTiles[ty][tx];
            const fallback = game.map.region === "sky_islands" ? TILE.SKY_GRASS : TILE.FLOOR;
            const restore = base === TILE.CRACKED_ROCK || base === TILE.PILLAR ? fallback : base;
            game.map.setTile(tx, ty, restore, true);
            const pt = game.map.tileCenter(tx, ty);
            game.spawnBurst(pt.x, pt.y, "#ffb44d", 12);
          } else if (t === TILE.GLOOM) {
            game.map.setTile(tx, ty, TILE.FLOOR, true);
          }
        }
      }
      // Detonate any bombs caught in quake
      for (const s of game.summons) {
        if (s.kind === "bomb" && Math.hypot(s.x - center.x, s.y - center.y) < 100) {
          s.life = 0.01;
        }
      }
      this.damageAroundPoint(center.x, center.y, 102, 4, 260, true);
      game.spawnBurst(center.x, center.y, "#e4c36d", 28);
      game.spawnShockwave(center.x, center.y, 118, "#e4c36d", 4);
      game.hitstopTimer = 0.04;
      game.camera.shake = Math.max(game.camera.shake, 0.65);
      window.ZeldaAudio.terraform("quake");
    }

    damageAroundPoint(px, py, radius, dmg, knockback, stun = false) {
      const game = this.game;
      for (const e of game.enemies) {
        if (e.hp <= 0) continue;
        const d = Math.hypot(e.x - px, e.y - py);
        if (d <= radius) {
          game.damageEnemy(e, dmg, Math.atan2(e.y - py, e.x - px), knockback, stun ? 1.1 : 0);
        }
      }
      if (game.ganondorf && game.ganondorf.visible && game.ganondorf.hp > 0) {
        const d = Math.hypot(game.ganondorf.x - px, game.ganondorf.y - py);
        if (d <= radius + 16) {
          game.damageGanondorf(dmg, Math.atan2(game.ganondorf.y - py, game.ganondorf.x - px), knockback * 0.5);
        }
      }
    }
  }

  window.ZeldaAbilities = AbilityManager;
})();
