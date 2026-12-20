const K = {
  admin: "ms_admin_v4",
  users: "ms_users_v4",
  userSeq: "ms_user_seq_v4",
  doctors: "ms_doctors_v4",
  schedules: "ms_doctor_schedules_v4",
  patients: "ms_patients_v4",
  appointments: "ms_appointments_v4",
  onlineApps: "ms_online_appointments_v4",
  queue: "ms_queue_v4",
  pq: "ms_pq_v4",
  results: "ms_results_v4",
  session: "ms_session_v4",
  tcMap: "ms_tc_map_v4",
  appSeq: "ms_app_seq_v4"
};

const WIZARD_DRAFT_KEY = "ms_pending_wizard_v4";

const DEFAULT_CLINICS = [
  "Ağız ve Diş Hastalıkları", "Anesteziyoloji ve Reanimasyon", "Beslenme ve Diyetetik", "Beyin ve Sinir Cerrahisi",
  "Çocuk Cerrahisi", "Çocuk Sağlığı ve Hastalıkları", "Dahiliye (İç Hastalıkları)", "Deri ve Zührevi Hastalıklar",
  "Enfeksiyon Hastalıkları ve Klinik Mikrobiyoloji", "Erişkin Ruh Sağlığı ve Hastalıkları", "Fizik Tedavi ve Rehabilitasyon",
  "Genel Cerrahi", "Göğüs Hastalıkları", "Göz Hastalıkları", "Kadın Hastalıkları ve Doğum", "Kardiyoloji",
  "Kulak Burun Boğaz Hastalıkları", "Nöroloji", "Ortopedi ve Travmatoloji", "Plastik ve Rekonstrüktif Cerrahi", "Üroloji"
];

const SEED_DOC_CREDENTIALS = {
  "Prof. Dr. Mehmet Eren": { email: "m.eren@medeniyet.edu.tr", pass: "Meren#2026!" },
  "Prof. Dr. Fatma Karahan": { email: "f.karahan@medeniyet.edu.tr", pass: "Fkarahan#2026!" },
  "Uzm. Dr. Ali Vural": { email: "a.vural@medeniyet.edu.tr", pass: "Avural#2026!" },
  "Op. Dr. Hakan Demir": { email: "h.demir@medeniyet.edu.tr", pass: "Hdemir#2026!" },
  "Doç. Dr. Deniz Arslan": { email: "d.arslan@medeniyet.edu.tr", pass: "Darslan#2026!" }
};

const CLINIC_INFO = Object.fromEntries(
  DEFAULT_CLINICS.map(c => [c, {
    desc: `${c} birimi, uzman hekim kadrosuyla tanı, tedavi ve izlem hizmeti sunar.`,
    scope: "Klinik muayene, tetkik koordinasyonu ve düzenli kontrol süreçleri yürütülür."
  }])
);

const DAY_TO_DOW = {
  "Pazar": 0,
  "Pazartesi": 1,
  "Salı": 2,
  "Çarşamba": 3,
  "Perşembe": 4,
  "Cuma": 5,
  "Cumartesi": 6
};

const DAYS_ORDER = ["Pazartesi", "Salı", "Çarşamba", "Perşembe", "Cuma", "Cumartesi"];

const LOCS_FALLBACK = [
  { id: 0, name: "Ana Giriş", block: "A Blok", floor: "Zemin", note: "Danışma", x: 90, y: 265 },
  { id: 1, name: "Acil Servis", block: "A Blok", floor: "Zemin", note: "7/24 acil", x: 90, y: 100 },
  { id: 2, name: "Dahiliye", block: "A Blok", floor: "1. Kat", note: "A-1", x: 230, y: 175 },
  { id: 3, name: "MR / BT", block: "B Blok", floor: "Bodrum", note: "Radyoloji", x: 340, y: 275 },
  { id: 4, name: "Çocuk", block: "B Blok", floor: "1. Kat", note: "B-1", x: 360, y: 110 },
  { id: 5, name: "Ortopedi", block: "B Blok", floor: "2. Kat", note: "Asansör B", x: 480, y: 220 },
  { id: 6, name: "Cerrahi", block: "C Blok", floor: "2. Kat", note: "C-2", x: 560, y: 95 }
];
const EDGES_FALLBACK = [[0, 1, 65], [0, 2, 45], [0, 3, 95], [1, 2, 55], [1, 4, 110], [2, 3, 70], [2, 4, 60], [3, 5, 85], [4, 5, 50], [4, 6, 90], [5, 6, 55]];
let LOCS = LOCS_FALLBACK, EDGES = EDGES_FALLBACK;

let currentStep = 1, maxUnlockedStep = 1, activeClinicIdx = 0, activeDoctorDetail = null;
let selectedDoctor = "", selectedDateISO = "", selectedSlot = null, allowedDates = [];
let session = null, pendingView = null, pendingPatientTab = "appointments", queueMode = "fifo";
let lastRouteData = null, selectedOnlineSlot = null, waitlistDraft = null, previewingResultId = null, pendingWizardResume = false;

const msById = id => document.getElementById(id);
const msLoadJ = (k, f) => { try { const v = JSON.parse(localStorage.getItem(k)); return v === null || v === undefined ? f : v; } catch { return f; } };
const msSaveJ = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
const norm = s => String(s || "").trim().toLowerCase();
const escapeAttr = s => String(s || "").replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/'/g, "&#39;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const wasmOk = () => Boolean(typeof Module !== "undefined" && window.wasmReady && Module.ccall);
const cc = (name, ret, args, vals) => Module.ccall(name, ret, args, vals);
const trFromISO = iso => { const p = String(iso || "").split("-"); return p.length === 3 ? `${p[2]}/${p[1]}/${p[0]}` : String(iso || ""); };
const isoFromTR = tr => { const p = String(tr || "").split("/"); return p.length === 3 ? `${p[2]}-${p[1]}-${p[0]}` : String(tr || ""); };
const wasmJson = (name, ...vals) => { try { return JSON.parse(Module.UTF8ToString(cc(name, "number", Array(vals.length).fill("number"), vals)) || "[]"); } catch { return []; } };
const wasmCallJson = (name, types, vals) => { try { return JSON.parse(Module.UTF8ToString(cc(name, "number", types, vals)) || "{}"); } catch { return {}; } };
const wasmStr = (name, ...vals) => wasmOk() ? Module.ccall(name, "string", Array(vals.length).fill("number"), vals) : "";
const wasmSessionGet = () => { try { const s = wasmStr("wasm_session_get"); if (!s || s === "null") return null; const o = JSON.parse(s); return o && o.role ? o : null; } catch { return null; } };

const isAdmin = () => session?.role === "admin";
const isDoctor = () => session?.role === "doctor";
const isStaff = () => isAdmin() || isDoctor();

const clinicsList = () => {
  if (wasmOk()) { const w = wasmJson("wasm_get_clinics"); if (Array.isArray(w) && w.length >= DEFAULT_CLINICS.length) return w; }
  return typeof MS_CLINICS !== "undefined" && Array.isArray(MS_CLINICS) ? MS_CLINICS : DEFAULT_CLINICS;
};
const doctorsSeed = () => typeof MS_DOCTORS !== "undefined" && Array.isArray(MS_DOCTORS) ? MS_DOCTORS : [];
const slotNumToHHMM = s => {
  if (wasmOk()) { try { return Module.ccall("wasm_format_slot", "string", ["number"], [Number(s)]); } catch {} }
  const n = Number(s) || 0;
  return String(Math.floor(n / 100)).padStart(2, "0") + ":" + String(n % 100).padStart(2, "0");
};
const hhmmToSlotNum = hhmm => {
  const p = String(hhmm || "").split(":");
  if (p.length !== 2) return 0;
  return (parseInt(p[0], 10) || 0) * 100 + (parseInt(p[1], 10) || 0);
};

function parseSlotCsvToNums(raw) {
  return [...new Set(
    String(raw || "")
      .split(/[,\s;]+/)
      .map(x => x.trim())
      .filter(Boolean)
      .map(x => {
        if (/^\d{1,2}:\d{2}$/.test(x)) {
          const [h, m] = x.split(":").map(Number);
          return (h >= 0 && h <= 23 && m >= 0 && m <= 59) ? h * 100 + m : null;
        }
        const n = Number(x);
        return (Number.isInteger(n) && n >= 0 && n <= 2359 && (n % 100) < 60) ? n : null;
      })
      .filter(n => n !== null)
  )].sort((a, b) => a - b);
}

function buildOffMaskFromCheckboxes(prefix) {
  const flags = [
    "1", // 0: Pazar daima kapalı
    msById(prefix + "Pazartesi")?.checked ? "1" : "0",
    msById(prefix + "Salı")?.checked ? "1" : "0",
    msById(prefix + "Çarşamba")?.checked ? "1" : "0",
    msById(prefix + "Perşembe")?.checked ? "1" : "0",
    msById(prefix + "Cuma")?.checked ? "1" : "0",
    msById(prefix + "Cumartesi")?.checked ? "1" : "0"
  ];
  return flags.join("");
}

function getDoctorScheduleFromC(doctorName, dateISO, dayName) {
  if (!doctorName || !wasmOk()) return { off: dayName === "Pazar" ? 1 : 0, morning: [], afternoon: [] };
  const dow = DAY_TO_DOW[dayName] ?? 1;
  try {
    const raw = Module.ccall(
      "wasm_get_doctor_schedule_json",
      "string",
      ["string", "string", "number"],
      [String(doctorName), String(dateISO || ""), Number(dow)]
    );
    const parsed = JSON.parse(raw || "{}");
    return {
      off: Number(parsed.off) === 1 ? 1 : 0,
      morning: Array.isArray(parsed.morning) ? parsed.morning : [],
      afternoon: Array.isArray(parsed.afternoon) ? parsed.afternoon : []
    };
  } catch {
    return { off: dayName === "Pazar" ? 1 : 0, morning: [], afternoon: [] };
  }
}

function applySavedSchedulesToC() {
  if (!wasmOk()) return;
  const map = msLoadJ(K.schedules, {});
  Object.entries(map).forEach(([docIdStr, s]) => {
    const docId = Number(docIdStr);
    if (!docId || !s) return;
    const mCsv = (s.morning || []).join(",");
    const aCsv = (s.afternoon || []).join(",");
    const mask = s.offMask || "1000000";
    Module.ccall("wasm_set_doctor_schedule_csv", "number", ["number", "string", "string", "string"], [docId, mCsv, aCsv, mask]);
  });
}

