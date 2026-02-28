// ========================================
// OpenCode Tips Reference — App Logic
// ========================================

(function () {
  "use strict";

  // State
  let tips = [];
  let categories = [];
  let activeCategory = "all";
  let searchQuery = "";
  let expandedCards = new Set();

  // DOM refs
  const tipsContainer = document.getElementById("tipsContainer");
  const categoryBar = document.getElementById("categoryBar");
  const searchInput = document.getElementById("searchInput");
  const searchClear = document.getElementById("searchClear");
  const emptyState = document.getElementById("emptyState");
  const emptyReset = document.getElementById("emptyReset");
  const tipCount = document.getElementById("tipCount");
  const toast = document.getElementById("toast");

  // ========================================
  // Load Data
  // ========================================
  async function init() {
    try {
      const res = await fetch("tips.json");
      const data = await res.json();
      tips = data.tips;
      categories = data.categories;
      document.getElementById("versionBadge").textContent = "v" + data.version;
      const footerVersion = document.getElementById("footerVersion");
      const footerCount = document.getElementById("footerTipCount");
      if (footerVersion) footerVersion.textContent = "v" + data.version;
      if (footerCount) footerCount.textContent = tips.length;
      renderCategories();
      renderTips();
      bindEvents();
    } catch (err) {
      tipsContainer.innerHTML =
        '<p style="padding:2rem;color:var(--text-secondary)">Failed to load tips.json. Make sure the file exists in the same directory.</p>';
      console.error("Failed to load tips:", err);
    }
  }

  // ========================================
  // Render Categories
  // ========================================
  function renderCategories() {
    const allCount = tips.length;
    let html = `<button class="category-pill active" data-category="all">All <span class="cat-count">${allCount}</span></button>`;

    categories.forEach((cat) => {
      const count = tips.filter((t) => t.category === cat.id).length;
      html += `<button class="category-pill" data-category="${cat.id}">${cat.icon} ${cat.label} <span class="cat-count">${count}</span></button>`;
    });

    categoryBar.innerHTML = html;
  }

  // ========================================
  // Render Tips
  // ========================================
  function renderTips() {
    const filtered = getFilteredTips();
    const total = tips.length;
    const showing = filtered.length;

    // Update count
    if (searchQuery || activeCategory !== "all") {
      tipCount.textContent = `${showing} of ${total} tips`;
    } else {
      tipCount.textContent = `${total} tips`;
    }

    // Show/hide empty state
    if (filtered.length === 0) {
      tipsContainer.classList.add("hidden");
      emptyState.classList.remove("hidden");
      return;
    }

    tipsContainer.classList.remove("hidden");
    emptyState.classList.add("hidden");

    const html = filtered
      .map((tip) => {
        const cat = categories.find((c) => c.id === tip.category);
        const isExpanded = expandedCards.has(tip.id);
        const shortcutHtml = tip.shortcut
          ? renderShortcut(tip.shortcut)
          : "";
        const tipText = searchQuery
          ? highlightText(tip.tip, searchQuery)
          : tip.tip;
        const descText = searchQuery
          ? highlightText(tip.description, searchQuery)
          : tip.description;

        return `
        <article class="tip-card ${isExpanded ? "expanded" : ""}" data-id="${tip.id}" tabindex="0" aria-expanded="${isExpanded}" role="article">
          <div class="tip-card-header">
            <div class="tip-text">${tipText}</div>
            <div class="tip-card-actions">
              <button class="tip-action-btn copy-btn" data-tip="${escapeAttr(tip.tip)}" title="Copy tip" aria-label="Copy tip text">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>
              </button>
              <button class="tip-action-btn expand-btn" title="${isExpanded ? "Collapse" : "Expand"}" aria-label="${isExpanded ? "Collapse description" : "Expand description"}" aria-expanded="${isExpanded}">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"/></svg>
              </button>
            </div>
          </div>
          <div class="tip-meta">
            ${shortcutHtml}
            <span class="tip-category-tag">${cat ? cat.icon + " " + cat.label : ""}</span>
          </div>
          <div class="tip-description" id="desc-${tip.id}">${descText}</div>
        </article>`;
      })
      .join("");

    tipsContainer.innerHTML = html;
  }

  // ========================================
  // Filter Logic
  // ========================================
  function getFilteredTips() {
    let result = tips;

    // Category filter
    if (activeCategory !== "all") {
      result = result.filter((t) => t.category === activeCategory);
    }

    // Search filter
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      result = result.filter((t) => {
        return (
          t.tip.toLowerCase().includes(q) ||
          t.description.toLowerCase().includes(q) ||
          (t.shortcut && t.shortcut.toLowerCase().includes(q)) ||
          t.keywords.some((k) => k.toLowerCase().includes(q))
        );
      });
    }

    return result;
  }

  // ========================================
  // Keyboard Shortcut Rendering
  // ========================================
  function renderShortcut(shortcut) {
    if (!shortcut) return "";

    // Split composite shortcuts like "Ctrl+X N" into parts
    const parts = shortcut.split("+").map((p) => p.trim());
    const kbdParts = parts
      .map((p) => `<span class="kbd">${escapeHtml(p)}</span>`)
      .join('<span class="kbd-separator">+</span>');

    return kbdParts;
  }

  // ========================================
  // Search Highlighting
  // ========================================
  function highlightText(text, query) {
    if (!query) return escapeHtml(text);
    const escaped = escapeHtml(text);
    const escapedQuery = escapeHtml(query).replace(
      /[.*+?^${}()|[\]\\]/g,
      "\\$&"
    );
    const regex = new RegExp(`(${escapedQuery})`, "gi");
    return escaped.replace(regex, "<mark>$1</mark>");
  }

  // ========================================
  // Event Binding
  // ========================================
  function bindEvents() {
    // Search input
    searchInput.addEventListener("input", () => {
      searchQuery = searchInput.value.trim();
      searchClear.classList.toggle("hidden", !searchQuery);
      renderTips();
    });

    // Search clear
    searchClear.addEventListener("click", () => {
      searchInput.value = "";
      searchQuery = "";
      searchClear.classList.add("hidden");
      searchInput.focus();
      renderTips();
    });

    // Empty state reset
    emptyReset.addEventListener("click", () => {
      searchInput.value = "";
      searchQuery = "";
      activeCategory = "all";
      searchClear.classList.add("hidden");
      updateCategoryPills();
      renderTips();
    });

    // Category pills
    categoryBar.addEventListener("click", (e) => {
      const pill = e.target.closest(".category-pill");
      if (!pill) return;

      const cat = pill.dataset.category;
      // Toggle: click active pill to deselect (go to "all")
      if (activeCategory === cat) {
        activeCategory = "all";
      } else {
        activeCategory = cat;
      }

      updateCategoryPills();
      renderTips();
    });

    // Tip card interactions (delegation)
    tipsContainer.addEventListener("click", (e) => {
      // Copy button
      const copyBtn = e.target.closest(".copy-btn");
      if (copyBtn) {
        e.stopPropagation();
        const text = copyBtn.dataset.tip;
        copyToClipboard(text);
        return;
      }

      // Expand/collapse (click on card or expand btn)
      const card = e.target.closest(".tip-card");
      if (card) {
        const id = parseInt(card.dataset.id, 10);
        if (expandedCards.has(id)) {
          expandedCards.delete(id);
        } else {
          expandedCards.add(id);
        }
        renderTips();
      }
    });

    // Keyboard expand on cards (Enter/Space)
    tipsContainer.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        const card = e.target.closest(".tip-card");
        if (card && e.target === card) {
          e.preventDefault();
          const id = parseInt(card.dataset.id, 10);
          if (expandedCards.has(id)) {
            expandedCards.delete(id);
          } else {
            expandedCards.add(id);
          }
          renderTips();
          // Restore focus to the card
          requestAnimationFrame(() => {
            const el = tipsContainer.querySelector(`[data-id="${id}"]`);
            if (el) el.focus();
          });
        }
      }
    });

    // Theme switcher
    document.querySelectorAll(".theme-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const theme = btn.dataset.theme;
        setTheme(theme);
      });
    });

    // Keyboard shortcut: / to focus search
    document.addEventListener("keydown", (e) => {
      if (
        e.key === "/" &&
        !e.ctrlKey &&
        !e.metaKey &&
        document.activeElement !== searchInput
      ) {
        e.preventDefault();
        searchInput.focus();
      }
      // Escape to clear search and blur
      if (e.key === "Escape") {
        if (searchQuery) {
          searchInput.value = "";
          searchQuery = "";
          searchClear.classList.add("hidden");
          renderTips();
        }
        searchInput.blur();
      }
    });
  }

  // ========================================
  // Theme Management
  // ========================================
  function setTheme(theme) {
    document.documentElement.setAttribute("data-theme", theme);
    localStorage.setItem("opencode-tips-theme", theme);

    document.querySelectorAll(".theme-btn").forEach((btn) => {
      const isActive = btn.dataset.theme === theme;
      btn.classList.toggle("active", isActive);
      btn.setAttribute("aria-pressed", isActive);
    });
  }

  function loadTheme() {
    const saved = localStorage.getItem("opencode-tips-theme");
    if (saved) {
      setTheme(saved);
    }
  }

  // ========================================
  // Category Pill State
  // ========================================
  function updateCategoryPills() {
    document.querySelectorAll(".category-pill").forEach((pill) => {
      pill.classList.toggle("active", pill.dataset.category === activeCategory);
    });
  }

  // ========================================
  // Clipboard
  // ========================================
  async function copyToClipboard(text) {
    try {
      await navigator.clipboard.writeText(text);
      showToast("Copied!");
    } catch {
      // Fallback
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.left = "-9999px";
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
      showToast("Copied!");
    }
  }

  // ========================================
  // Toast
  // ========================================
  function showToast(message) {
    toast.textContent = message;
    toast.classList.remove("hidden");
    toast.classList.add("show");

    clearTimeout(toast._timeout);
    toast._timeout = setTimeout(() => {
      toast.classList.remove("show");
      setTimeout(() => toast.classList.add("hidden"), 300);
    }, 1500);
  }

  // ========================================
  // Helpers
  // ========================================
  function escapeHtml(str) {
    const div = document.createElement("div");
    div.textContent = str;
    return div.innerHTML;
  }

  function escapeAttr(str) {
    return str
      .replace(/&/g, "&amp;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");
  }

  // ========================================
  // Init
  // ========================================
  loadTheme();
  init();
})();
