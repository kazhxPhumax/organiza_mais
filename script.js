/**
 * Organiza+ | Plataforma Inteligente de Organização Pessoal
 * JavaScript Puro (ES6+) com isolamento completo por usuário em LocalStorage.
 * Nota de segurança: Autenticação local com hash SHA-256 + salt (protótipo sem backend).
 */

(function () {
  "use strict";

  /* ==================== CHAVES DE ARMAZENAMENTO & METADADOS ==================== */
  const STORAGE_KEYS = {
    USERS: "organizaPlus_users_v3",
    SESSION: "organizaPlus_session_v3",
    USER_DATA_PREFIX: "organizaPlus_userData_v3_",
    LEGACY_MIGRATED: "organizaPlus_legacyMigrated_v3",
    // Chaves antigas (v1/v2) mantidas apenas para migração segura para a conta demo
    LEGACY_USERS_V2: "organizaPlus_users_v2",
    LEGACY_SESSION_V2: "organizaPlus_session_v2",
    LEGACY_TASKS_V1: "organizaPlus_tasks_v1",
    LEGACY_ROUTINE_V1: "organizaPlus_routine_v1",
    LEGACY_PET_V2: "organizaPlus_pet_v2",
    LEGACY_PET_V1: "organizaPlus_pet_v1",
    LEGACY_CATEGORIES_V2: "organizaPlus_categories_v2",
    LEGACY_THEME_V2: "organizaPlus_theme_v2",
    LEGACY_MASCOT_V2: "organizaPlus_mascotHidden_v2"
  };

  const DEMO_USER_ID = "usr_nelson_demo";

  const CATEGORY_COLOR_HEX = {
    blue: "#2563eb",
    indigo: "#4f46e5",
    violet: "#7c3aed",
    teal: "#0d9488",
    emerald: "#10b981",
    red: "#dc2626",
    amber: "#d97706",
    pink: "#db2777",
    slate: "#64748b",
    // Mapeamento retrocompatível
    trabalho: "#0ea5e9",
    estudos: "#4f46e5",
    pessoal: "#0d9488",
    saude: "#ef4444",
    financas: "#f59e0b",
    outro: "#64748b",
    faculdade: "#2563eb"
  };

  const DEFAULT_CATEGORIES = {
    estudos: { id: "estudos", label: "Estudos", colorKey: "indigo", color: "#4f46e5" },
    trabalhos: { id: "trabalhos", label: "Trabalhos", colorKey: "blue", color: "#2563eb" },
    provas: { id: "provas", label: "Provas", colorKey: "red", color: "#dc2626" },
    projetos: { id: "projetos", label: "Projetos", colorKey: "violet", color: "#7c3aed" },
    pessoal: { id: "pessoal", label: "Pessoal", colorKey: "teal", color: "#0d9488" },
    outros: { id: "outros", label: "Outros", colorKey: "slate", color: "#64748b" }
  };

  const PRIORITY_META = {
    alta: { label: "Alta", weight: 3 },
    media: { label: "Média", weight: 2 },
    baixa: { label: "Baixa", weight: 1 }
  };

  const TYPE_ICONS = {
    Prova: "📝",
    Trabalho: "📁",
    Projeto: "🎯",
    Estudo: "📖",
    Compromisso: "📅",
    Reunião: "🤝",
    Evento: "🎉",
    Comunicado: "📢",
    Prioridade: "⭐",
    Tarefa: "✓"
  };

  const WEEKDAYS_SHORT = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

  /* ==================== CONFIGURAÇÃO DO PET & EVOLUÇÃO ==================== */
  const PET_LEVEL_THRESHOLDS = [0, 30, 70, 130, 200, 290, 400];

  const PET_STAGES = [
    { index: 0, name: "Ovo", minLevel: 1, desc: "Nível 1–2 • Chocando com sua dedicação" },
    { index: 1, name: "Filhote", minLevel: 3, desc: "Nível 3–4 • Acabou de nascer!" },
    { index: 2, name: "Jovem", minLevel: 5, desc: "Nível 5–6 • Companheiro focado" },
    { index: 3, name: "Adulto", minLevel: 7, desc: "Nível 7+ • Guardião da rotina" }
  ];

  const PET_ACCESSORIES = {
    none: { id: "none", name: "Sem acessório", icon: "✨", minLevel: 1, desc: "Visual natural" },
    bone: { id: "bone", name: "Boné Urbano", icon: "🧢", minLevel: 2, desc: "Estilo descolado para focar" },
    oculos: { id: "oculos", name: "Óculos de Foco", icon: "👓", minLevel: 3, desc: "Concentração máxima" },
    laco: { id: "laco", name: "Laço Elegante", icon: "🎀", minLevel: 4, desc: "Um toque de charme" },
    fone: { id: "fone", name: "Headphone", icon: "🎧", minLevel: 5, desc: "Modo foco sem distrações" },
    coroa: { id: "coroa", name: "Coroa Dourada", icon: "👑", minLevel: 7, desc: "Mestre da organização" }
  };

  const PET_SPECIES = {
    rex: {
      id: "rex",
      name: "Rex Azul",
      defaultNickname: "Rexinho",
      title: "T-Rex Organizador",
      description: "Determinado e ágil. Adora riscar tarefas e celebrar cada meta atingida.",
      unlockText: "Disponível desde o início",
      colors: {
        light: "#60a5fa",
        base: "#3b82f6",
        dark: "#1d4ed8",
        belly: "#eff6ff",
        accent: "#f59e0b",
        spot: "#93c5fd"
      }
    },
    tricera: {
      id: "tricera",
      name: "Tricera Esmeralda",
      defaultNickname: "Tricera",
      title: "Tricerátops Guardião",
      description: "Forte e constante. Especialista em manter o ritmo em projetos longos.",
      unlockText: "Desbloqueia ao atingir a fase Adulto (Nv. 7)",
      colors: {
        light: "#34d399",
        base: "#10b981",
        dark: "#047857",
        belly: "#ecfdf5",
        accent: "#fef3c7",
        spot: "#6ee7b7"
      }
    },
    estego: {
      id: "estego",
      name: "Estego Índigo",
      defaultNickname: "Estego",
      title: "Estegossauro Sábio",
      description: "Metódico e equilibrado. Valoriza pausas saudáveis e rotina sustentável.",
      unlockText: "Fase Adulto (Nv. 7) + 10 tarefas concluídas",
      colors: {
        light: "#818cf8",
        base: "#6366f1",
        dark: "#4338ca",
        belly: "#eef2ff",
        accent: "#fbbf24",
        spot: "#c7d2fe"
      }
    },
    ptero: {
      id: "ptero",
      name: "Ptero Dourado",
      defaultNickname: "Ptero",
      title: "Pterodáctilo Veloz",
      description: "Ágil nas entregas. Aparece para quem mantém consistência sem atrasos.",
      unlockText: "Fase Adulto (Nv. 7) + zero tarefas atrasadas",
      colors: {
        light: "#38bdf8",
        base: "#0ea5e9",
        dark: "#0369a1",
        belly: "#f0f9ff",
        accent: "#f59e0b",
        spot: "#fde68a"
      }
    }
  };

  /* ==================== ESTADO DA SESSÃO ATUAL (EM MEMÓRIA) ==================== */
  const state = {
    user: null,
    tasks: [],
    routine: [],
    pet: null,
    categories: cloneObject(DEFAULT_CATEGORIES),
    preferences: createDefaultPreferences(),
    gmail: null,
    activeView: "home",
    calendarMode: "month",
    calendarDate: new Date(),
    calendarCategory: "all",
    priorityFormSelected: "alta",
    ignoredSuggestions: new Set(),
    taskFilters: {
      search: "",
      status: "all",
      category: "all",
      priority: "all",
      type: "all",
      sort: "urgency-desc"
    }
  };

  let reminderIntervalId = null;
  let gmailPollIntervalId = null;
  let gmailSyncInFlight = false;
  let activeTaskOriginForModal = null;

  /* ==================== UTILITÁRIOS DE SEGURANÇA (SHA-256 PURO + SALT) ==================== */

  function sha256(ascii) {
    function rightRotate(value, amount) {
      return (value >>> amount) | (value << (32 - amount));
    }

    const mathPow = Math.pow;
    const maxWord = mathPow(2, 32);
    const lengthProperty = "length";
    let i, j;
    let result = "";

    const words = [];
    const asciiBitLength = ascii[lengthProperty] * 8;

    let hash = (sha256.h = sha256.h || []);
    const k = (sha256.k = sha256.k || []);
    let primeCounter = k[lengthProperty];

    const isComposite = {};
    for (let candidate = 2; primeCounter < 64; candidate++) {
      if (!isComposite[candidate]) {
        for (i = 0; i < 313; i += candidate) {
          isComposite[i] = candidate;
        }
        hash[primeCounter] = (mathPow(candidate, 0.5) * maxWord) | 0;
        k[primeCounter++] = (mathPow(candidate, 1 / 3) * maxWord) | 0;
      }
    }

    ascii += "\x80";
    while ((ascii[lengthProperty] % 64) - 56) ascii += "\x00";
    for (i = 0; i < ascii[lengthProperty]; i++) {
      j = ascii.charCodeAt(i);
      if (j >> 8) return "";
      words[i >> 2] |= j << (((3 - i) % 4) * 8);
    }
    words[words[lengthProperty]] = (asciiBitLength / maxWord) | 0;
    words[words[lengthProperty]] = asciiBitLength;

    for (j = 0; j < words[lengthProperty];) {
      const w = words.slice(j, (j += 16));
      const oldHash = hash;
      hash = hash.slice(0, 8);

      for (i = 0; i < 64; i++) {
        const w15 = w[i - 15];
        const w2 = w[i - 2];

        const a = hash[0];
        const e = hash[4];
        const temp1 =
          hash[7] +
          (rightRotate(e, 6) ^ rightRotate(e, 11) ^ rightRotate(e, 25)) +
          ((e & hash[5]) ^ (~e & hash[6])) +
          k[i] +
          (w[i] =
            i < 16
              ? w[i]
              : (w[i - 16] +
                (rightRotate(w15, 7) ^ rightRotate(w15, 18) ^ (w15 >>> 3)) +
                w[i - 7] +
                (rightRotate(w2, 17) ^ rightRotate(w2, 19) ^ (w2 >>> 10))) |
              0);
        const temp2 =
          (rightRotate(a, 2) ^ rightRotate(a, 13) ^ rightRotate(a, 22)) +
          ((a & hash[1]) ^ (a & hash[2]) ^ (hash[1] & hash[2]));

        hash = [(temp1 + temp2) | 0].concat(hash);
        hash[4] = (hash[4] + temp1) | 0;
      }

      for (i = 0; i < 8; i++) {
        hash[i] = (hash[i] + oldHash[i]) | 0;
      }
    }

    for (i = 0; i < 8; i++) {
      for (j = 3; j + 1; j--) {
        const b = (hash[i] >> (j * 8)) & 255;
        result += (b < 16 ? 0 : "") + b.toString(16);
      }
    }
    return result;
  }

  function generateSalt() {
    if (window.crypto && typeof window.crypto.getRandomValues === "function") {
      const bytes = new Uint8Array(12);
      window.crypto.getRandomValues(bytes);
      return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
    }
    return `${Date.now().toString(16)}_${Math.random().toString(16).slice(2, 10)}`;
  }

  function hashPassword(password, salt) {
    const utf8 = unescape(encodeURIComponent(`${salt}:${password}`));
    return sha256(utf8);
  }

  /* ==================== UTILITÁRIOS DE DATA & HELPERS ==================== */

  function cloneObject(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function toISODate(date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  }

  function addDays(date, amount) {
    const copy = new Date(date.getFullYear(), date.getMonth(), date.getDate());
    copy.setDate(copy.getDate() + amount);
    return copy;
  }

  function parseTaskDateTime(task) {
    const [year, month, day] = (task.date || toISODate(new Date())).split("-").map(Number);
    const [hour, minute] = (task.time || "23:59").split(":").map(Number);
    return new Date(year, month - 1, day, hour || 0, minute || 0, 0, 0);
  }

  function formatDateBR(dateStr) {
    if (!dateStr) return "";
    const parts = dateStr.split("-");
    if (parts.length !== 3) return dateStr;
    return `${parts[2]}/${parts[1]}/${parts[0]}`;
  }

  function formatDurationLabel(minutes) {
    const mins = Math.max(0, Math.round(Number(minutes) || 0));
    if (mins < 60) return `${mins} min`;
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    return m === 0 ? `${h}h` : `${h}h ${m}min`;
  }

  function escapeHTML(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function generateId(prefix) {
    return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  }

  function getInitials(name) {
    const parts = String(name || "US").trim().split(/\s+/);
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }

  function isTaskOverdue(task) {
    if (task.completed) return false;
    return parseTaskDateTime(task).getTime() < Date.now();
  }

  function isTaskDueSoon(task, hoursWindow = 72) {
    if (task.completed || isTaskOverdue(task)) return false;
    const diffMs = parseTaskDateTime(task).getTime() - Date.now();
    return diffMs >= 0 && diffMs <= hoursWindow * 60 * 60 * 1000;
  }

  function getDeadlineLabel(task) {
    if (task.completed) return "Concluída";
    const now = new Date();
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const [y, m, d] = task.date.split("-").map(Number);
    const taskDayStart = new Date(y, m - 1, d).getTime();
    const diffDays = Math.round((taskDayStart - todayStart) / (24 * 60 * 60 * 1000));

    if (isTaskOverdue(task)) {
      if (diffDays === 0) return "Atrasada hoje";
      const absDays = Math.abs(diffDays);
      return absDays === 1 ? "Atrasada há 1 dia" : `Atrasada há ${absDays} dias`;
    }
    if (diffDays === 0) return "Vence hoje";
    if (diffDays === 1) return "Amanhã";
    return `Em ${diffDays} dias`;
  }

  /* ==================== ARMAZENAMENTO ISOLADO POR USUÁRIO & MIGRAÇÃO ==================== */

  function createDefaultPreferences() {
    return {
      theme: "light",
      mascotHidden: false,
      notifications: {
        enabled: true,
        leadMinutes: 60,
        types: {
          upcoming: true,
          examsAndWorks: true,
          overdue: true
        },
        sentLog: {}
      }
    };
  }

  function createInitialPetState(startingXP = 0) {
    return {
      activeSpecies: "rex",
      equippedAccessory: "none",
      unlockedSpecies: ["rex"],
      lastZeroOverdueClaimDate: null,
      streakDays: 0,
      lastCompletedDate: null,
      speciesProgress: {
        rex: { xp: startingXP, nickname: "Rexinho" },
        tricera: { xp: 0, nickname: "Tricera" },
        estego: { xp: 0, nickname: "Estego" },
        ptero: { xp: 0, nickname: "Ptero" }
      }
    };
  }

  function createDemoUserRecord() {
    const salt = generateSalt();
    return {
      id: DEMO_USER_ID,
      name: "Nelson Bacon",
      course: "Estudante & Desenvolvedor",
      email: "nelson.bacon@exemplo.com",
      salt,
      passwordHash: hashPassword("12345678", salt),
      isDemo: true
    };
  }

  function createInitialDemoTasks() {
    const today = new Date();
    return [
      {
        id: generateId("task"),
        title: "Entrega do Projeto de Sistemas",
        description: "Finalizar documentação e revisar requisitos antes de enviar.",
        startDate: toISODate(addDays(today, -3)),
        date: toISODate(addDays(today, -1)),
        time: "23:59",
        category: "projetos",
        priority: "alta",
        type: "Projeto",
        duration: 60,
        completed: false,
        completedAt: null,
        xpAwarded: 0
      },
      {
        id: generateId("task"),
        title: "Revisão de Banco de Dados SQL",
        description: "Praticar consultas JOIN e modelagem de tabelas.",
        startDate: toISODate(today),
        date: toISODate(today),
        time: "19:30",
        category: "estudos",
        priority: "alta",
        type: "Estudo",
        duration: 50,
        completed: false,
        completedAt: null,
        xpAwarded: 0
      },
      {
        id: generateId("task"),
        title: "Caminhada e alongamento",
        description: "Pausa saudável para manter energia na semana.",
        startDate: toISODate(today),
        date: toISODate(today),
        time: "17:30",
        category: "pessoal",
        priority: "media",
        type: "Compromisso",
        duration: 40,
        completed: false,
        completedAt: null,
        xpAwarded: 0
      },
      {
        id: generateId("task"),
        title: "Prova de Desenvolvimento Web",
        description: "Revisar HTML semântico, CSS Grid e manipulação do DOM.",
        startDate: toISODate(today),
        date: toISODate(addDays(today, 2)),
        time: "20:00",
        category: "provas",
        priority: "alta",
        type: "Prova",
        duration: 90,
        completed: false,
        completedAt: null,
        xpAwarded: 0
      },
      {
        id: generateId("task"),
        title: "Relatório semanal de atividades",
        description: "Consolidar entregas realizadas e próximos passos.",
        startDate: toISODate(addDays(today, -2)),
        date: toISODate(addDays(today, -2)),
        time: "16:00",
        category: "trabalhos",
        priority: "media",
        type: "Trabalho",
        duration: 45,
        completed: true,
        completedAt: addDays(today, -2).toISOString(),
        xpAwarded: 40
      }
    ];
  }

  function createInitialDemoRoutine() {
    return [
      {
        id: generateId("rot"),
        label: "Leitura e revisão matinal",
        period: "Manhã",
        category: "estudos",
        start: "07:30",
        end: "08:15"
      },
      {
        id: generateId("rot"),
        label: "Bloco de Foco Principal",
        period: "Noite",
        category: "trabalhos",
        start: "19:00",
        end: "20:30"
      },
      {
        id: generateId("rot"),
        label: "Descanso e atividade pessoal",
        period: "Tarde",
        category: "pessoal",
        start: "17:30",
        end: "18:30"
      }
    ];
  }

  function createDefaultGmailState() {
    return {
      connected: false,
      connectionMode: "gis",
      connectedEmail: "",
      grantedScope: "",
      status: "disconnected",
      lastSyncAt: null,
      lastHistoryId: null,
      lastError: null,
      stats: {
        analyzedEmails: 0,
        identifiedActivities: 0
      },
      processedMessageIds: [],
      suggestions: [],
      config: {
        clientId: "",
        backendUrl: "http://localhost:3001",
        geminiApiKey: "",
        useBackendAI: false,
        pollIntervalMinutes: 5,
        autoImportEnabled: false,
        autoImportTypes: ["Prova", "Trabalho", "Reunião"]
      }
    };
  }

  function createEmptyUserData(withDemoSeed = false) {
    return {
      tasks: withDemoSeed ? createInitialDemoTasks() : [],
      routine: withDemoSeed ? createInitialDemoRoutine() : [],
      pet: createInitialPetState(withDemoSeed ? 40 : 0),
      categories: cloneObject(DEFAULT_CATEGORIES),
      preferences: createDefaultPreferences()
      preferences: createDefaultPreferences(),
      gmail: createDefaultGmailState()
    };
  }

  function normalizeCategoryEntry(cat) {
    if (!cat || !cat.id) return null;
    let colorKey = cat.colorKey || cat.color || "slate";
    if (cat.color && cat.color.startsWith("#")) {
      return {
        id: cat.id,
        label: cat.label || cat.id,
        colorKey: cat.colorKey || "custom",
        color: cat.color
      };
    }
    if (cat.fillClass && cat.fillClass.startsWith("fill-")) {
      colorKey = cat.fillClass.replace("fill-", "");
    }
    const hex = CATEGORY_COLOR_HEX[colorKey] || CATEGORY_COLOR_HEX[cat.id] || "#64748b";
    return {
      id: cat.id,
      label: cat.label || cat.id,
      colorKey,
      color: hex
    };
  }

  function normalizeUserData(raw) {
    const base = createEmptyUserData(false);
    if (!raw || typeof raw !== "object") return base;

    const categories = cloneObject(DEFAULT_CATEGORIES);
    if (raw.categories && typeof raw.categories === "object") {
      Object.values(raw.categories).forEach((cat) => {
        const norm = normalizeCategoryEntry(cat);
        if (norm) categories[norm.id] = norm;
      });
    }

    const tasks = Array.isArray(raw.tasks)
      ? raw.tasks.map((t) => {
        const catId = t.category === "faculdade" ? "estudos" : (t.category || "outros");
        return {
          id: t.id || generateId("task"),
          title: String(t.title || "Sem título"),
          description: String(t.description || ""),
          startDate: t.startDate || t.date || toISODate(new Date()),
          date: t.date || toISODate(new Date()),
          time: t.time || "19:00",
          category: categories[catId] ? catId : "outros",
          priority: PRIORITY_META[t.priority] ? t.priority : "media",
          type: t.type || "Tarefa",
          duration: Math.max(5, Number(t.duration) || 45),
          completed: Boolean(t.completed),
          completedAt: t.completed ? (t.completedAt || `${t.date || toISODate(new Date())}T12:00:00`) : null,
          xpAwarded: Number(t.xpAwarded) || 0
        };
      })
          const catId = t.category === "faculdade" ? "estudos" : (t.category || "outros");
    return {
      id: t.id || generateId("task"),
      title: String(t.title || "Sem título"),
      description: String(t.description || ""),
      startDate: t.startDate || t.date || toISODate(new Date()),
      date: t.date || toISODate(new Date()),
      time: t.time || "19:00",
      category: categories[catId] ? catId : "outros",
      priority: PRIORITY_META[t.priority] ? t.priority : "media",
      type: t.type || "Tarefa",
      duration: Math.max(5, Number(t.duration) || 45),
      completed: Boolean(t.completed),
      completedAt: t.completed ? (t.completedAt || `${t.date || toISODate(new Date())}T12:00:00`) : null,
      xpAwarded: Number(t.xpAwarded) || 0,
      source: t.source || null,
      gmailMeta: t.gmailMeta && typeof t.gmailMeta === "object" ? t.gmailMeta : null
    };
  })
      : [];

  const routine = Array.isArray(raw.routine)
    ? raw.routine.map((r) => ({
      id: r.id || generateId("rot"),
      label: r.label || "Bloco de rotina",
      period: r.period || "Noite",
      category: categories[r.category] ? r.category : "estudos",
      start: r.start || "19:00",
      end: r.end || "20:00"
    }))
    : [];

  const pet = { ...createInitialPetState(0), ...(raw.pet || {}) };
  if (!pet.speciesProgress) pet.speciesProgress = createInitialPetState(0).speciesProgress;
  if (!pet.unlockedSpecies) pet.unlockedSpecies = ["rex"];
  if (!pet.equippedAccessory) pet.equippedAccessory = "none";

  const prefs = createDefaultPreferences();
  if (raw.preferences) {
    prefs.theme = raw.preferences.theme === "dark" ? "dark" : "light";
    prefs.mascotHidden = Boolean(raw.preferences.mascotHidden);
    if (raw.preferences.notifications) {
      prefs.notifications = {
        ...prefs.notifications,
        ...raw.preferences.notifications,
        types: {
          ...prefs.notifications.types,
          ...(raw.preferences.notifications.types || {})
        },
        sentLog: raw.preferences.notifications.sentLog || {}
      };
    }
  }

  return { tasks, routine, pet, categories, preferences: prefs };
  const gmail = createDefaultGmailState();
  if (raw.gmail && typeof raw.gmail === "object") {
    gmail.connected = Boolean(raw.gmail.connected);
    gmail.connectionMode = raw.gmail.connectionMode === "backend" ? "backend" : "gis";
    gmail.connectedEmail = String(raw.gmail.connectedEmail || "");
    gmail.grantedScope = String(raw.gmail.grantedScope || "");
    gmail.status = raw.gmail.status || (gmail.connected ? "connected" : "disconnected");
    gmail.lastSyncAt = raw.gmail.lastSyncAt || null;
    gmail.lastHistoryId = raw.gmail.lastHistoryId || null;
    gmail.lastError = raw.gmail.lastError || null;
    if (raw.gmail.stats) {
      gmail.stats = {
        analyzedEmails: Number(raw.gmail.stats.analyzedEmails) || 0,
        identifiedActivities: Number(raw.gmail.stats.identifiedActivities) || 0
      };
    }
    if (Array.isArray(raw.gmail.processedMessageIds)) {
      gmail.processedMessageIds = raw.gmail.processedMessageIds.slice(-300);
    }
    if (Array.isArray(raw.gmail.suggestions)) {
      gmail.suggestions = raw.gmail.suggestions;
    }
    if (raw.gmail.config && typeof raw.gmail.config === "object") {
      gmail.config = {
        ...gmail.config,
        ...raw.gmail.config,
        autoImportTypes: Array.isArray(raw.gmail.config.autoImportTypes)
          ? raw.gmail.config.autoImportTypes
          : gmail.config.autoImportTypes
      };
    }
  }

  return { tasks, routine, pet, categories, preferences: prefs, gmail };
}

  function migrateLegacyStorageIfNeeded() {
  if (localStorage.getItem(STORAGE_KEYS.LEGACY_MIGRATED)) return;

  const usersV3 = [];
  const legacyUsersRaw = localStorage.getItem(STORAGE_KEYS.LEGACY_USERS_V2);

  if (legacyUsersRaw) {
    try {
      const oldUsers = JSON.parse(legacyUsersRaw);
      if (Array.isArray(oldUsers)) {
        oldUsers.forEach((u, idx) => {
          const isNelson = u.email && u.email.toLowerCase().includes("nelson.bacon");
          const id = isNelson ? DEMO_USER_ID : generateId(`usr_${idx}`);
          const salt = u.salt || generateSalt();
          const passwordHash = u.passwordHash || hashPassword(u.password || "12345678", salt);
          usersV3.push({
            id,
            name: u.name || "Usuário",
            course: (u.course || "").replace(/\s*•?\s*FJU/gi, "").trim() || "Organização Pessoal",
            email: isNelson && u.email === "nelson.bacon@fju.edu.br" ? u.email : (u.email || `user${idx}@organiza.local`),
            salt,
            passwordHash,
            isDemo: isNelson
          });
        });
      }
    } catch (e) {
      console.warn("Falha ao migrar usuários antigos:", e);
    }
  }

  if (!usersV3.some((u) => u.id === DEMO_USER_ID)) {
    usersV3.unshift(createDemoUserRecord());
  }
  localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(usersV3));

  // Migrar dados globais antigos SOMENTE para o usuário demo (nunca para outros usuários)
  const demoKey = STORAGE_KEYS.USER_DATA_PREFIX + DEMO_USER_ID;
  if (!localStorage.getItem(demoKey)) {
    const legacyTasksRaw = localStorage.getItem(STORAGE_KEYS.LEGACY_TASKS_V1);
    if (legacyTasksRaw) {
      try {
        const oldTasks = JSON.parse(legacyTasksRaw);
        const oldRoutine = JSON.parse(localStorage.getItem(STORAGE_KEYS.LEGACY_ROUTINE_V1) || "[]");
        const oldPet = JSON.parse(
          localStorage.getItem(STORAGE_KEYS.LEGACY_PET_V2) ||
          localStorage.getItem(STORAGE_KEYS.LEGACY_PET_V1) ||
          "null"
        );
        const oldCats = JSON.parse(localStorage.getItem(STORAGE_KEYS.LEGACY_CATEGORIES_V2) || "null");
        const oldTheme = localStorage.getItem(STORAGE_KEYS.LEGACY_THEME_V2) === "dark" ? "dark" : "light";
        const oldMascotHidden = localStorage.getItem(STORAGE_KEYS.LEGACY_MASCOT_V2) === "true";

        const migrated = normalizeUserData({
          tasks: oldTasks,
          routine: oldRoutine,
          pet: oldPet,
          categories: oldCats,
          preferences: {
            ...createDefaultPreferences(),
            theme: oldTheme,
            mascotHidden: oldMascotHidden
          }
        });
        localStorage.setItem(demoKey, JSON.stringify(migrated));
      } catch (e) {
        localStorage.setItem(demoKey, JSON.stringify(createEmptyUserData(true)));
      }
    } else {
      localStorage.setItem(demoKey, JSON.stringify(createEmptyUserData(true)));
    }
  }

  // Limpar sessão antiga global para forçar login limpo na nova versão segura
  localStorage.removeItem(STORAGE_KEYS.LEGACY_SESSION_V2);
  localStorage.setItem(STORAGE_KEYS.LEGACY_MIGRATED, "true");
}

function loadUsers() {
  migrateLegacyStorageIfNeeded();
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.USERS);
    if (!raw) {
      const def = [createDemoUserRecord()];
      localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(def));
      return def;
    }
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : [createDemoUserRecord()];
  } catch (e) {
    return [createDemoUserRecord()];
  }
}

