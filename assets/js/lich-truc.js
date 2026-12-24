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
          applyLtNormalizedData(normalized, note, forceRefresh === true);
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
        var isLive = isCurrentRealLtMonth(m);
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
        badge.textContent = isLive ? "● Bảng hiện hành" : "📦 Lưu trữ";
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
