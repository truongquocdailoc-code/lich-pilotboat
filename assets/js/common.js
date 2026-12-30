/* ============================================================
   PILOTBOAT COMMON MODULE (AUTH 12H, THEME, SERVICE WORKER)
   ============================================================ */
(function (global) {
  "use strict";

  var ALLOWED_USERS = {
    "admin": "admin",
    "thuyentruong1": "123456",
    "khach": "khach"
  };
  var AUTH_SESSION_KEY = "pilotboat_auth_session_12h";
  var AUTH_LEGACY_SESSION_KEY = "pilotboat_auth_session_v1";
  var ACTIVE_PAGE_SESSION_KEY = "pilotboat_active_page_v1";
  var GUEST_USER_ID = "khach";
  var GUEST_RESTRICTED_FEATURES = {
    "gio-hd": true,
    "xep-lich": true
  };
  var SESSION_DURATION_MS = 12 * 60 * 60 * 1000;
  var THEME_STORAGE_KEY = "pilotboat_theme";
  var accessDeniedTimer = null;

  var authConfig = {
    appSelector: ".app-shell",
    loginErrorId: "loginErrorMsg",
    formId: null,
    onUnlock: null,
    onLogout: null,
    reloadOnLogout: false
  };

  /* === 1. THEME (SÁNG / TỐI) === */
  function applyPilotTheme(theme) {
    var isDark = theme === "dark";
    document.documentElement.setAttribute("data-theme", isDark ? "dark" : "light");
    var btn = document.getElementById("btnThemeToggle");
    if (btn) btn.textContent = isDark ? "☀️ Sáng" : "🌙 Tối";
    if (typeof global.syncLtVhfTheme === "function") {
      global.syncLtVhfTheme();
    } else if (typeof global.syncLtVhfLayout === "function") {
      requestAnimationFrame(global.syncLtVhfLayout);
    }
    if (typeof global.positionGioHdBarLabels === "function") {
      requestAnimationFrame(global.positionGioHdBarLabels);
    }
  }

  function togglePilotTheme() {
    var cur = document.documentElement.getAttribute("data-theme") === "dark" ? "dark" : "light";
    var next = cur === "dark" ? "light" : "dark";
    try { localStorage.setItem(THEME_STORAGE_KEY, next); } catch (e) {}
    applyPilotTheme(next);
  }

  function initPilotTheme() {
    var saved = "light";
    try { saved = localStorage.getItem(THEME_STORAGE_KEY) || "light"; } catch (e) {}
    applyPilotTheme(saved);
  }

  /* === 2. AUTH GATE DÙNG CHUNG (12 GIỜ) === */
  function cleanupLegacyAuthSession() {
    try { localStorage.removeItem(AUTH_LEGACY_SESSION_KEY); } catch (e) {}
  }

  function getAuthAppElement() {
    return document.querySelector(authConfig.appSelector) ||
      document.getElementById("mainAppContainer") ||
      document.querySelector(".app-shell");
  }

  function getAuthErrorElement() {
    return document.getElementById(authConfig.loginErrorId) ||
      document.getElementById("loginErrorMsg") ||
      document.getElementById("loginErr");
  }

  function getPilotAuthSession() {
    cleanupLegacyAuthSession();
    try {
      var raw = localStorage.getItem(AUTH_SESSION_KEY);
      if (!raw) return null;
      var data = JSON.parse(raw);
      if (
        data &&
        data.userId &&
        Object.prototype.hasOwnProperty.call(ALLOWED_USERS, data.userId) &&
        Date.now() < data.expiresAt
      ) {
        return { userId: data.userId, expiresAt: data.expiresAt };
      }
      localStorage.removeItem(AUTH_SESSION_KEY);
    } catch (e) {
      try { localStorage.removeItem(AUTH_SESSION_KEY); } catch (err) {}
    }
    return null;
  }

  function savePilotAuthSession(userId, existingExpiresAt) {
    var expiresAt = existingExpiresAt || (Date.now() + SESSION_DURATION_MS);
    try {
      localStorage.setItem(AUTH_SESSION_KEY, JSON.stringify({
        userId: userId,
        expiresAt: expiresAt
      }));
    } catch (e) {}
    return expiresAt;
  }

  function clearPilotAuthSession() {
    try { localStorage.removeItem(AUTH_SESSION_KEY); } catch (e) {}
    try { sessionStorage.removeItem(AUTH_SESSION_KEY); } catch (e) {}
  }

  function getCurrentPilotUser() {
    var session = getPilotAuthSession();
    return session && session.userId ? String(session.userId) : "";
  }

  function isPilotGuest(userId) {
    var uid = userId !== undefined && userId !== null ? String(userId) : getCurrentPilotUser();
    return uid === GUEST_USER_ID;
  }

  function canAccessPilotFeature(feature) {
    if (!isPilotGuest()) return true;
    var key = String(feature || "");
    return !Object.prototype.hasOwnProperty.call(GUEST_RESTRICTED_FEATURES, key);
  }

  function syncPilotRoleClass(userId) {
    if (!document.body) return;
    document.body.classList.toggle("pilot-role-guest", Boolean(userId && isPilotGuest(userId)));
  }

  function hidePilotAccessDenied() {
    if (accessDeniedTimer) {
      clearTimeout(accessDeniedTimer);
      accessDeniedTimer = null;
    }
    var toast = document.getElementById("pilotAccessToast");
    if (toast) toast.classList.remove("show");
  }

  function showPilotAccessDenied(featureLabel) {
    if (!document.body) return;
    var label = String(featureLabel || "chức năng này").trim();
    var msg = 'Tài khoản khách chỉ được phép xem Lịch trực, Tra cứu tổng hợp và Thời tiết biển. Bạn không có quyền truy cập mục "' + label + '".';

    var toast = document.getElementById("pilotAccessToast");
    if (!toast) {
      toast = document.createElement("div");
      toast.id = "pilotAccessToast";
      toast.className = "pilot-access-toast no-print";
      toast.setAttribute("role", "alert");
      toast.setAttribute("aria-live", "assertive");
      toast.setAttribute("title", "Bấm để đóng");
      toast.innerHTML =
        '<span class="pilot-access-toast-icon" aria-hidden="true">' +
          '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">' +
            '<rect x="4" y="11" width="16" height="10" rx="2"></rect>' +
            '<path d="M8 11V7a4 4 0 0 1 8 0v4"></path>' +
          "</svg>" +
        "</span>" +
        '<span class="pilot-access-toast-msg"></span>';
      toast.addEventListener("click", hidePilotAccessDenied);
      document.body.appendChild(toast);
    }

    var msgEl = toast.querySelector(".pilot-access-toast-msg");
    if (msgEl) msgEl.textContent = msg;

    toast.classList.add("show");
    if (accessDeniedTimer) clearTimeout(accessDeniedTimer);
    accessDeniedTimer = setTimeout(hidePilotAccessDenied, 3500);
  }

  function unlockPilotApp(userId, existingExpiresAt) {
    document.documentElement.setAttribute("data-auth", "ok");
    var gate = document.getElementById("loginGate");
    if (gate) gate.style.display = "none";

    var app = getAuthAppElement();
    if (app) app.style.display = "flex";

    var userLabel = document.getElementById("currentUserDisplay");
    if (userLabel && userId) userLabel.textContent = userId;

    var expiresAt = savePilotAuthSession(userId, existingExpiresAt);
    syncPilotRoleClass(userId);

    if (typeof authConfig.onUnlock === "function") {
      authConfig.onUnlock(userId, expiresAt);
    }
  }

  function handlePilotLogin(e) {
    if (e && typeof e.preventDefault === "function") e.preventDefault();
    var userEl = document.getElementById("loginUser");
    var passEl = document.getElementById("loginPass");
    var errEl = getAuthErrorElement();
    var u = userEl ? userEl.value.trim() : "";
    var p = passEl ? passEl.value : "";

    if (!u) {
      if (errEl) errEl.style.display = "none";
      if (userEl) userEl.focus();
      return;
    }
    if (!p) {
      if (errEl) errEl.style.display = "none";
      if (passEl) passEl.focus();
      return;
    }

    if (Object.prototype.hasOwnProperty.call(ALLOWED_USERS, u) && ALLOWED_USERS[u] === p) {
      if (errEl) errEl.style.display = "none";
      unlockPilotApp(u, null);
    } else if (errEl) {
      errEl.style.display = "block";
    }
  }

  function logoutPilotApp() {
    clearPilotAuthSession();
    cleanupLegacyAuthSession();
    try { sessionStorage.removeItem(ACTIVE_PAGE_SESSION_KEY); } catch (e) {}
    document.documentElement.removeAttribute("data-auth");
    syncPilotRoleClass("");
    hidePilotAccessDenied();

    if (typeof authConfig.onLogout === "function") {
      authConfig.onLogout();
    }

    if (authConfig.reloadOnLogout) {
      location.reload();
      return;
    }

    var userEl = document.getElementById("loginUser");
    var passEl = document.getElementById("loginPass");
    var errEl = getAuthErrorElement();
    var app = getAuthAppElement();
    var gate = document.getElementById("loginGate");

    if (userEl) userEl.value = "";
    if (passEl) passEl.value = "";
    if (errEl) errEl.style.display = "none";
    if (app) app.style.display = "none";
    if (gate) gate.style.display = "flex";

    if (document.body && document.body.classList.contains("pilot-focus-mode")) {
      setPilotFocusMode(false);
    }

    if (typeof global.updateScrollTopVisibility === "function") {
      global.updateScrollTopVisibility();
    }
  }

  function bindAuthForm() {
    if (!authConfig.formId) return;
    var form = document.getElementById(authConfig.formId);
    if (form && !form.dataset.pilotAuthBound) {
      form.addEventListener("submit", handlePilotLogin);
      form.dataset.pilotAuthBound = "1";
    }
  }

  function runAuthCheck() {
    bindAuthForm();
    var saved = getPilotAuthSession();
    if (saved) {
      unlockPilotApp(saved.userId, saved.expiresAt);
    } else {
      document.documentElement.removeAttribute("data-auth");
      syncPilotRoleClass("");
    }
  }

  function initPilotAuth(options) {
    if (options && typeof options === "object") {
      for (var key in options) {
        if (Object.prototype.hasOwnProperty.call(options, key)) {
          authConfig[key] = options[key];
        }
      }
    }
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", runAuthCheck, { once: true });
    } else {
      runAuthCheck();
    }
  }

  /* === 3. CHẾ ĐỘ FOCUS TOÀN HỆ THỐNG === */
  function syncPilotFocusButton(isOn) {
    var btn = document.getElementById("btnFocusToggle");
    if (!btn) return;
    var label = isOn ? "Thoát Focus" : "Chế độ Focus";
    btn.classList.toggle("is-active", isOn);
    btn.setAttribute("aria-pressed", isOn ? "true" : "false");
    btn.setAttribute("title", label);
    btn.setAttribute("aria-label", label);
  }

  function setPilotFocusMode(isOn) {
    if (!document.body) return;
    var active = Boolean(isOn);
    document.body.classList.toggle("pilot-focus-mode", active);
    syncPilotFocusButton(active);
    if (!active && typeof global.updateNavSlidingIndicator === "function") {
      requestAnimationFrame(global.updateNavSlidingIndicator);
    }
    if (typeof global.positionGioHdBarLabels === "function") {
      requestAnimationFrame(global.positionGioHdBarLabels);
    }
    if (typeof global.syncLtVhfLayout === "function") {
      requestAnimationFrame(global.syncLtVhfLayout);
    }
  }

  function togglePilotFocusMode() {
    if (!document.body) return;
    var next = !document.body.classList.contains("pilot-focus-mode");
    setPilotFocusMode(next);
  }

  function isPilotFocusEscBlocked() {
    var confirmModal = document.getElementById("confirmModal");
    if (confirmModal && confirmModal.classList.contains("show")) return true;

    var monthWrap = document.getElementById("xlMonthYearWrap");
    if (monthWrap && monthWrap.classList.contains("open")) return true;

    var ltMonthDd = document.getElementById("ltMonthDropdown");
    if (ltMonthDd && ltMonthDd.classList.contains("open")) return true;

    if (document.querySelector("#pageGioHD .gh-dd.open")) return true;

    if (hasOpenPilotHelpPopover()) return true;

    var quickPop = document.getElementById("quickShiftPopover");
    if (quickPop && quickPop.style.display === "block") return true;

    if (document.querySelector(".pill-dropdown.open")) return true;

    if (typeof global.isPilotBrushActive === "function" && global.isPilotBrushActive()) {
      return true;
    }

    if (typeof global.isLtScanActive === "function" && global.isLtScanActive()) {
      return true;
    }
    return false;
  }

  function initPilotFocusMode() {
    syncPilotFocusButton(Boolean(document.body && document.body.classList.contains("pilot-focus-mode")));
    if (!document.documentElement.dataset.pilotFocusEscBound) {
      document.addEventListener("keydown", function (e) {
        if (e.key !== "Escape") return;
        if (!document.body || document.body.getAttribute("data-focus-esc") !== "true") return;
        if (!document.body.classList.contains("pilot-focus-mode")) return;
        if (isPilotFocusEscBlocked()) return;
        e.preventDefault();
        setPilotFocusMode(false);
      });
      document.documentElement.dataset.pilotFocusEscBound = "1";
    }
  }

  /* === 3B. POPOVER HƯỚNG DẪN "?" DÙNG CHUNG === */
  function positionPilotHelpPopover(pop) {
    if (!pop) return;
    pop.style.transform = "";
    var vw = window.innerWidth || document.documentElement.clientWidth || 0;
    if (!vw) return;
    var rect = pop.getBoundingClientRect();
    var margin = 12;
    var shiftX = 0;
    if (rect.left < margin) {
      shiftX = margin - rect.left;
    } else if (rect.right > vw - margin) {
      shiftX = (vw - margin) - rect.right;
    }
    if (shiftX) {
      pop.style.transform = "translateX(" + Math.round(shiftX) + "px)";
    }
  }

  function closeAllPilotHelpPopovers(exceptPopoverId) {
    document.querySelectorAll(".xl-help-popover.open").forEach(function (pop) {
      if (exceptPopoverId && pop.id === exceptPopoverId) return;
      pop.classList.remove("open");
      pop.style.transform = "";
      var wrap = pop.closest(".xl-help-wrap");
      var btn = wrap && wrap.querySelector("button.xl-help-btn");
      if (btn) btn.setAttribute("aria-expanded", "false");
    });
  }

  function hasOpenPilotHelpPopover() {
    return Boolean(document.querySelector(".xl-help-popover.open"));
  }

  function initPilotHelpPopovers() {
    if (document.documentElement.dataset.pilotHelpBound) return;
    document.documentElement.dataset.pilotHelpBound = "1";

    document.addEventListener("click", function (e) {
      var target = e.target;
      var btn = target && target.closest ? target.closest("button.xl-help-btn") : null;
      if (btn) {
        e.stopPropagation();
        var wrap = btn.closest(".xl-help-wrap");
        var pop = wrap && wrap.querySelector(".xl-help-popover");
        if (!pop) return;
        var willOpen = !pop.classList.contains("open");
        closeAllPilotHelpPopovers();
        if (willOpen) {
          if (typeof global.closeXlMonthYearMenu === "function") global.closeXlMonthYearMenu();
          if (typeof global.closeLtMonthMenu === "function") global.closeLtMonthMenu();
          if (typeof global.closeAllPillDropdowns === "function") global.closeAllPillDropdowns();
          if (typeof global.closeAllGioHdDropdowns === "function") global.closeAllGioHdDropdowns();
          if (typeof global.closeQuickShiftPopover === "function") global.closeQuickShiftPopover();
          pop.classList.add("open");
          btn.setAttribute("aria-expanded", "true");
          positionPilotHelpPopover(pop);
        }
        return;
      }
      if (!target || !target.closest || !target.closest(".xl-help-wrap")) {
        closeAllPilotHelpPopovers();
      }
    });

    window.addEventListener("resize", function () {
      document.querySelectorAll(".xl-help-popover.open").forEach(positionPilotHelpPopover);
    }, { passive: true });
  }

  /* === 4. ĐĂNG KÝ SERVICE WORKER === */
  if ("serviceWorker" in navigator) {
    window.addEventListener("load", function () {
      navigator.serviceWorker.register("./sw.js").catch(function () {});
    });
  }

  /* === 5. KHỞI TẠO & XUẤT GLOBAL === */
  initPilotTheme();
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", function () {
      initPilotTheme();
      initPilotFocusMode();
      initPilotHelpPopovers();
    }, { once: true });
  } else {
    initPilotFocusMode();
    initPilotHelpPopovers();
  }

  global.ALLOWED_USERS = ALLOWED_USERS;
  global.AUTH_SESSION_KEY = AUTH_SESSION_KEY;
  global.AUTH_DURATION_MS = SESSION_DURATION_MS;
  global.THEME_STORAGE_KEY = THEME_STORAGE_KEY;

  global.applyPilotTheme = applyPilotTheme;
  global.togglePilotTheme = togglePilotTheme;
  global.setPilotFocusMode = setPilotFocusMode;
  global.togglePilotFocusMode = togglePilotFocusMode;
  global.closeAllPilotHelpPopovers = closeAllPilotHelpPopovers;
  global.hasOpenPilotHelpPopover = hasOpenPilotHelpPopover;
  global.positionPilotHelpPopover = positionPilotHelpPopover;
  global.getPilotAuthSession = getPilotAuthSession;
  global.getCurrentPilotUser = getCurrentPilotUser;
  global.isPilotGuest = isPilotGuest;
  global.canAccessPilotFeature = canAccessPilotFeature;
  global.showPilotAccessDenied = showPilotAccessDenied;
  global.hidePilotAccessDenied = hidePilotAccessDenied;
  global.unlockPilotApp = unlockPilotApp;
  global.handlePilotLogin = handlePilotLogin;
  global.logoutPilotApp = logoutPilotApp;
  global.initPilotAuth = initPilotAuth;
})(window);