function saveUsers(users) {
  localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(users));
}

function getUserDataKey(userId) {
  return `${STORAGE_KEYS.USER_DATA_PREFIX}${userId}`;
}

function loadUserData(userId, isDemo = false) {
  try {
    const raw = localStorage.getItem(getUserDataKey(userId));
    if (!raw) {
      const fresh = createEmptyUserData(isDemo);
      localStorage.setItem(getUserDataKey(userId), JSON.stringify(fresh));
      return fresh;
    }
    return normalizeUserData(JSON.parse(raw));
  } catch (e) {
    return createEmptyUserData(isDemo);
  }
}

function saveActiveUserData() {
  if (!state.user || !state.user.id) return;
  const payload = {
    tasks: state.tasks,
    routine: state.routine,
    pet: state.pet,
    categories: state.categories,
    preferences: state.preferences
      preferences: state.preferences,
    gmail: state.gmail || createDefaultGmailState()
  };
  localStorage.setItem(getUserDataKey(state.user.id), JSON.stringify(payload));
}

function saveGmailState() {
  saveActiveUserData();
}

function saveTasks() {
  saveActiveUserData();
}

function saveRoutine() {
  saveActiveUserData();
}

function savePet() {
  saveActiveUserData();
}

function saveCategories(categories) {
  state.categories = categories;
  saveActiveUserData();
}

function savePreferences() {
  saveActiveUserData();
}

function getSanitizedPublicUser(userRecord) {
  return {
    id: userRecord.id,
    name: userRecord.name,
    course: userRecord.course || "",
    email: userRecord.email,
    isDemo: Boolean(userRecord.isDemo)
  };
}

function persistSession(userId, remember) {
  const payload = JSON.stringify({ userId });
  sessionStorage.setItem(STORAGE_KEYS.SESSION, payload);
  if (remember) {
    localStorage.setItem(STORAGE_KEYS.SESSION, payload);
  } else {
    localStorage.removeItem(STORAGE_KEYS.SESSION);
  }
}

function clearSessionStorage() {
  localStorage.removeItem(STORAGE_KEYS.SESSION);
  sessionStorage.removeItem(STORAGE_KEYS.SESSION);
}

function restoreSessionUser() {
  const raw = sessionStorage.getItem(STORAGE_KEYS.SESSION) || localStorage.getItem(STORAGE_KEYS.SESSION);
  if (!raw) return null;
  try {
    const { userId } = JSON.parse(raw);
    if (!userId) return null;
    const users = loadUsers();
    return users.find((u) => u.id === userId) || null;
  } catch (e) {
    return null;
  }
}

/* ==================== ÁUDIO & NOTIFICAÇÕES ==================== */

function playDinoRoarSound(speciesId = "rex") {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    const osc1 = ctx.createOscillator();
    const gain1 = ctx.createGain();
    osc1.type = "sawtooth";

    const startFreq = speciesId === "ptero" ? 380 : speciesId === "tricera" ? 115 : speciesId === "estego" ? 160 : 145;
    const endFreq = speciesId === "ptero" ? 190 : speciesId === "tricera" ? 52 : speciesId === "estego" ? 85 : 68;

    osc1.frequency.setValueAtTime(startFreq, now);
    osc1.frequency.exponentialRampToValueAtTime(endFreq, now + 0.55);

    gain1.gain.setValueAtTime(0.01, now);
    gain1.gain.linearRampToValueAtTime(0.26, now + 0.08);
    gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.65);

    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(820, now);
    filter.frequency.exponentialRampToValueAtTime(280, now + 0.6);

    const osc2 = ctx.createOscillator();
    const gain2 = ctx.createGain();
    osc2.type = "triangle";
    osc2.frequency.setValueAtTime(92, now);
    osc2.frequency.exponentialRampToValueAtTime(38, now + 0.65);

    gain2.gain.setValueAtTime(0.01, now);
    gain2.gain.linearRampToValueAtTime(0.28, now + 0.1);
    gain2.gain.exponentialRampToValueAtTime(0.001, now + 0.7);

    osc1.connect(filter);
    filter.connect(gain1);
    gain1.connect(ctx.destination);

    osc2.connect(gain2);
    gain2.connect(ctx.destination);

    osc1.start(now);
    osc2.start(now);
    osc1.stop(now + 0.7);
    osc2.stop(now + 0.7);
  } catch (e) {
    // Ignora caso áudio seja bloqueado por política do navegador
  }
}

function sendSystemNotification(title, body) {
  if (!state.user || !state.preferences?.notifications?.enabled) return;
  if (!("Notification" in window) || Notification.permission !== "granted") return;

  try {
    new Notification(title, {
      body,
      icon: "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='%232563eb'><rect width='24' height='24' rx='6'/><path d='M7 13l3 3 7-7' stroke='white' stroke-width='2.5' fill='none' stroke-linecap='round' stroke-linejoin='round'/></svg>"
    });
  } catch (e) {
    // Alguns ambientes de arquivo local bloqueiam Notification em construtor direto
  }
}

function updateNotificationStatusUI() {
  const slash = document.getElementById("notif-slash-icon");
  const statusEl = document.getElementById("notif-permission-status");
  const hasAPI = "Notification" in window;
  const perm = hasAPI ? Notification.permission : "unsupported";
  const enabled = Boolean(state.preferences?.notifications?.enabled);

  if (slash) {
    slash.classList.toggle("hidden", enabled && perm === "granted");
  }

  if (statusEl) {
    if (!hasAPI) {
      statusEl.textContent = "Este navegador não oferece suporte a notificações nativas.";
    } else if (perm === "granted") {
      statusEl.textContent = enabled
        ? "Permitidas no navegador e ativas nesta conta."
        : "Permitidas no navegador, mas pausadas nesta conta.";
    } else if (perm === "denied") {
      statusEl.textContent = "Bloqueadas nas configurações do navegador (lembretes continuam no app).";
    } else {
      statusEl.textContent = "Permissão ainda não solicitada (lembretes ativos dentro do app).";
    }
  }
}

function requestNotificationPermission() {
  if (!("Notification" in window)) {
    showToast("Seu navegador não suporta notificações nativas. Os lembretes no app continuam ativos!", "info");
    return;
  }
  if (Notification.permission === "denied") {
    showToast("As notificações estão bloqueadas no navegador. Libere nas permissões do site.", "warning");
    updateNotificationStatusUI();
    return;
  }
  Notification.requestPermission().then((permission) => {
    updateNotificationStatusUI();
    if (permission === "granted") {
      sendSystemNotification(
        "Organiza+ • Lembretes Ativados!",
        "Você receberá avisos de prazos, provas e entregas enquanto a plataforma estiver aberta."
      );
      showToast("Notificações do navegador ativadas!", "success");
    } else {
      showToast("Permissão não concedida. Os lembretes internos do app seguem funcionando.", "info");
    }
  });
}

function runReminderCheck(isManualTest = false) {
  if (!state.user || !state.preferences?.notifications) return;
  const prefs = state.preferences.notifications;
  if (!prefs.enabled && !isManualTest) return;

  if (isManualTest) {
    const msg = "Este é um teste do sistema de lembretes do Organiza+!";
    showToast(msg, "info");
    if ("Notification" in window && Notification.permission === "granted") {
      sendSystemNotification("Organiza+ • Lembrete de Teste", msg);
    }
    return;
  }

  const nowMs = Date.now();
  const leadMs = (Number(prefs.leadMinutes) || 60) * 60 * 1000;
  const sentLog = prefs.sentLog || {};
  let logChanged = false;
  const alertsToDispatch = [];

  state.tasks.forEach((task) => {
    if (task.completed) return;
    const dueMs = parseTaskDateTime(task).getTime();
    const diffMs = dueMs - nowMs;
    const isExamOrWork = ["Prova", "Trabalho", "Projeto"].includes(task.type);

    if (diffMs < 0 && prefs.types.overdue) {
      const dayKey = toISODate(new Date());
      const key = `${task.id}_overdue_${dayKey}`;
      if (!sentLog[key]) {
        sentLog[key] = true;
        logChanged = true;
        alertsToDispatch.push({
          title: "Atividade em atraso",
          body: `"${task.title}" venceu em ${formatDateBR(task.date)} às ${task.time}.`,
          variant: "warning"
        });
      }
    } else if (diffMs >= 0 && diffMs <= leadMs && prefs.types.upcoming) {
      const key = `${task.id}_upcoming_${task.date}_${task.time}_${prefs.leadMinutes}`;
      if (!sentLog[key]) {
        sentLog[key] = true;
        logChanged = true;
        alertsToDispatch.push({
          title: "Prazo se aproximando ⏰",
          body: `"${task.title}" vence em ${formatDateBR(task.date)} às ${task.time}.`,
          variant: "info"
        });
      }
    } else if (diffMs > leadMs && diffMs <= 48 * 60 * 60 * 1000 && isExamOrWork && prefs.types.examsAndWorks) {
      const dayKey = toISODate(new Date());
      const key = `${task.id}_exam48_${dayKey}`;
      if (!sentLog[key]) {
        sentLog[key] = true;
        logChanged = true;
        alertsToDispatch.push({
          title: `${task.type} em breve!`,
          body: `"${task.title}" está agendado(a) para ${formatDateBR(task.date)} às ${task.time}.`,
          variant: "info"
        });
      }
    }
  });

  if (logChanged) {
    prefs.sentLog = sentLog;
    savePreferences();
  }

  // Dispara no máximo 2 avisos por ciclo para não sobrecarregar o usuário
  alertsToDispatch.slice(0, 2).forEach((al) => {
    showToast(`${al.title}: ${al.body}`, al.variant);
    sendSystemNotification(`Organiza+ • ${al.title}`, al.body);
  });
}

function startReminderEngine() {
  stopReminderEngine();
  runReminderCheck(false);
  reminderIntervalId = setInterval(() => runReminderCheck(false), 30000);
}

function stopReminderEngine() {
  if (reminderIntervalId) {
    clearInterval(reminderIntervalId);
    reminderIntervalId = null;
  }
}

/* ==================== LÓGICA DE NÍVEIS, CONSISTÊNCIA E EVOLUÇÃO DO PET ==================== */

function getLevelThreshold(level) {
  if (level <= 1) return 0;
  if (level <= PET_LEVEL_THRESHOLDS.length) {
    return PET_LEVEL_THRESHOLDS[level - 1];
  }
  return PET_LEVEL_THRESHOLDS[PET_LEVEL_THRESHOLDS.length - 1] + (level - PET_LEVEL_THRESHOLDS.length) * 120;
}

function getPetStatsFromXP(xp) {
  const safeXP = Math.max(0, Math.floor(xp || 0));
  let level = 1;
  while (safeXP >= getLevelThreshold(level + 1)) {
    level += 1;
  }

  const currentFloor = getLevelThreshold(level);
  const nextFloor = getLevelThreshold(level + 1);
  const xpInLevel = safeXP - currentFloor;
  const xpForNext = nextFloor - currentFloor;
  const progressPct = Math.min(100, Math.round((xpInLevel / xpForNext) * 100));

  let stageIndex = 0;
  if (level >= 7) stageIndex = 3;
  else if (level >= 5) stageIndex = 2;
  else if (level >= 3) stageIndex = 1;

  return {
    xp: safeXP,
    level,
    stageIndex,
    stage: PET_STAGES[stageIndex],
    xpInLevel,
    xpForNext,
    xpRemaining: nextFloor - safeXP,
    progressPct
  };
}

function getActivePetInfo(petOverride = null) {
  const pet = petOverride || state.pet || createInitialPetState(0);
  const speciesId = PET_SPECIES[pet.activeSpecies] ? pet.activeSpecies : "rex";
  const species = PET_SPECIES[speciesId];
  const progress = pet.speciesProgress[speciesId] || { xp: 0, nickname: species.defaultNickname };
  const stats = getPetStatsFromXP(progress.xp);

  return {
    speciesId,
    species,
    nickname: progress.nickname || species.defaultNickname,
    streakDays: pet.streakDays || 0,
    equippedAccessory: pet.equippedAccessory || "none",
    ...stats
  };
}

function evaluateSpeciesUnlocks() {
  if (!state.pet) return [];
  const pet = state.pet;
  const anyAdult = Object.keys(PET_SPECIES).some((id) => {
    const prog = pet.speciesProgress[id];
    return prog && getPetStatsFromXP(prog.xp).stageIndex >= 3;
  });

  const completedCount = state.tasks.filter((t) => t.completed).length;
  const overdueCount = state.tasks.filter((t) => isTaskOverdue(t)).length;
  const newlyUnlocked = [];

  if (anyAdult && !pet.unlockedSpecies.includes("tricera")) {
    pet.unlockedSpecies.push("tricera");
    newlyUnlocked.push("tricera");
  }
  if (anyAdult && completedCount >= 10 && !pet.unlockedSpecies.includes("estego")) {
    pet.unlockedSpecies.push("estego");
    newlyUnlocked.push("estego");
  }
  if (anyAdult && overdueCount === 0 && !pet.unlockedSpecies.includes("ptero")) {
    pet.unlockedSpecies.push("ptero");
    newlyUnlocked.push("ptero");
  }

  return newlyUnlocked;
}

function updateStreakOnCompletion() {
  if (!state.pet) return 0;
  const todayISO = toISODate(new Date());
  const yesterdayISO = toISODate(addDays(new Date(), -1));

  if (state.pet.lastCompletedDate === todayISO) {
    return 0; // Já contou hoje
  }

  if (state.pet.lastCompletedDate === yesterdayISO) {
    state.pet.streakDays = (state.pet.streakDays || 0) + 1;
  } else {
    state.pet.streakDays = 1;
  }
  state.pet.lastCompletedDate = todayISO;

  if (state.pet.streakDays >= 3) {
    return 15; // Bônus de consistência
  }
  return 0;
}

function awardPetXP(delta, reasonText) {
  if (!state.pet) return;
  const pet = state.pet;
  const activeId = pet.activeSpecies;
  if (!pet.speciesProgress[activeId]) {
    pet.speciesProgress[activeId] = {
      xp: 0,
      nickname: PET_SPECIES[activeId].defaultNickname
    };
  }

  const before = getPetStatsFromXP(pet.speciesProgress[activeId].xp);
  pet.speciesProgress[activeId].xp = Math.max(0, pet.speciesProgress[activeId].xp + delta);
  const after = getPetStatsFromXP(pet.speciesProgress[activeId].xp);
  const newlyUnlocked = evaluateSpeciesUnlocks();

  savePet();

  if (delta > 0) {
    if (newlyUnlocked.length > 0) {
      const unlockedNames = newlyUnlocked.map((id) => PET_SPECIES[id].name).join(", ");
      openEvolutionModal({
        speciesId: activeId,
        stageIndex: after.stageIndex,
        level: after.level,
        badge: "Nova Espécie Liberada!",
        heading: `${PET_SPECIES[activeId].name} atingiu a fase ${after.stage.name}!`,
        text: `Você desbloqueou: ${unlockedNames}. Acesse "Meu Dino" para chocar e evoluir sua nova espécie!`
      });
    } else if (after.stageIndex > before.stageIndex) {
      openEvolutionModal({
        speciesId: activeId,
        stageIndex: after.stageIndex,
        level: after.level,
        badge: `Evolução • Nível ${after.level}`,
        heading: `${pet.speciesProgress[activeId].nickname} evoluiu para ${after.stage.name}!`,
        text:
          after.stageIndex === 1
            ? "O ovo rachou! Seu dinossauro acabou de nascer graças à sua organização."
            : after.stageIndex === 2
              ? "Seu companheiro cresceu e agora está na fase Jovem Focado!"
              : "Parabéns! Seu dinossauro chegou à fase Adulta e liberou novas espécies na coleção!"
      });
    } else if (after.level > before.level) {
      showToast(
        `${pet.speciesProgress[activeId].nickname} subiu para o Nível ${after.level}! (+${delta} XP)`,
        "success"
      );
    } else if (reasonText) {
      showToast(reasonText, "success");
    }
  } else if (reasonText) {
    showToast(reasonText, "info");
  }
}

/* ==================== ARTE VETORIAL DO PET (4 ESPÉCIES x 4 FASES + ACESSÓRIOS) ==================== */

