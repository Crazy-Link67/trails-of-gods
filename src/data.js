(function () {
  "use strict";

  const ZeldaData = {
    SAVE_KEY: "zelda_trails_of_gods_save_v1",

    ITEMS: {
      master_sword: {
        id: "master_sword",
        name: "Master Sword",
        icon: "🗡️",
        category: "gear",
        desc: "The Blade of Evil's Bane, awakened with sacred resonance. Fires piercing Sword Beams when Link is at full hearts, and unleashes a Spin Attack when held."
      },
      broken_master_sword: {
        id: "broken_master_sword",
        name: "Shattered Master Sword (0/3)",
        icon: "🗡️",
        category: "gear",
        desc: "Ganondorf shattered the Master Sword into 3 pieces and scattered them across Hyrule. Channeling Rauru's light lets you strike in close range, but Sword Beams remain sealed until reforged."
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
        category: "gear",
        desc: "A legendary shield borne by Hyrule's chosen knight. Hold Right Click or [K] to block strikes and reflect Gloom energy."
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
      }
    },

    SHOP_ITEMS: [
      { id: "hearty_apple", price: 25 },
      { id: "energizing_elixir", price: 50 },
      { id: "fairy_tonic", price: 65 }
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
          beforeBoss: "Link, stay close. That dark corridor ahead radiates a chilling Gloom unlike anything since the Upheaval.",
          duringBoss: "Hold fast, Link! Use the Master Sword and the Earthshaper power—we're fighting to break through this Gloom barrier!",
          afterBoss: "You drove him back, Link! Whatever awaits beyond that sealed gate... the Trails of Gods have chosen you. We are with you."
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
      opening_battle: [
        {
          speakerId: "zelda",
          text: "Link... thank goodness! You're finally waking up! Stay on guard—something cold is moving inside the dark ahead!"
        },
        {
          speakerId: "ganondorf",
          name: "Ganondorf",
          role: "The Demon King",
          glyph: "👁",
          color: "#ff3b5c",
          pitch: 150,
          onShow: "reveal_ganondorf",
          text: "Awake at last, knight? Let me see if that pale Master Sword—and your newborn gifts of Summoning and Earth—can withstand the Demon King!"
        },
        {
          speakerId: "yunobo",
          text: "Whoa—a Gloom wall just sealed the south passage behind us, goro! Hold on, Link!"
        },
        {
          speakerId: "mineru",
          text: "Take control, Link! We've lent you our Sage Vows—use the Battle Tutorial to master your Blade, Summons [Q], and Terraforming [R]!"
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
          text: "With a surge of dark power, Ganondorf wrenches the Master Sword from Link's grip and shatters the sacred blade into 3 glowing pieces!"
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
          text: "I remember everything now... Zelda fell into that chasm for me. I have to recover the 3 Master Sword pieces and save Zelda before it's too late!"
        }
      ]
    }
  };

  window.ZeldaData = ZeldaData;
})();
