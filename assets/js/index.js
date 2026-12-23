    const SPREADSHEET_ID = "16X1aMgL1Q5B9wmmfkqIFz45mK6wuUaGt6XLvscUIWsQ";
    // === HÀM CHUYỂN TRANG MENU (1. XẾP LỊCH TRỰC <-> 2. GIỜ HĐ CỦA CANO) ===
    const ACTIVE_PAGE_KEY = "pilotboat_active_page_v1";

    function switchMainPage(pageId) {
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
   if (pageId === "pageLichTruc" && typeof ltCache !== "undefined" && ltCache.months.length === 0) {
        if (typeof loadLichTrucFromApi === "function") loadLichTrucFromApi(false);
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
          history.replaceState(null, "", pageId === "pageGioHD" ? "#gio-hd" : "#lich-truc");
        }
      } catch (e) {}
    }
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
var gioHdResizeTimer = null;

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
  var input = document.getElementById("gioHdLimitInput");
  if (input && document.activeElement !== input) {
    input.value = String(gioHdCache.limitHours);
  }
  var chipsWrap = document.getElementById("gioHdPresetChips");
  if (chipsWrap) {
    chipsWrap.querySelectorAll(".preset-chip").forEach(function (chip) {
      var val = parseInt(chip.getAttribute("data-limit"), 10);
      chip.classList.toggle("active", val === gioHdCache.limitHours);
    });
  }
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
  return '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.95" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    '<path d="M2 17l2.5 3h15l2.5-3-10-4-10 4z"></path>' +
    '<path d="M6 15V9h12v6"></path>' +
    '<path d="M10 9V5h4v4"></path>' +
  '</svg>';
}

function selectGioHdSource(val) {
  syncSourcePillUI(val);
  loadGioHdFromSheet();
}