function renderPetSVG(speciesId, stageIndex, level, uid, equippedOverride = null) {
  const sp = PET_SPECIES[speciesId] || PET_SPECIES.rex;
  const c = sp.colors;
  const stroke = "#0f172a";
  const gid = `g_${speciesId}_${stageIndex}_${uid}`;
  const animClass = stageIndex === 0 ? "pet-anim-egg" : "pet-anim-idle";
  const equippedAcc = equippedOverride !== null ? equippedOverride : (state.pet?.equippedAccessory || "none");

  const defs = `
      <defs>
        <linearGradient id="${gid}_body" x1="20%" y1="0%" x2="85%" y2="100%">
          <stop offset="0%" stop-color="${c.light}"/>
          <stop offset="100%" stop-color="${c.base}"/>
        </linearGradient>
        <linearGradient id="${gid}_wing" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="${c.accent}"/>
          <stop offset="100%" stop-color="${c.light}"/>
        </linearGradient>
      </defs>
    `;

  // Posição adaptada dos acessórios para Ovo (stage 0) ou Dino (stage 1+)
  let accessoryMarkup = "";
  const accYOffset = stageIndex === 0 ? 12 : 0;

  if (equippedAcc === "bone") {
    accessoryMarkup = `
        <g class="pet-acc-bone" transform="translate(68, ${22 + accYOffset})">
          <ellipse cx="28" cy="18" rx="24" ry="10" fill="#ef4444" stroke="${stroke}" stroke-width="2.2"/>
          <path d="M12 20 Q-10 24 -16 16 Q-12 10 10 16 Z" fill="#b91c1c" stroke="${stroke}" stroke-width="2"/>
          <circle cx="28" cy="10" r="3" fill="#fbbf24"/>
        </g>
      `;
  } else if (equippedAcc === "oculos") {
    accessoryMarkup = stageIndex === 0
      ? `
          <g class="pet-acc-oculos" transform="translate(66, 76)">
            <circle cx="20" cy="16" r="10" fill="rgba(255,255,255,0.45)" stroke="#1e293b" stroke-width="2.4"/>
            <circle cx="46" cy="16" r="10" fill="rgba(255,255,255,0.45)" stroke="#1e293b" stroke-width="2.4"/>
            <line x1="30" y1="16" x2="36" y2="16" stroke="#1e293b" stroke-width="2.4"/>
          </g>
        `
      : `
          <g class="pet-acc-oculos" transform="translate(56, 48)">
            <circle cx="20" cy="16" r="12" fill="rgba(255,255,255,0.4)" stroke="#1e293b" stroke-width="2.6"/>
            <circle cx="48" cy="16" r="12" fill="rgba(255,255,255,0.4)" stroke="#1e293b" stroke-width="2.6"/>
            <line x1="32" y1="16" x2="36" y2="16" stroke="#1e293b" stroke-width="2.6"/>
            <line x1="8" y1="14" x2="0" y2="10" stroke="#1e293b" stroke-width="2.2"/>
            <path d="M16 10 A7 7 0 0 1 24 14" stroke="#ffffff" stroke-width="2" stroke-linecap="round" fill="none"/>
          </g>
        `;
  } else if (equippedAcc === "laco") {
    accessoryMarkup = `
        <g class="pet-acc-laco" transform="translate(86, ${26 + accYOffset})">
          <polygon points="12,12 0,0 0,24" fill="#ec4899" stroke="${stroke}" stroke-width="2"/>
          <polygon points="12,12 24,0 24,24" fill="#ec4899" stroke="${stroke}" stroke-width="2"/>
          <circle cx="12" cy="12" r="5" fill="#f43f5e" stroke="${stroke}" stroke-width="2"/>
        </g>
      `;
  } else if (equippedAcc === "fone") {
    accessoryMarkup = `
        <g class="pet-acc-fone" transform="translate(54, ${24 + accYOffset})">
          <path d="M14 36 C14 8 64 8 64 36" stroke="#0284c7" stroke-width="5" stroke-linecap="round" fill="none"/>
          <ellipse cx="14" cy="38" rx="8" ry="12" fill="#0369a1" stroke="${stroke}" stroke-width="2.2"/>
          <ellipse cx="64" cy="38" rx="8" ry="12" fill="#0369a1" stroke="${stroke}" stroke-width="2.2"/>
        </g>
      `;
  } else if (equippedAcc === "coroa") {
    accessoryMarkup = `
        <g class="pet-acc-coroa" transform="translate(72, ${10 + accYOffset})">
          <polygon points="0,22 8,6 18,16 28,4 38,16 48,6 56,22" fill="#fbbf24" stroke="${stroke}" stroke-width="2.4" stroke-linejoin="round"/>
          <circle cx="8" cy="6" r="3" fill="#ef4444"/>
          <circle cx="28" cy="4" r="3.5" fill="#3b82f6"/>
          <circle cx="48" cy="6" r="3" fill="#10b981"/>
          <rect x="0" y="21" width="56" height="5" rx="2" fill="#f59e0b" stroke="${stroke}" stroke-width="1.8"/>
        </g>
      `;
  }

  // ESTÁGIO 0: OVO NO NINHO
  if (stageIndex === 0) {
    let pattern = "";
    if (speciesId === "rex") {
      pattern = `
          <circle cx="82" cy="82" r="10" fill="${c.spot}" opacity="0.65"/>
          <circle cx="118" cy="108" r="12" fill="${c.dark}" opacity="0.28"/>
          <circle cx="76" cy="122" r="7" fill="${c.spot}" opacity="0.6"/>
        `;
    } else if (speciesId === "tricera") {
      pattern = `
          <path d="M72 86 Q100 72 128 86" stroke="${c.accent}" stroke-width="6" stroke-linecap="round" fill="none" opacity="0.8"/>
          <circle cx="84" cy="116" r="8" fill="${c.dark}" opacity="0.26"/>
          <circle cx="116" cy="114" r="6" fill="${c.spot}" opacity="0.7"/>
        `;
    } else if (speciesId === "estego") {
      pattern = `
          <polygon points="100,66 112,82 100,98 88,82" fill="${c.accent}" opacity="0.75"/>
          <polygon points="75,104 84,116 75,128 66,116" fill="${c.spot}" opacity="0.7"/>
          <polygon points="124,104 133,116 124,128 115,116" fill="${c.spot}" opacity="0.7"/>
        `;
    } else {
      pattern = `
          <path d="M64 96 C82 82 118 82 136 96" stroke="${c.accent}" stroke-width="6" stroke-linecap="round" fill="none" opacity="0.85"/>
          <path d="M68 116 C86 105 114 105 132 116" stroke="#ffffff" stroke-width="4" stroke-linecap="round" fill="none" opacity="0.6"/>
        `;
    }

    const crack =
      level >= 2
        ? `
            <path d="M96 42 L88 58 L103 68 L93 84 L106 94" stroke="${stroke}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
            <path d="M103 68 L116 62" stroke="${stroke}" stroke-width="2.2" stroke-linecap="round"/>
            <circle cx="100" cy="70" r="18" fill="#ffffff" opacity="0.18"/>
          `
        : "";

    return `
        <svg class="pet-svg ${animClass}" viewBox="0 0 200 190" fill="none" xmlns="http://www.w3.org/2000/svg">
          ${defs}
          <ellipse cx="100" cy="166" rx="64" ry="12" fill="#0f172a" fill-opacity="0.1"/>
          <path d="M40 152 C26 138 38 122 58 134 C62 145 52 154 40 152Z" fill="#22c55e" stroke="${stroke}" stroke-width="2.2"/>
          <path d="M160 152 C174 138 162 122 142 134 C138 145 148 154 160 152Z" fill="#16a34a" stroke="${stroke}" stroke-width="2.2"/>
          <path d="M100 32 C127 32 145 68 145 106 C145 139 126 154 100 154 C74 154 55 139 55 106 C55 68 73 32 100 32Z" fill="url(#${gid}_body)" stroke="${stroke}" stroke-width="2.6"/>
          ${pattern}
          <path d="M74 56 C78 46 86 41 94 40" stroke="#ffffff" stroke-width="4.5" stroke-linecap="round" opacity="0.65"/>
          ${crack}
          <path d="M44 140 C60 162 140 162 156 140 C150 158 132 168 100 168 C68 168 50 158 44 140Z" fill="#b45309" stroke="${stroke}" stroke-width="2.4"/>
          <path d="M56 148 Q100 162 144 148" stroke="#f59e0b" stroke-width="2.2" stroke-linecap="round" opacity="0.65"/>
          ${accessoryMarkup}
        </svg>
      `;
  }

  const isBaby = stageIndex === 1;
  const isYoung = stageIndex === 2;
  const isAdult = stageIndex === 3;

  const scarfMarkup = isYoung
    ? `
        <path d="M72 102 C88 112 114 110 124 98 L128 108 C116 120 86 122 68 110 Z" fill="#f59e0b" stroke="${stroke}" stroke-width="2.2" stroke-linejoin="round"/>
        <path d="M112 108 L124 128 L108 124 Z" fill="#d97706" stroke="${stroke}" stroke-width="2" stroke-linejoin="round"/>
      `
    : "";

  const adultBadgeMarkup = isAdult
    ? `
        <circle cx="96" cy="116" r="8" fill="#fbbf24" stroke="${stroke}" stroke-width="2"/>
        <path d="M96 111 L97.5 114.5 L101 115 L98.3 117.3 L99 121 L96 119 L93 121 L93.7 117.3 L91 115 L94.5 114.5 Z" fill="#ffffff"/>
        <circle cx="164" cy="40" r="3.5" fill="#fbbf24"/>
        <circle cx="34" cy="48" r="2.5" fill="#fbbf24"/>
      `
    : "";

  if (speciesId === "rex") {
    if (isBaby) {
      return `
          <svg class="pet-svg ${animClass}" viewBox="0 0 200 190" fill="none" xmlns="http://www.w3.org/2000/svg">
            ${defs}
            <ellipse cx="104" cy="168" rx="48" ry="8" fill="#0f172a" fill-opacity="0.1"/>
            <path d="M108 32 C116 24 126 29 124 41 Z" fill="${c.dark}" stroke="${stroke}" stroke-width="2.2" stroke-linejoin="round"/>
            <path d="M126 48 C136 44 142 52 135 62 Z" fill="${c.dark}" stroke="${stroke}" stroke-width="2.2" stroke-linejoin="round"/>
            <path d="M132 132 C154 134 166 120 162 106 C158 100 150 107 144 114 C139 119 135 118 134 108 C137 95 140 76 135 60 C128 38 104 30 82 36 C60 42 48 58 48 76 C48 92 60 100 72 103 C68 114 66 128 72 142 C78 156 120 158 132 132 Z" fill="url(#${gid}_body)" stroke="${stroke}" stroke-width="2.6" stroke-linejoin="round"/>
            <path d="M72 105 C69 122 72 140 84 147 C96 153 114 146 116 128 C118 114 104 104 72 105 Z" fill="${c.belly}"/>
            <circle cx="78" cy="68" r="10.5" fill="#0f172a"/>
            <circle cx="81" cy="64" r="3.8" fill="#ffffff"/>
            <circle cx="74" cy="72" r="1.7" fill="#ffffff"/>
            <ellipse cx="94" cy="81" rx="7" ry="4.2" fill="#f472b6" opacity="0.45"/>
            <circle cx="58" cy="70" r="1.8" fill="${c.dark}"/>
            <path d="M55 83 C64 90 77 89 82 83" stroke="${stroke}" stroke-width="2.5" stroke-linecap="round"/>
            <path d="M84 116 C72 117 69 125 78 128" stroke="${stroke}" stroke-width="2.4" stroke-linecap="round" fill="${c.light}"/>
            <ellipse cx="88" cy="157" rx="13" ry="7.5" fill="${c.dark}" stroke="${stroke}" stroke-width="2.4"/>
            <ellipse cx="118" cy="157" rx="13" ry="7.5" fill="${c.dark}" stroke="${stroke}" stroke-width="2.4"/>
            <path d="M84 35 L92 22 L102 30 L112 20 L120 35 C108 32 94 32 84 35 Z" fill="#ffffff" stroke="${stroke}" stroke-width="2.2" stroke-linejoin="round"/>
            ${accessoryMarkup}
          </svg>
        `;
    }

    return `
        <svg class="pet-svg ${animClass}" viewBox="0 0 200 190" fill="none" xmlns="http://www.w3.org/2000/svg">
          ${defs}
          <ellipse cx="104" cy="170" rx="56" ry="9" fill="#0f172a" fill-opacity="0.1"/>
          <path d="M108 26 C117 17 127 22 124 35 Z" fill="${c.dark}" stroke="${stroke}" stroke-width="2.2" stroke-linejoin="round"/>
          <path d="M126 42 C138 36 144 45 137 56 Z" fill="${c.dark}" stroke="${stroke}" stroke-width="2.2" stroke-linejoin="round"/>
          <path d="M135 68 C147 64 150 75 141 84 Z" fill="${c.dark}" stroke="${stroke}" stroke-width="2.2" stroke-linejoin="round"/>
          ${isAdult ? `<path d="M138 96 C150 94 152 105 142 112 Z" fill="${c.dark}" stroke="${stroke}" stroke-width="2.2" stroke-linejoin="round"/>` : ""}
          <path d="M138 134 C166 138 182 118 176 98 C172 91 163 100 156 110 C149 118 140 116 138 100 C138 82 140 60 132 45 C122 28 96 24 72 32 C48 40 38 56 40 72 C42 86 58 92 74 94 C70 110 70 132 80 146 C92 162 126 158 138 134 Z" fill="url(#${gid}_body)" stroke="${stroke}" stroke-width="2.6" stroke-linejoin="round"/>
          <path d="M74 96 C70 118 75 142 90 151 C104 157 121 146 122 124 C122 106 105 95 74 96 Z" fill="${c.belly}"/>
          <circle cx="74" cy="58" r="9.5" fill="#0f172a"/>
          <circle cx="77" cy="54.5" r="3.5" fill="#ffffff"/>
          <circle cx="70.5" cy="61.5" r="1.5" fill="#ffffff"/>
          <ellipse cx="90" cy="71" rx="7.5" ry="4.2" fill="#f472b6" opacity="0.45"/>
          <circle cx="52" cy="62" r="1.8" fill="${c.dark}"/>
          <path d="M46 75 C57 84 74 83 82 75" stroke="${stroke}" stroke-width="2.5" stroke-linecap="round"/>
          <path d="M56 79 L60 84 L64 79 Z" fill="#ffffff" stroke="${stroke}" stroke-width="1.5" stroke-linejoin="round"/>
          <path d="M84 114 C68 114 63 124 74 129 C79 131 84 128 86 124" fill="${c.light}" stroke="${stroke}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>
          <path d="M86 146 L83 162 C76 164 74 169 84 169 L98 169 C103 169 102 162 96 161 L96 148" fill="${c.dark}" stroke="${stroke}" stroke-width="2.4" stroke-linejoin="round"/>
          <path d="M116 144 L116 162 C110 164 109 169 119 169 L132 169 C137 169 136 162 130 161 L128 140" fill="${c.dark}" stroke="${stroke}" stroke-width="2.4" stroke-linejoin="round"/>
          ${scarfMarkup}
          ${adultBadgeMarkup}
          ${accessoryMarkup}
        </svg>
      `;
  }

  if (speciesId === "tricera") {
    const hornScale = isBaby ? 0.55 : isYoung ? 0.82 : 1.05;
    return `
        <svg class="pet-svg ${animClass}" viewBox="0 0 200 190" fill="none" xmlns="http://www.w3.org/2000/svg">
          ${defs}
          <ellipse cx="106" cy="170" rx="58" ry="9" fill="#0f172a" fill-opacity="0.1"/>
          <path d="M96 42 C108 24 134 26 140 46 C148 58 142 84 126 92 C110 98 94 78 96 42 Z" fill="${c.dark}" stroke="${stroke}" stroke-width="2.6" stroke-linejoin="round"/>
          <circle cx="122" cy="44" r="4" fill="${c.spot}" opacity="0.8"/>
          <circle cx="131" cy="60" r="4.5" fill="${c.spot}" opacity="0.8"/>
          <circle cx="124" cy="76" r="4" fill="${c.spot}" opacity="0.8"/>
          <path d="M142 130 C166 132 178 122 174 110 C169 104 158 112 146 114 C142 100 130 90 112 90 L84 94 C72 104 72 138 86 148 C104 160 134 152 142 130 Z" fill="url(#${gid}_body)" stroke="${stroke}" stroke-width="2.6" stroke-linejoin="round"/>
          <path d="M84 106 C80 124 88 144 106 148 C122 150 132 136 128 116 C124 102 102 100 84 106 Z" fill="${c.belly}"/>
          <path d="M44 76 C44 54 64 42 88 44 C108 46 120 62 118 82 C116 98 98 104 74 102 C54 100 44 90 44 76 Z" fill="url(#${gid}_body)" stroke="${stroke}" stroke-width="2.6" stroke-linejoin="round"/>
          <g transform="translate(52,66) scale(${hornScale})">
            <path d="M0 0 C-10 -12 -14 -20 -6 -24 C-1 -16 4 -8 6 -2 Z" fill="${c.accent}" stroke="${stroke}" stroke-width="2.2" stroke-linejoin="round"/>
          </g>
          <g transform="translate(78,50) scale(${hornScale})">
            <path d="M0 0 C-10 -18 -20 -26 -14 -32 C-6 -24 6 -12 10 -2 Z" fill="${c.accent}" stroke="${stroke}" stroke-width="2.2" stroke-linejoin="round"/>
          </g>
          <g transform="translate(94,48) scale(${hornScale})">
            <path d="M0 0 C-6 -16 -12 -24 -6 -28 C0 -20 8 -10 10 -1 Z" fill="${c.accent}" stroke="${stroke}" stroke-width="2.2" stroke-linejoin="round"/>
          </g>
          <circle cx="74" cy="70" r="8.8" fill="#0f172a"/>
          <circle cx="77" cy="66.5" r="3.2" fill="#ffffff"/>
          <ellipse cx="89" cy="81" rx="6.5" ry="3.8" fill="#f472b6" opacity="0.45"/>
          <path d="M52 84 C61 90 73 89 79 84" stroke="${stroke}" stroke-width="2.4" stroke-linecap="round"/>
          <rect x="82" y="138" width="16" height="28" rx="8" fill="${c.dark}" stroke="${stroke}" stroke-width="2.4"/>
          <rect x="118" y="136" width="16" height="30" rx="8" fill="${c.dark}" stroke="${stroke}" stroke-width="2.4"/>
          ${scarfMarkup}
          ${adultBadgeMarkup}
          ${accessoryMarkup}
        </svg>
      `;
  }

  if (speciesId === "estego") {
    const plateCount = isBaby ? 3 : 4;
    const plates = [
      `<polygon points="88,68 98,46 110,64" fill="${c.accent}" stroke="${stroke}" stroke-width="2.2" stroke-linejoin="round"/>`,
      `<polygon points="108,64 122,40 134,64" fill="${c.spot}" stroke="${stroke}" stroke-width="2.2" stroke-linejoin="round"/>`,
      `<polygon points="128,70 144,50 150,76" fill="${c.accent}" stroke="${stroke}" stroke-width="2.2" stroke-linejoin="round"/>`,
      `<polygon points="144,84 162,72 158,96" fill="${c.spot}" stroke="${stroke}" stroke-width="2.2" stroke-linejoin="round"/>`
    ]
      .slice(0, plateCount)
      .join("");

    return `
        <svg class="pet-svg ${animClass}" viewBox="0 0 200 190" fill="none" xmlns="http://www.w3.org/2000/svg">
          ${defs}
          <ellipse cx="108" cy="170" rx="58" ry="9" fill="#0f172a" fill-opacity="0.1"/>
          ${plates}
          ${!isBaby
        ? `<path d="M170 112 L184 102 L176 118 Z" fill="${c.accent}" stroke="${stroke}" stroke-width="2"/>
             <path d="M168 122 L182 120 L172 130 Z" fill="${c.accent}" stroke="${stroke}" stroke-width="2"/>`
        : ""}
          <path d="M148 134 C168 134 178 124 174 114 C168 108 156 114 148 110 C144 82 126 64 102 68 C84 71 74 86 68 92 C60 82 44 84 40 96 C36 108 48 118 66 116 C70 136 88 152 114 150 C132 149 144 142 148 134 Z" fill="url(#${gid}_body)" stroke="${stroke}" stroke-width="2.6" stroke-linejoin="round"/>
          <path d="M78 112 C78 130 94 146 114 146 C130 146 138 132 134 116 C128 104 96 102 78 112 Z" fill="${c.belly}"/>
          <circle cx="56" cy="98" r="7.5" fill="#0f172a"/>
          <circle cx="58.5" cy="95" r="2.8" fill="#ffffff"/>
          <ellipse cx="68" cy="107" rx="5.5" ry="3.2" fill="#f472b6" opacity="0.45"/>
          <path d="M44 108 C50 113 58 112 62 108" stroke="${stroke}" stroke-width="2.2" stroke-linecap="round"/>
          <rect x="84" y="138" width="16" height="28" rx="8" fill="${c.dark}" stroke="${stroke}" stroke-width="2.4"/>
          <rect x="120" y="136" width="16" height="30" rx="8" fill="${c.dark}" stroke="${stroke}" stroke-width="2.4"/>
          ${scarfMarkup}
          ${adultBadgeMarkup}
          ${accessoryMarkup}
        </svg>
      `;
  }

  const wingSpread = isBaby ? 0.65 : isYoung ? 0.88 : 1.05;
  return `
      <svg class="pet-svg ${animClass}" viewBox="0 0 200 190" fill="none" xmlns="http://www.w3.org/2000/svg">
        ${defs}
        <ellipse cx="102" cy="170" rx="46" ry="8" fill="#0f172a" fill-opacity="0.1"/>
        <g transform="translate(106,102) scale(${wingSpread})">
          <path d="M0 0 C22 -38 58 -46 70 -20 C56 -4 34 14 8 18 Z" fill="url(#${gid}_wing)" stroke="${stroke}" stroke-width="2.4" stroke-linejoin="round"/>
        </g>
        <g transform="translate(88,104) scale(${wingSpread})">
          <path d="M0 0 C-26 -34 -62 -36 -68 -8 C-52 8 -28 18 -6 18 Z" fill="url(#${gid}_wing)" stroke="${stroke}" stroke-width="2.4" stroke-linejoin="round"/>
        </g>
        <path d="M104 42 C122 24 146 24 152 38 C140 46 122 54 108 58 Z" fill="${c.dark}" stroke="${stroke}" stroke-width="2.4" stroke-linejoin="round"/>
        <path d="M82 88 C74 106 76 134 94 146 C112 154 128 138 126 112 C124 94 114 86 102 84 Z" fill="url(#${gid}_body)" stroke="${stroke}" stroke-width="2.6" stroke-linejoin="round"/>
        <ellipse cx="102" cy="118" rx="16" ry="22" fill="${c.belly}"/>
        <path d="M52 72 C64 52 88 38 108 42 C122 45 126 64 118 78 C110 90 88 92 66 86 C54 83 48 78 52 72 Z" fill="url(#${gid}_body)" stroke="${stroke}" stroke-width="2.6" stroke-linejoin="round"/>
        <path d="M44 74 C56 69 72 72 80 78 C72 86 54 86 44 74 Z" fill="${c.accent}" stroke="${stroke}" stroke-width="2.2" stroke-linejoin="round"/>
        <circle cx="92" cy="60" r="8.8" fill="#0f172a"/>
        <circle cx="95" cy="56.5" r="3.2" fill="#ffffff"/>
        <ellipse cx="104" cy="70" rx="6" ry="3.5" fill="#f472b6" opacity="0.45"/>
        <path d="M90 144 L86 162 L78 166 M86 162 L92 167" stroke="${stroke}" stroke-width="2.5" stroke-linecap="round"/>
        <path d="M112 144 L116 162 L110 167 M116 162 L124 166" stroke="${stroke}" stroke-width="2.5" stroke-linecap="round"/>
        ${scarfMarkup}
        ${adultBadgeMarkup}
        ${accessoryMarkup}
      </svg>
    `;
}

/* ==================== TEMA, TOASTS & MODAL DE EVOLUÇÃO ==================== */

function applyTheme(isDark, persist = true) {
  document.body.classList.toggle("theme-dark", isDark);
  if (persist && state.user) {
    state.preferences.theme = isDark ? "dark" : "light";
    savePreferences();
  }

  const moon = document.getElementById("icon-theme-moon");
  const sun = document.getElementById("icon-theme-sun");
  if (moon && sun) {
    moon.classList.toggle("hidden", isDark);
    sun.classList.toggle("hidden", !isDark);
  }
}

function showToast(message, variant = "info") {
  const container = document.getElementById("toast-container");
  if (!container) return;
  const toast = document.createElement("div");
  toast.className = `toast toast-${variant}`;
  toast.textContent = message;
  container.appendChild(toast);

  setTimeout(() => {
    toast.style.opacity = "0";
    toast.style.transition = "opacity 0.2s ease";
    setTimeout(() => toast.remove(), 220);
  }, 3400);
}

function openEvolutionModal({ speciesId, stageIndex, level, badge, heading, text }) {
  document.getElementById("evo-modal-pet-slot").innerHTML = renderPetSVG(
    speciesId,
    stageIndex,
    level,
    "evomodal"
  );
  document.getElementById("evo-modal-badge").textContent = badge;
  document.getElementById("evo-modal-heading").textContent = heading;
  document.getElementById("evo-modal-text").textContent = text;
  document.getElementById("evolution-modal").classList.remove("hidden");
}

function closeEvolutionModal() {
  document.getElementById("evolution-modal").classList.add("hidden");
}

/* ==================== AUTENTICAÇÃO & ISOLAMENTO DE SESSÃO ==================== */

function loadAccountIntoState(userRecord) {
  const publicUser = getSanitizedPublicUser(userRecord);
  const data = loadUserData(publicUser.id, publicUser.isDemo);

  state.user = publicUser;
  state.tasks = data.tasks;
  state.routine = data.routine;
  state.pet = data.pet;
  state.categories = data.categories;
  state.preferences = data.preferences;
  state.gmail = data.gmail || createDefaultGmailState();
  state.activeView = "home";
  state.calendarDate = new Date();
  state.calendarCategory = "all";
  state.ignoredSuggestions = new Set();
  state.taskFilters = {
    search: "",
    status: "all",
    category: "all",
    priority: "all",
    type: "all",
    sort: "urgency-desc"
  };

  applyTheme(state.preferences.theme === "dark", false);
}

function showAppForUser(userRecord, remember) {
  loadAccountIntoState(userRecord);
  persistSession(userRecord.id, remember);

  document.getElementById("auth-screen").classList.add("hidden");
  document.getElementById("app-shell").classList.remove("hidden");

  // Resetar inputs de busca e filtros da UI
  const topSearch = document.getElementById("topbar-search-input");
  const taskSearch = document.getElementById("task-search");
  if (topSearch) topSearch.value = "";
  if (taskSearch) taskSearch.value = "";

  switchView("home");
  updateNotificationStatusUI();
  startReminderEngine();
  syncGmailStatusOnSessionStart();
}

function logoutUser() {
  saveActiveUserData();
  stopReminderEngine();
  stopGmailPolling();
  clearSessionStorage();

  // Limpar completamente o estado em memória para evitar qualquer vazamento visual ou lógico
  state.user = null;
  state.tasks = [];
  state.routine = [];
  state.pet = null;
  state.categories = cloneObject(DEFAULT_CATEGORIES);
  state.preferences = createDefaultPreferences();
  state.gmail = createDefaultGmailState();
  state.ignoredSuggestions = new Set();
  if (window.OrganizaGmailService) {
    window.OrganizaGmailService.clearAllRuntimeTokens();
  }

  // Limpar campos sensíveis / formulários
  const loginPass = document.getElementById("login-password");
  if (loginPass) loginPass.value = "";
  const topSearch = document.getElementById("topbar-search-input");
  if (topSearch) topSearch.value = "";

  [
    "home-today-tasks",
    "home-priorities-list",
    "home-focus-next",
    "tasks-list-container",
    "reminder-dropdown-list",
    "settings-categories-list",
    "calendar-suggestions-list",
    "smart-suggestions-list",
    "gmail-suggestions-list",
    "gmail-imported-list"
  ].forEach((id) => {
    const el = document.getElementById(id);
    if (el) el.innerHTML = "";
  });

  // Restaurar tema neutro na tela de login
  applyTheme(false, false);

  document.getElementById("app-shell").classList.add("hidden");
  document.getElementById("auth-screen").classList.remove("hidden");
  renderAuthPet();
  showToast("Você saiu da conta com segurança. Seus dados continuam salvos.", "info");
}

function renderAuthPet() {
  const slot = document.getElementById("auth-pet-slot");
  if (!slot) return;
  // Renderiza um mascote neutro de apresentação na tela de login (nunca dados de usuário anterior)
  slot.innerHTML = renderPetSVG("rex", 1, 3, "auth", "none");
}

/* ==================== INTELIGÊNCIA DE PRIORIDADES E CALENDÁRIO ==================== */

function getCategoryMeta(catId) {
  if (state.categories && state.categories[catId]) {
    return state.categories[catId];
  }
  const hex = CATEGORY_COLOR_HEX[catId] || "#64748b";
  return {
    id: catId || "outros",
    label: catId ? (catId.charAt(0).toUpperCase() + catId.slice(1)) : "Outros",
    colorKey: catId || "slate",
    color: hex
  };
}

function computeTaskUrgencyScore(task) {
  if (task.completed) return -1000;
  const nowMs = Date.now();
  const dueMs = parseTaskDateTime(task).getTime();
  const hoursLeft = (dueMs - nowMs) / (60 * 60 * 1000);

  let score = (PRIORITY_META[task.priority]?.weight || 2) * 25;

  if (hoursLeft < 0) {
    // Atrasada recebe atenção máxima proporcional
    score += 120 + Math.min(60, Math.abs(hoursLeft) * 0.5);
  } else if (hoursLeft <= 24) {
    score += 85;
  } else if (hoursLeft <= 72) {
    score += 55;
  } else if (hoursLeft <= 168) {
    score += 25;
  }

  if (["Prova", "Trabalho", "Projeto"].includes(task.type)) {
    score += 18;
  }

  return Math.round(score);
}

function analyzeSchedule() {
  const today = new Date();
  const todayISO = toISODate(today);
  const pending = state.tasks.filter((t) => !t.completed);
  const overdue = pending.filter((t) => isTaskOverdue(t));
  const dueSoon = pending.filter((t) => isTaskDueSoon(t, 72));
  const examsAndWorks = pending.filter((t) => ["Prova", "Trabalho", "Projeto"].includes(t.type));

  const dayMap = {};
  pending.forEach((t) => {
    if (!dayMap[t.date]) {
      dayMap[t.date] = { date: t.date, tasks: [], totalMinutes: 0, overdueCount: 0, examCount: 0 };
    }
    dayMap[t.date].tasks.push(t);
    dayMap[t.date].totalMinutes += Number(t.duration) || 45;
    if (isTaskOverdue(t)) dayMap[t.date].overdueCount += 1;
    if (["Prova", "Trabalho", "Projeto"].includes(t.type)) dayMap[t.date].examCount += 1;
  });

  // Próximos 7 dias a partir de hoje
  const next7Days = [];
  for (let i = 0; i < 7; i++) {
    const d = addDays(today, i);
    const iso = toISODate(d);
    const info = dayMap[iso] || { date: iso, tasks: [], totalMinutes: 0, overdueCount: 0, examCount: 0 };
    const isOverloaded = info.tasks.length >= 3 || info.totalMinutes >= 240;
    next7Days.push({
      ...info,
      weekday: WEEKDAYS_SHORT[d.getDay()],
      shortDate: `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}`,
      isToday: iso === todayISO,
      isOverloaded
    });
  }

  const overloadedDays = next7Days.filter((d) => d.isOverloaded);
  const lightestDay = next7Days
    .slice(1)
    .sort((a, b) => a.totalMinutes - b.totalMinutes || a.tasks.length - b.tasks.length)[0] || next7Days[0];

  const rankedFocus = pending
    .slice()
    .sort((a, b) => computeTaskUrgencyScore(b) - computeTaskUrgencyScore(a));

  return {
    todayISO,
    pending,
    overdue,
    dueSoon,
    examsAndWorks,
    dayMap,
    next7Days,
    overloadedDays,
    lightestDay,
    rankedFocus
  };
}

function buildSmartSuggestions() {
  const analysis = analyzeSchedule();
  const suggestions = [];

  // 1. Recuperação de atrasadas (sem mover automaticamente)
  if (analysis.overdue.length > 0) {
    const topOverdue = analysis.overdue
      .slice()
      .sort((a, b) => computeTaskUrgencyScore(b) - computeTaskUrgencyScore(a))[0];

    suggestions.push({
      key: `overdue_${topOverdue.id}`,
      id: topOverdue.id,
      warning: true,
      badge: "Prazo Vencido",
      title: `Regularizar "${topOverdue.title}"`,
      text: `Você tem ${analysis.overdue.length} atividade(s) em atraso. Deseja reagendar esta para hoje (${formatDateBR(analysis.todayISO)})?`,
      actionLabel: "Reagendar para hoje",
      actionType: "move-today"
    });
  }

  // 2. Reequilíbrio de dia sobrecarregado -> dia mais leve da semana
  if (analysis.overloadedDays.length > 0 && analysis.lightestDay) {
    const heavy = analysis.overloadedDays[0];
    if (heavy.date !== analysis.lightestDay.date) {
      const candidate = heavy.tasks
        .slice()
        .sort((a, b) => PRIORITY_META[a.priority].weight - PRIORITY_META[b.priority].weight)[0];

      if (candidate) {
        suggestions.push({
          key: `rebalance_${candidate.id}_${analysis.lightestDay.date}`,
          id: candidate.id,
          warning: false,
          badge: "Equilíbrio Semanal",
          title: `Dia ${formatDateBR(heavy.date)} está sobrecarregado`,
          text: `Há ${heavy.tasks.length} tarefas (${formatDurationLabel(heavy.totalMinutes)}) nesse dia. Sugerimos mover "${candidate.title}" (${formatDurationLabel(candidate.duration)}) para ${formatDateBR(analysis.lightestDay.date)}.`,
          actionLabel: `Mover para ${analysis.lightestDay.shortDate}`,
          actionType: "move-to-date",
          targetDate: analysis.lightestDay.date
        });
      }
    }
  }

  // 3. Melhor atividade para fazer primeiro + encaixe na rotina
  if (analysis.rankedFocus.length > 0) {
    const topTask = analysis.rankedFocus.find((t) => !isTaskOverdue(t)) || analysis.rankedFocus[0];
    const matchingRoutine =
      state.routine.find((r) => r.category === topTask.category) || state.routine[0];

    if (matchingRoutine) {
      suggestions.push({
        key: `routine_${topTask.id}_${matchingRoutine.id}`,
        id: topTask.id,
        warning: false,
        badge: "Encaixe na Rotina",
        title: `Use o bloco "${matchingRoutine.label}"`,
        text: `Priorize "${topTask.title}" (${formatDurationLabel(topTask.duration)}) no horário ${matchingRoutine.start}–${matchingRoutine.end}.`,
        actionLabel: "Revisar atividade",
        actionType: "open-task"
      });
    }
  }

  // 4. Equilíbrio pessoal
  const todayTasks = analysis.pending.filter((t) => t.date === analysis.todayISO);
  const hasPersonalToday = todayTasks.some((t) => t.category === "pessoal");
  if (todayTasks.length > 0 && !hasPersonalToday) {
    suggestions.push({
      key: `wellness_${analysis.todayISO}`,
      id: null,
      warning: false,
      badge: "Bem-estar",
      title: "Reserve uma pausa pessoal hoje",
      text: "Todas as suas atividades de hoje são de trabalho/estudos. Que tal incluir um momento de descanso?",
      actionLabel: "Criar pausa pessoal",
      actionType: "new-personal"
    });
  }

  if (suggestions.length === 0) {
    suggestions.push({
      key: "all_good",
      id: null,
      warning: false,
      badge: "Tudo Equilibrado",
      title: "Semana organizada!",
      text: "Sem sobrecargas ou pendências críticas. Aproveite para planejar ou adiantar projetos.",
      actionLabel: "Adicionar nova atividade",
      actionType: "new-study"
    });
  }

  return suggestions.filter((s) => !state.ignoredSuggestions.has(s.key));
}

