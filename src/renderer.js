(function () {
  "use strict";

  const { TILE, TILE_SIZE } = window.ZeldaMap;

  const ZeldaRenderer = {
    drawWorld(ctx, game, width, height) {
      const scene = game.cinematicScene;
      if (
        scene === "sky_freefall" ||
        scene === "toss_wings" ||
        scene === "wings_glide" ||
        scene === "landing_weak" ||
        scene === "ghostly_hand"
      ) {
        this.drawFullCinematicScene(ctx, game, width, height, scene);
        return;
      }

      const cam = game.camera;
      ctx.save();
      if (game.map.region === "sky_islands") {
        this.drawSkyBackdrop(ctx, game, width, height);
      } else {
        ctx.fillStyle = "#05080d";
        ctx.fillRect(0, 0, width, height);
      }

      // Camera shake offset
      const shakeX = cam.shake > 0 ? (Math.random() - 0.5) * cam.shake * 15 : 0;
      const shakeY = cam.shake > 0 ? (Math.random() - 0.5) * cam.shake * 15 : 0;

      ctx.translate(
        Math.round(width / 2 - cam.x + shakeX),
        Math.round(height / 2 - cam.y + shakeY)
      );

      this.drawTiles(ctx, game, width, height);
      this.drawDaisEmblem(ctx, game);
      this.drawTerraformCursor(ctx, game);
      this.drawProps(ctx, game);
      if (game.zonai) this.drawZonai2D(ctx, game);

      // Collect depth-sorted drawables (Link, Sages, Summons, Enemies, Ganondorf)
      const drawables = [];

      if (game.link) {
        drawables.push({ y: game.link.y, fn: () => this.drawLink(ctx, game) });
      }
      for (const sage of game.sages) {
        drawables.push({ y: sage.y, fn: () => this.drawSage(ctx, sage, game.time) });
      }
      if (game.map.npcs) {
        for (const npc of game.map.npcs) {
          if (Math.abs(npc.x - cam.x) < width * 0.65 && Math.abs(npc.y - cam.y) < height * 0.65) {
            drawables.push({ y: npc.y, fn: () => this.drawNpc(ctx, npc, game.time) });
          }
        }
      }
      for (const sum of game.summons) {
        drawables.push({ y: sum.y, fn: () => this.drawSummon(ctx, sum, game.time) });
      }
      for (const enemy of game.enemies) {
        if (
          enemy.hp > 0 &&
          Math.abs(enemy.x - cam.x) < width * 0.7 &&
          Math.abs(enemy.y - cam.y) < height * 0.7
        ) {
          drawables.push({ y: enemy.y, fn: () => this.drawEnemy(ctx, enemy, game.time) });
        }
      }
      if (game.ganondorf && game.ganondorf.visible) {
        drawables.push({
          y: game.ganondorf.y,
          fn: () => this.drawGanondorf(ctx, game.ganondorf, game.time)
        });
      }

      drawables.sort((a, b) => a.y - b.y);
      for (const d of drawables) d.fn();

      this.drawProjectiles(ctx, game);
      this.drawShockwaves(ctx, game);
      this.drawParticles(ctx, game);
      this.drawAmbientMotes(ctx, game);
      this.drawWorldCinematicFX(ctx, game);
      this.drawLightingAtmosphere(ctx, game);
      this.drawFloatingTexts(ctx, game);

      ctx.restore();

      // Screen-space canvas HUD (hidden during full cutscenes for clean cinema)
      if (game.started && !(game.dialogueActive && game.dialogueIsCutscene)) {
        this.drawScreenHUD(ctx, game, width, height);
      }
    },

    drawSkyBackdrop(ctx, game, width, height) {
      const grad = ctx.createLinearGradient(0, 0, 0, height);
      grad.addColorStop(0, "#356fa8");
      grad.addColorStop(0.55, "#69a8d8");
      grad.addColorStop(1, "#bfe2f7");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, width, height);

      // Drifting cloud sea beneath the floating Sky Islands
      const t = game.time;
      ctx.save();
      ctx.fillStyle = "rgba(255, 255, 255, 0.22)";
      for (let i = 0; i < 10; i++) {
        const cx = ((i * 230 + t * (10 + (i % 3) * 5) - game.camera.x * 0.15) % (width + 320)) - 160;
        const cy = ((i * 95 + (i % 2) * 45 - game.camera.y * 0.1) % (height + 160)) - 80;
        ctx.beginPath();
        ctx.ellipse(cx, cy, 110 + (i % 3) * 28, 32 + (i % 2) * 14, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    },

    drawTiles(ctx, game, viewW, viewH) {
      const map = game.map;
      const cam = game.camera;
      const startTx = Math.max(0, Math.floor((cam.x - viewW / 2) / TILE_SIZE) - 1);
      const endTx = Math.min(map.width - 1, Math.ceil((cam.x + viewW / 2) / TILE_SIZE) + 1);
      const startTy = Math.max(0, Math.floor((cam.y - viewH / 2) / TILE_SIZE) - 1);
      const endTy = Math.min(map.height - 1, Math.ceil((cam.y + viewH / 2) / TILE_SIZE) + 1);

      const t = game.time;

      for (let ty = startTy; ty <= endTy; ty++) {
        for (let tx = startTx; tx <= endTx; tx++) {
          const tile = map.getTile(tx, ty);
          const px = tx * TILE_SIZE;
          const py = ty * TILE_SIZE;
          const hash = ((tx * 73856093) ^ (ty * 19349663)) & 255;

          if (tile === TILE.SKY_VOID) {
            // If solid sky island tile sits directly above, draw floating island cliff skirt
            if (map.inBounds(tx, ty - 1)) {
              const above = map.getTile(tx, ty - 1);
              if (above !== TILE.SKY_VOID && above !== TILE.BRIDGE) {
                ctx.fillStyle = "#524638";
                ctx.fillRect(px, py, TILE_SIZE, 16);
                ctx.fillStyle = "#3b3227";
                ctx.fillRect(px + 3, py + 16, TILE_SIZE - 6, 9);
                ctx.fillStyle = "rgba(0,0,0,0.22)";
                ctx.beginPath();
                ctx.moveTo(px + 6, py + 25);
                ctx.lineTo(px + TILE_SIZE / 2, py + 34);
                ctx.lineTo(px + TILE_SIZE - 6, py + 25);
                ctx.closePath();
                ctx.fill();
              }
            }
            continue;
          }

          if (tile === TILE.SKY_GRASS || tile === TILE.SKY_TREE) {
            ctx.fillStyle = hash % 3 === 0 ? "#c89e4b" : hash % 2 === 0 ? "#be9442" : "#b58b3c";
            ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
            ctx.fillStyle = "rgba(255, 240, 175, 0.16)";
            ctx.fillRect(px + (hash % 18) + 4, py + ((hash >> 2) % 18) + 6, 7, 3);
            if (tile === TILE.SKY_TREE) {
              const sway = Math.sin(t * 2.1 + tx) * 2;
              ctx.fillStyle = "rgba(0,0,0,0.25)";
              ctx.beginPath();
              ctx.ellipse(px + TILE_SIZE / 2, py + TILE_SIZE - 7, 15, 7, 0, 0, Math.PI * 2);
              ctx.fill();
              ctx.fillStyle = "#d9cdb4";
              ctx.fillRect(px + 18, py + 16, 8, 20);
              ctx.fillStyle = "#e6a635";
              ctx.beginPath();
              ctx.arc(px + 22 + sway, py + 11, 16, 0, Math.PI * 2);
              ctx.fill();
              ctx.fillStyle = "#f7cb5e";
              ctx.beginPath();
              ctx.arc(px + 18 + sway, py + 7, 10, 0, Math.PI * 2);
              ctx.fill();
            }
            continue;
          }

          if (tile === TILE.WALL) {
            ctx.fillStyle = "#0e131b";
            ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);

            // Layered 2.5D cliff face when floor/water is immediately south
            if (map.inBounds(tx, ty + 1) && map.getTile(tx, ty + 1) !== TILE.WALL) {
              ctx.fillStyle = "#18212d";
              ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE - 16);
              ctx.fillStyle = "#263344";
              ctx.fillRect(px, py + TILE_SIZE - 16, TILE_SIZE, 16);
              ctx.fillStyle = "#36475e";
              ctx.fillRect(px, py + TILE_SIZE - 16, TILE_SIZE, 3);
              // Rock strata lines
              ctx.fillStyle = "rgba(0,0,0,0.28)";
              ctx.fillRect(px + (hash % 14), py + TILE_SIZE - 9, 18, 2);
              // Ambient occlusion shadow onto tile below
              ctx.fillStyle = "rgba(0, 0, 0, 0.28)";
              ctx.fillRect(px, py + TILE_SIZE, TILE_SIZE, 7);
            } else {
              ctx.fillStyle = hash % 3 === 0 ? "#131b26" : "#0e141d";
              ctx.fillRect(px + 2, py + 2, TILE_SIZE - 4, TILE_SIZE - 4);
              if (hash % 7 === 0) {
                ctx.fillStyle = "#1a2433";
                ctx.fillRect(px + 8, py + 10, 14, 9);
              }
            }
            continue;
          }

          if (tile === TILE.WATER) {
            const wave = Math.sin(t * 2.5 + tx * 0.9 + ty * 0.7) * 0.5 + 0.5;
            const wave2 = Math.cos(t * 1.8 - tx * 0.6 + ty * 1.1) * 0.5 + 0.5;
            ctx.fillStyle = "#092535";
            ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
            ctx.fillStyle = `rgba(42, 146, 168, ${0.14 + wave * 0.1})`;
            ctx.fillRect(px + 2, py + 2, TILE_SIZE - 4, TILE_SIZE - 4);

            // Animated caustic lines
            ctx.fillStyle = `rgba(79, 242, 196, ${0.14 + wave * 0.18})`;
            this.roundRect(ctx, px + 4 + wave2 * 4, py + 8 + wave * 5, TILE_SIZE - 16, 4, 2);
            ctx.fill();
            ctx.fillStyle = `rgba(145, 255, 232, ${0.1 + wave2 * 0.15})`;
            this.roundRect(ctx, px + 14 - wave * 3, py + 27 - wave2 * 4, TILE_SIZE - 22, 3, 1.5);
            ctx.fill();

            // Shore edge highlight
            if (map.inBounds(tx, ty - 1) && map.getTile(tx, ty - 1) !== TILE.WATER) {
              ctx.fillStyle = "rgba(160, 248, 234, 0.16)";
              ctx.fillRect(px, py, TILE_SIZE, 3);
            }

            // Broken bridge visual guide at central river
            if (tx >= 20 && tx <= 22 && (ty === 22 || ty === 23)) {
              ctx.strokeStyle = `rgba(79, 242, 196, ${0.38 + wave * 0.35})`;
              ctx.lineWidth = 1.6;
              ctx.setLineDash([5, 4]);
              ctx.strokeRect(px + 4, py + 4, TILE_SIZE - 8, TILE_SIZE - 8);
              ctx.setLineDash([]);
            }
            continue;
          }

          if (tile === TILE.CHASM) {
            ctx.fillStyle = "#030508";
            ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
            ctx.fillStyle = "#080d14";
            ctx.fillRect(px + 3, py + 1, TILE_SIZE - 6, 6);
            ctx.fillStyle = "rgba(79, 242, 196, 0.04)";
            ctx.fillRect(px + 8, py + 14, TILE_SIZE - 16, 2);
            continue;
          }

          if (tile === TILE.FOREST_GRASS || tile === TILE.TREE) {
            ctx.fillStyle = hash % 3 === 0 ? "#2a6337" : hash % 2 === 0 ? "#255831" : "#214e2c";
            ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
            if (hash % 4 === 0) {
              ctx.fillStyle = "rgba(130, 224, 140, 0.14)";
              ctx.fillRect(px + (hash % 18) + 4, py + ((hash >> 2) % 18) + 6, 6, 3);
            }
            if (tile === TILE.TREE) {
              const sway = Math.sin(t * 2 + tx) * 1.8;
              const isSnow = (tx < 85 && ty < 175 && (ty < 42 || ty > 88)) || Math.hypot(tx - 318, ty - 208) < 28;
              const isSakura = Math.hypot(tx - 226, ty - 252) < 55;
              const isPalm = tx < 144 && ty > 214;
              ctx.fillStyle = "rgba(0,0,0,0.32)";
              ctx.beginPath();
              ctx.ellipse(px + TILE_SIZE / 2, py + TILE_SIZE - 7, 15, 7, 0, 0, Math.PI * 2);
              ctx.fill();
              ctx.fillStyle = "#5b3b23";
              ctx.fillRect(px + 18, py + 17, 8, 19);
              ctx.fillStyle = isSnow ? "#234f42" : isSakura ? "#e48aaa" : isPalm ? "#2c783c" : "#1b562b";
              ctx.beginPath();
              ctx.arc(px + 22 + sway, py + 11, 16, 0, Math.PI * 2);
              ctx.fill();
              ctx.fillStyle = isSnow ? "#dce9f5" : isSakura ? "#ffc8dd" : isPalm ? "#3c944d" : "#2b7a3f";
              ctx.beginPath();
              ctx.arc(px + 18 + sway, py + 7, 10, 0, Math.PI * 2);
              ctx.fill();
            }
            continue;
          }

          if (tile === TILE.SNOW) {
            ctx.fillStyle = hash % 3 === 0 ? "#e6f2fc" : "#d8e7f4";
            ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
            if (hash % 6 === 0) {
              ctx.fillStyle = "rgba(255, 255, 255, 0.45)";
              ctx.fillRect(px + 8, py + 12 + (hash % 10), 10, 2);
            }
            continue;
          }

          if (tile === TILE.HIGHLAND) {
            const isCanyon = tx < 144 && ty > 214;
            ctx.fillStyle = isCanyon ? (hash % 2 === 0 ? "#9e5c3e" : "#8c4e32") : (hash % 2 === 0 ? "#5a724a" : "#4d6340");
            ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
            continue;
          }

          if (tile === TILE.SAND) {
            ctx.fillStyle = hash % 3 === 0 ? "#cfa95d" : hash % 2 === 0 ? "#c39d52" : "#b89248";
            ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
            if (hash % 5 === 0) {
              ctx.fillStyle = "rgba(255, 244, 195, 0.18)";
              ctx.fillRect(px + 6, py + 16 + (hash % 8), 24, 2);
            }
            continue;
          }

          if (tile === TILE.ROAD) {
            ctx.fillStyle = hash % 3 === 0 ? "#685c4b" : "#5d5243";
            ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
            ctx.strokeStyle = "rgba(255, 236, 200, 0.08)";
            ctx.strokeRect(px + 4, py + 4, TILE_SIZE - 8, TILE_SIZE - 8);
            continue;
          }

          if (tile === TILE.VOLCANIC) {
            ctx.fillStyle = hash % 4 === 0 ? "#2e2324" : "#251c1d";
            ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
            if (hash % 11 === 0) {
              ctx.fillStyle = "rgba(255, 110, 40, 0.25)";
              ctx.fillRect(px + 10, py + 14, 12, 2);
            }
            continue;
          }

          if (tile === TILE.LAVA) {
            const wave = Math.sin(t * 3.1 + tx * 0.8 + ty) * 0.5 + 0.5;
            ctx.fillStyle = "#8a1e0b";
            ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
            ctx.fillStyle = `rgba(255, 118, 28, ${0.48 + wave * 0.35})`;
            ctx.beginPath();
            ctx.arc(px + 22, py + 22, 10 + wave * 6, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = `rgba(255, 224, 115, ${0.35 + wave * 0.3})`;
            ctx.beginPath();
            ctx.arc(px + 16, py + 16, 4 + wave * 3, 0, Math.PI * 2);
            ctx.fill();
            continue;
          }

          // Base stone floor with subtle flagstone bevels & mineral flecks
          const shade = hash % 5 === 0 ? "#1b2431" : hash % 2 === 0 ? "#18202c" : "#151c26";
          ctx.fillStyle = shade;
          ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
          ctx.strokeStyle = "rgba(255, 255, 255, 0.04)";
          ctx.lineWidth = 1;
          ctx.strokeRect(px + 0.5, py + 0.5, TILE_SIZE - 1, TILE_SIZE - 1);
          if (hash % 9 === 0) {
            ctx.fillStyle = "rgba(255,255,255,0.03)";
            ctx.fillRect(px + 8, py + 10, 10, 8);
          }

          if (tile === TILE.DAIS) {
            ctx.fillStyle = "#223040";
            ctx.fillRect(px + 1, py + 1, TILE_SIZE - 2, TILE_SIZE - 2);
            ctx.strokeStyle = "rgba(228, 195, 109, 0.25)";
            ctx.strokeRect(px + 3, py + 3, TILE_SIZE - 6, TILE_SIZE - 6);
            ctx.strokeStyle = "rgba(79, 242, 196, 0.28)";
            ctx.strokeRect(px + 7, py + 7, TILE_SIZE - 14, TILE_SIZE - 14);
          } else if (tile === TILE.BRIDGE) {
            const anim = map.terraTimers.get(map.key(tx, ty)) || 0;
            const bounce = Math.sin(anim * Math.PI) * 7;
            ctx.fillStyle = "#324457";
            ctx.fillRect(px + 1, py + 1 - bounce, TILE_SIZE - 2, TILE_SIZE - 2);
            ctx.fillStyle = "#435970";
            ctx.fillRect(px + 4, py + 4 - bounce, TILE_SIZE - 8, TILE_SIZE - 10);
            ctx.strokeStyle = "#4ff2c4";
            ctx.lineWidth = 1.6;
            ctx.strokeRect(px + 3, py + 3 - bounce, TILE_SIZE - 6, TILE_SIZE - 6);
            ctx.fillStyle = "rgba(79, 242, 196, 0.34)";
            ctx.fillRect(px + 13, py + 19 - bounce, TILE_SIZE - 26, 5);
          } else if (tile === TILE.PILLAR) {
            const anim = map.terraTimers.get(map.key(tx, ty)) || 0;
            const lift = (1 - anim) * 16;
            // Ground drop shadow
            ctx.fillStyle = "rgba(0, 0, 0, 0.5)";
            ctx.beginPath();
            ctx.ellipse(px + TILE_SIZE / 2 + 2, py + TILE_SIZE - 4, 18, 9, 0, 0, Math.PI * 2);
            ctx.fill();
            // Pillar shaft
            ctx.fillStyle = "#2b3949";
            ctx.fillRect(px + 5, py + 6 - lift, TILE_SIZE - 10, TILE_SIZE - 9);
            // Highlighted left bevel
            ctx.fillStyle = "#3a4d63";
            ctx.fillRect(px + 5, py + 6 - lift, 8, TILE_SIZE - 9);
            // Rune glyph on front face
            ctx.fillStyle = "rgba(79, 242, 196, 0.55)";
            ctx.fillRect(px + 17, py + 23 - lift, 10, 3);
            ctx.fillRect(px + 20, py + 20 - lift, 4, 9);
            // Top stone cap
            ctx.fillStyle = "#526a82";
            ctx.fillRect(px + 5, py + 1 - lift, TILE_SIZE - 10, TILE_SIZE - 22);
            ctx.strokeStyle = "rgba(228, 195, 109, 0.75)";
            ctx.lineWidth = 1.5;
            ctx.strokeRect(px + 6, py + 2 - lift, TILE_SIZE - 12, TILE_SIZE - 24);
          } else if (tile === TILE.CRACKED_ROCK) {
            ctx.fillStyle = "rgba(0,0,0,0.4)";
            ctx.beginPath();
            ctx.ellipse(px + TILE_SIZE / 2, py + TILE_SIZE - 6, 18, 8, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = "#463e39";
            ctx.beginPath();
            ctx.arc(px + TILE_SIZE / 2, py + TILE_SIZE / 2 - 1, TILE_SIZE * 0.43, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = "#5a5049";
            ctx.beginPath();
            ctx.arc(px + TILE_SIZE / 2 - 4, py + TILE_SIZE / 2 - 5, TILE_SIZE * 0.24, 0, Math.PI * 2);
            ctx.fill();
            // Glowing magma/bombable cracks
            ctx.strokeStyle = "#ffb44d";
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(px + 12, py + 13);
            ctx.lineTo(px + 22, py + 22);
            ctx.lineTo(px + 32, py + 16);
            ctx.moveTo(px + 22, py + 22);
            ctx.lineTo(px + 26, py + 34);
            ctx.stroke();
          } else if (tile === TILE.GLOOM) {
            const pulse = Math.sin(t * 4.2 + tx * 0.8 + ty * 1.1) * 0.5 + 0.5;
            ctx.fillStyle = `rgba(110, 10, 36, ${0.55 + pulse * 0.28})`;
            ctx.fillRect(px + 2, py + 2, TILE_SIZE - 4, TILE_SIZE - 4);
            ctx.strokeStyle = `rgba(255, 59, 92, ${0.45 + pulse * 0.45})`;
            ctx.lineWidth = 1.8;
            ctx.beginPath();
            ctx.arc(px + TILE_SIZE / 2, py + TILE_SIZE / 2, 7 + pulse * 7, 0, Math.PI * 2);
            ctx.stroke();
            ctx.fillStyle = `rgba(255, 110, 145, ${0.35 + pulse * 0.35})`;
            ctx.beginPath();
            ctx.arc(px + TILE_SIZE / 2 + Math.sin(t * 3 + tx) * 6, py + TILE_SIZE / 2 - pulse * 6, 3, 0, Math.PI * 2);
            ctx.fill();
          } else if (tile === TILE.GLOOM_BARRIER) {
            const pulse = Math.sin(t * 6 + tx) * 0.5 + 0.5;
            ctx.fillStyle = `rgba(170, 12, 48, ${0.72 + pulse * 0.22})`;
            ctx.fillRect(px + 1, py - 12, TILE_SIZE - 2, TILE_SIZE + 10);
            ctx.strokeStyle = "#ff5b7e";
            ctx.lineWidth = 2.2;
            ctx.strokeRect(px + 3, py - 10, TILE_SIZE - 6, TILE_SIZE + 6);
            // Jagged energy cross-strands
            ctx.beginPath();
            ctx.moveTo(px + 4, py - 6 + pulse * 10);
            ctx.lineTo(px + TILE_SIZE / 2, py + 12 - pulse * 8);
            ctx.lineTo(px + TILE_SIZE - 4, py - 4 + pulse * 10);
            ctx.stroke();
          } else if (tile === TILE.GATE) {
            const unlocked = game.flags.ganondorfDefeated;
            ctx.fillStyle = unlocked ? "#163b3a" : "#1c121e";
            ctx.fillRect(px + 1, py + 1, TILE_SIZE - 2, TILE_SIZE - 2);
            ctx.strokeStyle = unlocked ? "#4ff2c4" : "#8a314c";
            ctx.lineWidth = 2.4;
            ctx.strokeRect(px + 3, py + 3, TILE_SIZE - 6, TILE_SIZE - 6);
            if (unlocked) {
              const gPulse = Math.sin(t * 3.4 + tx) * 0.3 + 0.7;
              ctx.fillStyle = `rgba(79, 242, 196, ${gPulse * 0.5})`;
              ctx.fillRect(px + 7, py + 7, TILE_SIZE - 14, TILE_SIZE - 14);
              ctx.fillStyle = "#e8fffb";
              ctx.fillRect(px + 18, py + 10, 8, TILE_SIZE - 20);
            }
          }
        }
      }
    },

    drawDaisEmblem(ctx, game) {
      // Sacred Zonai/Goddess crest etched in the Awakening Sanctum / Sky Temple Dais
      const cx = 21.5 * TILE_SIZE;
      const cy = (game.map.region === "sky_islands" ? 19.0 : 9.0) * TILE_SIZE;
      const pulse = Math.sin(game.time * 2.2) * 0.15 + 0.85;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.strokeStyle = `rgba(79, 242, 196, ${0.22 * pulse})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 56, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = `rgba(228, 195, 109, ${0.25 * pulse})`;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(0, 0, 42, 0, Math.PI * 2);
      ctx.stroke();

      // Rotating inner rune ring
      ctx.rotate(game.time * 0.25);
      for (let i = 0; i < 4; i++) {
        ctx.rotate(Math.PI / 2);
        ctx.fillStyle = `rgba(79, 242, 196, ${0.32 * pulse})`;
        ctx.fillRect(-3, -52, 6, 8);
      }
      ctx.restore();
    },

    drawTerraformCursor(ctx, game) {
      if (!game.started || game.paused || game.dialogueActive) return;
      const target = game.getTerraformTarget();
      if (!target) return;

      const link = game.link;
      if (game.showTerraGrid) {
        ctx.save();
        ctx.strokeStyle = "rgba(79, 242, 196, 0.16)";
        ctx.lineWidth = 1.5;
        ctx.setLineDash([6, 6]);
        ctx.beginPath();
        ctx.arc(link.x, link.y, game.abilities.TERRA_RANGE, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }

      const px = target.tx * TILE_SIZE;
      const py = target.ty * TILE_SIZE;
      const valid = target.valid;
      const pulse = Math.sin(game.time * 7) * 0.5 + 0.5;
      ctx.save();
      ctx.strokeStyle = valid
        ? `rgba(228, 195, 109, ${0.7 + pulse * 0.3})`
        : "rgba(255, 80, 100, 0.55)";
      ctx.fillStyle = valid ? "rgba(79, 242, 196, 0.17)" : "rgba(255, 50, 70, 0.1)";
      ctx.lineWidth = 2.2;
      ctx.fillRect(px + 2, py + 2, TILE_SIZE - 4, TILE_SIZE - 4);
      ctx.strokeRect(px + 2, py + 2, TILE_SIZE - 4, TILE_SIZE - 4);
      ctx.restore();
    },

    drawProps(ctx, game) {
      const t = game.time;
      const cullX = game.viewW * 0.68;
      const cullY = game.viewH * 0.68;
      for (const p of game.map.props) {
        if (game.map.region === "hyrule" && (Math.abs(p.x - game.camera.x) > cullX || Math.abs(p.y - game.camera.y) > cullY)) {
          continue;
        }
        if (p.type === "pot") {
          if (p.broken) continue;
          ctx.fillStyle = "rgba(0,0,0,0.4)";
          ctx.beginPath();
          ctx.ellipse(p.x, p.y + 10, 12, 6, 0, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = "#915f3d";
          ctx.beginPath();
          ctx.arc(p.x, p.y + 1, 11, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = "#b87a50";
          ctx.beginPath();
          ctx.arc(p.x - 3, p.y - 2, 6, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = "#365f8d";
          ctx.fillRect(p.x - 6, p.y - 12, 12, 4);
          ctx.strokeStyle = "#4d2f1c";
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(p.x, p.y + 1, 11, 0, Math.PI * 2);
          ctx.stroke();
        } else if (p.type === "brazier") {
          ctx.fillStyle = "rgba(0,0,0,0.45)";
          ctx.beginPath();
          ctx.ellipse(p.x, p.y + 9, 13, 6, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = "#2b3644";
          ctx.beginPath();
          ctx.arc(p.x, p.y + 2, 11, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = "#617288";
          ctx.lineWidth = 1.5;
          ctx.stroke();

          const flick = Math.sin(t * 12 + p.x) * 2.5;
          const flick2 = Math.cos(t * 17 + p.y) * 1.8;
          const isGloom = p.gloomTint && game.flags.ganondorfAwakened && !game.flags.ganondorfDefeated;
          ctx.fillStyle = isGloom ? "#ff2e5c" : "#ff9b30";
          ctx.beginPath();
          ctx.moveTo(p.x - 7, p.y);
          ctx.quadraticCurveTo(p.x - 4, p.y - 12 - flick, p.x + flick2 * 0.5, p.y - 15 - flick);
          ctx.quadraticCurveTo(p.x + 6, p.y - 10, p.x + 7, p.y);
          ctx.closePath();
          ctx.fill();

          ctx.fillStyle = isGloom ? "#ffd4df" : "#fff5bd";
          ctx.beginPath();
          ctx.arc(p.x, p.y - 4, 3.2, 0, Math.PI * 2);
          ctx.fill();
        } else if (p.type === "crystal") {
          const glow = Math.sin(t * 2.8 + p.x) * 0.25 + 0.75;
          ctx.fillStyle = `rgba(79, 242, 196, ${0.26 * glow})`;
          ctx.beginPath();
          ctx.arc(p.x, p.y, 22, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = "#4ff2c4";
          ctx.beginPath();
          ctx.moveTo(p.x, p.y - 17);
          ctx.lineTo(p.x + 9, p.y - 1);
          ctx.lineTo(p.x + 5, p.y + 11);
          ctx.lineTo(p.x - 6, p.y + 10);
          ctx.lineTo(p.x - 10, p.y - 2);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = "#baffef";
          ctx.beginPath();
          ctx.moveTo(p.x, p.y - 14);
          ctx.lineTo(p.x + 4, p.y - 1);
          ctx.lineTo(p.x - 2, p.y + 6);
          ctx.closePath();
          ctx.fill();
        } else if (p.type === "tablet") {
          ctx.fillStyle = "rgba(0,0,0,0.45)";
          ctx.fillRect(p.x - 15, p.y + 10, 30, 8);
          ctx.fillStyle = "#2b3a4b";
          ctx.fillRect(p.x - 14, p.y - 17, 28, 31);
          ctx.strokeStyle = "#4ff2c4";
          ctx.lineWidth = 1.6;
          ctx.strokeRect(p.x - 12, p.y - 15, 24, 27);
          const runeGlow = Math.sin(t * 3 + p.x) * 0.25 + 0.75;
          ctx.fillStyle = `rgba(79, 242, 196, ${runeGlow})`;
          ctx.fillRect(p.x - 7, p.y - 9, 14, 2.5);
          ctx.fillRect(p.x - 7, p.y - 3, 14, 2.5);
          ctx.fillRect(p.x - 5, p.y + 3, 10, 2.5);
        } else if (p.type === "chest") {
          ctx.fillStyle = "rgba(0,0,0,0.45)";
          ctx.fillRect(p.x - 16, p.y + 6, 32, 9);
          ctx.fillStyle = p.opened ? "#423527" : "#7c5228";
          ctx.fillRect(p.x - 14, p.y - 10, 28, 20);
          if (p.opened) {
            ctx.fillStyle = "#221810";
            ctx.fillRect(p.x - 12, p.y - 9, 24, 7);
          } else {
            ctx.fillStyle = "#966534";
            ctx.fillRect(p.x - 14, p.y - 12, 28, 8);
          }
          ctx.strokeStyle = "#e4c36d";
          ctx.lineWidth = 2;
          ctx.strokeRect(p.x - 14, p.y - 11, 28, 20);
          ctx.fillStyle = p.opened ? "#7e6e48" : "#ffe082";
          ctx.fillRect(p.x - 3, p.y - 3, 6, 7);
        } else if (p.type === "shrine") {
          const glow = Math.sin(t * 3 + p.x) * 0.25 + 0.75;
          ctx.fillStyle = "rgba(0,0,0,0.45)";
          ctx.beginPath();
          ctx.ellipse(p.x, p.y + 12, 18, 8, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = "#293949";
          ctx.fillRect(p.x - 14, p.y - 16, 28, 28);
          ctx.strokeStyle = p.used ? "#4ff2c4" : "#f4d57a";
          ctx.lineWidth = 2;
          ctx.strokeRect(p.x - 14, p.y - 16, 28, 28);
          ctx.fillStyle = p.used ? `rgba(79, 242, 196, ${0.4 + glow * 0.4})` : `rgba(86, 242, 117, ${0.5 + glow * 0.5})`;
          ctx.beginPath();
          ctx.arc(p.x, p.y - 4, 7, 0, Math.PI * 2);
          ctx.fill();
        } else if (p.type === "korok") {
          if (p.found) continue;
          const swirl = t * 4;
          ctx.save();
          ctx.fillStyle = "rgba(244, 213, 122, 0.35)";
          ctx.beginPath();
          ctx.arc(p.x, p.y, 14 + Math.sin(t * 5) * 3, 0, Math.PI * 2);
          ctx.fill();
          for (let k = 0; k < 3; k++) {
            const a = swirl + k * ((Math.PI * 2) / 3);
            ctx.fillStyle = k === 0 ? "#80f28b" : "#ffe885";
            ctx.beginPath();
            ctx.arc(p.x + Math.cos(a) * 8, p.y + Math.sin(a) * 8, 3.5, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        } else if (p.type === "updraft") {
          const ring = (t * 24) % 24;
          ctx.save();
          ctx.strokeStyle = `rgba(126, 255, 232, ${0.55 - (ring / 24) * 0.45})`;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(p.x, p.y, 12 + ring, 0, Math.PI * 2);
          ctx.stroke();
          ctx.strokeStyle = "rgba(255, 255, 255, 0.45)";
          ctx.beginPath();
          ctx.arc(p.x, p.y, 14, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        } else if (p.type === "dive_portal") {
          const pulse = Math.sin(t * 4) * 0.3 + 0.7;
          ctx.save();
          ctx.strokeStyle = `rgba(79, 242, 196, ${pulse})`;
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(p.x, p.y, 24, 0, Math.PI * 2);
          ctx.stroke();
          ctx.fillStyle = "rgba(79, 242, 196, 0.25)";
          ctx.fill();
          ctx.fillStyle = "#fff5bd";
          ctx.font = "700 11px Segoe UI, sans-serif";
          ctx.textAlign = "center";
          ctx.fillText("DIVE TO HYRULE", p.x, p.y - 30);
          ctx.restore();
        } else if (p.type === "tower") {
          const unlocked = game.unlockedTowers && game.unlockedTowers.has(p.towerId);
          ctx.fillStyle = "rgba(0,0,0,0.45)";
          ctx.beginPath();
          ctx.ellipse(p.x, p.y + 14, 18, 8, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = "#2b3b4e";
          ctx.fillRect(p.x - 13, p.y - 24, 26, 36);
          ctx.strokeStyle = unlocked ? "#4ff2c4" : "#ff8f44";
          ctx.lineWidth = 2.2;
          ctx.strokeRect(p.x - 13, p.y - 24, 26, 36);
          ctx.fillStyle = unlocked ? "#4ff2c4" : "#ff9b42";
          ctx.beginPath();
          ctx.arc(p.x, p.y - 12, 6, 0, Math.PI * 2);
          ctx.fill();
        } else if (p.type === "sword_shard") {
          if (p.collected) continue;
          const bob = Math.sin(t * 4.5 + p.x) * 4;
          ctx.save();
          ctx.shadowColor = "#4ff2c4";
          ctx.shadowBlur = 18;
          ctx.fillStyle = "#e6ffff";
          ctx.strokeStyle = "#f4d57a";
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(p.x, p.y - 18 + bob);
          ctx.lineTo(p.x + 8, p.y + bob);
          ctx.lineTo(p.x, p.y + 14 + bob);
          ctx.lineTo(p.x - 8, p.y + bob);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        } else if (p.type === "ore") {
          if (p.broken) continue;
          ctx.fillStyle = "rgba(0,0,0,0.4)";
          ctx.beginPath();
          ctx.ellipse(p.x, p.y + 9, 13, 6, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = "#343a44";
          ctx.beginPath();
          ctx.arc(p.x, p.y + 1, 12, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = game.map.region === "sky_islands" ? "#f4d57a" : "#4ff2c4";
          ctx.fillRect(p.x - 5, p.y - 6, 5, 5);
          ctx.fillRect(p.x + 2, p.y - 2, 4, 5);
          ctx.fillRect(p.x - 4, p.y + 2, 4, 4);
        } else if (p.type === "god_trace") {
          const glow = Math.sin(t * 3.8 + p.x) * 0.25 + 0.75;
          ctx.save();
          ctx.strokeStyle = p.collected ? "rgba(79, 242, 196, 0.55)" : p.color || "#f4d57a";
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(p.x, p.y, 20, 0, Math.PI * 2);
          ctx.stroke();
          ctx.fillStyle = p.collected ? "rgba(79, 242, 196, 0.4)" : `rgba(244, 213, 122, ${glow})`;
          ctx.beginPath();
          ctx.moveTo(p.x, p.y - 13);
          ctx.lineTo(p.x + 12, p.y + 8);
          ctx.lineTo(p.x - 12, p.y + 8);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        } else if (p.type === "geoglyph") {
          const glow = Math.sin(t * 3.5 + p.x) * 0.25 + 0.75;
          ctx.save();
          ctx.strokeStyle = p.collected ? "rgba(79, 242, 196, 0.55)" : `rgba(244, 213, 122, ${glow})`;
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.arc(p.x, p.y, 18, 0, Math.PI * 2);
          ctx.stroke();
          ctx.fillStyle = p.collected ? "rgba(79, 242, 196, 0.45)" : "#fff4b8";
          ctx.beginPath();
          ctx.moveTo(p.x, p.y - 10);
          ctx.quadraticCurveTo(p.x + 7, p.y + 3, p.x, p.y + 9);
          ctx.quadraticCurveTo(p.x - 7, p.y + 3, p.x, p.y - 10);
          ctx.fill();
        } else if (p.type === "pyramid") {
          ctx.save();
          ctx.fillStyle = "#caa65a";
          ctx.strokeStyle = "#4ff2c4";
          ctx.lineWidth = 2;
          ctx.fillRect(p.x - 24, p.y - 24, 48, 48);
          ctx.strokeRect(p.x - 24, p.y - 24, 48, 48);
          ctx.fillStyle = "#e6ca7a";
          ctx.fillRect(p.x - 14, p.y - 14, 28, 28);
          ctx.fillStyle = "#ffe688";
          ctx.fillRect(p.x - 5, p.y - 5, 10, 10);
          ctx.restore();
        } else if (p.type === "cave_entrance") {
          const cc = p.color || "#4ff2c4";
          ctx.save();
          ctx.fillStyle = "#2b323b";
          ctx.beginPath();
          ctx.arc(p.x, p.y, 20, Math.PI, 0);
          ctx.lineTo(p.x + 20, p.y + 12);
          ctx.lineTo(p.x - 20, p.y + 12);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = "#080b12";
          ctx.beginPath();
          ctx.arc(p.x, p.y + 2, 11, Math.PI, 0);
          ctx.lineTo(p.x + 11, p.y + 12);
          ctx.lineTo(p.x - 11, p.y + 12);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = cc;
          ctx.beginPath();
          ctx.arc(p.x - 15, p.y + 4, 4, 0, Math.PI * 2);
          ctx.arc(p.x + 15, p.y + 4, 4, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
          ctx.restore();
        } else if (p.type === "depths_portal") {
          const pulse = Math.sin(t * 4.2) * 0.3 + 0.7;
          ctx.save();
          ctx.fillStyle = "rgba(8, 3, 12, 0.85)";
          ctx.beginPath();
          ctx.arc(p.x, p.y, 26, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = `rgba(255, 59, 92, ${pulse})`;
          ctx.lineWidth = 3;
          ctx.stroke();
          ctx.restore();
        } else if (p.type === "cooking_pot") {
          ctx.fillStyle = "#2b2f38";
          ctx.beginPath();
          ctx.arc(p.x, p.y, 14, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = "#ff8c2a";
          ctx.beginPath();
          ctx.arc(p.x, p.y, 8 + Math.sin(t * 10) * 1.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = "#f4d57a";
          ctx.beginPath();
          ctx.arc(p.x, p.y, 4, 0, Math.PI * 2);
          ctx.fill();
        } else if (p.type === "dungeon_entrance") {
          ctx.save();
          ctx.strokeStyle = p.color || "#4ff2c4";
          ctx.lineWidth = 3.5;
          ctx.strokeRect(p.x - 18, p.y - 18, 36, 36);
          ctx.fillStyle = "rgba(8, 18, 28, 0.85)";
          ctx.fillRect(p.x - 14, p.y - 14, 28, 28);
          ctx.fillStyle = p.color || "#4ff2c4";
          ctx.beginPath();
          ctx.arc(p.x, p.y, 7 + Math.sin(t * 4) * 2, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        } else if (p.type === "dungeon_switch") {
          ctx.fillStyle = p.activated ? "#4ff2c4" : "#ff9b38";
          ctx.beginPath();
          ctx.moveTo(p.x, p.y - 12);
          ctx.lineTo(p.x + 11, p.y);
          ctx.lineTo(p.x, p.y + 12);
          ctx.lineTo(p.x - 11, p.y);
          ctx.closePath();
          ctx.fill();
        } else if (p.type === "blessing_altar" || p.type === "dungeon_exit_portal") {
          ctx.strokeStyle = "#4ff2c4";
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.arc(p.x, p.y, 16, 0, Math.PI * 2);
          ctx.stroke();
        } else if (p.type === "zonai_dispenser") {
          ctx.save();
          ctx.fillStyle = "rgba(79, 242, 196, 0.18)";
          ctx.beginPath();
          ctx.arc(p.x, p.y, 26, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = "#4ff2c4";
          ctx.lineWidth = 2.5;
          ctx.stroke();
          ctx.font = "16px Segoe UI, sans-serif";
          ctx.textAlign = "center";
          ctx.fillStyle = "#e8fff8";
          ctx.fillText("🛸", p.x, p.y + 6);
          ctx.restore();
        }
      }

      if (window.ZeldaMultiplayer) {
        for (const rp of window.ZeldaMultiplayer.getVisiblePeers(game.map.region)) {
          ctx.fillStyle = rp.tunicColor || "#2eb872";
          ctx.beginPath();
          ctx.arc(rp.x, rp.y, 12, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = "#4ff2c4";
          ctx.lineWidth = 2;
          ctx.stroke();
          ctx.font = "700 11px Segoe UI, sans-serif";
          ctx.textAlign = "center";
          ctx.fillStyle = "#cffcf1";
          ctx.fillText(`${rp.avatarIcon || "🗡️"} ${rp.displayName || "Ally"}`, rp.x, rp.y - 17);
        }
      }

      // Ground Pickups (Rupees, Hearts, Heart Container)
      for (const drop of game.pickups) {
        const bob = Math.sin(t * 5 + drop.x) * 3;
        ctx.fillStyle = "rgba(0,0,0,0.3)";
        ctx.beginPath();
        ctx.ellipse(drop.x, drop.y + 10, 7, 3, 0, 0, Math.PI * 2);
        ctx.fill();

        if (drop.kind === "rupee") {
          ctx.fillStyle = drop.value >= 20 ? "#e64a6c" : drop.value >= 5 ? "#4aa8ff" : "#42e88b";
          ctx.beginPath();
          ctx.moveTo(drop.x, drop.y - 9 + bob);
          ctx.lineTo(drop.x + 6, drop.y + bob);
          ctx.lineTo(drop.x, drop.y + 9 + bob);
          ctx.lineTo(drop.x - 6, drop.y + bob);
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = "rgba(255,255,255,0.6)";
          ctx.lineWidth = 1;
          ctx.stroke();
        } else if (drop.kind === "heart") {
          ctx.fillStyle = "#ff4d6d";
          ctx.beginPath();
          ctx.arc(drop.x - 3.5, drop.y - 2 + bob, 4, 0, Math.PI * 2);
          ctx.arc(drop.x + 3.5, drop.y - 2 + bob, 4, 0, Math.PI * 2);
          ctx.lineTo(drop.x, drop.y + 7 + bob);
          ctx.closePath();
          ctx.fill();
        } else if (drop.kind === "arrows") {
          ctx.strokeStyle = "#f4d57a";
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.moveTo(drop.x - 6, drop.y + 6 + bob);
          ctx.lineTo(drop.x + 6, drop.y - 6 + bob);
          ctx.stroke();
          ctx.fillStyle = "#4ff2c4";
          ctx.beginPath();
          ctx.arc(drop.x + 6, drop.y - 6 + bob, 3, 0, Math.PI * 2);
          ctx.fill();
        } else if (drop.kind === "heart_container") {
          ctx.save();
          ctx.shadowColor = "#ff4d6d";
          ctx.shadowBlur = 18;
          ctx.fillStyle = "#ff385c";
          ctx.strokeStyle = "#f4d57a";
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.arc(drop.x - 6, drop.y - 4 + bob, 7, 0, Math.PI * 2);
          ctx.arc(drop.x + 6, drop.y - 4 + bob, 7, 0, Math.PI * 2);
          ctx.lineTo(drop.x, drop.y + 12 + bob);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        }
      }
    },

    drawLink(ctx, game) {
      const link = game.link;
      const t = game.time;

      // Stylized Dash Afterimage Ghosts
      for (const ghost of link.dashGhosts) {
        ctx.save();
        ctx.globalAlpha = ghost.alpha * 0.42;
        ctx.translate(ghost.x, ghost.y);
        ctx.fillStyle = "#4ff2c4";
        ctx.beginPath();
        ctx.arc(0, 2, 11, 0, Math.PI * 2);
        ctx.arc(0, -6, 7.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      ctx.save();
      if (link.invulnTimer > 0 && Math.floor(link.invulnTimer * 18) % 2 === 0) {
        ctx.globalAlpha = 0.48;
      }

      // Shadow (shrinks slightly when Link flies high!)
      const shadowScale = Math.max(0.55, 1 - link.flyZ / 36);
      ctx.fillStyle = "rgba(0, 0, 0, 0.48)";
      ctx.beginPath();
      ctx.ellipse(link.x, link.y + 13, 13 * shadowScale, 6 * shadowScale, 0, 0, Math.PI * 2);
      ctx.fill();

      const bob = link.flying
        ? Math.sin(t * 7) * 2
        : link.isMoving && link.dashTimer <= 0
        ? Math.abs(Math.sin(link.walkPhase)) * 2.5
        : Math.sin(t * 2.5) * 0.8;
      const lean = link.isMoving ? Math.sin(link.walkPhase) * 0.06 : 0;

      ctx.translate(link.x, link.y - bob - link.flyZ);

      // Radiant Divine Wings when flying / gliding
      if (link.flying || link.flyZ > 1.5) {
        const wingFlap = Math.sin(t * 14) * 5;
        ctx.save();
        ctx.shadowColor = "#4ff2c4";
        ctx.shadowBlur = 12;
        ctx.fillStyle = "rgba(235, 255, 250, 0.9)";
        ctx.strokeStyle = "#f4d57a";
        ctx.lineWidth = 1.8;
        // Left Wing
        ctx.beginPath();
        ctx.moveTo(-6, 0);
        ctx.quadraticCurveTo(-24, -14 + wingFlap, -34, -2 + wingFlap);
        ctx.quadraticCurveTo(-22, 8 + wingFlap * 0.5, -8, 6);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // Right Wing
        ctx.beginPath();
        ctx.moveTo(6, 0);
        ctx.quadraticCurveTo(24, -14 + wingFlap, 34, -2 + wingFlap);
        ctx.quadraticCurveTo(22, 8 + wingFlap * 0.5, 8, 6);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
      if (link.wakingTimer > 0) {
        const wakePct = link.wakingTimer / 1.4;
        ctx.rotate(wakePct * (Math.PI * 0.44));
        ctx.strokeStyle = `rgba(79, 242, 196, ${wakePct * 0.7})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, 26 * (1 - wakePct * 0.3), 0, Math.PI * 2);
        ctx.stroke();
      } else {
        ctx.rotate(lean);
      }

      // Spin charge ring
      if (link.spinCharge > 0.2) {
        const pct = Math.min(1, link.spinCharge / 0.55);
        ctx.strokeStyle = pct >= 1 ? "#f7de79" : "#4ff2c4";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 0, 20 + pct * 9, 0, Math.PI * 2 * pct);
        ctx.stroke();
      }

      // Flowing Champion's Scarf/Cloak tail behind facing vector
      const capeAngle = link.facingAngle + Math.PI;
      const wave = Math.sin(t * 10 + (link.isMoving ? link.walkPhase : 0)) * 3;
      ctx.fillStyle = "#14537c";
      ctx.beginPath();
      ctx.moveTo(Math.cos(capeAngle - 0.5) * 8, Math.sin(capeAngle - 0.5) * 8 + 2);
      ctx.lineTo(Math.cos(capeAngle) * (15 + wave * 0.4), Math.sin(capeAngle) * (15 + wave * 0.4) + 4);
      ctx.lineTo(Math.cos(capeAngle + 0.5) * 8, Math.sin(capeAngle + 0.5) * 8 + 2);
      ctx.closePath();
      ctx.fill();

      // Champion's Tunic body
      ctx.fillStyle = "#1e7cb5";
      ctx.beginPath();
      ctx.arc(0, 2, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#e4c36d";
      ctx.lineWidth = 1.6;
      ctx.stroke();

      // Cross-belt strap & Zonai Arm Seal glow once saved by the Ghostly Hand
      ctx.strokeStyle = "#6c4829";
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(-7, -4);
      ctx.lineTo(7, 8);
      ctx.stroke();

      if (game.flags.skyAwakened) {
        ctx.fillStyle = "#4ff2c4";
        ctx.strokeStyle = "#f4d57a";
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(9, 3, 4.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      // Head & Golden Hair
      ctx.fillStyle = "#f2cfb1";
      ctx.beginPath();
      ctx.arc(0, -6, 8.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#e5ba4e";
      ctx.beginPath();
      ctx.arc(0, -9, 9.2, Math.PI, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-8, -10);
      ctx.lineTo(-11, -2);
      ctx.lineTo(-4, -5);
      ctx.moveTo(8, -10);
      ctx.lineTo(11, -2);
      ctx.lineTo(4, -5);
      ctx.fill();

      // Master Sword Swing / Idle
      const aimAngle = link.facingAngle;
      const fullHeartGlow = link.hp >= link.maxHp;
      if (link.attackTimer > 0) {
        const prog = 1 - link.attackTimer / link.attackDuration;
        if (link.isSpinAttack) {
          const spinAng = prog * Math.PI * 2.5;
          ctx.save();
          // Multi-layered Spin Slash Trail
          ctx.strokeStyle = game.activeVows.has("riju")
            ? "rgba(248, 224, 90, 0.55)"
            : "rgba(79, 242, 196, 0.45)";
          ctx.lineWidth = 12;
          ctx.beginPath();
          ctx.arc(0, 0, 44, spinAng - 2.6, spinAng);
          ctx.stroke();
          ctx.strokeStyle = "#e8ffff";
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.arc(0, 0, 45, spinAng - 1.9, spinAng);
          ctx.stroke();
          ctx.rotate(spinAng);
          this.drawMasterSwordBlade(ctx, 12, 0, true, link.swordBroken);
          ctx.restore();
        } else {
          const dir = link.comboStep % 2 === 0 ? 1 : -1;
          const startA = aimAngle - dir * 1.15;
          const swingAng = aimAngle + dir * (-1.15 + prog * 2.3);
          ctx.save();
          ctx.strokeStyle = "rgba(79, 242, 196, 0.35)";
          ctx.lineWidth = 11;
          ctx.beginPath();
          ctx.arc(0, 0, 38, Math.min(startA, swingAng), Math.max(startA, swingAng));
          ctx.stroke();
          ctx.strokeStyle = "#dffcff";
          ctx.lineWidth = 3.5;
          ctx.beginPath();
          ctx.arc(0, 0, 40, Math.min(startA, swingAng), Math.max(startA, swingAng));
          ctx.stroke();
          ctx.rotate(swingAng);
          this.drawMasterSwordBlade(ctx, 10, 0, fullHeartGlow && !link.swordBroken, link.swordBroken);
          ctx.restore();
        }
      } else {
        // Weapon held ready at side: Bow & Nocked Arrow or Master Sword (hidden briefly during cavern_break/scatter!)
        if (game.cinematicScene !== "cavern_break" && game.cinematicScene !== "cavern_scatter") {
          if (link.weaponMode === "bow" || link.bowDrawing) {
            ctx.save();
            ctx.rotate(aimAngle);
            const pull = link.bowDrawing ? (link.bowCharge || 0) * 7.5 : 0;
            // Curved Bow Limbs
            ctx.strokeStyle = "#d9b458";
            ctx.lineWidth = 3.2;
            ctx.beginPath();
            ctx.arc(4, 0, 16, -Math.PI * 0.44, Math.PI * 0.44);
            ctx.stroke();
            ctx.strokeStyle = "#3e2723";
            ctx.lineWidth = 1.6;
            ctx.beginPath();
            ctx.arc(4, 0, 14.5, -Math.PI * 0.4, Math.PI * 0.4);
            ctx.stroke();
            // Bowstring pulled back when drawing
            ctx.strokeStyle = link.bowCharge >= 0.85 ? "#6cfce2" : "#e2f5ff";
            ctx.lineWidth = 1.2;
            ctx.beginPath();
            ctx.moveTo(6.5, -15);
            ctx.lineTo(6.5 - pull, 0);
            ctx.lineTo(6.5, 15);
            ctx.stroke();
            if (link.bowDrawing) {
              ctx.strokeStyle = link.bowCharge >= 0.85 ? "#5ff7d5" : "#d9c298";
              ctx.lineWidth = 2.1;
              ctx.beginPath();
              ctx.moveTo(6.5 - pull, 0);
              ctx.lineTo(24 - pull * 0.35, 0);
              ctx.stroke();
              ctx.fillStyle = link.bowCharge >= 0.85 ? "#8cfff0" : "#e5ecf5";
              ctx.beginPath();
              ctx.moveTo(28 - pull * 0.35, 0);
              ctx.lineTo(22 - pull * 0.35, -3);
              ctx.lineTo(22 - pull * 0.35, 3);
              ctx.closePath();
              ctx.fill();
            }
            ctx.restore();
          } else {
            ctx.save();
            ctx.rotate(aimAngle + 0.55);
            this.drawMasterSwordBlade(ctx, 9, 4, fullHeartGlow && !link.swordBroken, link.swordBroken);
            ctx.restore();
          }
        }
      }

      // Hylian Shield when guarding
      if (link.shielding) {
        ctx.save();
        ctx.rotate(aimAngle);
        const parryReady = link.parryWindow > 0;
        if (parryReady) {
          ctx.shadowColor = "#4ff2c4";
          ctx.shadowBlur = 12;
        }
        ctx.fillStyle = "#1e4fa3";
        ctx.strokeStyle = parryReady ? "#4ff2c4" : "#dfe7f5";
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(14, -10);
        ctx.lineTo(20, -6);
        ctx.lineTo(20, 6);
        ctx.lineTo(14, 10);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // Crimson crest accent
        ctx.fillStyle = "#e23e57";
        ctx.fillRect(15.5, -3, 3, 6);
        ctx.restore();
      }

      ctx.restore();
    },

    drawMasterSwordBlade(ctx, ox, oy, radiant = false, broken = false) {
      ctx.save();
      if (radiant) {
        ctx.shadowColor = "#4ff2c4";
        ctx.shadowBlur = 10;
      }
      // Hilt & Gold Wing Guard
      ctx.fillStyle = "#5c4194";
      ctx.fillRect(ox - 5, oy - 2, 7, 4);
      ctx.fillStyle = "#e4c36d";
      ctx.beginPath();
      ctx.moveTo(ox + 1, oy - 7);
      ctx.lineTo(ox + 5, oy - 3);
      ctx.lineTo(ox + 5, oy + 3);
      ctx.lineTo(ox + 1, oy + 7);
      ctx.closePath();
      ctx.fill();

      if (broken) {
        // Jagged shattered stump + Rauru spirit-light edge
        ctx.fillStyle = "#8ca9bd";
        ctx.beginPath();
        ctx.moveTo(ox + 4, oy - 2.6);
        ctx.lineTo(ox + 13, oy - 2.2);
        ctx.lineTo(ox + 10, oy);
        ctx.lineTo(ox + 14, oy + 2.2);
        ctx.lineTo(ox + 4, oy + 2.6);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = "rgba(79, 242, 196, 0.65)";
        ctx.beginPath();
        ctx.moveTo(ox + 11, oy - 2);
        ctx.lineTo(ox + 23, oy);
        ctx.lineTo(ox + 11, oy + 2);
        ctx.closePath();
        ctx.fill();
      } else {
        // Full Blade
        ctx.fillStyle = radiant ? "#eaffff" : "#d7f0ff";
        ctx.beginPath();
        ctx.moveTo(ox + 4, oy - 2.6);
        ctx.lineTo(ox + 28, oy - 1.8);
        ctx.lineTo(ox + 34, oy);
        ctx.lineTo(ox + 28, oy + 1.8);
        ctx.lineTo(ox + 4, oy + 2.6);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = radiant ? "#4ff2c4" : "#80d4f0";
        ctx.lineWidth = 0.9;
        ctx.stroke();
      }
      ctx.restore();
    },

    drawSage(ctx, sage, time) {
      const bob = Math.sin(time * 2.5 + sage.x * 0.05) * 1.8;
      ctx.save();
      ctx.translate(sage.x, sage.y);

      // Ground shadow
      ctx.fillStyle = "rgba(0,0,0,0.42)";
      ctx.beginPath();
      ctx.ellipse(0, 13, 13, 6, 0, 0, Math.PI * 2);
      ctx.fill();

      // Sage aura ring
      ctx.strokeStyle = sage.color;
      ctx.globalAlpha = 0.38;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(0, 2, 17, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;

      if (sage.id === "mineru") {
        // Rotating Zonai halo ring behind shoulders
        ctx.save();
        ctx.translate(0, -4 + bob);
        ctx.rotate(time * 0.9);
        ctx.strokeStyle = "rgba(79, 242, 196, 0.55)";
        ctx.lineWidth = 2;
        ctx.setLineDash([7, 5]);
        ctx.beginPath();
        ctx.arc(0, 0, 17, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();

        ctx.fillStyle = "#29403e";
        ctx.fillRect(-12, -16 + bob, 24, 28);
        ctx.strokeStyle = "#4ff2c4";
        ctx.lineWidth = 2;
        ctx.strokeRect(-12, -16 + bob, 24, 28);
        ctx.fillStyle = "#85fff0";
        ctx.fillRect(-5, -10 + bob, 10, 4);
      } else if (sage.id === "yunobo") {
        // Goron boulder back-shell & spikes
        ctx.fillStyle = "#8d582e";
        ctx.beginPath();
        ctx.arc(0, 2 + bob, 16, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#d99252";
        ctx.beginPath();
        ctx.arc(0, -1 + bob, 13.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#ff5c38";
        ctx.fillRect(-10, -13 + bob, 20, 4);
      } else if (sage.id === "tulin") {
        // Rito feathered wings fluttering gently
        const wing = Math.sin(time * 7) * 2.5;
        ctx.fillStyle = "#dcebeb";
        ctx.beginPath();
        ctx.moveTo(-8, 0 + bob);
        ctx.lineTo(-19, 6 + wing + bob);
        ctx.lineTo(-10, 11 + bob);
        ctx.moveTo(8, 0 + bob);
        ctx.lineTo(19, 6 + wing + bob);
        ctx.lineTo(10, 11 + bob);
        ctx.fill();
        ctx.fillStyle = "#48c9a8";
        ctx.beginPath();
        ctx.arc(0, 3 + bob, 10.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#f2f8f7";
        ctx.beginPath();
        ctx.arc(0, -7 + bob, 7.8, 0, Math.PI * 2);
        ctx.fill();
        // Great Eagle Bow accent
        ctx.strokeStyle = "#e4c36d";
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(10, 1 + bob, 9, -1.2, 1.2);
        ctx.stroke();
      } else if (sage.id === "sidon") {
        // Zora cloak + tall crimson head-fin + trident
        ctx.fillStyle = "#d94356";
        ctx.beginPath();
        ctx.arc(0, 3 + bob, 11.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#e85164";
        ctx.beginPath();
        ctx.arc(0, -7 + bob, 8, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(-4, -12 + bob);
        ctx.lineTo(0, -22 + bob);
        ctx.lineTo(4, -12 + bob);
        ctx.fill();
        // Lightscale Trident
        ctx.strokeStyle = "#bfe6ff";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(12, 12 + bob);
        ctx.lineTo(12, -16 + bob);
        ctx.stroke();
      } else if (sage.id === "riju") {
        // Gerudo silk + twin scimitars + crown gem
        ctx.fillStyle = "#5a327d";
        ctx.beginPath();
        ctx.arc(0, 3 + bob, 11, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#e2b28b";
        ctx.beginPath();
        ctx.arc(0, -7 + bob, 8, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#f8e05a";
        ctx.fillRect(-3, -15 + bob, 6, 3);
        // Twin scimitars
        ctx.strokeStyle = "#f8e05a";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(-11, 2 + bob, 7, 0.5, 2.7);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(11, 2 + bob, 7, 0.4, 2.6);
        ctx.stroke();
      } else {
        // Princess Zelda with golden Sacred Light mote
        ctx.fillStyle = "#efe5c6";
        ctx.beginPath();
        ctx.arc(0, 3 + bob, 11, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "#e4c36d";
        ctx.lineWidth = 1.6;
        ctx.stroke();
        ctx.fillStyle = "#f2cfb1";
        ctx.beginPath();
        ctx.arc(0, -7 + bob, 8, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#f4d57a";
        ctx.beginPath();
        ctx.arc(0, -10 + bob, 8.6, Math.PI, Math.PI * 2);
        ctx.fill();
        // Orbiting Light mote
        ctx.fillStyle = "#fff5b8";
        ctx.beginPath();
        ctx.arc(Math.cos(time * 3) * 14, -4 + Math.sin(time * 3) * 5, 3, 0, Math.PI * 2);
        ctx.fill();
      }

      // Crisp Nameplate
      ctx.font = "600 11px Segoe UI, sans-serif";
      ctx.textAlign = "center";
      ctx.fillStyle = "rgba(6,10,16,0.72)";
      ctx.fillRect(-38, -36, 76, 15);
      ctx.fillStyle = sage.color;
      ctx.fillText(sage.name.replace("Princess ", ""), 0, -25);
      ctx.restore();
    },

    drawSummon(ctx, sum, time) {
      const pulse = Math.sin(time * 6 + sum.x) * 0.5 + 0.5;
      ctx.save();
      ctx.translate(sum.x, sum.y);
      ctx.fillStyle = "rgba(0,0,0,0.38)";
      ctx.beginPath();
      ctx.ellipse(0, 11, 11, 5, 0, 0, Math.PI * 2);
      ctx.fill();

      if (sum.kind === "construct") {
        const hover = Math.sin(time * 4 + sum.x) * 2;
        ctx.fillStyle = "rgba(79, 242, 196, 0.22)";
        ctx.beginPath();
        ctx.arc(0, hover, 17, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#26625b";
        ctx.strokeStyle = "#4ff2c4";
        ctx.lineWidth = 2;
        ctx.fillRect(-10, -12 + hover, 20, 22);
        ctx.strokeRect(-10, -12 + hover, 20, 22);
        ctx.fillStyle = "#a3fff0";
        ctx.fillRect(-4, -7 + hover, 8, 4);
        // Energy blade arm
        ctx.save();
        ctx.translate(0, hover);
        ctx.rotate((sum.facingAngle || 0) + (sum.swingTimer > 0 ? 0.9 : 0.2));
        ctx.fillStyle = "#88fff2";
        ctx.fillRect(10, -2, 14, 4);
        ctx.restore();
      } else if (sum.kind === "wolf") {
        const stride = Math.sin(time * 14) * 2;
        ctx.save();
        ctx.rotate((sum.facingAngle || 0) * 0.15);
        ctx.fillStyle = "rgba(125, 212, 255, 0.88)";
        ctx.beginPath();
        ctx.ellipse(0, stride * 0.4, 14, 8.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(-6, -6);
        ctx.lineTo(-9, -16);
        ctx.lineTo(-1, -7);
        ctx.moveTo(6, -6);
        ctx.lineTo(9, -16);
        ctx.lineTo(1, -7);
        ctx.fill();
        ctx.fillStyle = "#d9f7ff";
        ctx.fillRect(-4, -3, 3, 2);
        ctx.fillRect(2, -3, 3, 2);
        ctx.restore();
      } else if (sum.kind === "bomb") {
        const urgent = sum.life < 0.7 ? (Math.sin(time * 32) > 0 ? "#ff5c4d" : "#ffb44d") : "#ffb44d";
        const swell = sum.life < 0.7 ? 1 + Math.sin(time * 28) * 0.12 : 1;
        ctx.save();
        ctx.scale(swell, swell);
        ctx.fillStyle = "#26303f";
        ctx.beginPath();
        ctx.arc(0, 0, 11.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = urgent;
        ctx.lineWidth = 2.6;
        ctx.stroke();
        ctx.fillStyle = urgent;
        ctx.beginPath();
        ctx.arc(0, -11, 3.8 + pulse * 2.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else if (sum.kind === "beacon") {
        ctx.strokeStyle = `rgba(246, 223, 135, ${0.35 + pulse * 0.35})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, 68, 0, Math.PI * 2);
        ctx.stroke();
        const floatY = Math.sin(time * 4) * 3;
        ctx.fillStyle = "#ffe68f";
        ctx.beginPath();
        ctx.moveTo(0, -17 + floatY);
        ctx.lineTo(10, floatY);
        ctx.lineTo(0, 15 + floatY);
        ctx.lineTo(-10, floatY);
        ctx.closePath();
        ctx.fill();
      }

      // Duration bar
      const pct = Math.max(0, sum.life / sum.maxLife);
      ctx.fillStyle = "rgba(0,0,0,0.65)";
      ctx.fillRect(-13, 15, 26, 3);
      ctx.fillStyle = sum.kind === "bomb" ? "#ffb44d" : "#4ff2c4";
      ctx.fillRect(-13, 15, 26 * pct, 3);
      ctx.restore();
    },

    drawEnemy(ctx, e, time) {
      ctx.save();
      ctx.translate(e.x, e.y);
      ctx.fillStyle = "rgba(0,0,0,0.44)";
      ctx.beginPath();
      ctx.ellipse(0, 12, 12, 5, 0, 0, Math.PI * 2);
      ctx.fill();

      const flash = e.hitFlash > 0;
      if (e.kind === "keese") {
        const flap = Math.sin(time * 20 + e.x) * 7;
        const bob = Math.cos(time * 8 + e.y) * 2;
        ctx.translate(0, bob);
        ctx.fillStyle = flash ? "#ffffff" : "#491d38";
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(-16, -7 + flap);
        ctx.lineTo(-8, 6);
        ctx.moveTo(0, 0);
        ctx.lineTo(16, -7 + flap);
        ctx.lineTo(8, 6);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(0, 0, 7.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#ff3b5c";
        ctx.fillRect(-3, -2, 2.5, 2.5);
        ctx.fillRect(1, -2, 2.5, 2.5);
      } else if (e.kind === "chuchu") {
        const squish = Math.sin(time * 7 + e.y) * 2.4;
        ctx.fillStyle = flash ? "#ffffff" : "rgba(188, 24, 62, 0.88)";
        ctx.beginPath();
        ctx.ellipse(0, 2 - squish * 0.3, 12.5 + squish, 11 - squish * 0.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "#ff5b7e";
        ctx.lineWidth = 1.4;
        ctx.stroke();
        ctx.fillStyle = "#ffadc0";
        ctx.fillRect(-4, -3, 3, 3);
        ctx.fillRect(2, -3, 3, 3);
      } else if (e.kind === "evermean") {
        const sway = Math.sin(time * (e.disguised ? 2 : 12) + e.x) * (e.disguised ? 1.8 : 4);
        // Trunk & Gnarled Tree Canopy (indistinguishable at a glance until it wakes up!)
        ctx.fillStyle = flash ? "#ffffff" : e.disguised ? "#5b3b23" : "#44221d";
        ctx.fillRect(-5, -6, 10, 18);
        ctx.fillStyle = flash ? "#ffffff" : e.disguised ? "#1b562b" : "#3a4d22";
        ctx.beginPath();
        ctx.arc(sway, -11, 17, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = flash ? "#ffffff" : e.disguised ? "#2b7a3f" : "#52632b";
        ctx.beginPath();
        ctx.arc(-4 + sway, -15, 11, 0, Math.PI * 2);
        ctx.fill();
        if (!e.disguised) {
          // Glowing crimson Evermean eyes & jagged bark mouth!
          ctx.fillStyle = "#ff2e5c";
          ctx.fillRect(-5, -12, 3.5, 3);
          ctx.fillRect(2, -12, 3.5, 3);
          ctx.fillStyle = "#1a080d";
          ctx.fillRect(-4, -5, 8, 4);
        }
      } else if (e.kind === "lizalfos") {
        ctx.fillStyle = flash ? "#ffffff" : "#2e8b57";
        ctx.beginPath();
        ctx.ellipse(0, 0, 14, 9, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#ffe15c";
        ctx.fillRect(-4, -4, 3, 3);
        ctx.fillRect(2, -4, 3, 3);
      } else if (e.kind === "gibdo") {
        ctx.fillStyle = flash ? "#ffffff" : "#b8a67a";
        ctx.beginPath();
        ctx.arc(0, 1, 13, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#4a3f2d";
        ctx.fillRect(-10, -2, 20, 3);
        ctx.fillStyle = "#ff4567";
        ctx.fillRect(-4, -7, 3, 3);
        ctx.fillRect(2, -7, 3, 3);
      } else if (e.kind === "shard_boss") {
        const hover = Math.sin(time * 4) * 3;
        ctx.fillStyle = e.bossColor || "#ff5c7c";
        ctx.globalAlpha = 0.25;
        ctx.beginPath();
        ctx.arc(0, hover, 28, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
        ctx.fillStyle = flash ? "#ffffff" : "#2d1d28";
        ctx.strokeStyle = e.bossColor || "#ff5c7c";
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(0, hover, 19, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#ff2e5c";
        ctx.fillRect(-6, -5 + hover, 4, 4);
        ctx.fillRect(2, -5 + hover, 4, 4);
      } else if (e.kind === "captain_construct") {
        const hover = Math.sin(time * 4 + e.x) * 2.5;
        ctx.fillStyle = "rgba(244, 213, 122, 0.2)";
        ctx.beginPath();
        ctx.arc(0, hover, 22, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = flash ? "#ffffff" : "#4f6d5a";
        ctx.strokeStyle = "#f4d57a";
        ctx.lineWidth = 2.2;
        ctx.fillRect(-14, -14 + hover, 28, 28);
        ctx.strokeRect(-14, -14 + hover, 28, 28);
        // Double gold horn crest + glowing cyan visor
        ctx.fillStyle = "#f4d57a";
        ctx.beginPath();
        ctx.moveTo(-10, -14 + hover);
        ctx.lineTo(-6, -24 + hover);
        ctx.lineTo(-2, -14 + hover);
        ctx.moveTo(2, -14 + hover);
        ctx.lineTo(6, -24 + hover);
        ctx.lineTo(10, -14 + hover);
        ctx.fill();
        ctx.fillStyle = "#57ffe0";
        ctx.fillRect(-7, -6 + hover, 14, 5);
      } else if (e.kind === "moblin") {
        const bob = Math.sin(time * 7 + e.x) * 1.8;
        ctx.fillStyle = flash ? "#ffffff" : "#9b5038";
        ctx.beginPath(); ctx.ellipse(0, 2 + bob, 14, 15, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#ffaa38"; ctx.fillRect(-5, -9 + bob, 3, 3); ctx.fillRect(2, -9 + bob, 3, 3);
      } else if (e.kind === "horriblin") {
        ctx.fillStyle = flash ? "#ffffff" : "#5e5068";
        ctx.beginPath(); ctx.arc(0, 0, 13, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#c49d72"; ctx.fillRect(-2, -14, 4, 8);
        ctx.fillStyle = "#ffe058"; ctx.fillRect(-4, -4, 3, 2); ctx.fillRect(1, -4, 3, 2);
      } else if (e.kind === "aerocuda") {
        const flap = Math.sin(time * 12 + e.x) * 7;
        ctx.fillStyle = flash ? "#ffffff" : "#485478";
        ctx.beginPath();
        ctx.moveTo(0, 0); ctx.lineTo(-22, -8 + flap); ctx.lineTo(-10, 6);
        ctx.moveTo(0, 0); ctx.lineTo(22, -8 + flap); ctx.lineTo(10, 6);
        ctx.fill();
        ctx.fillStyle = "#6b7ea8"; ctx.beginPath(); ctx.arc(0, 0, 7, 0, Math.PI * 2); ctx.fill();
      } else if (e.kind === "like_like") {
        ctx.fillStyle = flash ? "#ffffff" : "#8a5c4b";
        ctx.beginPath(); ctx.arc(0, 0, 15, 0, Math.PI * 2); ctx.fill();
        if ((e.vulnerableTimer || 0) > 0) {
          ctx.fillStyle = "#ffaa22";
          ctx.beginPath(); ctx.arc(0, -2, 7, 0, Math.PI * 2); ctx.fill();
        }
      } else if (e.kind === "gloom_spawn") {
        ctx.fillStyle = "rgba(180, 10, 48, 0.45)";
        ctx.beginPath(); ctx.arc(0, 2, 22, 0, Math.PI * 2); ctx.fill();
        for (let h = 0; h < 5; h++) {
          const ha = -1.2 + h * 0.6 + Math.sin(time * 6 + h) * 0.15;
          ctx.strokeStyle = "#3a0616"; ctx.lineWidth = 4;
          ctx.beginPath(); ctx.moveTo(0, 4); ctx.lineTo(Math.sin(ha) * 16, -12 - Math.cos(ha) * 6); ctx.stroke();
          ctx.fillStyle = "#ffe058"; ctx.beginPath(); ctx.arc(Math.sin(ha) * 16, -12 - Math.cos(ha) * 6, 3, 0, Math.PI * 2); ctx.fill();
        }
      } else if (e.kind === "lynel") {
        ctx.fillStyle = flash ? "#ffffff" : "#2d282e";
        ctx.beginPath(); ctx.ellipse(0, 4, 18, 12, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#e8e4ec";
        ctx.beginPath(); ctx.arc(0, -8, 11, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#ff4020"; ctx.fillRect(-5, -10, 3, 3); ctx.fillRect(2, -10, 3, 3);
      } else if (e.kind === "soldier_construct") {
        const hover = Math.sin(time * 5 + e.x) * 2;
        ctx.fillStyle = flash ? "#ffffff" : "#446257";
        ctx.strokeStyle = "#4ff2c4";
        ctx.lineWidth = 1.6;
        ctx.fillRect(-10, -10 + hover, 20, 20);
        ctx.strokeRect(-10, -10 + hover, 20, 20);
        // Construct horn & glowing emerald eye
        ctx.fillStyle = "#d9c273";
        ctx.beginPath();
        ctx.moveTo(-4, -10 + hover);
        ctx.lineTo(0, -19 + hover);
        ctx.lineTo(4, -10 + hover);
        ctx.fill();
        ctx.fillStyle = "#57ffe0";
        ctx.beginPath();
        ctx.arc(0, -3 + hover, 3.5, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // Horned Gloom Bokoblin
        const bob = Math.sin(time * 8 + e.x) * 1.4;
        ctx.fillStyle = flash ? "#ffffff" : "#6e152a";
        ctx.beginPath();
        ctx.arc(0, 2 + bob, 12, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = flash ? "#ffffff" : "#98233d";
        ctx.beginPath();
        ctx.arc(0, -7 + bob, 8.5, 0, Math.PI * 2);
        ctx.fill();
        // Horn
        ctx.fillStyle = "#2b0d17";
        ctx.beginPath();
        ctx.moveTo(-2, -14 + bob);
        ctx.lineTo(0, -22 + bob);
        ctx.lineTo(3, -14 + bob);
        ctx.fill();
        ctx.fillStyle = "#ff4064";
        ctx.fillRect(-4, -8 + bob, 3, 2);
        ctx.fillRect(1, -8 + bob, 3, 2);
      }

      if (e.hp < e.maxHp) {
        ctx.fillStyle = "rgba(0,0,0,0.75)";
        ctx.fillRect(-14, -24, 28, 4);
        ctx.fillStyle = "#ff4567";
        ctx.fillRect(-14, -24, 28 * (e.hp / e.maxHp), 4);
      }
      ctx.restore();
    },

    drawGanondorf(ctx, g, time) {
      // Dash phantom ghosts
      if (g.dashGhosts) {
        for (const ghost of g.dashGhosts) {
          ctx.save();
          ctx.globalAlpha = ghost.alpha * 0.45;
          ctx.fillStyle = "#c9143f";
          ctx.beginPath();
          ctx.arc(ghost.x, ghost.y, 19, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }

      ctx.save();
      ctx.translate(g.x, g.y);

      // Swirling Demon King Gloom aura
      const pulse = Math.sin(time * 5.2) * 0.5 + 0.5;
      ctx.fillStyle = `rgba(170, 10, 48, ${0.24 + pulse * 0.16})`;
      ctx.beginPath();
      ctx.arc(0, 0, 34 + pulse * 7, 0, Math.PI * 2);
      ctx.fill();

      // Dash telegraph lane
      if (g.state === "telegraph_dash") {
        ctx.save();
        ctx.strokeStyle = `rgba(255, 59, 92, ${0.55 + pulse * 0.35})`;
        ctx.lineWidth = 6;
        ctx.setLineDash([10, 6]);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(g.dashAngle) * 230, Math.sin(g.dashAngle) * 230);
        ctx.stroke();
        ctx.restore();
      }

      // Casting magic ring
      if (g.state === "cast_orbs") {
        ctx.save();
        ctx.rotate(time * 4);
        ctx.strokeStyle = "#ff4f75";
        ctx.lineWidth = 2;
        ctx.setLineDash([8, 6]);
        ctx.beginPath();
        ctx.arc(0, 0, 30, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Ground shadow
      ctx.fillStyle = "rgba(0,0,0,0.58)";
      ctx.beginPath();
      ctx.ellipse(0, 19, 21, 8.5, 0, 0, Math.PI * 2);
      ctx.fill();

      const flash = g.hitFlash > 0;
      const hover = Math.sin(time * 3.5) * 1.6;
      const capeWave = Math.sin(time * 8) * 3;
      ctx.translate(0, hover);

      // Flowing Demon Cape
      ctx.fillStyle = flash ? "#ffffff" : "#220a14";
      ctx.beginPath();
      ctx.moveTo(-20 - capeWave * 0.3, 18);
      ctx.lineTo(-15, -13);
      ctx.lineTo(15, -13);
      ctx.lineTo(20 + capeWave * 0.3, 18);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = "#d93658";
      ctx.lineWidth = 2.2;
      ctx.stroke();

      // Armored Pauldrons
      ctx.fillStyle = flash ? "#ffffff" : "#3a1423";
      ctx.fillRect(-18, -13, 10, 7);
      ctx.fillRect(8, -13, 10, 7);

      // Flowing Crimson Mane & Head
      ctx.fillStyle = flash ? "#ffffff" : "#991a34";
      ctx.beginPath();
      ctx.arc(0, -14, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = flash ? "#ffffff" : "#4b5544";
      ctx.beginPath();
      ctx.arc(0, -11, 9.5, 0, Math.PI * 2);
      ctx.fill();

      // Glowing Eyes & Crown Jewel
      ctx.fillStyle = "#ff2b54";
      ctx.fillRect(-4.5, -13, 3.2, 2.5);
      ctx.fillRect(1.5, -13, 3.2, 2.5);
      ctx.fillStyle = "#f7d463";
      ctx.fillRect(-2, -20, 4, 4);

      // Curved Gloom Katana
      ctx.save();
      const bladeRot = g.state === "telegraph_dash" ? -1.1 : g.state === "dash" ? 0.25 : -0.45;
      ctx.rotate(g.facingAngle + bladeRot);
      ctx.fillStyle = "#16070d";
      ctx.strokeStyle = "#ff3b5c";
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(14, -3);
      ctx.lineTo(45, -6.5);
      ctx.lineTo(50, 0);
      ctx.lineTo(43, 4.5);
      ctx.lineTo(14, 3);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      // Stun stars when Pillar Crashed or Volley Stunned
      if (g.stunTimer > 0) {
        for (let s = 0; s < 3; s++) {
          const sa = time * 6 + s * ((Math.PI * 2) / 3);
          ctx.fillStyle = "#f7de79";
          ctx.beginPath();
          ctx.arc(Math.cos(sa) * 16, -28 + Math.sin(sa) * 5, 3, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      ctx.restore();
    },

    drawZonai2D(ctx, game) {
      const z = game.zonai;
      if (!z) return;
      const uh = z.ultrahand;
      for (const pt of z.parts) {
        const isHeld = uh && uh.active && uh.heldKind === "part" && uh.heldId === pt.id;
        ctx.save();
        ctx.translate(pt.x, pt.y - (pt.flyZ || 0) * 1.6);
        if (pt.recalledTimer > 0) {
          ctx.strokeStyle = "#ffe46b";
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.arc(0, 0, 17, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.fillStyle = isHeld ? "#40e87a" : "#2f5e56";
        ctx.strokeStyle = isHeld ? "#adff9e" : "#4ff2c4";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, 11, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        const def = z.getPartDef(pt.kind);
        ctx.font = "12px Segoe UI, sans-serif";
        ctx.textAlign = "center";
        ctx.fillStyle = "#ffffff";
        ctx.fillText(def ? def.icon : "⚙️", 0, 4);
        ctx.restore();
      }
      for (const v of z.vehicles) {
        const isHeld = uh && uh.active && uh.heldKind === "vehicle" && uh.heldId === v.id;
        ctx.save();
        ctx.translate(v.x, v.y - (v.flyZ || 0) * 1.6);
        ctx.rotate(v.angle || 0);
        ctx.fillStyle = v.active ? "#377266" : "#294842";
        ctx.strokeStyle = isHeld ? "#7aff8c" : v.active ? "#4ff2c4" : "#89b5aa";
        ctx.lineWidth = 2.5;
        this.roundRect(ctx, -20, -14, 40, 28, 7);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#ffe078";
        ctx.fillRect(6, -5, 10, 10);
        ctx.restore();
        if (v.recalledTimer > 0) {
          ctx.save();
          ctx.strokeStyle = "#ffe46b";
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.arc(v.x, v.y - (v.flyZ || 0) * 1.6, 26, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }
      }
      if (uh && uh.active && uh.heldId && game.link) {
        const heldObj = uh.heldKind === "vehicle" ? z.vehicles.find((v) => v.id === uh.heldId) : z.parts.find((pt) => pt.id === uh.heldId);
        if (heldObj) {
          ctx.save();
          ctx.strokeStyle = "#6bff8b";
          ctx.lineWidth = 3;
          ctx.setLineDash([6, 4]);
          ctx.beginPath();
          ctx.moveTo(game.link.x, game.link.y - (game.link.flyZ || 0) * 1.6);
          ctx.lineTo(heldObj.x, heldObj.y - (heldObj.flyZ || 0) * 1.6);
          ctx.stroke();
          if (uh.snapTarget) {
            ctx.strokeStyle = "#9effa2";
            ctx.beginPath();
            ctx.arc(heldObj.x, heldObj.y - (heldObj.flyZ || 0) * 1.6, 20, 0, Math.PI * 2);
            ctx.stroke();
          }
          ctx.restore();
        }
      }
    },

    drawProjectiles(ctx, game) {
      for (const proj of game.projectiles) {
        ctx.save();
        if (proj.kind === "sword_beam") {
          ctx.translate(proj.x, proj.y);
          ctx.rotate(proj.angle);
          ctx.fillStyle = "#c9fbff";
          ctx.shadowColor = "#4ff2c4";
          ctx.shadowBlur = 14;
          ctx.beginPath();
          ctx.arc(0, 0, 14, -1.05, 1.05);
          ctx.lineTo(-5, 0);
          ctx.closePath();
          ctx.fill();
        } else if (proj.kind === "gloom_orb") {
          ctx.shadowColor = proj.reflected ? "#4ff2c4" : "#ff2b54";
          ctx.shadowBlur = 16;
          ctx.fillStyle = proj.reflected ? "#4ff2c4" : "#22040d";
          ctx.strokeStyle = proj.reflected ? "#ffffff" : "#ff3b5c";
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(proj.x, proj.y, 12, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        } else if (proj.kind === "player_arrow") {
          ctx.translate(proj.x, proj.y);
          ctx.rotate(proj.angle || Math.atan2(proj.vy, proj.vx));
          if (proj.charged) {
            ctx.shadowColor = "#4ff2c4";
            ctx.shadowBlur = 12;
          }
          ctx.strokeStyle = "#d4a65a";
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.moveTo(-12, 0);
          ctx.lineTo(10, 0);
          ctx.stroke();
          ctx.fillStyle = proj.charged ? "#9effec" : "#e6f2fa";
          ctx.beginPath();
          ctx.moveTo(15, 0);
          ctx.lineTo(7, -3.8);
          ctx.lineTo(7, 3.8);
          ctx.closePath();
          ctx.fill();
        } else if (proj.kind === "construct_bolt") {
          ctx.shadowColor = proj.recalled ? "#ffe46b" : "#4ff2c4";
          ctx.shadowBlur = 8;
          ctx.fillStyle = proj.recalled ? "#ffe46b" : "#9dfff2";
          ctx.beginPath();
          ctx.arc(proj.x, proj.y, 5.2, 0, Math.PI * 2);
          ctx.fill();
        } else if (proj.kind === "player_flame") {
          ctx.shadowColor = "#ff7b24";
          ctx.shadowBlur = 12;
          ctx.fillStyle = "#ffae32";
          ctx.beginPath();
          ctx.arc(proj.x, proj.y, 7.5, 0, Math.PI * 2);
          ctx.fill();
        } else if (proj.kind === "player_shock") {
          ctx.shadowColor = "#58e8ff";
          ctx.shadowBlur = 14;
          ctx.fillStyle = "#b8f7ff";
          ctx.beginPath();
          ctx.arc(proj.x, proj.y, 7.0, 0, Math.PI * 2);
          ctx.fill();
        }
        if (proj.recalled) {
          ctx.strokeStyle = "#ffe46b";
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(proj.x, proj.y, 14, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();
      }
    },

    drawShockwaves(ctx, game) {
      if (!game.shockwaves) return;
      for (const sw of game.shockwaves) {
        const alpha = Math.max(0, sw.life / sw.maxLife);
        ctx.save();
        ctx.globalAlpha = alpha * 0.82;
        ctx.strokeStyle = sw.color;
        ctx.lineWidth = sw.lineWidth * alpha + 1;
        ctx.beginPath();
        ctx.arc(sw.x, sw.y, sw.radius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    },

    drawParticles(ctx, game) {
      for (const pt of game.particles) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    },

    drawAmbientMotes(ctx, game) {
      if (!game.ambientMotes) return;
      ctx.save();
      for (const m of game.ambientMotes) {
        const alpha = 0.25 + (Math.sin(game.time * 2 + m.phase) * 0.5 + 0.5) * 0.35;
        ctx.globalAlpha = alpha;
        ctx.fillStyle = m.gloom && !game.flags.ganondorfDefeated ? "#ff5b7e" : "#78fff0";
        ctx.beginPath();
        ctx.arc(m.x, m.y, m.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    },

    drawFloatingTexts(ctx, game) {
      ctx.save();
      ctx.textAlign = "center";
      ctx.font = "700 13px Segoe UI, sans-serif";
      for (const ft of game.floatingTexts) {
        ctx.globalAlpha = Math.max(0, ft.life / ft.maxLife);
        ctx.fillStyle = "#000000";
        ctx.fillText(ft.text, ft.x + 1, ft.y + 1);
        ctx.fillStyle = ft.color;
        ctx.fillText(ft.text, ft.x, ft.y);
      }
      ctx.restore();
    },

    drawWorldCinematicFX(ctx, game) {
      const scene = game.cinematicScene;
      if (!scene) return;
      const t = game.cinematicTimer || 0;
      const link = game.link;
      const g = game.ganondorf;

      if (scene === "cavern_break" && g) {
        // 3 shattered Master Sword fragments spinning outward
        const mx = (link.x + g.x) * 0.5;
        const my = (link.y + g.y) * 0.5;
        for (let i = 0; i < 3; i++) {
          const ang = t * 4 + i * ((Math.PI * 2) / 3);
          const dist = 26 + Math.sin(t * 5 + i) * 8;
          ctx.save();
          ctx.translate(mx + Math.cos(ang) * dist, my + Math.sin(ang) * dist);
          ctx.rotate(ang * 2);
          ctx.shadowColor = "#4ff2c4";
          ctx.shadowBlur = 14;
          ctx.fillStyle = "#dffaff";
          ctx.fillRect(-6, -2, 12, 4);
          ctx.restore();
        }
      } else if (scene === "cavern_scatter" && g) {
        // 3 shards rocketing across Hyrule + swirling crimson sky-warp portal
        const mx = (link.x + g.x) * 0.5;
        const my = (link.y + g.y) * 0.5;
        const dirs = [-2.3, -1.57, -0.8];
        dirs.forEach((d, idx) => {
          const dist = Math.min(480, 40 + t * 240);
          const sx = mx + Math.cos(d) * dist;
          const sy = my + Math.sin(d) * dist;
          ctx.save();
          ctx.strokeStyle = "#4ff2c4";
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(mx, my);
          ctx.lineTo(sx, sy);
          ctx.stroke();
          ctx.fillStyle = "#ffffff";
          ctx.beginPath();
          ctx.arc(sx, sy, 5 + (idx % 2), 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        });
        ctx.save();
        ctx.strokeStyle = "#ff3b5c";
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(link.x, link.y, 28 + Math.sin(t * 10) * 8, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      } else if (scene === "sky_memories" || scene === "sky_ready") {
        // Golden TotK Dragon's Tear Memory motes swirling into Link
        ctx.save();
        for (let i = 0; i < 7; i++) {
          const ang = game.time * 2.6 + i * ((Math.PI * 2) / 7);
          const rad = scene === "sky_memories" ? 56 - Math.min(34, t * 14) : 30;
          const mx = link.x + Math.cos(ang) * rad;
          const my = link.y - 8 + Math.sin(ang) * rad * 0.65;
          ctx.shadowColor = "#f4d57a";
          ctx.shadowBlur = 14;
          ctx.fillStyle = "#fff1ad";
          ctx.beginPath();
          ctx.arc(mx, my, 4.5, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
    },

    drawFullCinematicScene(ctx, game, w, h, scene) {
      const t = game.cinematicTimer || 0;
      const gt = game.time;
      ctx.save();

      if (scene === "prologue_gods" || scene === "prologue_gloom" || scene === "prologue_descent" || scene === "prologue_awake") {
        const bg = ctx.createRadialGradient(w * 0.5, h * 0.42, 24, w * 0.5, h * 0.5, w * 0.6);
        bg.addColorStop(0, scene === "prologue_gloom" || scene === "prologue_awake" ? "#3b0a1c" : "#1f3a52");
        bg.addColorStop(1, "#070b12");
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, w, h);
        const godCols = ["#ff6e3a", "#58b8ff", "#56f275", "#f4d57a"];
        godCols.forEach((c, idx) => {
          const a = gt * 0.8 + idx * (Math.PI * 0.5);
          ctx.fillStyle = c;
          ctx.beginPath();
          ctx.arc(w * 0.5 + Math.cos(a) * 110, h * 0.36 + Math.sin(a) * 42, 12, 0, Math.PI * 2);
          ctx.fill();
        });
      } else if (scene === "sky_freefall" || scene === "toss_wings" || scene === "wings_glide") {
        // High-altitude sky & rushing upward wind streaks
        const sky = ctx.createLinearGradient(0, 0, 0, h);
        sky.addColorStop(0, "#123466");
        sky.addColorStop(0.58, "#3e78a8");
        sky.addColorStop(1, "#1e0b1a");
        ctx.fillStyle = sky;
        ctx.fillRect(0, 0, w, h);

        // Rushing clouds & vertical fall speed lines
        ctx.strokeStyle = "rgba(255, 255, 255, 0.28)";
        ctx.lineWidth = 2;
        for (let i = 0; i < 24; i++) {
          const lx = ((i * 89) % w);
          const ly = h - ((gt * 520 + i * 110) % (h + 120));
          ctx.beginPath();
          ctx.moveTo(lx, ly);
          ctx.lineTo(lx, ly + 55);
          ctx.stroke();
        }

        // Swirling dark Gloom Chasm at the bottom center
        const chasmY = h * 0.87;
        const chasmGrad = ctx.createRadialGradient(w * 0.5, chasmY, 18, w * 0.5, chasmY, w * 0.36);
        chasmGrad.addColorStop(0, "#020004");
        chasmGrad.addColorStop(0.55, "rgba(130, 10, 42, 0.85)");
        chasmGrad.addColorStop(1, "rgba(0, 0, 0, 0)");
        ctx.fillStyle = chasmGrad;
        ctx.beginPath();
        ctx.ellipse(w * 0.5, chasmY, w * 0.36, h * 0.14, 0, 0, Math.PI * 2);
        ctx.fill();

        // Character positions during fall / wing toss / glide
        const sway = Math.sin(gt * 4) * 8;
        let lx = w * 0.44 + sway;
        let ly = h * 0.38 + Math.cos(gt * 3.5) * 6;
        let zx = w * 0.57 - sway;
        let zy = h * 0.43 + Math.sin(gt * 3.5) * 6;

        if (scene === "wings_glide") {
          const p = Math.min(1, t / 2.4);
          lx = w * 0.44 - p * w * 0.24;
          ly = h * 0.38 - p * h * 0.12;
          zx = w * 0.54;
          zy = h * 0.45 + p * h * 0.46;
        }

        // Zelda falling
        if (zy < h * 0.92) {
          ctx.save();
          ctx.translate(zx, zy);
          ctx.globalAlpha = scene === "wings_glide" ? Math.max(0, 1 - t / 2.2) : 1;
          ctx.fillStyle = "#efe5c6";
          ctx.beginPath();
          ctx.arc(0, 4, 15, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = "#f4d57a";
          ctx.beginPath();
          ctx.arc(0, -10, 11, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }

        // Flying Wings tossed from Zelda -> Link
        if (scene === "toss_wings") {
          const p = Math.min(1, t / 1.1);
          const wx = zx + (lx - zx) * p;
          const wy = zy + (ly - zy) * p - Math.sin(p * Math.PI) * 35;
          ctx.save();
          ctx.translate(wx, wy);
          ctx.shadowColor = "#4ff2c4";
          ctx.shadowBlur = 18;
          ctx.fillStyle = "#e8fffb";
          ctx.strokeStyle = "#f4d57a";
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(-22, -6);
          ctx.lineTo(0, 4);
          ctx.lineTo(22, -6);
          ctx.lineTo(14, 10);
          ctx.lineTo(-14, 10);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        }

        // Link (with Divine Wings unfolded in wings_glide!)
        ctx.save();
        ctx.translate(lx, ly);
        if (scene === "wings_glide") {
          const flap = Math.sin(gt * 14) * 7;
          ctx.shadowColor = "#4ff2c4";
          ctx.shadowBlur = 18;
          ctx.fillStyle = "#eafffa";
          ctx.strokeStyle = "#f4d57a";
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.moveTo(-8, 0);
          ctx.quadraticCurveTo(-40, -24 + flap, -56, -4 + flap);
          ctx.quadraticCurveTo(-34, 14, -10, 8);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(8, 0);
          ctx.quadraticCurveTo(40, -24 + flap, 56, -4 + flap);
          ctx.quadraticCurveTo(34, 14, 10, 8);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }
        ctx.fillStyle = "#1e7cb5";
        ctx.beginPath();
        ctx.arc(0, 4, 15, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#e5ba4e";
        ctx.beginPath();
        ctx.arc(0, -10, 11, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else {
        // landing_weak or ghostly_hand scene
        const bg = ctx.createLinearGradient(0, 0, 0, h);
        bg.addColorStop(0, "#0a0e16");
        bg.addColorStop(1, "#18202c");
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, w, h);

        // Ground ridge
        ctx.fillStyle = "#1d2633";
        ctx.fillRect(0, h * 0.56, w, h * 0.44);

        const dragProg = scene === "ghostly_hand" ? Math.min(1, Math.max(0, (t - 0.8) / 1.8)) : 0;
        const linkX = w * 0.42 + dragProg * (w * 0.72);
        const linkY = h * 0.54;

        // Weakened kneeling Link
        ctx.save();
        ctx.translate(linkX, linkY);
        ctx.rotate(0.45);
        ctx.fillStyle = "rgba(0,0,0,0.5)";
        ctx.beginPath();
        ctx.ellipse(0, 14, 18, 7, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#1e7cb5";
        ctx.beginPath();
        ctx.arc(0, 2, 14, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#e5ba4e";
        ctx.beginPath();
        ctx.arc(0, -9, 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        // Mysterious Ghostly Hand dragging Link off-screen!
        if (scene === "ghostly_hand") {
          const reachProg = Math.min(1, t / 0.8);
          const handX = w * 0.92 - (w * 0.92 - (w * 0.46)) * reachProg + dragProg * (w * 0.72);
          const handY = h * 0.53;

          ctx.save();
          ctx.shadowColor = "#4ff2c4";
          ctx.shadowBlur = 24;
          // Emerald spirit arm beam stretching from the dark right edge
          ctx.strokeStyle = "rgba(79, 242, 196, 0.78)";
          ctx.lineWidth = 14;
          ctx.lineCap = "round";
          ctx.beginPath();
          ctx.moveTo(w + 40, handY - 12);
          ctx.quadraticCurveTo((w + handX) * 0.5, handY - 24, handX, handY);
          ctx.stroke();

          // Gold Zonai bracelets + glowing ghostly palm & fingers
          ctx.fillStyle = "#a6fff0";
          ctx.beginPath();
          ctx.arc(handX, handY, 15, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = "#f4d57a";
          ctx.lineWidth = 3;
          ctx.stroke();
          ctx.restore();
        }
      }

      ctx.restore();
    },

    drawNpc(ctx, npc, time) {
      const bob = Math.sin(time * 2.4 + npc.x * 0.05) * 1.4;
      ctx.save();
      ctx.translate(npc.x, npc.y);
      ctx.fillStyle = "rgba(0,0,0,0.4)";
      ctx.beginPath();
      ctx.ellipse(0, 12, 12, 5.5, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = npc.color;
      ctx.beginPath();
      ctx.arc(0, 2 + bob, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#f2cfb1";
      ctx.beginPath();
      ctx.arc(0, -7 + bob, 8, 0, Math.PI * 2);
      ctx.fill();

      // Quest / Shop marker
      if (npc.questId || npc.shop) {
        ctx.fillStyle = npc.shop ? "#42e88b" : "#f4d57a";
        ctx.font = "700 13px Segoe UI, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(npc.shop ? "🛒" : "!", 0, -40 + bob);
      }

      ctx.font = "600 11px Segoe UI, sans-serif";
      ctx.textAlign = "center";
      ctx.fillStyle = "rgba(6,10,16,0.75)";
      ctx.fillRect(-40, -34, 80, 15);
      ctx.fillStyle = npc.color;
      ctx.fillText(npc.name, 0, -23);
      ctx.restore();
    },

    drawLightingAtmosphere(ctx, game) {
      if (game.map.region === "sky_islands" || game.map.region === "hyrule") {
        // Warm sunlit aura over Sky Islands & Hyrule Open World
        const sunGrad = ctx.createRadialGradient(
          game.camera.x - 160,
          game.camera.y - 180,
          40,
          game.camera.x,
          game.camera.y,
          760
        );
        sunGrad.addColorStop(0, "rgba(255, 245, 195, 0.1)");
        sunGrad.addColorStop(1, "rgba(255, 245, 195, 0)");
        ctx.fillStyle = sunGrad;
        ctx.fillRect(game.camera.x - 950, game.camera.y - 750, 1900, 1500);
        return;
      }

      // Additive torch & crystal radial light pools
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      const t = game.time;
      for (const p of game.map.props) {
        if (p.type === "brazier") {
          const isGloom = p.gloomTint && game.flags.ganondorfAwakened && !game.flags.ganondorfDefeated;
          const flick = Math.sin(t * 10 + p.x) * 8;
          const rad = 118 + flick;
          const grad = ctx.createRadialGradient(p.x, p.y, 4, p.x, p.y, rad);
          grad.addColorStop(0, isGloom ? "rgba(255, 50, 95, 0.2)" : "rgba(255, 178, 75, 0.18)");
          grad.addColorStop(1, "rgba(0,0,0,0)");
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(p.x, p.y, rad, 0, Math.PI * 2);
          ctx.fill();
        } else if (p.type === "crystal") {
          const rad = 105;
          const grad = ctx.createRadialGradient(p.x, p.y, 4, p.x, p.y, rad);
          grad.addColorStop(0, "rgba(79, 242, 196, 0.18)");
          grad.addColorStop(1, "rgba(0,0,0,0)");
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(p.x, p.y, rad, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();

      // Pitch-black Abyssal Darkness at the northern threshold before/during Ganondorf's clash
      if (!game.flags.ganondorfDefeated) {
        const darkGrad = ctx.createLinearGradient(0, 2 * TILE_SIZE, 0, 6.2 * TILE_SIZE);
        darkGrad.addColorStop(0, "rgba(2, 1, 5, 0.96)");
        darkGrad.addColorStop(0.55, "rgba(6, 2, 10, 0.65)");
        darkGrad.addColorStop(1, "rgba(6, 2, 10, 0)");
        ctx.fillStyle = darkGrad;
        ctx.fillRect(12 * TILE_SIZE, 2 * TILE_SIZE, 19 * TILE_SIZE, 4.3 * TILE_SIZE);
      }

      // Subtle atmospheric gloom vignette toward the northern Abyssal Arena
      const link = game.link;
      if (!link) return;
      const northFactor = Math.max(0, Math.min(1, (16 * TILE_SIZE - link.y) / (8 * TILE_SIZE)));
      if (northFactor > 0.05 && !game.flags.ganondorfDefeated) {
        const grad = ctx.createRadialGradient(
          link.x,
          link.y,
          140,
          link.x,
          link.y,
          560
        );
        grad.addColorStop(0, "rgba(0,0,0,0)");
        grad.addColorStop(1, `rgba(6, 2, 8, ${0.42 * northFactor})`);
        ctx.fillStyle = grad;
        ctx.fillRect(link.x - 950, link.y - 750, 1900, 1500);
      }
    },

    drawScreenHUD(ctx, game, width, height) {
      const link = game.link;
      ctx.save();

      // 1. TOP-LEFT TOTK STATUS CLUSTER (Hearts, Zonai Battery Cells, On-Screen Stamina Ring, Resources & Sage Vows)
      const totalHearts = Math.ceil(link.maxHp / 4);
      const extraHearts = Math.ceil((link.bonusHp || 0) / 4);
      const totalDrawHearts = totalHearts + extraHearts;
      const heartCols = Math.min(10, totalDrawHearts);
      const heartRows = Math.ceil(totalDrawHearts / 10);
      const panelW = Math.max(336, 36 + heartCols * 24);
      const panelH = 88 + (heartRows - 1) * 22;

      ctx.fillStyle = "rgba(9, 15, 22, 0.82)";
      ctx.strokeStyle = "rgba(228, 195, 109, 0.42)";
      ctx.lineWidth = 1.2;
      this.roundRect(ctx, 16, 12, panelW, panelH, 10);
      ctx.fill();
      ctx.stroke();

      for (let i = 0; i < totalHearts; i++) {
        const col = i % 10;
        const row = Math.floor(i / 10);
        const hx = 34 + col * 24;
        const hy = 31 + row * 22;
        const quarters = Math.max(0, Math.min(4, link.hp - i * 4));
        this.drawHeartIcon(ctx, hx, hy, quarters / 4, link.hp === link.maxHp);
      }
      for (let g = 0; g < extraHearts; g++) {
        const idx = totalHearts + g;
        const col = idx % 10;
        const row = Math.floor(idx / 10);
        const hx = 34 + col * 24;
        const hy = 31 + row * 22;
        const q = Math.max(0, Math.min(4, (link.bonusHp || 0) - g * 4));
        this.drawHeartIcon(ctx, hx, hy, q / 4, false, "#ffe14d");
      }

      const rowY = 50 + (heartRows - 1) * 22;

      // TotK Zonai Battery Cells (4 segmented glowing cyan wells)
      const cells = 4;
      const cellW = 24;
      const energyPerCell = link.maxEnergy / cells;
      for (let c = 0; c < cells; c++) {
        const cx = 26 + c * (cellW + 4);
        const fill = Math.max(0, Math.min(1, (link.energy - c * energyPerCell) / energyPerCell));
        ctx.fillStyle = "rgba(255, 255, 255, 0.09)";
        this.roundRect(ctx, cx, rowY, cellW, 11, 3);
        ctx.fill();
        if (fill > 0) {
          ctx.fillStyle = "#4ff2c4";
          this.roundRect(ctx, cx, rowY, cellW * fill, 11, 3);
          ctx.fill();
        }
        ctx.strokeStyle = "rgba(79, 242, 196, 0.45)";
        ctx.lineWidth = 1;
        this.roundRect(ctx, cx, rowY, cellW, 11, 3);
        ctx.stroke();
      }

      // On-Screen Stamina Ring Gauge (always visible on the HUD!)
      const stamCx = 154;
      const stamCy = rowY + 6;
      const stamPct = Math.max(0, link.stamina / link.maxStamina);
      ctx.beginPath();
      ctx.arc(stamCx, stamCy, 11, 0, Math.PI * 2);
      ctx.strokeStyle = "rgba(255, 255, 255, 0.14)";
      ctx.lineWidth = 4;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(stamCx, stamCy, 11, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * stamPct);
      ctx.strokeStyle = link.exhausted ? "#ff5b4f" : "#56f275";
      ctx.lineWidth = 4;
      ctx.stroke();

      // Rupees + Quick-Heal Apples [H] + Broken Sword Shards
      ctx.fillStyle = "#42e88b";
      ctx.beginPath();
      ctx.moveTo(182, rowY - 1);
      ctx.lineTo(188, rowY + 6);
      ctx.lineTo(182, rowY + 13);
      ctx.lineTo(176, rowY + 6);
      ctx.closePath();
      ctx.fill();
      ctx.font = "700 13px Segoe UI, sans-serif";
      ctx.fillStyle = "#f2f6fa";
      ctx.fillText(`${game.rupees}`, 194, rowY + 11);

      const apples = (game.inventory.hearty_apple || 0) + (game.inventory.fairy_tonic || 0);
      ctx.font = "600 12px Segoe UI, sans-serif";
      ctx.fillStyle = apples > 0 ? "#ffd4a8" : "#6f7e8e";
      ctx.fillText(`🍎${apples}[H]`, 228, rowY + 11);

      ctx.fillStyle = (link.arrows || 0) > 0 ? (link.weaponMode === "bow" ? "#4ff2c4" : "#f4d57a") : "#ff708c";
      ctx.fillText(`🏹${link.arrows ?? 0}`, 276, rowY + 11);

      // Expand panelW minimally to fit quiver count cleanly
      // Bottom row inside top-left panel: Active Sage Vow Medallions + Weapon/Wing Status
      const subY = rowY + 28;
      ctx.font = "700 10px Segoe UI, sans-serif";
      ctx.fillStyle = "#9fe8d7";
      ctx.fillText(
        `BAT ${Math.floor(link.energy)} · STM ${Math.floor(link.stamina)}/${link.maxStamina}`,
        26,
        subY
      );
      if (link.swordBroken) {
        ctx.fillStyle = "#ff859d";
        ctx.fillText(`🗡 ${link.swordShards}/3 SHARDS`, 176, subY);
      } else {
        // Active Sage Vows dots
        let sx = 180;
        window.ZeldaData.SAGES.forEach((s) => {
          const on = game.activeVows.has(s.id);
          ctx.fillStyle = on ? s.color : "rgba(255,255,255,0.15)";
          ctx.beginPath();
          ctx.arc(sx, subY - 3, 4.5, 0, Math.PI * 2);
          ctx.fill();
          sx += 13;
        });
      }

      // Diegetic TotK Stamina Wheel right beside Link when draining/flying/recharging
      if (link.stamina < link.maxStamina - 0.5 || link.flying) {
        const sx = width / 2 + (link.x - game.camera.x) + 28;
        const sy = height / 2 + (link.y - game.camera.y) - 24 - link.flyZ;
        const pct = Math.max(0, link.stamina / link.maxStamina);
        ctx.beginPath();
        ctx.arc(sx, sy, 13, 0, Math.PI * 2);
        ctx.strokeStyle = "rgba(0, 0, 0, 0.72)";
        ctx.lineWidth = 6.5;
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(sx, sy, 13, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * pct);
        ctx.strokeStyle = link.exhausted ? "#ff5b4f" : "#56f275";
        ctx.lineWidth = 4.2;
        ctx.stroke();
      }

      // Screen-space low-heart & damage vignette feedback
      const hurtFlash = link.invulnTimer > 0.52 ? (link.invulnTimer - 0.52) / 0.33 : 0;
      const lowHpPulse = link.hp <= 4 && link.hp > 0 ? 0.18 + Math.sin(game.time * 5.5) * 0.1 : 0;
      const vigAlpha = Math.min(0.45, Math.max(hurtFlash * 0.42, lowHpPulse));
      if (vigAlpha > 0.02) {
        const vig = ctx.createRadialGradient(
          width * 0.5, height * 0.5, Math.min(width, height) * 0.34,
          width * 0.5, height * 0.5, Math.max(width, height) * 0.72
        );
        vig.addColorStop(0, "rgba(255, 25, 60, 0)");
        vig.addColorStop(1, `rgba(215, 20, 52, ${vigAlpha})`);
        ctx.fillStyle = vig;
        ctx.fillRect(0, 0, width, height);
      }

      // Context interaction prompt near Link (3D mode draws projected prompt via renderer3d)
      const in3D = Boolean(game.use3D && game.renderer3d && game.renderer3d.ready);
      if (!in3D && game.nearbyPrompt && !game.dialogueActive && !game.paused) {
        const px = width / 2 + (link.x - game.camera.x);
        const py = height / 2 + (link.y - game.camera.y) - 42 - link.flyZ;
        ctx.font = "600 12px Segoe UI, sans-serif";
        const w = ctx.measureText(game.nearbyPrompt).width + 20;
        ctx.fillStyle = "rgba(10, 16, 24, 0.92)";
        ctx.strokeStyle = "#e4c36d";
        ctx.lineWidth = 1;
        this.roundRect(ctx, px - w / 2, py - 14, w, 24, 6);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#fff5d6";
        ctx.textAlign = "center";
        ctx.fillText(game.nearbyPrompt, px, py + 2);
      }

      // 2. BOTTOM-RIGHT TOTK PURAH PAD MINIMAP + COMPASS + SENSOR + COORDINATES
      if (!window.ZeldaCloud || window.ZeldaCloud.settings.showMinimap !== false) {
        this.drawMiniMap(ctx, game, width - 170, height - 186, 152, 152);
      }

      ctx.restore();
    },

    drawMiniMap(ctx, game, x, y, w, h) {
      const map = game.map;
      const cx = x + w / 2;
      const cy = y + h / 2;
      const r = w / 2 - 4;
      ctx.save();

      // Region tag above minimap
      ctx.font = "700 10px Segoe UI, sans-serif";
      ctx.textAlign = "center";
      ctx.fillStyle = "rgba(10, 16, 24, 0.8)";
      this.roundRect(ctx, x + 6, y - 22, w - 12, 18, 5);
      ctx.fill();
      let regionLabel = "DEPTHS · SANCTUM";
      if (map.region === "sky_islands") regionLabel = "SKY · GREAT SKY ISLANDS";
      else if (map.region === "depth_finale") regionLabel = "DEPTHS · FINAL SANCTUM";
      else if (map.region === "shrine_trial") regionLabel = "ZONAI SHRINE OF LIGHT";
      else if (map.region && map.region.startsWith("dungeon_")) regionLabel = (map.meta && map.meta.title) || (map.interiorMeta && map.interiorMeta.title) || "HYRULE TEMPLE";
      else if (map.region === "hyrule") regionLabel = game.getHyruleSubregionName();
      ctx.fillStyle = map.region === "sky_islands" || map.region === "hyrule" ? "#f4d57a" : "#4ff2c4";
      ctx.fillText(regionLabel, cx, y - 9);

      // Circular TotK Purah Pad Minimap frame
      ctx.fillStyle =
        map.region === "sky_islands"
          ? "rgba(18, 42, 68, 0.88)"
          : map.region === "hyrule"
          ? "rgba(14, 24, 28, 0.9)"
          : "rgba(8, 13, 20, 0.88)";
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, r - 2, 0, Math.PI * 2);
      ctx.clip();

      const linkTx = game.link.x / TILE_SIZE;
      const linkTy = game.link.y / TILE_SIZE;
      const ox = cx - r;
      const oy = cy - r;

      let sx = 0;
      let sy = 0;
      let sw = map.width;
      let sh = map.height;

      if (map.region === "hyrule") {
        // Zoomed local Purah Pad radar window around Link (fast!)
        const span = 54;
        sx = Math.max(0, Math.min(map.width - span, linkTx - span / 2));
        sy = Math.max(0, Math.min(map.height - span, linkTy - span / 2));
        sw = span;
        sh = span;
      }

      const cw = (r * 2) / sw;
      const ch = (r * 2) / sh;

      if (map.minimapCanvas) {
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(map.minimapCanvas, sx, sy, sw, sh, ox, oy, r * 2, r * 2);
        ctx.imageSmoothingEnabled = true;
      }

      // Unopened chests, shards & shrines on minimap
      let nearSecret = false;
      const sensorDist = game.activeVows.has("purah") ? 420 : 250;
      for (const p of map.props) {
        if ((p.type === "chest" && !p.opened) || (p.type === "shrine" && !p.used) || (p.type === "sword_shard" && !p.collected) || (p.type === "geoglyph" && !p.collected) || (p.type === "god_trace" && !p.collected) || p.type === "depths_portal") {
          const mx = ox + (p.x / TILE_SIZE - sx) * cw;
          const my = oy + (p.y / TILE_SIZE - sy) * ch;
          ctx.fillStyle =
            p.type === "sword_shard"
              ? "#ffffff"
              : p.type === "god_trace"
              ? (p.color || "#ffe066")
              : p.type === "shrine"
              ? "#56f275"
              : p.type === "geoglyph"
              ? "#f4d57a"
              : p.type === "depths_portal"
              ? "#ff3b5c"
              : "#58b8ff";
          ctx.fillRect(mx - 2, my - 2, 4, 4);
          if (Math.hypot(p.x - game.link.x, p.y - game.link.y) < sensorDist) nearSecret = true;
        }
      }

      ctx.fillStyle = "#f4d57a";
      for (const s of game.sages) {
        ctx.fillRect(ox + (s.x / TILE_SIZE - sx) * cw - 1.5, oy + (s.y / TILE_SIZE - sy) * ch - 1.5, 3, 3);
      }
      if (map.npcs) {
        ctx.fillStyle = "#f4d57a";
        for (const n of map.npcs) {
          ctx.fillRect(ox + (n.x / TILE_SIZE - sx) * cw - 1.5, oy + (n.y / TILE_SIZE - sy) * ch - 1.5, 3, 3);
        }
      }
      ctx.fillStyle = "#ff3b5c";
      for (const e of game.enemies) {
        if (e.hp > 0 && !e.disguised) {
          ctx.fillRect(ox + (e.x / TILE_SIZE - sx) * cw - 1.5, oy + (e.y / TILE_SIZE - sy) * ch - 1.5, 3, 3);
        }
      }
      if (game.ganondorf && game.ganondorf.visible) {
        ctx.fillRect(
          ox + (game.ganondorf.x / TILE_SIZE - sx) * cw - 2.5,
          oy + (game.ganondorf.y / TILE_SIZE - sy) * ch - 2.5,
          5,
          5
        );
      }

      if (window.ZeldaMultiplayer) {
        ctx.fillStyle = "#56f2c8";
        for (const rp of window.ZeldaMultiplayer.getVisiblePeers(map.region)) {
          ctx.fillRect(ox + (rp.x / TILE_SIZE - sx) * cw - 2.5, oy + (rp.y / TILE_SIZE - sy) * ch - 2.5, 5, 5);
        }
      }

      // Directional Link arrow on minimap
      const lx = ox + (linkTx - sx) * cw;
      const ly = oy + (linkTy - sy) * ch;
      ctx.save();
      ctx.translate(lx, ly);
      ctx.rotate(game.link.facingAngle);
      ctx.fillStyle = "#4ff2c4";
      ctx.beginPath();
      ctx.moveTo(5, 0);
      ctx.lineTo(-3.5, -3.5);
      ctx.lineTo(-2, 0);
      ctx.lineTo(-3.5, 3.5);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      ctx.restore();

      // Gold Compass Ring + N/E/S/W Markers
      ctx.strokeStyle = "rgba(228, 195, 109, 0.55)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();

      ctx.font = "700 9px Segoe UI, sans-serif";
      ctx.fillStyle = "#e4c36d";
      ctx.fillText("N", cx, cy - r + 10);
      ctx.fillText("S", cx, cy + r - 3);
      ctx.fillText("W", cx - r + 7, cy + 3);
      ctx.fillText("E", cx + r - 7, cy + 3);

      // Compass rim waypoint pointer toward closest uncollected Master Sword Shard or Sky Portal
      let navTarget = null;
      let navDist = Infinity;
      let navColor = "#ffffff";
      for (const p of map.props) {
        if (
          (p.type === "sword_shard" && !p.collected) ||
          (p.type === "god_trace" && !p.collected) ||
          (map.region === "sky_islands" && p.type === "dive_portal") ||
          (map.region === "hyrule" && !game.link.swordBroken && game.link.swordShards >= 3 && p.type === "depths_portal")
        ) {
          const d = Math.hypot(p.x - game.link.x, p.y - game.link.y);
          if (d < navDist) {
            navDist = d;
            navTarget = p;
            navColor = p.type === "dive_portal" ? "#4ff2c4" : p.type === "depths_portal" ? "#ff3b5c" : p.type === "god_trace" ? "#ffe066" : "#fff5b8";
          }
        }
      }
      if (navTarget && navDist > 75) {
        const ang = Math.atan2(navTarget.y - game.link.y, navTarget.x - game.link.x);
        ctx.save();
        ctx.translate(cx + Math.cos(ang) * (r + 1), cy + Math.sin(ang) * (r + 1));
        ctx.rotate(ang);
        ctx.fillStyle = navColor;
        ctx.beginPath();
        ctx.moveTo(6, 0);
        ctx.lineTo(-3, -4);
        ctx.lineTo(-3, 4);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      // Purah Pad Proximity Sensor Indicator (left of minimap)
      const sensorPulse = nearSecret ? Math.sin(game.time * 8) * 0.5 + 0.5 : 0;
      if (nearSecret) {
        const ringP = (game.time * 1.6) % 1;
        ctx.strokeStyle = `rgba(79, 242, 196, ${(1 - ringP) * 0.65})`;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(x - 16, cy + 44, 13 + ringP * 11, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.fillStyle = "rgba(9, 15, 22, 0.85)";
      ctx.strokeStyle = nearSecret ? "#4ff2c4" : "rgba(228, 195, 109, 0.35)";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(x - 16, cy + 44, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = nearSecret ? `rgba(79, 242, 196, ${0.5 + sensorPulse * 0.5})` : "#536475";
      ctx.beginPath();
      ctx.arc(x - 16, cy + 44, 5 + sensorPulse * 2, 0, Math.PI * 2);
      ctx.fill();

      // TotK Live X / Y / Z Coordinates under minimap
      const refCenter = map.region === "hyrule" ? Math.floor(map.width / 2) : 21.5;
      const coordX = Math.round((linkTx - refCenter) * 12);
      const coordY = Math.round((refCenter - linkTy) * 12);
      const coordZ =
        map.region === "sky_islands"
          ? Math.round(860 + game.link.flyZ * 4)
          : map.region === "hyrule"
          ? Math.round(24 + game.link.flyZ * 4)
          : Math.round(-420 + (30 - linkTy) * 4);
      ctx.fillStyle = "rgba(8, 13, 20, 0.84)";
      this.roundRect(ctx, x + 4, y + h - 2, w - 8, 20, 5);
      ctx.fill();
      ctx.font = "700 10px Consolas, monospace";
      ctx.fillStyle = "#7fe8d4";
      ctx.fillText(`${coordX}, ${coordY}, ${coordZ}`, cx, y + h + 12);

      ctx.restore();
    },

    drawHeartIcon(ctx, x, y, fillRatio, fullGlow, fillOverride = null) {
      ctx.save();
      ctx.translate(x, y);
      ctx.beginPath();
      ctx.moveTo(0, 8);
      ctx.bezierCurveTo(-11, 1, -10, -8, -4.5, -8);
      ctx.bezierCurveTo(-1.5, -8, 0, -5, 0, -4);
      ctx.bezierCurveTo(0, -5, 1.5, -8, 4.5, -8);
      ctx.bezierCurveTo(10, -8, 11, 1, 0, 8);
      ctx.closePath();

      ctx.fillStyle = "rgba(25, 12, 18, 0.9)";
      ctx.fill();

      if (fillRatio > 0) {
        ctx.save();
        ctx.clip();
        ctx.fillStyle = fillOverride || "#ff3b5c";
        ctx.fillRect(-10, -9, 20 * fillRatio, 18);
        ctx.fillStyle = fillOverride ? "rgba(255, 252, 220, 0.55)" : "rgba(255, 195, 210, 0.45)";
        ctx.fillRect(-6, -6, 3, 3);
        ctx.restore();
      }
      ctx.strokeStyle = fillOverride ? "#fff4a8" : fullGlow ? "#f7de79" : "#9c5362";
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.restore();
    },

    drawCompassTracker(canvas, game) {
      if (!canvas || !game || !game.link || !game.map) return;
      const ctx = canvas.getContext("2d");
      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      const camYaw = game.use3D
        ? (game.camera.yaw || 0)
        : (game.link.facingAngle + Math.PI * 0.5);
      const wrapPi = (a) => {
        if (!Number.isFinite(a)) return 0;
        let r = ((a + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
        return r;
      };
      const fovHalf = 1.32; // ~75 deg half-span each side
      const angToX = (ang) => {
        const diff = wrapPi(ang - camYaw);
        if (Math.abs(diff) > fovHalf) return null;
        return w * 0.5 + (diff / fovHalf) * (w * 0.47);
      };

      // Ticks & Cardinal Headings
      const cardinals = { 0: "N", 45: "NE", 90: "E", 135: "SE", 180: "S", 225: "SW", 270: "W", 315: "NW" };
      ctx.textAlign = "center";
      for (let deg = 0; deg < 360; deg += 15) {
        const rad = (deg * Math.PI) / 180;
        const x = angToX(rad);
        if (x === null) continue;
        const lbl = cardinals[deg];
        ctx.strokeStyle = lbl ? "rgba(228, 195, 109, 0.72)" : "rgba(255, 255, 255, 0.22)";
        ctx.lineWidth = lbl ? 1.5 : 1;
        ctx.beginPath();
        ctx.moveTo(x, lbl ? 2 : 5);
        ctx.lineTo(x, lbl ? 9 : 10);
        ctx.stroke();
        if (lbl) {
          ctx.font = deg % 90 === 0 ? "800 11px Cinzel, serif" : "700 9.5px Segoe UI, sans-serif";
          ctx.fillStyle = deg === 0 ? "#ff8a8a" : deg % 90 === 0 ? "#f4d57a" : "#98aab8";
          ctx.fillText(lbl, x, 20);
        }
      }

      // Collect live landmarks & targets inside current region
      const lx = game.link.x;
      const ly = game.link.y;
      const pins = [];

      if (game.customPin && game.customPin.region === game.map.region) {
        pins.push({ x: game.customPin.x, y: game.customPin.y, icon: "⭐", col: "#ffe46b", pri: 10 });
      }
      for (const p of game.map.props) {
        if (p.type === "sword_shard" && !p.collected) pins.push({ x: p.x, y: p.y, icon: "🗡️", col: "#4ff2c4", pri: 8 });
        else if (p.type === "god_trace" && !p.collected) pins.push({ x: p.x, y: p.y, icon: "🔺", col: p.color || "#f4d57a", pri: 8 });
        else if (p.type === "dungeon_entrance") pins.push({ x: p.x, y: p.y, icon: "🏛️", col: p.color || "#ff9e44", pri: 7 });
        else if (p.type === "cave_entrance") pins.push({ x: p.x, y: p.y, icon: "🕳️", col: p.color || "#68d8ff", pri: 6 });
        else if (p.type === "pyramid") pins.push({ x: p.x, y: p.y, icon: "🔺", col: "#f8e05a", pri: 6 });
        else if (p.type === "shrine" && !p.used) pins.push({ x: p.x, y: p.y, icon: "⛩️", col: "#56f275", pri: 6 });
        else if (p.type === "cooking_pot") pins.push({ x: p.x, y: p.y, icon: "🍲", col: "#ffb44d", pri: 4 });
        else if (p.type === "zonai_dispenser") pins.push({ x: p.x, y: p.y, icon: "🛸", col: "#4ff2c4", pri: 5 });
        else if (p.type === "depths_portal" || p.type === "dive_portal" || p.type === "blessing_altar" || p.type === "dungeon_exit_portal") {
          pins.push({ x: p.x, y: p.y, icon: p.type === "depths_portal" ? "🕳️" : "✨", col: "#ff6e88", pri: 7 });
        }
      }
      if (game.map.towers) {
        for (const tw of game.map.towers) {
          pins.push({ x: tw.x, y: tw.y, icon: "🗼", col: game.unlockedTowers.has(tw.id) ? "#4ff2c4" : "#ff9b42", pri: 5 });
        }
      }
      if (window.ZeldaMultiplayer) {
        for (const rp of window.ZeldaMultiplayer.getVisiblePeers(game.map.region)) {
          pins.push({ x: rp.x, y: rp.y, icon: rp.avatarIcon || "🟢", col: "#4ff2c4", pri: 9 });
        }
      }

      // Draw closest/highest priority pins within visibility/radar range
      const pxPerM = TILE_SIZE / 2.2;
      pins.sort((a, b) => {
        if (b.pri !== a.pri) return b.pri - a.pri;
        return Math.hypot(a.x - lx, a.y - ly) - Math.hypot(b.x - lx, b.y - ly);
      });
      const shown = [];
      for (const pin of pins) {
        const dist = Math.hypot(pin.x - lx, pin.y - ly);
        if (pin.pri <= 6 && dist > 1650 && shown.length > 6) continue;
        const ang = Math.atan2(pin.x - lx, -(pin.y - ly));
        const px = angToX(ang);
        if (px === null) continue;
        if (shown.some((sx) => Math.abs(sx - px) < 26)) continue;
        shown.push(px);
        const meters = Math.round(dist / pxPerM);
        ctx.font = "13px Segoe UI Emoji, Segoe UI, sans-serif";
        ctx.fillText(pin.icon, px, 31);
        ctx.font = "700 8.5px Consolas, monospace";
        ctx.fillStyle = pin.col;
        ctx.fillText(`${meters}m`, px, 41);
        if (shown.length >= 11) break;
      }

      // Center Reference Needle
      ctx.fillStyle = "#4ff2c4";
      ctx.beginPath();
      ctx.moveTo(w * 0.5, 11);
      ctx.lineTo(w * 0.5 - 4, 3);
      ctx.lineTo(w * 0.5 + 4, 3);
      ctx.closePath();
      ctx.fill();
    },

    roundRect(ctx, x, y, w, h, r) {
      ctx.beginPath();
      ctx.moveTo(x + r, y);
      ctx.lineTo(x + w - r, y);
      ctx.quadraticCurveTo(x + w, y, x + w, y + r);
      ctx.lineTo(x + w, y + h - r);
      ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
      ctx.lineTo(x + r, y + h);
      ctx.quadraticCurveTo(x, y + h, x, y + h - r);
      ctx.lineTo(x, y + r);
      ctx.quadraticCurveTo(x, y, x + r, y);
      ctx.closePath();
    }
  };

  window.ZeldaRenderer = ZeldaRenderer;
})();
