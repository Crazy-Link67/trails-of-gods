<div align="center">
  <img src="assets/logo-emblem.png" width="144" alt="The Legend of Zelda: Trails of Gods Emblem" />
  <h1>The Legend of Zelda: Trails of Gods</h1>
  <p><strong>A 3D First-Person &amp; Third-Person WebGL Action-Adventure Fan Game</strong></p>
  <p>Built by <strong>Crazy-Link Productions</strong> · Version <code>v0.9.8-pre</code> · Offline-Ready PWA &amp; Online Co-op</p>
</div>

---

## Overview

**The Legend of Zelda: Trails of Gods** is a zero-build browser & PWA action-adventure built with custom WebGL cel-shaded 3D rendering, articulated character/monster rigs, Zonai contraption building, dungeon puzzles, tiered weapon scavenging, cloud/device save slots, and cooperative multiplayer rooms.

### Story & Forced Campaign Progression

1. **Prologue & Act I — The Forgotten Cavern**  
   Opens with a 4-chapter backstory prologue (*Age of the Golden Goddesses* → *The Gloom Beneath the Earth*), followed by Link waking beside Princess Zelda and the 5 Sages to confront **Demon King Ganondorf**. After the opening battle, Ganondorf shatters the Master Sword into 3 fragments, scatters them across Hyrule, and casts Link and Zelda down toward the chasm—where Zelda tosses Link the **Divine Wings** before vanishing into the depths.
2. **Act II — The Enlarged Great Sky Islands (`84×70`)**  
   Saved by Rauru's ghostly arm and restored with his *Tears of the Kingdom* memories, Link explores the Sky Archipelago, Celestial Ziggurat, Construct Citadel, and Mining Pit Cavern. Conquer **both** Sky Island Shrines (*North Shrine of Memories* & *Far-East Citadel Shrine*) to earn the **Seal of the Sky Temple** and unlock the dive portal to Hyrule.
3. **Act III — Hyrule Open World (`360×360`), Temples, Pyramids & Caves**  
   Speak first with **Director Purah** at Lookout Landing, brave the **Elemental Temples** (*Wind Temple*, *Fire Temple*, *Lightning Temple Gerudo Pyramid*, *Deepwood Forest Temple*), uncover **Shrines of Light** (4 distinct puzzle trial types), explore **3 Gerudo Step Pyramids** and **6 enterable subterranean Hyrule Caves**, awaken the **4 Traces of Gods** (*Din*, *Nayru*, *Farore*, *Rauru & Sonia*), and reforge all **3 Master Sword Shards**.
4. **Act IV — Hyrule Castle Chasm Finale**  
   With the Master Sword reforged and at least 3 of 4 Traces of Gods awakened, breach the Chasm barrier beneath Hyrule Castle to defeat Demon King Ganondorf once and for all.

---

## Features

- **Custom Cel-Shaded WebGL 3D Engine (`gl3d.js`, `rigs3d.js`, `renderer3d.js`)**: First-person (`1P` viewmodel) and third-person cameras, shadow mapping, 24-hour dynamic day/night & storm cycle, `512×512` procedural detail textures, water caustics, molten lava veins, towering mountain elevation, Desert Step Pyramids, Cave Arches, and a 2D Canvas fallback (`[V]`).
- **Armory of Swords, Clubs, Bows & Shields**: Find, buy, auto-upgrade, or swap gear in the Pause Menu Armory (`[E]`):
  - **Melee**: *Master Sword*, *Traveler's Sword*, *Boko Spiked Club*, *Soldier's Broadsword*, *Moblin Skull Club*, *Feathered Edge* (air gusts), *Mighty Zonaite Sword* (+Battery on hit), *Goron Boulder Breaker* (shatters cracked stone walls directly), *Royal Broadsword*, *Scimitar of the Seven* (chain lightning), and *Savage Lynel Crusher*.
  - **Bows**: *Old Wooden Bow*, *Spiked Boko Bow*, *Zonaite Construct Bow*, *Rito Swallow Bow*, *Royal Hyrulean Bow*, and triple-shot spread bows (*Great Eagle Bow*, *Savage Lynel Bow*).
  - **Shields**: *Hylian Shield*, *Traveler's Shield*, *Mighty Zonaite Shield*, and *Royal Guard Shield* with widened guard arcs and parry shock-bashes.
- **Zonai Engineering & Divine Powers**: Use **Rauru's Ultrahand** (`[U]`, `[Z/X]` rotate) to grab & fuse Fans, Wheels, Wings, Emitters, Balloons, Sleds, and Steering Sticks into rideable air/land vehicles, **Recall** (`[Y]`) to rewind objects and enemy orbs, **Autobuild** (`[T]`), **Summon** (`[Q]`), and **Terraform** (`[R]`).
- **Cooking, Shrines, Dungeons & Caves**: Gather wild ingredients to cook custom meals in Cauldrons (`[F]`), conquer 4 shrine trial archetypes (including cross-chasm bow conduit switches), raid towering Pyramids & deep Caves, and forge Champion Armor upgrades in Hateno Village.
- **Accounts, Cloud Sync, Online Co-op & PWA**:
  - Save across slots locally (`Device Only`), via Cloud API (`Device + Cloud`), or `Google Account`.
  - Host or join Co-op rooms with shareable invite codes, live friend requests, chat, and synced peer avatars.
  - Installable standalone **PWA** via `manifest.webmanifest` and offline `sw.js` cache.

