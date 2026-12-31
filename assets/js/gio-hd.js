var GIOHD_LIMIT_STORAGE_KEY = "pilotboat_giohd_limit_hours_v1";

function loadGioHdLimitFromStorage() {
  try {
    var saved = parseInt(localStorage.getItem(GIOHD_LIMIT_STORAGE_KEY), 10);
    if (!isNaN(saved) && saved >= 20 && saved <= 500) return saved;
  } catch (e) {}
  return 140;
}

var gioHdCache = {
  rows: [],
  selectedIdx: -1,
  activeTemplate: "ketoan",
  updatedAt: "",
  showAllRows: false,
  limitHours: loadGioHdLimitFromStorage(),
  drawerOpen: false
};
var gioHdIsLoading = false;
var gioHdManualRefresh = false;
var gioHdResizeTimer = null;
var gioHdAutoResetTimer = null;

function clearGioHdAutoReset() {
  if (gioHdAutoResetTimer) {
    clearTimeout(gioHdAutoResetTimer);
    gioHdAutoResetTimer = null;
  }
}

function scheduleGioHdAutoReset() {
  clearGioHdAutoReset();
  var defaultIdx = findGioHdYesterdayIdx();
  if (defaultIdx < 0 || gioHdCache.selectedIdx === defaultIdx) return;
  gioHdAutoResetTimer = setTimeout(function () {
    gioHdAutoResetTimer = null;
    var dIdx = findGioHdYesterdayIdx();
    if (dIdx >= 0 && gioHdCache.selectedIdx !== dIdx) {
      gioHdCache.selectedIdx = dIdx;
      applySelectedGioHdDate();
    }
  }, 15000);
}

function syncGioHdAutoResetForSelection() {
  var defaultIdx = findGioHdYesterdayIdx();
  if (defaultIdx < 0 || gioHdCache.selectedIdx === defaultIdx) {
    clearGioHdAutoReset();
  } else {
    scheduleGioHdAutoReset();
  }
}

var GIOHD_VESSEL_GROUPS = [
  {
    id: "P05",
    name: "PILOT 05",
    station: "Cam Ranh",
    tag: "CR · TC",
    colorVar: "var(--p05)",
    textVar: "var(--p05-text)",
    items: [
      { key: "P05", code: "P05-CR", label: "Máy chính · Cam Ranh", barSub: "PILOT 05 · Cam Ranh" },
      { key: "P05-TC", code: "P05-TC", label: "Máy chính Tân Cảng", barSub: "PILOT 05 · Tân Cảng" }
    ]
  },
  {
    id: "P07",
    name: "PILOT 07",
    station: "Vân Phong",
    tag: "ME",
    colorVar: "var(--p07)",
    textVar: "var(--p07-text)",
    items: [
      { key: "P07", code: "P07-ME", label: "Máy chính (ME)", barSub: "PILOT 07 · Vân Phong" }
    ]
  },
  {
    id: "P08",
    name: "PILOT 08",
    station: "Nha Trang",
    tag: "ME · GE",
    colorVar: "var(--p08)",
    textVar: "var(--p08-text)",
    items: [
      { key: "P08", code: "P08-ME", label: "Máy chính (ME)", barSub: "PILOT 08 · Nha Trang" },
      { key: "P08-MĐ", code: "P08-GE", label: "Máy đèn (GE)", barSub: "PILOT 08 · Nha Trang" }
    ]
  }
];

function setGioHdMetaState(mode) {
  var dot = document.getElementById("gioHdMetaDot");
  if (!dot) return;
  dot.classList.remove("is-loading", "is-error");
  if (mode === "loading") dot.classList.add("is-loading");
  else if (mode === "error") dot.classList.add("is-error");
}

function syncGioHdDrawerState() {
  var box = document.getElementById("reportAccordion");
  var btn = document.getElementById("reportToggleBtn");
  if (box) {
    box.classList.toggle("open", gioHdCache.drawerOpen);
    box.setAttribute("aria-hidden", String(!gioHdCache.drawerOpen));
  }
  if (btn) {
    btn.classList.toggle("is-open", gioHdCache.drawerOpen);
    btn.setAttribute("aria-expanded", String(gioHdCache.drawerOpen));
  }
}

function toggleGioHdReportDrawer() {
  gioHdCache.drawerOpen = !gioHdCache.drawerOpen;
  syncGioHdDrawerState();
}

function syncGioHdLimitUI() {
  var labelEl = document.getElementById("gioHdLimitLabel");
  if (labelEl) {
    labelEl.textContent = "Ngưỡng: " + gioHdCache.limitHours + "h";
  }
  var input = document.getElementById("gioHdLimitInput");
  if (input && document.activeElement !== input) {
    input.value = String(gioHdCache.limitHours);
  }
  var menu = document.getElementById("gioHdLimitMenu");
  if (menu) {
    menu.querySelectorAll(".gh-dd-item").forEach(function (btn) {
      var val = parseInt(btn.getAttribute("data-limit"), 10);
      var isSel = val === gioHdCache.limitHours;
      btn.classList.toggle("is-selected", isSel);
      btn.setAttribute("aria-checked", isSel ? "true" : "false");
      var chk = btn.querySelector(".gh-dd-check");
      if (chk) chk.textContent = isSel ? "✓" : "";
    });
  }
}

function selectGioHdLimitPreset(val) {
  setGioHdLimit(val);
  closeAllGioHdDropdowns();
}

function setGioHdLimit(val) {
  var parsed = parseInt(val, 10);
  var next = isNaN(parsed) ? 140 : Math.max(20, Math.min(500, parsed));
  gioHdCache.limitHours = next;
  try { localStorage.setItem(GIOHD_LIMIT_STORAGE_KEY, String(next)); } catch (e) {}
  var input = document.getElementById("gioHdLimitInput");
  if (input) input.value = String(next);
  syncGioHdLimitUI();
  if (gioHdCache.rows.length > 0) {
    renderGioHdCards();
    renderGioHdHorizon();
  }
  syncGioHdXrayState();
}

function stepGioHdLimit(delta) {
  setGioHdLimit(gioHdCache.limitHours + delta);
}

function highlightGioHdCode(code, active) {
  var page = document.getElementById("pageGioHD");
  if (!page) return;
  page.querySelectorAll('[data-code="' + code + '"]').forEach(function (el) {
    el.classList.toggle("is-hover", Boolean(active));
  });
}

function fmtGioHdHHMM(totalMin) {
  var sign = totalMin < 0 ? "-" : "";
  var abs = Math.abs(Math.round(totalMin));
  var h = Math.floor(abs / 60);
  var m = abs % 60;
  return sign + (h < 10 ? "0" + h : h) + ":" + (m < 10 ? "0" : "") + m;
}

function fmtGioHdNoLeadH(hhmm) {
  var p = String(hhmm || "0:00").split(":");
  var h = parseInt(p[0], 10) || 0;
  var m = String(p[1] !== undefined ? p[1] : "00").padStart(2, "0");
  return h + ":" + m;
}

function getGioHdItemStats(dayStr, sumStr) {
  var sumMin = parseDurationToMinutes(sumStr);
  var dayMin = parseDurationToMinutes(dayStr);
  var limitMin = gioHdCache.limitHours * 60;
  var pct = limitMin > 0 ? Math.round((sumMin / limitMin) * 100) : 0;
  return {
    sumMin: sumMin,
    dayMin: dayMin,
    prevMin: Math.max(0, sumMin - dayMin),
    pct: pct,
    diffMin: sumMin - limitMin,
    isOver: sumMin > limitMin,
    isRun: dayMin > 0
  };
}

function gioHdBoatMiniIcon() {
  return '<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.95" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    '<path d="M2 17l2.5 3h15l2.5-3-10-4-10 4z"></path>' +
    '<path d="M6 15V9h12v6"></path>' +
    '<path d="M10 9V5h4v4"></path>' +
  '</svg>';
}

function positionGioHdDropdownMenu(menu) {
  if (!menu) return;
  menu.style.left = "";
  menu.style.right = "";
  var vw = window.innerWidth || document.documentElement.clientWidth || 0;
  if (!vw) return;
  var rect = menu.getBoundingClientRect();
  var margin = 12;
  if (rect.right > vw - margin) {
    menu.style.left = "auto";
    menu.style.right = "0";
    rect = menu.getBoundingClientRect();
    if (rect.left < margin) {
      menu.style.right = Math.round(rect.left - margin) + "px";
    }
  } else if (rect.left < margin) {
    menu.style.left = "0";
    menu.style.right = "auto";
  }
}

function toggleGioHdDropdown(dropdownId, ev) {
  if (ev && ev.stopPropagation) ev.stopPropagation();
  var target = document.getElementById(dropdownId);
  if (!target) return;
  var willOpen = !target.classList.contains("open");
  closeAllGioHdDropdowns();
  if (typeof closeAllPillDropdowns === "function") closeAllPillDropdowns();
  if (typeof closeAllPilotHelpPopovers === "function") closeAllPilotHelpPopovers();
  if (willOpen) {
    target.classList.add("open");
    var trig = target.querySelector(".gh-dd-trigger");
    if (trig) trig.setAttribute("aria-expanded", "true");
    var menu = target.querySelector(".gh-dd-menu");
    if (menu) positionGioHdDropdownMenu(menu);
  }
}

function closeAllGioHdDropdowns() {
  document.querySelectorAll("#pageGioHD .gh-dd.open").forEach(function (dd) {
    dd.classList.remove("open");
    var trig = dd.querySelector(".gh-dd-trigger");
    if (trig) trig.setAttribute("aria-expanded", "false");
    var menu = dd.querySelector(".gh-dd-menu");
    if (menu) {
      menu.style.left = "";
      menu.style.right = "";
    }
  });
}

function selectGioHdSource(val) {
  gioHdManualRefresh = false;
  syncSourcePillUI(val);
  closeAllGioHdDropdowns();
  loadGioHdFromSheet();
}

function syncGioHdSourceJsonMeta() {
  var metaEl = document.getElementById("gioHdSourceJsonMeta");
  if (!metaEl) return;
  metaEl.textContent = gioHdCache.updatedAt
    ? ("Cập nhật: " + gioHdCache.updatedAt)
    : "Đồng bộ từ OneDrive / GitHub";
}

