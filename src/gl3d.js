(function () {
  "use strict";

  // =========================================================================
  // Math Utilities: Float32Array 4x4 Matrices & Matrix Stack (Zero GC Thrash)
  // =========================================================================
  const Mat4 = {
    create() {
      const m = new Float32Array(16);
      m[0] = m[5] = m[10] = m[15] = 1;
      return m;
    },
    identity(out) {
      out.fill(0);
      out[0] = out[5] = out[10] = out[15] = 1;
      return out;
    },
    copy(out, a) {
      out.set(a);
      return out;
    },
    multiply(out, a, b) {
      const a00 = a[0], a01 = a[1], a02 = a[2], a03 = a[3];
      const a10 = a[4], a11 = a[5], a12 = a[6], a13 = a[7];
      const a20 = a[8], a21 = a[9], a22 = a[10], a23 = a[11];
      const a30 = a[12], a31 = a[13], a32 = a[14], a33 = a[15];

      for (let c = 0; c < 4; c++) {
        const b0 = b[c * 4], b1 = b[c * 4 + 1], b2 = b[c * 4 + 2], b3 = b[c * 4 + 3];
        out[c * 4] = a00 * b0 + a10 * b1 + a20 * b2 + a30 * b3;
        out[c * 4 + 1] = a01 * b0 + a11 * b1 + a21 * b2 + a31 * b3;
        out[c * 4 + 2] = a02 * b0 + a12 * b1 + a22 * b2 + a32 * b3;
        out[c * 4 + 3] = a03 * b0 + a13 * b1 + a23 * b2 + a33 * b3;
      }
      return out;
    },
    perspective(out, fovyRad, aspect, near, far) {
      const f = 1.0 / Math.tan(fovyRad * 0.5);
      out.fill(0);
      out[0] = f / Math.max(0.0001, aspect);
      out[5] = f;
      out[10] = (far + near) / (near - far);
      out[11] = -1;
      out[14] = (2 * far * near) / (near - far);
      return out;
    },
    ortho(out, left, right, bottom, top, near, far) {
      const lr = 1 / (left - right);
      const bt = 1 / (bottom - top);
      const nf = 1 / (near - far);
      out.fill(0);
      out[0] = -2 * lr;
      out[5] = -2 * bt;
      out[10] = 2 * nf;
      out[12] = (left + right) * lr;
      out[13] = (top + bottom) * bt;
      out[14] = (far + near) * nf;
      out[15] = 1;
      return out;
    },
    lookAt(out, eyeX, eyeY, eyeZ, cx, cy, cz, upX = 0, upY = 1, upZ = 0) {
      let zx = eyeX - cx, zy = eyeY - cy, zz = eyeZ - cz;
      let len = Math.hypot(zx, zy, zz) || 1;
      zx /= len; zy /= len; zz /= len;

      let xx = upY * zz - upZ * zy;
      let xy = upZ * zx - upX * zz;
      let xz = upX * zy - upY * zx;
      len = Math.hypot(xx, xy, xz);
      if (len < 1e-5) {
        xx = 1; xy = 0; xz = 0;
      } else {
        xx /= len; xy /= len; xz /= len;
      }

      const yx = zy * xz - zz * xy;
      const yy = zz * xx - zx * xz;
      const yz = zx * xy - zy * xx;

      out[0] = xx; out[1] = yx; out[2] = zx; out[3] = 0;
      out[4] = xy; out[5] = yy; out[6] = zy; out[7] = 0;
      out[8] = xz; out[9] = yz; out[10] = zz; out[11] = 0;
      out[12] = -(xx * eyeX + xy * eyeY + xz * eyeZ);
      out[13] = -(yx * eyeX + yy * eyeY + yz * eyeZ);
      out[14] = -(zx * eyeX + zy * eyeY + zz * eyeZ);
      out[15] = 1;
      return out;
    },
    translate(out, a, x, y, z) {
      if (out !== a) out.set(a);
      out[12] = a[0] * x + a[4] * y + a[8] * z + a[12];
      out[13] = a[1] * x + a[5] * y + a[9] * z + a[13];
      out[14] = a[2] * x + a[6] * y + a[10] * z + a[14];
      out[15] = a[3] * x + a[7] * y + a[11] * z + a[15];
      return out;
    },
    scale(out, a, x, y, z) {
      out[0] = a[0] * x; out[1] = a[1] * x; out[2] = a[2] * x; out[3] = a[3] * x;
      out[4] = a[4] * y; out[5] = a[5] * y; out[6] = a[6] * y; out[7] = a[7] * y;
      out[8] = a[8] * z; out[9] = a[9] * z; out[10] = a[10] * z; out[11] = a[11] * z;
      out[12] = a[12]; out[13] = a[13]; out[14] = a[14]; out[15] = a[15];
      return out;
    },
    rotateX(out, a, rad) {
      const s = Math.sin(rad), c = Math.cos(rad);
      const a10 = a[4], a11 = a[5], a12 = a[6], a13 = a[7];
      const a20 = a[8], a21 = a[9], a22 = a[10], a23 = a[11];
      if (out !== a) out.set(a);
      out[4] = a10 * c + a20 * s;
      out[5] = a11 * c + a21 * s;
      out[6] = a12 * c + a22 * s;
      out[7] = a13 * c + a23 * s;
      out[8] = a20 * c - a10 * s;
      out[9] = a21 * c - a11 * s;
      out[10] = a22 * c - a12 * s;
      out[11] = a23 * c - a13 * s;
      return out;
    },
    rotateY(out, a, rad) {
      const s = Math.sin(rad), c = Math.cos(rad);
      const a00 = a[0], a01 = a[1], a02 = a[2], a03 = a[3];
      const a20 = a[8], a21 = a[9], a22 = a[10], a23 = a[11];
      if (out !== a) out.set(a);
      out[0] = a00 * c - a20 * s;
      out[1] = a01 * c - a21 * s;
      out[2] = a02 * c - a22 * s;
      out[3] = a03 * c - a23 * s;
      out[8] = a00 * s + a20 * c;
      out[9] = a01 * s + a21 * c;
      out[10] = a02 * s + a22 * c;
      out[11] = a03 * s + a23 * c;
      return out;
    },
    rotateZ(out, a, rad) {
      const s = Math.sin(rad), c = Math.cos(rad);
      const a00 = a[0], a01 = a[1], a02 = a[2], a03 = a[3];
      const a10 = a[4], a11 = a[5], a12 = a[6], a13 = a[7];
      if (out !== a) out.set(a);
      out[0] = a00 * c + a10 * s;
      out[1] = a01 * c + a11 * s;
      out[2] = a02 * c + a12 * s;
      out[3] = a03 * c + a13 * s;
      out[4] = a10 * c - a00 * s;
      out[5] = a11 * c - a01 * s;
      out[6] = a12 * c - a02 * s;
      out[7] = a13 * c - a03 * s;
      return out;
    },
    invert(out, a) {
      const a00 = a[0], a01 = a[1], a02 = a[2], a03 = a[3];
      const a10 = a[4], a11 = a[5], a12 = a[6], a13 = a[7];
      const a20 = a[8], a21 = a[9], a22 = a[10], a23 = a[11];
      const a30 = a[12], a31 = a[13], a32 = a[14], a33 = a[15];

      const b00 = a00 * a11 - a01 * a10;
      const b01 = a00 * a12 - a02 * a10;
      const b02 = a00 * a13 - a03 * a10;
      const b03 = a01 * a12 - a02 * a11;
      const b04 = a01 * a13 - a03 * a11;
      const b05 = a02 * a13 - a03 * a12;
      const b06 = a20 * a31 - a21 * a30;
      const b07 = a20 * a32 - a22 * a30;
      const b08 = a20 * a33 - a23 * a30;
      const b09 = a21 * a32 - a22 * a31;
      const b10 = a21 * a33 - a23 * a31;
      const b11 = a22 * a33 - a23 * a32;

      let det = b00 * b11 - b01 * b10 + b02 * b09 + b03 * b08 - b04 * b07 + b05 * b06;
      if (!det) return null;
      det = 1.0 / det;

      out[0] = (a11 * b11 - a12 * b10 + a13 * b09) * det;
      out[1] = (a02 * b10 - a01 * b11 - a03 * b09) * det;
      out[2] = (a31 * b05 - a32 * b04 + a33 * b03) * det;
      out[3] = (a22 * b04 - a21 * b05 - a23 * b03) * det;
      out[4] = (a12 * b08 - a10 * b11 - a13 * b07) * det;
      out[5] = (a00 * b11 - a02 * b08 + a03 * b07) * det;
      out[6] = (a32 * b02 - a30 * b05 - a33 * b01) * det;
      out[7] = (a20 * b05 - a22 * b02 + a23 * b01) * det;
      out[8] = (a10 * b10 - a11 * b08 + a13 * b06) * det;
      out[9] = (a01 * b08 - a00 * b10 - a03 * b06) * det;
      out[10] = (a30 * b04 - a31 * b02 + a33 * b00) * det;
      out[11] = (a21 * b02 - a20 * b04 - a23 * b00) * det;
      out[12] = (a11 * b07 - a10 * b09 - a12 * b06) * det;
      out[13] = (a00 * b09 - a01 * b07 + a02 * b06) * det;
      out[14] = (a31 * b01 - a30 * b03 - a32 * b00) * det;
      out[15] = (a20 * b03 - a21 * b01 + a22 * b00) * det;
      return out;
    },
    normalMat3(out9, m) {
      const a00 = m[0], a01 = m[1], a02 = m[2];
      const a10 = m[4], a11 = m[5], a12 = m[6];
      const a20 = m[8], a21 = m[9], a22 = m[10];
      const b01 = a22 * a11 - a12 * a21;
      const b11 = -a22 * a10 + a12 * a20;
      const b21 = a21 * a10 - a11 * a20;
      let det = a00 * b01 + a01 * b11 + a02 * b21;
      if (!det) det = 1;
      const inv = 1.0 / det;
      out9[0] = b01 * inv;
      out9[1] = b11 * inv;
      out9[2] = b21 * inv;
      out9[3] = (-a22 * a01 + a02 * a21) * inv;
      out9[4] = (a22 * a00 - a02 * a20) * inv;
      out9[5] = (-a21 * a00 + a01 * a20) * inv;
      out9[6] = (a12 * a01 - a02 * a11) * inv;
      out9[7] = (-a12 * a00 + a02 * a10) * inv;
      out9[8] = (a11 * a00 - a01 * a10) * inv;
      return out9;
    },
    transformVec4(x, y, z, w, m) {
      return [
        m[0] * x + m[4] * y + m[8] * z + m[12] * w,
        m[1] * x + m[5] * y + m[9] * z + m[13] * w,
        m[2] * x + m[6] * y + m[10] * z + m[14] * w,
        m[3] * x + m[7] * y + m[11] * z + m[15] * w
      ];
    }
  };

  class MatrixStack {
    constructor(maxDepth = 28) {
      this.stack = Array.from({ length: maxDepth }, () => Mat4.create());
      this.depth = 0;
    }
    reset() {
      this.depth = 0;
      Mat4.identity(this.stack[0]);
      return this.stack[0];
    }
    top() {
      return this.stack[this.depth];
    }
    push() {
      if (this.depth + 1 < this.stack.length) {
        this.stack[this.depth + 1].set(this.stack[this.depth]);
        this.depth++;
      }
      return this.stack[this.depth];
    }
    pop() {
      if (this.depth > 0) this.depth--;
      return this.stack[this.depth];
    }
    translate(x, y, z) {
      Mat4.translate(this.stack[this.depth], this.stack[this.depth], x, y, z);
    }
    rotateX(rad) {
      Mat4.rotateX(this.stack[this.depth], this.stack[this.depth], rad);
    }
    rotateY(rad) {
      Mat4.rotateY(this.stack[this.depth], this.stack[this.depth], rad);
    }
    rotateZ(rad) {
      Mat4.rotateZ(this.stack[this.depth], this.stack[this.depth], rad);
    }
    scale(x, y, z) {
      Mat4.scale(this.stack[this.depth], this.stack[this.depth], x, y, z);
    }
  }

  function hexToRgb(hex) {
    if (Array.isArray(hex)) return hex;
    let h = String(hex || "#ffffff").replace("#", "");
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    const n = parseInt(h, 16) || 0xffffff;
    return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
  }

  // =========================================================================
  // Rich Multi-Color Vertex Mesh Builder (TotK Sculpted Weapons, Shrines, Shields)
  // =========================================================================
  class MeshBuilder {
    constructor() {
      this.verts = [];
      this.indices = [];
    }
    addVertex(x, y, z, nx, ny, nz, r = 1, g = 1, b = 1) {
      const idx = this.verts.length / 9;
      this.verts.push(x, y, z, nx, ny, nz, r, g, b);
      return idx;
    }
    addTri(a, b, c) {
      this.indices.push(a, b, c);
    }
    addQuad(a, b, c, d) {
      this.indices.push(a, b, c, a, c, d);
    }
    addFaceCol(a, b, c, r, g, bl) {
      const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
      const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
      let nx = uy * vz - uz * vy;
      let ny = uz * vx - ux * vz;
      let nz = ux * vy - uy * vx;
      const len = Math.hypot(nx, ny, nz) || 1;
      nx /= len; ny /= len; nz /= len;
      const i0 = this.addVertex(a[0], a[1], a[2], nx, ny, nz, r, g, bl);
      const i1 = this.addVertex(b[0], b[1], b[2], nx, ny, nz, r, g, bl);
      const i2 = this.addVertex(c[0], c[1], c[2], nx, ny, nz, r, g, bl);
      this.addTri(i0, i1, i2);
    }
    addBox(hx, hy, hz, r = 1, g = 1, b = 1, ox = 0, oy = 0, oz = 0) {
      const faces = [
        [[0, 0, 1], [-hx, -hy, hz], [hx, -hy, hz], [hx, hy, hz], [-hx, hy, hz]],
        [[0, 0, -1], [hx, -hy, -hz], [-hx, -hy, -hz], [-hx, hy, -hz], [hx, hy, -hz]],
        [[0, 1, 0], [-hx, hy, hz], [hx, hy, hz], [hx, hy, -hz], [-hx, hy, -hz]],
        [[0, -1, 0], [-hx, -hy, -hz], [hx, -hy, -hz], [hx, -hy, hz], [-hx, -hy, hz]],
        [[1, 0, 0], [hx, -hy, hz], [hx, -hy, -hz], [hx, hy, -hz], [hx, hy, hz]],
        [[-1, 0, 0], [-hx, -hy, -hz], [-hx, -hy, hz], [-hx, hy, hz], [-hx, hy, -hz]]
      ];
      for (const [n, p0, p1, p2, p3] of faces) {
        const i0 = this.addVertex(p0[0] + ox, p0[1] + oy, p0[2] + oz, n[0], n[1], n[2], r, g, b);
        const i1 = this.addVertex(p1[0] + ox, p1[1] + oy, p1[2] + oz, n[0], n[1], n[2], r, g, b);
        const i2 = this.addVertex(p2[0] + ox, p2[1] + oy, p2[2] + oz, n[0], n[1], n[2], r, g, b);
        const i3 = this.addVertex(p3[0] + ox, p3[1] + oy, p3[2] + oz, n[0], n[1], n[2], r, g, b);
        this.addQuad(i0, i1, i2, i3);
      }
    }
    addSphere(rad = 0.5, segU = 18, segV = 12, r = 1, g = 1, b = 1) {
      const base = this.verts.length / 9;
      for (let v = 0; v <= segV; v++) {
        const phi = (v / segV) * Math.PI;
        const sp = Math.sin(phi), cp = Math.cos(phi);
        for (let u = 0; u <= segU; u++) {
          const theta = (u / segU) * Math.PI * 2;
          const nx = Math.cos(theta) * sp;
          const ny = cp;
          const nz = Math.sin(theta) * sp;
          this.addVertex(nx * rad, ny * rad, nz * rad, nx, ny, nz, r, g, b);
        }
      }
      const stride = segU + 1;
      for (let v = 0; v < segV; v++) {
        for (let u = 0; u < segU; u++) {
          const i0 = base + v * stride + u;
          this.addQuad(i0, i0 + stride, i0 + stride + 1, i0 + 1);
        }
      }
    }
    addCapsule(rad = 0.28, height = 0.5, segU = 14, r = 1, g = 1, b = 1) {
      const halfCyl = Math.max(0.001, height * 0.5);
      const hemiSegs = 6;
      const base = this.verts.length / 9;
      const rings = [];
      for (let i = 0; i <= hemiSegs; i++) {
        const phi = (i / hemiSegs) * (Math.PI * 0.5);
        rings.push({ y: halfCyl + Math.cos(phi) * rad, rScale: Math.sin(phi), ny: Math.cos(phi), nr: Math.sin(phi) });
      }
      for (let i = 0; i <= hemiSegs; i++) {
        const phi = (i / hemiSegs) * (Math.PI * 0.5);
        rings.push({ y: -halfCyl - Math.sin(phi) * rad, rScale: Math.cos(phi), ny: -Math.sin(phi), nr: Math.cos(phi) });
      }
      for (const ring of rings) {
        for (let u = 0; u <= segU; u++) {
          const th = (u / segU) * Math.PI * 2;
          const ct = Math.cos(th), st = Math.sin(th);
          this.addVertex(ct * rad * ring.rScale, ring.y, st * rad * ring.rScale, ct * ring.nr, ring.ny, st * ring.nr, r, g, b);
        }
      }
      const stride = segU + 1;
      for (let v = 0; v < rings.length - 1; v++) {
        for (let u = 0; u < segU; u++) {
          const i0 = base + v * stride + u;
          this.addQuad(i0, i0 + stride, i0 + stride + 1, i0 + 1);
        }
      }
    }
    addCylinder(radTop = 0.5, radBot = 0.5, height = 1.0, seg = 16, r = 1, g = 1, b = 1, oy = 0) {
      const hy = height * 0.5;
      const slope = radBot - radTop;
      const nLen = Math.hypot(height, slope) || 1;
      const nySide = slope / nLen;
      const nrSide = height / nLen;
      const base = this.verts.length / 9;
      for (let i = 0; i <= seg; i++) {
        const th = (i / seg) * Math.PI * 2;
        const ct = Math.cos(th), st = Math.sin(th);
        this.addVertex(ct * radTop, hy + oy, st * radTop, ct * nrSide, nySide, st * nrSide, r, g, b);
        this.addVertex(ct * radBot, -hy + oy, st * radBot, ct * nrSide, nySide, st * nrSide, r, g, b);
      }
      for (let i = 0; i < seg; i++) {
        const t0 = base + i * 2;
        this.addQuad(t0, t0 + 1, t0 + 3, t0 + 2);
      }
      if (radTop > 0.001) {
        const cTop = this.addVertex(0, hy + oy, 0, 0, 1, 0, r, g, b);
        for (let i = 0; i < seg; i++) {
          const th0 = (i / seg) * Math.PI * 2, th1 = ((i + 1) / seg) * Math.PI * 2;
          const v0 = this.addVertex(Math.cos(th0) * radTop, hy + oy, Math.sin(th0) * radTop, 0, 1, 0, r, g, b);
          const v1 = this.addVertex(Math.cos(th1) * radTop, hy + oy, Math.sin(th1) * radTop, 0, 1, 0, r, g, b);
          this.addTri(cTop, v1, v0);
        }
      }
      if (radBot > 0.001) {
        const cBot = this.addVertex(0, -hy + oy, 0, 0, -1, 0, r, g, b);
        for (let i = 0; i < seg; i++) {
          const th0 = (i / seg) * Math.PI * 2, th1 = ((i + 1) / seg) * Math.PI * 2;
          const v0 = this.addVertex(Math.cos(th0) * radBot, -hy + oy, Math.sin(th0) * radBot, 0, -1, 0, r, g, b);
          const v1 = this.addVertex(Math.cos(th1) * radBot, -hy + oy, Math.sin(th1) * radBot, 0, -1, 0, r, g, b);
          this.addTri(cBot, v0, v1);
        }
      }
    }
    addTorus(majorR = 0.5, minorR = 0.06, segU = 28, segV = 10, r = 1, g = 1, b = 1) {
      const base = this.verts.length / 9;
      for (let u = 0; u <= segU; u++) {
        const th = (u / segU) * Math.PI * 2;
        const ct = Math.cos(th), st = Math.sin(th);
        for (let v = 0; v <= segV; v++) {
          const ph = (v / segV) * Math.PI * 2;
          const cp = Math.cos(ph), sp = Math.sin(ph);
          const rad = majorR + minorR * cp;
          this.addVertex(rad * ct, minorR * sp, rad * st, cp * ct, sp, cp * st, r, g, b);
        }
      }
      const stride = segV + 1;
      for (let u = 0; u < segU; u++) {
        for (let v = 0; v < segV; v++) {
          const i0 = base + u * stride + v;
          this.addQuad(i0, i0 + 1, i0 + stride + 1, i0 + stride);
        }
      }
    }
    addSwordBlade() {
      // Sculpted Master Sword ridged diamond blade along +Y
      const tip = [0, 1.35, 0];
      const basePts = [[0.095, 0, 0], [0, 0, 0.042], [-0.095, 0, 0], [0, 0, -0.042]];
      const midPts = [[0.08, 0.96, 0], [0, 0.96, 0.034], [-0.08, 0.96, 0], [0, 0.96, -0.034]];
      for (let i = 0; i < 4; i++) {
        const j = (i + 1) % 4;
        const shade = i % 2 === 0 ? 0.96 : 0.84;
        this.addFaceCol(basePts[i], basePts[j], midPts[j], shade, 0.98, 1.0);
        this.addFaceCol(basePts[i], midPts[j], midPts[i], shade, 0.98, 1.0);
        this.addFaceCol(midPts[i], midPts[j], tip, 0.92, 1.0, 1.0);
      }
    }
    addTotKMasterSword() {
      // Complete sculpted Tears of the Kingdom Master Sword (pommel, grip, winged crossguard, Triforce gem, ridged blade)
      this.addCylinder(0.055, 0.03, 0.08, 10, 0.92, 0.78, 0.32, -0.28); // Gold pommel
      this.addCylinder(0.038, 0.042, 0.24, 12, 0.14, 0.34, 0.68, -0.14); // Wrapped cobalt hilt
      // Winged Azure Crossguard + Gold Gem Core
      this.addBox(0.14, 0.045, 0.055, 0.22, 0.45, 0.82, 0, 0.0, 0);
      this.addFaceCol([0.12, 0.035, 0.03], [0.27, 0.14, 0], [0.12, -0.035, 0.03], 0.26, 0.52, 0.90);
      this.addFaceCol([0.12, -0.035, -0.03], [0.27, 0.14, 0], [0.12, 0.035, -0.03], 0.22, 0.46, 0.84);
      this.addFaceCol([-0.12, -0.035, 0.03], [-0.27, 0.14, 0], [-0.12, 0.035, 0.03], 0.26, 0.52, 0.90);
      this.addFaceCol([-0.12, 0.035, -0.03], [-0.27, 0.14, 0], [-0.12, -0.035, -0.03], 0.22, 0.46, 0.84);
      this.addBox(0.048, 0.052, 0.068, 0.96, 0.82, 0.34, 0, 0.01, 0); // Central gold Triforce mount
      // Sacred Steel/Teal Blade starting at y=0.04
      const tip = [0, 1.38, 0];
      const b = [[0.095, 0.03, 0], [0, 0.03, 0.042], [-0.095, 0.03, 0], [0, 0.03, -0.042]];
      const m = [[0.078, 1.0, 0], [0, 1.0, 0.032], [-0.078, 1.0, 0], [0, 1.0, -0.032]];
      for (let i = 0; i < 4; i++) {
        const j = (i + 1) % 4;
        const s = i % 2 === 0 ? 0.96 : 0.84;
        this.addFaceCol(b[i], b[j], m[j], s, 0.98, 1.0);
        this.addFaceCol(b[i], m[j], m[i], s, 0.98, 1.0);
        this.addFaceCol(m[i], m[j], tip, 0.94, 1.0, 1.0);
      }
    }
    addHylianShield() {
      // Tapered 5-sided Heroic Hylian Kite Shield with Silver Rim, Cobalt Field, Gold Triforce & Crimson Loftwing!
      const frontZ = 0.035, backZ = -0.035;
      const rim = [
        [-0.22, 0.27], [0.22, 0.27],
        [0.24, 0.05], [0.14, -0.19],
        [0.0, -0.32], [-0.14, -0.19], [-0.24, 0.05]
      ];
      // Back & Rim Bevel (metallic silver)
      for (let i = 0; i < rim.length; i++) {
        const j = (i + 1) % rim.length;
        const a = rim[i], b = rim[j];
        this.addFaceCol([a[0], a[1], backZ], [b[0], b[1], backZ], [b[0], b[1], frontZ], 0.78, 0.84, 0.90);
        this.addFaceCol([a[0], a[1], backZ], [b[0], b[1], frontZ], [a[0], a[1], frontZ], 0.78, 0.84, 0.90);
        this.addFaceCol([0, 0, backZ], [b[0], b[1], backZ], [a[0], a[1], backZ], 0.35, 0.38, 0.44);
      }
      // Front Silver Rim Skirt & Inner Royal Cobalt Field
      const inner = rim.map(([px, py]) => [px * 0.82, py * 0.82]);
      for (let i = 0; i < rim.length; i++) {
        const j = (i + 1) % rim.length;
        this.addFaceCol([rim[i][0], rim[i][1], frontZ], [rim[j][0], rim[j][1], frontZ], [inner[j][0], inner[j][1], frontZ + 0.006], 0.84, 0.89, 0.94);
        this.addFaceCol([rim[i][0], rim[i][1], frontZ], [inner[j][0], inner[j][1], frontZ + 0.006], [inner[i][0], inner[i][1], frontZ + 0.006], 0.84, 0.89, 0.94);
        this.addFaceCol([0, 0.02, frontZ + 0.008], [inner[i][0], inner[i][1], frontZ + 0.006], [inner[j][0], inner[j][1], frontZ + 0.006], 0.10, 0.34, 0.74);
      }
      // Golden Triforce Crest at upper shield
      this.addFaceCol([0, 0.18, frontZ + 0.015], [-0.08, 0.07, frontZ + 0.015], [0.08, 0.07, frontZ + 0.015], 0.97, 0.84, 0.35);
      // Crimson Hylian Loftwing Spread Wings Emblem below Triforce
      this.addFaceCol([0, -0.14, frontZ + 0.016], [0.15, -0.01, frontZ + 0.016], [0.03, -0.02, frontZ + 0.016], 0.86, 0.16, 0.24);
      this.addFaceCol([0, -0.14, frontZ + 0.016], [-0.03, -0.02, frontZ + 0.016], [-0.15, -0.01, frontZ + 0.016], 0.86, 0.16, 0.24);
    }
    addTotKShrineArch() {
      // Iconic Tears of the Kingdom Shrine of Light interlocking oval stone spiral + inner jade glow ribs!
      const segU = 22, segV = 8;
      const pushArch = (scaleX, scaleY, zOff, r, g, bl) => {
        const base = this.verts.length / 9;
        for (let u = 0; u <= segU; u++) {
          const th = -0.35 + (u / segU) * (Math.PI + 0.7);
          const ct = Math.cos(th), st = Math.sin(th);
          const rx = ct * scaleX, ry = st * scaleY;
          for (let v = 0; v <= segV; v++) {
            const ph = (v / segV) * Math.PI * 2;
            const cp = Math.cos(ph), sp = Math.sin(ph);
            const mr = 0.13;
            const px = rx + cp * ct * mr;
            const py = ry + cp * st * mr;
            const pz = zOff + sp * mr;
            this.addVertex(px, py, pz, cp * ct, cp * st, sp, r, g, bl);
          }
        }
        const stride = segV + 1;
        for (let u = 0; u < segU; u++) {
          for (let v = 0; v < segV; v++) {
            const i0 = base + u * stride + v;
            this.addQuad(i0, i0 + 1, i0 + stride + 1, i0 + stride);
          }
        }
      };
      pushArch(0.86, 1.32, 0.0, 0.28, 0.36, 0.42);   // Main outer dark Zonai arch
      pushArch(0.70, 1.12, -0.12, 0.56, 0.54, 0.46); // Inner carved pale sandstone spiral
      pushArch(0.62, 1.00, 0.12, 0.20, 0.82, 0.56);  // Jade emerald Rauru light inlay!
    }
    addWingPanel() {
      const segs = 7;
      for (let i = 0; i <= segs; i++) {
        const t = i / segs;
        const x = t * 1.15;
        const yTop = Math.sin(t * Math.PI * 0.74) * 0.38 + 0.14;
        const yBot = yTop - (0.36 - t * 0.20) - (i % 2 === 1 ? 0.09 : 0);
        const z = -Math.sin(t * Math.PI * 0.5) * 0.15;
        this.addVertex(x, yTop, z, 0, 0, 1, 1.0, 0.96, 0.85);
        this.addVertex(x, yBot, z - 0.02, 0, 0, 1, 0.62, 0.96, 0.92);
        this.addVertex(x, yTop, z - 0.05, 0, 0, -1, 0.95, 0.88, 0.7);
        this.addVertex(x, yBot, z - 0.05, 0, 0, -1, 0.55, 0.9, 0.88);
      }
      for (let i = 0; i < segs; i++) {
        const a = i * 4, b = (i + 1) * 4;
        this.addQuad(a, a + 1, b + 1, b);
        this.addQuad(a + 2, b + 2, b + 3, a + 3);
      }
    }
    addDisc(rad = 0.5, seg = 20) {
      const c = this.addVertex(0, 0, 0, 0, 1, 0, 1, 1, 1);
      for (let i = 0; i <= seg; i++) {
        const th = (i / seg) * Math.PI * 2;
        this.addVertex(Math.cos(th) * rad, 0, Math.sin(th) * rad, 0, 1, 0, 1, 1, 1);
      }
      for (let i = 1; i <= seg; i++) {
        this.addTri(c, i + 1, i);
      }
    }
    addBoulder(rad = 0.5, seed = 1.7) {
      // Sculpted organic crag boulder with flat stratified facets & rocky displacement!
      const stacks = 7, slices = 10;
      const base = this.verts.length / 9;
      for (let y = 0; y <= stacks; y++) {
        const v = y / stacks;
        const phi = v * Math.PI;
        const sp = Math.sin(phi), cp = Math.cos(phi);
        for (let x = 0; x <= slices; x++) {
          const u = x / slices;
          const th = u * Math.PI * 2;
          const seamU = x === slices ? 0 : u;
          const crag = 0.78 + 0.24 * Math.sin(seamU * 12.56 + seed) * Math.cos(phi * 3.5 + seed * 0.7)
            + 0.14 * Math.sin(phi * 7.0 - seamU * 18.84 + seed * 1.9);
          const r = rad * crag;
          const px = r * sp * Math.cos(th);
          const py = r * 0.76 * cp;
          const pz = r * sp * Math.sin(th);
          let nx = sp * Math.cos(th), ny = cp * 1.15, nz = sp * Math.sin(th);
          const nl = Math.hypot(nx, ny, nz) || 1;
          nx /= nl; ny /= nl; nz /= nl;
          const shade = 0.84 + 0.16 * cp + 0.08 * Math.sin(seamU * 12.56 + phi * 4);
          this.addVertex(px, py, pz, nx, ny, nz, shade, shade, shade);
        }
      }
      const stride = slices + 1;
      for (let y = 0; y < stacks; y++) {
        for (let x = 0; x < slices; x++) {
          const i0 = base + y * stride + x;
          this.addQuad(i0, i0 + stride, i0 + stride + 1, i0 + 1);
        }
      }
    }
    addFoliageCluster(rad = 0.55) {
      // Multi-lobe ToTK sculpted leafy bough crown with crisp sunlit leaf pockets & deep inner AO!
      const stacks = 12, slices = 20;
      const base = this.verts.length / 9;
      for (let y = 0; y <= stacks; y++) {
        const v = y / stacks;
        const phi = v * Math.PI;
        const sp = Math.sin(phi), cp = Math.cos(phi);
        for (let x = 0; x <= slices; x++) {
          const u = x / slices;
          const th = u * Math.PI * 2;
          const seam = x === slices ? 0 : u;
          const ruffle =
            0.75 +
            0.17 * Math.sin(seam * Math.PI * 10 + v * 5.2) +
            0.11 * Math.cos(v * 12.0 - seam * Math.PI * 8) +
            0.08 * Math.sin(seam * Math.PI * 18 + v * 10.0) +
            0.04 * Math.cos(seam * Math.PI * 26 - v * 7.0);
          const r = rad * ruffle;
          const px = r * sp * Math.cos(th);
          const py = r * 0.78 * cp;
          const pz = r * sp * Math.sin(th);
          let nx = sp * Math.cos(th), ny = cp * 1.18, nz = sp * Math.sin(th);
          const nl = Math.hypot(nx, ny, nz) || 1;
          nx /= nl; ny /= nl; nz /= nl;
          const ao = 0.54 + 0.44 * clamp01(cp * 0.62 + 0.50) + 0.11 * (ruffle - 0.75);
          this.addVertex(px, py, pz, nx, ny, nz, Math.min(1.08, ao), Math.min(1.08, ao), Math.min(1.04, ao));
        }
      }
      const stride = slices + 1;
      for (let y = 0; y < stacks; y++) {
        for (let x = 0; x < slices; x++) {
          const i0 = base + y * stride + x;
          this.addQuad(i0, i0 + stride, i0 + stride + 1, i0 + 1);
        }
      }
    }
    addGrassTuft() {
      // 13 multi-segment arched, tapered ToTK wild meadow grass blades fanning naturally
      const blades = [
        [0.00, 0.00, 0.00, 0.42, 0.12],
        [-0.10, 0.07, 0.62, 0.34, -0.10],
        [0.11, 0.05, -0.68, 0.33, 0.11],
        [-0.07, -0.10, 2.15, 0.36, -0.09],
        [0.09, -0.09, -2.05, 0.32, 0.10],
        [-0.14, -0.02, 1.38, 0.27, 0.09],
        [0.04, 0.13, -1.55, 0.29, -0.08],
        [-0.16, 0.11, 0.95, 0.23, -0.08],
        [0.16, -0.02, -0.25, 0.25, 0.09],
        [-0.02, -0.16, 2.75, 0.26, -0.08],
        [0.12, 0.13, -1.10, 0.24, 0.07],
        [-0.13, -0.13, 1.85, 0.22, -0.07],
        [0.03, -0.03, 0.42, 0.38, 0.10]
      ];
      for (const [bx, bz, rot, h, lean] of blades) {
        const c = Math.cos(rot), s = Math.sin(rot);
        const w = 0.036;
        const xL = bx - c * w, zL = bz - s * w;
        const xR = bx + c * w, zR = bz + s * w;
        const xMid = bx + s * lean * 0.42, zMid = bz - c * lean * 0.42;
        const xTip = bx + s * lean, zTip = bz - c * lean;
        const b0 = this.addVertex(xL, 0.0, zL, -s, 0.32, c, 0.40, 0.56, 0.28);
        const b1 = this.addVertex(xR, 0.0, zR, -s, 0.32, c, 0.40, 0.56, 0.28);
        const m0 = this.addVertex(xMid - c * w * 0.52, h * 0.55, zMid - s * w * 0.52, -s, 0.62, c, 0.74, 0.88, 0.48);
        const m1 = this.addVertex(xMid + c * w * 0.52, h * 0.55, zMid + s * w * 0.52, -s, 0.62, c, 0.74, 0.88, 0.48);
        const tip = this.addVertex(xTip, h, zTip, 0, 1, 0, 1.04, 1.04, 0.72);
        this.addQuad(b0, b1, m1, m0);
        this.addTri(m0, m1, tip);
      }
    }
    addBushCluster() {
      // Multi-lobe leafy wildwood shrub + woody stems underneath + wild blossom tips
      const lobes = [
        [0.0, 0.28, 0.0, 0.42, 0.94],
        [0.24, 0.22, 0.14, 0.31, 0.88],
        [-0.23, 0.21, -0.12, 0.30, 0.86],
        [0.06, 0.40, -0.16, 0.28, 1.02],
        [-0.10, 0.20, 0.24, 0.29, 0.92]
      ];
      for (const [ox, oy, oz, rad, colMul] of lobes) {
        const base = this.verts.length / 9;
        const stacks = 7, slices = 11;
        for (let y = 0; y <= stacks; y++) {
          const v = y / stacks;
          const phi = v * Math.PI;
          const sp = Math.sin(phi), cp = Math.cos(phi);
          for (let x = 0; x <= slices; x++) {
            const u = x / slices;
            const th = u * Math.PI * 2;
            const seam = x === slices ? 0 : u;
            const lum = 0.80 + 0.18 * Math.sin(seam * 18.8 + v * 6.0) + 0.09 * Math.cos(v * 11.0);
            const r = rad * lum;
            const px = ox + r * sp * Math.cos(th);
            const py = oy + r * 0.76 * cp;
            const pz = oz + r * sp * Math.sin(th);
            const sh = colMul * (0.62 + 0.38 * clamp01(cp * 0.6 + 0.5));
            this.addVertex(px, py, pz, sp * Math.cos(th), cp, sp * Math.sin(th), sh, sh * 1.03, sh * 0.94);
          }
        }
        const stride = slices + 1;
        for (let y = 0; y < stacks; y++) {
          for (let x = 0; x < slices; x++) {
            const i0 = base + y * stride + x;
            this.addQuad(i0, i0 + stride, i0 + stride + 1, i0 + 1);
          }
        }
      }
      // Subtle basal twigs
      this.addCylinder(0.06, 0.09, 0.22, 8, 0.42, 0.29, 0.18, 0.08);
    }
    addDepthsMushroom() {
      // Bioluminescent ToTK Depths Giant Cap Mushroom / Brightbloom Flora
      this.addCylinder(0.065, 0.105, 0.44, 10, 0.42, 0.56, 0.64, 0.20);
      this.addCylinder(0.34, 0.08, 0.16, 14, 0.32, 0.92, 0.84, 0.44);
      this.addCylinder(0.04, 0.34, 0.18, 14, 0.48, 1.0, 0.92, 0.60);
    }
    addBlossomCluster() {
      // Delicate dual-petal ToTK cherry-blossom / wildflower spritz
      for (let i = 0; i < 4; i++) {
        const a = i * (Math.PI * 0.5);
        this.addBox(0.08, 0.015, 0.045, 1.0, 0.92, 0.96, Math.cos(a) * 0.07, 0.01, Math.sin(a) * 0.07);
      }
      this.addBox(0.035, 0.025, 0.035, 1.0, 0.86, 0.35, 0, 0.02, 0);
    }
    addCurvedHorn(rad = 0.12, height = 0.58, curve = 0.26, segU = 12, stacks = 9) {
      // ToTK-style sweeping ridged horn along +Y curving toward +Z
      const base = this.verts.length / 9;
      for (let v = 0; v <= stacks; v++) {
        const t = v / stacks;
        const r = rad * (1.0 - t * 0.88) * (1.0 + 0.10 * Math.sin(t * Math.PI * 10));
        const y = t * height;
        const zOff = t * t * curve;
        const cCol = 0.72 + t * 0.26;
        for (let u = 0; u <= segU; u++) {
          const th = (u / segU) * Math.PI * 2;
          const ct = Math.cos(th), st = Math.sin(th);
          this.addVertex(ct * r, y, zOff + st * r, ct, 0.22, st, cCol, cCol * 0.96, cCol * 0.88);
        }
      }
      const stride = segU + 1;
      for (let v = 0; v < stacks; v++) {
        for (let u = 0; u < segU; u++) {
          const i0 = base + v * stride + u;
          this.addQuad(i0, i0 + stride, i0 + stride + 1, i0 + 1);
        }
      }
    }
    addBeastSnout() {
      // Tapered muscular beast muzzle (+Z forward) with flared nostrils & jaw ridge
      const segU = 14, stacks = 6;
      const base = this.verts.length / 9;
      for (let v = 0; v <= stacks; v++) {
        const t = v / stacks;
        const rx = 0.21 * (1.0 - t * 0.42);
        const ry = 0.15 * (1.0 - t * 0.35);
        const pz = t * 0.34;
        const py = -t * 0.04;
        for (let u = 0; u <= segU; u++) {
          const th = (u / segU) * Math.PI * 2;
          const ct = Math.cos(th), st = Math.sin(th);
          const shade = st > 0 ? 1.0 : 0.76;
          this.addVertex(ct * rx, py + st * ry, pz, ct * 0.8, st * 0.8, 0.35, shade, shade, shade);
        }
      }
      const stride = segU + 1;
      for (let v = 0; v < stacks; v++) {
        for (let u = 0; u < segU; u++) {
          const i0 = base + v * stride + u;
          this.addQuad(i0, i0 + stride, i0 + stride + 1, i0 + 1);
        }
      }
    }
    addPalmFrond() {
      // Arched tropical palm frond leaf extending along +X and drooping gracefully
      const segs = 8;
      for (let i = 0; i <= segs; i++) {
        const t = i / segs;
        const x = t * 1.45;
        const y = Math.sin(t * Math.PI * 0.82) * 0.42 - t * t * 0.45;
        const halfW = (1.0 - Math.pow(Math.abs(t - 0.35) * 1.35, 1.4)) * 0.24;
        const w = Math.max(0.02, halfW);
        const cShade = 0.76 + 0.24 * Math.sin(t * Math.PI);
        this.addVertex(x, y, -w, 0, 1, 0, cShade * 0.9, cShade, cShade * 0.85);
        this.addVertex(x, y - 0.04, 0, 0, 1, 0, cShade, cShade * 1.05, cShade * 0.9);
        this.addVertex(x, y, w, 0, 1, 0, cShade * 0.9, cShade, cShade * 0.85);
      }
      for (let i = 0; i < segs; i++) {
        const a = i * 3, b = (i + 1) * 3;
        this.addQuad(a, a + 1, b + 1, b);
        this.addQuad(a + 1, a + 2, b + 2, b + 1);
      }
    }
    addRoofGable() {
      // Crisp swept Hylian/Kakariko cottage roof with eaves & ridge cap
      const hw = 1.45, hd = 1.35, h = 1.08, eave = 0.22;
      const ridgePts = [[0, h, -hd], [0, h, hd]];
      const leftPts = [[-hw - eave, -0.08, -hd - eave], [-hw - eave, -0.08, hd + eave]];
      const rightPts = [[hw + eave, -0.08, -hd - eave], [hw + eave, -0.08, hd + eave]];
      // Sloped Roof Planes
      this.addFaceCol(leftPts[0], leftPts[1], ridgePts[1], 0.96, 0.96, 0.94);
      this.addFaceCol(leftPts[0], ridgePts[1], ridgePts[0], 0.96, 0.96, 0.94);
      this.addFaceCol(ridgePts[0], ridgePts[1], rightPts[1], 0.84, 0.84, 0.82);
      this.addFaceCol(ridgePts[0], rightPts[1], rightPts[0], 0.84, 0.84, 0.82);
      // Gable Triangles
      this.addFaceCol([-hw, 0, hd], [hw, 0, hd], ridgePts[1], 0.68, 0.64, 0.58);
      this.addFaceCol([hw, 0, -hd], [-hw, 0, -hd], ridgePts[0], 0.64, 0.60, 0.54);
      // Ridge timber beam
      this.addBox(0.12, 0.12, hd + eave + 0.08, 0.45, 0.34, 0.22, 0, h + 0.03, 0);
    }
    addHeroBow() {
      // Ornate Royal/Zonai Recurve Bow centered at leather grip (0,0,0), limbs arching toward -Z
      this.addCylinder(0.055, 0.055, 0.28, 10, 0.34, 0.22, 0.14, 0);
      this.addBox(0.068, 0.04, 0.072, 0.88, 0.72, 0.28, 0, 0.14, 0);
      this.addBox(0.068, 0.04, 0.072, 0.88, 0.72, 0.28, 0, -0.14, 0);

      const segs = 10;
      for (const sgn of [1, -1]) {
        for (let i = 0; i < segs; i++) {
          const t0 = i / segs;
          const t1 = (i + 1) / segs;
          const tm = (t0 + t1) * 0.5;
          const y0 = sgn * (0.14 + t0 * 0.56);
          const y1 = sgn * (0.14 + t1 * 0.56);
          const z0 = -Math.pow(t0, 1.35) * 0.34 + (t0 > 0.78 ? (t0 - 0.78) * 0.28 : 0);
          const z1 = -Math.pow(t1, 1.35) * 0.34 + (t1 > 0.78 ? (t1 - 0.78) * 0.28 : 0);
          const ym = (y0 + y1) * 0.5;
          const zm = (z0 + z1) * 0.5;
          const dy = y1 - y0;
          const dz = z1 - z0;
          const segLen = Math.hypot(dy, dz);
          const rad = 0.042 * (1 - tm * 0.52);
          // Bow stave block oriented slightly along curve chord
          const steps = 2;
          for (let k = 0; k < steps; k++) {
            const f = (k + 0.5) / steps;
            const py = y0 + dy * f;
            const pz = z0 + dz * f;
            const isGold = i % 2 === 0;
            const r = isGold ? 0.88 : 0.26;
            const g = isGold ? 0.72 : 0.32;
            const b = isGold ? 0.30 : 0.38;
            this.addBox(rad, segLen * 0.42, rad * 1.15, r, g, b, 0, py, pz);
          }
        }
        // Glowing Cyan Zonai Bow Tip
        this.addBox(0.036, 0.065, 0.045, 0.36, 0.96, 0.84, 0, sgn * 0.70, -0.29);
      }
      // Taut vertical bowstring spanning upper & lower tips (-Z behind grip)
      this.addBox(0.008, 0.70, 0.008, 0.88, 0.96, 1.0, 0, 0, -0.29);
    }
    addArrow() {
      // Sleek Broadhead Arrow aligned along +Z (nock at -0.48, tip at +0.58)
      // Shaft
      for (let i = -4; i <= 4; i++) {
        this.addBox(0.015, 0.015, 0.06, 0.62, 0.46, 0.28, 0, 0, i * 0.10);
      }
      // Razor Obsidian/Steel Broadhead Point (+Z)
      this.addFaceCol([0, 0, 0.60], [-0.048, 0, 0.44], [0, 0.022, 0.44], 0.86, 0.92, 0.98);
      this.addFaceCol([0, 0, 0.60], [0, 0.022, 0.44], [0.048, 0, 0.44], 0.74, 0.82, 0.90);
      this.addFaceCol([0, 0, 0.60], [0.048, 0, 0.44], [0, -0.022, 0.44], 0.66, 0.74, 0.84);
      this.addFaceCol([0, 0, 0.60], [0, -0.022, 0.44], [-0.048, 0, 0.44], 0.78, 0.86, 0.94);
      // Glowing Cyan-Gold Fletching (-Z)
      this.addBox(0.046, 0.008, 0.11, 0.34, 0.95, 0.82, 0, 0.012, -0.38);
      this.addBox(0.008, 0.046, 0.11, 0.92, 0.80, 0.34, 0, 0, -0.38);
    }
    addGloomKatana() {
      // ToTK Demon King's curved Gloom Odachi / Katana extending up +Y from grip (0,0,0)
      // Wrapped Crimson-Black Katana Hilt & Gold Pommel
      this.addCylinder(0.034, 0.036, 0.38, 10, 0.24, 0.06, 0.10, -0.10);
      this.addCylinder(0.046, 0.040, 0.06, 10, 0.88, 0.70, 0.24, -0.30);
      // Ornate Circular Gold-Bronze Tsuba Handguard
      this.addCylinder(0.115, 0.115, 0.042, 16, 0.88, 0.68, 0.22, 0.11);
      this.addCylinder(0.068, 0.068, 0.056, 12, 0.72, 0.10, 0.22, 0.11);
      // Long Gently Curved Dark-Steel Blade with Luminous Gloom Edge
      const segs = 12;
      for (let i = 0; i < segs; i++) {
        const t = i / (segs - 1);
        const y0 = 0.14 + t * 1.48;
        const curveZ = -Math.pow(t, 1.8) * 0.16;
        const taper = 1.0 - Math.pow(t, 2.2) * 0.68;
        const spineCol = 0.16 + 0.08 * t;
        // Dark tempered spine
        this.addBox(0.022 * taper, 0.075, 0.038 * taper, spineCol, spineCol * 0.72, spineCol * 0.82, 0, y0, curveZ - 0.018);
        // Incandescent Gloom Crimson cutting edge
        this.addBox(0.012 * taper, 0.076, 0.032 * taper, 0.92, 0.14, 0.32, 0, y0, curveZ + 0.024);
      }
      // Kissaki Razor Tip
      this.addFaceCol([0, 1.72, -0.18], [-0.018, 1.56, -0.14], [0.018, 1.56, -0.14], 0.96, 0.22, 0.38);
    }
    addCastleTower() {
      // Sculpted Hyrule Castle Gothic octagonal buttressed spire & parapet
      this.addCylinder(0.92, 1.08, 3.6, 8, 0.72, 0.74, 0.82, 0);
      this.addCylinder(1.16, 1.02, 0.45, 8, 0.58, 0.60, 0.68, 1.95);
      this.addCylinder(0.02, 1.24, 2.4, 8, 0.55, 0.22, 0.36, 3.35);
      for (let i = 0; i < 4; i++) {
        const a = i * (Math.PI * 0.5);
        this.addBox(0.24, 2.9, 0.24, 0.62, 0.64, 0.72, Math.cos(a) * 1.05, -0.3, Math.sin(a) * 1.05);
      }
    }
    addZonaiFan() {
      // Iconic ToTK Zonai Wind Turbine Housing + Tilted Green-Teal Rotor Blades + Gold Trim
      this.addTorus(0.38, 0.085, 22, 10, 0.24, 0.34, 0.33);
      this.addCylinder(0.42, 0.42, 0.16, 18, 0.28, 0.38, 0.36, -0.02);
      this.addCylinder(0.11, 0.11, 0.18, 12, 0.85, 0.72, 0.30, 0.02);
      for (let i = 0; i < 4; i++) {
        const a = i * (Math.PI * 0.5);
        this.addBox(0.30, 0.022, 0.09, 0.24, 0.92, 0.76, Math.cos(a) * 0.18, 0.04, Math.sin(a) * 0.18);
      }
    }
    addZonaiWheel() {
      // All-Terrain ToTK Big Wheel oriented on X axle (cyl + spiked radial treads + glowing axle core)
      const seg = 16;
      this.addCylinder(0.40, 0.40, 0.30, seg, 0.18, 0.22, 0.24, 0);
      this.addCylinder(0.18, 0.18, 0.36, 12, 0.32, 0.94, 0.78, 0);
      for (let i = 0; i < 8; i++) {
        const a = i * (Math.PI * 0.25);
        this.addBox(0.08, 0.28, 0.09, 0.26, 0.36, 0.34, Math.cos(a) * 0.41, 0, Math.sin(a) * 0.41);
      }
    }
    addZonaiWing() {
      // Swept ToTK Aerodynamic Green-Stone Zonai Glider Wing along +Z forward
      const center = [0, 0.04, 0.05];
      const nose = [0, 0.06, 0.92];
      const tail = [0, 0.02, -0.62];
      const tipL = [1.28, 0.12, -0.45];
      const tipR = [-1.28, 0.12, -0.45];
      const midL = [0.68, 0.08, 0.18];
      const midR = [-0.68, 0.08, 0.18];
      this.addFaceCol(nose, midL, center, 0.34, 0.54, 0.48);
      this.addFaceCol(nose, center, midR, 0.34, 0.54, 0.48);
      this.addFaceCol(center, midL, tipL, 0.28, 0.48, 0.44);
      this.addFaceCol(center, tipR, midR, 0.28, 0.48, 0.44);
      this.addFaceCol(center, tipL, tail, 0.22, 0.78, 0.62);
      this.addFaceCol(center, tail, tipR, 0.22, 0.78, 0.62);
      // Central turquoise keel & carved gold trim nose
      this.addBox(0.14, 0.10, 0.72, 0.22, 0.42, 0.40, 0, 0.06, 0.12);
      this.addBox(0.18, 0.05, 0.18, 0.88, 0.72, 0.30, 0, 0.08, 0.58);
    }
    addZonaiStick() {
      // Upright ToTK Steering Control Column with glowing gold ring & twin cyan yoke handles
      this.addCylinder(0.24, 0.30, 0.10, 14, 0.26, 0.36, 0.34, 0.05);
      this.addBox(0.10, 0.48, 0.10, 0.32, 0.46, 0.44, 0, 0.28, 0);
      this.addBox(0.46, 0.07, 0.08, 0.88, 0.72, 0.30, 0, 0.54, 0.02);
      this.addBox(0.12, 0.08, 0.12, 0.28, 0.98, 0.84, 0.24, 0.54, 0.02);
      this.addBox(0.12, 0.08, 0.12, 0.28, 0.98, 0.84, -0.24, 0.54, 0.02);
    }
    addZonaiEmitter() {
      // Sculpted ToTK Zonai Dragon-Head Nozzle (Flame / Shock Emitter) pointing +Z
      this.addCylinder(0.18, 0.24, 0.24, 10, 0.28, 0.38, 0.36, 0.10);
      this.addBox(0.22, 0.22, 0.38, 0.34, 0.48, 0.45, 0, 0.16, 0.14);
      this.addBox(0.28, 0.08, 0.14, 0.88, 0.72, 0.30, 0, 0.28, 0.18);
      this.addBox(0.11, 0.11, 0.12, 1.0, 0.88, 0.38, 0, 0.16, 0.36);
    }
    addZonaiBalloon() {
      // Hot Air Zonai Envelope + Basket Ring
      this.addCylinder(0.46, 0.22, 0.72, 14, 0.84, 0.78, 0.62, 0.48);
      this.addCylinder(0.18, 0.46, 0.28, 14, 0.26, 0.62, 0.54, 0.96);
      this.addCylinder(0.18, 0.18, 0.14, 12, 0.82, 0.62, 0.24, 0.06);
    }
    addZonaiSled() {
      // Armored Carved Stone Hover Sled Chassis along +Z
      this.addBox(0.92, 0.14, 1.25, 0.28, 0.40, 0.38, 0, 0.07, 0);
      this.addBox(0.86, 0.12, 0.36, 0.34, 0.48, 0.44, 0, 0.14, 0.64);
      this.addBox(0.98, 0.06, 1.32, 0.82, 0.70, 0.32, 0, 0.06, 0);
    }
    addLightShaft() {
      // Open-ended tapered translucent Sunbeam Cone
      this.addCylinder(0.22, 0.68, 1.0, 14, 1, 1, 1, 0.5);
    }
    addStepPyramid() {
      // Monumental 5-Tier ToTK Gerudo / Zonai Step Pyramid with 4-way Stair Ramps & Golden Capstone
      const tiers = [
        [0.50, 0.22, 0.11, [0.80, 0.67, 0.41]],
        [0.39, 0.21, 0.32, [0.85, 0.72, 0.45]],
        [0.29, 0.20, 0.52, [0.89, 0.76, 0.49]],
        [0.19, 0.18, 0.71, [0.92, 0.80, 0.52]],
        [0.10, 0.14, 0.86, [0.96, 0.86, 0.44]]
      ];
      for (const [hw, hh, y, c] of tiers) {
        this.addBox(hw, hh, hw, c[0], c[1], c[2], 0, y, 0);
        // Turquoise Zonai trim band along each terrace lip
        this.addBox(hw + 0.015, 0.028, hw + 0.015, 0.22, 0.72, 0.62, 0, y + hh * 0.42, 0);
      }
      // Four Cardinal Stepped Stair Ramps rising up the pyramid faces
      for (let s = 0; s < 5; s++) {
        const y = 0.08 + s * 0.175;
        const w = 0.11 - s * 0.012;
        const d = 0.48 - s * 0.088;
        this.addBox(w, 0.09, 0.08, 0.68, 0.56, 0.36, 0, y, d);
        this.addBox(w, 0.09, 0.08, 0.68, 0.56, 0.36, 0, y, -d);
        this.addBox(0.08, 0.09, w, 0.68, 0.56, 0.36, d, y, 0);
        this.addBox(0.08, 0.09, w, 0.68, 0.56, 0.36, -d, y, 0);
      }
      // Golden Apex Sanctuary Obelisk
      this.addCylinder(0.0, 0.085, 0.18, 4, 1.0, 0.90, 0.35, 1.0);
    }
    addCaveArch() {
      // Rugged Mountain Cavern Mouth with Overhanging Crag & Onyx Abyssal Interior
      this.addBox(0.68, 0.66, 0.32, 0.26, 0.27, 0.30, -0.58, 0.33, 0);
      this.addBox(0.68, 0.66, 0.32, 0.26, 0.27, 0.30, 0.58, 0.33, 0);
      this.addBox(1.52, 0.46, 0.42, 0.31, 0.33, 0.36, 0, 0.84, 0.04);
      this.addBox(1.18, 0.26, 0.36, 0.22, 0.24, 0.27, 0, 1.12, -0.05);
      // Dark Subterranean Depth Threshold Slab
      this.addBox(0.42, 0.60, 0.18, 0.02, 0.03, 0.05, 0, 0.30, -0.10);
      // Twin Crag Rock Caps
      this.addCylinder(0.0, 0.32, 0.52, 6, 0.34, 0.36, 0.40, 1.16);
    }
    addHeavyClub() {
      // Brutal Spiked Warclub / Crusher along +Y
      this.addCylinder(0.034, 0.028, 0.44, 10, 0.32, 0.20, 0.12, 0.22);
      this.addBox(0.08, 0.04, 0.08, 0.72, 0.56, 0.26, 0, 0.01, 0);
      this.addCylinder(0.115, 0.052, 0.56, 10, 0.26, 0.23, 0.22, 0.68);
      // Jagged Steel / Horn Spikes protruding around head
      const rings = [0.54, 0.72, 0.88];
      for (const ry of rings) {
        for (let i = 0; i < 4; i++) {
          const a = (i / 4) * Math.PI * 2 + ry;
          this.addBox(0.095, 0.036, 0.036, 0.90, 0.86, 0.78, Math.cos(a) * 0.11, ry, Math.sin(a) * 0.11);
        }
      }
      this.addCylinder(0.0, 0.11, 0.16, 10, 0.85, 0.75, 0.42, 1.02);
    }
    addScimitar() {
      // Graceful Curved Champion Scimitar / Rito Sabre along +Y
      this.addCylinder(0.032, 0.026, 0.22, 10, 0.16, 0.32, 0.42, 0.11);
      this.addBox(0.18, 0.038, 0.065, 0.92, 0.76, 0.28, 0, 0.23, 0);
      const segs = 6;
      for (let i = 0; i < segs; i++) {
        const y = 0.28 + i * 0.12;
        const curveX = Math.pow(i / segs, 1.6) * 0.14;
        const w = 0.075 - (i / segs) * 0.042;
        this.addBox(w, 0.135, 0.026, 0.88, 0.94, 1.0, curveX, y, 0);
        this.addBox(w * 0.38, 0.13, 0.032, 0.94, 0.78, 0.30, curveX - w * 0.25, y, 0);
      }
    }
    addRoundShield() {
      // Beveled Round Champion / Zonaite Shield in XY facing +Z
      this.addCylinder(0.42, 0.42, 0.06, 20, 0.28, 0.38, 0.42, 0.0);
      this.addCylinder(0.32, 0.32, 0.075, 16, 0.84, 0.72, 0.30, 0.0);
      this.addCylinder(0.16, 0.16, 0.095, 12, 0.22, 0.82, 0.72, 0.0);
    }
  }

  function clamp01(v) {
    return v < 0 ? 0 : v > 1 ? 1 : v;
  }

  // =========================================================================
  // Shaders with Procedural Micro-Textures, Water Caustics & Magma Veins
  // =========================================================================
  const LIT_VS = `
    precision highp float;
    attribute vec3 aPos;
    attribute vec3 aNorm;
    attribute vec3 aColor;

    uniform mat4 uViewProj;
    uniform mat4 uLightViewProj;
    uniform mat4 uModel;
    uniform mat3 uNormalMat;

    varying vec3 vWorldPos;
    varying vec3 vNorm;
    varying vec3 vColor;
    varying vec4 vLightPos;

    void main() {
      vec4 wp = uModel * vec4(aPos, 1.0);
      vWorldPos = wp.xyz;
      vNorm = normalize(uNormalMat * aNorm);
      vColor = aColor;
      vLightPos = uLightViewProj * wp;
      gl_Position = uViewProj * wp;
    }
  `;

  const SHADOW_VS = `
    precision highp float;
    attribute vec3 aPos;
    uniform mat4 uLightViewProj;
    uniform mat4 uModel;
    void main() {
      gl_Position = uLightViewProj * (uModel * vec4(aPos, 1.0));
    }
  `;

  const SHADOW_FS = `
    precision highp float;
    vec4 packDepth(float d) {
      const vec4 bitShift = vec4(1.0, 255.0, 65025.0, 16581375.0);
      const vec4 bitMask = vec4(1.0 / 255.0, 1.0 / 255.0, 1.0 / 255.0, 0.0);
      vec4 res = fract(d * bitShift);
      res -= res.yzww * bitMask;
      return res;
    }
    void main() {
      gl_FragColor = packDepth(gl_FragCoord.z);
    }
  `;

  const LIT_FS = `
    precision highp float;
    varying vec3 vWorldPos;
    varying vec3 vNorm;
    varying vec3 vColor;
    varying vec4 vLightPos;

    uniform vec3 uCamPos;
    uniform vec3 uTint;
    uniform vec3 uEmissive;
    uniform float uFlash;
    uniform float uAlpha;
    uniform float uSpecPower;
    uniform float uRimStrength;
    uniform float uTime;
    uniform int uTexMode; // 0 = cloth/base, 1 = ToTK terrain/strata, 2 = water waves, 3 = molten lava, 4 = forged metal, 5 = organic hide/skin, 6 = carved Zonai jade rune stone
    uniform sampler2D uDetailTex;
    uniform sampler2D uShadowTex;
    uniform float uShadowEnabled;
    uniform float uWeatherRain;

    uniform vec3 uSunDir;
    uniform vec3 uSunColor;
    uniform vec3 uSkyAmbient;
    uniform vec3 uGroundAmbient;

    uniform vec3 uFogColor;
    uniform float uFogStart;
    uniform float uFogEnd;

    uniform vec3 uPointPos[4];
    uniform vec3 uPointColor[4];

    float unpackDepth(vec4 rgba) {
      const vec4 bitShift = vec4(1.0, 1.0 / 255.0, 1.0 / 65025.0, 1.0 / 16581375.0);
      return dot(rgba, bitShift);
    }

    float getShadow(vec4 lightPos, float ndl) {
      if (uShadowEnabled < 0.5) return 1.0;
      vec3 proj = lightPos.xyz / max(0.0001, lightPos.w);
      proj = proj * 0.5 + 0.5;
      if (proj.x < 0.02 || proj.x > 0.98 || proj.y < 0.02 || proj.y > 0.98 || proj.z > 0.99) return 1.0;
      float bias = max(0.0022, 0.0065 * (1.0 - ndl));
      float texel = 1.0 / 1024.0;
      float occ = 0.0;
      for (int ox = 0; ox < 2; ox++) {
        for (int oy = 0; oy < 2; oy++) {
          vec2 off = (vec2(float(ox), float(oy)) - 0.5) * texel * 1.4;
          float d = unpackDepth(texture2D(uShadowTex, proj.xy + off));
          occ += (proj.z - bias > d) ? 0.62 : 0.0;
        }
      }
      float distEdge = max(abs(proj.x - 0.5), abs(proj.y - 0.5)) * 2.0;
      float fade = 1.0 - smoothstep(0.75, 0.98, distEdge);
      return 1.0 - (occ * 0.25) * fade;
    }

    float hash21(vec2 p) {
      return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
    }
    float vnoise(vec2 p) {
      vec2 i = floor(p);
      vec2 f = fract(p);
      f = f * f * (3.0 - 2.0 * f);
      return mix(
        mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x),
        mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), f.x),
        f.y
      );
    }
    float fbm2(vec2 p) {
      float v = 0.52 * vnoise(p);
      p = p * 2.13 + vec2(13.1, 7.7);
      v += 0.30 * vnoise(p);
      p = p * 2.07 + vec2(4.3, 19.2);
      v += 0.18 * vnoise(p);
      return v;
    }
    vec3 acesFilm(vec3 x) {
      return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);
    }

    void main() {
      vec3 N = normalize(vNorm);
      vec3 V = normalize(uCamPos - vWorldPos);
      vec3 L = normalize(uSunDir);

      vec3 surfColor = vColor * uTint;
      vec3 extraEm = uEmissive;
      float roughness = 0.65;
      float metallic = 0.0;

      if (uTexMode == 1) {
        // Ultra-Detailed ToTK Terrain: Sampled Multi-Octave Grass/Turf, Tri-Planar Cliff Strata & Micro-Bump Normals!
        float slope = 1.0 - abs(N.y);
        vec2 uvT = vWorldPos.xz * 0.48;
        vec4 dTex = texture2D(uDetailTex, uvT);
        vec4 dTexFine = texture2D(uDetailTex, vWorldPos.xz * 1.95);
        float eps = 0.055;
        float hC = fbm2(vWorldPos.xz * 2.6) * 0.65 + dTex.b * 0.35;
        float hX = fbm2((vWorldPos.xz + vec2(eps, 0.0)) * 2.6) * 0.65 + texture2D(uDetailTex, uvT + vec2(0.025, 0.0)).b * 0.35;
        float hZ = fbm2((vWorldPos.xz + vec2(0.0, eps)) * 2.6) * 0.65 + texture2D(uDetailTex, uvT + vec2(0.0, 0.025)).b * 0.35;
        float gFine = mix(vnoise(vWorldPos.xz * 15.0), dTexFine.r, 0.55);
        float strata = fbm2(vec2((vWorldPos.x + vWorldPos.z) * 0.75, vWorldPos.y * 5.2));
        float cliffBand = sin(vWorldPos.y * 9.5 + strata * 4.2) * 0.5 + 0.5;

        vec3 bumpN = vec3((hC - hX) * 2.6, 0.0, (hC - hZ) * 2.6);
        vec3 cliffBump = vec3((cliffBand - 0.5) * 0.42, (strata - 0.5) * 0.25, (dTex.b - 0.5) * 0.38);
        N = normalize(N + mix(bumpN, cliffBump, smoothstep(0.36, 0.74, slope)));

        // ToTK Signature Sunlit Meadow Turf + Carved Layered Cliff Rock + Moss Ledge Transitions
        vec3 soilTurf = mix(surfColor * 0.80, surfColor * 1.20, hC * 0.55 + gFine * 0.45);
        soilTurf *= mix(0.90, 1.12, dTex.r);
        vec3 rockTint = mix(vec3(0.27, 0.29, 0.34), vec3(0.58, 0.52, 0.43), strata * 0.62 + cliffBand * 0.38);
        rockTint *= mix(0.84, 1.15, dTexFine.b);
        float mossEdge = smoothstep(0.32, 0.54, slope) * (1.0 - smoothstep(0.54, 0.72, slope));
        vec3 ledgeMoss = mix(rockTint, soilTurf * 0.94, 0.58);
        surfColor = mix(mix(soilTurf, rockTint, smoothstep(0.38, 0.72, slope)), ledgeMoss, mossEdge * 0.65);
        roughness = mix(0.72, 0.46, gFine * 0.4 + cliffBand * 0.2);
      } else if (uTexMode == 2) {
        // Multi-Directional Gerstner-Style Water Ripples, Caustics, Sun Glints & Sky Reflection!
        float t = uTime;
        float w1 = sin(vWorldPos.x * 4.4 + t * 2.8 + vWorldPos.z * 2.4);
        float w2 = cos(vWorldPos.z * 5.3 - t * 2.3 + vWorldPos.x * 2.2);
        float w3 = sin((vWorldPos.x - vWorldPos.z) * 8.2 + t * 3.6) * 0.45;
        vec2 wUv = vWorldPos.xz * 0.35 + vec2(t * 0.05, -t * 0.04);
        vec4 wTex = texture2D(uDetailTex, wUv);
        N = normalize(N + vec3((w1 + w3) * 0.14 + (wTex.b - 0.5) * 0.14, 0.0, (w2 - w3) * 0.14 + (wTex.g - 0.5) * 0.14));

        float caust = smoothstep(0.52, 0.89, vnoise(vWorldPos.xz * 3.6 + vec2(t * 0.45, -t * 0.34)) * 0.58 + vnoise(vWorldPos.xz * 6.8 - vec2(t * 0.33, t * 0.27)) * 0.42);
        float crestFoam = smoothstep(0.68, 0.94, caust) * 0.36;
        float ndvW = max(dot(N, V), 0.0);
        float fresW = pow(max(1.0 - ndvW, 0.0001), 4.0);
        vec3 deepWater = mix(surfColor * 0.70, vec3(0.05, 0.40, 0.62), 0.48);
        vec3 shallowCaust = vec3(0.46, 0.96, 1.0);
        surfColor = mix(deepWater, shallowCaust, caust * 0.56);
        surfColor = mix(surfColor, mix(uSkyAmbient * 1.48, vec3(0.76, 0.93, 1.0), 0.58), fresW * 0.70);
        vec3 Hw = normalize(L + V);
        float sunSparkle = pow(max(dot(N, Hw), 0.0), 128.0) * 1.45;
        extraEm += vec3(0.11, 0.40, 0.52) * caust + vec3(0.75, 0.95, 1.0) * crestFoam + uSunColor * sunSparkle;
        roughness = 0.06;
      } else if (uTexMode == 3) {
        // Eldin Cooling Basalt Crust + Incandescent Molten Magma Veins!
        float t = uTime;
        float m1 = fbm2(vWorldPos.xz * 1.9 + vec2(t * 0.15, t * 0.10));
        float m2 = vnoise(vWorldPos.xz * 5.8 - vec2(t * 0.24, t * 0.16));
        float crack = 1.0 - smoothstep(0.0, 0.24, abs(m1 - m2));
        float core = pow(max(crack, 0.0001), 2.2);
        N = normalize(N + vec3((m1 - m2) * 0.35, 0.0, (m2 - m1) * 0.35));
        surfColor = mix(vec3(0.11, 0.05, 0.05), vec3(1.0, 0.48, 0.08), crack);
        extraEm += mix(vec3(0.85, 0.22, 0.02), vec3(1.75, 0.90, 0.28), core) * crack;
        roughness = mix(0.85, 0.25, crack);
      } else if (uTexMode == 4) {
        // Brushed Forged Metal / Hylian Steel & Gold Armor!
        vec4 mTex = texture2D(uDetailTex, vec2(vWorldPos.x * 1.8 + vWorldPos.z * 1.8, vWorldPos.y * 2.4));
        float grain = mix(vnoise(vec2(vWorldPos.x * 18.0 + vWorldPos.z * 18.0, vWorldPos.y * 26.0)), mTex.g, 0.5);
        N = normalize(N + vec3((grain - 0.5) * 0.10));
        surfColor *= mix(0.90, 1.12, grain);
        metallic = 0.78;
        roughness = 0.20;
      } else if (uTexMode == 5) {
        // Lifelike Organic Skin, Fur & Monster Scales with Soft Subsurface Terminator!
        vec4 sTex = texture2D(uDetailTex, vec2(vWorldPos.x * 2.6 + vWorldPos.z * 2.6, vWorldPos.y * 2.6));
        N = normalize(N + vec3((sTex.g - 0.5) * 0.11, (sTex.b - 0.5) * 0.08, (sTex.r - 0.5) * 0.11));
        surfColor *= mix(0.92, 1.08, sTex.g);
        float sss = exp(-abs(dot(N, L) + 0.08) * 5.2);
        extraEm += surfColor * vec3(0.24, 0.09, 0.06) * sss * 0.42;
        roughness = 0.48;
      } else if (uTexMode == 6) {
        // Carved ToTK Zonai Green-Jade & Sandstone Block Masonry + Glowing Emerald Circuit Engravings!
        vec2 zUv = vWorldPos.xz * 1.45 + vec2(vWorldPos.y * 0.95, vWorldPos.y * 0.65);
        vec4 zTex = texture2D(uDetailTex, zUv);
        float blockU = abs(fract(vWorldPos.x * 1.2 + vWorldPos.z * 0.6) - 0.5);
        float blockV = abs(fract(vWorldPos.y * 2.4) - 0.5);
        float mortar = smoothstep(0.43, 0.49, max(blockU, blockV));
        N = normalize(N + vec3((zTex.b - 0.5) * 0.22, (mortar - 0.2) * 0.14, (zTex.a - 0.5) * 0.24));
        surfColor = mix(surfColor * vec3(0.86, 0.93, 0.88), surfColor * 1.18, zTex.b) * (1.0 - mortar * 0.24);
        float runePulse = 0.55 + 0.45 * sin(uTime * 2.6 + vWorldPos.y * 2.0);
        extraEm += vec3(0.16, 0.84, 0.65) * zTex.a * 0.56 * runePulse;
        metallic = 0.30;
        roughness = 0.30;
      } else {
        // Woven Fabric / Natural Cloth Texture on Tunics, Capes & Banners
        vec4 cTex = texture2D(uDetailTex, vec2((vWorldPos.x + vWorldPos.z) * 3.8, vWorldPos.y * 3.8));
        surfColor *= mix(0.92, 1.08, cTex.g);
        roughness = 0.58;
      }

      float rawNdl = dot(N, L);
      float ndl = max(rawNdl, 0.0);
      float shadowVal = getShadow(vLightPos, ndl);
      // Rain wetness makes stones/metal sheen richly without flooding grass blades
      if (uWeatherRain > 0.05 && uTexMode != 2) {
        roughness = mix(roughness, 0.18, uWeatherRain * 0.68);
        surfColor *= mix(1.0, 0.84, uWeatherRain * 0.45);
      }
      // ToTK Painterly Cel-Shading: crisp two-band light terminator + ink silhouette edge crease + real cast shadows!
      float celBand = smoothstep(-0.06, 0.08, rawNdl) * 0.72 + smoothstep(0.32, 0.54, rawNdl) * 0.28;
      float smoothLambert = clamp((rawNdl + 0.18) / 1.18, 0.0, 1.0) * 0.45 + ndl * 0.55;
      float celMix = (uTexMode == 2) ? 0.0 : (uTexMode == 1) ? 0.46 : 0.82;
      float lightKey = mix(smoothLambert, celBand, celMix) * shadowVal;
      float termGlow = exp(-abs(rawNdl - 0.02) * 8.5) * shadowVal;
      extraEm += surfColor * uSunColor * termGlow * (uTexMode == 5 ? 0.26 : (uTexMode == 0 ? 0.14 : 0.06));
      vec3 hemi = mix(uGroundAmbient * 0.90, uSkyAmbient * 1.16, clamp(N.y * 0.5 + 0.5, 0.0, 1.0));
      vec3 lit = hemi + uSunColor * lightKey * 1.18;

      if (uSpecPower > 0.5) {
        vec3 H = normalize(L + V);
        float ndh = max(dot(N, H), 0.0001);
        float effPower = max(4.0, uSpecPower * mix(1.0, 1.8, 1.0 - roughness));
        float specInt = pow(ndh, effPower) * (uTexMode == 2 ? 0.95 : mix(0.28, 0.88, metallic) + uWeatherRain * 0.35) * (0.25 + 0.75 * shadowVal);
        vec3 specCol = mix(uSunColor, surfColor * 1.25 + vec3(0.25), metallic);
        lit += specCol * specInt;
      }

      for (int i = 0; i < 4; i++) {
        vec3 d = uPointPos[i] - vWorldPos;
        float distSq = dot(d, d);
        float radSq = 98.0;
        if (distSq < radSq) {
          float atten = 1.0 - distSq / radSq;
          atten *= atten;
          float pl = max(dot(N, normalize(d)), 0.15);
          lit += uPointColor[i] * (atten * pl * 1.28);
        }
      }

      float ndv = max(dot(N, V), 0.0);
      float fres = pow(max(1.0 - ndv, 0.0001), 2.7) * (uRimStrength * 1.3 + metallic * 0.35);
      vec3 rimCol = mix(uSkyAmbient * 1.48, mix(uSunColor, vec3(0.58, 0.96, 0.88), 0.45), 0.42);
      // Clean stylized silhouette edge crease on characters, monsters & armor for BotW/ToTK clarity
      float silInk = (uTexMode == 5 || uTexMode == 0 || uTexMode == 4) ? mix(0.58, 1.0, smoothstep(0.02, 0.24, ndv)) : 1.0;
      vec3 finalCol = surfColor * lit * silInk + extraEm + rimCol * fres;

      if (uFlash > 0.0) {
        finalCol = mix(finalCol, vec3(1.15, 1.05, 0.92), clamp(uFlash, 0.0, 1.0));
      }

      finalCol = acesFilm(finalCol * 1.04);

      float dist = length(uCamPos - vWorldPos);
      float fogF = clamp((dist - uFogStart) / max(1.0, uFogEnd - uFogStart), 0.0, 1.0);
      float heightMist = clamp((1.6 - vWorldPos.y) * 0.12, 0.0, 0.25) * fogF;
      finalCol = mix(finalCol, uFogColor, clamp(fogF * 0.92 + heightMist, 0.0, 0.96));

      gl_FragColor = vec4(finalCol, uAlpha);
    }
  `;

  const SKY_VS = `
    precision highp float;
    attribute vec2 aQuad;
    varying vec2 vNdc;
    void main() {
      vNdc = aQuad;
      gl_Position = vec4(aQuad, 0.9999, 1.0);
    }
  `;

  const SKY_FS = `
    precision highp float;
    varying vec2 vNdc;

    uniform mat4 uInvViewProj;
    uniform vec3 uCamPos;
    uniform float uTime;
    uniform int uRegion; // 0 = cavern/depths, 1 = sky_islands, 2 = hyrule
    uniform vec3 uSunDir;
    uniform vec3 uFogColor;
    uniform float uGloomMix;

    float hash2(vec2 p) {
      return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
    }
    float noise2(vec2 p) {
      vec2 i = floor(p);
      vec2 f = fract(p);
      f = f * f * (3.0 - 2.0 * f);
      return mix(
        mix(hash2(i), hash2(i + vec2(1.0, 0.0)), f.x),
        mix(hash2(i + vec2(0.0, 1.0)), hash2(i + vec2(1.0, 1.0)), f.x),
        f.y
      );
    }
    float fbm(vec2 p) {
      float v = 0.0;
      float a = 0.5;
      for (int i = 0; i < 4; i++) {
        v += a * noise2(p);
        p *= 2.03;
        a *= 0.5;
      }
      return v;
    }

    void main() {
      vec4 farPt = uInvViewProj * vec4(vNdc, 1.0, 1.0);
      vec3 dir = normalize(farPt.xyz / farPt.w - uCamPos);
      float y = dir.y;

      vec3 col = uFogColor;
      if (uRegion == 0) {
        // Depths / Beneath Hyrule Castle stone canopy + creeping crimson Gloom spores
        float vault = smoothstep(-0.35, 0.78, y);
        vec3 base = mix(vec3(0.02, 0.028, 0.052), vec3(0.065, 0.085, 0.145), vault);
        float mist = fbm(dir.xz * 3.5 + vec2(uTime * 0.04, uTime * 0.02));
        base += vec3(0.04, 0.17, 0.17) * mist * (1.0 - uGloomMix);
        base += vec3(0.30, 0.03, 0.10) * mist * uGloomMix;
        col = base;
      } else {
        vec3 sDir = normalize(uSunDir);
        float sunElev = clamp(sDir.y, -0.4, 1.0);
        float dayFactor = smoothstep(-0.08, 0.25, sunElev);
        float goldenHour = exp(-pow((sunElev - 0.14) / 0.16, 2.0));
        float nightFactor = 1.0 - dayFactor;
        float skyTop = clamp(y, 0.0, 1.0);

        vec3 dayZenith = (uRegion == 1) ? vec3(0.11, 0.33, 0.68) : vec3(0.13, 0.38, 0.76);
        vec3 dayHorizon = (uRegion == 1) ? vec3(0.72, 0.91, 0.99) : mix(vec3(0.68, 0.86, 0.96), uFogColor, 0.45);
        vec3 duskZenith = vec3(0.18, 0.16, 0.42);
        vec3 duskHorizon = vec3(0.95, 0.56, 0.32);
        vec3 nightZenith = vec3(0.015, 0.03, 0.085);
        vec3 nightHorizon = vec3(0.06, 0.12, 0.22);

        vec3 zenith = mix(nightZenith, mix(dayZenith, duskZenith, goldenHour * 0.65), dayFactor);
        vec3 horizon = mix(nightHorizon, mix(dayHorizon, duskHorizon, goldenHour * 0.72), dayFactor);
        zenith = mix(zenith, vec3(0.16, 0.05, 0.12), uGloomMix * 0.68);
        horizon = mix(horizon, vec3(0.46, 0.13, 0.22), uGloomMix * 0.65);

        col = mix(horizon, zenith, pow(max(skyTop, 0.0001), 0.56));

        // Night Starfield shimmer
        if (nightFactor > 0.05 && y > 0.04) {
          vec2 stUv = floor((dir.xz / max(0.12, y + 0.15)) * 140.0);
          float star = step(0.994, hash2(stUv));
          col += vec3(0.85, 0.94, 1.0) * star * nightFactor * smoothstep(0.04, 0.28, y);
        }

        float sunAmt = max(dot(dir, sDir), 0.0);
        // Atmospheric Mie scatter corona + blazing sun / soft moon disc
        vec3 coronaCol = mix(vec3(1.0, 0.84, 0.54), vec3(1.0, 0.55, 0.25), goldenHour);
        col += coronaCol * pow(max(sunAmt, 0.0001), 5.0) * (0.26 * dayFactor + 0.18 * goldenHour);
        col += mix(vec3(1.0, 0.90, 0.68), vec3(0.65, 0.82, 1.0), nightFactor) * pow(max(sunAmt, 0.0001), 24.0) * 0.52;
        col += vec3(1.0, 0.98, 0.90) * smoothstep(0.9965, 0.9993, sunAmt) * (1.28 * dayFactor + 0.35 * nightFactor);

        if (y > 0.015) {
          vec2 cUv = dir.xz / (y + 0.16) * 1.35 + vec2(uTime * 0.016, uTime * 0.007);
          float clBase = fbm(cUv);
          float clTop = fbm(cUv + vec2(0.06, 0.04));
          float clMask = smoothstep(0.45, 0.74, clBase);
          float selfShade = clamp((clBase - clTop) * 2.5 + 0.68, 0.42, 1.0);
          vec3 cloudShadow = mix(horizon * 0.85, vec3(0.48, 0.58, 0.72), 0.5);
          vec3 cloudLit = mix(vec3(1.0, 0.99, 0.97), vec3(1.0, 0.76, 0.54), goldenHour * 0.68);
          cloudLit = mix(cloudLit, vec3(0.22, 0.30, 0.46), nightFactor * 0.82);
          vec3 cloudCol = mix(cloudShadow, cloudLit, selfShade);
          col = mix(col, cloudCol, clMask * 0.80 * smoothstep(0.015, 0.22, y));
        }
        if (y <= 0.03) {
          vec2 bUv = dir.xz / max(0.08, -y + 0.15) * 1.9 + vec2(uTime * 0.025, -uTime * 0.012);
          float sea = fbm(bUv);
          float seaSun = 0.65 + 0.35 * dayFactor;
          vec3 seaCol = mix(mix(vec3(0.14, 0.20, 0.32), vec3(0.62, 0.80, 0.92), seaSun), mix(vec3(0.32, 0.40, 0.56), vec3(0.98, 0.99, 1.0), seaSun), smoothstep(0.30, 0.74, sea));
          col = mix(horizon, seaCol, smoothstep(0.03, -0.15, y));
        }
      }

      col = clamp((col * (2.51 * col + 0.03)) / (col * (2.43 * col + 0.59) + 0.14), 0.0, 1.0);
      gl_FragColor = vec4(col, 1.0);
    }
  `;

  function compileShader(gl, type, src) {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      console.error("WebGL Shader Compile Error:", gl.getShaderInfoLog(sh));
      gl.deleteShader(sh);
      return null;
    }
    return sh;
  }

  function createProgram(gl, vsSrc, fsSrc) {
    const vs = compileShader(gl, gl.VERTEX_SHADER, vsSrc);
    const fs = compileShader(gl, gl.FRAGMENT_SHADER, fsSrc);
    if (!vs || !fs) return null;
    const prog = gl.createProgram();
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      console.error("WebGL Program Link Error:", gl.getProgramInfoLog(prog));
      return null;
    }
    return prog;
  }

  class GL3DEngine {
    constructor(canvas) {
      this.canvas = canvas;
      const gl = canvas.getContext("webgl", { alpha: false, antialias: true, powerPreference: "high-performance" }) ||
                 canvas.getContext("experimental-webgl", { alpha: false, antialias: true });
      this.gl = gl;
      this.ready = Boolean(gl);
      if (!gl) return;

      this.uintExt = gl.getExtension("OES_element_index_uint");

      this.litProg = createProgram(gl, LIT_VS, LIT_FS);
      this.skyProg = createProgram(gl, SKY_VS, SKY_FS);
      this.shadowProg = createProgram(gl, SHADOW_VS, SHADOW_FS);
      if (!this.litProg || !this.skyProg) {
        this.ready = false;
        return;
      }

      this.litLoc = {
        aPos: gl.getAttribLocation(this.litProg, "aPos"),
        aNorm: gl.getAttribLocation(this.litProg, "aNorm"),
        aColor: gl.getAttribLocation(this.litProg, "aColor"),
        uViewProj: gl.getUniformLocation(this.litProg, "uViewProj"),
        uLightViewProj: gl.getUniformLocation(this.litProg, "uLightViewProj"),
        uModel: gl.getUniformLocation(this.litProg, "uModel"),
        uNormalMat: gl.getUniformLocation(this.litProg, "uNormalMat"),
        uCamPos: gl.getUniformLocation(this.litProg, "uCamPos"),
        uTint: gl.getUniformLocation(this.litProg, "uTint"),
        uEmissive: gl.getUniformLocation(this.litProg, "uEmissive"),
        uFlash: gl.getUniformLocation(this.litProg, "uFlash"),
        uAlpha: gl.getUniformLocation(this.litProg, "uAlpha"),
        uSpecPower: gl.getUniformLocation(this.litProg, "uSpecPower"),
        uRimStrength: gl.getUniformLocation(this.litProg, "uRimStrength"),
        uTime: gl.getUniformLocation(this.litProg, "uTime"),
        uTexMode: gl.getUniformLocation(this.litProg, "uTexMode"),
        uDetailTex: gl.getUniformLocation(this.litProg, "uDetailTex"),
        uShadowTex: gl.getUniformLocation(this.litProg, "uShadowTex"),
        uShadowEnabled: gl.getUniformLocation(this.litProg, "uShadowEnabled"),
        uWeatherRain: gl.getUniformLocation(this.litProg, "uWeatherRain"),
        uSunDir: gl.getUniformLocation(this.litProg, "uSunDir"),
        uSunColor: gl.getUniformLocation(this.litProg, "uSunColor"),
        uSkyAmbient: gl.getUniformLocation(this.litProg, "uSkyAmbient"),
        uGroundAmbient: gl.getUniformLocation(this.litProg, "uGroundAmbient"),
        uFogColor: gl.getUniformLocation(this.litProg, "uFogColor"),
        uFogStart: gl.getUniformLocation(this.litProg, "uFogStart"),
        uFogEnd: gl.getUniformLocation(this.litProg, "uFogEnd"),
        uPointPos: [
          gl.getUniformLocation(this.litProg, "uPointPos[0]"),
          gl.getUniformLocation(this.litProg, "uPointPos[1]"),
          gl.getUniformLocation(this.litProg, "uPointPos[2]"),
          gl.getUniformLocation(this.litProg, "uPointPos[3]")
        ],
        uPointColor: [
          gl.getUniformLocation(this.litProg, "uPointColor[0]"),
          gl.getUniformLocation(this.litProg, "uPointColor[1]"),
          gl.getUniformLocation(this.litProg, "uPointColor[2]"),
          gl.getUniformLocation(this.litProg, "uPointColor[3]")
        ]
      };

      this.shadowLoc = this.shadowProg ? {
        aPos: gl.getAttribLocation(this.shadowProg, "aPos"),
        uLightViewProj: gl.getUniformLocation(this.shadowProg, "uLightViewProj"),
        uModel: gl.getUniformLocation(this.shadowProg, "uModel")
      } : null;

      this.shadowSize = 1024;
      this.shadowSupported = false;
      this.shadowPassActive = false;
      this.lightViewProj = Mat4.create();
      if (this.shadowProg && this.shadowLoc) {
        this.shadowTex = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, this.shadowTex);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, this.shadowSize, this.shadowSize, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

        this.shadowDepth = gl.createRenderbuffer();
        gl.bindRenderbuffer(gl.RENDERBUFFER, this.shadowDepth);
        gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, this.shadowSize, this.shadowSize);

        this.shadowFbo = gl.createFramebuffer();
        gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadowFbo);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.shadowTex, 0);
        gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, this.shadowDepth);
        this.shadowSupported = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      }

      this.skyLoc = {
        aQuad: gl.getAttribLocation(this.skyProg, "aQuad"),
        uInvViewProj: gl.getUniformLocation(this.skyProg, "uInvViewProj"),
        uCamPos: gl.getUniformLocation(this.skyProg, "uCamPos"),
        uTime: gl.getUniformLocation(this.skyProg, "uTime"),
        uRegion: gl.getUniformLocation(this.skyProg, "uRegion"),
        uSunDir: gl.getUniformLocation(this.skyProg, "uSunDir"),
        uFogColor: gl.getUniformLocation(this.skyProg, "uFogColor"),
        uGloomMix: gl.getUniformLocation(this.skyProg, "uGloomMix")
      };

      this.skyVbo = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, this.skyVbo);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);

      this.detailTex = this.createDetailTexture(512);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.detailTex);

      this.meshes = {};
      this.buildPrimitiveMeshes();

      this.tmpNormalMat = new Float32Array(9);
      this.stack = new MatrixStack();
    }

    createDetailTexture(sz = 256) {
      const gl = this.gl;
      const data = new Uint8Array(sz * sz * 4);
      const h2 = (ix, iy, period, seed) => {
        const px = ((ix % period) + period) % period;
        const py = ((iy % period) + period) % period;
        const s = Math.sin(px * 127.1 + py * 311.7 + seed * 74.7) * 43758.5453123;
        return s - Math.floor(s);
      };
      const pNoise = (u, v, period, seed) => {
        const x = u * period;
        const y = v * period;
        const ix = Math.floor(x);
        const iy = Math.floor(y);
        const fx = x - ix;
        const fy = y - iy;
        const ux = fx * fx * (3 - 2 * fx);
        const uy = fy * fy * (3 - 2 * fy);
        const a = h2(ix, iy, period, seed);
        const b = h2(ix + 1, iy, period, seed);
        const c = h2(ix, iy + 1, period, seed);
        const d = h2(ix + 1, iy + 1, period, seed);
        return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
      };
      for (let y = 0; y < sz; y++) {
        const v = y / sz;
        for (let x = 0; x < sz; x++) {
          const u = x / sz;
          // Organic tileable multi-octave grass/turf blades & meadow clover variation (R)
          const grass =
            pNoise(u, v, 8, 1.1) * 0.48 +
            pNoise(u, v, 16, 2.3) * 0.30 +
            pNoise(u, v, 32, 3.7) * 0.22;
          // Organic pore/weave/leather micro-grain without regular waffle aliasing (G)
          const weave =
            pNoise(u, v, 12, 4.9) * 0.40 +
            pNoise(u, v, 24, 6.2) * 0.35 +
            pNoise(u, v, 48, 7.5) * 0.25;
          // Craggy fractured cliff stone relief bump (B)
          const st1 = pNoise(u, v, 6, 8.1);
          const st2 = pNoise(u, v, 14, 9.4);
          const st3 = pNoise(u, v, 28, 10.8);
          const stone = Math.pow(st1 * 0.55 + st2 * 0.30 + st3 * 0.15, 0.92);
          // Carved Tears of the Kingdom Zonai geometric swirl circuit pattern (A)
          const gu = (u * 4) % 1;
          const gv = (v * 4) % 1;
          const ring = Math.hypot(gu - 0.5, gv - 0.5);
          const circuit =
            (Math.abs(ring - 0.34) < 0.045 || Math.abs(ring - 0.16) < 0.035 || (Math.abs(gu - 0.5) < 0.03 && gv > 0.5) || (Math.abs(gv - 0.5) < 0.03 && gu < 0.5))
              ? 1.0
              : 0.0;
          const off = (y * sz + x) * 4;
          data[off] = Math.max(0, Math.min(255, Math.round(grass * 255)));
          data[off + 1] = Math.max(0, Math.min(255, Math.round(weave * 255)));
          data[off + 2] = Math.max(0, Math.min(255, Math.round(stone * 255)));
          data[off + 3] = Math.max(0, Math.min(255, Math.round(circuit * 255)));
        }
      }
      const tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, sz, sz, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.generateMipmap(gl.TEXTURE_2D);
      return tex;
    }

    uploadMesh(builder) {
      const gl = this.gl;
      const vbo = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(builder.verts), gl.STATIC_DRAW);

      const use32 = Boolean(this.uintExt) && builder.verts.length / 9 > 65535;
      const ibo = gl.createBuffer();
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo);
      gl.bufferData(
        gl.ELEMENT_ARRAY_BUFFER,
        use32 ? new Uint32Array(builder.indices) : new Uint16Array(builder.indices),
        gl.STATIC_DRAW
      );
      return {
        vbo,
        ibo,
        count: builder.indices.length,
        indexType: use32 ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT
      };
    }

    createDynamicMesh() {
      const gl = this.gl;
      return { vbo: gl.createBuffer(), ibo: gl.createBuffer(), count: 0, indexType: gl.UNSIGNED_SHORT, dynamic: true };
    }

    updateDynamicMesh(mesh, builder) {
      const gl = this.gl;
      gl.bindBuffer(gl.ARRAY_BUFFER, mesh.vbo);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(builder.verts), gl.DYNAMIC_DRAW);
      const use32 = Boolean(this.uintExt) && builder.verts.length / 9 > 65535;
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, mesh.ibo);
      gl.bufferData(
        gl.ELEMENT_ARRAY_BUFFER,
        use32 ? new Uint32Array(builder.indices) : new Uint16Array(builder.indices),
        gl.DYNAMIC_DRAW
      );
      mesh.count = builder.indices.length;
      mesh.indexType = use32 ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT;
    }

    buildPrimitiveMeshes() {
      const mk = (fn) => {
        const b = new MeshBuilder();
        fn(b);
        return this.uploadMesh(b);
      };
      this.meshes.box = mk((b) => b.addBox(0.5, 0.5, 0.5));
      this.meshes.sphere = mk((b) => b.addSphere(0.5, 30, 20));
      this.meshes.sphereLow = mk((b) => b.addSphere(0.5, 16, 11));
      this.meshes.capsule = mk((b) => b.addCapsule(0.28, 0.5, 22));
      this.meshes.cyl = mk((b) => b.addCylinder(0.5, 0.5, 1.0, 24));
      this.meshes.cone = mk((b) => b.addCylinder(0.0, 0.5, 1.0, 20));
      this.meshes.prism = mk((b) => b.addCylinder(0.0, 0.5, 1.0, 6));
      this.meshes.torus = mk((b) => b.addTorus(0.5, 0.06, 32, 12));
      this.meshes.boulder = mk((b) => b.addBoulder(0.5, 1.7));
      this.meshes.foliage = mk((b) => b.addFoliageCluster(0.56));
      this.meshes.grassTuft = mk((b) => b.addGrassTuft());
      this.meshes.bush = mk((b) => b.addBushCluster());
      this.meshes.glowShroom = mk((b) => b.addDepthsMushroom());
      this.meshes.blossom = mk((b) => b.addBlossomCluster());
      this.meshes.horn = mk((b) => b.addCurvedHorn(0.12, 0.58, 0.28));
      this.meshes.snout = mk((b) => b.addBeastSnout());
      this.meshes.palmFrond = mk((b) => b.addPalmFrond());
      this.meshes.roofGable = mk((b) => b.addRoofGable());
      this.meshes.castleTower = mk((b) => b.addCastleTower());
      this.meshes.zonaiFan = mk((b) => b.addZonaiFan());
      this.meshes.zonaiWheel = mk((b) => b.addZonaiWheel());
      this.meshes.zonaiWing = mk((b) => b.addZonaiWing());
      this.meshes.zonaiStick = mk((b) => b.addZonaiStick());
      this.meshes.zonaiEmitter = mk((b) => b.addZonaiEmitter());
      this.meshes.zonaiBalloon = mk((b) => b.addZonaiBalloon());
      this.meshes.zonaiSled = mk((b) => b.addZonaiSled());
      this.meshes.lightShaft = mk((b) => b.addLightShaft());
      this.meshes.stepPyramid = mk((b) => b.addStepPyramid());
      this.meshes.caveArch = mk((b) => b.addCaveArch());
      this.meshes.heavyClub = mk((b) => b.addHeavyClub());
      this.meshes.scimitar = mk((b) => b.addScimitar());
      this.meshes.roundShield = mk((b) => b.addRoundShield());
      this.meshes.swordBlade = mk((b) => b.addSwordBlade());
      this.meshes.masterSword = mk((b) => b.addTotKMasterSword());
      this.meshes.hylianShield = mk((b) => b.addHylianShield());
      this.meshes.heroBow = mk((b) => b.addHeroBow());
      this.meshes.arrow = mk((b) => b.addArrow());
      this.meshes.gloomKatana = mk((b) => b.addGloomKatana());
      this.meshes.shrineArch = mk((b) => b.addTotKShrineArch());
      this.meshes.wing = mk((b) => b.addWingPanel());
      this.meshes.disc = mk((b) => b.addDisc(0.5, 18));
      this.meshes.diamond = mk((b) => {
        b.addCylinder(0.0, 0.36, 0.55, 6, 1, 1, 1);
        const seg = 6;
        const base = b.verts.length / 9;
        const cBot = b.addVertex(0, -0.82, 0, 0, -1, 0, 1, 1, 1);
        for (let i = 0; i <= seg; i++) {
          const th = (i / seg) * Math.PI * 2;
          const ct = Math.cos(th), st = Math.sin(th);
          b.addVertex(ct * 0.36, -0.275, st * 0.36, ct * 0.7, -0.7, st * 0.7, 1, 1, 1);
        }
        for (let i = 1; i <= seg; i++) {
          b.addTri(cBot, base + i, base + i + 1);
        }
      });
    }

    beginShadowPass(lightViewProj) {
      if (!this.shadowSupported) return false;
      const gl = this.gl;
      this.shadowPassActive = true;
      this.lightViewProj.set(lightViewProj);
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadowFbo);
      gl.viewport(0, 0, this.shadowSize, this.shadowSize);
      gl.disable(gl.BLEND);
      gl.enable(gl.DEPTH_TEST);
      gl.depthMask(true);
      gl.clearColor(1, 1, 1, 1);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.disableVertexAttribArray(this.litLoc.aPos);
      gl.disableVertexAttribArray(this.litLoc.aNorm);
      gl.disableVertexAttribArray(this.litLoc.aColor);
      gl.useProgram(this.shadowProg);
      gl.enableVertexAttribArray(this.shadowLoc.aPos);
      gl.uniformMatrix4fv(this.shadowLoc.uLightViewProj, false, this.lightViewProj);
      return true;
    }

    endShadowPass(width, height) {
      if (!this.shadowPassActive) return;
      const gl = this.gl;
      this.shadowPassActive = false;
      gl.disableVertexAttribArray(this.shadowLoc.aPos);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, gl.drawingBufferWidth || width, gl.drawingBufferHeight || height);
      gl.clearColor(0.027, 0.043, 0.063, 1.0);
      gl.enable(gl.BLEND);
    }

    drawMesh(mesh, modelMat, opts = {}) {
      if (!mesh || mesh.count === 0) return;
      const gl = this.gl;
      if (this.shadowPassActive) {
        if ((opts.alpha ?? 1.0) < 0.72) return;
        const sloc = this.shadowLoc;
        gl.bindBuffer(gl.ARRAY_BUFFER, mesh.vbo);
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, mesh.ibo);
        gl.vertexAttribPointer(sloc.aPos, 3, gl.FLOAT, false, 36, 0);
        gl.uniformMatrix4fv(sloc.uModel, false, modelMat);
        gl.drawElements(gl.TRIANGLES, mesh.count, mesh.indexType, 0);
        return;
      }
      const loc = this.litLoc;

      gl.bindBuffer(gl.ARRAY_BUFFER, mesh.vbo);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, mesh.ibo);
      gl.vertexAttribPointer(loc.aPos, 3, gl.FLOAT, false, 36, 0);
      gl.vertexAttribPointer(loc.aNorm, 3, gl.FLOAT, false, 36, 12);
      gl.vertexAttribPointer(loc.aColor, 3, gl.FLOAT, false, 36, 24);

      gl.uniformMatrix4fv(loc.uModel, false, modelMat);
      Mat4.normalMat3(this.tmpNormalMat, modelMat);
      gl.uniformMatrix3fv(loc.uNormalMat, false, this.tmpNormalMat);

      const tint = opts.tint ? hexToRgb(opts.tint) : [1, 1, 1];
      const em = opts.emissive ? hexToRgb(opts.emissive) : [0, 0, 0];
      const emMul = opts.emissiveIntensity ?? 1.0;

      gl.uniform3f(loc.uTint, tint[0], tint[1], tint[2]);
      gl.uniform3f(loc.uEmissive, em[0] * emMul, em[1] * emMul, em[2] * emMul);
      gl.uniform1f(loc.uFlash, opts.flash || 0);
      gl.uniform1f(loc.uAlpha, opts.alpha ?? 1.0);
      gl.uniform1f(loc.uSpecPower, opts.specPower ?? 24.0);
      gl.uniform1f(loc.uRimStrength, opts.rim ?? 0.35);
      gl.uniform1i(loc.uTexMode, opts.texMode || 0);
      if (loc.uDetailTex) {
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, this.detailTex);
        gl.uniform1i(loc.uDetailTex, 0);
      }

      if (opts.doubleSided) gl.disable(gl.CULL_FACE);
      gl.drawElements(gl.TRIANGLES, mesh.count, mesh.indexType, 0);
      if (opts.doubleSided) gl.enable(gl.CULL_FACE);
    }
  }

  window.ZeldaGL3D = {
    Mat4,
    MatrixStack,
    MeshBuilder,
    GL3DEngine,
    hexToRgb
  };
})();