function nextUserId() {
  const n = (parseInt(localStorage.getItem(K.userSeq) || "10000", 10) || 10000) + 1;
  try { localStorage.setItem(K.userSeq, String(n)); } catch {}
  return n;
}
function getOrAssignUserIdByEmail(email) {
  const e = norm(email); if (!e) return 0;
  const users = msLoadJ(K.users, []);
  const u = users.find(x => norm(x.email) === e); if (!u) return 0;
  if (!u.userId) { u.userId = nextUserId(); msSaveJ(K.users, users); }
  return Number(u.userId);
}
const wasmAllDoctors = () => wasmOk() ? wasmJson("wasm_get_doctors_all").map(d => ({ docId: d.id, name: d.name, clinicIndex: d.clinicIndex, clinic: d.clinic, seniority: d.seniority, email: d.email })) : [];
const wasmClinicDoctors = idx => { const i = Number(idx) || 0; if (!wasmOk()) return []; const cl = wasmJson("wasm_get_clinics"); return wasmJson("wasm_get_doctors_by_clinic", i).map(d => ({ docId: d.id, name: d.name, clinicIndex: i, clinic: cl[i] || "", seniority: d.seniority })); };
function getDoctorIdByName(docName) { const d = wasmAllDoctors().find(x => x.name === docName) || msLoadJ(K.doctors, []).find(x => x.name === docName); return d ? Number(d.docId) : 0; }
function getCurrentDoctorId() { return isDoctor() ? (Number(session?.docId) || getDoctorIdByName(session?.doctorName)) : 0; }
function resolveDoctorInfo(email, docName) { return wasmAllDoctors().find(d => (email && norm(d.email) === norm(email)) || (docName && d.name === docName)) || msLoadJ(K.doctors, []).find(d => (email && norm(d.email) === norm(email)) || (docName && d.name === docName)) || null; }
function getLoggedInDoctorInfo() { return isDoctor() ? resolveDoctorInfo(session.email, session.doctorName) : null; }

function saveWizardDraft() {
  try {
    sessionStorage.setItem(WIZARD_DRAFT_KEY, JSON.stringify({
      clinicIdx: msById("clinicSelect")?.value ?? "",
      doctor: selectedDoctor || "",
      dateISO: selectedDateISO || "",
      slot: selectedSlot,
      maxUnlockedStep: Math.max(maxUnlockedStep, 5),
      pFirst: msById("pFirst")?.value || "",
      pLast: msById("pLast")?.value || "",
      pTc: msById("pTc")?.value || "",
      pPhone: msById("pPhone")?.value || "",
      kvkk: Boolean(msById("kvkkCheck")?.checked)
    }));
  } catch {}
}
function clearWizardDraft() { pendingWizardResume = false; try { sessionStorage.removeItem(WIZARD_DRAFT_KEY); } catch {} }
function restoreWizardDraftToConfirm() {
  let d = null; try { d = JSON.parse(sessionStorage.getItem(WIZARD_DRAFT_KEY) || "null"); } catch {}
  if (!d) return false;
  if (d.clinicIdx !== "" && msById("clinicSelect")) { msById("clinicSelect").value = String(d.clinicIdx); loadDoctors(d.doctor || ""); }
  if (d.dateISO) { selectedDateISO = d.dateISO; renderDates(); }
  if (d.slot !== null && d.slot !== undefined) selectedSlot = Number(d.slot);
  if (msById("pFirst")) msById("pFirst").value = d.pFirst || "";
  if (msById("pLast")) msById("pLast").value = d.pLast || "";
  if (msById("pTc")) msById("pTc").value = d.pTc || "";
  if (msById("pPhone")) msById("pPhone").value = d.pPhone || "";
  if (msById("kvkkCheck")) msById("kvkkCheck").checked = Boolean(d.kvkk);
  maxUnlockedStep = Math.max(maxUnlockedStep, Number(d.maxUnlockedStep) || 5);
  switchView("wizard"); goToStep(5); return true;
}
function requireWizardAuthForConfirm() {
  if (session && session.role === "user") return true;
  if (session && isDoctor()) { showStatus("Poliklinik randevusu onaylamak için hasta hesabıyla giriş yapın.", true); return false; }
  saveWizardDraft(); pendingWizardResume = true; pendingView = "wizard"; openAuthModal("login");
  showStatus("Randevuyu onaylamak için giriş yapın veya hesap oluşturun. Seçimleriniz korundu.");
  return false;
}

function syncViewUrl(v) {
  try {
    const url = new URL(window.location.href);
    ["clinicIndex", "doctor", "step"].forEach(k => url.searchParams.delete(k));
    if (!v || v === "home") url.searchParams.delete("view"); else url.searchParams.set("view", v);
    window.history.replaceState({ view: v || "home" }, "", url.pathname + url.search + url.hash);
  } catch {}
}

function sessionStart(role, email, name, doctorName, extra = {}) {
  const ttl = 8 * 3600;
  let userId = Number(extra.userId) || (role === "user" ? getOrAssignUserIdByEmail(email) : 0);
  let docId = Number(extra.docId) || 0, clinicIndex = extra.clinicIndex, clinic = extra.clinic || "";
  if (role === "doctor") {
    const info = resolveDoctorInfo(email, doctorName);
    if (info) { docId = Number(info.docId) || docId; clinicIndex = Number(info.clinicIndex) || 0; clinic = info.clinic || clinicsList()[clinicIndex] || ""; }
  }
  if (wasmOk()) {
    cc("wasm_session_set", "number", ["string", "string", "string", "string", "number"], [String(role || ""), String(email || ""), String(name || ""), String(doctorName || ""), ttl]);
    const g = wasmSessionGet();
    session = g ? { role: g.role, userId, docId, email: g.email || "", name: g.name || "", doctorName: g.doctorName || "", clinicIndex, clinic, exp: Date.now() + (Number(g.remaining) || ttl) * 1000 } : null;
    if (session) msSaveJ(K.session, session); else try { localStorage.removeItem(K.session); } catch {}
    return session;
  }
  session = { role, userId, docId, email, name: name || "", doctorName: doctorName || "", clinicIndex, clinic, exp: Date.now() + ttl * 1000 };
  msSaveJ(K.session, session); return session;
}

function wasmLoadStatic() {
  if (!wasmOk()) return;
  const l = wasmJson("wasm_get_locations"), e = wasmJson("wasm_get_edges");
  if (Array.isArray(l) && l.length && l[0]?.name) LOCS = l;
  if (Array.isArray(e) && e.length) EDGES = e;
}

const randomSaltHex = () => {
  if (wasmOk()) { const s = Module.ccall("wasm_random_salt", "string", [], []); if (s && s.length === 32) return s; }
  return Array.from(crypto.getRandomValues(new Uint8Array(16))).map(b => b.toString(16).padStart(2, "0")).join("");
};

const waitForWasm = (ms = 8000) => new Promise(res => {
  if (wasmOk()) return res(true);
  const t0 = Date.now();
  const done = ok => { clearInterval(tm); document.removeEventListener("wasm-ready", onEv); res(ok); };
  const onEv = () => { if (wasmOk()) done(true); };
  const tm = setInterval(() => { if (wasmOk()) done(true); else if (Date.now() - t0 >= ms) done(false); }, 50);
  document.addEventListener("wasm-ready", onEv);
});

function toggleMobileDrawer(force) {
  const drawer = document.querySelector(".ms-drawer"), backdrop = document.querySelector(".ms-drawer-backdrop");
  if (drawer && backdrop) {
    const open = typeof force === "boolean" ? force : !drawer.classList.contains("open");
    if (open && typeof window.msSyncNavVisibility === "function") window.msSyncNavVisibility();
    drawer.classList.toggle("open", open); backdrop.classList.toggle("open", open); return;
  }
}

async function makeCredentialPair(pass) {
  const salt = randomSaltHex();
  const hash = wasmOk() ? Module.UTF8ToString(cc("wasm_hash_password", "number", ["string", "string"], [String(pass), salt])) : "";
  return { passwordSalt: salt, passwordHash: hash };
}

function tcId(tc) {
  const m = msLoadJ(K.tcMap, {});
  if (wasmOk()) { const id = cc("wasm_tc_to_id", "number", ["string"], [String(tc)]); m[tc] = id; msSaveJ(K.tcMap, m); return id; }
  return 0;
}
const idTc = id => wasmOk() ? wasmStr("wasm_id_to_tc", Number(id)) : String(id);

async function initStores() {
  const cl = clinicsList();
  if (!msLoadJ(K.admin, null)) {
    const a = (typeof MS_SEED_AUTH !== "undefined" && MS_SEED_AUTH.admin) || null;
    if (a) msSaveJ(K.admin, { email: a.email, passwordSalt: a.salt, passwordHash: a.hash });
    else { const c = await makeCredentialPair("Admin#Medeniyet2026!"); msSaveJ(K.admin, { email: "admin@medeniyet.edu.tr", ...c }); }
  }
  if (!Array.isArray(msLoadJ(K.users, null))) msSaveJ(K.users, []);
  if (!Array.isArray(msLoadJ(K.doctors, null)) || !msLoadJ(K.doctors, []).length) {
    const docs = [];
    for (const d of doctorsSeed()) {
      const idx = Number(d.clinicIndex) || 0;
      const preset = SEED_DOC_CREDENTIALS[d.name] || null;
      const email = preset ? preset.email : d.email;
      const cred = preset ? await makeCredentialPair(preset.pass) : await makeCredentialPair("Doc#" + d.docId + "!Medeniyet2026");
      docs.push({ docId: d.docId, name: d.name, clinicIndex: idx, clinic: cl[idx] || "", seniority: d.seniority, email, ...cred });
    }
    msSaveJ(K.doctors, docs);
  }
  ["patients", "appointments", "onlineApps", "queue", "pq", "results"].forEach(k => { if (!Array.isArray(msLoadJ(K[k], null))) msSaveJ(K[k], []); });
}

function wasmRestore() {
  if (!wasmOk()) return;
  const tm = msLoadJ(K.tcMap, {});
  Object.keys(tm).forEach(k => cc("wasm_tc_register", "number", ["string", "number"], [String(k), Number(tm[k])]));
  const sst = msLoadJ(K.session, null);
  if (sst && sst.exp > Date.now()) {
    const rem = Math.floor((sst.exp - Date.now()) / 1000);
    if (rem > 0) cc("wasm_session_set", "number", ["string", "string", "string", "string", "number"], [String(sst.role || ""), String(sst.email || ""), String(sst.name || ""), String(sst.doctorName || ""), rem]);
  }
  const seen = new Set();
  const addP = (pid, name, age) => { pid = Number(pid); if (!pid || seen.has(pid)) return; seen.add(pid); cc("wasm_add_patient", "number", ["number", "string", "number"], [pid, String(name || ""), Number(age) || 30]); };
  msLoadJ(K.patients, []).forEach(p => addP(p.patientId || p.id || tcId(p.tc || ""), p.name || p.patientName, p.age));
  const apps = msLoadJ(K.appointments, []);
  apps.forEach(a => addP(a.patientId || tcId(a.tc || ""), a.patientName, a.age));
  apps.forEach(a => cc("wasm_add_appointment", "number", ["number", "number", "string", "string", "string", "number"], [Number(a.appId), Number(a.patientId || tcId(a.tc || "")), String(a.clinic || ""), String(a.doctor || ""), String(a.date || trFromISO(a.dateISO)), Number(a.timeSlot)]));
  msLoadJ(K.queue, []).forEach(q => cc("wasm_enqueue_waiting", "number", ["number", "string", "string", "number"], [Number(q.patientId || tcId(q.tc || "")), String(q.name || ""), String(q.clinic || ""), Number(q.priority) || 1]));
  msLoadJ(K.pq, []).forEach(q => cc("wasm_pq_enqueue", "number", ["number", "string", "string", "number"], [Number(q.patientId || tcId(q.tc || "")), String(q.name || ""), String(q.clinic || ""), Number(q.priority) || 3]));
  msLoadJ(K.onlineApps, []).forEach(a => cc("wasm_add_online_appointment", "number", ["number", "string", "string", "string", "string", "string", "string", "string"], [Number(a.appId), String(a.clinic || ""), String(a.doctor || ""), String(a.dateISO || ""), String(a.day || ""), String(a.time || ""), String(a.patientName || ""), String(a.tc || "")]));
  msLoadJ(K.doctors, []).forEach(d => {
    cc("wasm_set_doctor_auth", "number", ["number", "string", "string", "string"], [Number(d.docId), String(d.email || ""), String(d.passwordSalt || ""), String(d.passwordHash || "")]);
    cc("wasm_add_doctor", "number", ["number", "string", "number", "number", "string", "string", "string"], [Number(d.docId), String(d.name || ""), Number(d.clinicIndex) || 0, Number(d.seniority) || 5, String(d.email || ""), String(d.passwordSalt || ""), String(d.passwordHash || "")]);
  });
  msLoadJ(K.users, []).forEach(u => cc("wasm_load_user", "number", ["string", "string", "string", "string"], [String(u.name || ""), String(u.email || ""), String(u.passwordSalt || ""), String(u.passwordHash || "")]));
  const adm = msLoadJ(K.admin, null);
  if (adm) cc("wasm_set_admin", "number", ["string", "string", "string"], [String(adm.email || ""), String(adm.passwordSalt || ""), String(adm.passwordHash || "")]);
  applySavedSchedulesToC();
  cc("wasm_clear_history", "number", [], []);
}

