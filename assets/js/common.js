/* ============================================================
   PILOTBOAT COMMON MODULE (AUTH 12H, THEME, SERVICE WORKER)
   ============================================================ */
(function (global) {
  "use strict";

  var ALLOWED_USERS = {
    "admin": "admin",
    "thuyentruong1": "123456"
  };
  var AUTH_SESSION_KEY = "pilotboat_auth_session_12h";
  var AUTH_LEGACY_SESSION_KEY = "pilotboat_auth_session_v1";
  var SESSION_DURATION_MS = 12 * 60 * 60 * 1000;
  var THEME_STORAGE_KEY = "pilotboat_theme";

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

  function unlockPilotApp(userId, existingExpiresAt) {
    document.documentElement.setAttribute("data-auth", "ok");
    var gate = document.getElementById("loginGate");
    if (gate) gate.style.display = "none";

    var app = getAuthAppElement();
    if (app) app.style.display = "flex";

    var userLabel = document.getElementById("currentUserDisplay");
    if (userLabel && userId) userLabel.textContent = userId;

    var expiresAt = savePilotAuthSession(userId, existingExpiresAt);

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
    document.documentElement.removeAttribute("data-auth");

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

    var helpPop = document.getElementById("xlHelpPopover");
    if (helpPop && helpPop.classList.contains("open")) return true;

    var quickPop = document.getElementById("quickShiftPopover");
    if (quickPop && quickPop.style.display === "block") return true;

    if (document.querySelector(".pill-dropdown.open")) return true;

    if (typeof global.isPilotBrushActive === "function" && global.isPilotBrushActive()) {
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
    }, { once: true });
  } else {
    initPilotFocusMode();
  }

  global.ALLOWED_USERS = ALLOWED_USERS;
  global.AUTH_SESSION_KEY = AUTH_SESSION_KEY;
  global.AUTH_DURATION_MS = SESSION_DURATION_MS;
  global.THEME_STORAGE_KEY = THEME_STORAGE_KEY;

  global.applyPilotTheme = applyPilotTheme;
  global.togglePilotTheme = togglePilotTheme;
  global.setPilotFocusMode = setPilotFocusMode;
  global.togglePilotFocusMode = togglePilotFocusMode;
  global.getPilotAuthSession = getPilotAuthSession;
  global.unlockPilotApp = unlockPilotApp;
  global.handlePilotLogin = handlePilotLogin;
  global.logoutPilotApp = logoutPilotApp;
  global.initPilotAuth = initPilotAuth;
})(window);
