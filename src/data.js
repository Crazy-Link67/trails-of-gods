(function () {
  "use strict";

  const ZeldaData = {
    APP_VERSION: "v0.9.8-pre",
    BUILD_NAME: "Build 2026.12 · Grand Pyramids, Caves, Arsenal & Story Overhaul",
    SAVE_KEY: "zelda_trails_of_gods_save_v1",

    HERO_AVATARS: ["🗡️", "🛡️", "🧝", "🦅", "🔥", "💧", "⚡", "👑", "🌌", "🦊"],
    TUNIC_COLORS: [
      { id: "champion", name: "Champion Blue", hex: "#238be0" },
      { id: "hero_green", name: "Heroic Green", hex: "#2ea864" },
      { id: "royal_crimson", name: "Gerudo Crimson", hex: "#d64550" },
      { id: "gold_amber", name: "Zonai Amber", hex: "#d99b26" },
      { id: "violet_sheikah", name: "Sheikah Violet", hex: "#8558e0" },
      { id: "zora_teal", name: "Zora Teal", hex: "#1db9c4" },
      { id: "dark_link", name: "Shadow Charcoal", hex: "#2e3545" }
    ],

    ITEMS: {
      master_sword: {
        id: "master_sword",
        name: "Master Sword",
        icon: "🗡️",
        category: "weapon",
        slot: "melee",
        dmg: 6.2,
        reach: 64,
        cooldown: 0.15,
        knockback: 225,
        stun: 0.18,
        style: "sword",
        color: "#4ff2c4",
        tier: 5,
        desc: "The Blade of Evil's Bane, awakened with sacred resonance (6.2 DMG). Fires Sword Beams at full hearts and cleaves Gloom."
      },
      broken_master_sword: {
        id: "broken_master_sword",
        name: "Shattered Master Sword",
        icon: "🗡️",
        category: "weapon",
        slot: "melee",
        dmg: 1.7,
        reach: 44,
        cooldown: 0.21,
        knockback: 140,
        stun: 0,
        style: "sword",
        color: "#ff5c7c",
        tier: 0,
        desc: "Ganondorf shattered the Master Sword into 3 pieces. Weakened (1.7 DMG) until reforged — equip Hyrule swords or clubs instead!"
      },
      divine_wings: {
        id: "divine_wings",
        name: "Divine Wings",
        icon: "🪽",
        category: "gear",
        desc: "Zelda's final gift tossed to Link mid-fall. Press [Space] to unfold radiant wings and fly/glide over chasms, water, and Sky Island gaps."
      },
      ghostly_hand_seal: {
        id: "ghostly_hand_seal",
        name: "Zonai Arm Seal",
        icon: "✋",
        category: "gear",
        desc: "Left by the mysterious ghostly hand that saved Link after his fall. Amplifies Summoning, Terraforming, and restored Link's Tears of the Kingdom memories."
      },
      hylian_shield: {
        id: "hylian_shield",
        name: "Hylian Shield",
        icon: "🛡️",
        category: "weapon",
        slot: "shield",
        blockArc: 1.65,
        parryBonus: 0.38,
        bashDmg: 6.0,
        color: "#2b59a8",
        tier: 5,
        desc: "The indestructible royal heirloom of Hyrule. Widest guard arc & devastating parry shockwaves [RMB / K]."
      },
      hero_bow: {
        id: "hero_bow",
        name: "Archery Guide",
        icon: "🏹",
        category: "gear",
        desc: "Switch Melee ↔ Bow with [Tab / B], or hold [G] to loose arrows. Equip multi-shot & long-range bows found in Caves, Pyramids & Shops!"
      },
      arrow_bundle_10: {
        id: "arrow_bundle_10",
        name: "Quiver Bundle (10 Arrows)",
        icon: "🏹",
        category: "ammo",
        arrowCount: 10,
        desc: "Ten feather-fletched Hyrulean arrows to keep your Bow ready in dungeons and sky battles."
      },
      summon_sigil: {
        id: "summon_sigil",
        name: "Divine Summon Sigil",
        icon: "🔮",
        category: "gear",
        desc: "An ancient relic granting Link authority to summon spirit constructs, twilight wolves, bombs, and light beacons using [Q]."
      },
      terra_crest: {
        id: "terra_crest",
        name: "Earthshaper Crest",
        icon: "⛰️",
        category: "gear",
        desc: "Allows Link to bend stone, raise bridges over chasms or gloom, erect pillars, and shatter boulders with [R]."
      },
      sky_sigil: {
        id: "sky_sigil",
        name: "Seal of the Sky Temple",
        icon: "⛩️",
        category: "gear",
        desc: "Earned by clearing 2 Sky Island Shrines & the Sky Sanctuary Gate—dispels the dense cloud barrier blocking descent to Hyrule."
      },
      // Equippable Hyrule Swords & Heavy Clubs
      travelers_sword: {
        id: "travelers_sword", name: "Traveler's Sword", icon: "🗡️", category: "weapon", slot: "melee",
        dmg: 2.8, reach: 54, cooldown: 0.17, knockback: 185, stun: 0, style: "sword", color: "#9eb8c8", tier: 1,
        desc: "Reliable iron adventurer blade (2.8 DMG). Essential upgrade once the Master Sword shatters!"
      },
      boko_club: {
        id: "boko_club", name: "Boko Spiked Club", icon: "🪵", category: "weapon", slot: "melee",
        dmg: 3.6, reach: 56, cooldown: 0.24, knockback: 265, stun: 0.35, style: "club", crushesArmor: true, color: "#7c5230", tier: 1,
        desc: "Heavy spiked wooden bludgeon (3.6 DMG, Stuns). Crushes armored shells and knocks monsters flying!"
      },
      soldiers_broadsword: {
        id: "soldiers_broadsword", name: "Soldier's Broadsword", icon: "⚔️", category: "weapon", slot: "melee",
        dmg: 4.3, reach: 58, cooldown: 0.16, knockback: 205, stun: 0.12, style: "sword", color: "#b6c8dc", tier: 2,
        desc: "Tempered Hyrule steel (4.3 DMG). Swift, balanced combo blade."
      },
      spiked_moblin_club: {
        id: "spiked_moblin_club", name: "Moblin Skull Club", icon: "🔨", category: "weapon", slot: "melee",
        dmg: 5.5, reach: 66, cooldown: 0.29, knockback: 315, stun: 0.55, style: "club", crushesArmor: true, color: "#4e3426", tier: 2,
        desc: "Brutal horn-studded warclub (5.5 DMG, High Stagger). Shatters Gibdo & Like-Like armor!"
      },
      feathered_edge: {
        id: "feathered_edge", name: "Feathered Edge", icon: "🪶", category: "weapon", slot: "melee",
        dmg: 4.9, reach: 64, cooldown: 0.14, knockback: 210, stun: 0.15, style: "sword", windWave: true, color: "#68f0c8", tier: 3,
        desc: "Rito wind-carved sabre (4.9 DMG, Ultra-Fast). Sweeps razor air gusts forward on combo finishers."
      },
      zonai_saber: {
        id: "zonai_saber", name: "Mighty Zonaite Sword", icon: "🔋", category: "weapon", slot: "melee",
        dmg: 5.8, reach: 62, cooldown: 0.16, knockback: 225, stun: 0.25, style: "sword", energyGain: 6, color: "#4ff2c4", tier: 3,
        desc: "Resonant jade-edged blade (5.8 DMG). Harvests +6 Battery Energy per hit."
      },
      boulder_breaker: {
        id: "boulder_breaker", name: "Goron Boulder Breaker", icon: "⚒️", category: "weapon", slot: "melee",
        dmg: 7.4, reach: 70, cooldown: 0.34, knockback: 380, stun: 0.85, style: "club", crushesArmor: true, shattersRock: true, color: "#ff9e44", tier: 4,
        desc: "Legendary Eldin greatclub (7.4 DMG). Shatters Cracked Rock cave walls directly on impact!"
      },
      royal_broadsword: {
        id: "royal_broadsword", name: "Royal Broadsword", icon: "👑", category: "weapon", slot: "melee",
        dmg: 6.7, reach: 64, cooldown: 0.14, knockback: 235, stun: 0.25, style: "sword", color: "#ffe078", tier: 4,
        desc: "Gold-filigreed blade of Hyrule's Royal Guard (6.7 DMG, Fast Combo)."
      },
      scimitar_of_seven: {
        id: "scimitar_of_seven", name: "Scimitar of the Seven", icon: "⚡", category: "weapon", slot: "melee",
        dmg: 7.5, reach: 62, cooldown: 0.13, knockback: 230, stun: 0.40, style: "sword", shockArc: true, color: "#f8e05a", tier: 5,
        desc: "Peerless Gerudo Champion scimitar (7.5 DMG). Sends lightning arcs through surrounding foes!"
      },
      lynel_crusher: {
        id: "lynel_crusher", name: "Savage Lynel Crusher", icon: "🦁", category: "weapon", slot: "melee",
        dmg: 9.2, reach: 74, cooldown: 0.35, knockback: 420, stun: 0.95, style: "club", crushesArmor: true, shattersRock: true, color: "#e85c88", tier: 5,
        desc: "Colossal black-iron Lynel war-mace (9.2 DMG). Crushes armor, bosses, and cracked stone walls!"
      },
      // Equippable Hyrule Bows
      old_wooden_bow: {
        id: "old_wooden_bow", name: "Old Wooden Bow", icon: "🏹", category: "weapon", slot: "bow",
        dmg: 2.2, speed: 460, chargeRate: 1.4, multishot: 1, spread: 0, cooldown: 0.22, color: "#a87e4c", tier: 1,
        desc: "Weathered starter bow salvaged on the Sky Islands (2.2 base DMG)."
      },
      boko_bow: {
        id: "boko_bow", name: "Spiked Boko Bow", icon: "🏹", category: "weapon", slot: "bow",
        dmg: 3.1, speed: 510, chargeRate: 1.55, multishot: 1, spread: 0, cooldown: 0.20, color: "#c26c42", tier: 2,
        desc: "Reinforced horn bow favored by monster scouts (3.1 base DMG)."
      },
      construct_bow: {
        id: "construct_bow", name: "Zonaite Construct Bow", icon: "🏹", category: "weapon", slot: "bow",
        dmg: 4.3, speed: 600, chargeRate: 1.85, multishot: 1, spread: 0, cooldown: 0.17, color: "#4ff2c4", tier: 3,
        desc: "Precision Zonai laser-sighted bow (4.3 base DMG, fast draw)."
      },
      swallow_bow: {
        id: "swallow_bow", name: "Rito Swallow Bow", icon: "🏹", category: "weapon", slot: "bow",
        dmg: 4.7, speed: 700, chargeRate: 2.45, multishot: 1, spread: 0, cooldown: 0.13, color: "#68f0c8", tier: 3,
        desc: "Featherlight Rito sniper bow (4.7 DMG, extreme arrow velocity & draw)."
      },
      royal_bow: {
        id: "royal_bow", name: "Royal Hyrulean Bow", icon: "🏹", category: "weapon", slot: "bow",
        dmg: 5.9, speed: 660, chargeRate: 2.0, multishot: 1, spread: 0, cooldown: 0.16, color: "#f4d57a", tier: 4,
        desc: "Ornate golden recurve bow of Hyrule Castle (5.9 base DMG)."
      },
      great_eagle_bow: {
        id: "great_eagle_bow", name: "Great Eagle Bow (3x)", icon: "🦅", category: "weapon", slot: "bow",
        dmg: 4.4, speed: 750, chargeRate: 2.55, multishot: 3, spread: 0.11, cooldown: 0.14, color: "#80e8ff", tier: 5,
        desc: "Tulin & Revali's winged masterpiece! Fires 3 rapid arrows per shot for 1 arrow!"
      },
      savage_lynel_bow: {
        id: "savage_lynel_bow", name: "Savage Lynel Bow (3x)", icon: "🦁", category: "weapon", slot: "bow",
        dmg: 5.2, speed: 690, chargeRate: 1.9, multishot: 3, spread: 0.15, cooldown: 0.18, color: "#ff5c7c", tier: 5,
        desc: "Ferocious steel triple-bow forged by White-Maned Lynels (3x Spread Volley!)."
      },
      // Equippable Shields
      travelers_shield: {
        id: "travelers_shield", name: "Traveler's Shield", icon: "🛡️", category: "weapon", slot: "shield",
        blockArc: 1.15, parryBonus: 0.20, bashDmg: 1.8, color: "#687a8c", tier: 1,
        desc: "Reliable iron-rimmed shield for early Hyrule skirmishes."
      },
      zonai_wing_shield: {
        id: "zonai_wing_shield", name: "Mighty Zonaite Shield", icon: "💠", category: "weapon", slot: "shield",
        blockArc: 1.38, parryBonus: 0.30, bashDmg: 3.6, color: "#4ff2c4", tier: 3,
        desc: "Widens parry timing and unleashes emerald shock-bashes on parries!"
      },
      royal_shield: {
        id: "royal_shield", name: "Royal Guard Shield", icon: "👑", category: "weapon", slot: "shield",
        blockArc: 1.48, parryBonus: 0.34, bashDmg: 4.5, color: "#e4c36d", tier: 4,
        desc: "Golden crest shield deflecting fierce boss strikes cleanly."
      },
      ultrahand_crest: {
        id: "ultrahand_crest",
        name: "Rauru's Ultrahand",
        icon: "✋",
        category: "gear",
        desc: "Right-arm Zonai power [U]: grab objects, rotate with [Z/X], and fuse Zonai Parts with emerald adhesive to build vehicles!"
      },
      recall_watch: {
        id: "recall_watch",
        name: "Sonia's Recall",
        icon: "⏳",
        category: "gear",
        desc: "Secret Stone power [Y]: reverse enemy gloom orbs right back or rewind moved Zonai vehicles & time around Link."
      },
      god_trace_din: {
        id: "god_trace_din",
        name: "Trace of Din (Ember Seal)",
        icon: "🔥",
        category: "gear",
        desc: "Sacred Trace of the Goddess of Power recovered at Eldin Caldera. Amplifies Master Sword strikes (+20% attack) to crack Ganondorf's Secret Stone."
      },
      god_trace_nayru: {
        id: "god_trace_nayru",
        name: "Trace of Nayru (Oracle Seal)",
        icon: "💠",
        category: "gear",
        desc: "Sacred Trace of the Goddess of Wisdom from Lanayru Waters. Expands Max Divine Energy Battery (+35) and deepens Summon resonance."
      },
      god_trace_farore: {
        id: "god_trace_farore",
        name: "Trace of Farore (Gale Seal)",
        icon: "🍃",
        category: "gear",
        desc: "Sacred Trace of the Goddess of Courage from Deepwood-Rito Ridge. Boosts Max Stamina (+30) and movement endurance along the Trails of Gods."
      },
      god_trace_rauru: {
        id: "god_trace_rauru",
        name: "Trace of Rauru & Sonia",
        icon: "☀️",
        category: "gear",
        desc: "Ancient Light & Time Trace hidden near Kakariko Ring Ruins. Awards +1 Heart Container and unites the Goddess Unity Crest against Ganondorf."
      },
      hearty_apple: {
        id: "hearty_apple",
        name: "Hearty Cavern Apple",
        icon: "🍎",
        category: "consumable",
        healHearts: 2,
        desc: "Restores 2 Hearts immediately. Found in ancient cavern crates and supply chests."
      },
      fairy_tonic: {
        id: "fairy_tonic",
        name: "Fairy Tonic",
        icon: "🧪",
        category: "consumable",
        healHearts: 5,
        restoreEnergy: 50,
        desc: "A shimmering bottle of fountain light. Restores 5 Hearts and 50 Divine Energy."
      },
      energizing_elixir: {
        id: "energizing_elixir",
        name: "Zonai Charge Elixir",
        icon: "⚡",
        category: "consumable",
        restoreStamina: 100,
        restoreEnergy: 100,
        desc: "Fully replenishes Stamina and Divine Energy for rapid dashing, summoning, and terraforming."
      },
      korok_seed: {
        id: "korok_seed",
        name: "Sky Korok Seed",
        icon: "🌿",
        category: "consumable",
        healHearts: 3,
        restoreStamina: 60,
        desc: "A fragrant golden seed gifted by a hidden Korok. Restores 3 Hearts and 60 Stamina."
      },
      // Cookable Culinary Ingredients (found in Pots, Chests, Shops & Monster Drops)
      hylian_shroom: {
        id: "hylian_shroom",
        name: "Hylian Shroom",
        icon: "🍄",
        category: "ingredient",
        healHearts: 1,
        cookPower: "heart",
        desc: "Hardy mushroom found across Hyrule woods. Cook in a Cauldron to amplify healing."
      },
      endura_carrot: {
        id: "endura_carrot",
        name: "Endura Carrot",
        icon: "🥕",
        category: "ingredient",
        healHearts: 2,
        cookPower: "stamina",
        desc: "Prized golden carrot from mountain slopes. Cooking restores full Stamina and grants Stamina surge."
      },
      courser_honey: {
        id: "courser_honey",
        name: "Courser Bee Honey",
        icon: "🍯",
        category: "ingredient",
        healHearts: 2,
        cookPower: "energy",
        desc: "Sweet wild honey packed with natural vigor. Restores Divine Battery & Stamina when cooked."
      },
      mighty_banana: {
        id: "mighty_banana",
        name: "Mighty Bananas",
        icon: "🍌",
        category: "ingredient",
        healHearts: 1,
        cookPower: "attack",
        desc: "Savory tropical fruit that infuses meals with ferocious Mighty Attack-Up strength."
      },
      rock_roast: {
        id: "rock_roast",
        name: "Eldin Rock Roast",
        icon: "🥩",
        category: "ingredient",
        healHearts: 2,
        cookPower: "attack",
        desc: "Charred volcanic cut loved by Gorons. Grants fierce Attack-Up potency in cooked feasts."
      },
      golden_apple: {
        id: "golden_apple",
        name: "Golden Apple",
        icon: "🍏",
        category: "ingredient",
        healHearts: 4,
        cookPower: "critical_hearty",
        desc: "Radiant Sky & Shrine orchard apple! Guarantees a Critical Hearty cook with extra golden Hearts."
      },
      sunshroom: {
        id: "sunshroom",
        name: "Sunshroom",
        icon: "🌞",
        category: "ingredient",
        healHearts: 1,
        cookPower: "gloom_cure",
        desc: "Warm glowing fungus that cleanses Depths Gloom corruption when simmered."
      },
      monster_horn: {
        id: "monster_horn",
        name: "Bokoblin / Construct Horn",
        icon: "🦷",
        category: "ingredient",
        cookPower: "elixir",
        desc: "Alchemical monster part ideal for brewing Zonai Elixirs and Attack potions."
      },
      // Crafted ToTK Gourmet Meals & Elixirs
      simmered_fruit: {
        id: "simmered_fruit",
        name: "Simmered Wild Fruit",
        icon: "🍲",
        category: "consumable",
        healHearts: 6,
        desc: "Sweet steaming medley of Hyrule apples and herbs. Restores 6 full Hearts."
      },
      enduring_skewer: {
        id: "enduring_skewer",
        name: "Enduring Shroom Skewer",
        icon: "🍢",
        category: "consumable",
        healHearts: 5,
        restoreStamina: 150,
        desc: "Sizzling trail skewer! Restores 5 Hearts and completely refills Stamina."
      },
      mighty_stir_fry: {
        id: "mighty_stir_fry",
        name: "Mighty Hero Stir-Fry",
        icon: "🍛",
        category: "consumable",
        healHearts: 6,
        attackBuffSec: 35,
        desc: "Savory power dish! Restores 6 Hearts and grants +35% Sword Damage for 35 seconds."
      },
      hearty_feast: {
        id: "hearty_feast",
        name: "Hearty Royal Feast",
        icon: "🥘",
        category: "consumable",
        healHearts: 99,
        bonusHearts: 3,
        desc: "Prepared with rare Golden Fruit! Fully heals all Hearts plus +3 Temporary Golden Hearts."
      },
      sunny_elixir: {
        id: "sunny_elixir",
        name: "Sunny Goddess Elixir",
        icon: "🏺",
        category: "consumable",
        healHearts: 7,
        restoreEnergy: 80,
        speedBuffSec: 25,
        desc: "Warm alchemical brew! Restores 7 Hearts, +80 Battery Energy, and boosts sprint speed for 25s."
      },
      energizing_crepe: {
        id: "energizing_crepe",
        name: "Courser Honey Crepe",
        icon: "🥞",
        category: "consumable",
        healHearts: 5,
        restoreStamina: 140,
        restoreEnergy: 90,
        desc: "Golden honey delicacy! Restores 5 Hearts, full Stamina, and +90 Divine Energy."
      },
      dubious_food: {
        id: "dubious_food",
        name: "Dubious Concoction",
        icon: "🫧",
        category: "consumable",
        healHearts: 2,
        desc: "Too strange a mix... still restores 2 Hearts in a pinch!"
      }
    },

    cookIngredients(ingIds) {
      if (!Array.isArray(ingIds) || ingIds.length === 0) return null;
      const items = ingIds.map((id) => ZeldaData.ITEMS[id]).filter(Boolean);
      if (items.length === 0) return null;
      const counts = {};
      items.forEach((it) => {
        const pw = it.cookPower || (it.id === "hearty_apple" ? "heart" : "heart");
        counts[pw] = (counts[pw] || 0) + 1;
      });
      if (counts.critical_hearty >= 1 || items.length >= 5 && counts.heart >= 4) {
        return ZeldaData.ITEMS.hearty_feast;
      }
      if (counts.attack >= 1 && (counts.elixir || counts.heart || items.length >= 2)) {
        return ZeldaData.ITEMS.mighty_stir_fry;
      }
      if (counts.energy >= 1 && (counts.stamina || items.length >= 2)) {
        return ZeldaData.ITEMS.energizing_crepe;
      }
      if (counts.gloom_cure >= 1 || counts.elixir >= 2) {
        return ZeldaData.ITEMS.sunny_elixir;
      }
      if (counts.stamina >= 1) {
        return ZeldaData.ITEMS.enduring_skewer;
      }
      if (counts.elixir >= 1 && items.length === 1) {
        return ZeldaData.ITEMS.dubious_food;
      }
      return ZeldaData.ITEMS.simmered_fruit;
    },

    SHOP_ITEMS: [
      { id: "arrow_bundle_10", price: 15 },
      { id: "hearty_apple", price: 25 },
      { id: "hylian_shroom", price: 18 },
      { id: "endura_carrot", price: 32 },
      { id: "courser_honey", price: 30 },
      { id: "mighty_banana", price: 28 },
      { id: "golden_apple", price: 65 },
      { id: "energizing_elixir", price: 50 },
      { id: "fairy_tonic", price: 65 },
      { id: "soldiers_broadsword", price: 115 },
      { id: "spiked_moblin_club", price: 145 },
      { id: "swallow_bow", price: 165 },
      { id: "zonai_wing_shield", price: 140 },
      { id: "royal_broadsword", price: 260 },
      { id: "royal_bow", price: 245 }
    ],

    SUMMONS: [
      {
        id: "construct",
        key: "1",
        name: "Zonai Knight",
        icon: "🤖",
        cost: 25,
        duration: 24,
        maxCount: 2,
        color: "#4ff2c4",
        desc: "Summons an armored spirit construct that hunts nearby foes, swings an energy blade, and draws enemy fire."
      },
      {
        id: "wolf",
        key: "2",
        name: "Spirit Wolf",
        icon: "🐺",
        cost: 20,
        duration: 20,
        maxCount: 2,
        color: "#7dd4ff",
        desc: "Calls forth a swift spectral wolf that lunges at foes, interrupts casters, and moves faster across terrain."
      },
      {
        id: "bomb",
        key: "3",
        name: "Ancient Bomb",
        icon: "💣",
        cost: 15,
        duration: 2.3,
        maxCount: 3,
        color: "#ffb44d",
        desc: "Conjures a volatile rune bomb. Detonates after a short fuse—or instantly if struck by the Master Sword—shattering cracked rock."
      },
      {
        id: "beacon",
        key: "4",
        name: "Goddess Beacon",
        icon: "✨",
        cost: 30,
        duration: 16,
        maxCount: 1,
        color: "#f6df87",
        desc: "Plants a radiant shrine ward that steadily heals Link and emits shockwaves that repel Gloom."
      }
    ],

    TERRA_MODES: [
      {
        id: "smart",
        name: "Smart Shape",
        icon: "◈",
        cost: 10,
        desc: "Context-aware terraforming: bridges water/chasms/gloom, raises pillars on open stone, or shatters pillars & cracked rock."
      },
      {
        id: "pillar",
        name: "Raise Pillar",
        icon: "🗿",
        cost: 10,
        desc: "Raises a solid ancient pillar to block enemy projectiles, shield Link, and knock back nearby monsters."
      },
      {
        id: "bridge",
        name: "Stone Bridge",
        icon: "🌉",
        cost: 10,
        desc: "Lifts submerged ancient flagstones across rivers, chasms, or Gloom pools so you can cross safely."
      },
      {
        id: "quake",
        name: "Terra Quake",
        icon: "💥",
        cost: 22,
        desc: "Slams the earth around the target point, shattering cracked walls/pillars and stunning nearby enemies."
      }
    ],

    ZONAI_PARTS: [
      { id: "stick", name: "Steering Stick", icon: "🕹️", cost: 8, desc: "Core Zonai helm allowing Link to ride, accelerate, and aim custom vehicles [F]." },
      { id: "fan", name: "Zonai Fan", icon: "🌀", cost: 6, desc: "High-thrust wind turbine enabling hover flight and fast propulsion across water or sky gaps." },
      { id: "wheel", name: "Big Wheel", icon: "⚙️", cost: 7, desc: "All-terrain spiked Zonai wheel that drives fast over rough ground and rams foes." },
      { id: "wing", name: "Zonai Wing", icon: "🪽", cost: 10, desc: "Aerodynamic jade glider craft offering effortless long-range soaring across realms." },
      { id: "sled", name: "Chassis Sled", icon: "🛷", cost: 5, desc: "Rugged reinforced Zonai runner frame ideal for mounting wheels, fans, and turrets." },
      { id: "flame", name: "Flame Emitter", icon: "🔥", cost: 8, desc: "Dragon-head nozzle spewing continuous scorching flames toward enemies ahead." },
      { id: "shock", name: "Shock Emitter", icon: "⚡", cost: 9, desc: "Ancient lightning coil firing high-voltage shocks at nearby monsters." },
      { id: "balloon", name: "Hot Balloon", icon: "🎈", cost: 8, desc: "Soaring canvas lift balloon carrying crafts upward cleanly up high cliffs." }
    ],

    ZONAI_BLUEPRINTS: [
      {
        id: "hoverbike",
        name: "Air Hoverbike Mk-II",
        icon: "🏍️",
        cost: 18,
        desc: "Iconic agile 2-Fan + Steering Stick flyer! Soars cleanly over water, chasms & sky gaps.",
        parts: [
          { kind: "stick", ox: 0, oy: 0.25, oz: 0 },
          { kind: "fan", ox: 0, oy: 0.05, oz: 0.58 },
          { kind: "fan", ox: 0, oy: 0.12, oz: -0.58 }
        ]
      },
      {
        id: "buggy",
        name: "All-Terrain Zonai Rover",
        icon: "🚙",
        cost: 22,
        desc: "4-Wheel armored off-road cruiser equipped with a forward Flame Emitter!",
        parts: [
          { kind: "sled", ox: 0, oy: 0.1, oz: 0 },
          { kind: "stick", ox: 0, oy: 0.35, oz: 0.05 },
          { kind: "wheel", ox: -0.55, oy: 0, oz: 0.52 },
          { kind: "wheel", ox: 0.55, oy: 0, oz: 0.52 },
          { kind: "wheel", ox: -0.55, oy: 0, oz: -0.52 },
          { kind: "wheel", ox: 0.55, oy: 0, oz: -0.52 },
          { kind: "flame", ox: 0, oy: 0.28, oz: 0.68 }
        ]
      },
      {
        id: "wing_jet",
        name: "Hyrule Sky Wing Jet",
        icon: "🛩️",
        cost: 26,
        desc: "Steerable Zonai Wing paired with Twin Rear Fans and Shock Coil defense!",
        parts: [
          { kind: "wing", ox: 0, oy: 0.18, oz: 0 },
          { kind: "stick", ox: 0, oy: 0.42, oz: 0.15 },
          { kind: "fan", ox: -0.36, oy: 0.25, oz: -0.62 },
          { kind: "fan", ox: 0.36, oy: 0.25, oz: -0.62 },
          { kind: "shock", ox: 0, oy: 0.32, oz: 0.66 }
        ]
      },
      {
        id: "battle_tank",
        name: "Sanctum Strike Tank",
        icon: "🛡️",
        cost: 34,
        desc: "Heavy combat Zonai fortress armed with BOTH Flame & Shock Emitters + 4 Big Wheels!",
        parts: [
          { kind: "sled", ox: 0, oy: 0.14, oz: 0 },
          { kind: "stick", ox: 0, oy: 0.42, oz: -0.05 },
          { kind: "wheel", ox: -0.62, oy: 0, oz: 0.55 },
          { kind: "wheel", ox: 0.62, oy: 0, oz: 0.55 },
          { kind: "wheel", ox: -0.62, oy: 0, oz: -0.55 },
          { kind: "wheel", ox: 0.62, oy: 0, oz: -0.55 },
          { kind: "flame", ox: -0.28, oy: 0.35, oz: 0.72 },
          { kind: "shock", ox: 0.28, oy: 0.35, oz: 0.72 }
        ]
      },
      {
        id: "sky_balloon",
        name: "Rauru Uplift Skiff",
        icon: "🎈",
        cost: 20,
        desc: "Hot Air Balloon + Rear Fan + Steering Stick built to ascend mountains cleanly!",
        parts: [
          { kind: "sled", ox: 0, oy: 0.08, oz: 0 },
          { kind: "balloon", ox: 0, oy: 0.95, oz: -0.15 },
          { kind: "stick", ox: 0, oy: 0.35, oz: 0.25 },
          { kind: "fan", ox: 0, oy: 0.22, oz: -0.65 }
        ]
      }
    ],

    SAGES: [
      {
        id: "zelda",
        name: "Princess Zelda",
        role: "Sage of Time & Light",
        glyph: "✦",
        color: "#f4d57a",
        pitch: 660,
        vowName: "Vow of Light",
        vowDesc: "+35% faster Divine Energy regeneration for Summons & Terraform.",
        lines: {
          beforeBoss: "Link, hold close—these Zonai reliefs glow in resonance with the Master Sword. Stay sharp ahead!",
          duringBoss: "Hold fast, Link! Let the sacred blade and Earthshaper resonance carve an opening through his Gloom!",
          afterBoss: "You pushed the Demon King back! Whatever sleeps beyond that sealed archway... the Trails of Gods chose you."
        }
      },
      {
        id: "tulin",
        name: "Tulin",
        role: "Sage of Wind",
        glyph: "🪶",
        color: "#68f0c8",
        pitch: 740,
        vowName: "Vow of Wind",
        vowDesc: "Reduces Dash [Shift] stamina cost by 30% and boosts movement swiftness.",
        lines: {
          beforeBoss: "Whoa, check out your new powers, Link! Summoning spirits and lifting rocks out of nowhere—that's awesome! Keep your eyes on that dark tunnel!",
          duringBoss: "Ganondorf's gloom wall is blocking our gusts! Keep moving with your dash, Link!",
          afterBoss: "That was unbelievable! Next time he shows up, my wind and your summons will blow him straight out of Hyrule!"
        }
      },
      {
        id: "sidon",
        name: "Sidon",
        role: "Sage of Water",
        glyph: "🔱",
        color: "#ff7285",
        pitch: 440,
        vowName: "Vow of Water",
        vowDesc: "Surrounds Link with soothing tide resonance: periodically restores 1/2 Heart after taking damage.",
        lines: {
          beforeBoss: "My dearest friend! Seeing you rise again fills every one of us with courage. Let us uncover what sleeps in these caverns together!",
          duringBoss: "Stand strong, Link! Raise stone pillars with your terraforming to shield yourself from his dark strikes!",
          afterBoss: "Magnificent swordplay, Link! Even the Demon King himself could not stand against your blade and sacred craft!"
        }
      },
      {
        id: "yunobo",
        name: "Yunobo",
        role: "Sage of Fire",
        glyph: "🔥",
        color: "#ff9e44",
        pitch: 360,
        vowName: "Vow of Fire",
        vowDesc: "Increases Master Sword & Ancient Bomb damage by 25%.",
        lines: {
          beforeBoss: "Goro! These cavern walls feel super ancient, Link. Bet you could shatter those cracked boulders with a bomb or a terra quake!",
          duringBoss: "Hold on, Link! We're smashing our way through this gloom barrier as fast as we can, goro!",
          afterBoss: "Whew, goro! You really rattled the whole cavern! My fist is ready whenever you need to crush the road ahead!"
        }
      },
      {
        id: "riju",
        name: "Riju",
        role: "Sage of Lightning",
        glyph: "⚡",
        color: "#f8e05a",
        pitch: 590,
        vowName: "Vow of Lightning",
        vowDesc: "Charged Spin Attacks unleash a crackling arc of Gerudo lightning around Link.",
        lines: {
          beforeBoss: "The air down here hums with ancient power. Keep the Master Sword ready—something watches us from the north.",
          duringBoss: "Watch his crimson telegraphs and bat back his dark orbs with your sword, Link!",
          afterBoss: "Ganondorf retreated, yet his shadow lingers deeper inside the mountain. Lead on—the Gerudo blades stand at your side."
        }
      },
      {
        id: "mineru",
        name: "Mineru",
        role: "Sage of Spirit",
        glyph: "◈",
        color: "#4ff2c4",
        pitch: 500,
        vowName: "Vow of Spirit",
        vowDesc: "Extends Summon duration by 35% and strengthens Zonai Knight constructs.",
        lines: {
          beforeBoss: "Remarkable... The Golden Goddesses' ancient sanctum has resonated with your spirit, Link. You now command Summoning and Terraforming.",
          duringBoss: "Remember: you can conjure constructs to flank Ganondorf, or reshape the floor itself over pools of Gloom!",
          afterBoss: "The First Trial Gate has unsealed. This sanctum is merely the threshold of the Trails of Gods. Prepare carefully."
        }
      }
    ],

    NEW_SAGES: [
      {
        id: "rauru",
        name: "King Rauru",
        role: "Sage of Light (Arm Ally)",
        glyph: "✋",
        color: "#7bf7df",
        pitch: 390,
        vowName: "Vow of Light's Arm",
        vowDesc: "Reduces Summon & Terraform Energy cost by 20% across Hyrule."
      },
      {
        id: "sonia",
        name: "Queen Sonia",
        role: "Sage of Time (Memory Ally)",
        glyph: "⏳",
        color: "#f9e38c",
        pitch: 640,
        vowName: "Vow of Time's Echo",
        vowDesc: "Boosts Stamina regeneration by 40% and extends Dash invulnerability."
      },
      {
        id: "purah",
        name: "Purah",
        role: "Sage Ally · Purah Pad Tech",
        glyph: "🔭",
        color: "#ff88a8",
        pitch: 700,
        vowName: "Zonai Battery Overcharge",
        vowDesc: "Increases Max Divine Energy Battery (+40) and expands Treasure Sensor."
      },
      {
        id: "paya",
        name: "Paya",
        role: "Sage Ally · Sheikah Guard",
        glyph: "👁",
        color: "#a7b4ff",
        pitch: 620,
        vowName: "Sheikah Shadow Step",
        vowDesc: "Boosts Link's running swiftness and bonus Rupee drops."
      },
      {
        id: "yona",
        name: "Lady Yona",
        role: "Sage Ally · Zora Steward",
        glyph: "💧",
        color: "#6ad9ff",
        pitch: 600,
        vowName: "Tide of Renewal",
        vowDesc: "Strengthens Spirit Summons (+20% damage) across Hyrule."
      }
    ],

    TUTORIAL_STEPS: [
      {
        id: "move",
        label: "Move Link",
        key: "W A S D",
        hint: "Use W A S D to move Link around the cavern arena."
      },
      {
        id: "dash",
        label: "Dash / Dodge",
        key: "Shift",
        hint: "Press Shift to Dash quickly with brief invulnerability."
      },
      {
        id: "sword",
        label: "Master Sword",
        key: "LMB / J",
        hint: "Left Click (or J) to swing the Master Sword. Deflect Ganondorf's dark orbs!"
      },
      {
        id: "summon",
        label: "Summon Ally",
        key: "Q",
        hint: "Press Q to summon a Zonai Knight, Spirit Wolf, Ancient Bomb, or Beacon (keys 1-4)."
      },
      {
        id: "terraform",
        label: "Terraform",
        key: "R",
        hint: "Aim at the floor or red Gloom and press R to raise Stone Pillars or purify Gloom."
      },
      {
        id: "menu",
        label: "Inventory & Menu",
        key: "E",
        hint: "Press E to open your Inventory, Sage Vows, Map & System screen (E again to resume)."
      }
    ],

    CUTSCENES: {
      story_prologue: [
        {
          speakerId: "narrator",
          name: "Age of the Golden Goddesses",
          role: "Prologue · Chapter I",
          glyph: "✨",
          color: "#f4d57a",
          pitch: 440,
          scene: "prologue_gods",
          text: "Long before Hyrule's kingdoms rose, Din, Nayru, and Farore left four sacred Traces of Gods etched into mountain peaks, roaring seas, ancient forests, and hidden ruins. Centuries later, Hyrule's first King—the Zonai Rauru—sealed a ruthless warlord deep below the castle."
        },
        {
          speakerId: "narrator",
          name: "The Gloom Beneath the Earth",
          role: "Prologue · Chapter II",
          glyph: "👁",
          color: "#ff3b5c",
          pitch: 180,
          scene: "prologue_gloom",
          text: "Ages passed in fragile peace until venomous crimson Gloom began erupting from the subterranean vaults beneath Hyrule Castle, poisoning knights, fracturing sky ruins overhead, and weakening the ancient seal."
        },
        {
          speakerId: "zelda",
          role: "Prologue · Chapter III",
          scene: "prologue_descent",
          text: "Link... you and I along with Tulin, Sidon, Yunobo, Riju, and Mineru have descended miles beneath Hyrule Castle to investigate why the ancient Zonai seal suddenly cracked."
        },
        {
          speakerId: "narrator",
          name: "The Forgotten Cavern",
          role: "Prologue · Chapter IV",
          glyph: "⚔️",
          color: "#4ff2c4",
          pitch: 520,
          scene: "prologue_awake",
          text: "A thunderous tremor shakes the Forgotten Depths Cavern! Gloom surges around the stone chamber just as Link stirs awake—clutching the Master Sword and Rauru's awakened earth-shaping power!"
        }
      ],
      opening_battle: [
        {
          speakerId: "zelda",
          text: "Link! Hold fast—my Secret Stone and the Sages feel the seal breaking ahead! Keep the Master Sword drawn!"
        },
        {
          speakerId: "ganondorf",
          name: "Ganondorf",
          role: "The Demon King",
          glyph: "👁",
          color: "#ff3b5c",
          pitch: 150,
          onShow: "reveal_ganondorf",
          text: "Rauru's pathetic seal has finally rotted away... And look what crawled down to meet me—a fragile little hero still clutching that pale blade!"
        },
        {
          speakerId: "yunobo",
          text: "Goro!! A wall of surging Gloom slammed shut behind us! Hold tight, Link—we've got your back!"
        },
        {
          speakerId: "mineru",
          text: "Channel the Master Sword's resonance, Link! Follow the Battle Trial: wield the Master Sword [LMB], Bow [G/Tab], Summons [Q], and Terraform [R]!"
        }
      ],
      post_battle_cinematic: [
        {
          speakerId: "ganondorf",
          name: "Ganondorf",
          role: "The Demon King",
          glyph: "👁",
          color: "#ff3b5c",
          pitch: 150,
          scene: "cavern_seize",
          text: "Impressive... for a mortal. Yet that pale Master Sword still cannot endure true Gloom!"
        },
        {
          speakerId: "narrator",
          name: "Forgotten Sanctum",
          role: "Shattered Relic",
          glyph: "💥",
          color: "#ff6e8a",
          pitch: 240,
          scene: "cavern_break",
          text: "With a surge of dark power, Ganondorf wrenches the Master Sword from Link's grip and shatters the sacred blade into 3 glowing pieces—stripping away Link's Summon and Terraform powers!"
        },
        {
          speakerId: "ganondorf",
          name: "Ganondorf",
          role: "The Demon King",
          glyph: "👁",
          color: "#ff3b5c",
          pitch: 150,
          scene: "cavern_scatter",
          text: "Let those 3 broken shards scatter across the far corners of Hyrule! Now... let the sky itself swallow you and your princess!"
        },
        {
          speakerId: "zelda",
          scene: "sky_freefall",
          text: "Link!! Ganondorf's magic warped us high above Hyrule—we're falling straight toward a Gloom Chasm!!"
        },
        {
          speakerId: "zelda",
          scene: "toss_wings",
          text: "Link, catch these Wings!! Put them on and glide clear of the chasm—hurry!!"
        },
        {
          speakerId: "narrator",
          name: "High Above Hyrule",
          role: "Flight Unlocked",
          glyph: "🪽",
          color: "#4ff2c4",
          pitch: 620,
          scene: "wings_glide",
          text: "Link fastens the Wings mid-air—unlocking the ability to Fly [Space]! He glides out of danger as Zelda plunges into the dark chasm below, never to be seen..."
        },
        {
          speakerId: "narrator",
          name: "Shattered Outskirts",
          role: "After the Fall",
          glyph: "💔",
          color: "#ff7e96",
          pitch: 310,
          scene: "landing_weak",
          text: "Link hits the earth miles from the chasm—exhausted, broken, and scarcely able to lift his head."
        },
        {
          speakerId: "narrator",
          name: "Mysterious Light",
          role: "Ghostly Hand",
          glyph: "✋",
          color: "#4ff2c4",
          pitch: 460,
          scene: "ghostly_hand",
          text: "Suddenly, a mysterious glowing ghostly hand emerges from the dark, grips Link's arm, and drags him away into an emerald vortex!"
        },
        {
          speakerId: "memory",
          name: "Tears of the Kingdom",
          role: "Memories Restored",
          glyph: "💧",
          color: "#f4d57a",
          pitch: 580,
          scene: "sky_memories",
          text: "High upon the Sky Islands, Link awakens—and in a rush of golden light, every memory from Tears of the Kingdom floods back: Rauru, Sonia, the Dragon's Tears, and the Demon King!"
        },
        {
          speakerId: "link",
          name: "Link",
          role: "Hero of Hyrule",
          glyph: "🗡️",
          color: "#4ff2c4",
          pitch: 520,
          scene: "sky_ready",
          text: "I remember every Dragon's Tear now... Rauru's records spoke of the Sacred Traces of Gods hidden from Hebra's peaks to Gerudo's sands! I'll reclaim all 3 Master Sword Shards, walk the Trails of Gods, end Ganondorf forever, and bring Zelda home!"
        }
      ],

      depths_entry: [
        {
          speakerId: "rauru",
          text: "Every Trace of the Ancient Gods and Master Sword Shard now answers your blade, Link. Here in the deepest abyss beneath Hyrule Castle, we end the Demon King once and for all!"
        },
        {
          speakerId: "zelda",
          text: "...Link! Follow the golden Trails of Gods into the northern Sanctum—shatter Ganondorf's Secret Stone forever!"
        }
      ],

      victory_finale: [
        {
          speakerId: "ganondorf",
          name: "Ganondorf",
          role: "Demon King Shattered Forever",
          glyph: "👁",
          color: "#ff3b5c",
          pitch: 140,
          scene: "victory_finale",
          text: "No...! The Traces of the Three Goddesses... Din, Nayru, Farore... and the Master Sword...! My Secret Stone... is crumbling to dust...!! NOOOO!!"
        },
        {
          speakerId: "narrator",
          name: "End of the Calamity",
          role: "Trails of Gods Fulfilled",
          glyph: "✨",
          color: "#f4d57a",
          pitch: 580,
          scene: "victory_finale",
          text: "In a blinding pillar of golden goddess fire, azure light, and emerald wind, the Demon King and his Secret Stone shatter into nothingness—cleansing all Gloom across Hyrule once and for all!"
        },
        {
          speakerId: "zelda",
          scene: "victory_finale",
          text: "Link!! You walked the Trails of Gods, united every ancient Trace, and vanquished Ganondorf forever! Look—sunlight is pouring back across all of Hyrule!"
        },
        {
          speakerId: "rauru",
          scene: "victory_finale",
          text: "The Trails of Gods are complete at last. Peaceful eras await you, Princess Zelda and Link—the heroes who ended the Demon King's reign forever!"
        }
      ]
    }
  };

  window.ZeldaData = ZeldaData;
})();
