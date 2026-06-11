(function () {
  const STORAGE_KEY = "dek69-comsci-msu-state-v1";
  const SESSION_KEY = "dek69-comsci-msu-user-v1";
  const channel = "BroadcastChannel" in window ? new BroadcastChannel("dek69-comsci-sync") : null;
  const DEMO_SENIORS = [
    { name: "P'Cipher", code: "CS69-01", contact: "Line: @cipher", hint: "ชอบเล่นเกมวางแผน เก่งคณิตศาสตร์" },
    { name: "P'Pixel", code: "CS69-02", contact: "Line: @pixel", hint: "วาดรูปเก่ง สายดีไซน์ UI" },
    { name: "P'Kernel", code: "CS69-03", contact: "Line: @kernel", hint: "สาย Linux ตัวจริง ใช้ Arch btw" },
    { name: "P'Nova", code: "CS69-04", contact: "Line: @nova", hint: "ชอบดาราศาสตร์ ตื่นเช้ามาก" },
    { name: "P'Byte", code: "CS69-05", contact: "Line: @byte", hint: "กินเก่งที่สุดในรุ่น สาย backend" },
    { name: "P'Matrix", code: "CS69-06", contact: "Line: @matrix", hint: "ดูหนัง sci-fi เกือบทุกเรื่อง" }
  ];

  function now() {
    return Date.now();
  }

  function uid(prefix) {
    return prefix + "-" + Math.random().toString(36).slice(2, 10);
  }

  function createError(code, message) {
    const error = new Error(message);
    error.code = code;
    return error;
  }

  function createInitialState() {
    const timestamp = now();
    return {
      version: 1,
      round: 1,
      seniors: [],
      assignments: [],
      createdAt: timestamp,
      updatedAt: timestamp
    };
  }

  function normalizeState(state) {
    const base = createInitialState();
    if (!state || typeof state !== "object") {
      return base;
    }

    return {
      version: 1,
      round: Number.isInteger(state.round) && state.round > 0 ? state.round : 1,
      seniors: Array.isArray(state.seniors) ? state.seniors : [],
      assignments: Array.isArray(state.assignments) ? state.assignments : [],
      createdAt: typeof state.createdAt === "number" ? state.createdAt : base.createdAt,
      updatedAt: typeof state.updatedAt === "number" ? state.updatedAt : base.updatedAt
    };
  }

  function loadState() {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        const initial = createInitialState();
        persistState(initial);
        return initial;
      }

      const parsed = JSON.parse(raw);
      const normalized = normalizeState(parsed);

      if (JSON.stringify(parsed) !== JSON.stringify(normalized)) {
        persistState(normalized);
      }

      return normalized;
    } catch (error) {
      const fallback = createInitialState();
      persistState(fallback);
      return fallback;
    }
  }

  function persistState(state) {
    state.updatedAt = now();
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    window.dispatchEvent(new CustomEvent("dek69:state-updated"));
    if (channel) {
      channel.postMessage({ type: "state-updated" });
    }
    return state;
  }

  function getAssignmentsForRound(state, roundNumber) {
    const targetRound = roundNumber || state.round;
    return state.assignments.filter((assignment) => assignment.round === targetRound);
  }

  function getActiveSeniors(state) {
    return state.seniors.filter((senior) => senior.active !== false);
  }

  function getAvailableSeniors(state) {
    const assignedIds = new Set(getAssignmentsForRound(state).map((item) => item.seniorId));
    return getActiveSeniors(state).filter((senior) => !assignedIds.has(senior.id));
  }

  function getStats(state) {
    const activeSeniors = getActiveSeniors(state);
    const roundAssignments = getAssignmentsForRound(state);
    const availableSeniors = getAvailableSeniors(state);

    return {
      round: state.round,
      totalSeniors: activeSeniors.length,
      assignedCount: roundAssignments.length,
      availableCount: availableSeniors.length,
      exhausted: activeSeniors.length > 0 && availableSeniors.length === 0,
      emptyRoster: activeSeniors.length === 0
    };
  }

  function setCurrentUser(user) {
    if (!user || !user.email) {
      window.sessionStorage.removeItem(SESSION_KEY);
      return;
    }

    const payload = {
      email: String(user.email).trim().toLowerCase(),
      name: user.name ? String(user.name).trim() : "",
      remember: Boolean(user.remember)
    };

    window.sessionStorage.setItem(SESSION_KEY, JSON.stringify(payload));
    if (payload.remember) {
      window.localStorage.setItem(SESSION_KEY, JSON.stringify(payload));
    } else {
      window.localStorage.removeItem(SESSION_KEY);
    }
  }

  function getCurrentUser() {
    const sessionUser = readJson(window.sessionStorage.getItem(SESSION_KEY));
    if (sessionUser) {
      return sessionUser;
    }

    return readJson(window.localStorage.getItem(SESSION_KEY));
  }

  function readJson(raw) {
    if (!raw) {
      return null;
    }

    try {
      return JSON.parse(raw);
    } catch (error) {
      return null;
    }
  }

  function validateMsuEmail(email) {
    return /^[a-z0-9._%+-]+@msu\.ac\.th$/i.test(String(email).trim());
  }

  function drawSenior(payload) {
    const freshmanName = String(payload.freshmanName || "").trim();
    const freshmanEmail = String(payload.freshmanEmail || "").trim().toLowerCase();

    if (!freshmanName) {
      throw createError("freshman_name_required", "กรุณากรอกชื่อเล่นหรือชื่อที่ใช้สุ่ม");
    }

    if (!validateMsuEmail(freshmanEmail)) {
      throw createError("invalid_email", "กรุณาใช้อีเมลมหาวิทยาลัย @msu.ac.th");
    }

    const state = loadState();
    const existingAssignment = getAssignmentsForRound(state).find(
      (item) => item.freshmanEmail === freshmanEmail
    );

    if (existingAssignment) {
      return {
        state,
        assignment: existingAssignment,
        alreadyAssigned: true
      };
    }

    const availableSeniors = getAvailableSeniors(state);
    if (!availableSeniors.length) {
      throw createError("seniors_exhausted", "พี่รหัสในรอบนี้ถูกสุ่มครบแล้ว กรุณารอรีสต็อกจากหน้ารุ่นพี่");
    }

    const selectedSenior = availableSeniors[Math.floor(Math.random() * availableSeniors.length)];
    const assignment = {
      id: uid("assign"),
      round: state.round,
      freshmanName,
      freshmanEmail,
      seniorId: selectedSenior.id,
      seniorName: selectedSenior.name,
      seniorCode: selectedSenior.code,
      seniorContact: selectedSenior.contact,
      seniorHint: selectedSenior.hint || "",
      assignedAt: now()
    };

    state.assignments.push(assignment);
    persistState(state);

    return {
      state,
      assignment,
      alreadyAssigned: false
    };
  }

  function addSenior(payload) {
    const name = String(payload.name || "").trim();
    const code = String(payload.code || "").trim();
    const contact = String(payload.contact || "").trim();
    const hint = String(payload.hint || "").trim();

    if (!name) {
      throw createError("senior_name_required", "กรุณากรอกชื่อรุ่นพี่");
    }

    if (!hint) {
      throw createError("senior_hint_required", "กรุณากรอกคำใบ้สำหรับรุ่นพี่คนนี้");
    }

    const state = loadState();
    const duplicate = getActiveSeniors(state).some((senior) => {
      return senior.name.toLowerCase() === name.toLowerCase() &&
        String(senior.code || "").toLowerCase() === code.toLowerCase();
    });

    if (duplicate) {
      throw createError("duplicate_senior", "มีรุ่นพี่ชื่อและรหัสนี้อยู่แล้ว");
    }

    state.seniors.push({
      id: uid("senior"),
      name,
      code,
      contact,
      hint,
      active: true,
      createdAt: now()
    });

    persistState(state);
    return state;
  }

  function importSeniors(text) {
    const lines = String(text || "")
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean);

    if (!lines.length) {
      throw createError("empty_import", "กรุณากรอกรายชื่ออย่างน้อย 1 บรรทัด");
    }

    let added = 0;
    lines.forEach((line) => {
      const parts = line.split("|").map((item) => item.trim());
      try {
        addSenior({
          name: parts[0],
          code: parts[1] || "",
          contact: parts[2] || "",
          hint: parts[3] || ""
        });
        added += 1;
      } catch (error) {
        if (error.code !== "duplicate_senior") {
          throw error;
        }
      }
    });

    if (!added) {
      throw createError("no_new_seniors", "ไม่มีรายชื่อใหม่ถูกเพิ่ม อาจซ้ำกับข้อมูลเดิมทั้งหมด");
    }

    return loadState();
  }

  function addDemoSeniors() {
    const state = loadState();
    let added = 0;

    DEMO_SENIORS.forEach((entry) => {
      const duplicate = getActiveSeniors(state).some((senior) => {
        return senior.name.toLowerCase() === entry.name.toLowerCase() &&
          String(senior.code || "").toLowerCase() === entry.code.toLowerCase();
      });

      if (!duplicate) {
        state.seniors.push({
          id: uid("senior"),
          name: entry.name,
          code: entry.code,
          contact: entry.contact,
          hint: entry.hint || "",
          active: true,
          createdAt: now()
        });
        added += 1;
      }
    });

    if (!added) {
      throw createError("demo_exists", "ชุดตัวอย่างถูกเพิ่มไว้แล้ว");
    }

    persistState(state);
    return state;
  }

  function removeSenior(id) {
    const state = loadState();
    const assignedCurrentRound = getAssignmentsForRound(state).some((item) => item.seniorId === id);

    if (assignedCurrentRound) {
      throw createError("senior_locked", "รุ่นพี่คนนี้ถูกสุ่มไปแล้วในรอบปัจจุบัน จึงยังลบไม่ได้");
    }

    state.seniors = state.seniors.filter((senior) => senior.id !== id);
    persistState(state);
    return state;
  }

  function clearSeniors() {
    const state = loadState();
    state.seniors = [];
    state.assignments = [];
    state.round = 1;
    persistState(state);
    return state;
  }

  function clearAssignments() {
    const state = loadState();
    state.assignments = [];
    state.round = 1;
    persistState(state);
    return state;
  }

  function restockSeniors() {
    const state = loadState();
    const stats = getStats(state);

    if (stats.emptyRoster) {
      throw createError("empty_roster", "ยังไม่มีรายชื่อรุ่นพี่ให้รีสต็อก");
    }

    if (!stats.exhausted) {
      throw createError("restock_blocked", "จะรีสต็อกได้ก็ต่อเมื่อรุ่นพี่ในรอบนี้ถูกสุ่มครบทั้งหมดแล้ว");
    }

    state.round += 1;
    persistState(state);
    return state;
  }

  function subscribe(listener) {
    const rerender = function () {
      listener(loadState());
    };

    window.addEventListener("storage", rerender);
    window.addEventListener("dek69:state-updated", rerender);

    if (channel) {
      channel.addEventListener("message", rerender);
    }

    rerender();

    return function unsubscribe() {
      window.removeEventListener("storage", rerender);
      window.removeEventListener("dek69:state-updated", rerender);
      if (channel) {
        channel.removeEventListener("message", rerender);
      }
    };
  }

  function formatDateTime(value) {
    if (!value) {
      return "-";
    }

    return new Date(value).toLocaleString("th-TH", {
      dateStyle: "short",
      timeStyle: "short"
    });
  }

  window.Dek69App = {
    loadState,
    getStats,
    getCurrentUser,
    setCurrentUser,
    validateMsuEmail,
    drawSenior,
    addSenior,
    importSeniors,
    addDemoSeniors,
    removeSenior,
    restockSeniors,
    clearSeniors,
    clearAssignments,
    subscribe,
    getAssignmentsForRound,
    getAvailableSeniors,
    getActiveSeniors,
    formatDateTime
  };
})();