function togglePillDropdown(dropdownId, e) {
  if (e) e.stopPropagation();
  var target = document.getElementById(dropdownId);
  if (!target) return;
  var willOpen = !target.classList.contains("open");
  closeAllPillDropdowns();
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

function syncSourcePillUI(val) {
  var sel = document.getElementById("gioHdSourceSelect");
  var normalized = (val === "sheet") ? "sheet" : "json";
  if (sel) sel.value = normalized;
}

function selectSourcePill(val) {
  selectGioHdSource(val);
}

function selectDatePill(idx) {
  gioHdCache.selectedIdx = idx;
  closeAllPillDropdowns();
  applySelectedGioHdDate();
}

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

 function formatHourText(hhmm) {
   if (!hhmm || hhmm === "0:00" || hhmm === "00:00") return "0h00'";
   var parts = String(hhmm).split(":");
   if (parts.length < 2) return hhmm;
   return parseInt(parts[0], 10) + "h" + parts[1] + "'";
 }

 function normalizeShortDate(str) {
   var m = String(str || "").trim().match(/^0*(\d{1,2})\/0*(\d{1,2})/);
   return m ? (parseInt(m[1], 10) + "/" + parseInt(m[2], 10)) : String(str || "").trim();
 }

 function finalizeGioHdRows(parsedRows, sourceNote) {
  var statusEl = document.getElementById("gioHdStatusText");
  var lastActiveIdx = -1;

  parsedRows.forEach(function (r, idx) {
    var hasActivity = Object.keys(r.hd).some(function (k) {
      return parseDurationToMinutes(r.hd[k]) > 0;
    });
    if (hasActivity) lastActiveIdx = idx;
  });

  // Cắt gọn các ngày trống tương lai phía sau ngày có dữ liệu gần nhất
  var activeRows = lastActiveIdx >= 0 ? parsedRows.slice(0, lastActiveIdx + 1) : parsedRows.slice(0, 5);
  gioHdCache.rows = activeRows;

  // Mặc định chọn đúng "Hết ngày hôm qua" (N-1)
  var now = new Date();
  var yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
  var yNorm = yesterday.getDate() + "/" + (yesterday.getMonth() + 1);

  var defaultIdx = activeRows.length - 1;
  for (var i = 0; i < activeRows.length; i++) {
    if (normalizeShortDate(activeRows[i].date) === yNorm) {
      defaultIdx = i;
      break;
    }
  }
  gioHdCache.selectedIdx = defaultIdx;
  gioHdCache.showAllRows = false;

  // Nạp danh sách ngày vào dropdown chọn mốc báo cáo
  var dateSel = document.getElementById("gioHdReportDate");
  if (dateSel) {
    var todayNorm = now.getDate() + "/" + (now.getMonth() + 1);
    dateSel.innerHTML = "";
    activeRows.forEach(function (r, idx) {
      var rNorm = normalizeShortDate(r.date);
      var suffix = rNorm === yNorm ? " (Hôm qua)" : (rNorm === todayNorm ? " (Hôm nay)" : "");
      var opt = document.createElement("option");
      opt.value = String(idx);
      opt.textContent = "Hết ngày " + r.date + suffix;
      dateSel.appendChild(opt);
    });
  }

  syncGioHdLimitUI();
  applySelectedGioHdDate();
  setButtonState(document.getElementById("btnRefreshGioHd"), "done", "Đã cập nhật");
  setGioHdMetaState("ok");
  if (statusEl) {
    statusEl.textContent = sourceNote + " (" + activeRows.length + " ngày)";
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

function triggerGitHubSyncAction() {
  var btn = document.getElementById("btnTriggerSync");
  var btnLabel = document.getElementById("btnTriggerSyncLabel");
  var statusEl = document.getElementById("gioHdStatusText");
  var webAppUrl = "https://script.google.com/macros/s/AKfycbwpbXwT6sb-aKDR8QUU1yCHd5IafFHCrePoLui7o-Fc9-cP8fKrWiiIEv6U-FcPU_5S/exec";
  var repoApiBase = "https://api.github.com/repos/truongquocdailoc-code/lich-pilotboat";
  var runsApi = repoApiBase + "/actions/workflows/sync.yml/runs?per_page=1";
  var contentsApi = repoApiBase + "/contents/data.json";

  if (btn && btn.disabled) return;
  if (btn) {
    btn.disabled = true;
    btn.style.opacity = "0.85";
    btn.style.cursor = "wait";
  }
  if (btnLabel) btnLabel.textContent = "Đang gửi lệnh...";
  if (statusEl) statusEl.textContent = "⏳ Đang gửi lệnh Gọi OneDrive...";

  var oldUpdatedAt = gioHdCache.updatedAt || "";
  var prevRunId = 0;
  var apiRateLimited = false;
  var syncFinished = false;

  function resetSyncBtn() {
    syncFinished = true;
    if (syncCountdownTimer) {
      clearInterval(syncCountdownTimer);
      syncCountdownTimer = null;
    }
    if (btn) {
      btn.disabled = false;
      btn.style.opacity = "1";
      btn.style.cursor = "pointer";
    }
    if (btnLabel) btnLabel.textContent = "Gọi OneDrive";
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
    if (typeof syncSourcePillUI === "function") syncSourcePillUI("json");
    gioHdIsLoading = false;
    var note = labelPrefix + (parsed.updatedAt ? " • " + parsed.updatedAt : "");
    finalizeGioHdRows(parsed.parsedRows, note);
    resetSyncBtn();
    if (typeof showStatus === "function") {
      showStatus("🚩 " + note, false);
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
    fetch(runsApi + "&_t=" + Date.now(), { cache: "no-store" })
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
      fetch("./data.json?_nocache=" + Date.now(), { cache: "no-store" })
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
    fetch(webAppUrl, {
      method: "POST",
      mode: "no-cors",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({ action: "sync_github" })
    })
      .then(function () {
        var elapsed = 0;
        var triggerTime = Date.now() - 10000;
        var checkingRun = false;
        var fetchingContent = false;
        var actionSucceeded = false;
        var contentAttempts = 0;

        if (btnLabel) btnLabel.textContent = "Đang đồng bộ (0s)...";
        if (statusEl) statusEl.textContent = "⏳ Đang chờ GitHub Actions khởi chạy (0s)...";

        if (syncCountdownTimer) clearInterval(syncCountdownTimer);
        syncCountdownTimer = setInterval(function () {
          if (syncFinished) return;
          elapsed++;

          if (actionSucceeded) {
            if (btnLabel) btnLabel.textContent = "Đang nạp số mới (" + elapsed + "s)...";
            if (statusEl) statusEl.textContent = "⏳ Đang đọc thẳng commit mới từ GitHub (" + elapsed + "s)...";
          } else if (apiRateLimited) {
            if (btnLabel) btnLabel.textContent = "Đang đồng bộ (" + elapsed + "s)...";
            if (statusEl) statusEl.textContent = "⏳ Chạm giới hạn GitHub API — đang canh data.json (" + elapsed + "s)...";
          } else {
            if (btnLabel) btnLabel.textContent = "Đang đồng bộ (" + elapsed + "s)...";
            if (statusEl) statusEl.textContent = "⏳ Đang kéo dữ liệu OneDrive (" + elapsed + "s)...";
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
                    var failMsg = "❌ Lỗi chạy sync.yml (" + (run.conclusion || "failed") + "). Hãy kiểm tra tab Actions.";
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
            if (statusEl) statusEl.textContent = "⚠️ Quá thời gian chờ (75s) — đang tải lại bản mới nhất hiện có.";
            if (typeof showStatus === "function") {
              showStatus("⚠️ Quá thời gian chờ (75s). Kiểm tra tab Actions trên GitHub nếu số chưa đổi.", true);
            }
            if (typeof syncSourcePillUI === "function") syncSourcePillUI("json");
            loadGioHdFromSheet();
          }
        }, 1000);
      })
      .catch(function (err) {
        resetSyncBtn();
        if (statusEl) statusEl.textContent = "❌ Lỗi kết nối: " + err.message;
        if (typeof showStatus === "function") showStatus("❌ Lỗi kết nối: " + err.message, true);
      });
  });
}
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

function loadGioHdFromSheet(isRetryFallback) {
  if (gioHdIsLoading && !isRetryFallback) return;
  gioHdIsLoading = true;
  var refreshBtn = document.getElementById("btnRefreshGioHd");
  if (!isRetryFallback) {
    setButtonState(refreshBtn, "loading", "Đang tải...");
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
    fetch("./data.json?_nocache=" + Date.now(), { cache: "no-store" })
      .then(function (res) {
        if (!res.ok) throw new Error("Không tìm thấy data.json (HTTP " + res.status + ")");
        return res.json();
      })
      .then(function (payload) {
        var parsed = parseGioHdJsonPayload(payload);
        gioHdCache.updatedAt = parsed.updatedAt;
        var note = "data.json" + (parsed.updatedAt ? " · " + parsed.updatedAt : "");
        gioHdIsLoading = false;
        finalizeGioHdRows(parsed.parsedRows, note);
      })
      .catch(function (err) {
        setGioHdMetaState("loading");
        if (statusEl) statusEl.textContent = "Lỗi data.json (" + err.message + "), đang tự chuyển sang Google Sheets...";
        syncSourcePillUI("sheet");
        loadGioHdFromSheet(true);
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
    setButtonState(document.getElementById("btnRefreshGioHd"), "reset");
    setGioHdMetaState("error");
    if (statusEl) statusEl.textContent = "Quá thời gian chờ Google Sheets (8s).";
  }, 8000);

  window[cbName] = function (resp) {
    if (finished) return;
    finished = true;
    clearTimeout(timeoutTimer);
    cleanup();

    if (!resp || resp.status !== "ok" || !resp.table || !resp.table.rows) {
      setButtonState(document.getElementById("btnRefreshGioHd"), "reset");
      setGioHdMetaState("error");
      if (statusEl) statusEl.textContent = "Lỗi đọc sheet CHECK NL.";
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
    setButtonState(document.getElementById("btnRefreshGioHd"), "reset");
    setGioHdMetaState("error");
    if (statusEl) statusEl.textContent = "Không thể kết nối Google Sheets.";
  };
  script.src = url;
  document.body.appendChild(script);
}

 function onSelectGioHdDate() {
   var sel = document.getElementById("gioHdReportDate");
   if (!sel) return;
   gioHdCache.selectedIdx = parseInt(sel.value, 10);
   applySelectedGioHdDate();
 }

 function stepGioHdDate(delta) {
   if (!gioHdCache.rows.length) return;
   var next = gioHdCache.selectedIdx + delta;
   if (next < 0) next = 0;
   if (next >= gioHdCache.rows.length) next = gioHdCache.rows.length - 1;
   gioHdCache.selectedIdx = next;
   applySelectedGioHdDate();
 }

 function selectGioHdRow(idx) {
   gioHdCache.selectedIdx = idx;
   applySelectedGioHdDate();
 }

 function applySelectedGioHdDate() {
   var rows = gioHdCache.rows;
   var idx = gioHdCache.selectedIdx;
   var row = rows[idx];
   if (!row) return;
   if (rows.length > 7 && idx < rows.length - 7 && !gioHdCache.showAllRows) {
     gioHdCache.showAllRows = true;
   }

   var sel = document.getElementById("gioHdReportDate");
   if (sel) sel.value = String(idx);
   var prevBtn = document.getElementById("btnPrevGioHdDate");
   var nextBtn = document.getElementById("btnNextGioHdDate");
   if (prevBtn) prevBtn.disabled = idx <= 0;
   if (nextBtn) nextBtn.disabled = idx >= rows.length - 1;

   syncGioHdLimitUI();
   renderGioHdCards();
   renderGioHdHorizon();
   renderGioHdTable();
   updateZaloPreview();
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
   }, 60);
 });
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
    let multiTypingStarted = false;

    let autoGeneratedRows = [];
    let latestOutputRows = [];
    let manualEditsMap = {};
    let activeEditTarget = null;
    let toastTimer = null;

    function showStatus(msg, isWarn) {
      var statusEl = document.getElementById("statusText");
      if (statusEl) statusEl.textContent = msg;

      var pop = document.getElementById("toastPopup");
      var msgEl = document.getElementById("toastMessage");
      var iconEl = document.getElementById("toastIcon");
      var progEl = document.getElementById("toastProgressBar");
      if (!pop || !msgEl) return;

      msgEl.textContent = msg;
      if (iconEl) iconEl.textContent = isWarn ? "⚠️" : "✅";
      pop.classList.toggle("warn", Boolean(isWarn));
      pop.classList.add("show");

      if (progEl) {
        progEl.classList.remove("animating");
        void progEl.offsetWidth;
        progEl.classList.add("animating");
      }

      if (toastTimer) clearTimeout(toastTimer);
      toastTimer = setTimeout(hideToastPopup, 4200);
    }

    function hideToastPopup() {
      var pop = document.getElementById("toastPopup");
      if (pop) pop.classList.remove("show");
    }

    function toggleExecBanner(bannerId, btnId) {
      const banner = document.getElementById(bannerId || "execBanner");
      const btn = document.getElementById(btnId || "btnToggleBanner");
      if (!banner || !btn) return;
      banner.classList.toggle("collapsed");
      btn.textContent = banner.classList.contains("collapsed") ? "Giới thiệu hệ thống ▼" : "Thu gọn ▲";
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

    function saveDraftToLocal() {
      try {
        var payload = {
          month: document.getElementById("monthSelect").value,
          year: document.getElementById("yearInput").value,
          sheet: document.getElementById("sheetInput").value,
          scGridData: scGridData
        };
        localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
      } catch (e) {}
    }

    function loadDraftFromLocal() {
      try {
        var raw = localStorage.getItem(STORAGE_KEY);
        if (!raw) return false;
        var parsed = JSON.parse(raw);
        if (parsed && parsed.scGridData) {
          if (parsed.month) document.getElementById("monthSelect").value = String(parsed.month);
          if (parsed.year) document.getElementById("yearInput").value = String(parsed.year);
          if (typeof syncMonthYearCrewPills === "function") syncMonthYearCrewPills();
          CREW_ORDER.forEach(function(name) {
            if (parsed.scGridData[name]) {
              for (var d = 1; d <= 31; d++) {
                scGridData[name][d] = parsed.scGridData[name][d] || "-";
              }
            }
          });
          return true;
        }
      } catch (e) {}
      return false;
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
      if (raw === "A " || raw === "a ") return "A ";
      var trimmed = String(raw || "").trim().toUpperCase();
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
      if (!name) return;
      var clean = normalizeShiftCode(code);
      scGridData[name][day] = clean;

      var container = document.getElementById("scGridContainer");
      if (!container) return;
      var td = container.querySelector('td.sc-cell[data-row="' + rIdx + '"][data-day="' + day + '"]');
      if (td) {
        var isSelected = td.classList.contains("sc-selected");
        td.className = "sc-cell " + getCellClass(clean) + (isSelected ? " sc-selected" : "");
        var inp = td.querySelector("input");
        if (inp) inp.value = clean === "-" ? "" : clean;
      }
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

      document.addEventListener("keydown", function(e) {
        if (e.key === "Escape" && activeBrush !== null) {
          e.preventDefault();
          var selectBtn = bar.querySelector('.brush-btn[data-brush=""]');
          if (selectBtn) selectBtn.click();
          showStatus("🖱️ Đã chuyển về chế độ Chọn vùng (Excel).", false);
          return;
        }

        if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z") {
          var editView = document.getElementById("ltViewXepLich");
          if (editView && !editView.classList.contains("active")) return;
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

      var isTouchBrushing = false;
      var paintInputAtPoint = function(clientX, clientY) {
        var el = document.elementFromPoint(clientX, clientY);
        var td = el ? el.closest("td.sc-cell") : null;
        if (!td) return;
        var r = parseInt(td.getAttribute("data-row"), 10);
        var d = parseInt(td.getAttribute("data-day"), 10);
        if (!isNaN(r) && !isNaN(d)) {
          setScCellValue(r, d, activeBrush);
          saveDraftToLocal();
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

      container.ontouchend = function() {
        isTouchBrushing = false;
        dragUndoSaved = false;
      };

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
            setScCellValue(rIdx, day, activeBrush);
            saveDraftToLocal();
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
            setScCellValue(rIdx, day, activeBrush);
            saveDraftToLocal();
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
      showStatus("🚩Đã dán sườn cứng vào bảng lưới và xuất lịch trực tự động!", false);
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
        : "🚩 ĐÃ CẬP NHẬT LỊCH TRỰC SHEET " + sheetName + " - THÁNG " + targetMonth + "/" + targetYear + " (" + numDays + " NGÀY)\n\n";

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
          var val = (rawCell === null || rawCell === undefined) ? "-" : String(rawCell).trim();
          schedule[name][d] = (d > numDays) ? "-" : (val === "" ? "-" : (String(rawCell) === "A " ? "A " : val));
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

      var resWrap = document.querySelector(".result-table-wrap");
      if (resWrap) {
        resWrap.addEventListener("scroll", closeQuickShiftPopover, { passive: true });
      }
      window.addEventListener("resize", closeQuickShiftPopover);
    }

    function openQuickShiftPopover(cellEl, rIdx, day) {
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
      renderResult(cloneRows(res.outputRows), res.numDays, m, y, res.reportText);
      document.getElementById("statusText").textContent =
        "🚩 Đã xuất lịch trực Tháng " + m + "/" + y + " (" + res.numDays + " ngày) chuẩn bảng màu.";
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
      document.getElementById("statusText").textContent = "⏳ Đang gửi dữ liệu lịch trực Tháng " + m + "/" + y + " vào sheet SC (A53:AF62)...";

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
        showStatus("🚩 Đã gửi dữ liệu lịch trực Tháng " + m + "/" + y + " vào sheet SC!A53:AF62 (tiêu đề tại ô F51)!", false);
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
      var oldText = btn.textContent;
      btn.disabled = true;
      btn.textContent = "⏳ Đang tạo .xlsx...";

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

        showStatus("📥 Đã tải xuống tệp Excel chuẩn Lich_Truc_Pilotboat_T" + m + "_" + y + ".xlsx với đầy đủ màu sắc!", false);
      } catch (err) {
        showStatus("⚠️ Lỗi khi xuất tệp .xlsx: " + err.message, true);
      } finally {
        btn.disabled = false;
        btn.textContent = oldText;
      }
    }

    function fetchQuickFromSheets() {
      var sheetName = "SC";
      document.getElementById("statusText").textContent = "⏳ Đang kết nối Google Sheets đọc sheet " + sheetName + "...";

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
          showStatus("🚩 Đã nạp sườn cứng nhanh từ sheet " + sheetName + " và xuất lịch thành công!", false);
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
      var doneMsg = "🚩 Đã copy 9 dòng lịch trực chuẩn (A12–AF20, giữ nguyên \"A \") vào clipboard!";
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

      var mLabel = document.getElementById("monthPillLabel");
      if (mLabel) mLabel.textContent = "Tháng " + mVal;
      var mMenu = document.getElementById("monthPillMenu");
      if (mMenu) {
        mMenu.querySelectorAll(".pill-item").forEach(function (btn) {
          var isSel = btn.getAttribute("data-val") === mVal;
          btn.classList.toggle("active", isSel);
          btn.querySelector(".pill-check").textContent = isSel ? "✓" : "";
        });
      }

      var yLabel = document.getElementById("yearPillLabel");
      if (yLabel) yLabel.textContent = "Năm " + yVal;
      var yMenu = document.getElementById("yearPillMenu");
      if (yMenu) {
        yMenu.querySelectorAll(".pill-item").forEach(function (btn) {
          var isSel = btn.getAttribute("data-val") === yVal;
          btn.classList.toggle("active", isSel);
          btn.querySelector(".pill-check").textContent = isSel ? "✓" : "";
        });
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
      var mMenu = document.getElementById("monthPillMenu");
      if (mMenu) {
        mMenu.innerHTML = "";
        for (var m = 1; m <= 12; m++) {
          (function (monthNum) {
            var btn = document.createElement("button");
            btn.type = "button";
            btn.className = "pill-item";
            btn.setAttribute("data-val", String(monthNum));
            btn.innerHTML = '<span class="pill-check"></span><span class="pill-item-title">Tháng ' + monthNum + '</span>';
            btn.onclick = function () {
              document.getElementById("monthSelect").value = String(monthNum);
              syncMonthYearCrewPills();
              closeAllPillDropdowns();
              saveDraftToLocal();
              renderScGrid();
              runSchedule();
            };
            mMenu.appendChild(btn);
          })(m);
        }
      }

      var yMenu = document.getElementById("yearPillMenu");
      if (yMenu) {
        yMenu.innerHTML = "";
        for (var y = 2025; y <= 2030; y++) {
          (function (yearNum) {
            var btn = document.createElement("button");
            btn.type = "button";
            btn.className = "pill-item";
            btn.setAttribute("data-val", String(yearNum));
            btn.innerHTML = '<span class="pill-check"></span><span class="pill-item-title">Năm ' + yearNum + '</span>';
            btn.onclick = function () {
              document.getElementById("yearInput").value = String(yearNum);
              syncMonthYearCrewPills();
              closeAllPillDropdowns();
              saveDraftToLocal();
              renderScGrid();
              runSchedule();
            };
            yMenu.appendChild(btn);
          })(y);
        }
      }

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

    initPage1PillMenus();

    document.getElementById("btnFetchQuick").addEventListener("click", fetchQuickFromSheets);
    document.getElementById("btnRun").addEventListener("click", function() { runSchedule(false); });
    document.getElementById("btnResetManual").addEventListener("click", resetManualEdits);
    document.getElementById("btnPushSheets").addEventListener("click", function() {
      openSlideConfirm({
        title: "🚀 Đẩy kết quả vào Google Sheets (SC)",
        desc: "Thao tác này sẽ ghi đè lịch trực mới lên vùng SC!A53:AF62 (tiêu đề ô F51). Trượt sang phải để xác nhận đẩy dữ liệu.",
        label: "Trượt để đẩy vào Google Sheets →",
        danger: false,
        onConfirm: pushResultToGoogleSheets
      });
    });
    document.getElementById("btnCopy9Rows").addEventListener("click", copyTsv9Rows);
    document.getElementById("btnExportExcel").addEventListener("click", exportResultToExcel);
    document.getElementById("btnSample").addEventListener("click", function() {
      openSlideConfirm({
        title: "🧹 Xóa trắng bảng sườn cứng",
        desc: "Toàn bộ ô trên bảng sườn cứng hiện tại sẽ được xóa trắng (vẫn có thể Hoàn tác bằng Cmd+Z). Trượt sang phải để xác nhận.",
        label: "Trượt để xóa trắng bảng →",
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

    /* === THEME (DARK MODE), SLIDING NAV INDICATOR & SLIDE-TO-CONFIRM === */
    var THEME_STORAGE_KEY = "pilotboat_theme";
    function applyPilotTheme(theme) {
      var isDark = theme === "dark";
      document.documentElement.setAttribute("data-theme", isDark ? "dark" : "light");
      var btn = document.getElementById("btnThemeToggle");
      if (btn) btn.textContent = isDark ? "☀️ Sáng" : "🌙 Tối";
      if (typeof positionGioHdBarLabels === "function") {
        requestAnimationFrame(positionGioHdBarLabels);
      }
    }
    function togglePilotTheme() {
      var cur = document.documentElement.getAttribute("data-theme") === "dark" ? "dark" : "light";
      var next = cur === "dark" ? "light" : "dark";
      try { localStorage.setItem(THEME_STORAGE_KEY, next); } catch (e) {}
      applyPilotTheme(next);
    }
    (function initPilotTheme() {
      var saved = "light";
      try { saved = localStorage.getItem(THEME_STORAGE_KEY) || "light"; } catch (e) {}
      applyPilotTheme(saved);
    })();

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

    var slideConfirmAction = null;
    function openSlideConfirm(opts) {
      var modal = document.getElementById("slideConfirmModal");
      var titleEl = document.getElementById("slideConfirmTitle");
      var descEl = document.getElementById("slideConfirmDesc");
      var trackEl = document.getElementById("slideConfirmTrack");
      var labelEl = document.getElementById("slideConfirmLabel");
      var thumbEl = document.getElementById("slideConfirmThumb");
      var fillEl = document.getElementById("slideConfirmFill");
      if (!modal || !trackEl || !thumbEl) {
        if (opts && typeof opts.onConfirm === "function") opts.onConfirm();
        return;
      }
      slideConfirmAction = opts && typeof opts.onConfirm === "function" ? opts.onConfirm : null;
      if (titleEl) titleEl.textContent = (opts && opts.title) || "Xác nhận thao tác";
      if (descEl) descEl.textContent = (opts && opts.desc) || "";
      if (labelEl) labelEl.textContent = (opts && opts.label) || "Trượt sang phải để xác nhận →";
      trackEl.classList.toggle("danger", Boolean(opts && opts.danger));
      thumbEl.style.left = "4px";
      if (fillEl) fillEl.style.width = "0px";
      modal.classList.add("show");
      setTimeout(function() { thumbEl.focus(); }, 30);
    }
    function closeSlideConfirm() {
      var modal = document.getElementById("slideConfirmModal");
      if (modal) modal.classList.remove("show");
      slideConfirmAction = null;
    }
    (function initSlideConfirm() {
      var modal = document.getElementById("slideConfirmModal");
      var track = document.getElementById("slideConfirmTrack");
      var thumb = document.getElementById("slideConfirmThumb");
      var fill = document.getElementById("slideConfirmFill");
      if (!modal || !track || !thumb) return;

      var dragging = false;
      var startX = 0;
      var maxDist = 0;
      var currentLeft = 4;

      function completeSlide() {
        dragging = false;
        var fn = slideConfirmAction;
        closeSlideConfirm();
        if (typeof fn === "function") fn();
      }
      function resetSlide() {
        dragging = false;
        thumb.style.transition = "left 0.2s ease";
        if (fill) fill.style.transition = "width 0.2s ease";
        thumb.style.left = "4px";
        if (fill) fill.style.width = "0px";
        setTimeout(function() {
          thumb.style.transition = "";
          if (fill) fill.style.transition = "";
        }, 210);
      }

      thumb.addEventListener("pointerdown", function(e) {
        dragging = true;
        startX = e.clientX;
        maxDist = Math.max(40, track.clientWidth - thumb.offsetWidth - 8);
        currentLeft = 4;
        thumb.setPointerCapture(e.pointerId);
      });
      thumb.addEventListener("pointermove", function(e) {
        if (!dragging) return;
        var dx = Math.min(maxDist, Math.max(0, e.clientX - startX));
        currentLeft = 4 + dx;
        thumb.style.left = currentLeft + "px";
        if (fill) fill.style.width = (currentLeft + thumb.offsetWidth / 2) + "px";
        if (dx >= maxDist * 0.92) {
          completeSlide();
        }
      });
      thumb.addEventListener("pointerup", function() {
        if (!dragging) return;
        resetSlide();
      });
      thumb.addEventListener("pointercancel", function() {
        if (!dragging) return;
        resetSlide();
      });
      thumb.addEventListener("keydown", function(e) {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          completeSlide();
        }
      });
      modal.addEventListener("click", function(e) {
        if (e.target === modal) closeSlideConfirm();
      });
      document.addEventListener("keydown", function(e) {
        if (e.key === "Escape" && modal.classList.contains("show")) closeSlideConfirm();
      });
    })();

    if ("serviceWorker" in navigator) {
      window.addEventListener("load", function() {
        navigator.serviceWorker.register("./sw.js").catch(function() {});
      });
    }

    /* =========================================================
       MODULE TAB CON "LỊCH TRỰC" (4 TẦNG — ĐỌC TỪ API getLichTruc)
       ========================================================= */
    var LT_CACHE_KEY = "pilotboat_lichtruc_cache_v1";
    var ltCache = {
      months: [],
      selectedMonthIdx: -1,
      selectedDay: 1,
      currentKey: "",
      updatedAt: "",
      compactCols: true,
      focusCrew: "",
      isLoading: false
    };

    function switchLichTrucSubtab(mode) {
      var isEdit = mode === "edit";
      var viewEl = document.getElementById("ltViewLichTruc");
      var editEl = document.getElementById("ltViewXepLich");
      var btnView = document.getElementById("subtabBtnLichTruc");
      var btnEdit = document.getElementById("subtabBtnXepLich");

      if (viewEl) viewEl.classList.toggle("active", !isEdit);
      if (editEl) editEl.classList.toggle("active", isEdit);
      if (btnView) {
        btnView.classList.toggle("active", !isEdit);
        btnView.setAttribute("aria-selected", isEdit ? "false" : "true");
      }
      if (btnEdit) {
        btnEdit.classList.toggle("active", isEdit);
        btnEdit.setAttribute("aria-selected", isEdit ? "true" : "false");
      }

      if (typeof closeQuickShiftPopover === "function") closeQuickShiftPopover();
      if (!isEdit && ltCache.months.length === 0 && !ltCache.isLoading) {
        loadLichTrucFromApi(false);
      }
    }

    function preserveShiftCode(raw) {
      if (raw === null || raw === undefined) return "-";
      var s = String(raw);
      if (s === "A " || s === "a ") return "A ";
      var t = s.trim();
      if (t === "" || t === "-") return "-";
      if (t.toUpperCase() === "A" && /\s+$/.test(s)) return "A ";
      return t.toUpperCase();
    }

    function parseMonthKey(keyStr) {
      var m = String(keyStr || "").trim().match(/^0*(\d{1,2})\/(\d{4})$/);
      if (!m) return null;
      return { month: parseInt(m[1], 10), year: parseInt(m[2], 10) };
    }

    function normalizeLichTrucPayload(payload) {
      var rawMonths = [];
      if (Array.isArray(payload.months)) {
        rawMonths = payload.months;
      } else if (payload.months && typeof payload.months === "object") {
        rawMonths = Object.keys(payload.months).map(function (k) {
          var obj = payload.months[k];
          if (obj && !obj.key) return Object.assign({ key: k }, obj);
          return obj;
        });
      }

      var normalizedMonths = rawMonths.map(function (m) {
        if (!m) return null;
        var keyStr = String(m.key || ((m.month && m.year) ? (m.month + "/" + m.year) : "")).trim();
        var parsedKey = parseMonthKey(keyStr);
        var monthNum = parseInt(m.month, 10) || (parsedKey ? parsedKey.month : 0);
        var yearNum = parseInt(m.year, 10) || (parsedKey ? parsedKey.year : 0);
        if (!monthNum || !yearNum) return null;
        if (!keyStr) keyStr = monthNum + "/" + yearNum;

        var numDays = parseInt(m.numDays, 10) || new Date(yearNum, monthNum, 0).getDate();
        var rawRows = [];
        if (Array.isArray(m.rows)) rawRows = m.rows;
        else if (Array.isArray(m.crew)) rawRows = m.crew;
        else if (Array.isArray(m.data)) rawRows = m.data;
        else if (m.schedule && typeof m.schedule === "object") {
          rawRows = Object.keys(m.schedule).map(function (n) {
            return { name: n, days: m.schedule[n] };
          });
        }

        var rows = rawRows.map(function (r) {
          if (!r) return null;
          var name = "";
          var dayMap = {};
          if (Array.isArray(r)) {
            name = String(r[0] || "").trim();
            for (var d = 1; d <= 31; d++) {
              dayMap[d] = preserveShiftCode(r[d]);
            }
          } else if (typeof r === "object") {
            name = String(r.name || r.crewName || r["Tên TV/Ngày Trực"] || r.ten || "").trim();
            if (Array.isArray(r.days)) {
              var hasNameFirst = r.days.length >= 32 && String(r.days[0] || "").trim() === name;
              for (var d2 = 1; d2 <= 31; d2++) {
                dayMap[d2] = preserveShiftCode(hasNameFirst ? r.days[d2] : r.days[d2 - 1]);
              }
            } else if (r.days && typeof r.days === "object") {
              for (var d3 = 1; d3 <= 31; d3++) {
                dayMap[d3] = preserveShiftCode(r.days[String(d3)]);
              }
            } else {
              for (var d4 = 1; d4 <= 31; d4++) {
                dayMap[d4] = preserveShiftCode(r[String(d4)]);
              }
            }
          }
          if (!name) return null;
          return { name: name, days: dayMap };
        }).filter(Boolean);

        rows.sort(function (a, b) {
          var ia = CREW_ORDER.indexOf(a.name);
          var ib = CREW_ORDER.indexOf(b.name);
          if (ia === -1 && ib === -1) return 0;
          if (ia === -1) return 1;
          if (ib === -1) return -1;
          return ia - ib;
        });

        return {
          key: keyStr,
          month: monthNum,
          year: yearNum,
          numDays: numDays,
          source: String(m.source || "archive").toLowerCase(),
          rows: rows
        };
      }).filter(Boolean);

      return {
        currentKey: String(payload.currentKey || (normalizedMonths[0] ? normalizedMonths[0].key : "")).trim(),
        updatedAt: String(payload.updatedAt || payload.updated_at || "").trim(),
        months: normalizedMonths
      };
    }

    function saveLichTrucCache(rawPayload) {
      try {
        localStorage.setItem(LT_CACHE_KEY, JSON.stringify(rawPayload));
      } catch (e) {}
    }

    function loadLichTrucCache() {
      try {
        var raw = localStorage.getItem(LT_CACHE_KEY);
        if (!raw) return null;
        var parsed = JSON.parse(raw);
        if (parsed && parsed.ok) return normalizeLichTrucPayload(parsed);
      } catch (e) {}
      return null;
    }

    function applyLtNormalizedData(data, statusLabel, keepSelection) {
      if (!data || !data.months || !data.months.length) return;
      var prevKey = (keepSelection && ltCache.months[ltCache.selectedMonthIdx])
        ? ltCache.months[ltCache.selectedMonthIdx].key
        : "";
      var prevDay = keepSelection ? ltCache.selectedDay : 0;

      ltCache.months = data.months;
      ltCache.currentKey = data.currentKey;
      ltCache.updatedAt = data.updatedAt;

      var idx = -1;
      if (prevKey) {
        idx = ltCache.months.findIndex(function (m) { return m.key === prevKey; });
      }
      if (idx === -1 && ltCache.currentKey) {
        idx = ltCache.months.findIndex(function (m) { return m.key === ltCache.currentKey; });
      }
      if (idx === -1) idx = 0;
      ltCache.selectedMonthIdx = idx;

      var selMonth = ltCache.months[idx];
      var now = new Date();
      if (prevDay >= 1 && prevDay <= selMonth.numDays) {
        ltCache.selectedDay = prevDay;
      } else if (selMonth.month === (now.getMonth() + 1) && selMonth.year === now.getFullYear()) {
        ltCache.selectedDay = Math.min(selMonth.numDays, now.getDate());
      } else {
        ltCache.selectedDay = 1;
      }

      populateLtMonthPill();
      renderLichTrucAll();

      var statusEl = document.getElementById("ltStatusText");
      if (statusEl && statusLabel) statusEl.textContent = statusLabel;
    }

    function loadLichTrucFromApi(forceRefresh) {
      if (ltCache.isLoading) return;
      var statusEl = document.getElementById("ltStatusText");
      var btn = document.getElementById("btnRefreshLt");
      var hadData = ltCache.months.length > 0;

      if (!hadData && !forceRefresh) {
        var cached = loadLichTrucCache();
        if (cached && cached.months.length > 0) {
          hadData = true;
          applyLtNormalizedData(
            cached,
            "📦 Đang hiện bản lưu tạm" + (cached.updatedAt ? " (" + cached.updatedAt + ")" : "") + " — đang đồng bộ mới...",
            false
          );
        }
      }

      ltCache.isLoading = true;
      if (forceRefresh) setButtonState(btn, "loading", "Đang tải...");
      if (statusEl && !hadData) {
        statusEl.textContent = "⏳ Đang đọc dữ liệu trực tiếp từ tab LichTruc...";
      }

      var controller = typeof AbortController !== "undefined" ? new AbortController() : null;
      var timer = controller ? setTimeout(function () { controller.abort(); }, 12000) : null;
      var url = WEB_APP_URL + "?action=getLichTruc&_t=" + Date.now();

      fetch(url, {
        method: "GET",
        cache: "no-store",
        signal: controller ? controller.signal : undefined
      })
        .then(function (res) {
          if (!res.ok) throw new Error("HTTP " + res.status);
          return res.json();
        })
        .then(function (payload) {
          if (!payload || !payload.ok) {
            throw new Error((payload && payload.error) ? payload.error : "API trả về dữ liệu không hợp lệ.");
          }
          var normalized = normalizeLichTrucPayload(payload);
          if (!normalized.months.length) {
            throw new Error("Không tìm thấy tháng dữ liệu nào trên tab LichTruc.");
          }
          saveLichTrucCache(payload);
          var note = "🚩 Đã đồng bộ " + normalized.months.length + " tháng từ tab LichTruc" +
            (normalized.updatedAt ? " • Cập nhật: " + normalized.updatedAt : "");
          applyLtNormalizedData(normalized, note, hadData);
          if (forceRefresh) {
            setButtonState(btn, "done", "Đã cập nhật");
            showStatus(note, false);
          }
        })
        .catch(function (err) {
          var msg = (err && err.name === "AbortError") ? "Quá thời gian chờ (12s)" : err.message;
          if (forceRefresh) setButtonState(btn, "reset");
          if (statusEl) {
            statusEl.textContent = hadData
              ? "⚠️ Không làm mới được (" + msg + "). Đang giữ dữ liệu gần nhất."
              : "⚠️ Lỗi tải tab LichTruc: " + msg;
          }
          if (!hadData) {
            var tc = document.getElementById("ltTableContainer");
            if (tc) {
              tc.innerHTML = '<div style="padding:14px; color:#b91c1c; font-weight:600;">⚠️ Chưa tải được dữ liệu LichTruc (' + escapeHtml(msg) + '). Vui lòng bấm nút Làm mới.</div>';
            }
          }
          if (forceRefresh) showStatus("⚠️ Lỗi tải tab LichTruc: " + msg, true);
        })
        .finally(function () {
          if (timer) clearTimeout(timer);
          ltCache.isLoading = false;
        });
    }

    function getSelectedLtMonth() {
      return ltCache.months[ltCache.selectedMonthIdx] || null;
    }

    function populateLtMonthPill() {
      var menu = document.getElementById("ltMonthPillMenu");
      if (!menu) return;
      menu.innerHTML = "";
      ltCache.months.forEach(function (m, idx) {
        var btn = document.createElement("button");
        btn.type = "button";
        btn.className = "pill-item";
        btn.setAttribute("data-idx", String(idx));
        var isLive = m.source === "live";
        var subText = isLive ? "Bảng hiện hành" : "Kho lưu trữ";
        btn.innerHTML =
          '<span class="pill-check"></span>' +
          '<span class="pill-item-text">' +
            '<span class="pill-item-title">Tháng ' + escapeHtml(m.key) + '</span>' +
            '<span class="pill-item-sub">' + subText + ' • ' + m.numDays + ' ngày</span>' +
          '</span>';
        btn.onclick = function () { selectLtMonth(idx); };
        menu.appendChild(btn);
      });
      syncLtMonthPillUI();
    }

    function syncLtMonthPillUI() {
      var m = getSelectedLtMonth();
      var labelEl = document.getElementById("ltMonthPillLabel");
      if (labelEl && m) labelEl.textContent = "Tháng " + m.key;
      var menu = document.getElementById("ltMonthPillMenu");
      if (menu) {
        menu.querySelectorAll(".pill-item").forEach(function (btn) {
          var isSel = parseInt(btn.getAttribute("data-idx"), 10) === ltCache.selectedMonthIdx;
          btn.classList.toggle("active", isSel);
          var chk = btn.querySelector(".pill-check");
          if (chk) chk.textContent = isSel ? "✓" : "";
        });
      }
    }

    function selectLtMonth(idx) {
      if (idx < 0 || idx >= ltCache.months.length) return;
      ltCache.selectedMonthIdx = idx;
      var m = ltCache.months[idx];
      var now = new Date();
      if (m.month === (now.getMonth() + 1) && m.year === now.getFullYear()) {
        ltCache.selectedDay = Math.min(m.numDays, now.getDate());
      } else {
        ltCache.selectedDay = Math.min(m.numDays, ltCache.selectedDay || 1);
      }
      closeAllPillDropdowns();
      syncLtMonthPillUI();
      renderLichTrucAll();
      var ltWrap = document.querySelector("#ltViewLichTruc .table-wrap");
      if (ltWrap) ltWrap.scrollLeft = 0;
    }

    function selectLtCrew(name) {
      ltCache.focusCrew = (ltCache.focusCrew === name && name !== "") ? "" : name;
      var m = getSelectedLtMonth();
      if (m) renderLtTable(m);
    }

    function toggleLtStatCols() {
      ltCache.compactCols = !ltCache.compactCols;
      var btn = document.getElementById("btnToggleLtCols");
      if (btn) {
        btn.textContent = ltCache.compactCols
          ? "↔ Hiện đủ bảng lịch trực"
          : "⇥ Thu gọn bảng lịch trực";
        btn.classList.toggle("active", !ltCache.compactCols);
      }
      var m = getSelectedLtMonth();
      if (m) renderLtTable(m);
      if (ltCache.compactCols) {
        var ltWrap = document.querySelector("#ltViewLichTruc .table-wrap");
        if (ltWrap) ltWrap.scrollLeft = 0;
      }
    }

    function selectLtDay(day) {
      var m = getSelectedLtMonth();
      if (!m) return;
      ltCache.selectedDay = Math.max(1, Math.min(m.numDays, day));
      renderLtTodayCards(m);
      renderLtTable(m);
    }

    function stepLtDay(delta) {
      var m = getSelectedLtMonth();
      if (!m) return;
      var next = Math.max(1, Math.min(m.numDays, ltCache.selectedDay + delta));
      if (next !== ltCache.selectedDay) {
        selectLtDay(next);
      }
    }

    function selectLtDayPreset(offsetDays) {
      if (!ltCache.months.length) return;
      var base = new Date();
      var target = new Date(base.getFullYear(), base.getMonth(), base.getDate() + offsetDays);
      var targetKey = (target.getMonth() + 1) + "/" + target.getFullYear();
      var idx = ltCache.months.findIndex(function (m) { return m.key === targetKey; });
      if (idx === -1) {
        showStatus("⚠️ Chưa có dữ liệu tháng " + targetKey + " trên tab LichTruc.", true);
        return;
      }
      ltCache.selectedMonthIdx = idx;
      ltCache.selectedDay = Math.min(ltCache.months[idx].numDays, target.getDate());
      syncLtMonthPillUI();
      renderLichTrucAll();
    }

    function shortCrewName(fullName) {
      return String(fullName || "").trim().split(/\s+/).slice(-2).join(" ");
    }

    function renderLtTodayCards(m) {
      var d = ltCache.selectedDay;
      var dateLbl = document.getElementById("ltTodayDateLabel");

      if (dateLbl) {
        dateLbl.textContent = "Ngày " + d + "/" + m.month + "/" + m.year;
      }
      var btnCopy = document.getElementById("btnCopyTomorrowLt");
      if (btnCopy) {
        btnCopy.textContent = "📋 Copy lịch " + d + "/" + m.month;
      }

      var ntMain = [], ntSub = [], vpList = [], crList = [], offList = [];
      m.rows.forEach(function (r) {
        var v = r.days[d] !== undefined ? r.days[d] : "-";
        var sName = shortCrewName(r.name);
        if (v === "NT") ntMain.push({ full: r.name, short: sName });
        else if (v === "A") ntSub.push({ full: r.name, short: sName });
        else if (v === "VP") vpList.push({ full: r.name, short: sName });
        else if (v === "CR") crList.push({ full: r.name, short: sName, sub: false });
        else if (v === "C") crList.push({ full: r.name, short: sName, sub: true });
        else if (v !== "-") offList.push({ full: r.name, short: sName, code: v });
      });

      var ntHtml = ntMain.map(function (p) {
        return '<span class="lt-chip chip-main chip-main-nt" title="' + escapeHtml(p.full + " — Trực chính Nha Trang (NT)") + '">NT: ' + escapeHtml(p.short) + '</span>';
      }).concat(ntSub.map(function (p) {
        return '<span class="lt-chip" title="' + escapeHtml(p.full + " — Trực phụ Nha Trang (A)") + '">A: ' + escapeHtml(p.short) + '</span>';
      })).join("") || '<span class="lt-empty-note">Chưa có dữ liệu</span>';

      var vpHtml = vpList.map(function (p) {
        return '<span class="lt-chip chip-main chip-main-vp" title="' + escapeHtml(p.full + " — Trực chính Vân Phong (VP)") + '">VP: ' + escapeHtml(p.short) + '</span>';
      }).join("") || '<span class="lt-empty-note">Trống</span>';

      var crHtml = crList.map(function (p) {
        var tag = p.sub ? "C: " : "CR: ";
        var cls = p.sub ? "lt-chip" : "lt-chip chip-main chip-main-cr";
        var note = p.sub ? " — Trực phụ Cam Ranh (C)" : " — Trực chính Cam Ranh (CR)";
        return '<span class="' + cls + '" title="' + escapeHtml(p.full + note) + '">' + tag + escapeHtml(p.short) + '</span>';
      }).join("") || '<span class="lt-empty-note">Trống</span>';

      var OFF_CHIP_MAP = {
        "NG": { lbl: "NG",   cls: "chip-off-ng", desc: "Nghỉ ca" },
        "A ": { lbl: "A dư", cls: "chip-off-a",  desc: "Nghỉ dư (\"A \")" },
        "V":  { lbl: "V",    cls: "chip-off-v",  desc: "Nghỉ tạm" },
        "SC": { lbl: "SC",   cls: "chip-off-sc", desc: "Sửa chữa" },
        "CT": { lbl: "CT",   cls: "chip-off-ct", desc: "Công tác" },
        "P":  { lbl: "P",    cls: "chip-off-p",  desc: "Phép" },
        "CĐ": { lbl: "CĐ",   cls: "chip-off-cd", desc: "Chế độ" },
        "B":  { lbl: "B",    cls: "chip-off-b",  desc: "Bệnh" },
        "H":  { lbl: "H",    cls: "chip-off-h",  desc: "Học/Họp" }
      };

      var offHtml = offList.map(function (p) {
        var meta = OFF_CHIP_MAP[p.code];
        var lbl = meta ? meta.lbl : p.code;
        var cls = meta ? ("lt-chip " + meta.cls) : "lt-chip";
        var tip = meta ? (p.full + " — " + meta.lbl + ": " + meta.desc) : (p.full + " — " + p.code);
        return '<span class="' + cls + '" title="' + escapeHtml(tip) + '">' + escapeHtml(lbl) + ': ' + escapeHtml(p.short) + '</span>';
      }).join("") || '<span class="lt-empty-note">Đủ quân số trực</span>';

      var grid = document.getElementById("ltTodayCards");
      if (grid) {
        grid.innerHTML =
          '<div class="lt-today-card card-nt">' +
            '<h3><span>🚤 Nha Trang (P08)</span><span>' + (ntMain.length + ntSub.length) + ' người</span></h3>' +
            '<div class="lt-chip-list">' + ntHtml + '</div>' +
          '</div>' +
          '<div class="lt-today-card card-vp">' +
            '<h3><span>🚤 Vân Phong (P07)</span><span>' + vpList.length + ' người</span></h3>' +
            '<div class="lt-chip-list">' + vpHtml + '</div>' +
          '</div>' +
          '<div class="lt-today-card card-cr">' +
            '<h3><span>🚤 Cam Ranh (P05)</span><span>' + crList.length + ' người</span></h3>' +
            '<div class="lt-chip-list">' + crHtml + '</div>' +
          '</div>' +
          '<div class="lt-today-card card-off">' +
            '<h3><span>🌙 Nghỉ / Khác</span><span>' + offList.length + ' người</span></h3>' +
            '<div class="lt-chip-list">' + offHtml + '</div>' +
          '</div>';
      }
    }

    function renderLtTable(m) {
      var container = document.getElementById("ltTableContainer");
      if (!container) return;
      container.style.padding = "0";

      var now = new Date();
      var isCurrentRealMonth = m.month === (now.getMonth() + 1) && m.year === now.getFullYear();
      var realToday = now.getDate();
      var focused = ltCache.focusCrew || "";

      var nonWorkCodes = ["NG", "P", "CĐ", "B", "H", "A ", "-"];
      var allTT = ["Huỳnh Kim Nhu", "Võ Trung Hải", "Nguyễn Văn Ninh", "Phan Duy Lâm"];
      var allMT = ["Hoàng Mạnh Cường", "Trương Quốc Đại Lộc", "Trần Văn Nghĩa", "Bùi Chí Trung"];

      var tblCls = ltCache.compactCols ? "lt-compact" : "";
      var html = '<table class="' + tblCls + '"><thead><tr><th>Tên TV/Ngày Trực</th>';
      for (var d = 1; d <= m.numDays; d++) {
        var hCls = ["day-head", "lt-day-clickable"];
        if (isWeekendDay(m.year, m.month, d)) hCls.push("weekend");
        if (isCurrentRealMonth && d === realToday) hCls.push("lt-col-today-head");
        if (d === ltCache.selectedDay) hCls.push("lt-col-sel-head");
        html += '<th class="' + hCls.join(" ") + '" onclick="selectLtDay(' + d + ')" title="Bấm để xem phân công ngày ' + d + '/' + m.month + '">' + d + '</th>';
      }
      if (!ltCache.compactCols) {
        html += '<th class="col-stat col-total-border">T</th>' +
          '<th class="col-stat">Ng</th>' +
          '<th class="col-stat">NT</th>' +
          '<th class="col-stat" title="Cộng gộp cả CR và C">CR</th>' +
          '<th class="col-stat">VP</th>' +
          '<th class="col-stat">SC</th>' +
          '<th class="col-stat">CT</th>' +
          '<th class="col-stat">P</th>' +
          '<th class="col-stat">CĐ</th>' +
          '<th class="col-stat">B</th>' +
          '<th class="col-stat">A</th>';
      }
      html += '</tr></thead><tbody>';

      m.rows.forEach(function (r) {
        var workDays = 0;
        var cntNG = 0, cntNT = 0, cntCR = 0, cntVP = 0, cntSC = 0, cntCT = 0, cntP = 0, cntCD = 0, cntB = 0, cntA = 0;

        var rowCls = [];
        if (focused && focused !== r.name) rowCls.push("row-dimmed");
        if (focused && focused === r.name) rowCls.push("row-focused");

        html += '<tr' + (rowCls.length ? ' class="' + rowCls.join(" ") + '"' : '') + '>' +
          '<td data-crew="' + escapeHtml(r.name) + '" title="Bấm để lọc riêng ' + escapeHtml(r.name) + '">' + escapeHtml(r.name) + '</td>';

        for (var d = 1; d <= m.numDays; d++) {
          var val = r.days[d] !== undefined ? r.days[d] : "-";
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
          var cCls = getCellClass(val);
          var tip = val === "A " ? 'Nghỉ dư ("A ")' : (val === "C" ? "Trực phụ CR" : val);
          html += '<td class="' + cCls + '" title="' + escapeHtml(r.name + " • Ngày " + d + ": " + tip) + '">' + escapeHtml(label) + '</td>';
        }

        if (!ltCache.compactCols) {
          html += '<td class="col-stat-bold col-total-border">' + workDays + '</td>' +
            '<td class="col-stat-bold">' + cntNG + '</td>' +
            '<td class="col-stat">' + cntNT + '</td>' +
            '<td class="col-stat">' + cntCR + '</td>' +
            '<td class="col-stat">' + cntVP + '</td>' +
            '<td class="col-stat">' + cntSC + '</td>' +
            '<td class="col-stat">' + cntCT + '</td>' +
            '<td class="col-stat">' + cntP + '</td>' +
            '<td class="col-stat">' + cntCD + '</td>' +
            '<td class="col-stat">' + cntB + '</td>' +
            '<td class="col-stat">' + cntA + '</td>';
        }
        html += '</tr>';
      });

      if (!ltCache.compactCols) {
      var c1 = [], c2 = [], c3 = [], c4 = [], c5 = [], c6 = [], c7 = [];
      var fullNtDays = 0, fullVpDays = 0, boostVpDays = 0;

      for (var d = 1; d <= m.numDays; d++) {
        var sNT = 0, sWorkNT = 0, sCaptNT = 0, sMtNT = 0, sVp = 0, sCaptVP = 0, sMtVP = 0;
        m.rows.forEach(function (r) {
          var v = r.days[d];
          if (v === "NT") sNT++;
          if (v === "NT" || v === "A") {
            sWorkNT++;
            if (allTT.indexOf(r.name) !== -1) sCaptNT++;
            if (allMT.indexOf(r.name) !== -1) sMtNT++;
          } else if (v === "A ") {
            sWorkNT++;
          }
          if (v === "VP") {
            sVp++;
            if (allTT.indexOf(r.name) !== -1) sCaptVP++;
            if (allMT.indexOf(r.name) !== -1) sMtVP++;
          }
        });
        c1.push(sNT);
        c2.push(sWorkNT);
        c3.push(sCaptNT);
        c4.push(sMtNT);
        c5.push(sCaptVP >= 1 ? "VP" : "!");
        c6.push(sMtVP >= 1 ? "VP" : "!");
        c7.push(sVp);

        if (sWorkNT >= 3) fullNtDays++;
        if (sVp >= 2) fullVpDays++;
        if (sVp >= 3) boostVpDays++;
      }

      var summaryDefs = [
        { label: "Trực CANO NT", arr: c1, total: "", badCheck: function (v) { return v !== 1; } },
        { label: "Trực Làm NT", arr: c2, total: fullNtDays, badCheck: function (v) { return v !== 3; } },
        { label: "Capt làm NT", arr: c3, total: "", badCheck: function (v) { return v < 1; } },
        { label: "Máy Trưởng làm NT", arr: c4, total: "", badCheck: function (v) { return v < 1; } },
        { label: "Capt trực VP", arr: c5, total: fullVpDays, vpRed: true, badCheck: function (v) { return v !== "VP"; } },
        { label: "Máy trực VP", arr: c6, total: fullVpDays, vpRed: true, badCheck: function (v) { return v !== "VP"; } },
        { label: "Số người trực VP", arr: c7, total: boostVpDays, badCheck: function (v) { return v !== 2; } }
      ];
      var emptySpan = 10;

      summaryDefs.forEach(function (def, sIdx) {
        var rCls = "summary-row" + (sIdx === 0 ? " summary-first" : "");
        html += '<tr class="' + rCls + '"><td>' + def.label + '</td>';
        def.arr.forEach(function (val, idx) {
          var clsArr = [];
          if (def.badCheck && def.badCheck(val)) clsArr.push("alert-bad");
          else if (def.vpRed) clsArr.push("cell-VP");
          html += '<td' + (clsArr.length ? ' class="' + clsArr.join(" ") + '"' : '') + '>' + val + '</td>';
        });
        html += '<td class="col-stat-bold col-total-border">' + def.total + '</td>' +
          '<td colspan="' + emptySpan + '" style="border: none; background: transparent;"></td>' +
          '</tr>';
      });
      }

      html += '</tbody></table>';
      container.innerHTML = html;

      container.querySelectorAll("tbody td:first-child[data-crew]").forEach(function (td) {
        td.addEventListener("click", function () {
          selectLtCrew(td.getAttribute("data-crew"));
        });
      });
    }

    function buildLtReportText(m) {
      var TT_NT = ["Huỳnh Kim Nhu", "Võ Trung Hải", "Nguyễn Văn Ninh"];
      var MT_NT = ["Trương Quốc Đại Lộc", "Hoàng Mạnh Cường"];
      var allTT = TT_NT.concat(["Phan Duy Lâm"]);
      var allMT = MT_NT.concat(["Trần Văn Nghĩa", "Bùi Chí Trung"]);
      var warnings = [];

      var schedMap = {};
      m.rows.forEach(function (r) { schedMap[r.name] = r.days; });

      for (var d = 1; d <= m.numDays; d++) {
        var vpPeople = Object.keys(schedMap).filter(function (n) { return schedMap[n][d] === "VP"; });
        if (!allTT.some(function (t) { return vpPeople.indexOf(t) !== -1; }) || !allMT.some(function (mt) { return vpPeople.indexOf(mt) !== -1; })) {
          warnings.push("[?] Ngày " + d + " (Vân Phong - VP): Thiếu định biên (hiện có: " + (vpPeople.map(shortCrewName).join(", ") || "trống") + ").");
        }

        var crPeople = Object.keys(schedMap).filter(function (n) { return schedMap[n][d] === "CR" || schedMap[n][d] === "C"; });
        var crHasTT = allTT.some(function (t) { return crPeople.indexOf(t) !== -1; });
        var crHasMT = allMT.some(function (mt) { return crPeople.indexOf(mt) !== -1; });
        var crCombo = crPeople.indexOf("Phan Duy Lâm") !== -1 && crPeople.indexOf("Lê Nguyễn Tiến Anh") !== -1;
        if (!((crHasTT && crHasMT) || crCombo)) {
          warnings.push("[?] Ngày " + d + " (Cam Ranh - CR): Thiếu định biên (hiện có: " + (crPeople.map(shortCrewName).join(", ") || "trống") + ").");
        }

        var ntMainList = Object.keys(schedMap).filter(function (n) { return schedMap[n][d] === "NT"; });
        if (ntMainList.length !== 1) {
          warnings.push("[?] Ngày " + d + " (Nha Trang - NT): Sai số lượng trực chính (" + ntMainList.length + " người).");
        }
        var ntPeople = Object.keys(schedMap).filter(function (n) { return schedMap[n][d] === "NT" || schedMap[n][d] === "A"; });
        if (!allTT.some(function (t) { return ntPeople.indexOf(t) !== -1; }) || !allMT.some(function (mt) { return ntPeople.indexOf(mt) !== -1; })) {
          warnings.push("[?] Ngày " + d + " (Nha Trang - NT): Thiếu TT hoặc MT trực.");
        }
        if (ntPeople.length < 3) {
          warnings.push("[?] Ngày " + d + " (Nha Trang - NT): Quân số dưới 3 người (" + ntPeople.length + " người).");
        }
      }

      var warningText = warnings.length
        ? warnings.map(function (w) { return "  + " + w; }).join("\n")
        : "- Cả 3 tuyến VP, CR (gộp C), NT đạt chuẩn định biên an toàn toàn tháng.";

      var statLines = m.rows.map(function (r) {
        var nt = 0, ng = 0, aSpace = 0, cr = 0, vp = 0;
        for (var d = 1; d <= m.numDays; d++) {
          var v = r.days[d];
          if (v === "NT") nt++;
          else if (v === "NG") ng++;
          else if (v === "A ") aSpace++;
          else if (v === "CR" || v === "C") cr++;
          else if (v === "VP") vp++;
        }
        return "- " + shortCrewName(r.name) + ": " + nt + " NT | " + ng + " NG | " + aSpace + ' "A " | ' + cr + " CR | " + vp + " VP";
      });

      var srcLabel = m.source === "live" ? "BẢNG HIỆN HÀNH" : "LƯU TRỮ";
      return "📋 LỊCH TRỰC THÁNG " + m.key + " (" + srcLabel + " • " + m.numDays + " NGÀY)\n\n" +
        "1. Kiểm tra chéo an toàn định biên:\n" +
        warningText + "\n\n" +
        "2. Thống kê công trực chính (NT), Nghỉ (NG), nghỉ dư (\"A \"), CR (gộp C) & VP:\n" +
        statLines.join("\n");
    }

    function renderLichTrucAll() {
      var m = getSelectedLtMonth();
      if (!m) return;

      var badge = document.getElementById("ltSourceBadge");
      if (badge) {
        var isLive = m.source === "live";
        badge.textContent = isLive ? "● Bảng hiện hành" : "📦 Lưu trữ";
        badge.classList.toggle("archive", !isLive);
      }
      var title = document.getElementById("ltHeadingTitle");
      if (title) {
        title.textContent = "LỊCH TRỰC CANO VP - NT - CR — THÁNG " + m.key + (m.source === "live" ? "" : " (LƯU TRỮ)");
      }
      renderLtTodayCards(m);
      renderLtTable(m);
      var reportBox = document.getElementById("ltReportBox");
      if (reportBox) {
        reportBox.innerHTML = formatScheduleReport(buildLtReportText(m));
      }
    }

    function copyLtTomorrowMessage() {
      if (!ltCache.months.length) {
        showStatus("⚠️ Chưa có dữ liệu lịch trực để copy.", true);
        return;
      }
      var targetMonth = getSelectedLtMonth();
      var targetDay = ltCache.selectedDay;
      if (!targetMonth || targetDay < 1 || targetDay > targetMonth.numDays) return;

      var ntMain = [], ntSub = [], vpList = [], crList = [], offList = [];
      targetMonth.rows.forEach(function (r) {
        var v = r.days[targetDay] !== undefined ? r.days[targetDay] : "-";
        var sName = shortCrewName(r.name);
        if (v === "NT") ntMain.push(sName);
        else if (v === "A") ntSub.push(sName);
        else if (v === "VP") vpList.push(sName);
        else if (v === "CR") crList.push(sName + " (CR)");
        else if (v === "C") crList.push(sName + " (C)");
        else if (v !== "-") offList.push(sName + " (" + (v === "A " ? "A dư" : v) + ")");
      });

      var lines = [
        "📅 LỊCH TRỰC NGÀY " + targetDay + "/" + targetMonth.month + "/" + targetMonth.year,
        "• NT (P08): " + (ntMain.length ? ("NT " + ntMain.join(", ")) : "-") + (ntSub.length ? (" | Phụ A: " + ntSub.join(", ")) : ""),
        "• VP (P07): " + (vpList.join(", ") || "-"),
        "• CR (P05): " + (crList.join(", ") || "-")
      ];
      if (offList.length) lines.push("• Nghỉ/Khác: " + offList.join(", "));
      var text = lines.join("\n");
      var doneMsg = "📋 Đã copy lịch trực ngày " + targetDay + "/" + targetMonth.month + "/" + targetMonth.year + " — Dán vào Zalo ngay!";

      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(function () {
          showStatus(doneMsg, false);
        }).catch(function () {
          var ta = document.createElement("textarea");
          ta.value = text;
          document.body.appendChild(ta);
          ta.select();
          document.execCommand("copy");
          document.body.removeChild(ta);
          showStatus(doneMsg, false);
        });
      } else {
        var ta = document.createElement("textarea");
        ta.value = text;
        document.body.appendChild(ta);
        ta.select();
        document.execCommand("copy");
        document.body.removeChild(ta);
        showStatus(doneMsg, false);
      }
    }
    function scrollToTopPilot() {
      var reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      window.scrollTo({
        top: 0,
        behavior: reduceMotion ? "auto" : "smooth"
      });
    }

    function updateScrollTopVisibility() {
      var btn = document.getElementById("btnScrollTop");
      var gioHdPage = document.getElementById("pageGioHD");
      var appShell = document.querySelector(".app-shell");
      if (!btn || !gioHdPage) return;
      var isAppVisible = !appShell || window.getComputedStyle(appShell).display !== "none";
      var isGioHdActive = gioHdPage.classList.contains("active") ||
        document.documentElement.getAttribute("data-init-tab") === "gio-hd";
      btn.classList.toggle("show", Boolean(isAppVisible && isGioHdActive && window.scrollY > 220));
    }

    (function initScrollTopBtn() {
      window.addEventListener("scroll", updateScrollTopVisibility, { passive: true });
      window.addEventListener("resize", updateScrollTopVisibility);
      updateScrollTopVisibility();
    })();
    initBrushToolbar();
    initQuickShiftPopover();
    initBlankScData();
    loadDraftFromLocal();
    renderScGrid();
    runSchedule();
