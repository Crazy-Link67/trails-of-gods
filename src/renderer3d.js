(function () {
  "use strict";

  const { TILE, TILE_SIZE } = window.ZeldaMap;
  const { Mat4, MeshBuilder, GL3DEngine } = window.ZeldaGL3D;
  const Rigs = window.ZeldaRigs3D;

  function isSmoothNaturalTile(t) {
    return (
      t === TILE.FLOOR ||
      t === TILE.FOREST_GRASS ||
      t === TILE.SAND ||
      t === TILE.ROAD ||
      t === TILE.VOLCANIC ||
      t === TILE.SKY_GRASS ||
      t === TILE.DAIS ||
      t === TILE.GLOOM ||
      t === TILE.SNOW ||
      t === TILE.HIGHLAND
    );
  }

  function getHyrulePlazaFlattening(tx, ty) {
    const zw = window.ZeldaWorld;
    const LM = zw && zw.LANDMARKS;
    if (!LM) return 1.0;
    const spots = [
      LM.lookout, LM.kakariko, LM.forest, LM.goron,
      LM.zora, LM.gerudo, LM.hateno, LM.rito, LM.stable, LM.chasm
    ];
    let damp = 1.0;
    for (let i = 0; i < spots.length; i++) {
      const s = spots[i];
      if (!s) continue;
      const d = Math.hypot(tx - s.tx, ty - s.ty);
      if (d < 10) return 0.0;
      if (d < 18) damp = Math.min(damp, (d - 10) / 8);
    }
    const landPads = [
      { tx: 54, ty: 300, r: 7 }, { tx: 28, ty: 264, r: 7 }, { tx: 96, ty: 326, r: 7 },
      { tx: 34, ty: 88, r: 4 }, { tx: 296, ty: 52, r: 4 }, { tx: 242, ty: 238, r: 4 },
      { tx: 92, ty: 62, r: 4 }, { tx: 32, ty: 272, r: 4 }, { tx: 310, ty: 214, r: 4 }
    ];
    for (let i = 0; i < landPads.length; i++) {
      const p = landPads[i];
      const d = Math.hypot(tx - p.tx, ty - p.ty);
      if (d < p.r) return 0.12;
      if (d < p.r + 5) damp = Math.min(damp, 0.12 + 0.88 * ((d - p.r) / 5));
    }
    return damp;
  }

  function getTileHeight(map, tx, ty) {
    const t = map.getTile(tx, ty);
    if (t === TILE.SKY_VOID) return -6.8;
    if (t === TILE.CHASM) return -3.4;
    if (t === TILE.WATER || t === TILE.LAVA) return -0.45;
    if (t === TILE.WALL) return map.region && map.region.startsWith("cave_") ? 3.85 : map.region === "cavern" || map.region === "depth_finale" ? 3.15 : 3.25;
    if (t === TILE.PILLAR || t === TILE.GATE) return 2.45;
    if (t === TILE.CRACKED_ROCK) return 1.25;
    if (t === TILE.GLOOM_BARRIER) return 1.75;
    if (t === TILE.DAIS) return 0.28;
    if (t === TILE.BRIDGE) return 0.16;
    if (t === TILE.GLOOM) return -0.02;

    if (map.region === "hyrule") {
      if (t === TILE.ROAD) return 0.06;
      const flat = getHyrulePlazaFlattening(tx, ty);
      if (t === TILE.SNOW) {
        const hebraSpire = Math.max(0, 10.6 - Math.hypot(tx - 22, ty - 86) * 0.24);
        const northCrest = Math.max(0, 9.2 - Math.max(0, ty - 6) * 0.26) * (tx < 145 ? 1 : 0);
        const lanayruSpire = Math.max(0, 10.2 - Math.hypot(tx - 320, ty - 206) * 0.34);
        const dualW = Math.max(0, 9.4 - Math.hypot(tx - 224, ty - 186) * 0.62);
        const dualE = Math.max(0, 9.4 - Math.hypot(tx - 252, ty - 178) * 0.62);
        const crag = Math.sin(tx * 0.28 + ty * 0.21) * 0.62 + Math.cos(tx * 0.45 - ty * 0.32) * 0.32;
        return (2.8 + Math.max(hebraSpire, northCrest, lanayruSpire, dualW, dualE) + crag) * flat;
      }
      if (t === TILE.HIGHLAND) {
        const ridge = Math.sin(tx * 0.14 + ty * 0.11) * 1.15 + Math.cos(tx * 0.22 - ty * 0.19) * 0.68;
        const skirtW = Math.max(0, 5.2 - Math.hypot(tx - 224, ty - 186) * 0.32);
        const skirtE = Math.max(0, 5.2 - Math.hypot(tx - 252, ty - 178) * 0.32);
        const hebraSkirt = Math.max(0, 4.4 - Math.hypot(tx - 28, ty - 95) * 0.14);
        return (1.95 + Math.max(Math.max(0, ridge), skirtW, skirtE, hebraSkirt)) * flat;
      }
      if (t === TILE.SAND) {
        const dune = 0.68 + Math.sin(tx * 0.16 + ty * 0.11) * 0.72 + Math.cos(ty * 0.14 - tx * 0.06) * 0.38;
        return dune * flat;
      }
      if (t === TILE.VOLCANIC) {
        const dCrater = Math.hypot(tx - 310, ty - 42);
        const calderaRim = dCrater < 8 ? Math.max(2.0, 11.4 - (8 - dCrater) * 1.1) : Math.max(0, 11.8 - dCrater * 0.145);
        const crags = Math.sin(tx * 0.34) * Math.cos(ty * 0.34) * 0.48;
        return (0.48 + calderaRim + crags) * flat;
      }
      if (t === TILE.FOREST_GRASS || t === TILE.FLOOR) {
        const roll = Math.sin(tx * 0.085) * Math.cos(ty * 0.085) * 0.64 + Math.sin(tx * 0.19 + ty * 0.17) * 0.22;
        return Math.max(-0.08, roll * flat);
      }
    } else if (map.region === "sky_islands") {
      if (t === TILE.HIGHLAND) return 1.15 + Math.sin(tx * 0.3 + ty * 0.25) * 0.12;
      return 0.10 + Math.sin(tx * 0.35 + ty * 0.28) * 0.08;
    }
    return Math.sin(tx * 0.3 + ty * 0.22) * 0.04;
  }

  // Average surrounding tiles at grid corner (gx, gy) with natural beveled shorelines!
  function getCornerHeight(map, gx, gy) {
    const samples = [
      [gx - 1, gy - 1],
      [gx, gy - 1],
      [gx - 1, gy],
      [gx, gy]
    ];
    let sum = 0;
    let cnt = 0;
    let hasWater = false;
    let hasLava = false;
    for (const [sx, sy] of samples) {
      const t = map.getTile(sx, sy);
      if (t === TILE.WATER) hasWater = true;
      else if (t === TILE.LAVA) hasLava = true;
      else if (isSmoothNaturalTile(t)) {
        sum += getTileHeight(map, sx, sy);
        cnt++;
      }
    }
    if (cnt === 0) return getTileHeight(map, gx, gy);
    let h = sum / cnt;
    if (hasWater) h = Math.min(h, 0.08) * 0.45 - 0.10;
    else if (hasLava) h = Math.min(h, 0.25) * 0.45 - 0.08;
    return h;
  }

  function getCornerNormal(map, gx, gy) {
    const hL = getCornerHeight(map, gx - 1, gy);
    const hR = getCornerHeight(map, gx + 1, gy);
    const hU = getCornerHeight(map, gx, gy - 1);
    const hD = getCornerHeight(map, gx, gy + 1);
    const nx = hL - hR;
    const ny = 2.0;
    const nz = hU - hD;
    const len = Math.hypot(nx, ny, nz) || 1;
    return [nx / len, ny / len, nz / len];
  }

  function getWalkableSurfaceY(map, wxPx, wyPx) {
    const u = wxPx / TILE_SIZE;
    const v = wyPx / TILE_SIZE;
    const tx = Math.floor(u);
    const ty = Math.floor(v);
    const t = map.getTile(tx, ty);
    if (t === TILE.BRIDGE) {
      return 0.16;
    }
    if (!isSmoothNaturalTile(t) && t !== TILE.TREE && t !== TILE.SKY_TREE) {
      return 0.05;
    }
    const fx = u - tx;
    const fz = v - ty;
    const h00 = getCornerHeight(map, tx, ty);
    const h10 = getCornerHeight(map, tx + 1, ty);
    const h01 = getCornerHeight(map, tx, ty + 1);
    const h11 = getCornerHeight(map, tx + 1, ty + 1);
    const h0 = h00 + (h10 - h00) * fx;
    const h1 = h01 + (h11 - h01) * fx;
    return Math.max(-0.18, h0 + (h1 - h0) * fz);
  }

  function getTileColor(map, tx, ty, t) {
    const n = Math.sin(tx * 12.9898 + ty * 78.233) * 43758.5453;
    const jit = (n - Math.floor(n) - 0.5) * 0.055;
    const elev = map.region === "hyrule" ? getTileHeight(map, tx, ty) : 0;
    let rgb = [0.22, 0.27, 0.34];
    if (t === TILE.FLOOR) {
      rgb = map.region === "hyrule" ? [0.24, 0.58, 0.25] : map.region === "depth_finale" ? [0.14, 0.11, 0.22] : map.region === "shrine_trial" ? [0.16, 0.24, 0.28] : [0.18, 0.22, 0.30];
    } else if (t === TILE.WALL) {
      rgb = map.region === "cavern" || map.region === "depth_finale" ? [0.11, 0.14, 0.21] : map.region === "shrine_trial" ? [0.24, 0.34, 0.36] : [0.34, 0.38, 0.44];
    } else if (t === TILE.DAIS) {
      rgb = [0.76, 0.67, 0.42];
    } else if (t === TILE.CHASM) {
      rgb = [0.08, 0.03, 0.07];
    } else if (t === TILE.WATER) {
      rgb = [0.06, 0.46, 0.68];
    } else if (t === TILE.LAVA) {
      rgb = [0.95, 0.34, 0.08];
    } else if (t === TILE.BRIDGE) {
      rgb = [0.48, 0.36, 0.24];
    } else if (t === TILE.PILLAR) {
      rgb = [0.32, 0.44, 0.46];
    } else if (t === TILE.CRACKED_ROCK) {
      rgb = [0.54, 0.38, 0.28];
    } else if (t === TILE.GATE) {
      rgb = [0.22, 0.52, 0.52];
    } else if (t === TILE.GLOOM_BARRIER) {
      rgb = [0.76, 0.07, 0.22];
    } else if (t === TILE.GLOOM) {
      rgb = [0.48, 0.06, 0.17];
    } else if (t === TILE.SKY_GRASS || t === TILE.SKY_TREE) {
      rgb = [0.85, 0.69, 0.25];
    } else if (t === TILE.FOREST_GRASS) {
      rgb = [0.17, 0.48, 0.22];
    } else if (t === TILE.TREE) {
      if (tx < 85 && ty < 175 && (ty < 42 || ty > 88)) rgb = [0.72, 0.82, 0.90];
      else if (tx > 218 && ty < 145) rgb = [0.24, 0.19, 0.17];
      else rgb = [0.15, 0.42, 0.20];
    } else if (t === TILE.SAND) {
      rgb = [0.86, 0.74, 0.47];
    } else if (t === TILE.ROAD) {
      rgb = [0.56, 0.51, 0.42];
    } else if (t === TILE.VOLCANIC) {
      rgb = elev > 2.6 ? [0.28, 0.22, 0.21] : [0.21, 0.16, 0.15];
    } else if (t === TILE.SNOW) {
      rgb = elev > 3.2 ? [0.96, 0.99, 1.00] : [0.86, 0.92, 0.98];
    } else if (t === TILE.HIGHLAND) {
      if (tx < 144 && ty > 214) rgb = [0.66, 0.39, 0.26];
      else if (elev > 1.8) rgb = [0.50, 0.53, 0.56];
      else rgb = [0.34, 0.49, 0.29];
    }
    return [
      Math.max(0, Math.min(1, rgb[0] + jit)),
      Math.max(0, Math.min(1, rgb[1] + jit)),
      Math.max(0, Math.min(1, rgb[2] + jit))
    ];
  }

  class ZeldaRenderer3D {
    constructor() {
      this.canvas = document.getElementById("gl-canvas");
      this.engine = this.canvas ? new GL3DEngine(this.canvas) : null;
      this.ready = Boolean(this.engine && this.engine.ready);

      this.viewMat = Mat4.create();
      this.camToWorldMat = Mat4.create();
      this.projMat = Mat4.create();
      this.viewProjMat = Mat4.create();
      this.invViewProjMat = Mat4.create();
      this.lightViewMat = Mat4.create();
      this.lightProjMat = Mat4.create();
      this.lightViewProjMat = Mat4.create();
      this.eyePos = [21.5, 2.0, 9.4];

      this.terrainMesh = this.ready ? this.engine.createDynamicMesh() : null;
      this.horizonMesh = this.ready ? this.engine.createDynamicMesh() : null;
      this.waterMesh = this.ready ? this.engine.createDynamicMesh() : null;
      this.lavaMesh = this.ready ? this.engine.createDynamicMesh() : null;
      this.slashMesh = this.ready ? this.engine.createDynamicMesh() : null;

      this.cachedRegion = null;
      this.cachedChunkKey = null;
      this.cachedCenterTx = -999;
      this.cachedCenterTy = -999;
      this.cachedTerraRev = -1;
      this.cachedHorizonRegion = null;
      this.treePositions = [];
      this.detailProps = [];

      this.smoothCamX = 21.5;
      this.smoothCamZ = 9.4;
      this.smoothCamY = 0;
    }

    resize(width, height, dpr) {
      if (!this.ready || !this.canvas) return;
      const w = Math.max(1, Math.floor(width * dpr));
      const h = Math.max(1, Math.floor(height * dpr));
      if (this.canvas.width !== w || this.canvas.height !== h) {
        this.canvas.width = w;
        this.canvas.height = h;
      }
      const gl = this.engine.gl;
      gl.viewport(0, 0, gl.drawingBufferWidth || w, gl.drawingBufferHeight || h);
      gl.clearColor(0.027, 0.043, 0.063, 1.0);
    }

    rebuildTerrain(map, centerTx, centerTy) {
      const builder = new MeshBuilder();
      const waterB = new MeshBuilder();
      const lavaB = new MeshBuilder();
      const trees = [];
      const details = [];

      const isHyrule = map.region === "hyrule";
      const halfSpan = isHyrule ? 34 : Math.max(map.width, map.height);
      const minX = isHyrule ? Math.max(0, centerTx - halfSpan) : 0;
      const maxX = isHyrule ? Math.min(map.width - 1, centerTx + halfSpan) : map.width - 1;
      const minY = isHyrule ? Math.max(0, centerTy - halfSpan) : 0;
      const maxY = isHyrule ? Math.min(map.height - 1, centerTy + halfSpan) : map.height - 1;

      const pushQuad = (target, p0, p1, p2, p3, nx, ny, nz, col, colBot = col) => {
        const i0 = target.addVertex(p0[0], p0[1], p0[2], nx, ny, nz, colBot[0], colBot[1], colBot[2]);
        const i1 = target.addVertex(p1[0], p1[1], p1[2], nx, ny, nz, colBot[0], colBot[1], colBot[2]);
        const i2 = target.addVertex(p2[0], p2[1], p2[2], nx, ny, nz, col[0], col[1], col[2]);
        const i3 = target.addVertex(p3[0], p3[1], p3[2], nx, ny, nz, col[0], col[1], col[2]);
        target.addQuad(i0, i1, i2, i3);
      };

      const pushSmoothQuad = (target, p0, p1, p2, p3, n0, n1, n2, n3, col) => {
        const i0 = target.addVertex(p0[0], p0[1], p0[2], n0[0], n0[1], n0[2], col[0], col[1], col[2]);
        const i1 = target.addVertex(p1[0], p1[1], p1[2], n1[0], n1[1], n1[2], col[0], col[1], col[2]);
        const i2 = target.addVertex(p2[0], p2[1], p2[2], n2[0], n2[1], n2[2], col[0], col[1], col[2]);
        const i3 = target.addVertex(p3[0], p3[1], p3[2], n3[0], n3[1], n3[2], col[0], col[1], col[2]);
        target.addQuad(i0, i1, i2, i3);
      };

      const isSolidWall = (tt) =>
        tt === TILE.WALL || tt === TILE.PILLAR || tt === TILE.CRACKED_ROCK || tt === TILE.GATE || tt === TILE.GLOOM_BARRIER;

      const pushBakedBoulder = (wx, wy, wz, sc, rot, cr, cg, cb) => {
        const stacks = 5, slices = 7;
        const base = builder.verts.length / 9;
        const cR = Math.cos(rot), sR = Math.sin(rot);
        for (let y = 0; y <= stacks; y++) {
          const v = y / stacks;
          const phi = v * Math.PI;
          const sp = Math.sin(phi), cp = Math.cos(phi);
          for (let x = 0; x <= slices; x++) {
            const u = x / slices;
            const seam = x === slices ? 0 : u;
            const th = u * Math.PI * 2;
            const crag = 0.78 + 0.22 * Math.sin(seam * 12.56 + rot) * Math.cos(phi * 3.5);
            const r = sc * 0.45 * crag;
            const lx = r * sp * Math.cos(th), ly = r * 0.72 * cp, lz = r * sp * Math.sin(th);
            const rx = lx * cR - lz * sR, rz = lx * sR + lz * cR;
            const sh = 0.8 + 0.2 * cp;
            builder.addVertex(wx + rx, wy + ly + sc * 0.14, wz + rz, sp * Math.cos(th + rot), cp, sp * Math.sin(th + rot), cr * sh, cg * sh, cb * sh);
          }
        }
        const stride = slices + 1;
        for (let y = 0; y < stacks; y++) {
          for (let x = 0; x < slices; x++) {
            const i0 = base + y * stride + x;
            builder.addQuad(i0, i0 + stride, i0 + stride + 1, i0 + 1);
          }
        }
      };

      for (let ty = minY; ty <= maxY; ty++) {
        for (let tx = minX; tx <= maxX; tx++) {
          const t = map.getTile(tx, ty);
          if (t === TILE.SKY_VOID) continue;

          const tileY = getWalkableSurfaceY(map, (tx + 0.5) * TILE_SIZE, (ty + 0.5) * TILE_SIZE);
          const th = Math.abs(Math.sin(tx * 127.1 + ty * 311.7) * 43758.5453) % 1;

          if (t === TILE.TREE || t === TILE.SKY_TREE) {
            let species = "oak";
            if (t === TILE.SKY_TREE) species = "sky_birch";
            else if (map.region === "hyrule") {
              if ((tx < 95 && ty > 72 && ty < 185) || (ty < 42 && tx < 145) || Math.hypot(tx - 318, ty - 208) < 28) species = "snow_pine";
              else if (tx > 218 && ty < 145) species = "volcanic_char";
              else if (tx < 144 && ty > 214) species = "palm";
              else if (Math.hypot(tx - 226, ty - 252) < 55) species = th > 0.35 ? "sakura" : "oak";
              else if (tx > 224 && ty > 275) species = th > 0.42 ? "ginkgo" : "oak";
              else if (tx > 240 && ty > 215 && ty <= 275) species = th > 0.48 ? "zora_willow" : "sakura";
            }
            trees.push({ x: tx + 0.5, z: ty + 0.5, y: tileY - 0.06, isSky: t === TILE.SKY_TREE, species, seed: th });
          } else if (t === TILE.FLOOR || t === TILE.FOREST_GRASS || t === TILE.SKY_GRASS || t === TILE.HIGHLAND || t === TILE.SNOW || t === TILE.GLOOM) {
            if (map.region === "cavern" || map.region === "depth_finale") {
              if (th > 0.895 && t !== TILE.WALL) {
                const depthGlowCol = t === TILE.GLOOM || th > 0.96 ? "#ff4e82" : th > 0.93 ? "#58e8ff" : "#4ff2c4";
                details.push({
                  kind: "depths_flora",
                  x: tx + 0.25 + ((th * 11) % 1) * 0.5,
                  z: ty + 0.25 + ((th * 17) % 1) * 0.5,
                  y: tileY - 0.02,
                  scale: 0.72 + (th * 0.55),
                  tint: depthGlowCol,
                  rot: th * 6.28
                });
              }
            } else if (isHyrule || map.region === "sky_islands") {
              if (th >= 0.62 && th < 0.705 && t !== TILE.SNOW && t !== TILE.GLOOM) {
                const bushCol = t === TILE.SKY_GRASS ? "#d99e28" : t === TILE.HIGHLAND ? "#3d5e32" : t === TILE.FOREST_GRASS ? "#1c582b" : "#286e33";
                details.push({
                  kind: "bush",
                  x: tx + 0.24 + ((th * 9) % 1) * 0.52,
                  z: ty + 0.24 + ((th * 15) % 1) * 0.52,
                  y: tileY - 0.04,
                  scale: 0.82 + (th * 0.45),
                  tint: bushCol,
                  hasBerries: th > 0.675,
                  isFlower: th > 0.692,
                  rot: th * 6.28
                });
              } else if (th >= 0.705 && t !== TILE.SNOW && t !== TILE.GLOOM) {
                const wildCol = th > 0.96 ? "#f6ea7e" : th > 0.935 ? "#80e8ff" : t === TILE.SKY_GRASS ? "#efc84a" : t === TILE.HIGHLAND ? "#577346" : t === TILE.FOREST_GRASS ? "#28723a" : "#3a8c3c";
                details.push({
                  kind: "grass",
                  x: tx + 0.18 + ((th * 7) % 1) * 0.64,
                  z: ty + 0.18 + ((th * 13) % 1) * 0.64,
                  y: tileY - 0.03,
                  scale: 0.82 + (th * 0.55),
                  tint: wildCol,
                  flowerTint: th > 0.92 ? (th > 0.96 ? "#ffe26a" : "#ff94b8") : null,
                  rot: th * 6.28
                });
                if (th > 0.81) {
                  details.push({
                    kind: "grass",
                    x: tx + 0.16 + ((th * 23) % 1) * 0.68,
                    z: ty + 0.16 + ((th * 29) % 1) * 0.68,
                    y: tileY - 0.03,
                    scale: 0.68 + ((th * 5) % 0.45),
                    tint: t === TILE.SKY_GRASS ? "#e6b83a" : "#307d34",
                    rot: th * 11.4
                  });
                }
              } else if (th < 0.012 && (t === TILE.FLOOR || t === TILE.SKY_GRASS || t === TILE.HIGHLAND)) {
                details.push({
                  kind: "sky_rubble",
                  x: tx + 0.5,
                  z: ty + 0.5,
                  y: tileY - 0.02,
                  scale: 0.8 + (th * 35) % 0.5,
                  tint: "#586864",
                  rot: th * 12.5
                });
              } else if (th < 0.042) {
                const bc = t === TILE.SKY_GRASS ? [0.58, 0.55, 0.46] : t === TILE.SNOW ? [0.70, 0.76, 0.82] : t === TILE.HIGHLAND ? [0.44, 0.36, 0.30] : [0.36, 0.38, 0.41];
                pushBakedBoulder(tx + 0.5, tileY - 0.05, ty + 0.5, 0.56 + (th * 19) % 0.48, th * 20, bc[0], bc[1], bc[2]);
              }
            }
          } else if (t === TILE.VOLCANIC || t === TILE.SAND) {
            if (th < 0.038) {
              const bc = t === TILE.VOLCANIC ? [0.18, 0.14, 0.13] : [0.72, 0.61, 0.41];
              pushBakedBoulder(tx + 0.5, tileY - 0.05, ty + 0.5, 0.60 + (th * 17) % 0.5, th * 22, bc[0], bc[1], bc[2]);
            }
          } else if (t === TILE.WATER && isHyrule && th > 0.90) {
            // Floating ToTK Water Lily Pads & Lotus Buds on tranquil Hyrule ponds
            details.push({
              kind: "water_lily",
              x: tx + 0.28 + ((th * 13) % 1) * 0.44,
              z: ty + 0.28 + ((th * 19) % 1) * 0.44,
              y: -0.06,
              scale: 0.75 + (th % 0.45),
              hasLotus: th > 0.955,
              rot: th * 14.0
            });
          } else if (t === TILE.WATER && isHyrule && th > 0.78 && th <= 0.90) {
            const nearShore =
              map.getTile(tx + 1, ty) !== TILE.WATER ||
              map.getTile(tx - 1, ty) !== TILE.WATER ||
              map.getTile(tx, ty + 1) !== TILE.WATER ||
              map.getTile(tx, ty - 1) !== TILE.WATER;
            if (nearShore) {
              details.push({
                kind: "reed",
                x: tx + 0.2 + ((th * 17) % 1) * 0.6,
                z: ty + 0.2 + ((th * 23) % 1) * 0.6,
                y: -0.10,
                scale: 0.8 + (th % 0.42),
                rot: th * 11.0
              });
            }
          }

          const col = getTileColor(map, tx, ty, t);
          const x0 = tx, x1 = tx + 1;
          const z0 = ty, z1 = ty + 1;
          const smooth = isSmoothNaturalTile(t);

          let h00, h10, h01, h11;
          if (smooth) {
            h00 = getCornerHeight(map, x0, z0);
            h10 = getCornerHeight(map, x1, z0);
            h01 = getCornerHeight(map, x0, z1);
            h11 = getCornerHeight(map, x1, z1);
          } else {
            const h = getTileHeight(map, tx, ty);
            h00 = h10 = h01 = h11 = h;
          }

          // Per-tile Crevice Ambient Occlusion & Wet Shoreline/Ember Trim
          let ao = 1.0;
          let shoreGlow = 0;
          if (!isSolidWall(t)) {
            const nbs = [map.getTile(tx - 1, ty), map.getTile(tx + 1, ty), map.getTile(tx, ty - 1), map.getTile(tx, ty + 1)];
            let wallsAdj = 0;
            for (const nt of nbs) {
              if (isSolidWall(nt)) wallsAdj++;
              else if (nt === TILE.WATER) shoreGlow = 1;
              else if (nt === TILE.LAVA) shoreGlow = 2;
            }
            if (wallsAdj > 0) ao = Math.max(0.68, 1.0 - wallsAdj * 0.14);
          }
          const topCol = [
            Math.max(0, Math.min(1, col[0] * ao + (shoreGlow === 2 ? 0.18 : 0) - (shoreGlow === 1 ? 0.05 : 0))),
            Math.max(0, Math.min(1, col[1] * ao + (shoreGlow === 2 ? 0.05 : shoreGlow === 1 ? 0.04 : 0))),
            Math.max(0, Math.min(1, col[2] * ao + (shoreGlow === 1 ? 0.09 : 0)))
          ];

          if (smooth) {
            const n01 = getCornerNormal(map, x0, z1);
            const n11 = getCornerNormal(map, x1, z1);
            const n10 = getCornerNormal(map, x1, z0);
            const n00 = getCornerNormal(map, x0, z0);
            pushSmoothQuad(
              builder,
              [x0, h01, z1],
              [x1, h11, z1],
              [x1, h10, z0],
              [x0, h00, z0],
              n01, n11, n10, n00,
              topCol
            );
          } else {
            pushQuad(
              builder,
              [x0, h01, z1],
              [x1, h11, z1],
              [x1, h10, z0],
              [x0, h00, z0],
              0, 1, 0,
              topCol, topCol
            );
          }

          // Separate Animated Water & Molten Lava Fluid Planes
          if (t === TILE.WATER) {
            pushQuad(waterB, [x0, -0.09, z1], [x1, -0.09, z1], [x1, -0.09, z0], [x0, -0.09, z0], 0, 1, 0, [0.16, 0.70, 0.90]);
          } else if (t === TILE.LAVA) {
            pushQuad(lavaB, [x0, -0.10, z1], [x1, -0.10, z1], [x1, -0.10, z0], [x0, -0.10, z0], 0, 1, 0, [1.0, 0.42, 0.10]);
          }

          // Architectural cliffs / Sky Island sculpted pale stone undersides with Bottom AO gradient
          const solidWall = isSolidWall(t);
          const sideColorTop = t === TILE.SKY_GRASS || t === TILE.SKY_TREE
            ? [0.68, 0.62, 0.50]
            : t === TILE.DAIS
            ? [0.60, 0.54, 0.36]
            : solidWall
            ? [col[0] * 0.88, col[1] * 0.88, col[2] * 0.92]
            : [col[0] * 0.76, col[1] * 0.76, col[2] * 0.76];
          const sideColorBot = [sideColorTop[0] * 0.52, sideColorTop[1] * 0.52, sideColorTop[2] * 0.56];

          const dirs = [
            [0, 1, 0, 1, x0, z1, x1, z1, h01, h11],
            [0, -1, 0, -1, x1, z0, x0, z0, h10, h00],
            [1, 0, 1, 0, x1, z1, x1, z0, h11, h10],
            [-1, 0, -1, 0, x0, z0, x0, z1, h00, h01]
          ];
          for (const [ox, oz, snx, snz, sx0, sz0, sx1, sz1, ch0, ch1] of dirs) {
            const nt = map.getTile(tx + ox, ty + oz);
            const drop = nt === TILE.SKY_VOID;
            if (!smooth || !isSmoothNaturalTile(nt) || drop) {
              const nh = drop ? Math.min(ch0, ch1) - 1.85 : getTileHeight(map, tx + ox, ty + oz);
              if (ch0 > nh + 0.03 || ch1 > nh + 0.03) {
                pushQuad(builder, [sx0, nh, sz0], [sx1, nh, sz1], [sx1, ch1, sz1], [sx0, ch0, sz0], snx, 0, snz, sideColorTop, sideColorBot);
              }
            }
          }
        }
      }

      this.engine.updateDynamicMesh(this.terrainMesh, builder);
      this.engine.updateDynamicMesh(this.waterMesh, waterB);
      this.engine.updateDynamicMesh(this.lavaMesh, lavaB);
      this.treePositions = trees;
      this.detailProps = details;
    }

    rebuildHyruleHorizon(map, centerTx, centerTy, halfSpan = 38) {
      const builder = new MeshBuilder();
      if (map.region !== "hyrule") {
        this.engine.updateDynamicMesh(this.horizonMesh, builder);
        return;
      }
      const step = 4;
      const inMinX = Math.max(0, centerTx - halfSpan + step);
      const inMaxX = Math.min(map.width - 1, centerTx + halfSpan - step);
      const inMinY = Math.max(0, centerTy - halfSpan + step);
      const inMaxY = Math.min(map.height - 1, centerTy + halfSpan - step);

      for (let ty = 0; ty < map.height - step; ty += step) {
        for (let tx = 0; tx < map.width - step; tx += step) {
          // Skip active detailed chunk interior completely to eliminate coarse/fine Z-fighting!
          if (tx >= inMinX && tx + step <= inMaxX && ty >= inMinY && ty + step <= inMaxY) {
            continue;
          }
          const t = map.getTile(tx + 2, ty + 2);
          const col = getTileColor(map, tx, ty, t);
          const nearSeam = tx + step >= inMinX - step && tx <= inMaxX + step && ty + step >= inMinY - step && ty <= inMaxY + step;
          const drop = nearSeam ? 0.18 : 0.04;
          const h00 = getTileHeight(map, tx, ty) - drop;
          const h10 = getTileHeight(map, tx + step, ty) - drop;
          const h01 = getTileHeight(map, tx, ty + step) - drop;
          const h11 = getTileHeight(map, tx + step, ty + step) - drop;
          let nx = (h00 + h01 - h10 - h11) * 0.25;
          let ny = 1;
          let nz = (h00 + h10 - h01 - h11) * 0.25;
          const nl = Math.hypot(nx, ny, nz) || 1;
          nx /= nl; ny /= nl; nz /= nl;

          const x0 = tx, x1 = tx + step;
          const z0 = ty, z1 = ty + step;
          const i0 = builder.addVertex(x0, h01, z1, nx, ny, nz, col[0], col[1], col[2]);
          const i1 = builder.addVertex(x1, h11, z1, nx, ny, nz, col[0], col[1], col[2]);
          const i2 = builder.addVertex(x1, h10, z0, nx, ny, nz, col[0], col[1], col[2]);
          const i3 = builder.addVertex(x0, h00, z0, nx, ny, nz, col[0], col[1], col[2]);
          builder.addQuad(i0, i1, i2, i3);
        }
      }
      this.engine.updateDynamicMesh(this.horizonMesh, builder);
    }

    ensureTerrainFresh(game) {
      const map = game.map;
      const rev = map.terraRevision || 0;
      const ltx = Math.floor(game.link.x / TILE_SIZE);
      const lty = Math.floor(game.link.y / TILE_SIZE);
      const isHyrule = map.region === "hyrule";
      // Use spatial hysteresis in Hyrule so stepping back and forth across a tile seam never triggers repeated chunk rebuilds
      const movedFar = isHyrule
        ? Math.max(Math.abs(ltx - this.cachedCenterTx), Math.abs(lty - this.cachedCenterTy)) >= 10
        : false;

      if (this.cachedRegion !== map.region || movedFar || this.cachedTerraRev !== rev) {
        this.rebuildTerrain(map, ltx, lty);
        this.rebuildHyruleHorizon(map, ltx, lty, 34);
        this.cachedRegion = map.region;
        this.cachedCenterTx = ltx;
        this.cachedCenterTy = lty;
        this.cachedTerraRev = rev;
        this.cachedHorizonRegion = map.region;
      }
    }

    // =========================================================================
    // True First-Person & Third-Person Camera Setup
    // =========================================================================
    setupCamera(game, width, height, dt) {
      const cam = game.camera;
      const isFP = cam.mode === "first";
      const link = game.link;
      const safeDt = Math.max(0.001, Math.min(0.05, dt || 0.016));

      const targetX = (isFP ? link.x : (cam.x || link.x)) / TILE_SIZE;
      const targetZ = (isFP ? link.y : (cam.y || link.y)) / TILE_SIZE;
      const targetY = getWalkableSurfaceY(game.map, link.x, link.y) + (link.flyZ ? link.flyZ * 0.055 : 0);

      // Horizontal X/Z follows Link cleanly without double-lerp rubber-banding; Y uses smooth framerate-independent damping
      this.smoothCamX = targetX;
      this.smoothCamZ = targetZ;
      if (this.lastCamRegion !== game.map.region || Math.abs(targetY - this.smoothCamY) > 6) {
        this.smoothCamY = targetY;
        this.lastCamRegion = game.map.region;
      } else {
        const yFactor = 1 - Math.exp(-16 * safeDt);
        this.smoothCamY += (targetY - this.smoothCamY) * yFactor;
      }

      const yaw = cam.yaw || 0;
      const pitch = cam.pitch ?? (isFP ? -0.06 : 0.68);
      const shakeX = cam.shake > 0 ? (Math.random() - 0.5) * cam.shake * 0.25 : 0;
      const shakeY = cam.shake > 0 ? (Math.random() - 0.5) * cam.shake * 0.22 : 0;

      const sy = Math.sin(yaw), cy = Math.cos(yaw);
      const cp = Math.cos(pitch), sp = Math.sin(pitch);

      let eyeX, eyeY, eyeZ, lookX, lookY, lookZ;
      if (isFP) {
        const wakeDrop = link.wakingTimer > 0 ? Math.min(1, link.wakingTimer / 1.4) * 0.45 : 0;
        const stepBob = link.isMoving && !link.flying ? Math.sin((link.walkPhase || 0) * 2) * 0.032 : 0;
        eyeX = this.smoothCamX + shakeX;
        eyeY = this.smoothCamY + 1.08 - wakeDrop + stepBob + shakeY;
        eyeZ = this.smoothCamZ;

        // First-Person look direction vector along (yaw, pitch): positive pitch looks UP
        const fwdX = sy * cp;
        const fwdY = sp;
        const fwdZ = -cy * cp;
        lookX = eyeX + fwdX * 10;
        lookY = eyeY + fwdY * 10;
        lookZ = eyeZ + fwdZ * 10;
      } else {
        const dist = cam.dist ?? (game.map.region === "cavern" || game.map.region === "depth_finale" ? 11.8 : 13.4);
        lookX = this.smoothCamX + shakeX;
        lookY = this.smoothCamY + 0.72 + shakeY;
        lookZ = this.smoothCamZ;
        const tpPitch = Math.max(0.28, pitch);
        const tcp = Math.cos(tpPitch), tsp = Math.sin(tpPitch);
        eyeX = lookX - sy * tcp * dist;
        eyeY = lookY + tsp * dist;
        eyeZ = lookZ + cy * tcp * dist;
      }

      this.eyePos[0] = eyeX;
      this.eyePos[1] = eyeY;
      this.eyePos[2] = eyeZ;

      const aspect = Math.max(0.5, width / Math.max(1, height));
      const bowZoom = link.bowDrawing ? (0.4 + (link.bowCharge || 0) * 0.6) : 0;
      const baseFov = isFP ? (link.flying ? 76 : 68) : (link.flying ? 54 : 47);
      const fovDeg = baseFov - bowZoom * (isFP ? 15 : 8);
      Mat4.perspective(this.projMat, (fovDeg * Math.PI) / 180, aspect, isFP ? 0.10 : 0.35, 380.0);
      Mat4.lookAt(this.viewMat, eyeX, eyeY, eyeZ, lookX, lookY, lookZ, 0, 1, 0);
      Mat4.invert(this.camToWorldMat, this.viewMat);
      Mat4.multiply(this.viewProjMat, this.projMat, this.viewMat);
      Mat4.invert(this.invViewProjMat, this.viewProjMat);
    }

    screenToWorldFloor(sx, sy, width, height, link, gameCam) {
      if (!this.ready || !width || !height) return null;
      if (gameCam && gameCam.mode === "first") {
        // In First-Person, aim direction aligns straight ahead along camera yaw!
        const ang = (gameCam.yaw || 0) - Math.PI * 0.5;
        return {
          x: link.x + Math.cos(ang) * 140,
          y: link.y + Math.sin(ang) * 140
        };
      }
      const ndcX = (sx / width) * 2 - 1;
      const ndcY = 1 - (sy / height) * 2;
      const near = Mat4.transformVec4(ndcX, ndcY, -1, 1, this.invViewProjMat);
      const far = Mat4.transformVec4(ndcX, ndcY, 1, 1, this.invViewProjMat);
      if (!near[3] || !far[3]) return null;
      const nx = near[0] / near[3], ny = near[1] / near[3], nz = near[2] / near[3];
      const fx = far[0] / far[3], fy = far[1] / far[3], fz = far[2] / far[3];
      const dy = fy - ny;
      if (Math.abs(dy) < 1e-4) return null;
      const planeY = this.smoothCamY + (link.flyZ ? link.flyZ * 0.055 : 0.45);
      const t = (planeY - ny) / dy;
      if (t <= 0) return null;
      return {
        x: (nx + (fx - nx) * t) * TILE_SIZE,
        y: (nz + (fz - nz) * t) * TILE_SIZE
      };
    }

    projectWorldToScreen(pxX, pxY, heightOffset = 1.6, map, width, height) {
      if (!this.ready) return { x: width * 0.5, y: height * 0.5, visible: false };
      const wx = pxX / TILE_SIZE;
      const wz = pxY / TILE_SIZE;
      const gy = map ? getWalkableSurfaceY(map, pxX, pxY) : 0;
      const v = Mat4.transformVec4(wx, gy + heightOffset, wz, 1, this.viewProjMat);
      if (v[3] <= 0.15) return { x: -999, y: -999, visible: false };
      const ndcX = v[0] / v[3];
      const ndcY = v[1] / v[3];
      return {
        x: (ndcX * 0.5 + 0.5) * width,
        y: (1 - (ndcY * 0.5 + 0.5)) * height,
        visible: ndcX >= -1.08 && ndcX <= 1.08 && ndcY >= -1.08 && ndcY <= 1.08
      };
    }

    getAtmosphereState(game) {
      const reg = game.map.region;
      const t = game.time || 0;
      // 210s continuous Hyrule 24h cycle starting in crisp golden morning/daylight
      const dayAng = 1.05 + t * ((Math.PI * 2) / 210);
      const sunY = Math.sin(dayAng);
      const sunX = Math.cos(dayAng) * 0.82;
      const sunZ = 0.35;
      const dayFactor = Math.max(0, Math.min(1, (sunY + 0.14) / 0.38));
      const golden = Math.exp(-Math.pow((sunY - 0.14) / 0.22, 2));

      // Periodic smooth passing rainstorm & occasional lightning rim flash on Hyrule surface
      const wxCycle = (t * 0.012) % 1;
      const rain = reg === "hyrule" && wxCycle > 0.62 && wxCycle < 0.84
        ? Math.sin(((wxCycle - 0.62) / 0.22) * Math.PI)
        : 0;
      const stormBurst = rain > 0.55 && Math.sin(t * 7.3) * Math.sin(t * 19.1) > 0.93 ? 1.0 : 0.0;

      let sunDir = [sunX, Math.max(0.24, sunY * 0.75 + 0.35), sunZ];
      let sunCol = [
        (1.06 + 0.12 * golden) * (0.42 + 0.58 * dayFactor) * (1 - rain * 0.32) + stormBurst * 0.85,
        (0.95 - 0.16 * golden) * (0.44 + 0.56 * dayFactor) * (1 - rain * 0.26) + stormBurst * 0.90,
        (0.78 - 0.32 * golden) * (0.58 + 0.42 * dayFactor) * (1 - rain * 0.18) + stormBurst * 1.15
      ];
      let skyAmb = [
        0.16 + 0.22 * dayFactor + 0.12 * golden + rain * 0.06 + stormBurst * 0.45,
        0.24 + 0.28 * dayFactor + 0.02 * golden + rain * 0.08 + stormBurst * 0.52,
        0.38 + 0.32 * dayFactor - 0.12 * golden + rain * 0.12 + stormBurst * 0.65
      ];
      let grdAmb = [
        0.09 + 0.12 * dayFactor + 0.06 * golden,
        0.10 + 0.09 * dayFactor,
        0.14 + 0.04 * dayFactor
      ];
      let fogCol = [
        0.10 + (0.48 + 0.22 * golden) * dayFactor - rain * 0.10,
        0.14 + (0.64 + 0.04 * golden) * dayFactor - rain * 0.08,
        0.24 + (0.68 - 0.20 * golden) * dayFactor
      ];
      let fogStart = 58 - rain * 18;
      let fogEnd = 245 - rain * 85;

      if (reg === "cavern" || reg === "depth_finale") {
        const gloomActive = reg === "depth_finale" || (game.flags.ganondorfAwakened && !game.flags.ganondorfDefeated);
        sunDir = [0.25, 0.9, 0.35];
        sunCol = gloomActive ? [0.68, 0.38, 0.48] : [0.42, 0.64, 0.72];
        skyAmb = [0.16, 0.22, 0.28];
        grdAmb = gloomActive ? [0.24, 0.06, 0.12] : [0.06, 0.11, 0.16];
        fogCol = gloomActive ? [0.10, 0.03, 0.07] : [0.03, 0.06, 0.10];
        fogStart = 16;
        fogEnd = 46;
      } else if (reg && reg.startsWith("cave_")) {
        const isLavaCave = reg === "cave_eldin_caldera";
        sunDir = [0.28, 0.92, 0.25];
        sunCol = isLavaCave ? [1.02, 0.62, 0.36] : [0.58, 0.88, 0.96];
        skyAmb = isLavaCave ? [0.32, 0.15, 0.12] : [0.18, 0.30, 0.38];
        grdAmb = isLavaCave ? [0.30, 0.10, 0.06] : [0.08, 0.14, 0.20];
        fogCol = isLavaCave ? [0.16, 0.05, 0.03] : [0.05, 0.12, 0.18];
        fogStart = 13;
        fogEnd = 42;
      } else if (reg === "shrine_trial") {
        sunDir = [0.35, 0.92, 0.25];
        sunCol = [0.78, 1.05, 0.98];
        skyAmb = [0.34, 0.58, 0.62];
        grdAmb = [0.14, 0.28, 0.32];
        fogCol = [0.08, 0.22, 0.28];
        fogStart = 16;
        fogEnd = 46;
      } else if (reg === "dungeon_fire") {
        sunDir = [0.3, 0.85, 0.3];
        sunCol = [1.05, 0.58, 0.32];
        skyAmb = [0.34, 0.16, 0.12];
        grdAmb = [0.38, 0.12, 0.06];
        fogCol = [0.22, 0.07, 0.04];
        fogStart = 16;
        fogEnd = 52;
      } else if (reg && reg.startsWith("dungeon_")) {
        sunDir = [0.4, 0.88, 0.32];
        sunCol = reg === "dungeon_lightning" ? [1.05, 0.92, 0.55] : reg === "dungeon_wind" ? [0.85, 1.02, 1.05] : [0.75, 0.96, 0.74];
        skyAmb = reg === "dungeon_lightning" ? [0.42, 0.36, 0.22] : [0.32, 0.48, 0.44];
        grdAmb = [0.16, 0.20, 0.22];
        fogCol = reg === "dungeon_lightning" ? [0.24, 0.20, 0.09] : reg === "dungeon_wind" ? [0.28, 0.44, 0.52] : [0.10, 0.22, 0.14];
        fogStart = 18;
        fogEnd = 54;
      } else if (reg === "sky_islands") {
        sunDir = [0.55, 0.78, -0.3];
        sunCol = [1.14, 1.02, 0.82];
        skyAmb = [0.48, 0.66, 0.86];
        grdAmb = [0.32, 0.28, 0.20];
        fogCol = [0.70, 0.90, 0.98];
        fogStart = 38;
        fogEnd = 135;
      } else {
        const ltx = game.link.x / TILE_SIZE;
        const lty = game.link.y / TILE_SIZE;
        if (ltx > 218 && lty < 145) {
          sunCol = [Math.max(sunCol[0], 1.04), sunCol[1] * 0.82, sunCol[2] * 0.62];
          fogCol = [0.46, 0.32, 0.25];
          grdAmb = [0.35, 0.16, 0.11];
        } else if (ltx < 144 && lty > 214) {
          sunCol = [sunCol[0] * 1.08, sunCol[1] * 0.98, sunCol[2] * 0.82];
          fogCol = [0.82, 0.72, 0.52];
        } else if ((ltx < 76 && lty > 72 && lty < 185) || Math.hypot(ltx - 318, lty - 208) < 28) {
          sunCol = [sunCol[0] * 0.94, sunCol[1] * 1.02, sunCol[2] * 1.12];
          skyAmb = [0.52, 0.68, 0.86];
          fogCol = [0.74, 0.85, 0.96];
        } else if (ltx < 144 && lty < 146) {
          sunCol = [sunCol[0] * 0.84, sunCol[1] * 0.96, sunCol[2] * 0.82];
          fogCol = [0.34, 0.52, 0.42];
        }
      }
      this.curAtmosphere = { sunDir, sunCol, skyAmb, grdAmb, fogCol, fogStart, fogEnd, rain, stormBurst, dayFactor, golden };
      return this.curAtmosphere;
    }

    applyLightingUniforms(game) {
      const eng = this.engine;
      const gl = eng.gl;
      const loc = eng.litLoc;
      const reg = game.map.region;
      const atmo = this.curAtmosphere || this.getAtmosphereState(game);
      const { sunDir, sunCol, skyAmb, grdAmb, fogCol, fogStart, fogEnd } = atmo;

      gl.uniformMatrix4fv(loc.uViewProj, false, this.viewProjMat);
      if (loc.uLightViewProj) {
        gl.uniformMatrix4fv(loc.uLightViewProj, false, this.lightViewProjMat);
      }
      if (loc.uShadowTex && eng.shadowTex) {
        gl.activeTexture(gl.TEXTURE1);
        gl.bindTexture(gl.TEXTURE_2D, eng.shadowTex);
        gl.uniform1i(loc.uShadowTex, 1);
        gl.activeTexture(gl.TEXTURE0);
      }
      const shadowsOn = eng.shadowTex && eng.beginShadowPass && (!window.ZeldaCloud || window.ZeldaCloud.settings.highDetail !== false);
      if (loc.uShadowEnabled) {
        gl.uniform1f(loc.uShadowEnabled, shadowsOn ? 1.0 : 0.0);
      }
      if (loc.uWeatherRain) {
        gl.uniform1f(loc.uWeatherRain, atmo.rain || 0.0);
      }
      gl.uniform3f(loc.uCamPos, this.eyePos[0], this.eyePos[1], this.eyePos[2]);
      gl.uniform1f(loc.uTime, game.time);
      gl.uniform3f(loc.uSunDir, sunDir[0], sunDir[1], sunDir[2]);
      gl.uniform3f(loc.uSunColor, sunCol[0], sunCol[1], sunCol[2]);
      gl.uniform3f(loc.uSkyAmbient, skyAmb[0], skyAmb[1], skyAmb[2]);
      gl.uniform3f(loc.uGroundAmbient, grdAmb[0], grdAmb[1], grdAmb[2]);
      gl.uniform3f(loc.uFogColor, fogCol[0], fogCol[1], fogCol[2]);
      gl.uniform1f(loc.uFogStart, fogStart);
      gl.uniform1f(loc.uFogEnd, fogEnd);

      const lx = game.link.x / TILE_SIZE;
      const lz = game.link.y / TILE_SIZE;
      const ly = getWalkableSurfaceY(game.map, game.link.x, game.link.y) + 1.0;

      const pts = [];
      pts.push({ x: lx, y: ly, z: lz, c: game.link.attackTimer > 0 ? [0.45, 1.35, 1.08] : [0.16, 0.48, 0.42] });

      const candidates = [];
      if (game.ganondorf && game.ganondorf.visible) {
        candidates.push({
          d: Math.hypot(game.ganondorf.x / TILE_SIZE - lx, game.ganondorf.y / TILE_SIZE - lz),
          x: game.ganondorf.x / TILE_SIZE, y: 1.5, z: game.ganondorf.y / TILE_SIZE, c: [1.45, 0.22, 0.36]
        });
      }
      for (const sum of game.summons) {
        if (sum.kind === "beacon" || sum.kind === "bomb") {
          const sx = sum.x / TILE_SIZE, sz = sum.y / TILE_SIZE;
          candidates.push({ d: Math.hypot(sx - lx, sz - lz), x: sx, y: 1.4, z: sz, c: sum.kind === "bomb" ? [1.3, 0.5, 0.18] : [0.35, 1.25, 0.95] });
        }
      }
      for (const p of game.map.props) {
        if (p.type === "brazier" || p.type === "crystal" || p.type === "sword_shard" || p.type === "shrine" || p.type === "tower" || p.type === "geoglyph") {
          const px = p.x / TILE_SIZE, pz = p.y / TILE_SIZE;
          const d = Math.hypot(px - lx, pz - lz);
          if (d < 18) {
            const col = p.type === "brazier"
              ? (p.gloomTint && (reg === "depth_finale" || (game.flags.ganondorfAwakened && !game.flags.ganondorfDefeated)) ? [1.25, 0.25, 0.38] : [1.18, 0.68, 0.24])
              : p.type === "geoglyph"
              ? [1.2, 0.98, 0.42]
              : p.type === "sword_shard"
              ? [0.65, 1.28, 1.12]
              : [0.35, 0.98, 0.85];
            candidates.push({ d, x: px, y: 1.2, z: pz, c: col });
          }
        }
      }
      candidates.sort((a, b) => a.d - b.d);
      for (let i = 0; i < 3; i++) {
        pts.push(candidates[i] || { x: lx, y: ly + 10, z: lz, c: [0, 0, 0] });
      }
      for (let i = 0; i < 4; i++) {
        gl.uniform3f(loc.uPointPos[i], pts[i].x, pts[i].y, pts[i].z);
        gl.uniform3f(loc.uPointColor[i], pts[i].c[0], pts[i].c[1], pts[i].c[2]);
      }
    }

    // =========================================================================
    // Opaque Tears of the Kingdom Landmarks, Trees, Shrines, Towers, Castles
    // =========================================================================
    drawOpaquePropsAndLandmarks(game, translucentQueue) {
      const eng = this.engine;
      const m = eng.meshes;
      const s = eng.stack;
      const t = game.time;
      const map = game.map;
      const ltx = game.link.x / TILE_SIZE;
      const ltz = game.link.y / TILE_SIZE;

      const isShad = !!eng.shadowPassActive;
      const maxTreeDist = isShad ? 25 : 36;

      // 1. Biome-Specific Ultra-Detailed 3D Trees, Reactive Bushes, Grass & Depths Bioluminescence
      for (const tr of this.treePositions) {
        if (Math.hypot(tr.x - ltx, tr.z - ltz) > maxTreeDist) continue;
        const swayZ = Math.sin(t * 1.45 + tr.x * 1.3 + tr.z * 0.7) * 0.028;
        const swayX = Math.cos(t * 1.15 + tr.z * 1.1) * 0.016;
        const sc = 0.88 + (tr.seed || 0) * 0.42;
        this.drawShadowDisc(tr.x, tr.z, tr.y + 0.06, 0.94 * sc, 0.30);

        s.push();
        s.translate(tr.x, tr.y, tr.z);
        s.rotateY((tr.seed || 0) * 6.28);
        s.scale(sc, sc, sc);
        s.rotateZ(swayZ);
        s.rotateX(swayX);

        const sp = tr.species || (tr.isSky ? "sky_birch" : "oak");
        if (sp === "sky_birch") {
          Rigs.drawUnit(eng, m.cone, 0.46, 0.36, 0.46, { tint: "#cfc4ab", texMode: 1 });
          s.push(); s.translate(0, 0.64, 0); Rigs.drawUnit(eng, m.cyl, 0.22, 1.30, 0.22, { tint: "#e6dec8", texMode: 1 }); s.pop();
          s.push(); s.translate(0.20, 1.06, 0.08); s.rotateZ(-0.58); Rigs.drawUnit(eng, m.cyl, 0.11, 0.62, 0.11, { tint: "#dfd6c0", texMode: 1 }); s.pop();
          s.push(); s.translate(-0.18, 1.14, -0.06); s.rotateZ(0.52); Rigs.drawUnit(eng, m.cyl, 0.10, 0.54, 0.10, { tint: "#dfd6c0", texMode: 1 }); s.pop();
          s.push(); s.translate(0, 1.38, 0); Rigs.drawUnit(eng, m.foliage, 1.24, 0.78, 1.24, { tint: "#d6941f", texMode: 1 }); s.pop();
          s.push(); s.translate(0.28, 1.68, 0.14); Rigs.drawUnit(eng, m.foliage, 0.90, 0.66, 0.90, { tint: "#edb836", texMode: 1 }); s.pop();
          s.push(); s.translate(-0.22, 1.82, -0.10); Rigs.drawUnit(eng, m.foliage, 0.78, 0.62, 0.78, { tint: "#f7cf54", texMode: 1 }); s.pop();
          s.push(); s.translate(0.06, 2.08, 0.04); Rigs.drawUnit(eng, m.foliage, 0.56, 0.48, 0.56, { tint: "#ffe688", texMode: 1 }); s.pop();
        } else if (sp === "snow_pine") {
          Rigs.drawUnit(eng, m.cone, 0.44, 0.34, 0.44, { tint: "#3a281d", texMode: 1 });
          s.push(); s.translate(0, 0.76, 0); Rigs.drawUnit(eng, m.cyl, 0.22, 1.54, 0.22, { tint: "#4a3325", texMode: 1 }); s.pop();
          s.push(); s.translate(0, 1.12, 0); Rigs.drawUnit(eng, m.cone, 1.50, 1.02, 1.50, { tint: "#193b31", texMode: 1 }); s.pop();
          s.push(); s.translate(0, 1.22, 0); Rigs.drawUnit(eng, m.cone, 1.30, 0.60, 1.30, { tint: "#dcebf6", texMode: 1 }); s.pop();
          s.push(); s.translate(0, 1.66, 0); Rigs.drawUnit(eng, m.cone, 1.14, 0.94, 1.14, { tint: "#1e473b", texMode: 1 }); s.pop();
          s.push(); s.translate(0, 1.78, 0); Rigs.drawUnit(eng, m.cone, 0.94, 0.58, 0.94, { tint: "#e5f2fa", texMode: 1 }); s.pop();
          s.push(); s.translate(0, 2.18, 0); Rigs.drawUnit(eng, m.cone, 0.78, 0.80, 0.78, { tint: "#245446", texMode: 1 }); s.pop();
          s.push(); s.translate(0, 2.46, 0); Rigs.drawUnit(eng, m.cone, 0.52, 0.56, 0.52, { tint: "#f0f7fc", texMode: 1 }); s.pop();
        } else if (sp === "sakura" || sp === "ginkgo") {
          const isSak = sp === "sakura";
          Rigs.drawUnit(eng, m.cone, 0.48, 0.36, 0.48, { tint: "#483226", texMode: 1 });
          s.push(); s.translate(0, 0.60, 0); Rigs.drawUnit(eng, m.cyl, 0.24, 1.20, 0.24, { tint: "#5a3f30", texMode: 1 }); s.pop();
          s.push(); s.translate(0.25, 1.04, 0.10); s.rotateZ(-0.64); Rigs.drawUnit(eng, m.cyl, 0.11, 0.66, 0.11, { tint: "#5a3f30", texMode: 1 }); s.pop();
          s.push(); s.translate(-0.23, 1.14, -0.08); s.rotateZ(0.56); Rigs.drawUnit(eng, m.cyl, 0.10, 0.60, 0.10, { tint: "#5a3f30", texMode: 1 }); s.pop();
          s.push(); s.translate(0.05, 1.18, -0.18); s.rotateX(-0.48); Rigs.drawUnit(eng, m.cyl, 0.09, 0.52, 0.09, { tint: "#5a3f30", texMode: 1 }); s.pop();
          s.push(); s.translate(0, 1.42, 0); Rigs.drawUnit(eng, m.foliage, 1.30, 0.72, 1.30, { tint: isSak ? "#ea94b2" : "#df9f24", texMode: 1 }); s.pop();
          s.push(); s.translate(0.34, 1.68, 0.15); Rigs.drawUnit(eng, m.foliage, 0.96, 0.60, 0.96, { tint: isSak ? "#f7b8ce" : "#f2be3d", texMode: 1 }); s.pop();
          s.push(); s.translate(-0.30, 1.76, -0.14); Rigs.drawUnit(eng, m.foliage, 0.88, 0.58, 0.88, { tint: isSak ? "#ffd2e2" : "#f8d464", texMode: 1 }); s.pop();
          s.push(); s.translate(0.04, 2.02, -0.06); Rigs.drawUnit(eng, m.foliage, 0.68, 0.50, 0.68, { tint: isSak ? "#ffe4ee" : "#ffe68a", texMode: 1 }); s.pop();
        } else if (sp === "palm") {
          s.push(); s.rotateZ(0.12);
          s.push(); s.translate(0, 0.52, 0); Rigs.drawUnit(eng, m.cyl, 0.24, 1.06, 0.24, { tint: "#7a5838", texMode: 1 }); s.pop();
          s.push(); s.translate(0.11, 1.38, 0); s.rotateZ(-0.16); Rigs.drawUnit(eng, m.cyl, 0.18, 0.94, 0.18, { tint: "#8c6844", texMode: 1 }); s.pop();
          s.translate(0.18, 1.84, 0);
          for (let c = 0; c < 4; c++) {
            const ca = c * 1.57;
            s.push(); s.translate(Math.cos(ca) * 0.14, -0.07, Math.sin(ca) * 0.14);
            Rigs.drawUnit(eng, m.sphereLow, 0.14, 0.16, 0.14, { tint: c % 2 === 0 ? "#5c3b1e" : "#4f6f2e", texMode: 1 });
            s.pop();
          }
          for (let f = 0; f < 8; f++) {
            s.push(); s.rotateY(f * 0.785 + swayZ * 1.4); s.rotateZ(0.14 + (f % 2) * 0.08);
            Rigs.drawUnit(eng, m.palmFrond, 0.92, 0.94, 0.98, { tint: f % 2 === 0 ? "#2e7f40" : "#44a852", texMode: 1, doubleSided: true });
            s.pop();
          }
          s.pop();
        } else if (sp === "volcanic_char") {
          Rigs.drawUnit(eng, m.cone, 0.44, 0.34, 0.44, { tint: "#241c1b", texMode: 1 });
          s.push(); s.translate(0, 0.68, 0); Rigs.drawUnit(eng, m.cyl, 0.21, 1.38, 0.21, { tint: "#2f2422", texMode: 3 }); s.pop();
          s.push(); s.translate(0.24, 1.18, 0.05); s.rotateZ(-0.72); Rigs.drawUnit(eng, m.cyl, 0.09, 0.68, 0.09, { tint: "#3b2824", emissive: "#c84418", emissiveIntensity: 0.38 }); s.pop();
          s.push(); s.translate(-0.22, 1.32, -0.08); s.rotateZ(0.68); Rigs.drawUnit(eng, m.cyl, 0.08, 0.56, 0.08, { tint: "#2f2422" }); s.pop();
        } else if (sp === "zora_willow") {
          Rigs.drawUnit(eng, m.cone, 0.42, 0.32, 0.42, { tint: "#4a5c6a", texMode: 4 });
          s.push(); s.translate(0, 0.72, 0); Rigs.drawUnit(eng, m.cyl, 0.23, 1.45, 0.23, { tint: "#5a6e7c", specPower: 42, texMode: 4 }); s.pop();
          s.push(); s.translate(0, 1.52, 0); Rigs.drawUnit(eng, m.foliage, 1.24, 1.08, 1.24, { tint: "#327a7e", texMode: 1 }); s.pop();
          s.push(); s.translate(0.24, 1.88, 0.10); Rigs.drawUnit(eng, m.foliage, 0.86, 0.82, 0.86, { tint: "#4ea8a6", texMode: 1 }); s.pop();
          s.push(); s.translate(0, 2.12, 0); Rigs.drawUnit(eng, m.foliage, 0.72, 0.68, 0.72, { tint: "#7ad9d4", texMode: 1 }); s.pop();
        } else {
          // Great Hyrule Oak: gnarled roots, forked boughs, 4 foliage tiers & occasional hanging apples!
          Rigs.drawUnit(eng, m.cone, 0.50, 0.38, 0.50, { tint: "#3e2716", texMode: 1 });
          s.push(); s.translate(0, 0.64, 0); Rigs.drawUnit(eng, m.cyl, 0.26, 1.28, 0.26, { tint: "#5a3d27", texMode: 1 }); s.pop();
          s.push(); s.translate(0.22, 1.06, 0.09); s.rotateZ(-0.58); Rigs.drawUnit(eng, m.cyl, 0.12, 0.62, 0.12, { tint: "#5a3d27", texMode: 1 }); s.pop();
          s.push(); s.translate(-0.20, 1.12, -0.07); s.rotateZ(0.54); Rigs.drawUnit(eng, m.cyl, 0.11, 0.54, 0.11, { tint: "#5a3d27", texMode: 1 }); s.pop();
          s.push(); s.translate(0, 1.32, 0); Rigs.drawUnit(eng, m.foliage, 1.28, 0.78, 1.28, { tint: "#1a4e2b", texMode: 1 }); s.pop();
          s.push(); s.translate(0.24, 1.66, 0.12); Rigs.drawUnit(eng, m.foliage, 1.02, 0.72, 1.02, { tint: "#236337", texMode: 1 }); s.pop();
          s.push(); s.translate(-0.20, 1.78, -0.10); Rigs.drawUnit(eng, m.foliage, 0.90, 0.68, 0.90, { tint: "#2e7844", texMode: 1 }); s.pop();
          s.push(); s.translate(0, 2.12, 0); Rigs.drawUnit(eng, m.foliage, 0.64, 0.62, 0.64, { tint: "#439452", texMode: 1 }); s.pop();
          if ((tr.seed || 0) > 0.58) {
            s.push(); s.translate(0.36, 1.18, 0.34); Rigs.drawUnit(eng, m.sphereLow, 0.09, 0.09, 0.09, { tint: "#e63946", emissive: "#581014", emissiveIntensity: 0.2 }); s.pop();
            s.push(); s.translate(-0.32, 1.24, 0.28); Rigs.drawUnit(eng, m.sphereLow, 0.09, 0.09, 0.09, { tint: "#e63946", emissive: "#581014", emissiveIntensity: 0.2 }); s.pop();
          }
        }
        s.pop();
      }

      const showLushDetail = !window.ZeldaCloud || window.ZeldaCloud.settings.highDetail !== false;
      if (!isShad && showLushDetail && this.detailProps && this.detailProps.length > 0) {
        const lMove = game.link && game.link.isMoving ? 1.0 : 0.45;
        for (const dp of this.detailProps) {
          const dx = dp.x - ltx;
          const dz = dp.z - ltz;
          const dist = Math.hypot(dx, dz);
          if (dp.kind === "reed") {
            if (dist > 20) continue;
            const sway = Math.sin(t * 2.1 + dp.x * 0.6 + dp.z * 0.5) * 0.14;
            s.push();
            s.translate(dp.x, dp.y, dp.z);
            s.rotateY(dp.rot);
            s.rotateZ(sway);
            s.scale(dp.scale, dp.scale, dp.scale);
            s.push(); s.translate(0, 0.36, 0); Rigs.drawUnit(eng, m.cyl, 0.045, 0.72, 0.045, { tint: "#7a9e42" }); s.pop();
            s.push(); s.translate(0, 0.68, 0); Rigs.drawUnit(eng, m.capsule, 0.075, 0.16, 0.075, { tint: "#6b4328", specPower: 18 }); s.pop();
            s.push(); s.translate(0.11, 0.30, 0.06); s.rotateZ(-0.22); Rigs.drawUnit(eng, m.cyl, 0.036, 0.58, 0.036, { tint: "#8db24c" }); s.pop();
            s.pop();
            continue;
          }
          if (dp.kind === "sky_rubble") {
            if (dist > 28) continue;
            s.push();
            s.translate(dp.x, dp.y, dp.z);
            s.rotateY(dp.rot);
            s.scale(dp.scale, dp.scale, dp.scale);
            Rigs.drawUnit(eng, m.box, 1.05, 0.24, 1.05, { tint: "#43534f", texMode: 6 });
            s.push(); s.translate(0.24, 0.42, -0.18); s.rotateZ(0.12);
            Rigs.drawUnit(eng, m.cyl, 0.34, 0.85, 0.34, { tint: "#5a6b65", texMode: 6 });
            s.pop();
            s.pop();
            continue;
          }
          if (dp.kind === "water_lily") {
            if (dist > 20) continue;
            s.push();
            s.translate(dp.x, dp.y + Math.sin(t * 2.1 + dp.x) * 0.02, dp.z);
            s.rotateY(dp.rot);
            s.scale(dp.scale, dp.scale, dp.scale);
            Rigs.drawUnit(eng, m.disc, 0.62, 1.0, 0.62, { tint: "#2f8545", specPower: 34 });
            if (dp.hasLotus) {
              s.push(); s.translate(0.05, 0.04, 0); Rigs.drawUnit(eng, m.blossom, 1.15, 1.15, 1.15, { tint: "#ffd6ec", doubleSided: true }); s.pop();
            }
            s.pop();
            continue;
          }
          if (dp.kind === "depths_flora") {
            if (dist > 24) continue;
            s.push();
            s.translate(dp.x, dp.y, dp.z);
            s.rotateY(dp.rot);
            const pulse = 0.70 + Math.sin(t * 2.4 + dp.x) * 0.20;
            s.rotateZ(Math.sin(t * 1.4 + dp.x) * 0.05);
            s.scale(dp.scale, dp.scale, dp.scale);
            eng.drawMesh(m.glowShroom, s.top(), { tint: dp.tint, emissive: dp.tint, emissiveIntensity: pulse, specPower: 38 });
            s.pop();
            continue;
          }
          if (dp.kind === "bush") {
            if (dist > 20) continue;
            s.push();
            s.translate(dp.x, dp.y, dp.z);
            // Physical parting/bending under nearby hero footsteps + gentle wind wave
            const wB = Math.sin(t * 2.0 + dp.x * 0.55 + dp.z * 0.45) * 0.05;
            if (dist < 1.25 && dist > 0.01 && (!game.link || !game.link.flying)) {
              const push = (1 - dist / 1.25) * 0.34 * lMove;
              s.rotateX((dz / dist) * push);
              s.rotateZ(-(dx / dist) * push);
            }
            s.rotateY(dp.rot);
            s.rotateZ(wB);
            s.scale(dp.scale, dp.scale, dp.scale);
            eng.drawMesh(m.bush, s.top(), { tint: dp.tint, specPower: 14, texMode: 1 });
            if (dp.isFlower) {
              s.push(); s.translate(0.12, 0.46, 0.08); Rigs.drawUnit(eng, m.blossom, 1.2, 1.2, 1.2, { tint: "#fff2a8", doubleSided: true }); s.pop();
              s.push(); s.translate(-0.14, 0.38, -0.06); Rigs.drawUnit(eng, m.blossom, 1.1, 1.1, 1.1, { tint: "#ff9bc2", doubleSided: true }); s.pop();
            } else if (dp.hasBerries) {
              s.push(); s.translate(0.16, 0.34, 0.14); Rigs.drawUnit(eng, m.sphereLow, 0.065, 0.065, 0.065, { tint: "#f2485a" }); s.pop();
              s.push(); s.translate(-0.14, 0.36, 0.10); Rigs.drawUnit(eng, m.sphereLow, 0.065, 0.065, 0.065, { tint: "#f2485a" }); s.pop();
            }
            s.pop();
            continue;
          }
          if (dist > 14.5) continue;
          s.push();
          s.translate(dp.x, dp.y, dp.z);
          if (dist < 1.15 && dist > 0.01 && (!game.link || !game.link.flying)) {
            const trample = (1 - dist / 1.15) * 0.65 * lMove;
            s.rotateX((dz / dist) * trample);
            s.rotateZ(-(dx / dist) * trample);
          }
          s.rotateY(dp.rot);
          const wBend = Math.sin(t * 2.5 + dp.x * 0.72 + dp.z * 0.48) * 0.18;
          s.rotateZ(wBend);
          s.scale(dp.scale, dp.scale, dp.scale);
          eng.drawMesh(m.grassTuft, s.top(), { tint: dp.tint, specPower: 18, doubleSided: true });
          if (dp.flowerTint) {
            s.push(); s.translate(0.03, 0.34, 0.02); Rigs.drawUnit(eng, m.blossom, 0.9, 0.9, 0.9, { tint: dp.flowerTint, doubleSided: true }); s.pop();
          }
          s.pop();
        }
      }

      // 2. Tears of the Kingdom Floating Hyrule Castle + Unique Regional Villages + Animated Waterfalls!
      if (map.region === "hyrule") {
        const LM = (window.ZeldaWorld && window.ZeldaWorld.LANDMARKS) || {
          lookout: { tx: 180, ty: 180 }, castle: { tx: 180, ty: 56 }, chasm: { tx: 180, ty: 68 },
          kakariko: { tx: 226, ty: 252 }, forest: { tx: 78, ty: 78 }, goron: { tx: 286, ty: 82 },
          zora: { tx: 294, ty: 262 }, gerudo: { tx: 72, ty: 292 }, hateno: { tx: 266, ty: 314 },
          rito: { tx: 40, ty: 118 }, stable: { tx: 150, ty: 212 }
        };

        const villages = [
          { x: LM.lookout.tx - 7, z: LM.lookout.ty - 6, style: "lookout" },
          { x: LM.lookout.tx + 7, z: LM.lookout.ty + 6, style: "lookout" },
          { x: LM.kakariko.tx - 7, z: LM.kakariko.ty - 6, style: "kakariko" },
          { x: LM.kakariko.tx + 7, z: LM.kakariko.ty + 6, style: "kakariko" },
          { x: LM.hateno.tx - 7, z: LM.hateno.ty - 6, style: "hateno" },
          { x: LM.hateno.tx + 7, z: LM.hateno.ty + 6, style: "hateno" },
          { x: LM.rito.tx - 7, z: LM.rito.ty - 6, style: "rito" },
          { x: LM.rito.tx + 7, z: LM.rito.ty + 6, style: "rito" },
          { x: LM.goron.tx - 7, z: LM.goron.ty - 6, style: "goron" },
          { x: LM.goron.tx + 7, z: LM.goron.ty + 6, style: "goron" },
          { x: LM.zora.tx - 7, z: LM.zora.ty - 6, style: "zora" },
          { x: LM.zora.tx + 7, z: LM.zora.ty + 6, style: "zora" },
          { x: LM.gerudo.tx - 7, z: LM.gerudo.ty - 6, style: "gerudo" },
          { x: LM.gerudo.tx + 7, z: LM.gerudo.ty + 6, style: "gerudo" },
          { x: LM.forest.tx - 7, z: LM.forest.ty - 6, style: "forest" },
          { x: LM.stable.tx, z: LM.stable.ty - 6, style: "stable" }
        ];
        for (const v of villages) {
          if (Math.hypot(v.x - ltx, v.z - ltz) > 40) continue;
          const vy = getWalkableSurfaceY(map, v.x * TILE_SIZE, v.z * TILE_SIZE);
          this.drawShadowDisc(v.x, v.z, vy, 2.2, 0.34);
          s.push();
          s.translate(v.x, vy, v.z);
          if (v.style === "lookout" || v.style === "stable") {
            Rigs.drawUnit(eng, m.box, 2.35, 1.85, 2.15, { tint: "#6b4f33", texMode: 1 });
            Rigs.drawUnit(eng, m.box, 2.52, 0.24, 2.32, { tint: "#3e2d1d", texMode: 1 });
            s.push(); s.translate(0, 0.92, 0); Rigs.drawUnit(eng, m.roofGable, 0.92, 0.98, 0.92, { tint: v.style === "stable" ? "#366c58" : "#705337", texMode: 1, doubleSided: true }); s.pop();
            // Warm Glowing Window Panes + Front Door Frame
            s.push(); s.translate(0, 0.10, 1.09); Rigs.drawUnit(eng, m.box, 0.65, 1.15, 0.06, { tint: "#2c1e14" }); s.pop();
            s.push(); s.translate(-0.72, 0.35, 1.09); Rigs.drawUnit(eng, m.box, 0.38, 0.42, 0.06, { tint: "#ffde8a", emissive: "#f4a832", emissiveIntensity: 0.72 }); s.pop();
            s.push(); s.translate(0.72, 0.35, 1.09); Rigs.drawUnit(eng, m.box, 0.38, 0.42, 0.06, { tint: "#ffde8a", emissive: "#f4a832", emissiveIntensity: 0.72 }); s.pop();
            if (v.style === "stable") {
              // Iconic Carved Wooden Horse Head Crest Finial above Stable Gable!
              s.push();
              s.translate(0, 1.98, 0.52);
              s.push(); s.rotateX(-0.35); Rigs.drawUnit(eng, m.box, 0.26, 0.56, 0.32, { tint: "#b88246", texMode: 1 }); s.pop();
              s.push(); s.translate(0, 0.34, 0.24); s.rotateX(0.45); Rigs.drawUnit(eng, m.box, 0.24, 0.28, 0.42, { tint: "#cf995a", texMode: 1 }); s.pop();
              s.push(); s.translate(0.11, 0.52, 0.08); Rigs.drawUnit(eng, m.cone, 0.08, 0.22, 0.08, { tint: "#e4c36d", texMode: 4 }); s.pop();
              s.push(); s.translate(-0.11, 0.52, 0.08); Rigs.drawUnit(eng, m.cone, 0.08, 0.22, 0.08, { tint: "#e4c36d", texMode: 4 }); s.pop();
              s.pop();
              s.push(); s.translate(-1.05, 0.52, 1.18); Rigs.drawUnit(eng, m.sphere, 0.16, 0.22, 0.16, { tint: "#ffe074", emissive: "#ff8c20", emissiveIntensity: 1.05 }); s.pop();
            } else {
              s.push(); s.translate(0.65, 2.05, 0.45); s.rotateX(0.48); s.rotateZ(-0.2); Rigs.drawUnit(eng, m.cyl, 0.14, 0.98, 0.14, { tint: "#e4c36d", specPower: 72, texMode: 4 }); s.pop();
              s.push(); s.translate(-0.95, 0.55, 1.15); Rigs.drawUnit(eng, m.sphere, 0.20, 0.26, 0.20, { tint: "#ffaa44", emissive: "#ff7218", emissiveIntensity: 1.05 }); s.pop();
            }
          } else if (v.style === "kakariko") {
            Rigs.drawUnit(eng, m.cyl, 2.25, 1.55, 2.25, { tint: "#7a5e42", texMode: 1 });
            s.push(); s.translate(0, 0.78, 0); Rigs.drawUnit(eng, m.roofGable, 1.05, 1.02, 1.05, { tint: "#bda464", texMode: 1, doubleSided: true }); s.pop();
            s.push(); s.translate(0, 1.55, 0); s.rotateY(Math.PI * 0.5); Rigs.drawUnit(eng, m.roofGable, 0.72, 0.76, 0.72, { tint: "#a48c50", texMode: 1, doubleSided: true }); s.pop();
            s.push(); s.translate(0, 0.25, 1.22); Rigs.drawUnit(eng, m.box, 0.85, 1.15, 0.14, { tint: "#232a3a" }); s.pop();
            s.push(); s.translate(1.18, 0.82, 1.02); Rigs.drawUnit(eng, m.sphere, 0.24, 0.34, 0.24, { tint: "#ff7248", emissive: "#ff4420", emissiveIntensity: 1.15 }); s.pop();
          } else if (v.style === "hateno") {
            Rigs.drawUnit(eng, m.box, 2.38, 1.75, 2.1, { tint: "#e6decb", texMode: 1 });
            s.push(); s.translate(0, 0.88, 0); Rigs.drawUnit(eng, m.roofGable, 0.94, 0.96, 0.92, { tint: "#2d5d7c", texMode: 1, doubleSided: true }); s.pop();
            s.push(); s.translate(0.68, 1.58, -0.4); Rigs.drawUnit(eng, m.box, 0.38, 0.98, 0.38, { tint: "#7e4d42", texMode: 1 }); s.pop();
            s.push(); s.translate(0, 1.48, 1.32); s.rotateZ(t * 1.15);
            Rigs.drawUnit(eng, m.box, 2.3, 0.16, 0.06, { tint: "#ede4ce", texMode: 1 });
            Rigs.drawUnit(eng, m.box, 0.16, 2.3, 0.06, { tint: "#ede4ce", texMode: 1 });
            s.pop();
          } else if (v.style === "rito") {
            Rigs.drawUnit(eng, m.cyl, 1.9, 2.5, 1.9, { tint: "#6b482e", texMode: 1 });
            s.push(); s.translate(0, 1.35, 0); Rigs.drawUnit(eng, m.roofGable, 0.98, 1.25, 0.98, { tint: "#3b7670", texMode: 1, doubleSided: true }); s.pop();
            s.push(); s.translate(0, 2.68, 0); Rigs.drawUnit(eng, m.cone, 0.62, 0.92, 0.62, { tint: "#e4c36d", texMode: 4 }); s.pop();
            s.push(); s.translate(0, 0.9, 1.05); Rigs.drawUnit(eng, m.box, 1.6, 0.16, 0.85, { tint: "#845838", texMode: 1 }); s.pop();
          } else if (v.style === "goron") {
            Rigs.drawUnit(eng, m.boulder, 2.6, 2.1, 2.5, { tint: "#3c2a24", texMode: 1 });
            s.push(); s.translate(0, 1.45, -0.2); Rigs.drawUnit(eng, m.cyl, 0.56, 1.15, 0.56, { tint: "#5a4134", texMode: 4 }); s.pop();
            s.push(); s.translate(0, 0.45, 1.15); Rigs.drawUnit(eng, m.box, 0.94, 0.94, 0.34, { tint: "#1c1210", emissive: "#ff6420", emissiveIntensity: 0.95 }); s.pop();
          } else if (v.style === "zora") {
            Rigs.drawUnit(eng, m.cyl, 2.05, 1.95, 2.05, { tint: "#50849c", specPower: 82, texMode: 4 });
            s.push(); s.translate(0, 1.48, 0); Rigs.drawUnit(eng, m.sphere, 2.15, 1.55, 2.15, { tint: "#95ecf7", emissive: "#2492b5", emissiveIntensity: 0.34, specPower: 96, texMode: 4 }); s.pop();
            s.push(); s.translate(0, 2.55, 0); Rigs.drawUnit(eng, m.cone, 0.58, 1.55, 0.26, { tint: "#d2f9ff", specPower: 96, texMode: 4 }); s.pop();
          } else if (v.style === "gerudo") {
            Rigs.drawUnit(eng, m.box, 2.45, 2.05, 2.25, { tint: "#cfb078", texMode: 6 });
            s.push(); s.translate(0, 1.15, 0); Rigs.drawUnit(eng, m.box, 2.65, 0.32, 2.45, { tint: "#9e2e4e", emissive: "#481020", emissiveIntensity: 0.3 }); s.pop();
            s.push(); s.translate(0, 1.78, 0); Rigs.drawUnit(eng, m.sphere, 1.28, 0.98, 1.28, { tint: "#dfb95d", specPower: 72, texMode: 4 }); s.pop();
          } else if (v.style === "forest") {
            Rigs.drawUnit(eng, m.cyl, 2.4, 2.2, 2.4, { tint: "#4a321e", texMode: 1 });
            s.push(); s.translate(0, 1.85, 0); Rigs.drawUnit(eng, m.foliage, 3.25, 1.85, 3.25, { tint: "#216e38", texMode: 1 }); s.pop();
            s.push(); s.translate(0, 0.45, 1.25); Rigs.drawUnit(eng, m.sphere, 0.34, 0.34, 0.2, { tint: "#f8e05a", emissive: "#80f28b", emissiveIntensity: 0.95 }); s.pop();
          }
          s.pop();
        }

        // Cascading 3D Animated Waterfalls (Zora Cataracts & Hebra Crystal Gorge)
        const waterfalls = [
          { x: 322, z: 251, h: 6.4, w: 4.8 },
          { x: 59, z: 95, h: 5.2, w: 3.4 }
        ];
        for (const wf of waterfalls) {
          if (Math.hypot(wf.x - ltx, wf.z - ltz) > 48) continue;
          const baseY = getWalkableSurfaceY(map, wf.x * TILE_SIZE, (wf.z + 4) * TILE_SIZE);
          s.push();
          s.translate(wf.x, baseY + wf.h * 0.48, wf.z);
          Rigs.drawUnit(eng, m.boulder, wf.w * 1.15, wf.h * 1.05, 2.2, { tint: "#3c4b57", texMode: 1 });
          s.pop();
          translucentQueue.push(() => {
            s.push();
            s.translate(wf.x, baseY + wf.h * 0.45, wf.z + 1.15);
            const flowBob = Math.sin(t * 7.5 + wf.x) * 0.08;
            Rigs.drawUnit(eng, m.box, wf.w * 0.72, wf.h * 0.96, 0.45 + flowBob, {
              tint: "#6cd8ff", emissive: "#22a6e0", emissiveIntensity: 0.48, specPower: 96, alpha: 0.78
            });
            s.translate(0, -wf.h * 0.44, 0.85);
            s.rotateX(Math.PI * 0.5);
            const mistScale = 1 + Math.sin(t * 5.2) * 0.14;
            Rigs.drawUnit(eng, m.torus, wf.w * 0.58 * mistScale, wf.w * 0.58 * mistScale, 0.45, {
              tint: "#e6faff", emissive: "#8ee8ff", emissiveIntensity: 0.65, alpha: 0.52
            });
            s.pop();
          });
        }

        const castX = LM.castle.tx + 0.5, castZ = LM.castle.ty + 0.5;
        const chasX = LM.chasm.tx + 0.5, chasZ = LM.chasm.ty + 0.5;
        if (Math.hypot(castX - ltx, castZ - ltz) < 115) {
          s.push();
          s.translate(castX, 2.8 + Math.sin(t * 0.9) * 0.16, castZ);
          // Central Citadel Keep, Gothic Vaulted Base & Crimson Under-Keep Gloom Spires!
          Rigs.drawUnit(eng, m.boulder, 6.8, 2.1, 6.6, { tint: "#1c1522", emissive: "#4f0b1c", emissiveIntensity: 0.42, texMode: 1 });
          s.push(); s.translate(0, -1.65, 0); s.rotateX(Math.PI); Rigs.drawUnit(eng, m.cone, 2.8, 2.6, 2.8, { tint: "#1c101b", emissive: "#7c112a", emissiveIntensity: 0.55, texMode: 1 }); s.pop();
          s.push(); s.translate(0, 2.35, 0); Rigs.drawUnit(eng, m.castleTower, 1.68, 1.82, 1.68, { tint: "#b8bfd4", specPower: 48, texMode: 1 }); s.pop();
          s.push(); s.translate(0, 3.65, 1.02); Rigs.drawUnit(eng, m.box, 0.42, 0.72, 0.16, { tint: "#ffe078", emissive: "#ff5c42", emissiveIntensity: 0.9 }); s.pop();
          [[2.7, 2.5], [-2.7, 2.5], [2.7, -2.5], [-2.7, -2.5]].forEach(([ox, oz]) => {
            s.push();
            s.translate(ox, 1.6, oz);
            Rigs.drawUnit(eng, m.castleTower, 0.85, 0.96, 0.85, { tint: "#aab2c6", texMode: 1 });
            s.pop();
          });
          for (let i = 0; i < 6; i++) {
            const ang = t * 0.25 + i * (Math.PI / 3);
            const rad = 5.4 + (i % 2) * 1.4;
            s.push();
            s.translate(Math.cos(ang) * rad, Math.sin(t + i) * 0.45 + 0.4, Math.sin(ang) * rad + 2.5);
            s.rotateY(ang * 2);
            Rigs.drawUnit(eng, m.boulder, 1.35, 1.05, 1.25, { tint: "#1e1620", emissive: "#690c20", emissiveIntensity: 0.35, texMode: 1 });
            s.pop();
          }
          s.pop();

          translucentQueue.push(() => {
            s.push();
            s.translate(chasX, 2.5, chasZ);
            s.rotateY(t * 0.9);
            Rigs.drawUnit(eng, m.cyl, 1.15, 8.6, 1.15, { tint: "#ff2e5c", emissive: "#ff1a45", emissiveIntensity: 0.95, alpha: 0.44 });
            s.pop();
          });
        }

        // Distant Glowing Death Mountain Volcanic Plume Silhouette (visible across Hyrule horizon!)
        if (Math.hypot(314 - ltx, 46 - ltz) > 36 && Math.hypot(314 - ltx, 46 - ltz) < 165) {
          translucentQueue.push(() => {
            const pBob = Math.sin(t * 1.6) * 0.35;
            s.push();
            s.translate(314, 7.2 + pBob, 46);
            Rigs.drawUnit(eng, m.sphereLow, 4.6, 2.4, 4.6, { tint: "#ff8844", emissive: "#ff4818", emissiveIntensity: 0.65, alpha: 0.28, specPower: 0 });
            s.pop();
          });
        }

        // Distant High-Altitude Sky Archipelago Islands visible in Hyrule Sightlines (Expansive 3-Realm LOD!)
        const skyArch = [
          { dx: -26, dz: -32, y: 14.5, sc: 1.4 },
          { dx: 34, dz: -24, y: 17.2, sc: 1.8 },
          { dx: -8, dz: 36, y: 15.8, sc: 1.25 }
        ];
        for (const si of skyArch) {
          const sx = ltx + si.dx * 0.82;
          const sz = ltz + si.dz * 0.82;
          s.push();
          s.translate(sx, si.y + Math.sin(t * 0.45 + si.dx) * 0.18, sz);
          s.scale(si.sc, si.sc, si.sc);
          s.push(); s.rotateX(Math.PI); Rigs.drawUnit(eng, m.cone, 4.2, 2.4, 3.8, { tint: "#6e6552", texMode: 6 }); s.pop();
          s.push(); s.translate(0, 1.25, 0); Rigs.drawUnit(eng, m.cyl, 2.35, 0.45, 2.15, { tint: "#d8a836", texMode: 1 }); s.pop();
          s.push(); s.translate(0.5, 2.1, -0.2); Rigs.drawUnit(eng, m.foliage, 1.15, 0.72, 1.15, { tint: "#e8b434", texMode: 1 }); s.pop();
          s.pop();
        }
      }

      // 3. Map Props
      for (const p of map.props) {
        const px = p.x / TILE_SIZE;
        const pz = p.y / TILE_SIZE;
        const dist = Math.hypot(px - ltx, pz - ltz);
        const maxPropDist = p.type === "pyramid" ? 120 : (p.type === "tower" || p.type === "sword_shard" || p.type === "shrine" || p.type === "geoglyph" || p.type === "god_trace" || p.type === "dungeon_entrance" || p.type === "cave_entrance" ? 72 : 38);
        if (map.region === "hyrule" && dist > maxPropDist) continue;

        const gy = getWalkableSurfaceY(map, p.x, p.y);
        s.push();
        s.translate(px, gy, pz);

        if (p.type === "pot" && !p.broken) {
          Rigs.drawUnit(eng, m.sphere, 0.48, 0.56, 0.48, { tint: "#9c6842", texMode: 1, specPower: 28 });
          s.push(); s.translate(0, 0.24, 0); Rigs.drawUnit(eng, m.cyl, 0.28, 0.16, 0.28, { tint: "#3a638e", texMode: 4 }); s.pop();
          s.push(); s.translate(0, 0.31, 0); s.rotateX(Math.PI * 0.5); Rigs.drawUnit(eng, m.torus, 0.32, 0.32, 0.32, { tint: "#b87a50" }); s.pop();
        } else if (p.type === "ore" && !p.broken) {
          s.translate(0, 0.26, 0);
          Rigs.drawUnit(eng, m.boulder, 0.85, 0.68, 0.85, { tint: "#2f3842", texMode: 1 });
          s.push(); s.translate(0.12, 0.14, 0.12); s.rotateZ(-0.35); Rigs.drawUnit(eng, m.diamond, 0.24, 0.38, 0.24, { tint: "#ffe074", emissive: "#e8a832", emissiveIntensity: 0.78, texMode: 4 }); s.pop();
          s.push(); s.translate(-0.14, 0.10, -0.06); s.rotateZ(0.45); Rigs.drawUnit(eng, m.diamond, 0.20, 0.30, 0.20, { tint: "#4ff2c4", emissive: "#4ff2c4", emissiveIntensity: 0.78, texMode: 4 }); s.pop();
        } else if (p.type === "brazier") {
          s.translate(0, 0.22, 0);
          Rigs.drawUnit(eng, m.cyl, 0.46, 0.44, 0.46, { tint: "#2c3745", texMode: 4 });
          const gloom = p.gloomTint && (map.region === "depth_finale" || (game.flags.ganondorfAwakened && !game.flags.ganondorfDefeated));
          const flick = 1 + Math.sin(t * 14 + px * 3) * 0.18;
          const flick2 = 1 + Math.cos(t * 19 + pz * 4) * 0.14;
          s.push(); s.translate(0, 0.36, 0); Rigs.drawUnit(eng, m.cone, 0.36, 0.48 * flick, 0.36, { tint: gloom ? "#ff527a" : "#ff9b30", emissive: gloom ? "#ff2e5c" : "#ff6b14", emissiveIntensity: 1.35 }); s.pop();
          s.push(); s.translate(0.03, 0.32, 0); Rigs.drawUnit(eng, m.cone, 0.20, 0.36 * flick2, 0.20, { tint: "#fff7cc", emissive: gloom ? "#ff9eb8" : "#ffe680", emissiveIntensity: 1.65 }); s.pop();
        } else if (p.type === "crystal") {
          s.translate(0, 0.45 + Math.sin(t * 2.5 + px) * 0.06, 0);
          s.rotateY(t * 0.7);
          Rigs.drawUnit(eng, m.diamond, 0.56, 0.85, 0.56, { tint: "#8effe8", emissive: "#4ff2c4", emissiveIntensity: 0.9, specPower: 96, texMode: 4 });
        } else if (p.type === "tablet") {
          s.translate(0, 0.46, 0);
          Rigs.drawUnit(eng, m.box, 0.62, 0.92, 0.24, { tint: "#2f4448", texMode: 6 });
          s.push(); s.translate(0, 0.06, 0.13); Rigs.drawUnit(eng, m.box, 0.42, 0.56, 0.03, { tint: "#4ff2c4", emissive: "#4ff2c4", emissiveIntensity: 0.75 }); s.pop();
        } else if (p.type === "chest") {
          s.translate(0, 0.22, 0);
          Rigs.drawUnit(eng, m.box, 0.68, 0.44, 0.48, { tint: p.opened ? "#423424" : "#88582a", texMode: 1 });
          s.push(); s.translate(0, 0.0, 0.24); Rigs.drawUnit(eng, m.box, 0.14, 0.14, 0.05, { tint: "#e4c36d", specPower: 72, texMode: 4 }); s.pop();
          s.push(); s.translate(0, 0.22, -0.22); s.rotateX(p.opened ? -1.45 : 0); s.translate(0, 0.08, 0.22); Rigs.drawUnit(eng, m.box, 0.72, 0.18, 0.52, { tint: p.opened ? "#54422c" : "#e4c36d", specPower: 72, texMode: 4 }); s.pop();
        } else if (p.type === "shrine") {
          // Authentic Tears of the Kingdom Shrine of Light interlocking spiral arch + Zonai emerald stone!
          Rigs.drawUnit(eng, m.cyl, 1.05, 0.26, 1.05, { tint: "#2e4148", texMode: 6 });
          const scCol = p.used ? "#4ff2c4" : "#56f275";
          s.push();
          s.translate(0, 0.98, 0);
          s.scale(0.88, 0.88, 0.88);
          eng.drawMesh(m.shrineArch, s.top(), { tint: "#ffffff", emissive: scCol, emissiveIntensity: 0.30, specPower: 64, texMode: 6 });
          s.pop();
          s.push();
          s.translate(0, 0.90 + Math.sin(t * 3 + px) * 0.08, 0);
          s.rotateY(t * 1.4);
          Rigs.drawUnit(eng, m.diamond, 0.36, 0.64, 0.36, { tint: scCol, emissive: scCol, emissiveIntensity: 1.05 });
          s.pop();
          if (!p.used && !isShad) {
            translucentQueue.push(() => {
              s.push();
              s.translate(px, gy + 3.4, pz);
              s.rotateZ(0.12);
              eng.drawMesh(m.lightShaft, s.top(), { tint: "#88ffad", emissive: "#56f275", emissiveIntensity: 0.95, alpha: 0.24, doubleSided: true, specPower: 0 });
              s.pop();
            });
          }
        } else if (p.type === "tower") {
          // Authentic Multi-Tier Tears of the Kingdom Skyview Tower with Zonai Buttress Framework & Holo Telemetry Crown!
          const unlocked = game.unlockedTowers && game.unlockedTowers.has(p.towerId);
          const tc = unlocked ? "#4ff2c4" : "#ff9b42";
          s.push(); s.translate(0, 0.2, 0); Rigs.drawUnit(eng, m.cyl, 1.52, 0.46, 1.52, { tint: "#2e3d42", texMode: 6 }); s.pop();
          s.push(); s.translate(0, 1.85, 0); Rigs.drawUnit(eng, m.cyl, 0.78, 3.6, 0.78, { tint: "#32444c", specPower: 68, texMode: 6 }); s.pop();
          s.push(); s.translate(0, 2.25, 0); s.rotateX(Math.PI * 0.5); Rigs.drawUnit(eng, m.torus, 0.92, 0.92, 0.26, { tint: "#d4b054", specPower: 78, texMode: 4 }); s.pop();
          for (let b = 0; b < 4; b++) {
            s.push();
            s.rotateY(b * (Math.PI * 0.5) + 0.4);
            s.translate(0.60, 1.25, 0);
            s.rotateZ(0.28);
            Rigs.drawUnit(eng, m.box, 0.16, 2.5, 0.22, { tint: "#435862", texMode: 6 });
            s.pop();
          }
          s.push(); s.translate(0, 3.65, 0); s.rotateY(t * 0.9); Rigs.drawUnit(eng, m.torus, 1.15, 1.15, 1.15, { tint: tc, emissive: tc, emissiveIntensity: 1.05 }); s.pop();
          s.push(); s.translate(0, 3.85, 0); s.rotateY(-t * 1.4); Rigs.drawUnit(eng, m.diamond, 0.36, 0.58, 0.36, { tint: "#ffffff", emissive: tc, emissiveIntensity: 1.2 }); s.pop();
          translucentQueue.push(() => {
            s.push();
            s.translate(px, gy + 4.8, pz);
            Rigs.drawUnit(eng, m.cyl, 0.16, 4.8, 0.16, { tint: tc, emissive: tc, emissiveIntensity: 1.05, alpha: 0.42 });
            s.pop();
          });
        } else if (p.type === "god_trace") {
          // Traces of Gods Sacred Sanctuary: 4 Arched Zonai Monolith Pillars + Floating Goddess Relic
          const tc = p.collected ? "#4ff2c4" : p.color || "#f4d57a";
          Rigs.drawUnit(eng, m.cyl, 1.48, 0.38, 1.48, { tint: "#32454a", texMode: 6 });
          s.push(); s.translate(0, 0.24, 0); Rigs.drawUnit(eng, m.cyl, 0.96, 0.26, 0.96, { tint: "#d4b054", specPower: 68, texMode: 4 }); s.pop();
          for (let ob = 0; ob < 4; ob++) {
            const oa = ob * (Math.PI * 0.5) + 0.78;
            s.push();
            s.translate(Math.cos(oa) * 1.38, 0.98, Math.sin(oa) * 1.38);
            s.rotateY(-oa);
            s.rotateZ(0.24);
            Rigs.drawUnit(eng, m.box, 0.24, 1.95, 0.24, { tint: "#3b5258", emissive: tc, emissiveIntensity: 0.22, texMode: 6 });
            s.pop();
          }
          s.push(); s.translate(0, 1.2 + Math.sin(t * 2.8 + px) * 0.12, 0); s.rotateY(t * 1.4);
          Rigs.drawUnit(eng, m.diamond, 0.48, 0.84, 0.48, { tint: tc, emissive: tc, emissiveIntensity: 1.25, texMode: 4 });
          s.pop();
          s.push(); s.translate(0, 0.12, 0); s.rotateX(Math.PI * 0.5); s.rotateZ(t * 0.9);
          Rigs.drawUnit(eng, m.torus, 1.52, 1.52, 1.52, { tint: tc, emissive: tc, emissiveIntensity: 0.95 });
          s.pop();
          if (!p.collected && !isShad) {
            translucentQueue.push(() => {
              s.push();
              s.translate(px, gy + 4.8, pz);
              s.rotateZ(0.14);
              eng.drawMesh(m.lightShaft, s.top(), { tint: tc, emissive: tc, emissiveIntensity: 1.05, alpha: 0.26, doubleSided: true, specPower: 0 });
              s.pop();
            });
          }
        } else if (p.type === "geoglyph") {
          const glowCol = p.collected ? "#4ff2c4" : "#f4d57a";
          s.push(); s.translate(0, 0.06, 0); s.rotateX(Math.PI * 0.5); Rigs.drawUnit(eng, m.torus, 2.35, 2.35, 2.35, { tint: glowCol, emissive: glowCol, emissiveIntensity: 0.95 }); s.pop();
          s.push(); s.translate(0, 0.06, 0); s.rotateX(Math.PI * 0.5); Rigs.drawUnit(eng, m.torus, 1.25, 1.25, 1.25, { tint: glowCol, emissive: glowCol, emissiveIntensity: 0.95 }); s.pop();
          for (let gp = 0; gp < 4; gp++) {
            const ga = gp * (Math.PI * 0.5);
            s.push(); s.translate(Math.cos(ga) * 1.9, 0.35, Math.sin(ga) * 1.9);
            Rigs.drawUnit(eng, m.box, 0.20, 0.72, 0.20, { tint: "#4b5e54", emissive: glowCol, emissiveIntensity: 0.35, texMode: 6 });
            s.pop();
          }
          if (!p.collected) {
            s.push(); s.translate(0, 1.05 + Math.sin(t * 3 + px) * 0.12, 0); s.rotateY(t * 1.6); Rigs.drawUnit(eng, m.diamond, 0.42, 0.68, 0.42, { tint: "#fff3ad", emissive: "#f4d57a", emissiveIntensity: 1.25 }); s.pop();
          }
        } else if (p.type === "korok" && !p.found) {
          s.translate(0, 0.45, 0); s.rotateY(t * 4);
          Rigs.drawUnit(eng, m.diamond, 0.3, 0.3, 0.3, { tint: "#f4d57a", emissive: "#80f28b", emissiveIntensity: 0.9 });
          s.push(); s.rotateX(Math.PI * 0.5); Rigs.drawUnit(eng, m.torus, 0.6, 0.6, 0.6, { tint: "#80f28b", emissive: "#f4d57a", emissiveIntensity: 0.6 }); s.pop();
        } else if (p.type === "dive_portal" || p.type === "depths_portal") {
          const pCol = p.type === "depths_portal" ? "#ff3b5c" : "#4ff2c4";
          s.translate(0, 0.12, 0); s.rotateY(t * 1.4);
          Rigs.drawUnit(eng, m.torus, 1.5, 1.5, 1.5, { tint: pCol, emissive: pCol, emissiveIntensity: 0.95 });
          s.push(); s.rotateX(Math.PI * 0.5); Rigs.drawUnit(eng, m.torus, 0.95, 0.95, 0.95, { tint: "#f4d57a", emissive: "#f4d57a", emissiveIntensity: 0.85 }); s.pop();
        } else if (p.type === "sword_shard" && !p.collected) {
          Rigs.drawUnit(eng, m.cyl, 0.72, 0.45, 0.72, { tint: "#2f4052" });
          s.push(); s.translate(0, 1.0 + Math.sin(t * 3.5 + px) * 0.14, 0); s.rotateY(t * 2.0); s.rotateZ(0.25); s.scale(1.15, 0.95, 1.15);
          eng.drawMesh(m.swordBlade, s.top(), { tint: "#ffffff", emissive: "#4ff2c4", emissiveIntensity: 1.15, specPower: 96 });
          s.pop();
          if (!isShad) {
            translucentQueue.push(() => {
              s.push(); s.translate(px, gy + 2.8, pz); s.rotateZ(0.10);
              eng.drawMesh(m.lightShaft, s.top(), { tint: "#9cffea", emissive: "#4ff2c4", emissiveIntensity: 0.95, alpha: 0.26, doubleSided: true, specPower: 0 });
              s.pop();
            });
          }
        } else if (p.type === "updraft") {
          translucentQueue.push(() => {
            for (let i = 0; i < 3; i++) {
              const ph = (t * 1.8 + i * 0.33) % 1;
              s.push(); s.translate(px, gy + 0.25 + ph * 2.4, pz); s.rotateX(Math.PI * 0.5);
              Rigs.drawUnit(eng, m.torus, 0.55 + ph * 0.55, 0.55 + ph * 0.55, 0.55, { tint: "#a8fff0", emissive: "#4ff2c4", emissiveIntensity: 0.85, alpha: (1 - ph) * 0.65 });
              s.pop();
            }
          });
        } else if (p.type === "cooking_pot") {
          Rigs.drawUnit(eng, m.cyl, 0.88, 0.14, 0.88, { tint: "#3b3530", texMode: 1 });
          const fWave = 1 + Math.sin(t * 13 + px) * 0.15;
          s.push(); s.translate(0, 0.18, 0); Rigs.drawUnit(eng, m.cone, 0.56, 0.38 * fWave, 0.56, { tint: "#ff8c2a", emissive: "#ff5514", emissiveIntensity: 1.35 }); s.pop();
          s.push(); s.translate(0, 0.42, 0); Rigs.drawUnit(eng, m.sphere, 0.82, 0.52, 0.82, { tint: "#23262e", specPower: 52, texMode: 4 }); s.pop();
          s.push(); s.translate(0, 0.56, 0); Rigs.drawUnit(eng, m.cyl, 0.66, 0.08, 0.66, { tint: "#f0b842", emissive: "#e89228", emissiveIntensity: 0.65 }); s.pop();
        } else if (p.type === "dungeon_entrance") {
          const dc = p.color || "#4ff2c4";
          s.push(); s.translate(0, 0.2, 0); Rigs.drawUnit(eng, m.cyl, 2.25, 0.42, 2.25, { tint: "#2b3d42", texMode: 6 }); s.pop();
          s.push(); s.translate(-1.1, 1.8, 0); Rigs.drawUnit(eng, m.box, 0.58, 3.25, 0.58, { tint: "#3b5258", texMode: 6 }); s.pop();
          s.push(); s.translate(1.1, 1.8, 0); Rigs.drawUnit(eng, m.box, 0.58, 3.25, 0.58, { tint: "#3b5258", texMode: 6 }); s.pop();
          s.push(); s.translate(0, 3.45, 0); Rigs.drawUnit(eng, m.box, 2.95, 0.56, 0.74, { tint: "#486268", emissive: dc, emissiveIntensity: 0.4, texMode: 6 }); s.pop();
          translucentQueue.push(() => {
            s.push(); s.translate(px, gy + 1.8, pz); s.rotateY(t * 1.1);
            Rigs.drawUnit(eng, m.cyl, 0.95, 3.0, 0.95, { tint: dc, emissive: dc, emissiveIntensity: 1.05, alpha: 0.48 });
            s.pop();
          });
        } else if (p.type === "pyramid") {
          const psc = p.scale || 1.25;
          s.push();
          s.scale(8.8 * psc, 7.6 * psc, 8.8 * psc);
          eng.drawMesh(m.stepPyramid, s.top(), { tint: "#ffffff", emissive: "#483210", emissiveIntensity: 0.16, specPower: 42, texMode: 6 });
          s.pop();
          if (!isShad && psc >= 1.15) {
            translucentQueue.push(() => {
              s.push(); s.translate(px, gy + 7.6 * psc + 1.5, pz); s.rotateZ(0.06);
              eng.drawMesh(m.lightShaft, s.top(), { tint: "#ffe688", emissive: "#f4c842", emissiveIntensity: 0.85, alpha: 0.22, doubleSided: true, specPower: 0 });
              s.pop();
            });
          }
        } else if (p.type === "cave_entrance") {
          const cc = p.color || "#4ff2c4";
          s.push();
          s.scale(2.4, 2.4, 2.4);
          eng.drawMesh(m.caveArch, s.top(), { tint: "#aab6be", texMode: 1 });
          s.pop();
          s.push(); s.translate(-1.6, 0.65, 0.68); Rigs.drawUnit(eng, m.diamond, 0.28, 0.56, 0.28, { tint: cc, emissive: cc, emissiveIntensity: 1.2 }); s.pop();
          s.push(); s.translate(1.6, 0.65, 0.68); Rigs.drawUnit(eng, m.diamond, 0.28, 0.56, 0.28, { tint: cc, emissive: cc, emissiveIntensity: 1.2 }); s.pop();
          if (!isShad) {
            translucentQueue.push(() => {
              s.push(); s.translate(px, gy + 1.2, pz + 0.15); s.rotateY(t * 1.3);
              Rigs.drawUnit(eng, m.cyl, 0.82, 2.1, 0.82, { tint: cc, emissive: cc, emissiveIntensity: 0.95, alpha: 0.42 });
              s.pop();
            });
          }
        } else if (p.type === "dungeon_switch") {
          const sc = p.activated ? "#4ff2c4" : "#ff9b38";
          Rigs.drawUnit(eng, m.cyl, 0.58, 0.42, 0.58, { tint: "#2f4648", texMode: 6 });
          s.push(); s.translate(0, 0.85 + Math.sin(t * 3 + px) * 0.08, 0); s.rotateY(t * (p.activated ? 2.5 : 0.8));
          Rigs.drawUnit(eng, m.diamond, 0.44, 0.68, 0.44, { tint: sc, emissive: sc, emissiveIntensity: 1.2, texMode: 4 });
          s.pop();
        } else if (p.type === "blessing_altar") {
          Rigs.drawUnit(eng, m.cyl, 1.45, 0.34, 1.45, { tint: "#2b4144", texMode: 6 });
          s.push(); s.translate(0, 1.25, 0); eng.drawMesh(m.shrineArch, s.top(), { tint: "#ffffff", emissive: "#56f275", emissiveIntensity: 0.55, specPower: 72, texMode: 6 }); s.pop();
          s.push(); s.translate(0, 1.2 + Math.sin(t * 2.5) * 0.1, 0); s.rotateY(t * 1.5);
          Rigs.drawUnit(eng, m.diamond, 0.48, 0.88, 0.48, { tint: "#8effa8", emissive: "#56f275", emissiveIntensity: 1.3 });
          s.pop();
        } else if (p.type === "dungeon_exit_portal") {
          s.translate(0, 0.12, 0); s.rotateY(-t * 1.6);
          Rigs.drawUnit(eng, m.torus, 1.25, 1.25, 1.25, { tint: "#4ff2c4", emissive: "#4ff2c4", emissiveIntensity: 1.0 });
          if (!isShad) {
            translucentQueue.push(() => {
              s.push(); s.translate(px, gy + 1.8, pz);
              Rigs.drawUnit(eng, m.cyl, 0.65, 3.2, 0.65, { tint: "#4ff2c4", emissive: "#4ff2c4", emissiveIntensity: 0.9, alpha: 0.32 });
              s.pop();
            });
          }
        } else if (p.type === "zonai_dispenser") {
          // Tears of the Kingdom Zonai Device Capsule Dispenser Dome!
          Rigs.drawUnit(eng, m.cyl, 1.48, 0.42, 1.48, { tint: "#2f4448", texMode: 6 });
          s.push(); s.translate(0, 0.26, 0); Rigs.drawUnit(eng, m.cyl, 1.15, 0.22, 1.15, { tint: "#c8a44b", specPower: 74, texMode: 4 }); s.pop();
          s.push(); s.translate(0, 0.38, 0); s.rotateX(Math.PI * 0.5); s.rotateZ(t * 0.85);
          Rigs.drawUnit(eng, m.torus, 1.16, 1.16, 0.32, { tint: "#4ff2c4", emissive: "#4ff2c4", emissiveIntensity: 0.85 });
          s.pop();
          s.push(); s.translate(0, 0.55, 0.95); Rigs.drawUnit(eng, m.box, 0.72, 0.54, 0.45, { tint: "#374f52", emissive: "#2f7868", emissiveIntensity: 0.35, texMode: 6 }); s.pop();
          if (!isShad) {
            const capCols = ["#4ff2c4", "#ffd65c", "#6ec2ff", "#ff8a4c"];
            for (let c = 0; c < 4; c++) {
              const ca = t * 1.1 + c * 1.57;
              s.push();
              s.translate(Math.cos(ca) * 0.45, 0.88 + Math.sin(t * 2.2 + c) * 0.14, Math.sin(ca) * 0.45);
              Rigs.drawUnit(eng, m.sphereLow, 0.26, 0.26, 0.26, { tint: capCols[c], emissive: capCols[c], emissiveIntensity: 0.65, specPower: 64 });
              s.pop();
            }
            translucentQueue.push(() => {
              s.push(); s.translate(px, gy + 1.05, pz);
              Rigs.drawUnit(eng, m.sphere, 1.78, 1.72, 1.78, { tint: "#b8fff8", emissive: "#4ff2c4", emissiveIntensity: 0.36, alpha: 0.34, specPower: 96 });
              s.pop();
            });
          }
        }
        s.pop();
      }

      // 4. Soaring Golden-White Light Dragon circling Hyrule & Enlarged Sky Archipelago!
      if (!isShad && (map.region === "hyrule" || map.region === "sky_islands") && showLushDetail) {
        const dCenterX = map.region === "sky_islands" ? 42 : 180;
        const dCenterZ = map.region === "sky_islands" ? 34 : 168;
        const dRadX = map.region === "sky_islands" ? 34 : 56;
        const dRadZ = map.region === "sky_islands" ? 26 : 44;
        const dAlt = map.region === "sky_islands" ? 13.8 : 19.2;
        const dPhase = t * 0.11;
        const headX = dCenterX + Math.cos(dPhase) * dRadX;
        const headZ = dCenterZ + Math.sin(dPhase) * dRadZ;
        if (Math.hypot(headX - ltx, headZ - ltz) < 92) {
          for (let seg = 0; seg < 10; seg++) {
            const ph = dPhase - seg * 0.052;
            const sx = dCenterX + Math.cos(ph) * dRadX;
            const sz = dCenterZ + Math.sin(ph) * dRadZ;
            const sy = dAlt + Math.sin(t * 1.4 - seg * 0.65) * 1.15;
            const nextPh = ph - 0.04;
            const yaw = Math.atan2(
              dCenterX + Math.cos(nextPh) * dRadX - sx,
              dCenterZ + Math.sin(nextPh) * dRadZ - sz
            );
            const taper = seg === 0 ? 1.08 : Math.max(0.28, 1.0 - seg * 0.085);
            s.push();
            s.translate(sx, sy, sz);
            s.rotateY(yaw);
            if (seg === 0) {
              Rigs.drawUnit(eng, m.capsule, 0.92, 0.78, 1.48, { tint: "#f8f4e2", emissive: "#ffe494", emissiveIntensity: 0.42 });
              s.push(); s.translate(0.32, 0.56, -0.35); s.rotateZ(-0.48); Rigs.drawUnit(eng, m.cone, 0.18, 0.85, 0.18, { tint: "#ffe68a", emissive: "#f4c842", emissiveIntensity: 0.72 }); s.pop();
              s.push(); s.translate(-0.32, 0.56, -0.35); s.rotateZ(0.48); Rigs.drawUnit(eng, m.cone, 0.18, 0.85, 0.18, { tint: "#ffe68a", emissive: "#f4c842", emissiveIntensity: 0.72 }); s.pop();
              s.push(); s.translate(0, 0.45, 0.35); Rigs.drawUnit(eng, m.diamond, 0.24, 0.38, 0.24, { tint: "#9cffef", emissive: "#4ff2c4", emissiveIntensity: 1.2 }); s.pop();
            } else {
              Rigs.drawUnit(eng, m.sphereLow, 0.96 * taper, 0.84 * taper, 1.45, { tint: seg % 2 === 0 ? "#f7f3e4" : "#efe3b4", emissive: "#ffe688", emissiveIntensity: 0.28 });
              s.push(); s.translate(0, 0.56 * taper, 0); Rigs.drawUnit(eng, m.cone, 0.22 * taper, 0.62 * taper, 0.22 * taper, { tint: "#f7d568", emissive: "#4ff2c4", emissiveIntensity: 0.52 }); s.pop();
            }
            s.pop();
          }
        }
      }

      if (map.region === "sky_islands" && !isShad) {
        translucentQueue.push(() => {
          for (let i = 0; i < 16; i++) {
            const cx = ((i * 9.7 + t * 0.55) % 92) - 4;
            const cz = 3 + ((i * 13.7) % 64);
            const cy = -2.4 - (i % 3) * 0.9;
            s.push(); s.translate(cx, cy, cz);
            Rigs.drawUnit(eng, m.sphereLow, 6.2, 1.45, 3.8, { tint: "#eef9ff", emissive: "#b8e4f9", emissiveIntensity: 0.25, alpha: 0.72, specPower: 0 });
            s.push(); s.translate(2.4, 0.25, 0.6); Rigs.drawUnit(eng, m.sphereLow, 4.2, 1.2, 2.8, { tint: "#ffffff", emissive: "#d2f0ff", emissiveIntensity: 0.2, alpha: 0.68, specPower: 0 }); s.pop();
            s.pop();
          }
        });
      }
    }

    drawShadowDisc(wx, wz, groundY, rad, alpha = 0.38) {
      if (this.engine.shadowPassActive) return;
      const s = this.engine.stack;
      s.push();
      s.translate(wx, groundY + 0.028, wz);
      s.push();
      s.scale(rad * 2.55, 1, rad * 2.55);
      this.engine.drawMesh(this.engine.meshes.disc, s.top(), { tint: "#020509", alpha: alpha * 0.45, specPower: 0, rim: 0 });
      s.pop();
      s.scale(rad * 1.55, 1, rad * 1.55);
      this.engine.drawMesh(this.engine.meshes.disc, s.top(), { tint: "#010306", alpha: alpha * 0.85, specPower: 0, rim: 0 });
      s.pop();
    }

    drawSwordSlashArc(game) {
      const link = game.link;
      if (link.attackTimer <= 0 || game.camera.mode === "first") return;
      const prog = 1 - Math.max(0, link.attackTimer / (link.attackDuration || 0.22));
      const alpha = Math.max(0, 1 - prog * 0.85);
      const wx = link.x / TILE_SIZE;
      const wz = link.y / TILE_SIZE;
      const gy = getWalkableSurfaceY(game.map, link.x, link.y) + (link.flyZ ? link.flyZ * 0.055 : 0) + 0.72;

      const builder = new MeshBuilder();
      const span = link.isSpinAttack ? Math.PI * 1.9 : 2.35;
      const center = Math.PI * 0.5 - link.facingAngle;
      const segs = 18;
      const rIn = link.swordBroken ? 0.65 : 1.05;
      const rOut = link.swordBroken ? 1.1 : link.isSpinAttack ? 2.25 : 1.92;

      for (let i = 0; i <= segs; i++) {
        const u = i / segs;
        const a = center + (u - 0.5) * span;
        const sa = Math.sin(a), ca = Math.cos(a);
        builder.addVertex(sa * rIn, 0, ca * rIn, 0, 1, 0, 0.35, 0.96, 0.82);
        builder.addVertex(sa * rOut, 0, ca * rOut, 0, 1, 0, 0.92, 1.0, 1.0);
      }
      for (let i = 0; i < segs; i++) {
        const b = i * 2;
        builder.addQuad(b, b + 1, b + 3, b + 2);
        builder.addQuad(b, b + 2, b + 3, b + 1);
      }
      this.engine.updateDynamicMesh(this.slashMesh, builder);
      const s = this.engine.stack;
      s.push();
      s.translate(wx, gy, wz);
      this.engine.drawMesh(this.slashMesh, s.top(), {
        tint: "#ffffff", emissive: link.swordBroken ? "#ff5c7c" : "#4ff2c4", emissiveIntensity: 1.25, alpha: alpha * 0.72, specPower: 0
      });
      s.pop();
    }

    drawProjectilesAndFX(game, translucentQueue) {
      const eng = this.engine;
      const m = eng.meshes;
      const s = eng.stack;
      const gl = eng.gl;

      if (game.showTerraGrid && game.started && !game.dialogueActive && !game.paused) {
        const target = game.getTerraformTarget();
        if (target) {
          const gy = getWalkableSurfaceY(game.map, (target.tx + 0.5) * TILE_SIZE, (target.ty + 0.5) * TILE_SIZE);
          s.push(); s.translate(target.tx + 0.5, gy + 0.08, target.ty + 0.5); s.rotateX(Math.PI * 0.5);
          Rigs.drawUnit(eng, m.torus, 0.92, 0.92, 0.92, {
            tint: target.valid ? "#4ff2c4" : "#ff4e6a", emissive: target.valid ? "#4ff2c4" : "#ff4e6a", emissiveIntensity: 0.95, alpha: 0.75
          });
          s.pop();
        }
      }

      for (const p of game.pickups) {
        const wx = p.x / TILE_SIZE, wz = p.y / TILE_SIZE;
        const gy = getWalkableSurfaceY(game.map, p.x, p.y);
        s.push(); s.translate(wx, gy + 0.38 + Math.sin(game.time * 5 + wx) * 0.08, wz); s.rotateY(game.time * 3.0);
        if (p.kind === "arrows") {
          s.rotateX(-0.45);
          s.scale(0.85, 0.85, 0.85);
          eng.drawMesh(m.arrow, s.top(), { tint: "#ffffff", emissive: "#4ff2c4", emissiveIntensity: 0.65 });
        } else {
          const pc = p.kind === "rupee" ? "#42e88b" : p.kind === "heart_container" ? "#f4d57a" : "#ff527a";
          Rigs.drawUnit(eng, m.diamond, 0.34, 0.44, 0.24, { tint: pc, emissive: pc, emissiveIntensity: 0.75 });
        }
        s.pop();
      }

      for (const p of game.projectiles) {
        const wx = p.x / TILE_SIZE, wz = p.y / TILE_SIZE;
        const gy = getWalkableSurfaceY(game.map, p.x, p.y) + 0.75;
        s.push(); s.translate(wx, gy, wz);
        if (p.kind === "player_arrow") {
          s.rotateY(Math.atan2(p.vx, p.vy));
          s.scale(0.95, 0.95, 0.95);
          eng.drawMesh(m.arrow, s.top(), {
            tint: "#ffffff",
            emissive: p.charged ? "#4ff2c4" : "#80d8c8",
            emissiveIntensity: p.charged ? 1.15 : 0.45,
            specPower: 72
          });
        } else if (p.kind === "sword_beam") {
          s.rotateY(Math.PI * 0.5 - Math.atan2(p.vy, p.vx));
          Rigs.drawUnit(eng, m.box, 0.85, 0.14, 0.35, { tint: "#ffffff", emissive: "#4ff2c4", emissiveIntensity: 1.2 });
        } else if (p.kind === "player_flame") {
          Rigs.drawUnit(eng, m.sphereLow, 0.42, 0.42, 0.42, { tint: "#ffe074", emissive: "#ff661c", emissiveIntensity: 1.35 });
          s.push(); s.translate(0, 0.18, 0); Rigs.drawUnit(eng, m.cone, 0.34, 0.52, 0.34, { tint: "#ffae32", emissive: "#ff4e14", emissiveIntensity: 1.35 }); s.pop();
        } else if (p.kind === "player_shock") {
          Rigs.drawUnit(eng, m.sphereLow, 0.40, 0.40, 0.40, { tint: "#d8ffff", emissive: "#48d8ff", emissiveIntensity: 1.45 });
          s.push(); s.rotateY(game.time * 12); Rigs.drawUnit(eng, m.diamond, 0.30, 0.52, 0.30, { tint: "#78e8ff", emissive: "#58e8ff", emissiveIntensity: 1.5 }); s.pop();
        } else {
          const pc = p.recalled ? "#ffe65c" : p.reflected ? "#4ff2c4" : p.kind === "fireball" ? "#ff7b24" : "#ff2e5c";
          Rigs.drawUnit(eng, m.sphereLow, 0.48, 0.48, 0.48, { tint: "#ffffff", emissive: pc, emissiveIntensity: 1.25 });
          if (p.recalled && Rigs.drawRecallHalo3D) {
            Rigs.drawRecallHalo3D(eng, 0, 0, 0, game.time, 0.65);
          }
        }
        s.pop();
      }

      // Unified Depth-Safe Translucent Pass (Dash Ghosts -> Water -> Lava -> Beams/Clouds -> FX!)
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.depthMask(false);
      if (game.link && game.link.dashGhosts && game.link.dashGhosts.length > 0 && game.camera.mode !== "first") {
        const lgy = getWalkableSurfaceY(game.map, game.link.x, game.link.y);
        for (const gh of game.link.dashGhosts) {
          s.push(); s.translate(gh.x / TILE_SIZE, lgy + 0.48, gh.y / TILE_SIZE); s.rotateY(Math.PI * 0.5 - gh.angle);
          Rigs.drawUnit(eng, m.capsule, 0.42, 0.88, 0.34, {
            tint: "#2ce0b8", emissive: "#4ff2c4", emissiveIntensity: 0.65 * gh.alpha, alpha: Math.max(0.08, gh.alpha * 0.42)
          });
          s.pop();
        }
      }
      if (game.ganondorf && game.ganondorf.visible && game.ganondorf.dashGhosts && game.ganondorf.dashGhosts.length > 0) {
        const ggy = getWalkableSurfaceY(game.map, game.ganondorf.x, game.ganondorf.y);
        for (const gh of game.ganondorf.dashGhosts) {
          s.push(); s.translate(gh.x / TILE_SIZE, ggy + 0.78, gh.y / TILE_SIZE);
          Rigs.drawUnit(eng, m.capsule, 0.72, 1.50, 0.52, {
            tint: "#600d20", emissive: "#ff2e5c", emissiveIntensity: 0.8 * gh.alpha, alpha: Math.max(0.08, gh.alpha * 0.45)
          });
          s.pop();
        }
      }
      const idMat = eng.stack.reset();

      if (this.waterMesh && this.waterMesh.count > 0) {
        const waveY = Math.sin(game.time * 2.4) * 0.02;
        const wm = eng.stack.push();
        eng.stack.translate(0, waveY, 0);
        eng.drawMesh(this.waterMesh, wm, {
          tint: "#ffffff", emissive: "#083854", emissiveIntensity: 0.32, specPower: 96, alpha: 0.82, rim: 0.65, texMode: 2
        });
        eng.stack.pop();
      }
      if (this.lavaMesh && this.lavaMesh.count > 0) {
        const lavaY = Math.sin(game.time * 1.8) * 0.02;
        const lm = eng.stack.push();
        eng.stack.translate(0, lavaY, 0);
        eng.drawMesh(this.lavaMesh, lm, {
          tint: "#ffffff", emissive: "#ff4e14", emissiveIntensity: 0.65, specPower: 32, alpha: 0.96, rim: 0.35, texMode: 3
        });
        eng.stack.pop();
      }

      void idMat;
      for (const fn of translucentQueue) fn();
      this.drawSwordSlashArc(game);

      for (const sw of game.shockwaves) {
        const wx = sw.x / TILE_SIZE, wz = sw.y / TILE_SIZE;
        const gy = getWalkableSurfaceY(game.map, sw.x, sw.y) + 0.12;
        const r = sw.radius / TILE_SIZE;
        const a = Math.max(0, sw.life / sw.maxLife);
        s.push(); s.translate(wx, gy, wz); s.rotateX(Math.PI * 0.5);
        Rigs.drawUnit(eng, m.torus, r * 2, r * 2, 1.0, { tint: sw.color, emissive: sw.color, emissiveIntensity: 1.1, alpha: a * 0.8 });
        s.pop();
      }
      for (const pt of game.particles) {
        const a = Math.max(0, pt.life / pt.maxLife);
        const wx = pt.x / TILE_SIZE, wz = pt.y / TILE_SIZE;
        const gy = getWalkableSurfaceY(game.map, pt.x, pt.y) + 0.65 + (1 - a) * 0.45;
        s.push(); s.translate(wx, gy, wz);
        const sc = (pt.size || 2.5) * 0.045 * (0.4 + a * 0.6);
        Rigs.drawUnit(eng, m.sphereLow, sc, sc, sc, { tint: pt.color, emissive: pt.color, emissiveIntensity: 0.95, alpha: a * 0.85 });
        s.pop();
      }
      for (const am of game.ambientMotes) {
        const wx = am.x / TILE_SIZE, wz = am.y / TILE_SIZE;
        const gy = getWalkableSurfaceY(game.map, am.x, am.y) + 0.9 + Math.sin(game.time * 1.7 + am.phase) * 0.4;
        const sc = (am.size || 2) * 0.032;
        s.push(); s.translate(wx, gy, wz);
        if (game.map.region === "hyrule" && Math.hypot(wx - 226, wz - 252) < 55) {
          // Drifting Cherry Blossom Petals near Kakariko Sakura Groves
          s.rotateY(game.time * 2.2 + am.phase);
          s.rotateX(game.time * 1.8);
          Rigs.drawUnit(eng, m.blossom, 0.55, 0.55, 0.55, { tint: "#ffb6d2", emissive: "#f285aa", emissiveIntensity: 0.35, alpha: 0.78, doubleSided: true });
        } else {
          const isSkyMote = game.map.region === "sky_islands";
          const col = am.gloom ? "#ff5b82" : isSkyMote ? "#ffe888" : "#78ffe4";
          const em = am.gloom ? "#ff2e5c" : isSkyMote ? "#ffd24d" : "#4ff2c4";
          Rigs.drawUnit(eng, m.sphereLow, sc, sc, sc, { tint: col, emissive: em, emissiveIntensity: 0.85, alpha: 0.58 });
        }
        s.pop();
      }

      // Dynamic Water Foam Ripples around Moving Characters in Shallows + Atmospheric Rain Streaks!
      if (game.link && !game.link.flying) {
        const ltX = Math.floor(game.link.x / TILE_SIZE);
        const ltY = Math.floor(game.link.y / TILE_SIZE);
        if (game.map.getTile(ltX, ltY) === TILE.WATER) {
          const rip = ((game.time * 1.8) % 1);
          const wx = game.link.x / TILE_SIZE, wz = game.link.y / TILE_SIZE;
          s.push(); s.translate(wx, -0.05, wz); s.rotateX(Math.PI * 0.5);
          Rigs.drawUnit(eng, m.torus, 0.45 + rip * 1.15, 0.45 + rip * 1.15, 0.25, {
            tint: "#ffffff", emissive: "#a8f2ff", emissiveIntensity: 0.75, alpha: (1 - rip) * 0.72
          });
          s.pop();
        }
      }
      const rainAmt = this.curAtmosphere ? this.curAtmosphere.rain : 0;
      if (rainAmt > 0.15 && game.map.region === "hyrule") {
        const cx = game.link ? game.link.x / TILE_SIZE : this.eyePos[0];
        const cz = game.link ? game.link.y / TILE_SIZE : this.eyePos[2];
        for (let r = 0; r < 18; r++) {
          const rx = cx + Math.sin(r * 19.3 + Math.floor(game.time * 4)) * 7.5;
          const rz = cz + Math.cos(r * 27.1 + Math.floor(game.time * 4)) * 7.5;
          const ry = 6.0 - ((game.time * 12 + r * 0.73) % 6.2);
          s.push(); s.translate(rx, ry, rz); s.rotateZ(0.08);
          Rigs.drawUnit(eng, m.box, 0.025, 0.65, 0.025, { tint: "#c8e6ff", emissive: "#78b8ff", emissiveIntensity: 0.45, alpha: rainAmt * 0.42, specPower: 0 });
          s.pop();
        }
      }

      // Zonai Ultrahand Emerald Tractor Beam, Adhesive Snap Ring & Golden Recall Time Trails!
      if (game.zonai && game.link) {
        const uh = game.zonai.ultrahand;
        if (uh && uh.active && uh.heldId) {
          const heldObj = uh.heldKind === "vehicle"
            ? game.zonai.vehicles.find((v) => v.id === uh.heldId)
            : game.zonai.parts.find((pt) => pt.id === uh.heldId);
          if (heldObj) {
            const lx = game.link.x / TILE_SIZE;
            const lz = game.link.y / TILE_SIZE;
            const ly = getWalkableSurfaceY(game.map, game.link.x, game.link.y) + (game.link.flyZ || 0) * 0.055 + 0.92;
            const hx = heldObj.x / TILE_SIZE;
            const hz = heldObj.y / TILE_SIZE;
            const hy = getWalkableSurfaceY(game.map, heldObj.x, heldObj.y) + (heldObj.flyZ || 0) * 0.055 + 0.46;
            for (let b = 1; b <= 6; b++) {
              const frac = b / 7;
              const bx = lx + (hx - lx) * frac;
              const bz = lz + (hz - lz) * frac;
              const by = ly + (hy - ly) * frac + Math.sin(frac * Math.PI) * 0.32;
              s.push(); s.translate(bx, by, bz);
              Rigs.drawUnit(eng, m.sphereLow, 0.14, 0.14, 0.14, { tint: "#9cff9e", emissive: "#38f288", emissiveIntensity: 1.35, alpha: 0.78 });
              s.pop();
            }
            if (uh.snapTarget) {
              s.push(); s.translate(hx, hy, hz); s.rotateX(Math.PI * 0.5);
              Rigs.drawUnit(eng, m.torus, 1.35 + Math.sin(game.time * 8) * 0.12, 1.35 + Math.sin(game.time * 8) * 0.12, 0.45, {
                tint: "#78ff94", emissive: "#38f288", emissiveIntensity: 1.4, alpha: 0.75
              });
              s.pop();
            }
          }
        }
        for (const veh of game.zonai.vehicles) {
          if (veh.recalledTimer > 0 && veh.history && veh.history.length > 1) {
            for (let hi = 0; hi < veh.history.length; hi += 6) {
              const hpt = veh.history[hi];
              const hgy = getWalkableSurfaceY(game.map, hpt.x, hpt.y) + (hpt.flyZ || 0) * 0.055 + 0.35;
              s.push(); s.translate(hpt.x / TILE_SIZE, hgy, hpt.y / TILE_SIZE);
              Rigs.drawUnit(eng, m.sphereLow, 0.14, 0.14, 0.14, { tint: "#ffe87a", emissive: "#ffc42e", emissiveIntensity: 1.25, alpha: 0.65 });
              s.pop();
            }
          }
        }
        for (const pt of game.zonai.parts) {
          if (pt.recalledTimer > 0 && pt.history && pt.history.length > 1) {
            for (let hi = 0; hi < pt.history.length; hi += 6) {
              const hpt = pt.history[hi];
              const hgy = getWalkableSurfaceY(game.map, hpt.x, hpt.y) + (hpt.flyZ || 0) * 0.055 + 0.25;
              s.push(); s.translate(hpt.x / TILE_SIZE, hgy, hpt.y / TILE_SIZE);
              Rigs.drawUnit(eng, m.sphereLow, 0.10, 0.10, 0.10, { tint: "#ffe87a", emissive: "#ffc42e", emissiveIntensity: 1.25, alpha: 0.65 });
              s.pop();
            }
          }
        }
      }
      gl.depthMask(true);
    }

    drawFullCinematic3D(game, width, height, scene) {
      const eng = this.engine;
      const gl = eng.gl;
      const m = eng.meshes;
      const s = eng.stack;
      const t = game.cinematicTimer || 0;
      const gt = game.time;

      const aspect = Math.max(0.5, width / Math.max(1, height));
      Mat4.perspective(this.projMat, (52 * Math.PI) / 180, aspect, 0.25, 160);
      this.eyePos[0] = Math.sin(gt * 0.35) * 1.8;
      this.eyePos[1] = 2.4;
      this.eyePos[2] = 6.2;
      Mat4.lookAt(this.viewMat, this.eyePos[0], this.eyePos[1], this.eyePos[2], 0, 0.2, 0, 0, 1, 0);
      Mat4.multiply(this.viewProjMat, this.projMat, this.viewMat);
      Mat4.invert(this.invViewProjMat, this.viewProjMat);

      gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
      gl.clearColor(0.027, 0.043, 0.063, 1.0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.disable(gl.DEPTH_TEST);
      gl.disableVertexAttribArray(eng.litLoc.aPos);
      gl.disableVertexAttribArray(eng.litLoc.aNorm);
      gl.disableVertexAttribArray(eng.litLoc.aColor);
      gl.useProgram(eng.skyProg);
      gl.bindBuffer(gl.ARRAY_BUFFER, eng.skyVbo);
      gl.enableVertexAttribArray(eng.skyLoc.aQuad);
      gl.vertexAttribPointer(eng.skyLoc.aQuad, 2, gl.FLOAT, false, 0, 0);
      gl.uniformMatrix4fv(eng.skyLoc.uInvViewProj, false, this.invViewProjMat);
      gl.uniform3f(eng.skyLoc.uCamPos, this.eyePos[0], this.eyePos[1], this.eyePos[2]);
      gl.uniform1f(eng.skyLoc.uTime, gt);
      gl.uniform1i(eng.skyLoc.uRegion, scene === "landing_weak" || scene === "ghostly_hand" || scene === "prologue_gloom" || scene === "prologue_descent" || scene === "prologue_awake" ? 0 : 1);
      gl.uniform3f(eng.skyLoc.uSunDir, 0.3, 0.8, -0.4);
      gl.uniform3f(eng.skyLoc.uFogColor, 0.14, 0.2, 0.34);
      gl.uniform1f(eng.skyLoc.uGloomMix, scene === "sky_freefall" || scene === "toss_wings" || scene === "wings_glide" ? 0.62 : scene === "prologue_gloom" || scene === "prologue_awake" ? 0.72 : 0.25);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

      gl.enable(gl.DEPTH_TEST);
      gl.disableVertexAttribArray(eng.skyLoc.aQuad);
      gl.useProgram(eng.litProg);
      gl.enableVertexAttribArray(eng.litLoc.aPos);
      gl.enableVertexAttribArray(eng.litLoc.aNorm);
      gl.enableVertexAttribArray(eng.litLoc.aColor);

      gl.uniformMatrix4fv(eng.litLoc.uViewProj, false, this.viewProjMat);
      if (eng.litLoc.uShadowEnabled) gl.uniform1f(eng.litLoc.uShadowEnabled, 0.0);
      if (eng.litLoc.uWeatherRain) gl.uniform1f(eng.litLoc.uWeatherRain, 0.0);
      gl.uniform3f(eng.litLoc.uCamPos, this.eyePos[0], this.eyePos[1], this.eyePos[2]);
      gl.uniform1f(eng.litLoc.uTime, gt);
      gl.uniform3f(eng.litLoc.uSunDir, 0.4, 0.9, 0.3);
      gl.uniform3f(eng.litLoc.uSunColor, 1.0, 0.92, 0.78);
      gl.uniform3f(eng.litLoc.uSkyAmbient, 0.4, 0.55, 0.72);
      gl.uniform3f(eng.litLoc.uGroundAmbient, 0.35, 0.12, 0.18);
      gl.uniform3f(eng.litLoc.uFogColor, 0.12, 0.18, 0.3);
      gl.uniform1f(eng.litLoc.uFogStart, 18);
      gl.uniform1f(eng.litLoc.uFogEnd, 55);
      for (let i = 0; i < 4; i++) {
        gl.uniform3f(eng.litLoc.uPointPos[i], 0, 2, 1);
        gl.uniform3f(eng.litLoc.uPointColor[i], i === 0 ? 0.45 : 0, i === 0 ? 0.95 : 0, i === 0 ? 0.85 : 0);
      }

      if (scene === "prologue_gods" || scene === "prologue_gloom" || scene === "prologue_descent" || scene === "prologue_awake") {
        // Opening Story Prologue Scenes (Golden Goddess Traces -> Rauru's Seal -> Gloom Awakens)
        s.reset(); s.translate(0, -1.25, 0); Rigs.drawUnit(eng, m.cyl, 6.2, 0.36, 6.2, { tint: "#233638", texMode: 6 });
        if (scene === "prologue_gods") {
          const godCols = ["#ff6e3a", "#58b8ff", "#56f275"];
          for (let i = 0; i < 3; i++) {
            const ga = gt * 0.95 + i * ((Math.PI * 2) / 3);
            s.reset(); s.translate(Math.cos(ga) * 1.45, 0.6 + Math.sin(gt * 2 + i) * 0.22, Math.sin(ga) * 1.15); s.rotateY(gt * 2);
            Rigs.drawUnit(eng, m.diamond, 0.55, 0.95, 0.55, { tint: godCols[i], emissive: godCols[i], emissiveIntensity: 1.35 });
          }
          s.reset(); s.translate(0, 0.15, -0.4); s.rotateX(Math.PI * 0.5);
          Rigs.drawUnit(eng, m.torus, 1.85, 1.85, 0.4, { tint: "#f4d57a", emissive: "#e8b434", emissiveIntensity: 0.95 });
        } else if (scene === "prologue_gloom") {
          s.reset(); s.translate(0, -0.9, 0); Rigs.drawUnit(eng, m.cyl, 3.2, 0.22, 3.2, { tint: "#4a0618", emissive: "#ff1f4a", emissiveIntensity: 1.0 });
          s.reset(); s.translate(0, 0.45, -0.2); Rigs.drawUnit(eng, m.capsule, 0.72, 1.25, 0.55, { tint: "#18080e", emissive: "#7c112a", emissiveIntensity: 0.55 });
          s.push(); s.translate(0.14, 0.42, 0.30); Rigs.drawUnit(eng, m.sphereLow, 0.08, 0.08, 0.04, { tint: "#ff2e5c", emissive: "#ff2e5c", emissiveIntensity: 1.6 }); s.pop();
          s.push(); s.translate(-0.14, 0.42, 0.30); Rigs.drawUnit(eng, m.sphereLow, 0.08, 0.08, 0.04, { tint: "#ff2e5c", emissive: "#ff2e5c", emissiveIntensity: 1.6 }); s.pop();
        } else {
          s.reset(); s.translate(-0.75, -0.48, 0.2); Rigs.drawCinematicCharacter3D(eng, "link", gt, { lShX: -0.5, rShX: -0.65 });
          s.reset(); s.translate(0.75, -0.48, 0.2); Rigs.drawCinematicCharacter3D(eng, "zelda", gt, { lShX: -0.6, rShX: -0.6 });
          s.reset(); s.translate(0, 0.45, -0.8);
          Rigs.drawUnit(eng, m.diamond, 0.52, 0.88, 0.52, { tint: scene === "prologue_awake" ? "#ff2e5c" : "#4ff2c4", emissive: scene === "prologue_awake" ? "#ff1f4a" : "#4ff2c4", emissiveIntensity: 1.35 });
        }
      } else if (scene === "sky_freefall" || scene === "toss_wings" || scene === "wings_glide") {
        // Multi-Layer Abyssal Storm Funnel, Upward Cloud Banks & Rising Wind Speed Lines!
        const chColors = ["#280612", "#6e0a26", "#b8143e"];
        for (let tier = 0; tier < 3; tier++) {
          s.reset();
          s.translate(0, -6.2 - tier * 1.35, -1.8);
          s.rotateX(Math.PI * 0.5);
          s.rotateZ(gt * (tier % 2 === 0 ? 1.15 : -0.95));
          Rigs.drawUnit(eng, m.torus, 7.5 + tier * 2.4, 7.5 + tier * 2.4, 2.2, {
            tint: chColors[tier], emissive: "#ff2e5c", emissiveIntensity: 0.72 - tier * 0.16, alpha: 0.68
          });
        }
        // Rushing cloudbanks & vertical wind speed streaks rising rapidly!
        for (let c = 0; c < 14; c++) {
          const cy = ((gt * 14 + c * 1.9) % 16) - 8.5;
          const cx = Math.sin(c * 2.3) * 5.2;
          const cz = -3.8 - (c % 3) * 1.4;
          s.reset(); s.translate(cx, cy, cz);
          Rigs.drawUnit(eng, m.box, 0.032, 1.35, 0.032, { tint: "#dff8ff", emissive: "#9cecff", emissiveIntensity: 0.85, alpha: 0.62, specPower: 0 });
          if (c < 7) {
            s.reset(); s.translate(cx * 1.25, ((gt * 4.5 + c * 2.8) % 14) - 7, cz - 1.5);
            Rigs.drawUnit(eng, m.sphereLow, 2.8, 0.75, 1.9, { tint: "#dcebf8", emissive: "#7c2848", emissiveIntensity: 0.22, alpha: 0.48, specPower: 0 });
          }
        }

        const glideP = scene === "wings_glide" ? Math.min(1, t / 2.2) : 0;
        const linkX = -0.82 - glideP * 0.95;
        const linkY = 0.42 + glideP * 0.95 + Math.sin(gt * 3.2) * 0.12;
        const flail = scene === "wings_glide" ? 0.18 : Math.sin(gt * 7.5);
        s.reset();
        s.translate(linkX, linkY, 0.25);
        s.rotateY(0.32);
        s.rotateX(scene === "wings_glide" ? 0.72 : 0.44 + Math.sin(gt * 2.5) * 0.08);
        s.rotateZ(scene === "wings_glide" ? 0.15 : Math.sin(gt * 3.1) * 0.14);
        Rigs.drawCinematicCharacter3D(eng, "link", gt, {
          flail,
          hipL: scene === "wings_glide" ? -0.32 : flail * 0.42,
          hipR: scene === "wings_glide" ? -0.22 : -flail * 0.42,
          lShX: scene === "wings_glide" ? -0.55 : -1.25,
          rShX: scene === "wings_glide" ? -0.55 : -1.05,
          wings: scene === "wings_glide" || (scene === "toss_wings" && t > 0.85),
          wingSpread: scene === "wings_glide" ? 1.0 : Math.min(1, Math.max(0, (t - 0.85) * 2.5))
        });

        // Zelda tossing wings or slipping downward into crimson clouds
        const zeldaY = scene === "wings_glide" ? -0.8 - Math.min(4.8, t * 1.55) : -0.15 + Math.cos(gt * 2.8) * 0.14;
        if (zeldaY > -5.5) {
          s.reset();
          s.translate(0.95, zeldaY, -0.35);
          s.rotateY(-0.36);
          s.rotateX(0.48);
          Rigs.drawCinematicCharacter3D(eng, "zelda", gt, {
            flail: flail * 0.65,
            lShX: scene === "toss_wings" ? -1.5 : -1.2,
            rShX: scene === "toss_wings" ? -1.55 : -1.2
          });
        }
        if (scene === "toss_wings") {
          const p = Math.min(1, t / 0.85);
          const wx = 0.95 * (1 - p) + linkX * p;
          const wy = zeldaY * (1 - p) + (linkY + 0.15) * p + Math.sin(p * Math.PI) * 0.45;
          s.reset(); s.translate(wx, wy, 0.35); s.rotateY(gt * 4);
          Rigs.drawMultiJointWing(eng, 1, 0.9, Math.sin(gt * 10) * 0.3, 0, 0, 0.85, { tint: "#e8fff8", emissive: "#4ff2c4", emissiveIntensity: 1.0, doubleSided: true });
          Rigs.drawMultiJointWing(eng, -1, 0.9, Math.sin(gt * 10) * 0.3, 0, 0, 0.85, { tint: "#e8fff8", emissive: "#4ff2c4", emissiveIntensity: 1.0, doubleSided: true });
        }
      } else if (scene === "victory_finale") {
        // Heroic Golden Light Finale as Link & Princess Zelda reunite on Temple Overlook!
        s.reset(); s.translate(0, -1.0, 0); Rigs.drawUnit(eng, m.cyl, 6.5, 0.32, 6.5, { tint: "#7a6d48", texMode: 6 });
        s.reset(); s.translate(-0.78, -0.32, 0.25); s.rotateY(0.28); Rigs.drawCinematicCharacter3D(eng, "link", gt, { lShX: -0.45, rShX: -0.35 });
        s.reset(); s.translate(0.78, -0.32 + Math.sin(gt * 2.5) * 0.04, 0.25); s.rotateY(-0.28); Rigs.drawCinematicCharacter3D(eng, "zelda", gt, { lShX: -0.4, rShX: -0.4 });
        const traceCols = ["#ff6e3a", "#58b8ff", "#56f275", "#f4d57a"];
        for (let g = 0; g < 4; g++) {
          const ga = gt * 0.8 + g * (Math.PI * 0.5);
          s.reset(); s.translate(Math.cos(ga) * 1.9, 1.35 + Math.sin(gt * 2 + g) * 0.12, -0.6 + Math.sin(ga) * 0.4); s.rotateY(gt * 1.5);
          Rigs.drawUnit(eng, m.diamond, 0.42, 0.68, 0.42, { tint: traceCols[g], emissive: traceCols[g], emissiveIntensity: 1.25 });
        }
      } else {
        // landing_weak or ghostly_hand: Carved Sky Sanctuary Altar & King Rauru's Radiant Zonai Arm!
        s.reset(); s.translate(0, -1.15, 0); Rigs.drawUnit(eng, m.cyl, 6.2, 0.4, 6.2, { tint: "#2f4448", texMode: 6 });
        s.reset(); s.translate(-2.2, -0.4, -1.8); Rigs.drawUnit(eng, m.box, 0.65, 1.8, 0.65, { tint: "#435c60", texMode: 6 });
        s.reset(); s.translate(2.2, -0.4, -1.8); Rigs.drawUnit(eng, m.box, 0.65, 1.8, 0.65, { tint: "#435c60", texMode: 6 });

        s.reset(); s.translate(-0.25, -0.78, 0.25); s.rotateZ(1.05); s.rotateY(0.4);
        Rigs.drawCinematicCharacter3D(eng, "link", gt, { lShX: -0.6, rShX: -0.35, headPitch: 0.35 });

        if (scene === "ghostly_hand") {
          const reach = Math.min(1, t / 1.4);
          const gripCurl = Math.max(0, Math.min(1, (t - 0.7) / 1.1)) * 0.65;
          s.reset(); s.translate(0.15, 2.3 - reach * 2.5, 0.28);
          Rigs.drawUnit(eng, m.cyl, 0.64, 2.6, 0.64, { tint: "#4ff2c4", emissive: "#4ff2c4", emissiveIntensity: 1.0, alpha: 0.88, texMode: 6 });
          for (let br = 0; br < 3; br++) {
            s.push(); s.translate(0, -0.25 - br * 0.38, 0); s.rotateX(Math.PI * 0.5);
            Rigs.drawUnit(eng, m.torus, 0.44, 0.44, 0.14, { tint: "#e4c36d", emissive: "#f4d57a", emissiveIntensity: 0.75, texMode: 4 });
            s.pop();
          }
          s.push(); s.translate(0, -1.35, 0);
          Rigs.drawUnit(eng, m.sphere, 0.72, 0.56, 0.56, { tint: "#9cffea", emissive: "#4ff2c4", emissiveIntensity: 1.15, alpha: 0.92 });
          for (let f = -2; f <= 2; f++) {
            s.push(); s.translate(f * 0.15, -0.32, 0); s.rotateZ(f * -0.09); s.rotateX(-gripCurl * 0.55);
            Rigs.drawLimb(eng, m.capsule, 0, 0, 0, 0.10, 0.30, 0.10, { tint: "#d8fff8", emissive: "#4ff2c4", emissiveIntensity: 1.2 });
            s.translate(0, -0.30, 0); s.rotateX(-gripCurl * 0.85);
            Rigs.drawLimb(eng, m.capsule, 0, 0, 0, 0.09, 0.26, 0.09, { tint: "#eaffff", emissive: "#4ff2c4", emissiveIntensity: 1.3 });
            s.pop();
          }
          s.pop();
        }
      }
    }

    drawWorldActors(game, dt, isFP, isShadowPass) {
      const eng = this.engine;
      const link = game.link;
      if (link && (!isFP || isShadowPass)) {
        const lgy = getWalkableSurfaceY(game.map, link.x, link.y);
        if (!isShadowPass) {
          const flyScale = Math.max(0.42, 1 - (link.flyZ || 0) * 0.025);
          this.drawShadowDisc(link.x / TILE_SIZE, link.y / TILE_SIZE, lgy, 0.46 * flyScale, 0.42 * flyScale);
        }
        Rigs.drawLink3D(eng, game, dt, lgy);
      }
      for (const sage of game.sages) {
        const sgy = getWalkableSurfaceY(game.map, sage.x, sage.y);
        if (!isShadowPass) this.drawShadowDisc(sage.x / TILE_SIZE, sage.y / TILE_SIZE, sgy, 0.44);
        Rigs.drawSageOrNpc3D(eng, sage, dt, game.time, sgy, false);
      }
      if (game.map.npcs) {
        for (const npc of game.map.npcs) {
          if (Math.hypot(npc.x / TILE_SIZE - this.smoothCamX, npc.y / TILE_SIZE - this.smoothCamZ) < 34) {
            const ngy = getWalkableSurfaceY(game.map, npc.x, npc.y);
            if (!isShadowPass) this.drawShadowDisc(npc.x / TILE_SIZE, npc.y / TILE_SIZE, ngy, 0.42);
            Rigs.drawSageOrNpc3D(eng, npc, dt, game.time, ngy, true);
          }
        }
      }
      for (const sum of game.summons) {
        Rigs.drawSummon3D(eng, sum, dt, game.time, getWalkableSurfaceY(game.map, sum.x, sum.y));
      }
      for (const enemy of game.enemies) {
        if (enemy.hp > 0 && Math.hypot(enemy.x / TILE_SIZE - this.smoothCamX, enemy.y / TILE_SIZE - this.smoothCamZ) < 36) {
          const egy = getWalkableSurfaceY(game.map, enemy.x, enemy.y);
          if (!isShadowPass) {
            const sr = enemy.kind === "shard_boss" || enemy.kind === "lynel" ? 1.05 : enemy.kind === "gloom_spawn" ? 0.95 : enemy.kind === "moblin" ? 0.62 : 0.44;
            this.drawShadowDisc(enemy.x / TILE_SIZE, enemy.y / TILE_SIZE, egy, sr);
          }
          Rigs.drawEnemy3D(eng, enemy, dt, game.time, egy);
          if (!isShadowPass && enemy.recallStasis > 0 && Rigs.drawRecallHalo3D) {
            Rigs.drawRecallHalo3D(eng, enemy.x / TILE_SIZE, egy + 1.05, enemy.y / TILE_SIZE, game.time, 0.95);
          }
        }
      }
      if (game.ganondorf && game.ganondorf.visible) {
        const ggy = getWalkableSurfaceY(game.map, game.ganondorf.x, game.ganondorf.y);
        if (!isShadowPass) this.drawShadowDisc(game.ganondorf.x / TILE_SIZE, game.ganondorf.y / TILE_SIZE, ggy, 0.78);
        Rigs.drawGanondorf3D(eng, game.ganondorf, dt, game.time, ggy);
      }
      if (window.ZeldaMultiplayer && Rigs.drawRemotePlayer3D) {
        for (const rp of window.ZeldaMultiplayer.getVisiblePeers(game.map.region)) {
          const rpy = getWalkableSurfaceY(game.map, rp.x, rp.y);
          if (!isShadowPass) this.drawShadowDisc(rp.x / TILE_SIZE, rp.y / TILE_SIZE, rpy, 0.44, 0.36);
          Rigs.drawRemotePlayer3D(eng, rp, dt, game.time, rpy);
        }
      }
      if (game.zonai && Rigs.drawZonaiPart3D && Rigs.drawZonaiVehicle3D) {
        const uHeld = game.zonai.ultrahand;
        const heldId = uHeld && uHeld.active ? uHeld.heldId : null;
        const snap = uHeld && uHeld.active ? uHeld.snapTarget : null;
        for (const pt of game.zonai.parts) {
          if (Math.hypot(pt.x / TILE_SIZE - this.smoothCamX, pt.y / TILE_SIZE - this.smoothCamZ) > 38) continue;
          const py = getWalkableSurfaceY(game.map, pt.x, pt.y);
          if (!isShadowPass) this.drawShadowDisc(pt.x / TILE_SIZE, pt.y / TILE_SIZE, py, 0.42, 0.34);
          const isSnapTarget = !!(snap && snap.kind === "part" && snap.id === pt.id);
          Rigs.drawZonaiPart3D(eng, pt, py, game.time, heldId === pt.id, isSnapTarget);
          if (!isShadowPass && pt.recalledTimer > 0 && Rigs.drawRecallHalo3D) {
            Rigs.drawRecallHalo3D(eng, pt.x / TILE_SIZE, py + (pt.flyZ || 0) * 0.055 + 0.55, pt.y / TILE_SIZE, game.time, 0.85);
          }
        }
        for (const veh of game.zonai.vehicles) {
          if (Math.hypot(veh.x / TILE_SIZE - this.smoothCamX, veh.y / TILE_SIZE - this.smoothCamZ) > 44) continue;
          const vy = getWalkableSurfaceY(game.map, veh.x, veh.y);
          if (!isShadowPass) this.drawShadowDisc(veh.x / TILE_SIZE, veh.y / TILE_SIZE, vy, 0.95, 0.38);
          const isSnapTarget = !!(snap && snap.kind === "vehicle" && snap.id === veh.id);
          Rigs.drawZonaiVehicle3D(eng, veh, vy, game.time, heldId === veh.id, isSnapTarget);
          if (!isShadowPass && veh.recalledTimer > 0 && Rigs.drawRecallHalo3D) {
            Rigs.drawRecallHalo3D(eng, veh.x / TILE_SIZE, vy + (veh.flyZ || 0) * 0.055 + 0.72, veh.y / TILE_SIZE, game.time, 1.35);
          }
        }
      }
    }

    renderScene(game, ctx2d, width, height, dt) {
      if (!this.ready) return false;
      const eng = this.engine;
      const gl = eng.gl;

      gl.enable(gl.CULL_FACE);
      gl.cullFace(gl.BACK);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

      const scene = game.cinematicScene;
      if (
        scene === "sky_freefall" ||
        scene === "toss_wings" ||
        scene === "wings_glide" ||
        scene === "landing_weak" ||
        scene === "ghostly_hand" ||
        scene === "victory_finale"
      ) {
        this.drawFullCinematic3D(game, width, height, scene);
        ctx2d.clearRect(0, 0, width, height);
        return true;
      }

      this.ensureTerrainFresh(game);
      this.setupCamera(game, width, height, dt);
      const isFP = game.camera.mode === "first";
      const atmo = this.getAtmosphereState(game);

      // 0. Real-Time Directional Sun Shadow Map Pass (1024x1024 Packed RGBA PCF)
      const shadowsOn = eng.shadowSupported && eng.shadowFbo && eng.beginShadowPass && (!window.ZeldaCloud || window.ZeldaCloud.settings.highDetail !== false);
      if (shadowsOn && game.link) {
        const sDir = atmo.sunDir;
        const sy = Math.max(0.36, sDir[1]);
        const sLen = Math.hypot(sDir[0], sy, sDir[2]) || 1;
        const ldx = sDir[0] / sLen, ldy = sy / sLen, ldz = sDir[2] / sLen;
        const cx = Math.round((game.link.x / TILE_SIZE) * 4) / 4;
        const cz = Math.round((game.link.y / TILE_SIZE) * 4) / 4;
        const cy = getWalkableSurfaceY(game.map, game.link.x, game.link.y);
        const sunDist = 38;
        Mat4.lookAt(this.lightViewMat, cx + ldx * sunDist, cy + ldy * sunDist, cz + ldz * sunDist, cx, cy, cz, 0, 1, 0);
        Mat4.ortho(this.lightProjMat, -25, 25, -25, 25, 2.0, 94.0);
        Mat4.multiply(this.lightViewProjMat, this.lightProjMat, this.lightViewMat);

        gl.enable(gl.DEPTH_TEST);
        gl.depthMask(true);
        gl.disable(gl.BLEND);
        eng.beginShadowPass(this.lightViewProjMat);
        const shadowQueue = [];
        this.drawOpaquePropsAndLandmarks(game, shadowQueue);
        this.drawWorldActors(game, dt, isFP, true);
        eng.endShadowPass(gl.drawingBufferWidth, gl.drawingBufferHeight);
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      }

      // Restore full HiDPI framebuffer viewport & obsidian background before drawing sky/world
      gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
      gl.clearColor(0.027, 0.043, 0.063, 1.0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

      // 1. Procedural 3D Skybox & Volumetric Clouds
      gl.disable(gl.DEPTH_TEST);
      gl.disableVertexAttribArray(eng.litLoc.aPos);
      gl.disableVertexAttribArray(eng.litLoc.aNorm);
      gl.disableVertexAttribArray(eng.litLoc.aColor);
      gl.useProgram(eng.skyProg);
      gl.bindBuffer(gl.ARRAY_BUFFER, eng.skyVbo);
      gl.enableVertexAttribArray(eng.skyLoc.aQuad);
      gl.vertexAttribPointer(eng.skyLoc.aQuad, 2, gl.FLOAT, false, 0, 0);

      const reg = game.map.region;
      const regId = reg === "sky_islands" || reg === "dungeon_wind" ? 1 : reg === "hyrule" ? 2 : 0;
      const chLM = (window.ZeldaWorld && window.ZeldaWorld.LANDMARKS && window.ZeldaWorld.LANDMARKS.chasm) || { tx: 180, ty: 68 };
      const gloomMix = reg === "cavern" || reg === "depth_finale"
        ? (reg === "depth_finale" || (game.flags.ganondorfAwakened && !game.flags.ganondorfDefeated) ? 0.88 : 0.28)
        : reg === "hyrule" && Math.hypot(game.link.x / TILE_SIZE - chLM.tx, game.link.y / TILE_SIZE - chLM.ty) < 42
        ? 0.55
        : 0.0;

      gl.uniformMatrix4fv(eng.skyLoc.uInvViewProj, false, this.invViewProjMat);
      gl.uniform3f(eng.skyLoc.uCamPos, this.eyePos[0], this.eyePos[1], this.eyePos[2]);
      gl.uniform1f(eng.skyLoc.uTime, game.time);
      gl.uniform1i(eng.skyLoc.uRegion, regId);
      gl.uniform3f(eng.skyLoc.uSunDir, atmo.sunDir[0], atmo.sunDir[1], atmo.sunDir[2]);
      gl.uniform3f(eng.skyLoc.uFogColor, atmo.fogCol[0], atmo.fogCol[1], atmo.fogCol[2]);
      gl.uniform1f(eng.skyLoc.uGloomMix, gloomMix);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

      // 2. Solid Opaque 3D Scene Pass (Disable blending so all entities, characters & objects render cleanly solid!)
      gl.enable(gl.DEPTH_TEST);
      gl.depthMask(true);
      gl.disable(gl.BLEND);
      gl.disableVertexAttribArray(eng.skyLoc.aQuad);
      gl.useProgram(eng.litProg);
      gl.enableVertexAttribArray(eng.litLoc.aPos);
      gl.enableVertexAttribArray(eng.litLoc.aNorm);
      gl.enableVertexAttribArray(eng.litLoc.aColor);

      this.applyLightingUniforms(game);

      const idMat = eng.stack.reset();
      if (this.horizonMesh && this.horizonMesh.count > 0) {
        eng.drawMesh(this.horizonMesh, idMat, { tint: "#ffffff", specPower: 0, rim: 0.04, texMode: 1 });
      }
      eng.drawMesh(this.terrainMesh, idMat, { tint: "#ffffff", specPower: 6, rim: 0.12, texMode: 1 });

      const translucentQueue = [];
      this.drawOpaquePropsAndLandmarks(game, translucentQueue);
      this.drawWorldActors(game, dt, isFP, false);

      // 3. Fluids + Translucent FX Pass
      this.drawProjectilesAndFX(game, translucentQueue);

      // 4. First-Person Viewmodel Weapon & Shield Pass (Depth Cleared -> Zero Wall Clipping!)
      if (isFP && game.started && !(game.dialogueActive && game.dialogueIsCutscene)) {
        gl.clear(gl.DEPTH_BUFFER_BIT);
        gl.depthMask(true);
        Rigs.drawFirstPersonViewmodel(eng, game, this.camToWorldMat, dt);
      }

      // 5. Transparent 2D Overlay HUD, Reticle & Projected World Markers
      ctx2d.clearRect(0, 0, width, height);
      this.drawProjectedHUDLabels(ctx2d, game, width, height);
      if (game.started && !(game.dialogueActive && game.dialogueIsCutscene)) {
        window.ZeldaRenderer.drawScreenHUD(ctx2d, game, width, height);
      }
      return true;
    }

    drawProjectedHUDLabels(ctx, game, width, height) {
      const map = game.map;
      const isFP = game.camera.mode === "first";
      ctx.save();
      ctx.textAlign = "center";

      if (map.npcs) {
        for (const npc of map.npcs) {
          if (Math.hypot(npc.x - game.link.x, npc.y - game.link.y) > 420) continue;
          const p = this.projectWorldToScreen(npc.x, npc.y, 1.95, map, width, height);
          if (!p.visible) continue;
          ctx.font = "700 12px Segoe UI, sans-serif";
          ctx.fillStyle = "rgba(7, 11, 16, 0.72)";
          ctx.fillRect(p.x - 44, p.y - 14, 88, 18);
          ctx.fillStyle = npc.color || "#eef3f8";
          ctx.fillText(npc.name, p.x, p.y - 1);
          if (npc.shop || npc.armorForge || (npc.questId && !game.completedQuests.has(npc.questId))) {
            ctx.fillStyle = npc.shop ? "#ffd885" : npc.armorForge ? "#58b8ff" : "#4ff2c4";
            ctx.fillText(npc.shop ? "🛒 Shop" : npc.armorForge ? "🛡️ Forge" : "! Quest", p.x, p.y - 20);
          }
        }
      }

      for (const e of game.enemies) {
        if (e.hp <= 0) continue;
        if (Math.hypot(e.x - game.link.x, e.y - game.link.y) > 540) continue;
        if (e.hp < e.maxHp || e.kind === "shard_boss" || e.kind === "lynel" || e.kind === "gloom_spawn" || e.kind === "captain_construct") {
          const h = e.kind === "shard_boss" || e.kind === "lynel" ? 2.65 : e.kind === "gloom_spawn" ? 2.2 : 1.75;
          const p = this.projectWorldToScreen(e.x, e.y, h, map, width, height);
          if (!p.visible) continue;
          const isBoss = e.kind === "shard_boss" || e.kind === "lynel" || e.kind === "gloom_spawn";
          const bw = isBoss ? 96 : 42;
          const bh = isBoss ? 7 : 4;
          const pct = Math.max(0, e.hp / e.maxHp);
          ctx.fillStyle = "rgba(0,0,0,0.68)";
          ctx.fillRect(p.x - bw / 2, p.y - bh / 2, bw, bh);
          ctx.fillStyle = e.bossColor || (e.kind === "shard_boss" ? "#f4d57a" : "#ff4d6d");
          ctx.fillRect(p.x - bw / 2, p.y - bh / 2, bw * pct, bh);
          if (e.bossName) {
            ctx.font = "700 12px Cinzel, serif";
            ctx.fillStyle = "#ffe89e";
            ctx.fillText(e.bossName, p.x, p.y - 10);
          }
        }
      }

      ctx.font = "700 13px Segoe UI, sans-serif";
      for (const ft of game.floatingTexts) {
        const p = this.projectWorldToScreen(ft.x, ft.y, 1.85, map, width, height);
        if (!p.visible) continue;
        const a = Math.max(0, ft.life / ft.maxLife);
        ctx.globalAlpha = a;
        ctx.fillStyle = "#04070b";
        ctx.fillText(ft.text, p.x + 1, p.y + 1);
        ctx.fillStyle = ft.color;
        ctx.fillText(ft.text, p.x, p.y);
      }
      ctx.globalAlpha = 1;

      // Projected Zonai Dispenser, Vehicle Ride & Ultrahand HUD Badges
      if (game.started && !game.dialogueActive) {
        if (game.map.props) {
          for (const dp of game.map.props) {
            if (dp.type === "zonai_dispenser" && Math.hypot(dp.x - game.link.x, dp.y - game.link.y) < 320) {
              const p = this.projectWorldToScreen(dp.x, dp.y, 2.35, map, width, height);
              if (p.visible) {
                ctx.font = "700 12px Segoe UI, sans-serif";
                ctx.fillStyle = "rgba(8, 20, 22, 0.78)";
                ctx.fillRect(p.x - 66, p.y - 14, 132, 18);
                ctx.fillStyle = "#5affdf";
                ctx.fillText("[F] Zonai Dispenser", p.x, p.y - 1);
              }
            }
          }
        }
        if (game.zonai) {
          const uh = game.zonai.ultrahand;
          if (uh && uh.active && uh.heldId) {
            const heldObj = uh.heldKind === "vehicle"
              ? game.zonai.vehicles.find((v) => v.id === uh.heldId)
              : game.zonai.parts.find((pt) => pt.id === uh.heldId);
            if (heldObj) {
              const p = this.projectWorldToScreen(heldObj.x, heldObj.y, 1.55, map, width, height);
              if (p.visible) {
                ctx.font = "700 12px Segoe UI, sans-serif";
                ctx.fillStyle = "rgba(7, 24, 14, 0.84)";
                ctx.fillRect(p.x - 76, p.y - 14, 152, 18);
                ctx.fillStyle = uh.snapTarget ? "#9effa2" : "#5eff9c";
                ctx.fillText(uh.snapTarget ? "[U] Snap Fuse! | [Z/X]" : "[U] Drop | [Z/X] Rotate", p.x, p.y - 1);
              }
            }
          }
          for (const veh of game.zonai.vehicles) {
            if (Math.hypot(veh.x - game.link.x, veh.y - game.link.y) > 280) continue;
            if (game.link.mountedVehicleId === veh.id) continue;
            const p = this.projectWorldToScreen(veh.x, veh.y, 1.7, map, width, height);
            if (p.visible) {
              ctx.font = "700 12px Segoe UI, sans-serif";
              ctx.fillStyle = "rgba(8, 18, 22, 0.78)";
              ctx.fillRect(p.x - 62, p.y - 14, 124, 18);
              ctx.fillStyle = "#5effc8";
              ctx.fillText(`[F] Steer ${veh.name || "Zonai"}`, p.x, p.y - 1);
            }
          }
        }
      }

      // First-Person Center Crosshair Reticle, Bow Charge Gauge & Pointer-Lock Status Hint
      if (isFP && game.started && !game.dialogueActive && !game.paused) {
        const cx = width * 0.5, cy = height * 0.5;
        if (game.link && game.link.bowDrawing) {
          const ch = game.link.bowCharge || 0;
          const rBow = 19 - ch * 8;
          ctx.strokeStyle = ch >= 0.85 ? "#6cfce2" : "#f4d57a";
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.arc(cx, cy, rBow, -Math.PI * 0.5, -Math.PI * 0.5 + Math.PI * 2 * Math.max(0.08, ch));
          ctx.stroke();
        }
        ctx.strokeStyle = "rgba(79, 242, 196, 0.72)";
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(cx, cy, 4.5, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.arc(cx, cy, 1.5, 0, Math.PI * 2);
        ctx.fill();

        if (document.pointerLockElement !== game.canvas) {
          ctx.font = "600 11px Segoe UI, sans-serif";
          ctx.fillStyle = "rgba(238, 246, 255, 0.72)";
          ctx.fillText("Click game to lock 360° First-Person Mouse Look  |  [C] Toggle 1P/3P", cx, cy + 28);
        }
      }

      if (window.ZeldaMultiplayer) {
        for (const rp of window.ZeldaMultiplayer.getVisiblePeers(game.map.region)) {
          const p = this.projectWorldToScreen(rp.x, rp.y, 1.9 + (rp.flyZ || 0) * 0.055, map, width, height);
          if (!p.visible) continue;
          ctx.font = "700 12px Segoe UI, sans-serif";
          const badge = `${rp.avatarIcon || "🗡️"} ${rp.displayName || rp.username || "Ally"}`;
          const tw = ctx.measureText(badge).width + 16;
          ctx.fillStyle = "rgba(6, 12, 20, 0.78)";
          ctx.fillRect(p.x - tw * 0.5, p.y - 16, tw, 18);
          ctx.fillStyle = "#4ff2c4";
          ctx.fillText(badge, p.x, p.y - 3);
        }
      }

      if (game.nearbyPrompt && game.started && !game.dialogueActive && !game.paused) {
        const p = isFP
          ? { x: width * 0.5, y: height * 0.5 + 64, visible: true }
          : this.projectWorldToScreen(game.link.x, game.link.y, 2.05 + (game.link.flyZ || 0) * 0.055, map, width, height);
        if (p.visible) {
          ctx.font = "600 12px Segoe UI, sans-serif";
          const tw = ctx.measureText(game.nearbyPrompt).width + 20;
          ctx.fillStyle = "rgba(8, 13, 19, 0.90)";
          window.ZeldaRenderer.roundRect(ctx, p.x - tw / 2, p.y - 24, tw, 24, 6);
          ctx.fill();
          ctx.strokeStyle = "#4ff2c4";
          ctx.lineWidth = 1.2;
          ctx.stroke();
          ctx.fillStyle = "#eef6ff";
          ctx.fillText(game.nearbyPrompt, p.x, p.y - 8);
        }
      }
      ctx.restore();
    }
  }

  window.ZeldaRenderer3D = ZeldaRenderer3D;
})();