function wasmSyncApps() {
  if (!wasmOk()) return;
  const prev = msLoadJ(K.appointments, []);
  const prevMap = new Map(prev.map(x => [Number(x.appId), x]));
  const list = wasmJson("wasm_get_appointments_sorted");
  msSaveJ(K.appointments, list.map(a => {
    const tr = String(a.date || ""); const old = prevMap.get(Number(a.appId)) || {};
    return { appId: a.appId, channel: old.channel || "poliklinik", status: old.status || "Aktif", ownerUserId: Number(old.ownerUserId) || 0, patientId: a.patientId, tc: idTc(a.patientId), patientName: a.patientName, clinic: a.clinic, doctorId: Number(old.doctorId) || getDoctorIdByName(a.doctor), doctor: a.doctor, dateISO: isoFromTR(tr), date: tr, timeHHMM: slotNumToHHMM(a.timeSlot), timeSlot: a.timeSlot };
  }));
}
function wasmSyncPatients() { if (!wasmOk()) return; msSaveJ(K.patients, wasmJson("wasm_get_patients").map(p => ({ patientId: p.id, tc: idTc(p.id), name: p.name, age: Number(p.age) || 30 }))); }
function wasmSyncQueue() { if (!wasmOk()) return; msSaveJ(K.queue, wasmJson("wasm_get_waiting_queue").map(q => ({ patientId: q.patientId, tc: idTc(q.patientId), name: q.name, clinic: q.clinic, priority: q.priority }))); }
function wasmSyncPq() { if (!wasmOk()) return; msSaveJ(K.pq, wasmJson("wasm_pq_get").map(q => ({ patientId: q.patientId, tc: idTc(q.patientId), name: q.name, clinic: q.clinic, priority: q.priority }))); }
function wasmSyncOnline() {
  if (!wasmOk()) return;
  const prev = msLoadJ(K.onlineApps, []); const prevMap = new Map(prev.map(x => [Number(x.appId), x]));
  msSaveJ(K.onlineApps, wasmJson("wasm_get_online_appointments").map(a => {
    const old = prevMap.get(Number(a.appId)) || {};
    return { appId: a.appId, channel: "e-hekim", status: old.status || "Aktif", ownerUserId: Number(old.ownerUserId) || 0, patientId: Number(old.patientId) || tcId(a.tc || ""), clinic: a.clinic, doctorId: Number(old.doctorId) || getDoctorIdByName(a.doctor), doctor: a.doctor, dateISO: a.dateISO, date: a.dateISO ? trFromISO(a.dateISO) : "", day: a.day, time: a.time, timeHHMM: a.time, patientName: a.patientName, tc: a.tc };
  }));
}
function wasmSyncUsers() {
  if (!wasmOk()) return;
  const prev = msLoadJ(K.users, []); const prevMap = new Map(prev.map(x => [norm(x.email), x]));
  msSaveJ(K.users, wasmJson("wasm_get_users_full").map(u => {
    const old = prevMap.get(norm(u.email)) || {};
    return { userId: Number(old.userId) || nextUserId(), name: u.name, email: u.email, passwordSalt: u.salt, passwordHash: u.hash };
  }));
}

function showStatus(msg, err = false) { const el = msById("statusBar"); if (!el) return; el.textContent = msg; el.className = err ? "err" : "ok"; }
function canAccessAppRecord(a) {
  if (!session || !a) return false;
  if (isAdmin()) return true;
  if (isDoctor()) return (getCurrentDoctorId() && Number(a.doctorId) === getCurrentDoctorId()) || a.doctor === session.doctorName;
  if (session.role === "user") return Number(a.ownerUserId) > 0 && Number(a.ownerUserId) === Number(session.userId);
  return false;
}
function canManageResultClinic(clinicIdx) {
  if (isAdmin()) return true;
  if (isDoctor()) { const doc = getLoggedInDoctorInfo(); const t = doc ? Number(doc.clinicIndex) : Number(session?.clinicIndex); return !Number.isNaN(t) && t === Number(clinicIdx); }
  return false;
}
function canAccessResultRecord(r) {
  if (!session || !r) return false;
  if (isAdmin()) return true;
  if (isDoctor()) return (getCurrentDoctorId() && Number(r.doctorId) === getCurrentDoctorId()) || canManageResultClinic(r.clinicIndex);
  if (session.role === "user") return Number(r.ownerUserId) > 0 && Number(r.ownerUserId) === Number(session.userId);
  return false;
}

function openPatientInfo(tab = "appointments") {
  if (tab === "patients" && !isStaff()) tab = "appointments";
  pendingPatientTab = tab;
  if (!session) { pendingView = "patientInfo"; openAuthModal("login"); return; }
  switchView("patientInfo"); setPatientTab(tab);
}
function setPatientTab(tab) {
  if (tab === "patients" && !isStaff()) tab = "appointments";
  pendingPatientTab = tab;
  const isApps = tab === "appointments", isRes = tab === "results", isPats = tab === "patients";
  msById("patientTabAppointments")?.classList.toggle("hidden", !isApps);
  msById("patientTabResults")?.classList.toggle("hidden", !isRes);
  msById("patientTabPatients")?.classList.toggle("hidden", !isPats);
  if (msById("tabBtnAppointments")) msById("tabBtnAppointments").className = isApps ? "btn btn-cyan" : "btn btn-light";
  if (msById("tabBtnResults")) msById("tabBtnResults").className = isRes ? "btn btn-cyan" : "btn btn-light";
  if (msById("tabBtnPatients")) msById("tabBtnPatients").className = isPats ? "btn btn-cyan" : "btn btn-light";
  if (isApps) refreshApps(); else if (isRes) renderResultsAll(); else refreshPatients(msById("patientTrieInput")?.value || "");
}

function renderClinicDetail(idx) {
  const cl = clinicsList(); activeClinicIdx = Math.max(0, Math.min(Number(idx) || 0, cl.length - 1));
  const name = cl[activeClinicIdx] || "Tıbbi Birim";
  if (msById("clinicBreadcrumbName")) msById("clinicBreadcrumbName").textContent = name;
  if (msById("clinicDetailTitle")) msById("clinicDetailTitle").textContent = name;
  if (msById("clinicDetailDesc")) msById("clinicDetailDesc").textContent = (wasmOk() ? wasmStr("wasm_get_clinic_desc", activeClinicIdx) : "") || `${name} birimi.`;
  const sel = msById("clinicDetailSelect"); if (sel) sel.value = String(activeClinicIdx);
  const items = wasmOk() ? wasmJson("wasm_get_clinic_faq", activeClinicIdx) : [];
  if (msById("clinicTocList")) msById("clinicTocList").innerHTML = items.map((it, i) => `<a class="toc-item${i === 0 ? " active" : ""}" href="#${it.id}" onclick="setActiveToc(this)"><span class="toc-num">${it.num}</span><span>${it.q}</span></a>`).join("") + `<a class="toc-item" href="#sec-hekimler" onclick="setActiveToc(this)"><span class="toc-num">08</span><span>İlgili Bölüm Hekimleri</span></a>`;
  if (msById("clinicFaqSections")) msById("clinicFaqSections").innerHTML = items.map(it => `<section class="faq-section" id="${it.id}"><h2>${it.q}</h2>${it.p.map(par => `<p>${par}</p>`).join("")}</section>`).join("");
  const docs = wasmClinicDoctors(activeClinicIdx), grid = msById("clinicDoctorsGrid");
  if (grid) {
    grid.innerHTML = docs.map(d => `<div class="dept-doc-card"><div><div style="font-size:.76rem;font-weight:700;color:var(--cyan-deep);">${escapeAttr(name)}</div><div style="font-size:1rem;font-weight:800;color:var(--navy);">${escapeAttr(d.name)}</div><div style="color:var(--muted);font-size:.82rem;">${escapeAttr(d.seniority)} Yıl Kıdem</div></div><div style="display:flex;gap:6px;flex-wrap:wrap;"><button type="button" class="btn btn-cyan" data-action="poly" data-doc="${escapeAttr(d.name)}">E-Randevu</button><button type="button" class="btn btn-indigo" data-action="online" data-doc="${escapeAttr(d.name)}">E-Hekim</button></div></div>`).join("");
    grid.querySelectorAll("button[data-action]").forEach(btn => btn.addEventListener("click", () => { const docName = btn.getAttribute("data-doc") || ""; if (btn.getAttribute("data-action") === "poly") goClinicDoctor(activeClinicIdx, docName); else goOnlineDoctor(activeClinicIdx, docName); }));
  }
}
function setActiveToc(el) { document.querySelectorAll("#clinicTocList .toc-item").forEach(x => x.classList.remove("active")); el?.classList.add("active"); }
function openClinicDetail(idx) { renderClinicDetail(idx); switchView("clinicDetail"); window.scrollTo({ top: 0, behavior: "smooth" }); }
function docInitials(name) { const p = String(name || "").replace(/^(Prof\.|Doç\.|Uzm\.|Op\.|Dr\.|Dt\.|Dyt\.)\s*/gi, "").trim().split(/\s+/).filter(Boolean); return ((p[0]?.[0] || "") + (p[p.length - 1]?.[0] || "")).toUpperCase() || "DR"; }
function renderDoctorsDirectory() {
  const grid = msById("doctorsDirectoryGrid"); if (!grid) return;
  const ci = msById("doctorsClinicFilter")?.value ?? "", q = norm(msById("doctorsNameFilter")?.value || "");
  const list = wasmAllDoctors().filter(d => (ci === "" || String(d.clinicIndex) === ci) && (!q || norm(d.name).includes(q) || norm(d.clinic).includes(q)));
  grid.innerHTML = list.length ? list.map(d => `<div class="dept-doc-card"><div><div style="font-size:.76rem;font-weight:700;color:var(--cyan-deep);">${escapeAttr(d.clinic)}</div><div style="font-size:1rem;font-weight:800;color:var(--navy);">${escapeAttr(d.name)}</div><div style="color:var(--muted);font-size:.82rem;">${escapeAttr(d.seniority)} Yıl Kıdem</div></div><div style="display:flex;gap:6px;flex-wrap:wrap;"><button type="button" class="btn btn-light" onclick="openDoctorDetail(${Number(d.docId)})">Profil</button><button type="button" class="btn btn-cyan" onclick="goClinicDoctor(${Number(d.clinicIndex) || 0}, '${escapeAttr(d.name)}')">Randevu Al</button></div></div>`).join("") : `<div style="color:var(--muted);">Eşleşen hekim bulunamadı.</div>`;
}
function openDoctorDetail(docId) {
  const doc = wasmAllDoctors().find(d => Number(d.docId) === Number(docId)) || wasmAllDoctors()[0]; if (!doc) return;
  activeDoctorDetail = doc;
  if (msById("docDetailAvatar")) msById("docDetailAvatar").textContent = docInitials(doc.name);
  if (msById("docDetailName")) msById("docDetailName").textContent = doc.name;
  if (msById("docDetailSummary")) msById("docDetailSummary").textContent = `${doc.clinic} biriminde ${doc.seniority} yıl kıdemle görev yapan uzman hekim.`;
  if (msById("docDetailDept")) msById("docDetailDept").textContent = doc.clinic || "-";
  if (msById("docDetailSeniority")) msById("docDetailSeniority").textContent = `${doc.seniority} Yıl`;
  if (msById("docDetailEmail")) msById("docDetailEmail").textContent = doc.email || "-";
  switchView("doctorDetail"); window.scrollTo({ top: 0, behavior: "smooth" });
}

