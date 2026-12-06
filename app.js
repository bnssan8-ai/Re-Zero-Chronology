(function () {
  "use strict";

  const DATA = window.REZERO_DATA || { eras: [], items: [], totalSideStories: 0 };
  const STORAGE_KEY = "rezero_timeline_progress_v1";

  const CAT_LABELS = {
    ex: "EX Novel",
    prequel: "Prequel",
    anime: "Anime Series",
    main_ln: "Light Novel",
    side_content: "Side Phase",
    if_route: "IF Branch",
  };

  function defaultProgress() {
    return {
      version: 1,
      statuses: { ex2: "reading" },
      completedChapters: {},
      customItems: [],
      notes: {},
    };
  }

  function sanitizeProgress(raw) {
    const base = defaultProgress();
    if (!raw || typeof raw !== "object") return base;
    return {
      version: 1,
      statuses: raw.statuses && typeof raw.statuses === "object" ? { ...raw.statuses } : { ex2: "reading" },
      completedChapters:
        raw.completedChapters && typeof raw.completedChapters === "object" ? { ...raw.completedChapters } : {},
      customItems: Array.isArray(raw.customItems) ? raw.customItems : [],
      notes: raw.notes && typeof raw.notes === "object" ? { ...raw.notes } : {},
    };
  }

  const state = {
    search: "",
    filter: "all",
    statusFilter: "all",
    maxSpoiler: 99,
    activeItemId: null,
    sideIndexSearch: "",
    progress: defaultProgress(),
  };

  // ---------- Utilities ----------
  function $(id) {
    return document.getElementById(id);
  }

  function escapeHtml(str) {
    if (str === null || str === undefined) return "";
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function allItems() {
    const customs = Array.isArray(state.progress.customItems) ? state.progress.customItems : [];
    return [...DATA.items, ...customs];
  }

  function statusOf(itemId) {
    return (state.progress.statuses && state.progress.statuses[itemId]) || "unread";
  }

  function isChapterDone(chId) {
    return Boolean(state.progress.completedChapters && state.progress.completedChapters[chId]);
  }

  function chapterStats(item) {
    const chs = item.chapters || [];
    if (!chs.length) return { total: 0, done: statusOf(item.id) === "completed" ? 1 : 0 };
    let done = 0;
    for (const c of chs) {
      if (isChapterDone(c.id)) done += 1;
    }
    return { total: chs.length, done };
  }

  function iconSvg(name, cls = "h-5 w-5") {
    const paths = {
      tower: '<path stroke-linecap="round" stroke-linejoin="round" d="M12 2l3 5v11l2 3H7l2-3V7l3-5zM9 11h6" />',
      swords: '<path stroke-linecap="round" stroke-linejoin="round" d="M4 20l7-7m-5-3l4-4 8 8-4 4-8-8zm10-6l4 4" />',
      calamity: '<path stroke-linecap="round" stroke-linejoin="round" d="M12 3c3 3 5 6 5 9a5 5 0 11-10 0c0-3 2-6 5-9zm0 6v5" />',
      frost: '<path stroke-linecap="round" stroke-linejoin="round" d="M12 2v20M4.9 6.5l14.2 11M19.1 6.5L4.9 17.5M12 6l-2-2m2 2l2-2" />',
      crown: '<path stroke-linecap="round" stroke-linejoin="round" d="M3 18h18l-1.5-9-4.5 4-3-6-3 6-4.5-4L3 18z" />',
      capital: '<path stroke-linecap="round" stroke-linejoin="round" d="M3 21h18M5 21V9l7-5 7 5v12M9 21v-6h6v6" />',
      mansion: '<path stroke-linecap="round" stroke-linejoin="round" d="M2 21h20M4 21V10l4-3v14m8 0V7l4 3v11M8 21V6l4-3 4 3v15" />',
      whale: '<path stroke-linecap="round" stroke-linejoin="round" d="M3 15c3-5 10-7 16-3-2 4-7 6-13 5l-3-2zm16-3l2-2m-2 2l2 2" />',
      sanctuary: '<path stroke-linecap="round" stroke-linejoin="round" d="M12 3a9 9 0 100 18 9 9 0 000-18zm0 4v10M7 12h10" />',
      watergate: '<path stroke-linecap="round" stroke-linejoin="round" d="M3 17c2-1 4 1 6 0s4-1 6 0 4 1 6 0M6 12V5l6-2 6 2v7" />',
      empire: '<path stroke-linecap="round" stroke-linejoin="round" d="M12 2l2.4 5.2L20 8l-4 4 .9 5.5L12 15l-4.9 2.5L8 12 4 8l5.6-.8L12 2z" />',
      oni: '<path stroke-linecap="round" stroke-linejoin="round" d="M7 5l2 4h6l2-4M6 12a6 6 0 0012 0c0-2-1-3-2-4H8c-1 1-2 2-2 4z" />',
      branch: '<path stroke-linecap="round" stroke-linejoin="round" d="M6 3v12m0 0a3 3 0 103 3m-3-3a3 3 0 00-3 3m12-9a3 3 0 100-6 3 3 0 000 6zm0 0v2a4 4 0 01-4 4H9" />',
    };
    return `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">${paths[name] || paths.capital}</svg>`;
  }

  function themeFor(item) {
    const st = statusOf(item.id);
    const isIf = item.category === "if_route";
    const isReading = st === "reading";
    const isDone = st === "completed";

    if (isIf) {
      return {
        border: isReading
          ? "border-dashed border-2 border-amber-400/80 shadow-glow-gold"
          : isDone
          ? "border-dashed border-2 border-emerald-400/65"
          : "border-dashed border-2 border-rose-500/55 hover:border-rose-400/85",
        bg: "bg-[#150918]/90",
        node: isDone
          ? "bg-emerald-950 border-emerald-400 text-emerald-300 shadow-[0_0_12px_rgba(52,211,153,0.45)]"
          : isReading
          ? "bg-amber-950 border-amber-400 text-amber-300 shadow-glow-gold"
          : "bg-rose-950 border-rose-400 text-rose-300 shadow-glow-crimson",
        badge: "border-rose-500/45 bg-rose-950/55 text-rose-200",
        iconBox: "border-rose-500/40 bg-rose-950/60 text-rose-300",
      };
    }

    if (item.category === "anime") {
      return {
        border: isReading
          ? "border-amber-400/80 shadow-glow-gold"
          : isDone
          ? "border-emerald-400/60"
          : "border-cyan-400/45 hover:border-cyan-300/80",
        bg: "bg-[#091322]/90",
        node: isDone
          ? "bg-emerald-950 border-emerald-400 text-emerald-300"
          : isReading
          ? "bg-amber-950 border-amber-400 text-amber-300 shadow-glow-gold"
          : "bg-cyan-950 border-cyan-400 text-cyan-200 shadow-glow-ice",
        badge: "border-cyan-400/45 bg-cyan-950/50 text-cyan-200",
        iconBox: "border-cyan-400/40 bg-cyan-950/60 text-cyan-300",
      };
    }

    if (item.category === "main_ln") {
      return {
        border: isReading
          ? "border-amber-400/80 shadow-glow-gold"
          : isDone
          ? "border-emerald-400/60"
          : "border-indigo-400/40 hover:border-indigo-300/75",
        bg: "bg-[#0c1024]/88",
        node: isDone
          ? "bg-emerald-950 border-emerald-400 text-emerald-300"
          : isReading
          ? "bg-amber-950 border-amber-400 text-amber-300 shadow-glow-gold"
          : "bg-indigo-950 border-indigo-400 text-indigo-200",
        badge: "border-indigo-400/40 bg-indigo-950/50 text-indigo-200",
        iconBox: "border-indigo-400/35 bg-indigo-950/60 text-indigo-300",
      };
    }

    if (item.category === "ex" || item.category === "prequel") {
      return {
        border: isReading
          ? "border-amber-400/80 shadow-glow-gold"
          : isDone
          ? "border-emerald-400/60"
          : "border-sky-400/35 hover:border-sky-300/75",
        bg: "bg-[#091221]/88",
        node: isDone
          ? "bg-emerald-950 border-emerald-400 text-emerald-300"
          : isReading
          ? "bg-amber-950 border-amber-400 text-amber-300 shadow-glow-gold"
          : "bg-sky-950 border-sky-300 text-sky-200 shadow-glow-ice",
        badge: "border-sky-400/40 bg-sky-950/50 text-sky-200",
        iconBox: "border-sky-400/35 bg-sky-950/60 text-sky-300",
      };
    }

    // side_content & default
    return {
      border: isReading
        ? "border-amber-400/80 shadow-glow-gold"
        : isDone
        ? "border-emerald-400/60"
        : "border-purple-400/40 hover:border-purple-300/75",
      bg: "bg-[#100c22]/88",
      node: isDone
        ? "bg-emerald-950 border-emerald-400 text-emerald-300"
        : isReading
        ? "bg-amber-950 border-amber-400 text-amber-300 shadow-glow-gold"
        : "bg-purple-950 border-purple-400 text-purple-200 shadow-glow-purple",
      badge: "border-purple-400/40 bg-purple-950/50 text-purple-200",
      iconBox: "border-purple-400/35 bg-purple-950/60 text-purple-300",
    };
  }

  // ---------- Pure Browser localStorage Persistence ----------
  function setSyncBadge(text, highlight = false) {
    const badge = $("syncBadge");
    if (!badge) return;
    badge.textContent = text;
    if (highlight) {
      badge.className =
        "rounded-full border border-emerald-400/70 bg-emerald-500/25 px-2.5 py-1 text-[11px] font-medium text-emerald-200 transition";
    } else {
      badge.className =
        "rounded-full border border-emerald-500/35 bg-emerald-500/15 px-2.5 py-1 text-[11px] font-medium text-emerald-300 transition";
    }
  }

  function loadProgress() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        state.progress = sanitizeProgress(JSON.parse(raw));
      } else {
        state.progress = defaultProgress();
        localStorage.setItem(STORAGE_KEY, JSON.stringify(state.progress));
      }
      setSyncBadge("Saved in browser");
    } catch (err) {
      state.progress = defaultProgress();
      setSyncBadge("Memory only");
    }
  }

  let badgeTimer = null;
  function persistProgress() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state.progress));
      setSyncBadge("Saved ✓", true);
      clearTimeout(badgeTimer);
      badgeTimer = setTimeout(() => setSyncBadge("Saved in browser"), 1400);
    } catch (err) {
      setSyncBadge("Storage full");
    }
  }

  // ---------- Progress Mutations ----------
  function setItemStatus(itemId, nextStatus) {
    state.progress.statuses[itemId] = nextStatus;
    const item = allItems().find((x) => x.id === itemId);
    if (item && item.chapters && item.chapters.length) {
      if (nextStatus === "completed") {
        for (const ch of item.chapters) {
          state.progress.completedChapters[ch.id] = true;
        }
      } else if (nextStatus === "unread") {
        for (const ch of item.chapters) {
          delete state.progress.completedChapters[ch.id];
        }
      }
    }
    persistProgress();
    render();
    if (state.activeItemId === itemId) openDetail(itemId);
    if (!$("sideIndexOverlay").classList.contains("hidden")) renderSideIndex();
  }

  function toggleChapter(itemId, chId) {
    if (state.progress.completedChapters[chId]) {
      delete state.progress.completedChapters[chId];
    } else {
      state.progress.completedChapters[chId] = true;
    }

    const item = allItems().find((x) => x.id === itemId);
    if (item && item.chapters && item.chapters.length) {
      const doneCount = item.chapters.filter((c) => isChapterDone(c.id)).length;
      if (doneCount === item.chapters.length) {
        state.progress.statuses[itemId] = "completed";
      } else if (doneCount > 0 && statusOf(itemId) === "unread") {
        state.progress.statuses[itemId] = "reading";
      } else if (doneCount === 0 && statusOf(itemId) === "completed") {
        state.progress.statuses[itemId] = "reading";
      }
    }
    persistProgress();
    render();
    if (state.activeItemId === itemId) openDetail(itemId);
    if (!$("sideIndexOverlay").classList.contains("hidden")) renderSideIndex();
  }

  function markAllChapters(itemId, completed) {
    const item = allItems().find((x) => x.id === itemId);
    if (!item) return;
    for (const ch of item.chapters || []) {
      if (completed) {
        state.progress.completedChapters[ch.id] = true;
      } else {
        delete state.progress.completedChapters[ch.id];
      }
    }
    state.progress.statuses[itemId] = completed ? "completed" : "unread";
    persistProgress();
    render();
    if (state.activeItemId === itemId) openDetail(itemId);
    if (!$("sideIndexOverlay").classList.contains("hidden")) renderSideIndex();
  }

  // ---------- Filtering ----------
  function matchesFilters(item) {
    if ((item.spoilerLevel || 0) > state.maxSpoiler) return false;

    const st = statusOf(item.id);
    if (state.statusFilter !== "all" && st !== state.statusFilter) return false;

    if (state.filter === "prequel-ex" && item.category !== "ex" && item.category !== "prequel") return false;
    if (state.filter === "anime" && item.category !== "anime") return false;
    if (state.filter === "main_ln" && item.category !== "main_ln") return false;
    if (state.filter === "side_content" && item.category !== "side_content") return false;
    if (state.filter === "if-route" && item.category !== "if_route") return false;
    if (state.filter === "turning-point" && !item.turningPoint && st !== "reading") return false;
    if (state.filter === "new-updates" && !item.isNewUpdate) return false;

    if (state.search) {
      const q = state.search.toLowerCase();
      const chText = (item.chapters || [])
        .map((c) => `${c.title || ""} ${c.phaseLabel || ""} ${c.sourceSection || ""}`)
        .join(" ");
      const blob = [
        item.title,
        item.shortTitle,
        item.badge,
        item.sin || "",
        item.timePosition,
        item.phaseRef || "",
        item.phaseChaptersSummary || "",
        item.summarySafe,
        (item.characters || []).join(" "),
        chText,
      ]
        .join(" ")
        .toLowerCase();
      if (!blob.includes(q)) return false;
    }

    return true;
  }

  // ---------- Helpers for Branch Mapping & Jumping ----------
  function buildBranchChildrenMap(items) {
    const map = {};
    for (const it of items) {
      if (it.category === "if_route" && it.divergesFromId) {
        if (!map[it.divergesFromId]) map[it.divergesFromId] = [];
        map[it.divergesFromId].push(it);
      }
    }
    return map;
  }

  function jumpToItem(targetId) {
    let el = document.querySelector(`[data-item-id="${CSS.escape(targetId)}"]`);
    if (!el) {
      // Clear restrictive filters if target is hidden, except spoiler if user intentionally lowered it—reset filters cleanly
      state.filter = "all";
      state.statusFilter = "all";
      state.search = "";
      if ($("searchInputDesktop")) $("searchInputDesktop").value = "";
      if ($("searchInputMobile")) $("searchInputMobile").value = "";
      syncFilterChips();
      render();
      el = document.querySelector(`[data-item-id="${CSS.escape(targetId)}"]`);
    }
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "center" });
      el.classList.remove("highlight-pulse");
      void el.offsetWidth;
      el.classList.add("highlight-pulse");
    }
  }

  // ---------- Render Stats & Continuity Strip ----------
  function renderDashboard(items) {
    let booksDone = 0;
    let totalChapters = 0;
    let chaptersDone = 0;
    const readingItems = [];

    for (const item of items) {
      const st = statusOf(item.id);
      if (st === "completed") booksDone += 1;
      if (st === "reading") readingItems.push(item);

      const chs = item.chapters || [];
      if (chs.length) {
        totalChapters += chs.length;
        for (const c of chs) {
          if (isChapterDone(c.id)) chaptersDone += 1;
        }
      } else {
        totalChapters += 1;
        if (st === "completed") chaptersDone += 1;
      }
    }

    const totalBooks = items.length;
    const booksPct = totalBooks ? Math.round((booksDone / totalBooks) * 100) : 0;
    const chPct = totalChapters ? Math.round((chaptersDone / totalChapters) * 100) : 0;

    $("statBooksDone").textContent = `${booksDone} / ${totalBooks}`;
    $("statBooksPct").textContent = `${booksPct}%`;
    $("barBooks").style.width = `${booksPct}%`;

    $("statChaptersDone").textContent = `${chaptersDone} / ${totalChapters}`;
    $("statChaptersPct").textContent = `${chPct}%`;
    $("barChapters").style.width = `${chPct}%`;

    const strip = $("currentlyReadingStrip");
    if (!readingItems.length) {
      strip.innerHTML = `
        <span class="text-slate-400">No item currently marked <strong class="text-amber-300">Reading</strong>. Open any entry below and mark it as Reading to track what comes next!</span>
      `;
      return;
    }

    const lookup = Object.fromEntries(items.map((x) => [x.id, x]));
    strip.innerHTML = readingItems
      .slice(0, 3)
      .map((item) => {
        const nextChips = (item.connectsTo || [])
          .map((cid) => lookup[cid])
          .filter(Boolean)
          .slice(0, 3)
          .map(
            (next) => `
              <button data-jump-id="${escapeHtml(next.id)}" class="inline-flex items-center gap-1 rounded-lg border border-purple-400/35 bg-purple-950/50 px-2 py-0.5 text-[11px] text-purple-200 hover:border-amber-400/60 hover:text-amber-200 transition">
                <span>→</span>
                <span>${escapeHtml(next.shortTitle || next.title)}</span>
              </button>
            `
          )
          .join("");

        return `
          <div class="flex flex-wrap items-center gap-2 rounded-xl border border-amber-400/40 bg-amber-950/25 px-3 py-1.5">
            <button data-jump-id="${escapeHtml(item.id)}" class="font-semibold text-amber-200 hover:underline">
              ★ ${escapeHtml(item.shortTitle || item.title)}
            </button>
            ${nextChips ? `<span class="text-slate-500 text-[11px]">Next:</span>${nextChips}` : ""}
            <button data-quick-complete="${escapeHtml(item.id)}" class="ml-1 rounded-md border border-emerald-500/40 bg-emerald-950/50 px-2 py-0.5 text-[10px] font-semibold text-emerald-300 hover:bg-emerald-900/60 transition">
              ✓ Mark Done
            </button>
          </div>
        `;
      })
      .join("");
  }

  // ---------- Card Rendering ----------
  function statusButtonHtml(item) {
    const st = statusOf(item.id);
    if (st === "completed") {
      return `
        <button data-cycle-status="${escapeHtml(item.id)}" class="rounded-lg border border-emerald-400/50 bg-emerald-500/20 px-2.5 py-1 text-[11px] font-semibold text-emerald-200 hover:bg-emerald-500/30 transition" title="Click to toggle status">
          ✓ Completed
        </button>
      `;
    }
    if (st === "reading") {
      return `
        <button data-cycle-status="${escapeHtml(item.id)}" class="rounded-lg border border-amber-400/60 bg-amber-500/20 px-2.5 py-1 text-[11px] font-semibold text-amber-200 hover:bg-amber-500/30 transition" title="Click to mark completed">
          ● Reading
        </button>
      `;
    }
    return `
      <button data-cycle-status="${escapeHtml(item.id)}" class="rounded-lg border border-slate-700 bg-slate-800/70 px-2.5 py-1 text-[11px] font-medium text-slate-300 hover:border-amber-400/50 hover:text-amber-200 transition" title="Click to mark as Reading">
        Mark Reading
      </button>
    `;
  }

  function renderPhaseBox(item) {
    if (!item.phaseRef && !item.phaseChaptersSummary) return "";
    const chCount = (item.chapters || []).length;
    return `
      <div class="mt-3 rounded-xl border border-purple-400/25 bg-[#080b18]/80 px-3 py-2 text-[11px]">
        <div class="flex flex-wrap items-center justify-between gap-1.5">
          <span class="font-semibold text-purple-200">
            ${escapeHtml(item.phaseRef || "Phase Reference")}
          </span>
          ${
            chCount > 0
              ? `<span class="text-slate-400">${chCount} tracked chapter${chCount > 1 ? "s" : ""}</span>`
              : ""
          }
        </div>
        ${
          item.phaseChaptersSummary
            ? `<p class="mt-1 text-slate-300/85 leading-relaxed line-clamp-2">${escapeHtml(item.phaseChaptersSummary)}</p>`
            : ""
        }
      </div>
    `;
  }

  function renderCardInner(item, lookup, branchChildrenMap) {
    const theme = themeFor(item);
    const st = statusOf(item.id);
    const chStats = chapterStats(item);
    const showSpoiler = state.maxSpoiler >= (item.spoilerLevel || 0);
    const summaryText =
      showSpoiler && item.summarySpoiler && item.summarySpoiler !== item.summarySafe
        ? item.summarySafe
        : item.summarySafe;

    const isIf = item.category === "if_route";
    const parentItem = isIf && item.divergesFromId ? lookup[item.divergesFromId] : null;
    const childBranches = branchChildrenMap[item.id] || [];

    const chapterMiniBar =
      chStats.total > 0
        ? `
        <div class="mt-3 flex items-center gap-2 text-[11px] text-slate-400">
          <div class="flex-1 h-1.5 rounded-full bg-slate-800 overflow-hidden">
            <div class="h-full ${
              st === "completed" ? "bg-emerald-400" : isIf ? "bg-rose-400" : "bg-purple-400"
            }" style="width:${Math.round((chStats.done / chStats.total) * 100)}%"></div>
          </div>
          <span class="shrink-0 font-medium ${chStats.done === chStats.total ? "text-emerald-300" : "text-slate-300"}">
            ${chStats.done}/${chStats.total} ch
          </span>
        </div>
      `
        : "";

    const branchBanner = parentItem
      ? `
        <div class="mb-2.5 flex flex-wrap items-center gap-2 text-[11px]">
          <span class="inline-flex items-center gap-1 rounded-md border border-rose-500/40 bg-rose-950/60 px-2 py-0.5 font-semibold text-rose-200">
            ⑂ Divergence Branch${item.sin ? ` · Sin of ${escapeHtml(item.sin)}` : ""}
          </span>
          <button data-jump-id="${escapeHtml(parentItem.id)}" class="text-rose-300/90 hover:text-amber-300 hover:underline transition">
            ↑ Branches from ${escapeHtml(parentItem.shortTitle || parentItem.title)}
          </button>
        </div>
      `
      : "";

    const outgoingBranches = childBranches.length
      ? `
        <div class="mt-2.5 flex flex-wrap items-center gap-1.5 text-[11px]">
          <span class="text-rose-300/80 font-medium">⑂ IF Branches off this arc:</span>
          ${childBranches
            .map(
              (b) => `
                <button data-jump-id="${escapeHtml(b.id)}" class="rounded-md border border-rose-500/35 bg-rose-950/40 px-2 py-0.5 text-rose-200 hover:border-rose-400 hover:text-white transition">
                  ${escapeHtml(b.shortTitle || b.title)}
                </button>
              `
            )
            .join("")}
        </div>
      `
      : "";

    const newBadge = item.isNewUpdate
      ? `<span class="rounded-full border border-amber-400/50 bg-amber-500/15 px-2 py-0.5 text-[10px] font-semibold text-amber-200">★ ${escapeHtml(
          item.updateDate || "2025–2026"
        )}</span>`
      : "";

    return `
      <article
        data-item-id="${escapeHtml(item.id)}"
        class="timeline-card rounded-2xl border ${theme.border} ${theme.bg} p-4 sm:p-5 backdrop-blur-md shadow-lg"
      >
        ${branchBanner}
        <div class="flex items-start justify-between gap-3">
          <div class="flex items-start gap-3 min-w-0">
            <div class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border ${theme.iconBox}">
              ${iconSvg(item.icon)}
            </div>
            <div class="min-w-0">
              <div class="flex flex-wrap items-center gap-1.5 mb-1">
                <span class="rounded-full border ${theme.badge} px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide">
                  ${escapeHtml(item.badge || CAT_LABELS[item.category] || item.category)}
                </span>
                ${newBadge}
                <span class="text-[11px] text-slate-400">${escapeHtml(item.timePosition || "")}</span>
              </div>
              <h4 class="font-serif text-base sm:text-lg font-bold text-white leading-snug">
                ${escapeHtml(item.title)}
              </h4>
            </div>
          </div>
          <div class="shrink-0">
            ${statusButtonHtml(item)}
          </div>
        </div>

        <p class="mt-2.5 text-xs sm:text-sm text-slate-300/90 leading-relaxed">
          ${escapeHtml(summaryText || "")}
        </p>

        ${renderPhaseBox(item)}
        ${outgoingBranches}
        ${chapterMiniBar}

        <div class="mt-3.5 pt-3 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-2">
          <div class="flex flex-wrap gap-1.5">
            ${(item.characters || [])
              .slice(0, 4)
              .map(
                (ch) =>
                  `<span class="rounded-md border border-slate-700/70 bg-slate-900/70 px-2 py-0.5 text-[10px] text-slate-300">${escapeHtml(
                    ch
                  )}</span>`
              )
              .join("")}
          </div>
          <button
            data-open-detail="${escapeHtml(item.id)}"
            class="rounded-xl border border-purple-400/40 bg-purple-950/50 px-3 py-1.5 text-xs font-semibold text-purple-100 hover:bg-purple-800/60 transition"
          >
            Chapters &amp; Details →
          </button>
        </div>
      </article>
    `;
  }

  // ---------- Main Render ----------
  function render() {
    const items = allItems();
    const lookup = Object.fromEntries(items.map((x) => [x.id, x]));
    const branchChildrenMap = buildBranchChildrenMap(items);

    renderDashboard(items);

    const visibleItems = items.filter(matchesFilters);
    const mainItems = visibleItems.filter((x) => x.eraId !== "era-au");
    const auItems = visibleItems.filter((x) => x.eraId === "era-au");

    // Result count & reset button
    const hasFilter =
      state.filter !== "all" || state.statusFilter !== "all" || state.search !== "" || state.maxSpoiler < 99;
    $("resultCount").textContent = hasFilter
      ? `Showing ${visibleItems.length} of ${items.length} timeline entries`
      : `Showing all ${items.length} chronological entries`;
    $("resetAllBtn").classList.toggle("hidden", !hasFilter);

    const timelineList = $("timelineList");
    const emptyState = $("emptyState");
    const timelineWrapper = $("timelineWrapper");
    const quickJump = $("quickJumpLinks");

    // Group main timeline items by Era (excluding era-au)
    const eras = DATA.eras.filter((e) => e.id !== "era-au");
    const byEra = new Map();
    for (const e of eras) byEra.set(e.id, []);
    for (const it of mainItems) {
      if (!byEra.has(it.eraId)) {
        // Fallback into last timeline era if unknown custom era
        const firstValid = eras[eras.length - 1]?.id || "era-arc10";
        byEra.get(firstValid).push(it);
      } else {
        byEra.get(it.eraId).push(it);
      }
    }

    const activeEras = eras.filter((e) => (byEra.get(e.id) || []).length > 0);

    if (!visibleItems.length) {
      timelineList.innerHTML = "";
      timelineWrapper.classList.add("hidden");
      emptyState.classList.remove("hidden");
      quickJump.innerHTML = "";
    } else {
      emptyState.classList.add("hidden");
      timelineWrapper.classList.remove("hidden");

      if (!mainItems.length) {
        timelineList.innerHTML = `
          <div class="rounded-2xl border border-slate-800 bg-slate-900/40 p-6 text-center text-xs text-slate-400">
            No main-timeline cards match the current filter. See standalone Non-Canon AUs below or adjust your filter.
          </div>
        `;
      } else {
        let cardCounter = 0;
        timelineList.innerHTML = activeEras
          .map((era) => {
            const eraCards = byEra.get(era.id);
            const cardsHtml = eraCards
              .map((item) => {
                const theme = themeFor(item);
                const isIf = item.category === "if_route";
                const isEven = cardCounter % 2 === 0;
                cardCounter += 1;

                const nodeSymbol = isIf
                  ? `<span class="text-sm font-bold leading-none">⑂</span>`
                  : item.turningPoint || statusOf(item.id) === "reading"
                  ? `<span class="text-sm leading-none">✦</span>`
                  : `<span class="h-2.5 w-2.5 rounded-full bg-current"></span>`;

                return `
                  <div class="relative flex items-start lg:items-center ${
                    isIf ? "pl-14 lg:pl-0" : "pl-12 lg:pl-0"
                  }">
                    <!-- Horizontal Dashed Branch Line for Inline IF Routes -->
                    ${
                      isIf
                        ? `<div class="hidden lg:block absolute top-1/2 ${
                            isEven ? "left-1/2 ml-5 w-8" : "right-1/2 mr-5 w-8"
                          } border-t-2 border-dashed border-rose-500/60"></div>`
                        : ""
                    }

                    <!-- Spine Node -->
                    <div
                      class="absolute left-1 lg:left-1/2 lg:-translate-x-1/2 top-5 lg:top-1/2 lg:-translate-y-1/2 z-10 flex h-8 w-8 items-center justify-center rounded-full border-2 ${theme.node}"
                      title="${escapeHtml(item.shortTitle || item.title)}"
                    >
                      ${nodeSymbol}
                    </div>

                    <!-- Card Slot -->
                    <div class="w-full lg:w-[46%] ${isEven ? "lg:ml-auto" : "lg:mr-auto"}">
                      ${renderCardInner(item, lookup, branchChildrenMap)}
                    </div>
                  </div>
                `;
              })
              .join("");

            return `
              <section id="era-${escapeHtml(era.id)}" data-era-section="${escapeHtml(era.id)}" class="scroll-mt-28 space-y-6">
                <!-- Era Header Banner -->
                <div class="relative z-10 flex justify-start lg:justify-center pl-12 lg:pl-0">
                  <div class="inline-flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-3 rounded-2xl border border-purple-400/35 bg-[#0b0f22]/95 px-4 py-2.5 shadow-glow-purple backdrop-blur-md">
                    <span class="text-[10px] font-bold uppercase tracking-[0.18em] text-purple-300">
                      ${escapeHtml(era.timeLabel)}
                    </span>
                    <span class="hidden sm:inline text-slate-600">•</span>
                    <h3 class="font-serif text-sm sm:text-base font-bold text-white">
                      ${escapeHtml(era.title)}
                    </h3>
                  </div>
                </div>

                <!-- Cards in this Era -->
                <div class="space-y-6">
                  ${cardsHtml}
                </div>
              </section>
            `;
          })
          .join("");
      }

      // Quick Jump Rail Links
      quickJump.innerHTML = [
        ...activeEras.map(
          (era) => `
          <a href="#era-${escapeHtml(era.id)}" class="rounded-lg px-2 py-1 text-[11px] text-slate-300 hover:bg-purple-950/60 hover:text-purple-100 truncate transition">
            ${escapeHtml(era.timeLabel)}
          </a>
        `
        ),
        auItems.length
          ? `<a href="#ifRoutesSection" class="rounded-lg px-2 py-1 text-[11px] text-rose-300 hover:bg-rose-950/60 truncate transition">Phase 11 AUs</a>`
          : "",
      ].join("");
    }

    // Standalone Non-Canon AUs Grid
    const ifSection = $("ifRoutesSection");
    const ifGrid = $("ifRoutesGrid");
    if (!auItems.length) {
      ifSection.classList.add("hidden");
      ifGrid.innerHTML = "";
    } else {
      ifSection.classList.remove("hidden");
      ifGrid.innerHTML = auItems.map((item) => renderCardInner(item, lookup, branchChildrenMap)).join("");
    }
  }

  // ---------- Detail Drawer ----------
  function openDetail(itemId) {
    const items = allItems();
    const item = items.find((x) => x.id === itemId);
    if (!item) return;

    state.activeItemId = itemId;
    const theme = themeFor(item);
    const lookup = Object.fromEntries(items.map((x) => [x.id, x]));
    const st = statusOf(itemId);
    const chStats = chapterStats(item);
    const showSpoiler = state.maxSpoiler >= (item.spoilerLevel || 0);
    const isCustom = itemId.startsWith("custom-");

    $("drawerIcon").className = `flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border ${theme.iconBox}`;
    $("drawerIcon").innerHTML = iconSvg(item.icon, "h-6 w-6");
    $("drawerPeriod").textContent = `${item.timePosition || ""} · ${item.badge || CAT_LABELS[item.category] || ""}`;
    $("drawerTitle").textContent = item.title;

    const statusButtons = ["unread", "reading", "completed"]
      .map((s) => {
        const active = st === s;
        const labels = { unread: "Unread", reading: "● Reading", completed: "✓ Completed" };
        const activeCls =
          s === "completed"
            ? "border-emerald-400 bg-emerald-500/25 text-emerald-100"
            : s === "reading"
            ? "border-amber-400 bg-amber-500/25 text-amber-100"
            : "border-purple-400 bg-purple-500/25 text-purple-100";
        const idleCls = "border-slate-700 bg-slate-900/70 text-slate-300 hover:border-slate-500";
        return `
          <button data-drawer-status="${s}" class="flex-1 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
            active ? activeCls : idleCls
          }">
            ${labels[s]}
          </button>
        `;
      })
      .join("");

    const parentBranch =
      item.divergesFromId && lookup[item.divergesFromId]
        ? `
        <div class="rounded-xl border border-rose-500/35 bg-rose-950/30 p-3 text-xs">
          <div class="font-semibold text-rose-200 mb-1">⑂ Canon Divergence Point</div>
          <p class="text-slate-300">Branches off <button data-drawer-jump="${escapeHtml(
            item.divergesFromId
          )}" class="font-semibold text-amber-300 hover:underline">${escapeHtml(
            lookup[item.divergesFromId].title
          )}</button>${item.sin ? ` (Sin of ${escapeHtml(item.sin)})` : ""}.</p>
        </div>
      `
        : "";

    const phaseGuideHtml =
      item.phaseRef || item.phaseChaptersSummary
        ? `
        <div class="rounded-xl border border-purple-400/35 bg-purple-950/30 p-3.5 text-xs space-y-1.5">
          <div class="font-semibold text-purple-200">${escapeHtml(item.phaseRef || "Phase Placement")}</div>
          ${
            item.phaseChaptersSummary
              ? `<p class="text-slate-300 leading-relaxed">${escapeHtml(item.phaseChaptersSummary)}</p>`
              : ""
          }
        </div>
      `
        : "";

    const chaptersHtml =
      item.chapters && item.chapters.length
        ? `
        <div class="space-y-2.5">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <h4 class="text-xs font-semibold uppercase tracking-widest text-slate-300">
              Chapters / Stories (${chStats.done}/${chStats.total})
            </h4>
            <div class="flex gap-1.5">
              <button data-mark-all="1" class="rounded-lg border border-emerald-500/40 bg-emerald-950/40 px-2.5 py-1 text-[11px] text-emerald-200 hover:bg-emerald-900/50">Check All</button>
              <button data-mark-all="0" class="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-[11px] text-slate-300 hover:text-white">Clear All</button>
            </div>
          </div>
          <div class="max-h-72 overflow-y-auto space-y-1.5 pr-1">
            ${item.chapters
              .map((ch) => {
                const checked = isChapterDone(ch.id);
                const refMeta = [
                  ch.phaseLabel && ch.num ? `${ch.phaseLabel} · Ch. #${ch.num}` : "",
                  ch.newStart && ch.newEnd ? `p.${ch.newStart}–${ch.newEnd}` : "",
                  ch.sourceSection || "",
                  ch.origPages ? `orig p.${ch.origPages}` : "",
                ]
                  .filter(Boolean)
                  .join(" · ");

                return `
                  <label class="flex items-start gap-2.5 rounded-xl border ${
                    checked ? "border-emerald-500/35 bg-emerald-950/15" : "border-slate-800 bg-slate-900/60"
                  } p-2.5 cursor-pointer hover:border-purple-400/40 transition">
                    <input
                      type="checkbox"
                      data-ch-id="${escapeHtml(ch.id)}"
                      ${checked ? "checked" : ""}
                      class="mt-0.5 h-4 w-4 rounded border-slate-600 bg-slate-900 text-emerald-400 focus:ring-purple-500"
                    />
                    <div class="min-w-0 flex-1">
                      <div class="text-xs font-medium ${checked ? "text-emerald-200 line-through decoration-emerald-400/50" : "text-slate-100"}">
                        ${ch.num ? `<span class="text-purple-300 font-semibold mr-1">#${ch.num}</span>` : ""}${escapeHtml(ch.title)}
                      </div>
                      ${refMeta ? `<div class="mt-0.5 text-[11px] text-slate-400">${escapeHtml(refMeta)}</div>` : ""}
                    </div>
                  </label>
                `;
              })
              .join("")}
          </div>
        </div>
      `
        : "";

    const connectionsHtml =
      (item.recommendedAfter || []).length || (item.connectsTo || []).length
        ? `
        <div class="space-y-2 rounded-xl border border-slate-800 bg-slate-900/50 p-3.5 text-xs">
          ${
            (item.recommendedAfter || []).length
              ? `<div>
                  <span class="text-slate-400 font-semibold">Read / Watch After: </span>
                  <div class="mt-1.5 flex flex-wrap gap-1.5">
                    ${item.recommendedAfter
                      .map((id) => lookup[id])
                      .filter(Boolean)
                      .map(
                        (r) =>
                          `<button data-drawer-jump="${escapeHtml(r.id)}" class="rounded-lg border border-slate-700 bg-slate-800/80 px-2.5 py-1 text-[11px] text-slate-200 hover:border-purple-400 transition">← ${escapeHtml(
                            r.shortTitle || r.title
                          )}</button>`
                      )
                      .join("")}
                  </div>
                </div>`
              : ""
          }
          ${
            (item.connectsTo || []).length
              ? `<div>
                  <span class="text-slate-400 font-semibold">Chronologically Leads To: </span>
                  <div class="mt-1.5 flex flex-wrap gap-1.5">
                    ${item.connectsTo
                      .map((id) => lookup[id])
                      .filter(Boolean)
                      .map(
                        (c) =>
                          `<button data-drawer-jump="${escapeHtml(c.id)}" class="rounded-lg border border-purple-400/35 bg-purple-950/50 px-2.5 py-1 text-[11px] text-purple-200 hover:border-amber-400 transition">→ ${escapeHtml(
                            c.shortTitle || c.title
                          )}</button>`
                      )
                      .join("")}
                  </div>
                </div>`
              : ""
          }
        </div>
      `
        : "";

    const existingNote = (state.progress.notes && state.progress.notes[itemId]) || "";

    $("drawerBody").innerHTML = `
      <div>
        <div class="text-[11px] font-semibold uppercase tracking-widest text-slate-400 mb-2">Reading Status</div>
        <div class="flex gap-2">${statusButtons}</div>
      </div>

      ${parentBranch}
      ${phaseGuideHtml}

      <div class="space-y-2 text-xs sm:text-sm text-slate-200 leading-relaxed">
        <p>${escapeHtml(item.summarySafe || "")}</p>
        ${
          item.summarySpoiler && item.summarySpoiler !== item.summarySafe
            ? showSpoiler
              ? `<div class="rounded-xl border border-amber-500/30 bg-amber-950/20 p-3 text-xs text-amber-100/90">
                  <strong class="block text-amber-300 mb-1 uppercase tracking-wider text-[10px]">Spoiler Notes (Arc ${item.spoilerLevel || "?"})</strong>
                  ${escapeHtml(item.summarySpoiler)}
                </div>`
              : `<div class="rounded-xl border border-slate-700 bg-slate-900/70 p-3 text-xs text-slate-400">
                  Spoiler notes hidden by Spoiler Shield (raise Shield above Arc ${item.spoilerLevel} to view).
                </div>`
            : ""
        }
      </div>

      ${chaptersHtml}
      ${connectionsHtml}

      <div class="space-y-1.5">
        <label for="drawerNoteInput" class="block text-[11px] font-semibold uppercase tracking-widest text-slate-400">
          Personal Browser Notes
        </label>
        <textarea id="drawerNoteInput" rows="2" placeholder="Jot down where you stopped or theories..." class="w-full rounded-xl border border-slate-700 bg-slate-900/80 p-2.5 text-xs text-slate-100 focus:border-purple-400 focus:outline-none">${escapeHtml(
          existingNote
        )}</textarea>
      </div>

      ${
        isCustom
          ? `<div class="pt-2 border-t border-slate-800 flex justify-end">
              <button data-delete-custom="${escapeHtml(itemId)}" class="rounded-xl border border-rose-500/40 bg-rose-950/40 px-3 py-1.5 text-xs text-rose-200 hover:bg-rose-900/60">
                Delete Custom Entry
              </button>
            </div>`
          : ""
      }
    `;

    $("drawerBody")
      .querySelectorAll("[data-drawer-status]")
      .forEach((btn) =>
        btn.addEventListener("click", () => setItemStatus(itemId, btn.dataset.drawerStatus))
      );

    $("drawerBody")
      .querySelectorAll("[data-mark-all]")
      .forEach((btn) =>
        btn.addEventListener("click", () => markAllChapters(itemId, btn.dataset.markAll === "1"))
      );

    $("drawerBody")
      .querySelectorAll("[data-ch-id]")
      .forEach((cb) =>
        cb.addEventListener("change", () => toggleChapter(itemId, cb.dataset.chId))
      );

    $("drawerBody")
      .querySelectorAll("[data-drawer-jump]")
      .forEach((btn) =>
        btn.addEventListener("click", () => {
          closeDetail();
          jumpToItem(btn.dataset.drawerJump);
        })
      );

    const noteEl = $("drawerNoteInput");
    if (noteEl) {
      noteEl.addEventListener("input", () => {
        if (!state.progress.notes) state.progress.notes = {};
        state.progress.notes[itemId] = noteEl.value;
        persistProgress();
      });
    }

    const delBtn = $("drawerBody").querySelector("[data-delete-custom]");
    if (delBtn) {
      delBtn.addEventListener("click", () => {
        state.progress.customItems = (state.progress.customItems || []).filter((x) => x.id !== itemId);
        delete state.progress.statuses[itemId];
        persistProgress();
        closeDetail();
        render();
      });
    }

    $("detailOverlay").classList.remove("hidden");
    requestAnimationFrame(() => {
      $("detailBackdrop").classList.remove("opacity-0");
      $("detailPanel").classList.remove("translate-y-full", "lg:translate-x-full");
    });
  }

  function closeDetail() {
    state.activeItemId = null;
    $("detailBackdrop").classList.add("opacity-0");
    $("detailPanel").classList.add("translate-y-full", "lg:translate-x-full");
    setTimeout(() => {
      if (!state.activeItemId) $("detailOverlay").classList.add("hidden");
    }, 280);
  }

  // ---------- 364 Side Stories Modal ----------
  function collectAllPhaseStories() {
    const rows = [];
    const seen = new Set();
    for (const item of allItems()) {
      for (const ch of item.chapters || []) {
        if (ch.phaseLabel && ch.num && !seen.has(ch.id)) {
          seen.add(ch.id);
          rows.push({ item, ch });
        }
      }
    }
    rows.sort((a, b) => (a.ch.phaseNum - b.ch.phaseNum) || (a.ch.num - b.ch.num));
    return rows;
  }

  function renderSideIndex() {
    const allRows = collectAllPhaseStories();
    const q = state.sideIndexSearch.trim().toLowerCase();
    const filtered = q
      ? allRows.filter(({ item, ch }) => {
          const hay = `${ch.title} ${ch.sourceSection || ""} ${ch.phaseLabel} #${ch.num} ${item.title}`.toLowerCase();
          return hay.includes(q);
        })
      : allRows;

    $("sideIndexCount").textContent = `${filtered.length} / ${allRows.length} stories`;
    $("sideIndexBody").innerHTML = filtered
      .map(({ item, ch }) => {
        const done = isChapterDone(ch.id);
        return `
          <tr class="hover:bg-slate-900/60 transition">
            <td class="py-2 pr-2 align-top">
              <input
                type="checkbox"
                data-side-ch="${escapeHtml(ch.id)}"
                data-side-item="${escapeHtml(item.id)}"
                ${done ? "checked" : ""}
                class="h-4 w-4 rounded border-slate-600 bg-slate-900 text-emerald-400 cursor-pointer"
              />
            </td>
            <td class="py-2 pr-3 align-top">
              <div class="${done ? "line-through text-emerald-300/80" : "text-slate-100"} font-medium">
                <span class="text-purple-300 font-semibold mr-1">#${ch.num}</span>${escapeHtml(ch.title)}
              </div>
            </td>
            <td class="py-2 pr-3 align-top hidden sm:table-cell text-slate-400">${escapeHtml(ch.sourceSection || "—")}</td>
            <td class="py-2 pr-3 align-top hidden md:table-cell text-slate-500">${escapeHtml(ch.origPages || "—")}</td>
            <td class="py-2 align-top">
              <button
                data-side-open-item="${escapeHtml(item.id)}"
                class="inline-flex items-center gap-1 rounded-lg border border-purple-400/35 bg-purple-950/50 px-2 py-0.5 text-[11px] font-medium text-purple-200 hover:border-amber-400/60 transition"
                title="View inside ${escapeHtml(item.title)}"
              >
                <span>${escapeHtml(ch.phaseLabel)} · #${ch.num}</span>
                ${ch.newStart ? `<span class="text-slate-400">p.${ch.newStart}–${ch.newEnd}</span>` : ""}
              </button>
            </td>
          </tr>
        `;
      })
      .join("");

    $("sideIndexBody")
      .querySelectorAll("[data-side-ch]")
      .forEach((cb) =>
        cb.addEventListener("change", () => toggleChapter(cb.dataset.sideItem, cb.dataset.sideCh))
      );

    $("sideIndexBody")
      .querySelectorAll("[data-side-open-item]")
      .forEach((btn) =>
        btn.addEventListener("click", () => {
          $("sideIndexOverlay").classList.add("hidden");
          openDetail(btn.dataset.sideOpenItem);
        })
      );
  }

  // ---------- Event Wiring ----------
  function syncFilterChips() {
    document.querySelectorAll(".filter-chip").forEach((chip) => {
      const active = chip.dataset.filter === state.filter;
      chip.className = active
        ? "filter-chip shrink-0 flex items-center gap-1.5 rounded-full border border-purple-400/70 bg-purple-500/25 px-3.5 py-1.5 text-xs font-semibold text-white transition"
        : "filter-chip shrink-0 flex items-center gap-1.5 rounded-full border border-slate-700/70 bg-slate-900/60 px-3.5 py-1.5 text-xs font-medium text-slate-300 hover:border-purple-400/50 transition";
    });

    document.querySelectorAll(".status-filter-chip").forEach((chip) => {
      const active = chip.dataset.statusFilter === state.statusFilter;
      chip.className = active
        ? "status-filter-chip rounded-full border border-amber-400/70 bg-amber-500/20 px-2.5 py-1 text-[11px] font-semibold text-white transition"
        : "status-filter-chip rounded-full border border-slate-700/70 bg-slate-900/60 px-2.5 py-1 text-[11px] font-medium text-slate-300 hover:border-slate-500 transition";
    });
  }

  function resetFilters() {
    state.search = "";
    state.filter = "all";
    state.statusFilter = "all";
    state.maxSpoiler = 99;
    $("searchInputDesktop").value = "";
    $("searchInputMobile").value = "";
    $("clearSearchDesktop").classList.add("hidden");
    $("clearSearchMobile").classList.add("hidden");
    $("spoilerSelectDesktop").value = "99";
    $("spoilerSelectMobile").value = "99";
    syncFilterChips();
    render();
  }

  function bindEvents() {
    // Search sync desktop/mobile
    function updateSearch(val) {
      state.search = val.trim();
      $("searchInputDesktop").value = val;
      $("searchInputMobile").value = val;
      $("clearSearchDesktop").classList.toggle("hidden", !val);
      $("clearSearchMobile").classList.toggle("hidden", !val);
      render();
    }
    $("searchInputDesktop").addEventListener("input", (e) => updateSearch(e.target.value));
    $("searchInputMobile").addEventListener("input", (e) => updateSearch(e.target.value));
    $("clearSearchDesktop").addEventListener("click", () => updateSearch(""));
    $("clearSearchMobile").addEventListener("click", () => updateSearch(""));

    // Spoiler shield
    function updateSpoiler(val) {
      state.maxSpoiler = Number(val) || 99;
      $("spoilerSelectDesktop").value = String(state.maxSpoiler);
      $("spoilerSelectMobile").value = String(state.maxSpoiler);
      render();
    }
    $("spoilerSelectDesktop").addEventListener("change", (e) => updateSpoiler(e.target.value));
    $("spoilerSelectMobile").addEventListener("change", (e) => updateSpoiler(e.target.value));

    // Mobile tools drawer
    $("mobileToolsToggle").addEventListener("click", () => {
      const panel = $("mobileToolsPanel");
      const hidden = panel.classList.toggle("hidden");
      $("mobileToolsToggle").setAttribute("aria-expanded", String(!hidden));
    });

    // Category & Status filters
    $("filterBar").addEventListener("click", (e) => {
      const btn = e.target.closest(".filter-chip");
      if (!btn) return;
      state.filter = btn.dataset.filter;
      syncFilterChips();
      render();
    });

    $("statusFilterBar").addEventListener("click", (e) => {
      const btn = e.target.closest(".status-filter-chip");
      if (!btn) return;
      state.statusFilter = btn.dataset.statusFilter;
      syncFilterChips();
      render();
    });

    $("resetAllBtn").addEventListener("click", resetFilters);
    $("emptyResetBtn").addEventListener("click", resetFilters);

    // Global delegated clicks on timeline cards & strip
    document.addEventListener("click", (e) => {
      const jumpBtn = e.target.closest("[data-jump-id]");
      if (jumpBtn) {
        jumpToItem(jumpBtn.dataset.jumpId);
        return;
      }

      const quickDone = e.target.closest("[data-quick-complete]");
      if (quickDone) {
        setItemStatus(quickDone.dataset.quickComplete, "completed");
        return;
      }

      const cycleBtn = e.target.closest("[data-cycle-status]");
      if (cycleBtn) {
        const id = cycleBtn.dataset.cycleStatus;
        const cur = statusOf(id);
        const next = cur === "unread" ? "reading" : cur === "reading" ? "completed" : "unread";
        setItemStatus(id, next);
        return;
      }

      const openBtn = e.target.closest("[data-open-detail]");
      if (openBtn) {
        openDetail(openBtn.dataset.openDetail);
      }
    });

    // Detail drawer close
    $("closeDrawerBtn").addEventListener("click", closeDetail);
    $("detailBackdrop").addEventListener("click", closeDetail);

    // Side Stories modal
    function openSideIndex() {
      renderSideIndex();
      $("sideIndexOverlay").classList.remove("hidden");
    }
    $("btnAllSideDrawer").addEventListener("click", openSideIndex);
    $("btnAllSideDrawerMobile").addEventListener("click", openSideIndex);
    $("closeSideIndexBtn").addEventListener("click", () => $("sideIndexOverlay").classList.add("hidden"));
    $("sideIndexBackdrop").addEventListener("click", () => $("sideIndexOverlay").classList.add("hidden"));
    $("sideIndexSearch").addEventListener("input", (e) => {
      state.sideIndexSearch = e.target.value;
      renderSideIndex();
    });

    // Populate Era select in Custom Modal
    const eraSelect = $("customEra");
    eraSelect.innerHTML = DATA.eras
      .map((e) => `<option value="${escapeHtml(e.id)}" class="bg-[#0a0d1a]">${escapeHtml(e.timeLabel)} — ${escapeHtml(e.title)}</option>`)
      .join("");

    // Custom Book Modal
    function openCustomModal() {
      $("customModal").showModal();
    }
    $("btnAddCustom").addEventListener("click", openCustomModal);
    $("btnAddCustomMobile").addEventListener("click", openCustomModal);
    $("btnCloseModal").addEventListener("click", () => $("customModal").close());
    $("btnCancelModal").addEventListener("click", () => $("customModal").close());

    $("customForm").addEventListener("submit", (e) => {
      e.preventDefault();
      const title = $("customTitle").value.trim();
      if (!title) return;
      const customId = `custom-${Date.now()}`;
      const chLines = $("customChapters")
        .value.split("\n")
        .map((x) => x.trim())
        .filter(Boolean);
      const newItem = {
        id: customId,
        eraId: $("customEra").value,
        category: $("customCategory").value,
        icon: $("customCategory").value === "if_route" ? "branch" : "capital",
        spoilerLevel: 1,
        turningPoint: false,
        title,
        shortTitle: title,
        badge: "Custom Entry",
        timePosition: $("customTimePos").value.trim() || "Custom Timeline Slot",
        isNewUpdate: true,
        updateDate: "Custom",
        characters: [],
        recommendedAfter: [],
        connectsTo: [],
        summarySafe: $("customSummary").value.trim() || "Added by you in browser storage.",
        summarySpoiler: "",
        chapters: chLines.map((t, idx) => ({
          id: `${customId}-c${idx + 1}`,
          title: t,
          sourceSection: "Custom",
        })),
      };
      state.progress.customItems.push(newItem);
      state.progress.statuses[customId] = "reading";
      persistProgress();
      $("customForm").reset();
      $("customModal").close();
      render();
      jumpToItem(customId);
    });

    // Export / Import JSON (Backup of browser localStorage)
    $("btnExport").addEventListener("click", () => {
      const blob = new Blob([JSON.stringify(state.progress, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "rezero-browser-progress.json";
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    });

    $("importFileInput").addEventListener("change", (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const parsed = JSON.parse(String(reader.result));
          state.progress = sanitizeProgress(parsed);
          persistProgress();
          render();
          setSyncBadge("Imported ✓", true);
        } catch (err) {
          setSyncBadge("Invalid JSON");
        }
      };
      reader.readAsText(file);
      e.target.value = "";
    });

    // Scroll Spine & Scroll-to-Top
    window.addEventListener("scroll", () => {
      const top = window.scrollY;
      $("scrollTopBtn").classList.toggle("hidden", top < 450);
      $("scrollTopBtn").classList.toggle("flex", top >= 450);

      const wrapper = $("timelineWrapper");
      const spine = $("spineProgress");
      if (wrapper && spine) {
        const rect = wrapper.getBoundingClientRect();
        const total = Math.max(rect.height - window.innerHeight * 0.5, 1);
        const passed = Math.min(Math.max(window.innerHeight * 0.45 - rect.top, 0), total);
        spine.style.height = `${Math.round((passed / total) * 100)}%`;
      }
    });

    $("scrollTopBtn").addEventListener("click", () => window.scrollTo({ top: 0, behavior: "smooth" }));

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        if (state.activeItemId) closeDetail();
        if (!$("sideIndexOverlay").classList.contains("hidden")) {
          $("sideIndexOverlay").classList.add("hidden");
        }
      }
    });
  }

  // ---------- Boot ----------
  loadProgress();
  bindEvents();
  syncFilterChips();
  render();
})();
