/* ==========================================================================
   THỜI TIẾT BIỂN — LOGIC WINDY EMBED (ĐỐI CHIẾU KÉP: GIÓ & SÓNG BIỂN)
   - Mặc định mở mới luôn ở trạm ALL (Toàn tuyến), không nạp đè trạm cũ.
   - Luôn đối chiếu mặc định 2 khung song song (Gió trái + Sóng biển/Mưa phải).
   - Lazy-load iframe chỉ khi người dùng mở #pageThoiTiet, có báo ngoại tuyến.
   - Đồng bộ cảnh biển Sáng/Tối "Cano cột phao xanh lá P7 & câu cá" theo lớp
     thời tiết thực tế và tạm dừng animation qua #pageThoiTiet.is-tab-hidden.
   ========================================================================== */
(function (global) {
  "use strict";

  var TT_UNIT_STORAGE_KEY = "pilotboat_tt_unit_v1";

  var TT_STATIONS = {
    ALL: {
      id: "ALL",
      name: "Toàn tuyến",
      sub: "3 vùng Cam Ranh · Vân Phong · Nha Trang",
      dotClass: "tt-dot-all",
      lat: 12.250,
      lon: 109.320,
      zoom: 9,
      trackPos: 0.45
    },
    P05: {
      id: "P05",
      name: "P05 · Cam Ranh",
      sub: "Vịnh Cam Ranh",
      dotClass: "tt-dot-p05",
      lat: 11.880,
      lon: 109.220,
      zoom: 11,
      trackPos: 0.14
    },
    P07: {
      id: "P07",
      name: "P07 · Vân Phong",
      sub: "Vịnh Vân Phong",
      dotClass: "tt-dot-p07",
      lat: 12.531,
      lon: 109.472,
      zoom: 11,
      trackPos: 0.86
    },
    P08: {
      id: "P08",
      name: "P08 · Nha Trang",
      sub: "Vịnh Nha Trang",
      dotClass: "tt-dot-p08",
      lat: 12.215,
      lon: 109.235,
      zoom: 11,
      trackPos: 0.56
    }
  };

  var TT_OVERLAY_META = {
    wind: { title: "Gió bề mặt (ECMWF)", product: "ecmwf" },
    gust: { title: "Gió giật mạnh (ECMWF)", product: "ecmwf" },
    waves: { title: "Sóng biển (ECMWF Waves)", product: "ecmwfWaves" },
    rain: { title: "Mưa & Dông (ECMWF)", product: "ecmwf" }
  };

  var ttState = {
    station: "ALL",
    unit: "kt",
    leftOverlay: "wind",
    rightOverlay: "waves",
    isActivated: false,
    eventsBound: false,
    stageInView: true
  };

  var ttStageResizeObserver = null;
  var ttStageViewObserver = null;
  var ttThemeObserver = null;
  var ttDropdownObserver = null;
  var ttIdleUnloadTimer = null;

  function isTtDarkTheme() {
    return document.documentElement.getAttribute("data-theme") === "dark";
  }

  function loadSavedPreferences() {
    // Lưu ý: KHÔNG nạp station từ localStorage để mỗi lần mở mới luôn về ALL (Toàn tuyến).
    try {
      var savedUnit = localStorage.getItem(TT_UNIT_STORAGE_KEY);
      if (savedUnit === "kt" || savedUnit === "km/h") {
        ttState.unit = savedUnit;
      }
    } catch (e) {}
  }

  function savePreferences() {
    try {
      localStorage.setItem(TT_UNIT_STORAGE_KEY, ttState.unit);
    } catch (e) {}
  }

  function getActiveStation() {
    return TT_STATIONS[ttState.station] || TT_STATIONS.ALL;
  }

  function syncTtStationAria() {
    var dd = document.getElementById("ttStationDropdown");
    var trigger = document.getElementById("ttStationTrigger");
    var menu = document.getElementById("ttStationMenu");
    var isOpen = Boolean(dd && dd.classList.contains("open"));
    if (trigger) {
      trigger.setAttribute("aria-expanded", isOpen ? "true" : "false");
    }
    if (!isOpen && menu) {
      menu.style.left = "";
      menu.style.right = "";
    }
  }

  function closeTtStationMenu() {
    var dd = document.getElementById("ttStationDropdown");
    if (dd && dd.classList.contains("open")) {
      dd.classList.remove("open");
    }
    syncTtStationAria();
  }

  function positionTtStationMenu() {
    var menu = document.getElementById("ttStationMenu");
    if (!menu) return;
    menu.style.left = "";
    menu.style.right = "";
    var vw = window.innerWidth || document.documentElement.clientWidth || 0;
    if (!vw) return;
    var rect = menu.getBoundingClientRect();
    if (rect.right > vw - 12) {
      menu.style.left = "auto";
      menu.style.right = "0";
      rect = menu.getBoundingClientRect();
      if (rect.left < 12) {
        menu.style.right = Math.round(rect.left - 12) + "px";
      }
    }
  }

  function toggleTtStationMenu(e) {
    if (e && e.stopPropagation) e.stopPropagation();
    var dd = document.getElementById("ttStationDropdown");
    if (!dd) return;
    var willOpen = !dd.classList.contains("open");
    if (typeof global.closeAllPillDropdowns === "function") global.closeAllPillDropdowns();
    if (typeof global.closeAllPilotHelpPopovers === "function") global.closeAllPilotHelpPopovers();
    if (typeof global.closeLtMonthMenu === "function") global.closeLtMonthMenu();
    if (typeof global.closeXlMonthYearMenu === "function") global.closeXlMonthYearMenu();
    if (typeof global.closeAllGioHdDropdowns === "function") global.closeAllGioHdDropdowns();
    dd.classList.toggle("open", willOpen);
    syncTtStationAria();
    if (willOpen) {
      positionTtStationMenu();
    }
  }

  function buildTtWavePath(totalW, baseY, amp, bottomY) {
    var d = "M0," + baseY;
    for (var x = 0; x < totalW + 320; x += 160) {
      d += " Q" + (x + 40) + "," + (baseY - amp) + " " + (x + 80) + "," + baseY +
           " T" + (x + 160) + "," + baseY;
    }
    return d + " L" + (totalW + 320) + "," + bottomY + " L0," + bottomY + " Z";
  }

  function paintTtWaves() {
    var wA = document.getElementById("ttWaveA");
    var wB = document.getElementById("ttWaveB");
    if (!wA || !wB) return;
    var dark = isTtDarkTheme();
    wA.setAttribute("opacity", dark ? "0.32" : "0.48");
    wB.setAttribute("opacity", dark ? "0.22" : "0.36");
    wA.innerHTML = '<path d="' + buildTtWavePath(1280, 138, 9, 170) + '" fill="' + (dark ? "#38bdf8" : "#0369a1") + '"/>';
    wB.innerHTML = '<path d="' + buildTtWavePath(1280, 148, 7, 170) + '" fill="#7dd3fc"/>';
  }

  function positionTtMooring(stationObj) {
    var stage = document.getElementById("ttStage");
    var grp = document.getElementById("ttMooringStage");
    if (!stage || !grp) return;
    if (window.innerWidth <= 980) {
      grp.style.transform = "";
      return;
    }
    var w = stage.clientWidth;
    if (!w || w <= 0) return;

    var st = stationObj || getActiveStation();
    var grpWidth = grp.offsetWidth || 284;
    var maxX = Math.max(16, w - grpWidth - 8);

    var controlsRight = 480;
    var controlsBar = document.getElementById("ttControlsBar");
    if (controlsBar) {
      var stageRect = stage.getBoundingClientRect();
      var barRect = controlsBar.getBoundingClientRect();
      if (barRect.width > 0) {
        controlsRight = Math.ceil(barRect.right - stageRect.left);
      }
    }

    var minX = Math.min(maxX, controlsRight + 10);
    var pos = typeof st.trackPos === "number" ? st.trackPos : 0.45;
    var x = Math.round(minX + (maxX - minX) * pos);
    grp.style.transform = "translateX(" + x + "px)";
  }

  function getTtWeatherMood() {
    if (ttState.rightOverlay === "rain") return "rain";
    if (ttState.leftOverlay === "gust") return "gust";
    return "calm";
  }

  function syncThoiTietScene(stationObj) {
    var mood = getTtWeatherMood();
    var stageEl = document.getElementById("ttStage");
    if (stageEl) {
      stageEl.classList.toggle("is-gust", mood === "gust");
      stageEl.classList.toggle("is-rain", mood === "rain");
    }

    var pillEl = document.getElementById("ttCrewStatusPill");
    if (pillEl) {
      if (mood === "rain") {
        pillEl.textContent = "⚓ Cột phao chờ cuốc · Mưa dông";
      } else if (mood === "gust") {
        pillEl.textContent = "⚓ Cột phao giữ tàu · Gió giật";
      } else {
        pillEl.textContent = "🎣 Cột phao chờ cuốc · Biển êm";
      }
    }

    paintTtWaves();
    positionTtMooring(stationObj);
  }

  function clearTtIdleUnloadTimer() {
    if (ttIdleUnloadTimer) {
      clearTimeout(ttIdleUnloadTimer);
      ttIdleUnloadTimer = null;
    }
  }

  function unloadWindyIframes() {
    clearTtIdleUnloadTimer();
    var leftIframe = document.getElementById("ttIframeLeft");
    var rightIframe = document.getElementById("ttIframeRight");
    if (leftIframe && leftIframe.dataset.loadedSrc) {
      leftIframe.src = "about:blank";
      delete leftIframe.dataset.loadedSrc;
    }
    if (rightIframe && rightIframe.dataset.loadedSrc) {
      rightIframe.src = "about:blank";
      delete rightIframe.dataset.loadedSrc;
    }
    ttState.isActivated = false;
  }

  function syncThoiTietAnimationState() {
    var pageEl = document.getElementById("pageThoiTiet");
    if (!pageEl) return;
    var isAuthOk = document.documentElement.getAttribute("data-auth") === "ok";
    var isTabActive = isAuthOk && pageEl.classList.contains("active");
    var isVisible = !document.hidden && isTabActive;
    pageEl.classList.toggle("is-tab-hidden", !isVisible);

    var stageEl = document.getElementById("ttStage");
    if (stageEl) {
      stageEl.classList.toggle("is-scene-paused", !(isVisible && ttState.stageInView));
    }

    if (!isAuthOk) {
      closeTtStationMenu();
      unloadWindyIframes();
      return;
    }

    if (!isTabActive) {
      closeTtStationMenu();
      if (ttState.isActivated && !ttIdleUnloadTimer) {
        ttIdleUnloadTimer = setTimeout(function () {
          ttIdleUnloadTimer = null;
          var p = document.getElementById("pageThoiTiet");
          if (!p || !p.classList.contains("active")) {
            unloadWindyIframes();
          }
        }, 60000);
      }
      return;
    }

    clearTtIdleUnloadTimer();
    if (!isVisible) {
      closeTtStationMenu();
    } else {
      requestAnimationFrame(function () {
        positionTtMooring();
      });
    }
  }

  function buildWindyEmbedUrl(stationObj, overlay, unit) {
    var meta = TT_OVERLAY_META[overlay] || TT_OVERLAY_META.wind;
    var product = meta.product;
    var metricWind = unit === "km/h" ? "km/h" : "kt";
    var latStr = stationObj.lat.toFixed(3);
    var lonStr = stationObj.lon.toFixed(3);

    var params = [
      "type=map",
      "location=coordinates",
      "metricRain=mm",
      "metricTemp=" + encodeURIComponent("°C"),
      "metricWind=" + encodeURIComponent(metricWind),
      "zoom=" + encodeURIComponent(String(stationObj.zoom)),
      "overlay=" + encodeURIComponent(overlay),
      "product=" + encodeURIComponent(product),
      "level=surface",
      "lat=" + encodeURIComponent(latStr),
      "lon=" + encodeURIComponent(lonStr),
      "detailLat=" + encodeURIComponent(latStr),
      "detailLon=" + encodeURIComponent(lonStr),
      "detail=false",
      "marker=true",
      "message=true"
    ];

    return "https://embed.windy.com/embed.html?" + params.join("&");
  }

  function buildWindyUrl(stationObj, leftOverlay) {
    return (
      "https://www.windy.com/?" +
      leftOverlay +
      "," +
      stationObj.lat.toFixed(3) +
      "," +
      stationObj.lon.toFixed(3) +
      "," +
      stationObj.zoom
    );
  }

  function isBrowserOffline() {
    return typeof navigator !== "undefined" && navigator.onLine === false;
  }

  function ensureOfflineNotice(wrapEl) {
    if (!wrapEl) return null;
    var notice = wrapEl.querySelector(".tt-offline-notice");
    if (!notice) {
      notice = document.createElement("div");
      notice.className = "tt-offline-notice";
      notice.setAttribute("role", "status");
      notice.setAttribute("aria-live", "polite");
      notice.style.cssText =
        "position:absolute;inset:0;display:none;flex-direction:column;align-items:center;justify-content:center;" +
        "gap:8px;padding:24px;text-align:center;background:#0d1d34;color:#e2e8f0;font-size:13.5px;line-height:1.5;z-index:2;";
      notice.innerHTML =
        '<strong style="font-size:15px;color:#fcd34d;">Không có kết nối Internet</strong>' +
        '<span style="max-width:340px;color:#cbd5e1;">Bản đồ thời tiết Windy cần kết nối mạng để hiển thị. Hệ thống sẽ tự tải lại ngay khi có mạng.</span>';
      wrapEl.appendChild(notice);
    }
    return notice;
  }

  function setPaneOfflineNotice(iframeEl, showOffline) {
    if (!iframeEl || !iframeEl.parentElement) return;
    var notice = ensureOfflineNotice(iframeEl.parentElement);
    if (notice) {
      notice.style.display = showOffline ? "flex" : "none";
    }
  }

  function setIframeUrlIfChanged(iframeEl, nextUrl) {
    if (!iframeEl || !nextUrl) return;
    if (iframeEl.dataset.loadedSrc === nextUrl) return;
    iframeEl.src = nextUrl;
    iframeEl.dataset.loadedSrc = nextUrl;
  }

  function syncThoiTietUI() {
    var stationObj = getActiveStation();

    // 1. Nút trigger dropdown & danh sách khu vực
    var triggerLabel = document.getElementById("ttStationTriggerLabel");
    if (triggerLabel) {
      triggerLabel.textContent = stationObj.name;
    }

    var triggerDot = document.getElementById("ttStationTriggerDot");
    if (triggerDot) {
      triggerDot.className = "tt-st-dot " + (stationObj.dotClass || "tt-dot-all");
    }

    var stationItems = document.querySelectorAll("#ttStationMenu .tt-dd-item");
    stationItems.forEach(function (item) {
      var isSelected = item.getAttribute("data-station") === stationObj.id;
      item.classList.toggle("is-selected", isSelected);
      item.setAttribute("aria-selected", isSelected ? "true" : "false");
      var checkEl = item.querySelector(".tt-dd-check");
      if (checkEl) {
        checkEl.textContent = isSelected ? "✓" : "";
      }
    });

    // 2. Nút đơn vị & link mở Windy
    var unitBtn = document.getElementById("ttBtnUnitToggle");
    if (unitBtn) {
      unitBtn.textContent = "Đơn vị: " + ttState.unit;
    }

    var windyLink = document.getElementById("ttBtnWindyPremium");
    if (windyLink) {
      windyLink.href = buildWindyUrl(stationObj, ttState.leftOverlay);
    }

    // 3. Tiêu đề động & nút chọn lớp 2 khung
    var leftMeta = TT_OVERLAY_META[ttState.leftOverlay] || TT_OVERLAY_META.wind;
    var rightMeta = TT_OVERLAY_META[ttState.rightOverlay] || TT_OVERLAY_META.waves;

    var leftTitle = document.getElementById("ttLeftTitle");
    if (leftTitle) leftTitle.textContent = leftMeta.title;

    var rightTitle = document.getElementById("ttRightTitle");
    if (rightTitle) rightTitle.textContent = rightMeta.title;

    var layerBtns = document.querySelectorAll("#pageThoiTiet .tt-layer-btn");
    layerBtns.forEach(function (btn) {
      var pane = btn.getAttribute("data-pane");
      var ov = btn.getAttribute("data-overlay");
      var isActive = (pane === "left" && ov === ttState.leftOverlay) ||
                     (pane === "right" && ov === ttState.rightOverlay);
      btn.classList.toggle("active", isActive);
      btn.setAttribute("aria-pressed", isActive ? "true" : "false");
    });

    // 4. Đồng bộ cảnh biển Sáng/Tối, trạng thái cano & vị trí cụm cano + phao P7
    syncThoiTietScene(stationObj);

    // 5. Lazy-load cả 2 khung iframe Windy chỉ khi tab #pageThoiTiet đã được mở
    if (!ttState.isActivated) return;

    var leftIframe = document.getElementById("ttIframeLeft");
    var rightIframe = document.getElementById("ttIframeRight");
    var offline = isBrowserOffline();

    if (offline) {
      setPaneOfflineNotice(leftIframe, true);
      setPaneOfflineNotice(rightIframe, true);
      return;
    }

    setPaneOfflineNotice(leftIframe, false);
    setPaneOfflineNotice(rightIframe, false);
    setIframeUrlIfChanged(leftIframe, buildWindyEmbedUrl(stationObj, ttState.leftOverlay, ttState.unit));
    setIframeUrlIfChanged(rightIframe, buildWindyEmbedUrl(stationObj, ttState.rightOverlay, ttState.unit));
  }

  function bindThoiTietEvents() {
    if (ttState.eventsBound) return;
    var pageEl = document.getElementById("pageThoiTiet");
    if (!pageEl) return;
    ttState.eventsBound = true;

    pageEl.addEventListener("click", function (e) {
      var triggerBtn = e.target.closest("#ttStationTrigger");
      if (triggerBtn) {
        toggleTtStationMenu(e);
        return;
      }

      var stationItem = e.target.closest("#ttStationMenu .tt-dd-item");
      if (stationItem) {
        var nextStation = stationItem.getAttribute("data-station");
        closeTtStationMenu();
        if (nextStation && TT_STATIONS[nextStation] && ttState.station !== nextStation) {
          ttState.station = nextStation;
          syncThoiTietUI();
        }
        return;
      }

      var layerBtn = e.target.closest(".tt-layer-btn");
      if (layerBtn) {
        var pane = layerBtn.getAttribute("data-pane");
        var overlay = layerBtn.getAttribute("data-overlay");
        if (pane === "left" && (overlay === "wind" || overlay === "gust")) {
          if (ttState.leftOverlay !== overlay) {
            ttState.leftOverlay = overlay;
            syncThoiTietUI();
          }
        } else if (pane === "right" && (overlay === "waves" || overlay === "rain")) {
          if (ttState.rightOverlay !== overlay) {
            ttState.rightOverlay = overlay;
            syncThoiTietUI();
          }
        }
        return;
      }

      var unitBtn = e.target.closest("#ttBtnUnitToggle");
      if (unitBtn) {
        ttState.unit = ttState.unit === "kt" ? "km/h" : "kt";
        savePreferences();
        syncThoiTietUI();
      }
    });

    document.addEventListener("click", function (e) {
      var dd = document.getElementById("ttStationDropdown");
      if (dd && dd.classList.contains("open") && (!e.target || !dd.contains(e.target))) {
        closeTtStationMenu();
      }
    });

    document.addEventListener("keydown", function (e) {
      if (e.key !== "Escape") return;
      var dd = document.getElementById("ttStationDropdown");
      if (dd && dd.classList.contains("open")) {
        e.preventDefault();
        e.stopImmediatePropagation();
        closeTtStationMenu();
      }
    });

    window.addEventListener("blur", function () {
      var dd = document.getElementById("ttStationDropdown");
      if (dd && dd.classList.contains("open")) {
        closeTtStationMenu();
      }
    });

    var stageEl = document.getElementById("ttStage");
    if (stageEl && typeof ResizeObserver !== "undefined") {
      ttStageResizeObserver = new ResizeObserver(function () {
        positionTtMooring();
      });
      ttStageResizeObserver.observe(stageEl);
    }
    if (stageEl && typeof IntersectionObserver !== "undefined") {
      ttStageViewObserver = new IntersectionObserver(function (entries) {
        var inView = entries.some(function (entry) { return entry.isIntersecting; });
        if (ttState.stageInView === inView) return;
        ttState.stageInView = inView;
        syncThoiTietAnimationState();
      }, { threshold: 0 });
      ttStageViewObserver.observe(stageEl);
    }

    window.addEventListener("resize", function () {
      positionTtMooring();
      var dd = document.getElementById("ttStationDropdown");
      if (dd && dd.classList.contains("open")) {
        positionTtStationMenu();
      }
    }, { passive: true });

    document.addEventListener("visibilitychange", syncThoiTietAnimationState);

    if (typeof MutationObserver !== "undefined") {
      ttThemeObserver = new MutationObserver(function (mutations) {
        for (var i = 0; i < mutations.length; i++) {
          var attr = mutations[i].attributeName;
          if (attr === "data-theme") {
            paintTtWaves();
          } else if (attr === "data-auth") {
            syncThoiTietAnimationState();
          }
        }
      });
      ttThemeObserver.observe(document.documentElement, {
        attributes: true,
        attributeFilter: ["data-theme", "data-auth"]
      });

      var ddEl = document.getElementById("ttStationDropdown");
      if (ddEl) {
        ttDropdownObserver = new MutationObserver(syncTtStationAria);
        ttDropdownObserver.observe(ddEl, {
          attributes: true,
          attributeFilter: ["class"]
        });
      }
    }
  }

  function initThoiTietIfNeeded() {
    bindThoiTietEvents();
    ttState.isActivated = true;
    syncThoiTietUI();
    syncThoiTietAnimationState();
  }

  window.addEventListener("offline", function () {
    if (ttState.isActivated) syncThoiTietUI();
  });
  window.addEventListener("online", function () {
    if (ttState.isActivated) syncThoiTietUI();
  });

  loadSavedPreferences();
  bindThoiTietEvents();
  syncThoiTietUI();
  syncThoiTietAnimationState();

  // Đảm bảo lazy-load vẫn kích hoạt nếu #pageThoiTiet đã active trước khi script này chạy
  var initialPage = document.getElementById("pageThoiTiet");
  if (initialPage && initialPage.classList.contains("active")) {
    initThoiTietIfNeeded();
  }

  global.initThoiTietIfNeeded = initThoiTietIfNeeded;
  global.syncThoiTietAnimationState = syncThoiTietAnimationState;
  global.syncThoiTietTheme = paintTtWaves;
  global.closeTtStationMenu = closeTtStationMenu;
})(window);
