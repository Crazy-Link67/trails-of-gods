(function () {
  "use strict";

  const { TILE, TILE_SIZE } = window.ZeldaMap;

  function getMeleeDef(game) {
    const items = (window.ZeldaData && window.ZeldaData.ITEMS) || {};
    const link = game && game.link;
    const id = (link && link.equippedMelee) || "master_sword";
    if (id === "master_sword") {
      return (link && link.swordBroken ? items.broken_master_sword : items.master_sword) || {
        id: "master_sword", name: "Master Sword", dmg: 4.5, reach: 58, cooldown: 0.16, knockback: 210, stun: 0, style: "sword", color: "#4ff2c4"
      };
    }
    return items[id] || items.travelers_sword || items.master_sword;
  }

  function getBowDef(game) {
    const items = (window.ZeldaData && window.ZeldaData.ITEMS) || {};
    const link = game && game.link;
    return items[(link && link.equippedBow) || "old_wooden_bow"] || items.old_wooden_bow || {
      id: "old_wooden_bow", name: "Old Wooden Bow", dmg: 2.2, speed: 460, chargeRate: 1.4, multishot: 1, spread: 0, cooldown: 0.22, color: "#a87e4c"
    };
  }

  function getShieldDef(game) {
    const items = (window.ZeldaData && window.ZeldaData.ITEMS) || {};
    const link = game && game.link;
    return items[(link && link.equippedShield) || "hylian_shield"] || items.hylian_shield || {
      id: "hylian_shield", name: "Hylian Shield", blockArc: 1.5, parryBonus: 0.35, bashDmg: 5.0, color: "#2b59a8"
    };
  }

  function createLink() {
    return {
      x: 21.5 * TILE_SIZE,
      y: 9.4 * TILE_SIZE,
      vx: 0,
      vy: 0,
      radius: 13,
      hp: 20, // 5 full Hearts (4 quarters per heart)
      maxHp: 20,
      stamina: 100,
      maxStamina: 100,
      exhausted: false,
      energy: 100,
      maxEnergy: 100,
      facingAngle: -Math.PI / 2,
      wakingTimer: 1.4,
      distanceMoved: 0,
      walkPhase: 0,
      isMoving: false,
      dashTimer: 0,
      dashCooldown: 0,
      dashAngle: -Math.PI / 2,
      dashGhosts: [],
      invulnTimer: 0,
      attackTimer: 0,
      attackDuration: 0.22,
      attackCooldown: 0,
      comboStep: 0,
      comboResetTimer: 0,
      spinCharge: 0,
      isSpinAttack: false,
      hitTargetsThisSwing: new Set(),
      shielding: false,
      parryWindow: 0,
      sidonHealTimer: 0,
      gloomTickTimer: 0,
      wingsUnlocked: false,
      flying: false,
      flyZ: 0,
      swordBroken: false,
      swordShards: 0,
      armorLevel: 0,
      bonusHp: 0,
      attackBuffTimer: 0,
      speedBuffTimer: 0,
      lightBlessings: 0,
      weaponMode: "sword",
      equippedMelee: "master_sword",
      equippedBow: "old_wooden_bow",
      equippedShield: "hylian_shield",
      bowDrawing: false,
      bowCharge: 0,
      bowCooldown: 0,
      arrows: 24,
      mountedVehicleId: null,
      lastSafeX: 21.5 * TILE_SIZE,
      lastSafeY: 9.4 * TILE_SIZE
    };
  }

  function createSages() {
    const spots = {
      zelda: [20.0, 8.7],
      sidon: [18.6, 9.6],
      tulin: [23.0, 8.7],
      yunobo: [19.4, 10.8],
      riju: [24.4, 9.6],
      mineru: [23.6, 10.8]
    };
    return window.ZeldaData.SAGES.map((def) => {
      const [tx, ty] = spots[def.id];
      return {
        ...def,
        x: tx * TILE_SIZE,
        y: ty * TILE_SIZE,
        targetX: tx * TILE_SIZE,
        targetY: ty * TILE_SIZE,
        radius: 14
      };
    });
  }

  function createInitialEnemies() {
    const list = [];
    const spawn = (kind, tx, ty) => {
      const x = (tx + 0.5) * TILE_SIZE;
      const y = (ty + 0.5) * TILE_SIZE;
      if (kind === "chuchu") {
        list.push({
          id: `e_${list.length}`,
          kind,
          x,
          y,
          vx: 0,
          vy: 0,
          radius: 12,
          hp: 4,
          maxHp: 4,
          speed: 78,
          dmg: 2,
          hitFlash: 0,
          stunTimer: 0,
          attackCooldown: 0,
          flies: false
        });
      } else if (kind === "keese") {
        list.push({
          id: `e_${list.length}`,
          kind,
          x,
          y,
          vx: 0,
          vy: 0,
          radius: 11,
          hp: 3,
          maxHp: 3,
          speed: 125,
          dmg: 2,
          hitFlash: 0,
          stunTimer: 0,
          attackCooldown: 0,
          flies: true
        });
      } else if (kind === "bokoblin") {
        list.push({
          id: `e_${list.length}`,
          kind,
          x,
          y,
          vx: 0,
          vy: 0,
          radius: 13,
          hp: 9,
          maxHp: 9,
          speed: 96,
          dmg: 3,
          hitFlash: 0,
          stunTimer: 0,
          windupTimer: 0,
          attackCooldown: 0,
          flies: false
        });
      } else if (kind === "horriblin") {
        list.push({
          id: `e_${list.length}`,
          kind,
          x,
          y,
          vx: 0,
          vy: 0,
          radius: 14,
          hp: 15,
          maxHp: 15,
          speed: 112,
          dmg: 4,
          hitFlash: 0,
          stunTimer: 0,
          windupTimer: 0,
          attackCooldown: 0,
          flies: false
        });
      } else if (kind === "like_like") {
        list.push({
          id: `e_${list.length}`,
          kind,
          x,
          y,
          vx: 0,
          vy: 0,
          radius: 15,
          hp: 18,
          maxHp: 18,
          speed: 28,
          dmg: 4,
          armored: true,
          rangedKind: "fireball",
          fireRate: 2.9,
          fireTimer: 1.8,
          hitFlash: 0,
          stunTimer: 0,
          windupTimer: 0,
          attackCooldown: 0,
          flies: false
        });
      }
    };

    // Central Hall vanguard
    spawn("chuchu", 17, 18);
    spawn("chuchu", 25, 18);
    spawn("keese", 21, 15);
    spawn("horriblin", 14, 18);

    // East Trial Alcove guardians
    spawn("bokoblin", 34, 16);
    spawn("like_like", 35, 18);
    spawn("bokoblin", 34, 20);
    spawn("keese", 36, 18);

    return list;
  }

  function createSkyEnemies() {
    const list = [];
    const spawnSky = (kind, tx, ty) => {
      const x = (tx + 0.5) * TILE_SIZE;
      const y = (ty + 0.5) * TILE_SIZE;
      if (kind === "keese" || kind === "aerocuda") {
        const isAero = kind === "aerocuda";
        list.push({
          id: `sky_${list.length}`,
          kind,
          x,
          y,
          vx: 0,
          vy: 0,
          radius: isAero ? 14 : 11,
          hp: isAero ? 11 : 3,
          maxHp: isAero ? 11 : 3,
          speed: isAero ? 145 : 120,
          dmg: isAero ? 3 : 2,
          hitFlash: 0,
          stunTimer: 0,
          windupTimer: 0,
          attackCooldown: 0,
          flies: true
        });
      } else {
        list.push({
          id: `sky_${list.length}`,
          kind: "soldier_construct",
          x,
          y,
          vx: 0,
          vy: 0,
          radius: 13,
          hp: 7,
          maxHp: 7,
          speed: 92,
          dmg: 2,
          hitFlash: 0,
          stunTimer: 0,
          attackCooldown: 0,
          flies: false
        });
      }
    };

    // North Shrine Isle
    spawnSky("soldier_construct", 20, 7);
    spawnSky("keese", 23, 6);

    // East Forge Isle
    spawnSky("soldier_construct", 33, 17);
    spawnSky("soldier_construct", 33, 19);

    // West Overlook Isle
    spawnSky("aerocuda", 7, 17);
    spawnSky("soldier_construct", 7, 19);
    spawnSky("aerocuda", 35, 18);

    // South Skyforge Mini-Boss: Captain Construct
    list.push({
      id: "sky_captain",
      kind: "captain_construct",
      x: 21.5 * TILE_SIZE,
      y: 30.0 * TILE_SIZE,
      vx: 0,
      vy: 0,
      radius: 17,
      hp: 30,
      maxHp: 30,
      speed: 96,
      dmg: 4,
      hitFlash: 0,
      stunTimer: 0,
      windupTimer: 0,
      attackCooldown: 0,
      flies: false
    });

    // West Timber Crag & NE Ziggurat & Far-East Construct Citadel!
    spawnSky("soldier_construct", 7, 34);
    spawnSky("aerocuda", 9, 37);
    spawnSky("soldier_construct", 56, 19);
    spawnSky("soldier_construct", 64, 18);
    spawnSky("aerocuda", 61, 6);
    spawnSky("keese", 56, 6);
    spawnSky("soldier_construct", 44, 48);
    spawnSky("soldier_construct", 58, 49);
    spawnSky("aerocuda", 50, 56);
    list.push({
      id: "sky_citadel_captain",
      kind: "captain_construct",
      x: 68.5 * TILE_SIZE,
      y: 21.0 * TILE_SIZE,
      vx: 0,
      vy: 0,
      radius: 18,
      hp: 42,
      maxHp: 42,
      speed: 102,
      dmg: 5,
      bossName: "Citadel Captain III",
      bossColor: "#4ff2c4",
      rangedKind: "gloom_orb",
      fireRate: 2.2,
      fireTimer: 1.4,
      hitFlash: 0,
      stunTimer: 0,
      windupTimer: 0,
      attackCooldown: 0,
      flies: false
    });

    return list;
  }

  function createGanondorf() {
    return {
      x: 21.5 * TILE_SIZE,
      y: 3.3 * TILE_SIZE,
      vx: 0,
      vy: 0,
      radius: 20,
      hp: 72,
      maxHp: 72,
      visible: false,
      active: false,
      facingAngle: Math.PI / 2,
      state: "stalk",
      stateTimer: 1.5,
      dashAngle: Math.PI / 2,
      dashGhosts: [],
      hitFlash: 0,
      stunTimer: 0,
      waveCount: 0,
      isFinaleForm: false
    };
  }

  function getPropSolidRadius(p) {
    if (!p) return 0;
    switch (p.type) {
      case "pot": return p.broken ? 0 : 11;
      case "ore": return p.broken ? 0 : 15;
      case "brazier": return 12;
      case "crystal": return 13;
      case "dungeon_switch": return 13;
      case "tablet": return 14;
      case "chest": return 15;
      case "cooking_pot": return 18;
      case "shrine":
      case "blessing_altar":
      case "god_trace": return 20;
      case "zonai_dispenser": return 24;
      case "tower": return 26;
      case "pyramid": return Math.round(38 * (p.scale || 1.25));
      default: return 0;
    }
  }

  function pushOutCircle(actor, ox, oy, oRad, actorRad) {
    if (oRad <= 0) return;
    const minD = actorRad + oRad;
    const dx = actor.x - ox;
    const dy = actor.y - oy;
    const distSq = dx * dx + dy * dy;
    if (distSq >= minD * minD) return;
    const dist = Math.sqrt(distSq);
    if (dist > 0.001) {
      const push = minD - dist;
      actor.x += (dx / dist) * push;
      actor.y += (dy / dist) * push;
    } else {
      actor.y += minD;
    }
  }

  function resolveSolidPropsAndActors(game, actor, actorRad, isLink = false) {
    for (const p of game.map.props) {
      const pr = getPropSolidRadius(p);
      if (pr > 0) pushOutCircle(actor, p.x, p.y, pr, actorRad);
    }
    if (!isLink) return;
    if (game.map.npcs) {
      for (const npc of game.map.npcs) {
        pushOutCircle(actor, npc.x, npc.y, npc.radius || 14, actorRad);
      }
    }
    for (const s of game.sages) {
      pushOutCircle(actor, s.x, s.y, s.radius || 13, actorRad);
    }
    for (const sum of game.summons) {
      if (sum.kind === "construct" || sum.kind === "wolf") {
        pushOutCircle(actor, sum.x, sum.y, sum.radius || 12, actorRad);
      }
    }
    if (game.zonai && game.zonai.vehicles) {
      for (const v of game.zonai.vehicles) {
        if (actor.mountedVehicleId !== v.id && (v.flyZ || 0) < 3.5) {
          pushOutCircle(actor, v.x, v.y, 20, actorRad);
        }
      }
    }
    if (actor.dashTimer <= 0) {
      for (const e of game.enemies) {
        if (e.hp > 0 && !e.flies) {
          pushOutCircle(actor, e.x, e.y, e.radius || 13, actorRad);
        }
      }
      if (game.ganondorf && game.ganondorf.visible && game.ganondorf.active && game.ganondorf.hp > 0) {
        pushOutCircle(actor, game.ganondorf.x, game.ganondorf.y, game.ganondorf.radius || 20, actorRad);
      }
    }
  }

  function getMoveInputVector(game) {
    let rawX = 0;
    let rawY = 0;
    if (game.keys["KeyW"] || (!game.use3D && game.keys["ArrowUp"])) rawY -= 1;
    if (game.keys["KeyS"] || (!game.use3D && game.keys["ArrowDown"])) rawY += 1;
    if (game.keys["KeyA"] || (!game.use3D && game.keys["ArrowLeft"])) rawX -= 1;
    if (game.keys["KeyD"] || (!game.use3D && game.keys["ArrowRight"])) rawX += 1;

    if (rawX === 0 && rawY === 0) return { mx: 0, my: 0, moving: false };
    const len = Math.hypot(rawX, rawY);
    rawX /= len;
    rawY /= len;

    if (game.use3D && game.camera && game.camera.yaw) {
      // Transform input relative to 3D camera yaw (W = forward along view)
      const cy = Math.cos(game.camera.yaw);
      const sy = Math.sin(game.camera.yaw);
      const fwdX = sy;
      const fwdY = -cy;
      const rightX = cy;
      const rightY = sy;
      const fwdAmt = -rawY;
      const mx = rightX * rawX + fwdX * fwdAmt;
      const my = rightY * rawX + fwdY * fwdAmt;
      const wlen = Math.hypot(mx, my) || 1;
      return { mx: mx / wlen, my: my / wlen, moving: true };
    }
    return { mx: rawX, my: rawY, moving: true };
  }

  function updateLink(game, dt) {
    const link = game.link;
    if (link.wakingTimer > 0) {
      link.wakingTimer = Math.max(0, link.wakingTimer - dt);
      return;
    }

    if (link.invulnTimer > 0) link.invulnTimer = Math.max(0, link.invulnTimer - dt);
    if (link.dashCooldown > 0) link.dashCooldown = Math.max(0, link.dashCooldown - dt);
    if (link.attackCooldown > 0) link.attackCooldown = Math.max(0, link.attackCooldown - dt);
    if (link.bowCooldown > 0) link.bowCooldown = Math.max(0, link.bowCooldown - dt);
    if (link.bowDrawing && link.wakingTimer <= 0 && !link.shielding) {
      const bowDef = getBowDef(game);
      link.bowCharge = Math.min(1.0, (link.bowCharge || 0) + dt * (bowDef.chargeRate || 1.55));
    }
    if (link.parryWindow > 0) link.parryWindow = Math.max(0, link.parryWindow - dt);
    if (link.comboResetTimer > 0) {
      link.comboResetTimer -= dt;
      if (link.comboResetTimer <= 0) link.comboStep = 0;
    }

    // Update dash ghosts
    for (let i = link.dashGhosts.length - 1; i >= 0; i--) {
      link.dashGhosts[i].alpha -= dt * 4.5;
      if (link.dashGhosts[i].alpha <= 0) link.dashGhosts.splice(i, 1);
    }

    // Aim straight along First-Person view yaw, or toward mouse in Top/3rd-person!
    if (game.use3D && game.camera && game.camera.mode === "first") {
      link.facingAngle = (game.camera.yaw || 0) - Math.PI * 0.5;
    } else if (game.mouse.hasMoved) {
      link.facingAngle = Math.atan2(game.mouse.worldY - link.y, game.mouse.worldX - link.x);
    }

    // Divine Energy regeneration (boosted by Zelda's Vow)
    const energyRate = game.activeVows.has("zelda") ? 19 : 14;
    link.energy = Math.min(link.maxEnergy, link.energy + energyRate * dt);

    // Sidon passive tide healing if hurt
    if (game.activeVows.has("sidon") && link.hp < link.maxHp) {
      link.sidonHealTimer += dt;
      if (link.sidonHealTimer >= 9.5) {
        link.sidonHealTimer = 0;
        link.hp = Math.min(link.maxHp, link.hp + 2);
        game.spawnFloatingText(link.x, link.y - 24, "+1/2 Heart (Sidon)", "#ff7285");
      }
    } else {
      link.sidonHealTimer = 0;
    }

    // Movement input (camera-relative WASD in 3D; WASD + Arrows fallback in 2D)
    // Skip foot movement when riding a steered Zonai Vehicle (ZonaiSystem steers vehicle instead!)
    const { mx, my, moving } = getMoveInputVector(game);
    if (moving && !game.mouse.hasMoved && !link.mountedVehicleId) {
      link.facingAngle = Math.atan2(my, mx);
    }

    const prevX = link.x;
    const prevY = link.y;

    if (link.mountedVehicleId) {
      const stamBase = link.exhausted ? 24 : 36;
      const stamRegen = game.activeVows.has("sonia") ? stamBase * 1.4 : stamBase;
      link.stamina = Math.min(link.maxStamina, link.stamina + stamRegen * dt);
      if (link.exhausted && link.stamina >= 35) link.exhausted = false;
      link.speedBuffTimer = Math.max(0, (link.speedBuffTimer || 0) - dt);
      link.attackBuffTimer = Math.max(0, (link.attackBuffTimer || 0) - dt);
    } else if (link.flying) {
      link.flyZ = Math.min(18, link.flyZ + 96 * dt);
      const drain = game.activeVows.has("tulin") ? 8 : 11;
      link.stamina = Math.max(0, link.stamina - drain * dt);
      const flySpeed = game.activeVows.has("tulin") ? 268 : 246;
      if (moving) {
        link.x += mx * flySpeed * dt;
        link.y += my * flySpeed * dt;
      }
      if (Math.random() < 0.35) {
        game.particles.push({
          x: link.x + (Math.random() - 0.5) * 16,
          y: link.y - link.flyZ + 6,
          vx: -mx * 24,
          vy: -my * 24 + 12,
          size: 2.2,
          color: "#a8fff0",
          life: 0.35,
          maxLife: 0.35
        });
      }
      if (link.stamina <= 0.5) {
        link.exhausted = true;
        link.flying = false;
        game.spawnFloatingText(link.x, link.y - 32, "Out of Stamina!", "#ff708c");
      }
    } else {
      link.flyZ = Math.max(0, link.flyZ - 115 * dt);
      // Dash active
      if (link.dashTimer > 0) {
        link.dashTimer -= dt;
        const dashSpeed = 525;
        link.x += Math.cos(link.dashAngle) * dashSpeed * dt;
        link.y += Math.sin(link.dashAngle) * dashSpeed * dt;
        if (Math.random() < 0.75) {
          link.dashGhosts.push({ x: link.x, y: link.y, angle: link.facingAngle, alpha: 1 });
        }
      } else {
        // Regenerate Stamina when not dashing or flying (boosted by Sonia's Vow)
        const stamBase = link.exhausted ? 24 : 36;
        const stamRegen = game.activeVows.has("sonia") ? stamBase * 1.4 : stamBase;
        link.stamina = Math.min(link.maxStamina, link.stamina + stamRegen * dt);
        if (link.exhausted && link.stamina >= 35) {
          link.exhausted = false;
        }

        let speedBase = game.activeVows.has("tulin") ? 228 : 206;
        if (game.activeVows.has("paya")) speedBase += 22;
        if ((link.speedBuffTimer || 0) > 0) speedBase *= 1.24;
        link.speedBuffTimer = Math.max(0, (link.speedBuffTimer || 0) - dt);
        link.attackBuffTimer = Math.max(0, (link.attackBuffTimer || 0) - dt);
        const speed = link.shielding ? speedBase * 0.58 : link.bowDrawing ? speedBase * 0.68 : link.spinCharge > 0.2 ? speedBase * 0.72 : speedBase;
        if (moving) {
          link.x += mx * speed * dt;
          link.y += my * speed * dt;
        }
      }
    }

      // Resolve solid object/entity collisions & tile collision (flying or mounted vehicles manage their own ground/flight safety)
      if (!link.mountedVehicleId) {
        if (!link.flying) {
          resolveSolidPropsAndActors(game, link, link.radius, true);
        }
        const resolved = game.map.resolveCircleCollision(link.x, link.y, link.radius, link.flying);
        link.x = resolved.x;
        link.y = resolved.y;

        // Safe ground tracking & void updraft rescue if landing over void/lava
        const curTilePos = game.map.worldToTile(link.x, link.y);
        const curTile = game.map.getTile(curTilePos.tx, curTilePos.ty);
        if (
          !link.flying &&
          (curTile === TILE.FLOOR ||
            curTile === TILE.DAIS ||
            curTile === TILE.BRIDGE ||
            curTile === TILE.SKY_GRASS ||
            curTile === TILE.FOREST_GRASS ||
            curTile === TILE.SAND ||
            curTile === TILE.ROAD ||
            curTile === TILE.VOLCANIC ||
            curTile === TILE.SNOW ||
            curTile === TILE.HIGHLAND)
        ) {
          link.lastSafeX = link.x;
          link.lastSafeY = link.y;
        } else if (
          !link.flying &&
          link.flyZ <= 1 &&
          (curTile === TILE.SKY_VOID || curTile === TILE.CHASM || curTile === TILE.WATER || curTile === TILE.LAVA)
        ) {
          link.x = link.lastSafeX;
          link.y = link.lastSafeY;
          game.spawnBurst(link.x, link.y, curTile === TILE.LAVA ? "#ff7733" : "#4ff2c4", 16);
          game.spawnFloatingText(link.x, link.y - 26, curTile === TILE.LAVA ? "Lava Burn!" : "Updraft Rescue!", "#4ff2c4");
          if (curTile === TILE.LAVA) {
            game.damageLink(2, link.x, link.y, 0, true);
          }
        }
      }

    const movedStep = Math.hypot(link.x - prevX, link.y - prevY);
    link.isMoving = (moving || link.dashTimer > 0) && movedStep > Math.max(0.04, dt * 18);
    if (link.isMoving) {
      const prevStepIdx = Math.floor((link.walkPhase || 0) / Math.PI);
      link.walkPhase += dt * 13;
      const nextStepIdx = Math.floor(link.walkPhase / Math.PI);
      if (!link.flying && nextStepIdx !== prevStepIdx) {
        window.ZeldaAudio.footstep();
      }
    }
    if (movedStep > 0) {
      link.distanceMoved = (link.distanceMoved || 0) + movedStep;
      if (link.distanceMoved >= 36) {
        game.markTutorial("move");
      }
    }

    // Spin attack charging
    if (game.attackHeld && link.attackTimer <= 0 && !link.shielding) {
      link.spinCharge += dt;
    }

    // Active Sword Swing Hitbox
    if (link.attackTimer > 0) {
      link.attackTimer -= dt;
      checkSwordHits(game);
    }

    // Check Gloom floor damage
    const { tx, ty } = game.map.worldToTile(link.x, link.y);
    if (game.map.getTile(tx, ty) === TILE.GLOOM && link.dashTimer <= 0) {
      link.gloomTickTimer += dt;
      if (link.gloomTickTimer >= 0.75) {
        link.gloomTickTimer = 0;
        game.damageLink(1, link.x, link.y, 0, true);
      }
    } else {
      link.gloomTickTimer = 0;
    }

    // Pickups collection & Wind Updraft boost when flying
    if (link.flying) {
      for (const p of game.map.props) {
        if (p.type === "updraft" && Math.hypot(p.x - link.x, p.y - link.y) < 48) {
          link.stamina = Math.min(link.maxStamina, link.stamina + 62 * dt);
          link.exhausted = false;
          if (Math.random() < 0.28) {
            game.spawnBurst(link.x, link.y, "#7effe8", 3);
          }
        }
      }
    }

    for (let i = game.pickups.length - 1; i >= 0; i--) {
      const p = game.pickups[i];
      if (Math.hypot(p.x - link.x, p.y - link.y) < 28) {
        if (p.kind === "rupee") {
          game.rupees += p.value;
          game.spawnFloatingText(p.x, p.y - 14, `+${p.value} Rupee`, "#42e88b");
          window.ZeldaAudio.pickupRupee();
        } else if (p.kind === "heart") {
          link.hp = Math.min(link.maxHp, link.hp + 4);
          game.spawnFloatingText(p.x, p.y - 14, "+1 Heart", "#ff5c7c");
          window.ZeldaAudio.pickupHeart();
        } else if (p.kind === "arrows") {
          link.arrows = (link.arrows || 0) + (p.value || 5);
          game.spawnFloatingText(p.x, p.y - 14, `+${p.value || 5} Arrows`, "#ffe270");
          window.ZeldaAudio.pickupRupee();
        } else if (p.kind === "heart_container") {
          link.maxHp += 4;
          link.hp = link.maxHp;
          game.spawnFloatingText(p.x, p.y - 18, "Heart Container!", "#f4d57a");
          game.showToast("Obtained a Heart Container! Max Hearts increased.");
          window.ZeldaAudio.chestFanfare();
        }
        game.pickups.splice(i, 1);
      }
    }
  }

  function triggerDash(game) {
    const link = game.link;
    if (link.wakingTimer > 0 || link.dashTimer > 0 || link.dashCooldown > 0 || link.exhausted) return;

    const cost = game.activeVows.has("tulin") ? 18 : 26;
    if (link.stamina < cost) {
      link.exhausted = true;
      return;
    }

    const { mx, my, moving } = getMoveInputVector(game);

    link.dashAngle = moving ? Math.atan2(my, mx) : link.facingAngle;
    link.stamina -= cost;
    if (link.stamina <= 1) link.exhausted = true;
    link.dashTimer = 0.17;
    link.dashCooldown = 0.22;
    link.invulnTimer = Math.max(link.invulnTimer, game.activeVows.has("sonia") ? 0.34 : 0.22);
    game.spawnBurst(link.x, link.y, "#4ff2c4", 8);
    window.ZeldaAudio.dash();
    game.markTutorial("dash");
  }

  function triggerMasterSword(game, isSpin = false) {
    const link = game.link;
    if (link.wakingTimer > 0 || link.attackTimer > 0 || link.attackCooldown > 0) return;

    const w = getMeleeDef(game);
    link.shielding = false;
    link.isSpinAttack = isSpin;
    link.attackDuration = w.style === "club" ? (isSpin ? 0.38 : 0.25) : (isSpin ? 0.34 : 0.20);
    link.attackTimer = link.attackDuration;
    link.attackCooldown = isSpin ? (w.cooldown || 0.16) + 0.12 : (w.cooldown || 0.16);
    link.hitTargetsThisSwing.clear();
    game.markTutorial("sword");

    if (isSpin) {
      window.ZeldaAudio.spinAttack();
      game.spawnShockwave(link.x, link.y, 78, game.activeVows.has("riju") ? "#f8e05a" : (w.color || "#4ff2c4"), 4);
      if (game.activeVows.has("riju") || w.shockArc) {
        game.spawnBurst(link.x, link.y, "#f8e05a", 18);
      }
    } else {
      window.ZeldaAudio.swordSlash(link.comboStep);
      link.comboStep = (link.comboStep + 1) % 3;
      link.comboResetTimer = 0.78;

      if (w.windWave && link.comboStep === 0) {
        game.projectiles.push({
          kind: "sword_beam",
          fromPlayer: true,
          x: link.x + Math.cos(link.facingAngle) * 20,
          y: link.y + Math.sin(link.facingAngle) * 20,
          vx: Math.cos(link.facingAngle) * 420,
          vy: Math.sin(link.facingAngle) * 420,
          angle: link.facingAngle,
          dmg: (w.dmg || 4.8) * 0.72,
          life: 0.65
        });
        window.ZeldaAudio.swordBeam();
      } else if (w.id === "master_sword" && !link.swordBroken && link.hp >= link.maxHp) {
        // Master Sword Beam at Full Hearts (only while intact / reforged!)
        game.projectiles.push({
          kind: "sword_beam",
          fromPlayer: true,
          x: link.x + Math.cos(link.facingAngle) * 20,
          y: link.y + Math.sin(link.facingAngle) * 20,
          vx: Math.cos(link.facingAngle) * 460,
          vy: Math.sin(link.facingAngle) * 460,
          angle: link.facingAngle,
          dmg: (w.dmg || 4.5) * 0.68,
          life: 0.78
        });
        window.ZeldaAudio.swordBeam();
      }
    }
  }

  function checkSwordHits(game) {
    const link = game.link;
    const w = getMeleeDef(game);
    const isSpin = link.isSpinAttack;
    const reach = (w.reach || 56) + (isSpin ? 14 : 0);
    const comboMult = isSpin ? (game.activeVows.has("riju") ? 1.55 : 1.38) : link.comboStep === 0 ? 1.24 : 1.0;
    let dmg = (w.dmg || 2.8) * comboMult;
    if (game.activeVows.has("yunobo")) dmg *= 1.25;
    if (game.flags && game.flags.dinPowerBoost) dmg *= 1.2;
    if ((link.attackBuffTimer || 0) > 0) dmg *= 1.35;
    const knock = w.knockback || 210;
    const stunDur = (w.stun || 0) + (isSpin ? 0.25 : 0);
    const ignoreArmor = Boolean(isSpin || w.crushesArmor);

    const inSwordArc = (tx, ty, extraRadius = 0) => {
      const dx = tx - link.x;
      const dy = ty - link.y;
      const dist = Math.hypot(dx, dy);
      if (dist > reach + extraRadius) return false;
      if (isSpin) return true;
      const ang = Math.atan2(dy, dx);
      let diff = ang - link.facingAngle;
      if (Number.isFinite(diff)) {
        diff = (((diff + Math.PI) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
      } else {
        diff = 0;
      }
      return Math.abs(diff) <= 1.28;
    };

    // Heavy Smashers (Boulder Breaker / Lynel Crusher) shatter Cracked Rock walls on swing!
    if (w.shattersRock) {
      const hitPtX = link.x + Math.cos(link.facingAngle) * (reach * 0.65);
      const hitPtY = link.y + Math.sin(link.facingAngle) * (reach * 0.65);
      const { tx: rtx, ty: rty } = game.map.worldToTile(hitPtX, hitPtY);
      const fallbackTile = game.map.region === "sky_islands" ? TILE.SKY_GRASS : TILE.FLOOR;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          if (game.map.getTile(rtx + dx, rty + dy) === TILE.CRACKED_ROCK) {
            const c = game.map.tileCenter(rtx + dx, rty + dy);
            if (Math.hypot(c.x - link.x, c.y - link.y) <= reach + 24) {
              const base = game.map.baseTiles[rty + dy][rtx + dx];
              game.map.setTile(rtx + dx, rty + dy, base === TILE.CRACKED_ROCK ? fallbackTile : base, true);
              game.spawnBurst(c.x, c.y, "#ffb44d", 16);
              window.ZeldaAudio.terraform("quake");
            }
          }
        }
      }
    }

    // Hit Pots & Ore Veins
    for (const p of game.map.props) {
      if (p.type === "pot" && !p.broken && inSwordArc(p.x, p.y, 10)) {
        p.broken = true;
        game.spawnBurst(p.x, p.y, "#c28658", 12);
        window.ZeldaAudio.hitEnemy();
        const roll = Math.random();
        if (roll < 0.26) {
          const potFoods = ["hearty_apple", "hylian_shroom", "courser_honey", "endura_carrot", "mighty_banana", "sunshroom"];
          const fid = potFoods[Math.floor(Math.random() * potFoods.length)];
          game.inventory[fid] = (game.inventory[fid] || 0) + 1;
          const fn = window.ZeldaData.ITEMS[fid] ? window.ZeldaData.ITEMS[fid].name : fid;
          game.spawnFloatingText(p.x, p.y - 16, `+1 ${fn}`, "#80f28b");
        } else if (roll < 0.44) {
          game.pickups.push({ kind: "arrows", x: p.x, y: p.y, value: 5 });
        } else if (roll < 0.70) {
          game.pickups.push({ kind: "heart", x: p.x, y: p.y });
        } else {
          game.pickups.push({ kind: "rupee", x: p.x, y: p.y, value: Math.random() < 0.35 ? 5 : 1 });
        }
      } else if (p.type === "dungeon_switch" && !p.activated && inSwordArc(p.x, p.y, 16)) {
        if (game.activateDungeonSwitch) game.activateDungeonSwitch(p);
      } else if (p.type === "ore" && !p.broken && inSwordArc(p.x, p.y, 12)) {
        p.broken = true;
        game.spawnBurst(p.x, p.y, "#4ff2c4", 18);
        window.ZeldaAudio.hitEnemy();
        game.pickups.push({ kind: "rupee", x: p.x - 8, y: p.y, value: 5 });
        game.pickups.push({ kind: "rupee", x: p.x + 8, y: p.y, value: Math.random() < 0.4 ? 20 : 5 });
        link.energy = Math.min(link.maxEnergy, link.energy + 25);
      }
    }

    // Strike Ancient Bombs to detonate instantly!
    for (const s of game.summons) {
      if (s.kind === "bomb" && !link.hitTargetsThisSwing.has(s.id) && inSwordArc(s.x, s.y, 10)) {
        link.hitTargetsThisSwing.add(s.id);
        s.life = 0.01;
      }
    }

    // Reflect Ganondorf Gloom Orbs (Dead Man's Volley!)
    for (const proj of game.projectiles) {
      if (proj.kind === "gloom_orb" && !proj.reflected && inSwordArc(proj.x, proj.y, 16)) {
        proj.reflected = true;
        proj.fromPlayer = true;
        const target = game.ganondorf && game.ganondorf.visible ? game.ganondorf : null;
        const ang = target ? Math.atan2(target.y - proj.y, target.x - proj.x) : link.facingAngle;
        const speed = 380;
        proj.vx = Math.cos(ang) * speed;
        proj.vy = Math.sin(ang) * speed;
        proj.life = 2.5;
        game.spawnBurst(proj.x, proj.y, "#4ff2c4", 12);
        game.spawnFloatingText(proj.x, proj.y - 16, "Deflected!", "#4ff2c4");
        window.ZeldaAudio.shieldBlock(true);
      }
    }

    // Hit Enemies
    for (const e of game.enemies) {
      if (e.hp <= 0 || link.hitTargetsThisSwing.has(e.id)) continue;
      if (inSwordArc(e.x, e.y, e.radius)) {
        link.hitTargetsThisSwing.add(e.id);
        game.damageEnemy(e, dmg, Math.atan2(e.y - link.y, e.x - link.x), knock, stunDur, ignoreArmor);
        if (w.energyGain) {
          link.energy = Math.min(link.maxEnergy, link.energy + w.energyGain);
        }
        if (w.shockArc && (isSpin || link.comboStep === 0)) {
          let zapped = 0;
          for (const o of game.enemies) {
            if (o.id !== e.id && o.hp > 0 && Math.hypot(o.x - e.x, o.y - e.y) < 110 && zapped < 2) {
              zapped += 1;
              game.damageEnemy(o, dmg * 0.45, Math.atan2(o.y - e.y, o.x - e.x), 90, 0.45, true);
              game.spawnBurst(o.x, o.y, "#f8e05a", 8);
            }
          }
        }
      }
    }

    // Hit Ganondorf
    if (
      game.ganondorf &&
      game.ganondorf.visible &&
      game.ganondorf.active &&
      !link.hitTargetsThisSwing.has("ganondorf") &&
      inSwordArc(game.ganondorf.x, game.ganondorf.y, game.ganondorf.radius)
    ) {
      link.hitTargetsThisSwing.add("ganondorf");
      game.damageGanondorf(dmg, Math.atan2(game.ganondorf.y - link.y, game.ganondorf.x - link.x), Math.min(180, knock * 0.65));
      if (w.energyGain) {
        link.energy = Math.min(link.maxEnergy, link.energy + w.energyGain);
      }
    }
  }

  function updateSages(game, dt) {
    for (const s of game.sages) {
      const dx = s.targetX - s.x;
      const dy = s.targetY - s.y;
      const dist = Math.hypot(dx, dy);
      if (dist > 3) {
        const step = Math.min(dist, 165 * dt);
        s.x += (dx / dist) * step;
        s.y += (dy / dist) * step;
      }
    }
  }

  function updateSummons(game, dt) {
    const findNearestTarget = (sx, sy) => {
      let best = null;
      let bestDist = Infinity;
      for (const e of game.enemies) {
        if (e.hp <= 0) continue;
        const d = Math.hypot(e.x - sx, e.y - sy);
        if (d < bestDist) {
          best = e;
          bestDist = d;
        }
      }
      if (game.ganondorf && game.ganondorf.visible && game.ganondorf.active && game.ganondorf.hp > 0) {
        const d = Math.hypot(game.ganondorf.x - sx, game.ganondorf.y - sy);
        if (d < bestDist) {
          best = game.ganondorf;
          bestDist = d;
        }
      }
      return { target: best, dist: bestDist };
    };

    for (let i = game.summons.length - 1; i >= 0; i--) {
      const s = game.summons[i];
      s.life -= dt;

      if (s.kind === "bomb") {
        if (s.life <= 0) {
          detonateBomb(game, s);
          game.summons.splice(i, 1);
        }
        continue;
      }

      if (s.life <= 0) {
        game.spawnBurst(s.x, s.y, "#4ff2c4", 10);
        game.summons.splice(i, 1);
        continue;
      }

      if (s.kind === "beacon") {
        s.healTick -= dt;
        if (s.healTick <= 0) {
          s.healTick = 1.6;
          if (Math.hypot(game.link.x - s.x, game.link.y - s.y) < 80 && game.link.hp < game.link.maxHp) {
            game.link.hp = Math.min(game.link.maxHp, game.link.hp + 1);
            game.spawnFloatingText(game.link.x, game.link.y - 20, "+Heart", "#f6df87");
          }
          // Light pulse repels close shadow foes
          for (const e of game.enemies) {
            if (e.hp > 0 && Math.hypot(e.x - s.x, e.y - s.y) < 80) {
              game.damageEnemy(e, 1.5, Math.atan2(e.y - s.y, e.x - s.x), 180);
            }
          }
        }
        continue;
      }

      if (s.swingTimer > 0) s.swingTimer = Math.max(0, s.swingTimer - dt);
      s.isMoving = false;

      // Construct or Spirit Wolf AI
      s.cooldown -= dt;
      const { target, dist } = findNearestTarget(s.x, s.y);
      if (target && dist < 340) {
        const ang = Math.atan2(target.y - s.y, target.x - s.x);
        s.facingAngle = ang;
        const speed = s.kind === "wolf" ? 185 : 118;
        if (dist > 34) {
          s.x += Math.cos(ang) * speed * dt;
          s.y += Math.sin(ang) * speed * dt;
          s.vx = Math.cos(ang) * speed;
          s.vy = Math.sin(ang) * speed;
          s.isMoving = true;
        }
        if (s.cooldown <= 0) {
          if (s.kind === "construct" && dist <= 220) {
            s.cooldown = 0.95;
            s.swingTimer = 0.28;
            if (dist <= 48) {
              if (target === game.ganondorf) game.damageGanondorf(2.2 * s.attackBoost, ang, 70);
              else game.damageEnemy(target, 2.5 * s.attackBoost, ang, 140);
            } else {
              game.projectiles.push({
                kind: "construct_bolt",
                fromPlayer: true,
                x: s.x,
                y: s.y,
                vx: Math.cos(ang) * 320,
                vy: Math.sin(ang) * 320,
                dmg: 1.8 * s.attackBoost,
                life: 1.1
              });
            }
          } else if (s.kind === "wolf" && dist <= 52) {
            s.cooldown = 0.65;
            s.swingTimer = 0.26;
            if (target === game.ganondorf) game.damageGanondorf(2.0 * s.attackBoost, ang, 90);
            else game.damageEnemy(target, 2.2 * s.attackBoost, ang, 175);
            game.spawnBurst(target.x, target.y, "#7dd4ff", 7);
          }
        }
      } else {
        // Follow near Link
        const dLink = Math.hypot(game.link.x - s.x, game.link.y - s.y);
        if (dLink > 68) {
          const ang = Math.atan2(game.link.y - s.y, game.link.x - s.x);
          s.facingAngle = ang;
          const speed = s.kind === "wolf" ? 165 : 115;
          s.x += Math.cos(ang) * speed * dt;
          s.y += Math.sin(ang) * speed * dt;
          s.vx = Math.cos(ang) * speed;
          s.vy = Math.sin(ang) * speed;
          s.isMoving = true;
        } else {
          s.vx = (s.vx || 0) * 0.8;
          s.vy = (s.vy || 0) * 0.8;
        }
      }

      const resolved = game.map.resolveCircleCollision(s.x, s.y, s.radius);
      s.x = resolved.x;
      s.y = resolved.y;
    }
  }

  function detonateBomb(game, bomb) {
    const dmg = game.activeVows.has("yunobo") ? 8.5 : 7;
    game.spawnBurst(bomb.x, bomb.y, "#ffb44d", 28);
    game.spawnBurst(bomb.x, bomb.y, "#ff5c4d", 14);
    game.spawnShockwave(bomb.x, bomb.y, 108, "#ffb44d", 4);
    game.hitstopTimer = 0.035;
    game.camera.shake = Math.max(game.camera.shake, 0.55);
    window.ZeldaAudio.terraform("quake");

    // Shatter nearby CRACKED_ROCK tiles, pots & ore veins
    const { tx, ty } = game.map.worldToTile(bomb.x, bomb.y);
    const rockFallback = game.map.region === "sky_islands" ? TILE.SKY_GRASS : TILE.FLOOR;
    for (let dy = -2; dy <= 2; dy++) {
      for (let dx = -2; dx <= 2; dx++) {
        if (game.map.getTile(tx + dx, ty + dy) === TILE.CRACKED_ROCK) {
          const c = game.map.tileCenter(tx + dx, ty + dy);
          if (Math.hypot(c.x - bomb.x, c.y - bomb.y) < 98) {
            const base = game.map.baseTiles[ty + dy][tx + dx];
            game.map.setTile(tx + dx, ty + dy, base === TILE.CRACKED_ROCK ? rockFallback : base, true);
            game.spawnBurst(c.x, c.y, "#e4c36d", 14);
          }
        }
      }
    }

    for (const p of game.map.props) {
      if (p.type === "pot" && !p.broken && Math.hypot(p.x - bomb.x, p.y - bomb.y) < 88) {
        p.broken = true;
        game.spawnBurst(p.x, p.y, "#c28658", 10);
        game.pickups.push({ kind: "rupee", x: p.x, y: p.y, value: 5 });
      } else if (p.type === "ore" && !p.broken && Math.hypot(p.x - bomb.x, p.y - bomb.y) < 92) {
        p.broken = true;
        game.spawnBurst(p.x, p.y, "#4ff2c4", 16);
        game.pickups.push({ kind: "rupee", x: p.x, y: p.y, value: 20 });
      }
    }

    for (const e of game.enemies) {
      if (e.hp > 0 && Math.hypot(e.x - bomb.x, e.y - bomb.y) < 95) {
        game.damageEnemy(e, dmg, Math.atan2(e.y - bomb.y, e.x - bomb.x), 240, 0.8, true);
      }
    }
    if (game.ganondorf && game.ganondorf.visible && game.ganondorf.active) {
      if (Math.hypot(game.ganondorf.x - bomb.x, game.ganondorf.y - bomb.y) < 98) {
        game.damageGanondorf(dmg * 0.75, Math.atan2(game.ganondorf.y - bomb.y, game.ganondorf.x - bomb.x), 150);
      }
    }
  }

  function updateEnemies(game, dt) {
    for (let idx = 0; idx < game.enemies.length; idx++) {
      const e = game.enemies[idx];
      if (e.hp <= 0) continue;
      if (e.hitFlash > 0) e.hitFlash -= dt;
      if (e.attackCooldown > 0) e.attackCooldown -= dt;
      if (e.castTimer > 0) e.castTimer = Math.max(0, e.castTimer - dt);
      e.isMoving = false;
      e.moveSpeed = 0;

      // Like Like alternating shell/vulnerable pearl weak-spot cycle
      if (e.kind === "like_like") {
        e.cycleTimer = (e.cycleTimer ?? (e.x * 0.01) % 3) + dt;
        const mod = e.cycleTimer % 4.2;
        if (mod > 2.3) {
          e.armored = false;
          e.vulnerableTimer = Math.max(0.05, 4.2 - mod);
        } else {
          e.armored = true;
          e.vulnerableTimer = 0;
        }
      }

      // Evermean ambush tree awakening when Link approaches or hits it!
      if (e.kind === "evermean" && e.disguised) {
        const dLink = Math.hypot(game.link.x - e.x, game.link.y - e.y);
        if (dLink < 135 || e.hp < e.maxHp) {
          e.disguised = false;
          e.facingAngle = Math.atan2(game.link.y - e.y, game.link.x - e.x);
          e.stunTimer = 0.35;
          game.spawnBurst(e.x, e.y, "#4ea854", 18);
          game.spawnShockwave(e.x, e.y, 76, "#56f275", 3);
          game.spawnFloatingText(e.x, e.y - 26, "Evermean Ambush!", "#ff5b7e");
          window.ZeldaAudio.hitEnemy();
        }
        continue;
      }

      if (e.stunTimer > 0) {
        e.stunTimer -= dt;
        e.windupTimer = 0;
        e.x += e.vx * dt;
        e.y += e.vy * dt;
        e.vx *= 0.85;
        e.vy *= 0.85;
        const r = game.map.resolveCircleCollision(e.x, e.y, e.radius, e.flies);
        e.x = r.x;
        e.y = r.y;
        continue;
      }

      // Target nearest summon (if close) or Link
      let target = game.link;
      let bestDist = Math.hypot(game.link.x - e.x, game.link.y - e.y);
      for (const s of game.summons) {
        if (s.kind === "wolf" || s.kind === "construct") {
          const sd = Math.hypot(s.x - e.x, s.y - e.y);
          if (sd < bestDist * 0.75) {
            target = s;
            bestDist = sd;
          }
        }
      }

      if (bestDist < 360) {
        const ang = Math.atan2(target.y - e.y, target.x - e.x);
        e.facingAngle = ang;

        // Soft separation from adjacent enemies so packs flank cleanly instead of overlapping
        let sepX = 0, sepY = 0;
        for (let j = 0; j < game.enemies.length; j++) {
          if (j === idx) continue;
          const o = game.enemies[j];
          if (o.hp <= 0) continue;
          const dx = e.x - o.x, dy = e.y - o.y;
          const minD = e.radius + o.radius + 6;
          if (Math.abs(dx) < minD && Math.abs(dy) < minD) {
            const d = Math.hypot(dx, dy);
            if (d > 0.1 && d < minD) {
              const push = (minD - d) / minD;
              sepX += (dx / d) * push * 88;
              sepY += (dy / d) * push * 88;
            }
          }
        }

        // Handle active melee wind-up telegraph + strike lunge before impact!
        if ((e.windupTimer || 0) > 0) {
          e.windupTimer -= dt;
          if (e.windupTimer <= 0) {
            const strikeDur = e.kind === "lizalfos" || e.kind === "shard_boss" || e.kind === "lynel" ? 0.8 : 0.95;
            e.attackDuration = strikeDur;
            e.attackCooldown = strikeDur;
            const lunge = e.kind === "lynel" || e.kind === "lizalfos" ? 18 : 11;
            const lx = e.x + Math.cos(ang) * lunge;
            const ly = e.y + Math.sin(ang) * lunge;
            const lr = game.map.resolveCircleCollision(lx, ly, e.radius, e.flies);
            e.x = lr.x;
            e.y = lr.y;
            const hitReach = e.radius + (target.radius || 13) + 25;
            if (Math.hypot(target.x - e.x, target.y - e.y) <= hitReach) {
              if (target === game.link) {
                game.damageLink(e.dmg, e.x, e.y, e.kind === "lynel" || e.kind === "moblin" ? 245 : 200);
              } else {
                target.life -= 3.2;
                game.spawnBurst(target.x, target.y, "#ff4d6d", 6);
              }
            }
          }
        } else {
          const strafe =
            (e.kind === "lizalfos" || e.kind === "aerocuda" || e.kind === "lynel" || e.elite) && bestDist < 150
              ? Math.sin(game.time * 2.5 + e.x) * 0.5
              : 0;
          const minHold = e.radius + (target.radius || 13) + 2;
          if ((bestDist > minHold || strafe !== 0) && e.speed > 0) {
            e.x += (Math.cos(ang + strafe) * e.speed + sepX) * dt;
            e.y += (Math.sin(ang + strafe) * e.speed + sepY) * dt;
            if (e.speed > 40) {
              e.isMoving = true;
              e.moveSpeed = e.speed;
            }
          } else if (sepX !== 0 || sepY !== 0) {
            e.x += sepX * dt * 0.5;
            e.y += sepY * dt * 0.5;
          }

          if (bestDist < e.radius + (target.radius || 13) + 10 && e.attackCooldown <= 0) {
            e.windupTimer =
              e.kind === "moblin" || e.kind === "lynel" || e.kind === "shard_boss" ? 0.36 : 0.24;
          }
        }

        // Ranged projectiles (Lizalfos water-bolts, Like Like fireballs when open, Lynel/Shard Boss blasts!)
        if (e.rangedKind && e.fireRate > 0) {
          const canShoot = e.kind !== "like_like" || (e.vulnerableTimer || 0) > 0;
          if (canShoot) {
            e.fireTimer = (e.fireTimer ?? 1.2) - dt;
            if (e.fireTimer <= 0 && bestDist > 64 && bestDist < 340) {
              e.fireTimer = e.fireRate;
              e.castTimer = 0.45;
              const projSpd = e.kind === "shard_boss" || e.kind === "lynel" ? 250 : 210;
              const shots =
                e.kind === "lynel" || e.id === "boss_gerudo" || (e.kind === "shard_boss" && e.hp < e.maxHp * 0.5)
                  ? [-0.20, 0, 0.20]
                  : [0];
              for (const sp of shots) {
                const pa = ang + sp;
                game.projectiles.push({
                  kind: e.rangedKind,
                  fromPlayer: false,
                  reflected: false,
                  x: e.x + Math.cos(pa) * (e.radius + 8),
                  y: e.y + Math.sin(pa) * (e.radius + 8),
                  vx: Math.cos(pa) * projSpd,
                  vy: Math.sin(pa) * projSpd,
                  dmg: Math.max(2, e.dmg - 1),
                  life: 2.6
                });
              }
            }
          }
        }
      } else if (e.kind !== "evermean") {
        // Natural ambient scanning/patrol outside combat
        if (e.facingAngle === undefined) e.facingAngle = Math.sin(e.x) * Math.PI;
        else e.facingAngle += Math.sin(game.time * 0.7 + e.x * 0.03) * 0.28 * dt;
      }

      e.x += e.vx * dt;
      e.y += e.vy * dt;
      e.vx *= 0.85;
      e.vy *= 0.85;
      if (!e.flies) {
        resolveSolidPropsAndActors(game, e, e.radius, false);
      }
      const r = game.map.resolveCircleCollision(e.x, e.y, e.radius, e.flies);
      e.x = r.x;
      e.y = r.y;
    }
  }

  function updateGanondorf(game, dt) {
    const g = game.ganondorf;
    if (!g || !g.visible || !g.active || g.hp <= 0) return;

    if (g.hitFlash > 0) g.hitFlash -= dt;
    for (let i = g.dashGhosts.length - 1; i >= 0; i--) {
      g.dashGhosts[i].alpha -= dt * 4.2;
      if (g.dashGhosts[i].alpha <= 0) g.dashGhosts.splice(i, 1);
    }
    if (g.stunTimer > 0) {
      g.stunTimer -= dt;
      g.x += g.vx * dt;
      g.y += g.vy * dt;
      g.vx *= 0.88;
      g.vy *= 0.88;
      const r = game.map.resolveCircleCollision(g.x, g.y, g.radius);
      g.x = r.x;
      g.y = r.y;
      return;
    }

    const inTutorial = Boolean(
      game.tutorial &&
      game.tutorial.active &&
      !game.tutorial.skipped &&
      !game.tutorial.completed
    );

    const link = game.link;
    const dx = link.x - g.x;
    const dy = link.y - g.y;
    const dist = Math.hypot(dx, dy);
    const angleToLink = Math.atan2(dy, dx);
    g.facingAngle = angleToLink;
    g.stateTimer -= dt;

    if (g.state === "stalk") {
      const fury = g.hp < g.maxHp * (g.isFinaleForm ? 0.6 : 0.5);
      const speed = inTutorial ? 74 : fury ? 136 : 112;
      if (dist > 75) {
        g.x += Math.cos(angleToLink) * speed * dt;
        g.y += Math.sin(angleToLink) * speed * dt;
      }
      if (g.stateTimer <= 0) {
        const roll = Math.random();
        if (roll < 0.44) {
          g.state = "telegraph_dash";
          g.stateTimer = inTutorial ? 0.85 : fury ? 0.48 : 0.62;
          g.dashAngle = angleToLink;
        } else if (roll < 0.82) {
          g.state = "cast_orbs";
          g.stateTimer = inTutorial ? 1.0 : fury ? 0.62 : 0.78;
          const count = !inTutorial && fury ? 3 : !inTutorial ? 2 : 1;
          const orbSpeed = inTutorial ? 195 : fury ? 280 : 250;
          for (let i = 0; i < count; i++) {
            const spread = count === 1 ? 0 : count === 2 ? (i === 0 ? -0.18 : 0.18) : (i - 1) * 0.22;
            const a = angleToLink + spread;
            game.projectiles.push({
              kind: "gloom_orb",
              fromPlayer: false,
              reflected: false,
              x: g.x + Math.cos(a) * 24,
              y: g.y + Math.sin(a) * 24,
              vx: Math.cos(a) * orbSpeed,
              vy: Math.sin(a) * orbSpeed,
              dmg: g.isFinaleForm ? 5 : 4,
              life: 3.5
            });
          }
          window.ZeldaAudio.ganondorfAppear();
        } else {
          g.state = "gloom_wave";
          g.stateTimer = 0.9;
          // Corrupt 2 tiles near Link and maybe summon a shadow keese
          const lt = game.map.worldToTile(link.x, link.y);
          for (let k = 0; k < 2; k++) {
            const rx = lt.tx + Math.floor(Math.random() * 5) - 2;
            const ry = lt.ty + Math.floor(Math.random() * 5) - 2;
            if (game.map.getTile(rx, ry) === TILE.FLOOR && (rx !== lt.tx || ry !== lt.ty)) {
              game.map.setTile(rx, ry, TILE.GLOOM, true);
            }
          }
          const aliveMinions = game.enemies.filter((e) => e.hp > 0 && e.y < 13 * TILE_SIZE).length;
          if (!inTutorial && aliveMinions < 2) {
            game.enemies.push({
              id: `minion_${Date.now()}_${Math.random()}`,
              kind: "keese",
              x: g.x + (Math.random() - 0.5) * 90,
              y: g.y + 24,
              vx: 0,
              vy: 0,
              radius: 11,
              hp: 3,
              maxHp: 3,
              speed: 130,
              dmg: 2,
              hitFlash: 0,
              stunTimer: 0,
              attackCooldown: 0.5,
              flies: true
            });
          }
          game.spawnBurst(g.x, g.y, "#ff3b5c", 22);
          game.spawnShockwave(g.x, g.y, 110, "#ff3b5c", 3);
          game.spawnFloatingText(g.x, g.y - 34, "Gloom Surge!", "#ff4f75");
        }
      }
    } else if (g.state === "telegraph_dash") {
      if (g.stateTimer <= 0) {
        g.state = "dash";
        g.stateTimer = 0.34;
        window.ZeldaAudio.dash();
      }
    } else if (g.state === "dash") {
      const prevX = g.x;
      const prevY = g.y;
      const dashSpd = inTutorial ? 390 : 460;
      g.x += Math.cos(g.dashAngle) * dashSpd * dt;
      g.y += Math.sin(g.dashAngle) * dashSpd * dt;
      if (Math.random() < 0.75) {
        g.dashGhosts.push({ x: g.x, y: g.y, alpha: 1 });
      }

      // Check collision with raised Terraform Pillar! Slamming into a pillar stuns Ganondorf!
      const ahead = game.map.worldToTile(
        g.x + Math.cos(g.dashAngle) * (g.radius + 8),
        g.y + Math.sin(g.dashAngle) * (g.radius + 8)
      );
      if (game.map.getTile(ahead.tx, ahead.ty) === TILE.PILLAR) {
        game.map.setTile(ahead.tx, ahead.ty, TILE.FLOOR, true);
        const c = game.map.tileCenter(ahead.tx, ahead.ty);
        game.spawnBurst(c.x, c.y, "#e4c36d", 24);
        game.spawnShockwave(c.x, c.y, 115, "#f4d57a", 4);
        game.hitstopTimer = 0.05;
        game.camera.shake = Math.max(game.camera.shake, 0.7);
        g.state = "stalk";
        g.stateTimer = inTutorial ? 2.2 : 1.6;
        g.stunTimer = 1.8;
        g.hitFlash = 0.2;
        g.hp = Math.max(1, g.hp - 4);
        game.spawnFloatingText(g.x, g.y - 36, "Pillar Crash! STUNNED!", "#f4d57a");
        window.ZeldaAudio.terraform("quake");
        g.x = prevX;
        g.y = prevY;
      } else if (dist < g.radius + link.radius + 14) {
        game.damageLink(4, g.x, g.y, 260);
        g.state = "stalk";
        g.stateTimer = inTutorial ? 2.1 : 1.3;
      } else if (g.stateTimer <= 0) {
        g.state = "stalk";
        g.stateTimer = inTutorial ? 2.1 : 1.35;
      }
    } else {
      if (g.stateTimer <= 0) {
        g.state = "stalk";
        g.stateTimer = inTutorial ? 2.1 : 1.4;
      }
    }

    const resolved = game.map.resolveCircleCollision(g.x, g.y, g.radius);
    g.x = resolved.x;
    g.y = resolved.y;
  }

  function updateProjectiles(game, dt) {
    for (let i = game.projectiles.length - 1; i >= 0; i--) {
      const p = game.projectiles[i];
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;

      if (p.life <= 0) {
        game.projectiles.splice(i, 1);
        continue;
      }

      const { tx, ty } = game.map.worldToTile(p.x, p.y);
      if (game.map.isBlockingProjectile(tx, ty)) {
        if (p.fromPlayer && (p.kind === "player_flame" || p.kind === "player_shock") && game.map.getTile(tx, ty) === TILE.CRACKED_ROCK) {
          const fallback = game.map.region === "sky_islands" ? TILE.SKY_GRASS : TILE.FLOOR;
          const base = game.map.baseTiles[ty][tx];
          game.map.setTile(tx, ty, base === TILE.CRACKED_ROCK ? fallback : base, true);
          game.spawnShockwave(p.x, p.y, 64, "#ffb44d", 3);
        }
        game.spawnBurst(p.x, p.y, p.fromPlayer ? (p.kind === "player_shock" ? "#68e8ff" : "#4ff2c4") : "#ff3b5c", 8);
        game.projectiles.splice(i, 1);
        continue;
      }

      if (p.fromPlayer) {
        let hit = false;
        if (p.kind === "player_arrow" || p.kind === "player_flame" || p.kind === "player_shock") {
          for (const pr of game.map.props) {
            if (pr.type === "dungeon_switch" && !pr.activated && Math.hypot(pr.x - p.x, pr.y - p.y) < 30) {
              if (game.activateDungeonSwitch) game.activateDungeonSwitch(pr);
              hit = true;
              break;
            } else if (pr.type === "pot" && !pr.broken && Math.hypot(pr.x - p.x, pr.y - p.y) < 22) {
              pr.broken = true;
              game.spawnBurst(pr.x, pr.y, "#c28658", 12);
              window.ZeldaAudio.hitEnemy();
              game.pickups.push({ kind: "arrows", x: pr.x, y: pr.y, value: 3 });
              hit = true;
              break;
            }
          }
        }
        if (!hit) {
          for (const e of game.enemies) {
            if (e.hp > 0 && Math.hypot(e.x - p.x, e.y - p.y) < e.radius + 12) {
              let aDmg = p.dmg;
              let aStun = p.kind === "gloom_orb" ? 1.0 : p.kind === "player_shock" ? 0.55 : 0;
              if (p.kind === "player_arrow") {
                const crit = (e.kind === "like_like" && !e.armored) || e.kind === "aerocuda" || e.kind === "keese" || p.charged;
                aDmg = crit ? p.dmg * 1.35 : p.dmg;
                aStun = p.charged ? 0.38 : 0.16;
                if (e.kind === "evermean" && e.disguised) {
                  e.disguised = false;
                }
              }
              game.damageEnemy(e, aDmg, Math.atan2(p.vy, p.vx), p.kind === "player_arrow" ? 140 : 130, aStun, p.kind === "gloom_orb" || p.kind === "player_shock" || (p.kind === "player_arrow" && p.charged));
              hit = true;
              break;
            }
          }
        }
        if (!hit && game.ganondorf && game.ganondorf.visible && game.ganondorf.active) {
          if (Math.hypot(game.ganondorf.x - p.x, game.ganondorf.y - p.y) < game.ganondorf.radius + 12) {
            const orbDmg = p.kind === "gloom_orb" ? 6 : p.dmg;
            game.damageGanondorf(
              orbDmg,
              Math.atan2(p.vy, p.vx),
              p.kind === "player_arrow" ? 95 : 120,
              p.kind === "gloom_orb"
            );
            hit = true;
          }
        }
        if (hit) {
          game.projectiles.splice(i, 1);
        }
      } else {
        if (Math.hypot(game.link.x - p.x, game.link.y - p.y) < game.link.radius + 10) {
          game.damageLink(p.dmg, p.x, p.y, 170);
          game.projectiles.splice(i, 1);
        }
      }
    }
  }

  function startBowDraw(game) {
    const link = game.link;
    if (!link || link.wakingTimer > 0 || link.bowCooldown > 0) return false;
    if ((link.arrows || 0) <= 0) {
      game.spawnFloatingText(link.x, link.y - 26, "Out of Arrows!", "#ff708c");
      return false;
    }
    link.bowDrawing = true;
    link.bowCharge = 0.08;
    link.shielding = false;
    link.spinCharge = 0;
    try { window.ZeldaAudio.bowDraw(); } catch (_) {}
    return true;
  }

  function releaseBowArrow(game) {
    const link = game.link;
    if (!link || !link.bowDrawing) return false;
    link.bowDrawing = false;
    const ch = Math.max(0, Math.min(1, link.bowCharge || 0));
    link.bowCharge = 0;
    if ((link.arrows || 0) <= 0) return false;
    const bow = getBowDef(game);
    link.arrows -= 1;
    link.bowCooldown = bow.cooldown || 0.20;

    const ang = link.facingAngle || -Math.PI * 0.5;
    const charged = ch >= 0.72;
    let dmg = (bow.dmg || 2.4) * (0.85 + ch * 1.15);
    if (game.flags && game.flags.dinPowerBoost) dmg *= 1.15;
    if ((link.attackBuffTimer || 0) > 0) dmg *= 1.35;
    const spd = (bow.speed || 480) + ch * 260;

    const shotCount = Math.max(1, bow.multishot || 1);
    const spread = bow.spread || 0.12;
    for (let s = 0; s < shotCount; s++) {
      const offset = shotCount === 1 ? 0 : (s - (shotCount - 1) * 0.5) * spread;
      const sa = ang + offset;
      game.projectiles.push({
        kind: "player_arrow",
        fromPlayer: true,
        charged,
        angle: sa,
        x: link.x + Math.cos(sa) * 20,
        y: link.y + Math.sin(sa) * 20,
        vx: Math.cos(sa) * spd,
        vy: Math.sin(sa) * spd,
        dmg: shotCount > 1 ? dmg * 0.85 : dmg,
        life: 1.55
      });
    }
    game.spawnBurst(link.x + Math.cos(ang) * 18, link.y + Math.sin(ang) * 18, charged ? (bow.color || "#4ff2c4") : "#f4d57a", charged ? 8 : 4);
    try { window.ZeldaAudio.bowShoot(charged); } catch (_) {}
    return true;
  }

  function toggleWeaponMode(game) {
    const link = game.link;
    if (!link) return;
    link.bowDrawing = false;
    link.bowCharge = 0;
    link.spinCharge = 0;
    link.weaponMode = link.weaponMode === "bow" ? "sword" : "bow";
    try { window.ZeldaAudio.dialogueBlip(link.weaponMode === "bow" ? 680 : 520); } catch (_) {}
    const wName = link.weaponMode === "bow" ? getBowDef(game).name : getMeleeDef(game).name;
    game.showToast(link.weaponMode === "bow" ? `🏹 ${wName} (${link.arrows} Arrows)` : `⚔️ ${wName} Equipped`);
  }

  function toggleFlight(game) {
    const link = game.link;
    if (!link.wingsUnlocked || link.wakingTimer > 0) return false;
    if (link.flying) {
      link.flying = false;
      window.ZeldaAudio.land();
      return false;
    }
    if (link.exhausted || link.stamina < 8) {
      game.spawnFloatingText(link.x, link.y - 26, "Recover Stamina!", "#ff708c");
      return false;
    }
    link.flying = true;
    link.dashTimer = 0;
    link.shielding = false;
    game.spawnBurst(link.x, link.y, "#a8fff0", 14);
    game.spawnShockwave(link.x, link.y, 52, "#f4d57a", 2.5);
    window.ZeldaAudio.summon();
    return true;
  }

  window.ZeldaEntities = {
    createLink,
    getMeleeDef,
    getBowDef,
    getShieldDef,
    createSages,
    createInitialEnemies,
    createSkyEnemies,
    createGanondorf,
    updateLink,
    triggerDash,
    toggleFlight,
    triggerMasterSword,
    startBowDraw,
    releaseBowArrow,
    toggleWeaponMode,
    updateSages,
    updateSummons,
    updateEnemies,
    updateGanondorf,
    updateProjectiles
  };
})();