/* ==================== COMPONENTES DE TAREFA ==================== */

function getFilteredAndSortedTasks(filters) {
  const search = filters.search.trim().toLowerCase();

  const filtered = state.tasks.filter((task) => {
    const overdue = isTaskOverdue(task);
    const dueSoon = isTaskDueSoon(task, 72);

    if (filters.status === "pending" && task.completed) return false;
    if (filters.status === "completed" && !task.completed) return false;
    if (filters.status === "overdue" && !overdue) return false;
    if (filters.status === "due-soon" && !dueSoon) return false;
    if (filters.category !== "all" && task.category !== filters.category) return false;
    if (filters.priority !== "all" && task.priority !== filters.priority) return false;
    if (filters.type !== "all" && task.type !== filters.type) return false;

    if (search) {
      const catLabel = getCategoryMeta(task.category).label;
      const hay = `${task.title} ${task.description || ""} ${task.type || ""} ${catLabel}`.toLowerCase();
      if (!hay.includes(search)) return false;
    }
    return true;
  });

  return filtered.sort((a, b) => {
    if (filters.sort === "urgency-desc") {
      const diffScore = computeTaskUrgencyScore(b) - computeTaskUrgencyScore(a);
      if (diffScore !== 0) return diffScore;
    }
    if (filters.sort === "priority-desc") {
      const diffPrio = PRIORITY_META[b.priority].weight - PRIORITY_META[a.priority].weight;
      if (diffPrio !== 0) return diffPrio;
    }
    if (filters.sort === "date-desc") {
      return parseTaskDateTime(b).getTime() - parseTaskDateTime(a).getTime();
    }
    if (filters.sort === "duration-asc") {
      return (a.duration || 45) - (b.duration || 45);
    }
    return parseTaskDateTime(a).getTime() - parseTaskDateTime(b).getTime();
  });
}

function renderTaskRowHTML(task) {
  const overdue = isTaskOverdue(task);
  const dueSoon = isTaskDueSoon(task, 72);
  const catMeta = getCategoryMeta(task.category);
  const prioMeta = PRIORITY_META[task.priority] || PRIORITY_META.media;
  const typeIcon = TYPE_ICONS[task.type] || "•";

  const classes = ["task-row"];
  if (overdue) classes.push("is-overdue");
  if (task.completed) classes.push("is-completed");

  const checkIcon = task.completed
    ? `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>`
    : "";

  const statusBadge = overdue
    ? `<span class="badge badge-overdue">${escapeHTML(getDeadlineLabel(task))}</span>`
    : dueSoon
      ? `<span class="badge badge-due-soon">${escapeHTML(getDeadlineLabel(task))}</span>`
      : "";

  const startBadge = task.startDate && task.startDate !== task.date
    ? `<span>Início: ${formatDateBR(task.startDate)} •</span>`
    : "";

  return `
      <article class="${classes.join(" ")}" style="--cat-color: ${escapeHTML(catMeta.color)}">
        <div class="task-left">
          <button
            class="task-check ${task.completed ? "checked" : ""}"
            type="button"
            data-action="toggle"
            data-id="${task.id}"
            aria-label="${task.completed ? "Marcar como pendente" : "Marcar como concluída"}"
          >
            ${checkIcon}
          </button>

          <div class="task-main">
            <div class="task-title-line">
              <span class="task-title">${escapeHTML(task.title)}</span>
              ${statusBadge}
            </div>
            ${task.description ? `<p class="task-desc">${escapeHTML(task.description)}</p>` : ""}
            <div class="task-meta">
              <span class="badge badge-cat" style="--cat-color: ${escapeHTML(catMeta.color)}">${escapeHTML(catMeta.label)}</span>
              <span class="badge badge-prio-${task.priority}">Prioridade ${prioMeta.label}</span>
              ${task.type ? `<span class="badge badge-type">${typeIcon} ${escapeHTML(task.type)}</span>` : ""}
              ${task.source === "gmail" ? `<span class="badge badge-gmail" title="Atividade importada do Gmail">📧 Gmail</span>` : ""}
              ${startBadge}
              <span>Prazo: ${formatDateBR(task.date)} às ${escapeHTML(task.time)}</span>
              ${task.duration ? `<span>• ${formatDurationLabel(task.duration)}</span>` : ""}
            </div>
          </div>
        </div>

        <div class="task-actions">
          <button class="icon-btn-sm" type="button" data-action="edit" data-id="${task.id}" title="Editar" aria-label="Editar tarefa">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path>
              <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path>
            </svg>
          </button>
          <button class="icon-btn-sm delete" type="button" data-action="delete" data-id="${task.id}" title="Excluir" aria-label="Excluir tarefa">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <polyline points="3 6 5 6 21 6"></polyline>
              <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"></path>
            </svg>
          </button>
        </div>
      </article>
    `;
}

/* ==================== CABEÇALHO, SIDEBAR & LEMBRETES ==================== */

function updateHeaderAndProfile() {
  if (!state.user) return;
  const user = state.user;
  const firstName = user.name.trim().split(/\s+/)[0] || "Usuário";

  document.getElementById("sidebar-user-name").textContent = user.name;
  document.getElementById("sidebar-user-course").textContent = user.course || "Organização Pessoal";
  document.getElementById("sidebar-avatar").textContent = getInitials(user.name);

  const now = new Date();
  const formattedDate = now.toLocaleDateString("pt-BR", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric"
  });

  document.getElementById("topbar-greeting").textContent = `Olá, ${firstName}!`;
  document.getElementById("topbar-subtitle").textContent = `Seu plano para hoje • ${formattedDate}`;

  const petInfo = getActivePetInfo();
  document.getElementById("nav-badge-pet-level").textContent = `Nv. ${petInfo.level}`;
  document.getElementById("sidebar-pet-name").textContent = `${petInfo.nickname} • Nv. ${petInfo.level}`;
  document.getElementById("sidebar-pet-stage").textContent = `${petInfo.stage.name} • ${petInfo.xpInLevel}/${petInfo.xpForNext} XP`;
  document.getElementById("sidebar-pet-slot").innerHTML = renderPetSVG(
    petInfo.speciesId,
    petInfo.stageIndex,
    petInfo.level,
    "side"
  );

  const pendingCount = state.tasks.filter((t) => !t.completed).length;
  const overdueTasks = state.tasks.filter((t) => isTaskOverdue(t));
  const dueSoonTasks = state.tasks.filter((t) => isTaskDueSoon(t, 72));

  document.getElementById("nav-badge-pending").textContent = pendingCount;

  const overdueBadge = document.getElementById("nav-badge-overdue");
  overdueBadge.textContent = overdueTasks.length;
  overdueBadge.classList.toggle("hidden", overdueTasks.length === 0);

  const gmailBadge = document.getElementById("nav-badge-gmail");
  const gmailPendingCount = state.gmail && Array.isArray(state.gmail.suggestions) ? state.gmail.suggestions.length : 0;
  if (gmailBadge) {
    gmailBadge.textContent = gmailPendingCount;
    gmailBadge.classList.toggle("hidden", gmailPendingCount === 0);
  }

  const alerts = [...overdueTasks, ...dueSoonTasks].sort(
    (a, b) => parseTaskDateTime(a).getTime() - parseTaskDateTime(b).getTime()
  );
  const reminderCountEl = document.getElementById("reminder-count");
  reminderCountEl.textContent = alerts.length;
  reminderCountEl.classList.toggle("hidden", alerts.length === 0);

  const dropdownList = document.getElementById("reminder-dropdown-list");
  if (alerts.length === 0) {
    dropdownList.innerHTML = `
        <div class="empty-state">
          <strong>Sem alertas urgentes</strong>
          <p>Todos os seus prazos próximos estão em dia.</p>
        </div>
      `;
  } else {
    dropdownList.innerHTML = alerts
      .slice(0, 8)
      .map((task) => {
        const overdue = isTaskOverdue(task);
        const catMeta = getCategoryMeta(task.category);
        return `
            <div class="reminder-item ${overdue ? "is-overdue" : ""}" data-open-task="${task.id}">
              <div class="reminder-item-top">
                <span>${TYPE_ICONS[task.type] || "•"} ${escapeHTML(task.title)}</span>
                <span class="badge ${overdue ? "badge-overdue" : "badge-due-soon"}">
                  ${escapeHTML(getDeadlineLabel(task))}
                </span>
              </div>
              <span class="reminder-item-meta">
                ${escapeHTML(catMeta.label)} • ${formatDateBR(task.date)} às ${escapeHTML(task.time)}
              </span>
            </div>
          `;
      })
      .join("");
  }
}

/* ==================== RENDERIZAÇÃO DA TELA INICIAL ==================== */

function renderWeekLoadStrip(containerId) {
  const el = document.getElementById(containerId);
  if (!el) return;
  const analysis = analyzeSchedule();

  el.innerHTML = analysis.next7Days
    .map((day) => {
      const cls = ["week-load-day"];
      if (day.isToday) cls.push("is-today");
      if (day.isOverloaded) cls.push("is-heavy");
      if (day.overdueCount > 0) cls.push("has-overdue");
      const pct = Math.min(100, Math.round((day.totalMinutes / 240) * 100));

      return `
          <button type="button" class="${cls.join(" ")}" data-jump-day="${day.date}" title="Ver agenda de ${day.shortDate}">
            <strong>${day.isToday ? "Hoje" : day.weekday} (${day.shortDate})</strong>
            <span>${day.tasks.length} ativ. • ${formatDurationLabel(day.totalMinutes)}</span>
            <div class="week-load-bar"><div class="week-load-fill" style="width: ${pct}%"></div></div>
          </button>
        `;
    })
    .join("");
}

function renderHome() {
  if (!state.user) return;
  const analysis = analyzeSchedule();
  const pendingTasks = analysis.pending;
  const completedTasks = state.tasks.filter((t) => t.completed);
  const overdueCount = analysis.overdue.length;
  const pendingMinutes = pendingTasks.reduce((acc, t) => acc + (Number(t.duration) || 45), 0);

  // Resumo rápido no topo do Início
  document.getElementById("home-kpi-pending").textContent = pendingTasks.length;
  document.getElementById("home-kpi-pending-time").textContent = `${formatDurationLabel(pendingMinutes)} estimados`;
  document.getElementById("home-kpi-completed").textContent = completedTasks.length;
  document.getElementById("home-kpi-overdue").textContent = overdueCount;
  document.getElementById("home-kpi-exams").textContent = analysis.examsAndWorks.length;

  // Card do Mascote Dino (100% positivo e individualizado)
  const mascotHidden = Boolean(state.preferences?.mascotHidden);
  const mascotCard = document.getElementById("mascot-reminder-card");
  mascotCard.classList.toggle("hidden", mascotHidden);

  const petInfo = getActivePetInfo();
  document.getElementById("home-pet-title").textContent = `${petInfo.nickname} • Nível ${petInfo.level}`;
  document.getElementById("home-pet-species-phase").textContent = `${petInfo.species.name} • Fase: ${petInfo.stage.name}`;
  document.getElementById("home-pet-streak-badge").textContent = `🔥 ${petInfo.streakDays} dia(s) seguido(s)`;
  document.getElementById("home-pet-level-pill").textContent = `Nv. ${petInfo.level} • ${petInfo.stage.name}`;
  document.getElementById("home-pet-slot").innerHTML = renderPetSVG(
    petInfo.speciesId,
    petInfo.stageIndex,
    petInfo.level,
    "home"
  );

  document.getElementById("home-pet-xp-label").textContent = `${petInfo.xpInLevel} / ${petInfo.xpForNext} XP para o Nível ${petInfo.level + 1}`;
  const nextStage = PET_STAGES[petInfo.stageIndex + 1];
  document.getElementById("home-pet-next-stage").textContent = nextStage
    ? `Próxima fase: ${nextStage.name} (Nv. ${nextStage.minLevel})`
    : "Fase máxima alcançada!";
  document.getElementById("home-pet-xp-fill").style.width = `${petInfo.progressPct}%`;

  const headlineEl = document.getElementById("mascot-headline");
  const bodyEl = document.getElementById("mascot-body");
  const subnoteEl = document.getElementById("mascot-subnote");

  if (overdueCount > 0) {
    headlineEl.textContent = `Sem pressão! ${petInfo.nickname} está com você.`;
    bodyEl.textContent = `Você tem ${overdueCount} atividade(s) em atraso e ${pendingTasks.length} pendente(s). Escolha uma tarefa rápida para retomar o ritmo — sem perda de XP!`;
    subnoteEl.textContent = "Concluir tarefas atrasadas ainda garante +20 XP de incentivo.";
  } else if (pendingTasks.length > 0) {
    headlineEl.textContent = `${petInfo.nickname} está animado para hoje!`;
    bodyEl.textContent = `Você tem ${pendingTasks.length} tarefa(s) pendente(s) e nenhum atraso. Cada entrega no prazo dá +30 XP + bônus de prioridade!`;
    subnoteEl.textContent = `Faltam ${petInfo.xpRemaining} XP para o Nível ${petInfo.level + 1}.`;
  } else if (completedTasks.length > 0) {
    headlineEl.textContent = "Parabéns! Tudo em dia por aqui.";
    bodyEl.textContent = `Todas as tarefas foram concluídas e ${petInfo.nickname} está radiante com seu progresso!`;
    subnoteEl.textContent = "Adicione novos objetivos quando quiser continuar evoluindo.";
  } else {
    headlineEl.textContent = `Bem-vindo(a)! Crie sua primeira tarefa.`;
    bodyEl.textContent = `Seu ambiente pessoal está pronto. Cadastre atividades, provas, trabalhos ou compromissos para ${petInfo.nickname} começar a evoluir!`;
    subnoteEl.textContent = "Planejar uma atividade já rende +5 XP!";
  }

  // Faixa semanal e calendário do Início
  renderWeekLoadStrip("home-week-load-strip");
  renderCalendarInto("home-calendar-container", "home-cal-title");

  // Card: O que fazer primeiro (Foco Inteligente)
  const focusBox = document.getElementById("home-focus-next");
  if (analysis.rankedFocus.length === 0) {
    focusBox.innerHTML = `
        <div class="empty-state">
          <strong>Nenhuma pendência imediata</strong>
          <p>Você está livre no momento! Use "+ Nova Tarefa" para planejar sua próxima meta.</p>
        </div>
      `;
  } else {
    const top = analysis.rankedFocus[0];
    const catMeta = getCategoryMeta(top.category);
    const urgent = isTaskOverdue(top) || isTaskDueSoon(top, 24);
    focusBox.innerHTML = `
        <div class="focus-next-item ${urgent ? "is-urgent" : ""}">
          <div class="focus-next-head">
            <span class="badge badge-prio-${top.priority}">Prioridade ${PRIORITY_META[top.priority].label}</span>
            <span class="badge ${isTaskOverdue(top) ? "badge-overdue" : "badge-due-soon"}">${escapeHTML(getDeadlineLabel(top))}</span>
          </div>
          <div class="focus-next-title">${TYPE_ICONS[top.type] || "•"} ${escapeHTML(top.title)}</div>
          <p class="focus-next-reason">
            ${escapeHTML(catMeta.label)} • Prazo ${formatDateBR(top.date)} às ${escapeHTML(top.time)} • ~${formatDurationLabel(top.duration)}
          </p>
          <div class="focus-next-actions">
            <button type="button" class="btn btn-primary btn-sm" data-action="toggle" data-id="${top.id}">✓ Concluir agora</button>
            <button type="button" class="btn btn-secondary btn-sm" data-open-task="${top.id}">Ver detalhes</button>
          </div>
        </div>
      `;
  }

  // Tarefas de hoje
  document.getElementById("today-tasks-date").textContent = new Date().toLocaleDateString("pt-BR", {
    day: "numeric",
    month: "long",
    year: "numeric"
  });

  const todayTasks = state.tasks
    .filter((t) => t.date === analysis.todayISO)
    .sort((a, b) => (a.time || "").localeCompare(b.time || ""));

  const todayListEl = document.getElementById("home-today-tasks");
  if (todayTasks.length === 0) {
    todayListEl.innerHTML = `
        <div class="empty-state">
          <strong>Nenhuma tarefa para hoje</strong>
          <p>Clique em "+ Hoje" ou em um dia do calendário para adicionar.</p>
        </div>
      `;
  } else {
    todayListEl.innerHTML = todayTasks
      .map((task) => {
        const checkIcon = task.completed
          ? `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>`
          : "";

        return `
            <div class="side-task-item ${task.completed ? "is-completed" : ""}">
              <button
                class="task-check ${task.completed ? "checked" : ""}"
                type="button"
                data-action="toggle"
                data-id="${task.id}"
                aria-label="Alternar conclusão"
              >${checkIcon}</button>
              <div class="side-task-body">
                <span class="side-task-name" data-open-task="${task.id}">${TYPE_ICONS[task.type] || "•"} ${escapeHTML(task.title)}</span>
                <div class="side-task-meta">
                  <span class="badge badge-prio-${task.priority}">${PRIORITY_META[task.priority].label}</span>
                  <span>${escapeHTML(task.time)} • ${formatDurationLabel(task.duration)}</span>
                </div>
              </div>
            </div>
          `;
      })
      .join("");
  }

  // Prioridades ordenadas por urgência real
  const prioItems = analysis.rankedFocus.slice(0, 4);
  const prioEl = document.getElementById("home-priorities-list");
  if (prioItems.length === 0) {
    prioEl.innerHTML = `<p class="card-subtitle">Sem prioridades pendentes no momento.</p>`;
  } else {
    prioEl.innerHTML = prioItems
      .map((task) => {
        const catMeta = getCategoryMeta(task.category);
        return `
            <div class="side-prio-row" data-open-task="${task.id}">
              <div class="side-prio-left">
                <span class="dot dot-cat" style="--cat-color: ${escapeHTML(catMeta.color)}"></span>
                <span>${escapeHTML(task.title)}</span>
              </div>
              <span class="badge badge-prio-${task.priority}">${PRIORITY_META[task.priority].label}</span>
            </div>
          `;
      })
      .join("");
  }

  // Progresso geral
  const total = state.tasks.length;
  const completed = completedTasks.length;
  const pct = total === 0 ? 0 : Math.round((completed / total) * 100);

  document.getElementById("home-progress-caption").textContent = `${completed} de ${total} tarefas concluídas`;
  document.getElementById("home-progress-percent").textContent = `${pct}%`;
  document.getElementById("home-progress-fill").style.width = `${pct}%`;
}

/* ==================== RENDERIZAÇÃO DA TELA MEU DINO ==================== */

function renderPetView() {
  if (!state.pet) return;
  const petInfo = getActivePetInfo();
  const overdueCount = state.tasks.filter((t) => isTaskOverdue(t)).length;
  const completedCount = state.tasks.filter((t) => t.completed).length;
  const todayISO = toISODate(new Date());
  const alreadyClaimedToday = state.pet.lastZeroOverdueClaimDate === todayISO;
  const completedToday = state.tasks.some((t) => t.completed && t.completedAt && t.completedAt.startsWith(todayISO));

  document.getElementById("pet-view-stage-pill").textContent = `Fase ${petInfo.stageIndex + 1} de 4 • ${petInfo.stage.name}`;
  document.getElementById("pet-stage-slot").innerHTML = renderPetSVG(
    petInfo.speciesId,
    petInfo.stageIndex,
    petInfo.level,
    "stage"
  );

  document.getElementById("pet-display-name").textContent = petInfo.nickname;
  document.getElementById("pet-species-desc").textContent = `${petInfo.species.name} (${petInfo.species.title}) — ${petInfo.species.description}`;
  document.getElementById("pet-level-badge").textContent = `Nível ${petInfo.level}`;
  document.getElementById("pet-phase-badge").textContent = `Estágio: ${petInfo.stage.name}`;
  document.getElementById("pet-streak-badge").textContent = `🔥 ${petInfo.streakDays} dia(s)`;

  const moodEl = document.getElementById("pet-mood-badge");
  if (completedToday) {
    moodEl.textContent = "Humor: Radiante 🌟";
    moodEl.className = "badge badge-pessoal";
  } else if (overdueCount > 0) {
    moodEl.textContent = "Humor: Encorajador 💪";
    moodEl.className = "badge badge-prio-media";
  } else if (completedCount > 0) {
    moodEl.textContent = "Humor: Super Focado";
    moodEl.className = "badge badge-pessoal";
  } else {
    moodEl.textContent = "Humor: Animado";
    moodEl.className = "badge badge-pessoal";
  }

  document.getElementById("pet-xp-numbers").textContent = `${petInfo.xpInLevel} / ${petInfo.xpForNext} XP`;
  document.getElementById("pet-xp-next-text").textContent = `Faltam ${petInfo.xpRemaining} XP para o Nível ${petInfo.level + 1}`;
  document.getElementById("pet-xp-fill").style.width = `${petInfo.progressPct}%`;

  // Bônus diário de consistência (positivo: basta concluir 1 tarefa hoje, sem punir atrasos antigos)
  const bonusBtn = document.getElementById("btn-claim-daily-bonus");
  const bonusStatus = document.getElementById("pet-bonus-status");
  if (alreadyClaimedToday) {
    bonusBtn.disabled = true;
    bonusBtn.textContent = "Resgatado hoje";
    bonusStatus.textContent = "Você já ganhou seu bônus de consistência hoje!";
  } else if (!completedToday && completedCount === 0) {
    bonusBtn.disabled = true;
    bonusBtn.textContent = "Conclua 1 tarefa";
    bonusStatus.textContent = "Conclua qualquer atividade hoje para liberar +25 XP.";
  } else {
    bonusBtn.disabled = false;
    bonusBtn.textContent = "Resgatar +25 XP";
    bonusStatus.textContent = "Ótimo progresso! Clique para reivindicar +25 XP de consistência.";
  }

  // Fases de evolução
  document.getElementById("pet-stages-timeline").innerHTML = PET_STAGES.map((st) => {
    const isCurrent = st.index === petInfo.stageIndex;
    const isLocked = st.index > petInfo.stageIndex;
    const previewLevel = st.index === 0 ? 1 : st.minLevel;

    return `
        <article class="pet-stage-step ${isCurrent ? "is-current" : ""} ${isLocked ? "is-locked" : ""}">
          <div class="pet-stage-thumb">
            ${renderPetSVG(petInfo.speciesId, st.index, previewLevel, `tl_${st.index}`)}
          </div>
          <strong>${st.index + 1}. ${st.name}</strong>
          <span>${st.desc}</span>
        </article>
      `;
  }).join("");

  // Coleção de Espécies
  document.getElementById("pet-species-grid").innerHTML = Object.values(PET_SPECIES)
    .map((sp) => {
      const unlocked = state.pet.unlockedSpecies.includes(sp.id);
      const isActive = state.pet.activeSpecies === sp.id;
      const prog = state.pet.speciesProgress[sp.id] || { xp: 0, nickname: sp.defaultNickname };
      const spStats = getPetStatsFromXP(prog.xp);

      return `
          <article class="species-card ${isActive ? "is-active" : ""} ${!unlocked ? "is-locked" : ""}">
            <div class="species-thumb">
              ${renderPetSVG(sp.id, unlocked ? spStats.stageIndex : 3, unlocked ? spStats.level : 7, `sp_${sp.id}`)}
            </div>
            <div class="species-info">
              <strong>${sp.name} ${unlocked ? `• Nv. ${spStats.level}` : "🔒"}</strong>
              <span>${unlocked ? `${sp.title} • Fase: ${spStats.stage.name}` : sp.unlockText}</span>
            </div>
            ${unlocked
          ? `<button type="button" class="btn ${isActive ? "btn-primary" : "btn-secondary"} btn-sm" data-select-species="${sp.id}" ${isActive ? "disabled" : ""}>
                   ${isActive ? "Ativo" : spStats.xp === 0 ? "Chocar" : "Usar"}
                 </button>`
          : ""}
          </article>
        `;
    })
    .join("");

  // Guarda-roupa de Acessórios
  const accGrid = document.getElementById("pet-accessories-grid");
  if (accGrid) {
    const currentAcc = state.pet.equippedAccessory || "none";
    accGrid.innerHTML = Object.values(PET_ACCESSORIES)
      .map((acc) => {
        const isUnlocked = petInfo.level >= acc.minLevel;
        const isEquipped = currentAcc === acc.id;

        return `
            <button type="button" class="accessory-card ${isEquipped ? "is-equipped" : ""} ${!isUnlocked ? "is-locked" : ""}" data-equip-acc="${acc.id}" ${!isUnlocked ? 'aria-disabled="true"' : ""}>
              <div class="accessory-card-icon">${acc.icon}</div>
              <strong>${acc.name}</strong>
              <span>${isUnlocked ? (isEquipped ? "✓ Equipado" : acc.desc) : `Bloqueado (Nv. ${acc.minLevel})`}</span>
            </button>
          `;
      })
      .join("");
  }
}

