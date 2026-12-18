(function () {
  "use strict";

  const TILE = {
    FLOOR: 0,
    WALL: 1,
    WATER: 2,
    CHASM: 3,
    BRIDGE: 4,
    PILLAR: 5,
    CRACKED_ROCK: 6,
    GLOOM: 7,
    DAIS: 8,
    GATE: 9,
    GLOOM_BARRIER: 10,
    SKY_VOID: 11,
    SKY_GRASS: 12,
    SKY_TREE: 13,
    LAVA: 14,
    SAND: 15,
    ROAD: 16,
    FOREST_GRASS: 17,
    VOLCANIC: 18,
    TREE: 19,
    SNOW: 20,
    HIGHLAND: 21
  };

  const TILE_SIZE = 44;

  class CavernMap {
    constructor(region = "cavern", meta = null) {
      this.width = 42;
      this.height = 36;
      this.region = region;
      this.meta = meta || {};
      this.tiles = [];
      this.baseTiles = [];
      this.terraTimers = new Map();
      this.props = [];
      this.npcs = [];
      this.towers = [];
      this.gloomBarrierCoords = [];
      this.gateCoords = [];
      this.minimapCanvas = null;
      this.minimapCtx = null;
      this.terraRevision = 0;

      if (region === "sky_islands") {
        this.buildSkyIslands();
      } else if (region === "hyrule") {
        window.ZeldaWorld.buildHyruleOverworld(this);
      } else if (region === "depth_finale") {
        window.ZeldaWorld.buildDepthsFinale(this);
      } else if (region === "shrine_trial") {
        window.ZeldaWorld.buildShrineTrial(this, this.meta);
      } else if (region.startsWith("dungeon_")) {
        window.ZeldaWorld.buildTempleDungeon(this, region, this.meta);
      } else if (region.startsWith("cave_")) {
        window.ZeldaWorld.buildCaveDungeon(this, region, this.meta);
      } else {
        this.buildStartingCavern();
      }
      this.buildMinimapCache();
    }

    key(tx, ty) {
      return `${tx},${ty}`;
    }

    inBounds(tx, ty) {
      return tx >= 0 && ty >= 0 && tx < this.width && ty < this.height;
    }

    getTile(tx, ty) {
      if (!this.inBounds(tx, ty)) {
        return this.region === "sky_islands" ? TILE.SKY_VOID : TILE.WALL;
      }
      return this.tiles[ty][tx];
    }

    setTile(tx, ty, type, animate = false) {
      if (!this.inBounds(tx, ty)) return;
      this.tiles[ty][tx] = type;
      this.terraRevision += 1;
      if (animate) {
        this.terraTimers.set(this.key(tx, ty), 1.0);
      }
      this.updateMinimapPixel(tx, ty);
    }

    isSolid(tx, ty) {
      const t = this.getTile(tx, ty);
      return (
        t === TILE.WALL ||
        t === TILE.PILLAR ||
        t === TILE.CRACKED_ROCK ||
        t === TILE.GLOOM_BARRIER ||
        t === TILE.GATE ||
        t === TILE.SKY_TREE ||
        t === TILE.TREE
      );
    }

    isWalkableForLink(tx, ty) {
      const t = this.getTile(tx, ty);
      return (
        t === TILE.FLOOR ||
        t === TILE.BRIDGE ||
        t === TILE.DAIS ||
        t === TILE.GLOOM ||
        t === TILE.SKY_GRASS ||
        t === TILE.SAND ||
        t === TILE.ROAD ||
        t === TILE.FOREST_GRASS ||
        t === TILE.VOLCANIC ||
        t === TILE.SNOW ||
        t === TILE.HIGHLAND
      );
    }

    isBlockingProjectile(tx, ty) {
      const t = this.getTile(tx, ty);
      return (
        t === TILE.WALL ||
        t === TILE.PILLAR ||
        t === TILE.CRACKED_ROCK ||
        t === TILE.GLOOM_BARRIER ||
        t === TILE.SKY_TREE ||
        t === TILE.TREE
      );
    }

    fillRect(x1, y1, x2, y2, type) {
      for (let y = y1; y <= y2; y++) {
        for (let x = x1; x <= x2; x++) {
          if (this.inBounds(x, y)) this.tiles[y][x] = type;
        }
      }
    }

    buildSkyIslands() {
      this.region = "sky_islands";
      this.width = 84;
      this.height = 70;
      this.tiles = Array.from({ length: this.height }, () =>
        Array(this.width).fill(TILE.SKY_VOID)
      );
      this.props = [];
      this.terraTimers.clear();
      this.gloomBarrierCoords = [];
      this.gateCoords = [];

      // 1. Central Awakening Sky Island (x 15..27, y 15..24)
      this.fillRect(15, 15, 27, 24, TILE.SKY_GRASS);
      this.fillRect(18, 17, 24, 21, TILE.FLOOR);
      this.fillRect(19, 18, 23, 20, TILE.DAIS);
      this.fillRect(16, 21, 17, 22, TILE.WATER);
      this.setTile(16, 16, TILE.SKY_TREE);
      this.setTile(26, 16, TILE.SKY_TREE);
      this.setTile(16, 23, TILE.SKY_TREE);
      this.setTile(26, 23, TILE.SKY_TREE);

      // 2. North Sky Isle — Shrine of Memories (x 16..26, y 4..10)
      this.fillRect(16, 4, 26, 10, TILE.SKY_GRASS);
      this.fillRect(19, 5, 23, 8, TILE.DAIS);
      this.setTile(17, 5, TILE.SKY_TREE);
      this.setTile(25, 5, TILE.SKY_TREE);
      this.setTile(17, 9, TILE.SKY_TREE);
      this.setTile(25, 9, TILE.SKY_TREE);

      // 3. East Sky Isle — Zonai Forge Outpost (x 31..43, y 14..23)
      this.fillRect(31, 14, 43, 23, TILE.SKY_GRASS);
      this.fillRect(33, 16, 41, 21, TILE.FLOOR);
      this.fillRect(36, 17, 40, 19, TILE.DAIS);
      this.setTile(35, 17, TILE.CRACKED_ROCK);
      this.setTile(35, 18, TILE.CRACKED_ROCK);
      this.setTile(35, 19, TILE.CRACKED_ROCK);
      this.setTile(32, 15, TILE.SKY_TREE);
      this.setTile(32, 21, TILE.SKY_TREE);

      // 4. West Sky Isle — Overlook Grove & Far-West Timber Crag
      this.fillRect(3, 15, 11, 22, TILE.SKY_GRASS);
      this.fillRect(4, 17, 9, 20, TILE.FLOOR);
      this.setTile(4, 16, TILE.SKY_TREE);
      this.setTile(10, 16, TILE.SKY_TREE);
      this.setTile(4, 21, TILE.SKY_TREE);
      this.setTile(10, 21, TILE.SKY_TREE);

      this.fillRect(3, 29, 12, 41, TILE.SKY_GRASS);
      this.fillRect(5, 31, 10, 39, TILE.HIGHLAND);
      this.fillRect(6, 33, 9, 37, TILE.DAIS);
      this.setTile(4, 30, TILE.SKY_TREE);
      this.setTile(11, 30, TILE.SKY_TREE);
      this.setTile(4, 39, TILE.SKY_TREE);

      // 5. South Sky Isle — Skyforge Arena (x 14..28, y 27..35)
      this.fillRect(14, 27, 28, 35, TILE.SKY_GRASS);
      this.fillRect(16, 28, 26, 33, TILE.FLOOR);
      this.fillRect(20, 29, 22, 31, TILE.DAIS);
      this.setTile(15, 28, TILE.SKY_TREE);
      this.setTile(27, 28, TILE.SKY_TREE);
      this.setTile(15, 33, TILE.SKY_TREE);
      this.setTile(27, 33, TILE.SKY_TREE);

      // 6. Far-East Floating Sanctuary Archipelago (x 50..77, y 13..28) — Shrine II & Construct Citadel
      this.fillRect(50, 13, 77, 28, TILE.SKY_GRASS);
      this.fillRect(54, 15, 73, 25, TILE.HIGHLAND);
      this.fillRect(61, 16, 71, 22, TILE.FLOOR);
      this.fillRect(66, 17, 70, 20, TILE.DAIS);
      this.setTile(60, 18, TILE.CRACKED_ROCK);
      this.setTile(60, 19, TILE.CRACKED_ROCK);
      this.setTile(63, 16, TILE.PILLAR);
      this.setTile(63, 22, TILE.PILLAR);
      this.setTile(52, 14, TILE.SKY_TREE);
      this.setTile(52, 26, TILE.SKY_TREE);
      this.setTile(75, 14, TILE.SKY_TREE);
      this.setTile(75, 26, TILE.SKY_TREE);

      // 7. North-East Celestial Sky Pyramid Ziggurat (x 50..72, y 2..10)
      this.fillRect(50, 2, 72, 10, TILE.SKY_GRASS);
      this.fillRect(54, 3, 68, 9, TILE.HIGHLAND);
      this.fillRect(57, 4, 65, 8, TILE.DAIS);
      this.fillRect(43, 16, 51, 19, TILE.BRIDGE);

      // 8. South-Central High Sky Sanctum & Wing Runway (x 33..70, y 38..62)
      this.fillRect(33, 38, 70, 60, TILE.SKY_GRASS);
      this.fillRect(37, 40, 66, 57, TILE.FLOOR);
      this.fillRect(40, 42, 50, 50, TILE.HIGHLAND);
      this.fillRect(54, 42, 64, 52, TILE.DAIS);
      this.fillRect(47, 56, 53, 66, TILE.BRIDGE);
      this.fillRect(48, 63, 52, 67, TILE.DAIS);
      this.fillRect(28, 30, 35, 39, TILE.BRIDGE);
      this.fillRect(60, 28, 63, 38, TILE.BRIDGE);
      this.setTile(35, 39, TILE.SKY_TREE);
      this.setTile(68, 39, TILE.SKY_TREE);
      this.setTile(35, 58, TILE.SKY_TREE);
      this.setTile(68, 58, TILE.SKY_TREE);

      this.baseTiles = this.tiles.map((row) => row.slice());

      // Props: Zonai Braziers, Crystals, Pots, Lore Tablets, Caves, Pyramids, Shrines & Sky Chests
      const braziers = [
        [18, 17], [24, 17], [18, 21], [24, 21],
        [19, 8], [23, 8], [33, 16], [33, 20], [9, 17], [9, 20],
        [18, 28], [24, 28], [18, 32], [24, 32],
        [62, 16], [62, 22], [71, 16], [71, 22],
        [49, 64], [51, 64], [55, 43], [63, 43]
      ];
      braziers.forEach(([x, y], idx) => {
        this.props.push({
          id: `sky_brazier_${idx}`,
          type: "brazier",
          x: (x + 0.5) * TILE_SIZE,
          y: (y + 0.5) * TILE_SIZE,
          lit: true,
          gloomTint: false
        });
      });

      const crystals = [[21, 15], [21, 10], [31, 18], [11, 18], [52, 18], [61, 29], [50, 56]];
      crystals.forEach(([x, y], idx) => {
        this.props.push({
          id: `sky_crystal_${idx}`,
          type: "crystal",
          x: (x + 0.5) * TILE_SIZE,
          y: (y + 0.5) * TILE_SIZE
        });
      });

      const pots = [
        [17, 17], [25, 17], [25, 22], [18, 6], [24, 6], [33, 18], [8, 18], [8, 19],
        [56, 17], [56, 22], [41, 44], [61, 47]
      ];
      pots.forEach(([x, y], idx) => {
        this.props.push({
          id: `sky_pot_${idx}`,
          type: "pot",
          x: (x + 0.5) * TILE_SIZE,
          y: (y + 0.5) * TILE_SIZE,
          broken: false
        });
      });

      this.props.push({
        id: "mural_sky_wings",
        type: "tablet",
        x: 21.5 * TILE_SIZE,
        y: 16.5 * TILE_SIZE,
        title: "Sky Temple Dispatch",
        text: "The Great Sky Island Seal locks the descent to Hyrule! Spread your Wings [Space] across the vast Sky Archipelago to conquer BOTH Shrines of Light (North & Far-East Citadel) and earn the Sky Seal!"
      });
      this.props.push({
        id: "mural_sky_memories",
        type: "tablet",
        x: 21.5 * TILE_SIZE,
        y: 8.5 * TILE_SIZE,
        title: "Altar of Restored Memories",
        text: "Your Tears of the Kingdom memories burn bright: Rauru's sacrifice, the Dragon's Tears, and Zelda's vow. Clear the North & Far-East Sky Shrines to unlock the Dive Portal!"
      });
      this.props.push({
        id: "mural_sky_shards",
        type: "tablet",
        x: 34.0 * TILE_SIZE,
        y: 15.5 * TILE_SIZE,
        title: "Hyrule Shard Survey",
        text: "Cross the eastern Sky-Bridge into the Construct Citadel for your second Shrine Seal, or explore the South Sanctum Mining Hollow for Zonai arms!"
      });

      this.props.push({
        id: "chest_sky_center",
        type: "chest",
        x: 25.5 * TILE_SIZE,
        y: 19.5 * TILE_SIZE,
        opened: false,
        rewardText: "Awakening Kit: Old Wooden Bow, 2 Hearty Apples & 40 Rupees!",
        rewards: { rupees: 40, arrows: 18, items: { old_wooden_bow: 1, hearty_apple: 2 } }
      });
      this.props.push({
        id: "chest_sky_north",
        type: "chest",
        x: 21.5 * TILE_SIZE,
        y: 5.5 * TILE_SIZE,
        opened: false,
        rewardText: "Shrine Relic: Traveler's Shield, Fairy Tonic & 100 Rupees!",
        rewards: { rupees: 100, items: { travelers_shield: 1, fairy_tonic: 1 } }
      });
      this.props.push({
        id: "chest_sky_east",
        type: "chest",
        x: 39.5 * TILE_SIZE,
        y: 18.5 * TILE_SIZE,
        opened: false,
        rewardText: "Forge Armory: Traveler's Sword, Charge Elixir & +1 Heart Container!",
        rewards: { rupees: 70, items: { travelers_sword: 1, energizing_elixir: 1 }, heartContainer: true }
      });
      this.props.push({
        id: "chest_sky_west",
        type: "chest",
        x: 5.5 * TILE_SIZE,
        y: 18.5 * TILE_SIZE,
        opened: false,
        rewardText: "Overlook Cache: Spiked Boko Club, 60 Rupees & Hearty Apples!",
        rewards: { rupees: 60, items: { boko_club: 1, hearty_apple: 2 } }
      });
      this.props.push({
        id: "chest_sky_west_crag",
        type: "chest",
        x: 7.5 * TILE_SIZE,
        y: 35.5 * TILE_SIZE,
        opened: false,
        rewardText: "West Crag Stash: Boko Bow, +12 Arrows & 75 Rupees!",
        rewards: { rupees: 75, arrows: 12, items: { boko_bow: 1 } }
      });
      this.props.push({
        id: "chest_sky_south",
        type: "chest",
        x: 21.5 * TILE_SIZE,
        y: 31.8 * TILE_SIZE,
        opened: false,
        rewardText: "Skyforge Vault: Soldier's Broadsword, +1 Heart Container & Fairy Tonic!",
        rewards: { rupees: 100, items: { soldiers_broadsword: 1, fairy_tonic: 1 }, heartContainer: true }
      });
      this.props.push({
        id: "chest_sky_far_east",
        type: "chest",
        x: 70.5 * TILE_SIZE,
        y: 23.5 * TILE_SIZE,
        opened: false,
        rewardText: "Citadel Cache: Construct Bow, Zonai Wing Shield & 110 Rupees!",
        rewards: { rupees: 110, arrows: 16, items: { construct_bow: 1, zonai_wing_shield: 1 } }
      });
      this.props.push({
        id: "chest_sky_pyramid",
        type: "chest",
        x: 61.5 * TILE_SIZE,
        y: 6.5 * TILE_SIZE,
        opened: false,
        rewardText: "Celestial Ziggurat Vault: Feathered Edge & Swallow Bow!",
        rewards: { rupees: 130, arrows: 16, items: { feathered_edge: 1, swallow_bow: 1 } }
      });
      this.props.push({
        id: "chest_sky_sanctum",
        type: "chest",
        x: 59.5 * TILE_SIZE,
        y: 47.5 * TILE_SIZE,
        opened: false,
        rewardText: "Sanctum Runway Vault: Zonai Charge Saber & Golden Apple!",
        rewards: { rupees: 140, items: { zonai_saber: 1, golden_apple: 1 } }
      });

      // Celestial Ziggurat Pyramid Landmark on NE Sky Isle + Mining Hollow Cave Entrance on South Sanctum
      this.props.push({
        id: "sky_pyramid_ne",
        type: "pyramid",
        name: "Celestial Sky Ziggurat",
        scale: 0.72,
        x: 61.5 * TILE_SIZE,
        y: 4.5 * TILE_SIZE
      });
      this.props.push({
        id: "cave_sky_hollow",
        type: "cave_entrance",
        caveKey: "cave_sky_hollow",
        title: "Sky Mining Pit Cavern",
        x: 45.5 * TILE_SIZE,
        y: 46.5 * TILE_SIZE
      });

      // Twin Shrine Blessing Pedestals on North & Far-East Sky Isles
      this.props.push({
        id: "sky_shrine_north",
        type: "shrine",
        x: 21.5 * TILE_SIZE,
        y: 6.5 * TILE_SIZE,
        used: false
      });
      this.props.push({
        id: "sky_shrine_east",
        type: "shrine",
        x: 68.5 * TILE_SIZE,
        y: 18.5 * TILE_SIZE,
        used: false
      });

      // Hidden Korok Sparkles on West Overlook & South Sanctum
      this.props.push({
        id: "sky_korok_west",
        type: "korok",
        x: 6.5 * TILE_SIZE,
        y: 16.5 * TILE_SIZE,
        found: false
      });
      this.props.push({
        id: "sky_korok_sanctum",
        type: "korok",
        x: 56.5 * TILE_SIZE,
        y: 53.5 * TILE_SIZE,
        found: false
      });

      // Wind Updraft Geysers floating in the Sky Gaps (boost Stamina while gliding!)
      const updrafts = [
        [21.5, 12.8], [29.2, 18.5], [13.2, 18.5], [21.5, 25.5],
        [46.5, 17.5], [61.5, 11.2], [7.5, 25.8], [31.5, 34.5], [61.5, 33.0]
      ];
      updrafts.forEach(([ux, uy], idx) => {
        this.props.push({
          id: `updraft_${idx}`,
          type: "updraft",
          x: ux * TILE_SIZE,
          y: uy * TILE_SIZE
        });
      });

      // Zonai Device Dispenser Dome on Awakening Sky Isle & South Runway
      this.props.push({
        id: "sky_zonai_dispenser",
        type: "zonai_dispenser",
        x: 18.8 * TILE_SIZE,
        y: 23.2 * TILE_SIZE
      });
      this.props.push({
        id: "sky_zonai_dispenser_south",
        type: "zonai_dispenser",
        x: 50.5 * TILE_SIZE,
        y: 59.5 * TILE_SIZE
      });

      // Breakable Zonaite / Gold Ore Veins
      const ores = [
        [19, 22], [25, 15], [23, 5], [37, 15], [6, 20], [19, 30],
        [56, 20], [66, 24], [43, 44], [62, 44], [8, 34]
      ];
      ores.forEach(([ox, oy], idx) => {
        this.props.push({
          id: `sky_ore_${idx}`,
          type: "ore",
          x: (ox + 0.5) * TILE_SIZE,
          y: (oy + 0.5) * TILE_SIZE,
          broken: false
        });
      });

      // Sky-to-Hyrule Dive Portals (Awakening Isle & South Runway Overlook — gated by Dual Sky Shrines!)
      this.props.push({
        id: "sky_dive_portal",
        type: "dive_portal",
        x: 21.5 * TILE_SIZE,
        y: 23.2 * TILE_SIZE
      });
      this.props.push({
        id: "sky_dive_portal_runway",
        type: "dive_portal",
        x: 50.5 * TILE_SIZE,
        y: 65.5 * TILE_SIZE
      });
      this.props.push({
        id: "sky_cooking_pot",
        type: "cooking_pot",
        x: 18.5 * TILE_SIZE,
        y: 19.5 * TILE_SIZE
      });
    }

    buildStartingCavern() {
      this.region = "cavern";
      this.tiles = Array.from({ length: this.height }, () =>
        Array(this.width).fill(TILE.WALL)
      );
      this.props = [];
      this.terraTimers.clear();

      // 1. Awakening Chamber (South: x 11..31, y 24..33)
      this.fillRect(11, 24, 31, 33, TILE.FLOOR);
      // Corner chamfers for organic cavern feel
      this.fillRect(11, 24, 12, 25, TILE.WALL);
      this.fillRect(30, 24, 31, 25, TILE.WALL);
      this.fillRect(11, 32, 12, 33, TILE.WALL);
      this.fillRect(30, 32, 31, 33, TILE.WALL);

      // Awakening Dais
      this.fillRect(19, 28, 23, 30, TILE.DAIS);

      // Western Training Nook inside Awakening Chamber
      this.fillRect(12, 29, 14, 31, TILE.FLOOR);

      // 2. Subterranean River separating Awakening Chamber & Central Mural Hall (y 22..23)
      this.fillRect(11, 22, 31, 23, TILE.WATER);
      // Abutment flagstones leading up to broken bridge
      this.setTile(20, 24, TILE.DAIS);
      this.setTile(21, 24, TILE.DAIS);
      this.setTile(22, 24, TILE.DAIS);
      // Keep one stone anchor on south & north bank, middle 2 rows of water wait for Terraform Bridge!
      this.setTile(20, 21, TILE.DAIS);
      this.setTile(21, 21, TILE.DAIS);
      this.setTile(22, 21, TILE.DAIS);

      // 3. Central Hall of Ancient Murals (x 13..29, y 14..21)
      this.fillRect(13, 14, 29, 21, TILE.FLOOR);
      this.fillRect(19, 17, 23, 19, TILE.DAIS);

      // Decorative ancient stone pillars inside Central Hall
      this.setTile(16, 16, TILE.PILLAR);
      this.setTile(26, 16, TILE.PILLAR);

      // 4. West Supply Grotto across a Chasm (x 5..10, y 16..20; chasm at x 11..12)
      this.fillRect(5, 16, 10, 20, TILE.FLOOR);
      this.fillRect(11, 16, 12, 20, TILE.CHASM);
      // Entry path from central hall to chasm edge
      this.fillRect(13, 17, 13, 19, TILE.FLOOR);

      // 5. East Trial Alcove behind Cracked Boulders (x 31..38, y 15..21)
      this.fillRect(31, 15, 38, 21, TILE.FLOOR);
      this.fillRect(30, 17, 30, 19, TILE.FLOOR);
      this.setTile(30, 17, TILE.CRACKED_ROCK);
      this.setTile(30, 18, TILE.CRACKED_ROCK);
      this.setTile(30, 19, TILE.CRACKED_ROCK);
      this.fillRect(34, 17, 36, 19, TILE.DAIS);

      // 6. Corridor North to Abyssal Threshold (x 19..23, y 12..13)
      this.fillRect(19, 12, 23, 13, TILE.FLOOR);
      this.gloomBarrierCoords = [
        [19, 13], [20, 13], [21, 13], [22, 13], [23, 13]
      ];

      // 7. Abyssal Threshold / Opening Awakening & Ganondorf Arena (x 12..30, y 3..11)
      this.fillRect(12, 3, 30, 11, TILE.FLOOR);
      this.fillRect(12, 3, 13, 4, TILE.WALL);
      this.fillRect(29, 3, 30, 4, TILE.WALL);
      this.fillRect(18, 7, 24, 10, TILE.DAIS);

      // Pre-existing Gloom patches near the north darkness
      this.setTile(16, 5, TILE.GLOOM);
      this.setTile(17, 5, TILE.GLOOM);
      this.setTile(25, 5, TILE.GLOOM);
      this.setTile(26, 5, TILE.GLOOM);
      this.setTile(20, 4, TILE.GLOOM);
      this.setTile(22, 4, TILE.GLOOM);

      // North Trial Gate (sealed initially)
      this.gateCoords = [[20, 2], [21, 2], [22, 2]];
      for (const [gx, gy] of this.gateCoords) {
        this.setTile(gx, gy, TILE.GATE);
      }

      // Store base copy for smart terraform reverting
      this.baseTiles = this.tiles.map((row) => row.slice());

      // Populate interactive props
      // Braziers (light sources)
      const brazierSpots = [
        [18, 28], [24, 28], [18, 31], [24, 31],
        [19, 24], [23, 24], [19, 21], [23, 21],
        [15, 15], [27, 15], [15, 10], [27, 10],
        [18, 4], [24, 4], [32, 16], [32, 20]
      ];
      brazierSpots.forEach(([x, y], idx) => {
        this.props.push({
          id: `brazier_${idx}`,
          type: "brazier",
          x: (x + 0.5) * TILE_SIZE,
          y: (y + 0.5) * TILE_SIZE,
          lit: true,
          gloomTint: y <= 11
        });
      });

      // Luminous Crystals
      const crystalSpots = [
        [13, 26], [29, 26], [29, 31], [14, 20], [28, 20], [7, 17], [37, 16]
      ];
      crystalSpots.forEach(([x, y], idx) => {
        this.props.push({
          id: `crystal_${idx}`,
          type: "crystal",
          x: (x + 0.5) * TILE_SIZE,
          y: (y + 0.5) * TILE_SIZE
        });
      });

      // Ancient Smashable Pots
      const potSpots = [
        [14, 6], [28, 6], [14, 10], [28, 10],
        [14, 27], [15, 27], [28, 27], [28, 28],
        [17, 25], [25, 25], [15, 20], [27, 20],
        [14, 15], [28, 15], [33, 16], [33, 20]
      ];
      potSpots.forEach(([x, y], idx) => {
        this.props.push({
          id: `pot_${idx}`,
          type: "pot",
          x: (x + 0.5) * TILE_SIZE,
          y: (y + 0.5) * TILE_SIZE,
          broken: false
        });
      });

      // Ancient Lore Murals / Signposts
      this.props.push({
        id: "mural_bridge",
        type: "tablet",
        x: 19.5 * TILE_SIZE,
        y: 20.5 * TILE_SIZE,
        title: "Earthshaper Inscription",
        text: "Aim near the glowing river to the south and press [R] to raise an Ancient Stone Bridge across the water."
      });
      this.props.push({
        id: "mural_gods",
        type: "tablet",
        x: 21.5 * TILE_SIZE,
        y: 16.5 * TILE_SIZE,
        title: "Mural of the Trails of Gods",
        text: "Before Hyrule's age of stone, the Golden Goddesses carved subterranean Trials to test the Bearer of the Master Sword—commanding both Spirit Summons [Q] and Living Earth [R]."
      });

      // Treasure Chests
      this.props.push({
        id: "chest_awakening",
        type: "chest",
        x: 21.5 * TILE_SIZE,
        y: 29.5 * TILE_SIZE,
        opened: false,
        rewardText: "Found 50 Rupees & 2 Hearty Apples!",
        rewards: { rupees: 50, items: { hearty_apple: 2 } }
      });
      this.props.push({
        id: "chest_west_grotto",
        type: "chest",
        x: 6.5 * TILE_SIZE,
        y: 18.5 * TILE_SIZE,
        opened: false,
        rewardText: "Found a Zonai Charge Elixir & 40 Rupees!",
        rewards: { rupees: 40, items: { energizing_elixir: 1 } }
      });
      this.props.push({
        id: "chest_east_trial",
        type: "chest",
        x: 36.5 * TILE_SIZE,
        y: 18.5 * TILE_SIZE,
        opened: false,
        rewardText: "Trial Cache: Fairy Tonic & 100 Rupees!",
        rewards: { rupees: 100, items: { fairy_tonic: 1 } }
      });

      // Breakable Cavern Luminous Ore Veins
      const cavernOres = [[15, 9], [27, 9], [16, 19], [26, 19], [37, 20], [7, 19]];
      cavernOres.forEach(([ox, oy], idx) => {
        this.props.push({
          id: `cavern_ore_${idx}`,
          type: "ore",
          x: (ox + 0.5) * TILE_SIZE,
          y: (oy + 0.5) * TILE_SIZE,
          broken: false
        });
      });
    }

    setGloomBarriers(active) {
      for (const [gx, gy] of this.gloomBarrierCoords) {
        this.setTile(gx, gy, active ? TILE.GLOOM_BARRIER : TILE.FLOOR, active);
      }
    }

    setGatesOpen(open) {
      for (const [gx, gy] of this.gateCoords) {
        this.setTile(gx, gy, open ? TILE.DAIS : TILE.GATE, true);
      }
    }

    updateTimers(dt) {
      for (const [k, v] of this.terraTimers.entries()) {
        const next = v - dt * 3.4;
        if (next <= 0) {
          this.terraTimers.delete(k);
        } else {
          this.terraTimers.set(k, next);
        }
      }
    }

    tileCenter(tx, ty) {
      return {
        x: (tx + 0.5) * TILE_SIZE,
        y: (ty + 0.5) * TILE_SIZE
      };
    }

    worldToTile(wx, wy) {
      return {
        tx: Math.floor(wx / TILE_SIZE),
        ty: Math.floor(wy / TILE_SIZE)
      };
    }

    // Circle vs Tile-grid collision resolver
    resolveCircleCollision(x, y, radius, allowAirborne = false) {
      let rx = Math.max(TILE_SIZE + radius, Math.min((this.width - 1) * TILE_SIZE - radius, x));
      let ry = Math.max(TILE_SIZE + radius, Math.min((this.height - 1) * TILE_SIZE - radius, y));
      const minTx = Math.floor((rx - radius) / TILE_SIZE) - 1;
      const maxTx = Math.floor((rx + radius) / TILE_SIZE) + 1;
      const minTy = Math.floor((ry - radius) / TILE_SIZE) - 1;
      const maxTy = Math.floor((ry + radius) / TILE_SIZE) + 1;

      for (let ty = minTy; ty <= maxTy; ty++) {
        for (let tx = minTx; tx <= maxTx; tx++) {
          const tile = this.getTile(tx, ty);
          const blocks =
            this.isSolid(tx, ty) ||
            (!allowAirborne &&
              (tile === TILE.WATER || tile === TILE.CHASM || tile === TILE.SKY_VOID || tile === TILE.LAVA));
          if (!blocks) continue;

          const left = tx * TILE_SIZE;
          const right = left + TILE_SIZE;
          const top = ty * TILE_SIZE;
          const bottom = top + TILE_SIZE;

          const closestX = Math.max(left, Math.min(rx, right));
          const closestY = Math.max(top, Math.min(ry, bottom));
          const dx = rx - closestX;
          const dy = ry - closestY;
          const distSq = dx * dx + dy * dy;

          if (distSq < radius * radius) {
            const dist = Math.sqrt(distSq);
            if (dist > 0.0001) {
              const overlap = radius - dist;
              rx += (dx / dist) * overlap;
              ry += (dy / dist) * overlap;
            } else {
              // Push toward nearest clear face rather than popping blindly right
              const tileCx = left + TILE_SIZE * 0.5;
              const tileCy = top + TILE_SIZE * 0.5;
              const penX = TILE_SIZE * 0.5 + radius - Math.abs(rx - tileCx);
              const penY = TILE_SIZE * 0.5 + radius - Math.abs(ry - tileCy);
              if (penX < penY) {
                rx += rx >= tileCx ? penX : -penX;
              } else {
                ry += ry >= tileCy ? penY : -penY;
              }
            }
          }
        }
      }
      return { x: rx, y: ry };
    }

    serializeTerraDiffs() {
      const diffs = [];
      for (let y = 0; y < this.height; y++) {
        for (let x = 0; x < this.width; x++) {
          if (this.tiles[y][x] !== this.baseTiles[y][x]) {
            diffs.push([x, y, this.tiles[y][x]]);
          }
        }
      }
      return diffs;
    }

    applyTerraDiffs(diffs) {
      if (!Array.isArray(diffs)) return;
      for (const [x, y, t] of diffs) {
        if (this.inBounds(x, y)) {
          this.tiles[y][x] = t;
          this.updateMinimapPixel(x, y);
        }
      }
    }

    getMinimapColor(t) {
      switch (t) {
        case TILE.WALL: return null;
        case TILE.SKY_VOID: return null;
        case TILE.WATER: return "#1d6073";
        case TILE.CHASM: return "#080b10";
        case TILE.LAVA: return "#d94e1f";
        case TILE.BRIDGE: return "#4ff2c4";
        case TILE.SKY_GRASS: return "#b58d40";
        case TILE.SKY_TREE: return "#e6a635";
        case TILE.FOREST_GRASS: return "#2f6b3d";
        case TILE.TREE: return "#1e4b2a";
        case TILE.SAND: return "#c4a35a";
        case TILE.ROAD: return "#7b6d5a";
        case TILE.VOLCANIC: return "#3a2b2b";
        case TILE.SNOW: return "#dce9f5";
        case TILE.HIGHLAND: return "#7a7768";
        case TILE.GLOOM:
        case TILE.GLOOM_BARRIER: return "#961b39";
        case TILE.PILLAR: return "#7a8da1";
        case TILE.CRACKED_ROCK: return "#8e6a42";
        case TILE.GATE: return "#5e466b";
        default: return "#2b394a";
      }
    }

    buildMinimapCache() {
      const c = document.createElement("canvas");
      c.width = this.width;
      c.height = this.height;
      const ctx = c.getContext("2d");
      ctx.clearRect(0, 0, this.width, this.height);
      for (let y = 0; y < this.height; y++) {
        for (let x = 0; x < this.width; x++) {
          const col = this.getMinimapColor(this.tiles[y][x]);
          if (col) {
            ctx.fillStyle = col;
            ctx.fillRect(x, y, 1, 1);
          }
        }
      }
      this.minimapCanvas = c;
      this.minimapCtx = ctx;
    }

    updateMinimapPixel(tx, ty) {
      if (!this.minimapCtx || !this.inBounds(tx, ty)) return;
      const col = this.getMinimapColor(this.tiles[ty][tx]);
      if (col) {
        this.minimapCtx.fillStyle = col;
        this.minimapCtx.fillRect(tx, ty, 1, 1);
      } else {
        this.minimapCtx.clearRect(tx, ty, 1, 1);
      }
    }
  }

  window.ZeldaMap = {
    TILE,
    TILE_SIZE,
    CavernMap
  };
})();