function switchView(v) {
  if ((v === "route" || v === "patientInfo" || v === "eHekim" || v === "eSonuc") && !session) { pendingView = v; openAuthModal("login"); return; }
  if (v === "queue" && !isStaff()) { showStatus("Bekleme Listesi yalnızca doktor ve yönetici hesaplarına açıktır.", true); if (!session) { pendingView = "queue"; openDoctorAuthModal(); } return; }
  if ((v === "adminPanel" || v === "dsLab") && !isAdmin()) { showStatus("Bu alan yalnızca yönetici hesabına açıktır.", true); if (!session) { pendingView = v; openAuthModal("admin"); } return; }
  if (v === "doctorPanel" && !isDoctor()) { pendingView = "doctorPanel"; openDoctorAuthModal(); return; }
  ["home", "clinicDetail", "doctors", "doctorDetail", "corporate", "eHekim", "eSonuc", "wizard", "patientInfo", "queue", "route", "dsLab", "doctorPanel", "adminPanel"].forEach(id => {
    msById("view-" + id)?.classList.toggle("hidden", id !== v);
    msById("nav-" + id)?.classList.toggle("active", id === v);
  });
  msById("nav-patientInfoGroup")?.classList.toggle("active", v === "patientInfo");
  msById("stepperFooter")?.classList.toggle("hidden", v !== "wizard");
  syncViewUrl(v);
  if (v === "clinicDetail") renderClinicDetail(activeClinicIdx);
  if (v === "doctors") renderDoctorsDirectory();
  if (v === "eHekim") { renderOnlineWeeklyGrid(); renderOnlineAppointments(); }
  if (v === "eSonuc") renderESonucView();
  if (v === "wizard") goToStep(currentStep || 1);
  if (v === "patientInfo") setPatientTab(pendingPatientTab || "appointments");
  if (v === "queue") { refreshQueue(); refreshPriorityQueue(); }
  if (v === "route") calculateRoute();
  if (v === "dsLab") refreshDsLab();
  if (v === "doctorPanel") { refreshDoc(); loadDoctorScheduleEditor(); }
  if (v === "adminPanel") { refreshAdmin(); populateAdminScheduleDoctorSelect(); }
  if (typeof window.msSyncNavVisibility === "function") window.msSyncNavVisibility();
}

function populateAll() {
  const cl = clinicsList(), opts = `<option value="">Birim seçiniz...</option>` + cl.map((c, i) => `<option value="${i}">${escapeAttr(c)}</option>`).join("");
  ["homeClinicSelect", "clinicDetailSelect", "clinicSelect", "onlineClinicSelect"].forEach(id => { const el = msById(id); if (el) { el.innerHTML = opts; el.value = ""; } });
  const allOpts = cl.map((c, i) => `<option value="${i}">${escapeAttr(c)}</option>`).join("");
  if (msById("doctorsClinicFilter")) msById("doctorsClinicFilter").innerHTML = `<option value="">Tüm Birimler</option>` + allOpts;
  if (msById("newDocClinic")) msById("newDocClinic").innerHTML = allOpts;
  if (msById("resClinicSelect")) msById("resClinicSelect").innerHTML = allOpts;
  if (msById("resFilterClinic")) msById("resFilterClinic").innerHTML = `<option value="">Tüm Birimler</option>` + allOpts;
  if (msById("resDate")) msById("resDate").value = new Date().toISOString().slice(0, 10);
  if (msById("onlineDoctorSelect")) msById("onlineDoctorSelect").innerHTML = `<option value="">Önce birim seçiniz...</option>`;
  const feat = wasmOk() ? wasmJson("wasm_get_featured_clinics") : [];
  if (msById("featuredClinics")) msById("featuredClinics").innerHTML = feat.map(x => `<div class="img-card" onclick="openClinicDetail(${Number(x.idx) || 0})"><img class="card-bg" src="${escapeAttr(x.img)}" onerror="this.remove()" alt=""/><span>${escapeAttr(cl[Number(x.idx) || 0] || "")}</span></div>`).join("");
  const nOpts = LOCS.map(n => `<option value="${n.id}">${escapeAttr(n.name)} · ${escapeAttr(n.block)}/${escapeAttr(n.floor)}</option>`).join("");
  if (msById("srcNode") && msById("dstNode")) { msById("srcNode").innerHTML = nOpts; msById("dstNode").innerHTML = nOpts; msById("dstNode").value = "6"; }
  if (msById("blockDirectoryBody")) msById("blockDirectoryBody").innerHTML = LOCS.map(n => `<tr><td><strong>${escapeAttr(n.name)}</strong></td><td>${escapeAttr(n.block)}</td><td>${escapeAttr(n.floor)}</td><td>${escapeAttr(n.note)}</td></tr>`).join("");
  const grp = {}; LOCS.forEach(n => { grp[n.block] = grp[n.block] || new Set(); grp[n.block].add(n.floor); });
  if (msById("blockFloorSummary")) msById("blockFloorSummary").innerHTML = Object.entries(grp).map(([b, fl]) => `<span class="floor-chip">${escapeAttr(b)}: ${[...fl].map(escapeAttr).join(", ")}</span>`).join("");
  buildDates(); loadDoctors(); renderClinicDetail(0); renderDoctorsDirectory(); renderOnlineWeeklyGrid(); renderOnlineAppointments(); calculateRoute(); refreshUndoButtons();
}

function openWaitlistModal(clinic, doctor, dateISO, trDate, timeSlot, hhmm) {
  waitlistDraft = { clinic, doctor, dateISO, trDate, timeSlot, hhmm };
  const info = msById("wlInfoBox");
  if (info) info.innerHTML = `<strong>Seçili Dolu Saat:</strong> ${escapeAttr(clinic)} · ${escapeAttr(doctor)}<br><strong>Tarih & Saat:</strong> ${escapeAttr(trDate)} · ${escapeAttr(hhmm)}<br><small>Bu saatte bir randevu iptal edildiğinde bekleme sırasındaki ilk hasta otomatik olarak atanır.</small>`;
  if (msById("wlName")) msById("wlName").value = session?.name || "";
  if (msById("wlTc")) msById("wlTc").value = msById("pTc")?.value.trim() || msById("onlinePatientTc")?.value.trim() || "";
  msById("waitlistModal")?.classList.remove("hidden");
}
function closeWaitlistModal() { waitlistDraft = null; msById("waitlistModal")?.classList.add("hidden"); }
function submitWaitlistEntry() {
  if (!waitlistDraft) return;
  const name = msById("wlName")?.value.trim() || "", tc = msById("wlTc")?.value.trim() || "";
  if (!name || tc.length !== 11) return showStatus("Ad soyad ve 11 haneli TC zorunludur.", true);
  const pid = tcId(tc), label = `${waitlistDraft.clinic} · ${waitlistDraft.doctor} (${waitlistDraft.trDate} ${waitlistDraft.hhmm})`;
  if (wasmOk()) { cc("wasm_add_patient", "number", ["number", "string", "number"], [pid, name, 30]); cc("wasm_enqueue_waiting", "number", ["number", "string", "string", "number"], [pid, name, label, 1]); wasmSyncQueue(); wasmSyncPatients(); }
  closeWaitlistModal(); refreshQueue(); showStatus(`${name} yedek bekleme sırasına eklendi.`);
}

function loadOnlineDoctors(pref = "") {
  const idxVal = msById("onlineClinicSelect")?.value ?? "", sel = msById("onlineDoctorSelect");
  selectedOnlineSlot = null; if (msById("onlineSelectedLabel")) msById("onlineSelectedLabel").value = "";
  if (idxVal === "") { if (sel) sel.innerHTML = `<option value="">Önce birim seçiniz...</option>`; renderOnlineWeeklyGrid(); return; }
  const docs = wasmClinicDoctors(parseInt(idxVal, 10));
  if (sel) { sel.innerHTML = `<option value="">Doktor seçiniz...</option>` + docs.map(d => `<option value="${escapeAttr(d.name)}">${escapeAttr(d.name)} (${escapeAttr(d.seniority)} Yıl)</option>`).join(""); if (pref && docs.some(d => d.name === pref)) sel.value = pref; }
  renderOnlineWeeklyGrid();
}
function goOnlineClinic(idx) { if (!session) { pendingView = "eHekim"; openAuthModal("login"); return; } switchView("eHekim"); if (msById("onlineClinicSelect")) { msById("onlineClinicSelect").value = String(idx); loadOnlineDoctors(); } }
function goOnlineDoctor(idx, docName) { if (!session) { pendingView = "eHekim"; openAuthModal("login"); return; } switchView("eHekim"); if (msById("onlineClinicSelect")) msById("onlineClinicSelect").value = String(idx); loadOnlineDoctors(docName); }

