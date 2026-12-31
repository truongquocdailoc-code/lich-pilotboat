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
  var ttSceneMetrics = { w: 0, h: 0, fallbackRendered: false };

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
    var limit = Math.ceil((totalW + 320) / 160) * 160;
    var d = "M0," + baseY;
    for (var x = 0; x < limit; x += 160) {
      d += " Q" + (x + 40) + "," + (baseY - amp) + " " + (x + 80) + "," + baseY +
           " T" + (x + 160) + "," + baseY;
    }
    return d + " L" + limit + "," + bottomY + " L0," + bottomY + " Z";
  }

  function getTtSceneSize() {
    var stage = document.getElementById("ttStage");
    var svg = document.getElementById("ttSceneSvg");
    var w = Math.round((svg && svg.clientWidth) || (stage && stage.clientWidth) || 0);
    var h = Math.round((svg && svg.clientHeight) || (stage && stage.clientHeight) || 0);
    if (w > 0 && h > 0) {
      return { w: w, h: h, measured: true };
    }
    return { w: 1280, h: 166, measured: false };
  }

  function paintTtWaves(sceneW, sceneH) {
    var wA = document.getElementById("ttWaveA");
    var wB = document.getElementById("ttWaveB");
    if (!wA || !wB) return;

    var w = (typeof sceneW === "number" && sceneW > 0) ? sceneW : (ttSceneMetrics.w || 1280);
    var h = (typeof sceneH === "number" && sceneH > 0) ? sceneH : (ttSceneMetrics.h || 166);
    var dark = isTtDarkTheme();

    // Điều chỉnh mực nước & biên độ sóng ăn khớp tỉ lệ thu phóng của cụm cano + phao P7
    var isCompact = w <= 768;
    var isMedium = !isCompact && w <= 980;
    var waveAY = h - (isCompact ? 20 : (isMedium ? 24 : 28));
    var waveBY = h - (isCompact ? 12 : (isMedium ? 15 : 18));
    var ampA = isCompact ? 6.5 : (isMedium ? 7.5 : 9);
    var ampB = isCompact ? 5 : (isMedium ? 6 : 7);
    var bottomY = h + 6;

    wA.setAttribute("opacity", dark ? "0.32" : "0.48");
    wB.setAttribute("opacity", dark ? "0.22" : "0.36");
    wA.innerHTML = '<path d="' + buildTtWavePath(w, waveAY, ampA, bottomY) + '" fill="' + (dark ? "#38bdf8" : "#0369a1") + '"/>';
    wB.innerHTML = '<path d="' + buildTtWavePath(w, waveBY, ampB, bottomY) + '" fill="#7dd3fc"/>';
  }

  function renderTtScene(force) {
    var stage = document.getElementById("ttStage");
    var svg = document.getElementById("ttSceneSvg");
    if (!stage || !svg) return;

    var size = getTtSceneSize();
    if (!size.measured) {
      if (ttSceneMetrics.fallbackRendered && !force) return;
      ttSceneMetrics.fallbackRendered = true;
    } else {
      if (!force && Math.abs(size.w - ttSceneMetrics.w) < 2 && Math.abs(size.h - ttSceneMetrics.h) < 2) {
        return;
      }
      ttSceneMetrics.w = size.w;
      ttSceneMetrics.h = size.h;
      ttSceneMetrics.fallbackRendered = false;
    }

    var W = size.w;
    var H = size.h;
    var isMobile = W <= 768;
    var isNarrow = W <= 520;

    svg.setAttribute("viewBox", "0 0 " + W + " " + H);

    // Đồng bộ biến CSS cho quãng di chuyển mây, hải âu, mưa & gió giật theo đúng kích thước thẻ
    var cloudPeriod = isMobile ? 380 : 920;
    var cloudDur = isMobile ? 16 : 29;
    var gullMid = Math.round(W * 0.46);
    var gullEnd = W + 64;
    var gullDur = Math.max(10, Math.round((W + 124) / 64));
    var rainDy = Math.max(110, H - 34);
    var rainDx = -Math.round(rainDy * 0.22);
    var windDx = Math.max(180, Math.min(420, Math.round(W * 0.72)));
    var windDur = Math.max(1.15, Math.min(1.6, +(windDx / 260).toFixed(2)));
    var windRainDur = +(windDur * 1.35).toFixed(2);

    stage.style.setProperty("--tt-cloud-from", "-" + cloudPeriod + "px");
    stage.style.setProperty("--tt-cloud-dur", cloudDur + "s");
    stage.style.setProperty("--tt-gull-mid", gullMid + "px");
    stage.style.setProperty("--tt-gull-end", gullEnd + "px");
    stage.style.setProperty("--tt-gull-dur", gullDur + "s");
    stage.style.setProperty("--tt-rain-dx", rainDx + "px");
    stage.style.setProperty("--tt-rain-dy", rainDy + "px");
    stage.style.setProperty("--tt-wind-dx", windDx + "px");
    stage.style.setProperty("--tt-wind-dur", windDur + "s");
    stage.style.setProperty("--tt-wind-rain-dur", windRainDur + "s");

    // Tọa độ Mặt trời / Trăng khuyết: luôn nằm gọn trong khung nhìn và thoáng đẹp trên mọi màn hình
    var celestialX = isMobile
      ? Math.max(64, W - (isNarrow ? 38 : 48))
      : Math.max(460, Math.min(W - 310, Math.round(W * 0.652)));
    var celestialScale = isNarrow ? 0.84 : (isMobile ? 0.92 : 1);
    var sunY = isMobile ? 30 : 32;
    var moonY = isMobile ? 28 : 30;

    // 1. BAN ĐÊM: Sao trời rải đều theo bề rộng + Trăng khuyết đúng tỉ lệ 1:1
    var nightEl = document.getElementById("ttNightLayer");
    if (nightEl) {
      var starDefs = isMobile
        ? [
            { p: 0.14, y: 18, r: 1.1, fill: "#e2e8f0", d: 0 },
            { p: 0.34, y: 14, r: 1.0, fill: "#fde68a", d: -1.0 },
            { p: 0.56, y: 22, r: 1.1, fill: "#7dd3fc", d: -2.0 },
            { p: 0.72, y: 16, r: 1.0, fill: "#e2e8f0", d: -0.5 }
          ]
        : [
            { p: 0.35, y: 18, r: 1.2, fill: "#e2e8f0", d: 0 },
            { p: 0.465, y: 14, r: 1.0, fill: "#fde68a", d: -1.0 },
            { p: 0.594, y: 22, r: 1.1, fill: "#7dd3fc", d: -2.0 },
            { p: 0.72, y: 16, r: 1.0, fill: "#e2e8f0", d: -0.5 }
          ];
      var starsHtml = "";
      for (var s = 0; s < starDefs.length; s++) {
        var st = starDefs[s];
        var sx = Math.round(W * st.p);
        if (Math.abs(sx - celestialX) < 30) continue;
        var delayAttr = st.d ? ' style="animation-delay:' + st.d + 's;"' : "";
        starsHtml += '<circle class="twinkle tt-anim" cx="' + sx + '" cy="' + st.y + '" r="' + st.r + '" fill="' + st.fill + '"' + delayAttr + "/>";
      }
      nightEl.innerHTML =
        starsHtml +
        '<g transform="translate(' + celestialX + "," + moonY + ") scale(" + celestialScale + ')">' +
          '<circle r="22" fill="url(#ttMoonG)"/>' +
          '<path d="M 9.09,5.84 A 10.8,10.8 0 1,1 1.11,-10.74 A 9.2,9.2 0 0,0 9.09,5.84 Z" fill="#fef08a"/>' +
        "</g>";
    }

    // 2. BAN NGÀY: Mặt trời xoay tia + Mây trắng lặp mượt + Hải âu
    var dayEl = document.getElementById("ttDayLayer");
    if (dayEl) {
      var cloudShapeA = "M0,22 Q14,6 38,12 Q56,0 80,12 Q96,10 102,22 Z";
      var cloudShapeB = "M0,20 Q16,6 42,10 Q60,0 86,12 Q102,10 108,20 Z";
      var cloudsHtml = '<g class="cloud-a tt-anim" opacity="0.70" fill="#ffffff">';
      var cloudLimit = Math.ceil((W + cloudPeriod) / cloudPeriod) * cloudPeriod;
      if (isMobile) {
        for (var cxM = 0; cxM < cloudLimit; cxM += cloudPeriod) {
          cloudsHtml +=
            '<path transform="translate(' + (cxM + 22) + ',10) scale(0.76)" d="' + cloudShapeA + '"/>' +
            '<path transform="translate(' + (cxM + 210) + ',18) scale(0.64)" d="' + cloudShapeB + '" opacity="0.78"/>';
        }
      } else {
        for (var cxD = 0; cxD < cloudLimit; cxD += cloudPeriod) {
          cloudsHtml +=
            '<path transform="translate(' + (cxD + 160) + ',8)" d="' + cloudShapeA + '"/>' +
            '<path transform="translate(' + (cxD + 620) + ',6)" d="' + cloudShapeB + '" opacity="0.82"/>';
        }
      }
      cloudsHtml += "</g>";

      var gullY1 = isMobile ? Math.min(54, Math.round(H * 0.22)) : 44;
      var gullY2 = gullY1 - 8;
      var gullScale1 = isNarrow ? 0.88 : 1;
      var gullScale2 = isNarrow ? 0.68 : 0.78;

      dayEl.innerHTML =
        '<g transform="translate(' + celestialX + "," + sunY + ") scale(" + celestialScale + ')">' +
          '<g class="day-sun-fade">' +
            '<circle r="38" fill="url(#ttSunG)"/>' +
            '<g class="sun-spin tt-anim" stroke="#fef08a" stroke-width="1.5" stroke-linecap="round" opacity="0.72">' +
              '<line x1="0" y1="-19" x2="0" y2="-26"/><line x1="0" y1="19" x2="0" y2="26"/>' +
              '<line x1="-19" y1="0" x2="-26" y2="0"/><line x1="19" y1="0" x2="26" y2="0"/>' +
              '<line x1="-13" y1="-13" x2="-18" y2="-18"/><line x1="13" y1="13" x2="18" y2="18"/>' +
              '<line x1="13" y1="-13" x2="18" y2="-18"/><line x1="-13" y1="13" x2="-18" y2="18"/>' +
            "</g>" +
            '<circle r="12.5" fill="#fef08a" stroke="#ffffff" stroke-width="1.3"/>' +
          "</g>" +
        "</g>" +
        cloudsHtml +
        '<g class="gull-run tt-anim" stroke="#ffffff" stroke-width="1.7" fill="none" stroke-linecap="round">' +
          '<g transform="translate(0,' + gullY1 + ") scale(" + gullScale1 + ')"><path class="gull-wing tt-anim" d="M-7,2 Q-3.5,-3.5 0,0 Q3.5,-3.5 7,2"/></g>' +
          '<g transform="translate(24,' + gullY2 + ") scale(" + gullScale2 + ')"><path class="gull-wing tt-anim" style="animation-delay:-0.25s;" d="M-7,2 Q-3.5,-3.5 0,0 Q3.5,-3.5 7,2"/></g>' +
        "</g>";
    }

    // 3. VỆT GIÓ LƯỚT NHANH (khi bật Gió giật / Mưa & Dông)
    var windEl = document.getElementById("ttWindLayer");
    if (windEl) {
      var streakLen = isMobile ? Math.max(54, Math.min(82, Math.round(W * 0.21))) : 88;
      var wx1 = Math.round(W * (isMobile ? 0.08 : 0.33));
      var wx2 = Math.round(W * (isMobile ? 0.24 : 0.44));
      var wx3 = Math.round(W * (isMobile ? 0.42 : 0.55));
      var wy1 = isMobile ? 28 : 30;
      var wy2 = isMobile ? Math.round(H * 0.42) : 58;
      var wy3 = isMobile ? Math.round(H * 0.64) : 38;
      windEl.innerHTML =
        '<line class="wind-streak tt-anim" x1="' + wx1 + '" y1="' + wy1 + '" x2="' + (wx1 + streakLen) + '" y2="' + wy1 + '" stroke-width="1.4"/>' +
        '<line class="wind-streak tt-anim" x1="' + wx2 + '" y1="' + wy2 + '" x2="' + (wx2 + streakLen + 4) + '" y2="' + wy2 + '" stroke-width="1.2" style="animation-delay:-0.6s;"/>' +
        '<line class="wind-streak tt-anim" x1="' + wx3 + '" y1="' + wy3 + '" x2="' + (wx3 + streakLen + 4) + '" y2="' + wy3 + '" stroke-width="1.5" style="animation-delay:-1.1s;"/>';
    }

    // 4. MÂY DÔNG & MƯA XIÊN (khi bật Mưa & Dông)
    var stormEl = document.getElementById("ttStormLayer");
    if (stormEl) {
      var stormPathA = "M0,32 Q18,8 52,16 Q78,0 114,16 Q138,14 146,32 Z";
      var stormPathB = "M0,34 Q20,8 56,16 Q86,-2 124,18 Q150,14 158,34 Z";
      var stormScale = isNarrow ? 0.76 : (isMobile ? 0.86 : 1);
      var sc1X = isMobile ? Math.round(W * 0.06) : Math.round(W * 0.35);
      var sc2X = isMobile ? Math.max(sc1X + 115, Math.round(W * 0.50)) : Math.round(W * 0.547);
      var rainStart = isMobile ? Math.round(W * 0.14) : Math.round(W * 0.38);
      var rainEnd = isMobile ? Math.round(W * 0.88) : Math.round(W * 0.66);
      var rainCount = isNarrow ? 5 : 6;
      var rainDelays = [0, -0.25, -0.5, -0.15, -0.65, -0.35];
      var rainHtml = "";
      for (var r = 0; r < rainCount; r++) {
        var frac = rainCount > 1 ? r / (rainCount - 1) : 0.5;
        var rx = Math.round(rainStart + (rainEnd - rainStart) * frac);
        var ry = 12 + (r % 3) * 3;
        var rDelay = rainDelays[r] ? ' style="animation-delay:' + rainDelays[r] + 's;"' : "";
        rainHtml += '<line class="rain-drop tt-anim" x1="' + rx + '" y1="' + ry + '" x2="' + (rx - 7) + '" y2="' + (ry + 18) + '"' + rDelay + "/>";
      }
      stormEl.innerHTML =
        '<path transform="translate(' + sc1X + ',0) scale(' + stormScale + ')" d="' + stormPathA + '" fill="#1e293b" opacity="0.78"/>' +
        '<path transform="translate(' + sc2X + ',0) scale(' + stormScale + ')" d="' + stormPathB + '" fill="#1e293b" opacity="0.78"/>' +
        rainHtml;
    }

    // 5. 2 LỚP SÓNG BIỂN
    paintTtWaves(W, H);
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

    renderTtScene(false);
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
        renderTtScene(false);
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
        renderTtScene(false);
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
      renderTtScene(false);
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