function syncSourcePillUI(val) {
  var sel = document.getElementById("gioHdSourceSelect");
  var normalized = (val === "sheet") ? "sheet" : "json";
  if (sel) sel.value = normalized;
  var labelEl = document.getElementById("gioHdSourceLabel");
  if (labelEl && !gioHdOneDriveSyncing) {
    labelEl.textContent = normalized === "sheet"
      ? "Nguồn: Google Sheets"
      : "Nguồn: data.json";
  }
  var dotEl = document.getElementById("gioHdSourceDot");
  if (dotEl && !gioHdOneDriveSyncing) {
    dotEl.classList.remove("is-syncing");
    dotEl.classList.toggle("is-sheet", normalized === "sheet");
  }
  syncGioHdSourceJsonMeta();
  var menu = document.getElementById("gioHdSourceMenu");
  if (menu) {
    menu.querySelectorAll(".gh-dd-item[data-val]").forEach(function (btn) {
      var isSel = btn.getAttribute("data-val") === normalized;
      btn.classList.toggle("is-selected", isSel);
      btn.setAttribute("aria-selected", isSel ? "true" : "false");
      var chk = btn.querySelector(".gh-dd-check");
      if (chk) chk.textContent = isSel ? "✓" : "";
    });
  }
}

function pad2GioHd(n) {
  return (n < 10 ? "0" : "") + n;
}

function parseGioHdRowDate(dateStr) {
  var s = String(dateStr || "").trim();
  var m = s.match(/^0*(\d{1,2})\/0*(\d{1,2})(?:\/(\d{2,4}))?/);
  if (!m) return null;
  var day = parseInt(m[1], 10);
  var month = parseInt(m[2], 10);
  var now = new Date();
  var year = now.getFullYear();
  if (m[3]) {
    year = parseInt(m[3], 10);
    if (year < 100) year += 2000;
  } else {
    var curMonth = now.getMonth() + 1;
    if (curMonth === 1 && month === 12) year -= 1;
    else if (curMonth === 12 && month === 1) year += 1;
  }
  var dt = new Date(year, month - 1, day);
  if (isNaN(dt.getTime())) return null;
  return dt;
}

function getGioHdRefDates() {
  var now = new Date();
  var today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  var yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
  return {
    todayNorm: today.getDate() + "/" + (today.getMonth() + 1),
    yestNorm: yesterday.getDate() + "/" + (yesterday.getMonth() + 1)
  };
}

function findGioHdYesterdayIdx() {
  var rows = gioHdCache.rows || [];
  if (!rows.length) return -1;
  var refs = getGioHdRefDates();
  for (var i = 0; i < rows.length; i++) {
    if (normalizeShortDate(rows[i].date) === refs.yestNorm) {
      return i;
    }
  }
  return rows.length - 1;
}

function extractYearFromUpdatedAt(str) {
  var s = String(str || "").trim();
  if (!s) return 0;
  var mIso = s.match(/(\d{4})[-/]\d{1,2}[-/]\d{1,2}/);
  if (mIso) return parseInt(mIso[1], 10);
  var mDmy = s.match(/\d{1,2}[-/]\d{1,2}[-/](\d{4})/);
  if (mDmy) return parseInt(mDmy[1], 10);
  return 0;
}

function extractMonthYearFromUpdatedAt(str) {
  var s = String(str || "").trim();
  if (!s) return null;
  var mIso = s.match(/(\d{4})[-/](\d{1,2})[-/]\d{1,2}/);
  if (mIso) {
    var mo1 = parseInt(mIso[2], 10);
    var yr1 = parseInt(mIso[1], 10);
    if (mo1 >= 1 && mo1 <= 12 && yr1 >= 2000) return { month: mo1, year: yr1 };
  }
  var mDmy = s.match(/\d{1,2}[-/](\d{1,2})[-/](\d{4})/);
  if (mDmy) {
    var mo2 = parseInt(mDmy[1], 10);
    var yr2 = parseInt(mDmy[2], 10);
    if (mo2 >= 1 && mo2 <= 12 && yr2 >= 2000) return { month: mo2, year: yr2 };
  }
  return null;
}

function extractTimeHMFromUpdatedAt(str) {
  var s = String(str || "").trim();
  if (!s) return "";
  var m = s.match(/\b(\d{1,2}:\d{2})(?::\d{2})?\b/);
  return m ? m[1] : "";
}

function syncGioHdMonthPill() {
  var labelEl = document.getElementById("gioHdMonthPillLabel");
  var menuTitleEl = document.getElementById("gioHdMonthMenuTitle");
  var menuMetaEl = document.getElementById("gioHdMonthMenuMeta");
  var rows = gioHdCache.rows || [];
  var row = rows[gioHdCache.selectedIdx] || (rows.length ? rows[rows.length - 1] : null);
  var month = 0;
  var year = 0;

  if (row && row.date) {
    var raw = String(row.date).trim();
    var mRow = raw.match(/^0*(\d{1,2})\/0*(\d{1,2})(?:\/(\d{2,4}))?/);
    if (mRow) {
      month = parseInt(mRow[2], 10);
      if (mRow[3]) {
        year = parseInt(mRow[3], 10);
        if (year < 100) year += 2000;
      } else {
        year = extractYearFromUpdatedAt(gioHdCache.updatedAt);
        if (!year) {
          var dtFallback = parseGioHdRowDate(raw);
          year = dtFallback ? dtFallback.getFullYear() : new Date().getFullYear();
        }
      }
    }
  }

  if (!month || !year) {
    var upd = extractMonthYearFromUpdatedAt(gioHdCache.updatedAt);
    if (upd) {
      month = upd.month;
      year = upd.year;
    }
  }

  if (!month || !year) {
    var now = new Date();
    month = now.getMonth() + 1;
    year = now.getFullYear();
  }

  var monthText = "Tháng " + pad2GioHd(month) + "/" + year;
  if (labelEl) labelEl.textContent = monthText;
  if (menuTitleEl) menuTitleEl.textContent = monthText;
  if (menuMetaEl) {
    menuMetaEl.textContent = rows.length > 0
      ? ("Bảng hiện hành · " + rows.length + " ngày đã phát sinh")
      : "Bảng hiện hành · Chưa có dữ liệu";
  }
}

function syncGioHdDateBadge() {
  var badge = document.getElementById("gioHdDateBadge");
  var badgeText = document.getElementById("gioHdDateBadgeText");
  syncGioHdMonthPill();
  if (!badge) return;
  var row = gioHdCache.rows[gioHdCache.selectedIdx];
  if (!row) {
    badge.classList.remove("archive");
    if (badgeText) badgeText.textContent = "Đang tải...";
    return;
  }
  var refs = getGioHdRefDates();
  var rNorm = normalizeShortDate(row.date);
  var dt = parseGioHdRowDate(row.date);
  var padded = dt ? (pad2GioHd(dt.getDate()) + "/" + pad2GioHd(dt.getMonth() + 1)) : row.date;
  var label;
  var isArchive = false;
  if (rNorm === refs.yestNorm) {
    label = "Chốt hôm qua";
  } else if (rNorm === refs.todayNorm) {
    label = "Chốt hôm nay";
  } else {
    label = "Ngày " + padded;
    isArchive = true;
  }
  badge.classList.toggle("archive", isArchive);
  if (badgeText) badgeText.textContent = label;
  else badge.textContent = label;
}

function renderGioHdDayPills() {
  var wrap = document.getElementById("gioHdDayPills");
  var rows = gioHdCache.rows || [];
  var selRow = rows[gioHdCache.selectedIdx];
  var refs = getGioHdRefDates();

  if (!wrap) return;
  if (!selRow) {
    wrap.innerHTML = "";
    return;
  }

  var selDt = parseGioHdRowDate(selRow.date);
  if (!selDt) {
    wrap.innerHTML = "";
    return;
  }

  var rowIdxByNorm = {};
  rows.forEach(function (r, idx) {
    rowIdxByNorm[normalizeShortDate(r.date)] = idx;
  });

  var dow = selDt.getDay();
  var mondayOffset = dow === 0 ? -6 : (1 - dow);
  var wdNames = ["T2", "T3", "T4", "T5", "T6", "T7", "CN"];
  var wdFull = ["Thứ 2", "Thứ 3", "Thứ 4", "Thứ 5", "Thứ 6", "Thứ 7", "Chủ nhật"];
  var html = "";

  for (var i = 0; i < 7; i++) {
    var dt = new Date(selDt.getFullYear(), selDt.getMonth(), selDt.getDate() + mondayOffset + i);
    var dy = dt.getDate();
    var dm = dt.getMonth() + 1;
    var norm = dy + "/" + dm;
    var shortDate = pad2GioHd(dy) + "/" + pad2GioHd(dm);
    var fullDate = shortDate + "/" + dt.getFullYear();
    var matchedIdx = Object.prototype.hasOwnProperty.call(rowIdxByNorm, norm) ? rowIdxByNorm[norm] : -1;
    var hasData = matchedIdx >= 0;
    var isSelected = hasData && matchedIdx === gioHdCache.selectedIdx;
    var isYesterday = norm === refs.yestNorm;
    var isToday = norm === refs.todayNorm;
    var isWeekend = i >= 5;

    var cls = ["day-pill"];
    if (isSelected) cls.push("active");
    if (isWeekend) cls.push("is-weekend");
    if (isYesterday) cls.push("is-key-pill");

    var wdLabel = wdNames[i] + (isYesterday ? " · QUA" : (isToday ? " · NAY" : ""));
    var titleText = wdFull[i] + ", " + fullDate + (hasData ? "" : " (Chưa có dữ liệu)");
    var attr = hasData
      ? ' onclick="selectGioHdRow(' + matchedIdx + ')" aria-selected="' + (isSelected ? "true" : "false") + '"'
      : ' disabled aria-selected="false"';

    html += '<button type="button" role="tab" class="' + cls.join(" ") + '"' + attr +
      ' title="' + escapeHtml(titleText) + '">' +
      '<small>' + escapeHtml(wdLabel) + '</small>' +
      '<b>' + escapeHtml(shortDate) + '</b>' +
    '</button>';
  }

  wrap.innerHTML = html;
}