---

## Controls

| Key / Input | Action |
| :--- | :--- |
| **`W` `A` `S` `D`** | Move Link |
| **`Shift`** | Dash / Dodge (uses Stamina) |
| **`Space`** | Spread Wings / Glide (once unlocked) · Advance Dialogue |
| **`Left Click` / `J`** | Melee Combo / Hold for Spin Attack (or Bow Shot when in Bow Mode) |
| **`Right Click` / `K`** | Shield Guard / Timed Parry Bash |
| **`G` / `Tab`** | Quick Bow Shot / Toggle Melee ↔ Bow Mode |
| **`Q` & `1–4`** | Summon Construct, Wolf, Bomb, or Light Beacon (when Master Sword is whole) |
| **`R` & `Z / X`** | Terraform Stone Pillars, Bridges & Cracked Walls / Cycle Mode |
| **`U` / `Y` / `T`** | Ultrahand Grab & Fuse / Sonia's Recall / Zonai Autobuild Menu |
| **`F`** | Interact (Chest, NPC, Shop, Cauldron, Shrine, Cave, Temple, Board Vehicle) |
| **`H`** | Quick-Heal (Hearty Apple / Fairy Tonic) |
| **`L`** | Toggle Adventure Quest Log |
| **`C` / `V` / `P`** | Toggle 1st/3rd Person Camera / Toggle 3D/2D Renderer / Fullscreen |
| **`E`** | Open Inventory, Armory, Sages, World Map, Online Co-op, Saves & Settings |

---

## Running the Game

### Option 1: GitHub Pages / Static Browser Play (Single-Player & Local Saves)
Because the app uses vanilla HTML, CSS, and classic `<script defer>` JavaScript with no bundler or build step:
1. Enable **GitHub Pages** on the repository branch root (`/`) containing `index.html`, or serve the folder with any static HTTP server.
2. Open the page in a modern WebGL-enabled browser. Device saves and PWA offline caching work automatically.

### Option 2: Full Local Server with Cloud Saves, Friends & Online Co-op (Windows)
Run the included PowerShell server (`server.ps1`), which serves static assets on `http://localhost:8080/` (probing ports `8080–8094`) along with the `/api/*` backend for accounts, saves, friend lists, and multiplayer rooms:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File server.ps1
```

Then open **`http://localhost:8080/`** in your browser. (Press `Ctrl+Shift+R` after updates to refresh cached Service Worker assets.)

> **Note:** Cloud account/save files and social lists created by `server.ps1` are stored locally under `.cloud-data/`. Avoid committing `.cloud-data/` to a public GitHub repository.

---

## Project Structure

```text
trails-of-gods/
├── index.html              # Game shell, HUD, pause menu tabs, cooking & Zonai modals
├── styles.css              # UI styling across title, credits, HUD & pause screens
├── manifest.webmanifest    # PWA manifest (v0.9.8-pre)
├── sw.js                   # Service Worker offline cache (trails-of-gods-pwa-v14)
├── server.ps1              # Local HTTP server + Cloud Saves, Friends & Co-op API
├── assets/
│   ├── logo-emblem.png
│   ├── icon-192.png
│   └── icon-512.png
└── src/
    ├── audio.js            # Web Audio synthesized SFX & regional ambiance
    ├── data.js             # Items, weapons, bows, shields, recipes, vows & cutscenes
    ├── map.js              # CavernMap tile grid, Sky Archipelago & collision
    ├── world.js            # Hyrule biomes, temples, pyramids, caves, shrines & enemies
    ├── abilities.js        # Summons, Terraforming & crater/pillar interactions
    ├── zonai.js            # Ultrahand grab/snap/fusing, Recall & vehicle physics
    ├── entities.js         # Link state, combat, bow multishot & monster AI
    ├── gl3d.js             # WebGL engine, shaders, shadow pass & procedural meshes
    ├── rigs3d.js           # Articulated 3D rigs for characters, monsters & weapons
    ├── renderer3d.js       # 3D terrain chunks, mountains, props & full-screen cinematics
    ├── renderer.js         # 2D Canvas renderer fallback, minimap HUD & compass tracker
    ├── cloud.js            # Local/Cloud/Google account linking & save slot manager
    ├── multiplayer.js      # Co-op room hosting, lobby browser, chat & friend sync
    ├── ui.js               # Menu navigation, Armory equipping, cooking & quest UI
    └── game.js             # Main game loop, story gates, caves/dungeons & persistence
```

---

## Credits & Disclaimer

- **Studio**: **Crazy-Link Productions**
- **Tribute**: Inspired by *The Legend of Zelda* series created by Shigeru Miyamoto & Takashi Tezuka, series producer Eiji Aonuma, director Hidemaro Fujibayashi, and the Nintendo EPD Zelda team.
- **Disclaimer**: This is a non-commercial fan project made for educational and creative enjoyment. All original *The Legend of Zelda* trademarks and intellectual property belong to Nintendo.
