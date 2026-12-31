    const SPREADSHEET_ID = "16X1aMgL1Q5B9wmmfkqIFz45mK6wuUaGt6XLvscUIWsQ";
    // === HÀM CHUYỂN TRANG MENU (1. XẾP LỊCH TRỰC <-> 2. GIỜ HĐ CỦA CANO) ===
    const ACTIVE_PAGE_KEY = "pilotboat_active_page_v1";

    function switchMainPage(pageId) {
      if (typeof closeAllPilotHelpPopovers === "function") closeAllPilotHelpPopovers();
      if (
        pageId === "pageGioHD" &&
        typeof canAccessPilotFeature === "function" &&
        !canAccessPilotFeature("gio-hd")
      ) {
        if (typeof showPilotAccessDenied === "function") {
          showPilotAccessDenied("Giờ hoạt động cano");
        }
        return;
      }

      document.documentElement.removeAttribute("data-init-tab");
      const pages = document.querySelectorAll(".app-page-view");
      pages.forEach(function (p) {
        p.classList.toggle("active", p.id === pageId);
      });

      const tabs = document.querySelectorAll(".menu-tab-btn");
      tabs.forEach(function (btn) {
        btn.classList.toggle("active", btn.getAttribute("data-target") === pageId);
      });

      closeQuickShiftPopover();

      if (pageId === "pageGioHD") {
        if (gioHdCache.rows.length === 0) {
          loadGioHdFromSheet();
        } else if (typeof positionGioHdBarLabels === "function") {
          requestAnimationFrame(positionGioHdBarLabels);
        }
      }
      if (typeof syncGioHdSceneState === "function") {
        syncGioHdSceneState();
      }
      if (pageId === "pageThoiTiet" && typeof initThoiTietIfNeeded === "function") {
        initThoiTietIfNeeded();
      } else if (typeof syncThoiTietAnimationState === "function") {
        syncThoiTietAnimationState();
      }
      if (pageId === "pageLichTruc") {
        if (typeof ltCache !== "undefined" && ltCache.months.length === 0) {
          if (typeof loadLichTrucFromApi === "function") loadLichTrucFromApi(false);
        }
        if (typeof resumeLtVhfScene === "function") {
          requestAnimationFrame(function () { resumeLtVhfScene(true); });
        }
      } else if (typeof pauseLtVhfScene === "function") {
        pauseLtVhfScene(true);
      }
      if (typeof updateNavSlidingIndicator === "function") {
        requestAnimationFrame(updateNavSlidingIndicator);
      }
      try {
        if (typeof updateScrollTopVisibility === "function") {
          updateScrollTopVisibility();
        }
        sessionStorage.setItem(ACTIVE_PAGE_KEY, pageId);
        if (history.replaceState) {
          var nextHash = pageId === "pageThoiTiet" ? "#thoi-tiet" : (pageId === "pageGioHD" ? "#gio-hd" : "#lich-truc");
          history.replaceState(null, "", nextHash);
        }
      } catch (e) {}
    }

function togglePillDropdown(dropdownId, e) {
  if (e) e.stopPropagation();
  var target = document.getElementById(dropdownId);
  if (!target) return;
  var willOpen = !target.classList.contains("open");
  closeAllPillDropdowns();
  if (typeof closeAllPilotHelpPopovers === "function") closeAllPilotHelpPopovers();
  if (willOpen) {
    target.classList.add("open");
    var menu = target.querySelector(".pill-menu");
    if (menu) {
      menu.style.left = "";
      menu.style.right = "";
      var rect = menu.getBoundingClientRect();
      if (rect.right > window.innerWidth - 10) {
        menu.style.left = "auto";
        menu.style.right = "0";
        rect = menu.getBoundingClientRect();
        if (rect.left < 10) {
          menu.style.right = (rect.left - 10) + "px";
        }
      }
    }
  }
}

function closeAllPillDropdowns() {
  document.querySelectorAll(".pill-dropdown.open").forEach(function (el) {
    el.classList.remove("open");
  });
}

document.addEventListener("click", function (e) {
  if (!e.target.closest(".pill-dropdown")) {
    closeAllPillDropdowns();
  }
});

function isXepLichViewActive() {
  var pageLt = document.getElementById("pageLichTruc");
  var editView = document.getElementById("ltViewXepLich");
  return Boolean(
    pageLt && pageLt.classList.contains("active") &&
    editView && editView.classList.contains("active")
  );
}

// Thứ tự ưu tiên phím Esc thống nhất trên index.html:
// 1. #confirmModal -> 2. #quickShiftPopover -> 3. #xlHelpPopover / dropdown đang mở
// -> 4. tắt cọ activeBrush -> 5. thoát Focus mode (common.js xử lý khi các lớp trên đã đóng)
document.addEventListener("keydown", function (e) {
  if (e.key !== "Escape") return;

  var modal = document.getElementById("confirmModal");
  if (modal && modal.classList.contains("show")) {
    e.preventDefault();
    e.stopImmediatePropagation();
    closeConfirmModal();
    return;
  }

  var quickPop = document.getElementById("quickShiftPopover");
  if (quickPop && quickPop.style.display === "block") {
    e.preventDefault();
    e.stopImmediatePropagation();
    closeQuickShiftPopover();
    return;
  }

  var closedPopoverOrDropdown = false;
  if (typeof hasOpenPilotHelpPopover === "function" && hasOpenPilotHelpPopover()) {
    closeAllPilotHelpPopovers();
    closedPopoverOrDropdown = true;
  } else {
    var helpPopEl = document.getElementById("xlHelpPopover");
    if (helpPopEl && helpPopEl.classList.contains("open")) {
      closeXlHelpPopover();
      closedPopoverOrDropdown = true;
    }
  }
  var monthWrap = document.getElementById("xlMonthYearWrap");
  if (monthWrap && monthWrap.classList.contains("open")) {
    closeXlMonthYearMenu();
    closedPopoverOrDropdown = true;
  }
  if (document.querySelector(".pill-dropdown.open")) {
    closeAllPillDropdowns();
    closedPopoverOrDropdown = true;
  }
  if (document.querySelector("#pageGioHD .gh-dd.open") && typeof closeAllGioHdDropdowns === "function") {
    closeAllGioHdDropdowns();
    closedPopoverOrDropdown = true;
  }
  var ltMonthDd = document.getElementById("ltMonthDropdown");
  if (ltMonthDd && ltMonthDd.classList.contains("open") && typeof closeLtMonthMenu === "function") {
    closeLtMonthMenu();
    closedPopoverOrDropdown = true;
  }
  if (closedPopoverOrDropdown) {
    e.preventDefault();
    e.stopImmediatePropagation();
    return;
  }

  if (typeof isLtScanActive === "function" && isLtScanActive()) {
    e.preventDefault();
    e.stopImmediatePropagation();
    if (typeof stopLtScan === "function") stopLtScan(true);
    return;
  }

  if (activeBrush !== null && isXepLichViewActive()) {
    e.preventDefault();
    e.stopImmediatePropagation();
    var bar = document.getElementById("brushToolbar");
    var selectBtn = bar && bar.querySelector('.brush-btn[data-brush=""]');
    if (selectBtn) selectBtn.click();
    showStatus("🖱️ Đã chuyển về chế độ Chọn vùng (Excel).", false);
  }
});


var BTN_SPINNER_SVG = '<svg class="btn-spinner" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M21 12a9 9 0 1 1-6.219-8.56"/></svg>';
var BTN_CHECK_SVG = '<svg class="btn-check-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>';