document.addEventListener("click", function (ev) {
  if (!ev.target || !ev.target.closest || !ev.target.closest("#pageGioHD .gh-dd")) {
    closeAllGioHdDropdowns();
  }
});
document.addEventListener("keydown", function (ev) {
  if (ev.key !== "Escape") return;
  var closed = false;
  if (document.querySelector("#pageGioHD .gh-dd.open")) {
    closeAllGioHdDropdowns();
    closed = true;
  }
  var helpPop = document.getElementById("gioHelpPopover");
  if (helpPop && helpPop.classList.contains("open")) {
    if (typeof closeAllPilotHelpPopovers === "function") {
      closeAllPilotHelpPopovers();
    } else {
      helpPop.classList.remove("open");
      var helpBtn = document.getElementById("btnGioHelp");
      if (helpBtn) helpBtn.setAttribute("aria-expanded", "false");
    }
    closed = true;
  }
  if (closed) {
    ev.preventDefault();
    ev.stopImmediatePropagation();
  }
});

 function parseDurationToMinutes(val) {
   if (!val) return 0;
   var s = String(val).trim();
   if (!s || s === "-" || s === "0:00" || s === "00:00") return 0;
   var parts = s.split(":");
   if (parts.length >= 2) {
     var h = parseInt(parts[0], 10) || 0;
     var m = parseInt(parts[1], 10) || 0;
     return h * 60 + m;
   }
   return 0;
 }
    

 function getHdColorClass(mins) {
   if (!mins || mins <= 0) return "";
   if (mins > 480) return "hd-over8";
   if (mins >= 240) return "hd-4to8";
   return "hd-under4";
 }

 function normalizeShortDate(str) {
   var m = String(str || "").trim().match(/^0*(\d{1,2})\/0*(\d{1,2})/);
   return m ? (parseInt(m[1], 10) + "/" + parseInt(m[2], 10)) : String(str || "").trim();
 }

 function fetchGioHdWithTimeout(url, options, timeoutMs) {
   var opts = Object.assign({}, options || {});
   var controller = typeof AbortController !== "undefined" ? new AbortController() : null;
   var timer = null;
   if (controller) {
     opts.signal = controller.signal;
     timer = setTimeout(function () {
       controller.abort();
     }, timeoutMs || 10000);
   }
   return fetch(url, opts).finally(function () {
     if (timer) clearTimeout(timer);
   });
 }

 function renderGioHdEmptyNotice(message) {
   var msg = message || "Chưa có dữ liệu phát sinh trong tháng.";
   var tbody = document.getElementById("gioHdTableBody");
   if (tbody) {
     tbody.innerHTML = "<tr><td colspan='6' style='padding:14px; color:var(--muted);'>" + escapeHtml(msg) + "</td></tr>";
   }
   var toggleBtn = document.getElementById("btnToggleGioHdRows");
   if (toggleBtn) toggleBtn.style.display = "none";
   var grid = document.getElementById("cardsGrid");
   if (grid && gioHdCache.rows.length === 0) grid.innerHTML = "";
   var panel = document.getElementById("horizonPanel");
   if (panel && gioHdCache.rows.length === 0) panel.innerHTML = "";
   var pills = document.getElementById("gioHdDayPills");
   if (pills && gioHdCache.rows.length === 0) pills.innerHTML = "";
   var badge = document.getElementById("gioHdDateBadge");
   var badgeText = document.getElementById("gioHdDateBadgeText");
   if (badge && gioHdCache.rows.length === 0) {
     badge.classList.remove("archive");
     if (badgeText) badgeText.textContent = "Chưa có dữ liệu";
   }
   var dinhKiEl = document.getElementById("zaloPreviewDinhKi");
   var hangNgayEl = document.getElementById("zaloPreviewHangNgay");
   if (gioHdCache.rows.length === 0) {
     if (dinhKiEl) dinhKiEl.textContent = msg;
     if (hangNgayEl) hangNgayEl.textContent = msg;
   }
   syncGioHdXrayState();
 }

 function finalizeGioHdRows(parsedRows, sourceNote) {
  var statusEl = document.getElementById("gioHdStatusText");
  var safeRows = Array.isArray(parsedRows) ? parsedRows : [];
  var lastActiveIdx = -1;

  safeRows.forEach(function (r, idx) {
    var hasActivity = Object.keys(r.hd).some(function (k) {
      return parseDurationToMinutes(r.hd[k]) > 0;
    });
    if (hasActivity) lastActiveIdx = idx;
  });

  // Cắt gọn các ngày trống tương lai phía sau ngày có dữ liệu gần nhất
  var activeRows = lastActiveIdx >= 0 ? safeRows.slice(0, lastActiveIdx + 1) : safeRows.slice(0, 5);
  gioHdCache.rows = activeRows;

  clearGioHdAutoReset();
  gioHdCache.selectedIdx = findGioHdYesterdayIdx();
  gioHdCache.showAllRows = false;

  syncGioHdLimitUI();
  syncGioHdMonthPill();
  syncGioHdSourceJsonMeta();
  if (activeRows.length === 0) {
    renderGioHdEmptyNotice("Chưa có dữ liệu phát sinh trong tháng.");
    if (gioHdManualRefresh) {
      setButtonState(document.getElementById("btnRefreshGioHd"), "reset");
    }
    gioHdManualRefresh = false;
    setGioHdMetaState("ok");
    if (statusEl) {
      statusEl.textContent = sourceNote;
    }
    return;
  }

  applySelectedGioHdDate();
  if (gioHdManualRefresh) {
    setButtonState(document.getElementById("btnRefreshGioHd"), "done", "Đã cập nhật");
  }
  gioHdManualRefresh = false;
  setGioHdMetaState("ok");
  if (statusEl) {
    statusEl.textContent = sourceNote;
  }
}

    function parseGioHdJsonPayload(payload) {
  var rawList = Array.isArray(payload)
    ? payload
    : (payload && Array.isArray(payload.rows) ? payload.rows : []);
  if (!rawList.length) throw new Error("Tệp data.json chưa có dữ liệu.");

  var parsedRows = rawList.map(function (item) {
    var dateLabel = String(item.date || item.ngay || "").trim();
    if (!dateLabel) return null;
    var hdObj = item.hd || {};
    var checkObj = item.check || {};
    return {
      date: dateLabel,
      hd: {
        "P07": String(item.p07_me ?? hdObj["P07-ME"] ?? hdObj["P07"] ?? item["P07"] ?? "0:00").trim() || "0:00",
        "P08": String(item.p08_me ?? hdObj["P08-ME"] ?? hdObj["P08"] ?? item["P08"] ?? "0:00").trim() || "0:00",
        "P08-MĐ": String(item.p08_ge ?? hdObj["P08-GE"] ?? hdObj["P08-MĐ"] ?? item["P08-MĐ"] ?? "0:00").trim() || "0:00",
        "P05": String(item.p05_cr ?? hdObj["P05-CR"] ?? hdObj["P05"] ?? item["P05"] ?? "0:00").trim() || "0:00",
        "P05-TC": String(item.p05_tc ?? hdObj["P05-TC"] ?? item["P05-TC"] ?? "0:00").trim() || "0:00"
      },
      check: {
        "P07": String(item.sum_p07_me ?? checkObj["P07-ME"] ?? checkObj["P07"] ?? item.check_P07 ?? "0:00").trim() || "0:00",
        "P08": String(item.sum_p08_me ?? checkObj["P08-ME"] ?? checkObj["P08"] ?? item.check_P08 ?? "0:00").trim() || "0:00",
        "P08-MĐ": String(item.sum_p08_ge ?? checkObj["P08-GE"] ?? checkObj["P08-MĐ"] ?? item.check_P08_MD ?? "0:00").trim() || "0:00",
        "P05": String(item.sum_p05_cr ?? checkObj["P05-CR"] ?? checkObj["P05"] ?? item.check_P05 ?? "0:00").trim() || "0:00",
        "P05-TC": String(item.sum_p05_tc ?? checkObj["P05-TC"] ?? item.check_P05_TC ?? "0:00").trim() || "0:00"
      }
    };
  }).filter(Boolean);

  var updatedStr = payload && (payload.updated_at || payload.updatedAt)
    ? String(payload.updated_at || payload.updatedAt).trim()
    : "";
  return { parsedRows: parsedRows, updatedAt: updatedStr };
}

var syncCountdownTimer = null;
var gioHdOneDriveSyncing = false;