function renderOnlineWeeklyGrid() {
  const grid = msById("onlineWeeklyGrid"); if (!grid) return;
  const docName = msById("onlineDoctorSelect")?.value || "", cIdx = msById("onlineClinicSelect")?.value ?? "", clinicName = cIdx !== "" ? (clinicsList()[parseInt(cIdx, 10)] || "") : "";
  if (!docName) { grid.innerHTML = `<div class="panel" style="grid-column:1/-1;color:var(--muted);">Hekimin kendine özel çalışma takvimini görmek için birim ve doktor seçiniz.</div>`; return; }
  grid.innerHTML = allowedDates.slice(0, 7).map(d => {
    const sched = getDoctorScheduleFromC(docName, d.iso, d.day);
    if (sched.off) return `<div class="day-col leave"><div class="day-title">${d.day}<br><small>${d.tr}</small></div><div class="day-leave-tag">Kapalı / İzinli</div></div>`;
    const slots = [...sched.morning, ...sched.afternoon];
    if (!slots.length) return `<div class="day-col leave"><div class="day-title">${d.day}<br><small>${d.tr}</small></div><div class="day-leave-tag">Müsait Saat Yok</div></div>`;
    return `<div class="day-col"><div class="day-title">${d.day}<br><small>${d.tr}</small></div>` + slots.map(item => {
      const booked = Number(item.booked) === 1;
      const sel = !booked && selectedOnlineSlot?.dateISO === d.iso && selectedOnlineSlot?.time === item.hhmm;
      if (booked) return `<button type="button" class="slot-pill booked" onclick="openWaitlistModal('${escapeAttr(clinicName)}','${escapeAttr(docName)}','${d.iso}','${d.tr}',${Number(item.slot)},'${escapeAttr(item.hhmm)}')">${escapeAttr(item.hhmm)} · Dolu</button>`;
      return `<button type="button" class="slot-pill${sel ? " selected" : ""}" onclick="selectOnlineSlot('${d.iso}','${d.day}','${d.tr}','${escapeAttr(item.hhmm)}')">${escapeAttr(item.hhmm)}</button>`;
    }).join("") + `</div>`;
  }).join("");
}
function selectOnlineSlot(dateISO, day, tr, time) { selectedOnlineSlot = { dateISO, day, tr, time }; if (msById("onlineSelectedLabel")) msById("onlineSelectedLabel").value = `${tr} (${day}) · ${time}`; renderOnlineWeeklyGrid(); }

function confirmOnlineAppointment() {
  if (!session) { pendingView = "eHekim"; openAuthModal("login"); return; }
  const cIdx = msById("onlineClinicSelect")?.value ?? "", doc = msById("onlineDoctorSelect")?.value || "", name = msById("onlinePatientName")?.value.trim() || "", tc = msById("onlinePatientTc")?.value.trim() || "";
  if (cIdx === "" || !doc || !selectedOnlineSlot || !name || tc.length !== 11) return showStatus("Birim, doktor, slot, ad soyad ve 11 haneli TC zorunlu.", true);
  if (wasmOk() && cc("wasm_is_slot_booked", "number", ["string", "string", "string"], [doc, selectedOnlineSlot.dateISO, selectedOnlineSlot.time]) === 1) return showStatus("Bu saat başka bir hasta tarafından alındı.", true);
  const aid = (parseInt(localStorage.getItem(K.appSeq) || "5000", 10) || 5000) + 1;
  const clinic = clinicsList()[parseInt(cIdx, 10)] || "", day = `${selectedOnlineSlot.tr} (${selectedOnlineSlot.day})`;
  const ownerUserId = isDoctor() ? 0 : (Number(session?.userId) || getOrAssignUserIdByEmail(session?.email));
  const res = cc("wasm_add_online_appointment", "number", ["number", "string", "string", "string", "string", "string", "string", "string"], [aid, clinic, doc, selectedOnlineSlot.dateISO, day, selectedOnlineSlot.time, name, tc]);
  if (res !== 1) return showStatus(res === -3 ? "Bu saat E-Randevu veya E-Hekim tarafında dolu." : "Online randevu oluşturulamadı.", true);
  try { localStorage.setItem(K.appSeq, String(aid)); } catch {}
  wasmSyncOnline();
  const list = msLoadJ(K.onlineApps, []).map(x => Number(x.appId) === aid ? { ...x, ownerUserId, doctorId: getDoctorIdByName(doc), status: "Aktif" } : x);
  msSaveJ(K.onlineApps, list);
  selectedOnlineSlot = null; if (msById("onlineSelectedLabel")) msById("onlineSelectedLabel").value = "";
  renderOnlineWeeklyGrid(); renderOnlineAppointments(); renderSlots(); refreshApps();
  showStatus(`Online randevu oluşturuldu (#${aid}).`);
}

function renderOnlineAppointments() {
  const b = msById("onlineAppointmentsBody"); if (!b || !session) return;
  if (wasmOk()) wasmSyncOnline();
  const list = msLoadJ(K.onlineApps, []).filter(a => a.status !== "İptal" && canAccessAppRecord(a));
  b.innerHTML = list.length ? list.map(a => `<tr><td>#${a.appId}</td><td>${escapeAttr(a.doctor)}</td><td>${escapeAttr(a.clinic)}</td><td>${escapeAttr(a.day)}</td><td>${escapeAttr(a.time)}</td><td>${escapeAttr(a.patientName)}</td><td><button type="button" class="btn-danger" onclick="delOnlineApp(${Number(a.appId)})">İptal</button></td></tr>`).join("") : `<tr><td colspan="7" style="color:var(--muted);">Hesabınıza ait online randevu yok.</td></tr>`;
}

function delOnlineApp(id) {
  const all = msLoadJ(K.onlineApps, []); const target = all.find(a => Number(a.appId) === Number(id));
  if (!target || !canAccessAppRecord(target)) return showStatus("İptal yetkiniz yok.", true);
  if (wasmOk()) cc("wasm_delete_online_appointment", "number", ["number"], [Number(id)]);
  msSaveJ(K.onlineApps, all.filter(a => Number(a.appId) !== Number(id)));
  renderOnlineWeeklyGrid(); renderOnlineAppointments(); renderSlots(); refreshApps(); refreshDoc();
}

function getUnifiedAppointments() {
  const poly = msLoadJ(K.appointments, []).map(a => ({ ...a, channel: a.channel || "poliklinik", status: a.status || "Aktif", timeHHMM: a.timeHHMM || slotNumToHHMM(a.timeSlot), date: a.date || trFromISO(a.dateISO) }));
  const online = msLoadJ(K.onlineApps, []).map(a => ({ ...a, channel: "e-hekim", status: a.status || "Aktif", dateISO: a.dateISO || "", date: a.dateISO ? trFromISO(a.dateISO) : String(a.day || ""), timeHHMM: a.time || a.timeHHMM || "" }));
  return [...poly, ...online].filter(a => a.status !== "İptal" && canAccessAppRecord(a)).sort((x, y) => String(y.dateISO || "").localeCompare(String(x.dateISO || "")));
}
const renderChannelBadge = ch => ch === "e-hekim" ? `<span class="badge-pill" style="background:#eef2ff;color:#3b49b8;border-color:#c7d2fe;">E-Hekim</span>` : `<span class="badge-pill">E-Randevu</span>`;
const renderStatusBadge = st => st === "Güncellendi" ? `<span class="badge-amber">Güncellendi</span>` : `<span class="badge-green">Aktif</span>`;

function refreshApps() {
  refreshUndoButtons(); if (!session) return;
  if (wasmOk()) { wasmSyncApps(); wasmSyncOnline(); }
  const list = getUnifiedAppointments(), b = msById("appointmentsBody");
  if (b) b.innerHTML = list.length ? list.map(a => `<tr><td>#${Number(a.appId)}</td><td>${escapeAttr(a.patientName)}</td><td>${escapeAttr(a.tc || idTc(a.patientId))}</td><td>${escapeAttr(a.clinic)}</td><td>${escapeAttr(a.doctor)}</td><td>${escapeAttr(a.date)}</td><td>${escapeAttr(a.timeHHMM)}</td><td>${renderChannelBadge(a.channel)} ${renderStatusBadge(a.status)}</td><td style="white-space:nowrap;display:flex;gap:6px;"><button type="button" class="btn btn-light" style="padding:5px 9px;font-size:.78rem;" onclick="rescheduleUnifiedApp(${Number(a.appId)}, '${a.channel}')">Saat Değiştir</button><button type="button" class="btn-danger" onclick="cancelUnifiedApp(${Number(a.appId)}, '${a.channel}')">İptal</button></td></tr>`).join("") : `<tr><td colspan="9" style="color:var(--muted);">Hesabınıza ait kayıtlı randevu bulunmuyor.</td></tr>`;
}
function cancelUnifiedApp(id, channel) { if (channel === "e-hekim") { delOnlineApp(id); showStatus(`E-Hekim randevusu #${id} iptal edildi.`); } else delApp(id); }
function rescheduleUnifiedApp(id, channel) {
  const storeKey = channel === "e-hekim" ? K.onlineApps : K.appointments;
  const list = msLoadJ(storeKey, []); const target = list.find(a => Number(a.appId) === Number(id));
  if (!target || !canAccessAppRecord(target)) return showStatus("Güncelleme yetkiniz yok.", true);
  const dow = DAY_TO_DOW[allowedDates.find(x => x.iso === target.dateISO)?.day || "Pazartesi"] ?? 1;
  const sched = getDoctorScheduleFromC(target.doctor, target.dateISO, Object.keys(DAY_TO_DOW).find(k => DAY_TO_DOW[k] === dow) || "Pazartesi");
  const free = [...sched.morning, ...sched.afternoon].find(s => Number(s.booked) === 0);
  if (!free) return showStatus("Boş alternatif saat bulunamadı.", true);
  target.timeHHMM = free.hhmm; target.time = free.hhmm; target.timeSlot = Number(free.slot); target.status = "Güncellendi";
  msSaveJ(storeKey, list);
  if (wasmOk()) {
    if (channel === "e-hekim") { cc("wasm_delete_online_appointment", "number", ["number"], [Number(id)]); cc("wasm_add_online_appointment", "number", ["number", "string", "string", "string", "string", "string", "string", "string"], [Number(id), target.clinic, target.doctor, target.dateISO, target.day || target.date, free.hhmm, target.patientName, target.tc]); wasmSyncOnline(); }
    else { cc("wasm_delete_appointment", "number", ["number"], [Number(id)]); cc("wasm_add_appointment", "number", ["number", "number", "string", "string", "string", "number"], [Number(id), Number(target.patientId || tcId(target.tc || "")), target.clinic, target.doctor, target.date, Number(free.slot)]); wasmSyncApps(); }
  }
  renderOnlineWeeklyGrid(); renderOnlineAppointments(); renderSlots(); refreshApps(); refreshDoc();
  showStatus(`Randevu #${id} saati ${free.hhmm} olarak güncellendi.`);
}