function setButtonState(btn, state, text) {
  if (!btn) return;
  if (!btn.dataset.origHtml) {
    btn.dataset.origHtml = btn.innerHTML;
  }
  if (btn._doneTimer) {
    clearTimeout(btn._doneTimer);
    btn._doneTimer = null;
  }
  if (state === "loading") {
    btn.classList.remove("is-done");
    btn.disabled = true;
    btn.innerHTML = BTN_SPINNER_SVG + "<span>" + String(text || "Đang xử lý...") + "</span>";
  } else if (state === "done") {
    btn.disabled = false;
    btn.classList.add("is-done");
    btn.innerHTML = BTN_CHECK_SVG + "<span>" + String(text || "Hoàn tất") + "</span>";
    btn._doneTimer = setTimeout(function () {
      btn.classList.remove("is-done");
      if (btn.dataset.origHtml) btn.innerHTML = btn.dataset.origHtml;
    }, 2000);
  } else {
    btn.disabled = false;
    btn.classList.remove("is-done");
    if (btn.dataset.origHtml) btn.innerHTML = btn.dataset.origHtml;
  }
}

    function escapeHtml(str) {
      return String(str || "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
    }

    function formatScheduleReport(reportText) {
      var inSafetyCheckSection = false;
      return String(reportText || "").split("\n").map(function(line) {
        if (/^1\.\s*Kiểm tra chéo an toàn định biên/.test(line)) {
          inSafetyCheckSection = true;
        }
        if (inSafetyCheckSection && /^2\.\s*Thống kê công trực chính/.test(line)) {
          inSafetyCheckSection = false;
        }
        var isDiscrepancy = inSafetyCheckSection && /^\s*\+\s+/.test(line);
        var safeLine = escapeHtml(line);
        if (!isDiscrepancy) return safeLine;
        var highlightedNumbers = safeLine.replace(/\b\d+\b/g, '<span class="report-alert-number">$&</span>');
        return '<span class="report-alert-line">' + highlightedNumbers + "</span>";
      }).join("\n");
    }

    
    const WEB_APP_URL = "https://script.google.com/macros/s/AKfycbwpbXwT6sb-aKDR8QUU1yCHd5IafFHCrePoLui7o-Fc9-cP8fKrWiiIEv6U-FcPU_5S/exec";
    const STORAGE_KEY = "pilotboat_offline_sc_v1";
    const DRAFT_STORE_KEY = "pilotboat_offline_sc_drafts_v1";
    const XL_MIN_YEAR = 2025;
    const XL_MAX_YEAR = 2030;

    const CREW_ORDER = [
      "Huỳnh Kim Nhu",
      "Võ Trung Hải",
      "Nguyễn Văn Ninh",
      "Hoàng Mạnh Cường",
      "Trương Quốc Đại Lộc",
      "Lê Nguyễn Tiến Anh",
      "Trần Văn Nghĩa",
      "Phan Duy Lâm",
      "Bùi Chí Trung"
    ];

    const SHIFT_OPTIONS = [
      { code: "NT", label: "NT", cls: "cell-NT" },
      { code: "A",  label: "A",  cls: "cell-A" },
      { code: "A ", label: "A dư", cls: "cell-A_SPACE" },
      { code: "NG", label: "NG", cls: "cell-NG" },
      { code: "VP", label: "VP", cls: "cell-VP" },
      { code: "CR", label: "CR", cls: "cell-CR" },
      { code: "C",  label: "C",  cls: "cell-C" },
      { code: "V",  label: "V",  cls: "cell-V" },
      { code: "P",  label: "P",  cls: "cell-P" },
      { code: "SC", label: "SC", cls: "cell-SC" },
      { code: "CT", label: "CT", cls: "cell-CT" },
      { code: "CĐ", label: "CĐ", cls: "cell-CD" },
      { code: "B",  label: "B",  cls: "cell-B" },
      { code: "H",  label: "H",  cls: "cell-H" },
      { code: "-",  label: "-",  cls: "cell-EMPTY" }
    ];

    let scGridData = {};
    let undoStack = [];
    let activeBrush = null;
    let selAnchor = null;
    let selFocus = null;
    let isDraggingSc = false;
    let dragUndoSaved = false;
    let scBrushDirty = false;
    let multiTypingStarted = false;

    let autoGeneratedRows = [];
    let latestOutputRows = [];
    let manualEditsMap = {};
    let activeEditTarget = null;
    let toastTimer = null;

    let activeSnap = "A";
    let snapStore = { A: null, B: null };
    let lastComputedSig = "";
    let lastComputedNumDays = 31;
    let lastComputedBadDays = 0;
    let lastComputedHasCritical = false;
    let lastPushSucceeded = false;
    let scGridCollapsed = false;
    let xlMenuViewYear = 2026;
    let xlInitialized = false;

    window.isPilotBrushActive = function () {
      return xlInitialized && activeBrush !== null && isXepLichViewActive();
    };

    function stripLeadingToastEmoji(text) {
      var s = String(text || "").trimStart();
      if (!s) return "";
      var stripped = s.replace(/^(?:[\u2600-\u27BF\u2B00-\u2BFF\u2300-\u23FF\u25A0-\u25FF\u2190-\u21FF\u3030\u303D\u3297\u3299\uFE0E\uFE0F\u200D]|[\uD83C-\uDBFF][\uDC00-\uDFFF]|\u25CF|⚡|🚩|📥|📋|✏️|↩️|🧹|🚀|🖱️|⚠️|✅|ℹ️|❌|🔒|⏳|📤|📦|\s)+/gu, "");
      return stripped.trim();
    }

    function showStatus(msg, isWarn) {
      var cleanText = stripLeadingToastEmoji(msg);
      var statusEl = document.getElementById("statusText");
      if (statusEl) statusEl.textContent = cleanText;

      var pop = document.getElementById("toastPopup");
      var msgEl = document.getElementById("toastMessage");
      if (!pop || !msgEl) return;

      msgEl.textContent = cleanText;
      pop.classList.toggle("warn", Boolean(isWarn));
      pop.classList.add("show");

      if (toastTimer) clearTimeout(toastTimer);
      toastTimer = setTimeout(hideToastPopup, isWarn ? 4000 : 3000);
    }

    function hideToastPopup() {
      if (toastTimer) {
        clearTimeout(toastTimer);
        toastTimer = null;
      }
      var pop = document.getElementById("toastPopup");
      if (pop) pop.classList.remove("show");
    }

    function toggleExecBanner(bannerId, btnId) {
      const banner = document.getElementById(bannerId || "execBanner");
      const btn = document.getElementById(btnId || "btnToggleBanner");
      if (!banner || !btn) return;
      const isCollapsed = banner.classList.toggle("collapsed");
      btn.setAttribute("aria-expanded", isCollapsed ? "false" : "true");
      const labelEl = btn.querySelector(".exec-toggle-label");
      if (labelEl) {
        labelEl.textContent = isCollapsed ? "Giới thiệu hệ thống" : "Thu gọn";
      } else {
        btn.textContent = isCollapsed ? "Giới thiệu hệ thống ▼" : "Thu gọn ▲";
      }
    }

    function cloneScGridData(src) {
      var copy = {};
      CREW_ORDER.forEach(function(name) {
        copy[name] = {};
        for (var d = 1; d <= 31; d++) {
          copy[name][d] = (src[name] && src[name][d] !== undefined) ? src[name][d] : "-";
        }
      });
      return copy;
    }

    function pushUndoSnapshot() {
      undoStack.push(cloneScGridData(scGridData));
      if (undoStack.length > 35) undoStack.shift();
      updateUndoButton();
    }

    function updateUndoButton() {
      var btn = document.getElementById("btnUndo");
      if (btn) btn.disabled = undoStack.length === 0;
    }

    function undoScGrid() {
      initXepLichIfNeeded();
      if (undoStack.length === 0) return;
      scGridData = undoStack.pop();
      updateUndoButton();
      saveDraftToLocal();
      renderScGrid();
      showStatus("↩️ Đã hoàn tác thao tác trước đó trên bảng sườn cứng!", false);
    }

    function initBlankScData() {
      scGridData = {};
      CREW_ORDER.forEach(function(name) {
        scGridData[name] = {};
        for (var d = 1; d <= 31; d++) {
          scGridData[name][d] = "-";
        }
      });
    }

    function cloneExactGridData(src) {
      var copy = {};
      CREW_ORDER.forEach(function(name) {
        copy[name] = {};
        for (var d = 1; d <= 31; d++) {
          var v = (src && src[name] && src[name][d] !== undefined && src[name][d] !== null && src[name][d] !== "") ? src[name][d] : "-";
          copy[name][d] = v;
        }
      });
      return copy;
    }

    function computeScSignature(m, y, grid) {
      var rows = CREW_ORDER.map(function(name) {
        var arr = [];
        for (var d = 1; d <= 31; d++) {
          var v = (grid && grid[name] && grid[name][d] !== undefined && grid[name][d] !== null && grid[name][d] !== "") ? grid[name][d] : "-";
          arr.push(v);
        }
        return arr;
      });
      return JSON.stringify({ m: Number(m) || 12, y: Number(y) || 2026, rows: rows });
    }

    function buildCurrentSnapshotObj() {
      var sheetEl = document.getElementById("sheetInput");
      var mEl = document.getElementById("monthSelect");
      var yEl = document.getElementById("yearInput");
      return {
        month: String((mEl && mEl.value) ? mEl.value : "12"),
        year: String((yEl && yEl.value) ? yEl.value : "2026"),
        sheet: (sheetEl && sheetEl.value) ? sheetEl.value : "SC",
        scGridData: cloneExactGridData(scGridData)
      };
    }

    function parseSnapshotObj(obj, fallbackMonth, fallbackYear) {
      var m = (obj && obj.month) ? String(obj.month) : String(fallbackMonth || "12");
      var y = (obj && obj.year) ? String(obj.year) : String(fallbackYear || "2026");
      var sheet = (obj && obj.sheet) ? String(obj.sheet) : "SC";
      var grid = cloneExactGridData(obj && obj.scGridData ? obj.scGridData : null);
      return { month: m, year: y, sheet: sheet, scGridData: grid };
    }

    function countBadDaysFromReport(reportText, numDays) {
      var text = String(reportText || "");
      var badMap = {};
      var re = /\[\?\]\s*Ngày\s+(\d{1,2})\b/g;
      var match;
      while ((match = re.exec(text)) !== null) {
        var dayNum = parseInt(match[1], 10);
        if (!isNaN(dayNum) && dayNum >= 1 && dayNum <= numDays) {
          badMap[dayNum] = true;
        }
      }
      return {
        badDays: Object.keys(badMap).length,
        hasCritical: text.indexOf("[?]") !== -1
      };
    }

    function setStepState(stepId, dotId, state, defaultNum) {
      var item = document.getElementById(stepId);
      var dot = document.getElementById(dotId);
      if (!item || !dot) return;
      item.classList.remove("done", "curr", "warn");
      if (state === "done") {
        item.classList.add("done");
        dot.textContent = "✓";
      } else if (state === "warn") {
        item.classList.add("warn");
        dot.textContent = "!";
      } else if (state === "curr") {
        item.classList.add("curr");
        dot.textContent = String(defaultNum);
      } else {
        dot.textContent = String(defaultNum);
      }
    }

    function updateXepLichWorkflowUI() {
      var mEl = document.getElementById("monthSelect");
      var yEl = document.getElementById("yearInput");
      var m = parseInt(mEl && mEl.value, 10) || 12;
      var y = parseInt(yEl && yEl.value, 10) || 2026;
      var numDays = new Date(y, m, 0).getDate();
      var totalCells = CREW_ORDER.length * numDays;

      var filledCells = 0;
      CREW_ORDER.forEach(function(name) {
        var row = scGridData[name];
        if (!row) return;
        for (var d = 1; d <= numDays; d++) {
          var v = row[d];
          if (v !== undefined && v !== null && v !== "" && v !== "-") {
            filledCells++;
          }
        }
      });

      var currentSig = computeScSignature(m, y, scGridData);
      var hasComputed = lastComputedSig !== "";
      var isDirty = !hasComputed || currentSig !== lastComputedSig;
      if (isDirty) lastPushSucceeded = false;

      var btnA = document.getElementById("btnSnapA");
      var btnB = document.getElementById("btnSnapB");
      if (btnA) {
        btnA.classList.toggle("active", activeSnap === "A");
        btnA.setAttribute("aria-pressed", activeSnap === "A" ? "true" : "false");
      }
      if (btnB) {
        btnB.classList.toggle("active", activeSnap === "B");
        btnB.setAttribute("aria-pressed", activeSnap === "B" ? "true" : "false");
      }

      var dockPill = document.getElementById("xlDockStatusPill");
      var dockText = document.getElementById("xlDockStatusText");
      if (dockPill && dockText) {
        if (isDirty) {
          dockPill.classList.add("is-draft");
          dockText.textContent = "Bản nháp " + activeSnap;
        } else {
          dockPill.classList.remove("is-draft");
          dockText.textContent = "Đã xuất " + lastComputedNumDays + " ngày";
        }
      }

      setStepState("xlStep1", "xlStep1Dot", filledCells > 0 ? "done" : "curr", 1);

      var step2State = "curr";
      if (!isDirty) {
        step2State = (lastComputedBadDays > 0 || lastComputedHasCritical) ? "warn" : "done";
      }
      setStepState("xlStep2", "xlStep2Dot", step2State, 2);

      var step3State = "";
      if (lastPushSucceeded && !isDirty) {
        step3State = "done";
      } else if (step2State === "done") {
        step3State = "curr";
      }
      setStepState("xlStep3", "xlStep3Dot", step3State, 3);

      var lockedPill = document.getElementById("xlLockedCountPill");
      if (lockedPill) {
        lockedPill.textContent = "🔒 " + filledCells + "/" + totalCells + " ô dữ liệu";
      }

      var daysPill = document.getElementById("xlDaysOkPill");
      if (daysPill) {
        var denom = hasComputed ? lastComputedNumDays : numDays;
        var okDays = hasComputed ? Math.max(0, denom - lastComputedBadDays) : 0;
        var allOk = hasComputed && lastComputedBadDays === 0 && !lastComputedHasCritical;
        daysPill.classList.remove("ok", "warn");
        daysPill.classList.add(allOk ? "ok" : "warn");
        daysPill.textContent = (allOk ? "✓ " : "⚠ ") + okDays + "/" + denom + " ngày đạt chuẩn";
        daysPill.title = isDirty
          ? "Sườn cứng có thay đổi chưa tính lại — số liệu trên theo lần tính gần nhất"
          : (allOk ? "Tất cả ngày đều đạt chuẩn định biên VP/CR/NT" : "Có " + lastComputedBadDays + " ngày có cảnh báo [?] trong kiểm tra định biên");
      }
    }

    function saveDraftToLocal() {
      try {
        var currentSnap = buildCurrentSnapshotObj();
        snapStore[activeSnap] = currentSnap;
        var multiPayload = {
          activeSnap: activeSnap,
          snaps: {
            A: snapStore.A || parseSnapshotObj(null, currentSnap.month, currentSnap.year),
            B: snapStore.B || parseSnapshotObj(null, currentSnap.month, currentSnap.year)
          }
        };
        localStorage.setItem(DRAFT_STORE_KEY, JSON.stringify(multiPayload));
        localStorage.setItem(STORAGE_KEY, JSON.stringify(currentSnap));
      } catch (e) {}
      updateXepLichWorkflowUI();
    }

    function applySnapshotToUI(snapObj) {
      var mEl = document.getElementById("monthSelect");
      var yEl = document.getElementById("yearInput");
      var sEl = document.getElementById("sheetInput");
      if (snapObj.month && mEl) mEl.value = String(snapObj.month);
      if (snapObj.year && yEl) yEl.value = String(snapObj.year);
      if (sEl) sEl.value = "SC";
      scGridData = cloneExactGridData(snapObj.scGridData);
      if (typeof syncMonthYearCrewPills === "function") syncMonthYearCrewPills();
    }

    function loadDraftFromLocal() {
      var mEl = document.getElementById("monthSelect");
      var yEl = document.getElementById("yearInput");
      var defM = mEl ? mEl.value : "12";
      var defY = yEl ? yEl.value : "2026";
      var loaded = false;

      try {
        var rawMulti = localStorage.getItem(DRAFT_STORE_KEY);
        if (rawMulti) {
          var parsedMulti = JSON.parse(rawMulti);
          if (parsedMulti && parsedMulti.snaps) {
            activeSnap = (parsedMulti.activeSnap === "B") ? "B" : "A";
            snapStore.A = parseSnapshotObj(parsedMulti.snaps.A, defM, defY);
            snapStore.B = parseSnapshotObj(parsedMulti.snaps.B, defM, defY);
            applySnapshotToUI(snapStore[activeSnap]);
            loaded = true;
          }
        }
      } catch (e) {}

      if (!loaded) {
        try {
          var raw = localStorage.getItem(STORAGE_KEY);
          if (raw) {
            var parsed = JSON.parse(raw);
            if (parsed && parsed.scGridData) {
              activeSnap = "A";
              snapStore.A = parseSnapshotObj(parsed, defM, defY);
              snapStore.B = parseSnapshotObj(null, snapStore.A.month, snapStore.A.year);
              applySnapshotToUI(snapStore.A);
              loaded = true;
            }
          }
        } catch (e) {}
      }

      if (!loaded) {
        activeSnap = "A";
        snapStore.A = parseSnapshotObj(null, defM, defY);
        snapStore.B = parseSnapshotObj(null, defM, defY);
      }

      updateXepLichWorkflowUI();
      return loaded;
    }

    function switchDraftSnapshot(targetSnap) {
      initXepLichIfNeeded();
      if (targetSnap !== "A" && targetSnap !== "B") return;
      if (targetSnap === activeSnap) return;

      snapStore[activeSnap] = buildCurrentSnapshotObj();
      activeSnap = targetSnap;

      var curM = document.getElementById("monthSelect").value || "12";
      var curY = document.getElementById("yearInput").value || "2026";
      if (!snapStore[activeSnap]) {
        snapStore[activeSnap] = parseSnapshotObj(null, curM, curY);
      }

      applySnapshotToUI(snapStore[activeSnap]);
      undoStack = [];
      selAnchor = null;
      selFocus = null;
      multiTypingStarted = false;
      updateUndoButton();

      saveDraftToLocal();
      renderScGrid();
      updateXepLichWorkflowUI();
      showStatus("Đã chuyển sang Bản nháp " + activeSnap + " (Tháng " + snapStore[activeSnap].month + "/" + snapStore[activeSnap].year + ").", false);
    }

    function isWeekendDay(year, month, day) {
      var dow = new Date(year, month - 1, day).getDay();
      return dow === 0 || dow === 6;
    }

    function getCellClass(val) {
      if (val === "CR") return "cell-CR";
      if (val === "VP") return "cell-VP";
      if (val === "NG") return "cell-NG";
      if (val === "H") return "cell-H";
      if (val === "V") return "cell-V";
      if (val === "P") return "cell-P";
      if (val === "CĐ") return "cell-CD";
      if (val === "B") return "cell-B";
      if (val === "SC") return "cell-SC";
      if (val === "CT") return "cell-CT";
      if (val === "NT") return "cell-NT";
      if (val === "C") return "cell-C";
      if (val === "A") return "cell-A";
      if (val === "A ") return "cell-A_SPACE";
      if (val === "-" || !val) return "cell-EMPTY";
      return "cell-NT";
    }

    function normalizeShiftCode(raw) {
      var str = (raw === null || raw === undefined) ? "" : String(raw);
      if (/^\s*a\s+$/i.test(str)) return "A ";
      var trimmed = str.trim().toUpperCase();
      return (trimmed === "" || trimmed === "-") ? "-" : trimmed;
    }

    function getSelectedRect() {
      if (!selAnchor || !selFocus) return null;
      return {
        minR: Math.min(selAnchor.r, selFocus.r),
        maxR: Math.max(selAnchor.r, selFocus.r),
        minD: Math.min(selAnchor.d, selFocus.d),
        maxD: Math.max(selAnchor.d, selFocus.d)
      };
    }

    function updateSelectionVisuals() {
      var rect = getSelectedRect();
      var container = document.getElementById("scGridContainer");
      if (!container) return;
      var tds = container.querySelectorAll("td.sc-cell");
      tds.forEach(function(td) {
        var r = parseInt(td.getAttribute("data-row"), 10);
        var d = parseInt(td.getAttribute("data-day"), 10);
        var inside = rect && r >= rect.minR && r <= rect.maxR && d >= rect.minD && d <= rect.maxD;
        td.classList.toggle("sc-selected", Boolean(inside));
      });
    }

    function setScCellValue(rIdx, day, code) {
      var name = CREW_ORDER[rIdx];
      if (!name) return false;
      var clean = normalizeShiftCode(code);
      if (scGridData[name][day] === clean) return false;
      scGridData[name][day] = clean;

      var container = document.getElementById("scGridContainer");
      if (!container) return true;
      var td = container.querySelector('td.sc-cell[data-row="' + rIdx + '"][data-day="' + day + '"]');
      if (td) {
        var isSelected = td.classList.contains("sc-selected");
        td.className = "sc-cell " + getCellClass(clean) + (isSelected ? " sc-selected" : "");
        var inp = td.querySelector("input");
        if (inp) inp.value = clean === "-" ? "" : clean;
      }
      return true;
    }

    function fillSelectionRange(code) {
      var rect = getSelectedRect();
      if (!rect) return;
      pushUndoSnapshot();
      var clean = normalizeShiftCode(code);
      for (var r = rect.minR; r <= rect.maxR; r++) {
        for (var d = rect.minD; d <= rect.maxD; d++) {
          setScCellValue(r, d, clean);
        }
      }
      multiTypingStarted = false;
      saveDraftToLocal();
      updateSelectionVisuals();
    }

    function initBrushToolbar() {
      var bar = document.getElementById("brushToolbar");
      var buttons = bar.querySelectorAll(".brush-btn");
      buttons.forEach(function(btn) {
        btn.addEventListener("click", function() {
          buttons.forEach(function(b) { b.classList.remove("active"); });
          btn.classList.add("active");
          var bVal = btn.getAttribute("data-brush");
          activeBrush = bVal === "" ? null : bVal;

          if (activeBrush !== null) {
            selAnchor = null;
            selFocus = null;
            multiTypingStarted = false;
            updateSelectionVisuals();
          }
          var inputs = document.querySelectorAll("#scGridContainer input");
          inputs.forEach(function(inp) {
            inp.classList.toggle("brush-cursor", activeBrush !== null);
          });
        });
      });

      document.getElementById("btnUndo").addEventListener("click", undoScGrid);

      document.addEventListener("mouseup", function() {
        if (isDraggingSc) {
          isDraggingSc = false;
          dragUndoSaved = false;
          if (scBrushDirty) {
            scBrushDirty = false;
            saveDraftToLocal();
          }
          if (activeBrush === null && selFocus) {
            var container = document.getElementById("scGridContainer");
            var targetInp = container && container.querySelector('input[data-row="' + selFocus.r + '"][data-day="' + selFocus.d + '"]');
            if (targetInp) {
              targetInp.focus();
              targetInp.select();
            }
          }
        }
      });

      window.isPilotBrushActive = function() {
        return xlInitialized && activeBrush !== null && isXepLichViewActive();
      };

      document.addEventListener("keydown", function(e) {
        if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z") {
          if (!isXepLichViewActive()) return;
          var activeTag = document.activeElement ? document.activeElement.tagName : "";
          var inScInput = document.activeElement && document.activeElement.closest("#scGridContainer");
          if (inScInput || activeTag === "BODY") {
            e.preventDefault();
            undoScGrid();
          }
        }
      });
    }

    function renderScGrid() {
      var m = parseInt(document.getElementById("monthSelect").value, 10) || 12;
      var y = parseInt(document.getElementById("yearInput").value, 10) || 2026;
      var numDays = new Date(y, m, 0).getDate();

      var html = '<table class="sc-grid"><thead><tr><th>Tên TV/Ngày Trực</th>';
      for (var d = 1; d <= numDays; d++) {
        var wkCls = isWeekendDay(y, m, d) ? " weekend" : "";
        html += '<th class="day-head' + wkCls + '">' + d + "</th>";
      }
      html += "</tr></thead><tbody>";

      CREW_ORDER.forEach(function(name, rIdx) {
        html += "<tr><td>" + escapeHtml(name) + "</td>";
        for (var d = 1; d <= numDays; d++) {
          var val = scGridData[name] && scGridData[name][d] !== undefined ? scGridData[name][d] : "-";
          var cls = getCellClass(val);
          var displayVal = val === "-" ? "" : val;
          var brushCls = activeBrush !== null ? " brush-cursor" : "";
          html += '<td class="sc-cell ' + cls + '" data-row="' + rIdx + '" data-day="' + d + '">' +
            '<input type="text" class="' + brushCls + '" data-row="' + rIdx + '" data-day="' + d + '" value="' + escapeHtml(displayVal) + '" placeholder="-" />' +
            "</td>";
        }
        html += "</tr>";
      });

      html += "</tbody></table>";
      var container = document.getElementById("scGridContainer");
      container.innerHTML = html;
      updateXepLichWorkflowUI();

      var isTouchBrushing = false;
      var paintInputAtPoint = function(clientX, clientY) {
        var el = document.elementFromPoint(clientX, clientY);
        var td = el ? el.closest("td.sc-cell") : null;
        if (!td) return;
        var r = parseInt(td.getAttribute("data-row"), 10);
        var d = parseInt(td.getAttribute("data-day"), 10);
        if (!isNaN(r) && !isNaN(d)) {
          if (setScCellValue(r, d, activeBrush)) {
            scBrushDirty = true;
          }
        }
      };

      container.ontouchstart = function(e) {
        if (activeBrush === null || !e.touches || !e.touches.length) return;
        var td = e.target.closest("td.sc-cell");
        if (!td) return;
        e.preventDefault();
        isTouchBrushing = true;
        if (!dragUndoSaved) {
          pushUndoSnapshot();
          dragUndoSaved = true;
        }
        paintInputAtPoint(e.touches[0].clientX, e.touches[0].clientY);
      };

      container.ontouchmove = function(e) {
        if (!isTouchBrushing || activeBrush === null || !e.touches || !e.touches.length) return;
        e.preventDefault();
        paintInputAtPoint(e.touches[0].clientX, e.touches[0].clientY);
      };

      var finishTouchBrush = function() {
        isTouchBrushing = false;
        dragUndoSaved = false;
        if (scBrushDirty) {
          scBrushDirty = false;
          saveDraftToLocal();
        }
      };
      container.ontouchend = finishTouchBrush;
      container.ontouchcancel = finishTouchBrush;

      var inputs = container.querySelectorAll("input");
      inputs.forEach(function(inp) {
        var rIdx = parseInt(inp.getAttribute("data-row"), 10);
        var day = parseInt(inp.getAttribute("data-day"), 10);

        inp.addEventListener("mousedown", function(e) {
          if (e.button !== 0) return;
          isDraggingSc = true;
          multiTypingStarted = false;

          if (activeBrush !== null) {
            e.preventDefault();
            if (!dragUndoSaved) {
              pushUndoSnapshot();
              dragUndoSaved = true;
            }
            if (setScCellValue(rIdx, day, activeBrush)) {
              scBrushDirty = true;
            }
          } else {
            selAnchor = { r: rIdx, d: day };
            selFocus = { r: rIdx, d: day };
            updateSelectionVisuals();
            setTimeout(function() { inp.select(); }, 0);
          }
        });

        inp.addEventListener("mouseenter", function() {
          if (!isDraggingSc) return;
          if (activeBrush !== null) {
            if (setScCellValue(rIdx, day, activeBrush)) {
              scBrushDirty = true;
            }
          } else {
            selFocus = { r: rIdx, d: day };
            multiTypingStarted = false;
            updateSelectionVisuals();
          }
        });

        inp.addEventListener("keydown", function(e) {
          var rect = getSelectedRect();
          var isMulti = rect && (rect.maxR > rect.minR || rect.maxD > rect.minD);

          if (e.key === "Delete" || e.key === "Backspace") {
            if (isMulti && !multiTypingStarted) {
              e.preventDefault();
              fillSelectionRange("-");
              return;
            }
            if (!isMulti && inp.selectionStart === 0 && inp.selectionEnd === inp.value.length) {
              e.preventDefault();
              pushUndoSnapshot();
              setScCellValue(rIdx, day, "-");
              saveDraftToLocal();
              return;
            }
          }

          if (e.key === "Enter") {
            if (e.isComposing) return;
            e.preventDefault();
            if (isMulti) {
              var codeToFill = inp.value;
              var countCells = (rect.maxR - rect.minR + 1) * (rect.maxD - rect.minD + 1);
              fillSelectionRange(codeToFill);
              showStatus("✏️ Đã điền đồng loạt mã [" + normalizeShiftCode(codeToFill) + "] cho " + countCells + " ô!", false);
            } else {
              var nextR = Math.min(CREW_ORDER.length - 1, rIdx + 1);
              var nextInp = container.querySelector('input[data-row="' + nextR + '"][data-day="' + day + '"]');
              if (nextInp) {
                selAnchor = { r: nextR, d: day };
                selFocus = { r: nextR, d: day };
                multiTypingStarted = false;
                updateSelectionVisuals();
                nextInp.focus();
                nextInp.select();
              }
            }
            return;
          }

          if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].indexOf(e.key) !== -1) {
            var targetR = rIdx;
            var targetD = day;
            if (e.key === "ArrowUp") targetR = Math.max(0, rIdx - 1);
            if (e.key === "ArrowDown") targetR = Math.min(CREW_ORDER.length - 1, rIdx + 1);
            if (e.key === "ArrowLeft") targetD = Math.max(1, day - 1);
            if (e.key === "ArrowRight") targetD = Math.min(numDays, day + 1);

            if (targetR !== rIdx || targetD !== day) {
              e.preventDefault();
              var navInp = container.querySelector('input[data-row="' + targetR + '"][data-day="' + targetD + '"]');
              if (navInp) {
                selAnchor = { r: targetR, d: targetD };
                selFocus = { r: targetR, d: targetD };
                multiTypingStarted = false;
                updateSelectionVisuals();
                navInp.focus();
                navInp.select();
              }
            }
            return;
          }
        });

        var handleCellInput = function(e) {
          if (e.isComposing) return;
          var rect = getSelectedRect();
          var isMulti = rect && (rect.maxR > rect.minR || rect.maxD > rect.minD);
          if (isMulti) {
            if (!multiTypingStarted) {
              pushUndoSnapshot();
              multiTypingStarted = true;
            }
            var cleanPreview = normalizeShiftCode(e.target.value);
            for (var rr = rect.minR; rr <= rect.maxR; rr++) {
              for (var dd = rect.minD; dd <= rect.maxD; dd++) {
                setScCellValue(rr, dd, cleanPreview);
              }
            }
            saveDraftToLocal();
            updateSelectionVisuals();
            return;
          }

          pushUndoSnapshot();
          var name = CREW_ORDER[rIdx];
          var cleanVal = normalizeShiftCode(e.target.value);
          scGridData[name][day] = cleanVal;
          if (cleanVal === "A " && e.target.value !== "A ") {
            e.target.value = "A ";
          }
          e.target.parentElement.className = "sc-cell " + getCellClass(cleanVal) + " sc-selected";
          saveDraftToLocal();
        };

        inp.addEventListener("input", handleCellInput);
        inp.addEventListener("compositionend", handleCellInput);

        inp.addEventListener("paste", function(e) {
          var cd = e.clipboardData || window.clipboardData;
          var clip = cd ? cd.getData("text") : "";
          if (!clip) return;
          if (clip.indexOf("\t") !== -1 || clip.indexOf("\n") !== -1) {
            e.preventDefault();
            pushUndoSnapshot();
            applyPastedMatrix(clip, rIdx, day);
          }
        });
      });
    }

    function applyPastedMatrix(tsvText, startRow, startDay) {
      var lines = tsvText
        .split(/\r?\n/)
        .map(function(l) { return l.replace(/\r$/, ""); })
        .filter(function(l) { return l.trim() !== ""; });

      var hasCrewNames = lines.some(function(line) {
        var firstCol = (line.split("\t")[0] || "").trim();
        return CREW_ORDER.indexOf(firstCol) !== -1;
      });

      var detectedMonth = null;
      var detectedYear = null;

      if (hasCrewNames) {
        lines.forEach(function(line) {
          var parts = line.split("\t");
          var c0 = (parts[0] || "").trim();
          var c1 = (parts[1] || "").trim();

          var mCand = parseInt(c0, 10);
          var yCand = parseInt(c1, 10);
          if (!isNaN(mCand) && mCand >= 1 && mCand <= 12 && !isNaN(yCand) && yCand >= 2020 && yCand <= 2100) {
            detectedMonth = mCand;
            detectedYear = yCand;
            return;
          }

          if (CREW_ORDER.indexOf(c0) !== -1) {
            for (var d = 1; d <= 31; d++) {
              var rawCell = parts[d];
              scGridData[c0][d] = normalizeShiftCode(rawCell);
            }
          }
        });
      } else {
        for (var r = 0; r < lines.length; r++) {
          var targetRow = startRow + r;
          if (targetRow >= CREW_ORDER.length) break;
          var name = CREW_ORDER[targetRow];
          var parts = lines[r].split("\t");
          for (var c = 0; c < parts.length; c++) {
            var targetDay = startDay + c;
            if (targetDay > 31) break;
            scGridData[name][targetDay] = normalizeShiftCode(parts[c]);
          }
        }
      }

      if (detectedMonth) document.getElementById("monthSelect").value = String(detectedMonth);
      if (detectedYear) document.getElementById("yearInput").value = String(detectedYear);
      if (typeof syncMonthYearCrewPills === "function") syncMonthYearCrewPills();

      saveDraftToLocal();
      renderScGrid();
      runSchedule();
      showStatus("Đã dán sườn cứng vào bảng lưới và xuất lịch trực tự động!", false);
    }

    function getRowsFromScGrid() {
      return CREW_ORDER.map(function(name) {
        var rowObj = { "Tên TV/Ngày Trực": name };
        for (var d = 1; d <= 31; d++) {
          rowObj[String(d)] = scGridData[name] && scGridData[name][d] ? scGridData[name][d] : "-";
        }
        return rowObj;
      });
    }

    function buildReportFromSchedule(schedule, numDays, targetMonth, targetYear, sheetName, isManualEdited) {
      var TT_NT = ["Huỳnh Kim Nhu", "Võ Trung Hải", "Nguyễn Văn Ninh"];
      var MT_NT = ["Trương Quốc Đại Lộc", "Hoàng Mạnh Cường"];
      var ALL_NT_6 = TT_NT.concat(MT_NT, ["Lê Nguyễn Tiến Anh"]);
      var allTT = TT_NT.concat(["Phan Duy Lâm"]);
      var allMT = MT_NT.concat(["Trần Văn Nghĩa", "Bùi Chí Trung"]);

      var isJustAfterVP = function(name, d) {
        return d > 1 && schedule[name] && schedule[name][d - 1] === "VP";
      };
      var isAdjacentRemote = function(name, d) {
        var prevRemote = d > 1 && schedule[name] && ["VP", "CR", "C"].indexOf(schedule[name][d - 1]) !== -1;
        var nextRemote = d < numDays && schedule[name] && ["VP", "CR", "C"].indexOf(schedule[name][d + 1]) !== -1;
        return prevRemote || nextRemote;
      };

      var warnings = [];
      for (var d = 1; d <= numDays; d++) {
        var vpPeople = Object.keys(schedule).filter(function(n) { return schedule[n][d] === "VP"; });
        var vpHasTT = allTT.some(function(t) { return vpPeople.indexOf(t) !== -1; });
        var vpHasMT = allMT.some(function(mName) { return vpPeople.indexOf(mName) !== -1; });
        if (!vpHasTT || !vpHasMT) {
          warnings.push("[?] Ngày " + d + " (Vân Phong - VP): Kẹt định biên (hiện có: " + (vpPeople.map(function(n) { return n.split(" ").pop(); }).join(", ") || "trống") + ") — thiếu " + (!vpHasTT ? "Thuyền trưởng" : "Máy trưởng") + ".");
        }

        var crPeople = Object.keys(schedule).filter(function(n) { return schedule[n][d] === "CR" || schedule[n][d] === "C"; });
        var crHasTT = allTT.some(function(t) { return crPeople.indexOf(t) !== -1; });
        var crHasMT = allMT.some(function(mName) { return crPeople.indexOf(mName) !== -1; });
        var crComboLamTA = crPeople.indexOf("Phan Duy Lâm") !== -1 && crPeople.indexOf("Lê Nguyễn Tiến Anh") !== -1;
        if (!((crHasTT && crHasMT) || crComboLamTA)) {
          warnings.push("[?] Ngày " + d + " (Cam Ranh - CR): Kẹt định biên (hiện có: " + (crPeople.map(function(n) { return n.split(" ").pop(); }).join(", ") || "trống") + ").");
        }

        var ntMainList = Object.keys(schedule).filter(function(n) { return schedule[n][d] === "NT"; });
        if (ntMainList.length !== 1) {
          warnings.push("[?] Ngày " + d + " (Nha Trang - NT): Sai số lượng trực chính (đang có " + ntMainList.length + " người trực chính NT: " + (ntMainList.map(function(n) { return n.split(" ").pop(); }).join(", ") || "trống") + ").");
        }

        var ntPeople = Object.keys(schedule).filter(function(n) { return ["NT", "A"].indexOf(schedule[n][d]) !== -1; });
        var ntMain = ntMainList[0];
        var ntHasTT = allTT.some(function(t) { return ntPeople.indexOf(t) !== -1; });
        var ntHasMT = allMT.some(function(mName) { return ntPeople.indexOf(mName) !== -1; });

        if (!ntHasTT || !ntHasMT) {
          warnings.push("[?] Ngày " + d + " (Nha Trang - NT): Thiếu định biên an toàn cứng (" + (!ntHasTT ? "thiếu TT" : "thiếu MT") + ").");
        }
        if (ntPeople.length < 3) {
          warnings.push("[?] Ngày " + d + " (Nha Trang - NT): Kẹt quân số (chỉ có " + ntPeople.length + " người trực: " + ntPeople.map(function(n) { return n.split(" ").pop(); }).join(", ") + ").");
        }
        if (ntMain === "Lê Nguyễn Tiến Anh") {
          var backTT = TT_NT.some(function(t) { return schedule[t] && schedule[t][d] === "A"; });
          var backMT = MT_NT.some(function(mName) { return schedule[mName] && schedule[mName][d] === "A"; });
          if (!backTT || !backMT) {
            warnings.push("[?] Ngày " + d + " (Nha Trang - NT): Tiến Anh trực chính nhưng thiếu " + (!backTT ? "TT kỳ cựu" : "MT kỳ cựu") + " trực phụ A bọc lót.");
          }
        }
        if (ntMain && d > 1 && schedule[ntMain][d - 1] === "NT") {
          warnings.push("[?] Ngày " + d + " (Nha Trang - NT): " + ntMain.split(" ").slice(-2).join(" ") + " đang trực chính NT 2 ngày liên tiếp.");
        }
        if (ntMain && isAdjacentRemote(ntMain, d)) {
          var shortName = ntMain.split(" ").slice(-2).join(" ");
          var reason = isJustAfterVP(ntMain, d)
            ? "trực chính NT ngay sau ca VP"
            : (d > 1 && ["CR", "C"].indexOf(schedule[ntMain][d - 1]) !== -1)
              ? "vừa kết thúc ca CR"
              : "chuẩn bị đi ca VP/CR ngày hôm sau";
          warnings.push("Ngày " + d + ": Lưu ý " + shortName + " trực chính NT (" + reason + ").");
        }
      }

      var warningText = warnings.length > 0
        ? warnings.map(function(w) { return "  + " + w; }).join("\n")
        : "- Không có ngày kẹt quân số: Cả 3 trạm VP, CR, NT đạt chuẩn định biên an toàn toàn tháng; 100% nhân sự sau VP được ưu tiên nghỉ NG / \"A \" hoặc trực phụ A hợp lý.";

      var statLines = CREW_ORDER.map(function(name) {
        if (!schedule[name]) return "";
        var nt = 0, ng = 0, aSpace = 0;
        for (var d = 1; d <= numDays; d++) {
          var v = schedule[name][d];
          if (v === "NT") nt++;
          else if (v === "NG") ng++;
          else if (v === "A ") aSpace++;
        }
        var shortName = name.split(" ").slice(-2).join(" ");
        return "- " + shortName + ": " + nt + " NT | " + ng + " NG | " + aSpace + ' "A "';
      }).filter(Boolean);

      var headerNote = isManualEdited
        ? "✏️ ĐÃ CHỈNH SỬA CA TRỰC TRỰC TIẾP (ĐỔI CA NÓNG) - THÁNG " + targetMonth + "/" + targetYear + " (" + numDays + " NGÀY)\n\n"
        : "ĐÃ CẬP NHẬT LỊCH TRỰC SHEET " + sheetName + " - THÁNG " + targetMonth + "/" + targetYear + " (" + numDays + " NGÀY)\n\n";

      return headerNote +
        "1. Kiểm tra chéo an toàn định biên & Giải trình kẹt người:\n" +
        "- Nha Trang: Mục tiêu Sum(NT) == 1 toàn tháng; khóa cứng cấm xếp NT ngay sau ngày cuối ca VP và ưu tiên cấp suất nghỉ NG ngay khi rời VP.\n" +
        warningText + "\n\n" +
        "2. Thống kê công trực chính (NT), Nghỉ (NG) & nghỉ dư (\"A \"):\n" +
        statLines.join("\n");
    }

    function chayXepLichOffline(rows, targetMonth, targetYear, sheetName) {
      var numDays = new Date(targetYear, targetMonth, 0).getDate();

      var TT_NT = ["Huỳnh Kim Nhu", "Võ Trung Hải", "Nguyễn Văn Ninh"];
      var MT_NT = ["Trương Quốc Đại Lộc", "Hoàng Mạnh Cường"];
      var ALL_NT_6 = TT_NT.concat(MT_NT, ["Lê Nguyễn Tiến Anh"]);

      var schedule = {};
      var original = {};
      rows.forEach(function(r) {
        var name = String(r["Tên TV/Ngày Trực"] || "").trim();
        if (!name) return;
        schedule[name] = {};
        original[name] = {};
        for (var d = 1; d <= 31; d++) {
          var rawCell = r[String(d)];
          var rawStr = (rawCell === null || rawCell === undefined) ? "" : String(rawCell);
          var normVal = /^\s*a\s+$/i.test(rawStr) ? "A " : rawStr.trim().toUpperCase();
          schedule[name][d] = (d > numDays) ? "-" : ((normVal === "" || normVal === "-") ? "-" : normVal);
          original[name][d] = schedule[name][d];
        }
      });

      // BƯỚC 1: VÂN PHONG (VP - Pilot 07)
      if (schedule["Trần Văn Nghĩa"]) {
        for (var d = 1; d <= numDays; d++) {
          if (schedule["Trần Văn Nghĩa"][d] === "-") schedule["Trần Văn Nghĩa"][d] = "VP";
        }
        var d = 1;
        while (d <= numDays) {
          if (schedule["Trần Văn Nghĩa"][d] !== "VP") {
            var end = d;
            while (end + 1 <= numDays && schedule["Trần Văn Nghĩa"][end + 1] !== "VP") end++;
            var hasMT = MT_NT.some(function(mName) {
              for (var k = d; k <= end; k++) if (schedule[mName] && schedule[mName][k] === "VP") return true;
              return false;
            });
            if (!hasMT) {
              var getLastMTVPDay = function(name) {
                for (var k = d - 1; k >= 1; k--) {
                  if (schedule[name] && schedule[name][k] === "VP") return k;
                }
                return 0;
              };
              var mtCandidates = MT_NT.slice().sort(function(a, b) { return getLastMTVPDay(a) - getLastMTVPDay(b); });
              var subMT = null;
              for (var idx = 0; idx < mtCandidates.length; idx++) {
                var cand = mtCandidates[idx];
                var ok = true;
                for (var k = d; k <= end; k++) {
                  if (schedule[cand] && schedule[cand][k] !== "-") { ok = false; break; }
                }
                if (ok) { subMT = cand; break; }
              }
              if (!subMT) subMT = mtCandidates[0];
              for (var k = d; k <= end; k++) {
                if (schedule[subMT] && schedule[subMT][k] === "-") schedule[subMT][k] = "VP";
              }
            }
            d = end + 1;
          } else {
            d++;
          }
        }
      }

      var day = 1;
      while (day <= numDays) {
        var allVPTT = TT_NT.concat(["Phan Duy Lâm"]);
        var hasTT = allVPTT.some(function(t) { return schedule[t] && schedule[t][day] === "VP"; });
        if (!hasTT) {
          var getLastVP = function(name) {
            for (var k = day - 1; k >= 1; k--) {
              if (schedule[name] && schedule[name][k] === "VP") return k;
            }
            return 0;
          };
          var candidates = TT_NT.slice().sort(function(a, b) { return getLastVP(a) - getLastVP(b); });
          var chosen = null;

          for (var idx = 0; idx < candidates.length; idx++) {
            var cand = candidates[idx];
            var ok = true;
            for (var k = day; k < Math.min(day + 5, numDays + 1); k++) {
              if (allVPTT.some(function(t) { return schedule[t] && schedule[t][k] === "VP"; })) break;
              if (schedule[cand] && schedule[cand][k] !== "-") { ok = false; break; }
            }
            if (ok) { chosen = cand; break; }
          }
          if (!chosen) chosen = candidates[0];

          var filled = 0;
          for (var k = day; k < Math.min(day + 5, numDays + 1); k++) {
            if (allVPTT.some(function(t) { return schedule[t] && schedule[t][k] === "VP"; })) break;
            if (schedule[chosen] && schedule[chosen][k] === "-") schedule[chosen][k] = "VP";
            filled++;
          }
          day += Math.max(filled, 1);
        } else {
          day++;
        }
      }

      // BƯỚC 2: CAM RANH (CR - Pilot 05)
      for (var d = 1; d <= numDays; d++) {
        if (schedule["Lê Nguyễn Tiến Anh"] && schedule["Lê Nguyễn Tiến Anh"][d] === "CR" && schedule["Bùi Chí Trung"] && schedule["Bùi Chí Trung"][d] === "-") {
          schedule["Bùi Chí Trung"][d] = "NG";
        }
        var subTTAlreadyOnSC = TT_NT.some(function(t) { return schedule[t] && schedule[t][d] === "CR"; });
        if (subTTAlreadyOnSC && schedule["Phan Duy Lâm"] && schedule["Phan Duy Lâm"][d] === "-") {
          schedule["Phan Duy Lâm"][d] = "NG";
        }
      }

      ["Phan Duy Lâm", "Bùi Chí Trung"].forEach(function(name) {
        if (schedule[name]) {
          for (var d = 1; d <= numDays; d++) {
            if (schedule[name][d] === "-") schedule[name][d] = "CR";
          }
        }
      });

      for (var d = 1; d <= numDays; d++) {
        var lamCR = schedule["Phan Duy Lâm"] && schedule["Phan Duy Lâm"][d] === "CR";
        var trungCR = schedule["Bùi Chí Trung"] && schedule["Bùi Chí Trung"][d] === "CR";
        var hasOtherMT = MT_NT.some(function(mName) { return schedule[mName] && schedule[mName][d] === "CR"; });
        var taCR = schedule["Lê Nguyễn Tiến Anh"] && schedule["Lê Nguyễn Tiến Anh"][d] === "CR";

        if (lamCR && !trungCR && !hasOtherMT && !taCR) {
          if (schedule["Lê Nguyễn Tiến Anh"] && schedule["Lê Nguyễn Tiến Anh"][d] === "-") {
            schedule["Lê Nguyễn Tiến Anh"][d] = "CR";
          }
        }
      }

      // BƯỚC 3: NHA TRANG (NT & A - Pilot 08)
      var ntCount = {};
      ALL_NT_6.forEach(function(n) { ntCount[n] = 0; });

      for (var d = 1; d <= numDays; d++) {
        var foundNT = false;
        Object.keys(schedule).forEach(function(n) {
          if (schedule[n][d] === "NT") {
            if (!foundNT) {
              foundNT = true;
              if (ntCount[n] !== undefined) ntCount[n]++;
            } else {
              schedule[n][d] = "A";
            }
          }
        });
      }

      var isJustAfterVP = function(name, d) { return d > 1 && schedule[name] && schedule[name][d - 1] === "VP"; };
      var isAdjacentRemote = function(name, d) {
        var prevRemote = d > 1 && schedule[name] && ["VP", "CR"].indexOf(schedule[name][d - 1]) !== -1;
        var nextRemote = d < numDays && schedule[name] && ["VP", "CR"].indexOf(schedule[name][d + 1]) !== -1;
        return prevRemote || nextRemote;
      };

      var canBeNT = function(cand, d) {
        if (ALL_NT_6.indexOf(cand) === -1) return false;
        if (isJustAfterVP(cand, d)) return false;
        if (d > 1 && schedule[cand][d - 1] === "NT") return false;
        if (d < numDays && schedule[cand][d + 1] === "NT") return false;
        if (cand === "Lê Nguyễn Tiến Anh") {
          var hasTTBack = TT_NT.some(function(t) { return schedule[t] && ["-", "A"].indexOf(schedule[t][d]) !== -1; });
          var hasMTBack = MT_NT.some(function(mName) { return schedule[mName] && ["-", "A"].indexOf(schedule[mName][d]) !== -1; });
          if (!hasTTBack || !hasMTBack) return false;
        }
        return true;
      };

      for (var d = 1; d <= numDays; d++) {
        var alreadyNT = Object.keys(schedule).some(function(n) { return schedule[n][d] === "NT"; });
        if (alreadyNT) continue;

        var avail = ALL_NT_6.filter(function(n) { return schedule[n] && schedule[n][d] === "-" && !isJustAfterVP(n, d); });
        if (avail.length === 0) avail = ALL_NT_6.filter(function(n) { return schedule[n] && schedule[n][d] === "A" && !isJustAfterVP(n, d); });
        if (avail.length === 0) continue;

        avail.sort(function(a, b) {
          var consecA = (d > 1 && schedule[a][d - 1] === "NT") ? 250 : 0;
          var consecB = (d > 1 && schedule[b][d - 1] === "NT") ? 250 : 0;
          var adjA = isAdjacentRemote(a, d) ? 90 : 0;
          var adjB = isAdjacentRemote(b, d) ? 90 : 0;
          return (ntCount[a] + consecA + adjA) - (ntCount[b] + consecB + adjB);
        });

        var picked = avail.find(function(n) { return canBeNT(n, d); });
        if (!picked) {
          picked = avail.find(function(n) {
            if (n === "Lê Nguyễn Tiến Anh") {
              var hasTTBack = TT_NT.some(function(t) { return schedule[t] && ["-", "A"].indexOf(schedule[t][d]) !== -1; });
              var hasMTBack = MT_NT.some(function(mName) { return schedule[mName] && ["-", "A"].indexOf(schedule[mName][d]) !== -1; });
              return hasTTBack && hasMTBack;
            }
            return true;
          }) || avail[0];
        }

        schedule[picked][d] = "NT";
        ntCount[picked]++;
      }

      Object.keys(schedule).forEach(function(n) {
        for (var d = 1; d <= numDays; d++) {
          if (schedule[n][d] === "-") schedule[n][d] = "A";
        }
      });

      // BƯỚC 4: PHÂN BỔ NGÀY NGHỈ (ĐÚNG 4 NG) & NGHỈ DƯ ("A ")
      var countNG = function(name) {
        var c = 0;
        for (var d = 1; d <= numDays; d++) if (schedule[name][d] === "NG") c++;
        return c;
      };
      var countASpace = function(name) {
        var c = 0;
        for (var d = 1; d <= numDays; d++) if (schedule[name][d] === "A ") c++;
        return c;
      };
      var countTotalRest = function(name) { return countNG(name) + countASpace(name); };
      var getTotalAtNT = function(d) {
        return Object.keys(schedule).filter(function(n) { return ["NT", "A"].indexOf(schedule[n][d]) !== -1; }).length;
      };

      var allTT = TT_NT.concat(["Phan Duy Lâm"]);
      var allMT = MT_NT.concat(["Trần Văn Nghĩa", "Bùi Chí Trung"]);

      var canTakeOff = function(cand, d, minAtNT) {
        if (!schedule[cand] || schedule[cand][d] !== "A" || original[cand][d] !== "-") return false;
        if (getTotalAtNT(d) <= minAtNT) return false;
        var remaining = Object.keys(schedule).filter(function(n) { return n !== cand && ["NT", "A"].indexOf(schedule[n][d]) !== -1; });
        var hasTT = allTT.some(function(t) { return remaining.indexOf(t) !== -1; });
        var hasMT = allMT.some(function(mName) { return remaining.indexOf(mName) !== -1; });
        return hasTT && hasMT;
      };

      var getRestPriorityBonus = function(name, d) {
        if (isJustAfterVP(name, d)) return 220;
        if (d > 1 && schedule[name][d - 1] === "CR") return 150;
        if (d < numDays && ["VP", "CR"].indexOf(schedule[name][d + 1]) !== -1) return 85;
        if (d > 2 && ["NG", "A "].indexOf(schedule[name][d - 1]) !== -1 && ["VP", "CR"].indexOf(schedule[name][d - 2]) !== -1) return 65;
        if (d < numDays - 1 && ["NG", "A "].indexOf(schedule[name][d + 1]) !== -1 && ["VP", "CR"].indexOf(schedule[name][d + 2]) !== -1) return 45;
        return 0;
      };

      var createsSandwichNT = function(cand, d) {
        var leftSandwich = d > 2 && schedule[cand][d - 1] === "NT" && ["NG", "A "].indexOf(schedule[cand][d - 2]) !== -1;
        var rightSandwich = d < numDays - 1 && schedule[cand][d + 1] === "NT" && ["NG", "A "].indexOf(schedule[cand][d + 2]) !== -1;
        return leftSandwich || rightSandwich;
      };

      for (var d = 1; d <= numDays; d++) {
        var postRemoteCands = ALL_NT_6
          .filter(function(n) { return countNG(n) < 4 && (isJustAfterVP(n, d) || (d > 1 && schedule[n][d - 1] === "CR")); })
          .sort(function(a, b) { return (isJustAfterVP(b, d) - isJustAfterVP(a, d)) || (countNG(a) - countNG(b)); });

        postRemoteCands.forEach(function(cand) {
          if (canTakeOff(cand, d, 3) && !createsSandwichNT(cand, d)) {
            schedule[cand][d] = "NG";
          }
        });
      }

      var ngAdded = true;
      while (ngAdded) {
        ngAdded = false;
        var needers = ALL_NT_6
          .filter(function(n) { return countNG(n) < 4; })
          .sort(function(a, b) { return (countNG(a) - countNG(b)) || (countTotalRest(a) - countTotalRest(b)); });

        for (var i = 0; i < needers.length; i++) {
          var cand = needers[i];
          var bestDay = -1;
          var bestScore = -9999;

          for (var d = 1; d <= numDays; d++) {
            if (!canTakeOff(cand, d, 3)) continue;
            var score = getTotalAtNT(d) * 45;
            var prevNG = d > 1 && schedule[cand][d - 1] === "NG";
            var nextNG = d < numDays && schedule[cand][d + 1] === "NG";
            var prev2NG = d > 2 && schedule[cand][d - 1] === "NG" && schedule[cand][d - 2] === "NG";
            var next2NG = d < numDays - 1 && schedule[cand][d + 1] === "NG" && schedule[cand][d + 2] === "NG";

            if ((prevNG || nextNG) && !prev2NG && !next2NG) score += 80;
            else if (prev2NG || next2NG) score += 30;

            score += getRestPriorityBonus(cand, d);
            if (createsSandwichNT(cand, d)) score -= 220;

            if (score > bestScore) { bestScore = score; bestDay = d; }
          }

          if (bestDay !== -1) {
            schedule[cand][bestDay] = "NG";
            ngAdded = true;
            break;
          }
        }
      }

      ALL_NT_6.forEach(function(cand) {
        for (var d = 2; d <= numDays - 1; d++) {
          if (
            schedule[cand][d] === "NT" &&
            original[cand][d] === "-" &&
            ["NG", "A "].indexOf(schedule[cand][d - 1]) !== -1 &&
            ["NG", "A "].indexOf(schedule[cand][d + 1]) !== -1
          ) {
            var swapPartner = ALL_NT_6
              .filter(function(other) {
                return other !== cand && schedule[other][d] === "A" && original[other][d] === "-" && !isJustAfterVP(other, d);
              })
              .sort(function(a, b) {
                var adjA = isAdjacentRemote(a, d) ? 60 : 0;
                var adjB = isAdjacentRemote(b, d) ? 60 : 0;
                return (ntCount[a] + adjA) - (ntCount[b] + adjB);
              })
              .find(function(other) {
                if (d > 1 && schedule[other][d - 1] === "NT") return false;
                if (d < numDays && schedule[other][d + 1] === "NT") return false;
                if (other === "Lê Nguyễn Tiến Anh") {
                  var hasTT = TT_NT.some(function(t) { return t !== cand && schedule[t] && schedule[t][d] === "A"; });
                  var hasMT = MT_NT.some(function(mName) { return mName !== cand && schedule[mName] && schedule[mName][d] === "A"; });
                  if (!hasTT || !hasMT) return false;
                }
                return true;
              });

            if (swapPartner) {
              schedule[swapPartner][d] = "NT";
              schedule[cand][d] = "A";
              ntCount[swapPartner]++;
              ntCount[cand]--;
              if (canTakeOff(cand, d, 3)) {
                schedule[cand][d] = countNG(cand) < 4 ? "NG" : "A ";
              }
            }
          }
        }
      });

      ALL_NT_6.forEach(function(cand) {
        while (countNG(cand) < 4) {
          var fixed = false;
          for (var d = 1; d <= numDays; d++) {
            if (getTotalAtNT(d) > 3 && canTakeOff(cand, d, 3)) {
              schedule[cand][d] = "NG";
              fixed = true;
              break;
            }
          }
          if (fixed) continue;

          for (var d = 1; d <= numDays; d++) {
            if (
              getTotalAtNT(d) > 3 &&
              schedule[cand][d] === "NT" &&
              original[cand][d] === "-" &&
              schedule["Lê Nguyễn Tiến Anh"] && schedule["Lê Nguyễn Tiến Anh"][d] === "A" &&
              original["Lê Nguyễn Tiến Anh"][d] === "-" &&
              !isJustAfterVP("Lê Nguyễn Tiến Anh", d)
            ) {
              var hasTT = TT_NT.some(function(t) { return t !== cand && schedule[t] && schedule[t][d] === "A"; });
              var hasMT = MT_NT.some(function(mName) { return mName !== cand && schedule[mName] && schedule[mName][d] === "A"; });
              if (hasTT && hasMT) {
                schedule["Lê Nguyễn Tiến Anh"][d] = "NT";
                ntCount["Lê Nguyễn Tiến Anh"]++;
                ntCount[cand]--;
                schedule[cand][d] = "NG";
                fixed = true;
                break;
              }
            }
          }
          if (!fixed) break;
        }
      });

      ALL_NT_6.forEach(function(cand) {
        while (countNG(cand) < 4) {
          var bestDay = -1;
          var bestScore = -9999;
          for (var d = 1; d <= numDays; d++) {
            if (!canTakeOff(cand, d, 2)) continue;
            var adjNG = (d > 1 && schedule[cand][d - 1] === "NG") || (d < numDays && schedule[cand][d + 1] === "NG");
            var score = getTotalAtNT(d) * 30 + (adjNG ? 70 : 0) + getRestPriorityBonus(cand, d);
            if (createsSandwichNT(cand, d)) score -= 180;
            if (score > bestScore) { bestScore = score; bestDay = d; }
          }
          if (bestDay !== -1) schedule[cand][bestDay] = "NG";
          else break;
        }
      });

      var aAdded = true;
      while (aAdded) {
        aAdded = false;
        var cands = ALL_NT_6.slice().sort(function(a, b) {
          return (countASpace(a) - countASpace(b)) || (countTotalRest(a) - countTotalRest(b));
        });

        for (var i = 0; i < cands.length; i++) {
          var cand = cands[i];
          var bestDay = -1;
          var bestScore = -9999;

          for (var d = 1; d <= numDays; d++) {
            if (!canTakeOff(cand, d, 3)) continue;
            var score = getTotalAtNT(d) * 35 + getRestPriorityBonus(cand, d);
            if ((d > 1 && ["NG", "A "].indexOf(schedule[cand][d - 1]) !== -1) || (d < numDays && ["NG", "A "].indexOf(schedule[cand][d + 1]) !== -1)) {
              score += 20;
            }
            if (createsSandwichNT(cand, d)) score -= 180;
            if (score > bestScore) { bestScore = score; bestDay = d; }
          }

          if (bestDay !== -1) {
            schedule[cand][bestDay] = "A ";
            aAdded = true;
            break;
          }
        }
      }

      var reportText = buildReportFromSchedule(schedule, numDays, targetMonth, targetYear, sheetName, false);

      var outputRows = CREW_ORDER.map(function(name) {
        var rowObj = { "Tên TV/Ngày Trực": name };
        for (var d = 1; d <= 31; d++) {
          rowObj[String(d)] = schedule[name] ? schedule[name][d] : "-";
        }
        return rowObj;
      });

      return { outputRows: outputRows, numDays: numDays, reportText: reportText };
    }

    function cloneRows(rows) {
      return rows.map(function(r) {
        return Object.assign({}, r);
      });
    }

    function rowsToScheduleMap(rows) {
      var map = {};
      rows.forEach(function(r) {
        var name = r["Tên TV/Ngày Trực"];
        map[name] = {};
        for (var d = 1; d <= 31; d++) {
          map[name][d] = r[String(d)] !== undefined ? r[String(d)] : "-";
        }
      });
      return map;
    }

    function renderResult(outputRows, numDays, targetMonth, targetYear, reportText) {
      latestOutputRows = outputRows;
      var hasEdits = Object.keys(manualEditsMap).length > 0;
      document.getElementById("btnResetManual").style.display = hasEdits ? "inline-flex" : "none";

      document.getElementById("resultHeading").textContent =
        "KẾT QUẢ LỊCH TRỰC CANO THÁNG " + targetMonth + "/" + targetYear + (hasEdits ? " (ĐÃ ĐỔI CA TAY)" : "");

      var focusedCrew = document.getElementById("focusCrewSelect").value;
      var html = "<table><thead><tr><th>Tên TV/Ngày Trực</th>";
      for (var d = 1; d <= numDays; d++) {
        var wkCls = isWeekendDay(targetYear, targetMonth, d) ? " weekend" : "";
        html += '<th class="day-head' + wkCls + '">' + d + "</th>";
      }
      html += '<th class="col-stat col-total-border">T</th>' +
        '<th class="col-stat">Ng</th>' +
        '<th class="col-stat">NT</th>' +
        '<th class="col-stat">CR</th>' +
        '<th class="col-stat">VP</th>' +
        '<th class="col-stat">SC</th>' +
        '<th class="col-stat">CT</th>' +
        '<th class="col-stat">P</th>' +
        '<th class="col-stat">CĐ</th>' +
        '<th class="col-stat">B</th>' +
        '<th class="col-stat">A</th>' +
        "</tr></thead><tbody>";

      var nonWorkCodes = ["NG", "P", "CĐ", "B", "H", "A ", "-"];
      var allTT = ["Huỳnh Kim Nhu", "Võ Trung Hải", "Nguyễn Văn Ninh", "Phan Duy Lâm"];
      var allMT = ["Hoàng Mạnh Cường", "Trương Quốc Đại Lộc", "Trần Văn Nghĩa", "Bùi Chí Trung"];

      outputRows.forEach(function(r, rIdx) {
        var name = r["Tên TV/Ngày Trực"];
        var workDays = 0;
        var cntNG = 0, cntNT = 0, cntCR = 0, cntVP = 0, cntSC = 0, cntCT = 0, cntP = 0, cntCD = 0, cntB = 0, cntA = 0;

        var rowClasses = [];
        if (focusedCrew && focusedCrew !== name) rowClasses.push("row-dimmed");
        if (focusedCrew && focusedCrew === name) rowClasses.push("row-focused");

        html += "<tr" + (rowClasses.length ? ' class="' + rowClasses.join(" ") + '"' : "") + "><td>" + escapeHtml(name) + "</td>";
        for (var d = 1; d <= numDays; d++) {
          var val = r[String(d)] !== undefined ? r[String(d)] : "-";
          if (nonWorkCodes.indexOf(val) === -1) workDays++;
          if (val === "NG") cntNG++;
          else if (val === "NT") cntNT++;
          else if (val === "CR" || val === "C") cntCR++;
          else if (val === "VP") cntVP++;
          else if (val === "SC") cntSC++;
          else if (val === "CT") cntCT++;
          else if (val === "P") cntP++;
          else if (val === "CĐ") cntCD++;
          else if (val === "B") cntB++;
          else if (val === "A") cntA++;

          var label = val === "A " ? "A" : val;
          var editKey = name + "_" + d;
          var editedCls = manualEditsMap[editKey] ? " res-edited" : "";
          var tip = (val === "A " ? 'Nghỉ dư ("A ")' : val) + " — Bấm để đổi ca";
          html += '<td class="res-editable ' + getCellClass(val) + editedCls + '" data-ridx="' + rIdx + '" data-day="' + d + '" title="' + escapeHtml(tip) + '">' + escapeHtml(label) + "</td>";
        }

        html += '<td class="col-stat-bold col-total-border">' + workDays + "</td>" +
          '<td class="col-stat-bold">' + cntNG + "</td>" +
          '<td class="col-stat">' + cntNT + "</td>" +
          '<td class="col-stat">' + cntCR + "</td>" +
          '<td class="col-stat">' + cntVP + "</td>" +
          '<td class="col-stat">' + cntSC + "</td>" +
          '<td class="col-stat">' + cntCT + "</td>" +
          '<td class="col-stat">' + cntP + "</td>" +
          '<td class="col-stat">' + cntCD + "</td>" +
          '<td class="col-stat">' + cntB + "</td>" +
          '<td class="col-stat">' + cntA + "</td>" +
          "</tr>";
      });

      var c1 = [], c2 = [], c3 = [], c4 = [], c5 = [], c6 = [], c7 = [];
      var fullNtDays = 0;
      var fullVpDays = 0;
      var boostVpDays = 0;

      for (var d = 1; d <= numDays; d++) {
        var cntNT = 0, cntWorkNT = 0, captNT = 0, mtNT = 0, vpCount = 0, captVP = 0, mtVP = 0;
        outputRows.forEach(function(r) {
          var name = r["Tên TV/Ngày Trực"];
          var v = r[String(d)];
          if (v === "NT") cntNT++;
          if (v === "NT" || v === "A") {
            cntWorkNT++;
            if (allTT.indexOf(name) !== -1) captNT++;
            if (allMT.indexOf(name) !== -1) mtNT++;
          } else if (v === "A ") {
            cntWorkNT++;
          }
          if (v === "VP") {
            vpCount++;
            if (allTT.indexOf(name) !== -1) captVP++;
            if (allMT.indexOf(name) !== -1) mtVP++;
          }
        });
        c1.push(cntNT);
        c2.push(cntWorkNT);
        c3.push(captNT);
        c4.push(mtNT);
        c5.push(captVP >= 1 ? "VP" : "!");
        c6.push(mtVP >= 1 ? "VP" : "!");
        c7.push(vpCount);

        if (cntWorkNT >= 3) fullNtDays++;
        if (vpCount >= 2) fullVpDays++;
        if (vpCount >= 3) boostVpDays++;
      }

      var summaryDefs = [
        { label: "Trực CANO NT", arr: c1, total: "", badCheck: function(v) { return v !== 1; } },
        { label: "Trực Làm NT", arr: c2, total: fullNtDays, badCheck: function(v) { return v !== 3; } },
        { label: "Capt làm NT", arr: c3, total: "", badCheck: function(v) { return v < 1; } },
        { label: "Máy Trưởng làm NT", arr: c4, total: "", badCheck: function(v) { return v < 1; } },
        { label: "Capt trực VP", arr: c5, total: fullVpDays, vpRed: true, badCheck: function(v) { return v !== "VP"; } },
        { label: "Máy trực VP", arr: c6, total: fullVpDays, vpRed: true, badCheck: function(v) { return v !== "VP"; } },
        { label: "Số người trực VP", arr: c7, total: boostVpDays, badCheck: function(v) { return v !== 2; } }
      ];

      summaryDefs.forEach(function(def, sIdx) {
        var rCls = "summary-row" + (sIdx === 0 ? " summary-first" : "");
        html += '<tr class="' + rCls + '"><td>' + def.label + "</td>";
        def.arr.forEach(function(val) {
          var cellCls = "";
          if (def.badCheck && def.badCheck(val)) cellCls = ' class="alert-bad"';
          else if (def.vpRed) cellCls = ' class="cell-VP"';
          html += "<td" + cellCls + ">" + val + "</td>";
        });
        html += '<td class="col-stat-bold col-total-border">' + def.total + "</td>" +
          '<td colspan="10" style="border: none; background: transparent;"></td>' +
          "</tr>";
      });

      html += "</tbody></table>";

      var container = document.getElementById("tableContainer");
      container.innerHTML = html;
      document.getElementById("reportBox").innerHTML = formatScheduleReport(reportText);

      var warnStats = countBadDaysFromReport(reportText, numDays);
      lastComputedNumDays = numDays;
      lastComputedBadDays = warnStats.badDays;
      lastComputedHasCritical = warnStats.hasCritical;
      updateXepLichWorkflowUI();

      container.querySelectorAll("td.res-editable").forEach(function(td) {
        td.addEventListener("click", function(e) {
          e.stopPropagation();
          var rIdx = parseInt(td.getAttribute("data-ridx"), 10);
          var day = parseInt(td.getAttribute("data-day"), 10);
          openQuickShiftPopover(td, rIdx, day);
        });
      });
    }

    function initQuickShiftPopover() {
      var grid = document.getElementById("quickShiftGrid");
      grid.innerHTML = "";
      SHIFT_OPTIONS.forEach(function(opt) {
        var btn = document.createElement("button");
        btn.type = "button";
        btn.className = "quick-shift-btn " + opt.cls;
        btn.textContent = opt.label;
        btn.addEventListener("click", function(e) {
          e.stopPropagation();
          applyHotShiftEdit(opt.code);
        });
        grid.appendChild(btn);
      });

      document.addEventListener("click", function(e) {
        var pop = document.getElementById("quickShiftPopover");
        if (pop.style.display === "block" && !pop.contains(e.target)) {
          closeQuickShiftPopover();
        }
      });

      var resWrap = document.querySelector("#ltViewXepLich .result-table-wrap");
      if (resWrap) {
        resWrap.addEventListener("scroll", closeQuickShiftPopover, { passive: true });
      }
      window.addEventListener("resize", closeQuickShiftPopover);
    }

    function openQuickShiftPopover(cellEl, rIdx, day) {
      if (typeof closeAllPilotHelpPopovers === "function") closeAllPilotHelpPopovers();
      var name = CREW_ORDER[rIdx];
      activeEditTarget = { rIdx: rIdx, day: day, name: name };
      var shortName = name.split(" ").slice(-2).join(" ");
      document.getElementById("quickShiftTitle").textContent = shortName + " — Ngày " + day;

      var pop = document.getElementById("quickShiftPopover");
      pop.style.display = "block";

      var rect = cellEl.getBoundingClientRect();
      var popW = pop.offsetWidth || 236;
      var popH = pop.offsetHeight || 175;
      var left = rect.left;
      var top = rect.bottom + 4;

      if (left + popW > window.innerWidth - 10) {
        left = window.innerWidth - popW - 10;
      }
      if (left < 10) left = 10;
      if (top + popH > window.innerHeight - 10) {
        top = rect.top - popH - 4;
      }
      if (top < 10) {
        top = Math.max(10, Math.min(rect.bottom + 4, window.innerHeight - popH - 10));
      }

      pop.style.left = left + "px";
      pop.style.top = top + "px";
    }

    function closeQuickShiftPopover() {
      document.getElementById("quickShiftPopover").style.display = "none";
      activeEditTarget = null;
    }

    function applyHotShiftEdit(newCode) {
      if (!activeEditTarget) return;
      var rIdx = activeEditTarget.rIdx;
      var day = activeEditTarget.day;
      var name = activeEditTarget.name;

      latestOutputRows[rIdx][String(day)] = newCode;
      var origVal = autoGeneratedRows[rIdx] ? autoGeneratedRows[rIdx][String(day)] : newCode;
      var key = name + "_" + day;
      if (newCode !== origVal) {
        manualEditsMap[key] = true;
      } else {
        delete manualEditsMap[key];
      }

      closeQuickShiftPopover();

      var m = parseInt(document.getElementById("monthSelect").value, 10) || 12;
      var y = parseInt(document.getElementById("yearInput").value, 10) || 2026;
      var numDays = new Date(y, m, 0).getDate();
      var sheetName = (document.getElementById("sheetInput").value || "SC").trim().toUpperCase();

      var schedMap = rowsToScheduleMap(latestOutputRows);
      var newReport = buildReportFromSchedule(schedMap, numDays, m, y, sheetName, Object.keys(manualEditsMap).length > 0);
      renderResult(latestOutputRows, numDays, m, y, newReport);
      showStatus("✏️ Đã đổi ca ngày " + day + " của " + name + " thành [" + newCode + "]!", false);
    }

    function resetManualEdits() {
      manualEditsMap = {};
      var m = parseInt(document.getElementById("monthSelect").value, 10) || 12;
      var y = parseInt(document.getElementById("yearInput").value, 10) || 2026;
      var numDays = new Date(y, m, 0).getDate();
      var sheetName = (document.getElementById("sheetInput").value || "SC").trim().toUpperCase();

      var restored = cloneRows(autoGeneratedRows);
      var schedMap = rowsToScheduleMap(restored);
      var report = buildReportFromSchedule(schedMap, numDays, m, y, sheetName, false);
      renderResult(restored, numDays, m, y, report);
      showStatus("↩️ Đã khôi phục lại toàn bộ lịch tự động ban đầu.", false);
    }

    function runSchedule(keepFocusOnly) {
      if (!xlInitialized) {
        initXepLichIfNeeded();
        return;
      }
      var m = parseInt(document.getElementById("monthSelect").value, 10) || 12;
      var y = parseInt(document.getElementById("yearInput").value, 10) || 2026;
      var sheetName = (document.getElementById("sheetInput").value || "SC").trim().toUpperCase();

      if (keepFocusOnly === true && latestOutputRows.length > 0) {
        var numDays = new Date(y, m, 0).getDate();
        var schedMap = rowsToScheduleMap(latestOutputRows);
        var report = buildReportFromSchedule(schedMap, numDays, m, y, sheetName, Object.keys(manualEditsMap).length > 0);
        renderResult(latestOutputRows, numDays, m, y, report);
        return;
      }

      manualEditsMap = {};
      var rows = getRowsFromScGrid();
      var res = chayXepLichOffline(rows, m, y, sheetName);
      autoGeneratedRows = cloneRows(res.outputRows);
      lastComputedSig = computeScSignature(m, y, scGridData);
      lastPushSucceeded = false;
      renderResult(cloneRows(res.outputRows), res.numDays, m, y, res.reportText);
      document.getElementById("statusText").textContent =
        "Đã xuất lịch trực Tháng " + m + "/" + y + " (" + res.numDays + " ngày).";
      updateXepLichWorkflowUI();
    }

    async function pushResultToGoogleSheets() {
      if (!latestOutputRows || latestOutputRows.length === 0) {
        showStatus("⚠️ Chưa có dữ liệu lịch trực để đẩy lên Google Sheets!", true);
        return;
      }

      var m = parseInt(document.getElementById("monthSelect").value, 10) || 12;
      var y = parseInt(document.getElementById("yearInput").value, 10) || 2026;
      var targetSheet = "SC";
      var titleText = "KẾT QUẢ LỊCH TRỰC CANO THÁNG " + m + "/" + y + " - WEB GITHUB.IO";

      var headerRow = ["Tên TV/Ngày Trực"];
      for (var d = 1; d <= 31; d++) {
        headerRow.push(d);
      }

      var matrix10x32 = [headerRow];
      latestOutputRows.forEach(function(r) {
        var rowArr = [r["Tên TV/Ngày Trực"]];
        for (var d = 1; d <= 31; d++) {
          rowArr.push(r[String(d)] !== undefined ? r[String(d)] : "-");
        }
        matrix10x32.push(rowArr);
      });

      var btn = document.getElementById("btnPushSheets");
      setButtonState(btn, "loading", "Đang đẩy SC...");
      document.getElementById("statusText").textContent = "Đang gửi dữ liệu lịch trực Tháng " + m + "/" + y + " vào sheet SC (A53:AF62)...";

      var controller = typeof AbortController !== "undefined" ? new AbortController() : null;
      var abortTimer = controller ? setTimeout(function() { controller.abort(); }, 15000) : null;

      var pushSucceeded = false;
      try {
        await fetch(WEB_APP_URL, {
          method: "POST",
          mode: "no-cors",
          signal: controller ? controller.signal : undefined,
          headers: {
            "Content-Type": "text/plain;charset=utf-8"
          },
          body: JSON.stringify({
            sheet: targetSheet,
            title: titleText,
            rows: matrix10x32
          })
        });

        pushSucceeded = true;
        lastPushSucceeded = true;
        updateXepLichWorkflowUI();
        showStatus("Đã gửi dữ liệu lịch trực Tháng " + m + "/" + y + " vào sheet SC!A53:AF62 (tiêu đề tại ô F51)!", false);
      } catch (err) {
        var errMsg = (err && err.name === "AbortError") ? "Quá thời gian chờ phản hồi (15s)" : err.message;
        showStatus("⚠️ Lỗi kết nối khi đẩy lên Google Sheets (" + errMsg + ").", true);
      } finally {
        if (abortTimer) clearTimeout(abortTimer);
        if (pushSucceeded) {
          setButtonState(btn, "done", "Đã đẩy SC!");
        } else {
          setButtonState(btn, "reset");
        }
      }
    }

    function getExcelStyleForShift(val, rowIndex) {
      if (val === "CR" && (rowIndex === 7 || rowIndex === 8)) {
        return { bg: "FFFFFFFF", fg: "FF000000" };
      }
      var map = {
        "CR": { bg: "FFFFFF00", fg: "FFCC0000" },
        "C":  { bg: "FFFFFFFF", fg: "FF000000" },
        "VP": { bg: "FFFFFFFF", fg: "FFCC0000" },
        "NG": { bg: "FF9FC5E8", fg: "FF000000" },
        "H":  { bg: "FFB6D7A8", fg: "FF000000" },
        "V":  { bg: "FFF6B26B", fg: "FF000000" },
        "P":  { bg: "FFD9D2E9", fg: "FF000000" },
        "CĐ": { bg: "FFEAD1DC", fg: "FF000000" },
        "B":  { bg: "FFF4CCCC", fg: "FF990000" },
        "SC": { bg: "FFFCE5CD", fg: "FFB45309" },
        "CT": { bg: "FFD0E0E3", fg: "FF0C5460" },
        "NT": { bg: "FFFFFFFF", fg: "FF000000" },
        "A":  { bg: "FFFFFFFF", fg: "FF000000" },
        "A ": { bg: "FFF6B26B", fg: "FF000000" },
        "-":  { bg: "FFFFFFFF", fg: "FF94A3B8" }
      };
      return map[val] || { bg: "FFFFFFFF", fg: "FF000000" };
    }

    async function exportResultToExcel() {
      if (!latestOutputRows || latestOutputRows.length === 0) {
        showStatus("⚠️ Chưa có dữ liệu lịch trực để tải xuống!", true);
        return;
      }

      if (typeof ExcelJS === "undefined") {
        showStatus("⚠️ Trình duyệt chưa tải xong thư viện Excel (.xlsx). Vui lòng kiểm tra kết nối mạng và thử lại!", true);
        return;
      }

      var btn = document.getElementById("btnExportExcel");
      var exportSucceeded = false;
      setButtonState(btn, "loading", "Đang tạo .xlsx...");

      try {
        var m = parseInt(document.getElementById("monthSelect").value, 10) || 12;
        var y = parseInt(document.getElementById("yearInput").value, 10) || 2026;
        var numDays = new Date(y, m, 0).getDate();

        var wb = new ExcelJS.Workbook();
        var ws = wb.addWorksheet("Lich_Truc_T" + m + "_" + y, {
          views: [{ state: "frozen", xSplit: 1, ySplit: 2 }]
        });

        var totalCols = 1 + numDays + 11;
        var thinBorder = { style: "thin", color: { argb: "FF8C8C8C" } };
        var thickBlack = { style: "medium", color: { argb: "FF000000" } };

        var titleRow = ws.addRow(["KẾT QUẢ LỊCH TRỰC CANO THÁNG " + m + "/" + y]);
        titleRow.height = 28;
        ws.mergeCells(1, 1, 1, totalCols);
        var titleCell = ws.getCell(1, 1);
        titleCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF1B365D" } };
        titleCell.font = { name: "Arial", size: 13, bold: true, color: { argb: "FFFFFFFF" } };
        titleCell.alignment = { horizontal: "center", vertical: "middle" };

        var statHeaders = ["T", "Ng", "NT", "CR", "VP", "SC", "CT", "P", "CĐ", "B", "A"];
        var headerVals = ["Tên TV/Ngày Trực"];
        for (var d = 1; d <= numDays; d++) headerVals.push(d);
        headerVals = headerVals.concat(statHeaders);

        var headerRow = ws.addRow(headerVals);
        headerRow.height = 24;
        for (var c = 1; c <= totalCols; c++) {
          var cell = headerRow.getCell(c);
          var isTotalCol = (c === 1 + numDays + 1);
          cell.border = {
            top: thinBorder,
            bottom: thinBorder,
            left: isTotalCol ? thickBlack : thinBorder,
            right: thinBorder
          };
          cell.alignment = { horizontal: c === 1 ? "left" : "center", vertical: "middle" };

          if (c === 1 || c > 1 + numDays) {
            cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF1B365D" } };
            cell.font = { name: "Arial", size: 10, bold: true, color: { argb: "FFFFFFFF" } };
          } else {
            var dayNum = c - 1;
            var isWk = isWeekendDay(y, m, dayNum);
            cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: isWk ? "FFBDBDBD" : "FFE0E0E0" } };
            cell.font = { name: "Arial", size: 10, bold: true, color: { argb: "FF000000" } };
          }
        }

        var nonWorkCodes = ["NG", "P", "CĐ", "B", "H", "A ", "-"];
        var allTT = ["Huỳnh Kim Nhu", "Võ Trung Hải", "Nguyễn Văn Ninh", "Phan Duy Lâm"];
        var allMT = ["Hoàng Mạnh Cường", "Trương Quốc Đại Lộc", "Trần Văn Nghĩa", "Bùi Chí Trung"];

        latestOutputRows.forEach(function(r, rIdx) {
          var name = r["Tên TV/Ngày Trực"];
          var workDays = 0;
          var cntNG = 0, cntNT = 0, cntCR = 0, cntVP = 0, cntSC = 0, cntCT = 0, cntP = 0, cntCD = 0, cntB = 0, cntA = 0;

          var rowVals = [name];
          for (var d = 1; d <= numDays; d++) {
            var val = r[String(d)] !== undefined ? r[String(d)] : "-";
            if (nonWorkCodes.indexOf(val) === -1) workDays++;
            if (val === "NG") cntNG++;
            else if (val === "NT") cntNT++;
            else if (val === "CR" || val === "C") cntCR++;
            else if (val === "VP") cntVP++;
            else if (val === "SC") cntSC++;
            else if (val === "CT") cntCT++;
            else if (val === "P") cntP++;
            else if (val === "CĐ") cntCD++;
            else if (val === "B") cntB++;
            else if (val === "A") cntA++;

            rowVals.push(val === "A " ? "A" : val);
          }
          rowVals = rowVals.concat([workDays, cntNG, cntNT, cntCR, cntVP, cntSC, cntCT, cntP, cntCD, cntB, cntA]);

          var excelRow = ws.addRow(rowVals);
          excelRow.height = 22;

          var nameCell = excelRow.getCell(1);
          nameCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFFFFFFF" } };
          nameCell.font = { name: "Arial", size: 10, bold: true, color: { argb: "FF000000" } };
          nameCell.alignment = { horizontal: "left", vertical: "middle" };
          nameCell.border = { top: thinBorder, bottom: thinBorder, left: thinBorder, right: thinBorder };

          for (var d = 1; d <= numDays; d++) {
            var rawVal = r[String(d)] !== undefined ? r[String(d)] : "-";
            var styleInfo = getExcelStyleForShift(rawVal, rIdx);
            var dCell = excelRow.getCell(1 + d);
            dCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: styleInfo.bg } };
            dCell.font = { name: "Arial", size: 10, bold: false, color: { argb: styleInfo.fg } };
            dCell.alignment = { horizontal: "center", vertical: "middle" };
            dCell.border = { top: thinBorder, bottom: thinBorder, left: thinBorder, right: thinBorder };
          }

          for (var s = 0; s < 11; s++) {
            var colIdx = 1 + numDays + 1 + s;
            var sCell = excelRow.getCell(colIdx);
            sCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFFFFFFF" } };
            sCell.font = { name: "Arial", size: 10, bold: (s === 0 || s === 1), color: { argb: "FF000000" } };
            sCell.alignment = { horizontal: "center", vertical: "middle" };
            sCell.border = {
              top: thinBorder,
              bottom: thinBorder,
              left: s === 0 ? thickBlack : thinBorder,
              right: thinBorder
            };
          }
        });

        var c1 = [], c2 = [], c3 = [], c4 = [], c5 = [], c6 = [], c7 = [];
        var fullNtDays = 0, fullVpDays = 0, boostVpDays = 0;

        for (var d = 1; d <= numDays; d++) {
          var cntNT = 0, cntWorkNT = 0, captNT = 0, mtNT = 0, vpCount = 0, captVP = 0, mtVP = 0;
          latestOutputRows.forEach(function(r) {
            var name = r["Tên TV/Ngày Trực"];
            var v = r[String(d)];
            if (v === "NT") cntNT++;
            if (v === "NT" || v === "A") {
            cntWorkNT++;
            if (allTT.indexOf(name) !== -1) captNT++;
            if (allMT.indexOf(name) !== -1) mtNT++;
          } else if (v === "A ") {
            cntWorkNT++;
          }
            if (v === "VP") {
              vpCount++;
              if (allTT.indexOf(name) !== -1) captVP++;
              if (allMT.indexOf(name) !== -1) mtVP++;
            }
          });
          c1.push(cntNT);
          c2.push(cntWorkNT);
          c3.push(captNT);
          c4.push(mtNT);
          c5.push(captVP >= 1 ? "VP" : "!");
          c6.push(mtVP >= 1 ? "VP" : "!");
          c7.push(vpCount);

          if (cntWorkNT >= 3) fullNtDays++;
          if (vpCount >= 2) fullVpDays++;
          if (vpCount >= 3) boostVpDays++;
        }

        var summaryDefs = [
          { label: "Trực CANO NT", arr: c1, total: "", badCheck: function(v) { return v !== 1; } },
          { label: "Trực Làm NT", arr: c2, total: fullNtDays, badCheck: function(v) { return v !== 3; } },
          { label: "Capt làm NT", arr: c3, total: "", badCheck: function(v) { return v < 1; } },
          { label: "Máy Trưởng làm NT", arr: c4, total: "", badCheck: function(v) { return v < 1; } },
          { label: "Capt trực VP", arr: c5, total: fullVpDays, vpRed: true, badCheck: function(v) { return v !== "VP"; } },
          { label: "Máy trực VP", arr: c6, total: fullVpDays, vpRed: true, badCheck: function(v) { return v !== "VP"; } },
          { label: "Số người trực VP", arr: c7, total: boostVpDays, badCheck: function(v) { return v !== 2; } }
        ];

        summaryDefs.forEach(function(def, sIdx) {
          var sVals = [def.label].concat(def.arr, [def.total]);
          var sRow = ws.addRow(sVals);
          sRow.height = 21;

          var topBdr = (sIdx === 0) ? thickBlack : thinBorder;

          var lblCell = sRow.getCell(1);
          lblCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFFFFFFF" } };
          lblCell.font = { name: "Arial", size: 9.5, bold: true, color: { argb: "FF000000" } };
          lblCell.alignment = { horizontal: "left", vertical: "middle" };
          lblCell.border = { top: topBdr, bottom: thinBorder, left: thinBorder, right: thinBorder };

          def.arr.forEach(function(val, idx) {
            var cell = sRow.getCell(2 + idx);
            var bg = "FFFFFFFF", fg = "FF000000", isBold = false;
            if (def.badCheck && def.badCheck(val)) {
              bg = "FFF4CCCC"; fg = "FFCC0000"; isBold = true;
            } else if (def.vpRed) {
              bg = "FFFFFFFF"; fg = "FF000000";
            }
            cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: bg } };
            cell.font = { name: "Arial", size: 9.5, bold: isBold, color: { argb: fg } };
            cell.alignment = { horizontal: "center", vertical: "middle" };
            cell.border = { top: topBdr, bottom: thinBorder, left: thinBorder, right: thinBorder };
          });

          var totCell = sRow.getCell(1 + numDays + 1);
          totCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFFFFFFF" } };
          totCell.font = { name: "Arial", size: 9.5, bold: true, color: { argb: "FF000000" } };
          totCell.alignment = { horizontal: "center", vertical: "middle" };
          totCell.border = { top: topBdr, bottom: thinBorder, left: thickBlack, right: thinBorder };
        });

        ws.getColumn(1).width = 23;
        for (var c = 2; c <= 1 + numDays; c++) {
          ws.getColumn(c).width = 4.3;
        }
        for (var s = 0; s < 11; s++) {
          ws.getColumn(1 + numDays + 1 + s).width = 4.8;
        }

        var buffer = await wb.xlsx.writeBuffer();
        var blob = new Blob([buffer], {
          type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
        });
        var url = URL.createObjectURL(blob);
        var a = document.createElement("a");
        a.href = url;
        a.download = "Lich_Truc_Pilotboat_T" + m + "_" + y + ".xlsx";
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);

        exportSucceeded = true;
        showStatus("📥 Đã tải xuống tệp Excel chuẩn Lich_Truc_Pilotboat_T" + m + "_" + y + ".xlsx với đầy đủ màu sắc!", false);
      } catch (err) {
        showStatus("⚠️ Lỗi khi xuất tệp .xlsx: " + err.message, true);
      } finally {
        if (exportSucceeded) {
          setButtonState(btn, "done", "Đã tải .xlsx");
        } else {
          setButtonState(btn, "reset");
        }
      }
    }

    function fetchQuickFromSheets() {
      initXepLichIfNeeded();
      var sheetName = "SC";
      document.getElementById("statusText").textContent = "Đang kết nối Google Sheets đọc sheet " + sheetName + "...";

      var cbName = "gsheetCb_" + Date.now();
      var scriptTag = document.createElement("script");
      var timeoutTimer = setTimeout(function() {
        cleanup();
        showStatus("⚠️ Không tải tự động được từ Google Sheets. Hãy copy vùng A17:AF29 rồi dán (Cmd+V) vào lưới sườn cứng!", true);
      }, 6000);

      function cleanup() {
        clearTimeout(timeoutTimer);
        if (window[cbName]) delete window[cbName];
        if (scriptTag.parentNode) scriptTag.parentNode.removeChild(scriptTag);
      }

      window[cbName] = function(response) {
        cleanup();
        try {
          if (!response || !response.table || !response.table.rows) {
            throw new Error("Dữ liệu trống hoặc chưa chia sẻ quyền xem.");
          }
          var rows = response.table.rows;
          var hasCrewRow = rows.some(function(r) {
            var cells = r.c || [];
            var c0 = cells[0] && cells[0].v !== null && cells[0].v !== undefined ? String(cells[0].v).trim() : "";
            return CREW_ORDER.indexOf(c0) !== -1;
          });
          if (!hasCrewRow) {
            throw new Error("Không tìm thấy tên 9 thuyền viên tại A20:AF29.");
          }

          pushUndoSnapshot();
          var detectedMonth = null;
          var detectedYear = null;

          rows.forEach(function(r) {
            var cells = r.c || [];
            var c0 = cells[0] && cells[0].v !== null && cells[0].v !== undefined ? String(cells[0].v).trim() : "";
            var c1 = cells[1] && cells[1].v !== null && cells[1].v !== undefined ? String(cells[1].v).trim() : "";

            var mCand = parseInt(c0, 10);
            var yCand = parseInt(c1, 10);
            if (!isNaN(mCand) && mCand >= 1 && mCand <= 12 && !isNaN(yCand) && yCand >= 2020 && yCand <= 2100) {
              detectedMonth = mCand;
              detectedYear = yCand;
            }

            if (CREW_ORDER.indexOf(c0) !== -1) {
              for (var d = 1; d <= 31; d++) {
                var cellObj = cells[d];
                var rawVal = (cellObj && cellObj.v !== null && cellObj.v !== undefined) ? String(cellObj.v) : "-";
                scGridData[c0][d] = normalizeShiftCode(rawVal);
              }
            }
          });

          if (detectedMonth) document.getElementById("monthSelect").value = String(detectedMonth);
          if (detectedYear) document.getElementById("yearInput").value = String(detectedYear);
          if (typeof syncMonthYearCrewPills === "function") syncMonthYearCrewPills();

          saveDraftToLocal();
          renderScGrid();
          runSchedule();
          showStatus("Đã nạp sườn cứng nhanh từ sheet " + sheetName + " và xuất lịch thành công!", false);
        } catch (err) {
          showStatus("⚠️ " + err.message, true);
        }
      };

      scriptTag.src = "https://docs.google.com/spreadsheets/d/" + SPREADSHEET_ID +
        "/gviz/tq?tqx=responseHandler:" + cbName + "&sheet=" + encodeURIComponent(sheetName) + "&range=A17:AF29";
      scriptTag.onerror = function() {
        cleanup();
        showStatus("⚠️ Không kết nối được Google Sheets. Hãy copy vùng A17:AF29 và bấm Cmd+V vào bảng sườn cứng!", true);
      };
      document.body.appendChild(scriptTag);
    }

    async function copyTsv9Rows() {
      var lines = [];
      latestOutputRows.forEach(function(r) {
        var cols = [r["Tên TV/Ngày Trực"]];
        for (var d = 1; d <= 31; d++) {
          cols.push(r[String(d)] !== undefined ? r[String(d)] : "-");
        }
        lines.push(cols.join("\t"));
      });
      var text = lines.join("\n");
      var doneMsg = "Đã copy 9 dòng lịch trực chuẩn (A12–AF20, giữ nguyên \"A \") vào clipboard!";
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          await navigator.clipboard.writeText(text);
          showStatus(doneMsg, false);
          return;
        }
      } catch (e) {}

      try {
        var ta = document.createElement("textarea");
        ta.value = text;
        ta.style.position = "fixed";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.select();
        var ok = document.execCommand("copy");
        document.body.removeChild(ta);
        if (ok) {
          showStatus(doneMsg, false);
          return;
        }
      } catch (e2) {}
      showStatus("⚠️ Trình duyệt chặn tự động copy, vui lòng bôi đen bảng để copy thủ công.", true);
    }

    var CREW_ROLES = {
      "Huỳnh Kim Nhu": "Thuyền trưởng",
      "Võ Trung Hải": "Thuyền trưởng",
      "Nguyễn Văn Ninh": "Thuyền trưởng",
      "Hoàng Mạnh Cường": "Máy trưởng",
      "Trương Quốc Đại Lộc": "Máy trưởng",
      "Lê Nguyễn Tiến Anh": "Thủy thủ",
      "Trần Văn Nghĩa": "Máy trưởng",
      "Phan Duy Lâm": "Thuyền trưởng",
      "Bùi Chí Trung": "Máy trưởng"
    };

    function syncMonthYearCrewPills() {
      var mVal = String(document.getElementById("monthSelect").value || "12");
      var yVal = String(document.getElementById("yearInput").value || "2026");
      var cVal = String(document.getElementById("focusCrewSelect").value || "");

      var xlLabel = document.getElementById("xlMonthYearLabel");
      if (xlLabel) {
        var mPad = parseInt(mVal, 10) < 10 ? "0" + parseInt(mVal, 10) : String(parseInt(mVal, 10) || 12);
        xlLabel.textContent = "Tháng " + mPad + "/" + yVal;
      }
      var parsedY = parseInt(yVal, 10);
      if (!isNaN(parsedY) && parsedY >= XL_MIN_YEAR && parsedY <= XL_MAX_YEAR) {
        xlMenuViewYear = parsedY;
      }
      if (typeof renderXlMonthYearGrid === "function") {
        renderXlMonthYearGrid();
      }

      var cLabel = document.getElementById("crewPillLabel");
      if (cLabel) cLabel.textContent = cVal ? cVal : "Tất cả 9 thuyền viên";
      var cMenu = document.getElementById("crewPillMenu");
      if (cMenu) {
        cMenu.querySelectorAll(".pill-item").forEach(function (btn) {
          var isSel = btn.getAttribute("data-val") === cVal;
          btn.classList.toggle("active", isSel);
          btn.querySelector(".pill-check").textContent = isSel ? "✓" : "";
        });
      }
    }

    function initPage1PillMenus() {
      var cMenu = document.getElementById("crewPillMenu");
      if (cMenu) {
        cMenu.innerHTML = "";
        var allBtn = document.createElement("button");
        allBtn.type = "button";
        allBtn.className = "pill-item";
        allBtn.setAttribute("data-val", "");
        allBtn.innerHTML =
          '<span class="pill-check"></span>' +
          '<span class="pill-item-text">' +
            '<span class="pill-item-title">Tất cả 9 thuyền viên</span>' +
            '<span class="pill-item-sub">Hiển thị toàn bộ đội tàu</span>' +
          '</span>';
        allBtn.onclick = function () {
          document.getElementById("focusCrewSelect").value = "";
          syncMonthYearCrewPills();
          closeAllPillDropdowns();
          runSchedule(true);
        };
        cMenu.appendChild(allBtn);

        CREW_ORDER.forEach(function (name) {
          var btn = document.createElement("button");
          btn.type = "button";
          btn.className = "pill-item";
          btn.setAttribute("data-val", name);
          btn.innerHTML =
            '<span class="pill-check"></span>' +
            '<span class="pill-item-text">' +
              '<span class="pill-item-title">' + name + '</span>' +
              '<span class="pill-item-sub">' + (CREW_ROLES[name] || "Thuyền viên") + '</span>' +
            '</span>';
          btn.onclick = function () {
            document.getElementById("focusCrewSelect").value = name;
            syncMonthYearCrewPills();
            closeAllPillDropdowns();
            runSchedule(true);
          };
          cMenu.appendChild(btn);
        });
      }
      syncMonthYearCrewPills();
    }

    function renderXlMonthYearGrid() {
      var yearLbl = document.getElementById("xlMenuYearLabel");
      var prevBtn = document.getElementById("xlYearPrev");
      var nextBtn = document.getElementById("xlYearNext");
      var grid = document.getElementById("xlMenuMonthGrid");
      if (!grid) return;

      if (yearLbl) yearLbl.textContent = String(xlMenuViewYear);
      if (prevBtn) prevBtn.disabled = xlMenuViewYear <= XL_MIN_YEAR;
      if (nextBtn) nextBtn.disabled = xlMenuViewYear >= XL_MAX_YEAR;

      var selM = parseInt(document.getElementById("monthSelect").value, 10) || 12;
      var selY = parseInt(document.getElementById("yearInput").value, 10) || 2026;
      grid.innerHTML = "";
      for (var m = 1; m <= 12; m++) {
        (function(monthNum) {
          var btn = document.createElement("button");
          btn.type = "button";
          btn.className = "xl-btn xl-my-month-opt" + ((monthNum === selM && xlMenuViewYear === selY) ? " is-selected" : "");
          btn.textContent = "Tháng " + monthNum;
          btn.addEventListener("click", function(e) {
            e.stopPropagation();
            document.getElementById("monthSelect").value = String(monthNum);
            document.getElementById("yearInput").value = String(xlMenuViewYear);
            lastPushSucceeded = false;
            syncMonthYearCrewPills();
            closeXlMonthYearMenu();
            saveDraftToLocal();
            renderScGrid();
            runSchedule();
          });
          grid.appendChild(btn);
        })(m);
      }
    }

    function closeXlMonthYearMenu() {
      var wrap = document.getElementById("xlMonthYearWrap");
      var trig = document.getElementById("xlMonthYearTrigger");
      if (wrap) wrap.classList.remove("open");
      if (trig) trig.setAttribute("aria-expanded", "false");
    }

    function closeXlHelpPopover() {
      if (typeof closeAllPilotHelpPopovers === "function") {
        closeAllPilotHelpPopovers();
        return;
      }
      var pop = document.getElementById("xlHelpPopover");
      var btn = document.getElementById("btnScHelp");
      if (pop) pop.classList.remove("open");
      if (btn) btn.setAttribute("aria-expanded", "false");
    }

    function initXepLichControls() {
      var btnA = document.getElementById("btnSnapA");
      var btnB = document.getElementById("btnSnapB");
      if (btnA) btnA.addEventListener("click", function() { switchDraftSnapshot("A"); });
      if (btnB) btnB.addEventListener("click", function() { switchDraftSnapshot("B"); });

      var trig = document.getElementById("xlMonthYearTrigger");
      var wrap = document.getElementById("xlMonthYearWrap");
      if (trig && wrap) {
        trig.addEventListener("click", function(e) {
          e.stopPropagation();
          closeXlHelpPopover();
          if (typeof closeAllPillDropdowns === "function") closeAllPillDropdowns();
          var curY = parseInt(document.getElementById("yearInput").value, 10);
          if (!isNaN(curY) && curY >= XL_MIN_YEAR && curY <= XL_MAX_YEAR) {
            xlMenuViewYear = curY;
          }
          renderXlMonthYearGrid();
          var willOpen = !wrap.classList.contains("open");
          wrap.classList.toggle("open", willOpen);
          trig.setAttribute("aria-expanded", willOpen ? "true" : "false");
        });
      }

      var prevBtn = document.getElementById("xlYearPrev");
      var nextBtn = document.getElementById("xlYearNext");
      if (prevBtn) {
        prevBtn.addEventListener("click", function(e) {
          e.stopPropagation();
          if (xlMenuViewYear > XL_MIN_YEAR) {
            xlMenuViewYear--;
            renderXlMonthYearGrid();
          }
        });
      }
      if (nextBtn) {
        nextBtn.addEventListener("click", function(e) {
          e.stopPropagation();
          if (xlMenuViewYear < XL_MAX_YEAR) {
            xlMenuViewYear++;
            renderXlMonthYearGrid();
          }
        });
      }

      var btnToggleGrid = document.getElementById("btnToggleScGrid");
      var skelPanel = document.getElementById("xlSkeletonPanel");
      var skelBody = document.getElementById("xlSkeletonBody");
      if (btnToggleGrid && skelBody) {
        btnToggleGrid.addEventListener("click", function() {
          scGridCollapsed = !scGridCollapsed;
          skelBody.classList.toggle("collapsed", scGridCollapsed);
          if (skelPanel) skelPanel.classList.toggle("is-collapsed", scGridCollapsed);
          btnToggleGrid.setAttribute("aria-expanded", scGridCollapsed ? "false" : "true");
          btnToggleGrid.textContent = scGridCollapsed ? "▼ Mở rộng bảng" : "▲ Thu gọn bảng";
        });
      }

      var btnScrollReport = document.getElementById("btnScrollToReport");
      if (btnScrollReport) {
        btnScrollReport.addEventListener("click", function() {
          var rb = document.getElementById("reportBox");
          if (!rb) return;
          var reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
          rb.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" });
        });
      }

      document.addEventListener("click", function(e) {
        if (!e.target.closest || !e.target.closest("#xlMonthYearWrap")) closeXlMonthYearMenu();
      });

      renderXlMonthYearGrid();
    }

    function initXepLichIfNeeded() {
      if (xlInitialized) return;
      if (typeof canAccessPilotFeature === "function" && !canAccessPilotFeature("xep-lich")) return;
      xlInitialized = true;
      initPage1PillMenus();
      initXepLichControls();
      initBrushToolbar();
      initQuickShiftPopover();
      initBlankScData();
      loadDraftFromLocal();
      renderScGrid();
      runSchedule(false);
    }

    document.getElementById("btnFetchQuick").addEventListener("click", fetchQuickFromSheets);
    document.getElementById("btnRun").addEventListener("click", function() {
      initXepLichIfNeeded();
      runSchedule(false);
    });
    document.getElementById("btnResetManual").addEventListener("click", function() {
      initXepLichIfNeeded();
      resetManualEdits();
    });
    document.getElementById("btnPushSheets").addEventListener("click", function() {
      initXepLichIfNeeded();
      if (!latestOutputRows || latestOutputRows.length === 0) {
        showStatus("⚠️ Chưa có dữ liệu lịch trực để đẩy lên Google Sheets!", true);
        return;
      }
      var m = parseInt(document.getElementById("monthSelect").value, 10) || 12;
      var y = parseInt(document.getElementById("yearInput").value, 10) || 2026;
      var numDays = lastComputedNumDays || new Date(y, m, 0).getDate();
      var okDays = Math.max(0, numDays - lastComputedBadDays);
      var allOk = lastComputedBadDays === 0 && !lastComputedHasCritical;
      var crewCount = CREW_ORDER.length;

      openConfirmModal({
        title: "Xác nhận đẩy kết quả vào Sheet SC",
        descHtml: "Thao tác này sẽ ghi đè 9 dòng lịch trực chính thức của kỳ đang chọn lên vùng <code>SC!A53:AF62</code> (tiêu đề ô <code>F51</code>).",
        summaryRows: [
          { label: "Kỳ áp dụng", value: "Tháng " + m + "/" + y + " (" + numDays + " ngày)" },
          { label: "Quân số", value: crewCount + " thuyền viên" },
          { label: "Định biên", value: (allOk ? "Đạt chuẩn " : "Cần rà soát ") + okDays + "/" + numDays + " ngày", tone: allOk ? "ok" : "warn" }
        ],
        cancelLabel: "Hủy",
        confirmLabel: "Xác nhận đẩy",
        danger: false,
        onConfirm: pushResultToGoogleSheets
      });
    });
    document.getElementById("btnCopy9Rows").addEventListener("click", function() {
      initXepLichIfNeeded();
      copyTsv9Rows();
    });
    document.getElementById("btnExportExcel").addEventListener("click", function() {
      initXepLichIfNeeded();
      exportResultToExcel();
    });
    document.getElementById("btnSample").addEventListener("click", function() {
      initXepLichIfNeeded();
      openConfirmModal({
        title: "Xóa trắng Bảng Sườn Cứng?",
        descHtml: "Toàn bộ các ô đang khóa trên bảng Sườn Cứng sẽ được xóa về trống. Bạn vẫn có thể bấm <strong>↶ Hoàn tác</strong> (Ctrl/Cmd+Z) hoặc <strong>⚡ Lấy sườn cứng nhanh</strong>.",
        cancelLabel: "Hủy",
        confirmLabel: "Xóa trắng",
        danger: true,
        onConfirm: function() {
          pushUndoSnapshot();
          initBlankScData();
          saveDraftToLocal();
          renderScGrid();
          runSchedule();
          showStatus("🧹 Đã xóa trắng bảng sườn cứng (bấm Hoàn tác nếu cần khôi phục).", false);
        }
      });
    });

    /* === SLIDING NAV INDICATOR & CONFIRM MODAL === */

    function updateNavSlidingIndicator() {
      var tabs = document.getElementById("mainMenuTabs");
      var ind = document.getElementById("navSlidingIndicator");
      if (!tabs || !ind) return;
      var activeBtn = tabs.querySelector(".menu-tab-btn.active");
      if (!activeBtn || activeBtn.offsetWidth === 0) return;
      tabs.classList.add("has-indicator");
      ind.style.width = activeBtn.offsetWidth + "px";
      ind.style.height = activeBtn.offsetHeight + "px";
      ind.style.transform = "translate(" + activeBtn.offsetLeft + "px, " + activeBtn.offsetTop + "px)";
      ind.style.opacity = "1";
    }
    window.addEventListener("resize", updateNavSlidingIndicator);
    window.addEventListener("load", function() { setTimeout(updateNavSlidingIndicator, 60); });
    setTimeout(updateNavSlidingIndicator, 60);

    var confirmModalAction = null;
    function openConfirmModal(opts) {
      var modal = document.getElementById("confirmModal");
      var titleEl = document.getElementById("confirmModalTitle");
      var descEl = document.getElementById("confirmModalDesc");
      var summaryEl = document.getElementById("confirmModalSummary");
      var cancelBtn = document.getElementById("confirmModalCancel");
      var okBtn = document.getElementById("confirmModalOk");
      if (!modal || !okBtn) {
        if (opts && typeof opts.onConfirm === "function") opts.onConfirm();
        return;
      }

      confirmModalAction = opts && typeof opts.onConfirm === "function" ? opts.onConfirm : null;
      if (titleEl) titleEl.textContent = (opts && opts.title) || "Xác nhận thao tác";
      if (descEl) {
        if (opts && opts.descHtml) {
          descEl.innerHTML = opts.descHtml;
        } else {
          descEl.textContent = (opts && opts.desc) || "";
        }
      }

      if (summaryEl) {
        var rows = opts && Array.isArray(opts.summaryRows) ? opts.summaryRows : [];
        if (rows.length > 0) {
          summaryEl.innerHTML = rows.map(function(row) {
            var valCls = "modal-summary-val";
            if (row.tone === "ok") valCls += " is-ok";
            else if (row.tone === "warn") valCls += " is-warn";
            return '<div class="modal-summary-row">' +
              '<span class="modal-summary-label">' + escapeHtml(row.label) + '</span>' +
              '<span class="' + valCls + '">' + escapeHtml(row.value) + '</span>' +
              '</div>';
          }).join("");
          summaryEl.hidden = false;
        } else {
          summaryEl.innerHTML = "";
          summaryEl.hidden = true;
        }
      }

      var isDanger = Boolean(opts && opts.danger);
      if (cancelBtn) cancelBtn.textContent = (opts && opts.cancelLabel) || "Hủy";
      okBtn.textContent = (opts && opts.confirmLabel) || "Xác nhận";
      okBtn.classList.toggle("is-danger", isDanger);

      modal.classList.add("show");
      setTimeout(function() {
        var target = isDanger && cancelBtn ? cancelBtn : okBtn;
        target.focus();
      }, 30);
    }
    function closeConfirmModal() {
      var modal = document.getElementById("confirmModal");
      if (modal) modal.classList.remove("show");
      confirmModalAction = null;
    }
    (function initConfirmModal() {
      var modal = document.getElementById("confirmModal");
      var okBtn = document.getElementById("confirmModalOk");
      if (!modal || !okBtn) return;

      okBtn.addEventListener("click", function() {
        var fn = confirmModalAction;
        closeConfirmModal();
        if (typeof fn === "function") fn();
      });
      modal.addEventListener("click", function(e) {
        if (e.target === modal) closeConfirmModal();
      });
    })();

    if (typeof initPilotAuth === "function") {
      initPilotAuth({
        appSelector: ".app-shell",
        loginErrorId: "loginErrorMsg",
        formId: "pilotLoginForm",
        onUnlock: function () {
          if (typeof updateNavSlidingIndicator === "function") {
            requestAnimationFrame(updateNavSlidingIndicator);
          }
          var guestBlockedHash = Boolean(window.__pilotGuestBlockedInitHash);
          window.__pilotGuestBlockedInitHash = false;
          var isGuest = typeof isPilotGuest === "function" && isPilotGuest();
          if (typeof switchMainPage === "function") {
            var hash = window.location.hash;
            var savedPage = "";
            try {
              if (typeof ACTIVE_PAGE_KEY !== "undefined") {
                savedPage = sessionStorage.getItem(ACTIVE_PAGE_KEY) || "";
              }
            } catch (e) {}

            if (isGuest) {
              if (typeof switchLichTrucSubtab === "function") {
                switchLichTrucSubtab("view");
              }
              if (hash === "#gio-hd" || guestBlockedHash) {
                switchMainPage("pageLichTruc");
                try {
                  if (history.replaceState) {
                    history.replaceState(null, "", "#lich-truc");
                  }
                } catch (e) {}
                if (typeof showPilotAccessDenied === "function") {
                  showPilotAccessDenied("Giờ hoạt động cano");
                }
              } else if (hash === "#thoi-tiet") {
                switchMainPage("pageThoiTiet");
              } else if (hash === "#lich-truc") {
                switchMainPage("pageLichTruc");
              } else if (savedPage === "pageThoiTiet") {
                switchMainPage("pageThoiTiet");
              } else {
                switchMainPage("pageLichTruc");
              }
              return;
            }

            if (hash === "#thoi-tiet") {
              switchMainPage("pageThoiTiet");
            } else if (hash === "#gio-hd") {
              switchMainPage("pageGioHD");
            } else if (hash === "#lich-truc") {
              switchMainPage("pageLichTruc");
            } else if (savedPage === "pageThoiTiet") {
              switchMainPage("pageThoiTiet");
            } else if (savedPage === "pageGioHD") {
              switchMainPage("pageGioHD");
            } else {
              switchMainPage("pageLichTruc");
            }
            if (isXepLichViewActive()) {
              initXepLichIfNeeded();
            }
          }
        },
        onLogout: function () {
          try {
            if (typeof ACTIVE_PAGE_KEY !== "undefined") {
              sessionStorage.removeItem(ACTIVE_PAGE_KEY);
            }
          } catch (e) {}
          try {
            document.documentElement.removeAttribute("data-init-tab");
            if (window.location.hash === "#gio-hd" && history.replaceState) {
              history.replaceState(null, "", window.location.pathname + window.location.search);
            }
          } catch (e) {}
          if (typeof gioHdCache !== "undefined") {
            gioHdCache.rows = [];
            gioHdCache.selectedIdx = -1;
            gioHdCache.showAllRows = false;
          }
          if (typeof syncGioHdSceneState === "function") {
            syncGioHdSceneState();
          }
          if (typeof pauseLtVhfScene === "function") {
            pauseLtVhfScene(true);
          }
          if (typeof syncThoiTietAnimationState === "function") {
            syncThoiTietAnimationState();
          }
          if (typeof ltCache !== "undefined") {
            ltCache.months = [];
            ltCache.selectedMonthIdx = -1;
          }
        }
      });
    }

    window.addEventListener("hashchange", function () {
      if (
        window.location.hash === "#gio-hd" &&
        typeof isPilotGuest === "function" &&
        isPilotGuest()
      ) {
        if (typeof switchMainPage === "function") {
          switchMainPage("pageLichTruc");
        }
        if (typeof switchLichTrucSubtab === "function") {
          switchLichTrucSubtab("view");
        }
        try {
          if (history.replaceState) {
            history.replaceState(null, "", "#lich-truc");
          }
        } catch (e) {}
        if (typeof showPilotAccessDenied === "function") {
          showPilotAccessDenied("Giờ hoạt động cano");
        }
      }
    });

    function scrollToTopPilot() {
      var reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      window.scrollTo({
        top: 0,
        behavior: reduceMotion ? "auto" : "smooth"
      });
    }

    var scrollTopRafPending = false;
    var lastScrollTopShown = null;

    function updateScrollTopVisibility() {
      var btn = document.getElementById("btnScrollTop");
      if (!btn) return;
      var isAppVisible = document.documentElement.getAttribute("data-auth") === "ok";
      var shouldShow = Boolean(isAppVisible && window.scrollY > 220);
      if (shouldShow === lastScrollTopShown) return;
      lastScrollTopShown = shouldShow;
      btn.classList.toggle("show", shouldShow);
    }

    (function initScrollTopBtn() {
      var scheduleScrollTopUpdate = function () {
        if (scrollTopRafPending) return;
        scrollTopRafPending = true;
        requestAnimationFrame(function () {
          scrollTopRafPending = false;
          updateScrollTopVisibility();
        });
      };
      window.addEventListener("scroll", scheduleScrollTopUpdate, { passive: true });
      window.addEventListener("resize", scheduleScrollTopUpdate, { passive: true });
      updateScrollTopVisibility();
    })();
    (function bindLazyXepLichInit() {
      function isXepLichShown(el) {
        if (!el) return false;
        if (el.classList.contains("active")) return true;
        var inlineDisp = el.style && el.style.display;
        return Boolean(inlineDisp && inlineDisp !== "none");
      }

      var btnXepLich = document.getElementById("subtabBtnXepLich");
      if (btnXepLich) {
        btnXepLich.addEventListener("click", function () {
          if (typeof canAccessPilotFeature === "function" && !canAccessPilotFeature("xep-lich")) return;
          var editEl = document.getElementById("ltViewXepLich");
          if (isXepLichShown(editEl)) {
            initXepLichIfNeeded();
          }
        });
      }

      var editViewEl = document.getElementById("ltViewXepLich");
      if (!editViewEl) return;

      if (isXepLichShown(editViewEl)) {
        initXepLichIfNeeded();
      } else if (typeof MutationObserver !== "undefined") {
        var xlObserver = new MutationObserver(function () {
          if (xlInitialized) {
            xlObserver.disconnect();
            return;
          }
          if (
            isXepLichShown(editViewEl) &&
            (typeof canAccessPilotFeature !== "function" || canAccessPilotFeature("xep-lich"))
          ) {
            initXepLichIfNeeded();
            if (xlInitialized) xlObserver.disconnect();
          }
        });
        xlObserver.observe(editViewEl, { attributes: true, attributeFilter: ["class", "style"] });
      }
    })();
