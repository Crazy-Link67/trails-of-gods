(function () {
  "use strict";

  const { TILE_SIZE } = window.ZeldaMap;

  // Per-entity framerate-independent smooth animation + joint pose buffers
  const animStates = new WeakMap();

  function wrapAngle(a) {
    if (!Number.isFinite(a)) return 0;
    return (((a + Math.PI) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
  }

  function smoothFactor(rate, dt) {
    const safeDt = Math.max(0.001, Math.min(0.05, dt || 0.016));
    return 1 - Math.exp(-rate * safeDt);
  }

  function damp(cur, target, rate, dt) {
    return cur + (target - cur) * smoothFactor(rate, dt);
  }

  function dampAngle(cur, target, rate, dt) {
    return cur + wrapAngle(target - cur) * smoothFactor(rate, dt);
  }

  function dampPose(j, targets, rate, dt) {
    const f = smoothFactor(rate, dt);
    for (const k in targets) {
      const tgt = targets[k];
      const cur = j[k];
      j[k] = cur === undefined ? tgt : cur + (tgt - cur) * f;
    }
    return j;
  }

  function getAnim(ent, x, z, targetRy) {
    let st = animStates.get(ent);
    if (!st) {
      st = {
        ry: targetRy,
        lastX: x,
        lastZ: z,
        walkBlend: 0,
        walkPhase: Math.random() * Math.PI * 2,
        lean: 0,
        bank: 0,
        awakenBlend: ent && ent.disguised ? 0 : 1,
        j: {}
      };
      animStates.set(ent, st);
    }
    return st;
  }

  function drawUnit(gl3d, mesh, sx, sy, sz, opts) {
    const s = gl3d.stack;
    s.push();
    s.scale(sx, sy, sz);
    gl3d.drawMesh(mesh, s.top(), opts);
    s.pop();
  }

  function drawLimb(gl3d, mesh, cx, cy, cz, sx, sy, sz, opts) {
    const s = gl3d.stack;
    s.push();
    s.translate(cx, cy - sy * 0.5, cz);
    s.scale(sx, sy, sz);
    gl3d.drawMesh(mesh, s.top(), opts);
    s.pop();
  }

  // =========================================================================
  // Shared Hierarchical Multi-Joint Limb, Ribbon & Wing Helpers
  // =========================================================================
  function drawArticulatedLeg(gl3d, opts) {
    const m = gl3d.meshes;
    const s = gl3d.stack;
    const thighLen = opts.thighLen ?? 0.24;
    const shinLen = opts.shinLen ?? 0.22;
    const rad = opts.rad ?? 0.13;
    const kneeSign = opts.kneeBackSign ?? 1; // +1 human knee bends back; -1 digitigrade Lizalfos

    s.push();
    s.translate(opts.hx, opts.hy, opts.hz);
    s.rotateZ(opts.hipRoll || 0);
    s.rotateX(opts.hipPitch || 0);

    // Thigh + Spherical Knee Cap (socket overlap avoids gaps when bent)
    drawLimb(gl3d, m.capsule, 0, 0.015, 0, rad, thighLen + 0.03, rad, opts.thighOpts);
    s.push();
    s.translate(0, -thighLen, 0);
    drawUnit(gl3d, m.sphereLow, rad * 1.04, rad * 1.04, rad * 1.04, opts.shinOpts || opts.thighOpts);

    // Knee Joint
    s.rotateX((opts.kneePitch || 0) * kneeSign);
    drawLimb(gl3d, m.capsule, 0, 0.015, 0, rad * 0.94, shinLen + 0.03, rad * 0.94, opts.shinOpts || opts.thighOpts);

    // Ankle & Boot/Foot
    s.push();
    s.translate(0, -shinLen, 0);
    s.rotateX(opts.anklePitch || 0);
    s.translate(0, -0.02, opts.footForward ?? 0.045);
    drawUnit(gl3d, m.capsule, rad * 1.15, 0.09, rad * 1.65, opts.bootOpts || opts.shinOpts || opts.thighOpts);
    s.pop();

    s.pop(); // end knee
    s.pop(); // end hip
  }

  function drawArticulatedArm(gl3d, opts, handFn) {
    const m = gl3d.meshes;
    const s = gl3d.stack;
    const upLen = opts.upLen ?? 0.20;
    const foreLen = opts.foreLen ?? 0.19;
    const rad = opts.rad ?? 0.11;

    s.push();
    s.translate(opts.sx, opts.sy, opts.sz);
    // Snug shoulder cap / pauldron
    drawUnit(gl3d, m.sphereLow, rad * 0.96, rad * 0.96, rad * 0.96, opts.shoulderOpts || opts.upOpts);

    s.rotateX(opts.shX || 0);
    s.rotateY(opts.shY || 0);
    s.rotateZ(opts.shZ || 0);

    // Upper Arm (snug inside shoulder socket)
    drawLimb(gl3d, m.capsule, 0, 0.015, 0, rad, upLen + 0.03, rad, opts.upOpts);

    // Elbow Joint (negative X pitch flexes forearm cleanly forward toward +Z)
    s.push();
    s.translate(0, -upLen, 0);
    drawUnit(gl3d, m.sphereLow, rad * 0.88, rad * 0.88, rad * 0.88, opts.foreOpts || opts.upOpts);
    s.rotateX(-(opts.elbow || 0));
    drawLimb(gl3d, m.capsule, 0, 0.015, 0, rad * 0.90, foreLen + 0.03, rad * 0.90, opts.foreOpts || opts.upOpts);

    // Wrist & Hand / Held Weapon
    s.push();
    s.translate(0, -foreLen, 0);
    drawUnit(gl3d, m.sphereLow, rad * 0.78, rad * 0.78, rad * 0.78, opts.handOpts || opts.foreOpts || opts.upOpts);
    if (opts.wristX) s.rotateX(opts.wristX);
    if (opts.wristY) s.rotateY(opts.wristY);
    if (opts.wristZ) s.rotateZ(opts.wristZ);
    if (handFn) handFn(gl3d, m, s);
    s.pop();

    s.pop(); // end elbow
    s.pop(); // end shoulder
  }

  function drawChain2Seg(gl3d, x, y, z, rx1, rz1, rx2, w, len1, len2, thick, opts) {
    const m = gl3d.meshes;
    const s = gl3d.stack;
    s.push();
    s.translate(x, y, z);
    s.rotateZ(rz1 || 0);
    s.rotateX(rx1 || 0);
    s.push();
    s.translate(0, -len1 * 0.5, 0);
    drawUnit(gl3d, m.box, w, len1, thick, opts);
    s.pop();

    s.translate(0, -len1, 0);
    s.rotateX(rx2 || 0);
    s.push();
    s.translate(0, -len2 * 0.5, 0);
    drawUnit(gl3d, m.box, w * 0.86, len2, thick * 0.88, opts);
    s.pop();
    s.pop();
  }

  function drawMultiJointWing(gl3d, side, spread, innerFlap, outerLag, sweepY, scale, opts) {
    const m = gl3d.meshes;
    const s = gl3d.stack;
    const dir = side >= 0 ? 1 : -1;
    const finalOpts = { ...opts, doubleSided: true };

    s.push();
    s.translate(dir * 0.10, 0.36, -0.15);
    s.rotateY(dir * (-0.52 + spread * 0.38) + dir * (sweepY || 0));
    s.rotateZ(dir * innerFlap);

    // Inner Wing Segment (scapula to wing-elbow)
    s.push();
    s.scale(dir * 0.62 * scale, 0.65 * scale, 0.72 * scale);
    gl3d.drawMesh(m.wing, s.top(), finalOpts);
    s.pop();

    // Wing Elbow Joint -> Outer Pinion Tip!
    s.translate(dir * 0.58 * scale, 0.08 * scale, -0.06 * scale);
    s.rotateY(dir * (-0.18 + spread * 0.25));
    s.rotateZ(dir * outerLag);
    s.scale(dir * 0.72 * scale, 0.68 * scale, 0.65 * scale);
    gl3d.drawMesh(m.wing, s.top(), finalOpts);

    s.pop();
  }

  function drawEquippedMelee3D(gl3d, m, s, game, isSwinging, scaleMul = 1.0) {
    const link = game.link || {};
    const def = (window.ZeldaEntities && window.ZeldaEntities.getMeleeDef && window.ZeldaEntities.getMeleeDef(game)) || { id: "master_sword", style: "sword", color: "#4ff2c4" };
    const id = def.id || "master_sword";
    if (id === "master_sword" && link.swordBroken) {
      drawUnit(gl3d, m.cyl, 0.045 * scaleMul, 0.22 * scaleMul, 0.045 * scaleMul, { tint: "#184688" });
      s.push(); s.translate(0, 0.11 * scaleMul, 0); drawUnit(gl3d, m.box, 0.28 * scaleMul, 0.06 * scaleMul, 0.07 * scaleMul, { tint: "#e6c45c", specPower: 48 }); s.pop();
      s.push(); s.translate(0, 0.13 * scaleMul, 0); s.scale(0.85 * scaleMul, 0.25 * scaleMul, 0.85 * scaleMul);
      gl3d.drawMesh(m.swordBlade, s.top(), { tint: "#95a8b8", emissive: "#ff3b5c", emissiveIntensity: 0.55, specPower: 96, rim: 0.85 });
      s.pop();
    } else if (id === "master_sword") {
      s.push(); s.translate(0, 0.18 * scaleMul, 0); s.scale(0.86 * scaleMul, 0.76 * scaleMul, 0.86 * scaleMul);
      gl3d.drawMesh(m.masterSword, s.top(), {
        tint: "#ffffff",
        emissive: isSwinging ? "#4ff2c4" : "#188878",
        emissiveIntensity: isSwinging ? 0.92 : 0.24,
        specPower: 96, rim: 0.85, texMode: 4
      });
      s.pop();
    } else if (def.style === "club") {
      const big = id === "boulder_breaker" || id === "lynel_crusher" ? 1.18 : 0.95;
      s.push(); s.translate(0, 0.08 * scaleMul, 0); s.scale(scaleMul * big, scaleMul * big, scaleMul * big);
      gl3d.drawMesh(m.heavyClub, s.top(), {
        tint: def.color || "#6c482c",
        emissive: isSwinging ? (def.color || "#ff8a3a") : (id === "boulder_breaker" ? "#ff5c18" : id === "lynel_crusher" ? "#b82055" : "#000000"),
        emissiveIntensity: isSwinging ? 0.55 : 0.22,
        specPower: 52, texMode: id === "boko_club" ? 1 : 4
      });
      s.pop();
    } else if (id === "feathered_edge" || id === "zonai_saber" || id === "scimitar_of_seven") {
      s.push(); s.translate(0, 0.10 * scaleMul, 0); s.scale(0.95 * scaleMul, 0.88 * scaleMul, 0.95 * scaleMul);
      gl3d.drawMesh(m.scimitar, s.top(), {
        tint: def.color || "#f8e05a",
        emissive: def.color || "#4ff2c4",
        emissiveIntensity: isSwinging ? 0.85 : 0.28,
        specPower: 92, texMode: id === "zonai_saber" ? 6 : 4
      });
      s.pop();
    } else {
      drawUnit(gl3d, m.cyl, 0.04 * scaleMul, 0.22 * scaleMul, 0.04 * scaleMul, { tint: "#4a321e" });
      s.push(); s.translate(0, 0.11 * scaleMul, 0); drawUnit(gl3d, m.box, 0.26 * scaleMul, 0.055 * scaleMul, 0.065 * scaleMul, { tint: id === "royal_broadsword" ? "#e4c36d" : "#8e9eb0", texMode: 4 }); s.pop();
      s.push(); s.translate(0, 0.14 * scaleMul, 0); s.scale(0.92 * scaleMul, 0.82 * scaleMul, 0.92 * scaleMul);
      gl3d.drawMesh(m.swordBlade, s.top(), {
        tint: def.color || "#b8c8dc",
        emissive: isSwinging ? (def.color || "#a8e6ff") : "#182838",
        emissiveIntensity: isSwinging ? 0.65 : 0.12,
        specPower: 90, texMode: 4
      });
      s.pop();
    }
  }

  function drawEquippedBow3D(gl3d, m, s, game, scaleMul = 1.0) {
    const link = game.link || {};
    const def = (window.ZeldaEntities && window.ZeldaEntities.getBowDef && window.ZeldaEntities.getBowDef(game)) || { id: "old_wooden_bow", color: "#a87e4c" };
    const id = def.id || "old_wooden_bow";
    const charge = link.bowDrawing ? (link.bowCharge || 0) : 0;
    const isTriple = (def.multishot || 1) > 1;
    s.push();
    s.scale(scaleMul * (isTriple ? 1.12 : 1.0), scaleMul * (isTriple ? 1.12 : 1.0), scaleMul);
    gl3d.drawMesh(m.heroBow, s.top(), {
      tint: def.color || "#d8b46c",
      emissive: charge >= 0.85 ? "#4ff2c4" : (def.color || "#12423a"),
      emissiveIntensity: link.bowDrawing ? (0.35 + charge * 0.65) : (id === "construct_bow" || id === "great_eagle_bow" ? 0.28 : 0.08),
      specPower: id === "old_wooden_bow" || id === "boko_bow" ? 28 : 78,
      texMode: id === "construct_bow" ? 6 : 4
    });
    s.pop();
  }

  function drawEquippedShield3D(gl3d, m, s, game, scaleMul = 1.0) {
    const link = game.link || {};
    const def = (window.ZeldaEntities && window.ZeldaEntities.getShieldDef && window.ZeldaEntities.getShieldDef(game)) || { id: "hylian_shield", color: "#2b59a8" };
    const parry = link.parryWindow > 0;
    s.push();
    s.scale(scaleMul, scaleMul, scaleMul);
    if (def.id === "hylian_shield") {
      gl3d.drawMesh(m.hylianShield, s.top(), {
        tint: "#ffffff", emissive: parry ? "#4ff2c4" : "#000000", emissiveIntensity: parry ? 0.82 : 0.05, specPower: 78, texMode: 4
      });
    } else {
      gl3d.drawMesh(m.roundShield, s.top(), {
        tint: def.color || "#687a8c", emissive: parry ? "#4ff2c4" : (def.id === "zonai_wing_shield" ? "#1e7a68" : "#000000"),
        emissiveIntensity: parry ? 0.82 : 0.22, specPower: 74, texMode: def.id === "zonai_wing_shield" ? 6 : 4
      });
    }
    s.pop();
  }

  // =========================================================================
  // 1. Link Hero Multi-Joint Articulated 3D Rig
  // =========================================================================
  function drawLink3D(gl3d, game, dt, groundY) {
    const link = game.link;
    const m = gl3d.meshes;
    const s = gl3d.stack;
    const t = game.time;

    const wx = link.x / TILE_SIZE;
    const wz = link.y / TILE_SIZE;
    const tunicColor = (window.ZeldaCloud && window.ZeldaCloud.profile && window.ZeldaCloud.profile.tunicColor) || "#238be0";
    const elevation = link.flyZ ? link.flyZ * 0.055 : 0;
    const baseY = groundY + elevation;

    const targetRy = Math.PI * 0.5 - link.facingAngle;
    const anim = getAnim(link, wx, wz, targetRy);

    const isSwinging = link.attackTimer > 0;
    const prevRy = anim.ry;
    anim.ry = dampAngle(anim.ry, targetRy, isSwinging ? 32 : 16, dt);

    const turnVel = wrapAngle(anim.ry - prevRy) / Math.max(dt, 0.004);
    const dx = (wx - anim.lastX) / Math.max(dt, 0.004);
    const dz = (wz - anim.lastZ) / Math.max(dt, 0.004);
    anim.lastX = wx;
    anim.lastZ = wz;

    const spd = Math.hypot(dx, dz);
    const isMovingNow = link.isMoving && !link.flying && spd > 0.08;
    anim.walkBlend = damp(anim.walkBlend, isMovingNow ? Math.min(1, spd * 0.25) : 0, 12, dt);
    anim.lean = damp(anim.lean, link.flying ? 0.48 : Math.min(0.28, spd * 0.042), 10, dt);
    anim.bank = damp(anim.bank, Math.max(-0.36, Math.min(0.36, turnVel * 0.055)), 9, dt);

    // Dash Afterimage Silhouettes
    if (link.dashGhosts && link.dashGhosts.length > 0) {
      for (const gh of link.dashGhosts) {
        s.push();
        s.translate(gh.x / TILE_SIZE, groundY + 0.48, gh.y / TILE_SIZE);
        s.rotateY(Math.PI * 0.5 - gh.angle);
        drawUnit(gl3d, m.capsule, 0.42, 0.88, 0.34, {
          tint: "#2ce0b8",
          emissive: "#4ff2c4",
          emissiveIntensity: 0.65 * gh.alpha,
          alpha: Math.max(0.08, gh.alpha * 0.42)
        });
        s.pop();
      }
    }

    const phase = link.walkPhase || 0;
    const wb = anim.walkBlend;
    const sL = Math.sin(phase) * wb;
    const sR = Math.sin(phase + Math.PI) * wb;
    const hitFlash = link.invulnTimer > 0.55 ? (Math.sin(t * 45) > 0 ? 0.75 : 0.0) : 0;

    const isMounted = Boolean(link.mountedVehicleId);
    // Target Joint Angles across all Link limbs!
    let tPelvisY = isMounted
      ? 0.22
      : link.wakingTimer > 0
      ? -Math.min(1, link.wakingTimer / 1.4) * 0.26
      : link.flying
      ? Math.sin(t * 4.5) * 0.05
      : link.shielding
      ? -0.05
      : Math.abs(Math.sin(phase)) * 0.055 * wb + Math.sin(t * 2.4) * 0.014;

    // Legs: human gait (or wide seated stance gripping Zonai Steering Stick!)
    let tHipL = isMounted ? -0.58 : link.flying ? -0.35 + Math.sin(t * 5) * 0.08 : link.shielding ? -0.25 : sL * 0.68;
    let tKneeL = isMounted ? 0.68 : link.flying ? 0.45 : link.shielding ? 0.42 : Math.max(0.06, -Math.cos(phase) * 0.85 * wb + 0.12);
    let tAnkleL = isMounted ? 0.12 : link.flying ? 0.42 : -tHipL * 0.35;

    let tHipR = isMounted ? -0.58 : link.flying ? -0.22 + Math.cos(t * 5) * 0.08 : link.shielding ? 0.18 : sR * 0.68;
    let tKneeR = isMounted ? 0.68 : link.flying ? 0.32 : link.shielding ? 0.32 : Math.max(0.06, -Math.cos(phase + Math.PI) * 0.85 * wb + 0.12);
    let tAnkleR = isMounted ? 0.12 : link.flying ? 0.42 : -tHipR * 0.35;

    let tTorsoTwist = 0;
    let tTorsoPitch = isMounted ? 0.14 : link.wakingTimer > 0 ? 0.42 * Math.min(1, link.wakingTimer / 1.4) : anim.lean;
    let tHeadPitch = Math.sin(t * 2.1) * 0.04;
    let tHeadYaw = 0;

    // Left Arm (Shield / Steering Yoke) targets
    let tLShX = isMounted ? -1.05 : link.shielding ? -0.95 : sR * 0.48 - 0.08;
    let tLShY = isMounted ? -0.22 : link.shielding ? -0.55 : 0.12;
    let tLShZ = isMounted ? 0.05 : link.shielding ? 0.25 : -0.18;
    let tLElbow = isMounted ? 0.38 : link.shielding ? 1.25 : 0.36 + Math.max(0, -sR) * 0.38;

    // Right Arm (Master Sword / Steering Yoke) targets
    let tRShX = isMounted ? -1.05 : sL * 0.48 - 0.10;
    let tRShY = isMounted ? 0.22 : -0.12;
    let tRShZ = isMounted ? -0.05 : 0.22;
    let tRElbow = isMounted ? 0.38 : 0.38 + Math.max(0, -sL) * 0.38;
    let tRWristX = 0.35;
    let tRWristY = 0;
    let tRWristZ = 0;
    let bodySpin = 0;

    const showBow = link.weaponMode === "bow" || link.bowDrawing;
    const isCharge = !isSwinging && !showBow && link.spinCharge > 0.12;
    if (showBow && !isSwinging) {
      const pull = link.bowDrawing ? (link.bowCharge || 0) : 0;
      tTorsoTwist = -0.36;
      tHeadYaw = 0.32;
      tLShX = -1.42;
      tLShY = -0.22;
      tLShZ = 0.05;
      tLElbow = 0.14;
      if (link.bowDrawing) {
        tRShX = -1.40;
        tRShY = 0.24;
        tRShZ = -0.08;
        tRElbow = 0.38 + pull * 1.12;
      } else {
        tRShX = -0.28;
        tRShY = -0.10;
        tRShZ = 0.16;
        tRElbow = 0.65;
      }
    } else if (isSwinging) {
      const atkProg = 1 - Math.max(0, link.attackTimer / (link.attackDuration || 0.22));
      const combo = link.comboStep || 0;
      if (link.isSpinAttack) {
        bodySpin = atkProg * Math.PI * 2;
        tTorsoPitch += 0.22;
        tRShX = -1.25;
        tRShZ = 1.25;
        tRElbow = 0.15;
        tRWristX = Math.PI * 0.45;
      } else if (combo === 0) {
        const sw = -1.55 + Math.pow(atkProg, 0.7) * 3.1;
        tTorsoTwist = sw * 0.52;
        tHeadYaw = -tTorsoTwist * 0.65;
        tRShX = -1.25;
        tRShY = sw;
        tRShZ = 0.65;
        tRElbow = 0.22;
        tRWristZ = 0.55;
        tHipL = -0.45; tKneeL = 0.55;
        tHipR = 0.35; tKneeR = 0.25;
      } else if (combo === 1) {
        const sw = 1.55 - Math.pow(atkProg, 0.7) * 3.1;
        tTorsoTwist = sw * 0.5;
        tHeadYaw = -tTorsoTwist * 0.65;
        tRShX = -1.15;
        tRShY = sw;
        tRShZ = -0.5;
        tRElbow = 0.32;
        tRWristZ = -0.55;
        tHipL = 0.32; tKneeL = 0.28;
        tHipR = -0.45; tKneeR = 0.55;
      } else {
        tTorsoTwist = 0.22;
        tTorsoPitch += 0.28;
        tRShX = -2.2 + Math.pow(atkProg, 0.65) * 2.95;
        tRShY = 0.12;
        tRShZ = 0.15;
        tRElbow = 0.18;
        tRWristX = 0.5;
      }
    } else if (isCharge) {
      const ch = Math.min(1, link.spinCharge / 0.55);
      tTorsoTwist = -0.65 * ch;
      tHeadYaw = 0.5 * ch;
      tRShX = -0.9 * ch;
      tRShY = -1.1 * ch;
      tRShZ = 0.48 * ch;
      tRElbow = 0.75 * ch;
      tLShX = -0.4;
      tLElbow = 0.9;
    }

    // Wings & Cloak Secondary Motion Targets
    const tWingSpread = link.flying ? 1.0 : 0.15;
    const wingBeat = link.flying ? Math.sin(t * 7.6) * 0.30 + 0.12 : Math.sin(t * 2.2) * 0.04 - 0.85;
    const tWingOut = link.flying ? Math.sin(t * 7.6 - 0.75) * 0.32 : -0.42;
    const tCloak1 = 0.24 + wb * 0.42 + (link.flying ? 0.58 : 0) + Math.sin(t * 7.5) * 0.07;
    const tCloak2 = 0.18 + Math.sin(t * 7.5 - 0.9) * 0.18 * (0.4 + wb + (link.flying ? 0.8 : 0));

    // Smooth ALL joints cleanly via framerate-independent exponential damper!
    const poseRate = isSwinging ? 38 : 16;
    const j = dampPose(anim.j, {
      pelvisY: tPelvisY,
      hipL: tHipL, kneeL: tKneeL, ankleL: tAnkleL,
      hipR: tHipR, kneeR: tKneeR, ankleR: tAnkleR,
      torsoTwist: tTorsoTwist,
      torsoPitch: tTorsoPitch,
      headPitch: tHeadPitch,
      headYaw: tHeadYaw,
      lShX: tLShX, lShY: tLShY, lShZ: tLShZ, lElbow: tLElbow,
      rShX: tRShX, rShY: tRShY, rShZ: tRShZ, rElbow: tRElbow,
      rWristX: tRWristX, rWristY: tRWristY, rWristZ: tRWristZ,
      wingSpread: tWingSpread,
      wingIn: wingBeat,
      wingOut: tWingOut,
      cloak1: tCloak1,
      cloak2: tCloak2
    }, poseRate, dt);

    s.push();
    s.translate(wx, baseY + j.pelvisY, wz);
    s.rotateY(anim.ry + bodySpin);
    s.rotateZ(anim.bank);

    // Pelvis / Hip block
    s.push();
    s.translate(0, 0.48, 0);
    s.rotateY(j.torsoTwist * 0.35);
    drawUnit(gl3d, m.cyl, 0.36, 0.22, 0.26, { tint: "#1d7cb8", flash: hitFlash });

    // Multi-Joint Legs (Hip -> Thigh -> Knee -> Shin -> Ankle -> Boot)
    drawArticulatedLeg(gl3d, {
      hx: 0.11, hy: -0.02, hz: 0,
      hipPitch: j.hipL, kneePitch: j.kneeL, anklePitch: j.ankleL,
      thighLen: 0.23, shinLen: 0.21, rad: 0.135,
      thighOpts: { tint: "#d6cab2", flash: hitFlash },
      shinOpts: { tint: "#c5b69a", flash: hitFlash },
      bootOpts: { tint: "#4a3222", flash: hitFlash }
    });
    drawArticulatedLeg(gl3d, {
      hx: -0.11, hy: -0.02, hz: 0,
      hipPitch: j.hipR, kneePitch: j.kneeR, anklePitch: j.ankleR,
      thighLen: 0.23, shinLen: 0.21, rad: 0.135,
      thighOpts: { tint: "#d6cab2", flash: hitFlash },
      shinOpts: { tint: "#c5b69a", flash: hitFlash },
      bootOpts: { tint: "#4a3222", flash: hitFlash }
    });

    // Waist Belt & Purah Pad Buckle
    s.push();
    s.translate(0, 0.06, 0);
    drawUnit(gl3d, m.cyl, 0.38, 0.08, 0.28, { tint: "#4d311d", flash: hitFlash });
    s.push();
    s.translate(0, 0, 0.14);
    drawUnit(gl3d, m.box, 0.1, 0.08, 0.04, { tint: "#e4c36d", emissive: "#4ff2c4", emissiveIntensity: 0.4 });
    s.pop();
    s.pop();

    // Spine / Upper Torso Joint
    s.push();
    s.translate(0, 0.10, 0);
    s.rotateY(j.torsoTwist * 0.65);
    s.rotateX(j.torsoPitch);

    // Chest Tunic (Champion's Leathers + Collar Clasp + Tunic Tails + Back Quiver!)
    s.push();
    s.translate(0, 0.21, 0);
    drawUnit(gl3d, m.capsule, 0.41, 0.44, 0.26, { tint: tunicColor, flash: hitFlash, specPower: 18 });
    s.push(); s.translate(0, 0.16, 0.08); drawUnit(gl3d, m.box, 0.17, 0.075, 0.15, { tint: "#e4c36d", flash: hitFlash, specPower: 52, texMode: 4 }); s.pop();
    s.push(); s.translate(0, -0.02, 0.135); drawUnit(gl3d, m.box, 0.08, 0.28, 0.02, { tint: "#d6ebfa", flash: hitFlash }); s.pop();
    s.push(); s.translate(0, -0.18, 0); drawUnit(gl3d, m.cyl, 0.41, 0.16, 0.27, { tint: tunicColor, flash: hitFlash }); s.pop();
    s.pop();

    // Quiver with Arrows strapped neatly on back
    s.push();
    s.translate(-0.12, 0.24, -0.18);
    s.rotateZ(-0.42);
    drawUnit(gl3d, m.cyl, 0.075, 0.34, 0.075, { tint: "#5c3b22", flash: hitFlash });
    if ((link.arrows ?? 0) > 0) {
      for (let ar = -1; ar <= 1; ar++) {
        s.push(); s.translate(ar * 0.022, 0.20, ar * 0.014); drawUnit(gl3d, m.box, 0.026, 0.08, 0.026, { tint: "#4ff2c4", emissive: "#1f856c", emissiveIntensity: 0.4 }); s.pop();
      }
    }
    s.pop();

    // Shoulder Leather Baldric Sash
    s.push();
    s.translate(0.02, 0.24, 0);
    s.rotateZ(0.42);
    drawUnit(gl3d, m.box, 0.44, 0.075, 0.29, { tint: "#6e4628", flash: hitFlash });
    s.push(); s.translate(0.06, 0, 0.15); drawUnit(gl3d, m.box, 0.12, 0.09, 0.03, { tint: "#e4c36d", specPower: 64 }); s.pop();
    s.pop();

    // 2-Segment Articulated Hero Scarf / Half-Cloak
    drawChain2Seg(gl3d, 0, 0.40, -0.14, j.cloak1, 0, j.cloak2, 0.33, 0.24, 0.24, 0.045, {
      tint: "#14537c", flash: hitFlash
    });

    // 2-Joint Articulated Divine Wings
    if (link.wingsUnlocked) {
      const wOpts = {
        tint: link.flying ? "#e8fff8" : "#c8efe4",
        emissive: "#4ff2c4",
        emissiveIntensity: link.flying ? 0.55 : 0.28,
        specPower: 48
      };
      drawMultiJointWing(gl3d, 1, j.wingSpread, j.wingIn, j.wingOut, 0, 0.72 + j.wingSpread * 0.32, wOpts);
      drawMultiJointWing(gl3d, -1, j.wingSpread, j.wingIn, j.wingOut, 0, 0.72 + j.wingSpread * 0.32, wOpts);
    }

    // Neck -> Articulated Head Joint (Lifelike Skin Subsurface Shading)
    s.push();
    s.translate(0, 0.48, 0.01);
    drawUnit(gl3d, m.cyl, 0.14, 0.12, 0.14, { tint: "#f0c2a2", flash: hitFlash, texMode: 5 });
    s.translate(0, 0.12, 0);
    s.rotateY(j.headYaw);
    s.rotateX(j.headPitch);

    drawUnit(gl3d, m.sphere, 0.31, 0.33, 0.31, { tint: "#f6cfb2", flash: hitFlash, specPower: 12, texMode: 5 });
    // Crisp Hylian Blue Eyes, Periodic Blink & Brows
    const linkBlink = (t % 4.3) > 4.18 ? 0.18 : 1.0;
    s.push(); s.translate(0.062, 0.01, 0.135); drawUnit(gl3d, m.sphereLow, 0.042, 0.052 * linkBlink, 0.03, { tint: "#1c5ca8" }); s.pop();
    s.push(); s.translate(-0.062, 0.01, 0.135); drawUnit(gl3d, m.sphereLow, 0.042, 0.052 * linkBlink, 0.03, { tint: "#1c5ca8" }); s.pop();
    s.push(); s.translate(0.062, 0.052, 0.138); drawUnit(gl3d, m.box, 0.055, 0.016, 0.02, { tint: "#c99834" }); s.pop();
    s.push(); s.translate(-0.062, 0.052, 0.138); drawUnit(gl3d, m.box, 0.055, 0.016, 0.02, { tint: "#c99834" }); s.pop();
    // Pointed Hylian Ears
    s.push(); s.translate(0.16, 0, 0); s.rotateZ(-1.1); drawUnit(gl3d, m.cone, 0.06, 0.18, 0.05, { tint: "#f0c2a2", flash: hitFlash, texMode: 5 }); s.pop();
    s.push(); s.translate(-0.16, 0, 0); s.rotateZ(1.1); drawUnit(gl3d, m.cone, 0.06, 0.18, 0.05, { tint: "#f0c2a2", flash: hitFlash, texMode: 5 }); s.pop();
    // Sculpted Golden Hair & Cheek Locks
    s.push(); s.translate(0, 0.055, -0.02); drawUnit(gl3d, m.sphere, 0.34, 0.31, 0.34, { tint: "#e9be56", flash: hitFlash }); s.pop();
    s.push(); s.translate(0.08, 0.08, 0.1); s.rotateX(0.5); s.rotateZ(-0.4); drawUnit(gl3d, m.cone, 0.11, 0.18, 0.11, { tint: "#f4ce6a", flash: hitFlash }); s.pop();
    s.push(); s.translate(-0.08, 0.08, 0.1); s.rotateX(0.5); s.rotateZ(0.4); drawUnit(gl3d, m.cone, 0.11, 0.18, 0.11, { tint: "#f4ce6a", flash: hitFlash }); s.pop();
    s.push(); s.translate(0.125, -0.04, 0.09); drawUnit(gl3d, m.capsule, 0.045, 0.18, 0.045, { tint: "#e6b84e", flash: hitFlash }); s.pop();
    s.push(); s.translate(-0.125, -0.04, 0.09); drawUnit(gl3d, m.capsule, 0.045, 0.18, 0.045, { tint: "#e6b84e", flash: hitFlash }); s.pop();
    // 2-Segment Articulated Ponytail (positive rx1 trails behind -Z)
    drawChain2Seg(gl3d, 0, 0.04, -0.17, 0.85 + wb * 0.35, 0, 0.25 + Math.sin(t * 9) * 0.14, 0.10, 0.16, 0.16, 0.09, {
      tint: "#dfb044", flash: hitFlash
    });
    s.pop(); // end Head

    // Stowed Shield + Melee Weapon on back while wielding Bow
    if (showBow && !isSwinging) {
      s.push();
      s.translate(0.02, 0.22, -0.21);
      s.rotateY(Math.PI);
      s.rotateX(-0.08);
      drawEquippedShield3D(gl3d, m, s, game, 1.04);
      s.pop();
      if (!(link.swordBroken && link.equippedMelee === "master_sword") && game.cinematicScene !== "cavern_break" && game.cinematicScene !== "cavern_scatter") {
        s.push();
        s.translate(-0.14, 0.32, -0.20);
        s.rotateZ(-0.52);
        s.rotateX(-0.12);
        drawEquippedMelee3D(gl3d, m, s, game, false, 0.88);
        s.pop();
      }
    }

    // Left Multi-Joint Arm + Equipped Shield or Bow (+X side)
    drawArticulatedArm(gl3d, {
      sx: 0.24, sy: 0.38, sz: 0,
      shX: j.lShX, shY: j.lShY, shZ: j.lShZ, elbow: j.lElbow,
      upLen: 0.18, foreLen: 0.18, rad: 0.11,
      shoulderOpts: { tint: "#23364a", flash: hitFlash, specPower: 42 },
      upOpts: { tint: tunicColor, flash: hitFlash },
      foreOpts: { tint: "#3d2b1f", flash: hitFlash },
      handOpts: { tint: "#f6cfb2", flash: hitFlash, texMode: 5 }
    }, (g3, meshLib, stack) => {
      if (showBow && !isSwinging) {
        stack.rotateX(Math.PI * 0.5);
        stack.rotateZ(-0.18);
        drawEquippedBow3D(g3, meshLib, stack, game, 0.96);
        if (link.bowDrawing) {
          stack.push();
          stack.translate(0, 0, 0.14 - (link.bowCharge || 0) * 0.28);
          stack.scale(0.92, 0.92, 0.92);
          g3.drawMesh(meshLib.arrow, stack.top(), {
            tint: "#ffffff",
            emissive: link.bowCharge >= 0.85 ? "#4ff2c4" : "#225548",
            emissiveIntensity: 0.45 + (link.bowCharge || 0) * 0.55,
            specPower: 72
          });
          stack.pop();
        }
      } else {
        stack.translate(0.08, 0.03, 0.09);
        stack.rotateY(link.shielding ? 0.15 : 1.15);
        drawEquippedShield3D(g3, meshLib, stack, game, 1.15);
      }
    });

    // Right Multi-Joint Arm + Rauru Emerald Zonai Arm + Equipped Sword / Club (-X side)
    drawArticulatedArm(gl3d, {
      sx: -0.24, sy: 0.38, sz: 0,
      shX: j.rShX, shY: j.rShY, shZ: j.rShZ, elbow: j.rElbow,
      wristX: j.rWristX, wristY: j.rWristY, wristZ: j.rWristZ,
      upLen: 0.18, foreLen: 0.18, rad: 0.11,
      shoulderOpts: { tint: "#e4c36d", flash: hitFlash, texMode: 4 },
      upOpts: { tint: tunicColor, flash: hitFlash },
      foreOpts: { tint: "#1e3a38", emissive: "#4ff2c4", emissiveIntensity: 0.28, flash: hitFlash, texMode: 6 },
      handOpts: { tint: "#233e3b", flash: hitFlash, texMode: 6 }
    }, (g3, meshLib, stack) => {
      if (showBow && !isSwinging) return;
      stack.rotateX(Math.PI * 0.42);
      drawEquippedMelee3D(g3, meshLib, stack, game, isSwinging, 1.0);

      if (link.spinCharge > 0.15) {
        const ch = Math.min(1, link.spinCharge / 0.55);
        stack.push();
        stack.translate(0, 0.55, 0);
        drawUnit(g3, meshLib.sphereLow, 0.28 * ch, 0.28 * ch, 0.28 * ch, {
          tint: "#ffffff", emissive: "#4ff2c4", emissiveIntensity: 0.95, alpha: 0.7
        });
        stack.pop();
      }
    });

    s.pop(); // end Spine
    s.pop(); // end Pelvis
    s.pop(); // end Root
  }

  // =========================================================================
  // 2. Zelda & All Sages / Villager NPCs Multi-Joint 3D Rigs
  // =========================================================================
  function drawSageOrNpc3D(gl3d, ent, dt, gameTime, groundY, isNpc) {
    const safeDt = typeof dt === "number" ? dt : 0.016;
    const m = gl3d.meshes;
    const s = gl3d.stack;
    const wx = ent.x / TILE_SIZE;
    const wz = ent.y / TILE_SIZE;
    const col = ent.color || "#e4c36d";
    const game = window.zeldaGame;

    const dx = (wx - (animStates.get(ent)?.lastX ?? wx)) / Math.max(safeDt, 0.004);
    const dz = (wz - (animStates.get(ent)?.lastZ ?? wz)) / Math.max(safeDt, 0.004);
    const spd = Math.hypot(dx, dz);
    const targetMoveAng = spd > 0.25
      ? Math.atan2(dz, dx)
      : game && game.link
      ? Math.atan2(game.link.y - ent.y, game.link.x - ent.x)
      : Math.PI * 0.5;
    const targetRy = Math.PI * 0.5 - targetMoveAng;

    const anim = getAnim(ent, wx, wz, targetRy);
    anim.ry = dampAngle(anim.ry, targetRy, 9, safeDt);
    anim.lastX = wx;
    anim.lastZ = wz;

    const walking = spd > 0.2 || (ent.targetX !== undefined && Math.hypot(ent.targetX - ent.x, ent.targetY - ent.y) > 8);
    anim.walkBlend = damp(anim.walkBlend, walking ? 1 : 0, 10, safeDt);
    if (walking) anim.walkPhase += safeDt * 11;

    const wb = anim.walkBlend;
    const phase = anim.walkPhase;
    const sw = Math.sin(phase) * wb;
    const sw2 = Math.sin(phase + Math.PI) * wb;
    const idleTalk = Math.sin(gameTime * 2.6 + wx * 1.7);
    const isHestu = ent.id === "hestu";
    const isTulin = ent.id === "tulin";
    const isRito = isTulin || ent.id === "teba" || ent.id === "penn";
    const isZora = ent.id === "sidon" || ent.id === "yona" || ent.id === "dorephan";
    const isSidon = ent.id === "sidon";
    const isGerudo = ent.id === "riju" || ent.id === "buliara" || ent.id === "gerudo_shop";
    const isRiju = ent.id === "riju";
    const isGoron = ent.id === "yunobo" || ent.id === "bludo" || ent.id === "goron_shop";
    const isYunobo = ent.id === "yunobo";
    const isResearcher = ent.id === "purah" || ent.id === "robbie";
    const robeScale = ent.id === "dorephan" ? 1.42 : isGoron ? 1.24 : ent.id === "mineru" ? 1.16 : isTulin ? 0.88 : 1.0;

    // Smooth Head Tracking & Expressive Multi-Joint Arm Poses
    const talkDist = game && game.link ? Math.hypot(game.link.x - ent.x, game.link.y - ent.y) : 999;
    const attentive = talkDist < 220;
    const j = dampPose(anim.j, {
      pelvisY: Math.abs(Math.sin(phase)) * 0.045 * wb + Math.sin(gameTime * 2.3 + wx) * 0.018,
      hipL: sw * 0.58,
      kneeL: Math.max(0.05, -Math.cos(phase) * 0.65 * wb + 0.08),
      hipR: sw2 * 0.58,
      kneeR: Math.max(0.05, -Math.cos(phase + Math.PI) * 0.65 * wb + 0.08),
      spinePitch: wb * 0.14 + Math.sin(gameTime * 1.9 + wz) * 0.04,
      spineTwist: sw * 0.18 + (attentive ? Math.sin(gameTime * 1.7 + wx) * 0.08 : 0),
      headPitch: (attentive ? -0.06 : 0.04) + Math.sin(gameTime * 2.9 + wz) * 0.05,
      headYaw: Math.sin(gameTime * 1.4 + wx) * 0.12,
      lShX: isHestu ? -0.95 + Math.sin(gameTime * 11) * 0.45 : isRiju ? -0.55 : attentive ? -0.35 + idleTalk * 0.18 : sw2 * 0.45,
      lShZ: isTulin ? -0.55 - Math.sin(gameTime * 5) * 0.16 : -0.18,
      lElbow: isHestu ? 0.85 : isRiju ? 0.72 : 0.45 + idleTalk * 0.12,
      rShX: isHestu ? -0.95 - Math.sin(gameTime * 11) * 0.45 : isSidon ? -0.58 + idleTalk * 0.12 : attentive ? -0.42 - idleTalk * 0.22 : sw * 0.45,
      rShZ: isTulin ? 0.55 + Math.sin(gameTime * 5) * 0.16 : 0.18,
      rElbow: isHestu ? 0.85 : isSidon ? 0.65 : 0.48 - idleTalk * 0.12,
      cloak1: 0.18 + wb * 0.38 + Math.sin(gameTime * 4.2 + wx) * 0.06,
      cloak2: 0.12 + Math.sin(gameTime * 4.2 + wx - 0.8) * 0.12
    }, 10, safeDt);

    s.push();
    s.translate(wx, groundY + j.pelvisY, wz);
    s.rotateY(anim.ry);

    // Legs (visible beneath tunic / flowing robe slit)
    drawArticulatedLeg(gl3d, {
      hx: 0.10 * robeScale, hy: 0.44, hz: 0,
      hipPitch: j.hipL, kneePitch: j.kneeL, anklePitch: -j.hipL * 0.3,
      thighLen: 0.21 * robeScale, shinLen: 0.20 * robeScale, rad: 0.125 * robeScale,
      thighOpts: { tint: isZora ? "#426c8c" : isGoron ? "#6b4728" : "#2b3b4e" }, bootOpts: { tint: isGerudo ? "#d4af58" : "#4e3424" }
    });
    drawArticulatedLeg(gl3d, {
      hx: -0.10 * robeScale, hy: 0.44, hz: 0,
      hipPitch: j.hipR, kneePitch: j.kneeR, anklePitch: -j.hipR * 0.3,
      thighLen: 0.21 * robeScale, shinLen: 0.20 * robeScale, rad: 0.125 * robeScale,
      thighOpts: { tint: isZora ? "#426c8c" : isGoron ? "#6b4728" : "#2b3b4e" }, bootOpts: { tint: isGerudo ? "#d4af58" : "#4e3424" }
    });

    // Lower Flowing Robe Panels / Royal Dresses / Lab Coats
    if (ent.id === "zelda" || ent.id === "sonia" || ent.id === "rauru" || ent.id === "paya" || ent.id === "yona" || isResearcher || ent.id === "dorephan") {
      s.push();
      s.translate(0, 0.44, 0);
      s.rotateX(j.cloak1 * 0.4);
      s.translate(0, -0.18, 0);
      drawUnit(gl3d, m.cyl, 0.28 * robeScale, 0.39, 0.26 * robeScale, {
        tint: ent.id === "zelda" ? "#f4ecd4" : ent.id === "sonia" ? "#e8c47a" : ent.id === "rauru" ? "#1e2e36" : isResearcher ? "#dfe6ed" : ent.id === "dorephan" ? "#7a1d2e" : "#24384c"
      });
      s.pop();
    }

    // Torso / Spine
    s.push();
    s.translate(0, 0.50, 0);
    s.rotateY(j.spineTwist);
    s.rotateX(j.spinePitch);

    s.push();
    s.translate(0, 0.22, 0);
    drawUnit(gl3d, m.capsule, 0.34 * robeScale, 0.42 * (ent.id === "dorephan" ? 1.15 : 1), 0.26 * robeScale, {
      tint: isResearcher ? "#d9e2ea" : ent.id === "beedle" ? "#8c3b2b" : ent.id === "sayge" ? "#5a3d28" : col,
      emissive: col,
      emissiveIntensity: isNpc ? 0.12 : 0.24,
      specPower: 20
    });
    // Distinct Chest Emblems, Armor Plates & Sash Regalia
    if (ent.id === "zelda" || ent.id === "sonia" || ent.id === "tulin" || ent.id === "sidon" || ent.id === "riju" || ent.id === "yunobo" || ent.id === "mineru" || ent.id === "rauru") {
      s.push(); s.translate(0, 0.08, 0.14 * robeScale); drawUnit(gl3d, m.diamond, 0.075, 0.12, 0.05, { tint: col, emissive: col, emissiveIntensity: 0.9, texMode: 4 }); s.pop();
    }
    if (ent.id === "zelda") {
      s.push(); s.translate(0, 0.17, 0); s.rotateX(Math.PI * 0.5); drawUnit(gl3d, m.torus, 0.24, 0.24, 0.12, { tint: "#e4c36d", specPower: 76, texMode: 4 }); s.pop();
    } else if (ent.id === "rauru") {
      s.push(); s.translate(0, 0.17, 0); s.rotateX(Math.PI * 0.5); drawUnit(gl3d, m.torus, 0.27, 0.27, 0.16, { tint: "#e4c36d", emissive: "#4ff2c4", emissiveIntensity: 0.28, texMode: 4 }); s.pop();
      drawChain2Seg(gl3d, 0, 0.36, -0.15, 0.55 + Math.sin(gameTime * 2) * 0.08, 0, 0.25, 0.28, 0.34, 0.34, 0.10, { tint: "#dce6e0", texMode: 5 });
    } else if (ent.id === "sidon") {
      s.push(); s.translate(0, 0.14, 0.04); drawUnit(gl3d, m.box, 0.42, 0.10, 0.24, { tint: "#c4d6e8", specPower: 84, texMode: 4 }); s.pop();
    } else if (ent.id === "riju") {
      s.push(); s.translate(0.18, -0.04, -0.05); s.rotateX(0.5); drawUnit(gl3d, m.swordBlade, 0.45, 0.45, 0.45, { tint: "#e4c36d", texMode: 4 }); s.pop();
      s.push(); s.translate(-0.18, -0.04, -0.05); s.rotateX(0.5); drawUnit(gl3d, m.swordBlade, 0.45, 0.45, 0.45, { tint: "#e4c36d", texMode: 4 }); s.pop();
    } else if (ent.id === "tulin") {
      s.push(); s.translate(0, 0.14, 0.02); s.rotateX(Math.PI * 0.5); drawUnit(gl3d, m.torus, 0.22, 0.22, 0.14, { tint: "#3b8a82" }); s.pop();
      s.push(); s.translate(0.12, 0.12, -0.16); s.rotateZ(0.45); s.scale(0.52, 0.52, 0.52); gl3d.drawMesh(m.heroBow, s.top(), { tint: "#ffffff", texMode: 4 }); s.pop();
    } else if (ent.id === "sayge") {
      s.push(); s.translate(0, -0.03, 0.14); drawUnit(gl3d, m.box, 0.24, 0.30, 0.04, { tint: "#3b281a", texMode: 1 }); s.pop();
    }
    s.pop();

    // Unique Back Gear (Beedle Giant Beetle Pack, Goron Boulder Shell, Penn Courier Satchel)
    if (ent.id === "beedle") {
      s.push(); s.translate(0, 0.24, -0.24);
      drawUnit(gl3d, m.sphere, 0.42, 0.46, 0.32, { tint: "#2d8f44", specPower: 76, texMode: 4 });
      s.push(); s.translate(0, 0.26, -0.05); drawUnit(gl3d, m.cone, 0.14, 0.24, 0.10, { tint: "#e4c36d" }); s.pop();
      s.pop();
    } else if (isGoron) {
      s.push(); s.translate(0, 0.22, -0.22);
      drawUnit(gl3d, m.boulder, 0.46 * robeScale, 0.44 * robeScale, 0.34 * robeScale, { tint: "#6e4e34", texMode: 1 });
      s.pop();
    } else if (ent.id === "penn") {
      s.push(); s.translate(0.18, 0.12, -0.14);
      drawUnit(gl3d, m.box, 0.18, 0.22, 0.14, { tint: "#7a5230", texMode: 1 });
      s.pop();
    } else {
      // 2-Segment Flowing Sage Cloak / Long Scarf
      drawChain2Seg(gl3d, 0, 0.40, -0.14, j.cloak1, 0, j.cloak2, 0.30 * robeScale, 0.22, 0.22, 0.04, {
        tint: ent.id === "dorephan" ? "#9e233b" : ent.id === "teba" ? "#3b706c" : col
      });
    }

    // Articulated Neck & Head
    s.push();
    s.translate(0, 0.46 * (ent.id === "dorephan" ? 1.15 : 1), 0);
    drawUnit(gl3d, m.cyl, 0.13, 0.10, 0.13, { tint: "#e8c0a0" });
    s.translate(0, 0.12, 0);
    s.rotateY(j.headYaw);
    s.rotateX(j.headPitch);

    const skinTint = ent.id === "dorephan"
      ? "#4a7799"
      : ent.id === "yona"
      ? "#6cd0ba"
      : ent.id === "sidon"
      ? "#e8566d"
      : isRito
      ? (ent.id === "penn" ? "#eef6fa" : ent.id === "teba" ? "#cedee8" : "#f4fbff")
      : ent.id === "mineru"
      ? "#5f707c"
      : ent.id === "sonia"
      ? "#8c5838"
      : isGerudo
      ? "#c98b5f"
      : isGoron
      ? (ent.id === "bludo" ? "#98633b" : "#c68750")
      : ent.id === "rauru"
      ? "#dce3da"
      : "#f2ccb0";
    drawUnit(gl3d, m.sphere, 0.29 * (ent.id === "dorephan" ? 1.18 : 1), 0.3, 0.29 * (ent.id === "dorephan" ? 1.18 : 1), { tint: skinTint, specPower: 14, texMode: 5 });

    // Expressive Facial Eyes, Blinks & Irises
    if (ent.id !== "rauru" && ent.id !== "mineru") {
      const npcBlink = ((gameTime + wx) % 4.7) > 4.58 ? 0.16 : 1.0;
      s.push(); s.translate(0.065, 0.02, 0.132); drawUnit(gl3d, m.sphereLow, 0.048, 0.054 * npcBlink, 0.024, { tint: "#ffffff" }); s.pop();
      s.push(); s.translate(-0.065, 0.02, 0.132); drawUnit(gl3d, m.sphereLow, 0.048, 0.054 * npcBlink, 0.024, { tint: "#ffffff" }); s.pop();
      const irisTint = isRito ? "#ffd858" : ent.id === "zelda" ? "#26a678" : isZora ? "#ffe474" : "#1e3a52";
      s.push(); s.translate(0.065, 0.02, 0.143); drawUnit(gl3d, m.sphereLow, 0.026, 0.032 * npcBlink, 0.015, { tint: irisTint }); s.pop();
      s.push(); s.translate(-0.065, 0.02, 0.143); drawUnit(gl3d, m.sphereLow, 0.026, 0.032 * npcBlink, 0.015, { tint: irisTint }); s.pop();
    }

    // Distinct Headgear, Horns, Hair & Crowns per Character!
    if (ent.id === "zelda" || ent.id === "sonia") {
      s.push(); s.translate(0, 0.08, -0.03); drawUnit(gl3d, m.sphere, 0.32, 0.28, 0.33, { tint: ent.id === "sonia" ? "#dfd2b4" : "#f0cb68" }); s.pop();
      s.push(); s.translate(0.11, -0.04, 0.08); drawUnit(gl3d, m.capsule, 0.05, 0.22, 0.05, { tint: ent.id === "sonia" ? "#dfd2b4" : "#f0cb68" }); s.pop();
      s.push(); s.translate(-0.11, -0.04, 0.08); drawUnit(gl3d, m.capsule, 0.05, 0.22, 0.05, { tint: ent.id === "sonia" ? "#dfd2b4" : "#f0cb68" }); s.pop();
      s.push(); s.translate(0, 0.19, 0.04); drawUnit(gl3d, m.prism, 0.15, 0.15, 0.15, { tint: "#ffe680", emissive: "#f4d57a", emissiveIntensity: 0.45, texMode: 4 }); s.pop();
    } else if (ent.id === "sidon") {
      s.push(); s.translate(0, 0.16, -0.14); s.rotateX(-0.72); drawUnit(gl3d, m.cone, 0.13, 0.44, 0.24, { tint: "#e84a64" }); s.pop();
      s.push(); s.translate(0, 0.24, -0.22); s.rotateX(-0.85); drawUnit(gl3d, m.cone, 0.08, 0.28, 0.14, { tint: "#ffffff" }); s.pop();
      s.push(); s.translate(0.14, 0.08, 0.02); s.rotateZ(-0.9); drawUnit(gl3d, m.cone, 0.06, 0.22, 0.06, { tint: "#e4c36d", texMode: 4 }); s.pop();
      s.push(); s.translate(-0.14, 0.08, 0.02); s.rotateZ(0.9); drawUnit(gl3d, m.cone, 0.06, 0.22, 0.06, { tint: "#e4c36d", texMode: 4 }); s.pop();
      s.push(); s.translate(0, -0.02, 0.14); drawUnit(gl3d, m.box, 0.09, 0.024, 0.03, { tint: "#ffffff", emissive: "#ffe474", emissiveIntensity: 0.25 }); s.pop();
    } else if (ent.id === "dorephan") {
      s.push(); s.translate(0.14, 0.22, -0.08); s.rotateZ(-0.4); drawUnit(gl3d, m.cone, 0.12, 0.48, 0.14, { tint: "#f0d478", specPower: 64 }); s.pop();
      s.push(); s.translate(-0.14, 0.22, -0.08); s.rotateZ(0.4); drawUnit(gl3d, m.cone, 0.12, 0.48, 0.14, { tint: "#f0d478", specPower: 64 }); s.pop();
      s.push(); s.translate(0, 0.20, 0.06); drawUnit(gl3d, m.cyl, 0.22, 0.12, 0.22, { tint: "#f7de79", emissive: "#58b8ff", emissiveIntensity: 0.35, texMode: 4 }); s.pop();
    } else if (ent.id === "yona") {
      s.push(); s.translate(0, 0.15, -0.12); s.rotateX(-0.6); drawUnit(gl3d, m.cone, 0.14, 0.34, 0.20, { tint: "#7ef2d4" }); s.pop();
      s.push(); s.translate(0, 0.16, 0.11); drawUnit(gl3d, m.sphereLow, 0.09, 0.09, 0.05, { tint: "#ffffff", emissive: "#6ad9ff", emissiveIntensity: 0.45 }); s.pop();
    } else if (isRito) {
      s.push(); s.translate(0, -0.02, 0.16); s.rotateX(Math.PI * 0.5); drawUnit(gl3d, m.cone, 0.09, ent.id === "penn" ? 0.20 : 0.14, 0.09, { tint: "#f5b841" }); s.pop();
      s.push(); s.translate(0, 0.15, -0.05); drawUnit(gl3d, m.cone, 0.10, 0.24, 0.16, { tint: ent.id === "tulin" ? "#4ff2c4" : ent.id === "teba" ? "#3b706c" : "#f8e05a" }); s.pop();
    } else if (ent.id === "rauru") {
      s.push(); s.translate(0.16, 0.04, 0); s.rotateZ(-1.05); drawUnit(gl3d, m.horn, 0.65, 0.56, 0.65, { tint: "#dce6e0", texMode: 5 }); s.pop();
      s.push(); s.translate(-0.16, 0.04, 0); s.rotateZ(1.05); drawUnit(gl3d, m.horn, 0.65, 0.56, 0.65, { tint: "#dce6e0", texMode: 5 }); s.pop();
      s.push(); s.translate(0, 0.06, 0.15); drawUnit(gl3d, m.sphereLow, 0.065, 0.065, 0.03, { tint: "#4ff2c4", emissive: "#4ff2c4", emissiveIntensity: 1.05 }); s.pop();
    } else if (ent.id === "mineru") {
      s.push(); s.translate(0, 0.05, 0.14); drawUnit(gl3d, m.box, 0.24, 0.26, 0.06, { tint: "#d4b054", emissive: "#4ff2c4", emissiveIntensity: 0.45, texMode: 6 }); s.pop();
      s.push(); s.translate(0.14, 0.14, 0); s.rotateZ(-0.5); drawUnit(gl3d, m.horn, 0.52, 0.48, 0.52, { tint: "#4ff2c4", emissive: "#4ff2c4", emissiveIntensity: 0.45, texMode: 6 }); s.pop();
      s.push(); s.translate(-0.14, 0.14, 0); s.rotateZ(0.5); drawUnit(gl3d, m.horn, 0.52, 0.48, 0.52, { tint: "#4ff2c4", emissive: "#4ff2c4", emissiveIntensity: 0.45, texMode: 6 }); s.pop();
    } else if (isGerudo) {
      s.push(); s.translate(0, 0.08, -0.05); drawUnit(gl3d, m.sphere, 0.32, 0.28, 0.32, { tint: "#c83244" }); s.pop();
      s.push(); s.translate(0, 0.16, -0.18); s.rotateX(-0.7); drawUnit(gl3d, m.cone, 0.14, 0.38, 0.14, { tint: "#c83244" }); s.pop();
      s.push(); s.translate(0, 0.14, 0.13); drawUnit(gl3d, m.diamond, 0.08, 0.10, 0.04, { tint: "#f8e05a", specPower: 72 }); s.pop();
      if (ent.id === "gerudo_shop") {
        s.push(); s.translate(0, -0.05, 0.13); drawUnit(gl3d, m.box, 0.24, 0.11, 0.05, { tint: "#422c6a" }); s.pop();
      }
    } else if (ent.id === "purah" || ent.id === "robbie") {
      s.push(); s.translate(0, 0.13, 0.09); drawUnit(gl3d, m.box, 0.27, 0.09, 0.09, { tint: ent.id === "purah" ? "#ff88a8" : "#6ad9ff", emissive: "#4ff2c4", emissiveIntensity: 0.45, texMode: 4 }); s.pop();
      s.push(); s.translate(0, 0.12, -0.04); drawUnit(gl3d, m.sphere, 0.32, 0.26, 0.32, { tint: ent.id === "purah" ? "#e8eef4" : "#f2f4f8" }); s.pop();
    } else if (ent.id === "paya") {
      s.push(); s.translate(0, 0.12, -0.06); drawUnit(gl3d, m.cyl, 0.24, 0.22, 0.24, { tint: "#232a42" }); s.pop();
      s.push(); s.translate(0, 0.22, 0.08); drawUnit(gl3d, m.diamond, 0.08, 0.14, 0.04, { tint: "#f4d57a" }); s.pop();
    } else if (ent.id === "bludo") {
      s.push(); s.translate(0, -0.05, 0.14); drawUnit(gl3d, m.box, 0.26, 0.07, 0.06, { tint: "#e8eef2" }); s.pop();
    } else if (ent.id === "goron_shop") {
      s.push(); s.translate(0, 0.12, 0.10); drawUnit(gl3d, m.box, 0.24, 0.08, 0.06, { tint: "#ffb44d", emissive: "#ff8822", emissiveIntensity: 0.35 }); s.pop();
    } else if (isHestu) {
      s.push(); s.translate(0, 0.2, 0); drawUnit(gl3d, m.foliage, 0.52, 0.34, 0.52, { tint: "#6be378", texMode: 1 }); s.pop();
    } else if (ent.id === "beedle") {
      s.push(); s.translate(0, 0.12, 0.02); drawUnit(gl3d, m.sphere, 0.32, 0.22, 0.32, { tint: "#48321c" }); s.pop();
    }
    s.pop(); // end Head

    // Tulin, Chief Teba & Penn's Multi-Joint Wings!
    if (isRito) {
      const wingTint = ent.id === "penn" ? "#eef6ff" : ent.id === "teba" ? "#c2d4e2" : "#d6f2ff";
      drawMultiJointWing(gl3d, 1, 0.65, Math.sin(gameTime * 5) * 0.28, Math.sin(gameTime * 5 - 0.7) * 0.22, 0, 0.62, { tint: wingTint });
      drawMultiJointWing(gl3d, -1, 0.65, Math.sin(gameTime * 5) * 0.28, Math.sin(gameTime * 5 - 0.7) * 0.22, 0, 0.62, { tint: wingTint });
    }

    // Left Multi-Joint Arm (+X)
    drawArticulatedArm(gl3d, {
      sx: 0.23 * robeScale, sy: 0.36, sz: 0,
      shX: j.lShX, shZ: j.lShZ, elbow: j.lElbow,
      upLen: 0.17, foreLen: 0.17, rad: 0.105,
      upOpts: { tint: isResearcher ? "#d9e2ea" : col }, foreOpts: { tint: isResearcher ? "#d9e2ea" : col }, handOpts: { tint: skinTint }
    }, isHestu ? (g3, mL, st) => {
      st.translate(0, -0.02, 0.04);
      drawUnit(g3, mL.sphereLow, 0.14, 0.18, 0.14, { tint: "#f4d57a", emissive: "#80f28b", emissiveIntensity: 0.3 });
    } : isRiju ? (g3, mL, st) => {
      st.rotateX(Math.PI * 0.4);
      drawUnit(g3, mL.swordBlade, 0.45, 0.42, 0.45, { tint: "#f4d57a", texMode: 4, specPower: 96 });
    } : ent.id === "symin" || ent.id === "josha" ? (g3, mL, st) => {
      st.translate(0, -0.02, 0.04);
      drawUnit(g3, mL.box, 0.18, 0.22, 0.05, { tint: "#8c5b32", emissive: "#4ff2c4", emissiveIntensity: 0.25 });
    } : null);

    // Right Multi-Joint Arm (-X)
    drawArticulatedArm(gl3d, {
      sx: -0.23 * robeScale, sy: 0.36, sz: 0,
      shX: j.rShX, shZ: j.rShZ, elbow: j.rElbow,
      upLen: 0.17, foreLen: 0.17, rad: 0.105,
      upOpts: { tint: isResearcher ? "#d9e2ea" : col }, foreOpts: { tint: isResearcher ? "#d9e2ea" : col }, handOpts: { tint: skinTint }
    }, isHestu ? (g3, mL, st) => {
      st.translate(0, -0.02, 0.04);
      drawUnit(g3, mL.sphereLow, 0.14, 0.18, 0.14, { tint: "#f4d57a", emissive: "#80f28b", emissiveIntensity: 0.3 });
    } : isSidon || ent.id === "buliara" ? (g3, mL, st) => {
      st.rotateX(Math.PI * 0.35);
      drawUnit(g3, mL.cyl, 0.04, 0.85, 0.04, { tint: "#d8e6f4", emissive: ent.id === "buliara" ? "#f8e05a" : "#4ff2c4", emissiveIntensity: 0.3, texMode: 4 });
    } : isRiju ? (g3, mL, st) => {
      st.rotateX(Math.PI * 0.4);
      drawUnit(g3, mL.swordBlade, 0.45, 0.42, 0.45, { tint: "#f4d57a", texMode: 4, specPower: 96 });
    } : ent.id === "sayge" || isYunobo ? (g3, mL, st) => {
      st.rotateX(Math.PI * 0.35);
      drawUnit(g3, mL.cyl, 0.04, 0.52, 0.04, { tint: "#6b4728" });
      st.translate(0, 0.28, 0);
      drawUnit(g3, mL.box, 0.24, 0.18, 0.18, { tint: isYunobo ? "#54769c" : "#808c98", specPower: 72, texMode: 4 });
    } : null);

    s.pop(); // end Torso

    // Floating Sacred Spirit Ring
    if (!isNpc || ent.questId || ent.shop || ent.armorForge) {
      s.push();
      s.translate(0, 1.56 + Math.sin(gameTime * 3.5 + wx) * 0.06, 0);
      s.rotateX(Math.PI * 0.5);
      drawUnit(gl3d, m.torus, 0.32, 0.32, 0.32, {
        tint: col, emissive: col, emissiveIntensity: 0.85, alpha: 0.88
      });
      s.pop();
    }

    s.pop(); // end Root
  }

  // =========================================================================
  // 3. Demon King Ganondorf Multi-Joint 3D Boss Rig
  // =========================================================================
  function drawGanondorf3D(gl3d, g, dt, gameTime, groundY) {
    if (!g || !g.visible) return;
    const m = gl3d.meshes;
    const s = gl3d.stack;
    const wx = g.x / TILE_SIZE;
    const wz = g.y / TILE_SIZE;

    const targetRy = Math.PI * 0.5 - (g.facingAngle || Math.PI * 0.5);
    const anim = getAnim(g, wx, wz, targetRy);
    anim.ry = dampAngle(anim.ry, targetRy, 12, dt);

    const spd = Math.hypot((wx - anim.lastX) / Math.max(dt, 0.004), (wz - anim.lastZ) / Math.max(dt, 0.004));
    anim.lastX = wx;
    anim.lastZ = wz;
    const walking = spd > 0.25 && g.state === "stalk";
    anim.walkBlend = damp(anim.walkBlend, walking ? 1 : 0, 10, dt);
    if (walking) anim.walkPhase += dt * 9;

    const wb = anim.walkBlend;
    const sw = Math.sin(anim.walkPhase) * wb;
    const sw2 = Math.sin(anim.walkPhase + Math.PI) * wb;
    const flash = g.hitFlash > 0 ? 0.85 : 0;

    // Multi-state combat poses smoothly blended via joint damper!
    const isOrb = g.state === "cast_orbs" || g.state === "orb_cast";
    const isWindup = g.state === "telegraph_dash" || g.state === "windup" || g.state === "gloom_wave";
    const isLunge = g.state === "dash" || g.state === "slash";
    let tPelvisY = isOrb || g.state === "gloom_wave" ? 0.34 + Math.sin(gameTime * 4) * 0.08 : Math.abs(sw) * 0.05;
    let tSpinePitch = isLunge ? 0.34 : g.stunTimer > 0 ? 0.36 : isWindup ? -0.14 : 0.06;
    let tSpineTwist = isWindup ? -0.62 : isLunge ? 0.72 : sw * 0.18;
    let tHipL = isLunge ? -0.52 : sw * 0.55;
    let tKneeL = isLunge ? 0.56 : Math.max(0.08, -Math.cos(anim.walkPhase) * 0.6 * wb + 0.12);
    let tHipR = isLunge ? 0.44 : sw2 * 0.55;
    let tKneeR = isLunge ? 0.34 : Math.max(0.08, -Math.cos(anim.walkPhase + Math.PI) * 0.6 * wb + 0.12);

    let tLShX = g.state === "gloom_wave" ? -2.2 : isOrb ? -1.45 : isWindup ? -1.1 : g.stunTimer > 0 ? 0.3 : sw2 * 0.4;
    let tLElbow = isOrb || g.state === "gloom_wave" ? 0.25 : 0.65;
    let tRShX = g.state === "gloom_wave" ? -2.2 : isWindup ? -2.05 : isLunge ? 0.85 : isOrb ? -1.45 : -0.35;
    let tRShY = isWindup ? -0.45 : isLunge ? 0.55 : 0;
    let tRElbow = isWindup ? 0.9 : isLunge ? 0.18 : 0.55;

    const j = dampPose(anim.j, {
      pelvisY: tPelvisY,
      hipL: tHipL, kneeL: tKneeL,
      hipR: tHipR, kneeR: tKneeR,
      spinePitch: tSpinePitch,
      spineTwist: tSpineTwist,
      headPitch: g.stunTimer > 0 ? 0.35 : -tSpinePitch * 0.5,
      headYaw: -tSpineTwist * 0.55,
      lShX: tLShX, lElbow: tLElbow,
      rShX: tRShX, rShY: tRShY, rElbow: tRElbow,
      cape1: 0.34 + (g.state === "orb_cast" ? 0.42 : 0.16) + Math.sin(gameTime * 6.5) * 0.09,
      cape2: 0.22 + Math.sin(gameTime * 6.5 - 0.9) * 0.16,
      mane1: 0.48 + Math.sin(gameTime * 5) * 0.08,
      mane2: 0.28 + Math.sin(gameTime * 5 - 0.8) * 0.12
    }, g.state === "slash" ? 26 : 12, dt);

    if (g.dashGhosts && g.dashGhosts.length > 0) {
      for (const gh of g.dashGhosts) {
        s.push();
        s.translate(gh.x / TILE_SIZE, groundY + 0.78, gh.y / TILE_SIZE);
        drawUnit(gl3d, m.capsule, 0.72, 1.50, 0.52, {
          tint: "#600d20", emissive: "#ff2e5c", emissiveIntensity: 0.8 * gh.alpha, alpha: gh.alpha * 0.45
        });
        s.pop();
      }
    }

    s.push();
    s.translate(wx, groundY + j.pelvisY, wz);
    s.rotateY(anim.ry);
    s.scale(1.48, 1.48, 1.48);

    // Multi-Joint Legs + Crimson Hakama & Gerudo Armored Greaves (flush on groundY!)
    drawArticulatedLeg(gl3d, {
      hx: 0.16, hy: 0.57, hz: 0,
      hipPitch: j.hipL, kneePitch: j.kneeL, anklePitch: -j.hipL * 0.3,
      thighLen: 0.27, shinLen: 0.26, rad: 0.14,
      thighOpts: { tint: "#23121b", flash },
      shinOpts: { tint: "#3b1b26", flash },
      bootOpts: { tint: "#d8ae4e", flash, specPower: 64, texMode: 4 }
    });
    drawArticulatedLeg(gl3d, {
      hx: -0.16, hy: 0.57, hz: 0,
      hipPitch: j.hipR, kneePitch: j.kneeR, anklePitch: -j.hipR * 0.3,
      thighLen: 0.27, shinLen: 0.26, rad: 0.14,
      thighOpts: { tint: "#23121b", flash },
      shinOpts: { tint: "#3b1b26", flash },
      bootOpts: { tint: "#d8ae4e", flash, specPower: 64, texMode: 4 }
    });

    // Articulated Spine & Regal ToTK Gerudo Warlord Torso
    s.push();
    s.translate(0, 0.56, 0);
    s.rotateY(j.spineTwist);
    s.rotateX(j.spinePitch);

    // Crimson & Gold Gerudo Obi Belt + Flared Hakama Skirt Plates
    s.push();
    s.translate(0, 0.05, 0);
    drawUnit(gl3d, m.cyl, 0.46, 0.16, 0.34, { tint: "#96142b", flash });
    s.push(); s.translate(0, 0.04, 0.16); drawUnit(gl3d, m.box, 0.14, 0.11, 0.06, { tint: "#e6c35c", specPower: 80, texMode: 4 }); s.pop();
    s.pop();
    s.push(); s.translate(0.17, -0.10, 0); s.rotateZ(0.22); drawUnit(gl3d, m.box, 0.12, 0.34, 0.32, { tint: "#2a131f", flash }); s.pop();
    s.push(); s.translate(-0.17, -0.10, 0); s.rotateZ(-0.22); drawUnit(gl3d, m.box, 0.12, 0.34, 0.32, { tint: "#2a131f", flash }); s.pop();

    // Muscular Bare Olive-Bronze Gerudo Chest + Broad Shoulders
    const skinTint = g.isFinaleForm ? "#56433a" : "#6c5845";
    s.push();
    s.translate(0, 0.30, 0);
    drawUnit(gl3d, m.capsule, 0.48, 0.54, 0.32, { tint: skinTint, emissive: g.isFinaleForm ? "#4a0518" : "#000000", emissiveIntensity: g.isFinaleForm ? 0.38 : 0, flash, texMode: 5 });
    s.pop();

    // Asymmetrical Crimson-Gold Gerudo Shoulder Sash / Half-Tunic across Left Torso (+X)
    s.push();
    s.translate(0.10, 0.33, 0.02);
    s.rotateZ(-0.48);
    drawUnit(gl3d, m.box, 0.30, 0.44, 0.35, { tint: "#6e1022", flash });
    s.push(); s.translate(-0.15, 0, 0); drawUnit(gl3d, m.box, 0.04, 0.46, 0.37, { tint: "#e4c25e", texMode: 4, specPower: 82 }); s.pop();
    s.pop();

    // Glowing Gloom Core / Demon King Crest on chest (intense in Finale, subtle dark ember pre-finale)
    if (g.isFinaleForm || g.state === "gloom_wave" || g.state === "orb_cast") {
      s.push();
      s.translate(0, 0.34, 0.17);
      drawUnit(gl3d, m.diamond, 0.13, 0.18, 0.08, { tint: "#ff2e5c", emissive: "#ff2e5c", emissiveIntensity: g.isFinaleForm ? 1.15 : 0.65 });
      s.pop();
    }

    // 2-Segment Regal Demon King Scarlet & Gold-Trimmed Cape
    drawChain2Seg(gl3d, 0, 0.49, -0.18, j.cape1, 0, j.cape2, 0.54, 0.44, 0.44, 0.05, {
      tint: "#610b1f", emissive: "#28030a", emissiveIntensity: 0.35
    });

    // Left Multi-Joint Arm (+X: Armored Pauldron & Gold Bracer)
    drawArticulatedArm(gl3d, {
      sx: 0.33, sy: 0.45, sz: 0,
      shX: j.lShX, shZ: -0.22, elbow: j.lElbow,
      upLen: 0.23, foreLen: 0.23, rad: 0.13,
      shoulderOpts: { tint: "#d8ae4e", flash, specPower: 84, texMode: 4 },
      upOpts: { tint: "#6e1022", flash },
      foreOpts: { tint: "#2f1922", flash, texMode: 4, specPower: 68 },
      handOpts: { tint: skinTint, flash, texMode: 5 }
    });

    // Right Multi-Joint Arm + ToTK Gloom Katana (-X: Bare Gerudo Shoulder, Gauntlet & Curved Odachi)
    drawArticulatedArm(gl3d, {
      sx: -0.33, sy: 0.45, sz: 0,
      shX: j.rShX, shY: j.rShY, shZ: 0.22, elbow: j.rElbow,
      upLen: 0.23, foreLen: 0.23, rad: 0.13,
      shoulderOpts: { tint: skinTint, flash, texMode: 5 },
      upOpts: { tint: skinTint, flash, texMode: 5 },
      foreOpts: { tint: "#2f1922", flash, texMode: 4, specPower: 68 },
      handOpts: { tint: skinTint, flash, texMode: 5 }
    }, (g3, meshLib, stack) => {
      stack.rotateX(Math.PI * 0.44);
      stack.scale(1.08, 1.08, 1.08);
      g3.drawMesh(meshLib.gloomKatana, stack.top(), {
        tint: "#ffffff",
        emissive: "#ff2e5c",
        emissiveIntensity: g.state === "slash" || g.state === "windup" || g.state === "dash" ? 1.1 : 0.45,
        texMode: 4, specPower: 96
      });
    });

    // Neck -> Chiseled Human Gerudo Warlord Face, Secret Stone Circlet & Trailing Crimson Mane
    s.push();
    s.translate(0, 0.54, 0.01);
    drawUnit(gl3d, m.cyl, 0.17, 0.14, 0.16, { tint: skinTint, flash, texMode: 5 });
    s.translate(0, 0.16, 0.01);
    s.rotateY(j.headYaw);
    s.rotateX(j.headPitch);

    // Sculpted Cranium & Strong Gerudo Jaw (no snout!)
    drawUnit(gl3d, m.sphere, 0.30, 0.34, 0.30, { tint: skinTint, flash, specPower: 16, texMode: 5 });
    s.push(); s.translate(0, -0.08, 0.04); drawUnit(gl3d, m.box, 0.17, 0.13, 0.20, { tint: "#604e3d", flash, texMode: 5 }); s.pop();
    // Aquiline Human Nose Bridge
    s.push(); s.translate(0, -0.015, 0.155); drawUnit(gl3d, m.box, 0.042, 0.088, 0.052, { tint: "#6e5a47", flash, texMode: 5 }); s.pop();
    // Pointed Gerudo Ears
    s.push(); s.translate(0.16, 0.01, 0); s.rotateZ(-0.28); drawUnit(gl3d, m.capsule, 0.032, 0.10, 0.032, { tint: skinTint, texMode: 5 }); s.pop();
    s.push(); s.translate(-0.16, 0.01, 0); s.rotateZ(0.28); drawUnit(gl3d, m.capsule, 0.032, 0.10, 0.032, { tint: skinTint, texMode: 5 }); s.pop();
    // Stern Furrowed Crimson Eyebrows & Glowing Golden-Red Eyes
    s.push(); s.translate(0.062, 0.052, 0.148); s.rotateZ(-0.22); drawUnit(gl3d, m.box, 0.075, 0.024, 0.025, { tint: "#7a1224" }); s.pop();
    s.push(); s.translate(-0.062, 0.052, 0.148); s.rotateZ(0.22); drawUnit(gl3d, m.box, 0.075, 0.024, 0.025, { tint: "#7a1224" }); s.pop();
    s.push(); s.translate(0.058, 0.022, 0.148); drawUnit(gl3d, m.sphereLow, 0.038, 0.022, 0.016, { tint: "#ffb838", emissive: "#ff3a22", emissiveIntensity: 1.15 }); s.pop();
    s.push(); s.translate(-0.058, 0.022, 0.148); drawUnit(gl3d, m.sphereLow, 0.038, 0.022, 0.016, { tint: "#ffb838", emissive: "#ff3a22", emissiveIntensity: 1.15 }); s.pop();

    // Sculpted Crimson Gerudo Chin Beard & Lush Temple Hair
    s.push(); s.translate(0, -0.15, 0.105); drawUnit(gl3d, m.box, 0.095, 0.09, 0.068, { tint: "#8c152a", texMode: 5 }); s.pop();
    s.push(); s.translate(0, 0.085, -0.02); drawUnit(gl3d, m.sphere, 0.33, 0.25, 0.34, { tint: "#9e1730", flash }); s.pop();
    s.push(); s.translate(0.125, -0.02, 0.07); drawUnit(gl3d, m.capsule, 0.055, 0.18, 0.055, { tint: "#8e152c", flash }); s.pop();
    s.push(); s.translate(-0.125, -0.02, 0.07); drawUnit(gl3d, m.capsule, 0.055, 0.18, 0.055, { tint: "#8e152c", flash }); s.pop();

    // Gold Gerudo Forehead Circlet & Glowing Secret Stone of Darkness
    s.push(); s.translate(0, 0.095, 0.01); s.rotateX(Math.PI * 0.5); drawUnit(gl3d, m.torus, 0.295, 0.295, 0.22, { tint: "#e4c25e", specPower: 88, texMode: 4 }); s.pop();
    s.push(); s.translate(0, 0.105, 0.155); drawUnit(gl3d, m.diamond, 0.11, 0.16, 0.07, { tint: "#ff4422", emissive: "#ff2e5c", emissiveIntensity: g.isFinaleForm ? 1.5 : 1.0 }); s.pop();

    // Demon King Curved Gloom Horns ONLY in Finale Demon King transformation!
    if (g.isFinaleForm) {
      s.push(); s.translate(0.13, 0.15, 0.02); s.rotateZ(-0.44); drawUnit(gl3d, m.horn, 0.92, 0.92, 0.92, { tint: "#ff2e5c", emissive: "#ff1f4a", emissiveIntensity: 0.72, texMode: 4 }); s.pop();
      s.push(); s.translate(-0.13, 0.15, 0.02); s.rotateZ(0.44); drawUnit(gl3d, m.horn, 0.92, 0.92, 0.92, { tint: "#ff2e5c", emissive: "#ff1f4a", emissiveIntensity: 0.72, texMode: 4 }); s.pop();
    }

    // 2-Segment Crimson Demon Mane trailing cleanly down back (+rx1)
    drawChain2Seg(gl3d, 0, 0.03, -0.16, j.mane1, 0, j.mane2, 0.34, 0.34, 0.34, 0.14, {
      tint: "#9e1730", emissive: "#3a040e", emissiveIntensity: 0.35
    });
    s.pop(); // end Head

    s.pop(); // end Spine

    if (g.stunTimer > 0) {
      s.push();
      s.translate(0, 1.78, 0);
      s.rotateX(Math.PI * 0.5);
      s.rotateZ(gameTime * 6);
      drawUnit(gl3d, m.torus, 0.62, 0.62, 0.62, { tint: "#4ff2c4", emissive: "#4ff2c4", emissiveIntensity: 0.95 });
      s.pop();
    }

    s.pop();
  }

  // =========================================================================
  // 4. All Monsters & Bosses Multi-Joint Smoothed 3D Rigs
  // =========================================================================
  function drawEnemy3D(gl3d, e, dt, gameTime, groundY) {
    if (!e || e.hp <= 0) return;
    const m = gl3d.meshes;
    const s = gl3d.stack;
    const wx = e.x / TILE_SIZE;
    const wz = e.y / TILE_SIZE;
    const flash = e.hitFlash > 0 ? 0.85 : 0;

    // Measure actual displacement AND prefer explicit AI facingAngle so knockback NEVER spins enemies backward!
    const prevAnim = animStates.get(e);
    const dispVx = (wx - (prevAnim ? prevAnim.lastX : wx)) / Math.max(dt, 0.004);
    const dispVz = (wz - (prevAnim ? prevAnim.lastZ : wz)) / Math.max(dt, 0.004);
    const dispSpd = Math.hypot(dispVx, dispVz);
    const aimAng =
      e.facingAngle !== undefined
        ? e.facingAngle
        : dispSpd > 0.35
        ? Math.atan2(dispVz, dispVx)
        : Math.PI * 0.5;
    const targetRy = Math.PI * 0.5 - aimAng;

    const anim = getAnim(e, wx, wz, targetRy);
    const prevRy = anim.ry;
    anim.ry = dampAngle(anim.ry, targetRy, 12, dt);
    anim.lastX = wx;
    anim.lastZ = wz;
    const turnVel = wrapAngle(anim.ry - prevRy) / Math.max(dt, 0.004);

    const isStun = (e.stunTimer || 0) > 0;
    const activeMove = !isStun && (e.isMoving || dispSpd > 0.32);
    const targetWalk = activeMove ? Math.min(1.2, Math.max(dispSpd * 0.36, e.isMoving ? 0.92 : 0)) : 0;
    anim.walkBlend = damp(anim.walkBlend, targetWalk, 12, dt);
    anim.walkPhase += dt * (2.6 + anim.walkBlend * 9.5);

    const wb = anim.walkBlend;
    const phase = anim.walkPhase;
    const sw = Math.sin(phase) * wb;
    const sw2 = Math.sin(phase + Math.PI) * wb;
    const j = anim.j;

    // Smooth Melee Strike Arc + Telegraph Windup + Ranged Cast Pulse + Hit Stagger Recoil!
    const dur = e.attackDuration || 1.0;
    const atkLeft = e.attackCooldown || 0;
    const swingU = atkLeft > dur * 0.52 ? 1 - (atkLeft - dur * 0.52) / (dur * 0.48) : -1;
    const windUp = (e.windupTimer || 0) > 0 ? Math.min(1, e.windupTimer * 3.8) : 0;
    const swingArc = swingU >= 0 ? Math.sin(swingU * Math.PI) : 0;
    const castArc = (e.castTimer || 0) > 0 ? Math.sin(Math.min(1, e.castTimer / 0.45) * Math.PI) : 0;
    const recoil = isStun ? Math.min(0.6, e.stunTimer * 0.95) : e.hitFlash > 0 ? 0.28 : 0;
    const breath = Math.sin(gameTime * 3.1 + wx * 1.4);

    s.push();
    s.translate(wx, groundY, wz);

    // ---- EVERMEAN (Smooth Tree-to-Monster Awakening + Snapping Bark Claws!) ----
    if (e.kind === "evermean") {
      anim.awakenBlend = damp(anim.awakenBlend, e.disguised ? 0 : 1, 8, dt);
      const ab = anim.awakenBlend;
      const sway = Math.sin(gameTime * 1.6 + wx * 2.1) * (0.025 + ab * 0.04);
      dampPose(j, {
        hop: Math.abs(Math.sin(phase)) * 0.14 * ab * wb,
        hipL: sw * 0.68 * ab,
        kneeL: (0.24 + Math.max(0, -Math.cos(phase)) * 0.58) * ab,
        hipR: sw2 * 0.68 * ab,
        kneeR: (0.24 + Math.max(0, -Math.cos(phase + Math.PI)) * 0.58) * ab,
        shLX: (-0.85 + Math.sin(phase) * 0.55 - swingArc * 1.15 + recoil * 0.8) * ab,
        shRX: (-0.85 - Math.sin(phase) * 0.55 - swingArc * 1.15 + recoil * 0.8) * ab,
        elbow: (0.55 + Math.cos(phase) * 0.35 - swingArc * 0.4) * ab,
        spineLean: ab * (0.14 + swingArc * 0.25 - recoil * 0.65)
      }, 13, dt);

      s.translate(0, j.hop, 0);
      if (ab > 0.02) s.rotateY(anim.ry * ab);
      s.rotateZ(sway);

      if (ab > 0.05) {
        drawArticulatedLeg(gl3d, {
          hx: 0.15, hy: 0.36, hz: 0,
          hipPitch: j.hipL, kneePitch: j.kneeL,
          thighLen: 0.19, shinLen: 0.17, rad: 0.14,
          thighOpts: { tint: "#482c1a", flash, texMode: 1 }, bootOpts: { tint: "#362012", flash, texMode: 1 }
        });
        drawArticulatedLeg(gl3d, {
          hx: -0.15, hy: 0.36, hz: 0,
          hipPitch: j.hipR, kneePitch: j.kneeR,
          thighLen: 0.19, shinLen: 0.17, rad: 0.14,
          thighOpts: { tint: "#482c1a", flash, texMode: 1 }, bootOpts: { tint: "#362012", flash, texMode: 1 }
        });
      }

      s.push();
      s.translate(0, 0.25 * ab, 0);
      s.rotateX(j.spineLean);
      s.push(); s.translate(0, 0.44, 0); drawUnit(gl3d, m.cyl, 0.26 + 0.07 * ab, 0.90, 0.26 + 0.07 * ab, { tint: "#4e301e", flash, texMode: 1 }); s.pop();

      if (ab > 0.15) {
        s.push(); s.translate(0.09, 0.56, 0.18); drawUnit(gl3d, m.sphereLow, 0.065 * ab, 0.065 * ab, 0.04, { tint: "#ff2e5c", emissive: "#ff2e5c", emissiveIntensity: 1.3 * ab }); s.pop();
        s.push(); s.translate(-0.09, 0.56, 0.18); drawUnit(gl3d, m.sphereLow, 0.065 * ab, 0.065 * ab, 0.04, { tint: "#ff2e5c", emissive: "#ff2e5c", emissiveIntensity: 1.3 * ab }); s.pop();
        drawArticulatedArm(gl3d, {
          sx: 0.26, sy: 0.56, sz: 0.04, shX: j.shLX, shZ: -0.45 * ab, elbow: j.elbow,
          upLen: 0.26, foreLen: 0.26, rad: 0.11, upOpts: { tint: "#4c2f1d", flash, texMode: 1 }
        });
        drawArticulatedArm(gl3d, {
          sx: -0.26, sy: 0.56, sz: 0.04, shX: j.shRX, shZ: 0.45 * ab, elbow: j.elbow,
          upLen: 0.26, foreLen: 0.26, rad: 0.11, upOpts: { tint: "#4c2f1d", flash, texMode: 1 }
        });
      }

      // Organic Leafy Needle Bough Crown (using ruffled foliage clusters + cones)
      s.push();
      s.translate(0, 0.98, 0);
      s.rotateZ(sway * 1.35);
      drawUnit(gl3d, m.foliage, 1.05, 0.85, 1.05, { tint: "#245d36", flash, texMode: 1 });
      s.push(); s.translate(0, 0.44, 0); s.rotateZ(sway); drawUnit(gl3d, m.foliage, 0.78, 0.72, 0.78, { tint: "#2f7846", flash, texMode: 1 }); s.pop();
      s.pop();

      s.pop();
      s.pop();
      return;
    }

    // ---- CHUCHU (Elastic Gelatin Squash & Stretch + Floating Internal Nucleus) ----
    if (e.kind === "chuchu") {
      dampPose(j, {
        hop: Math.max(0, Math.sin(phase) * (0.28 * wb)),
        sq: Math.sin(phase * 2) * (0.14 + 0.15 * wb) - swingArc * 0.22 - recoil * 0.25,
        tiltX: wb * 0.28 + swingArc * 0.35 - recoil * 0.45,
        eyeBob: Math.sin(gameTime * 7.5 + wx) * 0.04
      }, 15, dt);
      const sy = Math.max(0.55, 1 + j.sq);
      const sxz = 1 / Math.sqrt(sy);
      s.translate(0, j.hop, 0);
      s.rotateY(anim.ry);
      s.rotateX(j.tiltX);
      s.translate(0, 0.24 * sy, 0);
      drawUnit(gl3d, m.sphere, 0.58 * sxz, 0.50 * sy, 0.58 * sxz, {
        tint: "#3bd3ff", emissive: "#116c94", emissiveIntensity: 0.45, flash, specPower: 96, alpha: 0.88, rim: 0.65
      });
      s.push();
      s.translate(0, 0.16 * sy, 0);
      drawUnit(gl3d, m.sphereLow, 0.30 * sxz, 0.26 * sy, 0.30 * sxz, { tint: "#9ef0ff", alpha: 0.72 });
      s.pop();
      s.push(); s.translate(0.10, 0.06 + j.eyeBob, 0.23 * sxz); drawUnit(gl3d, m.sphereLow, 0.065, 0.08, 0.03, { tint: "#fff485", emissive: "#ffe460", emissiveIntensity: 0.8 }); s.pop();
      s.push(); s.translate(-0.10, 0.06 - j.eyeBob, 0.23 * sxz); drawUnit(gl3d, m.sphereLow, 0.065, 0.08, 0.03, { tint: "#fff485", emissive: "#ffe460", emissiveIntensity: 0.8 }); s.pop();
      s.pop();
      return;
    }

    // ---- KEESE (Banking Turn Roll + Phase-Lagged Bat Wings + Strike Swoop!) ----
    if (e.kind === "keese") {
      const flapFreq = 18 + wb * 6;
      const f = Math.sin(gameTime * flapFreq + wx * 2);
      const fLag = Math.sin(gameTime * flapFreq + wx * 2 - 0.72);
      const bankRoll = Math.max(-0.55, Math.min(0.55, turnVel * 0.08));
      dampPose(j, {
        alt: 1.05 + Math.sin(gameTime * 4 + wx) * 0.14 - f * 0.06 - swingArc * 0.28,
        pitch: 0.22 + f * 0.12 + swingArc * 0.42 - recoil * 0.5,
        bank: bankRoll,
        wIn: f * 0.72,
        wOut: fLag * 0.60
      }, 22, dt);

      s.translate(0, j.alt, 0);
      s.rotateY(anim.ry);
      s.rotateZ(j.bank);
      s.rotateX(j.pitch);
      drawUnit(gl3d, m.sphere, 0.27, 0.25, 0.29, { tint: "#221d2f", flash });
      s.push(); s.translate(0, 0.04, 0.14); drawUnit(gl3d, m.sphereLow, 0.10, 0.10, 0.04, { tint: "#ff2e5c", emissive: "#ff2e5c", emissiveIntensity: 1.25 }); s.pop();
      s.push(); s.translate(0.09, 0.14, 0); s.rotateZ(-0.35); drawUnit(gl3d, m.cone, 0.07, 0.16, 0.07, { tint: "#231e30", flash }); s.pop();
      s.push(); s.translate(-0.09, 0.14, 0); s.rotateZ(0.35); drawUnit(gl3d, m.cone, 0.07, 0.16, 0.07, { tint: "#231e30", flash }); s.pop();
      drawMultiJointWing(gl3d, 1, 0.88, j.wIn, j.wOut, 0, 0.42, { tint: "#2c223c", flash, doubleSided: true });
      drawMultiJointWing(gl3d, -1, 0.88, j.wIn, j.wOut, 0, 0.42, { tint: "#2c223c", flash, doubleSided: true });
      s.pop();
      return;
    }

    // ---- BOKOBLIN / MOBLIN / HORRIBLIN / LIZALFOS / GIBDO (Full Anatomical Multi-Joint Rigs!) ----
    if (e.kind === "bokoblin" || e.kind === "moblin" || e.kind === "horriblin" || e.kind === "lizalfos" || e.kind === "gibdo") {
      const isMob = e.kind === "moblin";
      const isHor = e.kind === "horriblin";
      const isLiz = e.kind === "lizalfos";
      const isGib = e.kind === "gibdo";
      const isElite = Boolean(e.elite);
      const bodyCol = isMob ? "#9b5038" : isHor ? "#5e5068" : isLiz ? "#479a52" : isGib ? "#c4b28e" : isElite ? "#d6dae6" : "#c74848";
      const darkCol = isMob ? "#4d271c" : isHor ? "#33283d" : isLiz ? "#266031" : isGib ? "#7b6952" : isElite ? "#4d5264" : "#6c2424";
      const clubLift = windUp * -1.45 + swingArc * 1.65 - castArc * 1.1 + recoil * 0.75;
      const sc = isMob ? 1.34 : isHor ? 1.08 : 1.0;

      dampPose(j, {
        bob: isGib
          ? 0.20 + Math.sin(gameTime * 3.5 + wx) * 0.08 - recoil * 0.08
          : Math.abs(Math.sin(phase)) * (isHor ? 0.11 : 0.07) * wb + breath * 0.012,
        hipL: sw * (isHor ? 0.85 : 0.72) + recoil * 0.25,
        kneeL: (isLiz || isHor ? 0.52 : 0.16) + Math.max(0, -Math.cos(phase)) * 0.72 * wb,
        hipR: sw2 * (isHor ? 0.85 : 0.72) - recoil * 0.25,
        kneeR: (isLiz || isHor ? 0.52 : 0.16) + Math.max(0, -Math.cos(phase + Math.PI)) * 0.72 * wb,
        spinePitch: (isHor ? 0.68 : isLiz ? 0.45 : isMob ? 0.28 : isGib ? 0.18 : 0.14) + wb * 0.18 + swingArc * 0.30 - windUp * 0.22 - recoil * 0.65,
        spineTwist: sw * 0.26 + swingArc * 0.58 - windUp * 0.4 - recoil * 0.35,
        headPitch: (isHor ? -0.45 : isLiz ? -0.32 - castArc * 0.35 : breath * 0.05) + recoil * 0.45,
        headYaw: wb < 0.2 ? Math.sin(gameTime * 2.1 + wz) * 0.26 : Math.sin(phase) * 0.08,
        lShX: sw2 * (isHor ? 0.85 : 0.58) - (isHor ? 0.55 : 0.28) - castArc * 0.9 + recoil * 0.6,
        lElbow: (isHor ? 0.32 : 0.45) + wb * 0.35,
        rShX: -0.58 + sw * (isHor ? 0.75 : 0.48) + clubLift,
        rElbow: (isHor ? 0.32 : 0.58) + windUp * 0.45 - swingArc * 0.25,
        tail1: Math.sin(gameTime * 8 + wx) * (0.28 + wb * 0.24),
        tail2: Math.sin(gameTime * 8 + wx - 0.85) * (0.35 + wb * 0.28),
        gWIn: Math.sin(gameTime * 16 + wx) * 0.44 + swingArc * 0.35,
        gWOut: Math.sin(gameTime * 16 + wx - 0.7) * 0.38
      }, 16, dt);

      s.translate(0, j.bob, 0);
      s.rotateY(anim.ry);
      s.scale(sc, sc, sc);

      drawArticulatedLeg(gl3d, {
        hx: 0.11, hy: 0.42, hz: 0,
        hipPitch: j.hipL, kneePitch: j.kneeL, kneeBackSign: isLiz ? -1 : 1,
        thighLen: isMob ? 0.23 : 0.20, shinLen: isMob ? 0.23 : 0.20, rad: 0.125,
        thighOpts: { tint: darkCol, flash, texMode: isElite ? 4 : 5 }
      });
      drawArticulatedLeg(gl3d, {
        hx: -0.11, hy: 0.42, hz: 0,
        hipPitch: j.hipR, kneePitch: j.kneeR, kneeBackSign: isLiz ? -1 : 1,
        thighLen: isMob ? 0.23 : 0.20, shinLen: isMob ? 0.23 : 0.20, rad: 0.125,
        thighOpts: { tint: darkCol, flash, texMode: isElite ? 4 : 5 }
      });

      s.push();
      s.translate(0, 0.46, 0);
      s.rotateY(j.spineTwist);
      s.rotateX(j.spinePitch);

      s.push(); s.translate(0, 0.20, 0); drawUnit(gl3d, m.capsule, isMob ? 0.42 : 0.39, isMob ? 0.54 : 0.45, 0.31, { tint: bodyCol, flash, texMode: isGib ? 1 : 5 }); s.pop();
      // Leather harness / rib armor belt + species silhouettes
      s.push(); s.translate(0, 0.08, 0); drawUnit(gl3d, m.cyl, 0.35, 0.10, 0.28, { tint: darkCol, flash, texMode: 4 }); s.pop();
      if (isMob) {
        s.push(); s.translate(0.24, 0.34, 0); s.rotateZ(-0.35); drawUnit(gl3d, m.boulder, 0.22, 0.18, 0.22, { tint: "#543222", texMode: 1 }); s.pop();
        s.push(); s.translate(-0.24, 0.34, 0); s.rotateZ(0.35); drawUnit(gl3d, m.boulder, 0.22, 0.18, 0.22, { tint: "#543222", texMode: 1 }); s.pop();
      } else if (isHor) {
        for (let sp = 0; sp < 3; sp++) {
          s.push(); s.translate(0, 0.32 - sp * 0.10, -0.17); s.rotateX(-0.95); drawUnit(gl3d, m.cone, 0.075, 0.22, 0.075, { tint: "#b89568", flash }); s.pop();
        }
      }

      if (isLiz) {
        // Dorsal Fin Crest + 2-Segment Whipping Tail
        for (let f = 0; f < 3; f++) {
          s.push(); s.translate(0, 0.32 - f * 0.09, -0.16); s.rotateX(-0.7); drawUnit(gl3d, m.cone, 0.06, 0.16, 0.08, { tint: "#d9e858", flash }); s.pop();
        }
        s.push();
        s.translate(0, 0.05, -0.16);
        s.rotateX(-1.15);
        s.rotateY(j.tail1);
        drawUnit(gl3d, m.cone, 0.13, 0.36, 0.13, { tint: "#378544", flash });
        s.translate(0, -0.14, -0.22);
        s.rotateY(j.tail2);
        drawUnit(gl3d, m.cone, 0.08, 0.34, 0.08, { tint: "#2e703a", flash });
        s.pop();
      } else if (isGib) {
        // 4 Translucent Insectoid Moth Wings + Rib Chitin Plates
        drawMultiJointWing(gl3d, 1, 0.78, j.gWIn, j.gWOut, 0, 0.56, { tint: "#e6d8bc", alpha: 0.85, doubleSided: true });
        drawMultiJointWing(gl3d, -1, 0.78, j.gWIn, j.gWOut, 0, 0.56, { tint: "#e6d8bc", alpha: 0.85, doubleSided: true });
        s.push(); s.translate(0, 0.24, 0.16); drawUnit(gl3d, m.box, 0.24, 0.22, 0.05, { tint: e.stunTimer > 0 ? "#ffe066" : "#dfd0b2", flash }); s.pop();
      }

        // Left & Right Arms (+Bone claws on Gibdo wrists)
        const armL = isHor ? 0.27 : isMob ? 0.20 : 0.16;
        if (isGib) {
          drawArticulatedArm(gl3d, {
            sx: 0.24, sy: 0.32, sz: 0.02, shX: j.lShX, shZ: -0.22, elbow: j.lElbow, upLen: armL, foreLen: armL, rad: 0.095, upOpts: { tint: bodyCol, flash }
          }, (g3, mL, st) => {
            st.rotateX(0.8); drawUnit(g3, mL.cone, 0.04, 0.16, 0.04, { tint: "#ede2cb", flash });
          });
        } else {
          drawArticulatedArm(gl3d, {
            sx: 0.24, sy: isMob ? 0.38 : 0.32, sz: 0.02,
            shX: j.lShX, shZ: -0.22, elbow: j.lElbow,
            upLen: armL, foreLen: armL, rad: 0.10,
            upOpts: { tint: bodyCol, flash }
          });
        }
        // Right Arm + Signature Weapon (-X)
        drawArticulatedArm(gl3d, {
          sx: -0.24, sy: isMob ? 0.38 : 0.32, sz: 0.04,
          shX: j.rShX, shZ: 0.22, elbow: j.rElbow,
          upLen: armL, foreLen: armL, rad: 0.10,
          upOpts: { tint: bodyCol, flash }
        }, !isGib ? (g3, mL, st) => {
          st.rotateX(1.05);
          if (isLiz) {
            g3.drawMesh(mL.scimitar, st.top(), { tint: "#98e2c6", emissive: windUp > 0.2 ? "#ff527a" : "#226558", emissiveIntensity: windUp > 0.2 ? 0.85 : 0.3, texMode: 4, specPower: 76 });
          } else if (isHor) {
            g3.drawMesh(mL.swordBlade, st.top(), { tint: "#a8b4c8", emissive: windUp > 0.2 ? "#ff527a" : "#225548", emissiveIntensity: windUp > 0.2 ? 0.85 : 0.3, texMode: 4, specPower: 76 });
          } else if (isMob) {
            st.scale(0.88, 1.05, 0.88);
            g3.drawMesh(mL.heavyClub, st.top(), { tint: "#6e432d", emissive: windUp > 0.2 ? "#ff4e6a" : "#1a0a06", emissiveIntensity: windUp > 0.2 ? 0.75 : 0.12, texMode: 1, flash });
          } else {
            st.scale(0.68, 0.76, 0.68);
            g3.drawMesh(mL.heavyClub, st.top(), { tint: isElite ? "#7282b8" : "#805838", emissive: isElite && windUp > 0.2 ? "#9068ff" : (windUp > 0.2 ? "#ff4e6a" : "#000000"), emissiveIntensity: 0.45, texMode: isElite ? 4 : 1, flash });
          }
        } : (g3, mL, st) => {
          st.rotateX(0.8); drawUnit(g3, mL.cone, 0.045, 0.18, 0.045, { tint: "#ede2cb", flash });
        });

      // Detailed Head (ToTK Snouts, Curved Ridged Horns, Chameleon Fin Crest & Ears!)
      s.push();
      s.translate(0, isMob ? 0.52 : 0.44, 0.06);
      s.rotateY(j.headYaw);
      s.rotateX(j.headPitch);
      drawUnit(gl3d, m.sphere, isMob ? 0.28 : 0.32, 0.28, isMob ? 0.36 : 0.34, { tint: bodyCol, flash, texMode: isGib ? 1 : 5 });
      if (isLiz) {
        s.push(); s.translate(0, -0.02, 0.08); drawUnit(gl3d, m.snout, 0.95, 0.72, 1.15, { tint: bodyCol, flash, texMode: 5 }); s.pop();
        s.push(); s.translate(0, 0.12, -0.05); s.rotateX(-0.45); drawUnit(gl3d, m.horn, 0.55, 0.52, 0.55, { tint: "#d9e858", flash, texMode: 5 }); s.pop();
      } else if (isGib) {
        s.push(); s.translate(0.06, -0.09, 0.17); s.rotateX(0.4); drawUnit(gl3d, m.cone, 0.05, 0.12, 0.05, { tint: "#ede2cb", flash }); s.pop();
        s.push(); s.translate(-0.06, -0.09, 0.17); s.rotateX(0.4); drawUnit(gl3d, m.cone, 0.05, 0.12, 0.05, { tint: "#ede2cb", flash }); s.pop();
      } else if (isHor) {
        s.push(); s.translate(0, -0.03, 0.09); drawUnit(gl3d, m.snout, 0.92, 0.85, 0.72, { tint: darkCol, flash, texMode: 5 }); s.pop();
        s.push(); s.translate(0, 0.06, 0.12); s.rotateX(0.75); drawUnit(gl3d, m.horn, 0.85, 0.75, 0.85, { tint: "#c49d72", texMode: 1, flash }); s.pop();
        s.push(); s.translate(0.16, 0.06, 0); s.rotateZ(-0.9); drawUnit(gl3d, m.cone, 0.07, 0.18, 0.06, { tint: darkCol, texMode: 5 }); s.pop();
        s.push(); s.translate(-0.16, 0.06, 0); s.rotateZ(0.9); drawUnit(gl3d, m.cone, 0.07, 0.18, 0.06, { tint: darkCol, texMode: 5 }); s.pop();
      } else if (isMob) {
        s.push(); s.translate(0, -0.04, 0.08); drawUnit(gl3d, m.snout, 0.92, 0.88, 1.05, { tint: darkCol, flash, texMode: 5 }); s.pop();
        s.push(); s.translate(0, 0.14, 0.02); s.rotateX(0.22); drawUnit(gl3d, m.horn, 0.85, 0.78, 0.85, { tint: "#e8dfc8", flash, texMode: 1 }); s.pop();
        s.push(); s.translate(0.18, 0.04, 0); s.rotateZ(-0.95); drawUnit(gl3d, m.cone, 0.09, 0.28, 0.07, { tint: bodyCol, flash, texMode: 5 }); s.pop();
        s.push(); s.translate(-0.18, 0.04, 0); s.rotateZ(0.95); drawUnit(gl3d, m.cone, 0.09, 0.28, 0.07, { tint: bodyCol, flash, texMode: 5 }); s.pop();
      } else {
        s.push(); s.translate(0, -0.04, 0.09); drawUnit(gl3d, m.snout, 0.82, 0.74, 0.62, { tint: darkCol, flash, texMode: 5 }); s.pop();
        s.push(); s.translate(0.05, -0.01, 0.22); drawUnit(gl3d, m.cone, 0.035, 0.07, 0.035, { tint: "#f5efe0" }); s.pop();
        s.push(); s.translate(-0.05, -0.01, 0.22); drawUnit(gl3d, m.cone, 0.035, 0.07, 0.035, { tint: "#f5efe0" }); s.pop();
        s.push(); s.translate(0, 0.14, 0.02); s.rotateX(0.18);
        drawUnit(gl3d, m.horn, isElite ? 1.02 : 0.76, isElite ? 0.90 : 0.68, isElite ? 1.02 : 0.76, {
          tint: isElite ? "#b8c6ff" : "#e8dfc8", emissive: isElite ? "#8050ff" : "#000000", emissiveIntensity: 0.45, texMode: isElite ? 4 : 1, flash
        });
        if (isElite) {
          s.push(); s.translate(0, 0.28, 0.06); s.rotateZ(0.45); drawUnit(gl3d, m.box, 0.26, 0.07, 0.05, { tint: "#c8d6ff", emissive: "#9068ff", emissiveIntensity: 0.5, texMode: 4 }); s.pop();
        }
        s.pop();
        const earWig = Math.sin(gameTime * 9 + wx) * 0.18 + wb * 0.14 * Math.sin(phase);
        s.push(); s.translate(0.18, 0.04, 0); s.rotateZ(-1.0 + earWig); drawUnit(gl3d, m.cone, 0.08, 0.22, 0.06, { tint: bodyCol, flash, texMode: 5 }); s.pop();
        s.push(); s.translate(-0.18, 0.04, 0); s.rotateZ(1.0 - earWig); drawUnit(gl3d, m.cone, 0.08, 0.22, 0.06, { tint: bodyCol, flash, texMode: 5 }); s.pop();
      }
      s.push(); s.translate(0.07, 0.03, 0.15); drawUnit(gl3d, m.sphereLow, 0.055, 0.055, 0.03, { tint: "#ffda58", emissive: isGib ? "#ff4e6a" : windUp > 0.2 ? "#ff2244" : "#ff9b20", emissiveIntensity: 0.95 }); s.pop();
      s.push(); s.translate(-0.07, 0.03, 0.15); drawUnit(gl3d, m.sphereLow, 0.055, 0.055, 0.03, { tint: "#ffda58", emissive: isGib ? "#ff4e6a" : windUp > 0.2 ? "#ff2244" : "#ff9b20", emissiveIntensity: 0.95 }); s.pop();
      s.pop(); // head

      s.pop(); // torso
      s.pop(); // root
      return;
    }

    // ---- AEROCUDA (ToTK Soaring Sky Wyvern: Wide Membrane Wings + Tail Whip!) ----
    if (e.kind === "aerocuda") {
      const f = Math.sin(gameTime * 11 + wx * 1.8);
      const fLag = Math.sin(gameTime * 11 + wx * 1.8 - 0.72);
      const bank = Math.max(-0.55, Math.min(0.55, turnVel * 0.08));
      dampPose(j, {
        alt: 1.28 + Math.sin(gameTime * 3.5 + wx) * 0.16 - windUp * 0.35,
        pitch: 0.18 + windUp * 0.55 - recoil * 0.45,
        wIn: f * 0.58 + windUp * 0.45,
        wOut: fLag * 0.52,
        tail: Math.sin(gameTime * 7 + wx) * 0.28
      }, 16, dt);

      s.translate(0, j.alt, 0);
      s.rotateY(anim.ry);
      s.rotateZ(bank);
      s.rotateX(j.pitch);
      s.push(); s.rotateX(Math.PI * 0.5); drawUnit(gl3d, m.capsule, 0.22, 0.52, 0.20, { tint: "#3e4866", flash }); s.pop();
      s.push(); s.translate(0, 0.04, 0.32); s.rotateX(Math.PI * 0.5); drawUnit(gl3d, m.cone, 0.14, 0.34, 0.14, { tint: "#6b7ea8", flash }); s.pop();
      s.push(); s.translate(0.06, 0.05, 0.25); drawUnit(gl3d, m.sphereLow, 0.05, 0.05, 0.03, { tint: "#ffe058", emissive: "#ff8822", emissiveIntensity: 1.1 }); s.pop();
      s.push(); s.translate(-0.06, 0.05, 0.25); drawUnit(gl3d, m.sphereLow, 0.05, 0.05, 0.03, { tint: "#ffe058", emissive: "#ff8822", emissiveIntensity: 1.1 }); s.pop();
      drawChain2Seg(gl3d, 0, -0.02, -0.24, 1.25, j.tail, j.tail * 1.2, 0.08, 0.24, 0.22, 0.06, { tint: "#3b425c", flash });
      drawMultiJointWing(gl3d, 1, 0.96, j.wIn, j.wOut, 0, 0.92, { tint: "#485478", flash, doubleSided: true });
      drawMultiJointWing(gl3d, -1, 0.96, j.wIn, j.wOut, 0, 0.92, { tint: "#485478", flash, doubleSided: true });
      s.pop();
      return;
    }

    // ---- LIKE LIKE (ToTK Segmented Accordion Worm + Hinged Crystal-Pearl Weak Spot!) ----
    if (e.kind === "like_like") {
      const open = (e.vulnerableTimer || 0) > 0;
      dampPose(j, {
        stretch: (open ? 1.22 : 0.92) + Math.sin(gameTime * 4.5 + wx) * 0.12 - recoil * 0.2,
        swayX: Math.sin(gameTime * 3.2 + wx) * 0.18 + castArc * 0.28,
        jaw: open ? 0.72 : 0.08
      }, 14, dt);

      s.rotateY(anim.ry);
      for (let seg = 0; seg < 4; seg++) {
        const yOff = (seg * 0.23 + 0.12) * j.stretch;
        const rad = 0.46 - seg * 0.04;
        s.push();
        s.translate(Math.sin(gameTime * 3 + seg * 0.8) * 0.04, yOff, 0);
        s.rotateX(j.swayX * (seg / 3));
        drawUnit(gl3d, m.cyl, rad, 0.24 * j.stretch, rad, {
          tint: seg % 2 === 0 ? "#8a5c4b" : "#a8745e",
          flash,
          texMode: 1
        });
        s.pop();
      }
      const topY = 0.96 * j.stretch;
      s.push();
      s.translate(0, topY, 0);
      if (open) {
        drawUnit(gl3d, m.sphere, 0.28, 0.28, 0.28, { tint: "#ffae38", emissive: "#ff6e14", emissiveIntensity: 1.5, specPower: 96 });
      }
      for (let p = 0; p < 4; p++) {
        s.push();
        s.rotateY(p * (Math.PI * 0.5));
        s.translate(0, 0, 0.18);
        s.rotateX(j.jaw);
        drawUnit(gl3d, m.cone, 0.18, 0.34, 0.12, { tint: "#c98570", flash });
        s.pop();
      }
      s.pop();
      s.pop();
      return;
    }

    // ---- GLOOM SPAWN / GLOOM HANDS (5 Writhing Multi-Joint Crimson Tentacles + Palm Eyes!) ----
    if (e.kind === "gloom_spawn") {
      s.translate(0, 0.04, 0);
      s.rotateY(anim.ry);
      drawUnit(gl3d, m.disc, 1.55, 1.0, 1.55, { tint: "#22020c", emissive: "#b80d38", emissiveIntensity: 0.75, alpha: 0.88 });
      for (let h = 0; h < 5; h++) {
        const angOff = (h - 2) * 0.56;
        const writhe = Math.sin(gameTime * 7.2 + h * 1.3 + wx);
        const reach = -0.35 - Math.abs(writhe) * 0.45 - swingArc * 0.55 + recoil * 0.6;
        s.push();
        s.rotateY(angOff + writhe * 0.2);
        s.translate(0, 0.12, 0.34);
        drawChain2Seg(gl3d, 0, 0, 0, reach, writhe * 0.25, 0.55 + writhe * 0.25, 0.14, 0.45, 0.42, 0.14, {
          tint: "#2b0511", emissive: "#ff1f4a", emissiveIntensity: 0.85, flash
        });
        s.push();
        s.translate(0, 0.78 - Math.abs(reach) * 0.2, 0.22);
        drawUnit(gl3d, m.sphereLow, 0.22, 0.22, 0.12, { tint: "#48081a", emissive: "#ff2e5c", emissiveIntensity: 0.9, flash });
        s.push(); s.translate(0, 0, 0.08); drawUnit(gl3d, m.sphereLow, 0.11, 0.11, 0.05, { tint: "#ffe058", emissive: "#ff8c1a", emissiveIntensity: 1.5 }); s.pop();
        for (let f = -1; f <= 1; f++) {
          s.push(); s.translate(f * 0.08, 0.14, 0.04); s.rotateZ(-f * 0.25); drawUnit(gl3d, m.cone, 0.05, 0.18, 0.05, { tint: "#ff2e5c", emissive: "#ff1f4a", emissiveIntensity: 0.8 }); s.pop();
        }
        s.pop();
        s.pop();
      }
      s.pop();
      return;
    }

    // ---- WHITE-MANED LYNEL (Galloping 4-Legged Centaur-Lion + Crusher Blade + Shield!) ----
    if (e.kind === "lynel") {
      dampPose(j, {
        galF: sw * 0.85,
        galB: -sw * 0.85,
        bob: Math.abs(sw) * 0.11 + breath * 0.02 - recoil * 0.08,
        torsoP: wb * 0.14 + swingArc * 0.34 - windUp * 0.25 - recoil * 0.45,
        torsoT: sw * 0.18 + swingArc * 0.65 - windUp * 0.45,
        rShX: -0.55 - windUp * 1.45 + swingArc * 1.75 + recoil * 0.65,
        lShX: -0.75 + castArc * -0.55
      }, 14, dt);

      s.translate(0, j.bob, 0);
      s.rotateY(anim.ry);
      s.scale(1.42, 1.42, 1.42);

      drawArticulatedLeg(gl3d, { hx: 0.22, hy: 0.56, hz: 0.36, hipPitch: j.galF, kneePitch: 0.35, thighLen: 0.28, shinLen: 0.28, rad: 0.13, footForward: 0.03, thighOpts: { tint: "#231e24", flash }, bootOpts: { tint: "#c9b89e" } });
      drawArticulatedLeg(gl3d, { hx: -0.22, hy: 0.56, hz: 0.36, hipPitch: -j.galF * 0.8, kneePitch: 0.35, thighLen: 0.28, shinLen: 0.28, rad: 0.13, footForward: 0.03, thighOpts: { tint: "#231e24", flash }, bootOpts: { tint: "#c9b89e" } });
      drawArticulatedLeg(gl3d, { hx: 0.22, hy: 0.56, hz: -0.36, hipPitch: j.galB, kneePitch: 0.4, thighLen: 0.28, shinLen: 0.28, rad: 0.13, footForward: 0.03, thighOpts: { tint: "#1c181d", flash }, bootOpts: { tint: "#c9b89e" } });
      drawArticulatedLeg(gl3d, { hx: -0.22, hy: 0.56, hz: -0.36, hipPitch: -j.galB * 0.8, kneePitch: 0.4, thighLen: 0.28, shinLen: 0.28, rad: 0.13, footForward: 0.03, thighOpts: { tint: "#1c181d", flash }, bootOpts: { tint: "#c9b89e" } });

      s.push(); s.translate(0, 0.64, 0); s.rotateX(Math.PI * 0.5); drawUnit(gl3d, m.capsule, 0.48, 0.96, 0.42, { tint: "#2d282e", flash }); s.pop();
      drawChain2Seg(gl3d, 0, 0.70, -0.52, 0.95, Math.sin(gameTime * 7) * 0.3, Math.sin(gameTime * 7 - 0.8) * 0.4, 0.12, 0.26, 0.28, 0.09, { tint: "#e8e8ee", flash });

      s.push();
      s.translate(0, 0.78, 0.26);
      s.rotateY(j.torsoT);
      s.rotateX(j.torsoP);
      s.push(); s.translate(0, 0.28, 0); drawUnit(gl3d, m.capsule, 0.48, 0.58, 0.36, { tint: "#e2ded8", flash }); s.pop();
      drawArticulatedArm(gl3d, { sx: 0.32, sy: 0.46, sz: 0.05, shX: j.lShX, shZ: -0.25, elbow: 0.9, upLen: 0.22, foreLen: 0.22, rad: 0.13, upOpts: { tint: "#e2ded8", flash } }, (g3, mL, st) => {
        st.scale(1.1, 1.1, 1.1);
        g3.drawMesh(mL.hylianShield, st.top(), { tint: "#6e2230", emissive: "#ff4824", emissiveIntensity: 0.35, texMode: 4 });
      });
      drawArticulatedArm(gl3d, { sx: -0.32, sy: 0.46, sz: 0.05, shX: j.rShX, shZ: 0.25, elbow: 0.45, upLen: 0.22, foreLen: 0.22, rad: 0.13, upOpts: { tint: "#e2ded8", flash } }, (g3, mL, st) => {
        st.rotateX(Math.PI * 0.42);
        st.scale(1.18, 1.18, 1.18);
        g3.drawMesh(mL.heavyClub, st.top(), { tint: e.bossColor && e.bossColor !== "#ff5c7c" ? "#c8d0ea" : "#4a242c", emissive: windUp > 0.2 ? "#ff4e20" : "#751428", emissiveIntensity: 0.72, specPower: 78, texMode: 4 });
      });
      s.push();
      s.translate(0, 0.64, 0.06);
      drawUnit(gl3d, m.sphere, 0.46, 0.46, 0.44, { tint: "#f0ecf2", flash });
      for (let mn = 0; mn < 6; mn++) {
        const ma = mn * (Math.PI / 3);
        s.push(); s.translate(Math.cos(ma) * 0.22, Math.sin(ma) * 0.20, -0.04); s.rotateZ(ma - Math.PI * 0.5);
        drawUnit(gl3d, m.cone, 0.12, 0.28, 0.12, { tint: mn % 2 === 0 ? "#f4eef6" : "#d9d2e0", flash });
        s.pop();
      }
      s.push(); s.translate(0, -0.02, 0.14); drawUnit(gl3d, m.sphere, 0.30, 0.30, 0.30, { tint: "#382c32", flash, texMode: 5 }); s.pop();
      s.push(); s.translate(0, -0.06, 0.18); drawUnit(gl3d, m.snout, 0.85, 0.78, 0.65, { tint: "#2f2429", flash, texMode: 5 }); s.pop();
      s.push(); s.translate(0.18, 0.16, 0.02); s.rotateZ(-0.68); drawUnit(gl3d, m.horn, 0.85, 0.82, 0.85, { tint: "#d6cab8", texMode: 1 }); s.pop();
      s.push(); s.translate(-0.18, 0.16, 0.02); s.rotateZ(0.68); drawUnit(gl3d, m.horn, 0.85, 0.82, 0.85, { tint: "#d6cab8", texMode: 1 }); s.pop();
      s.push(); s.translate(0.08, 0.02, 0.28); drawUnit(gl3d, m.sphereLow, 0.05, 0.05, 0.03, { tint: "#ff5522", emissive: "#ff2e10", emissiveIntensity: 1.4 }); s.pop();
      s.push(); s.translate(-0.08, 0.02, 0.28); drawUnit(gl3d, m.sphereLow, 0.05, 0.05, 0.03, { tint: "#ff5522", emissive: "#ff2e10", emissiveIntensity: 1.4 }); s.pop();
      s.pop();

      s.pop();
      s.pop();
      return;
    }

    // ---- ZONAI SOLDIER / CAPTAIN CONSTRUCT (Hover Skate + Metallic Jade Blade Arc!) ----
    if (e.kind === "soldier_construct" || e.kind === "captain_construct") {
      const isCap = e.kind === "captain_construct";
      const sc = isCap ? 1.48 : 0.96;
      dampPose(j, {
        hover: 0.22 + Math.sin(gameTime * 3.5 + wx) * 0.08 - recoil * 0.1,
        waistY: Math.sin(gameTime * 2.1 + wx) * 0.20 + swingArc * 0.65,
        hipL: sw * 0.55 - 0.12,
        kneeL: 0.35 + wb * 0.2,
        hipR: sw2 * 0.55 - 0.12,
        kneeR: 0.35 + wb * 0.2,
        lShX: sw2 * 0.45 - 0.2 + recoil * 0.6,
        lElbow: 0.55,
        rShX: -0.65 - swingArc * 1.65 + recoil * 0.6,
        rElbow: 0.65 - swingArc * 0.35,
        headPitch: Math.sin(gameTime * 3.2) * 0.1 + recoil * 0.4
      }, 15, dt);

      s.translate(0, j.hover, 0);
      s.rotateY(anim.ry);
      s.scale(sc, sc, sc);

      drawArticulatedLeg(gl3d, {
        hx: 0.12, hy: 0.22, hz: 0, hipPitch: j.hipL, kneePitch: j.kneeL,
        thighLen: 0.15, shinLen: 0.15, rad: 0.10, thighOpts: { tint: "#3b4e48", flash, texMode: 6 }
      });
      drawArticulatedLeg(gl3d, {
        hx: -0.12, hy: 0.22, hz: 0, hipPitch: j.hipR, kneePitch: j.kneeR,
        thighLen: 0.15, shinLen: 0.15, rad: 0.10, thighOpts: { tint: "#3b4e48", flash, texMode: 6 }
      });

      s.push();
      s.translate(0, 0.38, 0);
      s.rotateY(j.waistY);
      drawUnit(gl3d, m.cyl, 0.35, 0.45, 0.31, { tint: isCap ? "#344642" : "#445c56", flash, specPower: 64, texMode: 6 });
      s.push(); s.translate(0, 0.04, 0.16); drawUnit(gl3d, m.sphereLow, 0.08, 0.08, 0.04, { tint: "#4ff2c4", emissive: "#4ff2c4", emissiveIntensity: 1.05 }); s.pop();

      drawArticulatedArm(gl3d, {
        sx: 0.24, sy: 0.16, sz: 0, shX: j.lShX, shZ: -0.22, elbow: j.lElbow,
        upLen: 0.16, foreLen: 0.16, rad: 0.095, shoulderOpts: { tint: "#e4c36d", texMode: 4 }, upOpts: { tint: "#546e66", flash, texMode: 6 }
      });
      drawArticulatedArm(gl3d, {
        sx: -0.24, sy: 0.16, sz: 0, shX: j.rShX, shZ: 0.22, elbow: j.rElbow,
        upLen: 0.16, foreLen: 0.16, rad: 0.095, shoulderOpts: { tint: "#e4c36d", texMode: 4 }, upOpts: { tint: "#546e66", flash, texMode: 6 }
      }, (g3, mL, st) => {
        st.rotateX(Math.PI * 0.4);
        st.scale(0.88, 0.78, 0.88);
        g3.drawMesh(mL.swordBlade, st.top(), { tint: "#5cf5c8", emissive: "#4ff2c4", emissiveIntensity: 0.75 + swingArc * 0.5, texMode: 4, specPower: 86 });
      });

      s.push();
      s.translate(0, 0.34, 0);
      s.rotateX(j.headPitch);
      drawUnit(gl3d, m.prism, 0.42, 0.36, 0.42, { tint: "#607c74", flash, texMode: 6 });
      s.push(); s.translate(0.14, 0.14, 0); s.rotateZ(-0.4); drawUnit(gl3d, m.horn, 0.48, 0.46, 0.48, { tint: "#e4c36d", texMode: 6 }); s.pop();
      s.push(); s.translate(-0.14, 0.14, 0); s.rotateZ(0.4); drawUnit(gl3d, m.horn, 0.48, 0.46, 0.48, { tint: "#e4c36d", texMode: 6 }); s.pop();
      s.push(); s.translate(0, 0.02, 0.18); drawUnit(gl3d, m.sphereLow, 0.09, 0.09, 0.04, { tint: "#4ff2c4", emissive: "#4ff2c4", emissiveIntensity: 1.15 }); s.pop();
      s.push(); s.translate(0, 0.25, 0); s.rotateX(Math.PI * 0.5); s.rotateZ(gameTime * 3); drawUnit(gl3d, m.torus, 0.38, 0.38, 0.38, { tint: "#e4c36d", emissive: "#4ff2c4", emissiveIntensity: 0.45, texMode: 4 }); s.pop();
      s.pop();

      s.pop();
      s.pop();
      return;
    }

    // ---- GIANT SHARD BOSSES (Evermean Elder, Igneo Stone Golem, Sand Gibdo Queen!) ----
    if (e.kind === "shard_boss") {
      const bId = e.id || "";
      const isEldin = bId.indexOf("eldin") >= 0;
      const isGerudo = bId.indexOf("gerudo") >= 0;
      const coreTint = isEldin ? "#3c241d" : isGerudo ? "#8b724c" : "#3b2819";
      const glowTint = isEldin ? "#ff6822" : isGerudo ? "#ffe373" : "#42f578";

      dampPose(j, {
        bob: Math.abs(sw) * 0.09 + breath * 0.035 - recoil * 0.08,
        hipL: sw * 0.54, kneeL: 0.24 + Math.max(0, -Math.cos(phase)) * 0.52 * wb,
        hipR: sw2 * 0.54, kneeR: 0.24 + Math.max(0, -Math.cos(phase + Math.PI)) * 0.52 * wb,
        spinePitch: wb * 0.12 + swingArc * 0.24 - recoil * 0.4,
        spineTwist: sw * 0.22 + swingArc * 0.45,
        shLX: -0.42 + sw2 * 0.55 - swingArc * 1.4 - castArc * 1.1,
        shRX: -0.42 + sw * 0.55 - swingArc * 1.4 - castArc * 1.1,
        elbow: 0.68 - swingArc * 0.35,
        headPitch: breath * 0.08 + recoil * 0.35,
        wIn: Math.sin(gameTime * 9) * 0.38 + castArc * 0.45,
        wOut: Math.sin(gameTime * 9 - 0.7) * 0.32
      }, 11, dt);

      s.translate(0, j.bob, 0);
      s.rotateY(anim.ry);
      s.scale(1.68, 1.68, 1.68);

      drawArticulatedLeg(gl3d, {
        hx: 0.18, hy: 0.48, hz: 0, hipPitch: j.hipL, kneePitch: j.kneeL,
        thighLen: 0.24, shinLen: 0.24, rad: 0.17, thighOpts: { tint: coreTint, flash, texMode: 1 }
      });
      drawArticulatedLeg(gl3d, {
        hx: -0.18, hy: 0.48, hz: 0, hipPitch: j.hipR, kneePitch: j.kneeR,
        thighLen: 0.24, shinLen: 0.24, rad: 0.17, thighOpts: { tint: coreTint, flash, texMode: 1 }
      });

      s.push();
      s.translate(0, 0.52, 0);
      s.rotateY(j.spineTwist);
      s.rotateX(j.spinePitch);
      s.push(); s.translate(0, 0.28, 0); drawUnit(gl3d, isEldin ? m.boulder : m.capsule, isEldin ? 0.68 : 0.54, 0.64, isEldin ? 0.58 : 0.46, { tint: coreTint, flash, texMode: isEldin ? 3 : 1 }); s.pop();

      drawArticulatedArm(gl3d, {
        sx: 0.36, sy: 0.42, sz: 0, shX: j.shLX, shZ: -0.32, elbow: j.elbow,
        upLen: 0.26, foreLen: 0.26, rad: 0.15, upOpts: { tint: coreTint, flash, texMode: 1 }
      });
      drawArticulatedArm(gl3d, {
        sx: -0.36, sy: 0.42, sz: 0, shX: j.shRX, shZ: 0.32, elbow: j.elbow,
        upLen: 0.26, foreLen: 0.26, rad: 0.15, upOpts: { tint: coreTint, flash, texMode: 1 }
      });

      const orbSpd = gameTime * (2.2 + castArc * 3.0);
      for (let i = 0; i < 4; i++) {
        const oa = orbSpd + i * (Math.PI * 0.5);
        s.push();
        s.translate(Math.cos(oa) * 0.72, 0.34 + Math.sin(oa * 2) * 0.14 + castArc * 0.22, Math.sin(oa) * 0.72);
        s.rotateY(-oa);
        drawUnit(gl3d, m.diamond, 0.22, 0.28, 0.22, { tint: glowTint, emissive: glowTint, emissiveIntensity: 0.9 + castArc * 0.6 });
        s.pop();
      }

      s.push();
      s.translate(0, 0.74, 0);
      s.rotateX(j.headPitch);
      if (isGerudo) {
        drawUnit(gl3d, m.sphere, 0.42, 0.44, 0.42, { tint: "#d2ba8a", flash });
        s.push(); s.translate(0, 0.22, 0.04); drawUnit(gl3d, m.cyl, 0.24, 0.18, 0.24, { tint: "#e4c36d", emissive: "#ffe373", emissiveIntensity: 0.45, texMode: 4 }); s.pop();
        drawMultiJointWing(gl3d, 1, 0.88, j.wIn, j.wOut, 0, 0.74, { tint: "#f5d76e", emissive: "#ffe373", emissiveIntensity: 0.42, doubleSided: true });
        drawMultiJointWing(gl3d, -1, 0.88, j.wIn, j.wOut, 0, 0.74, { tint: "#f5d76e", emissive: "#ffe373", emissiveIntensity: 0.42, doubleSided: true });
      } else if (isEldin) {
        drawUnit(gl3d, m.boulder, 0.62, 0.52, 0.62, { tint: "#291b18", emissive: "#ff4800", emissiveIntensity: 0.65, flash, texMode: 3 });
        s.push(); s.translate(0, -0.25, -0.28); drawUnit(gl3d, m.diamond, 0.28, 0.44, 0.28, { tint: "#ff8822", emissive: "#ff4800", emissiveIntensity: 1.25 }); s.pop();
      } else {
        drawUnit(gl3d, m.foliage, 1.15, 0.92, 1.15, { tint: "#236b38", emissive: "#1a4e26", emissiveIntensity: 0.3, flash, texMode: 1 });
        s.push(); s.translate(0.24, 0.36, 0); s.rotateZ(-0.5); drawUnit(gl3d, m.cone, 0.10, 0.48, 0.10, { tint: "#4e301e", flash }); s.pop();
        s.push(); s.translate(-0.24, 0.36, 0); s.rotateZ(0.5); drawUnit(gl3d, m.cone, 0.10, 0.48, 0.10, { tint: "#4e301e", flash }); s.pop();
      }
      s.push(); s.translate(0.11, 0.0, 0.23); drawUnit(gl3d, m.sphereLow, 0.075, 0.075, 0.04, { tint: glowTint, emissive: glowTint, emissiveIntensity: 1.4 }); s.pop();
      s.push(); s.translate(-0.11, 0.0, 0.23); drawUnit(gl3d, m.sphereLow, 0.075, 0.075, 0.04, { tint: glowTint, emissive: glowTint, emissiveIntensity: 1.4 }); s.pop();
      s.pop();

      s.pop();
      s.pop();
      return;
    }

    s.pop();
  }

  // =========================================================================
  // 5. Spirit Summons Multi-Joint 3D Rigs (Knight & Quadruped Twilight Wolf)
  // =========================================================================
  function drawSummon3D(gl3d, sum, dt, gameTime, groundY) {
    const safeDt = typeof dt === "number" ? dt : 0.016;
    const m = gl3d.meshes;
    const s = gl3d.stack;
    const wx = sum.x / TILE_SIZE;
    const wz = sum.y / TILE_SIZE;
    const anim = getAnim(sum, wx, wz, 0);
    const j = anim.j;

    s.push();
    s.translate(wx, groundY, wz);

    if (sum.kind === "construct") {
      const ang = sum.facingAngle !== undefined ? sum.facingAngle : Math.PI * 0.5;
      anim.ry = dampAngle(anim.ry, Math.PI * 0.5 - ang, 12, safeDt);
      const swk = (sum.swingTimer || 0) > 0 ? Math.sin((1 - sum.swingTimer / 0.28) * Math.PI) : 0;
      dampPose(j, {
        bob: 0.14 + Math.sin(gameTime * 4.5 + wx) * 0.06,
        lShX: -0.35 + (sum.isMoving ? Math.sin(gameTime * 8) * 0.35 : 0),
        rShX: -0.45 - swk * 1.45,
        elbow: 0.6 - swk * 0.35
      }, 15, safeDt);
      s.translate(0, j.bob, 0);
      s.rotateY(anim.ry);
      s.push(); s.translate(0, 0.34, 0); drawUnit(gl3d, m.capsule, 0.38, 0.48, 0.32, { tint: "#5cf5c8", emissive: "#4ff2c4", emissiveIntensity: 0.55, alpha: 0.92, texMode: 4 }); s.pop();
      drawArticulatedArm(gl3d, { sx: 0.22, sy: 0.46, sz: 0, shX: j.lShX, elbow: j.elbow, upLen: 0.15, foreLen: 0.15, rad: 0.09, upOpts: { tint: "#5cf5c8", emissive: "#4ff2c4", emissiveIntensity: 0.5, texMode: 4 } });
      drawArticulatedArm(gl3d, { sx: -0.22, sy: 0.46, sz: 0, shX: j.rShX, elbow: j.elbow, upLen: 0.15, foreLen: 0.15, rad: 0.09, upOpts: { tint: "#5cf5c8", emissive: "#4ff2c4", emissiveIntensity: 0.5, texMode: 4 } }, (g3, mL, st) => {
        st.rotateX(Math.PI * 0.4);
        st.scale(0.65, 0.58, 0.65);
        g3.drawMesh(mL.swordBlade, st.top(), { tint: "#e4c36d", emissive: "#4ff2c4", emissiveIntensity: 0.85, texMode: 4 });
      });
      s.push(); s.translate(0, 0.72, 0); drawUnit(gl3d, m.prism, 0.32, 0.32, 0.32, { tint: "#e4c36d", emissive: "#4ff2c4", emissiveIntensity: 0.7, texMode: 4 }); s.pop();
    } else if (sum.kind === "wolf") {
      // Articulated 4-Legged Twilight Wolf Spirit (tracks real facing & only gallops when moving!)
      const ang = sum.facingAngle !== undefined ? sum.facingAngle : Math.atan2(sum.vy || 0, sum.vx || 1);
      anim.ry = dampAngle(anim.ry, Math.PI * 0.5 - ang, 14, safeDt);
      const isRun = sum.isMoving || Math.hypot(sum.vx || 0, sum.vy || 0) > 12;
      anim.walkBlend = damp(anim.walkBlend, isRun ? 1 : 0, 12, safeDt);
      anim.walkPhase += safeDt * (3.2 + anim.walkBlend * 11.5);
      const gal = anim.walkPhase;
      const gwb = anim.walkBlend;
      const bite = (sum.swingTimer || 0) > 0 ? Math.sin((1 - sum.swingTimer / 0.26) * Math.PI) : 0;
      dampPose(j, {
        fl: Math.sin(gal) * 0.68 * gwb - bite * 0.4,
        fr: Math.sin(gal + 0.5) * 0.68 * gwb - bite * 0.4,
        bl: -Math.sin(gal) * 0.68 * gwb,
        br: -Math.sin(gal + 0.5) * 0.68 * gwb,
        bob: Math.abs(Math.cos(gal)) * 0.08 * gwb + bite * 0.14,
        headNod: Math.sin(gal) * 0.10 * gwb + bite * 0.38,
        tail1: Math.sin(gameTime * 8) * 0.36,
        tail2: Math.sin(gameTime * 8 - 0.8) * 0.42
      }, 18, safeDt);

      const wolfOpts = { tint: "#48f0ff", emissive: "#32c6ff", emissiveIntensity: 0.65, alpha: 0.88 };
      s.translate(0, j.bob, 0);
      s.rotateY(anim.ry);

      // 4 Articulated Legs
      drawArticulatedLeg(gl3d, { hx: 0.10, hy: 0.30, hz: 0.18, hipPitch: j.fl, kneePitch: 0.28, thighLen: 0.14, shinLen: 0.14, rad: 0.08, footForward: 0.02, thighOpts: wolfOpts });
      drawArticulatedLeg(gl3d, { hx: -0.10, hy: 0.30, hz: 0.18, hipPitch: j.fr, kneePitch: 0.28, thighLen: 0.14, shinLen: 0.14, rad: 0.08, footForward: 0.02, thighOpts: wolfOpts });
      drawArticulatedLeg(gl3d, { hx: 0.10, hy: 0.30, hz: -0.18, hipPitch: j.bl, kneePitch: 0.32, thighLen: 0.14, shinLen: 0.14, rad: 0.08, footForward: 0.02, thighOpts: wolfOpts });
      drawArticulatedLeg(gl3d, { hx: -0.10, hy: 0.30, hz: -0.18, hipPitch: j.br, kneePitch: 0.32, thighLen: 0.14, shinLen: 0.14, rad: 0.08, footForward: 0.02, thighOpts: wolfOpts });

      // Quadruped Torso + Neck/Snout + 2-Seg Tail
      s.push(); s.translate(0, 0.34, 0); s.rotateX(Math.PI * 0.5); drawUnit(gl3d, m.capsule, 0.24, 0.54, 0.24, wolfOpts); s.pop();
      s.push();
      s.translate(0, 0.46, 0.26);
      s.rotateX(j.headNod);
      drawUnit(gl3d, m.sphere, 0.22, 0.20, 0.28, wolfOpts);
      s.push(); s.translate(0, -0.02, 0.16); s.rotateX(Math.PI * 0.5); drawUnit(gl3d, m.cone, 0.12, 0.18, 0.12, { tint: "#a8ffff", emissive: "#48f0ff", emissiveIntensity: 0.8 }); s.pop();
      s.pop();

      drawChain2Seg(gl3d, 0, 0.36, -0.26, 0.95, j.tail1, j.tail2, 0.08, 0.18, 0.18, 0.07, wolfOpts);
    } else if (sum.kind === "bomb") {
      const pulse = 1 + Math.sin(gameTime * 22) * 0.14;
      s.translate(0, 0.3, 0);
      drawUnit(gl3d, m.sphere, 0.45 * pulse, 0.45 * pulse, 0.45 * pulse, { tint: "#ff9b42", emissive: "#ff4422", emissiveIntensity: 0.85 });
    } else if (sum.kind === "beacon") {
      s.translate(0, 0.1, 0);
      drawUnit(gl3d, m.cyl, 0.16, 2.2, 0.16, { tint: "#4ff2c4", emissive: "#4ff2c4", emissiveIntensity: 0.95, alpha: 0.78 });
      s.push(); s.translate(0, 1.2, 0); s.rotateY(gameTime * 3); drawUnit(gl3d, m.diamond, 0.34, 0.42, 0.34, { tint: "#ffffff", emissive: "#4ff2c4", emissiveIntensity: 1.0 }); s.pop();
    }

    s.pop();
  }

  // =========================================================================
  // 6. First-Person 3D Viewmodels (Master Sword, Hylian Shield, Divine Wings)
  // =========================================================================
  function drawFirstPersonViewmodel(gl3d, game, camToWorldMat, dt) {
    const link = game.link;
    if (!link) return;
    const m = gl3d.meshes;
    const s = gl3d.stack;
    const t = game.time;
    const anim = getAnim(link, link.x / TILE_SIZE, link.y / TILE_SIZE, 0);

    const isSwinging = link.attackTimer > 0;
    const walkAmp = link.isMoving && !link.flying ? 1 : 0;
    const bobX = Math.cos((link.walkPhase || 0) * 0.5) * 0.018 * walkAmp;
    const bobY = Math.abs(Math.sin((link.walkPhase || 0))) * 0.018 * walkAmp + Math.sin(t * 2.2) * 0.005;

    let tSwordX = 0.34, tSwordY = -0.30, tSwordZ = -0.52;
    let tPitch = -0.32, tYaw = 0.24, tRoll = 0.18;

    if (isSwinging) {
      const p = 1 - Math.max(0, link.attackTimer / (link.attackDuration || 0.22));
      const c = link.comboStep || 0;
      if (link.isSpinAttack) {
        tSwordX = 0.15 - Math.sin(p * Math.PI * 2) * 0.38;
        tSwordZ = -0.46;
        tPitch = -1.25;
        tYaw = 1.15 - p * 3.2;
        tRoll = 1.35;
      } else if (c === 0) {
        // Slashing crisply from upper-right to lower-left across camera!
        const sw = Math.pow(p, 0.65);
        tSwordX = 0.42 - sw * 0.72;
        tSwordY = -0.18 - sw * 0.18;
        tSwordZ = -0.44 - Math.sin(sw * Math.PI) * 0.14;
        tPitch = -1.05 - sw * 0.45;
        tYaw = -0.25 + sw * 1.45;
        tRoll = 0.95;
      } else if (c === 1) {
        // Backhand rising sweep
        const sw = Math.pow(p, 0.65);
        tSwordX = -0.25 + sw * 0.65;
        tSwordY = -0.32 + sw * 0.14;
        tSwordZ = -0.46;
        tPitch = -1.15;
        tYaw = 0.95 - sw * 1.35;
        tRoll = -0.88;
      } else {
        // Overhead heroic cleave straight ahead!
        const sw = Math.pow(p, 0.62);
        tSwordX = 0.18;
        tSwordY = -0.05 - sw * 0.32;
        tSwordZ = -0.42 - sw * 0.18;
        tPitch = -0.15 - sw * 1.55;
        tYaw = 0.08;
        tRoll = 0.08;
      }
    } else if (link.spinCharge > 0.12) {
      const ch = Math.min(1, link.spinCharge / 0.55);
      tSwordX = 0.34 + 0.14 * ch;
      tSwordY = -0.26 + 0.06 * ch;
      tSwordZ = -0.52 + 0.1 * ch;
      tPitch = -0.55 - 0.5 * ch;
      tYaw = 0.24 - 0.65 * ch;
    }

    const showFpBow = !isSwinging && (link.bowDrawing || link.weaponMode === "bow");
    const fpPull = link.bowDrawing ? (link.bowCharge || 0) : 0;
    if (showFpBow) {
      tSwordX = link.bowDrawing ? 0.16 : 0.30;
      tSwordY = link.bowDrawing ? -0.10 + bobY * 0.2 : -0.34;
      tSwordZ = link.bowDrawing ? -0.34 + fpPull * 0.16 : -0.52;
      tPitch = -1.28;
      tYaw = -0.35;
      tRoll = 0.08;
    }

    const tShieldX = showFpBow ? (link.bowDrawing ? -0.14 : -0.28) : (link.shielding ? -0.14 : -0.42);
    const tShieldY = showFpBow ? (link.bowDrawing ? -0.05 : -0.15) : (link.shielding ? -0.16 : -0.38);
    const tShieldZ = showFpBow ? (link.bowDrawing ? -0.45 : -0.52) : (link.shielding ? -0.40 : -0.56);
    const tShieldRotY = showFpBow ? (link.bowDrawing ? -0.10 : 0.32) : (link.shielding ? 0.18 : 0.85);

    const vj = dampPose(anim.j, {
      fpSX: tSwordX, fpSY: tSwordY, fpSZ: tSwordZ,
      fpSP: tPitch, fpSYaw: tYaw, fpSR: tRoll,
      fpLX: tShieldX, fpLY: tShieldY, fpLZ: tShieldZ, fpLRY: tShieldRotY
    }, isSwinging ? 38 : 18, dt);

    // Build camera-to-world base matrix on stack
    s.reset();
    s.top().set(camToWorldMat);

    // Right Forearm + Master Sword (or Broken Shard Hilt, or Draw Hand in Bow Mode)
    const fpTunicColor = (window.ZeldaCloud && window.ZeldaCloud.profile && window.ZeldaCloud.profile.tunicColor) || "#238be0";
    s.push();
    s.translate(vj.fpSX + bobX, vj.fpSY - bobY, vj.fpSZ);
    s.rotateY(vj.fpSYaw);
    s.rotateX(vj.fpSP);
    s.rotateZ(vj.fpSR);
    // Forearm Tunic, Leather Glove & Zonai Rauru Emerald Wrist Bracer
    const zonaiGlow = link.spinCharge > 0.08 || !link.swordBroken ? 0.55 : 0.12;
    s.push();
    s.translate(0, -0.14, 0.16);
    s.rotateX(Math.PI * 0.5);
    drawUnit(gl3d, m.capsule, 0.11, 0.28, 0.11, { tint: fpTunicColor });
    s.push(); s.translate(0, -0.10, 0); drawUnit(gl3d, m.cyl, 0.12, 0.12, 0.12, { tint: "#1e3a38", emissive: "#4ff2c4", emissiveIntensity: zonaiGlow, texMode: 6 }); s.pop();
    s.push(); s.translate(0, -0.15, 0); s.rotateX(Math.PI * 0.5); drawUnit(gl3d, m.torus, 0.085, 0.085, 0.085, { tint: "#e4c36d", emissive: "#4ff2c4", emissiveIntensity: zonaiGlow }); s.pop();
    s.pop();
    if (!showFpBow) {
      drawEquippedMelee3D(gl3d, m, s, game, isSwinging, 0.85);
    }
    s.pop();

    // Left Forearm Sleeve, Bracer Strap + Equipped Bow / Equipped Shield
    s.push();
    s.translate(vj.fpLX - bobX, vj.fpLY - bobY, vj.fpLZ);
    s.rotateY(vj.fpLRY);
    s.push();
    s.translate(-0.04, -0.14, 0.16);
    s.rotateX(Math.PI * 0.5);
    drawUnit(gl3d, m.capsule, 0.105, 0.26, 0.105, { tint: fpTunicColor });
    s.push(); s.translate(0, -0.10, 0); drawUnit(gl3d, m.cyl, 0.115, 0.09, 0.115, { tint: "#5a3922" }); s.pop();
    s.pop();
    if (showFpBow) {
      s.rotateZ(link.bowDrawing ? -0.26 : -0.14);
      s.rotateY(Math.PI);
      drawEquippedBow3D(gl3d, m, s, game, 0.56);
      if (link.bowDrawing) {
        s.push();
        s.translate(0, 0, 0.08 - fpPull * 0.34);
        s.scale(0.86, 0.86, 0.86);
        gl3d.drawMesh(m.arrow, s.top(), {
          tint: "#ffffff",
          emissive: fpPull >= 0.85 ? "#4ff2c4" : "#245548",
          emissiveIntensity: 0.45 + fpPull * 0.6,
          specPower: 74
        });
        s.pop();
      }
    } else {
      drawEquippedShield3D(gl3d, m, s, game, 0.88);
    }
    s.pop();

    // Divine Wing Edges visible at peripheral view when Flying!
    if (link.wingsUnlocked && link.flying) {
      const wf = Math.sin(t * 7.8) * 0.22;
      s.push(); s.translate(0.55, 0.12, -0.45); s.rotateY(-0.65); s.rotateZ(0.25 + wf); drawMultiJointWing(gl3d, 1, 0.9, wf, wf * 0.8, 0, 0.55, { tint: "#e8fff8", emissive: "#4ff2c4", emissiveIntensity: 0.55, doubleSided: true }); s.pop();
      s.push(); s.translate(-0.55, 0.12, -0.45); s.rotateY(0.65); s.rotateZ(-0.25 - wf); drawMultiJointWing(gl3d, -1, 0.9, wf, wf * 0.8, 0, 0.55, { tint: "#e8fff8", emissive: "#4ff2c4", emissiveIntensity: 0.55, doubleSided: true }); s.pop();
    }
  }

  function drawRemotePlayer3D(gl3d, rp, dt, gameTime, groundY) {
    const m = gl3d.meshes;
    const s = gl3d.stack;
    const wx = rp.x / TILE_SIZE;
    const wz = rp.y / TILE_SIZE;
    const elev = rp.flyZ ? rp.flyZ * 0.055 : 0;
    const targetRy = Math.PI * 0.5 - (rp.angle || 0);
    const anim = getAnim(rp, wx, wz, targetRy);
    anim.ry = dampAngle(anim.ry, targetRy, 14, dt || 0.016);
    const moving = Math.hypot(wx - anim.lastX, wz - anim.lastZ) > 0.008;
    anim.walkBlend = damp(anim.walkBlend, moving && !rp.flying ? 1 : 0, 12, dt || 0.016);
    anim.lastX = wx;
    anim.lastZ = wz;
    if (moving) anim.walkPhase += (dt || 0.016) * 14;
    const wb = anim.walkBlend;
    const sw = Math.sin(anim.walkPhase) * wb;
    const tunic = rp.tunicColor || "#2eb872";

    s.push();
    s.translate(wx, groundY + elev, wz);
    s.rotateY(anim.ry);

    drawArticulatedLeg(gl3d, { hx: 0.11, hy: 0.44, hz: 0, hipPitch: sw * 0.68, kneePitch: Math.max(0.05, Math.cos(anim.walkPhase) * 0.45 * wb), thighLen: 0.22, shinLen: 0.21, rad: 0.13, thighOpts: { tint: "#d6cab2" }, bootOpts: { tint: "#4a3222" } });
    drawArticulatedLeg(gl3d, { hx: -0.11, hy: 0.44, hz: 0, hipPitch: -sw * 0.68, kneePitch: Math.max(0.05, -Math.cos(anim.walkPhase) * 0.45 * wb), thighLen: 0.22, shinLen: 0.21, rad: 0.13, thighOpts: { tint: "#d6cab2" }, bootOpts: { tint: "#4a3222" } });

    s.push();
    s.translate(0, 0.50, 0);
    drawUnit(gl3d, m.capsule, 0.41, 0.44, 0.26, { tint: tunic, emissive: tunic, emissiveIntensity: 0.22, specPower: 22 });
    if (rp.flying) {
      const wf = Math.sin(gameTime * 8) * 0.25;
      drawMultiJointWing(gl3d, 1, 0.9, wf, wf * 0.8, 0, 0.65, { tint: "#e8fff8", emissive: "#4ff2c4", emissiveIntensity: 0.5 });
      drawMultiJointWing(gl3d, -1, 0.9, wf, wf * 0.8, 0, 0.65, { tint: "#e8fff8", emissive: "#4ff2c4", emissiveIntensity: 0.5 });
    }
    drawArticulatedArm(gl3d, { sx: 0.24, sy: 0.18, sz: 0, shX: -0.35 - (rp.shielding ? 0.8 : 0), elbow: 0.7, upLen: 0.17, foreLen: 0.17, rad: 0.10, upOpts: { tint: tunic } }, (g3, ml, st) => {
      st.scale(0.85, 0.85, 0.85);
      g3.drawMesh(ml.hylianShield, st.top(), { tint: "#ffffff", specPower: 68, texMode: 4 });
    });
    drawArticulatedArm(gl3d, { sx: -0.24, sy: 0.18, sz: 0, shX: rp.attacking ? -1.4 : -0.35, elbow: 0.45, upLen: 0.17, foreLen: 0.17, rad: 0.10, upOpts: { tint: tunic } }, (g3, ml, st) => {
      st.rotateX(Math.PI * 0.4);
      st.scale(0.65, 0.62, 0.65);
      g3.drawMesh(ml.masterSword, st.top(), { tint: "#ffffff", emissive: "#4ff2c4", emissiveIntensity: rp.attacking ? 0.95 : 0.35, texMode: 4 });
    });
    s.push();
    s.translate(0, 0.42, 0.01);
    drawUnit(gl3d, m.sphere, 0.30, 0.32, 0.30, { tint: "#f6cfb2" });
    s.push(); s.translate(0, 0.06, -0.02); drawUnit(gl3d, m.sphere, 0.33, 0.30, 0.33, { tint: "#e9be56" }); s.pop();
    s.pop();
    s.pop();

    // Floating Ally Co-op Ring
    s.push(); s.translate(0, 1.52 + Math.sin(gameTime * 3.5) * 0.05, 0); s.rotateX(Math.PI * 0.5);
    drawUnit(gl3d, m.torus, 0.34, 0.34, 0.34, { tint: "#4ff2c4", emissive: "#4ff2c4", emissiveIntensity: 0.9, alpha: 0.82 });
    s.pop();
    s.pop();
  }

  function drawZonaiPartMesh(gl3d, m, s, kind, gameTime, active, opts = {}) {
    const texOpts = {
      tint: opts.tint || "#ffffff",
      emissive: opts.emissive || "#000000",
      emissiveIntensity: opts.emissiveIntensity || 0,
      specPower: opts.specPower ?? 52,
      texMode: 6
    };
    if (kind === "fan") {
      s.push();
      if (active) s.rotateY(gameTime * 18);
      gl3d.drawMesh(m.zonaiFan, s.top(), { ...texOpts, emissive: opts.emissive || (active ? "#4ff2c4" : "#124238"), emissiveIntensity: opts.emissiveIntensity || (active ? 0.65 : 0.22) });
      s.pop();
    } else if (kind === "wheel") {
      s.push();
      s.translate(0, 0.34, 0);
      s.rotateZ(Math.PI * 0.5);
      if (active) s.rotateY(gameTime * 11);
      gl3d.drawMesh(m.zonaiWheel, s.top(), texOpts);
      s.pop();
    } else if (kind === "wing") {
      s.push();
      s.scale(1.15, 1.0, 1.15);
      gl3d.drawMesh(m.zonaiWing, s.top(), texOpts);
      s.pop();
    } else if (kind === "stick") {
      gl3d.drawMesh(m.zonaiStick, s.top(), { ...texOpts, emissive: opts.emissive || "#2bf2d4", emissiveIntensity: opts.emissiveIntensity || 0.38 });
    } else if (kind === "flame" || kind === "shock") {
      const ec = kind === "flame" ? "#ff7b24" : "#58e8ff";
      gl3d.drawMesh(m.zonaiEmitter, s.top(), { ...texOpts, emissive: opts.emissive || ec, emissiveIntensity: opts.emissiveIntensity || (active ? 0.95 : 0.42) });
    } else if (kind === "balloon") {
      gl3d.drawMesh(m.zonaiBalloon, s.top(), texOpts);
    } else {
      gl3d.drawMesh(m.zonaiSled, s.top(), texOpts);
    }
  }

  function drawRecallHalo3D(gl3d, m, s, wx, y, wz, gameTime) {
    s.push();
    s.translate(wx, y, wz);
    s.rotateX(Math.PI * 0.5);
    s.rotateZ(gameTime * 3.8);
    drawUnit(gl3d, m.torus, 1.15, 1.15, 0.55, { tint: "#ffe058", emissive: "#f4c832", emissiveIntensity: 1.15 });
    s.push();
    s.rotateZ(0.78);
    drawUnit(gl3d, m.box, 1.05, 0.06, 0.06, { tint: "#fff2a8", emissive: "#ffe058", emissiveIntensity: 1.0 });
    s.pop();
    s.pop();
  }

  function drawZonaiPart3D(gl3d, pt, groundY, gameTime, isHeld, isSnap) {
    const m = gl3d.meshes;
    const s = gl3d.stack;
    const wx = pt.x / TILE_SIZE;
    const wz = pt.y / TILE_SIZE;
    const elev = (pt.flyZ || 0) * 0.06;
    const rotY = Math.PI * 0.5 - (pt.angle || 0);
    s.push();
    s.translate(wx, groundY + elev + 0.06, wz);
    s.rotateY(rotY);
    const uhCol = isHeld || isSnap ? "#52ff75" : pt.recalledTimer > 0 ? "#ffe058" : "#000000";
    const uhInt = isHeld ? 0.72 : isSnap ? 0.95 : pt.recalledTimer > 0 ? 0.65 : 0;
    drawZonaiPartMesh(gl3d, m, s, pt.kind, gameTime, false, { emissive: uhCol, emissiveIntensity: uhInt });
    s.pop();
    if (pt.recalledTimer > 0) {
      drawRecallHalo3D(gl3d, m, s, wx, groundY + elev + 0.85, wz, gameTime);
    }
  }

  function drawZonaiVehicle3D(gl3d, veh, groundY, gameTime, isHeld, isSnap) {
    const m = gl3d.meshes;
    const s = gl3d.stack;
    const wx = veh.x / TILE_SIZE;
    const wz = veh.y / TILE_SIZE;
    const elev = (veh.flyZ || 0) * 0.06;
    const rotY = Math.PI * 0.5 - (veh.angle || 0);
    const spd = Math.hypot(veh.vx || 0, veh.vy || 0);

    s.push();
    s.translate(wx, groundY + elev + 0.08, wz);
    s.rotateY(rotY);
    // Slight forward aero pitch when flying fast!
    if (elev > 0.15 && spd > 25) s.rotateX(0.08);

    const uhEm = isHeld || isSnap ? "#52ff75" : veh.recalledTimer > 0 ? "#ffe058" : "#000000";
    const uhInt = isHeld ? 0.65 : isSnap ? 0.9 : veh.recalledTimer > 0 ? 0.58 : 0;

    // Draw every component + shimmering ToTK Lime-Green Ultrahand Adhesive Glue Webs between adjacent parts!
    veh.parts.forEach((p, idx) => {
      s.push();
      s.translate(p.ox, p.oy, p.oz);
      drawZonaiPartMesh(gl3d, m, s, p.kind, gameTime, veh.active, {
        emissive: uhInt > 0 ? uhEm : undefined,
        emissiveIntensity: uhInt > 0 ? uhInt : undefined
      });
      s.pop();

      if (idx > 0) {
        const prev = veh.parts[0];
        const mx = (p.ox + prev.ox) * 0.5;
        const my = (p.oy + prev.oy) * 0.5 + 0.12;
        const mz = (p.oz + prev.oz) * 0.5;
        const pulse = 0.72 + Math.sin(gameTime * 6 + idx) * 0.25;
        s.push();
        s.translate(mx, my, mz);
        drawUnit(gl3d, m.sphereLow, 0.22, 0.18, 0.22, {
          tint: "#58ff72",
          emissive: "#48ff66",
          emissiveIntensity: 0.95 * pulse
        });
        s.pop();
      }
    });

    s.pop();

    if (veh.recalledTimer > 0) {
      drawRecallHalo3D(gl3d, m, s, wx, groundY + elev + 1.15, wz, gameTime);
    }
  }

  // Shared Articulated Cutscene Rigs for Link, Princess Zelda & Rauru Arm
  function drawCinematicCharacter3D(gl3d, who, gameTime, pose = {}) {
    const m = gl3d.meshes;
    const s = gl3d.stack;
    const tunic = (window.ZeldaCloud && window.ZeldaCloud.profile && window.ZeldaCloud.profile.tunicColor) || "#238be0";
    const isZelda = who === "zelda";
    const fl = pose.flail || 0;
    const torsoCol = isZelda ? "#f4ecd4" : tunic;
    const skirtCol = isZelda ? "#f2e7cb" : "#185086";

    // Hips / Dress Base + Legs
    if (isZelda) {
      s.push(); s.translate(0, -0.22, 0); drawUnit(gl3d, m.cyl, 0.34, 0.42, 0.30, { tint: skirtCol, emissive: "#f4d57a", emissiveIntensity: 0.14 }); s.pop();
    } else {
      drawArticulatedLeg(gl3d, { hx: 0.11, hy: -0.20, hz: 0, hipPitch: pose.hipL ?? (fl * 0.4), kneePitch: pose.kneeL ?? 0.45, thighLen: 0.23, shinLen: 0.21, rad: 0.13, thighOpts: { tint: "#d6cab2" }, bootOpts: { tint: "#4a3222" } });
      drawArticulatedLeg(gl3d, { hx: -0.11, hy: -0.20, hz: 0, hipPitch: pose.hipR ?? (-fl * 0.4), kneePitch: pose.kneeR ?? 0.40, thighLen: 0.23, shinLen: 0.21, rad: 0.13, thighOpts: { tint: "#d6cab2" }, bootOpts: { tint: "#4a3222" } });
      s.push(); s.translate(0, -0.02, 0); drawUnit(gl3d, m.cyl, 0.36, 0.10, 0.26, { tint: "#4d311d" }); s.pop();
    }

    // Torso, Golden Emblem & Flowing Cloak/Locks
    s.push(); s.translate(0, 0.10, 0); drawUnit(gl3d, m.capsule, isZelda ? 0.36 : 0.42, 0.46, 0.27, { tint: torsoCol, specPower: 22 }); s.pop();
    s.push(); s.translate(0, 0.24, 0.11); drawUnit(gl3d, m.box, 0.17, 0.08, 0.12, { tint: "#e4c36d", specPower: 64, texMode: 4 }); s.pop();
    if (isZelda) {
      s.push(); s.translate(0, 0.18, 0.14); drawUnit(gl3d, m.diamond, 0.08, 0.12, 0.05, { tint: "#f8e05a", emissive: "#f4d57a", emissiveIntensity: 0.85, texMode: 4 }); s.pop();
    } else {
      drawChain2Seg(gl3d, 0, 0.26, -0.14, 0.65 + fl * 0.16, 0, fl * 0.22, 0.32, 0.24, 0.24, 0.045, { tint: "#14537c" });
    }

    // Articulated Arms
    drawArticulatedArm(gl3d, {
      sx: 0.23, sy: 0.28, sz: 0, shX: pose.lShX ?? (-1.1 + fl * 0.3), shZ: pose.lShZ ?? -0.45, elbow: pose.elbowL ?? 0.55,
      upLen: 0.19, foreLen: 0.18, rad: 0.105, upOpts: { tint: torsoCol }, handOpts: { tint: "#f4ccb0", texMode: 5 }
    });
    drawArticulatedArm(gl3d, {
      sx: -0.23, sy: 0.28, sz: 0, shX: pose.rShX ?? (-1.1 - fl * 0.3), shZ: pose.rShZ ?? 0.45, elbow: pose.elbowR ?? 0.55,
      upLen: 0.19, foreLen: 0.18, rad: 0.105, upOpts: { tint: torsoCol }, handOpts: { tint: "#f4ccb0", texMode: 5 }
    });

    // Optional Wings (during toss_wings / wings_glide!)
    if (pose.wings) {
      const wf = Math.sin(gameTime * 8.5) * 0.30;
      const wLag = Math.sin(gameTime * 8.5 - 0.7) * 0.32;
      drawMultiJointWing(gl3d, 1, pose.wingSpread ?? 0.95, wf, wLag, 0, 1.05, { tint: "#e8fff8", emissive: "#4ff2c4", emissiveIntensity: 0.95, doubleSided: true });
      drawMultiJointWing(gl3d, -1, pose.wingSpread ?? 0.95, wf, wLag, 0, 1.05, { tint: "#e8fff8", emissive: "#4ff2c4", emissiveIntensity: 0.95, doubleSided: true });
    }

    // Neck + Proportioned Face, Pointed Hylian Ears, Eyes & Hair!
    s.push();
    s.translate(0, 0.37, 0.01);
    drawUnit(gl3d, m.cyl, 0.13, 0.11, 0.13, { tint: "#f0c2a2", texMode: 5 });
    s.translate(0, 0.13, 0);
    s.rotateX(pose.headPitch ?? 0);
    s.rotateY(pose.headYaw ?? 0);
    drawUnit(gl3d, m.sphere, 0.29, 0.31, 0.29, { tint: "#f6cfb2", specPower: 14, texMode: 5 });
    const eyeCol = isZelda ? "#26a678" : "#1c5ca8";
    s.push(); s.translate(0.06, 0.01, 0.13); drawUnit(gl3d, m.sphereLow, 0.045, 0.05, 0.025, { tint: "#ffffff" }); s.pop();
    s.push(); s.translate(-0.06, 0.01, 0.13); drawUnit(gl3d, m.sphereLow, 0.045, 0.05, 0.025, { tint: "#ffffff" }); s.pop();
    s.push(); s.translate(0.06, 0.01, 0.142); drawUnit(gl3d, m.sphereLow, 0.026, 0.032, 0.016, { tint: eyeCol }); s.pop();
    s.push(); s.translate(-0.06, 0.01, 0.142); drawUnit(gl3d, m.sphereLow, 0.026, 0.032, 0.016, { tint: eyeCol }); s.pop();
    s.push(); s.translate(0.155, 0, 0); s.rotateZ(-1.1); drawUnit(gl3d, m.cone, 0.055, 0.17, 0.045, { tint: "#f0c2a2", texMode: 5 }); s.pop();
    s.push(); s.translate(-0.155, 0, 0); s.rotateZ(1.1); drawUnit(gl3d, m.cone, 0.055, 0.17, 0.045, { tint: "#f0c2a2", texMode: 5 }); s.pop();
    const hairCol = isZelda ? "#f4d06f" : "#e6bb52";
    s.push(); s.translate(0, 0.065, -0.025); drawUnit(gl3d, m.sphere, 0.32, 0.28, 0.32, { tint: hairCol }); s.pop();
    s.push(); s.translate(0.11, -0.05, 0.08); drawUnit(gl3d, m.capsule, 0.044, 0.20, 0.044, { tint: hairCol }); s.pop();
    s.push(); s.translate(-0.11, -0.05, 0.08); drawUnit(gl3d, m.capsule, 0.044, 0.20, 0.044, { tint: hairCol }); s.pop();
    if (isZelda) {
      s.push(); s.translate(0, 0.125, 0.04); s.rotateX(Math.PI * 0.42); drawUnit(gl3d, m.torus, 0.24, 0.24, 0.10, { tint: "#e4c36d", specPower: 78, texMode: 4 }); s.pop();
      drawChain2Seg(gl3d, 0, 0.03, -0.16, 0.6 + fl * 0.12, 0, fl * 0.18, 0.14, 0.20, 0.20, 0.10, { tint: "#edd174" });
    } else {
      drawChain2Seg(gl3d, 0, 0.04, -0.16, 0.8 + fl * 0.2, 0, fl * 0.2, 0.10, 0.16, 0.16, 0.09, { tint: "#dfb044" });
    }
    s.pop();
  }

  window.ZeldaRigs3D = {
    drawLink3D,
    drawSageOrNpc3D,
    drawGanondorf3D,
    drawEnemy3D,
    drawSummon3D,
    drawZonaiPart3D,
    drawZonaiVehicle3D,
    drawRemotePlayer3D,
    drawFirstPersonViewmodel,
    drawCinematicCharacter3D,
    drawUnit,
    drawLimb,
    drawArticulatedLeg,
    drawArticulatedArm,
    drawChain2Seg,
    drawMultiJointWing
  };
})();