function refreshUndoButtons() {
  const u = msById("undoBtn"), r = msById("redoBtn");
  if (u) u.disabled = !(wasmOk() && cc("wasm_can_undo", "number", [], []) === 1);
  if (r) r.disabled = !(wasmOk() && cc("wasm_can_redo", "number", [], []) === 1);
}
function undoLast() {
  if (!wasmOk()) return;
  const res = cc("wasm_undo", "number", [], []);
  if (res === 1 || res === 2) { wasmSyncApps(); refreshApps(); refreshPatients(); renderOnlineWeeklyGrid(); renderSlots(); showStatus("Son işlem geri alındı."); }
  else showStatus("Geri alınacak işlem yok.", true);
}
function redoLast() {
  if (!wasmOk()) return;
  const res = cc("wasm_redo", "number", [], []);
  if (res === 1 || res === 2) { wasmSyncApps(); refreshApps(); refreshPatients(); renderOnlineWeeklyGrid(); renderSlots(); showStatus("İşlem yinelendi."); }
  else showStatus("Yinelenecek işlem yok.", true);
}

function goHomeClinic() { const v = msById("homeClinicSelect")?.value ?? ""; if (v === "") return showStatus("Birim seçin.", true); openClinicDetail(parseInt(v, 10)); }
function goClinic(idx) { if (msById("clinicSelect")) msById("clinicSelect").value = String(idx); loadDoctors(); maxUnlockedStep = Math.max(maxUnlockedStep, 2); switchView("wizard"); goToStep(2); }
function goClinicDoctor(idx, docName) { if (msById("clinicSelect")) msById("clinicSelect").value = String(idx); loadDoctors(docName); maxUnlockedStep = Math.max(maxUnlockedStep, 3); switchView("wizard"); goToStep(3); }
function buildDates() {
  if (wasmOk()) { const dts = wasmJson("wasm_get_dates", 0); if (Array.isArray(dts) && dts.length) { allowedDates = dts; selectedDateISO = dts[0].iso; renderDates(); return; } }
}
function renderDates() { const g = msById("dateCardsGrid"); if (g) g.innerHTML = allowedDates.map(d => `<div class="date-card${d.iso === selectedDateISO ? " selected" : ""}" onclick="selectedDateISO='${d.iso}';selectedSlot=null;renderDates();renderSlots();updateSummary();"><div style="font-weight:800;font-size:.82rem;">${d.day}</div><div style="font-size:.76rem;color:var(--muted);">${d.tr}</div></div>`).join(""); }
function loadDoctors(pref = "") {
  const raw = msById("clinicSelect")?.value ?? "", box = msById("doctorCards"); selectedDoctor = ""; selectedSlot = null;
  if (raw === "") { if (box) box.innerHTML = `<div style="color:var(--muted);">Önce tıbbi birim seçiniz.</div>`; updateSummary(); return; }
  const docs = wasmClinicDoctors(parseInt(raw, 10));
  if (pref && docs.some(d => d.name === pref)) selectedDoctor = pref;
  if (box) {
    box.innerHTML = docs.map(d => `<div class="doc-card${d.name === selectedDoctor ? " selected" : ""}" data-doc="${escapeAttr(d.name)}"><strong>${escapeAttr(d.name)}</strong><div style="color:var(--muted);font-size:.82rem;">${escapeAttr(d.seniority)} Yıl Kıdem</div></div>`).join("");
    box.querySelectorAll(".doc-card[data-doc]").forEach(card => card.addEventListener("click", () => { loadDoctors(card.getAttribute("data-doc") || ""); renderSlots(); }));
  }
  updateSummary();
}
function renderSlots() {
  const activeDay = allowedDates.find(x => x.iso === selectedDateISO) || { iso: selectedDateISO, tr: trFromISO(selectedDateISO), day: "Pazartesi" };
  const cIdx = msById("clinicSelect")?.value ?? "", clinicName = cIdx !== "" ? (clinicsList()[parseInt(cIdx, 10)] || "") : "";
  const sched = selectedDoctor ? getDoctorScheduleFromC(selectedDoctor, activeDay.iso, activeDay.day) : { off: 0, morning: [], afternoon: [] };
  const put = (id, list) => {
    const el = msById(id); if (!el) return;
    if (!selectedDoctor) { el.innerHTML = `<div style="grid-column:1/-1;color:var(--muted);font-size:.85rem;">Önce doktor seçiniz.</div>`; return; }
    if (sched.off) { el.innerHTML = `<div style="grid-column:1/-1;color:var(--muted);font-size:.85rem;">Doktor bu gün (${activeDay.day}) çalışmamaktadır.</div>`; return; }
    el.innerHTML = list.map(item => {
      const booked = Number(item.booked) === 1, sel = !booked && Number(selectedSlot) === Number(item.slot);
      if (booked) return `<button type="button" class="slot-btn booked" onclick="openWaitlistModal('${escapeAttr(clinicName)}','${escapeAttr(selectedDoctor)}','${activeDay.iso}','${activeDay.tr}',${Number(item.slot)},'${escapeAttr(item.hhmm)}')"><strong>${escapeAttr(item.hhmm)}</strong><span>Dolu · Yedek</span></button>`;
      return `<button type="button" class="slot-btn${sel ? " selected" : ""}" onclick="selectedSlot=${Number(item.slot)};renderSlots();updateSummary();"><strong>${escapeAttr(item.hhmm)}</strong><span>Müsait</span></button>`;
    }).join("");
  };
  put("morningSlotGrid", sched.morning); put("afternoonSlotGrid", sched.afternoon);
}
function goToStep(s) {
  if (s === 2 && (msById("clinicSelect")?.value ?? "") === "") return showStatus("Önce birim seçin.", true);
  if (s === 3 && !selectedDoctor) return showStatus("Önce doktor seçin.", true);
  if (s > maxUnlockedStep) return showStatus("Önce mevcut adımı tamamlayın.", true);
  if (s === 5 && !requireWizardAuthForConfirm()) return;
  currentStep = s;
  for (let i = 1; i <= 5; i++) { msById("pane-" + i)?.classList.toggle("hidden", i !== s); msById("st-" + i)?.classList.toggle("active", i === s); }
  const t = ["", "Tıbbi Birimler", "Doktor Seçimi", "Tarih & Saat", "Kişisel Bilgiler", "Onay"];
  if (msById("stepHeading")) msById("stepHeading").textContent = t[s];
  if (msById("nextBtn")) msById("nextBtn").textContent = s === 5 ? "Onayla ✓" : "İleri →";
  if (s === 3) renderSlots();
  if (s === 5 && msById("confirmBox")) {
    const cName = clinicsList()[parseInt(msById("clinicSelect")?.value || "0", 10)] || "", trDate = allowedDates.find(x => x.iso === selectedDateISO)?.tr || trFromISO(selectedDateISO);
    msById("confirmBox").innerHTML = `<strong>Birim:</strong> ${escapeAttr(cName)}<br><strong>Doktor:</strong> ${escapeAttr(selectedDoctor)}<br><strong>Tarih:</strong> ${escapeAttr(trDate)}<br><strong>Saat:</strong> ${selectedSlot !== null ? slotNumToHHMM(selectedSlot) : "-"}`;
  }
  updateSummary();
}
function prevStep() { if (currentStep > 1) goToStep(currentStep - 1); }
function nextStep() {
  if (currentStep === 1 && (msById("clinicSelect")?.value ?? "") === "") return showStatus("Birim seçin.", true);
  if (currentStep === 2 && !selectedDoctor) return showStatus("Doktor seçin.", true);
  if (currentStep === 3 && (!selectedDateISO || selectedSlot === null)) return showStatus("Tarih ve saat seçin.", true);
  if (currentStep === 4 && (!msById("pFirst")?.value.trim() || (msById("pTc")?.value.length || 0) !== 11 || !msById("kvkkCheck")?.checked)) return showStatus("Ad, TC ve KVKK zorunlu.", true);
  if (currentStep === 5) return confirmApp();
  const next = currentStep + 1; if (next === 5 && !requireWizardAuthForConfirm()) return;
  maxUnlockedStep = Math.max(maxUnlockedStep, next); goToStep(next);
}
function updateSummary() { const raw = msById("clinicSelect")?.value ?? "", c = raw !== "" ? (clinicsList()[parseInt(raw, 10)] || "Seçilmedi") : "Seçilmedi", d = allowedDates.find(x => x.iso === selectedDateISO), sl = selectedSlot !== null ? slotNumToHHMM(selectedSlot) : ""; if (msById("s-clinic")) msById("s-clinic").textContent = c; if (msById("s-doctor")) msById("s-doctor").textContent = selectedDoctor || "Seçilmedi"; if (msById("s-datetime")) msById("s-datetime").textContent = d ? d.tr + (sl ? " • " + sl : "") : "Seçilmedi"; const p = ((msById("pFirst")?.value || "") + " " + (msById("pLast")?.value || "")).trim(); if (msById("s-patient")) msById("s-patient").textContent = p || "Girilmedi"; msById("stepTrailBox")?.classList.toggle("hidden", currentStep < 3); if (msById("trailClinicVal")) msById("trailClinicVal").textContent = c; if (msById("trailDoctorVal")) msById("trailDoctorVal").textContent = selectedDoctor || "-"; }
function confirmApp() {
  if (!requireWizardAuthForConfirm()) return;
  const tc = msById("pTc")?.value.trim() || "", aid = (parseInt(localStorage.getItem(K.appSeq) || "5000", 10) || 5000) + 1;
  const name = ((msById("pFirst")?.value || "") + " " + (msById("pLast")?.value || "")).trim(), clinic = clinicsList()[parseInt(msById("clinicSelect")?.value || "0", 10)] || "", trDate = allowedDates.find(x => x.iso === selectedDateISO)?.tr || trFromISO(selectedDateISO);
  const ownerUserId = Number(session?.userId) || getOrAssignUserIdByEmail(session?.email);
  const pid = tcId(tc); cc("wasm_add_patient", "number", ["number", "string", "number"], [pid, name, 30]);
  const res = cc("wasm_add_appointment", "number", ["number", "number", "string", "string", "string", "number"], [aid, pid, clinic, selectedDoctor, trDate, selectedSlot]);
  if (res !== 1) return showStatus(res === -3 ? "Seçilen saat dolu." : "Randevu oluşturulamadı.", true);
  try { localStorage.setItem(K.appSeq, String(aid)); } catch {}
  wasmSyncApps(); wasmSyncPatients();
  msSaveJ(K.appointments, msLoadJ(K.appointments, []).map(x => Number(x.appId) === aid ? { ...x, ownerUserId, doctorId: getDoctorIdByName(selectedDoctor), channel: "poliklinik", status: "Aktif" } : x));
  clearWizardDraft(); renderOnlineWeeklyGrid(); openPatientInfo("appointments");
}

function setAuthTab(tab) { const valid = tab === "register" || tab === "admin" ? tab : "login"; ["login", "register", "admin"].forEach(t => { msById("authTab-" + t)?.classList.toggle("active", t === valid); msById("authPane-" + t)?.classList.toggle("hidden", t !== valid); }); }
function openAuthModal(tab = "login") { closeDoctorAuthModal(false); setAuthTab(tab === "admin" || tab === "register" ? tab : "login"); msById("authModal")?.classList.remove("hidden"); }
function closeAuthModal(clearPending = true) { if (clearPending) { pendingView = null; pendingWizardResume = false; } msById("authModal")?.classList.add("hidden"); }
function openDoctorAuthModal() { closeAuthModal(false); msById("doctorAuthModal")?.classList.remove("hidden"); }
function closeDoctorAuthModal(clearPending = true) { if (clearPending) { pendingView = null; pendingWizardResume = false; } msById("doctorAuthModal")?.classList.add("hidden"); }

