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
    return damp;
  }

  function getTileHeight(map, tx, ty) {
    const t = map.getTile(tx, ty);
    if (t === TILE.SKY_VOID) return -5.8;
    if (t === TILE.CHASM) return -2.9;
    if (t === TILE.WATER || t === TILE.LAVA) return -0.42;
    if (t === TILE.WALL) return map.region === "cavern" || map.region === "depth_finale" ? 2.85 : 2.95;
    if (t === TILE.PILLAR || t === TILE.GATE) return 2.25;
    if (t === TILE.CRACKED_ROCK) return 1.15;
    if (t === TILE.GLOOM_BARRIER) return 1.65;
    if (t === TILE.DAIS) return 0.24;
    if (t === TILE.BRIDGE) return 0.14;
    if (t === TILE.GLOOM) return -0.02;

    if (map.region === "hyrule") {
      if (t === TILE.ROAD) return 0.05;
      const flat = getHyrulePlazaFlattening(tx, ty);
      if (t === TILE.SNOW) {
        const hebraPeak = Math.max(0, 4.6 - Math.hypot(tx - 24, ty - 118) * 0.085);
        const northPeak = Math.max(0, 4.4 - Math.max(0, ty - 8) * 0.14) * (tx < 145 ? 1 : 0);
        const lanayruPeak = Math.max(0, 4.2 - Math.hypot(tx - 318, ty - 208) * 0.19);
        const crag = Math.sin(tx * 0.28 + ty * 0.21) * 0.42 + Math.cos(tx * 0.45 - ty * 0.32) * 0.22;
        return (1.65 + Math.max(hebraPeak, northPeak, lanayruPeak) + crag) * flat;
      }
      if (t === TILE.HIGHLAND) {
        const ridge = Math.sin(tx * 0.14 + ty * 0.11) * 0.55 + Math.cos(tx * 0.22 - ty * 0.19) * 0.35;
        return (1.25 + Math.max(0, ridge)) * flat;
      }
      if (t === TILE.SAND) {
        const dune = 0.52 + Math.sin(tx * 0.16 + ty * 0.11) * 0.48 + Math.cos(ty * 0.14 - tx * 0.06) * 0.28;
        return dune * flat;
      }
      if (t === TILE.VOLCANIC) {
        const dCrater = Math.hypot(tx - 314, ty - 46);
        const volcanoCone = Math.max(0, 5.2 - dCrater * 0.065);
        const crags = Math.sin(tx * 0.34) * Math.cos(ty * 0.34) * 0.28;
        return (0.35 + volcanoCone + crags) * flat;
      }
      if (t === TILE.FOREST_GRASS || t === TILE.FLOOR) {
        const roll = Math.sin(tx * 0.085) * Math.cos(ty * 0.085) * 0.52 + Math.sin(tx * 0.19 + ty * 0.17) * 0.16;
        return Math.max(-0.08, roll * flat);
      }
    } else if (map.region === "sky_islands") {
      return 0.08 + Math.sin(tx * 0.35 + ty * 0.28) * 0.06;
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

  function getWalkableSurfaceY(map, wxPx, wyPx) {
    const u = wxPx / TILE_SIZE;
    const v = wyPx / TILE_SIZE;
    const tx = Math.floor(u);
    const ty = Math.floor(v);
    const t = map.getTile(tx, ty);
    if (!isSmoothNaturalTile(t) && t !== TILE.BRIDGE && t !== TILE.TREE && t !== TILE.SKY_TREE) {
      return t === TILE.BRIDGE ? 0.14 : 0.05;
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
      rgb = map.region === "hyrule" ? [0.27, 0.55, 0.29] : map.region === "depth_finale" ? [0.14, 0.12, 0.22] : [0.18, 0.22, 0.30];
    } else if (t === TILE.WALL) {
      rgb = map.region === "cavern" || map.region === "depth_finale" ? [0.11, 0.14, 0.21] : [0.34, 0.38, 0.44];
    } else if (t === TILE.DAIS) {
      rgb = [0.76, 0.67, 0.42];
    } else if (t === TILE.CHASM) {
      rgb = [0.08, 0.03, 0.07];
    } else if (t === TILE.WATER) {
      rgb = [0.08, 0.44, 0.66];
    } else if (t === TILE.LAVA) {
      rgb = [0.95, 0.34, 0.08];
    } else if (t === TILE.BRIDGE) {
      rgb = [0.46, 0.35, 0.24];
    } else if (t === TILE.PILLAR) {
      rgb = [0.34, 0.41, 0.49];
    } else if (t === TILE.CRACKED_ROCK) {
      rgb = [0.54, 0.38, 0.28];
    } else if (t === TILE.GATE) {
      rgb = [0.24, 0.48, 0.52];
    } else if (t === TILE.GLOOM_BARRIER) {
      rgb = [0.72, 0.08, 0.22];
    } else if (t === TILE.GLOOM) {
      rgb = [0.46, 0.06, 0.16];
    } else if (t === TILE.SKY_GRASS || t === TILE.SKY_TREE) {
      rgb = [0.80, 0.65, 0.24];
    } else if (t === TILE.FOREST_GRASS) {
      rgb = [0.20, 0.46, 0.24];
    } else if (t === TILE.TREE) {
      if (tx < 85 && ty < 175 && (ty < 42 || ty > 88)) rgb = [0.68, 0.78, 0.88];
      else if (tx > 218 && ty < 145) rgb = [0.24, 0.19, 0.17];
      else rgb = [0.17, 0.39, 0.21];
    } else if (t === TILE.SAND) {
      rgb = [0.83, 0.71, 0.44];
    } else if (t === TILE.ROAD) {
      rgb = [0.56, 0.50, 0.40];
    } else if (t === TILE.VOLCANIC) {
      rgb = elev > 2.6 ? [0.28, 0.22, 0.21] : [0.22, 0.17, 0.16];
    } else if (t === TILE.SNOW) {
      rgb = elev > 3.2 ? [0.95, 0.98, 1.00] : [0.85, 0.91, 0.97];
    } else if (t === TILE.HIGHLAND) {
      if (tx < 144 && ty > 214) rgb = [0.64, 0.38, 0.26];
      else if (elev > 1.8) rgb = [0.50, 0.52, 0.55];
      else rgb = [0.36, 0.47, 0.31];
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
      this.eyePos = [21.5, 2.0, 9.4];

      this.terrainMesh = this.ready ? this.engine.createDynamicMesh() : null;
      this.horizonMesh = this.ready ? this.engine.createDynamicMesh() : null;
      this.waterMesh = this.ready ? this.engine.createDynamicMesh() : null;
      this.lavaMesh = this.ready ? this.engine.createDynamicMesh() : null;
      this.slashMesh = this.ready ? this.engine.createDynamicMesh() : null;

      this.cachedRegion = null;
      this.cachedChunkKey = null;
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
      this.engine.gl.viewport(0, 0, w, h);
    }

    rebuildTerrain(map, centerTx, centerTy) {
      const builder = new MeshBuilder();
      const waterB = new MeshBuilder();
      const lavaB = new MeshBuilder();
      const trees = [];
      const details = [];

      const isHyrule = map.region === "hyrule";
      const halfSpan = isHyrule ? 38 : Math.max(map.width, map.height);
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
          } else if (t === TILE.FLOOR || t === TILE.FOREST_GRASS || t === TILE.SKY_GRASS || t === TILE.HIGHLAND || t === TILE.SNOW) {
            if (isHyrule || map.region === "sky_islands") {
              if (th > 0.84 && t !== TILE.SNOW) {
                details.push({
                  kind: "grass",
                  x: tx + 0.25 + ((th * 7) % 1) * 0.5,
                  z: ty + 0.25 + ((th * 13) % 1) * 0.5,
                  y: getWalkableSurfaceY(map, (tx + 0.5) * TILE_SIZE, (ty + 0.5) * TILE_SIZE) - 0.03,
                  scale: 0.78 + th * 0.52,
                  tint: t === TILE.SKY_GRASS ? "#e6c453" : t === TILE.HIGHLAND ? "#526845" : t === TILE.FOREST_GRASS ? "#2d6b3c" : "#3a7d3e",
                  rot: th * 6.28
                });
              } else if (th < 0.036) {
                const bc = t === TILE.SKY_GRASS ? [0.55, 0.52, 0.44] : t === TILE.SNOW ? [0.68, 0.74, 0.80] : t === TILE.HIGHLAND ? [0.44, 0.36, 0.30] : [0.34, 0.36, 0.39];
                pushBakedBoulder(tx + 0.5, tileY - 0.05, ty + 0.5, 0.56 + (th * 19) % 0.45, th * 20, bc[0], bc[1], bc[2]);
              }
            }
          } else if (t === TILE.VOLCANIC || t === TILE.SAND) {
            if (th < 0.038) {
              const bc = t === TILE.VOLCANIC ? [0.18, 0.14, 0.13] : [0.72, 0.61, 0.41];
              pushBakedBoulder(tx + 0.5, tileY - 0.05, ty + 0.5, 0.60 + (th * 17) % 0.5, th * 22, bc[0], bc[1], bc[2]);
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

          // Smooth triangle-averaged normal for natural continuous slopes
          let nx = smooth ? (h00 + h01 - h10 - h11) * 0.5 : 0;
          let ny = 1;
          let nz = smooth ? (h00 + h10 - h01 - h11) * 0.5 : 0;
          const nl = Math.hypot(nx, ny, nz) || 1;
          nx /= nl; ny /= nl; nz /= nl;

          pushQuad(
            builder,
            [x0, h01, z1],
            [x1, h11, z1],
            [x1, h10, z0],
            [x0, h00, z0],
            nx, ny, nz,
            topCol, topCol
          );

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
      const chunkKey = map.region === "hyrule"
        ? `${Math.floor(ltx / 8)}_${Math.floor(lty / 8)}`
        : map.region;

      if (this.cachedRegion !== map.region || this.cachedChunkKey !== chunkKey || this.cachedTerraRev !== rev) {
        this.rebuildTerrain(map, ltx, lty);
        this.rebuildHyruleHorizon(map, ltx, lty, 38);
        this.cachedRegion = map.region;
        this.cachedChunkKey = chunkKey;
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

      const targetX = (isFP ? link.x : (cam.x || link.x)) / TILE_SIZE;
      const targetZ = (isFP ? link.y : (cam.y || link.y)) / TILE_SIZE;
      const targetY = getWalkableSurfaceY(game.map, link.x, link.y) + (link.flyZ ? link.flyZ * 0.055 : 0);

      if (Math.hypot(targetX - this.smoothCamX, targetZ - this.smoothCamZ) > 20 || Math.abs(targetY - this.smoothCamY) > 6) {
        this.smoothCamX = targetX;
        this.smoothCamZ = targetZ;
        this.smoothCamY = targetY;
      } else {
        const lerpR = isFP ? Math.min(1, dt * 28) : Math.min(1, dt * 11);
        this.smoothCamX += (targetX - this.smoothCamX) * lerpR;
        this.smoothCamZ += (targetZ - this.smoothCamZ) * lerpR;
        this.smoothCamY += (targetY - this.smoothCamY) * lerpR;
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
      const fovDeg = isFP ? (link.flying ? 76 : 68) : (link.flying ? 52 : 46);
      Mat4.perspective(this.projMat, (fovDeg * Math.PI) / 180, aspect, isFP ? 0.10 : 0.35, 285.0);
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

    applyLightingUniforms(game) {
      const eng = this.engine;
      const gl = eng.gl;
      const loc = eng.litLoc;
      const reg = game.map.region;

      let sunDir = [0.45, 0.85, 0.35];
      let sunCol = [1.0, 0.94, 0.82];
      let skyAmb = [0.42, 0.56, 0.72];
      let grdAmb = [0.22, 0.18, 0.15];
      let fogCol = [0.58, 0.78, 0.92];
      let fogStart = 30;
      let fogEnd = 115;

      if (reg === "cavern" || reg === "depth_finale") {
        const gloomActive = reg === "depth_finale" || (game.flags.ganondorfAwakened && !game.flags.ganondorfDefeated);
        sunDir = [0.25, 0.9, 0.35];
        sunCol = gloomActive ? [0.72, 0.44, 0.54] : [0.48, 0.68, 0.74];
        skyAmb = [0.24, 0.30, 0.38];
        grdAmb = gloomActive ? [0.30, 0.08, 0.15] : [0.10, 0.16, 0.22];
        fogCol = gloomActive ? [0.12, 0.04, 0.08] : [0.05, 0.08, 0.13];
        fogStart = 18;
        fogEnd = 48;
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
        sunCol = [1.08, 0.96, 0.78];
        skyAmb = [0.48, 0.66, 0.86];
        grdAmb = [0.30, 0.27, 0.19];
        fogCol = [0.68, 0.88, 0.97];
        fogStart = 28;
        fogEnd = 82;
      } else {
        const ltx = game.link.x / TILE_SIZE;
        const lty = game.link.y / TILE_SIZE;
        if (ltx > 218 && lty < 145) {
          sunCol = [1.06, 0.80, 0.58];
          fogCol = [0.46, 0.32, 0.25];
          grdAmb = [0.35, 0.16, 0.11];
        } else if (ltx < 144 && lty > 214) {
          sunCol = [1.12, 0.96, 0.72];
          fogCol = [0.82, 0.72, 0.52];
        } else if ((ltx < 76 && lty > 72 && lty < 185) || Math.hypot(ltx - 318, lty - 208) < 28) {
          sunCol = [0.96, 1.02, 1.12];
          skyAmb = [0.56, 0.70, 0.88];
          fogCol = [0.76, 0.86, 0.96];
        } else if (ltx < 144 && lty < 146) {
          sunCol = [0.86, 0.96, 0.78];
          fogCol = [0.34, 0.52, 0.42];
        }
        fogStart = 42;
        fogEnd = 168;
      }

      gl.uniformMatrix4fv(loc.uViewProj, false, this.viewProjMat);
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

      // 1. Biome-Specific Multi-Branch Organic Trees & Contact Shadows + Lush Grass
      for (const tr of this.treePositions) {
        if (Math.hypot(tr.x - ltx, tr.z - ltz) > 38) continue;
        const sway = Math.sin(t * 1.4 + tr.x * 1.3 + tr.z * 0.7) * 0.024;
        const sc = 0.86 + (tr.seed || 0) * 0.38;
        this.drawShadowDisc(tr.x, tr.z, tr.y + 0.06, 0.88 * sc, 0.28);

        s.push();
        s.translate(tr.x, tr.y, tr.z);
        s.rotateY((tr.seed || 0) * 6.28);
        s.scale(sc, sc, sc);
        s.rotateZ(sway);

        const sp = tr.species || (tr.isSky ? "sky_birch" : "oak");
        if (sp === "sky_birch") {
          Rigs.drawUnit(eng, m.cone, 0.42, 0.32, 0.42, { tint: "#cfc4ab", texMode: 1 });
          s.push(); s.translate(0, 0.62, 0); Rigs.drawUnit(eng, m.cyl, 0.22, 1.26, 0.22, { tint: "#dfd6c0", texMode: 1 }); s.pop();
          s.push(); s.translate(0.18, 1.05, 0.08); s.rotateZ(-0.55); Rigs.drawUnit(eng, m.cyl, 0.11, 0.56, 0.11, { tint: "#dfd6c0", texMode: 1 }); s.pop();
          s.push(); s.translate(0, 1.34, 0); Rigs.drawUnit(eng, m.foliage, 1.18, 0.76, 1.18, { tint: "#d6941f", texMode: 1 }); s.pop();
          s.push(); s.translate(0.26, 1.66, 0.12); Rigs.drawUnit(eng, m.foliage, 0.86, 0.64, 0.86, { tint: "#edb836", texMode: 1 }); s.pop();
          s.push(); s.translate(-0.20, 1.78, -0.10); Rigs.drawUnit(eng, m.foliage, 0.74, 0.60, 0.74, { tint: "#f7cf54", texMode: 1 }); s.pop();
        } else if (sp === "snow_pine") {
          Rigs.drawUnit(eng, m.cone, 0.40, 0.30, 0.40, { tint: "#3a281d", texMode: 1 });
          s.push(); s.translate(0, 0.72, 0); Rigs.drawUnit(eng, m.cyl, 0.22, 1.45, 0.22, { tint: "#4a3325", texMode: 1 }); s.pop();
          s.push(); s.translate(0, 1.25, 0); Rigs.drawUnit(eng, m.cone, 1.38, 1.05, 1.38, { tint: "#1c4036", texMode: 1 }); s.pop();
          s.push(); s.translate(0, 1.34, 0); Rigs.drawUnit(eng, m.cone, 1.15, 0.65, 1.15, { tint: "#d8e9f5", texMode: 1 }); s.pop();
          s.push(); s.translate(0, 1.85, 0); Rigs.drawUnit(eng, m.cone, 1.02, 0.92, 1.02, { tint: "#234f42", texMode: 1 }); s.pop();
          s.push(); s.translate(0, 2.28, 0); Rigs.drawUnit(eng, m.cone, 0.68, 0.72, 0.68, { tint: "#e6f2fa", texMode: 1 }); s.pop();
        } else if (sp === "sakura" || sp === "ginkgo") {
          const isSak = sp === "sakura";
          Rigs.drawUnit(eng, m.cone, 0.46, 0.34, 0.46, { tint: "#483226", texMode: 1 });
          s.push(); s.translate(0, 0.58, 0); Rigs.drawUnit(eng, m.cyl, 0.24, 1.15, 0.24, { tint: "#5a3f30", texMode: 1 }); s.pop();
          s.push(); s.translate(0.24, 1.02, 0.10); s.rotateZ(-0.62); Rigs.drawUnit(eng, m.cyl, 0.11, 0.62, 0.11, { tint: "#5a3f30", texMode: 1 }); s.pop();
          s.push(); s.translate(-0.22, 1.12, -0.08); s.rotateZ(0.54); Rigs.drawUnit(eng, m.cyl, 0.10, 0.56, 0.10, { tint: "#5a3f30", texMode: 1 }); s.pop();
          s.push(); s.translate(0, 1.38, 0); Rigs.drawUnit(eng, m.foliage, 1.25, 0.70, 1.25, { tint: isSak ? "#ea94b2" : "#df9f24", texMode: 1 }); s.pop();
          s.push(); s.translate(0.32, 1.65, 0.14); Rigs.drawUnit(eng, m.foliage, 0.92, 0.58, 0.92, { tint: isSak ? "#f7b8ce" : "#f2be3d", texMode: 1 }); s.pop();
          s.push(); s.translate(-0.28, 1.72, -0.14); Rigs.drawUnit(eng, m.foliage, 0.84, 0.56, 0.84, { tint: isSak ? "#ffd2e2" : "#f8d464", texMode: 1 }); s.pop();
        } else if (sp === "palm") {
          s.push(); s.rotateZ(0.14);
          s.push(); s.translate(0, 0.55, 0); Rigs.drawUnit(eng, m.cyl, 0.22, 1.10, 0.22, { tint: "#7b5a3c", texMode: 1 }); s.pop();
          s.push(); s.translate(0.10, 1.40, 0); s.rotateZ(-0.18); Rigs.drawUnit(eng, m.cyl, 0.17, 0.92, 0.17, { tint: "#8c6846", texMode: 1 }); s.pop();
          s.translate(0.18, 1.85, 0);
          for (let f = 0; f < 5; f++) {
            s.push(); s.rotateY(f * 1.256); s.rotateZ(-0.92); s.translate(0, 0.52, 0);
            Rigs.drawUnit(eng, m.box, 0.26, 1.05, 0.06, { tint: f % 2 === 0 ? "#2c783c" : "#3a8f49", texMode: 1 });
            s.pop();
          }
          s.pop();
        } else if (sp === "volcanic_char") {
          Rigs.drawUnit(eng, m.cone, 0.40, 0.30, 0.40, { tint: "#241c1b", texMode: 1 });
          s.push(); s.translate(0, 0.68, 0); Rigs.drawUnit(eng, m.cyl, 0.20, 1.35, 0.20, { tint: "#2f2422", texMode: 1 }); s.pop();
          s.push(); s.translate(0.24, 1.18, 0.05); s.rotateZ(-0.72); Rigs.drawUnit(eng, m.cyl, 0.09, 0.68, 0.09, { tint: "#3b2824", emissive: "#b83c18", emissiveIntensity: 0.35 }); s.pop();
          s.push(); s.translate(-0.22, 1.32, -0.08); s.rotateZ(0.68); Rigs.drawUnit(eng, m.cyl, 0.08, 0.56, 0.08, { tint: "#2f2422" }); s.pop();
        } else if (sp === "zora_willow") {
          Rigs.drawUnit(eng, m.cyl, 0.24, 1.45, 0.24, { tint: "#5a6e7c", specPower: 38, texMode: 4 });
          s.push(); s.translate(0, 1.55, 0); Rigs.drawUnit(eng, m.foliage, 1.20, 1.10, 1.20, { tint: "#3d8b8c", texMode: 1 }); s.pop();
          s.push(); s.translate(0, 2.05, 0); Rigs.drawUnit(eng, m.foliage, 0.78, 0.74, 0.78, { tint: "#7ad9d4", texMode: 1 }); s.pop();
        } else {
          // Great Hyrule Oak / Broadleaf Pine
          Rigs.drawUnit(eng, m.cone, 0.44, 0.34, 0.44, { tint: "#442c1a", texMode: 1 });
          s.push(); s.translate(0, 0.62, 0); Rigs.drawUnit(eng, m.cyl, 0.25, 1.24, 0.25, { tint: "#5a3d27", texMode: 1 }); s.pop();
          s.push(); s.translate(0.18, 1.05, 0.08); s.rotateZ(-0.55); Rigs.drawUnit(eng, m.cyl, 0.12, 0.56, 0.12, { tint: "#5a3d27", texMode: 1 }); s.pop();
          s.push(); s.translate(0, 1.28, 0); Rigs.drawUnit(eng, m.foliage, 1.22, 0.78, 1.22, { tint: "#1a4e2b", texMode: 1 }); s.pop();
          s.push(); s.translate(0, 1.72, 0); Rigs.drawUnit(eng, m.foliage, 0.94, 0.72, 0.94, { tint: "#236337", texMode: 1 }); s.pop();
          s.push(); s.translate(0, 2.12, 0); Rigs.drawUnit(eng, m.foliage, 0.62, 0.64, 0.62, { tint: "#2e7844", texMode: 1 }); s.pop();
        }
        s.pop();
      }

      const showLushDetail = !window.ZeldaCloud || window.ZeldaCloud.settings.highDetail !== false;
      if (showLushDetail && this.detailProps && this.detailProps.length > 0) {
        for (const dp of this.detailProps) {
          const dist = Math.hypot(dp.x - ltx, dp.z - ltz);
          if (dist > 14.5) continue;
          s.push();
          s.translate(dp.x, dp.y, dp.z);
          s.rotateY(dp.rot);
          const wBend = Math.sin(t * 2.4 + dp.x * 0.7 + dp.z * 0.45) * 0.16;
          s.rotateZ(wBend);
          s.scale(dp.scale, dp.scale, dp.scale);
          eng.drawMesh(m.grassTuft, s.top(), { tint: dp.tint, specPower: 18, doubleSided: true });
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
            Rigs.drawUnit(eng, m.box, 2.2, 1.8, 2.0, { tint: "#5a422b", texMode: 1 });
            s.push(); s.translate(0, 1.35, 0); Rigs.drawUnit(eng, m.cone, 2.9, 1.35, 2.7, { tint: v.style === "stable" ? "#3c6858" : "#6b543b", texMode: 1 }); s.pop();
            if (v.style === "stable") {
              s.push(); s.translate(0, 2.15, 0.2); s.rotateX(0.35); Rigs.drawUnit(eng, m.cone, 0.62, 0.85, 0.85, { tint: "#9e7346" }); s.pop();
              s.push(); s.translate(0, 2.48, 0.55); Rigs.drawUnit(eng, m.box, 0.45, 0.25, 0.25, { tint: "#f4d57a", emissive: "#e8a832", emissiveIntensity: 0.35 }); s.pop();
            } else {
              s.push(); s.translate(0.6, 2.0, 0.5); s.rotateX(0.5); s.rotateZ(-0.2); Rigs.drawUnit(eng, m.cyl, 0.14, 0.9, 0.14, { tint: "#e4c36d", specPower: 64 }); s.pop();
            }
          } else if (v.style === "kakariko") {
            Rigs.drawUnit(eng, m.cyl, 2.2, 1.5, 2.2, { tint: "#7a5e42", texMode: 1 });
            s.push(); s.translate(0, 1.25, 0); Rigs.drawUnit(eng, m.cone, 3.1, 1.45, 3.1, { tint: "#b8a060", texMode: 1 }); s.pop();
            s.push(); s.translate(0, 2.1, 0); Rigs.drawUnit(eng, m.cone, 1.8, 0.85, 1.8, { tint: "#9a8248", texMode: 1 }); s.pop();
            s.push(); s.translate(0, 0.2, 1.25); Rigs.drawUnit(eng, m.box, 0.8, 1.1, 0.12, { tint: "#2c3442" }); s.pop();
            s.push(); s.translate(1.15, 0.8, 1.0); Rigs.drawUnit(eng, m.sphere, 0.24, 0.32, 0.24, { tint: "#ff6e42", emissive: "#ff4824", emissiveIntensity: 0.95 }); s.pop();
          } else if (v.style === "hateno") {
            Rigs.drawUnit(eng, m.box, 2.3, 1.7, 2.0, { tint: "#dfd7c4", texMode: 1 });
            s.push(); s.translate(0, 1.35, 0); Rigs.drawUnit(eng, m.cone, 2.9, 1.25, 2.7, { tint: "#325874", texMode: 1 }); s.pop();
            s.push(); s.translate(0.65, 1.55, -0.4); Rigs.drawUnit(eng, m.box, 0.36, 0.9, 0.36, { tint: "#7b4e42", texMode: 1 }); s.pop();
            s.push(); s.translate(0, 1.45, 1.25); s.rotateZ(t * 1.1);
            Rigs.drawUnit(eng, m.box, 2.2, 0.16, 0.06, { tint: "#e8dfc8", texMode: 1 });
            Rigs.drawUnit(eng, m.box, 0.16, 2.2, 0.06, { tint: "#e8dfc8", texMode: 1 });
            s.pop();
          } else if (v.style === "rito") {
            Rigs.drawUnit(eng, m.cyl, 1.9, 2.4, 1.9, { tint: "#6b482e", texMode: 1 });
            s.push(); s.translate(0, 1.95, 0); Rigs.drawUnit(eng, m.cone, 2.7, 2.2, 2.7, { tint: "#3b706c", texMode: 1 }); s.pop();
            s.push(); s.translate(0, 3.15, 0); Rigs.drawUnit(eng, m.cone, 0.65, 0.85, 0.65, { tint: "#e4c36d" }); s.pop();
            s.push(); s.translate(0, 0.9, 0.95); Rigs.drawUnit(eng, m.box, 1.4, 0.16, 0.75, { tint: "#7b5336", texMode: 1 }); s.pop();
          } else if (v.style === "goron") {
            Rigs.drawUnit(eng, m.boulder, 2.6, 2.1, 2.5, { tint: "#3c2a24", texMode: 1 });
            s.push(); s.translate(0, 1.45, -0.2); Rigs.drawUnit(eng, m.cyl, 0.52, 1.1, 0.52, { tint: "#5a4134", texMode: 1 }); s.pop();
            s.push(); s.translate(0, 0.45, 1.15); Rigs.drawUnit(eng, m.box, 0.9, 0.9, 0.3, { tint: "#1c1210", emissive: "#ff6420", emissiveIntensity: 0.85 }); s.pop();
          } else if (v.style === "zora") {
            Rigs.drawUnit(eng, m.cyl, 2.0, 1.9, 2.0, { tint: "#4a7c94", specPower: 72, texMode: 4 });
            s.push(); s.translate(0, 1.45, 0); Rigs.drawUnit(eng, m.sphere, 2.1, 1.5, 2.1, { tint: "#8ee6f2", emissive: "#2288a8", emissiveIntensity: 0.3, specPower: 92 }); s.pop();
            s.push(); s.translate(0, 2.4, 0); Rigs.drawUnit(eng, m.cone, 0.55, 1.4, 0.25, { tint: "#c5f6fc", specPower: 96, texMode: 4 }); s.pop();
          } else if (v.style === "gerudo") {
            Rigs.drawUnit(eng, m.box, 2.4, 2.0, 2.2, { tint: "#c7a36f", texMode: 1 });
            s.push(); s.translate(0, 1.15, 0); Rigs.drawUnit(eng, m.box, 2.6, 0.3, 2.4, { tint: "#9e2e4e", emissive: "#481020", emissiveIntensity: 0.25 }); s.pop();
            s.push(); s.translate(0, 1.75, 0); Rigs.drawUnit(eng, m.sphere, 1.25, 0.95, 1.25, { tint: "#d4af58", specPower: 64, texMode: 4 }); s.pop();
          } else if (v.style === "forest") {
            Rigs.drawUnit(eng, m.cyl, 2.4, 2.2, 2.4, { tint: "#4a321e", texMode: 1 });
            s.push(); s.translate(0, 1.85, 0); Rigs.drawUnit(eng, m.foliage, 3.2, 1.8, 3.2, { tint: "#236837", texMode: 1 }); s.pop();
            s.push(); s.translate(0, 0.45, 1.25); Rigs.drawUnit(eng, m.sphere, 0.34, 0.34, 0.2, { tint: "#f8e05a", emissive: "#80f28b", emissiveIntensity: 0.85 }); s.pop();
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
        if (Math.hypot(castX - ltx, castZ - ltz) < 75) {
          s.push();
          s.translate(castX, 1.8, castZ);
          // Central Citadel Keep & Gothic Vaulted Base
          Rigs.drawUnit(eng, m.cyl, 3.6, 4.4, 3.6, { tint: "#232836", texMode: 1 });
          s.push(); s.translate(0, 2.8, 0); Rigs.drawUnit(eng, m.cyl, 2.6, 2.6, 2.6, { tint: "#2b3042" }); s.pop();
          s.push(); s.translate(0, 5.2, 0); Rigs.drawUnit(eng, m.cone, 3.3, 4.6, 3.3, { tint: "#3c1d2e", emissive: "#550c1e", emissiveIntensity: 0.45 }); s.pop();
          [[2.4, 2.4], [-2.4, 2.4], [2.4, -2.4], [-2.4, -2.4]].forEach(([ox, oz]) => {
            s.push();
            s.translate(ox, 0.6, oz);
            Rigs.drawUnit(eng, m.cyl, 1.1, 4.2, 1.1, { tint: "#262c3c" });
            s.push(); s.translate(0, 3.0, 0); Rigs.drawUnit(eng, m.cone, 1.4, 2.6, 1.4, { tint: "#3b2236", emissive: "#781228", emissiveIntensity: 0.4 }); s.pop();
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
            Rigs.drawUnit(eng, m.cyl, 1.05, 8.2, 1.05, { tint: "#ff2e5c", emissive: "#ff1a45", emissiveIntensity: 0.9, alpha: 0.42 });
            s.pop();
          });
        }
      }

      // 3. Map Props
      for (const p of map.props) {
        const px = p.x / TILE_SIZE;
        const pz = p.y / TILE_SIZE;
        const dist = Math.hypot(px - ltx, pz - ltz);
        if (map.region === "hyrule" && dist > (p.type === "tower" || p.type === "sword_shard" || p.type === "shrine" || p.type === "geoglyph" || p.type === "god_trace" ? 64 : 38)) continue;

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
          Rigs.drawUnit(eng, m.box, 0.62, 0.92, 0.24, { tint: "#2c3d4f", texMode: 1 });
          s.push(); s.translate(0, 0.06, 0.13); Rigs.drawUnit(eng, m.box, 0.42, 0.56, 0.03, { tint: "#4ff2c4", emissive: "#4ff2c4", emissiveIntensity: 0.75 }); s.pop();
        } else if (p.type === "chest") {
          s.translate(0, 0.22, 0);
          Rigs.drawUnit(eng, m.box, 0.68, 0.44, 0.48, { tint: p.opened ? "#423424" : "#88582a", texMode: 1 });
          s.push(); s.translate(0, 0.0, 0.24); Rigs.drawUnit(eng, m.box, 0.14, 0.14, 0.05, { tint: "#e4c36d", specPower: 72, texMode: 4 }); s.pop();
          s.push(); s.translate(0, 0.22, -0.22); s.rotateX(p.opened ? -1.45 : 0); s.translate(0, 0.08, 0.22); Rigs.drawUnit(eng, m.box, 0.72, 0.18, 0.52, { tint: p.opened ? "#54422c" : "#e4c36d", specPower: 72, texMode: 4 }); s.pop();
        } else if (p.type === "shrine") {
          // Authentic Tears of the Kingdom Shrine of Light interlocking spiral arch!
          Rigs.drawUnit(eng, m.cyl, 0.95, 0.24, 0.95, { tint: "#2a3946", texMode: 1 });
          const scCol = p.used ? "#4ff2c4" : "#56f275";
          s.push();
          s.translate(0, 0.96, 0);
          s.scale(0.85, 0.85, 0.85);
          eng.drawMesh(m.shrineArch, s.top(), { tint: "#ffffff", emissive: scCol, emissiveIntensity: 0.26, specPower: 64, texMode: 4 });
          s.pop();
          s.push();
          s.translate(0, 0.88 + Math.sin(t * 3 + px) * 0.08, 0);
          s.rotateY(t * 1.4);
          Rigs.drawUnit(eng, m.diamond, 0.36, 0.64, 0.36, { tint: scCol, emissive: scCol, emissiveIntensity: 0.95 });
          s.pop();
          if (!p.used) {
            translucentQueue.push(() => {
              s.push();
              s.translate(px, gy + 3.2, pz);
              Rigs.drawUnit(eng, m.cyl, 0.14, 6.2, 0.14, { tint: "#56f275", emissive: "#56f275", emissiveIntensity: 0.95, alpha: 0.28 });
              s.pop();
            });
          }
        } else if (p.type === "tower") {
          // Authentic Multi-Tier Tears of the Kingdom Skyview Tower!
          const unlocked = game.unlockedTowers && game.unlockedTowers.has(p.towerId);
          const tc = unlocked ? "#4ff2c4" : "#ff9b42";
          s.push(); s.translate(0, 0.2, 0); Rigs.drawUnit(eng, m.cyl, 1.35, 0.4, 1.35, { tint: "#24303d", texMode: 1 }); s.pop();
          s.push(); s.translate(0, 1.65, 0); Rigs.drawUnit(eng, m.cyl, 0.72, 3.2, 0.72, { tint: "#2d3b4d", specPower: 64, texMode: 4 }); s.pop();
          for (let b = 0; b < 4; b++) {
            s.push();
            s.rotateY(b * (Math.PI * 0.5) + 0.4);
            s.translate(0.55, 1.1, 0);
            s.rotateZ(0.28);
            Rigs.drawUnit(eng, m.box, 0.14, 2.2, 0.20, { tint: "#3e4f63", texMode: 4 });
            s.pop();
          }
          s.push(); s.translate(0, 3.35, 0); s.rotateY(t * 0.9); Rigs.drawUnit(eng, m.torus, 1.05, 1.05, 1.05, { tint: tc, emissive: tc, emissiveIntensity: 0.95 }); s.pop();
          translucentQueue.push(() => {
            s.push();
            s.translate(px, gy + 4.4, pz);
            Rigs.drawUnit(eng, m.cyl, 0.15, 4.2, 0.15, { tint: tc, emissive: tc, emissiveIntensity: 1.0, alpha: 0.42 });
            s.pop();
          });
        } else if (p.type === "god_trace") {
          const tc = p.collected ? "#4ff2c4" : p.color || "#f4d57a";
          Rigs.drawUnit(eng, m.cyl, 1.35, 0.34, 1.35, { tint: "#2f3d48", texMode: 1 });
          s.push(); s.translate(0, 0.24, 0); Rigs.drawUnit(eng, m.cyl, 0.92, 0.24, 0.92, { tint: "#d4b054", specPower: 64, texMode: 4 }); s.pop();
          s.push(); s.translate(0, 1.1 + Math.sin(t * 2.8 + px) * 0.12, 0); s.rotateY(t * 1.4);
          Rigs.drawUnit(eng, m.diamond, 0.48, 0.82, 0.48, { tint: tc, emissive: tc, emissiveIntensity: 1.25, texMode: 4 });
          s.pop();
          s.push(); s.translate(0, 0.12, 0); s.rotateX(Math.PI * 0.5); s.rotateZ(t * 0.9);
          Rigs.drawUnit(eng, m.torus, 1.45, 1.45, 1.45, { tint: tc, emissive: tc, emissiveIntensity: 0.95 });
          s.pop();
          if (!p.collected) {
            translucentQueue.push(() => {
              s.push();
              s.translate(px, gy + 5.2, pz);
              Rigs.drawUnit(eng, m.cyl, 0.22, 10.2, 0.22, { tint: tc, emissive: tc, emissiveIntensity: 1.15, alpha: 0.34 });
              s.pop();
            });
          }
        } else if (p.type === "geoglyph") {
          const glowCol = p.collected ? "#4ff2c4" : "#f4d57a";
          s.push(); s.translate(0, 0.06, 0); s.rotateX(Math.PI * 0.5); Rigs.drawUnit(eng, m.torus, 1.6, 1.6, 1.6, { tint: glowCol, emissive: glowCol, emissiveIntensity: 0.95 }); s.pop();
          s.push(); s.translate(0, 0.06, 0); s.rotateX(Math.PI * 0.5); Rigs.drawUnit(eng, m.torus, 1.0, 1.0, 1.0, { tint: glowCol, emissive: glowCol, emissiveIntensity: 0.95 }); s.pop();
          if (!p.collected) {
            s.push(); s.translate(0, 0.95 + Math.sin(t * 3 + px) * 0.1, 0); s.rotateY(t * 1.6); Rigs.drawUnit(eng, m.diamond, 0.36, 0.55, 0.36, { tint: "#fff3ad", emissive: "#f4d57a", emissiveIntensity: 1.15 }); s.pop();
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
          translucentQueue.push(() => {
            s.push(); s.translate(px, gy + 2.6, pz); Rigs.drawUnit(eng, m.cyl, 0.18, 4.8, 0.18, { tint: "#4ff2c4", emissive: "#4ff2c4", emissiveIntensity: 0.9, alpha: 0.35 }); s.pop();
          });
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
          s.push(); s.translate(0, 0.2, 0); Rigs.drawUnit(eng, m.cyl, 2.2, 0.4, 2.2, { tint: "#28333f", texMode: 1 }); s.pop();
          s.push(); s.translate(-1.1, 1.8, 0); Rigs.drawUnit(eng, m.box, 0.55, 3.2, 0.55, { tint: "#3a4958", texMode: 1 }); s.pop();
          s.push(); s.translate(1.1, 1.8, 0); Rigs.drawUnit(eng, m.box, 0.55, 3.2, 0.55, { tint: "#3a4958", texMode: 1 }); s.pop();
          s.push(); s.translate(0, 3.45, 0); Rigs.drawUnit(eng, m.box, 2.9, 0.55, 0.72, { tint: "#48596a", emissive: dc, emissiveIntensity: 0.35, texMode: 4 }); s.pop();
          translucentQueue.push(() => {
            s.push(); s.translate(px, gy + 1.8, pz); s.rotateY(t * 1.1);
            Rigs.drawUnit(eng, m.cyl, 0.95, 3.0, 0.95, { tint: dc, emissive: dc, emissiveIntensity: 1.05, alpha: 0.48 });
            s.pop();
          });
        } else if (p.type === "dungeon_switch") {
          const sc = p.activated ? "#4ff2c4" : "#ff9b38";
          Rigs.drawUnit(eng, m.cyl, 0.56, 0.42, 0.56, { tint: "#2a3846", texMode: 4 });
          s.push(); s.translate(0, 0.85 + Math.sin(t * 3 + px) * 0.08, 0); s.rotateY(t * (p.activated ? 2.5 : 0.8));
          Rigs.drawUnit(eng, m.diamond, 0.44, 0.68, 0.44, { tint: sc, emissive: sc, emissiveIntensity: 1.2, texMode: 4 });
          s.pop();
        } else if (p.type === "blessing_altar") {
          Rigs.drawUnit(eng, m.cyl, 1.4, 0.32, 1.4, { tint: "#243440", texMode: 1 });
          s.push(); s.translate(0, 1.25, 0); eng.drawMesh(m.shrineArch, s.top(), { tint: "#ffffff", emissive: "#56f275", emissiveIntensity: 0.55, specPower: 72, texMode: 4 }); s.pop();
          s.push(); s.translate(0, 1.2 + Math.sin(t * 2.5) * 0.1, 0); s.rotateY(t * 1.5);
          Rigs.drawUnit(eng, m.diamond, 0.48, 0.88, 0.48, { tint: "#8effa8", emissive: "#56f275", emissiveIntensity: 1.3 });
          s.pop();
        } else if (p.type === "dungeon_exit_portal") {
          s.translate(0, 0.12, 0); s.rotateY(-t * 1.6);
          Rigs.drawUnit(eng, m.torus, 1.25, 1.25, 1.25, { tint: "#4ff2c4", emissive: "#4ff2c4", emissiveIntensity: 1.0 });
          translucentQueue.push(() => {
            s.push(); s.translate(px, gy + 1.8, pz);
            Rigs.drawUnit(eng, m.cyl, 0.65, 3.2, 0.65, { tint: "#4ff2c4", emissive: "#4ff2c4", emissiveIntensity: 0.9, alpha: 0.32 });
            s.pop();
          });
        }
        s.pop();
      }

      if (map.region === "sky_islands") {
        translucentQueue.push(() => {
          for (let i = 0; i < 9; i++) {
            const cx = ((i * 7.3 + t * 0.45) % 52) - 4;
            const cz = 5 + ((i * 11.7) % 30);
            const cy = -2.2 - (i % 3) * 0.85;
            s.push(); s.translate(cx, cy, cz);
            Rigs.drawUnit(eng, m.sphereLow, 5.2, 1.35, 3.4, { tint: "#eef9ff", emissive: "#b8e4f9", emissiveIntensity: 0.25, alpha: 0.72, specPower: 0 });
            s.push(); s.translate(2.1, 0.25, 0.5); Rigs.drawUnit(eng, m.sphereLow, 3.6, 1.1, 2.5, { tint: "#ffffff", emissive: "#d2f0ff", emissiveIntensity: 0.2, alpha: 0.68, specPower: 0 }); s.pop();
            s.pop();
          }
        });
      }
    }

    drawShadowDisc(wx, wz, groundY, rad, alpha = 0.38) {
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
        const pc = p.kind === "rupee" ? "#42e88b" : p.kind === "heart_container" ? "#f4d57a" : "#ff527a";
        Rigs.drawUnit(eng, m.diamond, 0.34, 0.44, 0.24, { tint: pc, emissive: pc, emissiveIntensity: 0.75 });
        s.pop();
      }

      for (const p of game.projectiles) {
        const wx = p.x / TILE_SIZE, wz = p.y / TILE_SIZE;
        const gy = getWalkableSurfaceY(game.map, p.x, p.y) + 0.75;
        s.push(); s.translate(wx, gy, wz);
        if (p.kind === "sword_beam") {
          s.rotateY(Math.PI * 0.5 - Math.atan2(p.vy, p.vx));
          Rigs.drawUnit(eng, m.box, 0.85, 0.14, 0.35, { tint: "#ffffff", emissive: "#4ff2c4", emissiveIntensity: 1.2 });
        } else {
          const pc = p.reflected ? "#4ff2c4" : p.kind === "fireball" ? "#ff7b24" : "#ff2e5c";
          Rigs.drawUnit(eng, m.sphereLow, 0.48, 0.48, 0.48, { tint: "#ffffff", emissive: pc, emissiveIntensity: 1.25 });
        }
        s.pop();
      }

      // Unified Depth-Safe Translucent Pass (Water -> Lava -> Beams/Clouds -> FX!)
      gl.depthMask(false);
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
        Rigs.drawUnit(eng, m.sphereLow, sc, sc, sc, { tint: am.gloom ? "#ff5b82" : "#78ffe4", emissive: am.gloom ? "#ff2e5c" : "#4ff2c4", emissiveIntensity: 0.85, alpha: 0.55 });
        s.pop();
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
      gl.uniform1i(eng.skyLoc.uRegion, scene === "landing_weak" || scene === "ghostly_hand" ? 0 : 1);
      gl.uniform3f(eng.skyLoc.uSunDir, 0.3, 0.8, -0.4);
      gl.uniform3f(eng.skyLoc.uFogColor, 0.14, 0.2, 0.34);
      gl.uniform1f(eng.skyLoc.uGloomMix, scene === "sky_freefall" || scene === "toss_wings" ? 0.52 : 0.25);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

      gl.enable(gl.DEPTH_TEST);
      gl.disableVertexAttribArray(eng.skyLoc.aQuad);
      gl.useProgram(eng.litProg);
      gl.enableVertexAttribArray(eng.litLoc.aPos);
      gl.enableVertexAttribArray(eng.litLoc.aNorm);
      gl.enableVertexAttribArray(eng.litLoc.aColor);

      gl.uniformMatrix4fv(eng.litLoc.uViewProj, false, this.viewProjMat);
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

      if (scene === "sky_freefall" || scene === "toss_wings" || scene === "wings_glide") {
        s.reset(); s.translate(0, -6.5, -1.5); s.rotateX(Math.PI * 0.5); s.rotateZ(gt * 1.4);
        Rigs.drawUnit(eng, m.torus, 9.5, 9.5, 2.2, { tint: "#ff2e5c", emissive: "#b80d30", emissiveIntensity: 1.0 });

        const linkY = scene === "wings_glide" ? 1.15 : 0.65 + Math.sin(gt * 3) * 0.15;
        const flail = Math.sin(gt * 7.5);
        s.reset();
        s.translate(-0.7, linkY, 0);
        s.rotateX(scene === "wings_glide" ? 0.68 : 2.15 + Math.sin(gt * 2.5) * 0.12);
        Rigs.drawUnit(eng, m.capsule, 0.44, 0.56, 0.3, { tint: "#238be0" });
        Rigs.drawArticulatedLeg(eng, { hx: 0.11, hy: -0.22, hz: 0, hipPitch: scene === "wings_glide" ? -0.28 : flail * 0.45, kneePitch: 0.48, thighLen: 0.24, shinLen: 0.22, rad: 0.13, thighOpts: { tint: "#d6cab2" }, bootOpts: { tint: "#4a3222" } });
        Rigs.drawArticulatedLeg(eng, { hx: -0.11, hy: -0.22, hz: 0, hipPitch: scene === "wings_glide" ? -0.18 : -flail * 0.45, kneePitch: 0.42, thighLen: 0.24, shinLen: 0.22, rad: 0.13, thighOpts: { tint: "#d6cab2" }, bootOpts: { tint: "#4a3222" } });
        Rigs.drawArticulatedArm(eng, { sx: 0.24, sy: 0.2, sz: 0, shX: scene === "wings_glide" ? -0.4 : -1.2 + flail * 0.4, shZ: -0.45, elbow: 0.65, upLen: 0.19, foreLen: 0.18, rad: 0.11, upOpts: { tint: "#238be0" } });
        Rigs.drawArticulatedArm(eng, { sx: -0.24, sy: 0.2, sz: 0, shX: scene === "wings_glide" ? -0.4 : -1.2 - flail * 0.4, shZ: 0.45, elbow: 0.65, upLen: 0.19, foreLen: 0.18, rad: 0.11, upOpts: { tint: "#238be0" } });
        Rigs.drawChain2Seg(eng, 0, 0.22, -0.14, 0.65 + Math.sin(gt * 9) * 0.2, 0, Math.cos(gt * 9) * 0.3, 0.32, 0.25, 0.25, 0.045, { tint: "#14537c" });
        s.push(); s.translate(0, 0.46, 0); Rigs.drawUnit(eng, m.sphere, 0.34, 0.34, 0.34, { tint: "#f6cfb2" });
        s.push(); s.translate(0, 0.06, -0.02); Rigs.drawUnit(eng, m.sphere, 0.36, 0.32, 0.36, { tint: "#e9be56" }); s.pop(); s.pop();

        if (scene === "toss_wings" || scene === "wings_glide") {
          const prog = scene === "wings_glide" ? 1 : Math.min(1, t / 1.4);
          const wx = 0.85 * (1 - prog) - 0.7 * prog;
          const wy = (-0.45) * (1 - prog) + (linkY + 0.08) * prog;
          const flap = Math.sin(gt * 8.5) * 0.32;
          const flapLag = Math.sin(gt * 8.5 - 0.7) * 0.34;
          s.reset(); s.translate(wx, wy, 0.05);
          if (scene === "wings_glide") s.rotateX(0.68);
          Rigs.drawMultiJointWing(eng, 1, 0.95, flap, flapLag, 0, 1.05, { tint: "#e8fff8", emissive: "#4ff2c4", emissiveIntensity: 0.95 });
          Rigs.drawMultiJointWing(eng, -1, 0.95, flap, flapLag, 0, 1.05, { tint: "#e8fff8", emissive: "#4ff2c4", emissiveIntensity: 0.95 });
        }

        const zy = scene === "wings_glide" ? -1.8 - Math.min(4.2, t * 1.4) : -0.45 + Math.cos(gt * 2.8) * 0.15;
        s.reset(); s.translate(0.95, zy, -0.4); s.rotateX(1.9);
        Rigs.drawUnit(eng, m.capsule, 0.4, 0.62, 0.32, { tint: "#f4ecd4", emissive: "#f4d57a", emissiveIntensity: 0.45 });
        Rigs.drawArticulatedArm(eng, { sx: 0.22, sy: 0.22, sz: 0, shX: -1.6 + Math.sin(gt * 4) * 0.25, shZ: -0.3, elbow: 0.4, upLen: 0.18, foreLen: 0.18, rad: 0.1, upOpts: { tint: "#f4ecd4" } });
        Rigs.drawArticulatedArm(eng, { sx: -0.22, sy: 0.22, sz: 0, shX: -1.6 - Math.sin(gt * 4) * 0.25, shZ: 0.3, elbow: 0.4, upLen: 0.18, foreLen: 0.18, rad: 0.1, upOpts: { tint: "#f4ecd4" } });
        Rigs.drawChain2Seg(eng, 0, 0.24, -0.14, 0.5 + Math.sin(gt * 8) * 0.2, 0, Math.cos(gt * 8) * 0.25, 0.36, 0.32, 0.32, 0.05, { tint: "#f4ecd4", emissive: "#f4d57a", emissiveIntensity: 0.35 });
        s.push(); s.translate(0, 0.48, 0); Rigs.drawUnit(eng, m.sphere, 0.32, 0.32, 0.32, { tint: "#f2cd6d" }); s.pop();
      } else if (scene === "victory_finale") {
        // Heroic Golden Light Finale as Link & Princess Zelda reunite above Hyrule!
        s.reset(); s.translate(0, -1.0, 0); Rigs.drawUnit(eng, m.cyl, 6.5, 0.3, 6.5, { tint: "#7a6d48", texMode: 1 });
        s.reset(); s.translate(-0.7, -0.3, 0.2); Rigs.drawUnit(eng, m.capsule, 0.44, 0.6, 0.3, { tint: "#238be0" });
        s.push(); s.translate(0, 0.45, 0); Rigs.drawUnit(eng, m.sphere, 0.32, 0.32, 0.32, { tint: "#e9be56" }); s.pop();
        s.reset(); s.translate(0.7, -0.3 + Math.sin(gt * 2.5) * 0.05, 0.2); Rigs.drawUnit(eng, m.capsule, 0.40, 0.65, 0.32, { tint: "#f4ecd4", emissive: "#f4d57a", emissiveIntensity: 0.55 });
        s.push(); s.translate(0, 0.46, 0); Rigs.drawUnit(eng, m.sphere, 0.32, 0.32, 0.32, { tint: "#f2cd6d" }); s.pop();
        s.reset(); s.translate(0, 1.35, -0.4); s.rotateY(gt * 0.9); Rigs.drawUnit(eng, m.prism, 0.72, 0.72, 0.2, { tint: "#f7de79", emissive: "#f4d57a", emissiveIntensity: 1.15 });
      } else {
        s.reset(); s.translate(0, -1.2, 0); Rigs.drawUnit(eng, m.cyl, 6.0, 0.4, 6.0, { tint: "#23303d" });
        s.reset(); s.translate(0, -0.78, 0.2); s.rotateZ(Math.PI * 0.42);
        Rigs.drawUnit(eng, m.capsule, 0.42, 0.56, 0.30, { tint: "#1e6e9e" });
        Rigs.drawArticulatedLeg(eng, { hx: 0.1, hy: -0.24, hz: 0, hipPitch: -0.22, kneePitch: 0.65, thighLen: 0.22, shinLen: 0.20, rad: 0.12, thighOpts: { tint: "#c5b69a" } });
        Rigs.drawArticulatedLeg(eng, { hx: -0.1, hy: -0.24, hz: 0, hipPitch: 0.15, kneePitch: 0.35, thighLen: 0.22, shinLen: 0.20, rad: 0.12, thighOpts: { tint: "#c5b69a" } });
        Rigs.drawArticulatedArm(eng, { sx: 0.22, sy: 0.18, sz: 0, shX: -0.45, elbow: 0.9, upLen: 0.18, foreLen: 0.17, rad: 0.10, upOpts: { tint: "#1e6e9e" } });
        s.push(); s.translate(0, 0.42, 0); Rigs.drawUnit(eng, m.sphere, 0.30, 0.30, 0.30, { tint: "#e9be56" }); s.pop();

        if (scene === "ghostly_hand") {
          const reach = Math.min(1, t / 1.5);
          const gripCurl = Math.max(0, Math.min(1, (t - 0.8) / 1.2)) * 0.65;
          s.reset(); s.translate(0, 2.2 - reach * 2.5, 0.2);
          Rigs.drawUnit(eng, m.cyl, 0.68, 2.6, 0.68, { tint: "#a8fff0", emissive: "#4ff2c4", emissiveIntensity: 1.05, alpha: 0.88 });
          s.push(); s.translate(0, -1.4, 0);
          Rigs.drawUnit(eng, m.sphere, 0.85, 0.65, 0.65, { tint: "#b8fff2", emissive: "#4ff2c4", emissiveIntensity: 1.15, alpha: 0.9 });
          for (let f = -2; f <= 2; f++) {
            s.push(); s.translate(f * 0.16, -0.34, 0); s.rotateZ(f * -0.09); s.rotateX(-gripCurl * 0.55);
            Rigs.drawLimb(eng, m.capsule, 0, 0, 0, 0.11, 0.32, 0.11, { tint: "#d8fff8", emissive: "#4ff2c4", emissiveIntensity: 1.2 });
            s.translate(0, -0.32, 0); s.rotateX(-gripCurl * 0.85);
            Rigs.drawLimb(eng, m.capsule, 0, 0, 0, 0.095, 0.28, 0.095, { tint: "#eaffff", emissive: "#4ff2c4", emissiveIntensity: 1.3 });
            s.pop();
          }
          s.pop();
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
      gl.uniform3f(eng.skyLoc.uSunDir, 0.55, 0.78, -0.3);
      gl.uniform3f(eng.skyLoc.uFogColor, 0.58, 0.78, 0.92);
      gl.uniform1f(eng.skyLoc.uGloomMix, gloomMix);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

      // 2. Opaque 3D Scene Pass
      gl.enable(gl.DEPTH_TEST);
      gl.depthMask(true);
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

      const link = game.link;
      const isFP = game.camera.mode === "first";
      if (link && !isFP) {
        const lgy = getWalkableSurfaceY(game.map, link.x, link.y);
        const flyScale = Math.max(0.42, 1 - (link.flyZ || 0) * 0.025);
        this.drawShadowDisc(link.x / TILE_SIZE, link.y / TILE_SIZE, lgy, 0.46 * flyScale, 0.42 * flyScale);
      }
      for (const sage of game.sages) {
        this.drawShadowDisc(sage.x / TILE_SIZE, sage.y / TILE_SIZE, getWalkableSurfaceY(game.map, sage.x, sage.y), 0.44);
      }
      if (game.map.npcs) {
        for (const npc of game.map.npcs) {
          if (Math.hypot(npc.x / TILE_SIZE - this.smoothCamX, npc.y / TILE_SIZE - this.smoothCamZ) < 34) {
            this.drawShadowDisc(npc.x / TILE_SIZE, npc.y / TILE_SIZE, getWalkableSurfaceY(game.map, npc.x, npc.y), 0.42);
          }
        }
      }
      for (const en of game.enemies) {
        if (en.hp > 0 && Math.hypot(en.x / TILE_SIZE - this.smoothCamX, en.y / TILE_SIZE - this.smoothCamZ) < 36) {
          const sr = en.kind === "shard_boss" || en.kind === "lynel" ? 1.05 : en.kind === "gloom_spawn" ? 0.95 : en.kind === "moblin" ? 0.62 : 0.44;
          this.drawShadowDisc(en.x / TILE_SIZE, en.y / TILE_SIZE, getWalkableSurfaceY(game.map, en.x, en.y), sr);
        }
      }
      if (game.ganondorf && game.ganondorf.visible) {
        this.drawShadowDisc(game.ganondorf.x / TILE_SIZE, game.ganondorf.y / TILE_SIZE, getWalkableSurfaceY(game.map, game.ganondorf.x, game.ganondorf.y), 0.78);
      }

      if (link && !isFP) {
        Rigs.drawLink3D(eng, game, dt, getWalkableSurfaceY(game.map, link.x, link.y));
      }
      for (const sage of game.sages) {
        Rigs.drawSageOrNpc3D(eng, sage, dt, game.time, getWalkableSurfaceY(game.map, sage.x, sage.y), false);
      }
      if (game.map.npcs) {
        for (const npc of game.map.npcs) {
          if (Math.hypot(npc.x / TILE_SIZE - this.smoothCamX, npc.y / TILE_SIZE - this.smoothCamZ) < 34) {
            Rigs.drawSageOrNpc3D(eng, npc, dt, game.time, getWalkableSurfaceY(game.map, npc.x, npc.y), true);
          }
        }
      }
      for (const sum of game.summons) {
        Rigs.drawSummon3D(eng, sum, dt, game.time, getWalkableSurfaceY(game.map, sum.x, sum.y));
      }
      for (const enemy of game.enemies) {
        if (enemy.hp > 0 && Math.hypot(enemy.x / TILE_SIZE - this.smoothCamX, enemy.y / TILE_SIZE - this.smoothCamZ) < 36) {
          Rigs.drawEnemy3D(eng, enemy, dt, game.time, getWalkableSurfaceY(game.map, enemy.x, enemy.y));
        }
      }
      if (game.ganondorf && game.ganondorf.visible) {
        Rigs.drawGanondorf3D(eng, game.ganondorf, dt, game.time, getWalkableSurfaceY(game.map, game.ganondorf.x, game.ganondorf.y));
      }
      if (window.ZeldaMultiplayer && Rigs.drawRemotePlayer3D) {
        for (const rp of window.ZeldaMultiplayer.getVisiblePeers(game.map.region)) {
          const rpy = getWalkableSurfaceY(game.map, rp.x, rp.y);
          this.drawShadowDisc(rp.x / TILE_SIZE, rp.y / TILE_SIZE, rpy, 0.44, 0.36);
          Rigs.drawRemotePlayer3D(eng, rp, dt, game.time, rpy);
        }
      }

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

      // First-Person Center Crosshair Reticle & Pointer-Lock Status Hint
      if (isFP && game.started && !game.dialogueActive && !game.paused) {
        const cx = width * 0.5, cy = height * 0.5;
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