function triggerGitHubSyncAction() {
  if (typeof canAccessPilotFeature === "function" && !canAccessPilotFeature("gio-hd")) return;
  var btn = document.getElementById("btnTriggerSync");
  var btnLabel = document.getElementById("btnTriggerSyncLabel");
  var btnMeta = document.getElementById("btnTriggerSyncMeta");
  var sourceLabel = document.getElementById("gioHdSourceLabel");
  var sourceDot = document.getElementById("gioHdSourceDot");
  var statusEl = document.getElementById("gioHdStatusText");
  var repoApiBase = "https://api.github.com/repos/truongquocdailoc-code/lich-pilotboat";
  var runsApi = repoApiBase + "/actions/workflows/sync.yml/runs?per_page=1";
  var contentsApi = repoApiBase + "/contents/data.json";

  if (gioHdOneDriveSyncing || (btn && btn.disabled)) return;
  closeAllGioHdDropdowns();
  gioHdOneDriveSyncing = true;
  gioHdManualRefresh = false;
  if (btn) {
    btn.disabled = true;
    btn.style.opacity = "0.72";
    btn.style.cursor = "wait";
  }
  if (btnLabel) btnLabel.textContent = "Đang gửi...";
  if (btnMeta) btnMeta.textContent = "Đang gửi lệnh đồng bộ OneDrive...";
  if (sourceLabel) sourceLabel.textContent = "OneDrive...";
  if (sourceDot) {
    sourceDot.classList.remove("is-sheet");
    sourceDot.classList.add("is-syncing");
  }
  setGioHdMetaState("loading");
  if (statusEl) statusEl.textContent = "Đang gửi lệnh Gọi OneDrive...";

  var oldUpdatedAt = gioHdCache.updatedAt || "";
  var prevRunId = 0;
  var apiRateLimited = false;
  var syncFinished = false;

  function resetSyncBtn() {
    syncFinished = true;
    gioHdOneDriveSyncing = false;
    if (syncCountdownTimer) {
      clearInterval(syncCountdownTimer);
      syncCountdownTimer = null;
    }
    if (btn) {
      btn.disabled = false;
      btn.style.opacity = "";
      btn.style.cursor = "";
    }
    if (btnLabel) btnLabel.textContent = "Gọi OneDrive";
    if (btnMeta) btnMeta.textContent = "Kích hoạt sync.py cập nhật data.json";
    if (sourceDot) sourceDot.classList.remove("is-syncing");
    var sel = document.getElementById("gioHdSourceSelect");
    if (typeof syncSourcePillUI === "function") {
      syncSourcePillUI(sel ? sel.value : "json");
    }
  }

  function decodeGitHubFileJson(fileData) {
    if (!fileData || !fileData.content) {
      throw new Error("Phản hồi GitHub API không có nội dung data.json.");
    }
    var cleanB64 = String(fileData.content).replace(/\s+/g, "");
    var binStr = atob(cleanB64);
    var bytes = new Uint8Array(binStr.length);
    for (var i = 0; i < binStr.length; i++) {
      bytes[i] = binStr.charCodeAt(i);
    }
    var decoded = new TextDecoder("utf-8").decode(bytes);
    return JSON.parse(decoded);
  }

  function applyFreshPayload(payload, labelPrefix) {
    if (syncFinished) return;
    var parsed = parseGioHdJsonPayload(payload);
    gioHdCache.updatedAt = parsed.updatedAt;
    resetSyncBtn();
    if (typeof syncSourcePillUI === "function") syncSourcePillUI("json");
    gioHdIsLoading = false;
    gioHdManualRefresh = false;
    var note = labelPrefix + (parsed.updatedAt ? " • " + parsed.updatedAt : "");
    finalizeGioHdRows(parsed.parsedRows, note);
    if (typeof showStatus === "function") {
      showStatus(note, false);
    }
  }

  function fetchDataJsonDirectly(attempt) {
    return fetch(contentsApi + "?_t=" + Date.now(), { cache: "no-store" })
      .then(function (r) {
        if (r.status === 403 || r.status === 429) {
          apiRateLimited = true;
          throw new Error("RATE_LIMIT");
        }
        if (!r.ok) throw new Error("HTTP " + r.status);
        return r.json();
      })
      .then(function (fileData) {
        var payload = decodeGitHubFileJson(fileData);
        var newUpdatedAt = String((payload && (payload.updated_at || payload.updatedAt)) || "").trim();
        if (oldUpdatedAt && newUpdatedAt === oldUpdatedAt && attempt < 2) {
          return null;
        }
        return payload;
      });
  }

  var prepareTasks = [
    fetchGioHdWithTimeout(runsApi + "&_t=" + Date.now(), { cache: "no-store" }, 10000)
      .then(function (r) {
        if (r.status === 403 || r.status === 429) {
          apiRateLimited = true;
          return null;
        }
        return r.ok ? r.json() : null;
      })
      .then(function (data) {
        var run = data && data.workflow_runs && data.workflow_runs[0];
        if (run && run.id) prevRunId = run.id;
      })
      .catch(function () {})
  ];

  if (!oldUpdatedAt) {
    prepareTasks.push(
      fetchGioHdWithTimeout("./data.json?_nocache=" + Date.now(), { cache: "no-store" }, 10000)
        .then(function (r) { return r.ok ? r.json() : null; })
        .then(function (d) {
          if (d && (d.updated_at || d.updatedAt)) {
            oldUpdatedAt = String(d.updated_at || d.updatedAt).trim();
          }
        })
        .catch(function () {})
    );
  }

  Promise.all(prepareTasks).finally(function () {
    fetchGioHdWithTimeout(WEB_APP_URL, {
      method: "POST",
      mode: "no-cors",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({ action: "sync_github" })
    }, 12000)
      .then(function () {
        var elapsed = 0;
        var triggerTime = Date.now() - 10000;
        var checkingRun = false;
        var fetchingContent = false;
        var actionSucceeded = false;
        var contentAttempts = 0;

        if (btnLabel) btnLabel.textContent = "Đồng bộ 0s";
        if (btnMeta) btnMeta.textContent = "Đang chờ GitHub Actions khởi chạy...";
        if (sourceLabel) sourceLabel.textContent = "OneDrive 0s";
        setGioHdMetaState("loading");
        if (statusEl) statusEl.textContent = "Đang chờ GitHub Actions khởi chạy (0s)...";

        if (syncCountdownTimer) clearInterval(syncCountdownTimer);
        syncCountdownTimer = setInterval(function () {
          if (syncFinished) return;
          elapsed++;

          if (actionSucceeded) {
            if (btnLabel) btnLabel.textContent = "Nạp số " + elapsed + "s";
            if (btnMeta) btnMeta.textContent = "Đang đọc commit mới từ GitHub...";
            if (sourceLabel) sourceLabel.textContent = "Nạp số " + elapsed + "s";
            if (statusEl) statusEl.textContent = "Đang đọc thẳng commit mới từ GitHub (" + elapsed + "s)...";
          } else if (apiRateLimited) {
            if (btnLabel) btnLabel.textContent = "Đồng bộ " + elapsed + "s";
            if (btnMeta) btnMeta.textContent = "Đang canh data.json mới...";
            if (sourceLabel) sourceLabel.textContent = "OneDrive " + elapsed + "s";
            if (statusEl) statusEl.textContent = "Chạm giới hạn GitHub API — đang canh data.json (" + elapsed + "s)...";
          } else {
            if (btnLabel) btnLabel.textContent = "Đồng bộ " + elapsed + "s";
            if (btnMeta) btnMeta.textContent = "Đang kéo dữ liệu từ OneDrive...";
            if (sourceLabel) sourceLabel.textContent = "OneDrive " + elapsed + "s";
            if (statusEl) statusEl.textContent = "Đang kéo dữ liệu OneDrive (" + elapsed + "s)...";
          }

          if (!actionSucceeded && !apiRateLimited && !checkingRun && elapsed >= 10 && (elapsed - 10) % 4 === 0) {
            checkingRun = true;
            fetch(runsApi + "&_t=" + Date.now(), { cache: "no-store" })
              .then(function (r) {
                if (r.status === 403 || r.status === 429) {
                  apiRateLimited = true;
                  return null;
                }
                return r.ok ? r.json() : null;
              })
              .then(function (data) {
                if (syncFinished) return;
                var run = data && data.workflow_runs && data.workflow_runs[0];
                if (!run) return;
                var isNewRun = prevRunId > 0
                  ? run.id > prevRunId
                  : (new Date(run.created_at).getTime() >= triggerTime);
                if (!isNewRun) return;

                if (run.status === "completed") {
                  if (run.conclusion === "success") {
                    actionSucceeded = true;
                  } else {
                    resetSyncBtn();
                    setGioHdMetaState("error");
                    var failMsg = "Lỗi chạy sync.yml (" + (run.conclusion || "failed") + "). Hãy kiểm tra tab Actions.";
                    if (statusEl) statusEl.textContent = failMsg;
                    if (typeof showStatus === "function") showStatus(failMsg, true);
                  }
                }
              })
              .catch(function () {})
              .finally(function () { checkingRun = false; });
          }

          if (actionSucceeded && !fetchingContent) {
            fetchingContent = true;
            contentAttempts++;
            fetchDataJsonDirectly(contentAttempts)
              .then(function (payload) {
                if (payload && !syncFinished) {
                  applyFreshPayload(payload, "Đã đồng bộ mới từ OneDrive");
                }
              })
              .catch(function () {
                if (!syncFinished && contentAttempts >= 2) {
                  resetSyncBtn();
                  if (typeof syncSourcePillUI === "function") syncSourcePillUI("json");
                  loadGioHdFromSheet();
                }
              })
              .finally(function () { fetchingContent = false; });
          }

          if (apiRateLimited && !actionSucceeded && elapsed >= 15 && elapsed % 4 === 0) {
            fetch("./data.json?_nocache=" + Date.now(), { cache: "no-store" })
              .then(function (r) { return r.ok ? r.json() : null; })
              .then(function (d) {
                if (syncFinished) return;
                var newTs = d && (d.updated_at || d.updatedAt) ? String(d.updated_at || d.updatedAt).trim() : "";
                if (newTs && newTs !== oldUpdatedAt) {
                  applyFreshPayload(d, "Đã đồng bộ từ OneDrive");
                }
              })
              .catch(function () {});
          }

          if (elapsed >= 75 && !syncFinished) {
            resetSyncBtn();
            setGioHdMetaState("error");
            if (statusEl) statusEl.textContent = "Quá thời gian chờ (75s) — đang tải lại bản mới nhất hiện có.";
            if (typeof showStatus === "function") {
              showStatus("Quá thời gian chờ (75s). Kiểm tra tab Actions trên GitHub nếu số chưa đổi.", true);
            }
            if (typeof syncSourcePillUI === "function") syncSourcePillUI("json");
            loadGioHdFromSheet();
          }
        }, 1000);
      })
      .catch(function (err) {
        resetSyncBtn();
        setGioHdMetaState("error");
        var errMsg = (err && err.name === "AbortError")
          ? "Quá thời gian chờ gửi lệnh (12s)"
          : (err && err.message ? err.message : "Lỗi mạng");
        if (statusEl) statusEl.textContent = "Lỗi kết nối: " + errMsg;
        if (typeof showStatus === "function") showStatus("Lỗi kết nối: " + errMsg, true);
      });
  });
}

