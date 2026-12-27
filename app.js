// Brain ($BRAIN) Studio Controller — Teachable Neural Brain + MC-gated Knowledge Unlocks
(function () {
  const CONFIG = {
    mint: "7ki1YgEuuxmj6RKUCvecqLUBzMd2J8EFfuk7Aq7cpump", // Live $BRAIN CA — Jupiter v3 + DexScreener + GeckoTerminal trades
    supply: 1_000_000_000,
    prelaunchMc: 4000,
    demoStartMc: 4000,
    handle: "@usebrainfun"
  };

  let selfTrainedCount = 0;
  const classifier = new window.BrainClassifier();
  const STAGES = classifier.getStages();

  let liveMc = CONFIG.prelaunchMc;
  let activeStage = 0; // User can click any stage to preview, or live feed auto-advances it
  let previewMode = false;
  let currentMode = "draw";
  let lastUserActivity = 0;
  let userPointerDown = false;
  function markUserActivity() { lastUserActivity = Date.now(); }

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
    memCount.textContent = coreCount + " core" + (customCount ? " + " + customCount + " taught" : "") + (selfTrainedCount ? " + " + selfTrainedCount + " self-trained" : "");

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
      markUserActivity();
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
      markUserActivity();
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

  // LIVE MARKET CAP + LIVE BUYS (Jupiter Price v3 + DexScreener + GeckoTerminal trades; no PumpPortal WS)
  // Stays cleanly at $4K (demoStartMc) until a live price feed returns a real price.
  let feedLive = false;
  let lastMcSource = "";
  const activityLog = [];
  const seenTrades = new Set();
  let tradesPrimed = false;
  let geckoPool = null;
  let geckoPoolAt = 0;

  const feedEl = document.getElementById("brain-feed");
  const feedListEl = document.getElementById("brain-feed-list");
  const feedStateEl = document.getElementById("brain-feed-state");
  const toastWrap = document.getElementById("buy-toasts");
  const studyBadge = document.getElementById("study-badge");

  function shortAddr(a) {
    a = String(a || "");
    return a.length > 10 ? a.slice(0, 4) + "…" + a.slice(-4) : a;
  }
  function fmtUsd(v) {
    v = Number(v) || 0;
    if (v >= 1000) return "$" + (v / 1000).toFixed(1) + "K";
    if (v >= 100) return "$" + v.toFixed(0);
    return "$" + v.toFixed(2);
  }
  function fmtSol(v) {
    v = Number(v) || 0;
    if (v >= 10) return v.toFixed(1);
    if (v >= 1) return v.toFixed(2);
    return v.toFixed(3);
  }
  function timeAgo(ts) {
    const s = Math.max(0, Math.round((Date.now() - ts) / 1000));
    if (s < 5) return "now";
    if (s < 60) return s + "s";
    if (s < 3600) return Math.round(s / 60) + "m";
    return Math.round(s / 3600) + "h";
  }

  function pushActivity(entry) {
    entry.ts = entry.ts || Date.now();
    activityLog.unshift(entry);
    if (activityLog.length > 14) activityLog.length = 14;
    renderActivity();
  }

  function renderActivity() {
    if (!feedListEl) return;
    if (!activityLog.length) {
      feedListEl.innerHTML = '<li class="feed-empty">Waiting for live buys. Brain is studying on its own in the meantime.</li>';
      return;
    }
    feedListEl.innerHTML = activityLog.map((e) => {
      const tag = e.kind === "buy" ? "LIVE BUY" : e.kind === "sell" ? "SELL" : e.kind === "mc" ? "MC" : "SELF-TRAIN";
      return '<li class="feed-row feed-' + e.kind + '"><span class="feed-tag mono">' + tag + '</span><span class="feed-text">' + escapeHtml(e.text) + '</span><span class="feed-time mono" data-ts="' + e.ts + '">' + timeAgo(e.ts) + "</span></li>";
    }).join("");
  }
  setInterval(() => {
    if (!feedListEl) return;
    feedListEl.querySelectorAll(".feed-time").forEach((el) => { el.textContent = timeAgo(Number(el.dataset.ts)); });
  }, 5000);

  function showBuyToast(text, kind) {
    if (!toastWrap) return;
    const t = document.createElement("div");
    t.className = "buy-toast " + (kind || "buy");
    t.innerHTML = '<span class="feed-tag mono">' + (kind === "sell" ? "SELL" : "LIVE BUY") + "</span><span>" + escapeHtml(text) + "</span>";
    toastWrap.appendChild(t);
    while (toastWrap.children.length > 3) toastWrap.removeChild(toastWrap.firstChild);
    setTimeout(() => { t.classList.add("out"); setTimeout(() => t.remove(), 400); }, 4200);
  }

  function feedBrain(kind) {
    // juicy squish / hop / synapse burst
    brain.pulse(kind === "buy" ? "learn" : "poke");
    const wrap = document.querySelector(".brain-stage-wrap");
    if (wrap) {
      wrap.classList.remove("fed");
      void wrap.offsetWidth;
      wrap.classList.add("fed");
    }
  }

  function applyLiveMc(mc, source) {
    if (!mc || !Number.isFinite(mc) || mc <= 0) return;
    const prev = liveMc;
    const wasLive = feedLive;
    feedLive = true;
    lastMcSource = source || lastMcSource;
    liveMc = mc;
    const unlockedStage = classifier.getStageForMc(liveMc);
    if (!previewMode && unlockedStage !== activeStage) {
      activeStage = unlockedStage;
      brain.setStage(activeStage);
    }
    const pill = document.getElementById("live-mc-pill");
    if (pill) pill.classList.add("is-live");
    if (feedStateEl) feedStateEl.textContent = "live · " + lastMcSource;
    renderStages();
    renderMemory();
    if (wasLive && mc > prev * 1.002) {
      feedBrain("mc");
      pushActivity({ kind: "mc", text: "Market cap up to " + formatMc(mc) + " · brain grew" });
    } else if (!wasLive) {
      feedBrain("mc");
      pushActivity({ kind: "mc", text: "Live market cap " + formatMc(mc) + " · feed connected" });
    }
  }

  async function getJson(url) {
    const ctrl = typeof AbortController !== "undefined" ? new AbortController() : null;
    const to = ctrl ? setTimeout(() => ctrl.abort(), 8000) : null;
    try {
      const res = await fetch(url, { signal: ctrl ? ctrl.signal : undefined, cache: "no-store" });
      if (!res.ok) return null;
      return await res.json();
    } catch (_) {
      return null;
    } finally {
      if (to) clearTimeout(to);
    }
  }

  async function discoverGeckoPool(force) {
    if (geckoPool && !force && Date.now() - geckoPoolAt < 60000) return geckoPool;
    // search/pools returns 200 {data:[]} before the token is indexed (tokens/{mint}/pools returns 404 and logs a console error)
    const j = await getJson("https://api.geckoterminal.com/api/v2/search/pools?query=" + CONFIG.mint + "&network=solana");
    const want = "solana_" + CONFIG.mint;
    const pools = (j && Array.isArray(j.data) ? j.data : []).filter((pl) => {
      const rel = pl.relationships || {};
      const b = rel.base_token && rel.base_token.data && rel.base_token.data.id;
      const q = rel.quote_token && rel.quote_token.data && rel.quote_token.data.id;
      return !rel.base_token || b === want || q === want;
    });
    if (pools.length) {
      pools.sort((a, b) => Number((b.attributes || {}).reserve_in_usd || 0) - Number((a.attributes || {}).reserve_in_usd || 0));
      const addr = pools[0].attributes && pools[0].attributes.address;
      if (addr) { geckoPool = addr; geckoPoolAt = Date.now(); }
      // MC fallback from GeckoTerminal if Jupiter + DexScreener have nothing yet
      if (!feedLive || lastMcSource === "GeckoTerminal") {
        const at = pools[0].attributes || {};
        const mc = Number(at.market_cap_usd) || Number(at.fdv_usd);
        if (mc > 0 && !jupOrDexFresh()) applyLiveMc(mc, "GeckoTerminal");
      }
    }
    return geckoPool;
  }
  let lastPrimaryPriceAt = 0;
  function jupOrDexFresh() { return Date.now() - lastPrimaryPriceAt < 20000; }

  async function pollPrice() {
    if (!CONFIG.mint) return;
    const j = await getJson("https://lite-api.jup.ag/price/v3?ids=" + CONFIG.mint);
    const p = j && j[CONFIG.mint] && Number(j[CONFIG.mint].usdPrice);
    if (p > 0) {
      lastPrimaryPriceAt = Date.now();
      applyLiveMc(p * CONFIG.supply, "Jupiter");
      return;
    }
    const j2 = await getJson("https://api.dexscreener.com/latest/dex/tokens/" + CONFIG.mint);
    const pairs = j2 && Array.isArray(j2.pairs) ? j2.pairs : [];
    let best = null;
    for (const pr of pairs) {
      const mc = Number(pr.marketCap || pr.fdv);
      if (mc > 0 && (!best || Number(pr.liquidity && pr.liquidity.usd || 0) > Number(best.liquidity && best.liquidity.usd || 0))) best = pr;
    }
    if (best) {
      lastPrimaryPriceAt = Date.now();
      applyLiveMc(Number(best.marketCap || best.fdv), "DexScreener");
      if (!geckoPool && best.pairAddress) { geckoPool = best.pairAddress; geckoPoolAt = Date.now(); }
    }
  }

  function handleTrade(t) {
    const a = t.attributes || t;
    const id = a.tx_hash || t.id;
    if (!id || seenTrades.has(id)) return false;
    seenTrades.add(id);
    const kind = a.kind === "sell" ? "sell" : "buy";
    const wallet = shortAddr(a.tx_from_address);
    const usd = Number(a.volume_in_usd) || 0;
    // SOL leg: buys spend SOL (from), sells receive SOL (to) on SOL-quoted pools; fall back to whichever leg looks like SOL
    const SOL = "So11111111111111111111111111111111111111112";
    let sol = 0;
    if (a.from_token_address === SOL) sol = Number(a.from_token_amount) || 0;
    else if (a.to_token_address === SOL) sol = Number(a.to_token_amount) || 0;
    const amt = (sol > 0 ? fmtSol(sol) + " SOL · " : "") + fmtUsd(usd);
    const text = wallet + " " + (kind === "buy" ? "bought " : "sold ") + amt;
    const ts = a.block_timestamp ? Date.parse(a.block_timestamp) : Date.now();
    pushActivity({ kind, text: text + " → fed to brain", ts: Number.isFinite(ts) ? ts : Date.now() });
    if (kind === "buy") {
      showBuyToast(text, "buy");
      feedBrain("buy");
    } else {
      brain.pulse("poke");
    }
    return true;
  }

  async function pollTrades() {
    if (!CONFIG.mint) return;
    const pool = await discoverGeckoPool(false);
    if (!pool) return;
    const j = await getJson("https://api.geckoterminal.com/api/v2/networks/solana/pools/" + pool + "/trades?trade_volume_in_usd_greater_than=0");
    const list = j && Array.isArray(j.data) ? j.data : [];
    if (!list.length) { tradesPrimed = true; return; }
    // newest first from API; process oldest -> newest
    const ordered = list.slice().sort((x, y) => Date.parse((x.attributes || {}).block_timestamp || 0) - Date.parse((y.attributes || {}).block_timestamp || 0));
    if (!tradesPrimed) {
      // First load: show recent history quietly in the feed (no toast spam), animate only the latest buy if fresh (<2 min)
      tradesPrimed = true;
      const recent = ordered.slice(-6);
      const older = ordered.slice(0, Math.max(0, ordered.length - 6));
      older.forEach((t) => { const a = t.attributes || {}; seenTrades.add(a.tx_hash || t.id); });
      recent.forEach((t, i) => {
        const a = t.attributes || {};
        const id = a.tx_hash || t.id;
        if (!id || seenTrades.has(id)) return;
        const isLast = i === recent.length - 1;
        const ts = Date.parse(a.block_timestamp || "") || 0;
        if (isLast && Date.now() - ts < 120000) { handleTrade(t); return; }
        seenTrades.add(id);
        const kind = a.kind === "sell" ? "sell" : "buy";
        const sol = Number(kind === "buy" ? a.from_token_amount : a.to_token_amount) || 0;
        pushActivity({ kind, text: shortAddr(a.tx_from_address) + (kind === "buy" ? " bought " : " sold ") + (sol > 0 ? fmtSol(sol) + " SOL · " : "") + fmtUsd(a.volume_in_usd), ts: ts || Date.now() });
      });
      return;
    }
    let fresh = 0;
    for (const t of ordered) {
      if (handleTrade(t)) fresh++;
      if (fresh >= 6) break;
    }
    if (fresh) pollPrice();
  }

  function startLiveFeed() {
    if (caText) caText.textContent = CONFIG.mint ? shortAddr(CONFIG.mint) : "pending";
    document.querySelectorAll("[data-ca-link]").forEach((a) => {
      const kind = a.getAttribute("data-ca-link");
      a.href = kind === "dex" ? "https://dexscreener.com/solana/" + CONFIG.mint : "https://pump.fun/coin/" + CONFIG.mint;
    });
    if (!CONFIG.mint) return;
    pollPrice();
    setInterval(pollPrice, 3000);
    pollTrades();
    setInterval(pollTrades, 4000);
  }

  // AUTONOMOUS SELF-LEARNING (background study, clearly labeled; never buys, holders, or MC)
  // Real neural-net pass: draws a mini-concept, runs it through the 28x28 feature pipeline,
  // and logs what the brain guessed. Pauses while the user is drawing/teaching.
  const STUDY = [
    { label: "spiral", strokes: () => { const p = []; for (let i = 0; i <= 60; i++) { const t = i / 60; const a = t * Math.PI * 5; const r = 4 + t * 36; p.push({ x: 50 + Math.cos(a) * r, y: 50 + Math.sin(a) * r }); } return [p]; } },
    { label: "rocket", id: "rocket" },
    { label: "lightning", strokes: () => [[{ x: 58, y: 8 }, { x: 30, y: 52 }, { x: 50, y: 52 }, { x: 40, y: 92 }, { x: 72, y: 42 }, { x: 52, y: 42 }, { x: 58, y: 8 }]] },
    { label: "crown", id: "crown" },
    { label: "diamond", id: "diamond" },
    { label: "moon", id: "moon" },
    { label: "anchor", strokes: () => [[{ x: 50, y: 22 }, { x: 50, y: 84 }], [{ x: 30, y: 36 }, { x: 70, y: 36 }], [{ x: 18, y: 60 }, { x: 26, y: 80 }, { x: 50, y: 88 }, { x: 74, y: 80 }, { x: 82, y: 60 }], circleStudy(50, 14, 7)] },
    { label: "wave", strokes: () => { const p = []; for (let i = 0; i <= 48; i++) { const x = 8 + i * 1.75; p.push({ x, y: 50 + Math.sin(i / 48 * Math.PI * 4) * 22 }); } return [p]; } },
    { label: "key", strokes: () => [circleStudy(28, 50, 16), [{ x: 44, y: 50 }, { x: 88, y: 50 }], [{ x: 74, y: 50 }, { x: 74, y: 64 }], [{ x: 84, y: 50 }, { x: 84, y: 62 }]] },
    { label: "flame", strokes: () => [[{ x: 50, y: 8 }, { x: 66, y: 34 }, { x: 60, y: 40 }, { x: 74, y: 58 }, { x: 66, y: 84 }, { x: 50, y: 92 }, { x: 34, y: 84 }, { x: 26, y: 60 }, { x: 40, y: 44 }, { x: 38, y: 30 }, { x: 50, y: 8 }]] },
    { label: "owl", strokes: () => [circleStudy(50, 54, 36), circleStudy(37, 46, 10), circleStudy(63, 46, 10), [{ x: 46, y: 60 }, { x: 50, y: 67 }, { x: 54, y: 60 }], [{ x: 22, y: 24 }, { x: 32, y: 12 }, { x: 38, y: 26 }], [{ x: 62, y: 26 }, { x: 68, y: 12 }, { x: 78, y: 24 }]] },
    { label: "prism", strokes: () => [[{ x: 50, y: 12 }, { x: 86, y: 80 }, { x: 14, y: 80 }, { x: 50, y: 12 }], [{ x: 6, y: 50 }, { x: 40, y: 50 }], [{ x: 60, y: 46 }, { x: 94, y: 34 }], [{ x: 60, y: 52 }, { x: 94, y: 52 }], [{ x: 60, y: 58 }, { x: 94, y: 70 }]] },
    { label: "star", id: "star" },
    { label: "heart", id: "heart" }
  ];
  function circleStudy(cx, cy, r) {
    const p = [];
    for (let i = 0; i <= 28; i++) { const a = (i / 28) * Math.PI * 2; p.push({ x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r }); }
    return p;
  }
  let studyIdx = Math.floor(Math.random() * STUDY.length);
  let studyRunning = false;

  function studyStrokes(item) {
    if (item.strokes) return item.strokes();
    const c = item.id && classifier.getConceptById(item.id);
    return c && c.sampleStrokes ? c.sampleStrokes : null;
  }

  function userBusy() {
    if (userPointerDown) return true;
    if (Date.now() - lastUserActivity < 9000) return true;
    if (teachStrokes.length || teachExamples.length) return true;
    return false;
  }

  function runSelfStudy() {
    if (studyRunning || document.hidden || userBusy()) return;
    studyRunning = true;
    const item = STUDY[studyIdx % STUDY.length];
    studyIdx++;
    const st = studyStrokes(item);
    const feat = st ? window.BrainFeatures.strokesToFeatures(st) : null;
    if (!feat) { studyRunning = false; return; }
    // Only show the study sketch in the pipeline if the user hasn't drawn anything themselves
    const showInPipeline = !strokes.length && currentMode !== "teach";
    const results = classifier.classify(feat, classifier.getStageForMc(liveMc));
    const top = results[0];
    if (showInPipeline) {
      window.BrainClassifier.renderGridToCanvas(feat.grid28, pipeGrid, "#121211");
      window.BrainClassifier.renderGridToCanvas(feat.edges28, pipeEdges, "#EC4899");
      const bars = pipeShapes.querySelectorAll("span");
      bars.forEach((bar, i) => {
        const v = feat.shapeBins[i] || 0;
        bar.style.height = Math.max(14, Math.round(v * 100)) + "%";
        bar.classList.toggle("lit", v > 0.35);
      });
      if (top) {
        pipeGuessLabel.textContent = top.label;
        pipeGuessConf.textContent = top.confidence + "% · self-train";
      }
    }
    selfTrainedCount++;
    brain.pulse("learn");
    if (studyBadge) {
      studyBadge.textContent = "self-training · " + item.label;
      studyBadge.classList.add("show");
      setTimeout(() => studyBadge.classList.remove("show"), 3200);
    }
    const guess = top ? " · recognized as " + top.label + " (" + top.confidence + "%)" : "";
    pushActivity({ kind: "study", text: "background study: " + item.label + guess });
    renderMemory();
    setTimeout(() => { studyRunning = false; }, 1200);
  }

  function scheduleSelfStudy() {
    const wait = 7000 + Math.random() * 4000;
    setTimeout(() => { try { runSelfStudy(); } catch (_) {} scheduleSelfStudy(); }, wait);
  }

  window.addEventListener("pointerdown", (e) => {
    userPointerDown = true;
    if (e.target && e.target.closest && e.target.closest("canvas, .dropzone, .seg-tab, .chip, button, input")) markUserActivity();
  }, true);
  window.addEventListener("pointerup", () => { userPointerDown = false; if (lastUserActivity) markUserActivity(); }, true);
  window.addEventListener("keydown", (e) => { if (e.target && (e.target.tagName === "INPUT")) markUserActivity(); }, true);

  // Expose tiny QA hook for automated verification
  window.__BRAIN_APP__ = {
    runSampleStrokes,
    switchMode,
    getState: () => ({ mint: CONFIG.mint, liveMc, feedLive, selfTrainedCount, activity: activityLog.slice(0, 8), geckoPool }),
    runSelfStudy,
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
  renderActivity();
  startLiveFeed();
  setTimeout(() => { try { runSelfStudy(); } catch (_) {} }, 3500);
  scheduleSelfStudy();
})();
