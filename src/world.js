(function () {
  "use strict";

  window.ZeldaWorld = {
    HYRULE_SIZE: 240,

    // Fast deterministic spatial hash in [0, 1)
    hash(x, y) {
      let n = Math.imul(x, 374761393) + Math.imul(y, 668265263);
      n = (n ^ (n >>> 13)) * 1274126177;
      return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
    },

    buildHyruleOverworld(map) {
      const { TILE, TILE_SIZE } = window.ZeldaMap;
      const S = this.HYRULE_SIZE;
      map.width = S;
      map.height = S;
      map.region = "hyrule";
      map.props = [];
      map.npcs = [];
      map.towers = [];
      map.terraTimers.clear();
      map.gloomBarrierCoords = [];
      map.gateCoords = [];

      // Initialize Hyrule Field base grass (using SKY_GRASS or FLOOR? Let's use FOREST_GRASS/FLOOR/SAND/VOLCANIC)
      map.tiles = Array.from({ length: S }, () => Array(S).fill(TILE.FOREST_GRASS));

      // 1. Biome Shaping across 240x240 Hyrule (inspired by Tears of the Kingdom map!)
      for (let y = 0; y < S; y++) {
        for (let x = 0; x < S; x++) {
          // Outer mountain border wall
          if (x <= 2 || y <= 2 || x >= S - 3 || y >= S - 3) {
            map.tiles[y][x] = TILE.WALL;
            continue;
          }

          const n = this.hash(x, y);
          const n2 = Math.sin(x * 0.055) * 8 + Math.cos(y * 0.055) * 8;

          // North-East: Eldin Volcano & Scorched Lands (x > 142, y < 95)
          if (x + n2 * 0.7 > 145 && y - n2 * 0.6 < 95) {
            map.tiles[y][x] = TILE.VOLCANIC;
            continue;
          }

          // South-West: Gerudo Desert & Sand Dunes (x < 96, y > 142)
          if (x + n2 * 0.6 < 96 && y + n2 * 0.6 > 142) {
            map.tiles[y][x] = TILE.SAND;
            continue;
          }

          // North-West: Great Hyrule / Deepwood Forest (x < 95, y < 98)
          if (x < 95 && y < 98) {
            map.tiles[y][x] = TILE.FOREST_GRASS;
            if (n > 0.86 && Math.hypot(x - 52, y - 52) > 15 && Math.hypot(x - 38, y - 34) > 10) {
              map.tiles[y][x] = TILE.TREE;
            }
            continue;
          }

          // East / South-East: Lanayru Wetlands & Zora River basin (x > 148, y > 125)
          if (x > 152 && y > 130) {
            const riverDist = Math.abs(y - (175 + Math.sin(x * 0.08) * 14));
            if (riverDist < 3.5 && Math.hypot(x - 196, y - 175) > 12) {
              map.tiles[y][x] = TILE.WATER;
            } else {
              map.tiles[y][x] = TILE.FOREST_GRASS;
            }
            continue;
          }

          // Hyrule Field scattered trees & rocky outcrops
          if (n > 0.965 && Math.hypot(x - 120, y - 120) > 22) {
            map.tiles[y][x] = TILE.TREE;
          }
        }
      }

      // 2. Winding Zora / Hylia River crossing central-east Hyrule
      for (let x = 90; x < 225; x++) {
        const ry = Math.round(135 + Math.sin(x * 0.06) * 10);
        for (let dy = -1; dy <= 1; dy++) {
          if (map.inBounds(x, ry + dy)) {
            map.tiles[ry + dy][x] = TILE.WATER;
          }
        }
      }

      // Eldin Lava Moat & River near Shard #2 (North-East)
      for (let x = 160; x < 224; x++) {
        const ly = Math.round(42 + Math.cos(x * 0.09) * 6);
        for (let dy = -1; dy <= 1; dy++) {
          if (map.inBounds(x, ly + dy) && Math.hypot(x - 190, ly - 54) > 10) {
            map.tiles[ly + dy][x] = TILE.LAVA;
          }
        }
      }
      // Stepping bridge across Eldin Lava toward Crater Shrine
      map.fillRect(204, 38, 206, 48, TILE.BRIDGE);

      // 3. Central Hyrule Castle Chasm (North Center: 120, 46)
      for (let y = 36; y <= 56; y++) {
        for (let x = 110; x <= 130; x++) {
          const d = Math.hypot(x - 120, y - 46);
          if (d < 6) map.tiles[y][x] = TILE.CHASM;
          else if (d < 9.5) map.tiles[y][x] = TILE.GLOOM;
          else if (d < 13) map.tiles[y][x] = TILE.FLOOR;
        }
      }

      // 4. Carve Cobblestone Roads connecting all Villages & Lookout Landing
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

      carveRoad(120, 120, 52, 52);   // Lookout Landing -> Korok / Deepwood Grove
      carveRoad(120, 120, 190, 54);  // Lookout Landing -> Goron City
      carveRoad(120, 120, 148, 168); // Lookout Landing -> Kakariko Village
      carveRoad(148, 168, 196, 175); // Kakariko -> Zora's Domain
      carveRoad(120, 120, 48, 192);  // Lookout Landing -> Gerudo Town
      carveRoad(120, 120, 120, 62);  // Lookout Landing -> Hyrule Castle Approach

      // 5. Build 6 Iconic Villages / Strongholds & Skyview Fast Travel Towers
      const buildPlaza = (cx, cy, radius, floorTile, towerId, towerName) => {
        for (let y = cy - radius; y <= cy + radius; y++) {
          for (let x = cx - radius; x <= cx + radius; x++) {
            if (!map.inBounds(x, y)) continue;
            if (Math.hypot(x - cx, y - cy) <= radius) {
              map.tiles[y][x] = Math.hypot(x - cx, y - cy) <= 3.2 ? TILE.DAIS : floorTile;
            }
          }
        }
        // Corner Lanterns (Braziers)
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

        // Skyview Travel Pad / Tower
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

      buildPlaza(120, 120, 11, TILE.FLOOR, "lookout", "Lookout Landing");
      buildPlaza(148, 168, 9, TILE.FLOOR, "kakariko", "Kakariko Village");
      buildPlaza(52, 52, 9, TILE.FOREST_GRASS, "forest", "Deepwood Korok Grove");
      buildPlaza(190, 54, 9, TILE.VOLCANIC, "goron", "Goron City");
      buildPlaza(196, 175, 9, TILE.DAIS, "zora", "Zora's Domain");
      buildPlaza(48, 192, 9, TILE.SAND, "gerudo", "Gerudo Town");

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
      addNpc("purah", "Purah", "Director of Lookout Landing", "🔭", "#ff88a8", 118, 118, {
        questId: "purah_survey",
        unlockSage: "purah",
        text: "Link!! You made it down from the Sky Islands! Take this Purah Pad Battery Overcharge (+40 Max Energy) and track the 3 Master Sword Shards in Deepwood, Eldin, and Gerudo!"
      });
      addNpc("robbie", "Robbie", "Ancient Tech Researcher", "🔧", "#6ad9ff", 123, 119, {
        shop: true,
        text: "Welcome to Lookout Landing Outpost! Need supplies for your Hyrule expedition?"
      });
      addNpc("josha", "Josha", "Depths Scholar", "📜", "#f4d57a", 121, 123, {
        text: "The Chasm north of here near Hyrule Castle radiates intense Gloom. Reforge all 3 Master Sword Shards before descending after Princess Zelda!"
      });

      // Kakariko Village NPCs
      addNpc("paya", "Paya", "Sheikah Village Chief", "👁", "#a7b4ff", 146, 167, {
        questId: "kakariko_ruins",
        unlockSage: "paya",
        unlockSecondSage: "sonia",
        text: "Master Link! The Ring Ruins echoed with Queen Sonia's golden light when you arrived. Take our Sheikah Shadow Step & Sonia's Vow of Time!"
      });
      addNpc("kakariko_shop", "Olivio", "Kakariko Provisioner", "🛒", "#42e88b", 151, 169, {
        shop: true,
        text: "Fresh Hearty Apples and Fairy Tonics from Kakariko's hills!"
      });

      // Deepwood Korok Grove NPCs
      addNpc("hestu", "Hestu", "Spirit of the Woods", "🪇", "#80f28b", 50, 51, {
        questId: "hestu_grove",
        text: "Shalaka! Look out for Evermean trees pretending to be normal pines in the woods! Beyond the northwest clearing lies a gleaming Master Sword Shard!"
      });

      // Goron City NPCs
      addNpc("bludo", "Boss Bludo", "Goron Elder", "🪨", "#ff9e44", 188, 53, {
        text: "Goro! Glad to see Yunobo's partner! Watch the lava northeast—an Igneo Stone Golem guards a glowing shard near the crater!"
      });
      addNpc("goron_shop", "Rogaro", "Goron Quarry Merchant", "🛒", "#ffb44d", 193, 55, {
        shop: true,
        text: "Hot rock-roasted Apples and Charge Elixirs, goro!"
      });

      // Zora's Domain NPCs
      addNpc("yona", "Lady Yona", "Zora Steward & Ally", "💧", "#6ad9ff", 194, 174, {
        questId: "zora_waters",
        unlockSage: "yona",
        text: "Link, welcome to Zora's Domain! My Tide of Renewal vow will bolster all your Spirit Summons across Hyrule!"
      });
      addNpc("dorephan", "King Dorephan", "King of the Zora", "🔱", "#58b8ff", 198, 173, {
        text: "Sidon spoke highly of your courage in the depths. Our domain stands firmly behind you in your search for Princess Zelda."
      });

      // Gerudo Town NPCs
      addNpc("buliara", "Buliara", "Gerudo Captain", "⚔️", "#f8e05a", 46, 191, {
        text: "Voe—Master Link! A towering Gibdo Queen lurks in the western desert shrine, guarding one of the Master Sword's lost shards!"
      });
      addNpc("gerudo_shop", "Saula", "Gerudo Oasis Merchant", "🛒", "#ffd885", 51, 193, {
        shop: true,
        text: "Sav'aaq! Stock up on Tonics and Elixirs before braving the desert!"
      });

      // 7. Three Master Sword Shard Altars (in Deepwood NW, Eldin Crater NE, Gerudo Dunes SW)
      map.props.push({
        id: "shard_forest",
        type: "sword_shard",
        shardName: "Master Sword Shard I (Courage)",
        bossId: "boss_forest",
        x: 36.5 * TILE_SIZE,
        y: 34.5 * TILE_SIZE,
        collected: false
      });
      map.props.push({
        id: "shard_eldin",
        type: "sword_shard",
        shardName: "Master Sword Shard II (Power)",
        bossId: "boss_eldin",
        x: 208.5 * TILE_SIZE,
        y: 30.5 * TILE_SIZE,
        collected: false
      });
      map.props.push({
        id: "shard_gerudo",
        type: "sword_shard",
        shardName: "Master Sword Shard III (Wisdom)",
        bossId: "boss_gerudo",
        x: 28.5 * TILE_SIZE,
        y: 210.5 * TILE_SIZE,
        collected: false
      });

      // 8. Shrines, Pots, Ore Veins, Chests & Koroks across Hyrule
      const shrineCoords = [
        [126, 114, "hyrule_shrine_field"],
        [152, 162, "hyrule_shrine_kakariko"],
        [56, 46, "hyrule_shrine_forest"],
        [195, 48, "hyrule_shrine_eldin"],
        [200, 170, "hyrule_shrine_zora"],
        [53, 187, "hyrule_shrine_gerudo"]
      ];
      shrineCoords.forEach(([sx, sy, id]) => {
        map.props.push({
          id,
          type: "shrine",
          x: (sx + 0.5) * TILE_SIZE,
          y: (sy + 0.5) * TILE_SIZE,
          used: false
        });
      });

      const chestCoords = [
        [114, 124, "chest_hy_field", "Lookout Cache: 50 Rupees & 2 Hearty Apples!", { rupees: 50, items: { hearty_apple: 2 } }],
        [142, 173, "chest_hy_kakariko", "Sheikah Cache: Fairy Tonic & 60 Rupees!", { rupees: 60, items: { fairy_tonic: 1 } }],
        [45, 58, "chest_hy_forest", "Forest Relic: +1 Heart Container & 50 Rupees!", { rupees: 50, heartContainer: true }],
        [184, 58, "chest_hy_eldin", "Goron Vault: Zonai Charge Elixir & 80 Rupees!", { rupees: 80, items: { energizing_elixir: 1 } }],
        [202, 181, "chest_hy_zora", "Zora Pearl Cache: +1 Heart Container & 80 Rupees!", { rupees: 80, heartContainer: true }],
        [42, 198, "chest_hy_gerudo", "Gerudo Armory: Fairy Tonic & 100 Rupees!", { rupees: 100, items: { fairy_tonic: 1 } }]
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

      // Scattered pots & ore veins along roads & villages
      for (let i = 0; i < 36; i++) {
        const px = 20 + Math.floor(this.hash(i, 71) * 200);
        const py = 20 + Math.floor(this.hash(i, 99) * 200);
        const t = map.getTile(px, py);
        if (t === TILE.FOREST_GRASS || t === TILE.SAND || t === TILE.VOLCANIC || t === TILE.FLOOR) {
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
      const list = [];
      const add = (id, kind, tx, ty, extra = {}) => {
        const x = (tx + 0.5) * TILE_SIZE;
        const y = (ty + 0.5) * TILE_SIZE;
        const defs = {
          evermean: { radius: 15, hp: 10, speed: 84, dmg: 3, disguised: true },
          bokoblin: { radius: 13, hp: 9, speed: 96, dmg: 3 },
          lizalfos: { radius: 13, hp: 11, speed: 124, dmg: 3 },
          gibdo: { radius: 14, hp: 14, speed: 78, dmg: 4 },
          keese: { radius: 11, hp: 4, speed: 130, dmg: 2, flies: true },
          chuchu: { radius: 12, hp: 5, speed: 80, dmg: 2 },
          shard_boss: { radius: 20, hp: 36, speed: 94, dmg: 4 }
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
          hp: d.hp,
          maxHp: d.hp,
          speed: d.speed,
          dmg: d.dmg,
          flies: Boolean(d.flies),
          disguised: Boolean(d.disguised),
          hitFlash: 0,
          stunTimer: 0,
          attackCooldown: 0,
          ...extra
        });
      };

      // 3 Shard Guardians!
      add("boss_forest", "shard_boss", 36, 37, { bossTitle: "Evermean Elder", bossColor: "#58d46e" });
      add("boss_eldin", "shard_boss", 208, 33, { bossTitle: "Igneo Stone Golem", bossColor: "#ff9e44" });
      add("boss_gerudo", "shard_boss", 28, 207, { bossTitle: "Sand Gibdo Queen", bossColor: "#f8e05a" });

      // Scattered Evermean ambush trees across forests & roads (classic Tears of the Kingdom surprise!)
      const evermeanSpots = [
        [98, 98], [88, 86], [76, 74], [64, 62], [60, 48], [44, 46],
        [104, 134], [134, 152], [110, 144], [75, 118], [92, 108],
        [156, 138], [172, 154], [70, 82], [130, 92]
      ];
      evermeanSpots.forEach(([ex, ey], idx) => {
        if (map.getTile(ex, ey) !== TILE.WATER && map.getTile(ex, ey) !== TILE.LAVA) {
          add(`hy_evermean_${idx}`, "evermean", ex, ey);
        }
      });

      // Regional monsters across Hyrule's fields, wetlands, volcano, and desert
      for (let i = 0; i < 60; i++) {
        const tx = 18 + Math.floor(this.hash(i, 31) * 204);
        const ty = 18 + Math.floor(this.hash(i, 57) * 204);
        // Keep villages safe
        if (
          Math.hypot(tx - 120, ty - 120) < 16 ||
          Math.hypot(tx - 148, ty - 168) < 13 ||
          Math.hypot(tx - 52, ty - 52) < 13 ||
          Math.hypot(tx - 190, ty - 54) < 13 ||
          Math.hypot(tx - 196, ty - 175) < 13 ||
          Math.hypot(tx - 48, ty - 192) < 13
        ) {
          continue;
        }
        const t = map.getTile(tx, ty);
        if (t === TILE.WATER || t === TILE.LAVA || t === TILE.CHASM || t === TILE.WALL || t === TILE.TREE) {
          continue;
        }
        let kind = "bokoblin";
        if (t === TILE.SAND) kind = i % 2 === 0 ? "gibdo" : "lizalfos";
        else if (t === TILE.VOLCANIC) kind = i % 3 === 0 ? "keese" : "bokoblin";
        else if (tx > 150 && ty > 130) kind = "lizalfos";
        else if (i % 5 === 0) kind = "chuchu";
        else if (i % 4 === 0) kind = "keese";

        add(`hy_mob_${i}`, kind, tx, ty);
      }

      return list;
    }
  };
})();
