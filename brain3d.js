// Tactile sculptural glossy 3D pink brain renderer — zero cartoon eyes,
// organic winding 3D gyri ribbons, deep sulci AO, silicone specular highlights,
// soft-body spring squish, drag-to-rotate, stage neural glow & synaptic pulses.
(function () {
  class SquishyBrain3D {
    constructor(canvas) {
      this.cv = canvas;
      this.ctx = canvas.getContext("2d");
      this.w = 500;
      this.h = 380;
      this.dpr = Math.min(2, window.devicePixelRatio || 1);

      // Soft-body spring physics
      this.scaleX = 1;
      this.scaleY = 1;
      this.velX = 0;
      this.velY = 0;
      this.rotY = 0.08;
      this.rotX = -0.06;
      this.velRotY = 0;
      this.velRotX = 0;
      this.tilt = 0;
      this.velTilt = 0;

      // Neural stage 0..4 (smoothly interpolated)
      this.stage = 0;
      this.stageSmooth = 0;
      this.time = 0;
      this.pulseEnergy = 0;
      this.learnEnergy = 0;

      this.dragging = false;
      this.lastPtr = null;

      // Moveable body: offset from home + velocity (px, px/s)
      this.ox = 0; this.oy = 0;
      this.vx = 0; this.vy = 0;
      this.hopY = 0; this.hopV = 0;
      this.held = false;        // pointer is down on the brain
      this.moved = false;       // pointer travelled enough to count as a drag
      this.grabLocal = { x: 0, y: 0 };
      this.ptr = null;          // current pointer (canvas px)
      this.ptrTarget = null;    // where the grabbed point should be
      this.trail = [];          // recent pointer samples for flick velocity
      this.hist = [];           // recent center positions for acceleration
      this.prevAcc = { x: 0, y: 0 };
      this.pokeHold = null;     // {x, y} local normalized while pressing
      this.ripples = [];
      this.sparks = [];
      this.hoverLast = null;
      this.soundOn = false;
      this.interacted = false;
      this.onInteract = null;
      this.cols = 13; this.rows = 11;
      this.grid = [];
      for (let j = 0; j < this.rows; j++) {
        for (let i = 0; i < this.cols; i++) {
          this.grid.push({
            rx: (i / (this.cols - 1) - 0.5) * 2.8,
            ry: (j / (this.rows - 1) - 0.5) * 2.4,
            dx: 0, dy: 0, vx: 0, vy: 0
          });
        }
      }
      this.R = 150;
      this.homeX = 250; this.homeY = 180;

      this.nodes = this._buildCorticalNodes();
      this.ribbons = this._buildGyriRibbons();
      this.synapses = this._buildSynapses();

      this._bindEvents();
      this.resize();
    }

    // Build plump 3D volumetric cortical lobes forming an unmistakable anatomical-sculptural brain silhouette
    _buildCorticalNodes() {
      const nodes = [];
      const addHemi = (side) => {
        // Outer scalloped perimeter + plump frontal/parietal/temporal/occipital gyri
        const specs = [
          // Top crown & frontal
          { x: 0.20, y: -0.78, z: 0.10, rx: 0.28, ry: 0.22, rz: 0.24 },
          { x: 0.48, y: -0.72, z: 0.04, rx: 0.30, ry: 0.23, rz: 0.24 },
          { x: 0.74, y: -0.52, z: -0.02, rx: 0.29, ry: 0.24, rz: 0.24 },
          // Temporal & outer cheek
          { x: 0.90, y: -0.20, z: -0.04, rx: 0.27, ry: 0.25, rz: 0.24 },
          { x: 0.92, y: 0.14, z: -0.02, rx: 0.27, ry: 0.25, rz: 0.24 },
          { x: 0.78, y: 0.44, z: 0.02, rx: 0.29, ry: 0.23, rz: 0.24 },
          // Base & cerebellum tuck
          { x: 0.50, y: 0.64, z: 0.06, rx: 0.28, ry: 0.21, rz: 0.24 },
          { x: 0.22, y: 0.68, z: 0.12, rx: 0.26, ry: 0.19, rz: 0.22 },
          // Mid-depth sculptural ridges
          { x: 0.30, y: -0.50, z: 0.44, rx: 0.34, ry: 0.23, rz: 0.26 },
          { x: 0.60, y: -0.34, z: 0.38, rx: 0.33, ry: 0.23, rz: 0.26 },
          { x: 0.28, y: -0.14, z: 0.62, rx: 0.36, ry: 0.24, rz: 0.28 },
          { x: 0.64, y: 0.02, z: 0.44, rx: 0.34, ry: 0.24, rz: 0.26 },
          { x: 0.32, y: 0.22, z: 0.58, rx: 0.35, ry: 0.23, rz: 0.28 },
          { x: 0.56, y: 0.38, z: 0.36, rx: 0.32, ry: 0.22, rz: 0.25 },
          // Upper-front high gloss crown folds
          { x: 0.42, y: -0.26, z: 0.66, rx: 0.30, ry: 0.20, rz: 0.25 },
          { x: 0.44, y: 0.08, z: 0.68, rx: 0.31, ry: 0.21, rz: 0.25 },
          // Rear depth volume so 3D rotation feels solid
          { x: 0.36, y: -0.20, z: -0.36, rx: 0.38, ry: 0.34, rz: 0.28 },
          { x: 0.50, y: 0.18, z: -0.34, rx: 0.36, ry: 0.30, rz: 0.28 }
        ];
        specs.forEach((s, i) => {
          nodes.push({
            side,
            x: s.x * side,
            y: s.y,
            z: s.z,
            rx: s.rx,
            ry: s.ry,
            phase: i * 0.72 + (side > 0 ? 1.7 : 0)
          });
        });
      };
      addHemi(-1);
      addHemi(1);
      return nodes;
    }

    // Winding serpentine 3D cortical sulci curves for authentic glossy brain folds
    _buildGyriRibbons() {
      const ribbons = [];
      const makeSide = (s) => [
        // Frontal serpentine fold
        [
          { x: 0.14 * s, y: -0.56, z: 0.58 },
          { x: 0.36 * s, y: -0.62, z: 0.52 },
          { x: 0.54 * s, y: -0.44, z: 0.54 },
          { x: 0.34 * s, y: -0.30, z: 0.70 },
          { x: 0.16 * s, y: -0.34, z: 0.68 }
        ],
        // Central parietal S-curve
        [
          { x: 0.14 * s, y: -0.10, z: 0.74 },
          { x: 0.42 * s, y: -0.18, z: 0.72 },
          { x: 0.68 * s, y: -0.06, z: 0.54 },
          { x: 0.58 * s, y: 0.16, z: 0.58 },
          { x: 0.28 * s, y: 0.12, z: 0.74 }
        ],
        // Temporal lower loop
        [
          { x: 0.18 * s, y: 0.34, z: 0.66 },
          { x: 0.46 * s, y: 0.28, z: 0.64 },
          { x: 0.74 * s, y: 0.34, z: 0.42 },
          { x: 0.54 * s, y: 0.54, z: 0.44 },
          { x: 0.26 * s, y: 0.50, z: 0.54 }
        ],
        // Outer lateral fold
        [
          { x: 0.72 * s, y: -0.42, z: 0.30 },
          { x: 0.86 * s, y: -0.16, z: 0.26 },
          { x: 0.80 * s, y: 0.14, z: 0.30 }
        ]
      ];
      ribbons.push(...makeSide(-1), ...makeSide(1));
      return ribbons;
    }

    _buildSynapses() {
      return Array.from({ length: 18 }, (_, i) => ({
        ribbonIdx: i % 8,
        t: (i * 0.19) % 1,
        speed: 0.28 + (i % 5) * 0.09,
        size: 2.5 + (i % 3) * 1.1,
        phase: i * 1.1
      }));
    }

    _bindEvents() {
      const getPt = (e) => {
        const rect = this.cv.getBoundingClientRect();
        const t = (e.touches && e.touches[0]) || (e.changedTouches && e.changedTouches[0]) || e;
        return { x: t.clientX - rect.left, y: t.clientY - rect.top };
      };
      const markInteracted = () => {
        if (!this.interacted) {
          this.interacted = true;
          if (this.onInteract) this.onInteract();
        }
      };
      const onDown = (e) => {
        const pt = getPt(e);
        if (!this._hitBrain(pt)) return;
        if (e.cancelable && e.type === "touchstart") e.preventDefault();
        this._ensureAudio();
        const c = this._center();
        this.held = true;
        this.moved = false;
        this.dragging = false;
        this.ptr = pt;
        this.downPt = pt;
        this.downTime = performance.now();
        this.grabLocal = { x: pt.x - c.x, y: pt.y - c.y };
        this.ptrTarget = { x: pt.x, y: pt.y };
        this.trail = [{ x: pt.x, y: pt.y, t: performance.now() }];
        this.vx *= 0.2; this.vy *= 0.2;
        // Poke: indent the exact spot pressed
        this.pokeHold = { x: (pt.x - c.x) / this.R, y: (pt.y - c.y) / this.R };
        this._dent(this.pokeHold, 1.0);
        this.squish(1.07, 0.93, 0);
        this.pulseEnergy = Math.max(this.pulseEnergy, 0.7);
        this._spawnSparks(pt.x, pt.y, 7);
        this._sound("poke");
        markInteracted();
        try { this.cv.setPointerCapture && e.pointerId != null && this.cv.setPointerCapture(e.pointerId); } catch (_) {}
      };
      const onMove = (e) => {
        const pt = getPt(e);
        if (this.held) {
          if (e.cancelable && e.type === "touchmove") e.preventDefault();
          this.ptr = pt;
          this.ptrTarget = { x: pt.x, y: pt.y };
          const now = performance.now();
          this.trail.push({ x: pt.x, y: pt.y, t: now });
          while (this.trail.length > 2 && now - this.trail[0].t > 120) this.trail.shift();
          const dist = Math.hypot(pt.x - this.downPt.x, pt.y - this.downPt.y);
          if (!this.moved && dist > 6) {
            this.moved = true;
            this.dragging = true;
            this.pokeHold = null;
          }
          return;
        }
        // Hover swish: quick mouse travel across the brain sends a ripple + lime trail
        const last = this.hoverLast;
        const now = performance.now();
        this.hoverLast = { x: pt.x, y: pt.y, t: now };
        if (!last) return;
        const dt = Math.max(0.008, (now - last.t) / 1000);
        const dx = pt.x - last.x, dy = pt.y - last.y;
        const speed = Math.hypot(dx, dy) / dt;
        if (speed > 260 && this._hitBrain(pt, 1.05)) {
          const c = this._center();
          const amp = Math.min(1.4, speed / 1400);
          this.ripples.push({
            x: (pt.x - c.x) / this.R, y: (pt.y - c.y) / this.R,
            age: 0, amp: 9 * amp, dirx: dx, diry: dy
          });
          if (this.ripples.length > 14) this.ripples.shift();
          // push folds along the swish direction near the cursor
          const lx = (pt.x - c.x) / this.R, ly = (pt.y - c.y) / this.R;
          for (const g of this.grid) {
            const d = Math.hypot(g.rx + g.dx / this.R - lx, g.ry + g.dy / this.R - ly);
            const w = Math.exp(-(d * d) / 0.22);
            g.vx += (dx / dt) * 0.05 * w * amp;
            g.vy += (dy / dt) * 0.05 * w * amp;
          }
          this._spawnSparks(pt.x, pt.y, 2, dx, dy);
          this.pulseEnergy = Math.max(this.pulseEnergy, 0.35 + 0.3 * amp);
          markInteracted();
        }
      };
      const onUp = () => {
        if (!this.held) return;
        const wasDrag = this.moved;
        this.held = false;
        this.dragging = false;
        this.pokeHold = null;
        if (wasDrag) {
          // Flick: release velocity from the last ~100ms of pointer motion
          const tr = this.trail;
          if (tr.length >= 2) {
            const a0 = tr[0], a1 = tr[tr.length - 1];
            const dt = Math.max(0.016, (a1.t - a0.t) / 1000);
            let fx = (a1.x - a0.x) / dt, fy = (a1.y - a0.y) / dt;
            if (performance.now() - a1.t > 90) { fx = 0; fy = 0; }
            const sp = Math.hypot(fx, fy);
            const max = 2600;
            if (sp > max) { fx *= max / sp; fy *= max / sp; }
            this.vx = fx * 0.92;
            this.vy = fy * 0.92;
            if (sp > 500) {
              this._sound("flick");
              // stretch along the throw
              this._stretchImpulse(fx, fy, Math.min(1, sp / 1800));
            }
          }
        } else {
          // Release poke: rebound with a dampened jello oscillation
          const c = this._center();
          const pk = this.downPt;
          const lx = (pk.x - c.x) / this.R, ly = (pk.y - c.y) / this.R;
          for (const g of this.grid) {
            const ddx = g.rx - lx, ddy = g.ry - ly;
            const d = Math.hypot(ddx, ddy) || 0.001;
            const w = Math.exp(-(d * d) / 0.35);
            g.vx += (ddx / d) * 520 * w;
            g.vy += (ddy / d) * 520 * w;
          }
          this.velY -= 2.2;
          this.velX += 1.6;
          this._addRipple(lx, ly, 10);
          this._spawnSparks(pk.x, pk.y, 9);
          this.pulseEnergy = 1;
          this._sound("boing");
        }
        this.trail = [];
      };

      this.cv.style.touchAction = "none";
      this.cv.addEventListener("mousedown", onDown);
      window.addEventListener("mousemove", onMove);
      window.addEventListener("mouseup", onUp);
      this.cv.addEventListener("touchstart", onDown, { passive: false });
      window.addEventListener("touchmove", onMove, { passive: false });
      window.addEventListener("touchend", onUp);
      this.cv.addEventListener("mouseleave", () => { this.hoverLast = null; });
    }

    _center() {
      return {
        x: this.homeX + this.ox,
        y: this.homeY + this.oy + this.hopY + Math.sin(this.time * 1.7) * 4.5
      };
    }

    _hitBrain(pt, mult = 1) {
      const c = this._center();
      const nx = (pt.x - c.x) / (this.R * 1.2 * mult);
      const ny = (pt.y - c.y) / (this.R * 1.0 * mult);
      return nx * nx + ny * ny <= 1;
    }

    _dent(local, strength) {
      for (const g of this.grid) {
        const ddx = g.rx - local.x, ddy = g.ry - local.y;
        const d2 = ddx * ddx + ddy * ddy;
        const w = Math.exp(-d2 / 0.30);
        // push the pressed spot inward (away from viewer ~ toward brain centre) and flatten around it
        g.vx += -local.x * 0 + (0 - g.rx) * 60 * w * strength * 0.0;
        const d = Math.sqrt(d2) || 0.001;
        // radial squeeze toward the poke point
        g.vx += (-ddx / d) * 0; 
        g.dx += (local.x - g.rx) * 0.10 * w * strength;
        g.dy += (local.y - g.ry) * 0.10 * w * strength;
      }
      this._addRipple(local.x, local.y, 6 * strength);
    }

    _addRipple(lx, ly, amp) {
      this.ripples.push({ x: lx, y: ly, age: 0, amp, dirx: 0, diry: 0 });
      if (this.ripples.length > 14) this.ripples.shift();
    }

    _stretchImpulse(fx, fy, k) {
      const sp = Math.hypot(fx, fy) || 1;
      const ux = fx / sp, uy = fy / sp;
      for (const g of this.grid) {
        const along = g.rx * ux + g.ry * uy;
        g.vx += ux * along * 260 * k;
        g.vy += uy * along * 260 * k;
      }
    }

    _spawnSparks(x, y, n, dx = 0, dy = 0) {
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = 30 + Math.random() * 90;
        this.sparks.push({
          x, y,
          vx: Math.cos(a) * sp - dx * 0.15,
          vy: Math.sin(a) * sp - dy * 0.15,
          life: 1,
          size: 1.6 + Math.random() * 2.2
        });
      }
      if (this.sparks.length > 90) this.sparks.splice(0, this.sparks.length - 90);
    }

    setSound(on) {
      this.soundOn = !!on;
      if (this.soundOn) { this._ensureAudio(); this._sound("poke"); }
    }

    _ensureAudio() {
      if (this.audioCtx) {
        if (this.audioCtx.state === "suspended") this.audioCtx.resume().catch(() => {});
        return;
      }
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (AC) this.audioCtx = new AC();
      } catch (_) {}
    }

    _sound(kind) {
      if (!this.soundOn || !this.audioCtx) return;
      const ac = this.audioCtx;
      const t = ac.currentTime;
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      const filt = ac.createBiquadFilter();
      filt.type = "lowpass";
      filt.frequency.value = 900;
      osc.type = "sine";
      if (kind === "boing") {
        osc.frequency.setValueAtTime(150, t);
        osc.frequency.exponentialRampToValueAtTime(320, t + 0.07);
        osc.frequency.exponentialRampToValueAtTime(120, t + 0.26);
        gain.gain.setValueAtTime(0.0001, t);
        gain.gain.exponentialRampToValueAtTime(0.22, t + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.32);
        osc.stop(t + 0.34);
      } else if (kind === "wall") {
        osc.frequency.setValueAtTime(190, t);
        osc.frequency.exponentialRampToValueAtTime(80, t + 0.16);
        gain.gain.setValueAtTime(0.0001, t);
        gain.gain.exponentialRampToValueAtTime(0.16, t + 0.01);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
        osc.stop(t + 0.22);
      } else if (kind === "flick") {
        osc.type = "triangle";
        osc.frequency.setValueAtTime(420, t);
        osc.frequency.exponentialRampToValueAtTime(160, t + 0.18);
        gain.gain.setValueAtTime(0.0001, t);
        gain.gain.exponentialRampToValueAtTime(0.08, t + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
        osc.stop(t + 0.22);
      } else if (kind === "happy") {
        osc.frequency.setValueAtTime(260, t);
        osc.frequency.exponentialRampToValueAtTime(520, t + 0.12);
        osc.frequency.exponentialRampToValueAtTime(300, t + 0.3);
        gain.gain.setValueAtTime(0.0001, t);
        gain.gain.exponentialRampToValueAtTime(0.14, t + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.34);
        osc.stop(t + 0.36);
      } else {
        osc.frequency.setValueAtTime(240, t);
        osc.frequency.exponentialRampToValueAtTime(110, t + 0.14);
        gain.gain.setValueAtTime(0.0001, t);
        gain.gain.exponentialRampToValueAtTime(0.18, t + 0.012);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
        osc.stop(t + 0.2);
      }
      osc.connect(filt);
      filt.connect(gain);
      gain.connect(ac.destination);
      osc.start(t);
    }

    // Joyful squish-hop + synapse burst (guess, teach, unlock, live buy)
    hop(strength = 1) {
      this.hopV -= 260 * strength;
      this.squish(0.90, 1.14, 0);
      this.pulseEnergy = 1;
      this._addRipple(0, 0.2, 12 * strength);
      const c = this._center();
      this._spawnSparks(c.x, c.y, Math.round(16 * strength));
      for (const g of this.grid) {
        g.vy += (Math.random() - 0.5) * 40;
      }
      this._sound("happy");
    }

    _sampleDef(nx, ny) {
      const cols = this.cols, rows = this.rows;
      let u = (nx / 2.8 + 0.5) * (cols - 1);
      let v = (ny / 2.4 + 0.5) * (rows - 1);
      u = Math.max(0, Math.min(cols - 1.001, u));
      v = Math.max(0, Math.min(rows - 1.001, v));
      const i = Math.floor(u), j = Math.floor(v);
      const fu = u - i, fv = v - j;
      const g = this.grid;
      const a = g[j * cols + i], b = g[j * cols + i + 1];
      const c = g[(j + 1) * cols + i], d = g[(j + 1) * cols + i + 1];
      return {
        dx: (a.dx * (1 - fu) + b.dx * fu) * (1 - fv) + (c.dx * (1 - fu) + d.dx * fu) * fv,
        dy: (a.dy * (1 - fu) + b.dy * fu) * (1 - fv) + (c.dy * (1 - fu) + d.dy * fu) * fv
      };
    }

    _stepSoft(dt) {
      const g = this.grid, cols = this.cols, rows = this.rows;
      const R = this.R;
      // substeps for stability
      const steps = 2;
      const h = dt / steps;
      for (let s = 0; s < steps; s++) {
        const ax = new Float32Array(g.length), ay = new Float32Array(g.length);
        for (let j = 0; j < rows; j++) {
          for (let i = 0; i < cols; i++) {
            const k = j * cols + i;
            const p = g[k];
            let fx = -p.dx * 46 - p.vx * 4.2;
            let fy = -p.dy * 46 - p.vy * 4.2;
            // neighbour coupling propagates wobble waves through the folds
            const nb = [];
            if (i > 0) nb.push(g[k - 1]);
            if (i < cols - 1) nb.push(g[k + 1]);
            if (j > 0) nb.push(g[k - cols]);
            if (j < rows - 1) nb.push(g[k + cols]);
            for (const q of nb) {
              fx += (q.dx - p.dx) * 38;
              fy += (q.dy - p.dy) * 38;
            }
            ax[k] = fx; ay[k] = fy;
          }
        }
        for (let k = 0; k < g.length; k++) {
          const p = g[k];
          p.vx += ax[k] * h;
          p.vy += ay[k] * h;
          p.dx += p.vx * h;
          p.dy += p.vy * h;
        }
      }

      // Inertia: when the body accelerates, the lobes lag behind (trailing stretch)
      const acc = this.prevAcc;
      const lag = 0.020;
      for (const p of g) {
        const outer = 0.55 + 0.45 * Math.min(1.3, Math.hypot(p.rx, p.ry));
        p.vx += -acc.x * lag * outer * 60 * dt;
        p.vy += -acc.y * lag * outer * 60 * dt;
      }

      // Drag: grabbed spot is pulled toward the pointer, far lobes follow late
      if (this.held && this.moved && this.ptrTarget) {
        const c = this._center();
        const gx = this.grabLocal.x / R, gy = this.grabLocal.y / R;
        // how far the pointer is ahead of where the grabbed material currently sits
        const def = this._sampleDef(gx, gy);
        const curX = c.x + this.grabLocal.x + def.dx;
        const curY = c.y + this.grabLocal.y + def.dy;
        let px = this.ptrTarget.x - curX;
        let py = this.ptrTarget.y - curY;
        const pl = Math.hypot(px, py);
        const maxPull = R * 0.55;
        if (pl > maxPull) { px *= maxPull / pl; py *= maxPull / pl; }
        for (const p of g) {
          const d = Math.hypot(p.rx - gx, p.ry - gy);
          const w = Math.exp(-(d * d) / 0.55) * 1.35;
          p.vx += px * 34 * w * dt;
          p.vy += py * 34 * w * dt;
        }
      }

      // Stretch along the drag: leading side reaches toward the pointer, trailing lobes lag
      if (this.held && this.moved && this.ptrTarget) {
        const c = this._center();
        let lx = this.ptrTarget.x - (c.x + this.grabLocal.x);
        let ly = this.ptrTarget.y - (c.y + this.grabLocal.y);
        // blend with body velocity so a steady drag still stretches along travel
        lx += this.vx * 0.16;
        ly += this.vy * 0.16;
        const ll = Math.hypot(lx, ly);
        if (ll > 4) {
          const ux = lx / ll, uy = ly / ll;
          const amt = Math.min(0.85, ll / (R * 0.9));
          for (const p of g) {
            const along = p.rx * ux + p.ry * uy;
            const tx = ux * along * amt * R * 0.72;
            const ty = uy * along * amt * R * 0.72;
            // perpendicular pinch so volume feels conserved
            const px = -uy, py = ux;
            const perp = p.rx * px + p.ry * py;
            const qx = px * perp * amt * R * -0.22;
            const qy = py * perp * amt * R * -0.22;
            p.vx += ((tx + qx) - p.dx) * 22 * dt;
            p.vy += ((ty + qy) - p.dy) * 22 * dt;
          }
        }
      }

      // Held poke keeps the dent pressed in
      if (this.pokeHold) {
        const pk = this.pokeHold;
        for (const p of g) {
          const d2 = (p.rx - pk.x) ** 2 + (p.ry - pk.y) ** 2;
          const w = Math.exp(-d2 / 0.28);
          p.vx += (pk.x - p.rx) * R * 28 * w * dt;
          p.vy += (pk.y - p.ry) * R * 28 * w * dt;
          // slight bulge outward on the far side (volume preservation feel)
          const far = Math.exp(-(((p.rx + pk.x) ** 2 + (p.ry + pk.y) ** 2) / 0.5));
          p.vx += p.rx * R * 1.6 * far * dt;
          p.vy += p.ry * R * 1.6 * far * dt;
        }
      }

      // Travelling ripple waves
      for (const rp of this.ripples) rp.age += dt;
      this.ripples = this.ripples.filter((rp) => rp.age < 1.3);
      if (this.ripples.length) {
        for (const p of g) {
          let ox = 0, oy = 0;
          for (const rp of this.ripples) {
            const ddx = p.rx - rp.x, ddy = p.ry - rp.y;
            const d = Math.hypot(ddx, ddy);
            const front = rp.age * 2.6;
            const band = d - front;
            const env = Math.exp(-band * band * 5) * Math.exp(-rp.age * 2.4);
            const wave = Math.sin(band * 7.0) * env * rp.amp;
            if (d > 0.001) {
              ox += (ddx / d) * wave;
              oy += (ddy / d) * wave;
            }
            if (rp.dirx || rp.diry) {
              const dl = Math.hypot(rp.dirx, rp.diry) || 1;
              ox += (rp.dirx / dl) * wave * 0.6;
              oy += (rp.diry / dl) * wave * 0.6;
            }
          }
          p.rx2 = ox; p.ry2 = oy;
        }
      } else {
        for (const p of g) { p.rx2 = 0; p.ry2 = 0; }
      }

      // Keep deformation centred on the body so it reads as stretch, not a second translation
      let mx = 0, my = 0;
      for (const p of g) { mx += p.dx; my += p.dy; }
      mx /= g.length; my /= g.length;
      for (const p of g) { p.dx -= mx; p.dy -= my; }

      // clamp runaway offsets
      const lim = R * 0.62;
      for (const p of g) {
        p.dx = Math.max(-lim, Math.min(lim, p.dx));
        p.dy = Math.max(-lim, Math.min(lim, p.dy));
      }

      // sparks
      for (const sp of this.sparks) {
        sp.x += sp.vx * dt;
        sp.y += sp.vy * dt;
        sp.vx *= Math.pow(0.2, dt);
        sp.vy *= Math.pow(0.2, dt);
        sp.life -= dt * 1.6;
      }
      this.sparks = this.sparks.filter((sp) => sp.life > 0);
    }

    _stepBody(dt) {
      const R = this.R;
      const halfW = R * 1.22, halfH = R * 1.02;
      const minOx = halfW - this.homeX + 4;
      const maxOx = this.w - halfW - this.homeX - 4;
      const minOy = halfH - this.homeY + 4;
      const maxOy = this.h - halfH - this.homeY - 6;

      if (this.held && this.moved && this.ptrTarget) {
        // Body follows the pointer on a spring, so the grabbed side leads
        const tx = this.ptrTarget.x - this.grabLocal.x - this.homeX;
        const ty = this.ptrTarget.y - this.grabLocal.y - (this.homeY + this.hopY);
        const k = 90, dmp = 14;
        this.vx += ((tx - this.ox) * k - this.vx * dmp) * dt;
        this.vy += ((ty - this.oy) * k - this.vy * dmp) * dt;
      } else if (!this.held) {
        // glide with light drag, settle where tossed
        const fr = Math.pow(0.22, dt);
        this.vx *= fr;
        this.vy *= fr;
      }
      this.ox += this.vx * dt;
      this.oy += this.vy * dt;

      const bounce = (axis) => {
        this._sound("wall");
        const c = this._center();
        if (axis === "x") {
          const impact = Math.min(1, Math.abs(this.vx) / 900);
          this.squish(1 - 0.42 * impact - 0.16, 1 + 0.32 * impact + 0.12, 0);
          // compress the leading side
          const side = this.vx > 0 ? 1 : -1;
          for (const p of this.grid) {
            const w = Math.max(0, p.rx * side);
            p.vx += -side * w * Math.abs(this.vx) * 0.55;
          }
          this._addRipple(side * 1.0, 0, 8 + 8 * impact);
          this._spawnSparks(c.x + side * R * 1.1, c.y, 6);
        } else {
          const impact = Math.min(1, Math.abs(this.vy) / 900);
          this.squish(1 + 0.32 * impact + 0.12, 1 - 0.42 * impact - 0.16, 0);
          const side = this.vy > 0 ? 1 : -1;
          for (const p of this.grid) {
            const w = Math.max(0, p.ry * side);
            p.vy += -side * w * Math.abs(this.vy) * 0.55;
          }
          this._addRipple(0, side * 0.8, 8 + 8 * impact);
          this._spawnSparks(c.x, c.y + side * R * 0.9, 6);
        }
      };
      if (minOx < maxOx) {
        if (this.ox < minOx) { this.ox = minOx; if (this.vx < 0) { this.vx = -this.vx * 0.62; bounce("x"); } }
        if (this.ox > maxOx) { this.ox = maxOx; if (this.vx > 0) { this.vx = -this.vx * 0.62; bounce("x"); } }
      }
      if (minOy < maxOy) {
        if (this.oy < minOy) { this.oy = minOy; if (this.vy < 0) { this.vy = -this.vy * 0.62; bounce("y"); } }
        if (this.oy > maxOy) { this.oy = maxOy; if (this.vy > 0) { this.vy = -this.vy * 0.62; bounce("y"); } }
      }

      // hop spring
      this.hopV += (-this.hopY * 90 - this.hopV * 7.5) * dt;
      this.hopY += this.hopV * dt;

      // acceleration estimate of the body centre
      const c = this._center();
      this.hist.push({ x: c.x, y: c.y, t: this.time });
      if (this.hist.length > 3) this.hist.shift();
      if (this.hist.length === 3) {
        const [a, b2, c3] = this.hist;
        const dt1 = Math.max(1e-3, c3.t - a.t);
        const v1x = (b2.x - a.x) / Math.max(1e-3, b2.t - a.t), v2x = (c3.x - b2.x) / Math.max(1e-3, c3.t - b2.t);
        const v1y = (b2.y - a.y) / Math.max(1e-3, b2.t - a.t), v2y = (c3.y - b2.y) / Math.max(1e-3, c3.t - b2.t);
        let ax = (v2x - v1x) / (dt1 * 0.5), ay = (v2y - v1y) / (dt1 * 0.5);
        const al = Math.hypot(ax, ay);
        if (al > 30000) { ax *= 30000 / al; ay *= 30000 / al; }
        this.prevAcc = { x: ax, y: ay };
      }
    }

    resize() {
      const rect = this.cv.getBoundingClientRect();
      this.w = Math.max(300, Math.round(rect.width || 500));
      this.h = Math.max(260, Math.round(rect.height || 380));
      this.cv.width = Math.round(this.w * this.dpr);
      this.cv.height = Math.round(this.h * this.dpr);
    }

    setStage(stageIdx) {
      const next = Math.max(0, Math.min(4, stageIdx));
      if (next !== this.stage) {
        this.stage = next;
        this.hop(0.9);
      }
    }

    squish(sx, sy, tiltImpulse = 0) {
      this.velX += (sx - this.scaleX) * 0.34;
      this.velY += (sy - this.scaleY) * 0.34;
      this.velTilt += tiltImpulse;
    }

    pulse(kind = "guess") {
      if (kind === "learn") {
        this.learnEnergy = 1.0;
        this.hop(1.15);
      } else if (kind === "stage") {
        this.hop(0.9);
      } else if (kind === "poke") {
        this.pulseEnergy = Math.max(this.pulseEnergy, 0.92);
        this.hop(0.7);
      } else {
        this.pulseEnergy = Math.max(this.pulseEnergy, 0.92);
        this.hop(1);
      }
    }

    _waveAt(nx, ny) {
      let ox = 0, oy = 0;
      if (!this.ripples.length) return { dx: 0, dy: 0 };
      for (const rp of this.ripples) {
        const ddx = nx - rp.x, ddy = ny - rp.y;
        const d = Math.hypot(ddx, ddy);
        const band = d - rp.age * 2.6;
        const env = Math.exp(-band * band * 5) * Math.exp(-rp.age * 2.4);
        const wave = Math.sin(band * 7.0) * env * rp.amp;
        if (d > 0.001) { ox += (ddx / d) * wave; oy += (ddy / d) * wave; }
      }
      return { dx: ox, dy: oy };
    }

    _project(p, cx, cy, R, cosY, sinY, cosX, sinX) {
      // Rotate around Y then X
      const x1 = p.x * cosY - p.z * sinY;
      const z1 = p.x * sinY + p.z * cosY;
      const y2 = p.y * cosX - z1 * sinX;
      const z2 = p.y * sinX + z1 * cosX;
      const persp = 1 / (1 - z2 * 0.22);
      let sx = cx + x1 * R * this.scaleX * persp;
      let sy = cy + y2 * R * this.scaleY * persp;
      const d = this._sampleDef((sx - cx) / R, (sy - cy) / R);
      const wv = this._waveAt((sx - cx) / R, (sy - cy) / R);
      sx += d.dx + wv.dx;
      sy += d.dy + wv.dy;
      return { sx, sy, z: z2, persp };
    }

    step(dt) {
      this.time += dt;
      this.stageSmooth += (this.stage - this.stageSmooth) * Math.min(1, dt * 5);

      // Soft-body spring physics
      const k = 120, damp = 7.8;
      this.velX += ((1 - this.scaleX) * k - this.velX * damp) * dt;
      this.velY += ((1 - this.scaleY) * k - this.velY * damp) * dt;
      this.scaleX += this.velX * dt;
      this.scaleY += this.velY * dt;

      this.velTilt += ((-this.tilt) * 70 - this.velTilt * 6.5) * dt;
      this.tilt += this.velTilt * dt;

      if (!this.dragging) {
        const targetY = Math.sin(this.time * 0.55) * 0.16;
        const targetX = -0.05 + Math.cos(this.time * 0.42) * 0.06;
        this.velRotY += ((targetY - this.rotY) * 14 - this.velRotY * 4.8) * dt;
        this.velRotX += ((targetX - this.rotX) * 14 - this.velRotX * 4.8) * dt;
      } else {
        this.velRotY *= Math.pow(0.08, dt);
        this.velRotX *= Math.pow(0.08, dt);
      }
      this.rotY = Math.max(-0.55, Math.min(0.55, this.rotY + this.velRotY * dt));
      this.rotX = Math.max(-0.36, Math.min(0.36, this.rotX + this.velRotX * dt));

      this.pulseEnergy = Math.max(0, this.pulseEnergy - dt * 1.15);
      this.learnEnergy = Math.max(0, this.learnEnergy - dt * 0.9);

      this._stepBody(dt);
      this._stepSoft(dt);
    }

    draw() {
      const ctx = this.ctx;
      ctx.save();
      ctx.scale(this.dpr, this.dpr);
      ctx.clearRect(0, 0, this.w, this.h);

      const R = Math.min(this.w * 0.34, this.h * 0.40);
      this.R = R;
      this.homeX = this.w * 0.5;
      this.homeY = this.h * 0.47;
      const floatY = Math.sin(this.time * 1.7) * 4.5;
      const cc = this._center();
      const cx = cc.x;
      const cy = cc.y;

      const stageNorm = this.stageSmooth / 4; // 0..1

      // 1. Subtle studio aura (evolves gently with knowledge stage)
      const auraR = R * (1.42 + stageNorm * 0.20 + this.pulseEnergy * 0.12);
      const aura = ctx.createRadialGradient(cx, cy, R * 0.25, cx, cy, auraR);
      const glowAlpha = 0.11 + stageNorm * 0.10 + this.pulseEnergy * 0.12;
      if (this.learnEnergy > 0.15) {
        aura.addColorStop(0, "rgba(168, 255, 0, " + (glowAlpha * 1.35).toFixed(3) + ")");
        aura.addColorStop(0.55, "rgba(244, 114, 182, " + (glowAlpha * 0.55).toFixed(3) + ")");
      } else {
        aura.addColorStop(0, "rgba(244, 104, 168, " + glowAlpha.toFixed(3) + ")");
        aura.addColorStop(0.55, "rgba(168, 255, 0, " + (stageNorm * 0.085 + this.pulseEnergy * 0.07).toFixed(3) + ")");
      }
      aura.addColorStop(1, "rgba(246, 245, 241, 0)");
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(cx, cy, auraR, 0, Math.PI * 2);
      ctx.fill();

      // 2. Soft grounded studio shadow
      const shY = this.h * 0.87 + this.oy * 0.15;
      const shW = R * (0.92 - floatY * 0.008) * this.scaleX;
      const shGrad = ctx.createRadialGradient(this.homeX + this.ox, shY, 4, this.homeX + this.ox, shY, shW);
      shGrad.addColorStop(0, "rgba(92, 30, 62, 0.18)");
      shGrad.addColorStop(0.55, "rgba(92, 30, 62, 0.07)");
      shGrad.addColorStop(1, "rgba(92, 30, 62, 0)");
      ctx.fillStyle = shGrad;
      ctx.beginPath();
      ctx.ellipse(this.homeX + this.ox, shY, shW * (1 + this.hopY * 0.004), R * 0.17, 0, 0, Math.PI * 2);
      ctx.fill();

      // Apply subtle tilt around brain center
      ctx.translate(cx, cy);
      ctx.rotate(this.tilt);
      ctx.translate(-cx, -cy);

      const cosY = Math.cos(this.rotY), sinY = Math.sin(this.rotY);
      const cosX = Math.cos(this.rotX), sinX = Math.sin(this.rotX);

      // 3. Subtle cerebellum / stem tuck at lower back
      const stemP = this._project({ x: 0, y: 0.72, z: -0.10 }, cx, cy, R, cosY, sinY, cosX, sinX);
      const stemGrad = ctx.createRadialGradient(stemP.sx - R * 0.06, stemP.sy - R * 0.05, 2, stemP.sx, stemP.sy, R * 0.34);
      stemGrad.addColorStop(0, "#E4669E");
      stemGrad.addColorStop(0.7, "#B53672");
      stemGrad.addColorStop(1, "#8A2053");
      ctx.fillStyle = stemGrad;
      ctx.beginPath();
      ctx.ellipse(stemP.sx, stemP.sy, R * 0.30 * this.scaleX, R * 0.19 * this.scaleY, 0, 0, Math.PI * 2);
      ctx.fill();

      // 4. Deep wine-rose core ambient occlusion shell (seals all gaps between gyri)
      const coreGrad = ctx.createRadialGradient(cx - R * 0.25, cy - R * 0.3, R * 0.1, cx, cy, R * 1.05);
      coreGrad.addColorStop(0, "#C94482");
      coreGrad.addColorStop(0.65, "#98255D");
      coreGrad.addColorStop(1, "#6C1440");
      ctx.fillStyle = coreGrad;
      ctx.beginPath();
      const N = 56;
      for (let i = 0; i <= N; i++) {
        const a = (i / N) * Math.PI * 2;
        const ex = Math.cos(a) * 0.96 * this.scaleX;
        const ey = -0.02 + Math.sin(a) * 0.77 * this.scaleY;
        const d = this._sampleDef(ex, ey);
        const wv = this._waveAt(ex, ey);
        const px = cx + ex * R + d.dx + wv.dx;
        const py = cy + ey * R + d.dy + wv.dy;
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();

      // 5. Project and depth-sort all 3D cortical lobes back-to-front
      const projectedNodes = this.nodes.map((n) => {
        const wobble = Math.sin(this.time * 2.1 + n.phase) * 0.014;
        const p = this._project(
          { x: n.x * (1 + wobble), y: n.y * (1 - wobble), z: n.z },
          cx, cy, R, cosY, sinY, cosX, sinX
        );
        return { n, ...p };
      });
      projectedNodes.sort((a, b) => a.z - b.z);

      for (const item of projectedNodes) {
        const { n, sx, sy, z, persp } = item;
        const rx = n.rx * R * this.scaleX * persp * 1.12;
        const ry = n.ry * R * this.scaleY * persp * 1.12;
        const depthT = Math.max(0, Math.min(1, (z + 0.6) / 1.45));

        // Ambient occlusion drop underneath each fold
        ctx.save();
        ctx.beginPath();
        ctx.ellipse(sx + R * 0.015, sy + R * 0.032, rx * 1.02, ry * 1.02, n.side * 0.16, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(92, 16, 54, " + (0.28 + depthT * 0.18).toFixed(2) + ")";
        ctx.fill();

        // Sculptural 3-point glossy pink silicone gradient
        const hlX = sx - rx * 0.34;
        const hlY = sy - ry * 0.42;
        const grad = ctx.createRadialGradient(hlX, hlY, rx * 0.06, sx, sy, Math.max(rx, ry) * 1.18);
        if (depthT > 0.45) {
          grad.addColorStop(0, "#FFE0EF");
          grad.addColorStop(0.24, "#FFA3CE");
          grad.addColorStop(0.62, "#F261A5");
          grad.addColorStop(0.90, "#C23275");
          grad.addColorStop(1, "#8D1C52");
        } else {
          grad.addColorStop(0, "#F58BBE");
          grad.addColorStop(0.45, "#D94A8E");
          grad.addColorStop(0.85, "#A62563");
          grad.addColorStop(1, "#741443");
        }
        ctx.beginPath();
        ctx.ellipse(sx, sy, rx, ry, n.side * 0.16, 0, Math.PI * 2);
        ctx.fillStyle = grad;
        ctx.fill();

        // Soft feathered silicone specular highlight on front-facing ridges
        if (depthT > 0.58) {
          const spX = sx - rx * 0.26;
          const spY = sy - ry * 0.32;
          const spR = Math.max(rx, ry) * 0.42;
          const spGrad = ctx.createRadialGradient(spX, spY, 1, spX, spY, spR);
          spGrad.addColorStop(0, "rgba(255, 245, 250, " + (0.38 + depthT * 0.16).toFixed(2) + ")");
          spGrad.addColorStop(0.55, "rgba(255, 232, 244, 0.14)");
          spGrad.addColorStop(1, "rgba(255, 232, 244, 0)");
          ctx.beginPath();
          ctx.ellipse(spX, spY, rx * 0.42, ry * 0.24, -0.35, 0, Math.PI * 2);
          ctx.fillStyle = spGrad;
          ctx.fill();
        }
        ctx.restore();
      }

      // 6. Central longitudinal fissure crease separating left & right hemispheres
      const fissTop = this._project({ x: 0, y: -0.82, z: 0.34 }, cx, cy, R, cosY, sinY, cosX, sinX);
      const fissMid = this._project({ x: 0, y: -0.02, z: 0.68 }, cx, cy, R, cosY, sinY, cosX, sinX);
      const fissBot = this._project({ x: 0, y: 0.68, z: 0.34 }, cx, cy, R, cosY, sinY, cosX, sinX);
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(fissTop.sx, fissTop.sy);
      ctx.quadraticCurveTo(fissMid.sx, fissMid.sy, fissBot.sx, fissBot.sy);
      ctx.strokeStyle = "rgba(96, 16, 56, 0.55)";
      ctx.lineWidth = Math.max(3, R * 0.035);
      ctx.lineCap = "round";
      ctx.stroke();
      ctx.restore();

      // 7. Sculpted serpentine sulci grooves + glossy ridge rims
      const projectedRibbons = this.ribbons.map((pts) =>
        pts.map((p) => this._project(p, cx, cy, R, cosY, sinY, cosX, sinX))
      );

      for (const pts of projectedRibbons) {
        const avgZ = pts.reduce((a, b) => a + b.z, 0) / pts.length;
        if (avgZ < -0.1) continue;

        ctx.save();
        ctx.beginPath();
        ctx.moveTo(pts[0].sx, pts[0].sy);
        for (let i = 1; i < pts.length - 1; i++) {
          const mx = (pts[i].sx + pts[i + 1].sx) * 0.5;
          const my = (pts[i].sy + pts[i + 1].sy) * 0.5;
          ctx.quadraticCurveTo(pts[i].sx, pts[i].sy, mx, my);
        }
        const last = pts[pts.length - 1];
        ctx.lineTo(last.sx, last.sy);

        // Deep sulci crease
        ctx.strokeStyle = "rgba(116, 20, 68, 0.42)";
        ctx.lineWidth = Math.max(3.5, R * 0.042);
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        ctx.stroke();

        // Subtle sunlit upper rim beside each crease
        ctx.translate(-1.5, -2.2);
        ctx.strokeStyle = "rgba(255, 224, 240, 0.46)";
        ctx.lineWidth = Math.max(1.5, R * 0.017);
        ctx.stroke();
        ctx.restore();
      }

      // 8. Live Synaptic Pulses (scale gently with Knowledge Stage + burst on Guess/Teach)
      const activeSynapses = Math.round(5 + stageNorm * 13);
      const baseAlpha = 0.22 + stageNorm * 0.42 + this.pulseEnergy * 0.55;
      for (let i = 0; i < activeSynapses; i++) {
        const syn = this.synapses[i];
        const pts = projectedRibbons[syn.ribbonIdx];
        if (!pts || pts.length < 2) continue;

        const speedMult = 1 + stageNorm * 0.55 + this.pulseEnergy * 1.4;
        const t = (syn.t + this.time * syn.speed * speedMult) % 1;
        const segFloat = t * (pts.length - 1);
        const idx = Math.max(0, Math.min(pts.length - 2, Math.floor(segFloat)));
        const frac = segFloat - idx;
        const pA = pts[idx], pB = pts[idx + 1];
        const px = pA.sx + (pB.sx - pA.sx) * frac;
        const py = pA.sy + (pB.sy - pA.sy) * frac;
        const pz = pA.z + (pB.z - pA.z) * frac;
        if (pz < 0.05) continue;

        const rad = syn.size * (1 + this.pulseEnergy * 0.65);
        const sparkAlpha = Math.min(0.95, baseAlpha * (0.65 + 0.35 * Math.sin(this.time * 5 + syn.phase)));
        const sg = ctx.createRadialGradient(px, py, 0.5, px, py, rad * 3.4);
        sg.addColorStop(0, "rgba(255, 255, 255, " + sparkAlpha.toFixed(2) + ")");
        sg.addColorStop(0.4, "rgba(168, 255, 0, " + (sparkAlpha * 0.85).toFixed(2) + ")");
        sg.addColorStop(1, "rgba(168, 255, 0, 0)");
        ctx.fillStyle = sg;
        ctx.beginPath();
        ctx.arc(px, py, rad * 3.4, 0, Math.PI * 2);
        ctx.fill();
      }

      // Cursor-trail synapse sparks (lime) from swishes, pokes, hops and wall hits
      for (const sp of this.sparks) {
        const al = Math.max(0, sp.life);
        const rad = sp.size * (0.6 + al);
        const sg = ctx.createRadialGradient(sp.x, sp.y, 0.4, sp.x, sp.y, rad * 3.2);
        sg.addColorStop(0, "rgba(255,255,255," + (0.9 * al).toFixed(2) + ")");
        sg.addColorStop(0.4, "rgba(168,255,0," + (0.8 * al).toFixed(2) + ")");
        sg.addColorStop(1, "rgba(168,255,0,0)");
        ctx.fillStyle = sg;
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, rad * 3.2, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    }

    start() {
      let last = performance.now();
      const loop = (now) => {
        const dt = Math.max(0, Math.min(0.05, (now - last) / 1000));
        last = now;
        this.step(dt);
        this.draw();
        this._raf = requestAnimationFrame(loop);
      };
      this._raf = requestAnimationFrame(loop);
    }
  }

  window.SquishyBrain3D = SquishyBrain3D;
})();
