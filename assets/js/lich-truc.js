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
    var ltAutoResetTimer = null;

    function clearLtAutoReset() {
      if (ltAutoResetTimer) {
        clearTimeout(ltAutoResetTimer);
        ltAutoResetTimer = null;
      }
    }

    function findRealTodayLtMonthIdx() {
      var now = new Date();
      return ltCache.months.findIndex(function (m) {
        return isCurrentRealLtMonth(m, now);
      });
    }

    function isLtOnRealToday(m, day) {
      if (!m) return false;
      var now = new Date();
      return isCurrentRealLtMonth(m, now) && day === Math.min(m.numDays, now.getDate());
    }

    function resetLtToRealToday() {
      clearLtAutoReset();
      var idx = findRealTodayLtMonthIdx();
      if (idx === -1) return;
      var now = new Date();
      ltCache.selectedMonthIdx = idx;
      ltCache.selectedDay = Math.min(ltCache.months[idx].numDays, now.getDate());
      syncLtMonthPillUI();
      renderLichTrucAll();
    }

    function scheduleLtAutoReset() {
      clearLtAutoReset();
      var m = getSelectedLtMonth();
      if (isLtOnRealToday(m, ltCache.selectedDay)) return;
      if (findRealTodayLtMonthIdx() === -1) return;
      ltAutoResetTimer = setTimeout(function () {
        ltAutoResetTimer = null;
        resetLtToRealToday();
      }, 15000);
    }

    function switchLichTrucSubtab(mode) {
      var isEdit = mode === "edit";
      if (
        isEdit &&
        typeof canAccessPilotFeature === "function" &&
        !canAccessPilotFeature("xep-lich")
      ) {
        var viewElGuard = document.getElementById("ltViewLichTruc");
        var editElGuard = document.getElementById("ltViewXepLich");
        var btnViewGuard = document.getElementById("subtabBtnLichTruc");
        var btnEditGuard = document.getElementById("subtabBtnXepLich");
        if (viewElGuard) viewElGuard.classList.add("active");
        if (editElGuard) editElGuard.classList.remove("active");
        if (btnViewGuard) {
          btnViewGuard.classList.add("active");
          btnViewGuard.setAttribute("aria-selected", "true");
        }
        if (btnEditGuard) {
          btnEditGuard.classList.remove("active");
          btnEditGuard.setAttribute("aria-selected", "false");
        }
        if (typeof showPilotAccessDenied === "function") {
          showPilotAccessDenied("Xếp lịch trực");
        }
        return;
      }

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

    function isCurrentRealLtMonth(m, refDate) {
      if (!m) return false;
      var d = refDate || new Date();
      return m.month === (d.getMonth() + 1) && m.year === d.getFullYear();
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

      var now = new Date();
      var idx = -1;
      if (prevKey) {
        idx = ltCache.months.findIndex(function (m) { return m.key === prevKey; });
      }
      if (idx === -1) {
        idx = ltCache.months.findIndex(function (m) { return isCurrentRealLtMonth(m, now); });
      }
      if (idx === -1) {
        var nowTotal = now.getFullYear() * 12 + (now.getMonth() + 1);
        var bestIdx = -1;
        var bestDiff = Infinity;
        var bestIsPast = false;
        ltCache.months.forEach(function (m, i) {
          var mTotal = m.year * 12 + m.month;
          var diff = Math.abs(mTotal - nowTotal);
          var isPast = mTotal <= nowTotal;
          if (diff < bestDiff || (diff === bestDiff && isPast && !bestIsPast)) {
            bestDiff = diff;
            bestIdx = i;
            bestIsPast = isPast;
          }
        });
        idx = bestIdx;
      }
      if (idx === -1 && ltCache.currentKey) {
        idx = ltCache.months.findIndex(function (m) { return m.key === ltCache.currentKey; });
      }
      if (idx === -1) idx = 0;
      ltCache.selectedMonthIdx = idx;

      var selMonth = ltCache.months[idx];
      if (prevDay >= 1 && prevDay <= selMonth.numDays) {
        ltCache.selectedDay = prevDay;
      } else if (isCurrentRealLtMonth(selMonth, now)) {
        ltCache.selectedDay = Math.min(selMonth.numDays, now.getDate());
      } else {
        ltCache.selectedDay = 1;
      }

      populateLtMonthPill();
      renderLichTrucAll();

      var statusEl = document.getElementById("ltStatusText");
      if (statusEl && statusLabel) statusEl.textContent = statusLabel;
    }

    function setLtSyncDotState(mode) {
      var dot = document.getElementById("ltSyncDot");
      if (!dot) return;
      dot.classList.remove("is-loading", "is-error");
      if (mode === "loading") dot.classList.add("is-loading");
      else if (mode === "error") dot.classList.add("is-error");
    }

    function loadLichTrucFromApi(forceRefresh) {
      if (ltCache.isLoading) return;
      if (forceRefresh) clearLtAutoReset();
      var statusEl = document.getElementById("ltStatusText");
      var btn = document.getElementById("btnRefreshLt");
      var hadData = ltCache.months.length > 0;

      if (!hadData && !forceRefresh) {
        var cached = loadLichTrucCache();
        if (cached && cached.months.length > 0) {
          hadData = true;
          applyLtNormalizedData(
            cached,
            "Đang hiện bản lưu tạm" + (cached.updatedAt ? " (" + cached.updatedAt + ")" : "") + " — đang đồng bộ mới...",
            false
          );
        }
      }

      ltCache.isLoading = true;
      setLtSyncDotState("loading");
      if (forceRefresh) setButtonState(btn, "loading", "Đang tải...");
      if (statusEl && !hadData) {
        statusEl.textContent = "Đang đọc dữ liệu trực tiếp từ tab LichTruc...";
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
          var note = "Đã đồng bộ từ tab LichTruc" +
            (normalized.updatedAt ? " • Cập nhật: " + normalized.updatedAt : "");
          setLtSyncDotState("ok");
          applyLtNormalizedData(normalized, note, false);
          if (forceRefresh) {
            clearLtAutoReset();
            setButtonState(btn, "done", "Đã cập nhật");
            showStatus(note, false);
          }
        })
        .catch(function (err) {
          var msg = (err && err.name === "AbortError") ? "Quá thời gian chờ (12s)" : err.message;
          setLtSyncDotState("error");
          if (forceRefresh) setButtonState(btn, "reset");
          if (statusEl) {
            statusEl.textContent = hadData
              ? "Không làm mới được (" + msg + "). Đang giữ dữ liệu gần nhất."
              : "Lỗi tải tab LichTruc: " + msg;
          }
          if (!hadData) {
            var tc = document.getElementById("ltTableContainer");
            if (tc) {
              tc.innerHTML = '<div style="padding:14px; color:#b91c1c; font-weight:600;">Chưa tải được dữ liệu LichTruc (' + escapeHtml(msg) + '). Vui lòng bấm nút Làm mới.</div>';
            }
          }
          if (forceRefresh) showStatus("Lỗi tải tab LichTruc: " + msg, true);
        })
        .finally(function () {
          if (timer) clearTimeout(timer);
          ltCache.isLoading = false;
        });
    }

    function getSelectedLtMonth() {
      return ltCache.months[ltCache.selectedMonthIdx] || null;
    }

    function toggleLtMonthMenu(ev) {
      if (ev && ev.stopPropagation) ev.stopPropagation();
      var dd = document.getElementById("ltMonthDropdown");
      var trig = document.getElementById("ltMonthDdTrigger");
      if (!dd) return;
      var willOpen = !dd.classList.contains("open");
      if (typeof closeAllPillDropdowns === "function") closeAllPillDropdowns();
      dd.classList.toggle("open", willOpen);
      if (trig) trig.setAttribute("aria-expanded", willOpen ? "true" : "false");
    }

    function closeLtMonthMenu() {
      var dd = document.getElementById("ltMonthDropdown");
      var trig = document.getElementById("ltMonthDdTrigger");
      if (dd) dd.classList.remove("open");
      if (trig) trig.setAttribute("aria-expanded", "false");
    }

    function populateLtMonthPill() {
      var menu = document.getElementById("ltMonthPillMenu");
      if (!menu) return;
      menu.innerHTML = "";
      ltCache.months.forEach(function (m, idx) {
        var btn = document.createElement("button");
        btn.type = "button";
        var isLive = isCurrentRealLtMonth(m);
        btn.className = "month-dd-item" + (isLive ? " is-current" : "");
        btn.setAttribute("data-idx", String(idx));
        var subText = isLive ? "Bảng hiện hành" : "Kho lưu trữ";
        btn.innerHTML =
          '<span class="month-dd-check"></span>' +
          '<div>' +
            '<div class="month-dd-title">Tháng ' + escapeHtml(m.key) + '</div>' +
            '<div class="month-dd-meta">' + subText + ' • ' + m.numDays + ' ngày</div>' +
          '</div>';
        btn.onclick = function () { selectLtMonth(idx); };
        menu.appendChild(btn);
      });
      syncLtMonthPillUI();
    }

    function syncLtMonthPillUI() {
      var m = getSelectedLtMonth();
      var labelEl = document.getElementById("ltMonthPillLabel");
      if (labelEl && m) labelEl.textContent = "Tháng " + m.key;
      var dotEl = document.getElementById("ltMonthDdDot");
      if (dotEl) dotEl.style.display = (m && isCurrentRealLtMonth(m)) ? "inline-block" : "none";
      var menu = document.getElementById("ltMonthPillMenu");
      if (menu) {
        menu.querySelectorAll(".month-dd-item").forEach(function (btn) {
          var isSel = parseInt(btn.getAttribute("data-idx"), 10) === ltCache.selectedMonthIdx;
          btn.classList.toggle("is-selected", isSel);
          var chk = btn.querySelector(".month-dd-check");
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
      clearLtAutoReset();
      closeLtMonthMenu();
      if (typeof closeAllPillDropdowns === "function") closeAllPillDropdowns();
      syncLtMonthPillUI();
      renderLichTrucAll();
      var ltWrap = document.querySelector("#ltViewLichTruc .table-wrap");
      if (ltWrap) ltWrap.scrollLeft = 0;
    }

    function selectLtMonthAndDay(idx, day) {
      if (idx < 0 || idx >= ltCache.months.length) return;
      ltCache.selectedMonthIdx = idx;
      var m = ltCache.months[idx];
      ltCache.selectedDay = Math.max(1, Math.min(m.numDays, day));
      closeLtMonthMenu();
      syncLtMonthPillUI();
      renderLichTrucAll();
      if (isLtOnRealToday(m, ltCache.selectedDay)) clearLtAutoReset();
      else scheduleLtAutoReset();
    }

    function selectLtCrew(name) {
      ltCache.focusCrew = (ltCache.focusCrew === name && name !== "") ? "" : name;
      var m = getSelectedLtMonth();
      if (m) renderLtTable(m);
    }

    function toggleLtStatCols() {
      ltCache.compactCols = !ltCache.compactCols;
      var btn = document.getElementById("btnToggleLtCols");
      var lbl = document.getElementById("btnToggleLtColsLabel");
      if (lbl) {
        lbl.textContent = ltCache.compactCols
          ? "Hiện đủ bảng lịch trực"
          : "Thu gọn bảng lịch trực";
      }
      if (btn) {
        btn.setAttribute("aria-expanded", ltCache.compactCols ? "false" : "true");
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
      if (isLtOnRealToday(m, ltCache.selectedDay)) clearLtAutoReset();
      else scheduleLtAutoReset();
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

    function ltStationIconSvg(vId) {
      if (vId === "P05") {
        return '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
          '<path d="M12 17h8l1.5 18h-11L12 17z" fill="var(--vc-fill)" stroke="none"/>' +
          '<path d="M13 13a3 3 0 0 1 6 0v3h-6v-3z"/>' +
          '<path d="M16 8.5V10M11.5 16h9M12.5 16l-1.5 17M19.5 16l1.5 17"/>' +
          '<path d="M12.2 22h7.6M11.6 27.5h8.8"/>' +
          '<path d="M15 29.5h2v3.5h-2z"/>' +
          '<path d="M23.5 11.5l5-1.5M23.5 14.5l5 1.5"/>' +
          '<path d="M5 33c3-2 7-1.5 10 0.5 3.5 2 6 2 8.5 3.5"/>' +
          '<path d="M5 38c3 0 6-1 9 0.5"/>' +
          '<path d="M21 24.5c3-2.5 6.5-2.5 10-0.5 3-2.5 6.5-3.5 12-1.5"/>' +
          '<path d="M31 28.5c3-3 7-4 12-3.5"/>' +
          '<path d="M26 32.5c1.5 1 3 1 4.5 0s3-1 4.5 0M34 36.5c1.5 1 3 1 4.5 0s3-1 4.5 0M24 38.5c1.5 1 3 1 4.5 0"/>' +
        '</svg>';
      }
      if (vId === "P07") {
        return '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
          '<path d="M5 18c3-3 6-4.5 9-2.5 3 2 5.5 0.5 9 3.5H5v-1z" fill="var(--vc-fill)"/>' +
          '<path d="M5 35c5 1.5 9 4 14 7H5v-7z" fill="var(--vc-fill)"/>' +
          '<path d="M30 24c4-3 8-3.5 13-3v5.5H30V24z" fill="var(--vc-fill)"/>' +
          '<path d="M35.5 14h3l1 8.5h-5l1-8.5z"/>' +
          '<path d="M37 10.5v1.5M34.5 14h5M35.5 12h3"/>' +
          '<path d="M13.5 29.5h15.5l-2 4.5H15l-1.5-4.5z" fill="var(--vc-fill)"/>' +
          '<path d="M15 29.5v-4.5h3.5v4.5M16.8 25v-1.8M20.5 29.5v-3h6.5v3"/>' +
          '<path d="M12.5 35.5c2 1 4 1 6 0s4-1 6 0 4 1 6 0"/>' +
          '<path d="M28 39.5c1.8 0.9 3.6 0.9 5.4 0s3.6-0.9 5.4 0"/>' +
        '</svg>';
      }
      return '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
        '<path d="M24 8l3.5 6.5h-7L24 8z" fill="var(--vc-fill)"/>' +
        '<path d="M19.5 14.5h9l1.5 5.5h-12l1.5-5.5z"/>' +
        '<path d="M14.5 34c0-7.5 3-13.5 9.5-15.5 6.5 2 9.5 8 9.5 15.5" fill="var(--vc-fill)"/>' +
        '<path d="M14.5 34V22l3.5 3M33.5 34V22l-3.5 3"/>' +
        '<path d="M20.5 34v-7.5c0-2.5 1.5-4.5 3.5-5.5 2 1 3.5 3 3.5 5.5V34"/>' +
        '<path d="M24 25.5V34"/>' +
        '<path d="M10 36.5c2.2 1.2 4.5 1.2 6.8 0s4.6-1.2 7.2 0 4.6 1.2 7.2 0 4.6-1.2 6.8 0"/>' +
      '</svg>';
    }

    function ltSvgCopy(size) {
      var s = size || 12.5;
      return '<svg width="' + s + '" height="' + s + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>';
    }

    function ltSvgMoon() {
      return '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>';
    }

    function getLtCrewRoleTitle(fullName) {
      if (fullName === "Phan Duy Lâm") return "Thuyền trưởng (Kiêm MT)";
      if (typeof CREW_ROLES !== "undefined" && CREW_ROLES && CREW_ROLES[fullName]) {
        return CREW_ROLES[fullName];
      }
      return "";
    }

    function checkLtVesselReady(vId, crewList) {
      if (!crewList || !crewList.length) {
        return { ok: false, label: "▲ TRỐNG" };
      }
      var allTT = ["Huỳnh Kim Nhu", "Võ Trung Hải", "Nguyễn Văn Ninh", "Phan Duy Lâm"];
      var allMT = ["Hoàng Mạnh Cường", "Trương Quốc Đại Lộc", "Trần Văn Nghĩa", "Bùi Chí Trung"];
      var hasTT = crewList.some(function (c) {
        return allTT.indexOf(c.full) !== -1 || getLtCrewRoleTitle(c.full).indexOf("Thuyền trưởng") !== -1;
      });
      var hasMT = crewList.some(function (c) {
        if (allMT.indexOf(c.full) !== -1) return true;
        if (getLtCrewRoleTitle(c.full).indexOf("Máy trưởng") !== -1) return true;
        if (vId === "P05" && c.full === "Phan Duy Lâm") return true;
        return false;
      });
      if (hasTT && hasMT) return { ok: true, label: "● SẴN SÀNG" };
      if (!hasTT && !hasMT) return { ok: false, label: "▲ THIẾU TT/MT" };
      return { ok: false, label: !hasTT ? "▲ THIẾU TT" : "▲ THIẾU MT" };
    }

    function pad2Lt(n) {
      return n < 10 ? ("0" + n) : String(n);
    }

    function getLtWeekdayInfo(year, month, day) {
      var dt = new Date(year, month - 1, day);
      var dow = dt.getDay();
      var shortLabels = ["CN", "T2", "T3", "T4", "T5", "T6", "T7"];
      var fullLabels = ["Chủ nhật", "Thứ 2", "Thứ 3", "Thứ 4", "Thứ 5", "Thứ 6", "Thứ 7"];
      return {
        dow: dow,
        wd: shortLabels[dow],
        weekday: fullLabels[dow],
        weekend: dow === 0 || dow === 6
      };
    }

    function renderLtDayPills(m) {
      var wrap = document.getElementById("ltDayPills");
      var now = new Date();
      var realDay = now.getDate();
      var realMonth = now.getMonth() + 1;
      var realYear = now.getFullYear();

      if (!wrap) return;
      var selDate = new Date(m.year, m.month - 1, ltCache.selectedDay);
      var dow = selDate.getDay();
      var mondayOffset = dow === 0 ? -6 : (1 - dow);
      var html = "";

      for (var i = 0; i < 7; i++) {
        var dt = new Date(m.year, m.month - 1, ltCache.selectedDay + mondayOffset + i);
        var dy = dt.getDate();
        var dm = dt.getMonth() + 1;
        var dyr = dt.getFullYear();
        var wInfo = getLtWeekdayInfo(dyr, dm, dy);
        var isSameMonth = (dm === m.month && dyr === m.year);
        var isSelected = isSameMonth && dy === ltCache.selectedDay;
        var isRealToday = (dy === realDay && dm === realMonth && dyr === realYear);
        var shortDate = pad2Lt(dy) + "/" + pad2Lt(dm);
        var fullDate = pad2Lt(dy) + "/" + pad2Lt(dm) + "/" + dyr;

        var cls = ["day-pill"];
        if (isSelected) cls.push("active");
        if (wInfo.weekend) cls.push("is-weekend");
        if (isRealToday) cls.push("is-today-pill");

        var onclickAttr = "";
        var disabledAttr = "";
        if (isSameMonth) {
          onclickAttr = ' onclick="selectLtDay(' + dy + ')"';
        } else {
          cls.push("is-other-month");
          var otherIdx = ltCache.months.findIndex(function (mm) {
            return mm.month === dm && mm.year === dyr;
          });
          if (otherIdx !== -1) {
            onclickAttr = ' onclick="selectLtMonthAndDay(' + otherIdx + ', ' + dy + ')"';
          } else {
            disabledAttr = " disabled";
          }
        }

        html += '<button type="button" class="' + cls.join(" ") + '"' + onclickAttr + disabledAttr +
          ' title="' + escapeHtml(wInfo.weekday + ", " + fullDate) + '">' +
          '<small>' + wInfo.wd + (isRealToday ? " · Nay" : "") + '</small>' +
          '<b>' + shortDate + '</b>' +
        '</button>';
      }
      wrap.innerHTML = html;
    }

    function collectLtDayGroups(m, d) {
      var p05List = [], p07List = [], p08List = [], offList = [];
      m.rows.forEach(function (r) {
        var v = r.days[d] !== undefined ? r.days[d] : "-";
        var sName = shortCrewName(r.name);
        if (v === "CR") p05List.push({ full: r.name, short: sName, code: "CR", primary: true });
        else if (v === "C") p05List.push({ full: r.name, short: sName, code: "C", primary: false });
        else if (v === "VP") p07List.push({ full: r.name, short: sName, code: "VP", primary: true });
        else if (v === "NT") p08List.push({ full: r.name, short: sName, code: "NT", primary: true });
        else if (v === "A") p08List.push({ full: r.name, short: sName, code: "A", primary: false });
        else if (v !== "-") offList.push({ full: r.name, short: sName, code: v });
      });

      var primaryFirst = function (a, b) {
        return (b.primary ? 1 : 0) - (a.primary ? 1 : 0);
      };
      p05List.sort(primaryFirst);
      p08List.sort(primaryFirst);

      return {
        vessels: [
          { id: "P05", port: "Cam Ranh",  hull: "P05", crew: p05List },
          { id: "P07", port: "Vân Phong", hull: "P07", crew: p07List },
          { id: "P08", port: "Nha Trang", hull: "P08", crew: p08List }
        ],
        off: offList
      };
    }

    function renderLtTodayCards(m) {
      var d = ltCache.selectedDay;
      renderLtDayPills(m);

      var shortDate = pad2Lt(d) + "/" + pad2Lt(m.month);
      var btnCopy = document.getElementById("btnCopyTomorrowLt");
      if (btnCopy) {
        var btnHtml = ltSvgCopy(13) + " Copy lịch " + shortDate;
        btnCopy.innerHTML = btnHtml;
        btnCopy.dataset.orig = btnHtml;
        btnCopy.classList.remove("btn-copied");
      }

      var groups = collectLtDayGroups(m, d);
      var onDutyCount = groups.vessels.reduce(function (acc, v) { return acc + v.crew.length; }, 0);
      var totalCrew = m.rows.length;
      var statBadge = document.getElementById("ltStatBadge");
      if (statBadge) {
        statBadge.innerHTML =
          'TRỰC <b class="stat-on">' + onDutyCount + '/' + totalCrew + '</b> · NGHỈ <b class="stat-off">' + groups.off.length + '</b>';
      }

      var grid = document.getElementById("ltTodayCards");
      if (grid) {
        grid.innerHTML = groups.vessels.map(function (v) {
          var rd = checkLtVesselReady(v.id, v.crew);
          var rowsHtml = v.crew.map(function (c) {
            var roleTitle = getLtCrewRoleTitle(c.full);
            var roleHtml = roleTitle ? ('<div class="crew-role-sub">' + escapeHtml(roleTitle) + '</div>') : '';
            var shiftLbl = c.primary ? "Trực chính" : "Hỗ trợ";
            return '<div class="crew-item-v4' + (c.primary ? ' is-primary' : '') + '" title="' + escapeHtml(c.full + ' (' + c.code + ')') + '">' +
              '<div class="crew-item-left">' +
                '<span class="crew-code-box">' + escapeHtml(c.code) + '</span>' +
                '<div class="crew-name-stack">' +
                  '<div class="crew-name-main">' + escapeHtml(c.short) + '</div>' +
                  roleHtml +
                '</div>' +
              '</div>' +
              '<span class="crew-shift-lbl">' + shiftLbl + '</span>' +
            '</div>';
          }).join("") || '<div class="ob-crew-empty">Chưa có phân công</div>';

          return '<article class="ob-card" data-v="' + v.id + '">' +
            '<div class="ob-card-head">' +
              '<div class="ob-head-left">' +
                '<div class="station-emblem">' + ltStationIconSvg(v.id) + '</div>' +
                '<div style="min-width:0;">' +
                  '<div class="ob-vessel-title">' + escapeHtml(v.port) + '</div>' +
                  '<div class="ob-vessel-sub">' + v.hull + ' · ' + v.crew.length + ' THUYỀN VIÊN</div>' +
                '</div>' +
              '</div>' +
              '<div class="ob-head-right">' +
                '<span class="ob-readiness' + (rd.ok ? '' : ' warn') + '">' + rd.label + '</span>' +
                '<button type="button" class="btn btn-copy-head" onclick="copyLtVesselMessage(\'' + v.id + '\', this)" title="Copy lịch ' + escapeHtml(v.port) + ' (' + v.hull + ')">' + ltSvgCopy(11.5) + ' Copy</button>' +
              '</div>' +
            '</div>' +
            '<div class="ob-crew-table">' + rowsHtml + '</div>' +
          '</article>';
        }).join("");
      }

      var OFF_DESC_MAP = {
        "NG": { lbl: "NG",   desc: "Nghỉ ca" },
        "A ": { lbl: "A dư", desc: 'Nghỉ dư ("A ")' },
        "V":  { lbl: "V",    desc: "Nghỉ tạm" },
        "SC": { lbl: "SC",   desc: "Sửa chữa" },
        "CT": { lbl: "CT",   desc: "Công tác" },
        "P":  { lbl: "P",    desc: "Phép" },
        "CĐ": { lbl: "CĐ",   desc: "Chế độ" },
        "B":  { lbl: "B",    desc: "Bệnh" },
        "H":  { lbl: "H",    desc: "Học/Họp" }
      };

      var offDock = document.getElementById("ltOffDock");
      if (offDock) {
        var offChipsHtml = groups.off.map(function (p) {
          var meta = OFF_DESC_MAP[p.code];
          var lbl = meta ? meta.lbl : p.code;
          var tip = meta ? (p.full + " — " + meta.lbl + ": " + meta.desc) : (p.full + " — " + p.code);
          return '<span class="off-chip" title="' + escapeHtml(tip) + '">' + escapeHtml(lbl) + ': ' + escapeHtml(p.short) + '</span>';
        }).join("") || '<span class="off-empty">Đủ quân số trực</span>';

        offDock.innerHTML =
          '<span class="off-title">' + ltSvgMoon() + ' Nghỉ / Dự phòng (' + groups.off.length + '):</span>' +
          offChipsHtml;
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

      var srcLabel = isCurrentRealLtMonth(m) ? "BẢNG HIỆN HÀNH" : "LƯU TRỮ";
      return "📋 LỊCH TRỰC THÁNG " + m.key + " (" + srcLabel + " • " + m.numDays + " NGÀY)\n\n" +
        "1. Kiểm tra chéo an toàn định biên:\n" +
        warningText + "\n\n" +
        "2. Thống kê công trực chính (NT), Nghỉ (NG), nghỉ dư (\"A \"), CR (gộp C) & VP:\n" +
        statLines.join("\n");
    }

    function renderLichTrucAll() {
      var m = getSelectedLtMonth();
      if (!m) return;

      var isLive = isCurrentRealLtMonth(m);
      var badge = document.getElementById("ltSourceBadge");
      if (badge) {
        badge.innerHTML = '<span class="live-dot"></span>' + (isLive ? "Bảng hiện hành" : "Kho lưu trữ");
        badge.classList.toggle("archive", !isLive);
      }
      var title = document.getElementById("ltHeadingTitle");
      if (title) {
        title.textContent = "LỊCH TRỰC CANO VP - NT - CR — THÁNG " + m.key + (isLive ? "" : " (LƯU TRỮ)");
      }
      renderLtTodayCards(m);
      renderLtTable(m);
      var reportBox = document.getElementById("ltReportBox");
      if (reportBox) {
        reportBox.innerHTML = formatScheduleReport(buildLtReportText(m));
      }
    }

    function ltCopyPlainText(text, doneMsg, btnEl) {
      var onCopied = function () {
        if (btnEl) ltFlashCopyBtn(btnEl);
        if (doneMsg) showStatus(doneMsg, false);
      };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(onCopied).catch(function () {
          ltFallbackCopyText(text);
          onCopied();
        });
      } else {
        ltFallbackCopyText(text);
        onCopied();
      }
    }

    function ltFallbackCopyText(text) {
      var ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand("copy"); } catch (e) {}
      document.body.removeChild(ta);
    }

    function ltFlashCopyBtn(btn) {
      if (!btn) return;
      if (!btn.dataset.orig) btn.dataset.orig = btn.innerHTML;
      btn.classList.add("btn-copied");
      btn.innerHTML = "✓ Đã copy";
      clearTimeout(btn._ltCopyTimer);
      btn._ltCopyTimer = setTimeout(function () {
        btn.classList.remove("btn-copied");
        if (btn.dataset.orig) btn.innerHTML = btn.dataset.orig;
      }, 1400);
    }

    function copyLtVesselMessage(vId, btnEl) {
      if (!ltCache.months.length) {
        showStatus("⚠️ Chưa có dữ liệu lịch trực để copy.", true);
        return;
      }
      var m = getSelectedLtMonth();
      var d = ltCache.selectedDay;
      if (!m || d < 1 || d > m.numDays) return;
      var groups = collectLtDayGroups(m, d);
      var v = groups.vessels.find(function (item) { return item.id === vId; });
      if (!v) return;
      var shortDate = pad2Lt(d) + "/" + pad2Lt(m.month);
      var lines = [v.port + " (" + v.hull + ") — " + shortDate + ":"];
      if (v.crew.length) {
        v.crew.forEach(function (c) {
          lines.push("- " + c.code + ": " + c.short);
        });
      } else {
        lines.push("- Trống");
      }
      var doneMsg = "📋 Đã copy " + v.port + " (" + v.hull + ") ngày " + shortDate + " — Dán vào Zalo ngay!";
      ltCopyPlainText(lines.join("\n"), doneMsg, btnEl);
    }

    function copyLtTomorrowMessage() {
      if (!ltCache.months.length) {
        showStatus("⚠️ Chưa có dữ liệu lịch trực để copy.", true);
        return;
      }
      var targetMonth = getSelectedLtMonth();
      var targetDay = ltCache.selectedDay;
      if (!targetMonth || targetDay < 1 || targetDay > targetMonth.numDays) return;

      var groups = collectLtDayGroups(targetMonth, targetDay);
      var wInfo = getLtWeekdayInfo(targetMonth.year, targetMonth.month, targetDay);
      var fullDate = pad2Lt(targetDay) + "/" + pad2Lt(targetMonth.month) + "/" + targetMonth.year;
      var lines = ["LỊCH TRỰC ĐỘI TÀU PILOTBOAT — " + wInfo.weekday.toUpperCase() + ", " + fullDate];
      groups.vessels.forEach(function (v) {
        var crewStr = v.crew.length
          ? v.crew.map(function (c) { return c.code + ": " + c.short; }).join(" | ")
          : "Trống";
        lines.push("• " + v.port + " (" + v.hull + " - " + v.crew.length + " người): " + crewStr);
      });
      if (groups.off.length) {
        var offStr = groups.off.map(function (c) {
          return (c.code === "A " ? "A dư" : c.code) + ": " + c.short;
        }).join(" | ");
        lines.push("• Nghỉ / Dự phòng (" + groups.off.length + "): " + offStr);
      }

      var doneMsg = "📋 Đã copy lịch trực ngày " + fullDate + " — Dán vào Zalo ngay!";
      ltCopyPlainText(lines.join("\n"), doneMsg, document.getElementById("btnCopyTomorrowLt"));
    }

    document.addEventListener("click", function (ev) {
      var dd = document.getElementById("ltMonthDropdown");
      if (dd && dd.classList.contains("open") && !dd.contains(ev.target)) {
        closeLtMonthMenu();
      }
    });
    document.addEventListener("keydown", function (ev) {
      if (ev.key !== "Escape") return;
      var dd = document.getElementById("ltMonthDropdown");
      if (dd && dd.classList.contains("open")) {
        ev.preventDefault();
        ev.stopImmediatePropagation();
        closeLtMonthMenu();
      }
    });