function hasRoleConflictInC(expectedRole, email) {
  if (!wasmOk()) return false;
  return cc("wasm_check_login_role_conflict", "number", ["string", "string"], [String(expectedRole), String(email)]) === 1;
}

function finishUserAuthNavigation(fallbackView = "home") {
  closeAuthModal(false); pendingView = null; restoreSession();
  if (pendingWizardResume && session?.role === "user" && restoreWizardDraftToConfirm()) return;
  clearWizardDraft(); switchView(fallbackView);
}
async function submitRegister() {
  const name = msById("regName")?.value.trim() || "", email = norm(msById("regEmail")?.value || ""), pass = msById("regPassword")?.value || "";
  if (!name || !email || pass.length < 6) return showStatus("Ad soyad, e-posta ve en az 6 karakter şifre girin.", true);
  if (hasRoleConflictInC("user", email)) return showStatus("Bu e-posta ile hasta hesabı açılamaz.", true);
  const uid = nextUserId(), res = cc("wasm_add_user", "number", ["string", "string", "string", "string"], [name, email, pass, randomSaltHex()]);
  if (res === 0) return showStatus("Bu e-posta zaten kayıtlı.", true);
  wasmSyncUsers();
  const users = msLoadJ(K.users, []); const rec = users.find(u => norm(u.email) === email); if (rec && !rec.userId) { rec.userId = uid; msSaveJ(K.users, users); }
  sessionStart("user", email, name, "", { userId: rec?.userId || uid });
  finishUserAuthNavigation(pendingView || "home");
}
async function submitLogin(expectedRole = "user") {
  const role = expectedRole === "admin" ? "admin" : "user";
  const e = norm((role === "admin" ? msById("adminAuthEmail")?.value : msById("authEmail")?.value) || "");
  const p = (role === "admin" ? msById("adminAuthPassword")?.value : msById("authPassword")?.value) || "";
  if (hasRoleConflictInC(role, e)) return showStatus("Bu giriş bölümü seçilen hesaba kapalıdır.", true);
  if (role === "admin") {
    const ad = wasmCallJson("wasm_login_admin", ["string", "string"], [e, p]);
    if (ad?.role === "admin") { clearWizardDraft(); sessionStart("admin", ad.email, "", ""); closeAuthModal(true); restoreSession(); switchView(pendingView === "dsLab" ? "dsLab" : "adminPanel"); return; }
    return showStatus("Yönetici girişi hatalı.", true);
  }
  const usr = wasmCallJson("wasm_login_user", ["string", "string"], [e, p]);
  if (usr?.role === "user") { sessionStart("user", usr.email, usr.name, "", { userId: getOrAssignUserIdByEmail(usr.email) }); finishUserAuthNavigation(pendingView || "home"); return; }
  showStatus("Hasta girişi hatalı.", true);
}
async function submitDoctorLogin() {
  const e = norm(msById("docAuthEmail")?.value || ""), p = msById("docAuthPassword")?.value || "";
  if (hasRoleConflictInC("doctor", e)) return showStatus("Doktor Girişi yalnızca hekim hesaplarını kabul eder.", true);
  const doc = wasmCallJson("wasm_login_doctor", ["string", "string"], [e, p]);
  if (doc?.role === "doctor") { clearWizardDraft(); sessionStart("doctor", doc.email, "", doc.name, { docId: doc.docId, clinicIndex: doc.clinicIndex, clinic: doc.clinic }); closeDoctorAuthModal(true); restoreSession(); switchView((pendingView === "eHekim" || pendingView === "eSonuc" || pendingView === "queue") ? pendingView : "doctorPanel"); return; }
  showStatus("Doktor girişi hatalı.", true);
}
function logout() { if (wasmOk()) cc("wasm_session_clear", "number", [], []); session = null; pendingView = null; selectedDoctor = ""; selectedSlot = null; selectedOnlineSlot = null; clearWizardDraft(); try { localStorage.removeItem(K.session); } catch {} restoreSession(); switchView("home"); }
function restoreSession() {
  const g = wasmOk() ? wasmSessionGet() : null, saved = msLoadJ(K.session, null);
  session = g ? { role: g.role, userId: Number(saved?.userId) || (g.role === "user" ? getOrAssignUserIdByEmail(g.email) : 0), docId: Number(saved?.docId) || 0, email: g.email || "", name: g.name || "", doctorName: g.doctorName || "", clinicIndex: saved?.clinicIndex, clinic: saved?.clinic || "", exp: Date.now() + (Number(g.remaining) || 0) * 1000 } : null;
  if (session) msSaveJ(K.session, session); else try { localStorage.removeItem(K.session); } catch {}
  const ok = Boolean(session), staff = isStaff(), admin = isAdmin(), doctor = isDoctor();
  if (msById("roleBadge")) msById("roleBadge").textContent = ok ? (session.doctorName || session.name || session.role) : "Misafir";
  msById("loginOpenBtn")?.classList.toggle("hidden", ok);
  msById("logoutBtn")?.classList.toggle("hidden", !ok);
  msById("nav-doctorPanel")?.classList.toggle("hidden", !doctor);
  msById("nav-adminPanel")?.classList.toggle("hidden", !admin);
  msById("nav-dsLab")?.classList.toggle("hidden", !admin);
  msById("nav-queue")?.classList.toggle("hidden", !staff);
  msById("nav-patientsDropdownItem")?.classList.toggle("hidden", !staff);
  msById("tabBtnPatients")?.classList.toggle("hidden", !staff);
  msById("patientAddResultBtn")?.classList.toggle("hidden", !staff);
  if (typeof window.msSyncNavVisibility === "function") window.msSyncNavVisibility();
}

function loadScheduleInputsForDoctor(docName, morningId, afternoonId, prefix) {
  const sched = getDoctorScheduleFromC(docName, allowedDates[0]?.iso || "", "Pazartesi");
  if (msById(morningId)) msById(morningId).value = (sched.morning || []).map(x => x.hhmm).join(", ");
  if (msById(afternoonId)) msById(afternoonId).value = (sched.afternoon || []).map(x => x.hhmm).join(", ");
  DAYS_ORDER.forEach(d => { const cb = msById(prefix + d); if (cb) cb.checked = Number(sched.off) === 1; });
}
function loadDoctorScheduleEditor() { const doc = getLoggedInDoctorInfo(); if (doc) loadScheduleInputsForDoctor(doc.name, "docMorningSlotsInput", "docAfternoonSlotsInput", "docOff-"); }
function saveScheduleToCAndStorage(docId, docName, morningId, afternoonId, prefix) {
  const mCsv = parseSlotCsvToNums(msById(morningId)?.value).join(",");
  const aCsv = parseSlotCsvToNums(msById(afternoonId)?.value).join(",");
  const mask = buildOffMaskFromCheckboxes(prefix);
  if (wasmOk()) cc("wasm_set_doctor_schedule_csv", "number", ["number", "string", "string", "string"], [Number(docId), mCsv, aCsv, mask]);
  const map = msLoadJ(K.schedules, {});
  map[String(docId)] = { morning: parseSlotCsvToNums(mCsv), afternoon: parseSlotCsvToNums(aCsv), offMask: mask };
  msSaveJ(K.schedules, map);
  renderOnlineWeeklyGrid(); renderSlots();
  showStatus(`${docName} çalışma takvimi C backend üzerinde güncellendi.`);
}
function saveOwnDoctorSchedule() { const doc = getLoggedInDoctorInfo(); if (!doc) return; saveScheduleToCAndStorage(doc.docId, doc.name, "docMorningSlotsInput", "docAfternoonSlotsInput", "docOff-"); }
function populateAdminScheduleDoctorSelect() {
  const sel = msById("adminSchedDocSelect"); if (!sel) return;
  const docs = wasmAllDoctors(); const prev = sel.value;
  sel.innerHTML = docs.map(d => `<option value="${Number(d.docId)}">${escapeAttr(d.name)} (${escapeAttr(d.clinic)})</option>`).join("");
  if (prev && docs.some(d => String(d.docId) === prev)) sel.value = prev;
  loadAdminScheduleEditor();
}
function loadAdminScheduleEditor() {
  const docId = Number(msById("adminSchedDocSelect")?.value || 0);
  const doc = wasmAllDoctors().find(d => Number(d.docId) === docId);
  if (doc) loadScheduleInputsForDoctor(doc.name, "adminMorningSlotsInput", "adminAfternoonSlotsInput", "adminOff-");
}
function saveAdminDoctorSchedule() {
  const docId = Number(msById("adminSchedDocSelect")?.value || 0);
  const doc = wasmAllDoctors().find(d => Number(d.docId) === docId);
  if (!doc) return;
  saveScheduleToCAndStorage(doc.docId, doc.name, "adminMorningSlotsInput", "adminAfternoonSlotsInput", "adminOff-");
}

