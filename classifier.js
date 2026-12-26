// Client-side 28x28 neural sketch & image classifier with 5 MC-gated Knowledge Domains,
// live Sobel edge & shape extraction, 2-example Teach mode, and JSON weights Export/Import.
(function () {
  const GRID = 28;
  const STORAGE_KEY = "brain_v2_custom_concepts";

  const STAGES = [
    {
      index: 0,
      id: "basics",
      name: "Basics",
      shortLabel: "Basics",
      mc: 4000,
      mcLabel: "$4K",
      maxCustom: 16,
      tagline: "Core shapes & everyday objects",
      description: "Starts live with 8 foundational concepts — shapes, animals, and icons."
    },
    {
      index: 1,
      id: "charts",
      name: "Charts & Crypto",
      shortLabel: "Charts",
      mc: 25000,
      mcLabel: "$25K",
      maxCustom: 24,
      tagline: "Trading setups & crypto patterns",
      description: "Unlocks Pump Candle, Rug Dump, Bull Flag, Diamond, Rocket, and Crown."
    },
    {
      index: 2,
      id: "memes",
      name: "Memes & Faces",
      shortLabel: "Memes",
      mc: 75000,
      mcLabel: "$75K",
      maxCustom: 32,
      tagline: "CT reaction icons & meme faces",
      description: "Unlocks Skull, Smiley, Shroom, Banana, Pepe, and Wojak silhouettes."
    },
    {
      index: 3,
      id: "tech",
      name: "Tech & Logos",
      shortLabel: "Tech",
      mc: 250000,
      mcLabel: "$250K",
      maxCustom: 48,
      tagline: "Chain logos & developer marks",
      description: "Unlocks Solana bars, BTC, ETH diamond, X mark, Terminal, and Bolt."
    },
    {
      index: 4,
      id: "openmind",
      name: "Open Mind",
      shortLabel: "Open Mind",
      mc: 1000000,
      mcLabel: "$1M",
      maxCustom: 64,
      tagline: "Full 64-slot community memory",
      description: "Expands taught memory to 64 community concepts + full multi-domain export."
    }
  ];

  // Helper geometry builders (0..100 space)
  function circlePts(cx, cy, r, steps = 26, a0 = 0, a1 = Math.PI * 2) {
    const pts = [];
    for (let i = 0; i <= steps; i++) {
      const a = a0 + (a1 - a0) * (i / steps);
      pts.push({ x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r });
    }
    return pts;
  }

  function rotateStrokes(strokes, deg) {
    const rad = (deg * Math.PI) / 180;
    const c = Math.cos(rad), s = Math.sin(rad);
    return strokes.map((st) =>
      st.map((p) => {
        const dx = p.x - 50, dy = p.y - 50;
        return { x: 50 + dx * c - dy * s, y: 50 + dx * s + dy * c };
      })
    );
  }

  const BUILTIN_SPECS = [
    // STAGE 0 ($4K): Basics (8)
    {
      id: "star", label: "Star", stage: 0, domain: "Basics",
      strokes: () => {
        const pts = [];
        for (let i = 0; i <= 10; i++) {
          const r = i % 2 === 0 ? 40 : 17;
          const a = -Math.PI / 2 + (i * Math.PI) / 5;
          pts.push({ x: 50 + Math.cos(a) * r, y: 52 + Math.sin(a) * r });
        }
        return [pts];
      }
    },
    {
      id: "heart", label: "Heart", stage: 0, domain: "Basics",
      strokes: () => {
        const pts = [];
        for (let i = 0; i <= 34; i++) {
          const t = (i / 34) * Math.PI * 2;
          const x = 16 * Math.pow(Math.sin(t), 3);
          const y = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t));
          pts.push({ x: 50 + x * 2.3, y: 48 + y * 2.3 });
        }
        return [pts];
      }
    },
    {
      id: "house", label: "House", stage: 0, domain: "Basics",
      strokes: () => [
        [{ x: 16, y: 46 }, { x: 50, y: 16 }, { x: 84, y: 46 }],
        [{ x: 24, y: 46 }, { x: 24, y: 84 }, { x: 76, y: 84 }, { x: 76, y: 46 }],
        [{ x: 43, y: 84 }, { x: 43, y: 60 }, { x: 57, y: 60 }, { x: 57, y: 84 }]
      ]
    },
    {
      id: "moon", label: "Moon", stage: 0, domain: "Basics",
      strokes: () => {
        const outer = circlePts(54, 50, 34, 22, -Math.PI * 0.65, Math.PI * 0.65);
        const inner = circlePts(64, 50, 26, 18, Math.PI * 0.58, -Math.PI * 0.58);
        return [outer.concat(inner)];
      }
    },
    {
      id: "cat", label: "Cat", stage: 0, domain: "Basics",
      strokes: () => [
        [
          { x: 24, y: 46 }, { x: 22, y: 18 }, { x: 40, y: 34 },
          { x: 60, y: 34 }, { x: 78, y: 18 }, { x: 76, y: 46 },
          { x: 78, y: 66 }, { x: 64, y: 80 }, { x: 36, y: 80 },
          { x: 22, y: 66 }, { x: 24, y: 46 }
        ],
        [{ x: 37, y: 52 }, { x: 39, y: 52 }],
        [{ x: 61, y: 52 }, { x: 63, y: 52 }],
        [{ x: 14, y: 60 }, { x: 30, y: 62 }],
        [{ x: 70, y: 62 }, { x: 86, y: 60 }]
      ]
    },
    {
      id: "dog", label: "Dog", stage: 0, domain: "Basics",
      strokes: () => [
        circlePts(50, 54, 24, 24),
        [{ x: 28, y: 42 }, { x: 16, y: 56 }, { x: 20, y: 74 }, { x: 28, y: 64 }],
        [{ x: 72, y: 42 }, { x: 84, y: 56 }, { x: 80, y: 74 }, { x: 72, y: 64 }],
        [{ x: 42, y: 49 }, { x: 43, y: 49 }],
        [{ x: 57, y: 49 }, { x: 58, y: 49 }],
        [{ x: 46, y: 60 }, { x: 54, y: 60 }, { x: 50, y: 66 }, { x: 46, y: 60 }]
      ]
    },
    {
      id: "fish", label: "Fish", stage: 0, domain: "Basics",
      strokes: () => [
        [
          { x: 18, y: 50 }, { x: 34, y: 30 }, { x: 58, y: 32 },
          { x: 72, y: 50 }, { x: 86, y: 34 }, { x: 86, y: 66 },
          { x: 72, y: 50 }, { x: 58, y: 68 }, { x: 34, y: 70 }, { x: 18, y: 50 }
        ],
        [{ x: 32, y: 46 }, { x: 33, y: 46 }]
      ]
    },
    {
      id: "eye", label: "Eye", stage: 0, domain: "Basics",
      strokes: () => [
        [{ x: 14, y: 50 }, { x: 34, y: 32 }, { x: 66, y: 32 }, { x: 86, y: 50 }, { x: 66, y: 68 }, { x: 34, y: 68 }, { x: 14, y: 50 }],
        circlePts(50, 50, 12, 18)
      ]
    },

    // STAGE 1 ($25K): Charts & Crypto (6)
    {
      id: "pump", label: "Chart Pump", stage: 1, domain: "Charts",
      strokes: () => [
        [{ x: 14, y: 80 }, { x: 32, y: 66 }, { x: 46, y: 72 }, { x: 66, y: 40 }, { x: 84, y: 18 }],
        [{ x: 68, y: 18 }, { x: 84, y: 18 }, { x: 84, y: 34 }],
        [{ x: 14, y: 84 }, { x: 86, y: 84 }]
      ]
    },
    {
      id: "rug", label: "Rug Dump", stage: 1, domain: "Charts",
      strokes: () => [
        [{ x: 14, y: 26 }, { x: 34, y: 22 }, { x: 50, y: 28 }, { x: 56, y: 82 }, { x: 84, y: 82 }],
        [{ x: 48, y: 72 }, { x: 56, y: 82 }, { x: 64, y: 72 }]
      ]
    },
    {
      id: "bullflag", label: "Bull Flag", stage: 1, domain: "Charts",
      strokes: () => [
        [{ x: 24, y: 84 }, { x: 24, y: 18 }],
        [{ x: 24, y: 20 }, { x: 78, y: 30 }, { x: 72, y: 52 }, { x: 24, y: 44 }],
        [{ x: 60, y: 46 }, { x: 84, y: 22 }]
      ]
    },
    {
      id: "diamond", label: "Diamond", stage: 1, domain: "Charts",
      strokes: () => [
        [{ x: 30, y: 24 }, { x: 70, y: 24 }, { x: 86, y: 44 }, { x: 50, y: 82 }, { x: 14, y: 44 }, { x: 30, y: 24 }],
        [{ x: 14, y: 44 }, { x: 86, y: 44 }],
        [{ x: 30, y: 24 }, { x: 50, y: 82 }, { x: 70, y: 24 }]
      ]
    },
    {
      id: "rocket", label: "Rocket", stage: 1, domain: "Charts",
      strokes: () => [
        [{ x: 50, y: 14 }, { x: 64, y: 36 }, { x: 64, y: 66 }, { x: 36, y: 66 }, { x: 36, y: 36 }, { x: 50, y: 14 }],
        [{ x: 36, y: 54 }, { x: 22, y: 72 }, { x: 36, y: 66 }],
        [{ x: 64, y: 54 }, { x: 78, y: 72 }, { x: 64, y: 66 }],
        circlePts(50, 42, 6, 12),
        [{ x: 44, y: 66 }, { x: 50, y: 84 }, { x: 56, y: 66 }]
      ]
    },
    {
      id: "crown", label: "Crown", stage: 1, domain: "Charts",
      strokes: () => [
        [
          { x: 16, y: 72 }, { x: 16, y: 34 }, { x: 34, y: 52 },
          { x: 50, y: 24 }, { x: 66, y: 52 }, { x: 84, y: 34 },
          { x: 84, y: 72 }, { x: 16, y: 72 }
        ]
      ]
    },

    // STAGE 2 ($75K): Memes & Faces (6)
    {
      id: "skull", label: "Skull", stage: 2, domain: "Memes",
      strokes: () => [
        circlePts(50, 42, 26, 22, Math.PI * 0.85, Math.PI * 2.15),
        [{ x: 32, y: 62 }, { x: 34, y: 80 }, { x: 66, y: 80 }, { x: 68, y: 62 }],
        circlePts(40, 44, 6, 12),
        circlePts(60, 44, 6, 12),
        [{ x: 44, y: 72 }, { x: 44, y: 80 }],
        [{ x: 56, y: 72 }, { x: 56, y: 80 }]
      ]
    },
    {
      id: "smile", label: "Smiley", stage: 2, domain: "Memes",
      strokes: () => [
        circlePts(50, 50, 34, 28),
        [{ x: 37, y: 40 }, { x: 38, y: 41 }],
        [{ x: 62, y: 40 }, { x: 63, y: 41 }],
        circlePts(50, 52, 18, 16, Math.PI * 0.15, Math.PI * 0.85)
      ]
    },
    {
      id: "shroom", label: "Shroom", stage: 2, domain: "Memes",
      strokes: () => [
        circlePts(50, 50, 34, 20, Math.PI, Math.PI * 2),
        [{ x: 16, y: 50 }, { x: 84, y: 50 }],
        [{ x: 40, y: 50 }, { x: 38, y: 82 }, { x: 62, y: 82 }, { x: 60, y: 50 }]
      ]
    },
    {
      id: "banana", label: "Banana", stage: 2, domain: "Memes",
      strokes: () => [
        [{ x: 24, y: 72 }, { x: 46, y: 74 }, { x: 70, y: 56 }, { x: 78, y: 24 }],
        [{ x: 24, y: 72 }, { x: 40, y: 60 }, { x: 60, y: 42 }, { x: 78, y: 24 }]
      ]
    },
    {
      id: "pepe", label: "Pepe", stage: 2, domain: "Memes",
      strokes: () => [
        // Frog brow bumps + wide cheek silhouette + big lips
        [{ x: 20, y: 52 }, { x: 24, y: 34 }, { x: 38, y: 24 }, { x: 50, y: 32 }, { x: 62, y: 24 }, { x: 76, y: 34 }, { x: 80, y: 52 }, { x: 76, y: 72 }, { x: 24, y: 72 }, { x: 20, y: 52 }],
        circlePts(38, 38, 6, 12),
        circlePts(62, 38, 6, 12),
        [{ x: 26, y: 60 }, { x: 50, y: 56 }, { x: 76, y: 60 }, { x: 50, y: 68 }, { x: 26, y: 60 }]
      ]
    },
    {
      id: "wojak", label: "Wojak", stage: 2, domain: "Memes",
      strokes: () => [
        // Tall bald oval head + weary eyes + flat mouth
        [
          { x: 50, y: 14 }, { x: 72, y: 24 }, { x: 76, y: 50 },
          { x: 66, y: 78 }, { x: 50, y: 84 }, { x: 34, y: 78 },
          { x: 24, y: 50 }, { x: 28, y: 24 }, { x: 50, y: 14 }
        ],
        [{ x: 34, y: 44 }, { x: 44, y: 44 }],
        [{ x: 56, y: 44 }, { x: 66, y: 44 }],
        [{ x: 38, y: 66 }, { x: 62, y: 66 }]
      ]
    },

    // STAGE 3 ($250K): Tech & Logos (6)
    {
      id: "solana", label: "Solana", stage: 3, domain: "Tech",
      strokes: () => [
        [{ x: 26, y: 28 }, { x: 82, y: 28 }, { x: 72, y: 38 }, { x: 18, y: 38 }, { x: 26, y: 28 }],
        [{ x: 18, y: 48 }, { x: 74, y: 48 }, { x: 82, y: 58 }, { x: 26, y: 58 }, { x: 18, y: 48 }],
        [{ x: 26, y: 68 }, { x: 82, y: 68 }, { x: 72, y: 78 }, { x: 18, y: 78 }, { x: 26, y: 68 }]
      ]
    },
    {
      id: "btc", label: "BTC", stage: 3, domain: "Tech",
      strokes: () => [
        [{ x: 34, y: 22 }, { x: 34, y: 78 }],
        [{ x: 34, y: 24 }, { x: 60, y: 24 }, { x: 68, y: 36 }, { x: 58, y: 48 }, { x: 34, y: 48 }],
        [{ x: 34, y: 48 }, { x: 64, y: 48 }, { x: 72, y: 62 }, { x: 62, y: 76 }, { x: 34, y: 76 }],
        [{ x: 44, y: 14 }, { x: 44, y: 24 }],
        [{ x: 44, y: 76 }, { x: 44, y: 86 }],
        [{ x: 56, y: 14 }, { x: 56, y: 24 }],
        [{ x: 56, y: 76 }, { x: 56, y: 86 }]
      ]
    },
    {
      id: "eth", label: "ETH", stage: 3, domain: "Tech",
      strokes: () => [
        [{ x: 50, y: 14 }, { x: 76, y: 50 }, { x: 50, y: 62 }, { x: 24, y: 50 }, { x: 50, y: 14 }],
        [{ x: 24, y: 56 }, { x: 50, y: 86 }, { x: 76, y: 56 }]
      ]
    },
    {
      id: "xmark", label: "X Mark", stage: 3, domain: "Tech",
      strokes: () => [
        [{ x: 20, y: 20 }, { x: 80, y: 80 }],
        [{ x: 80, y: 20 }, { x: 20, y: 80 }],
        [{ x: 20, y: 20 }, { x: 34, y: 20 }, { x: 80, y: 80 }, { x: 66, y: 80 }, { x: 20, y: 20 }]
      ]
    },
    {
      id: "terminal", label: "Terminal", stage: 3, domain: "Tech",
      strokes: () => [
        [{ x: 14, y: 22 }, { x: 86, y: 22 }, { x: 86, y: 78 }, { x: 14, y: 78 }, { x: 14, y: 22 }],
        [{ x: 26, y: 40 }, { x: 40, y: 50 }, { x: 26, y: 60 }],
        [{ x: 48, y: 60 }, { x: 68, y: 60 }]
      ]
    },
    {
      id: "bolt", label: "Bolt", stage: 3, domain: "Tech",
      strokes: () => [
        [{ x: 58, y: 14 }, { x: 28, y: 52 }, { x: 48, y: 52 }, { x: 38, y: 86 }, { x: 72, y: 44 }, { x: 50, y: 44 }, { x: 58, y: 14 }]
      ]
    }
  ];

  // Extract 28x28 normalized grid + Sobel edges + 8 shape bins + combined L2 vector from raw 28x28 alpha/intensity grid
  function gridToFeatures(rawGrid) {
    const blurred = new Float32Array(GRID * GRID);
    const K = [1, 2, 1, 2, 4, 2, 1, 2, 1];
    let maxB = 0;
    for (let y = 0; y < GRID; y++) {
      for (let x = 0; x < GRID; x++) {
        let sum = 0, wsum = 0;
        for (let dy = -1; dy <= 1; dy++) {
          const yy = y + dy;
          if (yy < 0 || yy >= GRID) continue;
          for (let dx = -1; dx <= 1; dx++) {
            const xx = x + dx;
            if (xx < 0 || xx >= GRID) continue;
            const wt = K[(dy + 1) * 3 + (dx + 1)];
            sum += rawGrid[yy * GRID + xx] * wt;
            wsum += wt;
          }
        }
        const v = sum / wsum;
        blurred[y * GRID + x] = v;
        if (v > maxB) maxB = v;
      }
    }
    const grid28 = new Float32Array(GRID * GRID);
    const invB = maxB > 1e-4 ? 1 / maxB : 1;
    for (let i = 0; i < grid28.length; i++) grid28[i] = blurred[i] * invB;

    // Sobel edge magnitude + 8-bin shape descriptors (4 quadrants + H/V/diag edges)
    const edges28 = new Float32Array(GRID * GRID);
    const shapeBins = new Float32Array(8);
    let maxE = 0;
    for (let y = 1; y < GRID - 1; y++) {
      for (let x = 1; x < GRID - 1; x++) {
        const tl = grid28[(y - 1) * GRID + (x - 1)];
        const tc = grid28[(y - 1) * GRID + x];
        const tr = grid28[(y - 1) * GRID + (x + 1)];
        const ml = grid28[y * GRID + (x - 1)];
        const mr = grid28[y * GRID + (x + 1)];
        const bl = grid28[(y + 1) * GRID + (x - 1)];
        const bc = grid28[(y + 1) * GRID + x];
        const br = grid28[(y + 1) * GRID + (x + 1)];
        const gx = -tl + tr - 2 * ml + 2 * mr - bl + br;
        const gy = -tl - 2 * tc - tr + bl + 2 * bc + br;
        const mag = Math.sqrt(gx * gx + gy * gy);
        edges28[y * GRID + x] = mag;
        if (mag > maxE) maxE = mag;

        // Accumulate 4 orientation bins (0..3) and 4 quadrant density bins (4..7)
        const ang = Math.atan2(gy, gx);
        const oBin = Math.floor(((ang + Math.PI) / (2 * Math.PI)) * 4) % 4;
        shapeBins[oBin] += mag;
      }
    }
    const invE = maxE > 1e-4 ? 1 / maxE : 1;
    for (let i = 0; i < edges28.length; i++) edges28[i] *= invE;

    for (let y = 0; y < GRID; y++) {
      for (let x = 0; x < GRID; x++) {
        const q = (y < 14 ? 0 : 2) + (x < 14 ? 0 : 1);
        shapeBins[4 + q] += grid28[y * GRID + x];
      }
    }
    let maxBin = 0;
    for (let i = 0; i < 8; i++) if (shapeBins[i] > maxBin) maxBin = shapeBins[i];
    if (maxBin > 1e-4) for (let i = 0; i < 8; i++) shapeBins[i] /= maxBin;

    // Combined L2-normalized vector (grid28 weighted 1.0 + edges28 weighted 0.55)
    const vec = new Float32Array(GRID * GRID * 2);
    let norm = 0;
    for (let i = 0; i < GRID * GRID; i++) {
      const a = grid28[i];
      const b = edges28[i] * 0.55;
      vec[i] = a;
      vec[GRID * GRID + i] = b;
      norm += a * a + b * b;
    }
    norm = Math.sqrt(norm) || 1;
    for (let i = 0; i < vec.length; i++) vec[i] /= norm;

    return { grid28, edges28, shapeBins, vector: vec };
  }

  function strokesToFeatures(strokes) {
    if (!strokes || !strokes.length) return null;
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const s of strokes) {
      for (const p of s) {
        if (p.x < minX) minX = p.x;
        if (p.y < minY) minY = p.y;
        if (p.x > maxX) maxX = p.x;
        if (p.y > maxY) maxY = p.y;
      }
    }
    const w = Math.max(1, maxX - minX);
    const h = Math.max(1, maxY - minY);
    const scale = (GRID - 6) / Math.max(w, h);
    const ox = (GRID - w * scale) * 0.5 - minX * scale;
    const oy = (GRID - h * scale) * 0.5 - minY * scale;

    const c = document.createElement("canvas");
    c.width = GRID;
    c.height = GRID;
    const g = c.getContext("2d");
    g.clearRect(0, 0, GRID, GRID);
    g.strokeStyle = "#000";
    g.lineWidth = 2.3;
    g.lineCap = "round";
    g.lineJoin = "round";
    for (const s of strokes) {
      if (!s.length) continue;
      g.beginPath();
      g.moveTo(s[0].x * scale + ox, s[0].y * scale + oy);
      if (s.length === 1) {
        g.lineTo(s[0].x * scale + ox + 0.5, s[0].y * scale + oy + 0.5);
      } else {
        for (let i = 1; i < s.length; i++) {
          g.lineTo(s[i].x * scale + ox, s[i].y * scale + oy);
        }
      }
      g.stroke();
    }
    const raw = g.getImageData(0, 0, GRID, GRID).data;
    const grid = new Float32Array(GRID * GRID);
    for (let i = 0; i < GRID * GRID; i++) grid[i] = raw[i * 4 + 3] / 255;
    return gridToFeatures(grid);
  }

  // Convert any uploaded PNG/JPG/Canvas image into the same 28x28 normalized tensor
  function imageToFeatures(img) {
    const S = 96;
    const tmp = document.createElement("canvas");
    tmp.width = S;
    tmp.height = S;
    const g = tmp.getContext("2d");
    g.fillStyle = "#ffffff";
    g.fillRect(0, 0, S, S);

    const iw = img.naturalWidth || img.width || S;
    const ih = img.naturalHeight || img.height || S;
    const sc = Math.min(S / iw, S / ih);
    const dw = iw * sc, dh = ih * sc;
    g.drawImage(img, (S - dw) * 0.5, (S - dh) * 0.5, dw, dh);

    const data = g.getImageData(0, 0, S, S).data;
    // Detect border luminance to know whether foreground is darker or lighter than background
    let borderSum = 0, borderCnt = 0;
    for (let i = 0; i < S; i++) {
      const coords = [[i, 0], [i, S - 1], [0, i], [S - 1, i]];
      for (const [x, y] of coords) {
        const idx = (y * S + x) * 4;
        borderSum += (0.299 * data[idx] + 0.587 * data[idx + 1] + 0.114 * data[idx + 2]) / 255;
        borderCnt++;
      }
    }
    const bgLum = borderSum / borderCnt;
    const fg = new Float32Array(S * S);
    let minX = S, minY = S, maxX = 0, maxY = 0, hasInk = false;
    for (let y = 0; y < S; y++) {
      for (let x = 0; x < S; x++) {
        const idx = (y * S + x) * 4;
        const lum = (0.299 * data[idx] + 0.587 * data[idx + 1] + 0.114 * data[idx + 2]) / 255;
        const diff = Math.abs(lum - bgLum);
        const val = diff > 0.14 ? Math.min(1, diff * 1.8) : 0;
        fg[y * S + x] = val;
        if (val > 0.25) {
          hasInk = true;
          if (x < minX) minX = x;
          if (y < minY) minY = y;
          if (x > maxX) maxX = x;
          if (y > maxY) maxY = y;
        }
      }
    }
    if (!hasInk) {
      minX = 8; minY = 8; maxX = S - 8; maxY = S - 8;
    }

    // Crop & resample bounding box into 28x28
    const bw = Math.max(4, maxX - minX + 1);
    const bh = Math.max(4, maxY - minY + 1);
    const out = new Float32Array(GRID * GRID);
    const pad = 3;
    const inner = GRID - pad * 2;
    const scale = inner / Math.max(bw, bh);
    const ox = (GRID - bw * scale) * 0.5;
    const oy = (GRID - bh * scale) * 0.5;

    for (let gy = 0; gy < GRID; gy++) {
      for (let gx = 0; gx < GRID; gx++) {
        const sx = Math.round(minX + (gx - ox) / scale);
        const sy = Math.round(minY + (gy - oy) / scale);
        if (sx >= 0 && sx < S && sy >= 0 && sy < S) {
          out[gy * GRID + gx] = fg[sy * S + sx];
        }
      }
    }
    return gridToFeatures(out);
  }

  function cosine(a, b) {
    let s = 0;
    for (let i = 0; i < a.length; i++) s += a[i] * b[i];
    return s;
  }

  function averageFeatures(list) {
    if (!list.length) return null;
    const grid = new Float32Array(GRID * GRID);
    for (const f of list) {
      for (let i = 0; i < grid.length; i++) grid[i] += f.grid28[i] / list.length;
    }
    return gridToFeatures(grid);
  }

  class BrainClassifier {
    constructor() {
      this.builtins = [];
      this.custom = [];
      this._initBuiltins();
      this._loadCustom();
    }

    _initBuiltins() {
      for (const spec of BUILTIN_SPECS) {
        const base = spec.strokes();
        const f0 = strokesToFeatures(base);
        const fL = strokesToFeatures(rotateStrokes(base, -11));
        const fR = strokesToFeatures(rotateStrokes(base, 11));
        this.builtins.push({
          id: spec.id,
          label: spec.label,
          stage: spec.stage,
          domain: spec.domain,
          isCustom: false,
          grid28: f0.grid28,
          vectors: [f0.vector, fL.vector, fR.vector],
          sampleStrokes: base
        });
      }
    }

    _loadCustom() {
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (!raw) return;
        const parsed = JSON.parse(raw);
        if (!Array.isArray(parsed)) return;
        for (const item of parsed) {
          if (item && item.label && Array.isArray(item.grid28) && item.grid28.length === GRID * GRID) {
            const f = gridToFeatures(new Float32Array(item.grid28));
            this.custom.push({
              id: item.id || ("custom_" + item.label.toLowerCase().replace(/[^a-z0-9]/g, "")),
              label: item.label,
              stage: 0,
              domain: "Taught",
              isCustom: true,
              grid28: f.grid28,
              vectors: [f.vector],
              examplesCount: item.examplesCount || 2
            });
          }
        }
      } catch (_) {}
    }

    _saveCustom() {
      try {
        const payload = this.custom.map((c) => ({
          id: c.id,
          label: c.label,
          examplesCount: c.examplesCount || 2,
          grid28: Array.from(c.grid28, (v) => Math.round(v * 1000) / 1000)
        }));
        localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
      } catch (_) {}
    }

    getStages() {
      return STAGES;
    }

    getStageForMc(mc) {
      let idx = 0;
      for (let i = 0; i < STAGES.length; i++) {
        if (mc >= STAGES[i].mc) idx = i;
      }
      return idx;
    }

    getUnlockedConcepts(stageIdx) {
      const unlockedBuiltins = this.builtins.filter((b) => b.stage <= stageIdx);
      return [...this.custom, ...unlockedBuiltins];
    }

    getLockedConcepts(stageIdx) {
      return this.builtins.filter((b) => b.stage > stageIdx);
    }

    getConceptById(id) {
      return this.custom.find((c) => c.id === id) || this.builtins.find((b) => b.id === id) || null;
    }

    classify(features, stageIdx = 0) {
      if (!features || !features.vector) return [];
      const pool = this.getUnlockedConcepts(stageIdx);
      const scored = pool.map((item) => {
        let best = 0;
        for (const v of item.vectors) {
          const sim = cosine(features.vector, v);
          if (sim > best) best = sim;
        }
        return { item, raw: best };
      });
      scored.sort((a, b) => b.raw - a.raw);

      // Softmax calibration for crisp, readable percentages
      const top = scored.slice(0, 5);
      const temp = 9.5;
      const maxR = top[0] ? top[0].raw : 0;
      let sumExp = 0;
      const exps = top.map((t) => {
        const e = Math.exp((t.raw - maxR) * temp);
        sumExp += e;
        return e;
      });

      return top.slice(0, 3).map((t, idx) => {
        let pct = Math.round((exps[idx] / (sumExp || 1)) * 100);
        // Scale down confidence if raw similarity is very weak
        if (idx === 0 && t.raw < 0.35) pct = Math.min(pct, Math.round(t.raw * 140));
        return {
          id: t.item.id,
          label: t.item.label,
          domain: t.item.domain,
          isCustom: t.item.isCustom,
          confidence: Math.max(1, Math.min(99, pct)),
          raw: t.raw
        };
      });
    }

    addConcept(rawLabel, featureList, stageIdx = 4) {
      const clean = String(rawLabel || "").trim().slice(0, 22);
      if (!clean || !featureList || !featureList.length) return null;
      const avg = averageFeatures(featureList);
      const id = "custom_" + clean.toLowerCase().replace(/[^a-z0-9]+/g, "_") + "_" + Date.now().toString(36).slice(-3);
      const maxSlots = STAGES[Math.min(stageIdx, STAGES.length - 1)].maxCustom;

      // Replace existing custom with same label if present
      const existingIdx = this.custom.findIndex((c) => c.label.toLowerCase() === clean.toLowerCase());
      const entry = {
        id,
        label: clean,
        stage: 0,
        domain: "Taught",
        isCustom: true,
        grid28: avg.grid28,
        vectors: [avg.vector, ...featureList.map((f) => f.vector)],
        examplesCount: featureList.length
      };
      if (existingIdx >= 0) {
        this.custom[existingIdx] = entry;
      } else {
        this.custom.unshift(entry);
        if (this.custom.length > maxSlots) this.custom = this.custom.slice(0, maxSlots);
      }
      this._saveCustom();
      return entry;
    }

    resetCustom() {
      this.custom = [];
      try { localStorage.removeItem(STORAGE_KEY); } catch (_) {}
    }

    exportWeights(stageIdx = 4) {
      const concepts = this.getUnlockedConcepts(stageIdx);
      return {
        model: "usebrain-proto-28x28-v2",
        exportedAt: new Date().toISOString(),
        stage: STAGES[stageIdx].name,
        conceptCount: concepts.length,
        gridSize: GRID,
        concepts: concepts.map((c) => ({
          id: c.id,
          label: c.label,
          domain: c.domain,
          isCustom: c.isCustom,
          prototype28x28: Array.from(c.grid28, (v) => Math.round(v * 1000) / 1000)
        }))
      };
    }

    importWeights(jsonText) {
      const data = JSON.parse(jsonText);
      if (!data || !Array.isArray(data.concepts)) throw new Error("Invalid brain weights JSON");
      let imported = 0;
      for (const c of data.concepts) {
        if (!c.label || !Array.isArray(c.prototype28x28) || c.prototype28x28.length !== GRID * GRID) continue;
        // Skip built-ins unless explicitly custom
        const isBuiltin = this.builtins.some((b) => b.id === c.id);
        if (isBuiltin && !c.isCustom) continue;
        const f = gridToFeatures(new Float32Array(c.prototype28x28));
        const existingIdx = this.custom.findIndex((x) => x.label.toLowerCase() === c.label.toLowerCase());
        const entry = {
          id: c.id || ("imp_" + imported),
          label: String(c.label).slice(0, 22),
          stage: 0,
          domain: "Taught",
          isCustom: true,
          grid28: f.grid28,
          vectors: [f.vector],
          examplesCount: 2
        };
        if (existingIdx >= 0) this.custom[existingIdx] = entry;
        else this.custom.unshift(entry);
        imported++;
      }
      this._saveCustom();
      return imported;
    }

    // Render any 28x28 Float32Array grid onto a target canvas cleanly
    static renderGridToCanvas(grid, canvas, tintColor = "#141413") {
      if (!canvas || !grid) return;
      const g = canvas.getContext("2d");
      const w = canvas.width, h = canvas.height;
      g.clearRect(0, 0, w, h);
      const cellW = w / GRID, cellH = h / GRID;
      for (let y = 0; y < GRID; y++) {
        for (let x = 0; x < GRID; x++) {
          const v = grid[y * GRID + x];
          if (v < 0.04) continue;
          g.globalAlpha = Math.min(1, v * 1.15);
          g.fillStyle = tintColor;
          g.fillRect(x * cellW, y * cellH, Math.ceil(cellW), Math.ceil(cellH));
        }
      }
      g.globalAlpha = 1;
    }
  }

  window.BrainClassifier = BrainClassifier;
  window.BrainFeatures = {
    strokesToFeatures,
    imageToFeatures,
    gridToFeatures,
    STAGES
  };
})();
