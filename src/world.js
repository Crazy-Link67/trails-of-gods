(function () {
  "use strict";

  window.ZeldaWorld = {
    HYRULE_SIZE: 360,
    LANDMARKS: {
      lookout: { tx: 180, ty: 180 },
      castle: { tx: 180, ty: 56 },
      chasm: { tx: 180, ty: 68 },
      kakariko: { tx: 226, ty: 252 },
      forest: { tx: 78, ty: 78 },
      goron: { tx: 286, ty: 82 },
      zora: { tx: 294, ty: 262 },
      gerudo: { tx: 72, ty: 292 },
      hateno: { tx: 266, ty: 314 },
      rito: { tx: 40, ty: 118 },
      stable: { tx: 150, ty: 212 }
    },

    // Fast deterministic spatial hash in [0, 1)
    hash(x, y) {
      let n = Math.imul(x, 374761393) + Math.imul(y, 668265263);
      n = (n ^ (n >>> 13)) * 1274126177;
      return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
    },

    buildHyruleOverworld(map) {
      const { TILE, TILE_SIZE } = window.ZeldaMap;
      const S = this.HYRULE_SIZE;
      const LM = this.LANDMARKS;
      map.width = S;
      map.height = S;
      map.region = "hyrule";
      map.props = [];
      map.npcs = [];
      map.towers = [];
      map.terraTimers.clear();
      map.gloomBarrierCoords = [];
      map.gateCoords = [];

      map.tiles = Array.from({ length: S }, () => Array(S).fill(TILE.FOREST_GRASS));

      // 1. Rich Multi-Biome Shaping across 360x360 Hyrule
      for (let y = 0; y < S; y++) {
        for (let x = 0; x < S; x++) {
          if (x <= 2 || y <= 2 || x >= S - 3 || y >= S - 3) {
            map.tiles[y][x] = TILE.WALL;
            continue;
          }

          const n = this.hash(x, y);
          const n2 = Math.sin(x * 0.042) * 10 + Math.cos(y * 0.042) * 10;
          const ridge = Math.sin(x * 0.031 + y * 0.027) * 7 + Math.cos(x * 0.019 - y * 0.033) * 6;

          // Far North-West: Hebra Snowy Mountains & Frost Ridge framing Rito Village
          const distRito = Math.hypot(x - LM.rito.tx, y - LM.rito.ty);
          const distForest = Math.hypot(x - LM.forest.tx, y - LM.forest.ty);
          const inHebraSnow =
            (x + n2 * 0.45 < 56 && y + n2 * 0.35 > 72 && y - n2 * 0.4 < 182 && distForest > 24) ||
            (y + ridge * 0.4 < 28 && x < 142 && distForest > 28);
          if (inHebraSnow) {
            if (distRito > 13 && (x < 34 || y < 32 || ridge > 1.5)) {
              map.tiles[y][x] = TILE.SNOW;
            } else {
              map.tiles[y][x] = TILE.HIGHLAND;
            }
            if (n > 0.89 && distRito > 14 && x > 14) {
              map.tiles[y][x] = TILE.TREE;
            }
            continue;
          }

          // North-East: Eldin Volcano, Death Mountain Rim & Scorched Plains
          if (x + n2 * 0.65 > 218 && y - n2 * 0.55 < 145) {
            map.tiles[y][x] = TILE.VOLCANIC;
            if (n > 0.962 && Math.hypot(x - LM.goron.tx, y - LM.goron.ty) > 16) {
              map.tiles[y][x] = TILE.TREE;
            }
            continue;
          }

          // South-West: Gerudo Desert, Red Canyon Rim & Rolling Dunes
          if (x + n2 * 0.55 < 144 && y + n2 * 0.55 > 214) {
            const canyonRim = x > 116 || y < 236;
            if (canyonRim && ridge > 2.2 && Math.hypot(x - LM.gerudo.tx, y - LM.gerudo.ty) > 18) {
              map.tiles[y][x] = TILE.HIGHLAND;
            } else {
              map.tiles[y][x] = TILE.SAND;
            }
            continue;
          }

          // North-West Lush Forest: Great Hyrule & Deepwood Grove
          if (x < 144 && y < 146) {
            map.tiles[y][x] = ridge > 6.5 ? TILE.HIGHLAND : TILE.FOREST_GRASS;
            if (n > 0.855 && distForest > 18 && Math.hypot(x - 54, y - 52) > 13 && distRito > 16) {
              map.tiles[y][x] = TILE.TREE;
            }
            continue;
          }

          // East Alpine Ridge: Mount Lanayru Snow Peak overlooking Zora & Hateno
          const dLanayru = Math.hypot(x - 318, y - 208);
          if (dLanayru + ridge * 0.65 < 28) {
            map.tiles[y][x] = dLanayru < 16 ? TILE.SNOW : TILE.HIGHLAND;
            if (n > 0.91 && dLanayru > 8) map.tiles[y][x] = TILE.TREE;
            continue;
          }

          // South-East: Lanayru Wetlands, Zora River Basin & Necluda Highlands
          if (x > 224 && y > 194) {
            const riverDist = Math.abs(y - (262 + Math.sin(x * 0.055) * 18));
            if (riverDist < 4.0 && Math.hypot(x - LM.zora.tx, y - LM.zora.ty) > 15) {
              map.tiles[y][x] = TILE.WATER;
            } else {
              map.tiles[y][x] = ridge > 5.5 && Math.hypot(x - LM.hateno.tx, y - LM.hateno.ty) > 16 ? TILE.HIGHLAND : TILE.FOREST_GRASS;
              if (n > 0.94 && Math.hypot(x - LM.hateno.tx, y - LM.hateno.ty) > 15 && Math.hypot(x - LM.zora.tx, y - LM.zora.ty) > 15) {
                map.tiles[y][x] = TILE.TREE;
              }
            }
            continue;
          }

          // Central Hyrule Field: Rolling Highlands, Dueling Peaks & Scattered Oak Groves
          const dPeakW = Math.hypot(x - 224, y - 186);
          const dPeakE = Math.hypot(x - 252, y - 178);
          if (dPeakW < 15 || dPeakE < 15) {
            map.tiles[y][x] = (dPeakW < 6 || dPeakE < 6) ? TILE.SNOW : TILE.HIGHLAND;
          } else if (ridge > 5.8 && Math.hypot(x - LM.lookout.tx, y - LM.lookout.ty) > 26 && Math.hypot(x - LM.castle.tx, y - LM.chasm.ty) > 24) {
            map.tiles[y][x] = TILE.HIGHLAND;
          }
          if (n > 0.962 && Math.hypot(x - LM.lookout.tx, y - LM.lookout.ty) > 24) {
            map.tiles[y][x] = TILE.TREE;
          }
        }
      }

      // 2. Winding Zora / Hylia River crossing central-east Hyrule + Hebra Highland Stream
      for (let x = 134; x < 336; x++) {
        const ry = Math.round(202 + Math.sin(x * 0.045) * 13);
        for (let dy = -2; dy <= 1; dy++) {
          if (map.inBounds(x, ry + dy)) {
            map.tiles[ry + dy][x] = TILE.WATER;
          }
        }
      }
      // Clear Zora Falls Pool east of Zora's Domain (for cascading waterfall landmark)
      for (let y = 248; y <= 276; y++) {
        for (let x = 312; x <= 332; x++) {
          if (map.inBounds(x, y) && Math.hypot(x - 322, y - 262) <= 9.5) {
            map.tiles[y][x] = TILE.WATER;
          }
        }
      }
      // Hebra Crystal Gorge Pond North-East of Rito Village
      for (let y = 96; y <= 112; y++) {
        for (let x = 52; x <= 66; x++) {
          if (map.inBounds(x, y) && Math.hypot(x - 59, y - 104) <= 6.2) {
            map.tiles[y][x] = TILE.WATER;
          }
        }
      }

      // Eldin Lava Moat & River near Shard #2 (North-East)
      for (let x = 238; x < 336; x++) {
        const ly = Math.round(62 + Math.cos(x * 0.065) * 8);
        for (let dy = -1; dy <= 2; dy++) {
          if (map.inBounds(x, ly + dy) && Math.hypot(x - LM.goron.tx, ly - LM.goron.ty) > 15) {
            map.tiles[ly + dy][x] = TILE.LAVA;
          }
        }
      }
      // Sturdy Stepping Bridge across Eldin Lava toward Crater Shard II
      map.fillRect(309, 55, 312, 74, TILE.BRIDGE);

      // 3. Central Hyrule Castle Chasm (North Center: 180, 68) & Floating Keep Grounds (180, 56)
      for (let y = 44; y <= 84; y++) {
        for (let x = 162; x <= 198; x++) {
          const d = Math.hypot(x - LM.chasm.tx, y - LM.chasm.ty);
          if (d < 7) map.tiles[y][x] = TILE.CHASM;
          else if (d < 11.5) map.tiles[y][x] = TILE.GLOOM;
          else if (d < 17 || Math.hypot(x - LM.castle.tx, y - LM.castle.ty) < 11) map.tiles[y][x] = TILE.FLOOR;
        }
      }

      // 4. Carve Cobblestone Roads connecting all Villages, Stable & Lookout Landing
      const carveRoad = (x1, y1, x2, y2) => {
        const steps = Math.max(Math.abs(x2 - x1), Math.abs(y2 - y1)) * 2;
        for (let i = 0; i <= steps; i++) {
          const t = i / steps;
          const cx = Math.round(x1 + (x2 - x1) * t);
          const cy = Math.round(y1 + (y2 - y1) * t);
          for (let dy = -1; dy <= 1; dy++) {
            for (let dx = -1; dx <= 1; dx++) {
              const rx = cx + dx;
              const ry = cy + dy;
              if (!map.inBounds(rx, ry)) continue;
              const cur = map.getTile(rx, ry);
              if (cur === TILE.WATER || cur === TILE.LAVA || cur === TILE.CHASM) {
                map.tiles[ry][rx] = TILE.BRIDGE;
              } else if (cur !== TILE.DAIS) {
                map.tiles[ry][rx] = TILE.ROAD;
              }
            }
          }
        }
      };

      carveRoad(LM.lookout.tx, LM.lookout.ty, LM.forest.tx, LM.forest.ty);
      carveRoad(LM.forest.tx, LM.forest.ty, LM.rito.tx, LM.rito.ty);
      carveRoad(LM.lookout.tx, LM.lookout.ty, LM.goron.tx, LM.goron.ty);
      carveRoad(LM.lookout.tx, LM.lookout.ty, LM.kakariko.tx, LM.kakariko.ty);
      carveRoad(LM.kakariko.tx, LM.kakariko.ty, LM.hateno.tx, LM.hateno.ty);
      carveRoad(LM.kakariko.tx, LM.kakariko.ty, LM.zora.tx, LM.zora.ty);
      carveRoad(LM.lookout.tx, LM.lookout.ty, LM.stable.tx, LM.stable.ty);
      carveRoad(LM.stable.tx, LM.stable.ty, LM.gerudo.tx, LM.gerudo.ty);
      carveRoad(LM.lookout.tx, LM.lookout.ty, LM.castle.tx, 86);

      // Helper to guarantee any point/plaza is flat, clean walkable ground (prevents floating/buried props)
      const clearFlatPad = (cx, cy, rad, padTile) => {
        for (let y = cy - rad; y <= cy + rad; y++) {
          for (let x = cx - rad; x <= cx + rad; x++) {
            if (!map.inBounds(x, y)) continue;
            if (Math.hypot(x - cx, y - cy) <= rad) {
              const cur = map.getTile(x, y);
              if (cur === TILE.TREE || cur === TILE.WATER || cur === TILE.LAVA || cur === TILE.HIGHLAND || cur === TILE.SNOW) {
                map.tiles[y][x] = padTile;
              }
            }
          }
        }
      };

      // 5. Build 8 Iconic Villages / Strongholds + Outpost Stable Courtyard & Skyview Fast Travel Towers
      const buildPlaza = (cx, cy, radius, floorTile, towerId, towerName) => {
        for (let y = cy - radius; y <= cy + radius; y++) {
          for (let x = cx - radius; x <= cx + radius; x++) {
            if (!map.inBounds(x, y)) continue;
            if (Math.hypot(x - cx, y - cy) <= radius) {
              map.tiles[y][x] = Math.hypot(x - cx, y - cy) <= 3.6 ? TILE.DAIS : floorTile;
            }
          }
        }
        [
          [cx - 4, cy - 4],
          [cx + 4, cy - 4],
          [cx - 4, cy + 4],
          [cx + 4, cy + 4]
        ].forEach(([bx, by], idx) => {
          map.props.push({
            id: `${towerId}_brazier_${idx}`,
            type: "brazier",
            x: (bx + 0.5) * TILE_SIZE,
            y: (by + 0.5) * TILE_SIZE,
            lit: true,
            gloomTint: false
          });
        });

        map.towers.push({
          id: towerId,
          name: towerName,
          tx: cx,
          ty: cy - 3,
          x: (cx + 0.5) * TILE_SIZE,
          y: (cy - 2.5) * TILE_SIZE,
          unlocked: towerId === "lookout"
        });
        map.props.push({
          id: `tower_${towerId}`,
          type: "tower",
          towerId,
          towerName,
          x: (cx + 0.5) * TILE_SIZE,
          y: (cy - 2.5) * TILE_SIZE
        });
      };

      buildPlaza(LM.lookout.tx, LM.lookout.ty, 13, TILE.FLOOR, "lookout", "Lookout Landing");
      buildPlaza(LM.kakariko.tx, LM.kakariko.ty, 11, TILE.FLOOR, "kakariko", "Kakariko Village");
      buildPlaza(LM.forest.tx, LM.forest.ty, 11, TILE.FOREST_GRASS, "forest", "Deepwood Korok Grove");
      buildPlaza(LM.goron.tx, LM.goron.ty, 11, TILE.VOLCANIC, "goron", "Goron City");
      buildPlaza(LM.zora.tx, LM.zora.ty, 11, TILE.DAIS, "zora", "Zora's Domain");
      buildPlaza(LM.gerudo.tx, LM.gerudo.ty, 11, TILE.SAND, "gerudo", "Gerudo Town");
      buildPlaza(LM.hateno.tx, LM.hateno.ty, 11, TILE.FOREST_GRASS, "hateno", "Hateno Village");
      buildPlaza(LM.rito.tx, LM.rito.ty, 11, TILE.FLOOR, "rito", "Rito Village");
      clearFlatPad(LM.stable.tx, LM.stable.ty, 8, TILE.FLOOR);

      // Village Cooking Cauldrons, Campfires & Zonai Device Dispenser
      map.props.push({
        id: "hy_zonai_dispenser_lookout",
        type: "zonai_dispenser",
        x: (LM.lookout.tx + 5.8) * TILE_SIZE,
        y: (LM.lookout.ty + 1.2) * TILE_SIZE
      });
      [
        { id: "cook_lookout", tx: LM.lookout.tx - 5, ty: LM.lookout.ty + 2 },
        { id: "cook_kakariko", tx: LM.kakariko.tx - 5, ty: LM.kakariko.ty + 2 },
        { id: "cook_forest", tx: LM.forest.tx - 5, ty: LM.forest.ty + 2 },
        { id: "cook_goron", tx: LM.goron.tx - 5, ty: LM.goron.ty + 2 },
        { id: "cook_zora", tx: LM.zora.tx - 5, ty: LM.zora.ty + 2 },
        { id: "cook_gerudo", tx: LM.gerudo.tx - 5, ty: LM.gerudo.ty + 2 },
        { id: "cook_hateno", tx: LM.hateno.tx - 5, ty: LM.hateno.ty + 2 },
        { id: "cook_rito", tx: LM.rito.tx - 5, ty: LM.rito.ty + 2 },
        { id: "cook_stable", tx: LM.stable.tx + 5, ty: LM.stable.ty - 2 }
      ].forEach((cp) => {
        map.props.push({
          id: cp.id,
          type: "cooking_pot",
          x: (cp.tx + 0.5) * TILE_SIZE,
          y: (cp.ty + 0.5) * TILE_SIZE
        });
      });

      // 4 Playable Grand Hyrule Temples / Dungeons (Enterable Multi-Room Trials & Guardians!)
      [
        { id: "temple_wind", dungeonKey: "dungeon_wind", title: "Wind Temple · Stormwind Ark", color: "#68f0c8", tx: 32, ty: 98, pad: TILE.FLOOR },
        { id: "temple_fire", dungeonKey: "dungeon_fire", title: "Fire Temple · Eldin Caldera Vault", color: "#ff7a3c", tx: 300, ty: 70, pad: TILE.VOLCANIC },
        { id: "temple_lightning", dungeonKey: "dungeon_lightning", title: "Lightning Temple · Gerudo Pyramid", color: "#ffe05a", tx: 54, ty: 304, pad: TILE.SAND },
        { id: "temple_forest", dungeonKey: "dungeon_forest", title: "Forest Temple · Deepwood Sanctum", color: "#58d46e", tx: 66, ty: 64, pad: TILE.FOREST_GRASS }
      ].forEach((tm) => {
        clearFlatPad(tm.tx, tm.ty, 4, tm.pad);
        map.props.push({
          id: tm.id,
          type: "dungeon_entrance",
          dungeonKey: tm.dungeonKey,
          title: tm.title,
          color: tm.color,
          x: (tm.tx + 0.5) * TILE_SIZE,
          y: (tm.ty + 0.5) * TILE_SIZE
        });
      });

      // 3 Towering Gerudo Desert Pyramids (Visible Multi-Tier Step Pyramids & Desert Relics)
      [
        { id: "pyramid_lightning", name: "Great Pyramid of Lightning", tx: 54, ty: 297, scale: 1.5 },
        { id: "pyramid_sunburst", name: "Sunburst King's Pyramid", tx: 28, ty: 264, scale: 1.25 },
        { id: "pyramid_colossus", name: "Colossus Sunken Pyramid", tx: 96, ty: 326, scale: 1.35 }
      ].forEach((pm) => {
        clearFlatPad(pm.tx, pm.ty, 6, TILE.SAND);
        map.props.push({
          id: pm.id,
          type: "pyramid",
          name: pm.name,
          scale: pm.scale,
          x: (pm.tx + 0.5) * TILE_SIZE,
          y: (pm.ty + 0.5) * TILE_SIZE
        });
      });

      // 6 Enterable Caves & Deep Subterranean Caverns Packed with Monsters & Legendary Weapons!
      [
        { id: "cave_hebra_grotto", caveKey: "cave_hebra_grotto", title: "Hebra Frozen Peak Cavern", tx: 34, ty: 88, pad: TILE.SNOW, color: "#8ae8ff" },
        { id: "cave_eldin_caldera", caveKey: "cave_eldin_caldera", title: "Eldin Obsidian Deep Cavern", tx: 296, ty: 52, pad: TILE.VOLCANIC, color: "#ff7a3c" },
        { id: "cave_kakariko_well", caveKey: "cave_kakariko_well", title: "Kakariko Ring Abyssal Cavern", tx: 242, ty: 238, pad: TILE.FLOOR, color: "#a7b4ff" },
        { id: "cave_deepwood_root", caveKey: "cave_deepwood_root", title: "Deepwood Hollow Sanctuary", tx: 92, ty: 62, pad: TILE.FOREST_GRASS, color: "#58d46e" },
        { id: "cave_gerudo_tomb", caveKey: "cave_gerudo_tomb", title: "Gerudo Pyramid Inner Crypt", tx: 32, ty: 272, pad: TILE.SAND, color: "#f8e05a" },
        { id: "cave_lanayru_chasm", caveKey: "cave_lanayru_chasm", title: "Mount Lanayru Crystal Depths", tx: 310, ty: 214, pad: TILE.HIGHLAND, color: "#4ff2c4" }
      ].forEach((cv) => {
        clearFlatPad(cv.tx, cv.ty, 3, cv.pad);
        map.props.push({
          id: cv.id,
          type: "cave_entrance",
          caveKey: cv.caveKey,
          title: cv.title,
          color: cv.color,
          x: (cv.tx + 0.5) * TILE_SIZE,
          y: (cv.ty + 0.5) * TILE_SIZE
        });
      });

      // 6. Populate Villagers, Shopkeepers, Quest Givers & New Sage Allies!
      const addNpc = (id, name, role, glyph, color, tx, ty, opts = {}) => {
        map.npcs.push({
          id,
          name,
          role,
          glyph,
          color,
          x: (tx + 0.5) * TILE_SIZE,
          y: (ty + 0.5) * TILE_SIZE,
          radius: 14,
          ...opts
        });
      };

      // Lookout Landing NPCs
      addNpc("purah", "Purah", "Director of Lookout Landing", "🔭", "#ff88a8", 177, 178, {
        questId: "purah_survey",
        unlockSage: "purah",
        text: "Link!! Rauru's Sky Scrolls say 4 glowing Traces of Gods remain across Hyrule! Unite those Sacred Traces with the 3 Master Sword Shards in Deepwood, Eldin, and Gerudo to shatter Ganondorf for good!"
      });
      addNpc("robbie", "Robbie", "Ancient Tech Researcher", "🔧", "#6ad9ff", 184, 179, {
        shop: true,
        text: "Welcome to Lookout Landing Outpost! Need supplies as you follow the Trails of Gods?"
      });
      addNpc("josha", "Josha", "Depths & God-Trail Scholar", "📜", "#f4d57a", 181, 185, {
        text: "Only the reforged Master Sword—amplified by the 4 Traces of Gods (Din, Nayru, Farore, and Rauru)—can break the Demon King's Secret Stone beneath Hyrule Castle Chasm!"
      });

      // Kakariko Village NPCs
      addNpc("paya", "Paya", "Sheikah Village Chief", "👁", "#a7b4ff", 223, 251, {
        questId: "kakariko_ruins",
        unlockSage: "paya",
        unlockSecondSage: "sonia",
        text: "Master Link! The Ring Ruins echoed with Queen Sonia's golden light when you arrived. Take our Sheikah Shadow Step & Sonia's Vow of Time!"
      });
      addNpc("kakariko_shop", "Olivio", "Kakariko Provisioner", "🛒", "#42e88b", 230, 254, {
        shop: true,
        text: "Fresh Hearty Apples and Fairy Tonics from Kakariko's hills!"
      });

      // Deepwood Korok Grove NPCs
      addNpc("hestu", "Hestu", "Spirit of the Woods", "🪇", "#80f28b", 75, 77, {
        questId: "hestu_grove",
        text: "Shalaka! Look out for Evermean trees pretending to be normal pines in the woods! Beyond the northwest clearing lies a gleaming Master Sword Shard!"
      });

      // Goron City NPCs
      addNpc("bludo", "Boss Bludo", "Goron Elder", "🪨", "#ff9e44", 283, 81, {
        text: "Goro! Glad to see Yunobo's partner! Watch the lava northeast—an Igneo Stone Golem guards a glowing shard near the crater!"
      });
      addNpc("goron_shop", "Rogaro", "Goron Quarry Merchant", "🛒", "#ffb44d", 290, 84, {
        shop: true,
        text: "Hot rock-roasted Apples and Charge Elixirs, goro!"
      });

      // Zora's Domain NPCs
      addNpc("yona", "Lady Yona", "Zora Steward & Ally", "💧", "#6ad9ff", 291, 261, {
        questId: "zora_waters",
        unlockSage: "yona",
        text: "Link, welcome to Zora's Domain! My Tide of Renewal vow will bolster all your Spirit Summons across Hyrule!"
      });
      addNpc("dorephan", "King Dorephan", "King of the Zora", "🔱", "#58b8ff", 298, 260, {
        text: "Sidon spoke highly of your courage in the depths. Our domain stands firmly behind you in your search for Princess Zelda."
      });

      // Gerudo Town NPCs
      addNpc("buliara", "Buliara", "Gerudo Captain", "⚔️", "#f8e05a", 69, 291, {
        text: "Voe—Master Link! A towering Gibdo Queen lurks in the western desert shrine, guarding one of the Master Sword's lost shards!"
      });
      addNpc("gerudo_shop", "Saula", "Gerudo Oasis Merchant", "🛒", "#ffd885", 76, 294, {
        shop: true,
        text: "Sav'aaq! Stock up on Tonics and Elixirs before braving the desert!"
      });

      // Hateno Village NPCs (Southeast Highlands)
      addNpc("symin", "Symin", "Hateno Historian", "📖", "#f4d57a", 263, 313, {
        questId: "hateno_school",
        text: "Link! Search Hyrule for the 4 glowing Dragon's Tear Geoglyphs — each holds Princess Zelda's memories from the Imprisoning War!"
      });
      addNpc("sayge", "Grantéson", "Champion's Armor Forge", "🛡️", "#4ff2c4", 270, 316, {
        armorForge: true,
        text: "Need tougher defense against Hyrule's deadliest monsters? I can temper your Champion's Tunic for Rupees!"
      });

      // Rito Village NPCs (Northwest Cold Highlands)
      addNpc("teba", "Chief Teba", "Rito Village Chieftain", "🦅", "#68f0c8", 37, 117, {
        questId: "rito_gale",
        text: "Good to see you, Link! Tulin told me everything. Take these Rito Wind Talismans (+30 Max Stamina & 60 Rupees)!"
      });

      // Outpost Stable NPCs
      addNpc("penn", "Penn", "Lucky Clover Gazette", "🪶", "#f8e05a", 147, 211, {
        questId: "penn_gazette",
        text: "Soar high, partner! Silver-horned elites patrol the roads, and Giant Geoglyphs glow in Hyrule Field, Eldin, Lanayru, and Gerudo!"
      });
      addNpc("beedle", "Beedle", "Traveling Merchant", "🎒", "#42e88b", 153, 214, {
        shop: true,
        text: "OOOOOH! Thank you for stopping by Beedle's Traveling Shop!"
      });

      // Hyrule Castle Chasm Finale Dive Portal (requires 3 Shards & Reforged Master Sword)
      map.props.push({
        id: "hyrule_depths_portal",
        type: "depths_portal",
        x: (LM.chasm.tx + 0.5) * TILE_SIZE,
        y: (LM.chasm.ty + 9.5) * TILE_SIZE
      });

      // 4 Luminous Dragon's Tear Geoglyphs across Hyrule
      const geoglyphs = [
        { id: "tear_field", tx: 148, ty: 150, title: "Memory I · The Imprisoning War", reward: "stamina", text: "Zelda arrives in Hyrule's founding era beside King Rauru and Queen Sonia, vowing to forge a weapon capable of stopping Ganondorf." },
        { id: "tear_eldin", tx: 266, ty: 126, title: "Memory II · Queen Sonia's Sacrifice", reward: "heart", text: "Ganondorf betrays the castle to seize Sonia's Secret Stone. Rauru seals the Demon King deep beneath Hyrule at the cost of his own life." },
        { id: "tear_lanayru", tx: 268, ty: 224, title: "Memory III · To Restore the Blade", reward: "stamina", text: "Holding the shattered Master Sword sent forward across ages, Zelda resolves to swallow her Secret Stone—becoming an immortal Light Dragon to heal the blade!" },
        { id: "tear_gerudo", tx: 104, ty: 264, title: "Memory IV · Find Princess Zelda", reward: "heart", text: "Zelda's final tear echoes across Hyrule: 'Link... protect them all, and meet me beyond the darkest chasm!'" }
      ];
      geoglyphs.forEach((g) => {
        clearFlatPad(g.tx, g.ty, 3, TILE.FOREST_GRASS);
        map.props.push({
          id: g.id,
          type: "geoglyph",
          title: g.title,
          reward: g.reward,
          text: g.text,
          x: (g.tx + 0.5) * TILE_SIZE,
          y: (g.ty + 0.5) * TILE_SIZE,
          collected: false
        });
      });

      // 4 Sacred "Traces of Gods" Sanctuary Altars uniting Hyrule's Open World with the Title Lore!
      const tracesOfGods = [
        {
          id: "god_trace_farore",
          tx: 106,
          ty: 88,
          god: "Farore",
          color: "#56f275",
          title: "Trace of Farore · Gale Trail of Courage",
          rewardText: "+30 Max Stamina & Farore's Courage Strike!",
          text: "Before ancient Zonai descended, Farore's emerald gale blessed this ridge. Touching her lingering Trace fills your spirit with untiring courage along the Trails of Gods!"
        },
        {
          id: "god_trace_din",
          tx: 266,
          ty: 78,
          god: "Din",
          color: "#ff6e3a",
          title: "Trace of Din · Ember Trail of Power",
          rewardText: "+20% Master Sword Power & Din's Ember Seal!",
          text: "Forged in Eldin's living stone fires, Din's radiant Trace tempers every blow you deliver—powerful enough to crack even Ganondorf's Secret Stone!"
        },
        {
          id: "god_trace_nayru",
          tx: 276,
          ty: 238,
          god: "Nayru",
          color: "#58b8ff",
          title: "Trace of Nayru · Oracle Trail of Wisdom",
          rewardText: "+35 Max Energy Battery & Nayru's Oracle Seal!",
          text: "Crystal ripples chime with Nayru's eternal wisdom, expanding your Zonai Battery vessel and illuminating every Demon King illusion in the Depths!"
        },
        {
          id: "god_trace_rauru",
          tx: 204,
          ty: 228,
          god: "Rauru",
          color: "#f4d57a",
          title: "Trace of Rauru & Sonia · Light & Time Seal",
          rewardText: "+1 Heart Container & Tri-God Sanctuary Seal!",
          text: "Where Hyrule's first King and Queen walked the Ring Ruins, their lingering Light and Time Trace mends your vitality and binds the ancient Trails of Gods together!"
        }
      ];
      tracesOfGods.forEach((tr) => {
        clearFlatPad(tr.tx, tr.ty, 3, tr.id === "god_trace_din" ? TILE.VOLCANIC : TILE.FLOOR);
        map.props.push({
          id: tr.id,
          type: "god_trace",
          god: tr.god,
          color: tr.color,
          title: tr.title,
          rewardText: tr.rewardText,
          text: tr.text,
          x: (tr.tx + 0.5) * TILE_SIZE,
          y: (tr.ty + 0.5) * TILE_SIZE,
          collected: false
        });
      });

      // 7. Three Master Sword Shard Altars (in Deepwood NW, Eldin Crater NE, Gerudo Dunes SW)
      clearFlatPad(54, 52, 5, TILE.FLOOR);
      map.props.push({
        id: "shard_forest",
        type: "sword_shard",
        shardName: "Master Sword Shard I (Courage)",
        bossId: "boss_forest",
        x: 54.5 * TILE_SIZE,
        y: 52.5 * TILE_SIZE,
        collected: false
      });
      clearFlatPad(314, 46, 5, TILE.VOLCANIC);
      map.props.push({
        id: "shard_eldin",
        type: "sword_shard",
        shardName: "Master Sword Shard II (Power)",
        bossId: "boss_eldin",
        x: 314.5 * TILE_SIZE,
        y: 46.5 * TILE_SIZE,
        collected: false
      });
      clearFlatPad(42, 318, 5, TILE.SAND);
      map.props.push({
        id: "shard_gerudo",
        type: "sword_shard",
        shardName: "Master Sword Shard III (Wisdom)",
        bossId: "boss_gerudo",
        x: 42.5 * TILE_SIZE,
        y: 318.5 * TILE_SIZE,
        collected: false
      });

      // 8. Shrines, Pots, Ore Veins & Chests positioned safely around each plaza
      const shrineCoords = [
        [187, 173, "hyrule_shrine_field"],
        [233, 245, "hyrule_shrine_kakariko"],
        [85, 71, "hyrule_shrine_forest"],
        [293, 75, "hyrule_shrine_eldin"],
        [301, 255, "hyrule_shrine_zora"],
        [79, 285, "hyrule_shrine_gerudo"],
        [273, 307, "hyrule_shrine_hateno"],
        [47, 111, "hyrule_shrine_rito"]
      ];
      shrineCoords.forEach(([sx, sy, id]) => {
        clearFlatPad(sx, sy, 2, TILE.FLOOR);
        map.props.push({
          id,
          type: "shrine",
          x: (sx + 0.5) * TILE_SIZE,
          y: (sy + 0.5) * TILE_SIZE,
          used: false
        });
      });

      const chestCoords = [
        [173, 187, "chest_hy_field", "Lookout Arsenal: Soldier's Broadsword, 50 Rupees & 2 Hearty Apples!", { rupees: 50, items: { soldiers_broadsword: 1, hearty_apple: 2 } }],
        [219, 258, "chest_hy_kakariko", "Sheikah Vault: Spiked Moblin Club, Fairy Tonic & 60 Rupees!", { rupees: 60, items: { spiked_moblin_club: 1, fairy_tonic: 1 } }],
        [71, 85, "chest_hy_forest", "Forest Relic: +1 Heart Container, Boko Bow & 50 Rupees!", { rupees: 50, arrows: 15, items: { boko_bow: 1 }, heartContainer: true }],
        [279, 89, "chest_hy_eldin", "Goron Vault: Construct Bow, Charge Elixir & 80 Rupees!", { rupees: 80, arrows: 15, items: { construct_bow: 1, energizing_elixir: 1 } }],
        [287, 269, "chest_hy_zora", "Zora Pearl Cache: +1 Heart Container, Mighty Zonaite Shield & 80 Rupees!", { rupees: 80, items: { zonai_wing_shield: 1 }, heartContainer: true }],
        [65, 299, "chest_hy_gerudo", "Gerudo Armory: Royal Hyrulean Bow, Fairy Tonic & 100 Rupees!", { rupees: 100, arrows: 18, items: { royal_bow: 1, fairy_tonic: 1 } }],
        [259, 321, "chest_hy_hateno", "Hateno Treasure: +1 Heart Container, Royal Broadsword & 90 Rupees!", { rupees: 90, items: { royal_broadsword: 1 }, heartContainer: true }],
        [33, 125, "chest_hy_rito", "Rito Nest Vault: Swallow Bow, 2 Fairy Tonics & 100 Rupees!", { rupees: 100, arrows: 20, items: { swallow_bow: 1, fairy_tonic: 2 } }],
        [31, 276, "chest_pyramid_sunburst", "Sunburst Pyramid Cache: Royal Guard Shield & 120 Rupees!", { rupees: 120, items: { royal_shield: 1, fairy_tonic: 1 } }],
        [96, 333, "chest_pyramid_colossus", "Colossus Tomb Vault: Royal Broadsword, +1 Heart Container & 150 Rupees!", { rupees: 150, items: { royal_broadsword: 1, golden_apple: 1 }, heartContainer: true }]
      ];
      chestCoords.forEach(([cx, cy, id, rewardText, rewards]) => {
        map.props.push({
          id,
          type: "chest",
          x: (cx + 0.5) * TILE_SIZE,
          y: (cy + 0.5) * TILE_SIZE,
          opened: false,
          rewardText,
          rewards
        });
      });

      // Scattered pots & ore veins along hills & roads
      for (let i = 0; i < 56; i++) {
        const px = 18 + Math.floor(this.hash(i, 71) * 324);
        const py = 18 + Math.floor(this.hash(i, 99) * 324);
        const t = map.getTile(px, py);
        if (t === TILE.FOREST_GRASS || t === TILE.SAND || t === TILE.VOLCANIC || t === TILE.HIGHLAND || t === TILE.SNOW || t === TILE.FLOOR) {
          map.props.push({
            id: `hy_ore_${i}`,
            type: i % 2 === 0 ? "ore" : "pot",
            x: (px + 0.5) * TILE_SIZE,
            y: (py + 0.5) * TILE_SIZE,
            broken: false
          });
        }
      }

      map.baseTiles = map.tiles.map((r) => r.slice());
    },

    createHyruleEnemies(map) {
      const { TILE, TILE_SIZE } = window.ZeldaMap;
      const LM = this.LANDMARKS;
      const list = [];
      const add = (id, kind, tx, ty, extra = {}) => {
        const x = (tx + 0.5) * TILE_SIZE;
        const y = (ty + 0.5) * TILE_SIZE;
        const defs = {
          evermean: { radius: 15, hp: 22, speed: 106, dmg: 5, disguised: true },
          bokoblin: { radius: 13, hp: 16, speed: 112, dmg: 4 },
          moblin: { radius: 17, hp: 34, speed: 98, dmg: 7 },
          horriblin: { radius: 14, hp: 24, speed: 126, dmg: 5 },
          lizalfos: { radius: 13, hp: 23, speed: 144, dmg: 5, rangedKind: "water_bolt", fireRate: 2.3 },
          gibdo: { radius: 14, hp: 28, speed: 92, dmg: 6, armored: true },
          keese: { radius: 11, hp: 7, speed: 154, dmg: 3, flies: true },
          aerocuda: { radius: 15, hp: 15, speed: 166, dmg: 4, flies: true },
          like_like: { radius: 16, hp: 30, speed: 34, dmg: 6, armored: true, rangedKind: "fireball", fireRate: 2.4 },
          gloom_spawn: { radius: 19, hp: 44, speed: 122, dmg: 8 },
          lynel: { radius: 22, hp: 115, speed: 134, dmg: 9, rangedKind: "fireball", fireRate: 1.9 },
          chuchu: { radius: 12, hp: 10, speed: 96, dmg: 3 },
          shard_boss: { radius: 22, hp: 86, speed: 114, dmg: 7, fireRate: 1.85 }
        };
        const d = defs[kind] || defs.bokoblin;
        list.push({
          id,
          kind,
          x,
          y,
          vx: 0,
          vy: 0,
          radius: d.radius,
          hp: extra.hp || d.hp,
          maxHp: extra.hp || d.hp,
          speed: extra.speed || d.speed,
          dmg: extra.dmg || d.dmg,
          flies: Boolean(d.flies),
          disguised: Boolean(d.disguised),
          armored: Boolean(d.armored),
          rangedKind: extra.rangedKind || d.rangedKind || null,
          fireRate: extra.fireRate || d.fireRate || 0,
          fireTimer: 1.5,
          hitFlash: 0,
          stunTimer: 0,
          windupTimer: 0,
          castTimer: 0,
          attackCooldown: 0,
          ...extra
        });
      };

      // 3 Towering Shard Guardians + Regional White/Silver Lynels & Pyramid/Gloom Ambushes!
      add("boss_forest", "shard_boss", 54, 56, { bossName: "Evermean Elder", bossColor: "#58d46e", rangedKind: "gloom_orb", fireRate: 2.0, hp: 92 });
      add("boss_eldin", "shard_boss", 314, 50, { bossName: "Igneo Stone Golem", bossColor: "#ff9e44", rangedKind: "fireball", fireRate: 1.75, hp: 98 });
      add("boss_gerudo", "shard_boss", 42, 313, { bossName: "Sand Gibdo Queen", bossColor: "#f8e05a", rangedKind: "gloom_orb", fireRate: 1.6, hp: 102 });
      add("hy_lynel_north", "lynel", 152, 112, { bossName: "White-Maned Lynel", bossColor: "#ff5c7c" });
      add("hy_lynel_gerudo", "lynel", 104, 294, { bossName: "Silver Canyon Lynel", bossColor: "#ff7ae6", hp: 130, dmg: 10 });
      add("hy_lynel_lanayru", "lynel", 308, 198, { bossName: "Silver Peak Lynel", bossColor: "#ff7ae6", hp: 130, dmg: 10 });
      add("hy_pyr_guard1", "gibdo", 92, 330, { elite: true, hp: 40, dmg: 7 });
      add("hy_pyr_guard2", "moblin", 36, 272, { elite: true, hp: 46, dmg: 8 });
      add("hy_gloom_west", "gloom_spawn", 168, 82, { bossName: "Gloom Hands", bossColor: "#ff2e5c" });
      add("hy_gloom_east", "gloom_spawn", 192, 82, { bossName: "Gloom Hands", bossColor: "#ff2e5c" });
      // Guardians watching the 4 Sacred Traces of Gods Altars!
      add("hy_trace_guard_1", "moblin", 109, 90);
      add("hy_trace_guard_2", "like_like", 269, 80);
      add("hy_trace_guard_3", "lizalfos", 279, 240);
      add("hy_trace_guard_4", "horriblin", 207, 230);

      // Scattered Evermean ambush trees across forests & roads
      const evermeanSpots = [
        [146, 146], [130, 128], [112, 108], [96, 92], [88, 70], [66, 68],
        [156, 200], [202, 224], [164, 218], [112, 174], [136, 160],
        [232, 208], [254, 232], [104, 122], [194, 136], [248, 294], [58, 102],
        [140, 250], [220, 168]
      ];
      evermeanSpots.forEach(([ex, ey], idx) => {
        const t = map.getTile(ex, ey);
        if (t !== TILE.WATER && t !== TILE.LAVA && t !== TILE.CHASM && t !== TILE.TREE) {
          add(`hy_evermean_${idx}`, "evermean", ex, ey);
        }
      });

      // Regional TotK Monsters across Hyrule's fields, forests, mountains, desert & volcanic ridges
      for (let i = 0; i < 145; i++) {
        const tx = 16 + Math.floor(this.hash(i, 31) * 328);
        const ty = 16 + Math.floor(this.hash(i, 57) * 328);
        if (
          Math.hypot(tx - LM.lookout.tx, ty - LM.lookout.ty) < 20 ||
          Math.hypot(tx - LM.kakariko.tx, ty - LM.kakariko.ty) < 16 ||
          Math.hypot(tx - LM.forest.tx, ty - LM.forest.ty) < 16 ||
          Math.hypot(tx - LM.goron.tx, ty - LM.goron.ty) < 16 ||
          Math.hypot(tx - LM.zora.tx, ty - LM.zora.ty) < 16 ||
          Math.hypot(tx - LM.gerudo.tx, ty - LM.gerudo.ty) < 16 ||
          Math.hypot(tx - LM.hateno.tx, ty - LM.hateno.ty) < 16 ||
          Math.hypot(tx - LM.rito.tx, ty - LM.rito.ty) < 16 ||
          Math.hypot(tx - LM.stable.tx, ty - LM.stable.ty) < 12
        ) {
          continue;
        }
        const t = map.getTile(tx, ty);
        if (t === TILE.WATER || t === TILE.LAVA || t === TILE.CHASM || t === TILE.WALL || t === TILE.TREE) {
          continue;
        }
        let kind = "bokoblin";
        if (t === TILE.SAND) kind = i % 3 === 0 ? "gibdo" : i % 3 === 1 ? "lizalfos" : "moblin";
        else if (t === TILE.VOLCANIC) kind = i % 4 === 0 ? "like_like" : i % 4 === 1 ? "moblin" : i % 4 === 2 ? "keese" : "horriblin";
        else if (t === TILE.SNOW || t === TILE.HIGHLAND) kind = i % 4 === 0 ? "aerocuda" : i % 4 === 1 ? "moblin" : i % 4 === 2 ? "lizalfos" : "horriblin";
        else if (tx < 130 && ty < 150) kind = i % 3 === 0 ? "aerocuda" : i % 3 === 1 ? "horriblin" : "bokoblin";
        else if (tx > 224 && ty > 194) kind = i % 3 === 0 ? "lizalfos" : i % 3 === 1 ? "like_like" : "moblin";
        else if (i % 7 === 0) kind = "moblin";
        else if (i % 6 === 0) kind = "horriblin";
        else if (i % 5 === 0) kind = "aerocuda";
        else if (i % 4 === 0) kind = "chuchu";

        const distFromLookout = Math.hypot(tx - LM.lookout.tx, ty - LM.lookout.ty);
        const elite = (kind === "bokoblin" || kind === "moblin" || kind === "lizalfos") && (i % 5 === 0 || distFromLookout > 135);
        const tierBoost = distFromLookout > 140 ? 1.45 : distFromLookout > 90 ? 1.2 : 1.0;
        const baseD = defs[kind] || defs.bokoblin;
        add(
          `hy_mob_${i}`,
          kind,
          tx,
          ty,
          elite
            ? {
                hp: Math.round(baseD.hp * 1.45 * tierBoost),
                dmg: Math.round((baseD.dmg + 2) * (distFromLookout > 140 ? 1.2 : 1)),
                speed: baseD.speed + 12,
                elite: true
              }
            : {
                hp: Math.round(baseD.hp * tierBoost),
                dmg: baseD.dmg + (distFromLookout > 140 ? 1 : 0)
              }
        );
      }

      return list;
    },

    buildDepthsFinale(map) {
      const { TILE, TILE_SIZE } = window.ZeldaMap;
      map.width = 44;
      map.height = 44;
      map.region = "depth_finale";
      map.props = [];
      map.npcs = [];
      map.towers = [];
      map.terraTimers.clear();
      map.gloomBarrierCoords = [];
      map.gateCoords = [];
      map.tiles = Array.from({ length: 44 }, () => Array(44).fill(TILE.WALL));

      // Entry Sanctum landing (y 33..40)
      map.fillRect(17, 33, 26, 40, TILE.FLOOR);
      map.fillRect(20, 35, 23, 38, TILE.DAIS);
      // Gloom Chasm Bridge puzzle requiring Terraform Bridges & Pillar tactics!
      map.fillRect(19, 28, 24, 32, TILE.CHASM);
      map.fillRect(21, 30, 22, 30, TILE.BRIDGE);
      // Mid-Gauntlet Plaza (y 19..27)
      map.fillRect(13, 19, 30, 27, TILE.FLOOR);
      map.setTile(16, 22, TILE.PILLAR);
      map.setTile(27, 22, TILE.PILLAR);
      map.fillRect(19, 22, 24, 24, TILE.GLOOM);
      // Obsidian Gatehouse Corridor (y 15..18)
      map.fillRect(19, 15, 24, 18, TILE.FLOOR);
      // Grand Demon King Final Sanctum Arena (y 3..14, x 10..33)
      map.fillRect(10, 3, 33, 14, TILE.FLOOR);
      map.fillRect(19, 4, 24, 6, TILE.DAIS);
      map.setTile(14, 7, TILE.PILLAR);
      map.setTile(29, 7, TILE.PILLAR);
      map.setTile(14, 11, TILE.PILLAR);
      map.setTile(29, 11, TILE.PILLAR);
      map.baseTiles = map.tiles.map((r) => r.slice());

      [
        [18, 34], [25, 34], [14, 20], [29, 20], [11, 5], [32, 5], [11, 13], [32, 13]
      ].forEach(([bx, by], idx) => {
        map.props.push({ id: `fin_brazier_${idx}`, type: "brazier", x: (bx + 0.5) * TILE_SIZE, y: (by + 0.5) * TILE_SIZE, lit: true, gloomTint: true });
      });

      map.props.push({
        id: "fin_shrine",
        type: "shrine",
        x: 21.5 * TILE_SIZE,
        y: 34.5 * TILE_SIZE,
        used: false
      });
      map.props.push({
        id: "chest_fin_supply",
        type: "chest",
        x: 15.5 * TILE_SIZE,
        y: 25.5 * TILE_SIZE,
        opened: false,
        rewardText: "Sanctum Relief: 2 Fairy Tonics & Zonai Charge Elixir!",
        rewards: { rupees: 100, items: { fairy_tonic: 2, energizing_elixir: 1 } }
      });
    },

    createDepthsEnemies(map) {
      const { TILE_SIZE } = window.ZeldaMap;
      const list = [];
      const add = (id, kind, tx, ty, hp, dmg, spd, extra = {}) => {
        list.push({
          id, kind, x: (tx + 0.5) * TILE_SIZE, y: (ty + 0.5) * TILE_SIZE,
          vx: 0, vy: 0, radius: 14, hp, maxHp: hp, speed: spd, dmg,
          flies: kind === "keese", disguised: false, armored: kind === "gibdo",
          hitFlash: 0, stunTimer: 0, attackCooldown: 0, ...extra
        });
      };
      add("fin_con_1", "captain_construct", 18, 24, 28, 5, 108);
      add("fin_con_2", "captain_construct", 25, 24, 28, 5, 108);
      add("fin_liz_1", "lizalfos", 16, 20, 22, 5, 142, { rangedKind: "water_bolt", fireRate: 2.3 });
      add("fin_gib_1", "gibdo", 27, 20, 26, 6, 95);
      add("fin_hor_1", "horriblin", 20, 21, 24, 5, 122);
      add("fin_mob_1", "moblin", 23, 21, 32, 6, 94);
      add("fin_like_1", "like_like", 15, 23, 26, 5, 32, { armored: true, rangedKind: "fireball", fireRate: 2.6 });
      add("fin_gloom_arena", "gloom_spawn", 21, 13, 38, 7, 118, { bossName: "Sanctum Gloom Hands", bossColor: "#ff2e5c" });
      add("fin_keese_1", "keese", 19, 12, 8, 3, 155);
      add("fin_keese_2", "keese", 24, 12, 8, 3, 155);
      void map;
      return list;
    },

    getShrineVariant(shrineId = "") {
      // Great Sky Islands use two dedicated Wing/Bow/Updraft Shrines playable without Master Sword powers
      if (shrineId === "sky_shrine_north") return 0;
      if (shrineId === "sky_shrine_east") return 2;
      let acc = 0;
      for (let i = 0; i < shrineId.length; i++) {
        acc = (acc * 31 + shrineId.charCodeAt(i)) >>> 0;
      }
      return acc % 4;
    },

    buildShrineTrial(map, meta = {}) {
      const { TILE, TILE_SIZE } = window.ZeldaMap;
      const S = 30;
      map.width = S;
      map.height = S;
      map.region = "shrine_trial";
      map.props = [];
      map.npcs = [];
      map.towers = [];
      map.terraTimers.clear();
      map.gloomBarrierCoords = [];
      map.gateCoords = [];
      map.tiles = Array.from({ length: S }, () => Array(S).fill(TILE.WALL));

      const variant = this.getShrineVariant(meta.shrineId || "trial");
      meta.shrineVariant = variant;

      // Entry Foyer (south) + Sealed Sanctum Gate (y=9, x 13..16) + Blessing Sanctum (north)
      map.fillRect(11, 22, 18, 27, TILE.FLOOR);
      map.fillRect(13, 24, 16, 26, TILE.DAIS);
      map.fillRect(13, 10, 16, 11, TILE.FLOOR);
      for (let gx = 13; gx <= 16; gx++) {
        map.setTile(gx, 9, TILE.GATE);
        map.gateCoords.push([gx, 9]);
      }
      map.fillRect(11, 3, 18, 8, TILE.FLOOR);
      map.fillRect(13, 4, 16, 6, TILE.DAIS);

      const braziers = [[12, 23], [17, 23], [12, 4], [17, 4]];
      const updrafts = [];

      if (variant === 0) {
        // Variant 0: Conduit Wind & Bow Trial (Shoot Crystal Runes OR glide updrafts — 100% unobstructed sightlines)
        map.fillRect(4, 12, 25, 20, TILE.CHASM);
        map.fillRect(12, 11, 17, 21, TILE.FLOOR);
        map.fillRect(4, 14, 7, 17, TILE.DAIS);
        map.fillRect(22, 14, 25, 17, TILE.DAIS);
        map.setTile(12, 13, TILE.PILLAR);
        map.setTile(17, 13, TILE.PILLAR);
        map.setTile(12, 19, TILE.PILLAR);
        map.setTile(17, 19, TILE.PILLAR);
        braziers.push([5, 14], [24, 14]);
        updrafts.push([9.5, 15.5], [20.0, 15.5]);
        map.props.push({ id: "shr_hint", type: "tablet", x: 14.5 * TILE_SIZE, y: 21.5 * TILE_SIZE, title: "Conduit Wind & Bow Trial", text: "Wide chasms seal both Runes! Shoot them across the abyss with your Bow (hold [G] or [Tab] + Click), OR spread Wings [Space] over the Wind Updrafts to strike them directly!" });
        map.props.push({ id: "shr_sw_west", type: "dungeon_switch", label: "West Conduit Rune", x: 5.5 * TILE_SIZE, y: 15.5 * TILE_SIZE, activated: false });
        map.props.push({ id: "shr_sw_east", type: "dungeon_switch", label: "East Conduit Rune", x: 23.5 * TILE_SIZE, y: 15.5 * TILE_SIZE, activated: false });
      } else if (variant === 1) {
        // Variant 1: Cracked Vault & Construct Proving Grounds
        map.fillRect(4, 12, 25, 20, TILE.FLOOR);
        map.fillRect(13, 18, 16, 21, TILE.WATER);
        map.fillRect(14, 18, 15, 21, TILE.BRIDGE);
        map.setTile(9, 14, TILE.CRACKED_ROCK);
        map.setTile(9, 15, TILE.CRACKED_ROCK);
        map.setTile(9, 16, TILE.CRACKED_ROCK);
        map.setTile(20, 14, TILE.CRACKED_ROCK);
        map.setTile(20, 15, TILE.CRACKED_ROCK);
        map.setTile(20, 16, TILE.CRACKED_ROCK);
        braziers.push([5, 13], [24, 13]);
        updrafts.push([14.5, 19.5]);
        map.props.push({ id: "shr_hint", type: "tablet", x: 14.5 * TILE_SIZE, y: 21.5 * TILE_SIZE, title: "Cracked Vault Trial", text: "Shatter the Cracked Stone barricades with Bombs/Smash [Q/R] or a heavy Boulder Breaker—or flank through the open north & south side corridors to activate both Rune Switches!" });
        map.props.push({ id: "shr_sw_west", type: "dungeon_switch", label: "West Vault Rune", x: 6.5 * TILE_SIZE, y: 15.5 * TILE_SIZE, activated: false });
        map.props.push({ id: "shr_sw_east", type: "dungeon_switch", label: "East Vault Rune", x: 23.5 * TILE_SIZE, y: 15.5 * TILE_SIZE, activated: false });
      } else if (variant === 2) {
        // Variant 2: Magma & Gale Wing Crossing Trial
        map.fillRect(4, 12, 25, 20, TILE.LAVA);
        map.fillRect(13, 18, 16, 21, TILE.DAIS);
        map.fillRect(8, 16, 11, 18, TILE.DAIS);
        map.fillRect(18, 16, 21, 18, TILE.DAIS);
        map.fillRect(5, 13, 8, 15, TILE.FLOOR);
        map.fillRect(21, 13, 24, 15, TILE.FLOOR);
        map.fillRect(12, 11, 17, 14, TILE.FLOOR);
        map.fillRect(13, 14, 16, 17, TILE.BRIDGE);
        braziers.push([6, 13], [23, 13]);
        updrafts.push([12.0, 17.0], [17.5, 17.0], [8.5, 15.0], [21.0, 15.0]);
        map.props.push({ id: "shr_hint", type: "tablet", x: 14.5 * TILE_SIZE, y: 21.5 * TILE_SIZE, title: "Magma & Gale Wing Trial", text: "Spread your Wings [Space] and ride the glowing Wind Updrafts from dais to dais across the magma, OR trigger both Rune Switches cleanly with your Bow [G / Tab]!" });
        map.props.push({ id: "shr_sw_west", type: "dungeon_switch", label: "West Magma Rune", x: 6.5 * TILE_SIZE, y: 14.0 * TILE_SIZE, activated: false });
        map.props.push({ id: "shr_sw_east", type: "dungeon_switch", label: "East Magma Rune", x: 22.5 * TILE_SIZE, y: 14.0 * TILE_SIZE, activated: false });
      } else {
        // Variant 3: Miasma & Tide Mirror Labyrinth
        map.fillRect(4, 12, 25, 20, TILE.FLOOR);
        map.fillRect(7, 13, 11, 19, TILE.GLOOM);
        map.fillRect(18, 13, 22, 19, TILE.WATER);
        map.fillRect(4, 14, 6, 18, TILE.DAIS);
        map.fillRect(23, 14, 25, 18, TILE.DAIS);
        map.setTile(14, 14, TILE.PILLAR);
        map.setTile(15, 17, TILE.PILLAR);
        braziers.push([5, 13], [24, 13]);
        updrafts.push([9.0, 16.0], [20.0, 16.0]);
        map.props.push({ id: "shr_hint", type: "tablet", x: 14.5 * TILE_SIZE, y: 21.5 * TILE_SIZE, title: "Miasma & Tide Trial", text: "Awaken all 3 Rune Switches! Ride Wind Updrafts with Wings [Space], flank along the outer stone corridors, or loose Arrows [G / Tab] across the chamber!" });
        map.props.push({ id: "shr_sw_west", type: "dungeon_switch", label: "Miasma Wing Rune", x: 5.5 * TILE_SIZE, y: 16.0 * TILE_SIZE, activated: false });
        map.props.push({ id: "shr_sw_east", type: "dungeon_switch", label: "Tidal Wing Rune", x: 24.5 * TILE_SIZE, y: 16.0 * TILE_SIZE, activated: false });
        map.props.push({ id: "shr_sw_mid", type: "dungeon_switch", label: "Center Crown Rune", x: 14.5 * TILE_SIZE, y: 12.5 * TILE_SIZE, activated: false });
      }

      map.baseTiles = map.tiles.map((r) => r.slice());
      braziers.forEach(([bx, by], idx) => {
        map.props.push({ id: `shr_br_${idx}`, type: "brazier", x: (bx + 0.5) * TILE_SIZE, y: (by + 0.5) * TILE_SIZE, lit: true });
      });
      updrafts.forEach(([ux, uy], idx) => {
        map.props.push({ id: `shr_upd_${idx}`, type: "updraft", x: ux * TILE_SIZE, y: uy * TILE_SIZE });
      });
      [[12, 24], [17, 24], [13, 22], [16, 22]].forEach(([px, py], idx) => {
        map.props.push({ id: `shr_pot_${idx}`, type: "pot", x: (px + 0.5) * TILE_SIZE, y: (py + 0.5) * TILE_SIZE, broken: false });
      });

      const shrineWeapons = [
        { item: { zonai_saber: 1 }, name: "Mighty Zonaite Sword" },
        { item: { boulder_breaker: 1 }, name: "Goron Boulder Breaker" },
        { item: { royal_bow: 1 }, name: "Royal Hyrulean Bow" },
        { item: { feathered_edge: 1, zonai_wing_shield: 1 }, name: "Feathered Edge & Shield" }
      ][variant];
      map.props.push({
        id: `chest_shrine_${meta.shrineId || "trial"}`,
        type: "chest",
        x: 15.5 * TILE_SIZE,
        y: 6.5 * TILE_SIZE,
        opened: false,
        rewardText: `Shrine Relic Vault: ${shrineWeapons.name}, Golden Apple & 90 Rupees!`,
        rewards: { rupees: 90, arrows: 12, items: { golden_apple: 1, ...shrineWeapons.item } }
      });
      map.props.push({
        id: "shrine_blessing_altar",
        type: "blessing_altar",
        shrineId: meta.shrineId || "",
        x: 14.5 * TILE_SIZE,
        y: 4.8 * TILE_SIZE
      });
      map.props.push({
        id: "shrine_exit_portal",
        type: "dungeon_exit_portal",
        x: 14.5 * TILE_SIZE,
        y: 25.5 * TILE_SIZE
      });
    },

    createShrineEnemies(map) {
      const { TILE_SIZE } = window.ZeldaMap;
      const v = (map.meta && map.meta.shrineVariant) || 0;
      const e = [
        { id: "shr_e1", kind: "soldier_construct", x: 14.0 * TILE_SIZE, y: 16.5 * TILE_SIZE, vx: 0, vy: 0, radius: 14, hp: 22, maxHp: 22, speed: 102, dmg: 4, hitFlash: 0, stunTimer: 0, attackCooldown: 0 },
        { id: "shr_e2", kind: "captain_construct", x: 15.5 * TILE_SIZE, y: 12.5 * TILE_SIZE, vx: 0, vy: 0, radius: 16, hp: 36, maxHp: 36, speed: 100, dmg: 5, rangedKind: v === 2 ? "fireball" : "gloom_orb", fireRate: 2.3, fireTimer: 1.4, hitFlash: 0, stunTimer: 0, attackCooldown: 0 }
      ];
      if (v >= 1) {
        e.push({ id: "shr_e3", kind: "keese", x: 14.5 * TILE_SIZE, y: 11.5 * TILE_SIZE, vx: 0, vy: 0, radius: 11, hp: 10, maxHp: 10, speed: 155, dmg: 4, flies: true, hitFlash: 0, stunTimer: 0, attackCooldown: 0 });
      }
      return e;
    },

    buildTempleDungeon(map, dungeonKey, meta = {}) {
      const { TILE, TILE_SIZE } = window.ZeldaMap;
      const S = 44;
      map.width = S;
      map.height = S;
      map.region = dungeonKey;
      map.props = [];
      map.npcs = [];
      map.towers = [];
      map.terraTimers.clear();
      map.gloomBarrierCoords = [];
      map.gateCoords = [];
      map.tiles = Array.from({ length: S }, () => Array(S).fill(TILE.WALL));

      const floorT = dungeonKey === "dungeon_fire" ? TILE.VOLCANIC : dungeonKey === "dungeon_lightning" ? TILE.SAND : dungeonKey === "dungeon_forest" ? TILE.FOREST_GRASS : TILE.FLOOR;
      const hazardT = dungeonKey === "dungeon_fire" ? TILE.LAVA : dungeonKey === "dungeon_forest" ? TILE.WATER : TILE.CHASM;

      // 1. Entry Hall (south)
      map.fillRect(17, 34, 26, 40, floorT);
      map.fillRect(20, 36, 23, 39, TILE.DAIS);
      // 2. Central Hub Hall & Hazard Corridors
      map.fillRect(14, 18, 29, 33, floorT);
      map.fillRect(19, 24, 24, 26, hazardT);
      map.fillRect(21, 24, 22, 26, TILE.BRIDGE);
      // 3. West Wing + East Wing
      map.fillRect(4, 19, 13, 28, floorT);
      map.fillRect(30, 19, 39, 28, floorT);
      map.setTile(10, 22, TILE.CRACKED_ROCK);
      map.setTile(33, 22, TILE.CRACKED_ROCK);
      // 4. Sealed Temple Sanctum Gate (y = 15, x 19..24)
      map.fillRect(19, 15, 24, 17, floorT);
      for (let gx = 19; gx <= 24; gx++) {
        map.setTile(gx, 15, TILE.GATE);
        map.gateCoords.push([gx, 15]);
      }
      // 5. Boss Inner Sanctum (north)
      map.fillRect(12, 4, 31, 14, floorT);
      map.fillRect(19, 5, 24, 8, TILE.DAIS);
      map.setTile(15, 7, TILE.PILLAR);
      map.setTile(28, 7, TILE.PILLAR);
      map.setTile(15, 11, TILE.PILLAR);
      map.setTile(28, 11, TILE.PILLAR);
      map.baseTiles = map.tiles.map((r) => r.slice());

      [
        [18, 35], [25, 35], [15, 19], [28, 19], [13, 5], [30, 5], [13, 13], [30, 13]
      ].forEach(([bx, by], idx) => {
        map.props.push({ id: `dgn_br_${idx}`, type: "brazier", x: (bx + 0.5) * TILE_SIZE, y: (by + 0.5) * TILE_SIZE, lit: true, gloomTint: dungeonKey === "dungeon_fire" });
      });

      if (dungeonKey === "dungeon_wind") {
        [[21.5, 25], [8.5, 24], [35.5, 24]].forEach(([ux, uy], i) => {
          map.props.push({ id: `dgn_up_${i}`, type: "updraft", x: ux * TILE_SIZE, y: uy * TILE_SIZE });
        });
      }

      map.props.push({ id: "dgn_sw_west", type: "dungeon_switch", label: "West Temple Lock", x: 6.5 * TILE_SIZE, y: 23.5 * TILE_SIZE, activated: false });
      map.props.push({ id: "dgn_sw_east", type: "dungeon_switch", label: "East Temple Lock", x: 37.5 * TILE_SIZE, y: 23.5 * TILE_SIZE, activated: false });
      map.props.push({ id: "dgn_sw_north", type: "dungeon_switch", label: "Sanctum Seal Lock", x: 21.5 * TILE_SIZE, y: 19.5 * TILE_SIZE, activated: false });

      const dgnLoot = {
        dungeon_wind: { w1: { feathered_edge: 1 }, w2: { great_eagle_bow: 1 }, label1: "Feathered Edge", label2: "Great Eagle Bow (3x)" },
        dungeon_fire: { w1: { spiked_moblin_club: 1 }, w2: { boulder_breaker: 1 }, label1: "Moblin Skull Club", label2: "Goron Boulder Breaker" },
        dungeon_lightning: { w1: { royal_shield: 1 }, w2: { scimitar_of_seven: 1 }, label1: "Royal Guard Shield", label2: "Scimitar of the Seven" },
        dungeon_forest: { w1: { zonai_saber: 1 }, w2: { royal_broadsword: 1 }, label1: "Mighty Zonaite Sword", label2: "Royal Broadsword" }
      }[dungeonKey] || { w1: { soldiers_broadsword: 1 }, w2: { royal_bow: 1 }, label1: "Soldier's Broadsword", label2: "Royal Bow" };

      map.props.push({
        id: `chest_${dungeonKey}_1`,
        type: "chest",
        x: 6.5 * TILE_SIZE,
        y: 20.5 * TILE_SIZE,
        opened: false,
        rewardText: `Temple Vault: ${dgnLoot.label1}, Golden Apple & 85 Rupees!`,
        rewards: { rupees: 85, arrows: 15, items: { golden_apple: 1, courser_honey: 2, ...dgnLoot.w1 } }
      });
      map.props.push({
        id: `chest_${dungeonKey}_2`,
        type: "chest",
        x: 37.5 * TILE_SIZE,
        y: 20.5 * TILE_SIZE,
        opened: false,
        rewardText: `Champion Relic: ${dgnLoot.label2}, Fairy Tonic & 120 Rupees!`,
        rewards: { rupees: 120, arrows: 20, items: { rock_roast: 2, fairy_tonic: 1, ...dgnLoot.w2 } }
      });
      map.props.push({
        id: `dungeon_cook_${dungeonKey}`,
        type: "cooking_pot",
        x: 24.5 * TILE_SIZE,
        y: 35.5 * TILE_SIZE
      });
      map.props.push({
        id: "dungeon_exit_portal",
        type: "dungeon_exit_portal",
        title: meta.title || "Return to Hyrule",
        x: 21.5 * TILE_SIZE,
        y: 39.5 * TILE_SIZE
      });
    },

    createDungeonEnemies(map, dungeonKey) {
      const { TILE_SIZE } = window.ZeldaMap;
      void map;
      const list = [];
      const add = (id, kind, tx, ty, hp, dmg, spd, extra = {}) => {
        list.push({
          id, kind, x: (tx + 0.5) * TILE_SIZE, y: (ty + 0.5) * TILE_SIZE,
          vx: 0, vy: 0, radius: kind === "shard_boss" ? 22 : 15, hp, maxHp: hp, speed: spd, dmg,
          flies: kind === "keese" || kind === "aerocuda", disguised: false, armored: kind === "gibdo" || kind === "like_like",
          hitFlash: 0, stunTimer: 0, windupTimer: 0, castTimer: 0, attackCooldown: 0, ...extra
        });
      };
      add("dgn_mob_w", dungeonKey === "dungeon_lightning" ? "gibdo" : "moblin", 8, 24, 34, 6, 102);
      add("dgn_mob_e", dungeonKey === "dungeon_fire" ? "like_like" : "lizalfos", 35, 24, 32, 6, 124, { rangedKind: "fireball", fireRate: 2.2 });
      add("dgn_con_c", "captain_construct", 21, 21, 42, 7, 114, { rangedKind: "gloom_orb", fireRate: 2.1 });
      add("dgn_fl_1", dungeonKey === "dungeon_wind" ? "aerocuda" : "horriblin", 17, 29, 24, 5, 142);

      if (dungeonKey === "dungeon_wind") {
        add("boss_temple_wind", "shard_boss", 21, 7, 105, 8, 126, { bossName: "Colgera · Stormwind Scourge", bossColor: "#68f0c8", rangedKind: "gloom_orb", fireRate: 1.65 });
      } else if (dungeonKey === "dungeon_fire") {
        add("boss_temple_fire", "shard_boss", 21, 7, 115, 8, 114, { bossName: "Marbled Gohma · Eldin Lord", bossColor: "#ff7a3c", rangedKind: "fireball", fireRate: 1.55 });
      } else if (dungeonKey === "dungeon_lightning") {
        add("boss_temple_lightning", "shard_boss", 21, 7, 112, 8, 122, { bossName: "Queen Gibdo Ascendant", bossColor: "#ffe05a", rangedKind: "gloom_orb", fireRate: 1.5 });
      } else {
        add("boss_temple_forest", "shard_boss", 21, 7, 108, 8, 116, { bossName: "Mucktorok Elder · Deepwood", bossColor: "#58d46e", rangedKind: "water_bolt", fireRate: 1.65 });
      }
      return list;
    },

    CAVE_SPECS: {
      cave_sky_hollow: { title: "Sky Mining Pit Cavern", floor: "FLOOR", hazard: "CHASM", lootText: "Ancient Zonai Arsenal: Mighty Zonaite Sword, Zonaite Bow & +1 Heart Container!", rewards: { rupees: 95, arrows: 16, heartContainer: true, items: { zonai_saber: 1, construct_bow: 1 } }, boss: ["captain_construct", "Forge Captain III", "#4ff2c4", 44] },
      cave_hebra_grotto: { title: "Hebra Frozen Peak Cavern", floor: "SNOW", hazard: "WATER", lootText: "Hebra Cryo Vault: Feathered Edge, Swallow Bow & +1 Heart Container!", rewards: { rupees: 120, arrows: 20, heartContainer: true, items: { feathered_edge: 1, swallow_bow: 1 } }, boss: ["moblin", "Silver-Horn Frost Moblin", "#8ae8ff", 56] },
      cave_eldin_caldera: { title: "Eldin Obsidian Deep Cavern", floor: "VOLCANIC", hazard: "LAVA", lootText: "Goron Core Vault: Boulder Breaker & Mighty Obsidian Shield!", rewards: { rupees: 140, heartContainer: true, items: { boulder_breaker: 1, zonai_wing_shield: 1 } }, boss: ["like_like", "Molten Elder Like-Like", "#ff7a3c", 62] },
      cave_kakariko_well: { title: "Kakariko Ring Abyssal Cavern", floor: "FLOOR", hazard: "GLOOM", lootText: "Sheikah Crypt Stash: Royal Broadsword & Construct Bow!", rewards: { rupees: 130, arrows: 18, items: { royal_broadsword: 1, construct_bow: 1, fairy_tonic: 1 } }, boss: ["gloom_spawn", "Abyssal Gloom Hands", "#ff2e5c", 64] },
      cave_deepwood_root: { title: "Deepwood Hollow Sanctuary", floor: "FOREST_GRASS", hazard: "GLOOM", lootText: "Ancient Wind Armory: Great Eagle Bow (3x) & Golden Apples!", rewards: { rupees: 150, arrows: 25, items: { great_eagle_bow: 1, golden_apple: 2 } }, boss: ["evermean", "Primeval Root Evermean", "#58d46e", 60] },
      cave_gerudo_tomb: { title: "Gerudo Pyramid Inner Crypt", floor: "SAND", hazard: "CHASM", lootText: "Pharaoh's Armory: Scimitar of the Seven & Royal Guard Shield!", rewards: { rupees: 165, items: { scimitar_of_seven: 1, royal_shield: 1, fairy_tonic: 1 } }, boss: ["gibdo", "Royal Mummy Gibdo", "#f8e05a", 68] },
      cave_lanayru_chasm: { title: "Mount Lanayru Crystal Depths", floor: "HIGHLAND", hazard: "WATER", lootText: "Savage Lynel Hoard: Savage Lynel Crusher & Savage Lynel Bow (3x)!", rewards: { rupees: 220, arrows: 30, heartContainer: true, items: { lynel_crusher: 1, savage_lynel_bow: 1 } }, boss: ["lynel", "Armored Cavern Lynel", "#ff5c7c", 138] }
    },

    buildCaveDungeon(map, caveKey, meta = {}) {
      const { TILE, TILE_SIZE } = window.ZeldaMap;
      const spec = this.CAVE_SPECS[caveKey] || this.CAVE_SPECS.cave_kakariko_well;
      const W = 38;
      const H = 34;
      map.width = W;
      map.height = H;
      map.region = caveKey;
      map.props = [];
      map.npcs = [];
      map.towers = [];
      map.terraTimers.clear();
      map.gloomBarrierCoords = [];
      map.gateCoords = [];
      map.tiles = Array.from({ length: H }, () => Array(W).fill(TILE.WALL));

      const floorT = TILE[spec.floor] ?? TILE.FLOOR;
      const hazT = TILE[spec.hazard] ?? TILE.CHASM;

      // Carve organic undulating multi-chamber cavern path from South Entry (19, 30) to North Boss Vault (19, 6)
      for (let y = 3; y < H - 2; y++) {
        for (let x = 3; x < W - 3; x++) {
          const dEntry = Math.hypot(x - 19, y - 28);
          const dCenter = Math.hypot(x - 19, y - 17);
          const dWest = Math.hypot(x - 8.5, y - 16);
          const dEast = Math.hypot(x - 29.5, y - 16);
          const dVault = Math.hypot(x - 19, y - 7);
          const wobble = (this.hash(x + W, y) - 0.5) * 1.4;
          if (
            dEntry < 5.2 + wobble ||
            dCenter < 7.2 + wobble ||
            dWest < 4.8 + wobble ||
            dEast < 4.8 + wobble ||
            dVault < 6.4 + wobble ||
            (Math.abs(x - 19) <= 2 && y >= 6 && y <= 29) ||
            (Math.abs(y - 16) <= 2 && x >= 7 && x <= 30)
          ) {
            map.tiles[y][x] = floorT;
          }
        }
      }

      // Central underground hazard moat + bridge & secret Cracked Rock Chamber East
      map.fillRect(15, 20, 23, 21, hazT);
      map.fillRect(18, 20, 20, 21, TILE.BRIDGE);
      map.setTile(16, 14, TILE.PILLAR);
      map.setTile(22, 14, TILE.PILLAR);
      map.setTile(25, 15, TILE.CRACKED_ROCK);
      map.setTile(25, 16, TILE.CRACKED_ROCK);
      map.setTile(25, 17, TILE.CRACKED_ROCK);
      map.fillRect(17, 5, 21, 7, TILE.DAIS);
      map.baseTiles = map.tiles.map((r) => r.slice());

      [
        [16, 28], [22, 28], [14, 15], [24, 15], [15, 5], [23, 5]
      ].forEach(([bx, by], idx) => {
        map.props.push({ id: `cav_br_${idx}`, type: "brazier", x: (bx + 0.5) * TILE_SIZE, y: (by + 0.5) * TILE_SIZE, lit: true, gloomTint: spec.hazard === "GLOOM" || spec.hazard === "LAVA" });
      });

      [[14, 18], [24, 18], [8, 15], [30, 15], [17, 4], [21, 4]].forEach(([cx, cy], idx) => {
        map.props.push({ id: `cav_cry_${idx}`, type: "crystal", x: (cx + 0.5) * TILE_SIZE, y: (cy + 0.5) * TILE_SIZE });
      });
      [[7, 17], [9, 14], [28, 14], [30, 18], [15, 8], [23, 8]].forEach(([ox, oy], idx) => {
        map.props.push({ id: `cav_ore_${idx}`, type: "ore", x: (ox + 0.5) * TILE_SIZE, y: (oy + 0.5) * TILE_SIZE, broken: false });
      });

      map.props.push({
        id: `chest_${caveKey}_west`,
        type: "chest",
        x: 8.5 * TILE_SIZE,
        y: 16.5 * TILE_SIZE,
        opened: false,
        rewardText: "Cavern Miner's Stash: +2 Golden Apples, Charge Elixir & 75 Rupees!",
        rewards: { rupees: 75, arrows: 12, items: { golden_apple: 2, energizing_elixir: 1 } }
      });
      map.props.push({
        id: `chest_${caveKey}_east`,
        type: "chest",
        x: 30.5 * TILE_SIZE,
        y: 16.5 * TILE_SIZE,
        opened: false,
        rewardText: "Cracked Wall Cache: Fairy Tonic & 95 Rupees!",
        rewards: { rupees: 95, items: { fairy_tonic: 1, mighty_banana: 2 } }
      });
      map.props.push({
        id: `chest_${caveKey}_boss`,
        type: "chest",
        x: 19.5 * TILE_SIZE,
        y: 5.5 * TILE_SIZE,
        opened: false,
        rewardText: spec.lootText,
        rewards: spec.rewards
      });
      map.props.push({
        id: "dungeon_exit_portal",
        type: "dungeon_exit_portal",
        title: `Exit ${meta.title || spec.title}`,
        x: 19.5 * TILE_SIZE,
        y: 30.5 * TILE_SIZE
      });
    },

    createCaveEnemies(map, caveKey) {
      const { TILE_SIZE } = window.ZeldaMap;
      void map;
      const spec = this.CAVE_SPECS[caveKey] || this.CAVE_SPECS.cave_kakariko_well;
      const list = [];
      const add = (id, kind, tx, ty, hp, dmg, spd, extra = {}) => {
        list.push({
          id, kind, x: (tx + 0.5) * TILE_SIZE, y: (ty + 0.5) * TILE_SIZE,
          vx: 0, vy: 0, radius: kind === "lynel" || extra.bossName ? 21 : 14, hp, maxHp: hp, speed: spd, dmg,
          flies: kind === "keese", disguised: kind === "evermean", armored: kind === "gibdo" || kind === "like_like",
          hitFlash: 0, stunTimer: 0, windupTimer: 0, castTimer: 0, attackCooldown: 0, ...extra
        });
      };
      add("cav_m1", "horriblin", 16, 17, 26, 5, 130);
      add("cav_m2", "keese", 22, 17, 10, 4, 160);
      add("cav_mw", "bokoblin", 9, 15, 24, 5, 124, { elite: true });
      add("cav_me", spec.hazard === "LAVA" ? "like_like" : "lizalfos", 29, 15, 34, 6, 118, { rangedKind: spec.hazard === "LAVA" ? "fireball" : "water_bolt", fireRate: 2.2 });
      const [bKind, bName, bCol, bHp] = spec.boss;
      add("cav_boss", bKind, 19, 8, bHp, 7, 118, {
        bossName: bName,
        bossColor: bCol,
        rangedKind: spec.hazard === "LAVA" ? "fireball" : "gloom_orb",
        fireRate: 1.85
      });
      return list;
    }
  };
})();