/* ==================== MOTOR DO CALENDÁRIO INTELIGENTE ==================== */

function getCalendarTasksForDate(dateStr) {
  return state.tasks
    .filter((task) => {
      if (state.calendarCategory !== "all" && task.category !== state.calendarCategory) {
        return false;
      }
      return task.date === dateStr;
    })
    .sort((a, b) => (a.time || "").localeCompare(b.time || ""));
}

function renderCalendarSmartPanel() {
  const badgesEl = document.getElementById("calendar-smart-badges");
  const sugEl = document.getElementById("calendar-suggestions-list");
  if (!badgesEl || !sugEl) return;

  const analysis = analyzeSchedule();
  badgesEl.innerHTML = `
      <span class="badge ${analysis.overdue.length > 0 ? "badge-overdue" : "badge-type"}">${analysis.overdue.length} atrasada(s)</span>
      <span class="badge badge-due-soon">${analysis.dueSoon.length} prazo(s) em 72h</span>
      <span class="badge ${analysis.overloadedDays.length > 0 ? "badge-prio-media" : "badge-pessoal"}">${analysis.overloadedDays.length} dia(s) cheio(s)</span>
    `;

  renderWeekLoadStrip("full-week-load-strip");

  const suggestions = buildSmartSuggestions();
  sugEl.innerHTML = suggestions
    .map(
      (sug, idx) => `
          <article class="suggestion-card ${sug.warning ? "is-warning" : ""}">
            <div class="suggestion-top">
              <strong>${escapeHTML(sug.title)}</strong>
              <span class="badge ${sug.warning ? "badge-overdue" : "badge-primary"}">${escapeHTML(sug.badge)}</span>
            </div>
            <p>${escapeHTML(sug.text)}</p>
            <div style="display:flex; gap:8px; flex-wrap:wrap;">
              <button type="button" class="btn btn-secondary btn-sm" data-suggestion-index="${idx}">
                ${escapeHTML(sug.actionLabel)}
              </button>
              <button type="button" class="btn btn-ghost btn-sm" data-ignore-suggestion="${escapeHTML(sug.key)}">
                Ignorar
              </button>
            </div>
          </article>
        `
    )
    .join("");
}

function renderCalendarInto(containerId, titleId) {
  const container = document.getElementById(containerId);
  const titleEl = document.getElementById(titleId);
  if (!container || !titleEl) return;

  const refDate = state.calendarDate;
  const todayISO = toISODate(new Date());

  document.querySelectorAll("[data-cal-mode]").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.calMode === state.calendarMode);
  });

  if (state.calendarMode === "month") {
    titleEl.textContent = refDate.toLocaleDateString("pt-BR", {
      month: "long",
      year: "numeric"
    });

    const firstOfMonth = new Date(refDate.getFullYear(), refDate.getMonth(), 1);
    const startDay = addDays(firstOfMonth, -firstOfMonth.getDay());
    const lastOfMonth = new Date(refDate.getFullYear(), refDate.getMonth() + 1, 0);
    const totalCells = Math.ceil((firstOfMonth.getDay() + lastOfMonth.getDate()) / 7) * 7;

    const headersHTML = WEEKDAYS_SHORT.map((d) => `<div class="cal-weekday-head">${d}</div>`).join("");
    let cellsHTML = "";

    for (let i = 0; i < totalCells; i++) {
      const cellDate = addDays(startDay, i);
      const iso = toISODate(cellDate);
      const isOutside = cellDate.getMonth() !== refDate.getMonth();
      const isToday = iso === todayISO;
      const dayTasks = getCalendarTasksForDate(iso);
      const pendingDay = dayTasks.filter((t) => !t.completed);
      const pendingMins = pendingDay.reduce((sum, t) => sum + (Number(t.duration) || 45), 0);
      const isOverloaded = pendingDay.length >= 3 || pendingMins >= 240;

      const chipsHTML = dayTasks
        .slice(0, 2)
        .map((task) => {
          const catMeta = getCategoryMeta(task.category);
          const cls = ["cal-event-chip"];
          if (isTaskOverdue(task)) cls.push("is-overdue");
          if (task.completed) cls.push("is-completed");
          const icon = task.completed ? "✓" : (TYPE_ICONS[task.type] || "•");
          const gmailMark = task.source === "gmail" ? "📧 " : "";
          return `
              <button type="button" class="${cls.join(" ")}" style="--cat-color: ${escapeHTML(catMeta.color)}" data-cal-task="${task.id}" title="${escapeHTML(task.title)} (${escapeHTML(task.time)})">
                ${icon} ${escapeHTML(task.title)}
              <button type="button" class="${cls.join(" ")}" style="--cat-color: ${escapeHTML(catMeta.color)}" data-cal-task="${task.id}" title="${escapeHTML(task.title)} (${escapeHTML(task.time)})${task.source === "gmail" ? " • Importado do Gmail" : ""}">
                ${gmailMark}${icon} ${escapeHTML(task.title)}
              </button>
            `;
        })
        .join("");

      const hiddenCount = dayTasks.length - 2;

      cellsHTML += `
          <div class="cal-day-cell ${isOutside ? "is-outside" : ""} ${isToday ? "is-today" : ""} ${isOverloaded ? "is-overloaded" : ""}" data-cal-date="${iso}">
            <div class="cal-day-top">
              <span class="cal-day-num">${cellDate.getDate()}</span>
              ${isOverloaded ? `<span class="cal-overload-tag" title="Dia com alta carga (${pendingDay.length} pendentes)">⚡ ${pendingDay.length}</span>` : ""}
              <button type="button" class="cal-add-mini" data-cal-add="${iso}" title="Adicionar em ${formatDateBR(iso)}" aria-label="Adicionar">+</button>
            </div>
            <div class="cal-events-stack">
              ${chipsHTML}
              ${hiddenCount > 0 ? `<button type="button" class="btn-link-subtle cal-more-label" data-jump-day="${iso}">+${hiddenCount} mais</button>` : ""}
            </div>
          </div>
        `;
    }

    container.innerHTML = `<div class="cal-month-grid">${headersHTML}${cellsHTML}</div>`;
    return;
  }

  if (state.calendarMode === "week") {
    const weekStart = addDays(refDate, -refDate.getDay());
    const weekEnd = addDays(weekStart, 6);
    titleEl.textContent = `${formatDateBR(toISODate(weekStart))} — ${formatDateBR(toISODate(weekEnd))}`;

    let colsHTML = "";
    for (let i = 0; i < 7; i++) {
      const dayDate = addDays(weekStart, i);
      const iso = toISODate(dayDate);
      const isToday = iso === todayISO;
      const dayTasks = getCalendarTasksForDate(iso);
      const pendingDay = dayTasks.filter((t) => !t.completed);
      const totalMins = pendingDay.reduce((sum, t) => sum + (Number(t.duration) || 45), 0);
      const isOverloaded = pendingDay.length >= 3 || totalMins >= 240;

      const cardsHTML =
        dayTasks.length === 0
          ? `<p class="card-subtitle">Dia livre</p>`
          : dayTasks
            .map((task) => {
              const catMeta = getCategoryMeta(task.category);
              const cls = ["cal-week-card"];
              if (isTaskOverdue(task)) cls.push("is-overdue");
              if (task.completed) cls.push("is-completed");
              return `
                    <button type="button" class="${cls.join(" ")}" style="--cat-color: ${escapeHTML(catMeta.color)}" data-cal-task="${task.id}">
                      <span class="cal-week-time">${TYPE_ICONS[task.type] || "•"} ${escapeHTML(task.time)} • ${escapeHTML(catMeta.label)}</span>
                      <span class="cal-week-time">${task.source === "gmail" ? "📧 " : ""}${TYPE_ICONS[task.type] || "•"} ${escapeHTML(task.time)} • ${escapeHTML(catMeta.label)}</span>
                      <span class="cal-week-title">${escapeHTML(task.title)}</span>
                    </button>
                  `;
            })
            .join("");

      colsHTML += `
          <div class="cal-week-col ${isToday ? "is-today" : ""} ${isOverloaded ? "is-overloaded" : ""}" data-cal-date="${iso}">
            <div class="cal-week-head">
              <div>
                <strong>${WEEKDAYS_SHORT[i]} ${isOverloaded ? "⚡" : ""}</strong>
                <div class="cal-week-date">${dayDate.getDate()}/${String(dayDate.getMonth() + 1).padStart(2, "0")}</div>
              </div>
              <button type="button" class="icon-btn-sm" data-cal-add="${iso}" title="Adicionar tarefa">+</button>
            </div>
            <div class="cal-week-summary">${pendingDay.length} pend. • ${formatDurationLabel(totalMins)}</div>
            <div class="cal-week-events">${cardsHTML}</div>
          </div>
        `;
    }

    container.innerHTML = `<div class="cal-week-grid">${colsHTML}</div>`;
    return;
  }

  // Modo Dia
  const dayISO = toISODate(refDate);
  titleEl.textContent = refDate.toLocaleDateString("pt-BR", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric"
  });

  const dayTasks = getCalendarTasksForDate(dayISO);
  const totalMins = dayTasks.filter((t) => !t.completed).reduce((s, t) => s + (Number(t.duration) || 45), 0);
  const listHTML =
    dayTasks.length === 0
      ? `
          <div class="empty-state">
            <strong>Dia livre!</strong>
            <p>Nenhuma atividade cadastrada para ${formatDateBR(dayISO)}.</p>
          </div>
        `
      : `<div class="tasks-list">${dayTasks.map((t) => renderTaskRowHTML(t)).join("")}</div>`;

  container.innerHTML = `
      <div class="cal-day-view">
        <div class="cal-day-header-box">
          <h3>Agenda de ${formatDateBR(dayISO)} • ${dayTasks.length} atividade(s) (${formatDurationLabel(totalMins)} pendentes)</h3>
          <button type="button" class="btn btn-primary btn-sm" data-cal-add="${dayISO}">+ Adicionar neste dia</button>
        </div>
        ${listHTML}
      </div>
    `;
}

/* ==================== PAINEL DE TAREFAS ==================== */

function renderTasksPanel() {
  const total = state.tasks.length;
  const pending = state.tasks.filter((t) => !t.completed).length;
  const dueSoon = state.tasks.filter((t) => isTaskDueSoon(t, 72)).length;
  const overdue = state.tasks.filter((t) => isTaskOverdue(t)).length;
  const completed = state.tasks.filter((t) => t.completed).length;

  const pills = [
    { key: "all", label: `Todas (${total})` },
    { key: "pending", label: `Pendentes (${pending})` },
    { key: "due-soon", label: `Próximas 72h (${dueSoon})` },
    { key: "overdue", label: `Em atraso (${overdue})` },
    { key: "completed", label: `Concluídas (${completed})` }
  ];

  document.getElementById("tasks-status-pills").innerHTML = pills
    .map(
      (pill) => `
          <button type="button" class="status-pill ${state.taskFilters.status === pill.key ? "active" : ""}" data-status-pill="${pill.key}">
            ${pill.label}
          </button>
        `
    )
    .join("");

  const tasks = getFilteredAndSortedTasks(state.taskFilters);
  const container = document.getElementById("tasks-list-container");

  if (tasks.length === 0) {
    container.innerHTML = `
        <div class="empty-state">
          <strong>Nenhuma tarefa encontrada</strong>
          <p>Ajuste os filtros ou clique em "Nova Tarefa" para cadastrar uma atividade.</p>
        </div>
      `;
    return;
  }

  container.innerHTML = tasks.map((t) => renderTaskRowHTML(t)).join("");
}

/* ==================== PRIORIDADES & PRÉVIA AO VIVO ==================== */

function updatePriorityPreview() {
  const title = document.getElementById("pe-title").value.trim() || "Entrega de Projeto / Prova";
  const startDate = document.getElementById("pe-start-date").value;
  const date = document.getElementById("pe-date").value || toISODate(new Date());
  const time = document.getElementById("pe-time").value || "19:00";
  const duration = Number(document.getElementById("pe-duration").value) || 60;
  const category = document.getElementById("pe-category").value || "estudos";
  const type = document.getElementById("pe-type").value || "Prova";
  const prio = state.priorityFormSelected;
  const catMeta = getCategoryMeta(category);

  document.getElementById("pe-live-preview").innerHTML = `
      <div style="display:flex; gap:6px; flex-wrap:wrap;">
        <span class="badge badge-prio-${prio}">Prioridade ${PRIORITY_META[prio].label}</span>
        <span class="badge badge-cat" style="--cat-color: ${escapeHTML(catMeta.color)}">${escapeHTML(catMeta.label)}</span>
        <span class="badge badge-type">${TYPE_ICONS[type] || "•"} ${escapeHTML(type)}</span>
      </div>
      <h4>${escapeHTML(title)}</h4>
      <div class="preview-event-meta">
        ${startDate ? `<span>Início: ${formatDateBR(startDate)}</span>` : ""}
        <span>Prazo: ${formatDateBR(date)} às ${escapeHTML(time)}</span>
        <span>Duração estimada: ${formatDurationLabel(duration)}</span>
      </div>
    `;
}

function renderPrioritiesView() {
  const dateInput = document.getElementById("pe-date");
  const startInput = document.getElementById("pe-start-date");
  if (!dateInput.value) dateInput.value = toISODate(new Date());
  if (!startInput.value) startInput.value = toISODate(new Date());

  updatePriorityPreview();

  const urgentTasks = state.tasks
    .filter((t) => !t.completed && (isTaskOverdue(t) || isTaskDueSoon(t, 72) || t.priority === "alta"))
    .sort((a, b) => computeTaskUrgencyScore(b) - computeTaskUrgencyScore(a));

  const urgentContainer = document.getElementById("priorities-urgent-list");
  if (urgentTasks.length === 0) {
    urgentContainer.innerHTML = `
        <div class="empty-state">
          <strong>Nenhum prazo crítico!</strong>
          <p>Você está com suas atividades prioritárias e prazos próximos em dia.</p>
        </div>
      `;
  } else {
    urgentContainer.innerHTML = urgentTasks
      .slice(0, 6)
      .map((t) => renderTaskRowHTML(t))
      .join("");
  }
}

/* ==================== ESTATÍSTICAS, GRÁFICOS & ROTINA ==================== */

function renderStatsCharts() {
  const weeklyEl = document.getElementById("weekly-chart");
  const monthlyEl = document.getElementById("monthly-chart");
  if (!weeklyEl || !monthlyEl) return;

  const today = new Date();
  const completedTasks = state.tasks.filter((t) => t.completed);

  // 1. Últimos 7 dias
  const weeklyData = [];
  for (let i = 6; i >= 0; i--) {
    const d = addDays(today, -i);
    const iso = toISODate(d);
    const count = completedTasks.filter((t) => {
      const compDay = t.completedAt ? t.completedAt.slice(0, 10) : t.date;
      return compDay === iso;
    }).length;
    weeklyData.push({
      label: i === 0 ? "Hoje" : WEEKDAYS_SHORT[d.getDay()],
      count
    });
  }

  const maxWeekly = Math.max(1, ...weeklyData.map((d) => d.count));
  const totalWeekly = weeklyData.reduce((s, d) => s + d.count, 0);
  document.getElementById("weekly-chart-total").textContent = `${totalWeekly} na semana`;

  weeklyEl.innerHTML = weeklyData
    .map((d) => {
      const pct = d.count === 0 ? 4 : Math.max(12, Math.round((d.count / maxWeekly) * 100));
      return `
          <div class="bar-col">
            <span class="bar-value">${d.count}</span>
            <div class="bar-track"><div class="bar-fill" style="height: ${pct}%"></div></div>
            <span class="bar-label">${d.label}</span>
          </div>
        `;
    })
    .join("");

  // 2. Últimas 4 semanas
  const monthlyData = [];
  for (let w = 3; w >= 0; w--) {
    const endD = addDays(today, -w * 7);
    const startD = addDays(endD, -6);
    const startISO = toISODate(startD);
    const endISO = toISODate(endD);

    const count = completedTasks.filter((t) => {
      const compDay = t.completedAt ? t.completedAt.slice(0, 10) : t.date;
      return compDay >= startISO && compDay <= endISO;
    }).length;

    monthlyData.push({
      label: w === 0 ? "Esta sem." : `Sem. -${w}`,
      count
    });
  }

  const maxMonthly = Math.max(1, ...monthlyData.map((d) => d.count));
  const totalMonthly = monthlyData.reduce((s, d) => s + d.count, 0);
  document.getElementById("monthly-chart-total").textContent = `${totalMonthly} nos últimos 28d`;

  monthlyEl.innerHTML = monthlyData
    .map((d) => {
      const pct = d.count === 0 ? 4 : Math.max(12, Math.round((d.count / maxMonthly) * 100));
      return `
          <div class="bar-col">
            <span class="bar-value">${d.count}</span>
            <div class="bar-track"><div class="bar-fill is-monthly" style="height: ${pct}%"></div></div>
            <span class="bar-label">${d.label}</span>
          </div>
        `;
    })
    .join("");
}

function renderStatsView() {
  const total = state.tasks.length;
  const completed = state.tasks.filter((t) => t.completed);
  const pending = state.tasks.filter((t) => !t.completed);
  const overdue = state.tasks.filter((t) => isTaskOverdue(t));
  const productivity = total === 0 ? 0 : Math.round((completed.length / total) * 100);

  const pendingMins = pending.reduce((s, t) => s + (Number(t.duration) || 45), 0);
  const completedMins = completed.reduce((s, t) => s + (Number(t.duration) || 45), 0);

  document.getElementById("kpi-pending").textContent = pending.length;
  document.getElementById("kpi-pending-hours").textContent = `${formatDurationLabel(pendingMins)} planejados`;
  document.getElementById("kpi-completed").textContent = completed.length;
  document.getElementById("kpi-completed-hours").textContent = `${formatDurationLabel(completedMins)} realizados`;
  document.getElementById("kpi-overdue").textContent = overdue.length;
  document.getElementById("kpi-productivity").textContent = `${productivity}%`;
  document.getElementById("kpi-overdue-sub").textContent =
    overdue.length === 0 ? "Tudo sob controle" : "Para reorganizar";

  renderStatsCharts();

  const ring = document.getElementById("productivity-ring");
  ring.style.background = `conic-gradient(var(--primary) ${productivity}%, var(--border) ${productivity}% 100%)`;
  document.getElementById("ring-percent").textContent = `${productivity}%`;

  let tip = "Comece concluindo uma atividade rápida para ganhar ritmo hoje.";
  if (total === 0) tip = "Cadastre suas primeiras atividades para acompanhar sua produtividade.";
  else if (productivity >= 75) tip = "Excelente consistência! Suas metas estão muito bem encaminhadas.";
  else if (productivity >= 40) tip = "Bom avanço! Priorize as atividades mais urgentes primeiro.";
  document.getElementById("productivity-message").textContent = tip;

  document.getElementById("category-breakdown").innerHTML = Object.keys(state.categories)
    .map((catKey) => {
      const meta = getCategoryMeta(catKey);
      const catTasks = state.tasks.filter((t) => t.category === catKey);
      const catDone = catTasks.filter((t) => t.completed).length;
      const pct = catTasks.length === 0 ? 0 : Math.round((catDone / catTasks.length) * 100);
      return `
          <div class="cat-progress-row">
            <div class="cat-progress-head">
              <span>${escapeHTML(meta.label)}</span>
              <span>${catDone}/${catTasks.length} concluídas (${pct}%)</span>
            </div>
            <div class="cat-progress-track">
              <div class="cat-progress-fill fill-cat" style="width: ${pct}%; --cat-color: ${escapeHTML(meta.color)}"></div>
            </div>
          </div>
        `;
    })
    .join("");

  const suggestions = buildSmartSuggestions();
  document.getElementById("smart-suggestions-list").innerHTML = suggestions
    .map(
      (sug, idx) => `
          <article class="suggestion-card ${sug.warning ? "is-warning" : ""}">
            <div class="suggestion-top">
              <strong>${escapeHTML(sug.title)}</strong>
              <span class="badge ${sug.warning ? "badge-overdue" : "badge-primary"}">${escapeHTML(sug.badge)}</span>
            </div>
            <p>${escapeHTML(sug.text)}</p>
            <div>
              <button type="button" class="btn btn-secondary btn-sm" data-suggestion-index="${idx}">
                ${escapeHTML(sug.actionLabel)}
              </button>
            </div>
          </article>
        `
    )
    .join("");

  const routineEl = document.getElementById("routine-blocks-list");
  if (state.routine.length === 0) {
    routineEl.innerHTML = `
        <div class="empty-state">
          <strong>Sem blocos cadastrados</strong>
          <p>Adicione seus horários disponíveis para receber sugestões personalizadas.</p>
        </div>
      `;
  } else {
    routineEl.innerHTML = state.routine
      .map(
        (block) => `
            <div class="routine-item">
              <div class="routine-item-info">
                <strong>${escapeHTML(block.label)}</strong>
                <span>${escapeHTML(block.period)} • ${escapeHTML(block.start)} às ${escapeHTML(block.end)} • ${escapeHTML(getCategoryMeta(block.category).label)}</span>
              </div>
              <button type="button" class="icon-btn-sm delete" data-delete-routine="${block.id}" aria-label="Remover bloco">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                  <polyline points="3 6 5 6 21 6"></polyline>
                  <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"></path>
                </svg>
              </button>
            </div>
          `
      )
      .join("");
  }
}

function renderSettingsView() {
  if (!state.user) return;
  document.getElementById("set-name").value = state.user.name;
  document.getElementById("set-course").value = state.user.course || "";
  document.getElementById("set-email").value = state.user.email;

  const notifPrefs = state.preferences?.notifications || createDefaultPreferences().notifications;
  document.getElementById("set-notif-enabled").checked = Boolean(notifPrefs.enabled);
  document.getElementById("set-notif-lead").value = String(notifPrefs.leadMinutes || 60);
  document.getElementById("set-notif-upcoming").checked = Boolean(notifPrefs.types?.upcoming);
  document.getElementById("set-notif-exams").checked = Boolean(notifPrefs.types?.examsAndWorks);
  document.getElementById("set-notif-overdue").checked = Boolean(notifPrefs.types?.overdue);
  updateNotificationStatusUI();
  updateSettingsGmailSummary();
}

/* ==================== ANIMAÇÃO E INTERAÇÃO COM O PET ==================== */

function triggerPetAnimation(animType) {
  const slots = [
    document.getElementById("home-pet-slot"),
    document.getElementById("pet-stage-slot"),
    document.getElementById("sidebar-pet-slot")
  ];

  slots.forEach((slot) => {
    if (!slot) return;
    const svg = slot.querySelector(".pet-svg");
    if (!svg) return;

    if (animType === "roar") {
      svg.classList.remove("pet-anim-roar", "pet-anim-jump");
      void svg.offsetWidth;
      svg.classList.add("pet-anim-roar");
      setTimeout(() => svg.classList.remove("pet-anim-roar"), 800);
    } else if (animType === "jump") {
      svg.classList.remove("pet-anim-roar", "pet-anim-jump");
      void svg.offsetWidth;
      svg.classList.add("pet-anim-jump");
      setTimeout(() => svg.classList.remove("pet-anim-jump"), 650);
    }
  });
}

function triggerPetRoar() {
  if (!state.pet) return;
  const petInfo = getActivePetInfo();
  playDinoRoarSound(petInfo.speciesId);
  triggerPetAnimation("roar");

  const roarTextMap = {
    rex: "ROOOAAAR! 🦖🔥",
    tricera: "GRROOOAR! 🛡️🌿",
    estego: "BRROOOM! ✨📘",
    ptero: "SKREEE-AAARGH! 🦅⚡"
  };

  const slots = [document.getElementById("home-pet-slot"), document.getElementById("pet-stage-slot")];
  slots.forEach((slot) => {
    if (!slot) return;
    const wave = document.createElement("div");
    wave.className = "roar-soundwave";
    wave.textContent = roarTextMap[petInfo.speciesId] || "ROOOAAAR! 🦖";
    slot.appendChild(wave);
    setTimeout(() => wave.remove(), 950);
  });

  awardPetXP(2, `${petInfo.nickname} deu um rugido poderoso! (+2 XP)`);
  renderAll();
}

function triggerPetPetting() {
  if (!state.pet) return;
  const petInfo = getActivePetInfo();
  triggerPetAnimation("jump");
  awardPetXP(1, `Você fez carinho em ${petInfo.nickname}! (+1 XP)`);
  renderAll();
}

function triggerPetFeeding() {
  if (!state.pet) return;
  const petInfo = getActivePetInfo();
  triggerPetAnimation("jump");
  awardPetXP(3, `Você alimentou ${petInfo.nickname}! (+3 XP)`);
  renderAll();
}

/* ==================== ATUALIZAÇÃO DINÂMICA DE CATEGORIAS ==================== */

function populateCategorySelects() {
  const selects = [
    document.getElementById("task-category"),
    document.getElementById("pe-category"),
    document.getElementById("cal-category-filter"),
    document.getElementById("filter-category"),
    document.getElementById("routine-category")
      document.getElementById("routine-category"),
    document.getElementById("gsug-category")
  ];

  const currentCategories = Object.values(state.categories);

  const legendEl = document.getElementById("sidebar-category-legend");
  if (legendEl) {
    legendEl.innerHTML = currentCategories
      .map(
        (c) => `
          <li><span class="dot dot-cat" style="--cat-color: ${escapeHTML(c.color)}"></span> ${escapeHTML(c.label)}</li>
        `
      )
      .join("");
  }

  selects.forEach((sel) => {
    if (!sel) return;
    const prevVal = sel.value;
    const isFilter = sel.id === "cal-category-filter" || sel.id === "filter-category";

    let optionsHTML = isFilter ? `<option value="all">Todas as categorias</option>` : "";
    optionsHTML += currentCategories
      .map((c) => `<option value="${escapeHTML(c.id)}">${escapeHTML(c.label)}</option>`)
      .join("");

    sel.innerHTML = optionsHTML;
    if (prevVal && (prevVal === "all" || currentCategories.some((c) => c.id === prevVal))) {
      sel.value = prevVal;
    }
  });

  const catListEl = document.getElementById("settings-categories-list");
  if (catListEl) {
    const protectedIds = new Set(["estudos", "trabalhos", "provas", "projetos", "pessoal", "outros"]);
    catListEl.innerHTML = currentCategories
      .map(
        (c) => `
          <div class="cat-item-row">
            <div class="cat-item-left">
              <span class="cat-color-picker-dot" style="background: ${escapeHTML(c.color)}"></span>
              <strong>${escapeHTML(c.label)}</strong>
            </div>
            ${!protectedIds.has(c.id)
            ? `<button class="icon-btn-sm delete" type="button" data-delete-cat="${escapeHTML(c.id)}" title="Excluir categoria" aria-label="Excluir categoria ${escapeHTML(c.label)}">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <polyline points="3 6 5 6 21 6"></polyline>
                    <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"></path>
                  </svg>
                </button>`
            : `<span style="font-size:0.75rem; color:var(--text-muted);">Padrão</span>`}
          </div>
        `
      )
      .join("");
  }
}

