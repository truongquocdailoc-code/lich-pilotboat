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
    var ltScanTimer = null;
    var ltHoverDay = "";
    var ltHoverEls = [];
    var ltVhfEventsBound = false;
    var ltVhfResizeObserver = null;
    var ltVhfHeaderObserver = null;
    var ltReducedMotionMQ = window.matchMedia ? window.matchMedia("(prefers-reduced-motion: reduce)") : null;
    var LT_CRESCENT_MOON_PATH = "M 9.09,5.84 A 10.8,10.8 0 1,1 1.11,-10.74 A 9.2,9.2 0 0,0 9.09,5.84 Z";
    var LT_SHIPS = [
      {
        id: "bulk",
        speed: 16,
        flipTx: 132,
        scale: 0.88,
        yOffset: 48,
        art:
          '<g class="wake-pulse"><path d="M-2,36 Q-14,34 -26,37" stroke="#bae6fd" stroke-width="1.8" fill="none" stroke-linecap="round" stroke-dasharray="6 4"/><path d="M-4,39 Q-18,40 -32,38" stroke="#ffffff" stroke-width="1.1" fill="none" stroke-linecap="round" opacity="0.6"/><path d="M144,37 Q150,33 154,37" stroke="#ffffff" stroke-width="1.7" fill="none" stroke-linecap="round"/></g>' +
          '<rect x="14" y="8" width="6.5" height="9" rx="1" fill="#eab308" stroke="#0f172a" stroke-width="0.7"/><rect x="14" y="8" width="6.5" height="2.4" fill="#1e293b"/>' +
          '<path d="M17,28 L17,13 L33,13 L36,28 Z" fill="#f1f5f9" stroke="#334155" stroke-width="0.8"/><rect x="27" y="15" width="6.5" height="2.5" fill="#0ea5e9"/><rect class="lt-ship-window-glow" x="20" y="20" width="11" height="1.6" fill="#fde047" opacity="0.8"/><line x1="26" y1="13" x2="26" y2="4" stroke="#cbd5e1" stroke-width="1"/><circle class="lt-night-only" cx="26" cy="3.5" r="1.3" fill="#ffffff"/>' +
          '<rect x="41" y="24.5" width="17" height="3.5" rx="0.6" fill="#9a3412" stroke="#0f172a" stroke-width="0.5"/><rect x="64" y="24.5" width="17" height="3.5" rx="0.6" fill="#9a3412" stroke="#0f172a" stroke-width="0.5"/><rect x="87" y="24.5" width="17" height="3.5" rx="0.6" fill="#9a3412" stroke="#0f172a" stroke-width="0.5"/><rect x="110" y="24.5" width="15" height="3.5" rx="0.6" fill="#9a3412" stroke="#0f172a" stroke-width="0.5"/>' +
          '<g stroke="#e2e8f0" stroke-linecap="round"><rect x="59" y="17" width="3.5" height="11" fill="#cbd5e1" stroke="none"/><line x1="61" y1="18" x2="77" y2="8" stroke-width="1.6"/><line x1="61" y1="15" x2="77" y2="8" stroke-width="0.7" opacity="0.7"/><rect x="82" y="17" width="3.5" height="11" fill="#cbd5e1" stroke="none"/><line x1="84" y1="18" x2="100" y2="8" stroke-width="1.6"/><line x1="84" y1="15" x2="100" y2="8" stroke-width="0.7" opacity="0.7"/><rect x="105" y="17" width="3.5" height="11" fill="#cbd5e1" stroke="none"/><line x1="107" y1="18" x2="123" y2="8" stroke-width="1.6"/><line x1="107" y1="15" x2="123" y2="8" stroke-width="0.7" opacity="0.7"/></g>' +
          '<line x1="139" y1="24" x2="139" y2="14" stroke="#cbd5e1" stroke-width="1"/><circle class="lt-night-only" cx="139" cy="13.5" r="1.3" fill="#ffffff"/>' +
          '<path d="M4,28 L128,28 L149,22 L142,38 L10,38 Z" fill="#172a45" stroke="#64748b" stroke-width="0.9"/><path d="M8,34.5 L143.5,34.5 L142,38 L10,38 Z" fill="#b91c1c"/><circle class="lt-night-only" cx="34" cy="16.5" r="1.6" fill="#ef4444"/>'
      },
      {
        id: "container",
        speed: 19,
        flipTx: 132,
        scale: 0.88,
        yOffset: 48,
        art:
          '<g class="wake-pulse"><path d="M-2,36 Q-14,34 -26,37" stroke="#bae6fd" stroke-width="1.8" fill="none" stroke-linecap="round" stroke-dasharray="6 4"/><path d="M-4,39 Q-18,40 -32,38" stroke="#ffffff" stroke-width="1.1" fill="none" stroke-linecap="round" opacity="0.6"/><path d="M144,37 Q150,33 154,37" stroke="#ffffff" stroke-width="1.7" fill="none" stroke-linecap="round"/></g>' +
          '<rect x="16" y="6" width="6" height="9" rx="1" fill="#ea580c" stroke="#0f172a" stroke-width="0.7"/><rect x="16" y="6" width="6" height="2.2" fill="#0f172a"/>' +
          '<path d="M18,27 L18,12 L34,12 L34,15 L37,15 L37,27 Z" fill="#e2e8f0" stroke="#334155" stroke-width="0.8"/><rect x="28" y="14" width="7" height="2.6" rx="0.5" fill="#0ea5e9"/><rect class="lt-ship-window-glow" x="21" y="18.5" width="12" height="1.6" fill="#fde047" opacity="0.85"/><rect class="lt-ship-window-glow" x="21" y="22" width="12" height="1.6" fill="#fde047" opacity="0.7"/><line x1="27" y1="12" x2="27" y2="3" stroke="#cbd5e1" stroke-width="1"/><circle class="lt-night-only" cx="27" cy="2.5" r="1.4" fill="#ffffff"/>' +
          '<rect x="40" y="22" width="16" height="5" fill="#dc2626" stroke="#0f172a" stroke-width="0.5"/><rect x="57" y="22" width="16" height="5" fill="#0284c7" stroke="#0f172a" stroke-width="0.5"/><rect x="74" y="22" width="16" height="5" fill="#d97706" stroke="#0f172a" stroke-width="0.5"/><rect x="91" y="22" width="16" height="5" fill="#059669" stroke="#0f172a" stroke-width="0.5"/><rect x="108" y="22" width="16" height="5" fill="#475569" stroke="#0f172a" stroke-width="0.5"/>' +
          '<rect x="41" y="17" width="15" height="5" fill="#0284c7" stroke="#0f172a" stroke-width="0.5"/><rect x="57" y="17" width="16" height="5" fill="#ea580c" stroke="#0f172a" stroke-width="0.5"/><rect x="74" y="17" width="16" height="5" fill="#64748b" stroke="#0f172a" stroke-width="0.5"/><rect x="91" y="17" width="16" height="5" fill="#dc2626" stroke="#0f172a" stroke-width="0.5"/><rect x="108" y="17" width="14" height="5" fill="#0284c7" stroke="#0f172a" stroke-width="0.5"/>' +
          '<rect x="58" y="12" width="15" height="5" fill="#10b981" stroke="#0f172a" stroke-width="0.5"/><rect x="74" y="12" width="16" height="5" fill="#f59e0b" stroke="#0f172a" stroke-width="0.5"/><rect x="91" y="12" width="15" height="5" fill="#0ea5e9" stroke="#0f172a" stroke-width="0.5"/>' +
          '<line x1="138" y1="24" x2="138" y2="14" stroke="#cbd5e1" stroke-width="1"/><circle class="lt-night-only" cx="138" cy="13.5" r="1.3" fill="#ffffff"/>' +
          '<path d="M4,27 L128,27 L149,21 L142,38 L10,38 Z" fill="#10253f" stroke="#64748b" stroke-width="0.9"/><path d="M8,34.5 L143.5,34.5 L142,38 L10,38 Z" fill="#b91c1c"/><circle class="lt-night-only" cx="35" cy="15.5" r="1.6" fill="#ef4444"/>'
      },
      {
        id: "tanker",
        speed: 14,
        flipTx: 132,
        scale: 0.88,
        yOffset: 48,
        art:
          '<g class="wake-pulse"><path d="M-2,36 Q-14,34 -26,37" stroke="#bae6fd" stroke-width="1.8" fill="none" stroke-linecap="round" stroke-dasharray="6 4"/><path d="M-4,39 Q-18,40 -32,38" stroke="#ffffff" stroke-width="1.1" fill="none" stroke-linecap="round" opacity="0.6"/><path d="M144,37 Q150,33 154,37" stroke="#ffffff" stroke-width="1.7" fill="none" stroke-linecap="round"/></g>' +
          '<rect x="13" y="7" width="7" height="10" rx="1" fill="#dc2626" stroke="#0f172a" stroke-width="0.7"/><rect x="13" y="10" width="7" height="2" fill="#f8fafc"/>' +
          '<path d="M16,28 L16,12 L34,12 L36,28 Z" fill="#f8fafc" stroke="#334155" stroke-width="0.8"/><rect x="27" y="14" width="7" height="2.6" fill="#0ea5e9"/><rect class="lt-ship-window-glow" x="19" y="18.5" width="12" height="1.5" fill="#fde047"/><rect class="lt-ship-window-glow" x="19" y="22" width="12" height="1.5" fill="#fde047" opacity="0.75"/><line x1="25" y1="12" x2="25" y2="3" stroke="#cbd5e1" stroke-width="1"/><circle class="lt-night-only" cx="25" cy="2.5" r="1.4" fill="#ffffff"/>' +
          '<line x1="37" y1="26.2" x2="127" y2="26.2" stroke="#cbd5e1" stroke-width="1.6"/><line x1="37" y1="24.2" x2="122" y2="24.2" stroke="#f59e0b" stroke-width="1.2"/><rect x="76" y="21" width="12" height="7" rx="1" fill="#eab308" stroke="#0f172a" stroke-width="0.6"/><line x1="82" y1="21" x2="96" y2="12" stroke="#fde047" stroke-width="1.6" stroke-linecap="round"/>' +
          '<line x1="56" y1="26" x2="56" y2="19" stroke="#94a3b8" stroke-width="1"/><line x1="108" y1="26" x2="108" y2="19" stroke="#94a3b8" stroke-width="1"/><line x1="138" y1="24" x2="138" y2="14" stroke="#cbd5e1" stroke-width="1"/><circle class="lt-night-only" cx="138" cy="13.5" r="1.3" fill="#ffffff"/>' +
          '<path d="M4,28 L128,28 L149,23 L143,38 L10,38 Z" fill="#111827" stroke="#64748b" stroke-width="0.9"/><line x1="14" y1="30.5" x2="140" y2="30.5" stroke="#e2e8f0" stroke-width="0.9" opacity="0.7"/><path d="M8,34 L144,34 L143,38 L10,38 Z" fill="#b91c1c"/><circle class="lt-night-only" cx="34" cy="15.5" r="1.6" fill="#ef4444"/>'
      },
      {
        id: "cruise",
        speed: 18,
        flipTx: 132,
        scale: 0.88,
        yOffset: 48,
        art:
          '<g class="wake-pulse"><path d="M-2,36 Q-14,34 -26,37" stroke="#bae6fd" stroke-width="1.8" fill="none" stroke-linecap="round" stroke-dasharray="6 4"/><path d="M-4,39 Q-18,40 -32,38" stroke="#ffffff" stroke-width="1.1" fill="none" stroke-linecap="round" opacity="0.6"/><path d="M144,37 Q150,33 154,37" stroke="#ffffff" stroke-width="1.7" fill="none" stroke-linecap="round"/></g>' +
          '<path d="M42,10 L48,4 L57,4 L55,10 Z" fill="#dc2626" stroke="#0f172a" stroke-width="0.6"/><path d="M82,10 L86,5 L93,5 L92,10 Z" fill="#0284c7" stroke="#0f172a" stroke-width="0.6"/>' +
          '<path d="M16,28 L18,16 L30,10 L108,10 L122,19 L128,28 Z" fill="#f8fafc" stroke="#475569" stroke-width="0.8"/><rect class="lt-ship-window-glow" x="26" y="13" width="82" height="2" rx="1" fill="#fde047" opacity="0.92"/><rect class="lt-ship-window-glow" x="22" y="17.5" width="94" height="2.2" rx="1" fill="#fef08a" opacity="0.92"/><rect class="lt-ship-window-glow" x="19" y="22.5" width="102" height="2.2" rx="1" fill="#fde047" opacity="0.88"/><path d="M106,12 L117,12 L122,17 L106,17 Z" fill="#0ea5e9"/><line x1="110" y1="10" x2="110" y2="3" stroke="#cbd5e1" stroke-width="1"/><circle class="lt-night-only" cx="110" cy="2.5" r="1.4" fill="#ffffff"/>' +
          '<path d="M8,28 L128,28 L150,24 L141,38 L12,38 Z" fill="#0f2942" stroke="#94a3b8" stroke-width="0.9"/><line x1="12" y1="30.5" x2="144" y2="29" stroke="#38bdf8" stroke-width="1.4"/><path d="M11,35.5 L142,35.5 L141,38 L12,38 Z" fill="#b91c1c"/><circle class="lt-night-only" cx="119" cy="15.5" r="1.6" fill="#ef4444"/>'
      },
      {
        id: "roro",
        speed: 17,
        flipTx: 132,
        scale: 0.88,
        yOffset: 48,
        art:
          '<g class="wake-pulse"><path d="M-2,36 Q-14,34 -26,37" stroke="#bae6fd" stroke-width="1.8" fill="none" stroke-linecap="round" stroke-dasharray="6 4"/><path d="M-4,39 Q-18,40 -32,38" stroke="#ffffff" stroke-width="1.1" fill="none" stroke-linecap="round" opacity="0.6"/><path d="M144,37 Q150,33 154,37" stroke="#ffffff" stroke-width="1.7" fill="none" stroke-linecap="round"/></g>' +
          '<rect x="24" y="6" width="8" height="6" rx="1" fill="#0284c7" stroke="#0f172a" stroke-width="0.7"/><rect x="24" y="6" width="8" height="2" fill="#f97316"/><line x1="118" y1="11" x2="118" y2="3" stroke="#cbd5e1" stroke-width="1"/><circle class="lt-night-only" cx="118" cy="2.5" r="1.4" fill="#ffffff"/>' +
          '<path d="M10,33 L10,12 L126,12 L145,21 L141,38 L12,38 Z" fill="#e2e8f0" stroke="#334155" stroke-width="0.9"/><path d="M11,28 L143,28 L141,38 L12,38 Z" fill="#1e3a8a"/><rect x="12" y="25.5" width="128" height="2.6" fill="#f97316"/><path d="M108,14.5 L125,14.5 L131,18.5 L108,18.5 Z" fill="#0ea5e9"/>' +
          '<g fill="#475569" opacity="0.65"><rect x="22" y="16" width="10" height="1.8" rx="0.5"/><rect x="38" y="16" width="10" height="1.8" rx="0.5"/><rect x="54" y="16" width="10" height="1.8" rx="0.5"/><rect x="70" y="16" width="10" height="1.8" rx="0.5"/><rect x="86" y="16" width="10" height="1.8" rx="0.5"/><rect x="22" y="21" width="10" height="1.8" rx="0.5"/><rect x="38" y="21" width="10" height="1.8" rx="0.5"/><rect x="54" y="21" width="10" height="1.8" rx="0.5"/><rect x="70" y="21" width="10" height="1.8" rx="0.5"/><rect x="86" y="21" width="10" height="1.8" rx="0.5"/></g>' +
          '<line x1="12" y1="26" x2="20" y2="34" stroke="#cbd5e1" stroke-width="1.3"/><path d="M12,35 L142,35 L141,38 L12,38 Z" fill="#b91c1c"/><circle class="lt-night-only" cx="127" cy="16.5" r="1.6" fill="#ef4444"/>'
      },
      {
        id: "lng",
        speed: 15,
        flipTx: 132,
        scale: 0.88,
        yOffset: 48,
        art:
          '<g class="wake-pulse"><path d="M-2,36 Q-14,34 -26,37" stroke="#bae6fd" stroke-width="1.8" fill="none" stroke-linecap="round" stroke-dasharray="6 4"/><path d="M-4,39 Q-18,40 -32,38" stroke="#ffffff" stroke-width="1.1" fill="none" stroke-linecap="round" opacity="0.6"/><path d="M144,37 Q150,33 154,37" stroke="#ffffff" stroke-width="1.7" fill="none" stroke-linecap="round"/></g>' +
          '<rect x="14" y="7" width="6.5" height="9" rx="1" fill="#0284c7" stroke="#0f172a" stroke-width="0.7"/><rect x="14" y="7" width="6.5" height="2.4" fill="#f8fafc"/><path d="M16,28 L16,12 L33,12 L35,28 Z" fill="#f8fafc" stroke="#334155" stroke-width="0.8"/><rect x="26" y="14" width="6.5" height="2.5" fill="#0ea5e9"/><rect class="lt-ship-window-glow" x="19" y="19" width="11" height="1.5" fill="#fde047" opacity="0.85"/><line x1="25" y1="12" x2="25" y2="3" stroke="#cbd5e1" stroke-width="1"/><circle class="lt-night-only" cx="25" cy="2.5" r="1.4" fill="#ffffff"/>' +
          '<g stroke="#475569" stroke-width="0.8"><path d="M39,28 A9.5,11 0 0,1 58,28 Z" fill="#f1f5f9"/><path d="M61,28 A9.5,11 0 0,1 80,28 Z" fill="#f8fafc"/><path d="M83,28 A9.5,11 0 0,1 102,28 Z" fill="#f1f5f9"/><path d="M105,28 A9.5,11 0 0,1 124,28 Z" fill="#f8fafc"/></g>' +
          '<line x1="46" y1="16.5" x2="117" y2="16.5" stroke="#38bdf8" stroke-width="1.3"/><line x1="138" y1="24" x2="138" y2="14" stroke="#cbd5e1" stroke-width="1"/><circle class="lt-night-only" cx="138" cy="13.5" r="1.3" fill="#ffffff"/>' +
          '<path d="M4,28 L128,28 L149,22 L142,38 L10,38 Z" fill="#0f2942" stroke="#64748b" stroke-width="0.9"/><line x1="10" y1="30.5" x2="142" y2="30.5" stroke="#38bdf8" stroke-width="1.1" opacity="0.8"/><path d="M8,34.5 L143.5,34.5 L142,38 L10,38 Z" fill="#b91c1c"/><circle class="lt-night-only" cx="33" cy="15.5" r="1.6" fill="#ef4444"/>'
      },
      {
        id: "tug",
        speed: 20,
        flipTx: 132,
        scale: 0.88,
        yOffset: 48,
        art:
          '<g class="wake-pulse"><path d="M22,36 Q10,34 -2,37" stroke="#bae6fd" stroke-width="2" fill="none" stroke-linecap="round" stroke-dasharray="6 4"/><path d="M20,39 Q6,40 -8,38" stroke="#ffffff" stroke-width="1.2" fill="none" stroke-linecap="round" opacity="0.65"/><path d="M119,37 Q125,33 129,37" stroke="#ffffff" stroke-width="1.8" fill="none" stroke-linecap="round"/></g>' +
          '<rect x="52" y="13" width="6" height="12" rx="1" fill="#eab308" stroke="#0f172a" stroke-width="0.7"/><rect x="52" y="13" width="6" height="2.6" fill="#0f172a"/><rect x="60" y="14" width="5.5" height="11" rx="1" fill="#eab308" stroke="#0f172a" stroke-width="0.7"/><rect x="60" y="14" width="5.5" height="2.4" fill="#0f172a"/>' +
          '<path d="M62,27 L67,13 L92,13 L98,27 Z" fill="#f8fafc" stroke="#334155" stroke-width="0.8"/><polygon points="73,15.5 91,15.5 94.5,21.5 73,21.5" fill="#0ea5e9"/><line x1="80" y1="13" x2="80" y2="3" stroke="#cbd5e1" stroke-width="1.2"/><line x1="74" y1="7" x2="86" y2="7" stroke="#cbd5e1" stroke-width="1"/><circle class="lt-night-only" cx="80" cy="2.5" r="1.4" fill="#ffffff"/>' +
          '<path d="M26,28 L60,28 L64,25 L106,25 L122,22 L119,38 L30,38 Z" fill="#b91c1c" stroke="#0f172a" stroke-width="0.9"/><path d="M27,31 L120,31 L119,38 L30,38 Z" fill="#0f172a"/><rect x="115" y="23" width="6" height="10" rx="2" fill="#1e293b" stroke="#64748b" stroke-width="0.7"/><circle cx="48" cy="34" r="3" fill="#1e293b" stroke="#64748b" stroke-width="0.8"/><circle cx="62" cy="34" r="3" fill="#1e293b" stroke="#64748b" stroke-width="0.8"/><circle cx="76" cy="34" r="3" fill="#1e293b" stroke="#64748b" stroke-width="0.8"/><circle cx="90" cy="34" r="3" fill="#1e293b" stroke="#64748b" stroke-width="0.8"/><circle class="lt-night-only" cx="93" cy="18" r="1.6" fill="#ef4444"/>'
      },
      {
        id: "patrol",
        speed: 22,
        flipTx: 132,
        scale: 0.88,
        yOffset: 48,
        art:
          '<g class="wake-pulse"><path d="M8,36 Q-4,34 -18,37" stroke="#bae6fd" stroke-width="1.9" fill="none" stroke-linecap="round" stroke-dasharray="6 4"/><path d="M6,39 Q-8,40 -22,38" stroke="#ffffff" stroke-width="1.2" fill="none" stroke-linecap="round" opacity="0.65"/><path d="M139,37 Q146,33 150,37" stroke="#ffffff" stroke-width="1.8" fill="none" stroke-linecap="round"/></g>' +
          '<path d="M44,23 L48,14 L56,14 L58,23 Z" fill="#64748b" stroke="#0f172a" stroke-width="0.7"/><path d="M62,25 L67,13 L92,13 L100,25 Z" fill="#94a3b8" stroke="#334155" stroke-width="0.8"/><polygon points="78,15.5 91,15.5 94.5,19.5 78,19.5" fill="#0f172a"/><line x1="78" y1="13" x2="78" y2="3" stroke="#e2e8f0" stroke-width="1.2"/><line x1="72" y1="7" x2="84" y2="7" stroke="#e2e8f0" stroke-width="1.2"/><circle class="lt-night-only" cx="78" cy="2.5" r="1.4" fill="#38bdf8"/>' +
          '<path d="M12,26 L128,25 L147,20 L138,38 L16,38 Z" fill="#64748b" stroke="#1e293b" stroke-width="0.9"/><path d="M15,34.5 L140,34.5 L138,38 L16,38 Z" fill="#334155"/><polygon points="118,25 123,25 117,34.5 112,34.5" fill="#dc2626"/><polygon points="124,25 127,25 121,34.5 118,34.5" fill="#f8fafc"/><polygon points="128,25 131,25 125,34.5 122,34.5" fill="#0284c7"/><path d="M108,25 L111,21 L117,21 L119,25 Z" fill="#475569"/><line x1="117" y1="22.5" x2="127" y2="21.2" stroke="#cbd5e1" stroke-width="1.2"/><circle class="lt-night-only" cx="94" cy="17.5" r="1.6" fill="#ef4444"/>'
      }
    ];
    var ltAnim = {
      init: false,
      curLeft: 0,
      curWidth: 30,
      velLeft: 0,
      velWidth: 0,
      targetLeft: 0,
      targetWidth: 30,
      boatX: 310,
      boatTargetX: 310,
      boatVelX: 0,
      boatFacing: 1,
      shipX: 720,
      shipIdx: 0,
      shipInit: false,
      rafId: 0,
      scrollRafId: 0,
      lastTs: 0,
      lastShipPaintTs: 0,
      lastSceneW: 0,
      lastSceneH: 0,
      lastTheme: "",
      baseRelOffset: 0,
      lastScrollLeft: -1,
      lastColTransform: "",
      lastColWidth: "",
      lastBoatFacing: 0,
      beamDirty: true,
      boatDirty: true,
      headerInView: true,
      dom: null
    };

    function getLtVhfDom() {
      if (ltAnim.dom && ltAnim.dom.hdr && document.body.contains(ltAnim.dom.hdr)) {
        return ltAnim.dom;
      }
      var hdr = document.getElementById("ltVhfHeader");
      if (!hdr) return null;
      ltAnim.dom = {
        viewEl: document.getElementById("ltViewLichTruc"),
        hdr: hdr,
        scrollEl: document.getElementById("ltTableScroll"),
        relEl: document.getElementById("ltTableRel"),
        colBeam: document.getElementById("ltColBeam"),
        outerPoly: document.getElementById("ltBeamOuterPoly"),
        corePoly: document.getElementById("ltBeamCorePoly"),
        outerGrad: document.getElementById("ltBeamOuterGrad"),
        coreGrad: document.getElementById("ltBeamCoreGrad"),
        spot: document.getElementById("ltBeamHitSpot"),
        sparkle: document.getElementById("ltSunSparkle"),
        bar: document.getElementById("ltBeamFootBar"),
        pilotMover: document.getElementById("ltPilotBoatMover"),
        pilotFlip: document.getElementById("ltPilotBoatFlip"),
        pilotLight: document.getElementById("ltPilotSideLight"),
        cargoMover: document.getElementById("ltCargoShipMover")
      };
      return ltAnim.dom;
    }

    function syncLtScenePauseClasses() {
      var dom = getLtVhfDom();
      if (!dom) return;
      var viewVisible = isLtVhfSceneVisible();
      if (dom.viewEl) {
        dom.viewEl.classList.toggle("is-scene-paused", !viewVisible);
      }
      if (dom.hdr) {
        dom.hdr.classList.toggle("is-scene-paused", !(viewVisible && ltAnim.headerInView));
      }
    }

    function applyLtShipArt() {
      var s = LT_SHIPS[ltAnim.shipIdx] || LT_SHIPS[0];
      var flipEl = document.getElementById("ltCargoShipFlip");
      var artEl = document.getElementById("ltCargoShipArt");
      if (flipEl) {
        flipEl.setAttribute("transform", "translate(" + s.flipTx + ", 0) scale(-" + s.scale + ", " + s.scale + ")");
      }
      if (artEl) {
        artEl.innerHTML = s.art;
      }
    }

    function isLtDarkTheme() {
      return document.documentElement.getAttribute("data-theme") === "dark";
    }

    function getLtSunPos(W, H) {
      var sunX;
      var sunY = 24;
      if (W > 900) {
        var minX = Math.round(W * 0.56);
        var maxX = Math.max(minX, W - 365);
        sunX = Math.max(minX, Math.min(maxX, Math.round(W * 0.65)));
      } else {
        sunX = Math.round(Math.min(W - 44, Math.max(W * 0.72, W * 0.5 + 80)));
        sunY = 22;
      }
      return { x: sunX, y: sunY };
    }

    function isLtReducedMotion() {
      return Boolean(ltReducedMotionMQ && ltReducedMotionMQ.matches);
    }

    function isLtViewActive() {
      var pageLt = document.getElementById("pageLichTruc");
      var viewLt = document.getElementById("ltViewLichTruc");
      return Boolean(
        pageLt && pageLt.classList.contains("active") &&
        viewLt && viewLt.classList.contains("active")
      );
    }

    function isLtVhfSceneVisible() {
      if (document.hidden) return false;
      if (document.documentElement.getAttribute("data-auth") !== "ok") return false;
      if (!isLtViewActive()) return false;
      var hdr = document.getElementById("ltVhfHeader");
      return Boolean(hdr && hdr.clientWidth > 0);
    }

    function isLtScanActive() {
      return Boolean(ltScanTimer);
    }
    window.isLtScanActive = isLtScanActive;

    function getLtTodayInMonth(m) {
      if (!m) return -1;
      var now = new Date();
      return isCurrentRealLtMonth(m, now) ? Math.min(m.numDays, now.getDate()) : -1;
    }

    function isLtSelectedToday(m) {
      if (!m) return false;
      var todayInMonth = getLtTodayInMonth(m);
      return todayInMonth > 0 && ltCache.selectedDay === todayInMonth;
    }

    function clearLtAutoReset() {
      if (ltAutoResetTimer) {
        clearTimeout(ltAutoResetTimer);
        ltAutoResetTimer = null;
      }
    }

    function stopLtScan(updateUI) {
      if (!ltScanTimer) return;
      clearInterval(ltScanTimer);
      ltScanTimer = null;
      if (updateUI) {
        var m = getSelectedLtMonth();
        if (m) {
          renderLtVhfHeaderUI(m);
          var tbl = document.querySelector("#ltTableContainer table");
          if (tbl) tbl.classList.remove("lt-is-scanning");
          if (!isLtOnRealToday(m, ltCache.selectedDay)) scheduleLtAutoReset();
        }
      }
    }
    window.stopLtScan = stopLtScan;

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
      stopLtScan(false);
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
      if (ltScanTimer) return;
      var m = getSelectedLtMonth();
      if (isLtOnRealToday(m, ltCache.selectedDay)) return;
      if (findRealTodayLtMonthIdx() === -1) return;
      ltAutoResetTimer = setTimeout(function () {
        ltAutoResetTimer = null;
        if (!ltScanTimer) resetLtToRealToday();
      }, 15000);
    }

    function buildLtOldWavePath(totalW, baseY, amp, bottomY) {
      var d = "M0," + baseY;
      for (var x = 0; x < totalW + 320; x += 160) {
        d += " Q" + (x + 40) + "," + (baseY - amp) + " " + (x + 80) + "," + baseY +
             " T" + (x + 160) + "," + baseY;
      }
      return d + " L" + (totalW + 320) + "," + bottomY + " L0," + bottomY + " Z";
    }

    function buildLtDayCloudPath() {
      return "M-24,4 C-28,4 -30,0 -27,-3 C-25,-6 -20,-6 -18,-5 C-15,-11 -6,-13 1,-9 C5,-12 13,-11 16,-6 C21,-6 25,-3 25,1 C25,4 22,4 19,4 Z";
    }

    function buildLtStaticScene(W, H) {
      var svg = document.getElementById("ltSceneSvg");
      if (!svg) return;
      svg.setAttribute("viewBox", "0 0 " + W + " " + H);

      var isDark = isLtDarkTheme();
      var cx = W * 0.5;
      var lampY = Math.max(44, H - 54);
      var sun = getLtSunPos(W, H);

      var skyEl = document.getElementById("ltLayerSky");
      var sunEl = document.getElementById("ltLayerSun");

      if (isDark) {
        // 1. BAN ĐÊM: Sao trời & Vầng Trăng Khuyết + 3 vệt phản chiếu mặt nước
        var moonX = Math.max(cx + 140, Math.min(W - 380, Math.round(W * 0.65)));
        var moonY = 23;
        var showMoon = W >= 760;

        var nightSkyHtml =
          '<circle class="star-twinkle" cx="' + (W * 0.26).toFixed(0) + '" cy="18" r="1.2" fill="#e2e8f0"/>' +
          '<circle class="star-twinkle" cx="' + (W * 0.34).toFixed(0) + '" cy="12" r="1" fill="#fde68a"/>' +
          '<circle class="star-twinkle" cx="' + (W * 0.41).toFixed(0) + '" cy="24" r="0.9" fill="#ffffff"/>' +
          '<circle class="star-twinkle" cx="' + (W * 0.59).toFixed(0) + '" cy="15" r="1.1" fill="#7dd3fc"/>' +
          '<circle class="star-twinkle" cx="' + (W * 0.72).toFixed(0) + '" cy="28" r="1" fill="#e2e8f0"/>';

        if (showMoon) {
          nightSkyHtml +=
            '<g id="ltMoonGroup">' +
              '<circle cx="' + moonX + '" cy="' + moonY + '" r="22" fill="url(#ltMoonHalo)"/>' +
              '<g transform="translate(' + moonX + ',' + moonY + ')"><path d="' + LT_CRESCENT_MOON_PATH + '" fill="#fef08a"/></g>' +
              '<g class="moon-shimmer">' +
                '<rect x="' + (moonX - 14) + '" y="' + (H - 22) + '" width="28" height="2" rx="1" fill="#fef08a"/>' +
                '<rect x="' + (moonX - 10) + '" y="' + (H - 15) + '" width="20" height="1.8" rx="1" fill="#fde047"/>' +
                '<rect x="' + (moonX - 6) + '" y="' + (H - 9) + '" width="12" height="1.5" rx="1" fill="#fde047"/>' +
              '</g>' +
            '</g>';
        }
        if (skyEl) skyEl.innerHTML = nightSkyHtml;
        if (sunEl) sunEl.innerHTML = "";
      } else {
        // 1. BAN NGÀY: Mây trắng trôi 2 lớp + 2-3 cánh hải âu vỗ cánh + Mặt Trời vòng tia xoay chậm
        var cloudD = buildLtDayCloudPath();
        var cy1 = Math.max(32, H - 62);
        var cy2 = Math.max(46, H - 48);
        var cloudA = '<g class="cloud-drift-a">';
        for (var x1 = -60; x1 < W + 420; x1 += 420) {
          cloudA +=
            '<path transform="translate(' + (x1 + 52) + ',' + cy1 + ') scale(0.95)" d="' + cloudD + '" fill="#ffffff" opacity="0.34"/>' +
            '<path transform="translate(' + (x1 + 258) + ',' + (cy1 - 4) + ') scale(0.76)" d="' + cloudD + '" fill="#e0f2fe" opacity="0.30"/>';
        }
        cloudA += "</g>";

        var cloudB = '<g class="cloud-drift-b">';
        for (var x2 = -40; x2 < W + 340; x2 += 340) {
          cloudB +=
            '<path transform="translate(' + (x2 + 105) + ',' + cy2 + ') scale(0.88)" d="' + cloudD + '" fill="#ffffff" opacity="0.52"/>' +
            '<path transform="translate(' + (x2 + 270) + ',' + (cy2 + 3) + ') scale(0.66)" d="' + cloudD + '" fill="#f0f9ff" opacity="0.44"/>';
        }
        cloudB += "</g>";

        var makeGull = function (gx, gy, sc, delay) {
          return (
            '<g transform="translate(' + gx + ',' + gy + ') scale(' + sc + ')">' +
              '<g class="gull-glide" style="animation-delay:' + delay + 's">' +
                '<path class="gull-flap" style="animation-delay:' + delay + 's" d="M-8,-1.5 Q-4,-5.5 0,0 Q4,-5.5 8,-1.5" fill="none" stroke="#ffffff" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>' +
              "</g>" +
            "</g>"
          );
        };
        var gullsHtml =
          makeGull(Math.round(W * 0.28), Math.max(30, H - 66), 0.92, 0) +
          makeGull(Math.round(W * 0.34), Math.max(40, H - 56), 0.72, -0.75);
        if (W >= 680) {
          var g3x = Math.max(Math.round(cx + 52), sun.x - 54);
          gullsHtml += makeGull(g3x, Math.max(35, H - 61), 0.80, -1.45);
        }

        if (skyEl) skyEl.innerHTML = cloudA + cloudB + gullsHtml;

        // Mặt Trời với vòng tia xoay chậm đặt ở khoảng thoáng giữa-phải
        var raysHtml = "";
        for (var i = 0; i < 12; i++) {
          var ang = (i * 30) * Math.PI / 180;
          var rIn = 12.2;
          var rOut = (i % 2 === 0) ? 21.0 : 17.0;
          var rx1 = (Math.cos(ang) * rIn).toFixed(1);
          var ry1 = (Math.sin(ang) * rIn).toFixed(1);
          var rx2 = (Math.cos(ang) * rOut).toFixed(1);
          var ry2 = (Math.sin(ang) * rOut).toFixed(1);
          raysHtml +=
            '<line x1="' + rx1 + '" y1="' + ry1 + '" x2="' + rx2 + '" y2="' + ry2 + '" stroke="' +
            (i % 2 === 0 ? "#fef08a" : "#ffffff") + '" stroke-width="' + (i % 2 === 0 ? "1.6" : "1.15") +
            '" stroke-linecap="round" opacity="' + (i % 2 === 0 ? "0.86" : "0.72") + '"/>';
        }
        if (sunEl) {
          sunEl.innerHTML =
            '<g id="ltSunGroup">' +
              '<circle cx="' + sun.x + '" cy="' + sun.y + '" r="28" fill="url(#ltSunHalo)"/>' +
              '<g transform="translate(' + sun.x + ',' + sun.y + ')">' +
                '<g class="sun-rays-spin">' + raysHtml + "</g>" +
              "</g>" +
              '<circle cx="' + sun.x + '" cy="' + sun.y + '" r="10.2" fill="url(#ltSunDisc)"/>' +
              '<circle cx="' + (sun.x - 2.3).toFixed(1) + '" cy="' + (sun.y - 2.3).toFixed(1) + '" r="4.0" fill="#ffffff" opacity="0.55"/>' +
            "</g>";
        }
      }

      // 2. Tháp Hải đăng ở giữa (Đêm: đèn vàng ấm / Ngày: vật tiêu sơn sọc Đỏ - Trắng, tắt đèn)
      var lhBody = document.getElementById("ltLhBody");
      var lhStripe = document.getElementById("ltLhStripe");
      var lhStripeDay1 = document.getElementById("ltLhStripeDay1");
      var lhStripeDay2 = document.getElementById("ltLhStripeDay2");
      var lhGallery = document.getElementById("ltLhGallery");
      var lhGlass = document.getElementById("ltLhGlass");
      var lhRoof = document.getElementById("ltLhRoof");
      var lhHalo = document.getElementById("ltLhHalo");
      var lhBulb = document.getElementById("ltLhBulb");
      var yTop = lampY + 4;
      var yBot = H - 12;
      var lhBandPath = function (t1, t2) {
        var by1 = yTop + (yBot - yTop) * t1;
        var by2 = yTop + (yBot - yTop) * t2;
        var bw1 = 3.2 + (6.5 - 3.2) * t1;
        var bw2 = 3.2 + (6.5 - 3.2) * t2;
        return (
          "M" + (cx - bw1).toFixed(2) + "," + by1.toFixed(2) +
          " L" + (cx + bw1).toFixed(2) + "," + by1.toFixed(2) +
          " L" + (cx + bw2).toFixed(2) + "," + by2.toFixed(2) +
          " L" + (cx - bw2).toFixed(2) + "," + by2.toFixed(2) + " Z"
        );
      };

      if (lhBody) {
        lhBody.setAttribute(
          "d",
          "M" + (cx - 6.5) + "," + yBot + " L" + (cx - 3.2) + "," + yTop +
          " L" + (cx + 3.2) + "," + yTop + " L" + (cx + 6.5) + "," + yBot + " Z"
        );
        lhBody.setAttribute("fill", isDark ? "#1e3a5f" : "#f8fafc");
        lhBody.setAttribute("stroke", isDark ? "#64748b" : "#334155");
      }
      if (lhStripe) {
        lhStripe.setAttribute("x", cx - 3.5);
        lhStripe.setAttribute("y", lampY + 12);
      }
      if (lhStripeDay1) lhStripeDay1.setAttribute("d", lhBandPath(0.16, 0.40));
      if (lhStripeDay2) lhStripeDay2.setAttribute("d", lhBandPath(0.62, 0.86));
      if (lhGallery) {
        lhGallery.setAttribute("x1", (cx - 5.6).toFixed(1));
        lhGallery.setAttribute("y1", yTop.toFixed(1));
        lhGallery.setAttribute("x2", (cx + 5.6).toFixed(1));
        lhGallery.setAttribute("y2", yTop.toFixed(1));
      }
      if (lhGlass) {
        lhGlass.setAttribute("x", cx - 5);
        lhGlass.setAttribute("y", lampY - 4);
        lhGlass.setAttribute("fill", isDark ? "#0b1a2e" : "#bae6fd");
        lhGlass.setAttribute("stroke", isDark ? "#fbbf24" : "#334155");
      }
      if (lhRoof) {
        lhRoof.setAttribute(
          "points",
          (cx - 6) + "," + (lampY - 4) + " " + cx + "," + (lampY - 10) + " " + (cx + 6) + "," + (lampY - 4)
        );
        lhRoof.setAttribute("fill", isDark ? "#ea580c" : "#dc2626");
      }
      if (lhHalo) {
        lhHalo.setAttribute("cx", cx);
        lhHalo.setAttribute("cy", lampY);
      }
      if (lhBulb) {
        lhBulb.setAttribute("cx", cx);
        lhBulb.setAttribute("cy", lampY);
      }

      // 3. 2 lớp sóng tròn mềm mại trôi ngược chiều (tông xanh biển sáng rõ hơn ở chế độ Sáng)
      var waveA = document.getElementById("ltLayerOldWaveA");
      var waveB = document.getElementById("ltLayerOldWaveB");
      if (waveA) {
        waveA.setAttribute("opacity", isDark ? "0.30" : "0.48");
        waveA.innerHTML = '<path d="' + buildLtOldWavePath(W, H - 18, 8, H + 4) + '" fill="' + (isDark ? "#38bdf8" : "#0ea5e9") + '"/>';
      }
      if (waveB) {
        waveB.setAttribute("opacity", isDark ? "0.22" : "0.50");
        waveB.innerHTML = '<path d="' + buildLtOldWavePath(W, H - 12, 7, H + 4) + '" fill="' + (isDark ? "#7dd3fc" : "#bae6fd") + '"/>';
      }

      var shipArtEl = document.getElementById("ltCargoShipArt");
      if (shipArtEl && !shipArtEl.innerHTML) {
        applyLtShipArt();
      }
    }

    function updateLtBeamPalette() {
      var isDark = isLtDarkTheme();
      var setAttr = function (id, attr, val) {
        var el = document.getElementById(id);
        if (el) el.setAttribute(attr, val);
      };
      if (isDark) {
        setAttr("ltBo0", "stop-color", "#fef08a");
        setAttr("ltBo0", "stop-opacity", "0.60");
        setAttr("ltBo1", "stop-color", "#fde047");
        setAttr("ltBo1", "stop-opacity", "0.25");
        setAttr("ltBo2", "stop-color", "#fb923c");
        setAttr("ltBo2", "stop-opacity", "0.16");
        setAttr("ltBc0", "stop-color", "#ffffff");
        setAttr("ltBc0", "stop-opacity", "0.70");
        setAttr("ltBc1", "stop-color", "#fef08a");
        setAttr("ltBc1", "stop-opacity", "0.32");
        setAttr("ltBc2", "stop-color", "#fbbf24");
        setAttr("ltBc2", "stop-opacity", "0.22");
        setAttr("ltLh1", "stop-color", "#fef08a");
        setAttr("ltLh2", "stop-color", "#fbbf24");
        setAttr("ltHs0", "stop-color", "#fef08a");
        setAttr("ltHs0", "stop-opacity", "0.88");
        setAttr("ltHs1", "stop-color", "#fb923c");
      } else {
        // Luồng Tia Nắng trắng-vàng mềm ban ngày
        setAttr("ltBo0", "stop-color", "#ffffff");
        setAttr("ltBo0", "stop-opacity", "0.42");
        setAttr("ltBo1", "stop-color", "#fef9c3");
        setAttr("ltBo1", "stop-opacity", "0.26");
        setAttr("ltBo2", "stop-color", "#fde047");
        setAttr("ltBo2", "stop-opacity", "0.20");
        setAttr("ltBc0", "stop-color", "#ffffff");
        setAttr("ltBc0", "stop-opacity", "0.62");
        setAttr("ltBc1", "stop-color", "#fef9c3");
        setAttr("ltBc1", "stop-opacity", "0.36");
        setAttr("ltBc2", "stop-color", "#fef08a");
        setAttr("ltBc2", "stop-opacity", "0.26");
        setAttr("ltHs0", "stop-color", "#ffffff");
        setAttr("ltHs0", "stop-opacity", "0.88");
        setAttr("ltHs1", "stop-color", "#fde047");
      }
    }

    function updateLtFootBarColor(isToday) {
      var bar = document.getElementById("ltBeamFootBar");
      if (!bar) return;
      var isDark = isLtDarkTheme();
      bar.setAttribute("fill", isToday ? (isDark ? "#fb923c" : "#ea580c") : (isDark ? "#38bdf8" : "#0284c7"));
    }

    function renderLtVhfHeaderUI(m) {
      if (!m) return;
      var d = ltCache.selectedDay;
      var todayInMonth = getLtTodayInMonth(m);
      var isToday = todayInMonth > 0 && d === todayInMonth;
      var wInfo = getLtWeekdayInfo(m.year, m.month, d);
      var dStr = pad2Lt(d) + "/" + pad2Lt(m.month);

      var statusPill = document.getElementById("ltVhfStatusPill");
      var statusText = document.getElementById("ltVhfStatusText");
      var titleMain = document.getElementById("ltVhfTitleMain");
      var scanBtn = document.getElementById("btnLtScan");
      var ch16Btn = document.getElementById("btnLtCh16");

      if (statusPill) statusPill.classList.toggle("is-other-day", !isToday);
      if (statusText) {
        statusText.textContent = isToday
          ? ("CH 16 · " + wInfo.wd + ", " + dStr)
          : ("NGÀY " + wInfo.wd + ", " + dStr);
      }
      if (titleMain) {
        titleMain.textContent = "PILOTBOAT · THÁNG " + pad2Lt(m.month) + "/" + m.year;
      }
      if (scanBtn) {
        scanBtn.classList.toggle("is-scanning", Boolean(ltScanTimer));
        scanBtn.textContent = ltScanTimer ? "STOP" : "SCAN";
      }
      if (ch16Btn) {
        ch16Btn.title = todayInMonth > 0
          ? ("Về Hôm nay (" + pad2Lt(todayInMonth) + "/" + pad2Lt(m.month) + ")")
          : ("Về ngày 01/" + pad2Lt(m.month));
      }
      updateLtBeamPalette();
      updateLtFootBarColor(isToday);
    }

    function measureLtSceneGeometry(dom) {
      if (!dom || !dom.hdr || !dom.scrollEl) return false;
      var W = dom.hdr.clientWidth;
      var H = dom.hdr.clientHeight;
      if (W <= 0 || H <= 0) return false;

      if (dom.relEl) {
        var relRect = dom.relEl.getBoundingClientRect();
        var hdrRect = dom.hdr.getBoundingClientRect();
        ltAnim.baseRelOffset = (relRect.left - hdrRect.left) + dom.scrollEl.scrollLeft;
      } else {
        ltAnim.baseRelOffset = 0;
      }

      var isDark = isLtDarkTheme();
      var themeKey = isDark ? "dark" : "light";
      if (W !== ltAnim.lastSceneW || H !== ltAnim.lastSceneH || themeKey !== ltAnim.lastTheme) {
        ltAnim.lastSceneW = W;
        ltAnim.lastSceneH = H;
        ltAnim.lastTheme = themeKey;
        buildLtStaticScene(W, H);
        updateLtBeamPalette();
        if (!ltAnim.shipInit || ltAnim.shipX > W + 120) {
          ltAnim.shipInit = true;
          ltAnim.shipX = Math.max(360, W * 0.62);
        }
        ltAnim.beamDirty = true;
        ltAnim.boatDirty = true;
      }
      return true;
    }

    function paintLtVhfFrame(opts) {
      var dom = getLtVhfDom();
      if (!dom || !dom.hdr || !dom.scrollEl || !dom.colBeam) return;

      var forceAll = !opts || opts.forceAll === true;
      if (forceAll || ltAnim.lastSceneW <= 0 || ltAnim.lastSceneH <= 0 || !ltAnim.lastTheme) {
        if (!measureLtSceneGeometry(dom)) return;
      }

      var W = ltAnim.lastSceneW;
      var H = ltAnim.lastSceneH;
      if (W <= 0 || H <= 0) return;

      var curScrollLeft = dom.scrollEl.scrollLeft;
      if (curScrollLeft !== ltAnim.lastScrollLeft) {
        ltAnim.lastScrollLeft = curScrollLeft;
        ltAnim.beamDirty = true;
      }

      var needBeam = forceAll || Boolean(opts && opts.updateBeam) || ltAnim.beamDirty;
      var needBoat = forceAll || Boolean(opts && opts.updateBoat) || ltAnim.boatDirty;
      var needShip = forceAll || Boolean(opts && opts.updateShip);

      var isDark = ltAnim.lastTheme === "dark";

      // 1 & 2. Khung cột bảng + Luồng ánh sáng (chỉ cập nhật khi đổi ngày / lò xo đang chạy / cuộn ngang)
      if (needBeam) {
        var m = getSelectedLtMonth();
        var isToday = isLtSelectedToday(m);
        var nextTransform = "translate3d(" + ltAnim.curLeft.toFixed(2) + "px, 0, 0)";
        var nextWidth = ltAnim.curWidth.toFixed(2) + "px";
        if (nextTransform !== ltAnim.lastColTransform) {
          ltAnim.lastColTransform = nextTransform;
          dom.colBeam.style.transform = nextTransform;
        }
        if (nextWidth !== ltAnim.lastColWidth) {
          ltAnim.lastColWidth = nextWidth;
          dom.colBeam.style.width = nextWidth;
        }
        dom.colBeam.classList.toggle("is-today", isToday);

        if (ltAnim.headerInView || forceAll) {
          var cx = W * 0.5;
          var lampY = Math.max(44, H - 54);
          var sun = getLtSunPos(W, H);
          var originX = isDark ? cx : sun.x;
          var originY = isDark ? lampY : sun.y;
          var hasBeamTarget = ltAnim.init && !dom.colBeam.classList.contains("is-hidden");

          if (hasBeamTarget) {
            var offsetLeft = ltAnim.baseRelOffset - curScrollLeft;
            var hitLeft = ltAnim.curLeft + offsetLeft;
            var hitRight = hitLeft + ltAnim.curWidth;
            var hitCenterX = (hitLeft + hitRight) * 0.5;
            var halfW = ltAnim.curWidth * 0.5;

            var dx = hitCenterX - originX;
            var dy = H - originY;
            var len = Math.max(1, Math.hypot(dx, dy));
            var ux = -dy / len;
            var uy = dx / len;
            var coreSrcW = isDark ? 2.6 : 4.6;
            var outerSrcW = isDark ? 2.6 : 9.4;

            var ox1 = originX - ux * outerSrcW, oy1 = originY - uy * outerSrcW;
            var ox2 = originX + ux * outerSrcW, oy2 = originY + uy * outerSrcW;
            var cx1 = originX - ux * coreSrcW, cy1 = originY - uy * coreSrcW;
            var cx2 = originX + ux * coreSrcW, cy2 = originY + uy * coreSrcW;
            var outerPad = Math.max(isDark ? 12 : 14, halfW * (isDark ? 1.15 : 1.25));

            if (dom.outerPoly) {
              dom.outerPoly.style.display = "";
              dom.outerPoly.setAttribute(
                "points",
                ox1.toFixed(1) + "," + oy1.toFixed(1) + " " + ox2.toFixed(1) + "," + oy2.toFixed(1) + " " +
                (hitRight + outerPad).toFixed(1) + "," + H + " " + (hitLeft - outerPad).toFixed(1) + "," + H
              );
            }
            if (dom.corePoly) {
              dom.corePoly.style.display = "";
              dom.corePoly.setAttribute(
                "points",
                cx1.toFixed(1) + "," + cy1.toFixed(1) + " " + cx2.toFixed(1) + "," + cy2.toFixed(1) + " " +
                hitRight.toFixed(1) + "," + H + " " + hitLeft.toFixed(1) + "," + H
              );
            }
            var oxStr = originX.toFixed(1), oyStr = originY.toFixed(1), hxStr = hitCenterX.toFixed(1), hStr = H.toFixed(1);
            if (dom.outerGrad) {
              dom.outerGrad.setAttribute("x1", oxStr);
              dom.outerGrad.setAttribute("y1", oyStr);
              dom.outerGrad.setAttribute("x2", hxStr);
              dom.outerGrad.setAttribute("y2", hStr);
            }
            if (dom.coreGrad) {
              dom.coreGrad.setAttribute("x1", oxStr);
              dom.coreGrad.setAttribute("y1", oyStr);
              dom.coreGrad.setAttribute("x2", hxStr);
              dom.coreGrad.setAttribute("y2", hStr);
            }

            if (dom.spot) {
              dom.spot.style.display = "";
              dom.spot.setAttribute("cx", hxStr);
              dom.spot.setAttribute("cy", hStr);
              dom.spot.setAttribute("rx", Math.max(18, halfW * 1.4).toFixed(1));
            }
            if (dom.sparkle) {
              dom.sparkle.style.display = "";
              dom.sparkle.setAttribute("transform", "translate(" + hxStr + "," + (H - 5).toFixed(1) + ")");
            }
            if (dom.bar) {
              dom.bar.style.display = "";
              dom.bar.setAttribute("x", hitLeft.toFixed(1));
              dom.bar.setAttribute("y", (H - 3).toFixed(1));
              dom.bar.setAttribute("width", Math.max(4, ltAnim.curWidth).toFixed(1));
              dom.bar.setAttribute("fill", isToday ? (isDark ? "#fb923c" : "#ea580c") : (isDark ? "#38bdf8" : "#0284c7"));
            }
          } else {
            if (dom.outerPoly) dom.outerPoly.style.display = "none";
            if (dom.corePoly) dom.corePoly.style.display = "none";
            if (dom.spot) dom.spot.style.display = "none";
            if (dom.sparkle) dom.sparkle.style.display = "none";
            if (dom.bar) dom.bar.style.display = "none";
          }
        }
        ltAnim.beamDirty = false;
      }

      // 3. Cano Hoa tiêu lướt đón đồng bộ (tỷ lệ 0.82) & tự quay mũi trái/phải + đổi đèn mạn Xanh/Đỏ
      if (needBoat && (ltAnim.headerInView || forceAll)) {
        var boatY = H - 30;
        if (dom.pilotMover) {
          dom.pilotMover.setAttribute("transform", "translate(" + ltAnim.boatX.toFixed(1) + "," + boatY.toFixed(1) + ")");
        }
        if (ltAnim.boatFacing !== ltAnim.lastBoatFacing || forceAll) {
          ltAnim.lastBoatFacing = ltAnim.boatFacing;
          if (dom.pilotFlip) {
            dom.pilotFlip.setAttribute("transform", ltAnim.boatFacing < 0 ? "translate(60, 0) scale(-0.82, 0.82)" : "scale(0.82)");
          }
          if (dom.pilotLight) {
            dom.pilotLight.setAttribute("fill", ltAnim.boatFacing < 0 ? "#ef4444" : "#10b981");
          }
        }
        ltAnim.boatDirty = false;
      }

      // 4. Tàu biển 8 loại luân phiên (mũi hướng trái, chạy từ phải sang trái)
      if (needShip && (ltAnim.headerInView || forceAll)) {
        var curShip = LT_SHIPS[ltAnim.shipIdx] || LT_SHIPS[0];
        var shipY = H - curShip.yOffset;
        if (dom.cargoMover) {
          dom.cargoMover.setAttribute("transform", "translate(" + ltAnim.shipX.toFixed(1) + "," + shipY.toFixed(1) + ")");
        }
      }
    }

    function tickLtVhfAnimation(ts) {
      if (!isLtVhfSceneVisible()) {
        ltAnim.rafId = 0;
        ltAnim.lastTs = 0;
        syncLtScenePauseClasses();
        return;
      }

      var reduced = isLtReducedMotion();
      var beamSettled =
        Math.abs(ltAnim.targetLeft - ltAnim.curLeft) < 0.12 && Math.abs(ltAnim.velLeft) < 0.4 &&
        Math.abs(ltAnim.targetWidth - ltAnim.curWidth) < 0.12 && Math.abs(ltAnim.velWidth) < 0.4;
      var boatSettled =
        Math.abs(ltAnim.boatTargetX - ltAnim.boatX) < 0.25 && Math.abs(ltAnim.boatVelX) < 0.5;
      var springDone = beamSettled && boatSettled;
      var shipShouldRun = !reduced && ltAnim.headerInView;

      // Khi lò xo đã đứng yên và không cuộn ngang: giảm nhịp vẽ tàu hàng xuống ~30fps cho nhẹ máy
      if (springDone && !ltAnim.beamDirty && !ltAnim.boatDirty && shipShouldRun) {
        if (ltAnim.lastShipPaintTs && (ts - ltAnim.lastShipPaintTs) < 32) {
          ltAnim.rafId = requestAnimationFrame(tickLtVhfAnimation);
          return;
        }
      }

      if (!ltAnim.lastTs) ltAnim.lastTs = ts;
      var dt = Math.min(0.05, (ts - ltAnim.lastTs) / 1000);
      ltAnim.lastTs = ts;

      var didBeamMove = false;
      var didBoatMove = false;

      if (!beamSettled) {
        var w1 = 11.2, k1 = w1 * w1, c1 = 2 * w1;
        ltAnim.velLeft = (ltAnim.velLeft + (ltAnim.targetLeft - ltAnim.curLeft) * k1 * dt) / (1 + c1 * dt);
        ltAnim.curLeft += ltAnim.velLeft * dt;

        ltAnim.velWidth = (ltAnim.velWidth + (ltAnim.targetWidth - ltAnim.curWidth) * k1 * dt) / (1 + c1 * dt);
        ltAnim.curWidth += ltAnim.velWidth * dt;
        didBeamMove = true;
      }

      if (!boatSettled) {
        var w2 = 5.4, k2 = w2 * w2, c2 = 2 * w2;
        ltAnim.boatVelX = (ltAnim.boatVelX + (ltAnim.boatTargetX - ltAnim.boatX) * k2 * dt) / (1 + c2 * dt);
        ltAnim.boatX += ltAnim.boatVelX * dt;
        didBoatMove = true;
      }

      var didShipMove = false;
      if (shipShouldRun) {
        var W = ltAnim.lastSceneW || 1000;
        var curShip = LT_SHIPS[ltAnim.shipIdx] || LT_SHIPS[0];
        ltAnim.shipX -= curShip.speed * dt;
        if (ltAnim.shipX < -170) {
          ltAnim.shipX = W + 35;
          ltAnim.shipIdx = (ltAnim.shipIdx + 1) % LT_SHIPS.length;
          applyLtShipArt();
        }
        ltAnim.lastShipPaintTs = ts;
        didShipMove = true;
      }

      paintLtVhfFrame({
        forceAll: false,
        updateBeam: didBeamMove || ltAnim.beamDirty,
        updateBoat: didBoatMove || ltAnim.boatDirty,
        updateShip: didShipMove
      });

      var nowBeamDone =
        Math.abs(ltAnim.targetLeft - ltAnim.curLeft) < 0.12 && Math.abs(ltAnim.velLeft) < 0.4 &&
        Math.abs(ltAnim.targetWidth - ltAnim.curWidth) < 0.12 && Math.abs(ltAnim.velWidth) < 0.4;
      var nowBoatDone =
        Math.abs(ltAnim.boatTargetX - ltAnim.boatX) < 0.25 && Math.abs(ltAnim.boatVelX) < 0.5;
      var nowSpringDone = nowBeamDone && nowBoatDone;

      if (nowBeamDone && didBeamMove) {
        ltAnim.curLeft = ltAnim.targetLeft;
        ltAnim.curWidth = ltAnim.targetWidth;
        ltAnim.velLeft = ltAnim.velWidth = 0;
        paintLtVhfFrame({ forceAll: false, updateBeam: true, updateBoat: false, updateShip: false });
      }
      if (nowBoatDone && didBoatMove) {
        ltAnim.boatX = ltAnim.boatTargetX;
        ltAnim.boatVelX = 0;
        paintLtVhfFrame({ forceAll: false, updateBeam: false, updateBoat: true, updateShip: false });
      }

      if (!nowSpringDone || shipShouldRun) {
        ltAnim.rafId = requestAnimationFrame(tickLtVhfAnimation);
      } else {
        ltAnim.rafId = 0;
        ltAnim.lastTs = 0;
      }
    }

    function ensureLtVhfLoop() {
      syncLtScenePauseClasses();
      if (!isLtVhfSceneVisible()) return;
      if (!ltAnim.rafId) {
        ltAnim.lastTs = 0;
        ltAnim.lastShipPaintTs = 0;
        ltAnim.rafId = requestAnimationFrame(tickLtVhfAnimation);
      }
    }

    function pauseLtVhfLoop() {
      if (ltAnim.rafId) {
        cancelAnimationFrame(ltAnim.rafId);
        ltAnim.rafId = 0;
      }
      if (ltAnim.scrollRafId) {
        cancelAnimationFrame(ltAnim.scrollRafId);
        ltAnim.scrollRafId = 0;
      }
      ltAnim.lastTs = 0;
      ltAnim.lastShipPaintTs = 0;
      syncLtScenePauseClasses();
    }

    function pauseLtVhfScene(alsoStopScan) {
      if (alsoStopScan) stopLtScan(true);
      pauseLtVhfLoop();
    }
    window.pauseLtVhfScene = pauseLtVhfScene;

    function resumeLtVhfScene(instant) {
      initLtVhfInteractions();
      syncLtScenePauseClasses();
      if (!isLtVhfSceneVisible()) return;
      ltAnim.lastSceneW = 0;
      ltAnim.lastSceneH = 0;
      ltAnim.lastTheme = "";
      ltAnim.beamDirty = true;
      ltAnim.boatDirty = true;
      var th = document.querySelector('#ltTableContainer th.day-head[data-day="' + ltCache.selectedDay + '"]');
      if (th) {
        syncLtVhfTargets(Boolean(instant), false);
      } else {
        paintLtVhfFrame({ forceAll: true });
        ensureLtVhfLoop();
      }
    }
    window.resumeLtVhfScene = resumeLtVhfScene;

    function syncLtVhfTheme() {
      ltAnim.lastTheme = "";
      ltAnim.beamDirty = true;
      ltAnim.boatDirty = true;
      updateLtBeamPalette();
      updateLtFootBarColor(isLtSelectedToday(getSelectedLtMonth()));
      if (!isLtVhfSceneVisible()) return;
      paintLtVhfFrame({ forceAll: true });
      ensureLtVhfLoop();
    }
    window.syncLtVhfTheme = syncLtVhfTheme;

    function syncLtVhfLayout() {
      if (!isLtVhfSceneVisible()) return;
      ltAnim.lastSceneW = 0;
      ltAnim.lastSceneH = 0;
      ltAnim.lastTheme = "";
      ltAnim.beamDirty = true;
      ltAnim.boatDirty = true;
      var th = document.querySelector('#ltTableContainer th.day-head[data-day="' + ltCache.selectedDay + '"]');
      if (th) {
        syncLtVhfTargets(true, false);
      } else {
        paintLtVhfFrame({ forceAll: true });
        ensureLtVhfLoop();
      }
    }
    window.syncLtVhfLayout = syncLtVhfLayout;

    function syncLtVhfTargets(instant, ensureVisible) {
      var dom = getLtVhfDom();
      var th = document.querySelector('#ltTableContainer th.day-head[data-day="' + ltCache.selectedDay + '"]');
      var hdr = dom ? dom.hdr : document.getElementById("ltVhfHeader");
      var scrollEl = dom ? dom.scrollEl : document.getElementById("ltTableScroll");
      var relEl = dom ? dom.relEl : document.getElementById("ltTableRel");
      var colBeam = dom ? dom.colBeam : document.getElementById("ltColBeam");

      if (!th || !hdr || !relEl || hdr.clientWidth === 0) {
        if (colBeam && !th) colBeam.classList.add("is-hidden");
        return;
      }
      if (colBeam) colBeam.classList.remove("is-hidden");

      var relRect = relEl.getBoundingClientRect();
      var thRect = th.getBoundingClientRect();
      ltAnim.targetLeft = thRect.left - relRect.left;
      ltAnim.targetWidth = thRect.width;

      // Tự cuộn ngang gọn trên mobile nếu cột ngày đang chọn nằm khuất ngoài khung nhìn
      if (ensureVisible && scrollEl && scrollEl.scrollWidth > scrollEl.clientWidth + 2) {
        var firstTh = document.querySelector("#ltTableContainer thead th:first-child");
        var stickyW = firstTh ? firstTh.offsetWidth : 140;
        var visLeft = scrollEl.scrollLeft + stickyW + 6;
        var visRight = scrollEl.scrollLeft + scrollEl.clientWidth - 6;
        if (ltAnim.targetLeft < visLeft) {
          scrollEl.scrollLeft = Math.max(0, ltAnim.targetLeft - stickyW - 12);
        } else if (ltAnim.targetLeft + ltAnim.targetWidth > visRight) {
          scrollEl.scrollLeft = ltAnim.targetLeft + ltAnim.targetWidth - scrollEl.clientWidth + 12;
        }
      }

      if (dom) {
        measureLtSceneGeometry(dom);
      }

      var W = ltAnim.lastSceneW || hdr.clientWidth;
      var safeMin = Math.min(W * 0.36, 240);
      var safeMax = Math.max(safeMin + 40, W - 95);
      var offsetLeft = ltAnim.baseRelOffset - (scrollEl ? scrollEl.scrollLeft : 0);
      var colCenter = ltAnim.targetLeft + ltAnim.targetWidth * 0.5 + offsetLeft;
      var nextBoatX = Math.max(safeMin, Math.min(safeMax, colCenter - 66));

      if (ltAnim.init && Math.abs(nextBoatX - ltAnim.boatX) > 10) {
        ltAnim.boatFacing = nextBoatX >= ltAnim.boatX ? 1 : -1;
      } else if (!ltAnim.init) {
        ltAnim.boatFacing = 1;
      }
      ltAnim.boatTargetX = nextBoatX;
      ltAnim.beamDirty = true;
      ltAnim.boatDirty = true;

      updateLtBeamPalette();
      updateLtFootBarColor(isLtSelectedToday(getSelectedLtMonth()));

      var snap = Boolean(instant) || !ltAnim.init || isLtReducedMotion();
      if (snap) {
        ltAnim.init = true;
        ltAnim.curLeft = ltAnim.targetLeft;
        ltAnim.curWidth = ltAnim.targetWidth;
        ltAnim.boatX = ltAnim.boatTargetX;
        ltAnim.velLeft = ltAnim.velWidth = ltAnim.boatVelX = 0;
        paintLtVhfFrame({ forceAll: true });
      }
      ensureLtVhfLoop();
    }

    function onLtUserPickDay(day) {
      stopLtScan(false);
      selectLtDay(day, false);
    }

    function stepLtDay(delta) {
      stopLtScan(false);
      var m = getSelectedLtMonth();
      if (!m || !m.numDays) return;
      var next = ltCache.selectedDay + delta;
      if (next > m.numDays) next = 1;
      if (next < 1) next = m.numDays;
      selectLtDay(next, false);
    }

    function jumpLtCh16() {
      stopLtScan(false);
      var m = getSelectedLtMonth();
      if (!m || !m.numDays) return;
      var todayInMonth = getLtTodayInMonth(m);
      selectLtDay(todayInMonth > 0 ? todayInMonth : 1, false);
    }

    function toggleLtScan() {
      var m = getSelectedLtMonth();
      if (!m || !m.numDays) return;
      if (ltScanTimer) {
        stopLtScan(true);
        return;
      }
      clearLtAutoReset();
      ltScanTimer = setInterval(function () {
        if (!isLtVhfSceneVisible()) return;
        var curM = getSelectedLtMonth();
        if (!curM || !curM.numDays) {
          stopLtScan(true);
          return;
        }
        var nextDay = ltCache.selectedDay >= curM.numDays ? 1 : (ltCache.selectedDay + 1);
        selectLtDay(nextDay, true);
      }, 1250);
      renderLtVhfHeaderUI(m);
      var tbl = document.querySelector("#ltTableContainer table");
      if (tbl) tbl.classList.add("lt-is-scanning");
      ensureLtVhfLoop();
    }

    function clearLtTableHover() {
      if (!ltHoverDay && !ltHoverEls.length) return;
      for (var i = 0; i < ltHoverEls.length; i++) {
        ltHoverEls[i].classList.remove("lt-hover-col");
      }
      ltHoverEls = [];
      ltHoverDay = "";
    }

    function initLtVhfInteractions() {
      if (ltVhfEventsBound) return;
      ltVhfEventsBound = true;

      var scrollEl = document.getElementById("ltTableScroll");
      if (scrollEl) {
        scrollEl.addEventListener("scroll", function () {
          ltAnim.beamDirty = true;
          if (!ltAnim.rafId && !ltAnim.scrollRafId) {
            ltAnim.scrollRafId = requestAnimationFrame(function () {
              ltAnim.scrollRafId = 0;
              if (isLtVhfSceneVisible()) {
                paintLtVhfFrame({ forceAll: false, updateBeam: true, updateBoat: false, updateShip: false });
              }
            });
          }
        }, { passive: true });
      }

      var tableHost = document.getElementById("ltTableContainer");
      if (tableHost) {
        tableHost.addEventListener("mouseover", function (e) {
          var cell = e.target && e.target.closest ? e.target.closest("[data-day]") : null;
          var nextDay = cell ? (cell.getAttribute("data-day") || "") : "";
          if (nextDay === ltHoverDay) return;
          clearLtTableHover();
          if (!nextDay) return;
          ltHoverDay = nextDay;
          var matches = tableHost.querySelectorAll('[data-day="' + nextDay + '"]');
          ltHoverEls = [];
          for (var i = 0; i < matches.length; i++) {
            matches[i].classList.add("lt-hover-col");
            ltHoverEls.push(matches[i]);
          }
        });
        tableHost.addEventListener("mouseleave", clearLtTableHover);
      }

      var hdr = document.getElementById("ltVhfHeader");
      if (hdr && typeof IntersectionObserver !== "undefined") {
        ltVhfHeaderObserver = new IntersectionObserver(function (entries) {
          var visible = entries.some(function (entry) { return entry.isIntersecting; });
          if (ltAnim.headerInView === visible) return;
          ltAnim.headerInView = visible;
          syncLtScenePauseClasses();
          if (visible && isLtVhfSceneVisible()) {
            ltAnim.beamDirty = true;
            ltAnim.boatDirty = true;
            paintLtVhfFrame({ forceAll: true });
            ensureLtVhfLoop();
          }
        }, { threshold: 0 });
        ltVhfHeaderObserver.observe(hdr);
      }

      if (hdr && typeof ResizeObserver !== "undefined") {
        ltVhfResizeObserver = new ResizeObserver(function () {
          if (!isLtVhfSceneVisible()) return;
          ltAnim.lastSceneW = 0;
          ltAnim.lastSceneH = 0;
          syncLtVhfTargets(true, false);
        });
        ltVhfResizeObserver.observe(hdr);
      } else {
        window.addEventListener("resize", function () {
          if (!isLtVhfSceneVisible()) return;
          ltAnim.lastSceneW = 0;
          ltAnim.lastSceneH = 0;
          syncLtVhfTargets(true, false);
        }, { passive: true });
      }

      document.addEventListener("visibilitychange", function () {
        if (document.hidden) {
          pauseLtVhfLoop();
        } else {
          resumeLtVhfScene(false);
        }
      });

      if (ltReducedMotionMQ && typeof ltReducedMotionMQ.addEventListener === "function") {
        ltReducedMotionMQ.addEventListener("change", function () {
          if (isLtVhfSceneVisible()) syncLtVhfTargets(true, false);
        });
      }

      document.addEventListener("keydown", function (e) {
        if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
        if (e.altKey || e.ctrlKey || e.metaKey) return;
        if (document.documentElement.getAttribute("data-auth") !== "ok") return;
        if (!isLtViewActive()) return;
        var confirmModal = document.getElementById("confirmModal");
        if (confirmModal && confirmModal.classList.contains("show")) return;
        var t = e.target;
        var tag = t && t.tagName ? t.tagName.toUpperCase() : "";
        if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || (t && t.isContentEditable)) return;
        e.preventDefault();
        stepLtDay(e.key === "ArrowLeft" ? -1 : 1);
      });
    }

    function switchLichTrucSubtab(mode) {
      if (typeof closeAllPilotHelpPopovers === "function") closeAllPilotHelpPopovers();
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
      if (isEdit) {
        pauseLtVhfScene(true);
      } else {
        if (ltCache.months.length === 0 && !ltCache.isLoading) {
          loadLichTrucFromApi(false);
        } else {
          requestAnimationFrame(function () { resumeLtVhfScene(true); });
        }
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
      if (typeof closeAllPilotHelpPopovers === "function") closeAllPilotHelpPopovers();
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
      stopLtScan(false);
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
      var ltWrap = document.getElementById("ltTableScroll") || document.querySelector("#ltViewLichTruc .table-wrap");
      if (ltWrap) ltWrap.scrollLeft = 0;
      renderLichTrucAll();
    }

    function selectLtMonthAndDay(idx, day) {
      if (idx < 0 || idx >= ltCache.months.length) return;
      stopLtScan(false);
      ltCache.selectedMonthIdx = idx;
      var m = ltCache.months[idx];
      ltCache.selectedDay = Math.max(1, Math.min(m.numDays, day));
      closeLtMonthMenu();
      syncLtMonthPillUI();
      renderLichTrucAll();
      syncLtVhfTargets(false, true);
      if (isLtOnRealToday(m, ltCache.selectedDay)) clearLtAutoReset();
      else scheduleLtAutoReset();
    }

    function selectLtCrew(name) {
      ltCache.focusCrew = (ltCache.focusCrew === name && name !== "") ? "" : name;
      var m = getSelectedLtMonth();
      if (m) renderLtTable(m, { instant: true });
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
      if (ltCache.compactCols) {
        var ltWrap = document.getElementById("ltTableScroll") || document.querySelector("#ltViewLichTruc .table-wrap");
        if (ltWrap) ltWrap.scrollLeft = 0;
      }
      var m = getSelectedLtMonth();
      if (m) renderLtTable(m, { instant: false, ensureVisible: false });
    }

    function updateLtSelectedDayInTable(m, opts) {
      var container = document.getElementById("ltTableContainer");
      var tbl = container ? container.querySelector("table") : null;
      if (!tbl || tbl.getAttribute("data-month-key") !== m.key) {
        renderLtTable(m, opts);
        return;
      }
      var prevHead = tbl.querySelector("th.lt-col-sel-head");
      if (prevHead) prevHead.classList.remove("lt-col-sel-head");
      var nextHead = tbl.querySelector('th.day-head[data-day="' + ltCache.selectedDay + '"]');
      if (nextHead) nextHead.classList.add("lt-col-sel-head");

      tbl.querySelectorAll("td.lt-selected-col").forEach(function (td) {
        td.classList.remove("lt-selected-col");
      });
      tbl.querySelectorAll('td.lt-shift-cell[data-day="' + ltCache.selectedDay + '"]').forEach(function (td) {
        td.classList.add("lt-selected-col");
      });

      renderLtVhfHeaderUI(m);
      syncLtVhfTargets(Boolean(opts && opts.instant), Boolean(opts && opts.ensureVisible));
    }

    function selectLtDay(day, fromScan) {
      if (!fromScan) stopLtScan(false);
      var m = getSelectedLtMonth();
      if (!m) return;
      ltCache.selectedDay = Math.max(1, Math.min(m.numDays, day));
      renderLtTodayCards(m);
      updateLtSelectedDayInTable(m, { instant: false, ensureVisible: true });
      if (!fromScan) {
        if (isLtOnRealToday(m, ltCache.selectedDay)) clearLtAutoReset();
        else scheduleLtAutoReset();
      }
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

    function renderLtTable(m, opts) {
      initLtVhfInteractions();
      var container = document.getElementById("ltTableContainer");
      if (!container) return;
      container.style.padding = "0";
      ltHoverDay = "";
      ltHoverEls = [];

      var now = new Date();
      var isCurrentRealMonth = m.month === (now.getMonth() + 1) && m.year === now.getFullYear();
      var realToday = now.getDate();
      var focused = ltCache.focusCrew || "";

      var nonWorkCodes = ["NG", "P", "CĐ", "B", "H", "A ", "-"];
      var allTT = ["Huỳnh Kim Nhu", "Võ Trung Hải", "Nguyễn Văn Ninh", "Phan Duy Lâm"];
      var allMT = ["Hoàng Mạnh Cường", "Trương Quốc Đại Lộc", "Trần Văn Nghĩa", "Bùi Chí Trung"];

      var tblClsList = [];
      if (ltCache.compactCols) tblClsList.push("lt-compact");
      if (ltScanTimer) tblClsList.push("lt-is-scanning");

      var html = '<table class="' + tblClsList.join(" ") + '" data-month-key="' + escapeHtml(m.key) + '"><thead><tr><th>Tên TV/Ngày Trực</th>';
      for (var d = 1; d <= m.numDays; d++) {
        var hCls = ["day-head", "lt-day-clickable"];
        if (isWeekendDay(m.year, m.month, d)) hCls.push("weekend");
        if (isCurrentRealMonth && d === realToday) hCls.push("lt-col-today-head");
        if (d === ltCache.selectedDay) hCls.push("lt-col-sel-head");
        html += '<th class="' + hCls.join(" ") + '" data-day="' + d + '" onclick="onLtUserPickDay(' + d + ')" title="Bấm để xem phân công ngày ' + d + '/' + m.month + '">' + d + '</th>';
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
          var cellClsArr = [getCellClass(val), "lt-shift-cell"];
          if (isCurrentRealMonth && d === realToday) cellClsArr.push("lt-today-col");
          if (d === ltCache.selectedDay) cellClsArr.push("lt-selected-col");
          var tip = val === "A " ? 'Nghỉ dư ("A ")' : (val === "C" ? "Trực phụ CR" : val);
          html += '<td class="' + cellClsArr.join(" ") + '" data-day="' + d + '" onclick="onLtUserPickDay(' + d + ')" title="' + escapeHtml(r.name + " • Ngày " + d + ": " + tip) + '">' + escapeHtml(label) + '</td>';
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
          var dayNum = idx + 1;
          var clsArr = [];
          if (def.badCheck && def.badCheck(val)) clsArr.push("alert-bad");
          else if (def.vpRed) clsArr.push("cell-VP");
          html += '<td' + (clsArr.length ? ' class="' + clsArr.join(" ") + '"' : '') + ' data-day="' + dayNum + '">' + val + '</td>';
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

      renderLtVhfHeaderUI(m);
      syncLtVhfTargets(Boolean(opts && opts.instant), Boolean(opts && opts.ensureVisible));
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
        title.textContent = "LỊCH TRỰC CANO VP - NT - CR — THÁNG " + pad2Lt(m.month) + "/" + m.year + (isLive ? "" : " (LƯU TRỮ)");
      }
      renderLtTodayCards(m);
      renderLtTable(m, { instant: !ltAnim.init, ensureVisible: false });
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

    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", function () {
        initLtVhfInteractions();
        syncLtScenePauseClasses();
        if (isLtVhfSceneVisible()) {
          paintLtVhfFrame({ forceAll: true });
          ensureLtVhfLoop();
        }
      }, { once: true });
    } else {
      initLtVhfInteractions();
      syncLtScenePauseClasses();
      if (isLtVhfSceneVisible()) {
        paintLtVhfFrame({ forceAll: true });
        ensureLtVhfLoop();
      }
    }
