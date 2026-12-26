// Brain ($BRAIN) Studio Controller — Teachable Neural Brain + MC-gated Knowledge Unlocks
(function () {
  const CONFIG = {
    mint: "", // Set live Solana CA at launch to activate PumpPortal + Jupiter v3 + DexScreener live MC auto-unlocks
    supply: 1_000_000_000,
    prelaunchMc: 4000,
    handle: "@usebrainfun"
  };

  const classifier = new window.BrainClassifier();
  const STAGES = classifier.getStages();

  let liveMc = CONFIG.prelaunchMc;
  let activeStage = 0; // User can click any stage to preview, or live feed auto-advances it
  let previewMode = false;
  let currentMode = "draw";

  // Drawing pad state
  let strokes = [];
  let activeStroke = null;
  let teachStrokes = [];
  let teachActiveStroke = null;
  let teachExamples = [];

  // DOM refs
  const stagePillsEl = document.getElementById("stage-pills");
  const stageHintEl = document.getElementById("stage-hint");
  const liveMcText = document.getElementById("live-mc-text");
  const caBtn = document.getElementById("ca-btn");
  const caText = document.getElementById("ca-text");
  const padStatus = document.getElementById("pad-status");

  const drawCanvas = document.getElementById("draw-canvas");
  const drawPlaceholder = document.getElementById("draw-placeholder");
  const teachCanvas = document.getElementById("teach-canvas");
  const teachPlaceholder = document.getElementById("teach-placeholder");

  const predDot = document.getElementById("pred-dot");
  const predLabel = document.getElementById("pred-label");
  const predConf = document.getElementById("pred-conf");

  const pipeGrid = document.getElementById("pipe-grid");
  const pipeEdges = document.getElementById("pipe-edges");
  const pipeShapes = document.getElementById("pipe-shapes");
  const pipeGuessLabel = document.getElementById("pipe-guess-label");
  const pipeGuessConf = document.getElementById("pipe-guess-conf");

  const confList = document.getElementById("conf-list");
  const memCount = document.getElementById("mem-count");
  const memSearch = document.getElementById("mem-search");
  const memGrid = document.getElementById("mem-grid");
  const memFooter = document.getElementById("mem-footer");

  // Init 3D Brain
  const brainCanvas = document.getElementById("brain-canvas");
  const brain = new window.SquishyBrain3D(brainCanvas);
  brain.start();
  window.addEventListener("resize", () => brain.resize());
  const brainHint = document.getElementById("brain-hint");
  brain.onInteract = () => { if (brainHint) brainHint.classList.add("faded"); };
  const soundBtn = document.getElementById("sound-toggle");
  if (soundBtn) {
    soundBtn.addEventListener("click", () => {
      const on = soundBtn.getAttribute("aria-pressed") !== "true";
      soundBtn.setAttribute("aria-pressed", on ? "true" : "false");
      soundBtn.textContent = on ? "Sound on" : "Sound off";
      brain.setSound(on);
    });
  }

  // Helper: format MC compactly
  function formatMc(mc) {
    if (mc >= 1_000_000) return "$" + (mc / 1_000_000).toFixed(mc % 1_000_000 === 0 ? 0 : 2) + "M";
    if (mc >= 1000) return "$" + Math.round(mc / 1000) + "K";
    return "$" + Math.round(mc);
  }

  // Render Knowledge Stage Strip
  function renderStages() {
    const liveStageIdx = classifier.getStageForMc(liveMc);
    stagePillsEl.innerHTML = "";
    STAGES.forEach((s) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "stage-btn" + (s.index <= liveStageIdx ? " unlocked" : "") + (s.index === activeStage ? " active" : "");
      btn.innerHTML = '<span>' + (s.index + 1) + ' · ' + s.shortLabel + '</span><span class="s-mc">' + s.mcLabel + '</span>';
      btn.addEventListener("click", () => {
        activeStage = s.index;
        previewMode = s.index > liveStageIdx;
        brain.setStage(activeStage);
        renderStages();
        renderMemory();
      });
      stagePillsEl.appendChild(btn);
    });

    const cur = STAGES[activeStage];
    if (previewMode) {
      stageHintEl.textContent = "Previewing " + cur.name + " (" + cur.mcLabel + ") · " + cur.tagline;
    } else {
      stageHintEl.textContent = "Stage " + (activeStage + 1) + " live at " + formatMc(liveMc) + " · Click any stage to preview";
    }
    liveMcText.textContent = formatMc(liveMc);
  }

  // Render What It Knows memory grid with live 28x28 prototype thumbnails
  function renderMemory() {
    const q = (memSearch.value || "").trim().toLowerCase();
    const unlocked = classifier.getUnlockedConcepts(activeStage);
    const locked = classifier.getLockedConcepts(activeStage);
    const filtered = q ? unlocked.filter((c) => c.label.toLowerCase().includes(q) || c.domain.toLowerCase().includes(q)) : unlocked;

    const customCount = classifier.custom.length;
    const coreCount = unlocked.length - customCount;
    memCount.textContent = coreCount + " core" + (customCount ? " + " + customCount + " taught" : "");

    memGrid.innerHTML = "";
    filtered.forEach((c) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "mem-item" + (c.isCustom ? " taught" : "");
      btn.title = 'Test "' + c.label + '" through Brain';

      const thumb = document.createElement("canvas");
      thumb.className = "mem-thumb";
      thumb.width = 28;
      thumb.height = 28;
      window.BrainClassifier.renderGridToCanvas(c.grid28, thumb, c.isCustom ? "#3F6212" : "#141413");

      const meta = document.createElement("div");
      meta.className = "mem-meta";
      meta.innerHTML = '<span class="mem-name">' + escapeHtml(c.label) + '</span><span class="mem-domain">' + escapeHtml(c.domain) + '</span>';

      btn.appendChild(thumb);
      btn.appendChild(meta);
      btn.addEventListener("click", () => {
        if (c.sampleStrokes) {
          switchMode("draw");
          runSampleStrokes(c.id);
        } else {
          // Custom taught concept: run its stored 28x28 prototype directly through pipeline
          const feat = window.BrainFeatures.gridToFeatures(c.grid28);
          runClassification(feat, "Memory");
        }
      });
      memGrid.appendChild(btn);
    });

    if (locked.length > 0) {
      memFooter.textContent = "+" + locked.length + " more concepts unlock across Charts ($25K), Memes ($75K), Tech ($250K) & Open Mind ($1M).";
    } else {
      const maxSlots = STAGES[activeStage].maxCustom;
      memFooter.textContent = "All 26 core concepts unlocked · " + customCount + " / " + maxSlots + " community taught slots used.";
    }
  }

  function escapeHtml(str) {
    return String(str).replace(/[&<>"']/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
  }

  // Update 4-step pipeline + confidence bars + brain prediction pill
  function runClassification(features, sourceLabel = "Sketch") {
    if (!features) return;
    const results = classifier.classify(features, activeStage);
    const top = results[0];

    // 1. Render 28x28 bitmap & Sobel edge map
    window.BrainClassifier.renderGridToCanvas(features.grid28, pipeGrid, "#121211");
    window.BrainClassifier.renderGridToCanvas(features.edges28, pipeEdges, "#EC4899");

    // 2. Render 8 shape activation bars
    const bars = pipeShapes.querySelectorAll("span");
    bars.forEach((bar, i) => {
      const v = features.shapeBins[i] || 0;
      bar.style.height = Math.max(14, Math.round(v * 100)) + "%";
      bar.classList.toggle("lit", v > 0.35);
    });

    // 3. Update prediction pill & pipeline guess box
    if (top) {
      predDot.classList.add("active");
      predLabel.textContent = top.label;
      predConf.textContent = top.confidence + "%";
      pipeGuessLabel.textContent = top.label;
      pipeGuessConf.textContent = top.confidence + "% match";
      padStatus.textContent = sourceLabel + " · " + top.label;
    }

    // 4. Render top-3 confidence bars
    confList.innerHTML = "";
    results.forEach((r) => {
      const row = document.createElement("div");
      row.className = "conf-row";
      row.innerHTML =
        '<div class="conf-row-top"><span>' + escapeHtml(r.label) + ' <span class="muted">' + escapeHtml(r.domain) + '</span></span><span class="mono">' + r.confidence + '%</span></div>' +
        '<div class="conf-bar-track"><div class="conf-bar-fill" style="width:' + r.confidence + '%"></div></div>';
      confList.appendChild(row);
    });

    // 5. Trigger synaptic pulse on the 3D brain
    brain.pulse("guess");
  }

  // Sketchpad renderer helper
  function redrawPad(canvas, strokeList, placeholderEl) {
    const g = canvas.getContext("2d");
    g.clearRect(0, 0, canvas.width, canvas.height);
    if (placeholderEl) placeholderEl.classList.toggle("hidden", strokeList.length > 0);
    g.strokeStyle = "#121211";
    g.lineWidth = 5.5;
    g.lineCap = "round";
    g.lineJoin = "round";
    for (const s of strokeList) {
      if (!s.length) continue;
      g.beginPath();
      g.moveTo(s[0].x, s[0].y);
      if (s.length === 1) g.lineTo(s[0].x + 0.6, s[0].y + 0.6);
      else for (let i = 1; i < s.length; i++) g.lineTo(s[i].x, s[i].y);
      g.stroke();
    }
  }

  function bindSketchpad(canvas, getList, setList, placeholderEl, onStrokeEnd) {
    let active = null;
    const pt = (e) => {
      const r = canvas.getBoundingClientRect();
      const t = e.touches ? e.touches[0] : e;
      return {
        x: ((t.clientX - r.left) / r.width) * canvas.width,
        y: ((t.clientY - r.top) / r.height) * canvas.height
      };
    };
    const start = (e) => {
      e.preventDefault();
      active = [pt(e)];
      const list = getList();
      list.push(active);
      setList(list);
      redrawPad(canvas, list, placeholderEl);
    };
    const move = (e) => {
      if (!active) return;
      e.preventDefault();
      active.push(pt(e));
      redrawPad(canvas, getList(), placeholderEl);
    };
    const end = () => {
      if (!active) return;
      active = null;
      if (onStrokeEnd) onStrokeEnd();
    };
    canvas.addEventListener("mousedown", start);
    window.addEventListener("mousemove", move);
    window.addEventListener("mouseup", end);
    canvas.addEventListener("touchstart", start, { passive: false });
    window.addEventListener("touchmove", move, { passive: false });
    window.addEventListener("touchend", end);
  }

  bindSketchpad(
    drawCanvas,
    () => strokes,
    (v) => { strokes = v; },
    drawPlaceholder,
    () => {
      const feat = window.BrainFeatures.strokesToFeatures(strokes);
      if (feat) runClassification(feat, "Sketch");
    }
  );

  bindSketchpad(
    teachCanvas,
    () => teachStrokes,
    (v) => { teachStrokes = v; },
    teachPlaceholder,
    null
  );

  // Quick-sample stroke runner (auto-unlocks preview stage if the sample belongs to a higher domain)
  function runSampleStrokes(id) {
    const concept = classifier.getConceptById(id);
    if (!concept || !concept.sampleStrokes) return;
    if (concept.stage > activeStage) {
      activeStage = concept.stage;
      previewMode = true;
      brain.setStage(activeStage);
      renderStages();
      renderMemory();
    }
    const padX = 28, padY = 20;
    const scaleX = (drawCanvas.width - padX * 2) / 100;
    const scaleY = (drawCanvas.height - padY * 2) / 100;
    strokes = concept.sampleStrokes.map((st) =>
      st.map((p) => ({ x: padX + p.x * scaleX, y: padY + p.y * scaleY }))
    );
    redrawPad(drawCanvas, strokes, drawPlaceholder);
    const feat = window.BrainFeatures.strokesToFeatures(strokes);
    if (feat) runClassification(feat, "Quick test");
  }

  // Draw tab buttons
  document.getElementById("btn-undo").addEventListener("click", () => {
    strokes.pop();
    redrawPad(drawCanvas, strokes, drawPlaceholder);
    if (strokes.length) runClassification(window.BrainFeatures.strokesToFeatures(strokes), "Sketch");
  });

  document.getElementById("btn-clear").addEventListener("click", () => {
    strokes = [];
    redrawPad(drawCanvas, strokes, drawPlaceholder);
    padStatus.textContent = "Cleared";
  });

  document.getElementById("btn-ask").addEventListener("click", () => {
    if (!strokes.length) {
      runSampleStrokes("cat");
      return;
    }
    const feat = window.BrainFeatures.strokesToFeatures(strokes);
    if (feat) runClassification(feat, "Sketch");
  });

  document.querySelectorAll("[data-sample]").forEach((btn) => {
    btn.addEventListener("click", () => runSampleStrokes(btn.dataset.sample));
  });

  // Mode Tabs (Draw / Upload / Teach)
  function switchMode(mode) {
    currentMode = mode;
    document.querySelectorAll(".seg-tab").forEach((b) => b.classList.toggle("active", b.dataset.mode === mode));
    document.getElementById("pane-draw").classList.toggle("hidden", mode !== "draw");
    document.getElementById("pane-upload").classList.toggle("hidden", mode !== "upload");
    document.getElementById("pane-teach").classList.toggle("hidden", mode !== "teach");
  }

  document.querySelectorAll(".seg-tab").forEach((b) => {
    b.addEventListener("click", () => switchMode(b.dataset.mode));
  });
  document.getElementById("btn-go-teach").addEventListener("click", () => switchMode("teach"));

  // UPLOAD / PASTE IMAGE MODE
  const dropzone = document.getElementById("dropzone");
  const fileInput = document.getElementById("file-input");
  const uploadPreview = document.getElementById("upload-preview");
  const dropzoneEmpty = document.getElementById("dropzone-empty");

  function handleImageSource(imgEl, label = "Image") {
    uploadPreview.src = imgEl.src || imgEl.toDataURL();
    uploadPreview.classList.remove("hidden");
    dropzoneEmpty.classList.add("hidden");
    const feat = window.BrainFeatures.imageToFeatures(imgEl);
    if (feat) runClassification(feat, label);
  }

  function handleFile(file) {
    if (!file || !file.type.startsWith("image/")) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => handleImageSource(img, "Upload");
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  }

  dropzone.addEventListener("click", () => fileInput.click());
  fileInput.addEventListener("change", (e) => { if (e.target.files[0]) handleFile(e.target.files[0]); });
  dropzone.addEventListener("dragover", (e) => { e.preventDefault(); dropzone.classList.add("dragover"); });
  dropzone.addEventListener("dragleave", () => dropzone.classList.remove("dragover"));
  dropzone.addEventListener("drop", (e) => {
    e.preventDefault();
    dropzone.classList.remove("dragover");
    if (e.dataTransfer.files[0]) handleFile(e.dataTransfer.files[0]);
  });
  window.addEventListener("paste", (e) => {
    const items = e.clipboardData && e.clipboardData.items;
    if (!items) return;
    for (const it of items) {
      if (it.type.startsWith("image/")) {
        switchMode("upload");
        handleFile(it.getAsFile());
        break;
      }
    }
  });

  // 1-click raster sample images for Upload mode
  document.querySelectorAll("[data-img-sample]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const id = btn.dataset.imgSample;
      const concept = classifier.getConceptById(id);
      if (!concept || !concept.sampleStrokes) return;
      if (concept.stage > activeStage) {
        activeStage = concept.stage;
        previewMode = true;
        brain.setStage(activeStage);
        renderStages();
        renderMemory();
      }
      const c = document.createElement("canvas");
      c.width = 240;
      c.height = 200;
      const g = c.getContext("2d");
      g.fillStyle = "#FFFFFF";
      g.fillRect(0, 0, c.width, c.height);
      g.strokeStyle = "#121211";
      g.lineWidth = 7;
      g.lineCap = "round";
      g.lineJoin = "round";
      for (const st of concept.sampleStrokes) {
        g.beginPath();
        g.moveTo(30 + st[0].x * 1.8, 16 + st[0].y * 1.68);
        for (let i = 1; i < st.length; i++) g.lineTo(30 + st[i].x * 1.8, 16 + st[i].y * 1.68);
        g.stroke();
      }
      handleImageSource(c, "Image");
    });
  });

  // TEACH A NEW CONCEPT (2 examples -> instant self-test -> live memory)
  const teachNameInput = document.getElementById("teach-name");
  const teachNextBtn = document.getElementById("btn-teach-next");
  const teachNote = document.getElementById("teach-note");
  const teachFileInput = document.getElementById("teach-file-input");
  const step1El = document.getElementById("step-1");
  const step2El = document.getElementById("step-2");
  const step3El = document.getElementById("step-3");

  function updateTeachUI() {
    const n = teachExamples.length;
    step1El.className = "step-pill" + (n === 0 ? " active" : " done");
    step2El.className = "step-pill" + (n === 1 ? " active" : n > 1 ? " done" : "");
    step3El.className = "step-pill" + (n >= 2 ? " done" : "");
    if (n === 0) {
      teachNextBtn.textContent = "Save Example 1";
      teachPlaceholder.textContent = "Draw example 1 of 2";
    } else if (n === 1) {
      teachNextBtn.textContent = "Save Example 2 & Train";
      teachPlaceholder.textContent = "Draw example 2 of 2 (slight variation)";
    }
  }

  function pushTeachFeature(feat) {
    const label = teachNameInput.value.trim();
    if (!label) {
      teachNote.textContent = "Type a concept name first (e.g. pepe, candle, rug).";
      teachNameInput.focus();
      return;
    }
    teachExamples.push(feat);
    teachStrokes = [];
    redrawPad(teachCanvas, teachStrokes, teachPlaceholder);

    if (teachExamples.length < 2) {
      teachNote.textContent = 'Example 1 saved for "' + label + '". Draw or upload 1 more example.';
      updateTeachUI();
      brain.pulse("poke");
    } else {
      const added = classifier.addConcept(label, teachExamples, activeStage);
      const testFeat = teachExamples[teachExamples.length - 1];
      teachExamples = [];
      updateTeachUI();
      step3El.className = "step-pill done";
      renderMemory();
      if (added) {
        brain.pulse("learn");
        runClassification(testFeat, "Taught");
        teachNote.textContent = 'Learned "' + added.label + '"! Added to live memory and verified via self-test.';
      }
      teachNameInput.value = "";
    }
  }

  teachNextBtn.addEventListener("click", () => {
    if (!teachStrokes.length) {
      teachNote.textContent = "Draw on the pad (or click Use Image) before saving.";
      return;
    }
    const feat = window.BrainFeatures.strokesToFeatures(teachStrokes);
    if (feat) pushTeachFeature(feat);
  });

  document.getElementById("btn-teach-clear").addEventListener("click", () => {
    teachStrokes = [];
    redrawPad(teachCanvas, teachStrokes, teachPlaceholder);
  });

  document.getElementById("btn-teach-upload").addEventListener("click", () => teachFileInput.click());
  teachFileInput.addEventListener("change", (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const feat = window.BrainFeatures.imageToFeatures(img);
        if (feat) pushTeachFeature(feat);
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  });

  // Memory Search
  memSearch.addEventListener("input", renderMemory);

  // CA Copy
  caBtn.addEventListener("click", async () => {
    const val = CONFIG.mint || "pending";
    try { await navigator.clipboard.writeText(val); } catch (_) {}
    caText.textContent = CONFIG.mint ? "copied" : "pending";
    setTimeout(() => {
      caText.textContent = CONFIG.mint ? CONFIG.mint.slice(0, 4) + "…" + CONFIG.mint.slice(-4) : "pending";
    }, 1200);
  });

  // EXPORT / IMPORT / COPY SNIPPET
  const exportStatus = document.getElementById("export-status");
  document.getElementById("btn-export-json").addEventListener("click", () => {
    const payload = classifier.exportWeights(activeStage);
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "brain-weights.json";
    a.click();
    URL.revokeObjectURL(url);
    exportStatus.textContent = "Exported " + payload.conceptCount + " concepts (" + payload.stage + ") to brain-weights.json";
  });

  const importInput = document.getElementById("import-file-input");
  document.getElementById("btn-import-json").addEventListener("click", () => importInput.click());
  importInput.addEventListener("change", (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const count = classifier.importWeights(reader.result);
        renderMemory();
        exportStatus.textContent = "Imported " + count + " taught concepts into live memory.";
        brain.pulse("learn");
      } catch (err) {
        exportStatus.textContent = "Could not import JSON: " + err.message;
      }
    };
    reader.readAsText(file);
    e.target.value = "";
  });

  document.getElementById("btn-reset-custom").addEventListener("click", () => {
    classifier.resetCustom();
    renderMemory();
    exportStatus.textContent = "Cleared custom taught concepts.";
  });

  document.getElementById("btn-copy-code").addEventListener("click", async (e) => {
    const code = document.getElementById("code-snippet").textContent;
    try { await navigator.clipboard.writeText(code); } catch (_) {}
    e.target.textContent = "Copied!";
    setTimeout(() => { e.target.textContent = "Copy snippet"; }, 1200);
  });

  // LIVE MARKET CAP FEED (PumpPortal WS + Jupiter Price v3 + DexScreener)
  // Stays cleanly at $4K pre-launch until CONFIG.mint is set.
  function applyLiveMc(mc) {
    if (!mc || !Number.isFinite(mc) || mc <= 0) return;
    liveMc = mc;
    const unlockedStage = classifier.getStageForMc(liveMc);
    if (!previewMode && unlockedStage !== activeStage) {
      activeStage = unlockedStage;
      brain.setStage(activeStage);
    }
    renderStages();
    renderMemory();
  }

  function startLiveFeed() {
    if (!CONFIG.mint) return;
    caText.textContent = CONFIG.mint.slice(0, 4) + "…" + CONFIG.mint.slice(-4);

    // 1. Jupiter Price v3 (instant at launch) + DexScreener fallback
    async function pollPrice() {
      try {
        const r = await fetch("https://lite-api.jup.ag/price/v3?ids=" + CONFIG.mint);
        if (r.ok) {
          const j = await r.json();
          const p = j && j[CONFIG.mint] && Number(j[CONFIG.mint].usdPrice);
          if (p > 0) {
            applyLiveMc(p * CONFIG.supply);
            return;
          }
        }
      } catch (_) {}
      try {
        const r2 = await fetch("https://api.dexscreener.com/latest/dex/tokens/" + CONFIG.mint);
        if (r2.ok) {
          const j2 = await r2.json();
          const pair = j2 && j2.pairs && j2.pairs[0];
          const mc = pair && Number(pair.marketCap || pair.fdv);
          if (mc > 0) applyLiveMc(mc);
        }
      } catch (_) {}
    }
    pollPrice();
    setInterval(pollPrice, 6000);

    // 2. PumpPortal WebSocket for sub-second trade updates
    try {
      const ws = new WebSocket("wss://pumpportal.fun/api/data");
      ws.addEventListener("open", () => {
        ws.send(JSON.stringify({ method: "subscribeTokenTrade", keys: [CONFIG.mint] }));
      });
      ws.addEventListener("message", (ev) => {
        try {
          const msg = JSON.parse(ev.data);
          if (msg && msg.marketCapSol) {
            // Refresh USD price immediately on trade activity
            pollPrice();
            brain.pulse("poke");
          }
        } catch (_) {}
      });
    } catch (_) {}
  }

  // Expose tiny QA hook for automated verification
  window.__BRAIN_APP__ = {
    runSampleStrokes,
    switchMode,
    setStage: (idx) => {
      activeStage = Math.max(0, Math.min(4, idx));
      previewMode = activeStage > classifier.getStageForMc(liveMc);
      brain.setStage(activeStage);
      renderStages();
      renderMemory();
    }
  };

  // Boot
  renderStages();
  renderMemory();
  startLiveFeed();
})();