function loadGioHdFromSheet(isRetryFallback, isManual) {
  if (gioHdIsLoading && !isRetryFallback) return;
  if (!isRetryFallback) clearGioHdAutoReset();
  gioHdIsLoading = true;
  var refreshBtn = document.getElementById("btnRefreshGioHd");
  if (!isRetryFallback) {
    gioHdManualRefresh = (isManual === true);
    if (gioHdManualRefresh) {
      setButtonState(refreshBtn, "loading", "Đang tải...");
    }
  }
  var tbodyEl = document.getElementById("gioHdTableBody");
  if (tbodyEl && gioHdCache.rows.length === 0) {
    var skelRows = "";
    for (var s = 0; s < 5; s++) {
      skelRows += "<tr><td><span class='skeleton-line'></span></td><td><span class='skeleton-line'></span></td><td><span class='skeleton-line'></span></td><td><span class='skeleton-line'></span></td><td><span class='skeleton-line'></span></td><td><span class='skeleton-line'></span></td></tr>";
    }
    tbodyEl.innerHTML = skelRows;
  }
  var statusEl = document.getElementById("gioHdStatusText");
  var sourceSel = document.getElementById("gioHdSourceSelect");
  var source = sourceSel ? sourceSel.value : "json";

  // LUỒNG 1: ĐỌC TRỰC TIẾP TỪ TỆP data.json
  if (source === "json") {
    setGioHdMetaState("loading");
    if (statusEl) statusEl.textContent = "Đang tải từ data.json...";
    fetchGioHdWithTimeout("./data.json?_nocache=" + Date.now(), { cache: "no-store" }, 9000)
      .then(function (res) {
        if (!res.ok) throw new Error("Không tìm thấy data.json (HTTP " + res.status + ")");
        return res.json();
      })
      .then(function (payload) {
        var parsed = parseGioHdJsonPayload(payload);
        gioHdCache.updatedAt = parsed.updatedAt;
        var note = "Đã đồng bộ từ data.json" + (parsed.updatedAt ? " • Cập nhật: " + parsed.updatedAt : "");
        gioHdIsLoading = false;
        finalizeGioHdRows(parsed.parsedRows, note);
      })
      .catch(function (err) {
        var errMsg = (err && err.name === "AbortError")
          ? "Quá thời gian chờ (9s)"
          : (err && err.message ? err.message : "Lỗi mạng");
        setGioHdMetaState("loading");
        if (statusEl) statusEl.textContent = "Lỗi data.json (" + errMsg + "), đang tự chuyển sang Google Sheets...";
        syncSourcePillUI("sheet");
        loadGioHdFromSheet(true, gioHdManualRefresh);
      });
    return;
  }

  // LUỒNG 2 (PHÒNG HỜ): ĐỌC TRỰC TIẾP TỪ GOOGLE SHEETS (CHECK NL)
  setGioHdMetaState("loading");
  if (statusEl) statusEl.textContent = "Đang đồng bộ từ Google Sheets...";
  var cbName = "cbGioHd_" + Date.now() + "_" + Math.floor(Math.random() * 10000);
  var script = document.createElement("script");
  var finished = false;

  function cleanup() {
    gioHdIsLoading = false;
    if (window[cbName]) delete window[cbName];
    if (script && script.parentNode) script.parentNode.removeChild(script);
  }

  var timeoutTimer = setTimeout(function () {
    if (finished) return;
    finished = true;
    cleanup();
    if (gioHdManualRefresh) {
      setButtonState(document.getElementById("btnRefreshGioHd"), "reset");
    }
    gioHdManualRefresh = false;
    setGioHdMetaState("error");
    if (statusEl) statusEl.textContent = "Quá thời gian chờ Google Sheets (8s).";
    if (gioHdCache.rows.length === 0) {
      renderGioHdEmptyNotice("Quá thời gian chờ Google Sheets. Vui lòng bấm Làm mới để thử lại.");
    }
  }, 8000);

  window[cbName] = function (resp) {
    if (finished) return;
    finished = true;
    clearTimeout(timeoutTimer);
    cleanup();

    if (!resp || resp.status !== "ok" || !resp.table || !resp.table.rows) {
      if (gioHdManualRefresh) {
        setButtonState(document.getElementById("btnRefreshGioHd"), "reset");
      }
      gioHdManualRefresh = false;
      setGioHdMetaState("error");
      if (statusEl) statusEl.textContent = "Lỗi đọc sheet CHECK NL.";
      if (gioHdCache.rows.length === 0) {
        renderGioHdEmptyNotice("Không đọc được dữ liệu từ sheet CHECK NL. Vui lòng bấm Làm mới để thử lại.");
      }
      return;
    }

    var parsedRows = [];
    var lastCumMins = { "P07": 0, "P08": 0, "P08-MĐ": 0, "P05": 0, "P05-TC": 0 };

    function fmtMins(m) {
      var h = Math.floor(m / 60);
      var rem = m % 60;
      return h + ":" + (rem < 10 ? "0" : "") + rem;
    }

    resp.table.rows.forEach(function (r) {
      var c = r.c || [];
      function cellStr(idx) {
        if (!c[idx]) return "";
        return (c[idx].f !== undefined && c[idx].f !== null)
          ? String(c[idx].f).trim()
          : (c[idx].v !== null && c[idx].v !== undefined ? String(c[idx].v).trim() : "");
      }
      var dateLabel = cellStr(0);
      if (!dateLabel || dateLabel.indexOf("/") === -1) return;

      var hdDay = {
        "P07": cellStr(1) || "0:00",
        "P08": cellStr(2) || "0:00",
        "P08-MĐ": cellStr(3) || "0:00",
        "P05": cellStr(4) || "0:00",
        "P05-TC": cellStr(5) || "0:00"
      };

      var rawCheck = {
        "P07": cellStr(9),
        "P08": cellStr(10),
        "P08-MĐ": cellStr(11),
        "P05": cellStr(12),
        "P05-TC": cellStr(13)
      };

      var checkDay = {};
      Object.keys(lastCumMins).forEach(function (k) {
        var sheetMins = parseDurationToMinutes(rawCheck[k]);
        if (sheetMins > 0) {
          lastCumMins[k] = sheetMins;
        } else {
          lastCumMins[k] += parseDurationToMinutes(hdDay[k]);
        }
        checkDay[k] = fmtMins(lastCumMins[k]);
      });

      parsedRows.push({
        date: dateLabel,
        hd: hdDay,
        check: checkDay
      });
    });

    gioHdCache.updatedAt = "";
    finalizeGioHdRows(parsedRows, "Đã đồng bộ từ Google Sheets");
  };

  var url = "https://docs.google.com/spreadsheets/d/" + SPREADSHEET_ID +
    "/gviz/tq?sheet=" + encodeURIComponent("CHECK NL") +
    "&range=V4:AI34&tqx=responseHandler:" + cbName;
  script.onerror = function () {
    if (finished) return;
    finished = true;
    clearTimeout(timeoutTimer);
    cleanup();
    if (gioHdManualRefresh) {
      setButtonState(document.getElementById("btnRefreshGioHd"), "reset");
    }
    gioHdManualRefresh = false;
    setGioHdMetaState("error");
    if (statusEl) statusEl.textContent = "Không thể kết nối Google Sheets.";
    if (gioHdCache.rows.length === 0) {
      renderGioHdEmptyNotice("Không thể kết nối Google Sheets. Vui lòng kiểm tra mạng và bấm Làm mới.");
    }
  };
  script.src = url;
  document.body.appendChild(script);
}

 function selectGioHdRow(idx) {
   if (typeof idx !== "number" || idx < 0 || idx >= gioHdCache.rows.length) return;
   gioHdCache.selectedIdx = idx;
   applySelectedGioHdDate();
   syncGioHdAutoResetForSelection();
 }

 function applySelectedGioHdDate() {
   var rows = gioHdCache.rows;
   var idx = gioHdCache.selectedIdx;
   var row = rows[idx];
   if (!row) {
     renderGioHdEmptyNotice("Chưa có dữ liệu phát sinh trong tháng.");
     return;
   }
   if (rows.length > 7 && idx < rows.length - 7 && !gioHdCache.showAllRows) {
     gioHdCache.showAllRows = true;
   }

   syncGioHdDateBadge();
   renderGioHdDayPills();

   syncGioHdLimitUI();
   renderGioHdCards();
   renderGioHdHorizon();
   renderGioHdTable();
   updateZaloPreview();
   syncGioHdXrayState();
 }

 function renderGioHdCards() {
   var grid = document.getElementById("cardsGrid");
   var row = gioHdCache.rows[gioHdCache.selectedIdx];
   if (!grid || !row) return;

   grid.innerHTML = GIOHD_VESSEL_GROUPS.map(function (v) {
     var hasOver = v.items.some(function (i) {
       return getGioHdItemStats(row.hd[i.key], row.check[i.key]).isOver;
     });
     var hasRun = v.items.some(function (i) {
       return getGioHdItemStats(row.hd[i.key], row.check[i.key]).isRun;
     });
     var badge = hasOver
       ? '<span class="status-pill sp-over"><span class="status-dot"></span>Vượt mốc</span>'
       : (hasRun
         ? '<span class="status-pill sp-run"><span class="status-dot"></span>Hoạt động</span>'
         : '<span class="status-pill sp-idle"><span class="status-dot"></span>Neo chờ</span>');

     var itemsHtml = v.items.map(function (i) {
       var dayVal = row.hd[i.key] || "0:00";
       var sumVal = row.check[i.key] || "0:00";
       var st = getGioHdItemStats(dayVal, sumVal);
       var dailyTxt = fmtGioHdNoLeadH(dayVal);
       return (
         '<div class="v-item ' + (st.isOver ? "is-over" : "") + '" data-code="' + i.code + '" onmouseenter="highlightGioHdCode(\'' + i.code + '\', true)" onmouseleave="highlightGioHdCode(\'' + i.code + '\', false)">' +
           '<div class="v-item-top">' +
             '<div class="v-item-title">' +
               '<span class="v-item-code">' + i.code + '</span>' +
               '<span class="v-item-desc">' + i.label + '</span>' +
             '</div>' +
             (st.isOver ? '<span class="v-item-flag">Vượt ' + gioHdCache.limitHours + 'h</span>' : '') +
           '</div>' +
           '<div class="v-item-hero-row">' +
             '<div class="v-item-hero" aria-label="Tổng giờ lũy kế ' + escapeHtml(sumVal) + '">' +
               '<span class="v-sum-sigma" aria-hidden="true">Σ</span>' +
               '<span class="v-sum-val">' + escapeHtml(sumVal) + '</span>' +
             '</div>' +
             '<div class="v-item-daily" title="Giờ hoạt động ngày ' + escapeHtml(row.date) + '">' +
               '<span>Trong ngày ' + escapeHtml(row.date) + ' :&nbsp;</span>' +
               '<span class="v-daily-num ' + (st.isRun ? "is-run" : "") + '">' + escapeHtml(dailyTxt) + '</span>' +
             '</div>' +
           '</div>' +
         '</div>'
       );
     }).join("");

     return (
       '<article class="v-card" data-vessel="' + v.id + '">' +
         '<div class="v-card-head">' +
           '<div class="v-title-row">' +
             '<div class="v-ico">' + gioHdBoatMiniIcon() + '</div>' +
             '<div style="min-width:0;">' +
               '<div class="v-name">' + v.name + '</div>' +
               '<div class="v-zone">' + v.station + ' · ' + v.tag + '</div>' +
             '</div>' +
           '</div>' +
           '<div class="v-head-actions">' +
             badge +
             '<button type="button" class="btn-copy-solo btn-xs" onclick="copyGioHdVessel(\'' + v.id + '\', this)">Copy lẻ</button>' +
           '</div>' +
         '</div>' +
         '<div class="v-items">' + itemsHtml + '</div>' +
       '</article>'
     );
   }).join("");
 }

 function renderGioHdHorizon() {
   var panel = document.getElementById("horizonPanel");
   var row = gioHdCache.rows[gioHdCache.selectedIdx];
   if (!panel || !row) return;

   var items = [];
   GIOHD_VESSEL_GROUPS.forEach(function (v) {
     v.items.forEach(function (i) {
       items.push({
         vesselId: v.id,
         colorVar: v.colorVar,
         textVar: v.textVar,
         key: i.key,
         code: i.code,
         barSub: i.barSub,
         day: row.hd[i.key] || "0:00",
         sum: row.check[i.key] || "0:00"
       });
     });
   });

   var maxItemH = Math.max.apply(null, items.map(function (i) {
     return parseDurationToMinutes(i.sum) / 60;
   }));
   var limitHours = gioHdCache.limitHours;
   var baseTop = Math.ceil(limitHours / 20) * 20 + 20;
   var dataTop = Math.ceil((maxItemH + 22) / 20) * 20;
   var maxSumH = Math.max(baseTop, dataTop);
   var refPct = (limitHours / maxSumH) * 100;

   var ticks = [0, 0.25, 0.5, 0.75, 1].map(function (r) {
     return '<span style="left:' + (r * 100) + '%;">' + Math.round(maxSumH * r) + 'h</span>';
   }).join("");

   var hasAnyOver = items.some(function (i) {
     return getGioHdItemStats(i.day, i.sum).isOver;
   });

   var rowsHtml = items.map(function (i, idx) {
     var st = getGioHdItemStats(i.day, i.sum);
     var prevW = Math.min(100, (st.prevMin / (maxSumH * 60)) * 100);
     var todayW = Math.min(100 - prevW, (st.dayMin / (maxSumH * 60)) * 100);
     var totalW = prevW + todayW;

     var refTag = idx === 0
       ? '<span class="h-ref-tag" style="left:' + refPct + '%;">MỐC ' + limitHours + 'H</span>'
       : "";
     var overflowHtml = st.isOver
       ? '<div class="h-overflow-overlay" style="left:' + refPct.toFixed(2) + '%;width:' + Math.max(0, totalW - refPct).toFixed(2) + '%;"></div>'
       : "";

     var remTxt = st.isOver ? ("Vượt +" + fmtGioHdHHMM(st.diffMin)) : ("Còn " + fmtGioHdHHMM(-st.diffMin));
     var subHtml = st.isRun
       ? '<small class="h-val-sub is-run">' + escapeHtml(row.date) + ' . ' + escapeHtml(fmtGioHdNoLeadH(i.day)) + '</small>'
       : (st.isOver ? '<small class="h-val-sub is-over">Cần kiểm tra</small>' : "");
     var endColor = st.isOver ? "var(--alert)" : i.textVar;

     return (
       '<div class="h-row" data-code="' + i.code + '" onmouseenter="highlightGioHdCode(\'' + i.code + '\', true)" onmouseleave="highlightGioHdCode(\'' + i.code + '\', false)">' +
         '<div class="h-label">' +
           '<div class="h-label-top">' +
             '<span class="h-swatch" style="background:' + i.colorVar + ';"></span>' +
             '<b>' + i.code + '</b>' +
           '</div>' +
           '<span>' + i.barSub + '</span>' +
         '</div>' +
         '<div class="h-track-wrap">' +
           refTag +
           '<div class="h-track">' +
             '<div class="h-track-clip">' +
               '<div class="h-seg-prev" style="width:' + prevW.toFixed(2) + '%;background:' + i.colorVar + ';"></div>' +
               (st.dayMin > 0 ? '<div class="h-seg-today" style="width:' + todayW.toFixed(2) + '%;"></div>' : "") +
               overflowHtml +
             '</div>' +
             '<div class="h-ref-line" style="left:' + refPct.toFixed(2) + '%;"></div>' +
             '<span class="h-end-val outside" data-total-pct="' + totalW.toFixed(4) + '" data-prev-pct="' + prevW.toFixed(4) + '" data-ref-pct="' + refPct.toFixed(4) + '" data-color="' + endColor + '" data-has-today="' + (st.dayMin > 0 ? 1 : 0) + '">' + escapeHtml(i.sum) + '</span>' +
           '</div>' +
         '</div>' +
         '<div class="h-val">' +
           '<div class="h-val-top">' +
             '<span class="h-val-pct ' + (st.isOver ? "is-over" : "") + '">' + st.pct + '%</span>' +
             '<span class="h-val-rem ' + (st.isOver ? "is-over" : "") + '">' + remTxt + '</span>' +
           '</div>' +
           subHtml +
         '</div>' +
       '</div>'
     );
   }).join("");

   panel.innerHTML =
     '<div class="hp-head">' +
       '<div class="hp-title"><span class="hp-title-dot"></span>Lũy kế giờ hoạt động so với mốc ' + limitHours + 'h</div>' +
       '<div class="hp-meta">Thang đo 0h – ' + maxSumH + 'h</div>' +
     '</div>' +
     '<div class="horizon-chart">' + rowsHtml + '</div>' +
     '<div class="h-axis-scale"><div></div><div class="h-axis-ticks">' + ticks + '</div><div></div></div>' +
     '<div class="hp-legend">' +
       '<span class="lg-item"><i class="lg-box" style="background:var(--p05);"></i>P05 · Cam Ranh</span>' +
       '<span class="lg-item"><i class="lg-box" style="background:var(--p07);"></i>P07 · Vân Phong</span>' +
       '<span class="lg-item"><i class="lg-box" style="background:var(--p08);"></i>P08 · Nha Trang</span>' +
       '<span class="lg-item"><i class="lg-box" style="background:repeating-linear-gradient(-45deg,var(--today-a),var(--today-a) 3px,var(--today-b) 3px,var(--today-b) 6px);"></i>Cộng thêm ngày ' + escapeHtml(row.date) + '</span>' +
       '<span class="lg-item" style="opacity:' + (hasAnyOver ? "1" : "0.72") + ';"><i class="lg-box" style="background:repeating-linear-gradient(-45deg,var(--alert),var(--alert) 3px,rgba(239,68,68,0.6) 3px,rgba(239,68,68,0.6) 6px);"></i>Vượt mốc ' + limitHours + 'h</span>' +
     '</div>';

   positionGioHdBarLabels();
 }

 function positionGioHdBarLabels() {
   var panel = document.getElementById("horizonPanel");
   if (!panel) return;
   panel.querySelectorAll(".h-end-val").forEach(function (el) {
     var track = el.closest(".h-track");
     if (!track) return;
     var trackW = track.getBoundingClientRect().width;
     if (!trackW) return;

     var totalPct = parseFloat(el.dataset.totalPct) || 0;
     var prevPct = parseFloat(el.dataset.prevPct) || 0;
     var refPct = parseFloat(el.dataset.refPct) || 0;
     var hasToday = el.dataset.hasToday === "1";
     var colorVar = el.dataset.color || "var(--gh-text)";

     var labelW = el.getBoundingClientRect().width || 48;
     var rawFillPx = (totalPct / 100) * trackW;
     var prevPx = (prevPct / 100) * trackW;
     var fillPx = hasToday ? Math.max(rawFillPx, prevPx + 3) : rawFillPx;
     var refPx = (refPct / 100) * trackW;

     el.classList.remove("inside", "outside", "mask-ref");
     el.style.color = "";

     var outsideLeft = Math.max(4, fillPx + 8);
     if (outsideLeft + labelW <= trackW - 4) {
       el.classList.add("outside");
       el.style.left = outsideLeft + "px";
       el.style.color = colorVar;
       if (refPx >= (outsideLeft - 3) && refPx <= (outsideLeft + labelW + 3)) {
         el.classList.add("mask-ref");
       }
     } else {
       var clampedLeft = Math.max(4, Math.min(trackW - labelW - 6, fillPx - labelW - 6));
       el.classList.add("inside");
       el.style.left = clampedLeft + "px";
     }
   });
 }

 function renderGioHdTable() {
   var tbody = document.getElementById("gioHdTableBody");
   if (!tbody) return;

   var rows = gioHdCache.rows || [];
   var total = rows.length;
   var toggleBtn = document.getElementById("btnToggleGioHdRows");

   if (total === 0) {
     if (toggleBtn) toggleBtn.style.display = "none";
     tbody.innerHTML = "<tr><td colspan='6' style='padding:14px;'>Chưa có dữ liệu phát sinh trong tháng.</td></tr>";
     return;
   }

   var startIdx = (!gioHdCache.showAllRows && total > 7) ? (total - 7) : 0;

   var toggleLabel = document.getElementById("btnToggleGioHdRowsLabel");
   if (toggleBtn) {
     if (total > 7) {
       var nextText = gioHdCache.showAllRows
         ? "Thu gọn 7 ngày gần nhất"
         : "Xem đủ cả tháng (" + total + " ngày)";
       toggleBtn.style.display = "inline-flex";
       if (toggleLabel) {
         toggleLabel.textContent = nextText;
       } else {
         toggleBtn.textContent = nextText;
       }
       toggleBtn.setAttribute("aria-expanded", gioHdCache.showAllRows ? "true" : "false");
     } else {
       toggleBtn.style.display = "none";
     }
   }

   function tdCell(r, key) {
     var dayVal = r.hd[key] || "0:00";
     var cumVal = r.check[key] || "0:00";
     var mins = parseDurationToMinutes(dayVal);
     var cls = getHdColorClass(mins);
     var displayDay = mins > 0 ? escapeHtml(dayVal) : "-";
     return "<td class='" + cls + "'>" +
       "<span class='cell-day-val'>" + displayDay + "</span>" +
       "<span class='cell-cum-val'>Σ " + escapeHtml(cumVal) + "</span>" +
       "</td>";
   }

   var html = "";
   for (var idx = startIdx; idx < total; idx++) {
     var r = rows[idx];
     var selClass = (idx === gioHdCache.selectedIdx) ? "selected-day-row" : "day-dimmed";
     html += "<tr class='" + selClass + "' onclick='selectGioHdRow(" + idx + ")'>" +
       "<td><b>" + escapeHtml(r.date) + "</b></td>" +
       tdCell(r, "P05") +
       tdCell(r, "P05-TC") +
       tdCell(r, "P07") +
       tdCell(r, "P08") +
       tdCell(r, "P08-MĐ") +
       "</tr>";
   }

   tbody.innerHTML = html;
 }

 function toggleGioHdRows() {
   var total = gioHdCache.rows.length;
   if (total <= 7) return;
   gioHdCache.showAllRows = !gioHdCache.showAllRows;
   renderGioHdTable();

   if (!gioHdCache.showAllRows) {
     var startIdx = total - 7;
     var selRow = gioHdCache.rows[gioHdCache.selectedIdx];
     if (gioHdCache.selectedIdx < startIdx && selRow && typeof showStatus === "function") {
       showStatus("ℹ️ Đang thu gọn 7 ngày gần nhất (mốc báo cáo Zalo vẫn giữ Hết ngày " + selRow.date + ").", false);
     }
   }
 }

 function buildZaloMessage(type) {
   var row = gioHdCache.rows[gioHdCache.selectedIdx];
   if (!row) return "";

   if (type === "sep") {
    var dateParts = String(row.date || "").split("/");
    var shortDate = dateParts.length >= 2
      ? parseInt(dateParts[0], 10) + "/" + parseInt(dateParts[1], 10)
      : String(row.date || "");
    var sepLines = ["Hết ngày " + shortDate + ":"];
    var sepMap = [
      { label: "P05-CR", keys: ["P05-CR", "P05"] },
      { label: "P05-TC", keys: ["P05-TC"] },
      { label: "P07-ME", keys: ["P07-ME", "P07"] },
      { label: "P08-ME", keys: ["P08-ME", "P08"] },
      { label: "P08-GE", keys: ["P08-GE", "P08-MĐ"] }
    ];
    sepMap.forEach(function (item) {
      var rawVal = "";
      for (var i = 0; i < item.keys.length; i++) {
        if (row.hd && row.hd[item.keys[i]]) {
          rawVal = row.hd[item.keys[i]];
          break;
        }
      }
      var mins = parseDurationToMinutes(rawVal);
      if (mins > 0) {
        var h = Math.floor(mins / 60);
        var rem = mins % 60;
        var hPrime = h + "h" + (rem < 10 ? "0" : "") + rem + "'";
        sepLines.push("- " + item.label + ": " + hPrime);
      }
    });
    if (sepLines.length === 1) sepLines.push("- Không có phương tiện hoạt động.");
    return sepLines.join("\n");
  }
   

   // Mẫu mặc định gửi Kế toán canh lấy hóa đơn (không icon)
   var ktLines = [
     "GIỜ HĐ CANO (Hết ngày " + row.date + ")",
     "• P05-CR: " + (row.hd["P05"] || "0:00") + " | Lũy kế (Σ): " + (row.check["P05"] || "0:00"),
     "• P05-TC: " + (row.hd["P05-TC"] || "0:00") + " | Lũy kế (Σ): " + (row.check["P05-TC"] || "0:00"),
     "• P07-ME: " + (row.hd["P07"] || "0:00") + " | Lũy kế (Σ): " + (row.check["P07"] || "0:00"),
     "• P08-ME: " + (row.hd["P08"] || "0:00") + " | Lũy kế (Σ): " + (row.check["P08"] || "0:00"),
     "• P08-GE: " + (row.hd["P08-MĐ"] || "0:00") + " | Lũy kế (Σ): " + (row.check["P08-MĐ"] || "0:00")
   ];
   return ktLines.join("\n");
 }

 function updateZaloPreview() {
   var dinhKiEl = document.getElementById("zaloPreviewDinhKi");
   var hangNgayEl = document.getElementById("zaloPreviewHangNgay");
   if (dinhKiEl) dinhKiEl.textContent = buildZaloMessage("ketoan");
   if (hangNgayEl) hangNgayEl.textContent = buildZaloMessage("sep");
 }

 function flashGioHdCopyBtn(btn) {
   if (!btn) return;
   if (!btn.dataset.origHtml) btn.dataset.origHtml = btn.innerHTML;
   btn.classList.add("btn-copied");
   btn.innerHTML = "✓ Đã copy";
   clearTimeout(btn._copyTimer);
   btn._copyTimer = setTimeout(function () {
     btn.classList.remove("btn-copied");
     btn.innerHTML = btn.dataset.origHtml;
   }, 1450);
 }

 function copyGioHdTextWithFallback(text, btn, doneMsg) {
   function fallbackCopy() {
     var ta = document.createElement("textarea");
     ta.value = text;
     ta.setAttribute("readonly", "");
     ta.style.position = "fixed";
     ta.style.opacity = "0";
     ta.style.top = "-9999px";
     document.body.appendChild(ta);
     ta.focus();
     ta.select();
     try { ta.setSelectionRange(0, text.length); } catch (e) {}
     try { document.execCommand("copy"); } catch (e) {}
     document.body.removeChild(ta);
   }

   function onCopied() {
     flashGioHdCopyBtn(btn);
     if (typeof showStatus === "function") showStatus(doneMsg, false);
   }

   if (navigator.clipboard && navigator.clipboard.writeText && window.isSecureContext) {
     navigator.clipboard.writeText(text).then(onCopied).catch(function () {
       fallbackCopy();
       onCopied();
     });
   } else {
     fallbackCopy();
     onCopied();
   }
 }

 function copyZaloReport(type, btn) {
   gioHdCache.activeTemplate = type;
   var text = buildZaloMessage(type);
   if (!text) return;
   updateZaloPreview();
   var row = gioHdCache.rows[gioHdCache.selectedIdx];
   var dateStr = row ? " (" + row.date + ")" : "";
   var label = (type === "sep") ? "Báo Hàng ngày" : "Báo Định kì";
   copyGioHdTextWithFallback(text, btn, "Đã copy " + label + dateStr + " — Dán vào Zalo ngay!");
 }

 function copyGioHdVessel(vesselId, btn) {
   var row = gioHdCache.rows[gioHdCache.selectedIdx];
   var v = GIOHD_VESSEL_GROUPS.find(function (x) { return x.id === vesselId; });
   if (!row || !v) return;
   var lines = [v.name + " (" + v.station + " - hết ngày " + row.date + ")"];
   v.items.forEach(function (i) {
     lines.push("• " + i.code + ": " + (row.hd[i.key] || "0:00") + " | Σ " + (row.check[i.key] || "0:00"));
   });
   copyGioHdTextWithFallback(lines.join("\n"), btn, "Đã copy số liệu riêng " + vesselId + " (" + row.date + ")");
 }

 window.addEventListener("resize", function () {
   clearTimeout(gioHdResizeTimer);
   gioHdResizeTimer = setTimeout(function () {
     if (typeof positionGioHdBarLabels === "function") positionGioHdBarLabels();
     document.querySelectorAll("#pageGioHD .gh-dd.open .gh-dd-menu").forEach(positionGioHdDropdownMenu);
   }, 60);
 });

 /* ==========================================================================
    CẢNH BIỂN SÁNG/TỐI "CANO X-QUANG BUỒNG MÁY SỐNG" — VÒNG LẶP 60FPS (v4)
    - Chu trình 4 kỳ chuẩn 720° (4π rad), thứ tự nổ 1 -> 3 -> 4 -> 2
    - Hộp số 3 bánh răng đồng thau (16 : 12 : 10), turbo, GE, chân vịt 3 cánh
    - Chỉ chạy khi #pageGioHD thực sự hiển thị (đã đăng nhập & được phép xem),
      tự dừng khi chưa mở tab, ẩn tab, rời tab, đăng xuất hoặc prefers-reduced-motion.
    ========================================================================== */
 var GIOHD_FOUR_PI = Math.PI * 4;
 var GIOHD_CYLINDERS = [
   { id: 1, fireOffset: 0 },
   { id: 2, fireOffset: Math.PI * 3 },
   { id: 3, fireOffset: Math.PI },
   { id: 4, fireOffset: Math.PI * 2 }
 ];
 var gioHdReducedMotionMQ = window.matchMedia ? window.matchMedia("(prefers-reduced-motion: reduce)") : null;
 var gioHdEng = {
   rafId: 0,
   lastTs: 0,
   lastPaintTs: 0,
   cycleAngle: 0,
   isOverLimit: false,
   inViewport: true,
   dockObserver: null,
   themeObserver: null,
   eventsBound: false,
   dom: null
 };

 function isGioHdDarkTheme() {
   return document.documentElement.getAttribute("data-theme") === "dark";
 }

 function isGioHdReducedMotion() {
   return Boolean(gioHdReducedMotionMQ && gioHdReducedMotionMQ.matches);
 }

 function isGioHdSceneVisible() {
   if (document.hidden) return false;
   if (document.documentElement.getAttribute("data-auth") !== "ok") return false;
   if (typeof canAccessPilotFeature === "function" && !canAccessPilotFeature("gio-hd")) return false;
   var pageEl = document.getElementById("pageGioHD");
   return Boolean(pageEl && pageEl.classList.contains("active"));
 }

 function getGioHdEngDom() {
   if (gioHdEng.dom && gioHdEng.dom.dock && document.body.contains(gioHdEng.dom.dock)) {
     return gioHdEng.dom;
   }
   var dock = document.getElementById("gioDock");
   if (!dock) return null;
   var cyls = GIOHD_CYLINDERS.map(function (c) {
     return {
       id: c.id,
       fireOffset: c.fireOffset,
       pist: document.getElementById("ghPist" + c.id),
       rod: document.getElementById("ghRod" + c.id),
       spark: document.getElementById("ghSpark" + c.id),
       flame: document.getElementById("ghFlame" + c.id),
       wall: document.getElementById("ghCylWall" + c.id),
       num: document.getElementById("ghCylNum" + c.id),
       sparkOn: true,
       flameOn: true,
       wallColor: ""
     };
   });
   gioHdEng.dom = {
     dock: dock,
     waveBack: document.getElementById("ghWaveBack"),
     waveMid: document.getElementById("ghWaveMid"),
     waveFront: document.getElementById("ghWaveFront"),
     erGlow0: document.getElementById("ghErGlow0"),
     erGlow1: document.getElementById("ghErGlow1"),
     wlGlow0: document.getElementById("ghWlGlow0"),
     wlGlow1: document.getElementById("ghWlGlow1"),
     erWarnDot: document.getElementById("ghErWarnDot"),
     turboHousing: document.getElementById("ghTurboHousing"),
     turboWheel: document.getElementById("ghTurboWheel"),
     exhaustGroup: document.getElementById("ghExhaustGroup"),
     chiefEngineer: document.getElementById("ghChiefEngineer"),
     gearFlySpin: document.getElementById("ghGearFlySpin"),
     gearMidSpin: document.getElementById("ghGearMidSpin"),
     gearOutSpin: document.getElementById("ghGearOutSpin"),
     geRotorSpin: document.getElementById("ghGeRotorSpin"),
     propellerSpin: document.getElementById("ghPropellerSpin"),
     miniGauge1: document.getElementById("ghMiniGauge1"),
     miniGauge2: document.getElementById("ghMiniGauge2"),
     cyls: cyls
   };
   return gioHdEng.dom;
 }

 function buildGioHdWavePath(totalW, baseY, amp, bottomY) {
   var d = "M0," + baseY;
   for (var x = 0; x < totalW + 320; x += 160) {
     d += " Q" + (x + 40) + "," + (baseY - amp) + " " + (x + 80) + "," + baseY +
          " T" + (x + 160) + "," + baseY;
   }
   return d + " L" + (totalW + 320) + "," + bottomY + " L0," + bottomY + " Z";
 }

 function paintGioHdWaves() {
   var dom = getGioHdEngDom();
   if (!dom || !dom.waveBack || !dom.waveMid || !dom.waveFront) return;
   var dark = isGioHdDarkTheme();
   dom.waveBack.setAttribute("opacity", dark ? "0.24" : "0.34");
   dom.waveMid.setAttribute("opacity", dark ? "0.34" : "0.52");
   dom.waveFront.setAttribute("opacity", dark ? "0.26" : "0.40");

   dom.waveBack.innerHTML = '<path d="' + buildGioHdWavePath(1280, 198, 6, 258) + '" fill="' + (dark ? "#1d4ed8" : "#0284c7") + '"/>';
   dom.waveMid.innerHTML = '<path d="' + buildGioHdWavePath(1280, 211, 8, 258) + '" fill="' + (dark ? "#38bdf8" : "#0369a1") + '"/>';
   dom.waveFront.innerHTML = '<path d="' + buildGioHdWavePath(1280, 224, 7, 258) + '" fill="#7dd3fc"/>';
 }

 function hasAnyGioHdEngineAtOrOverLimit() {
   var row = gioHdCache.rows[gioHdCache.selectedIdx];
   if (!row || !row.check) return false;
   var limitMin = gioHdCache.limitHours * 60;
   if (limitMin <= 0) return false;
   return GIOHD_VESSEL_GROUPS.some(function (v) {
     return v.items.some(function (item) {
       return parseDurationToMinutes(row.check[item.key]) >= limitMin;
     });
   });
 }

 function syncGioHdXrayState() {
   var anyOver = hasAnyGioHdEngineAtOrOverLimit();
   gioHdEng.isOverLimit = anyOver;
   var dom = getGioHdEngDom();
   if (!dom) return;

   dom.dock.classList.toggle("is-over-limit", anyOver);
   if (dom.erGlow0) dom.erGlow0.setAttribute("stop-color", anyOver ? "#fef08a" : "#a7f3d0");
   if (dom.erGlow1) dom.erGlow1.setAttribute("stop-color", anyOver ? "#f97316" : "#10b981");
   if (dom.wlGlow0) dom.wlGlow0.setAttribute("stop-color", anyOver ? "#fecaca" : "#bbf7d0");
   if (dom.wlGlow1) dom.wlGlow1.setAttribute("stop-color", anyOver ? "#ef4444" : "#10b981");
   if (dom.erWarnDot) dom.erWarnDot.setAttribute("fill", anyOver ? "#ef4444" : "#10b981");
   if (dom.turboHousing) dom.turboHousing.setAttribute("stroke", anyOver ? "#fb923c" : "#7dd3fc");
   if (dom.exhaustGroup) dom.exhaustGroup.style.opacity = anyOver ? "1" : "0.24";
   if (dom.chiefEngineer) dom.chiefEngineer.style.opacity = anyOver ? "1" : "0";
 }

 function renderGioHdEngineFrame(ts) {
   var dom = getGioHdEngDom();
   if (!dom) return;
   var over = gioHdEng.isOverLimit;

   // Cập nhật 4 xi-lanh theo đúng chu trình 4 kỳ thứ tự nổ 1 - 3 - 4 - 2
   for (var i = 0; i < dom.cyls.length; i++) {
     var c = dom.cyls[i];
     var phase = (gioHdEng.cycleAngle - c.fireOffset + GIOHD_FOUR_PI) % GIOHD_FOUR_PI;
     var pistY = 13.0 - Math.cos(phase) * 5.5;

     if (c.pist) c.pist.setAttribute("y", pistY.toFixed(1));
     if (c.rod) c.rod.setAttribute("y1", (pistY + 7.0).toFixed(1));

     // 1. Tia lửa trắng-vàng tại ĐCT (0° -> 42°, tức 0 -> 0.73 rad)
     if (c.spark) {
       if (phase < 0.73) {
         var spOp = Math.sin((phase / 0.73) * Math.PI);
         c.spark.setAttribute("opacity", Math.min(1, spOp * 1.2).toFixed(2));
         c.sparkOn = true;
       } else if (c.sparkOn) {
         c.spark.setAttribute("opacity", "0");
         c.sparkOn = false;
       }
     }

     // 2. Ngọn lửa cháy giãn nở đẩy piston đi xuống (0° -> 150°, tức 0 -> 2.62 rad)
     if (phase < 2.62) {
       var flOp = Math.pow(1 - phase / 2.62, 0.75);
       var flH = Math.max(4, pistY - 0.8);
       if (c.flame) {
         c.flame.setAttribute("height", flH.toFixed(1));
         c.flame.setAttribute("opacity", Math.min(1, flOp * 1.15).toFixed(2));
       }
       var nextWall = flOp > 0.45 ? "#fbbf24" : "#f97316";
       if (c.wall && c.wallColor !== nextWall) {
         c.wall.setAttribute("stroke", nextWall);
         c.wallColor = nextWall;
       }
       if (c.num && !c.flameOn) {
         c.num.setAttribute("fill", "#fef08a");
       }
       c.flameOn = true;
     } else if (c.flameOn) {
       if (c.flame) c.flame.setAttribute("opacity", "0");
       if (c.wall && c.wallColor !== "#64748b") {
         c.wall.setAttribute("stroke", "#64748b");
         c.wallColor = "#64748b";
       }
       if (c.num) c.num.setAttribute("fill", "#cbd5e1");
       c.flameOn = false;
     }
   }

   // Hộp số 3 bánh răng đồng thau ăn khớp xoay ngược chiều (16 : 12 : 10)
   var deg = gioHdEng.cycleAngle * 180 / Math.PI;
   if (dom.gearFlySpin) dom.gearFlySpin.setAttribute("transform", "rotate(" + deg.toFixed(1) + ")");
   if (dom.gearMidSpin) dom.gearMidSpin.setAttribute("transform", "rotate(" + (-deg * (16 / 12)).toFixed(1) + ")");
   if (dom.gearOutSpin) dom.gearOutSpin.setAttribute("transform", "rotate(" + (deg * (16 / 10)).toFixed(1) + ")");

   // Turbo, máy đèn GE & chân vịt 3 cánh xoay đồng bộ
   if (dom.turboWheel) dom.turboWheel.setAttribute("transform", "rotate(" + (deg * 3.2).toFixed(1) + ")");
   if (dom.geRotorSpin) dom.geRotorSpin.setAttribute("transform", "rotate(" + (deg * 1.2).toFixed(1) + ")");
   if (dom.propellerSpin) dom.propellerSpin.setAttribute("transform", "rotate(" + (deg * 1.7).toFixed(1) + ")");

   // Kim 2 đồng hồ áp suất & nhiệt độ
   var g1Ang = (over ? -15 : -45) + Math.sin(ts * 0.008) * 5;
   var g2Ang = (over ? 35 : -25) + Math.cos(ts * 0.006) * 4;
   var rad1 = g1Ang * Math.PI / 180;
   var rad2 = g2Ang * Math.PI / 180;
   if (dom.miniGauge1) {
     dom.miniGauge1.setAttribute("x2", (10 + Math.cos(rad1) * 4.5).toFixed(1));
     dom.miniGauge1.setAttribute("y2", (11 + Math.sin(rad1) * 4.5).toFixed(1));
   }
   if (dom.miniGauge2) {
     dom.miniGauge2.setAttribute("x2", (24 + Math.cos(rad2) * 4.5).toFixed(1));
     dom.miniGauge2.setAttribute("y2", (11 + Math.sin(rad2) * 4.5).toFixed(1));
   }
 }

 function stopGioHdEngineLoop() {
   if (gioHdEng.rafId) {
     cancelAnimationFrame(gioHdEng.rafId);
     gioHdEng.rafId = 0;
   }
   gioHdEng.lastTs = 0;
   gioHdEng.lastPaintTs = 0;
 }

 function tickGioHdEngine(ts) {
   if (!isGioHdSceneVisible() || !gioHdEng.inViewport || isGioHdReducedMotion()) {
     gioHdEng.rafId = 0;
     gioHdEng.lastTs = 0;
     gioHdEng.lastPaintTs = 0;
     return;
   }
   if (gioHdEng.lastPaintTs && (ts - gioHdEng.lastPaintTs) < 32) {
     gioHdEng.rafId = requestAnimationFrame(tickGioHdEngine);
     return;
   }
   if (!gioHdEng.lastTs) gioHdEng.lastTs = ts;
   var dt = Math.min(0.08, (ts - gioHdEng.lastTs) / 1000);
   gioHdEng.lastTs = ts;
   gioHdEng.lastPaintTs = ts;

   var radPerSec = gioHdEng.isOverLimit ? 8.6 : 5.4;
   gioHdEng.cycleAngle = (gioHdEng.cycleAngle + radPerSec * dt) % GIOHD_FOUR_PI;
   renderGioHdEngineFrame(ts);
   gioHdEng.rafId = requestAnimationFrame(tickGioHdEngine);
 }

 function syncGioHdSceneState() {
   var pageEl = document.getElementById("pageGioHD");
   if (!pageEl) return;
   var visible = isGioHdSceneVisible();
   var reduced = isGioHdReducedMotion();
   var shouldRun = visible && gioHdEng.inViewport;
   pageEl.classList.toggle("is-tab-hidden", !visible);

   var dom = getGioHdEngDom();
   if (dom && dom.dock) {
     dom.dock.classList.toggle("is-scene-paused", !shouldRun);
   }

   if (!visible) {
     stopGioHdEngineLoop();
     closeAllGioHdDropdowns();
     syncGioHdXrayState();
     return;
   }

   paintGioHdWaves();
   syncGioHdXrayState();

   if (!shouldRun || reduced) {
     stopGioHdEngineLoop();
     if (reduced) renderGioHdEngineFrame(0);
     return;
   }

   if (!gioHdEng.rafId) {
     gioHdEng.lastTs = 0;
     gioHdEng.lastPaintTs = 0;
     gioHdEng.rafId = requestAnimationFrame(tickGioHdEngine);
   }
 }

 function initGioHdScene() {
   if (!gioHdEng.eventsBound) {
     gioHdEng.eventsBound = true;
     document.addEventListener("visibilitychange", syncGioHdSceneState);

     var dockEl = document.getElementById("gioDock");
     if (dockEl && typeof IntersectionObserver !== "undefined") {
       gioHdEng.dockObserver = new IntersectionObserver(function (entries) {
         var nextInView = entries.some(function (entry) { return entry.isIntersecting; });
         if (gioHdEng.inViewport === nextInView) return;
         gioHdEng.inViewport = nextInView;
         syncGioHdSceneState();
       }, { threshold: 0 });
       gioHdEng.dockObserver.observe(dockEl);
     }

     if (gioHdReducedMotionMQ) {
       if (typeof gioHdReducedMotionMQ.addEventListener === "function") {
         gioHdReducedMotionMQ.addEventListener("change", syncGioHdSceneState);
       } else if (typeof gioHdReducedMotionMQ.addListener === "function") {
         gioHdReducedMotionMQ.addListener(syncGioHdSceneState);
       }
     }

     if (typeof MutationObserver !== "undefined") {
       gioHdEng.themeObserver = new MutationObserver(function (mutations) {
         for (var i = 0; i < mutations.length; i++) {
           var attr = mutations[i].attributeName;
           if (attr === "data-theme") {
             paintGioHdWaves();
           } else if (attr === "data-auth") {
             syncGioHdSceneState();
           }
         }
       });
       gioHdEng.themeObserver.observe(document.documentElement, {
         attributes: true,
         attributeFilter: ["data-theme", "data-auth"]
       });
     }
   }

   paintGioHdWaves();
   syncGioHdXrayState();
   renderGioHdEngineFrame(0);
   syncGioHdSceneState();
 }

 window.syncGioHdSceneState = syncGioHdSceneState;
 window.syncGioHdXrayState = syncGioHdXrayState;
 window.paintGioHdWaves = paintGioHdWaves;

 if (document.readyState === "loading") {
   document.addEventListener("DOMContentLoaded", initGioHdScene, { once: true });
 } else {
   initGioHdScene();
 }
