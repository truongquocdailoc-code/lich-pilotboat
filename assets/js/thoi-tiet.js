/* ==========================================================================
   THỜI TIẾT BIỂN — LOGIC WINDY EMBED (ĐỐI CHIẾU KÉP: GIÓ & SÓNG BIỂN)
   - Mặc định mở mới luôn ở trạm ALL (Toàn tuyến), không nạp đè trạm cũ.
   - Lazy-load iframe chỉ khi người dùng mở #pageThoiTiet.
   ========================================================================== */
(function (global) {
  "use strict";

  var TT_UNIT_STORAGE_KEY = "pilotboat_tt_unit_v1";
  var TT_DUAL_STORAGE_KEY = "pilotboat_tt_dual_v1";

  var TT_STATIONS = {
    ALL: { id: "ALL", name: "Toàn tuyến", lat: 12.250, lon: 109.320, zoom: 9 },
    P05: { id: "P05", name: "P05 · Cam Ranh", lat: 11.880, lon: 109.220, zoom: 11 },
    P07: { id: "P07", name: "P07 · Vân Phong", lat: 12.531, lon: 109.472, zoom: 11 },
    P08: { id: "P08", name: "P08 · Nha Trang", lat: 12.215, lon: 109.235, zoom: 11 }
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
    dualMode: true,
    isActivated: false,
    eventsBound: false
  };

  function loadSavedPreferences() {
    // Lưu ý: KHÔNG nạp station từ localStorage để mỗi lần mở mới luôn về ALL (Toàn tuyến).
    try {
      var savedUnit = localStorage.getItem(TT_UNIT_STORAGE_KEY);
      if (savedUnit === "kt" || savedUnit === "km/h") {
        ttState.unit = savedUnit;
      }
      var savedDual = localStorage.getItem(TT_DUAL_STORAGE_KEY);
      if (savedDual === "0" || savedDual === "1") {
        ttState.dualMode = savedDual === "1";
      }
    } catch (e) {}
  }

  function savePreferences() {
    try {
      localStorage.setItem(TT_UNIT_STORAGE_KEY, ttState.unit);
      localStorage.setItem(TT_DUAL_STORAGE_KEY, ttState.dualMode ? "1" : "0");
    } catch (e) {}
  }

  function getActiveStation() {
    return TT_STATIONS[ttState.station] || TT_STATIONS.ALL;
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

  function buildWindyPremiumUrl(stationObj, leftOverlay) {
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

  function unloadIframe(iframeEl) {
    if (!iframeEl) return;
    if (iframeEl.dataset.loadedSrc || iframeEl.getAttribute("src")) {
      iframeEl.removeAttribute("src");
      delete iframeEl.dataset.loadedSrc;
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

    // 1. Nút trạm & tọa độ monospace
    var stationBtns = document.querySelectorAll("#pageThoiTiet .tt-station-btn");
    stationBtns.forEach(function (btn) {
      var isActive = btn.getAttribute("data-station") === stationObj.id;
      btn.classList.toggle("active", isActive);
      btn.setAttribute("aria-selected", isActive ? "true" : "false");
    });

    var coordEl = document.getElementById("ttCoordDisplay");
    if (coordEl) {
      coordEl.textContent =
        stationObj.lat.toFixed(3) + "°N, " + stationObj.lon.toFixed(3) + "°E · Z" + stationObj.zoom;
    }

    // 2. Nút chế độ kép, đơn vị & link Windy Premium
    var dualBtn = document.getElementById("ttBtnDualToggle");
    if (dualBtn) {
      dualBtn.textContent = "Xem kép 2 khung: " + (ttState.dualMode ? "Bật" : "Tắt");
      dualBtn.classList.toggle("is-on", ttState.dualMode);
      dualBtn.setAttribute("aria-pressed", ttState.dualMode ? "true" : "false");
    }

    var unitBtn = document.getElementById("ttBtnUnitToggle");
    if (unitBtn) {
      unitBtn.textContent = "Đơn vị: " + ttState.unit;
    }

    var premiumLink = document.getElementById("ttBtnWindyPremium");
    if (premiumLink) {
      premiumLink.href = buildWindyPremiumUrl(stationObj, ttState.leftOverlay);
    }

    // 3. Lưới 2 khung / 1 khung
    var dualGrid = document.getElementById("ttDualGrid");
    if (dualGrid) {
      dualGrid.classList.toggle("is-single", !ttState.dualMode);
    }

    // 4. Tiêu đề động & nút chọn lớp 2 khung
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

    // 5. Lazy-load iframe chỉ khi tab #pageThoiTiet đã được mở (có xử lý ngoại tuyến & giải phóng khung phải)
    if (!ttState.isActivated) return;

    var leftIframe = document.getElementById("ttIframeLeft");
    var rightIframe = document.getElementById("ttIframeRight");
    var offline = isBrowserOffline();

    if (offline) {
      setPaneOfflineNotice(leftIframe, true);
      if (ttState.dualMode) {
        setPaneOfflineNotice(rightIframe, true);
      } else {
        setPaneOfflineNotice(rightIframe, false);
        unloadIframe(rightIframe);
      }
      return;
    }

    setPaneOfflineNotice(leftIframe, false);
    setIframeUrlIfChanged(leftIframe, buildWindyEmbedUrl(stationObj, ttState.leftOverlay, ttState.unit));

    if (ttState.dualMode) {
      setPaneOfflineNotice(rightIframe, false);
      setIframeUrlIfChanged(rightIframe, buildWindyEmbedUrl(stationObj, ttState.rightOverlay, ttState.unit));
    } else {
      setPaneOfflineNotice(rightIframe, false);
      unloadIframe(rightIframe);
    }
  }

  function bindThoiTietEvents() {
    if (ttState.eventsBound) return;
    var pageEl = document.getElementById("pageThoiTiet");
    if (!pageEl) return;
    ttState.eventsBound = true;

    pageEl.addEventListener("click", function (e) {
      var stationBtn = e.target.closest(".tt-station-btn");
      if (stationBtn) {
        var nextStation = stationBtn.getAttribute("data-station");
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

      var dualBtn = e.target.closest("#ttBtnDualToggle");
      if (dualBtn) {
        ttState.dualMode = !ttState.dualMode;
        savePreferences();
        syncThoiTietUI();
        return;
      }

      var unitBtn = e.target.closest("#ttBtnUnitToggle");
      if (unitBtn) {
        ttState.unit = ttState.unit === "kt" ? "km/h" : "kt";
        savePreferences();
        syncThoiTietUI();
      }
    });
  }

  function initThoiTietIfNeeded() {
    bindThoiTietEvents();
    ttState.isActivated = true;
    syncThoiTietUI();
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

  // Đảm bảo lazy-load vẫn kích hoạt nếu #pageThoiTiet đã active trước khi script này chạy
  var initialPage = document.getElementById("pageThoiTiet");
  if (initialPage && initialPage.classList.contains("active")) {
    initThoiTietIfNeeded();
  }

  global.initThoiTietIfNeeded = initThoiTietIfNeeded;
})(window);