function renderAll() {
  if (!state.user) return;
  populateCategorySelects();
  evaluateSpeciesUnlocks();
  savePet();
  updateHeaderAndProfile();
  renderHome();
  renderCalendarSmartPanel();
  renderCalendarInto("full-calendar-container", "full-cal-title");
  renderTasksPanel();
  renderPrioritiesView();
  renderStatsView();
  renderPetView();
  renderGmailView();
  renderSettingsView();
}

/* ==================== NAVEGAÇÃO & SIDEBAR MOBILE ==================== */

function switchView(viewName) {
  state.activeView = viewName;
  document.querySelectorAll(".view-section").forEach((sec) => {
    sec.classList.toggle("active", sec.id === `view-${viewName}`);
  });
  document.querySelectorAll(".nav-item").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.view === viewName);
  });
  closeMobileSidebar();
  renderAll();
}

function openMobileSidebar() {
  document.getElementById("sidebar").classList.add("open");
  document.getElementById("sidebar-backdrop").classList.add("open");
}

function closeMobileSidebar() {
  document.getElementById("sidebar").classList.remove("open");
  document.getElementById("sidebar-backdrop").classList.remove("open");
}

/* ==================== MODAIS CRUD ==================== */

function openTaskModal(options = {}) {
  const modal = document.getElementById("task-modal");
  document.getElementById("task-form").reset();
  populateCategorySelects();
  const deleteBtn = document.getElementById("btn-delete-from-modal");
  const titleHeading = document.getElementById("task-modal-title");
  const originBox = document.getElementById("task-gmail-origin-box");
  const originMeta = document.getElementById("task-gmail-origin-meta");
  const originLoc = document.getElementById("task-gmail-origin-location");
  activeTaskOriginForModal = null;
  if (originBox) originBox.classList.add("hidden");
  if (originLoc) originLoc.classList.add("hidden");

  if (options.taskId) {
    const task = state.tasks.find((t) => t.id === options.taskId);
    if (!task) return;

    titleHeading.textContent = "Editar Tarefa";
    document.getElementById("task-id").value = task.id;
    document.getElementById("task-title").value = task.title;
    document.getElementById("task-description").value = task.description || "";
    document.getElementById("task-start-date").value = task.startDate || task.date;
    document.getElementById("task-date").value = task.date;
    document.getElementById("task-time").value = task.time;
    document.getElementById("task-category").value = state.categories[task.category] ? task.category : "outros";
    document.getElementById("task-priority").value = task.priority;
    document.getElementById("task-type").value = task.type || "Tarefa";
    document.getElementById("task-duration").value = task.duration || 45;
    deleteBtn.classList.remove("hidden");

    if (task.source === "gmail" && task.gmailMeta && originBox) {
      activeTaskOriginForModal = task.gmailMeta.emailOrigin || {
        messageId: task.gmailMeta.messageId,
        subject: task.gmailMeta.subject,
        from: task.gmailMeta.from,
        sentAt: task.gmailMeta.sentAt,
        snippet: task.gmailMeta.snippet,
        gmailUrl: task.gmailMeta.gmailUrl
      };
      const sentLabel = task.gmailMeta.sentAt ? new Date(task.gmailMeta.sentAt).toLocaleString("pt-BR") : "";
      originMeta.textContent = `De: ${task.gmailMeta.from || "Gmail"} • Assunto: ${task.gmailMeta.subject || "E-mail"}${sentLabel ? ` • ${sentLabel}` : ""}`;
      if (task.gmailMeta.locationOrLink && originLoc) {
        const loc = task.gmailMeta.locationOrLink;
        if (/^https?:\/\//i.test(loc)) {
          originLoc.innerHTML = `Link da reunião/evento: <a href="${escapeHTML(loc)}" target="_blank" rel="noopener noreferrer" class="btn-link-subtle">${escapeHTML(loc)}</a>`;
        } else {
          originLoc.textContent = `Local: ${loc}`;
        }
        originLoc.classList.remove("hidden");
      }
      originBox.classList.remove("hidden");
    }
  } else {
    titleHeading.textContent = "Nova Tarefa";
    const defaultDate = options.date || toISODate(new Date());
    document.getElementById("task-id").value = "";
    document.getElementById("task-start-date").value = toISODate(new Date());
    document.getElementById("task-date").value = defaultDate;
    document.getElementById("task-time").value = options.time || "19:00";
    document.getElementById("task-category").value = options.category || (Object.keys(state.categories)[0] || "estudos");
    document.getElementById("task-priority").value = options.priority || "media";
    document.getElementById("task-type").value = options.type || "Tarefa";
    document.getElementById("task-duration").value = 45;
    deleteBtn.classList.add("hidden");
  }

  modal.classList.remove("hidden");
  setTimeout(() => document.getElementById("task-title").focus(), 40);
}

function closeTaskModal() {
  document.getElementById("task-modal").classList.add("hidden");
}

function handleTaskFormSubmit(event) {
  event.preventDefault();
  const id = document.getElementById("task-id").value;
  const dueDate = document.getElementById("task-date").value;
  let startDate = document.getElementById("task-start-date").value || dueDate;
  if (startDate > dueDate) {
    startDate = dueDate;
  }

  const payload = {
    title: document.getElementById("task-title").value.trim(),
    description: document.getElementById("task-description").value.trim(),
    startDate,
    date: dueDate,
    time: document.getElementById("task-time").value,
    category: document.getElementById("task-category").value,
    priority: document.getElementById("task-priority").value,
    type: document.getElementById("task-type").value,
    duration: Math.max(10, Number(document.getElementById("task-duration").value) || 45)
  };

  if (!payload.title || !payload.date || !payload.time) {
    showToast("Preencha nome, prazo de entrega e horário.", "warning");
    return;
  }

  if (id) {
    const idx = state.tasks.findIndex((t) => t.id === id);
    if (idx !== -1) {
      state.tasks[idx] = { ...state.tasks[idx], ...payload };
      saveTasks();
      closeTaskModal();
      renderAll();
      showToast("Atividade atualizada!", "info");
    }
    return;
  }

  state.tasks.push({
    id: generateId("task"),
    ...payload,
    completed: false,
    completedAt: null,
    xpAwarded: 0
  });
  saveTasks();
  closeTaskModal();
  awardPetXP(5, "Atividade cadastrada! (+5 XP para seu Dino)");
  renderAll();
  runReminderCheck(false);
}

function toggleTaskCompletion(taskId) {
  const task = state.tasks.find((t) => t.id === taskId);
  if (!task) return;

  const nextState = !task.completed;

  if (nextState) {
    const wasOverdue = isTaskOverdue(task);
    let earned = wasOverdue ? 20 : 30; // Positivo mesmo se atrasada!
    if (!wasOverdue) {
      if (task.priority === "alta") earned += 15;
      else if (task.priority === "media") earned += 10;
      else earned += 5;
    }

    const streakBonus = updateStreakOnCompletion();
    earned += streakBonus;

    task.completed = true;
    task.completedAt = new Date().toISOString();
    task.xpAwarded = earned;
    saveTasks();

    const bonusText = streakBonus > 0 ? ` (inclui +${streakBonus} XP de sequência!)` : "";
    awardPetXP(
      earned,
      wasOverdue
        ? `Atividade concluída! (+${earned} XP)${bonusText}`
        : `Entrega no prazo! (+${earned} XP)${bonusText}`
    );

    sendSystemNotification(
      "Atividade Concluída! 🎯",
      `Você concluiu "${task.title}" e ${getActivePetInfo().nickname} ganhou +${earned} XP!`
    );

    triggerPetAnimation("jump");
  } else {
    const rollback = task.xpAwarded || 0;
    task.completed = false;
    task.completedAt = null;
    task.xpAwarded = 0;
    saveTasks();

    if (rollback > 0) {
      awardPetXP(-rollback, `Tarefa reaberta (-${rollback} XP).`);
    } else {
      showToast("Tarefa marcada como pendente.", "info");
    }
  }

  renderAll();
}

function deleteTask(taskId) {
  const task = state.tasks.find((t) => t.id === taskId);
  if (!task) return;
  if (!window.confirm(`Deseja excluir "${task.title}"?`)) return;

  state.tasks = state.tasks.filter((t) => t.id !== taskId);
  saveTasks();
  closeTaskModal();
  renderAll();
  showToast("Atividade excluída.", "info");
}

function openRoutineModal() {
  document.getElementById("routine-form").reset();
  populateCategorySelects();
  document.getElementById("routine-start").value = "19:00";
  document.getElementById("routine-end").value = "20:30";
  document.getElementById("routine-modal").classList.remove("hidden");
}

function closeRoutineModal() {
  document.getElementById("routine-modal").classList.add("hidden");
}

function handleRoutineFormSubmit(event) {
  event.preventDefault();
  const label = document.getElementById("routine-label").value.trim();
  const period = document.getElementById("routine-period").value;
  const category = document.getElementById("routine-category").value;
  const start = document.getElementById("routine-start").value;
  const end = document.getElementById("routine-end").value;

  if (!label || !start || !end) return;
  state.routine.push({ id: generateId("rot"), label, period, category, start, end });
  saveRoutine();
  closeRoutineModal();
  renderAll();
  showToast("Bloco de rotina adicionado!", "success");
}

function handleSuggestionAction(index) {
  const sug = buildSmartSuggestions()[index];
  if (!sug) return;

  if (sug.actionType === "move-today" && sug.id) {
    const task = state.tasks.find((t) => t.id === sug.id);
    if (task) {
      task.date = toISODate(new Date());
      task.time = "21:30";
      saveTasks();
      renderAll();
      showToast(`"${task.title}" reagendada para hoje!`, "success");
    }
    return;
  }

  if (sug.actionType === "move-to-date" && sug.id && sug.targetDate) {
    const task = state.tasks.find((t) => t.id === sug.id);
    if (task) {
      task.date = sug.targetDate;
      saveTasks();
      renderAll();
      showToast(`"${task.title}" movida para ${formatDateBR(sug.targetDate)}!`, "success");
    }
    return;
  }

  if (sug.actionType === "open-task" && sug.id) {
    openTaskModal({ taskId: sug.id });
    return;
  }

  if (sug.actionType === "new-personal") {
    openTaskModal({ category: "pessoal", type: "Compromisso", priority: "baixa" });
    return;
  }

  if (sug.actionType === "new-study") {
    openTaskModal({ category: Object.keys(state.categories)[0] || "estudos", type: "Estudo", priority: "media" });
  }
}

/* ==================== INTEGRAÇÃO GMAIL IA & OAUTH 2.0 ==================== */

function getGmailErrorGuidance(err) {
  const code = err?.code || "GMAIL_ERROR";
  const msg = err?.message || "Erro desconhecido na integração com o Gmail.";
  if (code === "FILE_PROTOCOL") {
    return {
      code,
      severity: "danger",
      message: `${msg} Execute via servidor local (ex.: http://localhost:8080) e cadastre essa origem no Google Cloud.`,
      actionLabel: "Ver guia OAuth",
      actionType: "open-config"
    };
  }
  if (code === "MISSING_CLIENT_ID" || code === "MISSING_BACKEND") {
    return {
      code,
      severity: "info",
      message: msg,
      actionLabel: "Configurar credenciais",
      actionType: "open-config"
    };
  }
  if (code === "PERMISSION_REVOKED" || code === "TOKEN_EXPIRED" || code === "SCOPE_DENIED") {
    return {
      code,
      severity: "danger",
      message: msg,
      actionLabel: "Reconectar Gmail",
      actionType: "reconnect"
    };
  }
  if (code === "API_NOT_ENABLED") {
    return {
      code,
      severity: "danger",
      message: "A Gmail API precisa ser ativada no projeto do Google Cloud Console vinculado ao seu Client ID.",
      actionLabel: "Ver instruções",
      actionType: "open-config"
    };
  }
  return {
    code,
    severity: "warning",
    message: msg,
    actionLabel: "Tentar novamente",
    actionType: "sync"
  };
}

function updateSettingsGmailSummary() {
  const textEl = document.getElementById("settings-gmail-status-text");
  const btnEl = document.getElementById("btn-settings-connect-gmail");
  if (!textEl || !btnEl || !state.gmail) return;

  const g = state.gmail;
  const hasToken = window.OrganizaGmailService?.hasValidAccessToken(state.user?.id);

  if (g.connected && hasToken) {
    textEl.textContent = `Conectado como ${g.connectedEmail} • Última sincronização: ${g.lastSyncAt ? new Date(g.lastSyncAt).toLocaleString("pt-BR") : "agora"}`;
    btnEl.textContent = "Sincronizar Gmail";
  } else if (g.connected && !hasToken) {
    textEl.textContent = `Conta vinculada (${g.connectedEmail}) — sessão temporária expirada, clique para reconectar.`;
    btnEl.textContent = "Reconectar Gmail";
  } else {
    textEl.textContent = "Nenhuma conta Gmail vinculada a este perfil.";
    btnEl.textContent = "Conectar Gmail";
  }
}