function refreshDoc() {
  if (!session?.doctorName) return;
  const doc = getLoggedInDoctorInfo();
  if (msById("doctorClinicSubtitle")) msById("doctorClinicSubtitle").textContent = doc ? `${doc.name} · ${doc.clinic} (${doc.seniority} Yıl Kıdem)` : session.doctorName;
  const b = msById("doctorOnlineBody"); if (b) { wasmSyncOnline(); const list = msLoadJ(K.onlineApps, []).filter(a => a.status !== "İptal" && canAccessAppRecord(a)); b.innerHTML = list.length ? list.map(a => `<tr><td>#${a.appId}</td><td>${escapeAttr(a.day)}</td><td>${escapeAttr(a.time)}</td><td>${escapeAttr(a.patientName)}</td><td>${escapeAttr(a.tc)}</td><td><button type="button" class="btn-danger" onclick="delOnlineApp(${Number(a.appId)})">İptal</button></td></tr>`).join("") : `<tr><td colspan="6" style="color:var(--muted);">Online randevu yok.</td></tr>`; }
  const pb = msById("doctorPolyBody"); if (pb) { wasmSyncApps(); const plist = msLoadJ(K.appointments, []).filter(a => a.status !== "İptal" && canAccessAppRecord(a)); pb.innerHTML = plist.length ? plist.map(a => `<tr><td>#${a.appId}</td><td>${escapeAttr(a.date)}</td><td>${escapeAttr(slotNumToHHMM(a.timeSlot))}</td><td>${escapeAttr(a.patientName)}</td><td>${escapeAttr(a.tc || idTc(a.patientId))}</td><td>${escapeAttr(a.clinic)}</td></tr>`).join("") : `<tr><td colspan="6" style="color:var(--muted);">Poliklinik randevusu yok.</td></tr>`; }
}
async function addDoctorByAdmin() {
  const docs = msLoadJ(K.doctors, []); const name = msById("newDocName")?.value.trim() || "", idx = parseInt(msById("newDocClinic")?.value || "0", 10), email = norm(msById("newDocEmail")?.value || ""), rawPass = (msById("newDocPass")?.value || "").trim();
  if (!name || !email) return showStatus("Doktor adı ve e-posta zorunlu.", true);
  const docId = (Date.now() % 90000) + 10000, pass = rawPass || ("Doc#" + docId + "!Medeniyet2026"), cred = await makeCredentialPair(pass);
  cc("wasm_add_doctor", "number", ["number", "string", "number", "number", "string", "string", "string"], [docId, name, idx, 5, email, cred.passwordSalt, cred.passwordHash]);
  docs.push({ docId, name, clinicIndex: idx, clinic: clinicsList()[idx] || "", seniority: 5, email, ...cred });
  msSaveJ(K.doctors, docs); refreshAdmin(); populateAdminScheduleDoctorSelect(); showStatus(`${name} hesabı oluşturuldu.`);
}
async function updateDoctorCredentialsByAdmin(docId) {
  const email = norm(msById("docEmailEdit-" + docId)?.value || ""), passEl = msById("docPassEdit-" + docId), newPass = (passEl?.value || "").trim();
  const docs = msLoadJ(K.doctors, []), target = docs.find(d => Number(d.docId) === Number(docId)); if (!target || !email) return;
  target.email = email;
  if (newPass) { const cred = await makeCredentialPair(newPass); target.passwordSalt = cred.passwordSalt; target.passwordHash = cred.passwordHash; }
  cc("wasm_set_doctor_auth", "number", ["number", "string", "string", "string"], [Number(docId), target.email, target.passwordSalt || "", target.passwordHash || ""]);
  msSaveJ(K.doctors, docs); if (passEl) passEl.value = ""; refreshAdmin(); showStatus("Doktor bilgileri güncellendi.");
}
function refreshAdmin() {
  const b = msById("adminDoctorsBody"); if (!b) return;
  const docs = wasmAllDoctors();
  b.innerHTML = docs.map(d => `<tr><td>#${d.docId}</td><td><strong>${escapeAttr(d.name)}</strong></td><td>${escapeAttr(d.clinic)}</td><td><input id="docEmailEdit-${Number(d.docId)}" value="${escapeAttr(d.email)}" style="width:100%;min-width:190px;padding:6px 8px;border:1px solid var(--border);border-radius:7px;"/></td><td><input id="docPassEdit-${Number(d.docId)}" type="password" placeholder="Yeni şifre (opsiyonel)" style="width:100%;min-width:155px;padding:6px 8px;border:1px solid var(--border);border-radius:7px;"/></td><td style="white-space:nowrap;display:flex;gap:6px;"><button type="button" class="btn btn-cyan" style="padding:6px 10px;font-size:.8rem;" onclick="updateDoctorCredentialsByAdmin(${Number(d.docId)})">Kaydet</button><button type="button" class="btn-danger" onclick="remDoc(${Number(d.docId)})">Çıkar</button></td></tr>`).join("");
}
function remDoc(id) { cc("wasm_remove_doctor", "number", ["number"], [Number(id)]); msSaveJ(K.doctors, msLoadJ(K.doctors, []).filter(d => d.docId !== id)); refreshAdmin(); populateAdminScheduleDoctorSelect(); }

function refreshPatients(prefix = "") {
  if (!session || !isStaff()) return;
  const b = msById("patientsBody"); if (!b) return;
  const q = norm(prefix);
  const arr = wasmJson("wasm_get_patients").filter(p => !q || norm(p.name).includes(q) || String(p.id).includes(q));
  b.innerHTML = arr.length ? arr.map(p => `<tr><td>${escapeAttr(idTc(p.id) || p.id)}</td><td>${escapeAttr(p.name)}</td><td>${Number(p.age) || 30}</td><td>${isAdmin() ? `<button type="button" class="btn-danger" onclick="delPatient(${Number(p.id)})">Sil</button>` : "-"}</td></tr>`).join("") : `<tr><td colspan="4" style="color:var(--muted);">Kayıt bulunamadı.</td></tr>`;
}
function delPatient(pid) { if (cc("wasm_delete_patient", "number", ["number"], [Number(pid)]) === 1) refreshPatients(msById("patientTrieInput")?.value || ""); }
function setQueueMode(mode) { queueMode = mode === "pq" ? "pq" : "fifo"; const isFifo = queueMode === "fifo"; msById("queuePaneFifo")?.classList.toggle("hidden", !isFifo); msById("queuePanePq")?.classList.toggle("hidden", isFifo); if (isFifo) refreshQueue(); else refreshPriorityQueue(); }
function enqueueWaiting() { const tc = msById("qTc")?.value.trim() || "", n = msById("qName")?.value.trim() || "", c = msById("qClinic")?.value.trim() || "Yedek"; if (tc.length !== 11 || !n) return; cc("wasm_enqueue_waiting", "number", ["number", "string", "string", "number"], [tcId(tc), n, c, 1]); wasmSyncQueue(); refreshQueue(); }
function refreshQueue() { const b = msById("queueBody"); if (!b) return; const list = wasmJson("wasm_get_waiting_queue"); b.innerHTML = list.length ? list.map((x, i) => `<tr><td>${i + 1}</td><td>${escapeAttr(idTc(x.patientId))}</td><td>${escapeAttr(x.name)}</td><td>${escapeAttr(x.clinic)}</td></tr>`).join("") : `<tr><td colspan="4" style="color:var(--muted);">Bekleme listesi boş.</td></tr>`; }
function enqueuePriority() { const tc = msById("pqTc")?.value.trim() || "", n = msById("pqName")?.value.trim() || "", c = msById("pqClinic")?.value.trim() || "Triyaj", pr = parseInt(msById("pqPriority")?.value || "3", 10) || 3; if (tc.length !== 11 || !n) return; cc("wasm_pq_enqueue", "number", ["number", "string", "string", "number"], [tcId(tc), n, c, pr]); wasmSyncPq(); refreshPriorityQueue(); }
function refreshPriorityQueue() { const b = msById("pqBody"); if (!b) return; const list = wasmJson("wasm_pq_get"); b.innerHTML = list.length ? list.map((x, i) => `<tr><td>#${i + 1}</td><td>${x.priority}</td><td>${escapeAttr(idTc(x.patientId))}</td><td>${escapeAttr(x.name)}</td><td>${escapeAttr(x.clinic)}</td></tr>`).join("") : `<tr><td colspan="5" style="color:var(--muted);">Öncelikli liste boş.</td></tr>`; }

function renderResultsAll() { if (!session) return; const list = msLoadJ(K.results, []).filter(canAccessResultRecord); const b1 = msById("eSonucBody"); if (b1) b1.innerHTML = list.length ? list.map(r => `<tr><td>#${r.resId}</td><td>${escapeAttr(trFromISO(r.dateISO))}</td><td>${escapeAttr(r.clinic)}</td><td>${escapeAttr(r.title)}</td><td>${escapeAttr(r.patientName)}</td><td>${escapeAttr(r.authorName)}</td><td><button type="button" class="btn btn-cyan" onclick="openDocPreview(${r.resId})">Belgeyi Gör</button></td></tr>`).join("") : `<tr><td colspan="7" style="color:var(--muted);">Sonuç belgesi yok.</td></tr>`; }
function renderESonucView() { msById("resultEditorCard")?.classList.toggle("hidden", !isStaff()); renderResultsAll(); }
function submitMedicalResult() { if (!isStaff()) return; const list = msLoadJ(K.results, []); list.unshift({ resId: Date.now() % 9000 + 1000, clinicIndex: parseInt(msById("resClinicSelect")?.value || "0", 10), clinic: clinicsList()[parseInt(msById("resClinicSelect")?.value || "0", 10)] || "", patientTc: msById("resPatientTc")?.value.trim() || "", patientName: msById("resPatientName")?.value.trim() || "", title: msById("resTitle")?.value.trim() || "", category: msById("resCategory")?.value || "Laboratuvar", dateISO: msById("resDate")?.value || "", summary: msById("resSummary")?.value.trim() || "", authorName: session.doctorName || session.email, ownerUserId: 0, doctorId: getCurrentDoctorId() }); msSaveJ(K.results, list); renderResultsAll(); }
function openDocPreview(resId) { const r = msLoadJ(K.results, []).find(x => Number(x.resId) === Number(resId)); if (!r) return; previewingResultId = resId; if (msById("docPreviewBody")) msById("docPreviewBody").innerHTML = `<div class="doc-sheet"><h3>${escapeAttr(r.title)}</h3><p>${escapeAttr(r.summary)}</p></div>`; msById("docPreviewModal")?.classList.remove("hidden"); }
function closeDocPreview() { previewingResultId = null; msById("docPreviewModal")?.classList.add("hidden"); }
function downloadCurrentResultDoc() {}
function printCurrentResultDoc() { window.print(); }

function calculateRoute() {
  const s = parseInt(msById("srcNode")?.value || "0", 10), d = parseInt(msById("dstNode")?.value || "6", 10), algo = msById("routeAlgoSelect")?.value || "dijkstra";
  const r = wasmCallJson(algo === "bfs" ? "wasm_shortest_path_bfs" : "wasm_shortest_path_dijkstra", ["number", "number"], [s, d]);
  lastRouteData = r;
  if (msById("routeResult")) msById("routeResult").innerHTML = `<strong>Mesafe:</strong> ${r.distance ?? -1} m`;
}
function resetBlockedEdges() { EDGES.forEach(([a, b]) => cc("wasm_set_edge_blocked", "number", ["number", "number", "number"], [a, b, 0])); calculateRoute(); }
function openGraphInNewWindow() {}

function refreshDsLab() { if (!isAdmin() || !wasmOk()) return; const st = wasmJson("wasm_get_ds_stats"); const g = msById("dsStatsGrid"); if (g) g.innerHTML = `<div class="ds-card"><div class="ds-k">Randevu</div><div class="ds-v">${st.appointmentCount || 0} / ${st.onlineCount || 0}</div></div>`; }
function runDsEdgeTests() { if (!isAdmin() || !wasmOk()) return; const r = wasmJson("wasm_run_edge_tests"); if (msById("edgeTestSummary")) msById("edgeTestSummary").textContent = `${r.passed}/${r.total}`; }
function runDsBenchmarks() { if (!isAdmin() || !wasmOk()) return; const b = wasmJson("wasm_run_benchmarks", 500); if (msById("benchResultBody")) msById("benchResultBody").innerHTML = `<tr><td>Dijkstra</td><td>${b.dijkstra1000Ms} ms</td></tr>`; }

function onGlobalSearchInput() {}
function runSearch() {}
function clearSearch() {}

function applyUrlNavigation() { const v = new URLSearchParams(location.search).get("view"); if (v) switchView(v); }
function bindEnterShortcuts() {
  document.addEventListener("keydown", e => { if (e.key === "Escape") { closeAuthModal(true); closeDoctorAuthModal(true); closeWaitlistModal(); closeDocPreview(); } });
}

document.addEventListener("DOMContentLoaded", async () => {
  try {
    await waitForWasm();
    wasmLoadStatic();
    await initStores();
    wasmRestore();
    populateAll();
    restoreSession();
    bindEnterShortcuts();
    applyUrlNavigation();
  } catch (err) {
    showStatus("Başlatma hatası: " + (err?.message || err), true);
  }
});