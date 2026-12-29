    // ============================================================
    // 1. CẤU HÌNH GOOGLE SHEETS & ĐIỀU HƯỚNG (AUTH DÙNG CHUNG TỪ common.js)
    // ============================================================
    const SPREADSHEET_ID = "16X1aMgL1Q5B9wmmfkqIFz45mK6wuUaGt6XLvscUIWsQ";

    function goToIndexTab(tabName) {
      if (
        tabName === "gio-hd" &&
        typeof canAccessPilotFeature === "function" &&
        !canAccessPilotFeature("gio-hd")
      ) {
        if (typeof showPilotAccessDenied === "function") {
          showPilotAccessDenied("Giờ hoạt động cano");
        }
        return;
      }
      window.location.href = "./index.html#" + tabName;
    }

    // ============================================================
    // 2. ĐIỀU KHIỂN MENU PILL, THẺ KPI & GỢI Ý TÌM KIẾM KIỂU GOOGLE
    // ============================================================
    var searchState = {
   keyword: "",
   scope: "ALL",
   status: "ALL",
   ship: "ALL",
   dockMode: "SEARCH",
   alertCount: 0,
   alertSamples: [],
   activeKpiId: "",
   hosoCrew: [],
   hosoShip: [],
   vattu: [],
   vanban: [],
   filemau: [],
   activeFilemauIdx: -1,
   activeVanbanIdx: -1,
   dictionary: [],
   currentSuggestions: [],
   lastSuggestQuery: "",
   selectedSuggestIdx: -1
 };
    var searchDebounceTimer = null;
    var isLoadingSearchData = false;

    function togglePillDropdown(id, e) {
      if (e) e.stopPropagation();
      closeSuggestPanel();
      var el = document.getElementById(id);
      if (!el) return;
      var willOpen = !el.classList.contains("open");
      document.querySelectorAll(".pill-dropdown.open").forEach(function (d) { d.classList.remove("open"); });
      if (willOpen) {
        el.classList.add("open");
        var menu = el.querySelector(".pill-menu");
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

    document.addEventListener("click", function (e) {
      if (!e.target.closest(".pill-dropdown")) {
        document.querySelectorAll(".pill-dropdown.open").forEach(function (d) { d.classList.remove("open"); });
      }
      if (!e.target.closest("#searchBoxWrap")) {
        closeSuggestPanel();
      }
    });

    function highlightActiveKpiCard(cardId) {
      searchState.activeKpiId = cardId || "";
      document.querySelectorAll(".kpi-card").forEach(function (c) {
        c.classList.toggle("active-card", Boolean(cardId) && c.id === cardId);
      });
    }

    function setFilter(type, val, labelText, keepKpi) {
      searchState[type] = val;
      if (!keepKpi) {
        searchState.status = "ALL";
        highlightActiveKpiCard("");
      }
      document.querySelectorAll(".pill-dropdown.open").forEach(function (d) { d.classList.remove("open"); });
      renderAllTables();
    }

    function setTcDockMode(mode) {
      var nextMode = (mode === "AI") ? "AI" : "SEARCH";
      searchState.dockMode = nextMode;
      var isAi = nextMode === "AI";

      var btnSearch = document.getElementById("tcModeSearchBtn");
      var btnAi = document.getElementById("tcModeAiBtn");
      if (btnSearch) {
        btnSearch.classList.toggle("active", !isAi);
        btnSearch.setAttribute("aria-selected", !isAi ? "true" : "false");
      }
      if (btnAi) {
        btnAi.classList.toggle("active", isAi);
        btnAi.setAttribute("aria-selected", isAi ? "true" : "false");
      }

      var searchRow = document.getElementById("tcDockSearchRow");
      var searchChips = document.getElementById("tcDockSearchChips");
      var aiRow = document.getElementById("tcDockAiRow");
      var aiChips = document.getElementById("tcDockAiChips");
      if (searchRow) searchRow.classList.toggle("tc-hidden", isAi);
      if (searchChips) searchChips.classList.toggle("tc-hidden", isAi);
      if (aiRow) aiRow.classList.toggle("tc-hidden", !isAi);
      if (aiChips) aiChips.classList.toggle("tc-hidden", !isAi);

      if (isAi) {
        closeSuggestPanel();
      }
    }

    function syncShipChipsUI() {
      var isAlert = searchState.status === "ALERT";
      document.querySelectorAll("#tcDockSearchChips .tc-chip-dark[data-ship]").forEach(function (btn) {
        var code = btn.getAttribute("data-ship");
        var active = !isAlert && searchState.ship === code;
        btn.classList.toggle("active", active);
      });

      var alertChip = document.getElementById("tcChipAlert");
      var alertChipLabel = document.getElementById("tcChipAlertLabel");
      var cnt = Number(searchState.alertCount) || 0;
      if (alertChipLabel) {
        alertChipLabel.textContent = "Sắp hết hạn (" + cnt + ")";
      }
      if (alertChip) {
        alertChip.classList.toggle("has-alerts", cnt > 0);
        alertChip.classList.toggle("active", isAlert);
      }
    }

    function syncAlertRibbonUI() {
      var ribbon = document.getElementById("tcAlertRibbon");
      var textEl = document.getElementById("tcAlertText");
      var btnEl = document.getElementById("tcAlertFilterBtn");
      var cnt = Number(searchState.alertCount) || 0;
      var samples = Array.isArray(searchState.alertSamples) ? searchState.alertSamples : [];

      if (ribbon) {
        ribbon.classList.toggle("show", cnt > 0);
      }
      if (cnt <= 0) return;

      if (textEl) {
        var sampleHtml = samples.map(function (name) {
          return "<b>" + escapeHtml(name) + "</b>";
        }).join(", ");
        var html = '<b class="tc-alert-strong">' + cnt + ' mục hết hạn / sắp hết hạn (≤ 90 ngày)</b>';
        if (sampleHtml) {
          html += ": " + sampleHtml + (cnt > samples.length ? ", ..." : ".");
        } else {
          html += ".";
        }
        textEl.innerHTML = html;
      }

      if (btnEl) {
        var isAlert = searchState.status === "ALERT";
        btnEl.classList.toggle("is-active", isAlert);
        btnEl.textContent = isAlert ? "Hiện lại tất cả" : ("Lọc " + cnt + " mục cần gia hạn →");
      }
    }

    function setShipFilter(shipCode) {
      var normalized = (shipCode === "P05" || shipCode === "P07" || shipCode === "P08") ? shipCode : "ALL";
      searchState.ship = normalized;
      searchState.scope = "ALL";
      searchState.status = "ALL";
      highlightActiveKpiCard("");
      syncShipChipsUI();
      syncAlertRibbonUI();
      renderAllTables();
    }

    function toggleAlertFilter() {
      if (searchState.status === "ALERT") {
        resetAllSearchAndFilters();
        return;
      }
      var inp = document.getElementById("globalSearchInput");
      if (inp) inp.value = "";
      searchState.keyword = "";
      var clearBtn = document.getElementById("clearSearchBtn");
      if (clearBtn) clearBtn.classList.remove("show");
      closeSuggestPanel();
      if (searchState.dockMode !== "SEARCH") {
        setTcDockMode("SEARCH");
      }
      quickFilterCard("ALL", "ALERT", "kpiCardAlert");
    }

    function quickFilterCard(scopeVal, statusVal, cardId) {
      // Nếu bấm lại đúng thẻ KPI đang bật thì đặt lại về tất cả
      if (cardId && searchState.activeKpiId === cardId) {
        resetAllSearchAndFilters();
        return;
      }

      searchState.ship = "ALL";
      var scopeLabels = {
        ALL: "Phạm vi: Tất cả (5 bảng)",
        HOSO_CREW: "Phạm vi: Hồ sơ thuyền viên",
        HOSO_SHIP: "Phạm vi: Hồ sơ tàu / cano",
        VATTU: "Phạm vi: Vật tư cano",
        VANBAN: "Phạm vi: Văn bản & Quy định",
        FILEMAU: "Phạm vi: File mẫu & Biểu mẫu"
      };
      setFilter("scope", scopeVal, scopeLabels[scopeVal] || "Phạm vi: Tất cả (5 bảng)", true);
      searchState.status = statusVal || "ALL";
      highlightActiveKpiCard(cardId);
      syncShipChipsUI();
      syncAlertRibbonUI();
      renderAllTables();

      setTimeout(function () {
        var targetMap = {
          HOSO_CREW: "blockHosoCrew",
          HOSO_SHIP: "blockHosoShip",
          VATTU: "blockVattu",
          VANBAN: "blockVanban",
          FILEMAU: "blockFilemau"
        };
        var targetEl = null;
        if (scopeVal && targetMap[scopeVal]) {
          targetEl = document.getElementById(targetMap[scopeVal]);
        } else {
          targetEl = document.getElementById("sectionsCollapseBar");
        }
        if (!targetEl || targetEl.offsetParent === null) {
          var blocks = document.querySelectorAll(".section-block");
          for (var i = 0; i < blocks.length; i++) {
            if (blocks[i].style.display !== "none" && blocks[i].offsetParent !== null) {
              targetEl = blocks[i];
              break;
            }
          }
        }
        if (targetEl && typeof targetEl.scrollIntoView === "function") {
          var reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
          targetEl.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" });
        }
      }, 40);
    }

    function resetAllSearchAndFilters() {
      var inp = document.getElementById("globalSearchInput");
      if (inp) inp.value = "";
      searchState.keyword = "";
      searchState.ship = "ALL";
      var clearBtn = document.getElementById("clearSearchBtn");
      if (clearBtn) clearBtn.classList.remove("show");
      closeSuggestPanel();

      setFilter("scope", "ALL", "Phạm vi: Tất cả (5 bảng)", true);
      closeFilemauPreview();
      closeVanbanPreview();
      searchState.status = "ALL";
      highlightActiveKpiCard("");
      syncShipChipsUI();
      syncAlertRibbonUI();
      renderAllTables();
    }

    // --- Bộ máy gợi ý từ khóa thông minh kiểu Google ---
    function buildSearchDictionary() {
      var map = {};
      function addEntry(rawText, sourceLabel, priority) {
        var clean = String(rawText || "").replace(/\s+/g, " ").trim();
        if (!clean || clean.length < 2 || clean.length > 75) return;
        var norm = normalizeVi(clean);
        if (!norm) return;
        if (!map[norm] || priority < map[norm].priority) {
          map[norm] = {
            text: clean,
            norm: norm,
            source: sourceLabel,
            priority: priority
          };
        }
      }

      // 1. Từ bảng Vật tư (ví dụ: Ắc quy, Phao cứu sinh, Bình chữa cháy...)
      searchState.vattu.forEach(function (v) {
        addEntry(v.name, "Vật tư • " + v.cano, 1);
        addEntry(v.type, "Loại vật tư", 2);
        if (v.model && v.model.length >= 3) {
          addEntry(v.model, "Quy cách • " + v.cano, 2);
        }
      });

      // 2. Từ bảng Hồ sơ thuyền viên
      searchState.hosoCrew.forEach(function (c) {
        addEntry(c.name, "Thuyền viên • " + (c.role || "Đội tàu"), 1);
        addEntry(c.role, "Chức danh", 2);
        addEntry(c.certCode, "Bằng cấp / CC", 1);
        if (c.docNo && c.docNo.length >= 3) {
          addEntry(c.docNo, "Số hiệu bằng", 2);
        }
      });

      // 3. Từ bảng Hồ sơ phương tiện / Cano
      searchState.hosoShip.forEach(function (s) {
        addEntry(s.shipName, "Phương tiện", 1);
        addEntry(s.techTitle, "Hồ sơ tàu • " + s.shipName, 1);
        addEntry(s.vehicleClass, "Cấp phương tiện", 2);
      });

      // 4. Từ bảng Văn bản & Quy chế
      searchState.vanban.forEach(function (vb) {
        addEntry(vb.code, "Số hiệu văn bản", 1);
        addEntry(vb.title, "Văn bản / Quy chế", 1);
        addEntry(vb.category, "Lĩnh vực văn bản", 2);
        var clauses = String(vb.summary || "").split(/\s*•\s*|\r?\n+/);
        clauses.forEach(function (cl) {
          var shortCl = cl.replace(/\([^)]*\)/g, "").trim();
          if (shortCl.length >= 4 && shortCl.length <= 65) {
            addEntry(shortCl, "Điều khoản • " + (vb.code || "VB"), 3);
          }
        });
      });

      // 5. Từ bảng Biểu mẫu & File mẫu (FILEMAU)
      searchState.filemau.forEach(function (fm) {
        addEntry(fm.code, "Số hiệu biểu mẫu", 1);
        addEntry(fm.title, "Biểu mẫu • " + (fm.category || "FILEMAU"), 1);
        addEntry(fm.category, "Lĩnh vực biểu mẫu", 2);
      });
      searchState.dictionary = Object.values(map);
    }

    function getSuggestionsForInput(rawKw) {
      var trimmed = String(rawKw || "").trim();
      if (!trimmed) return [];
      var normKw = normalizeVi(trimmed);
      if (!normKw) return [];

      var startsWithPhrase = [];
      var startsWithWord = [];
      var containsSub = [];

      searchState.dictionary.forEach(function (item) {
        if (item.norm === normKw) return;
        if (item.norm.indexOf(normKw) === 0) {
          startsWithPhrase.push(item);
        } else if ((" " + item.norm).indexOf(" " + normKw) !== -1) {
          startsWithWord.push(item);
        } else if (item.norm.indexOf(normKw) !== -1) {
          containsSub.push(item);
        }
      });

      function sortFn(a, b) {
        if (a.priority !== b.priority) return a.priority - b.priority;
        return a.text.length - b.text.length;
      }

      startsWithPhrase.sort(sortFn);
      startsWithWord.sort(sortFn);
      containsSub.sort(sortFn);

      var merged = startsWithPhrase.concat(startsWithWord);
      if (merged.length < 6) {
        merged = merged.concat(containsSub);
      }
      return merged.slice(0, 8);
    }

    function formatSuggestBoldMatch(text, rawKw) {
      var str = String(text || "").normalize("NFC");
      var ranges = findAccentInsensitiveRanges(str, rawKw);
      if (!ranges.length) return escapeHtml(str);
      var out = "";
      var cursor = 0;
      ranges.forEach(function (r) {
        if (r[0] > cursor) out += escapeHtml(str.slice(cursor, r[0]));
        out += "<b>" + escapeHtml(str.slice(r[0], r[1])) + "</b>";
        cursor = r[1];
      });
      if (cursor < str.length) out += escapeHtml(str.slice(cursor));
      return out;
    }

    function renderSearchSuggestions(rawKw) {
      var wrap = document.getElementById("searchBoxWrap");
      var panel = document.getElementById("searchSuggestPanel");
      if (!wrap || !panel) return;

      var trimmed = String(rawKw || "").trim();
      if (!trimmed) {
        closeSuggestPanel();
        return;
      }

      var matches = getSuggestionsForInput(trimmed);
      searchState.currentSuggestions = matches;
      searchState.lastSuggestQuery = trimmed;
      searchState.selectedSuggestIdx = -1;

      var magSvg = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg>';

      // Dòng đầu tiên giống Google: "ac q — Tìm kiếm trong dữ liệu"
      var html = '<button type="button" class="suggest-item suggest-query-row" data-idx="-1">' +
        '<span class="suggest-left">' + magSvg +
        '<span class="suggest-text"><b>' + escapeHtml(trimmed) + '</b> <span class="suggest-query-hint">— Tìm kiếm trong tất cả dữ liệu</span></span>' +
        '</span></button>';

      matches.forEach(function (item, idx) {
        html += '<button type="button" class="suggest-item" data-idx="' + idx + '">' +
          '<span class="suggest-left">' + magSvg +
          '<span class="suggest-text">' + formatSuggestBoldMatch(item.text, trimmed) + '</span>' +
          '</span>' +
          '<span class="suggest-tag">' + escapeHtml(item.source) + '</span>' +
          '</button>';
      });

      panel.innerHTML = html;
      wrap.classList.add("has-suggestions");
    }

    (function bindSuggestPanelEvents() {
      var panel = document.getElementById("searchSuggestPanel");
      if (!panel) return;
      panel.addEventListener("mousedown", function (e) {
        if (e.target.closest(".suggest-item")) {
          e.preventDefault();
        }
      });
      panel.addEventListener("click", function (e) {
        var btn = e.target.closest(".suggest-item");
        if (!btn) return;
        var idx = parseInt(btn.getAttribute("data-idx"), 10);
        if (idx === -1) {
          applySuggestionText(searchState.lastSuggestQuery || "");
        } else if (idx >= 0 && searchState.currentSuggestions[idx]) {
          applySuggestionText(searchState.currentSuggestions[idx].text);
        }
      });
    })();

    function closeSuggestPanel() {
      var wrap = document.getElementById("searchBoxWrap");
      if (wrap) wrap.classList.remove("has-suggestions");
      searchState.selectedSuggestIdx = -1;
    }

    function applySuggestionText(val) {
      if (searchDebounceTimer) {
        clearTimeout(searchDebounceTimer);
        searchDebounceTimer = null;
      }
      var inp = document.getElementById("globalSearchInput");
      var clearBtn = document.getElementById("clearSearchBtn");
      if (inp) inp.value = val;
      searchState.keyword = String(val || "").trim();
      if (clearBtn) clearBtn.classList.toggle("show", searchState.keyword.length > 0);
      closeSuggestPanel();
      renderAllTables();
    }

    function onSearchInput() {
      var inp = document.getElementById("globalSearchInput");
      var clearBtn = document.getElementById("clearSearchBtn");
      searchState.keyword = inp ? inp.value.trim() : "";
      if (clearBtn) clearBtn.classList.toggle("show", searchState.keyword.length > 0);
      renderSearchSuggestions(searchState.keyword);
      if (searchDebounceTimer) clearTimeout(searchDebounceTimer);
      searchDebounceTimer = setTimeout(function () {
        renderAllTables();
      }, 120);
    }

    function onSearchFocus() {
      if (searchState.keyword.length > 0) {
        renderSearchSuggestions(searchState.keyword);
      }
    }

    function onSearchKeyDown(e) {
      var wrap = document.getElementById("searchBoxWrap");
      var panel = document.getElementById("searchSuggestPanel");
      if (!wrap || !panel || !wrap.classList.contains("has-suggestions")) {
        if (e.key === "Enter") {
          e.preventDefault();
          renderAllTables();
        }
        return;
      }

      var items = panel.querySelectorAll(".suggest-item");
      if (!items.length) return;

      if (e.key === "ArrowDown") {
        e.preventDefault();
        searchState.selectedSuggestIdx = (searchState.selectedSuggestIdx + 1) % items.length;
        updateActiveSuggestHighlight(items);
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        searchState.selectedSuggestIdx = (searchState.selectedSuggestIdx - 1 + items.length) % items.length;
        updateActiveSuggestHighlight(items);
      } else if (e.key === "Enter") {
        e.preventDefault();
        if (searchState.selectedSuggestIdx >= 0 && items[searchState.selectedSuggestIdx]) {
          var chosenIdx = parseInt(items[searchState.selectedSuggestIdx].getAttribute("data-idx"), 10);
          if (chosenIdx >= 0 && searchState.currentSuggestions[chosenIdx]) {
            applySuggestionText(searchState.currentSuggestions[chosenIdx].text);
          } else {
            closeSuggestPanel();
            renderAllTables();
          }
        } else {
          closeSuggestPanel();
          renderAllTables();
        }
      } else if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        closeSuggestPanel();
      }
    }

    function updateActiveSuggestHighlight(items) {
      items.forEach(function (el, i) {
        var isAct = i === searchState.selectedSuggestIdx;
        el.classList.toggle("active-suggest", isAct);
        if (isAct && el.scrollIntoView) {
          el.scrollIntoView({ block: "nearest" });
        }
      });
    }

    function clearGlobalSearch() {
      var inp = document.getElementById("globalSearchInput");
      if (inp) {
        inp.value = "";
        inp.focus();
      }
      onSearchInput();
    }

    // ============================================================
    // 3. ĐỌC DỮ LIỆU TỪ GOOGLE SHEETS (HOSO -> TÁCH 2 BẢNG, VATTU, VANBAN)
    // ============================================================
    function fetchSheetGviz(sheetName, rangeA1, headerRows) {
      return new Promise(function (resolve) {
        var cbName = "cbSearch_" + sheetName.replace(/\W/g, "") + "_" + Date.now() + "_" + Math.floor(Math.random() * 1000);
        var script = document.createElement("script");
        var timer = setTimeout(function () {
          cleanup();
          resolve({ ok: false, rows: [] });
        }, 12000);

        function cleanup() {
          clearTimeout(timer);
          delete window[cbName];
          if (script.parentNode) script.parentNode.removeChild(script);
        }

        window[cbName] = function (resp) {
          cleanup();
          if (!resp || resp.status !== "ok" || !resp.table || !resp.table.rows) {
            resolve({ ok: false, rows: [] });
            return;
          }
          var rows = resp.table.rows.map(function (r) {
            var c = r.c || [];
            return c.map(function (cell) {
              if (!cell) return "";
              return (cell.f !== undefined && cell.f !== null)
                ? String(cell.f).trim()
                : (cell.v !== null && cell.v !== undefined ? String(cell.v).trim() : "");
            });
          });
          resolve({ ok: true, rows: rows });
        };

        var url = "https://docs.google.com/spreadsheets/d/" + SPREADSHEET_ID +
          "/gviz/tq?sheet=" + encodeURIComponent(sheetName) +
          (rangeA1 ? "&range=" + encodeURIComponent(rangeA1) : "") +
          (headerRows !== undefined && headerRows !== null ? "&headers=" + encodeURIComponent(headerRows) : "") +
          "&tqx=responseHandler:" + cbName +
          "&_nocache=" + Date.now();
        script.onerror = function () { cleanup(); resolve({ ok: false, rows: [] }); };
        script.src = url;
        document.body.appendChild(script);
      });
    }

    function classifyStatus(statusText, expiryText) {
      var st = (statusText || "").toUpperCase();
      var m = String(expiryText || "").match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
      if (m) {
        var expDate = new Date(parseInt(m[3], 10), parseInt(m[2], 10) - 1, parseInt(m[1], 10));
        var now = new Date();
        now.setHours(0, 0, 0, 0);
        var diffDays = Math.ceil((expDate - now) / (1000 * 60 * 60 * 24));
        if (diffDays < 0) return "EXPIRED";
        if (diffDays <= 90) return "SOON";
      }
      if (st.indexOf("HẾT HẠN") !== -1 && st.indexOf("SẮP") === -1 && st.indexOf("CÒN") === -1) return "EXPIRED";
      if (st.indexOf("SẮP") !== -1) return "SOON";
      return "OK";
    }

    function syncStatusText(level, rawText) {
      var txt = String(rawText || "").trim();
      var up = txt.toUpperCase();
      if (level === "EXPIRED" && (!txt || up.indexOf("CÒN") !== -1 || up.indexOf("SẮP") !== -1)) {
        return "🔴 ĐÃ HẾT HẠN";
      }
      if (level === "SOON" && (!txt || up.indexOf("CÒN") !== -1)) {
        return "🟡 Sắp hết hạn";
      }
      return txt;
    }

    // Cách 3: Tách sheet HOSO (A1:H500) chuẩn xác thành 2 bảng: crew (Thuyền viên) & ship (Cano / Phương tiện)
    function parseHosoSplit(rawRows) {
      var crew = [];
      var ship = [];

      var currentEntity = "";
      var isCurrentShip = false;
      var lastDobOrYear = "";
      var lastCategory = "";
      var lastRole = "";

      rawRows.forEach(function (r) {
        var col0 = (r[0] || "").trim();
        var col1 = (r[1] || "").trim();
        var col2 = (r[2] || "").trim();
        var col3 = (r[3] || "").trim();
        var col4 = (r[4] || "").trim();
        var col5 = (r[5] || "").trim();
        var col6 = (r[6] || "").trim();
        var col7 = (r[7] || "").trim();

        var u0 = col0.toUpperCase();
        var u3 = col3.toUpperCase();
        var n4 = normalizeVi(col4);
        var n5 = normalizeVi(col5);
        if (
          u0 === "MÃ_DÒNG" ||
          u0 === "HỌ & TÊN" ||
          u0 === "TÊN CANO" ||
          u3 === "THÔNG_TIN_1" ||
          n4.indexOf("thong tin ky thuat") !== -1 ||
          (!col0 && n5 === "chi tiet")
        ) return;
        if (!col0 && !col1 && !col2 && !col3 && !col4 && !col5 && !col6 && !col7) return;

        if (col0 && col0 !== currentEntity) {
          currentEntity = col0;
          var normCat = normalizeVi(col2);
          isCurrentShip = /^PILOT\b/i.test(col0) || normCat === "cano" || normCat.indexOf("tau") !== -1 || normCat.indexOf("phuong tien") !== -1;
          lastDobOrYear = col1;
          lastCategory = col2 || (isCurrentShip ? "CANO" : "THUYỀN VIÊN");
          lastRole = col3;
        } else {
          if (col1) lastDobOrYear = col1;
          if (!isCurrentShip) {
            if (col2) lastCategory = col2;
            if (col3) lastRole = col3;
          }
        }

        if (!currentEntity) return;

        var stLevel = classifyStatus(col7, col6);
        var defaultStatus = col6
          ? (stLevel === "EXPIRED" ? "🔴 ĐÃ HẾT HẠN" : (stLevel === "SOON" ? "🟡 Sắp hết hạn" : "✅ Còn hạn"))
          : "";

        if (isCurrentShip) {
          ship.push({
            shipName: currentEntity,
            yearArea: col1 || lastDobOrYear,
            vehicleType: col2,
            vehicleClass: col3,
            techTitle: col4,
            detail: col5,
            expiry: col6,
            statusRaw: (col6 || col7) ? syncStatusText(stLevel, col7 || defaultStatus) : "",
            statusLevel: (col6 || col7) ? stLevel : "OK"
          });
        } else {
          crew.push({
            name: currentEntity,
            dob: lastDobOrYear,
            category: lastCategory || "THUYỀN VIÊN",
            role: lastRole,
            certCode: col4,
            docNo: col5,
            expiry: col6,
            statusRaw: (col6 || col7) ? syncStatusText(stLevel, col7 || defaultStatus) : "✅ Còn hạn",
            statusLevel: stLevel
          });
        }
      });

      return { crew: crew, ship: ship };
    }

    function parseVattuRows(rawRows) {
      var result = [];
      var lastCano = "";
      rawRows.forEach(function (r) {
        var c0 = (r[0] || "").trim();
        var c1 = (r[1] || "").trim();
        var c2 = (r[2] || "").trim();
        var c3 = (r[3] || "").trim();
        var c4 = (r[4] || "").trim();
        var c5 = (r[5] || "").trim();
        var c6 = (r[6] || "").trim();
        var c7 = (r[7] || "").trim();
        var c8 = (r[8] || "").trim();
        var c9 = (r[9] || "").trim();

        var upperC0 = c0.toUpperCase();
        var upperC2 = c2.toUpperCase();
        if (upperC0 === "CANO" || upperC2.indexOf("TÊN TÀI SẢN") !== -1 || upperC0.indexOf("DANH MỤC") !== -1) return;

        if (c0 && upperC0.indexOf("PILOT") !== -1) {
          lastCano = c0.toUpperCase();
        }
        if (!c2) return;

        var stLevel = classifyStatus(c9, c8);
        result.push({
          cano: lastCano || c0 || "CHUNG",
          stt: c1,
          name: c2,
          type: c3,
          model: c4,
          unit: c5,
          qty: c6,
          note: c7,
          expiry: c8,
          statusRaw: (c8 || c9) ? syncStatusText(stLevel, c9 || (stLevel === "EXPIRED" ? "🔴 ĐÃ HẾT HẠN" : "✅ Còn hạn")) : "Đang sử dụng",
          statusLevel: stLevel
        });
      });
      return result;
    }

    function parseVanbanRows(rawRows) {
      var result = [];
      rawRows.forEach(function (r) {
        var c0 = (r[0] || "").trim();
        var c1 = (r[1] || "").trim();
        var c2 = (r[2] || "").trim();
        var c3 = (r[3] || "").trim();
        var c4 = (r[4] || "").trim();
        var c5 = (r[5] || "").trim();

        if (!c0 && !c1 && !c3) return;
        if (c0.toUpperCase() === "SỐ HIỆU" || c1.toUpperCase() === "TÊN VĂN BẢN") return;

        var chosenLink = /^https?:\/\//i.test(c4) ? c4 : (/^https?:\/\//i.test(c5) ? c5 : c4);

        result.push({
          origIdx: result.length,
          code: c0,
          title: c1,
          category: c2,
          summary: c3,
          link: chosenLink
        });
      });
      return result;
    }
    function parseFilemauRows(rawRows) {
      var result = [];
      rawRows.forEach(function (r) {
        var c0 = (r[0] || "").trim();
        var c1 = (r[1] || "").trim();
        var c2 = (r[2] || "").trim();
        var c3 = (r[3] || "").trim();
        var c4 = (r[4] || "").trim();
        var c5 = (r[5] || "").trim();

        if (!c0 && !c1 && !c4 && !c5) return;
        var u0 = c0.toUpperCase();
        var u1 = c1.toUpperCase();
        if (u0 === "SỐ HIỆU" || u0 === "MÃ / SỐ HIỆU" || u1 === "TÊN BIỂU MẪU" || u1.indexOf("TÊN BIỂU MẪU") === 0) return;

        result.push({
          origIdx: result.length,
          code: c0,
          title: c1,
          category: c2,
          note: c3,
          linkOriginal: c4,
          linkCopy: c5
        });
      });
      return result;
    }

    function getDriveFileUrls(rawUrl) {
      var url = String(rawUrl || "").trim();
      if (!/^https?:\/\//i.test(url)) {
        return { valid: false, previewUrl: "", downloadUrl: "" };
      }
      var mFile = url.match(/drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]+)/i);
      if (mFile) {
        var fid = mFile[1];
        return {
          valid: true,
          previewUrl: "https://drive.google.com/file/d/" + fid + "/preview",
          downloadUrl: "https://drive.google.com/uc?export=download&id=" + fid
        };
      }
      var mParam = url.match(/drive\.google\.com\/(?:open|uc)\?(?:[^#]*&)?id=([a-zA-Z0-9_-]+)/i);
      if (mParam) {
        var pid = mParam[1];
        return {
          valid: true,
          previewUrl: "https://drive.google.com/file/d/" + pid + "/preview",
          downloadUrl: "https://drive.google.com/uc?export=download&id=" + pid
        };
      }
      var mDocs = url.match(/docs\.google\.com\/(document|spreadsheets|presentation)\/d\/([a-zA-Z0-9_-]+)/i);
      if (mDocs) {
        var docType = mDocs[1].toLowerCase();
        var did = mDocs[2];
        var exportFmt = docType === "spreadsheets" ? "xlsx" : (docType === "presentation" ? "pptx" : "docx");
        return {
          valid: true,
          previewUrl: "https://docs.google.com/" + docType + "/d/" + did + "/preview",
          downloadUrl: "https://docs.google.com/" + docType + "/d/" + did + "/export?format=" + exportFmt
        };
      }
      return { valid: true, previewUrl: "", downloadUrl: url };
    }

    function openFilemauPreview(origIdx) {
      var item = searchState.filemau[origIdx];
      var panel = document.getElementById("filemauPreviewPanel");
      if (!item || !panel) return;

      searchState.activeFilemauIdx = origIdx;
      var origUrls = getDriveFileUrls(item.linkOriginal);
      var copyRaw = String(item.linkCopy || "").trim();
      var hasCopy = /^https?:\/\//i.test(copyRaw);

      var titleEl = document.getElementById("fmPreviewTitle");
      var catEl = document.getElementById("fmPreviewCat");
      var codeEl = document.getElementById("fmPreviewCode");
      var noteEl = document.getElementById("fmPreviewNote");
      if (titleEl) titleEl.textContent = item.title || item.code || "Xem trước biểu mẫu";
      if (catEl) {
        catEl.textContent = item.category || "";
        catEl.style.display = item.category ? "inline-flex" : "none";
      }
      if (codeEl) codeEl.textContent = item.code || "—";
      if (noteEl) noteEl.textContent = item.note || "—";

      var iframe = document.getElementById("fmPreviewIframe");
      var fallback = document.getElementById("fmPreviewFallback");
      if (iframe && fallback) {
        if (origUrls.previewUrl) {
          iframe.style.display = "block";
          iframe.src = origUrls.previewUrl;
          fallback.classList.remove("show");
        } else {
          iframe.src = "about:blank";
          iframe.style.display = "none";
          fallback.classList.add("show");
        }
      }

      var btnCopy = document.getElementById("fmBtnCopy");
      var noCopyNote = document.getElementById("fmNoCopyNote");
      if (btnCopy) {
        if (hasCopy) {
          btnCopy.href = copyRaw;
          btnCopy.style.display = "inline-flex";
          if (noCopyNote) noCopyNote.classList.remove("show");
        } else {
          btnCopy.href = "#";
          btnCopy.style.display = "none";
          if (noCopyNote) noCopyNote.classList.add("show");
        }
      }

      var btnDl = document.getElementById("fmBtnDownload");
      if (btnDl) {
        if (origUrls.valid) {
          btnDl.href = origUrls.downloadUrl;
          btnDl.style.display = "inline-flex";
        } else {
          btnDl.href = "#";
          btnDl.style.display = "none";
        }
      }

      panel.classList.add("show");
      if (panel.scrollIntoView) {
        panel.scrollIntoView({ behavior: "smooth", block: "nearest" });
      }
    }

    function closeFilemauPreview() {
      searchState.activeFilemauIdx = -1;
      var panel = document.getElementById("filemauPreviewPanel");
      var iframe = document.getElementById("fmPreviewIframe");
      if (iframe) iframe.src = "about:blank";
      if (panel) panel.classList.remove("show");
    }
    function openVanbanPreview(origIdx) {
      var item = searchState.vanban[origIdx];
      var panel = document.getElementById("vanbanPreviewPanel");
      if (!item || !panel) return;

      searchState.activeVanbanIdx = origIdx;
      var vbUrls = getDriveFileUrls(item.link);

      var titleEl = document.getElementById("vbPreviewTitle");
      var catEl = document.getElementById("vbPreviewCat");
      var codeEl = document.getElementById("vbPreviewCode");
      if (titleEl) titleEl.textContent = item.title || item.code || "Xem trước văn bản";
      if (catEl) {
        catEl.textContent = item.category || "";
        catEl.style.display = item.category ? "inline-flex" : "none";
      }
      if (codeEl) codeEl.textContent = item.code || "—";

      var iframe = document.getElementById("vbPreviewIframe");
      var fallback = document.getElementById("vbPreviewFallback");
      if (iframe && fallback) {
        if (vbUrls.previewUrl) {
          iframe.style.display = "block";
          iframe.src = vbUrls.previewUrl;
          fallback.classList.remove("show");
        } else {
          iframe.src = "about:blank";
          iframe.style.display = "none";
          fallback.classList.add("show");
        }
      }

      var btnDl = document.getElementById("vbBtnDownload");
      if (btnDl) {
        if (vbUrls.valid) {
          btnDl.href = vbUrls.downloadUrl;
          btnDl.style.display = "inline-flex";
        } else {
          btnDl.href = "#";
          btnDl.style.display = "none";
        }
      }

      panel.classList.add("show");
      if (panel.scrollIntoView) {
        panel.scrollIntoView({ behavior: "smooth", block: "nearest" });
      }
    }

    function closeVanbanPreview() {
      searchState.activeVanbanIdx = -1;
      var panel = document.getElementById("vanbanPreviewPanel");
      var iframe = document.getElementById("vbPreviewIframe");
      if (iframe) iframe.src = "about:blank";
      if (panel) panel.classList.remove("show");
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
        btn.innerHTML = BTN_SPINNER_SVG + "<span>" + escapeHtml(text || "Đang xử lý...") + "</span>";
      } else if (state === "done") {
        btn.disabled = false;
        btn.classList.add("is-done");
        btn.innerHTML = BTN_CHECK_SVG + "<span>" + escapeHtml(text || "Hoàn tất") + "</span>";
        btn._doneTimer = setTimeout(function () {
          btn.classList.remove("is-done");
          if (btn.dataset.origHtml) btn.innerHTML = btn.dataset.origHtml;
        }, 1900);
      } else {
        btn.disabled = false;
        btn.classList.remove("is-done");
        if (btn.dataset.origHtml) btn.innerHTML = btn.dataset.origHtml;
      }
    }

    function renderTableSkeleton(tbId, colCount, rowCount) {
      var tb = document.getElementById(tbId);
      if (!tb) return;
      var widths = ["w-xs", "w-lg", "w-md", "w-sm", "w-lg", "w-md", "w-sm", "w-md", "w-md", "w-sm"];
      var html = "";
      for (var r = 0; r < (rowCount || 5); r++) {
        html += "<tr>";
        for (var c = 0; c < colCount; c++) {
          var w = widths[(c + r) % widths.length];
          if (c === 0 && colCount !== 10) w = "w-xs";
          html += "<td><span class='skeleton-line " + w + "'></span></td>";
        }
        html += "</tr>";
      }
      tb.innerHTML = html;
    }

    function renderTableEmptyState(colspan, title, desc) {
      return '<tr><td colspan="' + colspan + '" style="padding:0;">' +
        '<div class="table-empty-state">' +
          '<div class="empty-state-icon" aria-hidden="true">' +
            '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/><path d="m13.5 8.5-5 5"/><path d="m8.5 8.5 5 5"/></svg>' +
          '</div>' +
          '<div class="empty-state-title">' + escapeHtml(title) + '</div>' +
          '<div class="empty-state-desc">' + escapeHtml(desc || "Thử thay đổi từ khóa hoặc đặt lại bộ lọc để xem toàn bộ dữ liệu.") + '</div>' +
          '<button type="button" class="action-btn teal" onclick="resetAllSearchAndFilters()">' +
            '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/></svg>' +
            '<span>Xóa bộ lọc</span>' +
          '</button>' +
        '</div>' +
      '</td></tr>';
    }

    function setSearchStatusText(text, mode) {
      var statusEl = document.getElementById("searchStatusText");
      if (!statusEl) return;
      var dotBg = "#10b981";
      var dotGlow = "rgba(16, 185, 129, 0.18)";
      var textColor = "#9eb5d3";
      if (mode === "loading") {
        dotBg = "#f59e0b";
        dotGlow = "rgba(245, 158, 11, 0.22)";
        textColor = "#9eb5d3";
      } else if (mode === "warn") {
        dotBg = "#f59e0b";
        dotGlow = "rgba(245, 158, 11, 0.22)";
        textColor = "#fcd34d";
      } else if (mode === "error") {
        dotBg = "#ef4444";
        dotGlow = "rgba(239, 68, 68, 0.22)";
        textColor = "#fca5a5";
      } else if (mode === "ok") {
        dotBg = "#10b981";
        dotGlow = "rgba(16, 185, 129, 0.18)";
        textColor = "#9eb5d3";
      }
      var clean = String(text || "").replace(/^(?:●|🚩|⏳|📦|⚠️|❌|✅|\s)+/gu, "").trim();
      statusEl.style.color = textColor;
      statusEl.style.display = "inline-flex";
      statusEl.style.alignItems = "center";
      statusEl.style.gap = "7px";
      statusEl.innerHTML =
        '<span aria-hidden="true" style="width:7.5px;height:7.5px;border-radius:50%;flex-shrink:0;display:inline-block;background:' + dotBg + ';box-shadow:0 0 0 3px ' + dotGlow + ';"></span>' +
        '<span>' + escapeHtml(clean) + '</span>';
    }

    function loadAllSearchData(forceRefresh) {
      if (isLoadingSearchData) return;
      isLoadingSearchData = true;
      var isManual = forceRefresh === true;
      var refreshBtn = document.getElementById("btnRefreshSearch");
      if (isManual) setButtonState(refreshBtn, "loading", "Đang tải...");
      setSearchStatusText("Đang đồng bộ dữ liệu (HOSO, VATTU, VANBAN, FILEMAU)...", "loading");
      if (searchState.hosoCrew.length === 0 && searchState.vattu.length === 0 && searchState.filemau.length === 0) {
        renderTableSkeleton("tbodyHosoCrew", 9, 5);
        renderTableSkeleton("tbodyHosoShip", 8, 5);
        renderTableSkeleton("tbodyVattu", 10, 5);
        renderTableSkeleton("tbodyVanban", 6, 5);
        renderTableSkeleton("tbodyFilemau", 6, 4);
      }

      Promise.all([
        fetchSheetGviz("HOSO", "A1:H500"),
        fetchSheetGviz("VATTU", "A1:J500"),
        fetchSheetGviz("VANBAN", "A1:F500", 1),
        fetchSheetGviz("FILEMAU", "A1:F500")
      ]).then(function (resArr) {
        if (resArr[0].ok) {
          var hosoSplit = parseHosoSplit(resArr[0].rows);
          searchState.hosoCrew = hosoSplit.crew;
          searchState.hosoShip = hosoSplit.ship;
        }
        if (resArr[1].ok) searchState.vattu = parseVattuRows(resArr[1].rows);
        if (resArr[2].ok) searchState.vanban = parseVanbanRows(resArr[2].rows);
        if (resArr[3].ok) searchState.filemau = parseFilemauRows(resArr[3].rows);
        if (searchState.activeFilemauIdx >= searchState.filemau.length) {
          closeFilemauPreview();
        }
        if (searchState.activeVanbanIdx >= searchState.vanban.length) {
          closeVanbanPreview();
        }

        buildSearchDictionary();
        
        updateKpiCards();
        renderAllTables();

        var failedTabs = [];
        if (!resArr[0].ok) failedTabs.push("HOSO");
        if (!resArr[1].ok) failedTabs.push("VATTU");
        if (!resArr[2].ok) failedTabs.push("VANBAN");
        if (!resArr[3].ok) failedTabs.push("FILEMAU");

        var allFailed = failedTabs.length === 4;
        var hasPartialFail = failedTabs.length > 0 && !allFailed;
        if (isManual) {
          if (allFailed || hasPartialFail) {
            setButtonState(refreshBtn, "reset");
          } else {
            setButtonState(refreshBtn, "done", "Đã cập nhật");
          }
        }

        if (allFailed) {
          setSearchStatusText("Không tải được dữ liệu từ Google Sheets (kiểm tra kết nối mạng).", "error");
        } else {
          var uniqueDocs = {};
          searchState.vanban.forEach(function (v) {
            var key = v.code || v.title;
            if (key) uniqueDocs[key] = true;
          });
          var docCnt = Object.keys(uniqueDocs).length;
          var vbNote = resArr[2].ok ? (docCnt + " văn bản (" + searchState.vanban.length + " mục)") : "VANBAN chưa tải được";
          var fmNote = resArr[3].ok ? (searchState.filemau.length + " biểu mẫu") : "FILEMAU chưa tải được";
          if (failedTabs.length) {
            setSearchStatusText("Lỗi tải sheet: " + failedTabs.join(", ") + " (giữ dữ liệu cũ nếu có) • " + searchState.hosoCrew.length + " bằng cấp • " + searchState.hosoShip.length + " hồ sơ tàu • " + searchState.vattu.length + " vật tư • " + vbNote + " • " + fmNote, "warn");
          } else {
            setSearchStatusText(searchState.hosoCrew.length + " bằng cấp • " + searchState.hosoShip.length + " hồ sơ tàu • " + searchState.vattu.length + " vật tư • " + vbNote + " • " + fmNote, "ok");
          }
        }
      }).catch(function (err) {
        if (isManual) setButtonState(refreshBtn, "reset");
        setSearchStatusText("Không thể xử lý dữ liệu Google Sheets. Thử làm mới lại.", "error");
        console.error("Không thể xử lý dữ liệu tra cứu từ Google Sheets:", err);
      }).finally(function () {
        isLoadingSearchData = false;
      });
    }

    // ============================================================
    // 4. CẬP NHẬT KPI & HIỂN THỊ KẾT QUẢ (CÁCH 1 + CÁCH 2 + CÁCH 3)
    // ============================================================
    function updateKpiCards() {
      var uniqueCrew = {};
      var alertCount = 0;
      var alertSamples = [];
      function pushAlertSample(label) {
        var clean = String(label || "").trim();
        if (!clean || alertSamples.length >= 3) return;
        if (alertSamples.indexOf(clean) === -1) {
          alertSamples.push(clean);
        }
      }

      searchState.hosoCrew.forEach(function (item) {
        uniqueCrew[item.name] = true;
        if (item.statusLevel === "EXPIRED" || item.statusLevel === "SOON") {
          alertCount++;
          pushAlertSample(item.name);
        }
      });

      var uniqueShips = {};
      searchState.hosoShip.forEach(function (item) {
        uniqueShips[item.shipName] = true;
        if (item.statusLevel === "EXPIRED" || item.statusLevel === "SOON") {
          alertCount++;
          pushAlertSample(item.shipName + (item.techTitle ? " (" + item.techTitle + ")" : ""));
        }
      });

      var p05 = 0, p07 = 0, p08 = 0;
      searchState.vattu.forEach(function (v) {
        if (v.cano.indexOf("05") !== -1) p05++;
        else if (v.cano.indexOf("07") !== -1) p07++;
        else if (v.cano.indexOf("08") !== -1) p08++;
        if (v.statusLevel === "EXPIRED" || v.statusLevel === "SOON") {
          alertCount++;
          pushAlertSample(v.name + (v.cano ? " (" + v.cano + ")" : ""));
        }
      });

      searchState.alertCount = alertCount;
      searchState.alertSamples = alertSamples;

      var uniqueDocs = {};
      searchState.vanban.forEach(function (v) {
        var key = v.code || v.title;
        if (key) uniqueDocs[key] = true;
      });
      var uniqueDocCount = Object.keys(uniqueDocs).length;

      document.getElementById("kpiCrewCount").textContent = Object.keys(uniqueCrew).length + " người";
      document.getElementById("kpiCrewSub").textContent = "Quản lý " + searchState.hosoCrew.length + " bằng cấp / chứng chỉ";

      document.getElementById("kpiShipCount").textContent = Object.keys(uniqueShips).length + " cano";
      document.getElementById("kpiShipSub").textContent = "Quản lý " + searchState.hosoShip.length + " dòng đăng kiểm & thông số";

      var alertCard = document.getElementById("kpiCardAlert");
      if (alertCard) alertCard.classList.toggle("warn-card", alertCount > 0);
      document.getElementById("kpiAlertCount").textContent = alertCount + " mục";
      document.getElementById("kpiAlertSub").textContent = alertCount > 0 ? "Bấm để lọc các mục cần gia hạn" : "Tất cả đều đang còn hạn tốt";

      document.getElementById("kpiVattuCount").textContent = searchState.vattu.length + " mục";
      document.getElementById("kpiVattuSub").textContent = "P08: " + p08 + " • P07: " + p07 + " • P05: " + p05;

      document.getElementById("kpiVanbanCount").textContent = uniqueDocCount + " văn bản";
      document.getElementById("kpiVanbanSub").textContent = searchState.vanban.length > 0
        ? (searchState.vanban.length + " mục điều khoản tra cứu")
        : "Tạo thêm tab VANBAN để lưu văn bản";
        var uniqueFmCats = {};
      searchState.filemau.forEach(function (fm) {
        if (fm.category) uniqueFmCats[fm.category] = true;
      });
      var fmCatCount = Object.keys(uniqueFmCats).length;
      var kpiFmEl = document.getElementById("kpiFileMauCount");
      var kpiFmSubEl = document.getElementById("kpiFileMauSub");
      if (kpiFmEl) kpiFmEl.textContent = searchState.filemau.length + " mẫu";
      if (kpiFmSubEl) {
        kpiFmSubEl.textContent = searchState.filemau.length > 0
          ? (fmCatCount + " nhóm lĩnh vực • Xem & tải")
          : "Chưa có dữ liệu tab FILEMAU";
      }
      syncShipChipsUI();
      syncAlertRibbonUI();
    }

    function normalizeVi(str) {
      return String(str || "")
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/đ/g, "d");
    }

    function escapeHtml(str) {
      return String(str || "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");
    }


    // Cách 1: Tìm vị trí khớp trong chuỗi gốc kể cả khi người dùng gõ không dấu (ví dụ: "ac quy" -> "Ắc quy")
    function findAccentInsensitiveRanges(text, rawKw) {
      var str = String(text || "").normalize("NFC");
      var kwNorm = normalizeVi(rawKw).trim();
      if (!str || !kwNorm) return [];

      var tokens = kwNorm.split(/\s+/).filter(Boolean);
      if (!tokens.length) return [];

      var normChars = "";
      var indexMap = [];
      for (var i = 0; i < str.length; i++) {
        var n = normalizeVi(str[i]);
        for (var k = 0; k < n.length; k++) {
          normChars += n[k];
          indexMap.push(i);
        }
      }

      var rawRanges = [];
      tokens.forEach(function (tok) {
        var pos = 0;
        while (pos < normChars.length) {
          var found = normChars.indexOf(tok, pos);
          if (found === -1) break;
          var startOrig = indexMap[found];
          var endOrig = indexMap[found + tok.length - 1] + 1;
          rawRanges.push([startOrig, endOrig]);
          pos = found + tok.length;
        }
      });

      if (!rawRanges.length) return [];
      rawRanges.sort(function (a, b) { return a[0] - b[0]; });

      var merged = [rawRanges[0]];
      for (var j = 1; j < rawRanges.length; j++) {
        var last = merged[merged.length - 1];
        if (rawRanges[j][0] <= last[1]) {
          last[1] = Math.max(last[1], rawRanges[j][1]);
        } else {
          merged.push(rawRanges[j]);
        }
      }
      return merged;
    }

    function highlightText(text, rawKw) {
      var str = String(text || "").normalize("NFC");
      if (!rawKw) return escapeHtml(str);
      var ranges = findAccentInsensitiveRanges(str, rawKw);
      if (!ranges.length) return escapeHtml(str);

      var html = "";
      var cursor = 0;
      ranges.forEach(function (r) {
        if (r[0] > cursor) html += escapeHtml(str.slice(cursor, r[0]));
        html += "<mark>" + escapeHtml(str.slice(r[0], r[1])) + "</mark>";
        cursor = r[1];
      });
      if (cursor < str.length) html += escapeHtml(str.slice(cursor));
      return html;
    }

    function formatVanbanSummary(summary, rawKw) {
      var raw = String(summary || "").trim();
      if (!raw) return "";
      var parts = raw.split(/\s*•\s*|\r?\n+/).map(function (s) { return s.trim(); }).filter(Boolean);
      if (!parts.length) parts = [raw];

      return '<div class="vb-bullet-list">' + parts.map(function (part) {
        var html = highlightText(part, rawKw);
        html = html.replace(/(\((?:Điều|Phụ lục|Mục|Khoản)[^)]+\))/gi, '<span class="vb-clause-ref">$1</span>');
        return '<div class="vb-bullet-item"><span class="vb-dot">•</span><span>' + html + '</span></div>';
      }).join("") + '</div>';
    }

    // Cách 1: Hỗ trợ tìm kiếm đa từ khóa linh hoạt (không bắt buộc đứng liền nhau)
    function matchKeyword(fields, normKw) {
      if (!normKw) return true;
      var combined = normalizeVi(fields.join(" "));
      var tokens = normKw.split(/\s+/).filter(Boolean);
      return tokens.every(function (tok) {
        return combined.indexOf(tok) !== -1;
      });
    }

    function renderStatusBadge(level, rawText) {
      if (!rawText) return "";
      if (level === "EXPIRED") return '<span class="badge badge-expired">' + escapeHtml(rawText) + '</span>';
      if (level === "SOON") return '<span class="badge badge-soon">' + escapeHtml(rawText) + '</span>';
      return '<span class="badge badge-ok">' + escapeHtml(rawText) + '</span>';
    }

    // Gom nhóm các dòng liền kề cùng đối tượng (Cách 1, Cách 2, Cách 3)
 function applyTableGroupStyling(tbodyId, groupKeys) {
   var tbody = document.getElementById(tbodyId);
   if (!tbody || !groupKeys || !groupKeys.length) return;
   var trs = tbody.querySelectorAll("tr");
   if (trs.length !== groupKeys.length) return;

   var groupIndex = 0;
   for (var i = 0; i < trs.length; i++) {
     if (i > 0 && groupKeys[i] !== groupKeys[i - 1]) {
       groupIndex++;
     }
     var isLastInGroup = (i === trs.length - 1) || (groupKeys[i] !== groupKeys[i + 1]);
     var gKey = String(groupIndex) + "__" + groupKeys[i];

     trs[i].classList.add(groupIndex % 2 === 0 ? "group-even" : "group-odd");
     if (isLastInGroup) {
       trs[i].classList.add("group-end");
     }
     trs[i].setAttribute("data-group-key", gKey);
   }

   if (!tbody.dataset.hoverBound) {
     tbody.dataset.hoverBound = "1";
     tbody.addEventListener("mouseover", function (e) {
       var tr = e.target.closest("tr[data-group-key]");
       if (!tr || !tbody.contains(tr)) return;
       var key = tr.getAttribute("data-group-key");
       tbody.querySelectorAll("tr[data-group-key]").forEach(function (row) {
         row.classList.toggle("group-hover", row.getAttribute("data-group-key") === key);
       });
     });
     tbody.addEventListener("mouseleave", function () {
       tbody.querySelectorAll("tr.group-hover").forEach(function (row) {
         row.classList.remove("group-hover");
       });
     });
   }
 }
 // Trạng thái thu gọn / mở rộng mặc định của 5 bảng (true = đang thu gọn, false = đang mở)
    var sectionCollapsed = {
      blockHosoCrew: true,
      blockHosoShip: true,
      blockVattu: true,
      blockVanban: true,
      blockFilemau: true
    };

    function syncSectionCollapseUI(blockId, isCollapsed) {
      var el = document.getElementById(blockId);
      if (!el) return;
      el.classList.toggle("is-collapsed", Boolean(isCollapsed));
      var btn = el.querySelector(".section-toggle-btn");
      if (btn) {
        btn.setAttribute("aria-expanded", isCollapsed ? "false" : "true");
        var lbl = btn.querySelector(".toggle-label");
        if (lbl) lbl.textContent = isCollapsed ? "Mở rộng" : "Thu gọn";
      }
      if (isCollapsed) {
        if (blockId === "blockFilemau" && typeof closeFilemauPreview === "function") {
          closeFilemauPreview();
        }
        if (blockId === "blockVanban" && typeof closeVanbanPreview === "function") {
          closeVanbanPreview();
        }
      }
    }

    function toggleSectionBlock(blockId) {
      var el = document.getElementById(blockId);
      if (!el) return;
      var willCollapse = !el.classList.contains("is-collapsed");
      sectionCollapsed[blockId] = willCollapse;
      syncSectionCollapseUI(blockId, willCollapse);
      updateCollapseAllBtnState();
    }

    function updateCollapseAllBtnState() {
      var barBtn = document.getElementById("btnToggleAllSections");
      if (!barBtn) return;
      var barLbl = document.getElementById("btnToggleAllSectionsLabel");
      var visibleBlocks = Object.keys(sectionCollapsed).map(function (id) {
        return document.getElementById(id);
      }).filter(function (el) {
        return el && el.style.display !== "none";
      });
      var anyExpanded = visibleBlocks.some(function (el) {
        return !el.classList.contains("is-collapsed");
      });
      var nextLabel = anyExpanded ? "Thu gọn tất cả" : "Mở rộng tất cả";
      if (barLbl) {
        barLbl.textContent = nextLabel;
      } else {
        barBtn.textContent = nextLabel;
      }
      barBtn.setAttribute("data-action", anyExpanded ? "collapse" : "expand");
      barBtn.setAttribute("aria-expanded", anyExpanded ? "true" : "false");
    }

    function toggleAllVisibleSections() {
      var btn = document.getElementById("btnToggleAllSections");
      var shouldCollapse = btn && btn.getAttribute("data-action") === "collapse";
      var hasFilter = Boolean(normalizeVi(searchState.keyword)) || searchState.scope !== "ALL" || searchState.status !== "ALL" || searchState.ship !== "ALL";
      Object.keys(sectionCollapsed).forEach(function (id) {
        var el = document.getElementById(id);
        if (!el) return;
        if (hasFilter && el.style.display === "none") return;
        if (!hasFilter) {
          sectionCollapsed[id] = shouldCollapse;
        }
        syncSectionCollapseUI(id, shouldCollapse);
      });
      updateCollapseAllBtnState();
    }   
 function renderAllTables() {
      var rawKw = searchState.keyword;
      var normKw = normalizeVi(rawKw);
      var scope = searchState.scope;
      var status = searchState.status;
      var ship = searchState.ship || "ALL";
      var shipDigit = (ship === "P05" || ship === "P07" || ship === "P08") ? ship.slice(1) : "";
      var hasAnyResettableState = Boolean(normKw) || scope !== "ALL" || status !== "ALL" || ship !== "ALL";
      var hasActiveFilter = Boolean(normKw) || status !== "ALL" || ship !== "ALL";
      var resetBtn = document.getElementById("btnResetFilters");
      if (resetBtn) resetBtn.classList.toggle("show", hasAnyResettableState);

      // 1. Lọc Bảng 1: Hồ sơ & Bằng cấp thuyền viên
      var filteredCrew = searchState.hosoCrew.filter(function (item) {
        if (scope !== "ALL" && scope !== "HOSO_CREW") return false;
        if (shipDigit) return false;
        if (status === "ALERT" && item.statusLevel === "OK") return false;
        if (status === "OK" && item.statusLevel !== "OK") return false;
        return matchKeyword([item.name, item.dob, item.category, item.role, item.certCode, item.docNo, item.expiry, item.statusRaw], normKw);
      });

      document.getElementById("countHosoCrew").textContent = filteredCrew.length;
      var tbodyCrew = document.getElementById("tbodyHosoCrew");
      if (!filteredCrew.length) {
        tbodyCrew.innerHTML = renderTableEmptyState(9, "Không tìm thấy hồ sơ / bằng cấp thuyền viên phù hợp");
      } else {
        tbodyCrew.innerHTML = filteredCrew.map(function (item, idx) {
       var isSameCrew = idx > 0 && normalizeVi(item.name) === normalizeVi(filteredCrew[idx - 1].name);
       return "<tr>" +
         "<td class='center-cell'>" + (idx + 1) + "</td>" +
         "<td class='nowrap-cell'>" + (isSameCrew ? "" : "<b>" + highlightText(item.name, rawKw) + "</b>") + "</td>" +
         "<td class='nowrap-cell center-cell'>" + (isSameCrew ? "" : highlightText(item.dob, rawKw)) + "</td>" +
         "<td class='nowrap-cell'>" + (isSameCrew ? "" : highlightText(item.category, rawKw)) + "</td>" +
         "<td class='nowrap-cell'>" + (isSameCrew ? "" : highlightText(item.role, rawKw)) + "</td>" +
         "<td><b>" + highlightText(item.certCode, rawKw) + "</b></td>" +
         "<td>" + highlightText(item.docNo, rawKw) + "</td>" +
         "<td class='nowrap-cell center-cell'>" + highlightText(item.expiry, rawKw) + "</td>" +
         "<td class='nowrap-cell center-cell'>" + renderStatusBadge(item.statusLevel, item.statusRaw) + "</td>" +
       "</tr>";
     }).join("");
      }

      // 2. Lọc Bảng 2: Hồ sơ phương tiện / Cano
      var filteredShip = searchState.hosoShip.filter(function (item) {
        if (scope !== "ALL" && scope !== "HOSO_SHIP") return false;
        if (shipDigit && String(item.shipName || "").indexOf(shipDigit) === -1) return false;
        if (status === "ALERT" && item.statusLevel === "OK") return false;
        if (status === "OK" && item.statusLevel !== "OK") return false;
        return matchKeyword([item.shipName, item.yearArea, item.vehicleType, item.vehicleClass, item.techTitle, item.detail, item.expiry, item.statusRaw], normKw);
      });

      document.getElementById("countHosoShip").textContent = filteredShip.length;
      var tbodyShip = document.getElementById("tbodyHosoShip");
      if (!filteredShip.length) {
        tbodyShip.innerHTML = renderTableEmptyState(8, "Không tìm thấy hồ sơ phương tiện / cano phù hợp");
      } else {
        tbodyShip.innerHTML = filteredShip.map(function (item, idx) {
       var prevShip = idx > 0 ? filteredShip[idx - 1] : null;
       var isSameShip = prevShip && normalizeVi(item.shipName) === normalizeVi(prevShip.shipName);
       return "<tr>" +
         "<td class='center-cell'>" + (idx + 1) + "</td>" +
         "<td class='nowrap-cell'>" + (isSameShip ? "" : "<span class='badge badge-ship'>" + highlightText(item.shipName, rawKw) + "</span>") + "</td>" +
         "<td>" + highlightText(item.vehicleType, rawKw) + "</td>" +
         "<td>" + highlightText(item.vehicleClass, rawKw) + "</td>" +
         "<td><b>" + highlightText(item.techTitle, rawKw) + "</b></td>" +
         "<td>" + highlightText(item.detail, rawKw) + "</td>" +
         "<td class='nowrap-cell center-cell'>" + highlightText(item.expiry, rawKw) + "</td>" +
         "<td class='nowrap-cell center-cell'>" + renderStatusBadge(item.statusLevel, item.statusRaw) + "</td>" +
       "</tr>";
     }).join("");
      }

      // 3. Lọc Bảng 3: Vật tư & Trang thiết bị Cano
      var filteredVattu = searchState.vattu.filter(function (item) {
        if (scope !== "ALL" && scope !== "VATTU") return false;
        if (shipDigit && String(item.cano || "").indexOf(shipDigit) === -1) return false;
        if (status === "ALERT" && item.statusLevel === "OK") return false;
        if (status === "OK" && item.statusLevel !== "OK") return false;
        return matchKeyword([item.cano, item.name, item.type, item.model, item.unit, item.note, item.expiry, item.statusRaw], normKw);
      });

      document.getElementById("countVattu").textContent = filteredVattu.length;
      var tbodyVattu = document.getElementById("tbodyVattu");
      if (!filteredVattu.length) {
        tbodyVattu.innerHTML = renderTableEmptyState(10, "Không tìm thấy vật tư phù hợp");
      } else {
        tbodyVattu.innerHTML = filteredVattu.map(function (item, idx) {
       var isSameCano = idx > 0 && normalizeVi(item.cano) === normalizeVi(filteredVattu[idx - 1].cano);
       return "<tr>" +
         "<td class='nowrap-cell'>" + (isSameCano ? "" : "<span class='badge badge-ship'>" + highlightText(item.cano, rawKw) + "</span>") + "</td>" +
         "<td class='center-cell'>" + escapeHtml(item.stt) + "</td>" +
         "<td><b>" + highlightText(item.name, rawKw) + "</b></td>" +
         "<td>" + highlightText(item.type, rawKw) + "</td>" +
         "<td>" + highlightText(item.model, rawKw) + "</td>" +
         "<td class='nowrap-cell center-cell'>" + escapeHtml(item.unit) + "</td>" +
         "<td class='nowrap-cell center-cell' style='font-weight:700;'>" + escapeHtml(item.qty) + "</td>" +
         "<td>" + highlightText(item.note, rawKw) + "</td>" +
         "<td class='nowrap-cell center-cell'>" + highlightText(item.expiry, rawKw) + "</td>" +
         "<td class='nowrap-cell center-cell'>" + renderStatusBadge(item.statusLevel, item.statusRaw) + "</td>" +
       "</tr>";
     }).join("");
      }

      // 4. Cách 2: Lọc Bảng 4 (Văn bản & Quy chế) hỗ trợ cả bộ lọc Đối tượng nếu văn bản có nhắc tới
      var filteredVanban = searchState.vanban.filter(function (item) {
        if (scope !== "ALL" && scope !== "VANBAN") return false;
        if (shipDigit) return false;
        if (status === "ALERT") return false;
        return matchKeyword([item.code, item.title, item.category, item.summary], normKw);
      });

      document.getElementById("countVanban").textContent = filteredVanban.length;
      var tbodyVanban = document.getElementById("tbodyVanban");
      if (!filteredVanban.length) {
        tbodyVanban.innerHTML = renderTableEmptyState(6, "Không tìm thấy văn bản / điều khoản phù hợp");
      } else {
        tbodyVanban.innerHTML = filteredVanban.map(function (item, idx) {
       var prevVb = idx > 0 ? filteredVanban[idx - 1] : null;
       var isSameDoc = prevVb && normalizeVi(item.code || item.title) === normalizeVi(prevVb.code || prevVb.title);
       var isSameCat = isSameDoc && normalizeVi(item.category) === normalizeVi(prevVb.category);
       var rawLink = (item.link || "").trim();
       var isSameLink = isSameDoc && normalizeVi(rawLink) === normalizeVi((prevVb.link || "").trim());

       var linkHtml = "";
       if (!isSameLink) {
         var vbUrls = getDriveFileUrls(rawLink);
         if (vbUrls.previewUrl) {
           linkHtml = '<div class="fm-actions-wrap">' +
             '<button type="button" class="fm-btn fm-btn-preview" onclick="openVanbanPreview(' + item.origIdx + ')">👁️ Xem</button>' +
             '<a class="fm-btn fm-btn-download" href="' + escapeHtml(vbUrls.downloadUrl) + '" target="_blank" rel="noopener">📥 Tải gốc</a>' +
           '</div>';
         } else if (/^https?:\/\//i.test(rawLink)) {
           linkHtml = '<a class="doc-link-btn" href="' + escapeHtml(rawLink) + '" target="_blank" rel="noopener">📄 Mở văn bản</a>';
         } else if (rawLink) {
           linkHtml = '<span class="doc-ref-tag">📁 ' + escapeHtml(rawLink) + '</span>';
         } else {
           linkHtml = '<span style="color:#94a3b8; font-size:12px;">Không có link</span>';
         }
       }
       return "<tr>" +
         "<td class='center-cell'>" + (idx + 1) + "</td>" +
         "<td class='nowrap-cell'>" + (isSameDoc ? "" : "<b>" + highlightText(item.code, rawKw) + "</b>") + "</td>" +
         "<td>" + (isSameDoc ? "" : "<b>" + highlightText(item.title, rawKw) + "</b>") + "</td>" +
         "<td class='nowrap-cell'>" + (isSameCat ? "" : "<span class='badge badge-cat'>" + highlightText(item.category, rawKw) + "</span>") + "</td>" +
         "<td>" + formatVanbanSummary(item.summary, rawKw) + "</td>" +
         "<td class='nowrap-cell center-cell'>" + linkHtml + "</td>" +
       "</tr>";
     }).join("");
      }

      // 5. Lọc Bảng 5: Biểu mẫu & Tài liệu chuẩn (FILEMAU)
      var filteredFilemau = searchState.filemau.filter(function (item) {
        if (scope !== "ALL" && scope !== "FILEMAU") return false;
        if (shipDigit) return false;
        if (status === "ALERT") return false;
        return matchKeyword([item.code, item.title, item.category, item.note], normKw);
      });

      document.getElementById("countFilemau").textContent = filteredFilemau.length;
      var tbodyFilemau = document.getElementById("tbodyFilemau");
      if (!filteredFilemau.length) {
        tbodyFilemau.innerHTML = renderTableEmptyState(6, "Không tìm thấy biểu mẫu / file mẫu phù hợp");
      } else {
        tbodyFilemau.innerHTML = filteredFilemau.map(function (item, idx) {
          var prevFm = idx > 0 ? filteredFilemau[idx - 1] : null;
          var isSameCat = prevFm && item.category && normalizeVi(item.category) === normalizeVi(prevFm.category);
          var origUrls = getDriveFileUrls(item.linkOriginal);
          var copyRaw = String(item.linkCopy || "").trim();
          var hasCopy = /^https?:\/\//i.test(copyRaw);

          var actionsHtml = "";
          if (origUrls.valid) {
            actionsHtml += '<button type="button" class="fm-btn fm-btn-preview" onclick="openFilemauPreview(' + item.origIdx + ')">👁️ Xem</button>';
            actionsHtml += '<a class="fm-btn fm-btn-download" href="' + escapeHtml(origUrls.downloadUrl) + '" target="_blank" rel="noopener">📥 Tải gốc</a>';
          }
          if (hasCopy) {
            actionsHtml += '<a class="fm-btn fm-btn-copy" href="' + escapeHtml(copyRaw) + '" target="_blank" rel="noopener">📝 Bản sao</a>';
          }
          if (!origUrls.valid && !hasCopy) {
            actionsHtml = item.linkOriginal
              ? '<span class="doc-ref-tag">📁 ' + escapeHtml(item.linkOriginal) + '</span>'
              : '<span class="doc-ref-tag">⏳ Chờ gắn link</span>';
          }

          var titleCellHtml = origUrls.valid
            ? '<button type="button" class="fm-name-btn" onclick="openFilemauPreview(' + item.origIdx + ')">' + highlightText(item.title, rawKw) + '</button>'
            : '<b>' + highlightText(item.title, rawKw) + '</b>';

          return "<tr>" +
            "<td class='center-cell'>" + (idx + 1) + "</td>" +
            "<td class='nowrap-cell'><b>" + highlightText(item.code, rawKw) + "</b></td>" +
            "<td>" + titleCellHtml + "</td>" +
            "<td class='nowrap-cell'>" + (isSameCat ? "" : (item.category ? "<span class='badge badge-cat'>" + highlightText(item.category, rawKw) + "</span>" : "")) + "</td>" +
            "<td>" + highlightText(item.note, rawKw) + "</td>" +
            "<td class='nowrap-cell center-cell'><div class='fm-actions-wrap'>" + actionsHtml + "</div></td>" +
          "</tr>";
        }).join("");
      }

      // 6. Cách 3: Điều khiển hiển thị & Ưu tiên đẩy bảng có kết quả tìm kiếm lên trên cùng
      var sections = [
        { id: "blockHosoCrew", scopeKey: "HOSO_CREW", count: filteredCrew.length, order: 1 },
        { id: "blockHosoShip", scopeKey: "HOSO_SHIP", count: filteredShip.length, order: 2 },
        { id: "blockVattu", scopeKey: "VATTU", count: filteredVattu.length, order: 3 },
        { id: "blockVanban", scopeKey: "VANBAN", count: filteredVanban.length, order: 4 },
        { id: "blockFilemau", scopeKey: "FILEMAU", count: filteredFilemau.length, order: 5 }
      ];

      if (scope !== "ALL" && scope !== "FILEMAU") {
        closeFilemauPreview();
      }
      if (scope !== "ALL" && scope !== "VANBAN") {
        closeVanbanPreview();
      }

      var container = document.getElementById("tablesContainer");
      var totalMatches = sections.reduce(function (acc, s) { return acc + s.count; }, 0);
      var dataLoaded = (searchState.hosoCrew.length + searchState.hosoShip.length + searchState.vattu.length + searchState.vanban.length + searchState.filemau.length) > 0;

      var emptyBox = document.getElementById("emptyGlobalBox");
      if (emptyBox) {
        emptyBox.classList.toggle("show", dataLoaded && hasAnyResettableState && totalMatches === 0 && scope === "ALL");
      }

      var orderedSections = sections.slice().sort(function (a, b) {
        if (hasActiveFilter) {
          if ((a.count > 0) !== (b.count > 0)) return b.count > 0 ? 1 : -1;
          if (normKw && a.count !== b.count) return b.count - a.count;
        }
        return a.order - b.order;
      });

      var orderedEls = [];
      orderedSections.forEach(function (sec) {
        var el = document.getElementById(sec.id);
        if (!el) return;

        var visible = true;
        if (scope !== "ALL" && scope !== sec.scopeKey) {
          visible = false;
        } else if (hasActiveFilter && scope === "ALL" && totalMatches > 0 && sec.count === 0) {
          visible = false;
        } else if (dataLoaded && hasAnyResettableState && totalMatches === 0 && scope === "ALL") {
          visible = false;
        }

        el.style.display = visible ? "block" : "none";
        if (visible) {
          var shouldCollapse = hasAnyResettableState ? false : Boolean(sectionCollapsed[sec.id]);
          syncSectionCollapseUI(sec.id, shouldCollapse);
        } else {
          if (sec.id === "blockFilemau") closeFilemauPreview();
          if (sec.id === "blockVanban") closeVanbanPreview();
        }
        orderedEls.push(el);
      });

      if (container && orderedEls.length) {
        var existingBlocks = Array.prototype.slice.call(container.children).filter(function (ch) {
          return ch.classList && ch.classList.contains("section-block");
        });
        var needsReorder = existingBlocks.length !== orderedEls.length || orderedEls.some(function (node, idx) {
          return existingBlocks[idx] !== node;
        });
        if (needsReorder) {
          var cursor = existingBlocks[0] || null;
          orderedEls.forEach(function (node) {
            while (cursor && (!cursor.classList || !cursor.classList.contains("section-block"))) {
              cursor = cursor.nextElementSibling;
            }
            if (node === cursor) {
              cursor = cursor ? cursor.nextElementSibling : null;
            } else {
              container.insertBefore(node, cursor);
            }
          });
        }
      }

      var collapseBar = document.getElementById("sectionsCollapseBar");
      if (collapseBar) {
        var visibleCount = sections.filter(function (sec) {
          var blockEl = document.getElementById(sec.id);
          return blockEl && blockEl.style.display !== "none";
        }).length;
        collapseBar.style.display = visibleCount > 0 ? "flex" : "none";
      }
      updateCollapseAllBtnState();

      // Áp dụng tô màu theo nhóm, đường kẻ chốt nhóm & sáng nhóm khi rê chuột cho cả 5 bảng
      applyTableGroupStyling("tbodyHosoCrew", filteredCrew.map(function (item) { return normalizeVi(item.name); }));
      applyTableGroupStyling("tbodyHosoShip", filteredShip.map(function (item) { return normalizeVi(item.shipName); }));
      applyTableGroupStyling("tbodyVattu", filteredVattu.map(function (item) { return normalizeVi(item.cano); }));
      applyTableGroupStyling("tbodyVanban", filteredVanban.map(function (item) { return normalizeVi(item.code || item.title); }));
      applyTableGroupStyling("tbodyFilemau", filteredFilemau.map(function (item) { return normalizeVi(item.category); }));
      syncShipChipsUI();
      syncAlertRibbonUI();
    }

    // ============================================================
 // 5. TRỢ LÝ HỎI ĐÁP GEMINI AI (CÁCH 2: GỌI TRỰC TIẾP TỪ TRÌNH DUYỆT)
 // ============================================================
 const GEMINI_KEY_STORAGE = "pilotboat_gemini_api_key";

 function readGeminiApiKey() {
   try {
     return localStorage.getItem(GEMINI_KEY_STORAGE) || "";
   } catch (e) {
     return "";
   }
 }

 function writeGeminiApiKey(val) {
   try {
     if (val) {
       localStorage.setItem(GEMINI_KEY_STORAGE, val);
     } else {
       localStorage.removeItem(GEMINI_KEY_STORAGE);
     }
   } catch (e) {}
 }

 function updateGeminiKeyButtonLabel() {
   var lbl = document.getElementById("geminiKeyStatusLabel");
   if (!lbl) return;
   var saved = readGeminiApiKey();
   lbl.textContent = saved ? "Đã lưu Key" : "Cài API Key";
 }

 function configureGeminiApiKey() {
   var modal = document.getElementById("geminiKeyModal");
   var inp = document.getElementById("geminiKeyModalInput");
   if (!modal || !inp) return;
   inp.type = "password";
   inp.value = readGeminiApiKey();
   modal.classList.add("show");
   setTimeout(function () { inp.focus(); }, 50);
 }

 function closeGeminiKeyModal() {
   var modal = document.getElementById("geminiKeyModal");
   if (modal) modal.classList.remove("show");
 }

 function toggleGeminiKeyVisibility() {
   var inp = document.getElementById("geminiKeyModalInput");
   if (inp) inp.type = (inp.type === "password") ? "text" : "password";
 }

 function saveGeminiKeyModal() {
   var inp = document.getElementById("geminiKeyModalInput");
   var trimmed = inp ? inp.value.trim() : "";
   writeGeminiApiKey(trimmed);
   updateGeminiKeyButtonLabel();
   closeGeminiKeyModal();
 }

 function clearGeminiKeyModal() {
   writeGeminiApiKey("");
   var inp = document.getElementById("geminiKeyModalInput");
   if (inp) inp.value = "";
   updateGeminiKeyButtonLabel();
   closeGeminiKeyModal();
 }

 function buildPilotDataContextForAi(question) {
   var lines = [];

   if (searchState.hosoCrew.length) {
     lines.push("=== 1. HỒ SƠ & BẰNG CẤP THUYỀN VIÊN ===");
     searchState.hosoCrew.forEach(function (c) {
       lines.push("- " + c.name + " (" + c.dob + ") | " + c.role + " | " + c.certCode + " | Số: " + c.docNo + " | Hạn: " + (c.expiry || "Không thời hạn") + " | TT: " + c.statusRaw);
     });
   }

   if (searchState.hosoShip.length) {
     lines.push("\n=== 2. HỒ SƠ PHƯƠNG TIỆN / CANO ===");
     searchState.hosoShip.forEach(function (s) {
       lines.push("- " + s.shipName + " | " + s.techTitle + ": " + s.detail + " | Hạn: " + (s.expiry || "-") + " | TT: " + s.statusRaw);
     });
   }

   if (searchState.vattu.length) {
     lines.push("\n=== 3. VẬT TƯ & THIẾT BỊ CANO ===");
     searchState.vattu.forEach(function (v) {
       lines.push("- " + v.cano + " | " + v.name + " (" + v.model + ") | SL: " + v.qty + " " + v.unit + " | Hạn: " + (v.expiry || "-") + " | TT: " + v.statusRaw);
     });
   }

   if (searchState.vanban.length) {
     lines.push("\n=== 4. VĂN BẢN & QUY CHẾ NỘI BỘ ===");
     searchState.vanban.forEach(function (vb) {
       lines.push("- [" + vb.code + "] " + vb.title + " (" + vb.category + "): " + vb.summary);
     });
   }

   if (searchState.filemau.length) {
     lines.push("\n=== 5. BIỂU MẪU & FILE MẪU (FILEMAU) ===");
     searchState.filemau.forEach(function (fm) {
       lines.push("- [" + fm.code + "] " + fm.title + " (" + fm.category + ")" + (fm.note ? ": " + fm.note : ""));
     });
   }
   return lines.join("\n");
 }

 function formatAiMarkdownToHtml(text) {
   var safe = escapeHtml(text || "");
   safe = safe.replace(/^#{1,3}\s+(.+)$/gm, "<b>$1</b>");
   safe = safe.replace(/\*\*(.+?)\*\*/g, "<b>$1</b>");
   safe = safe.replace(/^\s*[-*]\s+(.+)$/gm, "• $1");
   safe = safe.replace(/\*([^*\s][^*\n]*?[^*\s]|[^*\s])\*/g, "<i>$1</i>");
   safe = safe.replace(/`([^`\n]+?)`/g, "<code>$1</code>");
   safe = safe.replace(/\n/g, "<br>");
   return safe;
 }

 async function askGeminiAssistant() {
   var inp = document.getElementById("geminiPromptInput");
   var btn = document.getElementById("btnAskGemini");
   var panel = document.getElementById("geminiAnswerPanel");
   var bodyEl = document.getElementById("geminiAnswerBody");
   var metaEl = document.getElementById("geminiAnswerMeta");

   var question = inp ? inp.value.trim() : "";
   if (!question) {
     if (inp) inp.focus();
     return;
   }

   var apiKey = readGeminiApiKey();
   if (!apiKey) {
     configureGeminiApiKey();
     return;
   }

   panel.classList.add("show");
   metaEl.textContent = "🤖 Trợ lý Gemini đang xử lý...";
   bodyEl.innerHTML =
     '<div class="ai-thinking-steps" id="aiThinkingSteps">' +
       '<div class="ai-step-item is-active" data-step="0"><span class="ai-step-dot"></span><span class="ai-thinking-shimmer">Bước 1/3: Đang quét hồ sơ thuyền viên &amp; phương tiện...</span></div>' +
       '<div class="ai-step-item" data-step="1"><span class="ai-step-dot"></span><span>Bước 2/3: Đang đối chiếu vật tư &amp; văn bản quy định...</span></div>' +
       '<div class="ai-step-item" data-step="2"><span class="ai-step-dot"></span><span>Bước 3/3: Đang tổng hợp câu trả lời chi tiết...</span></div>' +
     '</div>';
   setButtonState(btn, "loading", "Đang xử lý...");

   var stepIdx = 0;
   var stepTimer = setInterval(function () {
     var container = document.getElementById("aiThinkingSteps");
     if (!container) return;
     var items = container.querySelectorAll(".ai-step-item");
     if (stepIdx < items.length - 1) {
       items[stepIdx].classList.remove("is-active");
       items[stepIdx].classList.add("is-done");
       var prevText = items[stepIdx].querySelector("span:last-child");
       if (prevText) prevText.classList.remove("ai-thinking-shimmer");
       stepIdx++;
       items[stepIdx].classList.add("is-active");
       var curText = items[stepIdx].querySelector("span:last-child");
       if (curText) curText.classList.add("ai-thinking-shimmer");
     }
   }, 900);

   var contextText = buildPilotDataContextForAi(question);
   var fullPrompt =
     "Bạn là Trợ lý AI nghiệp vụ của Đội tàu Hoa tiêu (Pilotboat). " +
     "Hãy trả lời ngắn gọn, rõ ràng, gạch đầu dòng dễ đọc bằng tiếng Việt.\n" +
     "- Nếu câu hỏi liên quan đến thuyền viên, bằng cấp, đăng kiểm cano (Pilot 05, 07, 08), vật tư hoặc văn bản nội bộ: hãy ưu tiên đối chiếu chính xác từ DỮ LIỆU ĐỘI TÀU dưới đây.\n" +
     "- Nếu câu hỏi mở rộng về luật hàng hải, thông tư, nghị định hoặc kỹ thuật máy tàu không có trong bảng: hãy dùng kiến thức chuyên ngành hàng hải để giải đáp đầy đủ và ghi chú rõ.\n\n" +
     "DỮ LIỆU ĐỘI TÀU HIỆN TẠI:\n" + contextText + "\n\n" +
     "CÂU HỎI CỦA TỔ TRƯỞNG: " + question;

   var controller = typeof AbortController !== "undefined" ? new AbortController() : null;
   var abortTimer = controller ? setTimeout(function () { controller.abort(); }, 30000) : null;

   async function callGeminiModel(modelId) {
     var url = "https://generativelanguage.googleapis.com/v1beta/models/" + encodeURIComponent(modelId) + ":generateContent?key=" + encodeURIComponent(apiKey);
     var resp = await fetch(url, {
       method: "POST",
       signal: controller ? controller.signal : undefined,
       headers: { "Content-Type": "application/json" },
       body: JSON.stringify({
         contents: [{ parts: [{ text: fullPrompt }] }]
       })
     });
     var data = await resp.json().catch(function () { return {}; });
     return { resp: resp, data: data, modelId: modelId };
   }

   var aiSucceeded = false;
   try {
     var result = await callGeminiModel("gemini-3.5-flash-lite");

     if (!result.resp.ok) {
       var errMsg = (result.data && result.data.error && result.data.error.message) ? result.data.error.message : ("HTTP " + result.resp.status);
       metaEl.textContent = "⚠️ Lỗi kết nối Gemini API";
       bodyEl.innerHTML = "<span style='color:#dc2626;'>Không thể gọi Gemini: " + escapeHtml(errMsg) + "</span><br><small>Kiểm tra lại nút 🔑 Cài API Key ở bên phải.</small>";
     } else {
       var answer = (result.data.candidates && result.data.candidates[0] && result.data.candidates[0].content && result.data.candidates[0].content.parts)
         ? result.data.candidates[0].content.parts.map(function (p) { return p.text || ""; }).join("")
         : "Không nhận được nội dung phản hồi từ Gemini.";
       metaEl.textContent = "✅ Trả lời từ " + result.modelId + " • Hỏi: \"" + question + "\"";
       bodyEl.innerHTML = formatAiMarkdownToHtml(answer);
       aiSucceeded = true;
     }
   } catch (err) {
     metaEl.textContent = err && err.name === "AbortError" ? "⚠️ Quá thời gian chờ (30s)" : "⚠️ Lỗi mạng";
     bodyEl.innerHTML = "<span style='color:#dc2626;'>Lỗi kết nối: " + escapeHtml(err && err.message ? err.message : "Timeout") + "</span>";
   } finally {
     clearInterval(stepTimer);
     if (abortTimer) clearTimeout(abortTimer);
     if (aiSucceeded) {
       setButtonState(btn, "done", "Đã trả lời");
     } else {
       setButtonState(btn, "reset");
     }
   }
 }

 function clearGeminiPrompt() {
   var inp = document.getElementById("geminiPromptInput");
   if (!inp) return;
   inp.value = "";
   inp.focus();
 }

 function setAiPromptAndAsk(text) {
   if (searchState.dockMode !== "AI") {
     setTcDockMode("AI");
   }
   var inp = document.getElementById("geminiPromptInput");
   if (!inp) return;
   inp.value = text;
   inp.focus();
   askGeminiAssistant();
 }

 function toggleExecBanner(bannerId, btnId) {
   var banner = document.getElementById(bannerId);
   var btn = document.getElementById(btnId);
   if (!banner || !btn) return;
   var willCollapse = !banner.classList.contains("collapsed");
   banner.classList.toggle("collapsed", willCollapse);
   btn.setAttribute("aria-expanded", willCollapse ? "false" : "true");
   var lbl = btn.querySelector(".exec-toggle-label");
   if (lbl) {
     lbl.textContent = willCollapse ? "Giới thiệu hệ thống" : "Thu gọn";
   }
 }

 function scrollToTopPilot() {
   var reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
   window.scrollTo({
     top: 0,
     behavior: reduceMotion ? "auto" : "smooth"
   });
 }

 (function initScrollTopBtn() {
   var btn = document.getElementById("btnScrollTop");
   var app = document.getElementById("mainAppContainer");
   if (!btn) return;
   function updateVisibility() {
     var appVisible = app && app.style.display !== "none";
     btn.classList.toggle("show", Boolean(appVisible) && window.scrollY > 220);
   }
   window.addEventListener("scroll", updateVisibility, { passive: true });
   window.addEventListener("resize", updateVisibility);
   updateVisibility();
 })();
 updateGeminiKeyButtonLabel();
 document.addEventListener("keydown", function (e) {
   if (e.key !== "Escape") return;
   var modal = document.getElementById("geminiKeyModal");
   if (modal && modal.classList.contains("show")) {
     closeGeminiKeyModal();
     return;
   }
   var openDropdowns = document.querySelectorAll(".pill-dropdown.open");
   if (openDropdowns.length) {
     openDropdowns.forEach(function (d) { d.classList.remove("open"); });
     return;
   }
   var wrap = document.getElementById("searchBoxWrap");
   var panel = document.getElementById("searchSuggestPanel");
   if (wrap && panel && wrap.classList.contains("has-suggestions")) {
     closeSuggestPanel();
     return;
   }
   var aiInp = document.getElementById("geminiPromptInput");
   var aiPanel = document.getElementById("geminiAnswerPanel");
   var isAiPanelOpen = Boolean(aiPanel && aiPanel.classList.contains("show"));
   if (searchState.dockMode === "AI" || (aiInp && document.activeElement === aiInp) || isAiPanelOpen) {
     if (searchState.dockMode === "AI" || (aiInp && document.activeElement === aiInp)) {
       clearGeminiPrompt();
     } else if (aiInp) {
       aiInp.value = "";
     }
     if (aiPanel) aiPanel.classList.remove("show");
     return;
   }
   var inp = document.getElementById("globalSearchInput");
   var hasKeyword = Boolean((searchState.keyword && searchState.keyword.trim() !== "") || (inp && inp.value.trim() !== ""));
   if (hasKeyword || searchState.scope !== "ALL" || searchState.status !== "ALL" || searchState.ship !== "ALL") {
     resetAllSearchAndFilters();
   }
 });
    // Khởi chạy kiểm tra đăng nhập dùng chung
    if (typeof initPilotAuth === "function") {
      initPilotAuth({
        appSelector: "#mainAppContainer",
        loginErrorId: "loginErr",
        reloadOnLogout: true,
        onUnlock: function () {
          if (typeof loadAllSearchData === "function") {
            loadAllSearchData();
          }
        }
      });
    }