function renderGmailView() {
  if (!state.user || !state.gmail) return;
  const g = state.gmail;
  const hasToken = window.OrganizaGmailService?.hasValidAccessToken(state.user.id);
  const effectiveConnected = g.connected && hasToken;

  const statusBadge = document.getElementById("gmail-status-badge");
  const subtitle = document.getElementById("gmail-account-subtitle");
  const pillsEl = document.getElementById("gmail-meta-pills");
  const btnConnect = document.getElementById("btn-gmail-connect");
  const btnSync = document.getElementById("btn-gmail-sync");
  const btnDisconnect = document.getElementById("btn-gmail-disconnect");
  const errorBanner = document.getElementById("gmail-error-banner");

  if (!statusBadge) return;

  if (effectiveConnected) {
    statusBadge.className = "badge badge-connected";
    statusBadge.textContent = "Conectado";
    subtitle.textContent = `Conta autorizada: ${g.connectedEmail}. Monitorando novos e-mails com leitura exclusiva da sua conta Organiza+.`;
    btnConnect.classList.add("hidden");
    btnSync.classList.remove("hidden");
    btnSync.disabled = gmailSyncInFlight;
    btnSync.textContent = gmailSyncInFlight ? "Sincronizando..." : "Sincronizar agora";
    btnDisconnect.classList.remove("hidden");
  } else if (g.status === "revoked") {
    statusBadge.className = "badge badge-overdue";
    statusBadge.textContent = "Permissão revogada";
    subtitle.textContent = `O acesso ao Gmail (${g.connectedEmail || "conta Google"}) foi revogado ou negado. Reconecte quando desejar.`;
    btnConnect.classList.remove("hidden");
    btnConnect.textContent = "Reconectar Gmail";
    btnSync.classList.add("hidden");
    btnDisconnect.classList.remove("hidden");
  } else if (g.connected && !hasToken) {
    statusBadge.className = "badge badge-due-soon";
    statusBadge.textContent = "Sessão expirada";
    subtitle.textContent = `Conta vinculada: ${g.connectedEmail}. Por segurança, o token temporário expirou — reconecte com 1 clique via Google OAuth.`;
    btnConnect.classList.remove("hidden");
    btnConnect.textContent = "Reconectar Gmail";
    btnSync.classList.add("hidden");
    btnDisconnect.classList.remove("hidden");
  } else {
    statusBadge.className = "badge badge-type";
    statusBadge.textContent = "Desconectado";
    subtitle.textContent = "Conecte sua conta Google via OAuth 2.0 oficial para transformar e-mails em tarefas e compromissos no calendário.";
    btnConnect.classList.remove("hidden");
    btnConnect.textContent = "Conectar Gmail";
    btnSync.classList.add("hidden");
    btnDisconnect.classList.add("hidden");
  }

  const modeLabel = g.connectionMode === "backend" ? "OAuth Backend Seguro" : "Google OAuth Direto (GIS)";
  const aiLabel = g.config?.geminiApiKey || (g.connectionMode === "backend" && g.config?.useBackendAI)
    ? "IA: Gemini + Contexto de Agenda"
    : "IA: Motor Contextual PT-BR";

  pillsEl.innerHTML = `
      <span class="badge badge-type">${escapeHTML(modeLabel)}</span>
      <span class="badge badge-gmail">${escapeHTML(aiLabel)}</span>
      ${g.grantedScope ? `<span class="badge badge-type">Escopo: Somente leitura</span>` : ""}
    `;

  // Banner de erro ou orientação
  if (g.lastError && g.lastError.message) {
    errorBanner.className = `gmail-alert-banner ${g.lastError.severity === "danger" ? "is-danger" : g.lastError.severity === "info" ? "is-info" : ""}`;
    errorBanner.innerHTML = `
        <span><strong>Atenção:</strong> ${escapeHTML(g.lastError.message)}</span>
        ${g.lastError.actionLabel ? `<button type="button" class="btn btn-secondary btn-sm" data-gmail-banner-action="${escapeHTML(g.lastError.actionType || "open-config")}">${escapeHTML(g.lastError.actionLabel)}</button>` : ""}
      `;
    errorBanner.classList.remove("hidden");
  } else if (!g.connected && window.OrganizaGmailService?.isFileProtocol()) {
    errorBanner.className = "gmail-alert-banner is-info";
    errorBanner.innerHTML = `
        <span><strong>Aviso de ambiente:</strong> Você abriu via <code>file://</code>. Para usar o Google OAuth 2.0 real, sirva esta pasta em <code>http://localhost:8080</code>. Você ainda pode testar a interpretação de IA abaixo!</span>
        <button type="button" class="btn btn-secondary btn-sm" data-gmail-banner-action="open-config">Ver requisitos</button>
      `;
    errorBanner.classList.remove("hidden");
  } else {
    errorBanner.classList.add("hidden");
  }

  // KPIs
  const importedTasks = state.tasks.filter((t) => t.source === "gmail");
  document.getElementById("gmail-kpi-analyzed").textContent = g.stats?.analyzedEmails || 0;
  document.getElementById("gmail-kpi-identified").textContent = g.stats?.identifiedActivities || 0;
  document.getElementById("gmail-kpi-pending").textContent = g.suggestions.length;
  document.getElementById("gmail-kpi-imported").textContent = importedTasks.length;
  document.getElementById("gmail-kpi-last-sync").textContent = g.lastSyncAt
    ? `Última sinc.: ${new Date(g.lastSyncAt).toLocaleString("pt-BR")}`
    : "Nenhuma sincronização ainda";

  // Controles laterais
  document.getElementById("gmail-poll-interval").value = String(g.config?.pollIntervalMinutes ?? 5);
  const autoCb = document.getElementById("gmail-auto-import-enabled");
  autoCb.checked = Boolean(g.config?.autoImportEnabled);
  const allowedSet = new Set(g.config?.autoImportTypes || []);
  document.querySelectorAll(".gmail-auto-type-cb").forEach((cb) => {
    cb.checked = allowedSet.has(cb.value);
    cb.disabled = !autoCb.checked;
  });

  // Botão confirmar todas completas
  const completeSuggestions = g.suggestions.filter((s) => !s.requiresConfirmation && s.intent === "create");
  const confirmAllBtn = document.getElementById("btn-gmail-confirm-all");
  confirmAllBtn.classList.toggle("hidden", completeSuggestions.length < 2);
  if (completeSuggestions.length >= 2) {
    confirmAllBtn.textContent = `Confirmar completas (${completeSuggestions.length})`;
  }

  // Lista de sugestões aguardando confirmação
  const sugContainer = document.getElementById("gmail-suggestions-list");
  if (g.suggestions.length === 0) {
    sugContainer.innerHTML = `
        <div class="empty-state">
          <strong>Nenhuma sugestão pendente</strong>
          <p>${effectiveConnected ? "Clique em \"Sincronizar agora\" para verificar novos e-mails ou aguarde a próxima verificação automática." : "Conecte sua conta Gmail ou use o testador ao lado para ver como a IA interpreta e-mails e sugere prioridades."}</p>
        </div>
      `;
  } else {
    const cats = Object.values(state.categories);
    sugContainer.innerHTML = g.suggestions
      .map((sug) => {
        const catOptions = cats
          .map((c) => `<option value="${escapeHTML(c.id)}" ${c.id === sug.category ? "selected" : ""}>${escapeHTML(c.label)}</option>`)
          .join("");

        const intentBadge =
          sug.intent === "cancel"
            ? `<span class="badge badge-overdue">Cancelamento detectado</span>`
            : sug.intent === "update"
              ? `<span class="badge badge-due-soon">Alteração detectada</span>`
              : `<span class="badge badge-gmail">${escapeHTML(sug.eventRole || sug.type)}</span>`;

        const cardCls = ["gmail-sug-card"];
        if (sug.isIncomplete || sug.isAmbiguous) cardCls.push("is-incomplete");
        if (sug.intent === "update") cardCls.push("is-update");
        if (sug.intent === "cancel") cardCls.push("is-cancel");

        const warnParts = [];
        if (sug.isIncomplete && sug.missingFields?.length) {
          warnParts.push(`Informações ausentes: ${sug.missingFields.join(", ")} (confirme ou edite antes de salvar).`);
        }
        if (sug.isAmbiguous && sug.ambiguityReason) {
          warnParts.push(sug.ambiguityReason);
        }
        if (sug.possibleDuplicate && sug.matchedTask) {
          warnParts.push(`Possível duplicata de "${sug.matchedTask.title}" (${formatDateBR(sug.matchedTask.date)}).`);
        }
        if ((sug.intent === "update" || sug.intent === "cancel") && sug.matchedTask) {
          warnParts.push(`Corresponde à tarefa existente: "${sug.matchedTask.title}" (${formatDateBR(sug.matchedTask.date)}).`);
        }

        const sentStr = sug.emailOrigin?.sentAt ? new Date(sug.emailOrigin.sentAt).toLocaleString("pt-BR") : "Data não informada";
        const confirmBtnLabel =
          sug.intent === "cancel"
            ? "Confirmar Cancelamento"
            : sug.intent === "update" && sug.matchedTask
              ? "Atualizar no Calendário"
              : "Confirmar e Adicionar";

        return `
            <article class="${cardCls.join(" ")}" data-gsug-card="${escapeHTML(sug.suggestionId)}">
              <div class="gmail-sug-head">
                <div class="gmail-sug-badges">
                  ${intentBadge}
                  <span class="badge badge-type">${escapeHTML(sug.classification || "Comunicado")}</span>
                  <span class="badge badge-prio-${escapeHTML(sug.priority)}">Prioridade ${PRIORITY_META[sug.priority]?.label || "Média"}</span>
                  ${sug.requiresConfirmation ? `<span class="badge badge-due-soon">Requer confirmação</span>` : ""}
                </div>
              </div>

              <h4 class="gmail-sug-title">${TYPE_ICONS[sug.type] || "•"} ${escapeHTML(sug.title)}</h4>
              ${sug.description ? `<p class="gmail-sug-desc">${escapeHTML(sug.description)}</p>` : ""}

              <div class="gmail-sug-details">
                <span><strong>Data:</strong> ${sug.date ? formatDateBR(sug.date) : "⚠️ Não informada"}</span>
                <span><strong>Horário:</strong> ${sug.time ? escapeHTML(sug.time) : "⚠️ Não informado"}</span>
                <span><strong>Duração:</strong> ~${formatDurationLabel(sug.duration)}</span>
                ${sug.responsible ? `<span><strong>Responsável:</strong> ${escapeHTML(sug.responsible)}</span>` : ""}
                ${sug.locationOrLink ? `<span><strong>Local/Link:</strong> ${/^https?:\/\//i.test(sug.locationOrLink) ? `<a href="${escapeHTML(sug.locationOrLink)}" target="_blank" rel="noopener noreferrer" class="btn-link-subtle">Abrir link ↗</a>` : escapeHTML(sug.locationOrLink)}</span>` : ""}
              </div>

              ${warnParts.length > 0 ? `<div class="gmail-alert-banner">${escapeHTML(warnParts.join(" "))}</div>` : ""}

              <div class="gmail-sug-controls">
                <div>
                  <label>Categoria no Organiza+</label>
                  <select class="select-input" data-gsug-cat="${escapeHTML(sug.suggestionId)}">
                    ${catOptions}
                  </select>
                </div>
                <div>
                  <label>Prioridade (editável)</label>
                  <select class="select-input" data-gsug-prio="${escapeHTML(sug.suggestionId)}">
                    <option value="alta" ${sug.priority === "alta" ? "selected" : ""}>Alta prioridade</option>
                    <option value="media" ${sug.priority === "media" ? "selected" : ""}>Média prioridade</option>
                    <option value="baixa" ${sug.priority === "baixa" ? "selected" : ""}>Baixa prioridade</option>
                  </select>
                </div>
              </div>

              <div class="gmail-priority-reason">
                <strong>Análise da IA:</strong> ${escapeHTML(sug.priorityReason || "Classificação baseada no prazo e contexto da sua agenda.")}
              </div>

              <div class="gmail-origin-box">
                <div class="gmail-origin-top">
                  <span><strong>Origem:</strong> ${escapeHTML(sug.emailOrigin?.from || sug.responsible || "Gmail")} • <em>${escapeHTML(sug.emailOrigin?.subject || "")}</em> (${escapeHTML(sentStr)})</span>
                  <button type="button" class="btn-link-subtle" data-gsug-view-email="${escapeHTML(sug.suggestionId)}">Ver e-mail original</button>
                </div>
                ${sug.emailOrigin?.snippet ? `<p class="gmail-origin-snippet">“${escapeHTML(sug.emailOrigin.snippet)}”</p>` : ""}
              </div>

              <div class="gmail-sug-actions">
                <button type="button" class="btn btn-ghost btn-sm" data-gsug-ignore="${escapeHTML(sug.suggestionId)}">Ignorar</button>
                <button type="button" class="btn btn-secondary btn-sm" data-gsug-edit="${escapeHTML(sug.suggestionId)}">Editar antes de salvar</button>
                <button type="button" class="btn ${sug.intent === "cancel" ? "btn-danger-ghost" : "btn-primary"} btn-sm" data-gsug-confirm="${escapeHTML(sug.suggestionId)}">${confirmBtnLabel}</button>
              </div>
            </article>
          `;
      })
      .join("");
  }

  // Lista de tarefas importadas já no calendário
  const importedContainer = document.getElementById("gmail-imported-list");
  if (importedTasks.length === 0) {
    importedContainer.innerHTML = `
        <div class="empty-state">
          <strong>Nenhuma atividade importada ainda</strong>
          <p>Quando você confirmar sugestões do Gmail, elas aparecerão aqui e diretamente no seu calendário.</p>
        </div>
      `;
  } else {
    importedContainer.innerHTML = importedTasks
      .slice()
      .sort((a, b) => parseTaskDateTime(a).getTime() - parseTaskDateTime(b).getTime())
      .slice(0, 12)
      .map((t) => renderTaskRowHTML(t))
      .join("");
  }

  updateSettingsGmailSummary();
}

function startGmailPolling() {
  stopGmailPolling();
  if (!state.user || !state.gmail || !state.gmail.connected) return;
  const mins = Number(state.gmail.config?.pollIntervalMinutes) || 0;
  if (mins <= 0) return;

  gmailPollIntervalId = setInterval(() => {
    if (state.user && state.gmail?.connected && window.OrganizaGmailService?.hasValidAccessToken(state.user.id)) {
      syncGmailEmails({ silent: true });
    }
  }, mins * 60 * 1000);
}

function stopGmailPolling() {
  if (gmailPollIntervalId) {
    clearInterval(gmailPollIntervalId);
    gmailPollIntervalId = null;
  }
}

function syncGmailStatusOnSessionStart() {
  if (!state.user || !state.gmail) return;
  const hasToken = window.OrganizaGmailService?.hasValidAccessToken(state.user.id);
  if (state.gmail.connected && !hasToken) {
    state.gmail.status = "expired";
    saveGmailState();
  } else if (state.gmail.connected && hasToken) {
    state.gmail.status = "connected";
    startGmailPolling();
    // Sincronização silenciosa ao retomar sessão com token ativo
    setTimeout(() => {
      if (state.user && state.gmail?.connected) {
        syncGmailEmails({ silent: true });
      }
    }, 1200);
  }
  updateSettingsGmailSummary();
}

async function handleConnectGmailClick() {
  if (!state.user || !window.OrganizaGmailService) return;
  const g = state.gmail;
  g.lastError = null;

  try {
    let conn;
    if (g.connectionMode === "backend") {
      conn = await window.OrganizaGmailService.connectViaBackend({
        userId: state.user.id,
        backendUrl: g.config?.backendUrl
      });
    } else {
      conn = await window.OrganizaGmailService.connectViaGIS({
        userId: state.user.id,
        clientId: g.config?.clientId,
        loginHint: g.connectedEmail || state.user.email
      });
    }

    g.connected = true;
    g.connectedEmail = conn.email || g.connectedEmail;
    g.grantedScope = conn.scope || "";
    g.status = "connected";
    g.lastError = null;
    if (!g.lastHistoryId && conn.historyId) {
      g.lastHistoryId = conn.historyId;
    }

    saveGmailState();
    startGmailPolling();
    renderAll();
    showToast(`Gmail conectado: ${g.connectedEmail}! Sincronizando e-mails...`, "success");
    await syncGmailEmails({ silent: false });
  } catch (err) {
    if (err.code === "SCOPE_DENIED") {
      g.status = "revoked";
    }
    g.lastError = getGmailErrorGuidance(err);
    saveGmailState();
    renderAll();
    showToast(err.message, "warning");
    if (err.code === "MISSING_CLIENT_ID" || err.code === "MISSING_BACKEND") {
      openGmailConfigModal();
    }
  }
}

async function handleDisconnectGmailClick() {
  if (!state.user || !state.gmail || !window.OrganizaGmailService) return;
  if (!window.confirm("Desconectar e revogar o acesso do Organiza+ ao seu Gmail? As tarefas já adicionadas ao calendário serão mantidas.")) {
    return;
  }

  await window.OrganizaGmailService.disconnectAndRevoke({
    userId: state.user.id,
    useBackend: state.gmail.connectionMode === "backend",
    backendUrl: state.gmail.config?.backendUrl
  });

  stopGmailPolling();
  state.gmail.connected = false;
  state.gmail.status = "disconnected";
  state.gmail.connectedEmail = "";
  state.gmail.grantedScope = "";
  state.gmail.lastHistoryId = null;
  state.gmail.lastError = null;
  saveGmailState();
  renderAll();
  showToast("Gmail desconectado e acesso revogado com segurança.", "info");
}

function applyExtractedActivitiesToGmailState(activities, emailMessageId) {
  const g = state.gmail;
  let addedSuggestions = 0;
  let autoAddedTasks = 0;
  const autoEnabled = Boolean(g.config?.autoImportEnabled);
  const allowedAutoTypes = new Set(g.config?.autoImportTypes || []);

  activities.forEach((act) => {
    g.stats.identifiedActivities = (g.stats.identifiedActivities || 0) + 1;

    const canAutoImport =
      autoEnabled &&
      act.intent === "create" &&
      !act.requiresConfirmation &&
      act.date &&
      act.time &&
      allowedAutoTypes.has(act.type);

    if (canAutoImport) {
      addGmailActivityToCalendar(act);
      autoAddedTasks += 1;
      return;
    }

    // Evitar sugestão duplicada na fila
    const dup = g.suggestions.some(
      (s) =>
        s.messageId === act.messageId &&
        s.title === act.title &&
        s.date === act.date &&
        s.eventRole === act.eventRole
    );
    if (!dup) {
      g.suggestions.unshift(act);
      addedSuggestions += 1;
    }
  });

  if (emailMessageId && !g.processedMessageIds.includes(emailMessageId)) {
    g.processedMessageIds.push(emailMessageId);
    if (g.processedMessageIds.length > 300) {
      g.processedMessageIds = g.processedMessageIds.slice(-300);
    }
  }

  return { addedSuggestions, autoAddedTasks };
}

async function syncGmailEmails({ silent = false } = {}) {
  if (!state.user || !state.gmail || !window.OrganizaGmailService || !window.OrganizaGmailAI) return;
  if (gmailSyncInFlight) return;

  const g = state.gmail;
  if (!g.connected) {
    if (!silent) showToast("Conecte sua conta Gmail primeiro.", "warning");
    return;
  }

  gmailSyncInFlight = true;
  renderGmailView();

  try {
    const fetchRes = await window.OrganizaGmailService.fetchRecentMessages({
      userId: state.user.id,
      lastHistoryId: g.lastHistoryId,
      processedIds: g.processedMessageIds,
      maxResults: 15,
      useBackend: g.connectionMode === "backend",
      backendUrl: g.config?.backendUrl
    });

    const context = {
      todayISO: toISODate(new Date()),
      nowISO: new Date().toISOString(),
      categories: state.categories,
      existingTasks: state.tasks,
      routine: state.routine,
      aiConfig: {
        geminiApiKey: g.config?.geminiApiKey,
        backendUrl: g.config?.backendUrl,
        useBackendAI: g.connectionMode === "backend" && g.config?.useBackendAI
      }
    };

    let totalSuggestions = 0;
    let totalAutoImported = 0;

    for (const msg of fetchRes.messages || []) {
      if (g.processedMessageIds.includes(msg.messageId)) continue;
      g.stats.analyzedEmails = (g.stats.analyzedEmails || 0) + 1;

      const interpretation = await window.OrganizaGmailAI.interpretEmailWithAI(msg, context);
      if (interpretation.isRelevant && interpretation.activities.length > 0) {
        const res = applyExtractedActivitiesToGmailState(interpretation.activities, msg.messageId);
        totalSuggestions += res.addedSuggestions;
        totalAutoImported += res.autoAddedTasks;
      } else if (msg.messageId) {
        g.processedMessageIds.push(msg.messageId);
      }
    }

    if (fetchRes.latestHistoryId) {
      g.lastHistoryId = fetchRes.latestHistoryId;
    }
    if (fetchRes.emailAddress) {
      g.connectedEmail = fetchRes.emailAddress;
    }
    g.lastSyncAt = new Date().toISOString();
    g.status = "connected";
    g.lastError = null;
    saveGmailState();
    renderAll();

    if (totalSuggestions > 0 || totalAutoImported > 0) {
      const msgText = `Gmail sincronizado: ${totalSuggestions} sugestão(ões) aguardando revisão e ${totalAutoImported} cadastrada(s) automaticamente.`;
      showToast(msgText, "success");
      sendSystemNotification("Novas atividades identificadas no Gmail 📧", msgText);
    } else if (!silent) {
      showToast("Sincronização concluída! Nenhuma nova atividade pendente encontrada.", "info");
    }
  } catch (err) {
    if (err.code === "PERMISSION_REVOKED" || err.code === "SCOPE_DENIED") {
      g.status = "revoked";
    } else if (err.code === "TOKEN_EXPIRED") {
      g.status = "expired";
    }
    g.lastError = getGmailErrorGuidance(err);
    saveGmailState();
    renderAll();
    if (!silent) {
      showToast(err.message, "warning");
    }
  } finally {
    gmailSyncInFlight = false;
    renderGmailView();
  }
}

function addGmailActivityToCalendar(act, overrides = null) {
  const data = overrides ? { ...act, ...overrides } : act;
  const dueDate = data.date || toISODate(new Date());
  let startDate = data.startDate || toISODate(new Date());
  if (startDate > dueDate) startDate = dueDate;
  const time = data.time || "19:00";

  state.tasks.push({
    id: generateId("task"),
    title: String(data.title || "Atividade do Gmail").trim().slice(0, 90),
    description: String(data.description || "").trim().slice(0, 300),
    startDate,
    date: dueDate,
    time,
    category: state.categories[data.category] ? data.category : "outros",
    priority: PRIORITY_META[data.priority] ? data.priority : "media",
    type: data.type || "Tarefa",
    duration: Math.max(10, Number(data.duration) || 60),
    completed: false,
    completedAt: null,
    xpAwarded: 0,
    source: "gmail",
    gmailMeta: {
      messageId: data.messageId || null,
      threadId: data.threadId || null,
      subject: data.emailOrigin?.subject || "",
      from: data.emailOrigin?.from || data.responsible || "",
      sentAt: data.emailOrigin?.sentAt || null,
      snippet: data.emailOrigin?.snippet || "",
      gmailUrl: data.emailOrigin?.gmailUrl || null,
      locationOrLink: data.locationOrLink || null,
      classification: data.classification || null,
      eventRole: data.eventRole || null,
      priorityReason: data.priorityReason || null,
      emailOrigin: data.emailOrigin || null
    }
  });
  saveTasks();
  awardPetXP(5, `Atividade do Gmail adicionada ao calendário! (+5 XP)`);
}

function confirmGmailSuggestion(suggestionId, overrides = null) {
  if (!state.gmail) return;
  const idx = state.gmail.suggestions.findIndex((s) => s.suggestionId === suggestionId);
  if (idx === -1) return;

  const sug = state.gmail.suggestions[idx];
  const merged = overrides ? { ...sug, ...overrides } : sug;

  if (merged.intent === "cancel" && merged.matchedTask) {
    const targetIdx = state.tasks.findIndex((t) => t.id === merged.matchedTask.id);
    if (targetIdx !== -1) {
      const removed = state.tasks[targetIdx];
      state.tasks.splice(targetIdx, 1);
      saveTasks();
      showToast(`Atividade "${removed.title}" cancelada e removida do calendário.`, "info");
    }
    state.gmail.suggestions.splice(idx, 1);
    saveGmailState();
    renderAll();
    return;
  }

  if (merged.intent === "update" && merged.matchedTask) {
    const existing = state.tasks.find((t) => t.id === merged.matchedTask.id);
    if (existing) {
      if (merged.date) existing.date = merged.date;
      if (merged.time) existing.time = merged.time;
      if (merged.description) existing.description = merged.description;
      if (merged.priority && PRIORITY_META[merged.priority]) existing.priority = merged.priority;
      if (merged.category && state.categories[merged.category]) existing.category = merged.category;
      if (existing.gmailMeta) {
        existing.gmailMeta.lastEmailUpdatedAt = new Date().toISOString();
        if (merged.locationOrLink) existing.gmailMeta.locationOrLink = merged.locationOrLink;
      }
      saveTasks();
      state.gmail.suggestions.splice(idx, 1);
      saveGmailState();
      renderAll();
      showToast(`"${existing.title}" atualizada no calendário conforme o e-mail!`, "success");
      return;
    }
  }

  if (!merged.date || !merged.time) {
    openGmailSuggestionModal(suggestionId);
    showToast("Defina a data e o horário ausentes antes de adicionar ao calendário.", "warning");
    return;
  }

  addGmailActivityToCalendar(merged);
  state.gmail.suggestions.splice(idx, 1);
  saveGmailState();
  renderAll();
  runReminderCheck(false);
}

function ignoreGmailSuggestion(suggestionId) {
  if (!state.gmail) return;
  state.gmail.suggestions = state.gmail.suggestions.filter((s) => s.suggestionId !== suggestionId);
  saveGmailState();
  renderAll();
  showToast("Sugestão ignorada.", "info");
}

function openGmailSuggestionModal(suggestionId) {
  if (!state.gmail) return;
  const sug = state.gmail.suggestions.find((s) => s.suggestionId === suggestionId);
  if (!sug) return;

  populateCategorySelects();
  document.getElementById("gsug-id").value = sug.suggestionId;
  document.getElementById("gsug-title").value = sug.title || "";
  document.getElementById("gsug-desc").value = sug.description || "";
  document.getElementById("gsug-start-date").value = sug.startDate || toISODate(new Date());
  document.getElementById("gsug-date").value = sug.date || toISODate(new Date());
  document.getElementById("gsug-time").value = sug.time || "19:00";
  document.getElementById("gsug-duration").value = sug.duration || 60;
  document.getElementById("gsug-category").value = state.categories[sug.category] ? sug.category : "outros";
  document.getElementById("gsug-priority").value = sug.priority || "media";
  document.getElementById("gsug-type").value = sug.type || "Tarefa";
  document.getElementById("gsug-location").value = sug.locationOrLink || "";

  const warnBox = document.getElementById("gsug-warning-box");
  const warns = [];
  if (sug.isIncomplete && sug.missingFields?.length) {
    warns.push(`Campos não informados no e-mail (${sug.missingFields.join(", ")}): revise os valores preenchidos antes de confirmar.`);
  }
  if (sug.ambiguityReason) warns.push(sug.ambiguityReason);
  if (sug.possibleDuplicate && sug.matchedTask) {
    warns.push(`Possível duplicata de "${sug.matchedTask.title}" (${formatDateBR(sug.matchedTask.date)}).`);
  }
  if (warns.length > 0) {
    warnBox.textContent = warns.join(" ");
    warnBox.classList.remove("hidden");
  } else {
    warnBox.classList.add("hidden");
  }

  document.getElementById("gsug-ai-reason").innerHTML = `<strong>Motivo da prioridade:</strong> ${escapeHTML(sug.priorityReason || "")}`;
  document.getElementById("btn-gsug-submit").textContent =
    sug.intent === "cancel" ? "Confirmar Cancelamento" : sug.intent === "update" ? "Atualizar Tarefa" : "Confirmar no Calendário";

  document.getElementById("gmail-suggestion-modal").classList.remove("hidden");
}

function closeGmailSuggestionModal() {
  document.getElementById("gmail-suggestion-modal").classList.add("hidden");
}

async function openOriginalEmailModal(emailOrigin) {
  if (!emailOrigin) return;
  const modal = document.getElementById("gmail-original-modal");
  const subEl = document.getElementById("gmail-orig-subject");
  const fromEl = document.getElementById("gmail-orig-from");
  const dateEl = document.getElementById("gmail-orig-date");
  const bodyEl = document.getElementById("gmail-orig-body");
  const extLink = document.getElementById("gmail-orig-external-link");

  subEl.textContent = emailOrigin.subject || "(Sem assunto)";
  fromEl.textContent = `De: ${emailOrigin.from || "Remetente"}`;
  dateEl.textContent = emailOrigin.sentAt ? `Enviado em: ${new Date(emailOrigin.sentAt).toLocaleString("pt-BR")}` : "";
  bodyEl.textContent = emailOrigin.snippet || "Prévia indisponível.";

  if (emailOrigin.gmailUrl && emailOrigin.messageId && !String(emailOrigin.messageId).startsWith("test_")) {
    extLink.href = emailOrigin.gmailUrl;
    extLink.classList.remove("hidden");
  } else {
    extLink.classList.add("hidden");
  }

  modal.classList.remove("hidden");

  // Buscar corpo completo sob demanda se conectado (sem armazenar permanentemente)
  if (
    emailOrigin.messageId &&
    !String(emailOrigin.messageId).startsWith("test_") &&
    state.user &&
    window.OrganizaGmailService?.hasValidAccessToken(state.user.id)
  ) {
    bodyEl.textContent = "Carregando mensagem autorizada do Gmail...";
    try {
      const full = await window.OrganizaGmailService.fetchSingleMessage({
        userId: state.user.id,
        messageId: emailOrigin.messageId,
        useBackend: state.gmail?.connectionMode === "backend",
        backendUrl: state.gmail?.config?.backendUrl
      });
      bodyEl.textContent = full.bodyText || full.snippet || "(Sem conteúdo de texto)";
    } catch (e) {
      bodyEl.textContent = `${emailOrigin.snippet || ""}\n\n[Não foi possível buscar o corpo completo agora: ${e.message}]`;
    }
  }
}

function closeOriginalEmailModal() {
  document.getElementById("gmail-original-modal").classList.add("hidden");
}

function toggleGmailConfigModeFields() {
  const mode = document.getElementById("gcfg-mode").value;
  document.getElementById("gcfg-gis-group").classList.toggle("hidden", mode === "backend");
  document.getElementById("gcfg-backend-group").classList.toggle("hidden", mode !== "backend");
  document.getElementById("gcfg-backend-ai-row").classList.toggle("hidden", mode !== "backend");
}

function openGmailConfigModal() {
  if (!state.gmail) return;
  const g = state.gmail;
  document.getElementById("gcfg-mode").value = g.connectionMode || "gis";
  document.getElementById("gcfg-client-id").value = g.config?.clientId || "";
  document.getElementById("gcfg-backend-url").value = g.config?.backendUrl || "http://localhost:3001";
  document.getElementById("gcfg-gemini-key").value = g.config?.geminiApiKey || "";
  document.getElementById("gcfg-use-backend-ai").checked = Boolean(g.config?.useBackendAI);
  toggleGmailConfigModeFields();
  document.getElementById("gmail-config-modal").classList.remove("hidden");
}

function closeGmailConfigModal() {
  document.getElementById("gmail-config-modal").classList.add("hidden");
}

async function analyzeCustomEmailText(subject, bodyText) {
  if (!state.user || !state.gmail || !window.OrganizaGmailAI) return;
  const msgId = `test_${Date.now()}`;
  const fakeEmail = {
    messageId: msgId,
    threadId: `thr_${msgId}`,
    subject: subject || "E-mail para análise",
    from: "Professor / Remetente <contato@instituicao.edu.br>",
    fromName: "Remetente do E-mail",
    fromEmail: "contato@instituicao.edu.br",
    sentAt: new Date().toISOString(),
    labelIds: ["INBOX"],
    snippet: bodyText.slice(0, 220),
    bodyText
  };

  const g = state.gmail;
  const context = {
    todayISO: toISODate(new Date()),
    nowISO: new Date().toISOString(),
    categories: state.categories,
    existingTasks: state.tasks,
    routine: state.routine,
    aiConfig: {
      geminiApiKey: g.config?.geminiApiKey,
      backendUrl: g.config?.backendUrl,
      useBackendAI: g.connectionMode === "backend" && g.config?.useBackendAI
    }
  };

  g.stats.analyzedEmails = (g.stats.analyzedEmails || 0) + 1;
  const result = await window.OrganizaGmailAI.interpretEmailWithAI(fakeEmail, context);
  if (!result.isRelevant || result.activities.length === 0) {
    saveGmailState();
    renderGmailView();
    showToast(result.ignoreReason || "Nenhuma atividade identificável nesse texto.", "info");
    return;
  }

  const res = applyExtractedActivitiesToGmailState(result.activities, null);
  saveGmailState();
  renderAll();
  showToast(
    `IA identificou ${result.activities.length} atividade(s)! (${res.addedSuggestions} para revisar, ${res.autoAddedTasks} auto-cadastrada(s))`,
    "success"
  );
}

/* ==================== EVENTOS ==================== */

function bindEvents() {
  // Alternância Login / Cadastro
  document.getElementById("btn-show-register").addEventListener("click", () => {
    document.getElementById("auth-login-card").classList.add("hidden");
    document.getElementById("auth-register-card").classList.remove("hidden");
  });

  document.getElementById("btn-show-login").addEventListener("click", () => {
    document.getElementById("auth-register-card").classList.add("hidden");
    document.getElementById("auth-login-card").classList.remove("hidden");
  });

  document.getElementById("btn-demo-fill").addEventListener("click", () => {
    const users = loadUsers();
    const demo = users.find((u) => u.id === DEMO_USER_ID) || createDemoUserRecord();
    document.getElementById("login-email").value = demo.email;
    document.getElementById("login-password").value = "12345678";
    showToast("Credenciais de demonstração preenchidas!", "info");
  });

  document.getElementById("login-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const loginInput = document.getElementById("login-email").value.trim().toLowerCase();
    const password = document.getElementById("login-password").value;
    const remember = document.getElementById("login-remember").checked;

    const users = loadUsers();
    const matched = users.find((u) => {
      const matchesIdentifier =
        u.email.toLowerCase() === loginInput || u.name.toLowerCase() === loginInput;
      if (!matchesIdentifier) return false;
      return hashPassword(password, u.salt) === u.passwordHash;
    });

    if (!matched) {
      showToast("E-mail/usuário ou senha incorretos.", "warning");
      return;
    }

    showAppForUser(matched, remember);
    showToast(`Bem-vindo(a), ${matched.name.split(" ")[0]}!`, "success");
  });

  document.getElementById("register-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const name = document.getElementById("reg-name").value.trim();
    const course = document.getElementById("reg-course").value.trim() || "Organização Pessoal";
    const email = document.getElementById("reg-email").value.trim().toLowerCase();
    const pass = document.getElementById("reg-password").value;
    const confirm = document.getElementById("reg-password-confirm").value;

    if (name.length < 2) {
      showToast("Informe seu nome completo.", "warning");
      return;
    }
    if (pass.length < 6) {
      showToast("A senha deve ter no mínimo 6 caracteres.", "warning");
      return;
    }
    if (pass !== confirm) {
      showToast("As senhas não coincidem.", "warning");
      return;
    }

    const users = loadUsers();
    if (users.some((u) => u.email.toLowerCase() === email)) {
      showToast("Já existe uma conta cadastrada com este e-mail.", "warning");
      return;
    }

    const salt = generateSalt();
    const newUser = {
      id: generateId("usr"),
      name,
      course,
      email,
      salt,
      passwordHash: hashPassword(pass, salt),
      isDemo: false
    };

    users.push(newUser);
    saveUsers(users);

    // Criar ambiente 100% limpo e independente para o novo usuário
    localStorage.setItem(getUserDataKey(newUser.id), JSON.stringify(createEmptyUserData(false)));

    e.target.reset();
    showAppForUser(newUser, true);
    showToast("Conta criada com sucesso! Seu ambiente individual está pronto.", "success");
  });

  document.getElementById("btn-logout").addEventListener("click", logoutUser);
  document.getElementById("btn-topbar-logout").addEventListener("click", logoutUser);

  // Notificações
  document.getElementById("btn-request-notifications").addEventListener("click", requestNotificationPermission);
  document.getElementById("btn-enable-browser-notif").addEventListener("click", requestNotificationPermission);
  document.getElementById("btn-test-notif").addEventListener("click", () => runReminderCheck(true));

  const bindNotifPref = (elId, updater) => {
    const el = document.getElementById(elId);
    if (!el) return;
    el.addEventListener("change", (e) => {
      if (!state.user) return;
      updater(e.target);
      savePreferences();
      updateNotificationStatusUI();
      showToast("Preferência de lembretes salva!", "success");
    });
  };

  bindNotifPref("set-notif-enabled", (el) => {
    state.preferences.notifications.enabled = el.checked;
  });
  bindNotifPref("set-notif-lead", (el) => {
    state.preferences.notifications.leadMinutes = Number(el.value) || 60;
  });
  bindNotifPref("set-notif-upcoming", (el) => {
    state.preferences.notifications.types.upcoming = el.checked;
  });
  bindNotifPref("set-notif-exams", (el) => {
    state.preferences.notifications.types.examsAndWorks = el.checked;
  });
  bindNotifPref("set-notif-overdue", (el) => {
    state.preferences.notifications.types.overdue = el.checked;
  });

  // Interações com o Pet
  document.getElementById("btn-home-roar").addEventListener("click", triggerPetRoar);
  document.getElementById("btn-home-pet").addEventListener("click", triggerPetPetting);
  document.getElementById("btn-pet-roar").addEventListener("click", triggerPetRoar);
  document.getElementById("btn-pet-pet").addEventListener("click", triggerPetPetting);
  document.getElementById("btn-pet-feed").addEventListener("click", triggerPetFeeding);

  // Ativação por teclado nos habitats do pet
  ["home-pet-habitat", "pet-stage-slot"].forEach((id) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        triggerPetRoar();
      }
    });
  });

  // Adicionar Categoria Personalizada
  document.getElementById("btn-add-category").addEventListener("click", () => {
    const nameInput = document.getElementById("new-cat-name");
    const colorSelect = document.getElementById("new-cat-color");
    const name = nameInput.value.trim();
    if (!name) {
      showToast("Digite o nome da categoria.", "warning");
      return;
    }

    let catId = name
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, "_")
      .replace(/^_|_$/g, "");
    if (!catId) catId = generateId("cat");
    if (state.categories[catId]) {
      showToast("Já existe uma categoria com esse nome.", "warning");
      return;
    }

    const colorKey = colorSelect.value || "blue";
    state.categories[catId] = {
      id: catId,
      label: name,
      colorKey,
      color: CATEGORY_COLOR_HEX[colorKey] || "#64748b"
    };

    saveCategories(state.categories);
    nameInput.value = "";
    renderAll();
    showToast(`Categoria "${name}" criada para sua conta!`, "success");
  });

  // Navegação Sidebar e links rápidos
  document.querySelectorAll("[data-view]").forEach((btn) => {
    btn.addEventListener("click", () => switchView(btn.dataset.view));
  });
  document.querySelectorAll("[data-quick-view]").forEach((btn) => {
    btn.addEventListener("click", () => switchView(btn.dataset.quickView));
  });
  document.getElementById("brand-home-link").addEventListener("click", (e) => {
    e.preventDefault();
    switchView("home");
  });

  // Cliques nos KPIs rápidos do Início
  document.querySelectorAll("[data-home-filter]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const mode = btn.dataset.homeFilter;
      if (mode === "exams") {
        state.taskFilters.status = "pending";
        state.taskFilters.type = "Prova";
        document.getElementById("filter-status").value = "pending";
        document.getElementById("filter-type").value = "Prova";
      } else {
        state.taskFilters.status = mode;
        state.taskFilters.type = "all";
        document.getElementById("filter-status").value = mode;
        document.getElementById("filter-type").value = "all";
      }
      switchView("tasks");
    });
  });

  // Menu mobile
  document.getElementById("btn-open-sidebar").addEventListener("click", openMobileSidebar);
  document.getElementById("btn-close-sidebar").addEventListener("click", closeMobileSidebar);
  document.getElementById("sidebar-backdrop").addEventListener("click", closeMobileSidebar);

  // Busca rápida no topo
  document.getElementById("topbar-search-input").addEventListener("input", (e) => {
    state.taskFilters.search = e.target.value;
    document.getElementById("task-search").value = e.target.value;
    if (e.target.value.trim() && state.activeView !== "tasks") {
      switchView("tasks");
    } else {
      renderTasksPanel();
    }
  });

  // Tema Claro/Escuro (salvo por conta)
  const toggleTheme = () => {
    const nextDark = !document.body.classList.contains("theme-dark");
    applyTheme(nextDark, true);
  };
  document.getElementById("btn-theme-toggle").addEventListener("click", toggleTheme);
  document.getElementById("btn-theme-toggle-settings").addEventListener("click", toggleTheme);

  // Card do Dino
  document.getElementById("btn-dismiss-mascot").addEventListener("click", () => {
    state.preferences.mascotHidden = true;
    savePreferences();
    document.getElementById("mascot-reminder-card").classList.add("hidden");
    showToast("Card do Dino ocultado. Você pode reativá-lo em Configurações.", "info");
  });

  document.getElementById("btn-show-mascot-again").addEventListener("click", () => {
    state.preferences.mascotHidden = false;
    savePreferences();
    renderHome();
    showToast("Card do Dino reativado no Início!", "success");
  });

  document.getElementById("btn-rename-pet").addEventListener("click", () => {
    const petInfo = getActivePetInfo();
    const nextName = window.prompt("Escolha um apelido para o seu dinossauro:", petInfo.nickname);
    if (!nextName || !nextName.trim()) return;
    state.pet.speciesProgress[petInfo.speciesId].nickname = nextName.trim().slice(0, 24);
    savePet();
    renderAll();
    showToast("Nome do Dino atualizado!", "success");
  });

  document.getElementById("btn-claim-daily-bonus").addEventListener("click", () => {
    const todayISO = toISODate(new Date());
    if (state.pet.lastZeroOverdueClaimDate === todayISO) return;
    state.pet.lastZeroOverdueClaimDate = todayISO;
    savePet();
    awardPetXP(25, "Bônus diário de consistência resgatado! (+25 XP)");
    renderAll();
  });

  document.getElementById("btn-close-evo-modal").addEventListener("click", closeEvolutionModal);
  document.getElementById("btn-accept-evo").addEventListener("click", closeEvolutionModal);
  document.getElementById("evolution-modal").addEventListener("click", (e) => {
    if (e.target.id === "evolution-modal") closeEvolutionModal();
  });

  // Sino de lembretes
  const bellBtn = document.getElementById("btn-reminders");
  const bellDropdown = document.getElementById("reminder-dropdown");
  bellBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    const willOpen = bellDropdown.classList.contains("hidden");
    bellDropdown.classList.toggle("hidden", !willOpen);
    bellBtn.setAttribute("aria-expanded", String(willOpen));
  });
  document.getElementById("btn-go-priorities-bell").addEventListener("click", () => {
    bellDropdown.classList.add("hidden");
    switchView("priorities");
  });
  document.getElementById("btn-config-reminders-bell").addEventListener("click", () => {
    bellDropdown.classList.add("hidden");
    switchView("settings");
  });

  // Botões de criação e modais
  document.getElementById("btn-new-task-top").addEventListener("click", () => openTaskModal());
  document.querySelector("[data-quick-add-today]").addEventListener("click", () => {
    openTaskModal({ date: toISODate(new Date()) });
  });

  document.getElementById("btn-close-task-modal").addEventListener("click", closeTaskModal);
  document.getElementById("btn-cancel-task").addEventListener("click", closeTaskModal);
  document.getElementById("task-form").addEventListener("submit", handleTaskFormSubmit);
  document.getElementById("btn-delete-from-modal").addEventListener("click", () => {
    const id = document.getElementById("task-id").value;
    if (id) deleteTask(id);
  });

  document.getElementById("btn-add-routine").addEventListener("click", openRoutineModal);
  document.getElementById("btn-close-routine-modal").addEventListener("click", closeRoutineModal);
  document.getElementById("btn-cancel-routine").addEventListener("click", closeRoutineModal);
  document.getElementById("routine-form").addEventListener("submit", handleRoutineFormSubmit);

  document.getElementById("task-modal").addEventListener("click", (e) => {
    if (e.target.id === "task-modal") closeTaskModal();
  });
  document.getElementById("routine-modal").addEventListener("click", (e) => {
    if (e.target.id === "routine-modal") closeRoutineModal();
  });

  // Controles do Calendário
  document.querySelectorAll("[data-cal-mode]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.calendarMode = btn.dataset.calMode;
      renderHome();
      renderCalendarInto("full-calendar-container", "full-cal-title");
    });
  });

  document.querySelectorAll("[data-cal-nav]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const nav = btn.dataset.calNav;
      const d = state.calendarDate;
      if (nav === "today") {
        state.calendarDate = new Date();
      } else if (nav === "prev") {
        if (state.calendarMode === "month") state.calendarDate = new Date(d.getFullYear(), d.getMonth() - 1, 1);
        else if (state.calendarMode === "week") state.calendarDate = addDays(d, -7);
        else state.calendarDate = addDays(d, -1);
      } else if (nav === "next") {
        if (state.calendarMode === "month") state.calendarDate = new Date(d.getFullYear(), d.getMonth() + 1, 1);
        else if (state.calendarMode === "week") state.calendarDate = addDays(d, 7);
        else state.calendarDate = addDays(d, 1);
      }
      renderHome();
      renderCalendarInto("full-calendar-container", "full-cal-title");
    });
  });

  document.getElementById("cal-category-filter").addEventListener("change", (e) => {
    state.calendarCategory = e.target.value;
    renderHome();
    renderCalendarInto("full-calendar-container", "full-cal-title");
  });

  // Filtros de Tarefas
  document.getElementById("task-search").addEventListener("input", (e) => {
    state.taskFilters.search = e.target.value;
    renderTasksPanel();
  });
  document.getElementById("filter-status").addEventListener("change", (e) => {
    state.taskFilters.status = e.target.value;
    renderTasksPanel();
  });
  document.getElementById("filter-category").addEventListener("change", (e) => {
    state.taskFilters.category = e.target.value;
    renderTasksPanel();
  });
  document.getElementById("filter-priority").addEventListener("change", (e) => {
    state.taskFilters.priority = e.target.value;
    renderTasksPanel();
  });
  document.getElementById("filter-type").addEventListener("change", (e) => {
    state.taskFilters.type = e.target.value;
    renderTasksPanel();
  });
  document.getElementById("sort-tasks").addEventListener("change", (e) => {
    state.taskFilters.sort = e.target.value;
    renderTasksPanel();
  });

  // Formulário de Prioridades
  document.querySelectorAll("[data-pe-prio]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.priorityFormSelected = btn.dataset.pePrio;
      document.querySelectorAll("[data-pe-prio]").forEach((b) => {
        b.classList.toggle("active", b.dataset.pePrio === state.priorityFormSelected);
      });
      updatePriorityPreview();
    });
  });

  ["pe-title", "pe-start-date", "pe-date", "pe-time", "pe-duration", "pe-category", "pe-type", "pe-reminder"].forEach((id) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.addEventListener("input", updatePriorityPreview);
    el.addEventListener("change", updatePriorityPreview);
  });

  document.getElementById("priority-event-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const title = document.getElementById("pe-title").value.trim();
    const description = document.getElementById("pe-desc").value.trim();
    const date = document.getElementById("pe-date").value;
    let startDate = document.getElementById("pe-start-date").value || date;
    if (startDate > date) startDate = date;
    const time = document.getElementById("pe-time").value;
    const duration = Math.max(10, Number(document.getElementById("pe-duration").value) || 60);
    const category = document.getElementById("pe-category").value;
    const type = document.getElementById("pe-type").value || "Prova";
    const reminder = document.getElementById("pe-reminder").value;

    if (!title || !date || !time) {
      showToast("Preencha título, prazo e horário.", "warning");
      return;
    }

    const fullDesc =
      reminder && reminder !== "Seguir preferência da conta"
        ? description
          ? `${description} (Lembrete: ${reminder})`
          : `Lembrete: ${reminder}`
        : description;

    state.tasks.push({
      id: generateId("task"),
      title,
      description: fullDesc,
      startDate,
      date,
      time,
      category,
      priority: state.priorityFormSelected,
      type,
      duration,
      completed: false,
      completedAt: null,
      xpAwarded: 0
    });

    saveTasks();
    e.target.reset();
    document.getElementById("pe-start-date").value = toISODate(new Date());
    document.getElementById("pe-date").value = toISODate(new Date());
    document.getElementById("pe-time").value = "19:00";
    document.getElementById("pe-duration").value = "60";
    awardPetXP(5, "Evento prioritário salvo! (+5 XP)");
    renderAll();
    runReminderCheck(false);
  });

  // Configurações de perfil (atualiza também o cadastro do usuário no storage)
  document.getElementById("settings-profile-form").addEventListener("submit", (e) => {
    e.preventDefault();
    if (!state.user) return;
    const name = document.getElementById("set-name").value.trim();
    const course = document.getElementById("set-course").value.trim() || "Organização Pessoal";
    const email = document.getElementById("set-email").value.trim().toLowerCase();
    if (!name || !email) return;

    const users = loadUsers();
    const duplicate = users.some((u) => u.id !== state.user.id && u.email.toLowerCase() === email);
    if (duplicate) {
      showToast("Este e-mail já está em uso por outra conta.", "warning");
      return;
    }

    const idx = users.findIndex((u) => u.id === state.user.id);
    if (idx !== -1) {
      users[idx].name = name;
      users[idx].course = course;
      users[idx].email = email;
      saveUsers(users);
    }

    state.user = { ...state.user, name, course, email };
    renderAll();
    showToast("Perfil da conta atualizado!", "success");
  });

  document.getElementById("btn-reset-demo").addEventListener("click", () => {
    if (!state.user) return;
    if (!window.confirm("Deseja adicionar tarefas e blocos de rotina de exemplo nesta conta?")) return;
    state.tasks = [...state.tasks, ...createInitialDemoTasks()];
    if (state.routine.length === 0) {
      state.routine = createInitialDemoRoutine();
    }
    saveActiveUserData();
    renderAll();
    showToast("Atividades de exemplo adicionadas à sua conta!", "info");
  });

  document.getElementById("btn-clear-account-data").addEventListener("click", () => {
    if (!state.user) return;
    if (!window.confirm("Tem certeza que deseja zerar tarefas, rotina e progresso do Dino APENAS desta conta?")) return;
    const fresh = createEmptyUserData(false);
    fresh.preferences = state.preferences; // mantém tema e preferências de notificação
    state.tasks = fresh.tasks;
    state.routine = fresh.routine;
    state.pet = fresh.pet;
    state.categories = fresh.categories;
    saveActiveUserData();
    renderAll();
    showToast("Dados desta conta zerados com segurança.", "info");
  });

  // Delegação global de cliques
  document.addEventListener("click", (e) => {
    if (!e.target.closest(".reminder-wrapper")) {
      bellDropdown.classList.add("hidden");
      bellBtn.setAttribute("aria-expanded", "false");
    }

    const selectSpeciesBtn = e.target.closest("[data-select-species]");
    if (selectSpeciesBtn) {
      const spId = selectSpeciesBtn.dataset.selectSpecies;
      if (state.pet && state.pet.unlockedSpecies.includes(spId)) {
        state.pet.activeSpecies = spId;
        savePet();
        renderAll();
        showToast(`Companheiro alterado para ${PET_SPECIES[spId].name}!`, "success");
      }
      return;
    }

    const equipAccBtn = e.target.closest("[data-equip-acc]");
    if (equipAccBtn) {
      const accId = equipAccBtn.dataset.equipAcc;
      const acc = PET_ACCESSORIES[accId];
      const petInfo = getActivePetInfo();
      if (acc && petInfo.level >= acc.minLevel) {
        state.pet.equippedAccessory = state.pet.equippedAccessory === accId ? "none" : accId;
        savePet();
        renderAll();
        triggerPetAnimation("jump");
        showToast(
          state.pet.equippedAccessory === "none"
            ? "Acessório removido."
            : `${acc.name} equipado em ${petInfo.nickname}!`,
          "success"
        );
      } else if (acc) {
        showToast(`Desbloqueado no Nível ${acc.minLevel}!`, "warning");
      }
      return;
    }

    const deleteCatBtn = e.target.closest("[data-delete-cat]");
    if (deleteCatBtn) {
      const catId = deleteCatBtn.dataset.deleteCat;
      const protectedIds = new Set(["estudos", "trabalhos", "provas", "projetos", "pessoal", "outros"]);
      if (protectedIds.has(catId)) {
        showToast("Categorias padrão não podem ser excluídas.", "warning");
        return;
      }
      // Reatribuir tarefas e blocos desta categoria para "outros" antes de remover
      state.tasks.forEach((t) => {
        if (t.category === catId) t.category = "outros";
      });
      state.routine.forEach((r) => {
        if (r.category === catId) r.category = "outros";
      });
      if (state.calendarCategory === catId) state.calendarCategory = "all";
      if (state.taskFilters.category === catId) state.taskFilters.category = "all";

      delete state.categories[catId];
      saveActiveUserData();
      renderAll();
      showToast("Categoria removida. Tarefas movidas para 'Outros'.", "info");
      return;
    }

    const petSlotClick = e.target.closest(".pet-interactive-wrap");
    if (petSlotClick) {
      triggerPetRoar();
      return;
    }

    const actionBtn = e.target.closest("[data-action]");
    if (actionBtn) {
      const { action, id } = actionBtn.dataset;
      if (action === "toggle") toggleTaskCompletion(id);
      if (action === "edit") openTaskModal({ taskId: id });
      if (action === "delete") deleteTask(id);
      return;
    }

    const jumpDayBtn = e.target.closest("[data-jump-day]");
    if (jumpDayBtn) {
      e.stopPropagation();
      const [y, m, d] = jumpDayBtn.dataset.jumpDay.split("-").map(Number);
      state.calendarDate = new Date(y, m - 1, d);
      state.calendarMode = "day";
      renderHome();
      renderCalendarInto("full-calendar-container", "full-cal-title");
      return;
    }

    const calTaskBtn = e.target.closest("[data-cal-task]");
    if (calTaskBtn) {
      e.stopPropagation();
      openTaskModal({ taskId: calTaskBtn.dataset.calTask });
      return;
    }

    const calAddBtn = e.target.closest("[data-cal-add]");
    if (calAddBtn) {
      e.stopPropagation();
      openTaskModal({ date: calAddBtn.dataset.calAdd });
      return;
    }

    const calCell = e.target.closest("[data-cal-date]");
    if (calCell && e.target.closest(".calendar-container")) {
      openTaskModal({ date: calCell.dataset.calDate });
      return;
    }

    const openTaskCard = e.target.closest("[data-open-task]");
    if (openTaskCard) {
      bellDropdown.classList.add("hidden");
      openTaskModal({ taskId: openTaskCard.dataset.openTask });
      return;
    }

    const statusPill = e.target.closest("[data-status-pill]");
    if (statusPill) {
      state.taskFilters.status = statusPill.dataset.statusPill;
      document.getElementById("filter-status").value = state.taskFilters.status;
      renderTasksPanel();
      return;
    }

    const ignoreBtn = e.target.closest("[data-ignore-suggestion]");
    if (ignoreBtn) {
      state.ignoredSuggestions.add(ignoreBtn.dataset.ignoreSuggestion);
      renderCalendarSmartPanel();
      renderStatsView();
      return;
    }

    const sugBtn = e.target.closest("[data-suggestion-index]");
    if (sugBtn) {
      handleSuggestionAction(Number(sugBtn.dataset.suggestionIndex));
      return;
    }

    const delRoutineBtn = e.target.closest("[data-delete-routine]");
    if (delRoutineBtn) {
      const rotId = delRoutineBtn.dataset.deleteRoutine;
      state.routine = state.routine.filter((r) => r.id !== rotId);
      saveRoutine();
      renderStatsView();
      showToast("Bloco de rotina removido.", "info");
      return;
    }

    // Ações da integração Gmail IA
    const gsugConfirm = e.target.closest("[data-gsug-confirm]");
    if (gsugConfirm) {
      const sugId = gsugConfirm.dataset.gsugConfirm;
      const catSel = document.querySelector(`[data-gsug-cat="${sugId}"]`);
      const prioSel = document.querySelector(`[data-gsug-prio="${sugId}"]`);
      const overrides = {};
      if (catSel) overrides.category = catSel.value;
      if (prioSel) overrides.priority = prioSel.value;
      confirmGmailSuggestion(sugId, overrides);
      return;
    }

    const gsugEdit = e.target.closest("[data-gsug-edit]");
    if (gsugEdit) {
      openGmailSuggestionModal(gsugEdit.dataset.gsugEdit);
      return;
    }

    const gsugIgnore = e.target.closest("[data-gsug-ignore]");
    if (gsugIgnore) {
      ignoreGmailSuggestion(gsugIgnore.dataset.gsugIgnore);
      return;
    }

    const gsugViewEmail = e.target.closest("[data-gsug-view-email]");
    if (gsugViewEmail) {
      const sug = state.gmail?.suggestions.find((s) => s.suggestionId === gsugViewEmail.dataset.gsugViewEmail);
      if (sug?.emailOrigin) openOriginalEmailModal(sug.emailOrigin);
      return;
    }

    const gmailBannerAction = e.target.closest("[data-gmail-banner-action]");
    if (gmailBannerAction) {
      const act = gmailBannerAction.dataset.gmailBannerAction;
      if (act === "open-config") openGmailConfigModal();
      else if (act === "reconnect") handleConnectGmailClick();
      else if (act === "sync") syncGmailEmails({ silent: false });
    }
  });

  // Botões e formulários dedicados do Gmail IA
  document.getElementById("btn-gmail-connect")?.addEventListener("click", handleConnectGmailClick);
  document.getElementById("btn-gmail-sync")?.addEventListener("click", () => syncGmailEmails({ silent: false }));
  document.getElementById("btn-gmail-disconnect")?.addEventListener("click", handleDisconnectGmailClick);
  document.getElementById("btn-gmail-open-config")?.addEventListener("click", openGmailConfigModal);

  document.getElementById("btn-settings-connect-gmail")?.addEventListener("click", () => {
    const hasToken = window.OrganizaGmailService?.hasValidAccessToken(state.user?.id);
    if (state.gmail?.connected && hasToken) {
      syncGmailEmails({ silent: false });
    } else {
      handleConnectGmailClick();
    }
  });

  document.getElementById("btn-task-view-original-email")?.addEventListener("click", () => {
    if (activeTaskOriginForModal) {
      openOriginalEmailModal(activeTaskOriginForModal);
    }
  });

  document.getElementById("btn-gmail-confirm-all")?.addEventListener("click", () => {
    if (!state.gmail) return;
    const ready = state.gmail.suggestions.filter((s) => !s.requiresConfirmation && s.intent === "create");
    if (ready.length === 0) return;
    ready.forEach((s) => confirmGmailSuggestion(s.suggestionId));
  });

  document.getElementById("gmail-poll-interval")?.addEventListener("change", (e) => {
    if (!state.gmail) return;
    state.gmail.config.pollIntervalMinutes = Number(e.target.value) || 0;
    saveGmailState();
    startGmailPolling();
    showToast("Frequência de monitoramento do Gmail atualizada!", "success");
  });

  document.getElementById("gmail-auto-import-enabled")?.addEventListener("change", (e) => {
    if (!state.gmail) return;
    state.gmail.config.autoImportEnabled = e.target.checked;
    saveGmailState();
    renderGmailView();
    showToast(
      e.target.checked
        ? "Cadastro automático ativado para itens completos dos tipos selecionados."
        : "Cadastro automático desativado. Tudo exigirá confirmação.",
      "info"
    );
  });

  document.querySelectorAll(".gmail-auto-type-cb").forEach((cb) => {
    cb.addEventListener("change", () => {
      if (!state.gmail) return;
      const selected = Array.from(document.querySelectorAll(".gmail-auto-type-cb:checked")).map((c) => c.value);
      state.gmail.config.autoImportTypes = selected;
      saveGmailState();
    });
  });

  document.getElementById("gmail-test-ai-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const sub = document.getElementById("gmail-test-subject").value.trim();
    const body = document.getElementById("gmail-test-body").value.trim();
    if (!body) {
      showToast("Cole o conteúdo de um e-mail para analisar.", "warning");
      return;
    }
    await analyzeCustomEmailText(sub, body);
  });

  document.getElementById("btn-gmail-fill-example")?.addEventListener("click", () => {
    document.getElementById("gmail-test-subject").value = "Orientações do Trabalho de Programação";
    document.getElementById("gmail-test-body").value =
      "Olá, turma! Estou enviando as orientações do trabalho de programação. A atividade deverá ser entregue até o dia 18 de dezembro às 23:59. A apresentação acontecerá no dia 20 de dezembro às 19h00 na Sala 204.";
  });

  document.getElementById("btn-gmail-fill-update-example")?.addEventListener("click", () => {
    document.getElementById("gmail-test-subject").value = "Alteração de horário: Apresentação do trabalho de programação";
    document.getElementById("gmail-test-body").value =
      "Pessoal, aviso importante: a apresentação do trabalho de programação foi remarcada para o dia 21 de dezembro às 20h00 via Google Meet: https://meet.google.com/abc-defg-hij";
  });

  // Modal de Sugestão do Gmail
  document.getElementById("btn-close-gmail-sug-modal")?.addEventListener("click", closeGmailSuggestionModal);
  document.getElementById("btn-cancel-gmail-sug")?.addEventListener("click", closeGmailSuggestionModal);
  document.getElementById("gmail-suggestion-modal")?.addEventListener("click", (e) => {
    if (e.target.id === "gmail-suggestion-modal") closeGmailSuggestionModal();
  });
  document.getElementById("btn-gsug-ignore")?.addEventListener("click", () => {
    const id = document.getElementById("gsug-id").value;
    closeGmailSuggestionModal();
    if (id) ignoreGmailSuggestion(id);
  });
  document.getElementById("gmail-sug-form")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const sugId = document.getElementById("gsug-id").value;
    const overrides = {
      title: document.getElementById("gsug-title").value.trim(),
      description: document.getElementById("gsug-desc").value.trim(),
      startDate: document.getElementById("gsug-start-date").value,
      date: document.getElementById("gsug-date").value,
      time: document.getElementById("gsug-time").value,
      duration: Math.max(10, Number(document.getElementById("gsug-duration").value) || 60),
      category: document.getElementById("gsug-category").value,
      priority: document.getElementById("gsug-priority").value,
      type: document.getElementById("gsug-type").value,
      locationOrLink: document.getElementById("gsug-location").value.trim() || null
    };
    closeGmailSuggestionModal();
    confirmGmailSuggestion(sugId, overrides);
  });

  // Modal de E-mail Original
  document.getElementById("btn-close-gmail-orig-modal")?.addEventListener("click", closeOriginalEmailModal);
  document.getElementById("btn-accept-gmail-orig")?.addEventListener("click", closeOriginalEmailModal);
  document.getElementById("gmail-original-modal")?.addEventListener("click", (e) => {
    if (e.target.id === "gmail-original-modal") closeOriginalEmailModal();
  });

  // Modal de Configuração OAuth / IA / Backend
  document.getElementById("gcfg-mode")?.addEventListener("change", toggleGmailConfigModeFields);
  document.getElementById("btn-close-gmail-cfg-modal")?.addEventListener("click", closeGmailConfigModal);
  document.getElementById("btn-cancel-gmail-cfg")?.addEventListener("click", closeGmailConfigModal);
  document.getElementById("gmail-config-modal")?.addEventListener("click", (e) => {
    if (e.target.id === "gmail-config-modal") closeGmailConfigModal();
  });
  document.getElementById("gmail-config-form")?.addEventListener("submit", (e) => {
    e.preventDefault();
    if (!state.gmail) return;
    state.gmail.connectionMode = document.getElementById("gcfg-mode").value === "backend" ? "backend" : "gis";
    state.gmail.config.clientId = document.getElementById("gcfg-client-id").value.trim();
    state.gmail.config.backendUrl = document.getElementById("gcfg-backend-url").value.trim();
    state.gmail.config.geminiApiKey = document.getElementById("gcfg-gemini-key").value.trim();
    state.gmail.config.useBackendAI = document.getElementById("gcfg-use-backend-ai").checked;
    state.gmail.lastError = null;
    saveGmailState();
    closeGmailConfigModal();
    renderAll();
    showToast("Configurações do Google OAuth e IA salvas!", "success");
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      closeTaskModal();
      closeRoutineModal();
      closeEvolutionModal();
      closeGmailSuggestionModal();
      closeOriginalEmailModal();
      closeGmailConfigModal();
      bellDropdown.classList.add("hidden");
      closeMobileSidebar();
    }
  });
}

/* ==================== INICIALIZAÇÃO ==================== */

function init() {
  loadUsers();
  bindEvents();
  renderAuthPet();

  const sessionUser = restoreSessionUser();
  if (sessionUser) {
    showAppForUser(sessionUser, Boolean(localStorage.getItem(STORAGE_KEYS.SESSION)));
  } else {
    document.getElementById("auth-screen").classList.remove("hidden");
    document.getElementById("app-shell").classList.add("hidden");
  }
}

document.addEventListener("DOMContentLoaded", init);
}) ();
