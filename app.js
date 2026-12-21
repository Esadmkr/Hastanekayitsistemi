const K = {
  admin: "ms_admin_v4",
  users: "ms_users_v4",
  doctors: "ms_doctors_v4",
  schedules: "ms_doctor_schedules_v4",
  clinicalDump: "ms_clinical_dump_v5",
  history: "ms_history_stack_v5",
  onlineApps: "ms_online_appointments_v4",
  queue: "ms_queue_v4",
  pq: "ms_pq_v4",
  queueArchive: "ms_queue_archive_v4",
  queueHistory: "ms_queue_history_v4",
  results: "ms_results_v4",
  session: "ms_session_v4",
  tcMap: "ms_tc_map_v4",
  appSeq: "ms_app_seq_v4"
};

const WIZARD_DRAFT_KEY = "ms_pending_wizard_v4";

const BANNER_PANORAMAS = [
  "img/5d1c86-7-draft.jpg",
  "img/jzdvYwlw7f6EXyxp.jpg",
  "img/de75c0d2-a355-509c-8b27-68a8010b291d.jpg",
  "img/file_data_af3f15_6.jpg"
];

const CORP_BANNER_OVERLAY = "linear-gradient(to right, rgba(14, 40, 75, 0.64) 0%, rgba(18, 54, 96, 0.34) 55%, rgba(18, 54, 96, 0.14) 100%)";

const CORPORATE_PAGES = {
  "hakkimizda": {
    title: "Hakkımızda",
    breadcrumb: "Hakkımızda",
    tag: "KURUMSAL",
    desc: "Medeniyet Sağlık kampüsü, klinik yapılanmamız ve hasta odaklı sağlık hizmet anlayışımız hakkında bilgi edinin.",
    bg: "img/hastane-bina.jpg"
  },
  "vizyon-misyon": {
    title: "Vizyon / Misyon",
    breadcrumb: "Vizyon / Misyon",
    tag: "KURUMSAL",
    desc: "Çağdaş tıp standartları, bilimsel hekimlik ve insan odaklı bakım anlayışımızı şekillendiren temel hedeflerimiz.",
    bg: "img/vizyon-misyon.png"
  },
  "kalite-politikamiz": {
    title: "Kalite Politikamız",
    breadcrumb: "Kalite Politikamız",
    tag: "KURUMSAL",
    desc: "Hasta güvenliği, etik değerler ve ulusal Sağlıkta Kalite Standartlarına tam uyum ilkelerimiz.",
    bg: "img/kalite-politikasi.jpg"
  },
  "kurum-bilgileri": {
    title: "Kurum Bilgileri",
    breadcrumb: "Kurum Bilgileri",
    tag: "KURUMSAL",
    desc: "Medeniyet Sağlık kampüs adresleri, kurumsal sicil numaraları ve resmi iletişim kanallarımız.",
    bg: "img/hastane-bina.jpg"
  }
};

const SEED_DOC_CREDENTIALS = {
  "Prof. Dr. Mehmet Eren": { email: "m.eren@medeniyet.edu.tr", pass: "Meren#2026!" },
  "Prof. Dr. Fatma Karahan": { email: "f.karahan@medeniyet.edu.tr", pass: "Fkarahan#2026!" },
  "Uzm. Dr. Ali Vural": { email: "a.vural@medeniyet.edu.tr", pass: "Avural#2026!" },
  "Op. Dr. Hakan Demir": { email: "h.demir@medeniyet.edu.tr", pass: "Hdemir#2026!" },
  "Doç. Dr. Deniz Arslan": { email: "d.arslan@medeniyet.edu.tr", pass: "Darslan#2026!" },
  "Doc. Dr. Deniz Arslan": { email: "d.arslan@medeniyet.edu.tr", pass: "Darslan#2026!" }
};

const DAY_TO_DOW = { "Pazar": 0, "Pazartesi": 1, "Salı": 2, "Çarşamba": 3, "Perşembe": 4, "Cuma": 5, "Cumartesi": 6 };
const DAYS_ORDER = ["Pazartesi", "Salı", "Çarşamba", "Perşembe", "Cuma", "Cumartesi"];
const APP_STATUSES = ["Bekliyor", "Onaylandı", "Tamamlandı", "İptal"];

let LOCS = [], EDGES = [];
let currentStep = 1, maxUnlockedStep = 1, activeClinicIdx = 0, activeClinicLetter = "", activeCorporatePage = "hakkimizda", activeDoctorDetail = null;
let selectedDoctor = "", selectedDateISO = "", selectedSlot = null, allowedDates = [];
let session = null, pendingView = null, pendingPatientTab = "appointments", activeDoctorTab = "appointments", activeAdminTab = "overview", queueMode = "fifo";
let lastRouteData = null, selectedOnlineSlot = null, waitlistDraft = null, previewingResultId = null, pendingWizardResume = false;
let wizardPrefilled = false, onlinePrefilled = false;

const msById = id => document.getElementById(id);
const msLoadJ = (k, f) => { try { const v = JSON.parse(localStorage.getItem(k)); return v === null || v === undefined ? f : v; } catch { return f; } };
const msSaveJ = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
const norm = s => String(s || "").trim().toLowerCase();
const escapeAttr = s => String(s || "").replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/'/g, "&#39;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const wasmOk = () => Boolean(typeof Module !== "undefined" && window.wasmReady && Module.ccall);
const cc = (name, ret, args, vals) => Module.ccall(name, ret, args, vals);
const trFromISO = iso => { const p = String(iso || "").split("-"); return p.length === 3 ? `${p[2]}/${p[1]}/${p[0]}` : String(iso || ""); };
const todayISO = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
const wasmJson = (name, ...vals) => { try { return JSON.parse(Module.UTF8ToString(cc(name, "number", Array(vals.length).fill("number"), vals)) || "[]"); } catch { return []; } };
const wasmCallJson = (name, types, vals) => { try { return JSON.parse(Module.UTF8ToString(cc(name, "number", types, vals)) || "{}"); } catch { return {}; } };
const wasmStr = (name, ...vals) => wasmOk() ? Module.ccall(name, "string", Array(vals.length).fill("number"), vals) : "";
const wasmSessionGet = () => { try { const s = wasmStr("wasm_session_get"); if (!s || s === "null") return null; const o = JSON.parse(s); return o && o.role ? o : null; } catch { return null; } };

const isAdmin = () => session?.role === "admin";
const isDoctor = () => session?.role === "doctor";
const isUser = () => session?.role === "user";
const isStaff = () => isAdmin() || isDoctor();

function applyHeroBannerBg(el, imgUrl, overlay = "linear-gradient(to right, rgba(14, 40, 75, 0.82), rgba(18, 54, 96, 0.45))") {
  if (!el || !imgUrl) return;
  el.style.background = `${overlay}, url('${imgUrl}') no-repeat center center`;
  el.style.backgroundSize = "cover";
  el.style.backgroundPosition = "center center";
}

function scrollToPageTop() {
  window.scrollTo({ top: 0, behavior: "smooth" });
}
window.scrollToPageTop = scrollToPageTop;

function applyDocumentRole(role) {
  const valid = (role === "admin" || role === "doctor" || role === "user") ? role : "guest";
  document.documentElement.setAttribute("data-ms-role", valid);
}

function showStatus(msg, err = false) {
  const el = msById("statusBar");
  if (!el) return;
  el.textContent = msg;
  el.className = err ? "err" : "ok";
}

function clearStatus() {
  const el = msById("statusBar");
  if (!el) return;
  el.textContent = "";
  el.className = "";
}

function closeUserAccountMenu() {
  const menu = msById("userAccountMenu");
  if (!menu) return;
  menu.classList.remove("open");
  msById("userMenuTrigger")?.setAttribute("aria-expanded", "false");
}
window.closeUserAccountMenu = closeUserAccountMenu;

function closeAllNavDropdowns() {
  document.querySelectorAll(".nav-dropdown.open").forEach(dd => {
    dd.classList.remove("open");
    dd.querySelector(".nav-trigger")?.setAttribute("aria-expanded", "false");
  });
  closeUserAccountMenu();
  if (document.activeElement?.closest?.(".nav-dropdown,.user-menu")) document.activeElement.blur();
}
window.closeAllNavDropdowns = closeAllNavDropdowns;

/* ===================== Rol Bazlı "Hastalar" Görünürlük Yönetimi ===================== */

function syncStaffPatientsDom(allowStaff) {
  const staff = Boolean(allowStaff);
  const dropMenu = msById("patientInfoDropdownMenu");
  const existingDrop = msById("nav-patientsDropdownItem");
  if (staff) {
    if (dropMenu && !existingDrop) {
      const link = document.createElement("a");
      link.id = "nav-patientsDropdownItem";
      link.setAttribute("role", "menuitem");
      link.setAttribute("data-role", "staff");
      link.textContent = "Hastalar";
      link.addEventListener("click", () => { closeAllNavDropdowns(); openPatientInfo("patients"); });
      dropMenu.appendChild(link);
    }
  } else if (existingDrop) {
    existingDrop.remove();
  }

  const tabsWrap = msById("patientInfoTabs");
  const existingTab = msById("tabBtnPatients");
  if (staff) {
    if (tabsWrap && !existingTab) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.id = "tabBtnPatients";
      btn.setAttribute("data-role", "staff");
      btn.className = pendingPatientTab === "patients" ? "btn btn-cyan" : "btn btn-light";
      btn.textContent = "Hastalar";
      btn.addEventListener("click", () => setPatientTab("patients"));
      tabsWrap.appendChild(btn);
    }
  } else if (existingTab) {
    existingTab.remove();
  }

  if (!staff) {
    msById("patientTabPatients")?.classList.add("hidden");
    const pb = msById("patientsBody");
    if (pb) pb.innerHTML = "";
    if (pendingPatientTab === "patients") pendingPatientTab = "appointments";
  }
}
window.syncStaffPatientsDom = syncStaffPatientsDom;

/* ===================== C Katmanı Köprü & Kalıcılık Yardımcıları ===================== */

const clinicsFullList = () => wasmOk() ? wasmJson("wasm_get_clinics_full") : [];
const clinicsList = () => wasmOk() ? wasmJson("wasm_get_clinics") : [];
const wasmAllDoctors = () => wasmOk() ? wasmJson("wasm_get_doctors_all").map(d => ({ docId: d.id, name: d.name, clinicIndex: d.clinicIndex, clinic: d.clinic, seniority: d.seniority, phone: d.phone || "", email: d.email })) : [];
const wasmClinicDoctors = idx => { const i = Number(idx) || 0; if (!wasmOk()) return []; const cl = clinicsList(); return wasmJson("wasm_get_doctors_by_clinic", i).map(d => ({ docId: d.id, name: d.name, clinicIndex: i, clinic: cl[i] || "", seniority: d.seniority })); };
const doctorsSeed = () => typeof MS_DOCTORS !== "undefined" && Array.isArray(MS_DOCTORS) ? MS_DOCTORS : [];
const slotNumToHHMM = s => wasmOk() ? Module.ccall("wasm_format_slot", "string", ["number"], [Number(s)]) : "09:00";

function persistHistoryFromC() {
  if (!wasmOk()) return;
  try {
    const raw = Module.ccall("wasm_export_history_json", "string", [], []);
    if (raw && raw.startsWith("{")) localStorage.setItem(K.history, raw);
  } catch {}
}

function persistClinicalSnapshotFromC() {
  if (!wasmOk()) return;
  try {
    const raw = Module.ccall("wasm_export_json", "string", [], []);
    if (raw && raw.startsWith("{")) {
      localStorage.setItem(K.clinicalDump, raw);
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed.onlineApps)) msSaveJ(K.onlineApps, parsed.onlineApps);
    }
  } catch {}
  persistHistoryFromC();
  wasmSyncQueue();
  wasmSyncPq();
}

function wasmSyncQueue() { if (!wasmOk()) return; msSaveJ(K.queue, wasmJson("wasm_get_waiting_queue").map(q => ({ patientId: q.patientId, tc: idTc(q.patientId), name: q.name, clinic: q.clinic, priority: q.priority }))); }
function wasmSyncPq() { if (!wasmOk()) return; msSaveJ(K.pq, wasmJson("wasm_pq_get").map(q => ({ patientId: q.patientId, tc: idTc(q.patientId), name: q.name, clinic: q.clinic, priority: q.priority }))); }
function wasmSyncUsers() {
  if (!wasmOk()) return;
  msSaveJ(K.users, wasmJson("wasm_get_users_full").map(u => ({ patientId: u.patientId, name: u.name, email: u.email, passwordSalt: u.salt, passwordHash: u.hash })));
}
function wasmSyncAdminStore() {
  if (!wasmOk() || !isAdmin()) return;
  const a = wasmCallJson("wasm_get_admin_full", [], []);
  if (a && a.email) msSaveJ(K.admin, { email: a.email, name: a.name || "Sistem Yöneticisi", phone: a.phone || "", passwordSalt: a.salt, passwordHash: a.hash });
}
function wasmSyncSelfDoctorStore() {
  if (!wasmOk() || !isDoctor()) return;
  const d = wasmCallJson("wasm_get_self_doctor_auth", [], []);
  if (!d || !d.docId) return;
  const list = msLoadJ(K.doctors, []);
  const idx = list.findIndex(x => Number(x.docId) === Number(d.docId));
  if (idx >= 0) {
    list[idx] = { ...list[idx], name: d.name, phone: d.phone || "", email: d.email, passwordSalt: d.salt, passwordHash: d.hash };
    msSaveJ(K.doctors, list);
  }
}

function parseSlotCsvToNums(raw) {
  return [...new Set(String(raw || "").split(/[,\s;]+/).map(x => x.trim()).filter(Boolean).map(x => {
    if (/^\d{1,2}:\d{2}$/.test(x)) { const [h, m] = x.split(":").map(Number); return (h >= 0 && h <= 23 && m >= 0 && m <= 59) ? h * 100 + m : null; }
    const n = Number(x); return (Number.isInteger(n) && n >= 0 && n <= 2359 && (n % 100) < 60) ? n : null;
  }).filter(n => n !== null))].sort((a, b) => a - b);
}

function buildOffMaskFromCheckboxes(prefix) {
  return ["1", ...DAYS_ORDER.map(d => msById(prefix + d)?.checked ? "1" : "0")].join("");
}

function getDoctorScheduleFromC(doctorName, dateISO, dayName) {
  if (!doctorName || !wasmOk()) return { off: dayName === "Pazar" ? 1 : 0, morning: [], afternoon: [] };
  const dow = DAY_TO_DOW[dayName] ?? 1;
  try {
    const parsed = JSON.parse(Module.ccall("wasm_get_doctor_schedule_json", "string", ["string", "string", "number"], [String(doctorName), String(dateISO || ""), Number(dow)]) || "{}");
    return { off: Number(parsed.off) === 1 ? 1 : 0, morning: Array.isArray(parsed.morning) ? parsed.morning : [], afternoon: Array.isArray(parsed.afternoon) ? parsed.afternoon : [] };
  } catch { return { off: dayName === "Pazar" ? 1 : 0, morning: [], afternoon: [] }; }
}

function applySavedSchedulesToC() {
  if (!wasmOk()) return;
  const map = msLoadJ(K.schedules, {});
  Object.entries(map).forEach(([docIdStr, s]) => {
    const docId = Number(docIdStr);
    if (!docId || !s) return;
    cc("wasm_set_doctor_schedule_csv", "number", ["number", "string", "string", "string"], [docId, (s.morning || []).join(","), (s.afternoon || []).join(","), s.offMask || "1000000"]);
  });
}

const randomSaltHex = () => wasmOk() ? Module.ccall("wasm_random_salt", "string", [], []) : Array.from(crypto.getRandomValues(new Uint8Array(16))).map(b => b.toString(16).padStart(2, "0")).join("");

async function makeCredentialPair(pass) {
  const salt = randomSaltHex();
  const hash = wasmOk() ? Module.UTF8ToString(cc("wasm_hash_password", "number", ["string", "string"], [String(pass), salt])) : "";
  return { passwordSalt: salt, passwordHash: hash };
}

function tcId(tc) {
  if (!wasmOk()) return 0;
  const id = cc("wasm_tc_to_id", "number", ["string"], [String(tc || "")]);
  const m = msLoadJ(K.tcMap, {});
  if (tc) { m[tc] = id; msSaveJ(K.tcMap, m); }
  return id;
}
const idTc = id => wasmOk() ? (wasmStr("wasm_id_to_tc", Number(id)) || String(id)) : String(id);

const waitForWasm = (ms = 8000) => new Promise(res => {
  if (wasmOk()) return res(true);
  const t0 = Date.now();
  const done = ok => { clearInterval(tm); document.removeEventListener("wasm-ready", onEv); res(ok); };
  const onEv = () => { if (wasmOk()) done(true); };
  const tm = setInterval(() => { if (wasmOk()) done(true); else if (Date.now() - t0 >= ms) done(false); }, 50);
  document.addEventListener("wasm-ready", onEv);
});

async function initStores() {
  if (!msLoadJ(K.admin, null)) {
    const a = (typeof MS_SEED_AUTH !== "undefined" && MS_SEED_AUTH.admin) || null;
    if (a) msSaveJ(K.admin, { email: a.email, name: "Sistem Yöneticisi", phone: "", passwordSalt: a.salt, passwordHash: a.hash });
    else { const c = await makeCredentialPair("Admin#Medeniyet2026!"); msSaveJ(K.admin, { email: "admin@medeniyet.edu.tr", name: "Sistem Yöneticisi", phone: "", ...c }); }
  }
  if (!Array.isArray(msLoadJ(K.users, null))) msSaveJ(K.users, []);
  if (!Array.isArray(msLoadJ(K.doctors, null)) || !msLoadJ(K.doctors, []).length) {
    const cl = clinicsList();
    const docs = [];
    for (const d of doctorsSeed()) {
      const idx = Number(d.clinicIndex) || 0;
      const preset = SEED_DOC_CREDENTIALS[d.name] || null;
      const email = preset ? preset.email : d.email;
      const cred = preset ? await makeCredentialPair(preset.pass) : await makeCredentialPair("Doc#" + d.docId + "!Medeniyet2026");
      docs.push({ docId: d.docId, name: d.name, clinicIndex: idx, clinic: cl[idx] || "", seniority: d.seniority, phone: "", email, ...cred });
    }
    msSaveJ(K.doctors, docs);
  }
  ["onlineApps", "queue", "pq", "queueArchive", "results"].forEach(k => { if (!Array.isArray(msLoadJ(K[k], null))) msSaveJ(K[k], []); });
  if (!msLoadJ(K.queueHistory, null)) msSaveJ(K.queueHistory, { undo: [], redo: [] });
}

function restoreHistoryIntoC() {
  if (!wasmOk()) return;
  cc("wasm_clear_history", "number", [], []);
  const h = msLoadJ(K.history, null);
  if (!h || typeof h !== "object") return;
  const loadList = (arr, isRedo) => {
    if (!Array.isArray(arr)) return;
    arr.forEach(item => {
      if (!item || !item.type) return;
      if (item.isOnline && item.oapp) {
        const o = item.oapp;
        cc("wasm_load_history_online", "number",
          ["number", "string", "number", "number", "number", "number", "string", "string", "string", "string", "string", "string", "string", "string"],
          [isRedo ? 1 : 0, String(item.type), Number(o.appId), Number(o.patientId) || 0, Number(o.doctorId) || 0, Number(o.clinicId) >= 0 ? Number(o.clinicId) : -1, String(o.clinic || ""), String(o.doctor || ""), String(o.dateISO || ""), String(o.day || ""), String(o.time || ""), String(o.patientName || ""), String(o.tc || ""), String(o.status || "Onaylandı")]
        );
      } else if (item.app) {
        const a = item.app;
        cc("wasm_load_history_app", "number",
          ["number", "string", "number", "number", "number", "number", "string", "string", "string", "number", "string", "string"],
          [isRedo ? 1 : 0, String(item.type), Number(a.appId), Number(a.patientId) || 0, Number(a.doctorId) || 0, Number(a.clinicId) >= 0 ? Number(a.clinicId) : -1, String(a.clinic || ""), String(a.doctor || ""), String(a.date || ""), Number(a.timeSlot) || 0, String(a.status || "Onaylandı"), String(a.channel || "poliklinik")]
        );
      }
    });
  };
  loadList(h.undo, false);
  loadList(h.redo, true);
  cc("wasm_set_history_dirty", "number", ["number"], [h.dirty ? 1 : 0]);
}

function wasmRestore() {
  if (!wasmOk()) return;
  const dump = msLoadJ(K.clinicalDump, null);

  if (dump && Array.isArray(dump.clinics) && dump.clinics.length) {
    dump.clinics.forEach(c => cc("wasm_load_clinic", "number", ["number", "string", "string", "number"], [Number(c.id), String(c.name || ""), String(c.desc || ""), 1]));
  }

  msLoadJ(K.doctors, []).forEach(d => {
    cc("wasm_set_doctor_auth", "number", ["number", "string", "string", "string"], [Number(d.docId), String(d.email || ""), String(d.passwordSalt || ""), String(d.passwordHash || "")]);
    cc("wasm_add_doctor", "number", ["number", "string", "number", "number", "string", "string", "string"], [Number(d.docId), String(d.name || ""), Number(d.clinicIndex) || 0, Number(d.seniority) || 5, String(d.email || ""), String(d.passwordSalt || ""), String(d.passwordHash || "")]);
    if (d.phone) cc("wasm_set_doctor_phone", "number", ["number", "string"], [Number(d.docId), String(d.phone)]);
  });
  applySavedSchedulesToC();

  const tm = msLoadJ(K.tcMap, {});
  Object.keys(tm).forEach(k => cc("wasm_tc_register", "number", ["string", "number"], [String(k), Number(tm[k])]));
  if (dump && Array.isArray(dump.patients)) {
    dump.patients.forEach(p => cc("wasm_load_patient_full", "number", ["number", "string", "number", "string", "string", "string", "string", "string"], [Number(p.id), String(p.name || ""), Number(p.age) || 30, String(p.tc || ""), String(p.phone || ""), String(p.email || ""), String(p.bloodType || ""), String(p.address || "")]));
  }

  msLoadJ(K.users, []).forEach(u => cc("wasm_load_user", "number", ["string", "string", "string", "string"], [String(u.name || ""), String(u.email || ""), String(u.passwordSalt || ""), String(u.passwordHash || "")]));
  const adm = msLoadJ(K.admin, null);
  if (adm) {
    cc("wasm_set_admin", "number", ["string", "string", "string"], [String(adm.email || ""), String(adm.passwordSalt || ""), String(adm.passwordHash || "")]);
    cc("wasm_set_admin_profile", "number", ["string", "string"], [String(adm.name || "Sistem Yöneticisi"), String(adm.phone || "")]);
  }

  if (dump && Array.isArray(dump.appointments)) {
    dump.appointments.forEach(a => cc("wasm_load_appointment_full", "number", ["number", "number", "number", "number", "string", "string", "string", "number", "string", "string"], [Number(a.appId), Number(a.patientId), Number(a.doctorId) || 0, Number(a.clinicId) >= 0 ? Number(a.clinicId) : -1, String(a.clinic || ""), String(a.doctor || ""), String(a.date || ""), Number(a.timeSlot), String(a.status || "Onaylandı"), String(a.channel || "poliklinik")]));
  }
  const onlineSrc = (dump && Array.isArray(dump.onlineApps)) ? dump.onlineApps : msLoadJ(K.onlineApps, []);
  onlineSrc.forEach(a => cc("wasm_load_online_appointment_full", "number", ["number", "number", "number", "number", "string", "string", "string", "string", "string", "string", "string", "string"], [Number(a.appId), Number(a.patientId) || 0, Number(a.doctorId) || 0, Number(a.clinicId) >= 0 ? Number(a.clinicId) : -1, String(a.clinic || ""), String(a.doctor || ""), String(a.dateISO || ""), String(a.day || ""), String(a.time || ""), String(a.patientName || ""), String(a.tc || ""), String(a.status || "Onaylandı")]));

  if (dump && Array.isArray(dump.exams)) {
    dump.exams.forEach(e => cc("wasm_load_examination", "number", ["number", "number", "number", "number", "number", "string", "string", "string", "string"], [Number(e.examId), Number(e.patientId), Number(e.doctorId), Number(e.clinicId), Number(e.appointmentId) || 0, String(e.date || ""), String(e.complaint || ""), String(e.diagnosis || ""), String(e.notes || "")]));
  }
  if (dump && Array.isArray(dump.prescriptions)) {
    dump.prescriptions.forEach(r => cc("wasm_load_prescription", "number", ["number", "number", "number", "number", "string", "string", "string", "string"], [Number(r.prescId), Number(r.examId) || 0, Number(r.patientId), Number(r.doctorId), String(r.date || ""), String(r.medications || ""), String(r.dosage || ""), String(r.notes || "")]));
  }
  if (dump && Array.isArray(dump.labTests)) {
    dump.labTests.forEach(t => cc("wasm_load_lab_test", "number", ["number", "number", "number", "number", "string", "string", "string", "string", "string", "string", "string"], [Number(t.testId), Number(t.patientId), Number(t.doctorId), Number(t.clinicId), String(t.date || ""), String(t.category || ""), String(t.title || ""), String(t.resultValue || ""), String(t.referenceRange || ""), String(t.summary || ""), String(t.status || "Hazır")]));
  }
  msLoadJ(K.queue, []).forEach(q => cc("wasm_enqueue_waiting", "number", ["number", "string", "string", "number"], [Number(q.patientId || tcId(q.tc || "")), String(q.name || ""), String(q.clinic || ""), Number(q.priority) || 1]));
  msLoadJ(K.pq, []).forEach(q => cc("wasm_pq_enqueue", "number", ["number", "string", "string", "number"], [Number(q.patientId || tcId(q.tc || "")), String(q.name || ""), String(q.clinic || ""), Number(q.priority) || 3]));

  const sst = msLoadJ(K.session, null);
  if (sst && Number(sst.exp) > Date.now()) {
    const rem = Math.floor((Number(sst.exp) - Date.now()) / 1000);
    if (rem > 0) cc("wasm_session_set", "number", ["string", "string", "string", "string", "number"], [String(sst.role || ""), String(sst.email || ""), String(sst.name || ""), String(sst.doctorName || ""), rem]);
  }
  restoreHistoryIntoC();
}

function wasmLoadStatic() {
  if (!wasmOk()) return;
  const l = wasmJson("wasm_get_locations"), e = wasmJson("wasm_get_edges");
  if (Array.isArray(l) && l.length) LOCS = l;
  if (Array.isArray(e) && e.length) EDGES = e;
}

/* ===================== Ortak Profilim Sayfası ===================== */

function openProfileView() {
  closeAllNavDropdowns();
  if (!session) { pendingView = "profile"; openAuthModal("login"); return; }
  switchView("profile");
}
window.openProfileView = openProfileView;

function goToRoleHome() {
  if (isDoctor()) switchView("doctorPanel");
  else if (isAdmin()) switchView("adminPanel");
  else if (isUser()) openPatientInfo("appointments");
  else switchView("home");
}

function renderAccountProfileView() {
  if (!session || !wasmOk()) return;
  const p = wasmCallJson("wasm_get_account_profile", [], []);
  if (!p || !p.role) return;

  const banner = msById("profileBanner");
  if (banner) banner.className = "panel-banner " + (p.role === "doctor" ? "doctor" : (p.role === "admin" ? "admin" : "patient"));

  const roleTitles = { user: "Hasta", doctor: "Doktor", admin: "Yönetici" };
  const noLabels = { user: "Hasta Numarası", doctor: "Doktor Numarası", admin: "Yönetici Numarası" };

  if (msById("profileBannerTitle")) msById("profileBannerTitle").textContent = `Profilim · ${p.name || ""}`;
  if (msById("profileBannerSubtitle")) msById("profileBannerSubtitle").textContent = "Hesap bilgilerinizi görüntüleyebilir, iletişim ve şifre ayarlarınızı güncelleyebilirsiniz.";
  if (msById("accProfNoLabel")) msById("accProfNoLabel").textContent = noLabels[p.role] || "Kullanıcı Numarası";
  if (msById("accProfNo")) msById("accProfNo").value = String(p.accountNo || "-");
  if (msById("accProfRoleLabel")) msById("accProfRoleLabel").value = roleTitles[p.role] || "";
  if (msById("accProfName")) msById("accProfName").value = p.name || "";
  if (msById("accProfEmail")) msById("accProfEmail").value = p.email || "";
  if (msById("accProfPhone")) msById("accProfPhone").value = p.phone || "";

  const isDoc = p.role === "doctor", isPat = p.role === "user";
  msById("accProfDoctorFields")?.classList.toggle("hidden", !isDoc);
  msById("accProfPatientFields")?.classList.toggle("hidden", !isPat);

  if (isDoc) {
    if (msById("accProfClinic")) msById("accProfClinic").value = p.clinic || "-";
    if (msById("accProfSeniority")) msById("accProfSeniority").value = `${p.seniority || 0} Yıl`;
  }
  if (isPat) {
    if (msById("accProfAge")) msById("accProfAge").value = p.age || 30;
    if (msById("accProfTc")) msById("accProfTc").value = p.tc || "";
    if (msById("accProfBlood")) msById("accProfBlood").value = p.bloodType || "";
    if (msById("accProfAddress")) msById("accProfAddress").value = p.address || "";
  }
  ["accCurPass", "accNewPass", "accNewPassConfirm"].forEach(id => { const el = msById(id); if (el) el.value = ""; });
}

function saveAccountProfile() {
  if (!session || !wasmOk()) return;
  const name = msById("accProfName")?.value.trim() || "";
  const email = norm(msById("accProfEmail")?.value || "");
  const phone = msById("accProfPhone")?.value.trim() || "";
  const age = isUser() ? (parseInt(msById("accProfAge")?.value || "30", 10) || 30) : 0;
  const tc = isUser() ? (msById("accProfTc")?.value.trim() || "") : "";
  const blood = isUser() ? (msById("accProfBlood")?.value || "") : "";
  const addr = isUser() ? (msById("accProfAddress")?.value.trim() || "") : "";

  if (!name || !email) return showStatus("Ad soyad ve e-posta adresi zorunludur.", true);
  if (isUser() && tc && tc.length !== 11) return showStatus("TC Kimlik No 11 haneli olmalıdır.", true);

  const r = cc("wasm_update_account_profile", "number", ["string", "string", "string", "number", "string", "string", "string"], [name, email, phone, age, tc, blood, addr]);
  if (r === 1) {
    if (isUser()) { wasmSyncUsers(); persistClinicalSnapshotFromC(); }
    else if (isDoctor()) { wasmSyncSelfDoctorStore(); persistClinicalSnapshotFromC(); }
    else if (isAdmin()) { wasmSyncAdminStore(); }
    restoreSession();
    renderAccountProfileView();
    showStatus("Hesap bilgileriniz güncellendi.");
  } else if (r === -2) {
    showStatus("Bu e-posta adresi başka bir hesapta kullanılıyor.", true);
  } else {
    showStatus("Bilgilerinizi kontrol ederek tekrar deneyin.", true);
  }
}

function submitAccountPasswordChange() {
  if (!session || !wasmOk()) return;
  const curPass = msById("accCurPass")?.value || "";
  const newPass = msById("accNewPass")?.value || "";
  const confirmPass = msById("accNewPassConfirm")?.value || "";

  if (!curPass || !newPass) return showStatus("Lütfen mevcut ve yeni şifrenizi girin.", true);
  if (newPass.length < 6) return showStatus("Yeni şifre en az 6 karakter olmalıdır.", true);
  if (newPass !== confirmPass) return showStatus("Yeni şifreler birbiriyle eşleşmiyor.", true);

  const r = cc("wasm_change_account_password", "number", ["string", "string", "string"], [curPass, newPass, randomSaltHex()]);
  if (r === 1) {
    if (isUser()) wasmSyncUsers();
    else if (isDoctor()) wasmSyncSelfDoctorStore();
    else if (isAdmin()) wasmSyncAdminStore();
    ["accCurPass", "accNewPass", "accNewPassConfirm"].forEach(id => { const el = msById(id); if (el) el.value = ""; });
    showStatus("Şifreniz başarıyla güncellendi.");
  } else if (r === -2) {
    showStatus("Mevcut şifreniz hatalı.", true);
  } else {
    showStatus("Şifre güncellenemedi. Bilgilerinizi kontrol ederek tekrar deneyin.", true);
  }
}

/* ===================== Kurumsal & Tıbbi Birimler Görünümleri ===================== */

function renderCorporatePage(pageKey = activeCorporatePage) {
  const key = CORPORATE_PAGES[pageKey] ? pageKey : "hakkimizda";
  activeCorporatePage = key;
  const meta = CORPORATE_PAGES[key];
  if (msById("corpPageTitle")) msById("corpPageTitle").textContent = meta.title;
  if (msById("corpBreadcrumbCurrent")) msById("corpBreadcrumbCurrent").textContent = meta.breadcrumb;
  if (msById("corpHeroTag")) msById("corpHeroTag").textContent = meta.tag || "KURUMSAL";
  if (msById("corpHeroDesc")) msById("corpHeroDesc").textContent = meta.desc || "";

  applyHeroBannerBg(msById("corpHeroBanner"), meta.bg || "img/hastane-bina.jpg", CORP_BANNER_OVERLAY);

  Object.keys(CORPORATE_PAGES).forEach(k => msById("corp-pane-" + k)?.classList.toggle("hidden", k !== key));
  document.querySelectorAll("[data-corp-side]").forEach(btn => btn.classList.toggle("active", btn.getAttribute("data-corp-side") === key));
  document.querySelectorAll("[data-corp-nav]").forEach(link => link.classList.toggle("active", link.getAttribute("data-corp-nav") === key));
}

function openCorporatePage(pageKey = "hakkimizda") {
  closeAllNavDropdowns();
  activeCorporatePage = CORPORATE_PAGES[pageKey] ? pageKey : "hakkimizda";
  switchView("corporate");
  renderCorporatePage(activeCorporatePage);
  syncViewUrl("corporate");
  scrollToPageTop();
}

function renderClinicsDirectory(letter = activeClinicLetter) {
  activeClinicLetter = String(letter || "");
  applyHeroBannerBg(msById("clinicsHeroBanner"), BANNER_PANORAMAS[1]);
  const bar = msById("clinicsAlphaBar"), grid = msById("clinicsAlphaGrid"), badge = msById("clinicsCountBadge");
  if (!bar || !grid || !wasmOk()) return;
  const alphaList = JSON.parse(Module.ccall("wasm_get_clinic_alphabet_json", "string", [], []) || "[]");
  bar.innerHTML = alphaList.map(it => `<button type="button" class="alpha-btn${activeClinicLetter === it.letter ? " active" : ""}${Number(it.count) === 0 ? " is-empty" : ""}" data-letter="${escapeAttr(it.letter)}">${escapeAttr(it.letter)}</button>`).join("") + `<button type="button" class="alpha-all-btn${activeClinicLetter === "" ? " active" : ""}" data-letter="">Tümünü Gör</button>`;
  bar.querySelectorAll("[data-letter]").forEach(el => el.addEventListener("click", () => filterClinicsByLetter(el.getAttribute("data-letter") || "")));
  const groups = JSON.parse(Module.ccall("wasm_get_clinics_grouped_json", "string", ["string"], [activeClinicLetter]) || "[]");
  const totalShown = groups.reduce((acc, g) => acc + (g.items?.length || 0), 0);
  if (badge) badge.textContent = activeClinicLetter ? `"${activeClinicLetter}" Harfi · ${totalShown} Birim` : `${totalShown} Tıbbi Birim`;
  grid.classList.toggle("single-letter", activeClinicLetter !== "");
  if (!groups.length) {
    grid.innerHTML = `<div class="clinics-empty-state"><p><strong>"${escapeAttr(activeClinicLetter)}"</strong> harfi ile başlayan tıbbi birim bulunmamaktadır.</p><button type="button" class="btn btn-cyan" onclick="filterClinicsByLetter('')">Tümünü Gör</button></div>`;
    return;
  }
  const arrowSvg = `<span class="clinic-card-arrow" aria-hidden="true"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"></polyline></svg></span>`;
  grid.innerHTML = groups.map(g => `<div class="letter-group"><h2 class="letter-heading">${escapeAttr(g.letter)}</h2><div class="letter-divider"></div><div class="letter-items">${(g.items || []).map(it => `<button type="button" class="clinic-list-card" onclick="openClinicDetail(${Number(it.idx)})">${arrowSvg}<span>${escapeAttr(it.name)}</span></button>`).join("")}</div></div>`).join("");
}
function filterClinicsByLetter(letter) { renderClinicsDirectory(letter); }

function renderClinicDetail(idx) {
  const full = clinicsFullList(), target = full.find(c => Number(c.id) === Number(idx)) || full[0];
  if (!target) return;
  activeClinicIdx = Number(target.id);
  const bannerImg = BANNER_PANORAMAS[activeClinicIdx % BANNER_PANORAMAS.length];
  applyHeroBannerBg(msById("clinicDetailHero"), bannerImg);

  if (msById("clinicBreadcrumbName")) msById("clinicBreadcrumbName").textContent = target.name;
  if (msById("clinicDetailTitle")) msById("clinicDetailTitle").textContent = target.name;
  if (msById("clinicDetailDesc")) msById("clinicDetailDesc").textContent = target.desc || wasmStr("wasm_get_clinic_desc", activeClinicIdx);
  if (msById("clinicDetailSelect")) msById("clinicDetailSelect").value = String(activeClinicIdx);
  const items = wasmOk() ? wasmJson("wasm_get_clinic_faq", activeClinicIdx) : [];
  if (msById("clinicTocList")) msById("clinicTocList").innerHTML = items.map((it, i) => `<a class="toc-item${i === 0 ? " active" : ""}" href="#${escapeAttr(it.id)}" onclick="setActiveToc(this)"><span class="toc-num">${escapeAttr(it.num)}</span><span>${escapeAttr(it.q)}</span></a>`).join("") + `<a class="toc-item" href="#sec-hekimler" onclick="setActiveToc(this)"><span class="toc-num">08</span><span>İlgili Bölüm Hekimleri</span></a>`;
  if (msById("clinicFaqSections")) msById("clinicFaqSections").innerHTML = items.map(it => `<section class="faq-section" id="${escapeAttr(it.id)}"><h2>${escapeAttr(it.q)}</h2>${(it.p || []).map(par => `<p>${escapeAttr(par)}</p>`).join("")}</section>`).join("");
  const docs = wasmClinicDoctors(activeClinicIdx), grid = msById("clinicDoctorsGrid");
  if (grid) {
    grid.innerHTML = docs.map(d => `<div class="dept-doc-card"><div><div style="font-size:.76rem;font-weight:700;color:var(--cyan-deep);">${escapeAttr(target.name)}</div><div style="font-size:1rem;font-weight:800;color:var(--navy);">${escapeAttr(d.name)}</div><div style="color:var(--muted);font-size:.82rem;">${escapeAttr(d.seniority)} Yıl Kıdem</div></div><div style="display:flex;gap:6px;flex-wrap:wrap;"><button type="button" class="btn btn-light btn-sm" onclick="openDoctorDetail(${Number(d.docId)})">Profil</button><button type="button" class="btn btn-cyan btn-sm patient-book-only" data-action="poly" data-doc="${escapeAttr(d.name)}">E-Randevu</button><button type="button" class="btn btn-indigo btn-sm patient-book-only" data-action="online" data-doc="${escapeAttr(d.name)}">E-Hekim</button></div></div>`).join("") || `<div style="color:var(--muted);">Bu birimde görevli hekim bulunmamaktadır.</div>`;
    grid.querySelectorAll("button[data-action]").forEach(btn => btn.addEventListener("click", () => { const docName = btn.getAttribute("data-doc") || ""; if (btn.getAttribute("data-action") === "poly") goClinicDoctor(activeClinicIdx, docName); else goOnlineDoctor(activeClinicIdx, docName); }));
  }
}
function setActiveToc(el) { document.querySelectorAll("#clinicTocList .toc-item").forEach(x => x.classList.remove("active")); el?.classList.add("active"); }
function openClinicDetail(idx) { renderClinicDetail(idx); switchView("clinicDetail"); scrollToPageTop(); }
function docInitials(name) { const p = String(name || "").replace(/^(Prof\.|Doç\.|Doc\.|Uzm\.|Op\.|Dr\.|Dt\.|Dyt\.)\s*/gi, "").trim().split(/\s+/).filter(Boolean); return ((p[0]?.[0] || "") + (p[p.length - 1]?.[0] || "")).toUpperCase() || "DR"; }

function renderDoctorsDirectory() {
  const grid = msById("doctorsDirectoryGrid"); if (!grid) return;
  const ci = msById("doctorsClinicFilter")?.value ?? "", q = norm(msById("doctorsNameFilter")?.value || "");
  const list = wasmAllDoctors().filter(d => (ci === "" || String(d.clinicIndex) === ci) && (!q || norm(d.name).includes(q) || norm(d.clinic).includes(q)));
  grid.innerHTML = list.length ? list.map(d => `<div class="dept-doc-card"><div><div style="font-size:.76rem;font-weight:700;color:var(--cyan-deep);">${escapeAttr(d.clinic)}</div><div style="font-size:1rem;font-weight:800;color:var(--navy);">${escapeAttr(d.name)}</div><div style="color:var(--muted);font-size:.82rem;">${escapeAttr(d.seniority)} Yıl Kıdem</div></div><div style="display:flex;gap:6px;flex-wrap:wrap;"><button type="button" class="btn btn-light btn-sm" onclick="openDoctorDetail(${Number(d.docId)})">Profil</button><button type="button" class="btn btn-cyan btn-sm patient-book-only" data-book-clinic="${Number(d.clinicIndex) || 0}" data-book-doc="${escapeAttr(d.name)}">Randevu Al</button></div></div>`).join("") : `<div style="color:var(--muted);">Eşleşen hekim bulunamadı.</div>`;
  grid.querySelectorAll("[data-book-doc]").forEach(el => el.addEventListener("click", () => goClinicDoctor(Number(el.getAttribute("data-book-clinic")) || 0, el.getAttribute("data-book-doc") || "")));
}

function openDoctorDetail(docId) {
  const all = wasmAllDoctors(), doc = all.find(d => Number(d.docId) === Number(docId)) || all[0];
  if (!doc) return;
  activeDoctorDetail = doc;
  const facList = ["İstanbul Üniversitesi Tıp Fakültesi", "Hacettepe Üniversitesi Tıp Fakültesi", "Ankara Üniversitesi Tıp Fakültesi", "Ege Üniversitesi Tıp Fakültesi", "Marmara Üniversitesi Tıp Fakültesi"];
  const sen = Number(doc.seniority) || 10, grad = Math.max(1986, 2026 - sen - 6), spec = grad + 5, fac = facList[(Number(doc.docId) || sen) % facList.length];
  if (msById("docDetailAvatar")) msById("docDetailAvatar").textContent = docInitials(doc.name);
  if (msById("docDetailName")) msById("docDetailName").textContent = doc.name;
  if (msById("docDetailSummary")) msById("docDetailSummary").textContent = `${doc.clinic} biriminde ${doc.seniority} yıl kıdemle görev yapan uzman hekim.`;
  if (msById("docDetailDept")) msById("docDetailDept").textContent = doc.clinic || "-";
  if (msById("docDetailSeniority")) msById("docDetailSeniority").textContent = `${doc.seniority} Yıl`;
  if (msById("docDetailEmail")) msById("docDetailEmail").textContent = doc.email || "-";
  if (msById("docDetailEdu")) msById("docDetailEdu").textContent = `${fac} (${grad}) · ${doc.clinic} Uzmanlığı (${spec})`;
  if (msById("docDetailExp")) msById("docDetailExp").innerHTML = [`Medeniyet Sağlık Hastanesi — ${doc.clinic} (${sen} Yıl Kıdem)`, `Eğitim ve Araştırma Hastanesi — ${doc.clinic} Polikliniği`].map(x => `<li>${escapeAttr(x)}</li>`).join("");
  if (msById("docDetailInterests")) msById("docDetailInterests").innerHTML = [`${doc.clinic} Tanı ve Tedavisi`, `Poliklinik Takibi ve Kontrol Muayenesi`, `Koruyucu Hekimlik`].map(x => `<li>${escapeAttr(x)}</li>`).join("");
  switchView("doctorDetail"); scrollToPageTop();
}

/* ===================== Kimlik Doğrulama (Hasta & Doktor Girişi) ===================== */

function sessionStart(role, email, name, doctorName) {
  const ttl = 8 * 3600;
  if (wasmOk()) {
    cc("wasm_session_set", "number", ["string", "string", "string", "string", "number"], [String(role || ""), String(email || ""), String(name || ""), String(doctorName || ""), ttl]);
    const g = wasmSessionGet();
    session = g ? { role: g.role, email: g.email || "", name: g.name || "", doctorName: g.doctorName || "", docId: Number(g.docId) || 0, patientId: Number(g.patientId) || 0, clinicId: Number(g.clinicId), exp: Date.now() + (Number(g.remaining) || ttl) * 1000 } : null;
  }
  if (session) msSaveJ(K.session, session); else try { localStorage.removeItem(K.session); } catch {}
  applyDocumentRole(session?.role || "guest");
  syncStaffPatientsDom(isAdmin());
  return session;
}

function restoreSession() {
  const g = wasmOk() ? wasmSessionGet() : null;
  session = g ? { role: g.role, email: g.email || "", name: g.name || "", doctorName: g.doctorName || "", docId: Number(g.docId) || 0, patientId: Number(g.patientId) || 0, clinicId: Number(g.clinicId), exp: Date.now() + (Number(g.remaining) || 0) * 1000 } : null;
  if (session) msSaveJ(K.session, session); else try { localStorage.removeItem(K.session); } catch {}
  const ok = Boolean(session), staff = isStaff(), admin = isAdmin(), doctor = isDoctor();
  applyDocumentRole(session?.role || "guest");
  syncStaffPatientsDom(admin);
  if (msById("roleBadge")) {
    const label = ok ? (session.doctorName || session.name || (admin ? "Sistem Yöneticisi" : "Hasta")) : "Misafir";
    msById("roleBadge").textContent = label;
  }
  const loginBtn = msById("loginOpenBtn");
  if (loginBtn) { loginBtn.innerHTML = "👤 Giriş Yap"; loginBtn.classList.toggle("hidden", ok); }
  msById("userAccountMenu")?.classList.toggle("hidden", !ok);
  if (!ok) closeUserAccountMenu();
  msById("nav-doctorPanel")?.classList.toggle("hidden", !doctor);
  msById("nav-adminPanel")?.classList.toggle("hidden", !admin);
  msById("nav-dsLab")?.classList.toggle("hidden", !admin);
  msById("nav-queue")?.classList.toggle("hidden", !staff);
  msById("patientAddResultBtn")?.classList.toggle("hidden", !staff);
  refreshUndoButtons();
  if (typeof window.msSyncNavVisibility === "function") window.msSyncNavVisibility();
}

function setAuthTab(tab) {
  const pane = (tab === "doctor" || tab === "register") ? tab : "login";
  msById("authTab-login")?.classList.toggle("active", pane === "login" || pane === "register");
  msById("authTab-doctor")?.classList.toggle("active", pane === "doctor");
  msById("authPane-login")?.classList.toggle("hidden", pane !== "login");
  msById("authPane-register")?.classList.toggle("hidden", pane !== "register");
  msById("authPane-doctor")?.classList.toggle("hidden", pane !== "doctor");
}

function openAuthModal(tab = "login") {
  closeAllNavDropdowns();
  const safeTab = (tab === "doctor" || tab === "register") ? tab : "login";
  setAuthTab(safeTab);
  msById("authModal")?.classList.remove("hidden");
  setTimeout(() => msById(safeTab === "doctor" ? "docAuthEmail" : (safeTab === "register" ? "regName" : "authEmail"))?.focus(), 0);
}

function closeAuthModal(clearPending = true) {
  if (clearPending) { pendingView = null; pendingWizardResume = false; }
  ["authPassword", "docAuthPassword", "regPassword"].forEach(id => { const el = msById(id); if (el) el.value = ""; });
  msById("authModal")?.classList.add("hidden");
}

function openDoctorAuthModal() { openAuthModal("doctor"); }

async function submitRegister() {
  const name = msById("regName")?.value.trim() || "", email = norm(msById("regEmail")?.value || ""), pass = msById("regPassword")?.value || "";
  if (!name || !email || pass.length < 6) return showStatus("Bilgilerinizi kontrol ederek tekrar deneyin.", true);
  const res = cc("wasm_add_user", "number", ["string", "string", "string", "string"], [name, email, pass, randomSaltHex()]);
  if (res !== 1) return showStatus("Bu e-posta adresi ile hesap oluşturulamadı.", true);
  wasmSyncUsers();
  persistClinicalSnapshotFromC();
  clearStatus();
  sessionStart("user", email, name, "");
  finishUserAuthNavigation(pendingView || "patientInfo");
}

function finishUserAuthNavigation(fallbackView = "patientInfo") {
  closeAuthModal(false);
  const hadPatientsTarget = pendingPatientTab === "patients";
  if (hadPatientsTarget) pendingPatientTab = "appointments";
  pendingView = null;
  restoreSession();
  if (pendingWizardResume && isUser() && restoreWizardDraftToConfirm()) return;
  clearWizardDraft();
  if (fallbackView === "profile") switchView("profile");
  else if (fallbackView === "patientInfo" || !fallbackView || fallbackView === "home") openPatientInfo(pendingPatientTab || "appointments");
  else switchView(fallbackView === "patients" ? "patientInfo" : fallbackView);
  if (hadPatientsTarget) showStatus("Bu alana erişim yetkiniz bulunmuyor.", true);
}

async function submitLogin() {
  const e = norm(msById("authEmail")?.value || ""), p = msById("authPassword")?.value || "";
  if (!e || !p) return showStatus("Giriş başarısız. Bilgilerinizi kontrol ederek tekrar deneyin.", true);

  const auth = wasmCallJson("wasm_login_patient_or_admin", ["string", "string"], [e, p]);
  if (auth?.role === "admin") {
    const target = pendingView, targetTab = pendingPatientTab;
    clearStatus();
    clearWizardDraft();
    sessionStart("admin", auth.email, auth.name || "Sistem Yöneticisi", "");
    closeAuthModal(true);
    restoreSession();
    if (target === "profile") switchView("profile");
    else if (target === "patientInfo") openPatientInfo(targetTab || "appointments");
    else if (target === "dsLab" || target === "queue") switchView(target);
    else switchView("adminPanel");
    return;
  }

  if (auth?.role === "user") {
    clearStatus();
    sessionStart("user", auth.email, auth.name, "");
    finishUserAuthNavigation(pendingView || "patientInfo");
    return;
  }

  showStatus("Giriş başarısız. Bilgilerinizi kontrol ederek tekrar deneyin.", true);
}

async function submitDoctorLogin() {
  const e = norm(msById("docAuthEmail")?.value || ""), p = msById("docAuthPassword")?.value || "";
  if (!e || !p) return showStatus("Giriş başarısız. Bilgilerinizi kontrol ederek tekrar deneyin.", true);

  const doc = wasmCallJson("wasm_login_doctor", ["string", "string"], [e, p]);
  if (doc?.role === "doctor") {
    const target = pendingView;
    clearStatus();
    clearWizardDraft();
    sessionStart("doctor", doc.email, "", doc.name);
    closeAuthModal(true);
    restoreSession();
    if (target === "profile") switchView("profile");
    else if (target === "eSonuc" || target === "queue") switchView(target);
    else switchView("doctorPanel");
    return;
  }

  showStatus("Giriş başarısız. Bilgilerinizi kontrol ederek tekrar deneyin.", true);
}

function logout() {
  closeAllNavDropdowns();
  clearStatus();
  if (wasmOk()) cc("wasm_session_clear", "number", [], []);
  session = null; pendingView = null; pendingPatientTab = "appointments";
  resetWizardForm();
  resetOnlineBookingForm();
  try { localStorage.removeItem(K.session); } catch {}
  applyDocumentRole("guest");
  syncStaffPatientsDom(false);
  ["appointmentsBody", "onlineAppointmentsBody", "patientsBody", "patientExamsBody", "patientPrescsBody", "patientLabTestsBody", "doctorOnlineBody", "doctorPolyBody", "eSonucBody", "eSonucLabBody", "patientResultsBody"].forEach(id => { const el = msById(id); if (el) el.innerHTML = ""; });
  restoreSession();
  switchView("home");
  openAuthModal("login");
}
window.logout = logout;

/* ===================== Görünüm & URL Yönetimi ===================== */

function syncViewUrl(v) {
  try {
    const url = new URL(window.location.href);
    ["clinicIndex", "doctor", "step", "page", "tab"].forEach(k => url.searchParams.delete(k));
    if (url.hash === "#patients" && !isStaff()) url.hash = "";
    if (!v || v === "home") url.searchParams.delete("view");
    else {
      url.searchParams.set("view", v);
      if (v === "corporate" && activeCorporatePage) url.searchParams.set("page", activeCorporatePage);
      if (v === "patientInfo") url.searchParams.set("tab", (pendingPatientTab === "patients" && !isAdmin()) ? "appointments" : (pendingPatientTab || "appointments"));
    }
    window.history.replaceState({ view: v || "home" }, "", url.pathname + url.search + url.hash);
  } catch {}
}

function switchView(v) {
  closeAllNavDropdowns();
  if (v === "patients") {
    if (isDoctor()) { switchView("doctorPanel"); setDoctorTab("patients"); return; }
    openPatientInfo("patients");
    return;
  }
  if (isDoctor() && v === "patientInfo") {
    switchView("doctorPanel");
    setDoctorTab("patients");
    return;
  }
  if (isDoctor() && (v === "wizard" || v === "eHekim")) {
    showStatus("Kontrol randevusu için Doktor Paneli üzerinden işlem yapabilirsiniz.", true);
    v = "doctorPanel";
  }
  if ((v === "profile" || v === "route" || v === "patientInfo" || v === "eHekim" || v === "eSonuc") && !session) { pendingView = v; openAuthModal("login"); return; }
  if (v === "queue" && !isStaff()) {
    if (!session) { pendingView = "queue"; openAuthModal("doctor"); return; }
    showStatus("Bu sayfaya erişim yetkiniz bulunmuyor.", true);
    return;
  }
  if ((v === "adminPanel" || v === "dsLab") && !isAdmin()) {
    if (!session) { pendingView = v; openAuthModal("login"); return; }
    showStatus("Bu sayfaya erişim yetkiniz bulunmuyor.", true);
    return;
  }
  if (v === "doctorPanel" && !isDoctor()) { pendingView = "doctorPanel"; openAuthModal("doctor"); return; }

  // Doğrudan E-Randevu veya E-Hekim'e tıklandığında önceki taslak/seçimler sıfırlanır
  if (v === "wizard") {
    if (wizardPrefilled) wizardPrefilled = false;
    else resetWizardForm();
  }
  if (v === "eHekim") {
    if (onlinePrefilled) onlinePrefilled = false;
    else resetOnlineBookingForm();
  }

  ["home", "profile", "clinics", "clinicDetail", "doctors", "doctorDetail", "corporate", "eHekim", "eSonuc", "wizard", "patientInfo", "queue", "route", "dsLab", "doctorPanel", "adminPanel"].forEach(id => {
    msById("view-" + id)?.classList.toggle("hidden", id !== v);
    msById("nav-" + id)?.classList.toggle("active", id === v);
  });
  msById("nav-clinics")?.classList.toggle("active", v === "clinics" || v === "clinicDetail");
  msById("nav-corporateGroup")?.classList.toggle("active", v === "corporate");
  msById("nav-patientInfoGroup")?.classList.toggle("active", v === "patientInfo");
  msById("stepperFooter")?.classList.toggle("hidden", v !== "wizard");
  document.body.classList.toggle("has-stepper", v === "wizard");
  syncViewUrl(v);

  if (v === "profile") renderAccountProfileView();
  if (v === "clinics") renderClinicsDirectory(activeClinicLetter);
  if (v === "clinicDetail") renderClinicDetail(activeClinicIdx);
  if (v === "corporate") renderCorporatePage(activeCorporatePage);
  if (v === "doctors") renderDoctorsDirectory();
  if (v === "eHekim") { renderOnlineWeeklyGrid(); renderOnlineAppointments(); }
  if (v === "eSonuc") renderESonucView();
  if (v === "wizard") goToStep(currentStep || 1);
  if (v === "patientInfo") { renderPatientPanelHeader(); setPatientTab(pendingPatientTab === "patients" && !isAdmin() ? "appointments" : (pendingPatientTab || "appointments")); }
  if (v === "queue") { refreshQueue(); refreshPriorityQueue(); renderQueueArchive(); refreshQueueUndoButtons(); }
  if (v === "route") calculateRoute();
  if (v === "dsLab") refreshDsLab();
  if (v === "doctorPanel") { refreshDoctorPanelAll(); setDoctorTab(activeDoctorTab || "appointments"); }
  if (v === "adminPanel") { refreshAdminPanelAll(); setAdminTab(activeAdminTab || "overview"); }
  refreshUndoButtons();
  if (typeof window.msSyncNavVisibility === "function") window.msSyncNavVisibility();
}

/* ===================== Stack (Geri Al / Yinele / Kaydet) Yönetimi ===================== */

function refreshUndoButtons() {
  let undoCnt = 0, redoCnt = 0, dirty = 0;
  if (wasmOk()) {
    try {
      const c = JSON.parse(Module.ccall("wasm_get_history_counts", "string", [], []) || "{}");
      undoCnt = Number(c.undo) || 0;
      redoCnt = Number(c.redo) || 0;
      dirty = Number(c.dirty) ? 1 : 0;
    } catch {
      undoCnt = cc("wasm_can_undo", "number", [], []) === 1 ? 1 : 0;
      redoCnt = cc("wasm_can_redo", "number", [], []) === 1 ? 1 : 0;
      dirty = cc("wasm_is_history_dirty", "number", [], []) === 1 ? 1 : 0;
    }
  }

  document.querySelectorAll('[data-hist-action="undo"]').forEach(btn => {
    btn.disabled = undoCnt <= 0;
    btn.textContent = undoCnt > 0 ? `↶ Geri Al (${undoCnt})` : "↶ Geri Al";
  });
  document.querySelectorAll('[data-hist-action="redo"]').forEach(btn => {
    btn.disabled = redoCnt <= 0;
    btn.textContent = redoCnt > 0 ? `↷ Yinele (${redoCnt})` : "↷ Yinele";
  });
  document.querySelectorAll('[data-hist-action="save"]').forEach(btn => {
    btn.disabled = dirty === 0;
  });
  document.querySelectorAll('[data-hist-status]').forEach(badge => {
    badge.classList.toggle("dirty", dirty === 1);
    badge.textContent = dirty === 1 ? "Kaydedilmemiş değişiklik" : "Kayıtlı";
  });
}

function refreshAllAppointmentViews() {
  refreshApps();
  renderSlots();
  renderOnlineWeeklyGrid();
  renderOnlineAppointments();
  if (isDoctor()) refreshDocAppointments();
  if (isAdmin()) { refreshAdminAppointments(); refreshAdminOverview(); }
  refreshUndoButtons();
}

function undoLast() {
  if (!wasmOk()) return;
  const r = cc("wasm_undo", "number", [], []);
  if (r > 0) {
    persistClinicalSnapshotFromC();
    refreshAllAppointmentViews();
    showStatus("Son işlem geri alındı. Kalıcı olarak onaylamak için Kaydet butonunu kullanabilirsiniz.");
  } else {
    refreshUndoButtons();
    showStatus("Geri alınacak işlem bulunmuyor.", true);
  }
}

function redoLast() {
  if (!wasmOk()) return;
  const r = cc("wasm_redo", "number", [], []);
  if (r > 0) {
    persistClinicalSnapshotFromC();
    refreshAllAppointmentViews();
    showStatus("İşlem yinelendi. Kalıcı olarak onaylamak için Kaydet butonunu kullanabilirsiniz.");
  } else {
    refreshUndoButtons();
    showStatus("Yinelenecek işlem bulunmuyor.", true);
  }
}

function saveHistoryChanges() {
  if (!wasmOk()) return;
  cc("wasm_mark_history_saved", "number", [], []);
  persistClinicalSnapshotFromC();
  refreshAllAppointmentViews();
  showStatus("Değişiklikler başarıyla kaydedildi.");
}

/* ===================== 1. HASTA PANELİ ===================== */

function renderPatientPanelHeader() {
  if (msById("patientPanelTitle")) msById("patientPanelTitle").textContent = isUser() ? `Hoş Geldiniz, ${session?.name || ""}` : "Hasta Bilgisi";
  if (msById("patientPanelSubtitle")) msById("patientPanelSubtitle").textContent = isUser()
    ? `Hasta Numarası: ${session?.patientId || "-"} · Randevu bilgileri, muayene geçmişi, reçeteler ve tahlil sonuçları`
    : "Randevu bilgileri, muayene geçmişi, reçeteler ve tahlil sonuçları";
}

function blockUnauthorizedPatientsAccess(fromUrl = false) {
  syncStaffPatientsDom(false);
  if (typeof window.msSyncNavVisibility === "function") window.msSyncNavVisibility();
  if (!session) {
    pendingView = "patientInfo"; pendingPatientTab = "patients";
    if (fromUrl) syncViewUrl("home");
    openAuthModal("doctor");
    return;
  }
  pendingPatientTab = "appointments";
  showStatus("Bu alana erişim yetkiniz bulunmuyor.", true);
  if (fromUrl || !msById("view-patientInfo")?.classList.contains("hidden")) { switchView("patientInfo"); setPatientTab("appointments"); }
  else syncViewUrl("home");
}

function openPatientInfo(tab = "appointments") {
  closeAllNavDropdowns();
  if (isDoctor()) { switchView("doctorPanel"); setDoctorTab("patients"); return; }
  const validTabs = ["appointments", "exams", "prescs", "results", "profile", "patients"];
  const target = validTabs.includes(tab) ? tab : "appointments";
  if (target === "patients" && !isAdmin()) { blockUnauthorizedPatientsAccess(false); return; }
  if (target === "profile" && !isUser()) { showStatus("Bu alana erişim yetkiniz bulunmuyor.", true); return; }
  pendingPatientTab = target;
  if (!session) { pendingView = "patientInfo"; openAuthModal("login"); return; }
  switchView("patientInfo");
  setPatientTab(target);
}

function setPatientTab(tab) {
  if (isDoctor()) { switchView("doctorPanel"); setDoctorTab("patients"); return; }
  const admin = isAdmin(), user = isUser();
  syncStaffPatientsDom(admin);
  let target = ["appointments", "exams", "prescs", "results", "profile", "patients"].includes(tab) ? tab : "appointments";
  if (target === "patients" && !admin) { showStatus("Bu alana erişim yetkiniz bulunmuyor.", true); target = "appointments"; }
  if (target === "profile" && !user) target = "appointments";
  pendingPatientTab = target;

  const map = {
    appointments: ["patientTabAppointments", "tabBtnAppointments"],
    exams: ["patientTabExams", "tabBtnExams"],
    prescs: ["patientTabPrescs", "tabBtnPrescs"],
    results: ["patientTabResults", "tabBtnResults"],
    profile: ["patientTabProfile", "tabBtnProfile"],
    patients: ["patientTabPatients", "tabBtnPatients"]
  };
  Object.entries(map).forEach(([k, [paneId, btnId]]) => {
    msById(paneId)?.classList.toggle("hidden", k !== target);
    const btn = msById(btnId);
    if (btn) btn.className = k === target ? "btn btn-cyan" : "btn btn-light";
  });
  if (!msById("view-patientInfo")?.classList.contains("hidden")) syncViewUrl("patientInfo");

  if (target === "appointments") refreshApps();
  else if (target === "exams") renderPatientExams();
  else if (target === "prescs") renderPatientPrescs();
  else if (target === "results") renderResultsAll();
  else if (target === "profile") loadMyPatientProfile();
  else if (target === "patients" && admin) refreshPatients(msById("patientTrieInput")?.value || "");
}

function loadMyPatientProfile() {
  if (!isUser() || !wasmOk()) return;
  const p = wasmCallJson("wasm_get_account_profile", [], []);
  if (!p || !p.accountNo) return;
  if (msById("profId")) msById("profId").value = String(p.accountNo);
  if (msById("profEmail")) msById("profEmail").value = p.email || session.email || "";
  if (msById("profName")) msById("profName").value = p.name || "";
  if (msById("profAge")) msById("profAge").value = p.age || 30;
  if (msById("profTc")) msById("profTc").value = p.tc || "";
  if (msById("profPhone")) msById("profPhone").value = p.phone || "";
  if (msById("profBlood")) msById("profBlood").value = p.bloodType || "";
  if (msById("profAddress")) msById("profAddress").value = p.address || "";
}

function saveMyPatientProfile() {
  if (!isUser() || !wasmOk()) return;
  const name = msById("profName")?.value.trim() || "", email = norm(msById("profEmail")?.value || ""), age = parseInt(msById("profAge")?.value || "30", 10) || 30;
  const tc = msById("profTc")?.value.trim() || "", phone = msById("profPhone")?.value.trim() || "", blood = msById("profBlood")?.value || "", addr = msById("profAddress")?.value.trim() || "";
  if (!name || !email) return showStatus("Ad soyad ve e-posta adresi zorunludur.", true);
  if (tc && tc.length !== 11) return showStatus("TC Kimlik No 11 haneli olmalıdır.", true);
  const r = cc("wasm_update_account_profile", "number", ["string", "string", "string", "number", "string", "string", "string"], [name, email, phone, age, tc, blood, addr]);
  if (r === 1) {
    wasmSyncUsers();
    persistClinicalSnapshotFromC();
    restoreSession();
    renderPatientPanelHeader();
    showStatus("Kişisel bilgileriniz güncellendi.");
  } else if (r === -2) {
    showStatus("Bu e-posta adresi başka bir hesapta kullanılıyor.", true);
  } else {
    showStatus("Bilgiler güncellenemedi.", true);
  }
}

function renderPatientExams() {
  const b = msById("patientExamsBody"); if (!b || !wasmOk()) return;
  const list = wasmJson("wasm_get_examinations", 0);
  b.innerHTML = list.length ? list.map(e => `<tr><td><strong>${e.examId}</strong></td><td>${escapeAttr(e.date)}</td><td>${escapeAttr(e.clinic)}</td><td>${escapeAttr(e.doctorName)}</td><td>${escapeAttr(e.complaint)}</td><td><strong>${escapeAttr(e.diagnosis)}</strong></td><td>${escapeAttr(e.notes)}</td></tr>`).join("") : `<tr><td colspan="7" style="color:var(--muted);">Muayene geçmişi bulunmamaktadır.</td></tr>`;
}

function renderPatientPrescs() {
  const b = msById("patientPrescsBody"); if (!b || !wasmOk()) return;
  const list = wasmJson("wasm_get_prescriptions", 0);
  b.innerHTML = list.length ? list.map(r => `<tr><td><strong>${r.prescId}</strong></td><td>${escapeAttr(r.date)}</td><td>${r.examId ? r.examId : "-"}</td><td>${escapeAttr(r.doctorName)}</td><td><strong>${escapeAttr(r.medications)}</strong></td><td>${escapeAttr(r.dosage)}</td><td>${escapeAttr(r.notes || "-")}</td></tr>`).join("") : `<tr><td colspan="7" style="color:var(--muted);">Reçete bulunmamaktadır.</td></tr>`;
}

const renderStatusBadge = st => {
  if (st === "Tamamlandı") return `<span class="badge-green">Tamamlandı</span>`;
  if (st === "İptal") return `<span class="badge-red">İptal</span>`;
  if (st === "Bekliyor") return `<span class="badge-amber">Bekliyor</span>`;
  return `<span class="badge-green">${escapeAttr(st || "Onaylandı")}</span>`;
};
const renderChannelBadge = ch => ch === "e-hekim" ? `<span class="badge-pill" style="background:#eef2ff;color:#3b49b8;border-color:#c7d2fe;">E-Hekim</span>` : (ch === "kontrol" ? `<span class="badge-amber">Kontrol</span>` : `<span class="badge-pill">E-Randevu</span>`);

function refreshApps() {
  refreshUndoButtons();
  const b = msById("appointmentsBody"); if (!b || !session || !wasmOk()) return;
  const poly = wasmCallJson("wasm_get_role_appointments", ["string"], [""]);
  const online = wasmJson("wasm_get_online_appointments");
  const rows = [
    ...(Array.isArray(poly) ? poly : []).map(a => ({ appId: a.appId, patientName: a.patientName, tc: a.tc || idTc(a.patientId), clinic: a.clinic, doctor: a.doctor, date: a.date, time: slotNumToHHMM(a.timeSlot), channel: a.channel || "poliklinik", status: a.status || "Onaylandı" })),
    ...(Array.isArray(online) ? online : []).map(a => ({ appId: a.appId, patientName: a.patientName, tc: a.tc || idTc(a.patientId), clinic: a.clinic, doctor: a.doctor, date: a.dateISO ? trFromISO(a.dateISO) : a.day, time: a.time, channel: "e-hekim", status: a.status || "Onaylandı" }))
  ];
  b.innerHTML = rows.length ? rows.map(a => `<tr><td>${a.appId}</td><td>${escapeAttr(a.patientName)}</td><td>${escapeAttr(a.tc)}</td><td>${escapeAttr(a.clinic)}</td><td>${escapeAttr(a.doctor)}</td><td>${escapeAttr(a.date)}</td><td>${escapeAttr(a.time)}</td><td>${renderChannelBadge(a.channel)} ${renderStatusBadge(a.status)}</td><td>${a.status !== "İptal" ? `<button type="button" class="btn-danger" data-cancel-id="${Number(a.appId)}" data-cancel-channel="${escapeAttr(a.channel)}">İptal Et</button>` : "-"}</td></tr>`).join("") : `<tr><td colspan="9" style="color:var(--muted);">Randevu bilgisi bulunmamaktadır.</td></tr>`;
  b.querySelectorAll("[data-cancel-id]").forEach(el => el.addEventListener("click", () => cancelUnifiedApp(Number(el.getAttribute("data-cancel-id")), el.getAttribute("data-cancel-channel") || "")));
}

function cancelUnifiedApp(id, channel) {
  if (!wasmOk()) return;
  if (channel === "e-hekim") {
    const r = cc("wasm_delete_online_appointment", "number", ["number"], [Number(id)]);
    if (r === 1) {
      persistClinicalSnapshotFromC();
      refreshAllAppointmentViews();
      showStatus("Randevunuz iptal edildi.");
    } else showStatus("İşlem gerçekleştirilemedi.", true);
    return;
  }
  const r = cc("wasm_delete_appointment", "number", ["number"], [Number(id)]);
  if (r === 1) {
    persistClinicalSnapshotFromC();
    refreshAllAppointmentViews();
    showStatus("Randevunuz iptal edildi.");
  } else {
    showStatus("İşlem gerçekleştirilemedi.", true);
  }
}

/* ===================== 2. DOKTOR PANELİ ===================== */

function setDoctorTab(tab) {
  if (!isDoctor()) return;
  const tabs = ["appointments", "patients", "exams", "prescs", "labs", "schedule", "followup"];
  activeDoctorTab = tabs.includes(tab) ? tab : "appointments";
  tabs.forEach(t => {
    msById("docPane-" + t)?.classList.toggle("hidden", t !== activeDoctorTab);
    const btn = msById("docTabBtn-" + t);
    if (btn) btn.className = t === activeDoctorTab ? "btn btn-cyan" : "btn btn-light";
  });
  if (activeDoctorTab === "appointments") refreshDocAppointments();
  else if (activeDoctorTab === "patients") refreshDocAssignedPatients();
  else if (activeDoctorTab === "exams") refreshDocExams();
  else if (activeDoctorTab === "prescs") refreshDocPrescs();
  else if (activeDoctorTab === "labs") refreshDocLabs();
  else if (activeDoctorTab === "schedule") { loadDoctorScheduleEditor(); renderDoctorSchedulePreview(); }
  else if (activeDoctorTab === "followup") populateDoctorFollowupForm();
}

function refreshDoctorPanelAll() {
  if (!isDoctor() || !wasmOk()) return;
  const doc = wasmAllDoctors().find(d => Number(d.docId) === Number(session.docId));
  if (msById("doctorClinicSubtitle")) msById("doctorClinicSubtitle").textContent = doc ? `${doc.name} · ${doc.clinic} (${doc.seniority} Yıl Kıdem)` : session.doctorName;
  ["examDate", "prescDate", "labDate"].forEach(id => { const el = msById(id); if (el && !el.value) el.value = todayISO(); });
  populateDoctorAssignedPatientSelects();
  refreshDocAppointments();
  refreshDocAssignedPatients();
  refreshDocExams();
  refreshDocPrescs();
  refreshDocLabs();
}

function populateDoctorAssignedPatientSelects() {
  if (!isDoctor() || !wasmOk()) return;
  const pats = wasmJson("wasm_get_assigned_patients");
  const opts = pats.length
    ? `<option value="">Hasta seçiniz...</option>` + pats.map(p => `<option value="${p.id}">${escapeAttr(p.name)} (Hasta No: ${p.id})</option>`).join("")
    : `<option value="">Atanmış hasta bulunmuyor</option>`;
  ["examPatientSelect", "prescPatientSelect", "labPatientSelect", "docFollowupPatientSelect"].forEach(id => { const el = msById(id); if (el) el.innerHTML = opts; });
  const labF = msById("docLabPatientFilter");
  if (labF) labF.innerHTML = `<option value="0">Tüm Atanmış Hastalar</option>` + pats.map(p => `<option value="${p.id}">${escapeAttr(p.name)} (${p.id})</option>`).join("");
  const apps = wasmCallJson("wasm_get_role_appointments", ["string"], [""]);
  const appSel = msById("examAppSelect");
  if (appSel) appSel.innerHTML = `<option value="0">Seçilmedi</option>` + (Array.isArray(apps) ? apps : []).map(a => `<option value="${a.appId}">Randevu ${a.appId} · ${escapeAttr(a.patientName)} (${escapeAttr(a.date)} ${slotNumToHHMM(a.timeSlot)})</option>`).join("");
  populatePrescExamSelect();
}

function setDocDailyToday() { if (msById("docDailyDateFilter")) msById("docDailyDateFilter").value = todayISO(); refreshDocAppointments(); }
function clearDocDailyFilter() { if (msById("docDailyDateFilter")) msById("docDailyDateFilter").value = ""; refreshDocAppointments(); }

function refreshDocAppointments() {
  refreshUndoButtons();
  if (!isDoctor() || !wasmOk()) return;
  const iso = msById("docDailyDateFilter")?.value || "", trFilter = iso ? trFromISO(iso) : "";
  const list = wasmCallJson("wasm_get_role_appointments", ["string"], [trFilter]);
  const arr = Array.isArray(list) ? list : [];
  const pb = msById("doctorPolyBody");
  if (pb) {
    pb.innerHTML = arr.length ? arr.map(a => `
      <tr>
        <td><strong>${a.appId}</strong></td>
        <td>${escapeAttr(a.date)}</td>
        <td>${slotNumToHHMM(a.timeSlot)}</td>
        <td><strong>${escapeAttr(a.patientName)}</strong></td>
        <td>${escapeAttr(a.tc || idTc(a.patientId))}</td>
        <td>${escapeAttr(a.clinic)} ${renderChannelBadge(a.channel)}</td>
        <td>
          <select class="status-select" onchange="updateAppointmentStatus(${Number(a.appId)}, this.value)">
            ${APP_STATUSES.map(st => `<option value="${st}"${st === a.status ? " selected" : ""}>${st}</option>`).join("")}
          </select>
        </td>
        <td><button type="button" class="btn btn-indigo btn-sm" onclick="startExamFromAppointment(${Number(a.patientId)}, ${Number(a.appId)})">Muayene Başlat</button></td>
      </tr>`).join("") : `<tr><td colspan="8" style="color:var(--muted);">${trFilter ? trFilter + " tarihine ait randevu bulunmuyor." : "Atanmış randevu bulunmuyor."}</td></tr>`;
  }
  const online = wasmJson("wasm_get_online_appointments").filter(a => !iso || a.dateISO === iso);
  const ob = msById("doctorOnlineBody");
  if (ob) {
    ob.innerHTML = online.length ? online.map(a => `<tr><td>${a.appId}</td><td>${escapeAttr(a.day)}</td><td>${escapeAttr(a.time)}</td><td>${escapeAttr(a.patientName)}</td><td>${escapeAttr(a.tc)}</td><td><button type="button" class="btn-danger" onclick="cancelUnifiedApp(${Number(a.appId)}, 'e-hekim')">İptal</button></td></tr>`).join("") : `<tr><td colspan="6" style="color:var(--muted);">Online görüşme randevusu bulunmuyor.</td></tr>`;
  }
  if (msById("doctorDailySummary")) msById("doctorDailySummary").textContent = `${arr.length + online.length} Randevu${trFilter ? " (" + trFilter + ")" : ""}`;
}

function updateAppointmentStatus(appId, newStatus) {
  if (!wasmOk()) return;
  const r = cc("wasm_update_appointment_status", "number", ["number", "string"], [Number(appId), String(newStatus)]);
  if (r === 1) {
    persistClinicalSnapshotFromC();
    refreshAllAppointmentViews();
    showStatus("Randevu durumu güncellendi.");
  } else {
    showStatus("İşlem gerçekleştirilemedi.", true);
  }
}

function startExamFromAppointment(patientId, appId) {
  setDoctorTab("exams");
  populateDoctorAssignedPatientSelects();
  if (msById("examPatientSelect")) msById("examPatientSelect").value = String(patientId);
  if (msById("examAppSelect")) msById("examAppSelect").value = String(appId);
  if (msById("examDate")) msById("examDate").value = todayISO();
  msById("examComplaint")?.focus();
}

function refreshDocAssignedPatients() {
  if (!isDoctor() || !wasmOk()) return;
  const pats = wasmJson("wasm_get_assigned_patients"), b = msById("docAssignedPatientsBody");
  if (!b) return;
  b.innerHTML = pats.length ? pats.map(p => `<tr><td><strong>${p.id}</strong></td><td><strong>${escapeAttr(p.name)}</strong></td><td>${p.age}</td><td>${escapeAttr(p.tc || "-")}</td><td>${escapeAttr(p.phone || "-")}</td><td>${escapeAttr(p.bloodType || "-")}</td><td><button type="button" class="btn btn-cyan btn-sm" data-hist-pid="${Number(p.id)}" data-hist-name="${escapeAttr(p.name)}">Geçmişi Gör</button></td></tr>`).join("") : `<tr><td colspan="7" style="color:var(--muted);">Atanmış hasta bulunmamaktadır.</td></tr>`;
  b.querySelectorAll("[data-hist-pid]").forEach(el => el.addEventListener("click", () => inspectDoctorPatientHistory(Number(el.getAttribute("data-hist-pid")), el.getAttribute("data-hist-name") || "")));
}

function inspectDoctorPatientHistory(patientId, patientName) {
  const box = msById("docPatientHistoryBox"); if (!box || !wasmOk()) return;
  const ex = wasmJson("wasm_get_examinations", Number(patientId));
  const pr = wasmJson("wasm_get_prescriptions", Number(patientId));
  const lt = wasmJson("wasm_get_lab_tests", Number(patientId));
  box.classList.remove("hidden");
  box.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
      <h3 style="margin:0;color:var(--navy);">${escapeAttr(patientName)} (Hasta No: ${patientId}) — Muayene Geçmişi</h3>
      <button type="button" class="btn btn-light btn-sm" onclick="msById('docPatientHistoryBox').classList.add('hidden')">Kapat</button>
    </div>
    <div class="row-3">
      <div><strong>Muayene Geçmişi (${ex.length})</strong>${ex.length ? ex.map(e => `<div class="route-step" style="margin-top:6px;flex-direction:column;align-items:flex-start;"><div><strong>${escapeAttr(e.date)}</strong> · ${escapeAttr(e.diagnosis)}</div><small style="color:var(--muted);">${escapeAttr(e.notes)}</small></div>`).join("") : `<p style="color:var(--muted);font-size:.84rem;">Muayene bulunmuyor.</p>`}</div>
      <div><strong>Reçeteler (${pr.length})</strong>${pr.length ? pr.map(r => `<div class="route-step" style="margin-top:6px;flex-direction:column;align-items:flex-start;"><div><strong>${escapeAttr(r.date)}</strong> · ${escapeAttr(r.medications)}</div><small style="color:var(--muted);">${escapeAttr(r.dosage)}</small></div>`).join("") : `<p style="color:var(--muted);font-size:.84rem;">Reçete bulunmuyor.</p>`}</div>
      <div><strong>Tahlil Sonuçları (${lt.length})</strong>${lt.length ? lt.map(t => `<div class="route-step" style="margin-top:6px;flex-direction:column;align-items:flex-start;"><div><strong>${escapeAttr(t.title)}</strong>: ${escapeAttr(t.resultValue)}</div><small style="color:var(--muted);">Ref: ${escapeAttr(t.referenceRange || "-")} · ${escapeAttr(t.date)}</small></div>`).join("") : `<p style="color:var(--muted);font-size:.84rem;">Tahlil sonucu bulunmuyor.</p>`}</div>
    </div>`;
}

function submitDoctorExam() {
  if (!isDoctor() || !wasmOk()) return;
  const pid = parseInt(msById("examPatientSelect")?.value || "0", 10), aid = parseInt(msById("examAppSelect")?.value || "0", 10);
  const date = trFromISO(msById("examDate")?.value || todayISO()), comp = msById("examComplaint")?.value.trim() || "", diag = msById("examDiagnosis")?.value.trim() || "", notes = msById("examNotes")?.value.trim() || "";
  if (pid <= 0 || !comp || !diag) return showStatus("Lütfen hasta, şikayet ve tanı bilgilerini girin.", true);
  const eid = cc("wasm_add_examination", "number", ["number", "number", "string", "string", "string", "string"], [pid, aid, date, comp, diag, notes]);
  if (eid > 0) {
    ["examComplaint", "examDiagnosis", "examNotes"].forEach(id => { if (msById(id)) msById(id).value = ""; });
    persistClinicalSnapshotFromC();
    refreshDocExams(); refreshDocAppointments(); populatePrescExamSelect();
    showStatus("Muayene bilgileri kaydedildi.");
  } else {
    showStatus("İşlem gerçekleştirilemedi.", true);
  }
}

function refreshDocExams() {
  if (!isDoctor() || !wasmOk()) return;
  const list = wasmJson("wasm_get_examinations", 0), b = msById("docExamsBody");
  if (!b) return;
  b.innerHTML = list.length ? list.map(e => `
    <tr data-enter-scope data-enter-submit="saveExamNoteUpdate" data-enter-arg="${Number(e.examId)}">
      <td><strong>${e.examId}</strong></td>
      <td>${escapeAttr(e.date)}</td>
      <td>${escapeAttr(e.patientName)}</td>
      <td>${escapeAttr(e.complaint)}</td>
      <td><input class="inline-input" id="examDiagEdit-${e.examId}" value="${escapeAttr(e.diagnosis)}"/></td>
      <td><input class="inline-input" id="examNoteEdit-${e.examId}" value="${escapeAttr(e.notes)}"/></td>
      <td><button type="button" class="btn btn-cyan btn-sm" onclick="saveExamNoteUpdate(${Number(e.examId)})">Notu Kaydet</button></td>
    </tr>`).join("") : `<tr><td colspan="7" style="color:var(--muted);">Muayene geçmişi bulunmuyor.</td></tr>`;
}

function saveExamNoteUpdate(examId) {
  if (!wasmOk()) return;
  const diag = msById("examDiagEdit-" + examId)?.value.trim() || "", note = msById("examNoteEdit-" + examId)?.value.trim() || "";
  const r = cc("wasm_update_examination_note", "number", ["number", "string", "string"], [Number(examId), diag, note]);
  if (r === 1) { persistClinicalSnapshotFromC(); showStatus("Muayene notu güncellendi."); }
  else showStatus("İşlem gerçekleştirilemedi.", true);
}

function populatePrescExamSelect() {
  const sel = msById("prescExamSelect"); if (!sel || !wasmOk()) return;
  const pid = parseInt(msById("prescPatientSelect")?.value || "0", 10);
  const exs = pid > 0 ? wasmJson("wasm_get_examinations", pid) : [];
  sel.innerHTML = `<option value="0">Seçilmedi</option>` + exs.map(e => `<option value="${e.examId}">Muayene ${e.examId} · ${escapeAttr(e.date)} (${escapeAttr(e.diagnosis)})</option>`).join("");
}

function submitDoctorPresc() {
  if (!isDoctor() || !wasmOk()) return;
  const pid = parseInt(msById("prescPatientSelect")?.value || "0", 10), eid = parseInt(msById("prescExamSelect")?.value || "0", 10);
  const date = trFromISO(msById("prescDate")?.value || todayISO()), meds = msById("prescMeds")?.value.trim() || "", dos = msById("prescDosage")?.value.trim() || "", notes = msById("prescNotes")?.value.trim() || "";
  if (pid <= 0 || !meds || !dos) return showStatus("Lütfen hasta, ilaç ve kullanım bilgilerini girin.", true);
  const rid = cc("wasm_add_prescription", "number", ["number", "number", "string", "string", "string", "string"], [eid, pid, date, meds, dos, notes]);
  if (rid > 0) {
    ["prescMeds", "prescDosage", "prescNotes"].forEach(id => { if (msById(id)) msById(id).value = ""; });
    persistClinicalSnapshotFromC(); refreshDocPrescs();
    showStatus("Reçete başarıyla oluşturuldu.");
  } else showStatus("İşlem gerçekleştirilemedi.", true);
}

function refreshDocPrescs() {
  if (!isDoctor() || !wasmOk()) return;
  const list = wasmJson("wasm_get_prescriptions", 0), b = msById("docPrescsBody");
  if (!b) return;
  b.innerHTML = list.length ? list.map(r => `<tr><td><strong>${r.prescId}</strong></td><td>${escapeAttr(r.date)}</td><td>${r.examId ? r.examId : "-"}</td><td>${escapeAttr(r.patientName)}</td><td><strong>${escapeAttr(r.medications)}</strong></td><td>${escapeAttr(r.dosage)}</td><td>${escapeAttr(r.notes || "-")}</td><td><button type="button" class="btn-danger" onclick="deleteDocPresc(${Number(r.prescId)})">Sil</button></td></tr>`).join("") : `<tr><td colspan="8" style="color:var(--muted);">Reçete bulunmuyor.</td></tr>`;
}

function deleteDocPresc(prescId) {
  if (!wasmOk()) return;
  if (cc("wasm_delete_prescription", "number", ["number"], [Number(prescId)]) === 1) { persistClinicalSnapshotFromC(); refreshDocPrescs(); showStatus("Reçete silindi."); }
  else showStatus("İşlem gerçekleştirilemedi.", true);
}

function submitDoctorLabTest() {
  if (!isDoctor() || !wasmOk()) return;
  const pid = parseInt(msById("labPatientSelect")?.value || "0", 10);
  const cat = msById("labCategory")?.value || "Laboratuvar", date = trFromISO(msById("labDate")?.value || todayISO());
  const title = msById("labTitle")?.value.trim() || "", val = msById("labValue")?.value.trim() || "", ref = msById("labRef")?.value.trim() || "", st = msById("labStatus")?.value || "Hazır", sum = msById("labSummary")?.value.trim() || "";
  if (pid <= 0 || !title || !val) return showStatus("Lütfen hasta, tetkik adı ve sonuç bilgisini girin.", true);
  const tid = cc("wasm_add_lab_test", "number", ["number", "number", "string", "string", "string", "string", "string", "string", "string"], [pid, Number(session.clinicId) || 0, date, cat, title, val, ref, sum, st]);
  if (tid > 0) {
    ["labTitle", "labValue", "labRef", "labSummary"].forEach(id => { if (msById(id)) msById(id).value = ""; });
    persistClinicalSnapshotFromC(); refreshDocLabs();
    showStatus("Tahlil sonucu eklendi.");
  } else showStatus("İşlem gerçekleştirilemedi.", true);
}

function refreshDocLabs() {
  if (!isDoctor() || !wasmOk()) return;
  const fPid = parseInt(msById("docLabPatientFilter")?.value || "0", 10);
  const list = wasmJson("wasm_get_lab_tests", fPid), b = msById("docLabsBody");
  if (!b) return;
  b.innerHTML = list.length ? list.map(t => `<tr><td><strong>${t.testId}</strong></td><td>${escapeAttr(t.date)}</td><td>${escapeAttr(t.patientName)}</td><td><strong>${escapeAttr(t.title)}</strong><div style="font-size:.75rem;color:var(--muted);">${escapeAttr(t.category)}</div></td><td><strong>${escapeAttr(t.resultValue)}</strong><div style="font-size:.75rem;color:var(--muted);">Ref: ${escapeAttr(t.referenceRange || "-")}</div></td><td>${escapeAttr(t.summary || "-")}</td><td><span class="badge-green">${escapeAttr(t.status)}</span></td><td><button type="button" class="btn-danger" onclick="deleteDocLabTest(${Number(t.testId)})">Sil</button></td></tr>`).join("") : `<tr><td colspan="8" style="color:var(--muted);">Tahlil sonucu bulunmamaktadır.</td></tr>`;
}

function deleteDocLabTest(testId) {
  if (!wasmOk()) return;
  if (cc("wasm_delete_lab_test", "number", ["number"], [Number(testId)]) === 1) { persistClinicalSnapshotFromC(); refreshDocLabs(); showStatus("Tahlil sonucu silindi."); }
  else showStatus("İşlem gerçekleştirilemedi.", true);
}

function renderDoctorSchedulePreview() {
  const grid = msById("docWeeklySchedulePreview"); if (!grid || !isDoctor()) return;
  grid.innerHTML = DAYS_ORDER.map(day => {
    const s = getDoctorScheduleFromC(session.doctorName, "", day);
    if (s.off) return `<div class="schedule-preview-col off"><div class="day-title">${day}</div><div class="day-leave-tag">Kapalı / İzinli</div></div>`;
    const all = [...s.morning, ...s.afternoon];
    return `<div class="schedule-preview-col"><div class="day-title">${day}</div><div>${all.length ? all.map(x => `<span class="schedule-chip">${escapeAttr(x.hhmm)}</span>`).join("") : `<small style="color:var(--muted);">Saat yok</small>`}</div></div>`;
  }).join("");
}

function populateDoctorFollowupForm() {
  populateDoctorAssignedPatientSelects();
  const dSel = msById("docFollowupDate");
  if (dSel) dSel.innerHTML = allowedDates.map(d => `<option value="${d.iso}" data-tr="${d.tr}" data-day="${d.day}">${d.tr} (${d.day})</option>`).join("");
  populateDoctorFollowupSlots();
}

function populateDoctorFollowupSlots() {
  const dSel = msById("docFollowupDate"), sSel = msById("docFollowupSlotSelect");
  if (!dSel || !sSel || !isDoctor()) return;
  const opt = dSel.options[dSel.selectedIndex];
  if (!opt) return;
  const sched = getDoctorScheduleFromC(session.doctorName, opt.value, opt.getAttribute("data-day") || "Pazartesi");
  const free = sched.off ? [] : [...sched.morning, ...sched.afternoon].filter(x => Number(x.booked) === 0);
  sSel.innerHTML = free.length ? free.map(x => `<option value="${x.slot}">${escapeAttr(x.hhmm)}</option>`).join("") : `<option value="">Bu gün müsait saat yok</option>`;
}

function submitDoctorFollowupApp() {
  if (!isDoctor() || !wasmOk()) return;
  const pid = parseInt(msById("docFollowupPatientSelect")?.value || "0", 10);
  const dSel = msById("docFollowupDate"), trDate = dSel?.options[dSel.selectedIndex]?.getAttribute("data-tr") || "";
  const slot = parseInt(msById("docFollowupSlotSelect")?.value || "0", 10);
  if (pid <= 0 || !trDate || slot <= 0) return showStatus("Lütfen hasta, tarih ve saat seçin.", true);
  const aid = cc("wasm_doctor_book_for_patient", "number", ["number", "string", "number"], [pid, trDate, slot]);
  if (aid > 0) {
    persistClinicalSnapshotFromC();
    populateDoctorFollowupSlots(); refreshAllAppointmentViews();
    showStatus("Kontrol randevusu başarıyla oluşturuldu.");
  } else {
    showStatus("Seçilen saat uygun değil veya işlem gerçekleştirilemedi.", true);
  }
}

/* ===================== 3. YÖNETİM PANELİ ===================== */

function setAdminTab(tab) {
  if (!isAdmin()) return;
  const tabs = ["overview", "patients", "doctors", "clinics", "appointments", "schedules"];
  activeAdminTab = tabs.includes(tab) ? tab : "overview";
  tabs.forEach(t => {
    msById("admPane-" + t)?.classList.toggle("hidden", t !== activeAdminTab);
    const btn = msById("admTabBtn-" + t);
    if (btn) btn.className = t === activeAdminTab ? "btn btn-cyan" : "btn btn-light";
  });
  if (activeAdminTab === "overview") refreshAdminOverview();
  else if (activeAdminTab === "patients") refreshAdminPatients();
  else if (activeAdminTab === "doctors") refreshAdminDoctors();
  else if (activeAdminTab === "clinics") refreshAdminClinics();
  else if (activeAdminTab === "appointments") refreshAdminAppointments();
  else if (activeAdminTab === "schedules") populateAdminScheduleDoctorSelect();
}

function refreshAdminPanelAll() {
  if (!isAdmin() || !wasmOk()) return;
  refreshAdminOverview();
  refreshAdminPatients();
  refreshAdminDoctors();
  refreshAdminClinics();
  refreshAdminAppointments();
  populateAdminScheduleDoctorSelect();
}

function refreshAdminOverview() {
  if (!isAdmin() || !wasmOk()) return;
  const ov = wasmCallJson("wasm_get_admin_overview", [], []);
  const grid = msById("adminOverviewCards");
  if (grid) {
    const cards = [
      ["Toplam Hasta", ov.patientCount || 0],
      ["Toplam Doktor", ov.doctorCount || 0],
      ["Aktif Tıbbi Birim", ov.clinicCount || 0],
      ["Toplam Randevu", (ov.appointmentCount || 0) + (ov.onlineCount || 0)],
      ["Muayene Sayısı", ov.examCount || 0],
      ["Reçete Sayısı", ov.prescCount || 0],
      ["Tahlil Sayısı", ov.labTestCount || 0],
      ["Bekleme Listesi", (ov.waitingCount || 0) + (ov.triageCount || 0)]
    ];
    grid.innerHTML = cards.map(([k, v]) => `<div class="ds-card"><div class="ds-k">${k}</div><div class="ds-v">${v}</div></div>`).join("");
  }
  const exs = wasmJson("wasm_get_examinations", 0), eb = msById("adminAllExamsBody");
  if (eb) eb.innerHTML = exs.length ? exs.map(e => `<tr><td>${e.examId}</td><td>${escapeAttr(e.date)}</td><td>${escapeAttr(e.patientName)}</td><td>${escapeAttr(e.doctorName)}</td><td>${escapeAttr(e.clinic)}</td><td>${escapeAttr(e.diagnosis)}</td><td><button type="button" class="btn-danger" onclick="adminDeleteExam(${Number(e.examId)})">Sil</button></td></tr>`).join("") : `<tr><td colspan="7" style="color:var(--muted);">Muayene bulunmuyor.</td></tr>`;
  const prs = wasmJson("wasm_get_prescriptions", 0), pb = msById("adminAllPrescsBody");
  if (pb) pb.innerHTML = prs.length ? prs.map(r => `<tr><td>${r.prescId}</td><td>${escapeAttr(r.date)}</td><td>${escapeAttr(r.patientName)}</td><td>${escapeAttr(r.doctorName)}</td><td>${escapeAttr(r.medications)}</td></tr>`).join("") : `<tr><td colspan="5" style="color:var(--muted);">Reçete bulunmuyor.</td></tr>`;
  const lts = wasmJson("wasm_get_lab_tests", 0), lb = msById("adminAllLabsBody");
  if (lb) lb.innerHTML = lts.length ? lts.map(t => `<tr><td>${t.testId}</td><td>${escapeAttr(t.date)}</td><td>${escapeAttr(t.patientName)}</td><td>${escapeAttr(t.title)}</td><td>${escapeAttr(t.resultValue)}</td></tr>`).join("") : `<tr><td colspan="5" style="color:var(--muted);">Tahlil sonucu bulunmuyor.</td></tr>`;
}

function adminDeleteExam(examId) {
  if (!isAdmin() || !wasmOk()) return;
  if (cc("wasm_delete_examination", "number", ["number"], [Number(examId)]) === 1) { persistClinicalSnapshotFromC(); refreshAdminOverview(); showStatus("Muayene silindi."); }
}

function refreshAdminPatients() {
  if (!isAdmin() || !wasmOk()) return;
  const list = wasmJson("wasm_get_patients"), b = msById("adminPatientsBody");
  if (!b) return;
  b.innerHTML = list.length ? list.map(p => `<tr><td><strong>${p.id}</strong></td><td><strong>${escapeAttr(p.name)}</strong></td><td>${p.age}</td><td>${escapeAttr(p.tc || "-")}</td><td>${escapeAttr(p.phone || "-")}<div style="font-size:.75rem;color:var(--muted);">${escapeAttr(p.email || "")}</div></td><td>${escapeAttr(p.bloodType || "-")}</td><td style="white-space:nowrap;display:flex;gap:6px;"><button type="button" class="btn btn-light btn-sm" onclick="editAdminPatient(${Number(p.id)})">Düzenle</button><button type="button" class="btn-danger" onclick="delPatient(${Number(p.id)})">Sil</button></td></tr>`).join("") : `<tr><td colspan="7" style="color:var(--muted);">Hasta bulunmamaktadır.</td></tr>`;
}

function editAdminPatient(pid) {
  const p = wasmJson("wasm_get_patients").find(x => Number(x.id) === Number(pid));
  if (!p) return;
  if (msById("admPatId")) msById("admPatId").value = String(p.id);
  if (msById("admPatFormTitle")) msById("admPatFormTitle").textContent = `Hasta Bilgilerini Güncelle (Hasta No: ${p.id})`;
  if (msById("admPatName")) msById("admPatName").value = p.name || "";
  if (msById("admPatAge")) msById("admPatAge").value = p.age || 30;
  if (msById("admPatTc")) msById("admPatTc").value = p.tc || "";
  if (msById("admPatBlood")) msById("admPatBlood").value = p.bloodType || "";
  if (msById("admPatPhone")) msById("admPatPhone").value = p.phone || "";
  if (msById("admPatEmail")) msById("admPatEmail").value = p.email || "";
  if (msById("admPatAddress")) msById("admPatAddress").value = p.address || "";
}

function resetAdminPatientForm() {
  if (msById("admPatId")) msById("admPatId").value = "0";
  if (msById("admPatFormTitle")) msById("admPatFormTitle").textContent = "Yeni Hasta Ekle / Güncelle";
  ["admPatName", "admPatTc", "admPatPhone", "admPatEmail", "admPatAddress"].forEach(id => { if (msById(id)) msById(id).value = ""; });
  if (msById("admPatAge")) msById("admPatAge").value = "30";
  if (msById("admPatBlood")) msById("admPatBlood").value = "";
}

function savePatientByAdmin() {
  if (!isAdmin() || !wasmOk()) return;
  const id = parseInt(msById("admPatId")?.value || "0", 10);
  const name = msById("admPatName")?.value.trim() || "", age = parseInt(msById("admPatAge")?.value || "30", 10) || 30;
  const tc = msById("admPatTc")?.value.trim() || "", phone = msById("admPatPhone")?.value.trim() || "", email = norm(msById("admPatEmail")?.value || ""), blood = msById("admPatBlood")?.value || "", addr = msById("admPatAddress")?.value.trim() || "";
  if (!name) return showStatus("Lütfen hasta adını girin.", true);
  const pid = cc("wasm_admin_save_patient", "number", ["number", "string", "number", "string", "string", "string", "string", "string"], [id, name, age, tc, phone, email, blood, addr]);
  if (pid > 0) {
    if (tc) { cc("wasm_tc_register", "number", ["string", "number"], [tc, pid]); const m = msLoadJ(K.tcMap, {}); m[tc] = pid; msSaveJ(K.tcMap, m); }
    persistClinicalSnapshotFromC();
    resetAdminPatientForm();
    refreshAdminPatients(); refreshAdminOverview();
    showStatus("Hasta bilgileri kaydedildi.");
  } else showStatus("İşlem gerçekleştirilemedi.", true);
}

function refreshAdminDoctors() {
  if (!isAdmin() || !wasmOk()) return;
  const b = msById("adminDoctorsBody"); if (!b) return;
  const clinics = clinicsFullList(), docs = wasmAllDoctors();
  b.innerHTML = docs.map(d => `
    <tr data-enter-scope data-enter-submit="updateDoctorByAdmin" data-enter-arg="${d.docId}">
      <td>${d.docId}</td>
      <td><input class="inline-input" id="docNameEdit-${d.docId}" value="${escapeAttr(d.name)}" style="min-width:160px;"/></td>
      <td>
        <select class="status-select" id="docClinicEdit-${d.docId}" onchange="assignDoctorClinicByAdmin(${d.docId}, this.value)">
          ${clinics.map(c => `<option value="${c.id}"${Number(c.id) === Number(d.clinicIndex) ? " selected" : ""}>${escapeAttr(c.name)}</option>`).join("")}
        </select>
      </td>
      <td><input class="inline-input" id="docSenEdit-${d.docId}" type="number" min="1" max="50" value="${d.seniority}" style="width:66px;"/></td>
      <td><input class="inline-input" id="docEmailEdit-${d.docId}" value="${escapeAttr(d.email)}" style="min-width:175px;"/></td>
      <td><input class="inline-input" id="docPassEdit-${d.docId}" type="password" placeholder="Yeni şifre" style="min-width:120px;"/></td>
      <td style="white-space:nowrap;display:flex;gap:5px;">
        <button type="button" class="btn btn-cyan btn-sm" onclick="updateDoctorByAdmin(${d.docId})">Güncelle</button>
        <button type="button" class="btn-danger" onclick="remDoc(${d.docId})">Sil</button>
      </td>
    </tr>`).join("");
}

async function addDoctorByAdmin() {
  if (!isAdmin() || !wasmOk()) return;
  const name = msById("newDocName")?.value.trim() || "", idx = parseInt(msById("newDocClinic")?.value || "0", 10), email = norm(msById("newDocEmail")?.value || ""), rawPass = (msById("newDocPass")?.value || "").trim(), sen = parseInt(msById("newDocSeniority")?.value || "5", 10) || 5;
  if (!name || !email) return showStatus("Lütfen doktor adı ve e-posta adresini girin.", true);
  const docs = msLoadJ(K.doctors, []);
  if (docs.some(d => norm(d.email) === email)) return showStatus("Bu e-posta adresi zaten kullanılıyor.", true);
  const docId = (Date.now() % 90000) + 10000, pass = rawPass || ("Doc#" + docId + "!Medeniyet2026"), cred = await makeCredentialPair(pass);
  cc("wasm_add_doctor", "number", ["number", "string", "number", "number", "string", "string", "string"], [docId, name, idx, sen, email, cred.passwordSalt, cred.passwordHash]);
  docs.push({ docId, name, clinicIndex: idx, clinic: clinicsList()[idx] || "", seniority: sen, phone: "", email, ...cred });
  msSaveJ(K.doctors, docs);
  ["newDocName", "newDocEmail", "newDocPass"].forEach(id => { if (msById(id)) msById(id).value = ""; });
  refreshAdminDoctors(); refreshAdminClinics(); populateAdminScheduleDoctorSelect(); updateHomeCounts();
  showStatus("Doktor bilgileri eklendi.");
}

function assignDoctorClinicByAdmin(docId, clinicIdx) {
  if (!isAdmin() || !wasmOk()) return;
  const ci = parseInt(clinicIdx, 10);
  if (cc("wasm_assign_doctor_clinic", "number", ["number", "number"], [Number(docId), ci]) === 1) {
    const docs = msLoadJ(K.doctors, []).map(d => Number(d.docId) === Number(docId) ? { ...d, clinicIndex: ci, clinic: clinicsList()[ci] || "" } : d);
    msSaveJ(K.doctors, docs);
    refreshAdminClinics(); renderDoctorsDirectory();
    showStatus("Doktorun birimi güncellendi.");
  }
}

async function updateDoctorByAdmin(docId) {
  if (!isAdmin() || !wasmOk()) return;
  const name = msById("docNameEdit-" + docId)?.value.trim() || "", ci = parseInt(msById("docClinicEdit-" + docId)?.value || "0", 10);
  const sen = parseInt(msById("docSenEdit-" + docId)?.value || "5", 10) || 5, email = norm(msById("docEmailEdit-" + docId)?.value || "");
  const passEl = msById("docPassEdit-" + docId), newPass = (passEl?.value || "").trim();
  if (!name || !email) return showStatus("Lütfen doktor adı ve e-posta adresini girin.", true);
  cc("wasm_update_doctor", "number", ["number", "string", "number", "number", "string"], [Number(docId), name, ci, sen, email]);
  const docs = msLoadJ(K.doctors, []);
  let target = docs.find(d => Number(d.docId) === Number(docId));
  if (!target) { target = { docId, passwordSalt: "", passwordHash: "" }; docs.push(target); }
  target.name = name; target.clinicIndex = ci; target.clinic = clinicsList()[ci] || ""; target.seniority = sen; target.email = email;
  if (newPass) {
    if (newPass.length < 6) return showStatus("Yeni şifre en az 6 karakter olmalıdır.", true);
    const cred = await makeCredentialPair(newPass);
    target.passwordSalt = cred.passwordSalt; target.passwordHash = cred.passwordHash;
  }
  cc("wasm_set_doctor_auth", "number", ["number", "string", "string", "string"], [Number(docId), target.email, target.passwordSalt || "", target.passwordHash || ""]);
  msSaveJ(K.doctors, docs);
  if (passEl) passEl.value = "";
  refreshAdminDoctors(); refreshAdminClinics(); renderDoctorsDirectory();
  showStatus("Doktor bilgileri güncellendi.");
}

function remDoc(id) {
  if (!isAdmin() || !wasmOk()) return;
  if (cc("wasm_remove_doctor", "number", ["number"], [Number(id)]) === 1) {
    msSaveJ(K.doctors, msLoadJ(K.doctors, []).filter(d => Number(d.docId) !== Number(id)));
    refreshAdminDoctors(); refreshAdminClinics(); populateAdminScheduleDoctorSelect(); updateHomeCounts();
    showStatus("Doktor silindi.");
  }
}

function refreshAdminClinics() {
  if (!isAdmin() || !wasmOk()) return;
  const list = clinicsFullList(), b = msById("adminClinicsBody");
  if (!b) return;
  b.innerHTML = list.map(c => `<tr><td>${c.id}</td><td><strong>${escapeAttr(c.name)}</strong></td><td>${escapeAttr(c.desc)}</td><td><span class="badge-pill">${c.doctorCount} Hekim</span></td><td style="white-space:nowrap;display:flex;gap:6px;"><button type="button" class="btn btn-light btn-sm" onclick="editAdminClinic(${c.id})">Düzenle</button><button type="button" class="btn-danger" onclick="deleteClinicByAdmin(${c.id})">Sil</button></td></tr>`).join("");
}

function editAdminClinic(cid) {
  const c = clinicsFullList().find(x => Number(x.id) === Number(cid)); if (!c) return;
  if (msById("admClinicEditId")) msById("admClinicEditId").value = String(c.id);
  if (msById("admClinicFormTitle")) msById("admClinicFormTitle").textContent = "Tıbbi Birimi Güncelle";
  if (msById("admClinicName")) msById("admClinicName").value = c.name;
  if (msById("admClinicDesc")) msById("admClinicDesc").value = c.desc || "";
}

function resetAdminClinicForm() {
  if (msById("admClinicEditId")) msById("admClinicEditId").value = "-1";
  if (msById("admClinicFormTitle")) msById("admClinicFormTitle").textContent = "Yeni Tıbbi Birim Ekle / Güncelle";
  if (msById("admClinicName")) msById("admClinicName").value = "";
  if (msById("admClinicDesc")) msById("admClinicDesc").value = "";
}

function saveClinicByAdmin() {
  if (!isAdmin() || !wasmOk()) return;
  const editId = parseInt(msById("admClinicEditId")?.value || "-1", 10);
  const name = msById("admClinicName")?.value.trim() || "", desc = msById("admClinicDesc")?.value.trim() || "";
  if (!name) return showStatus("Lütfen tıbbi birim adını girin.", true);
  let r;
  if (editId >= 0) r = cc("wasm_update_clinic", "number", ["number", "string", "string"], [editId, name, desc]);
  else r = cc("wasm_add_clinic", "number", ["string", "string"], [name, desc]);
  if (r >= 0) {
    persistClinicalSnapshotFromC();
    resetAdminClinicForm();
    refreshClinicSelectOptions();
    refreshAdminClinics(); refreshAdminDoctors(); renderClinicsDirectory(activeClinicLetter); updateHomeCounts();
    showStatus(editId >= 0 ? "Tıbbi birim güncellendi." : "Tıbbi birim eklendi.");
  } else {
    showStatus(r === -4 ? "Bu isimde bir tıbbi birim zaten mevcut." : "İşlem gerçekleştirilemedi.", true);
  }
}

function deleteClinicByAdmin(cid) {
  if (!isAdmin() || !wasmOk()) return;
  const r = cc("wasm_delete_clinic", "number", ["number"], [Number(cid)]);
  if (r === 1) {
    persistClinicalSnapshotFromC();
    refreshClinicSelectOptions();
    refreshAdminClinics(); renderClinicsDirectory(activeClinicLetter); updateHomeCounts();
    showStatus("Tıbbi birim silindi.");
  } else if (r === -2) {
    showStatus("Bu birime bağlı doktorlar bulunduğu için silinemedi.", true);
  } else {
    showStatus("İşlem gerçekleştirilemedi.", true);
  }
}

function refreshAdminAppointments() {
  refreshUndoButtons();
  if (!isAdmin() || !wasmOk()) return;
  const b = msById("adminAllAppsBody"); if (!b) return;
  const poly = wasmJson("wasm_get_appointments_sorted");
  const online = wasmJson("wasm_get_online_appointments");
  const rows = [
    ...poly.map(a => `<tr><td>${a.appId}</td><td>${escapeAttr(a.patientName)}</td><td>${escapeAttr(a.clinic)}</td><td>${escapeAttr(a.doctor)}</td><td>${escapeAttr(a.date)}</td><td>${slotNumToHHMM(a.timeSlot)}</td><td>${renderChannelBadge(a.channel)}</td><td><select class="status-select" onchange="updateAppointmentStatus(${a.appId}, this.value)">${APP_STATUSES.map(st => `<option value="${st}"${st === a.status ? " selected" : ""}>${st}</option>`).join("")}</select></td><td><button type="button" class="btn-danger" onclick="cancelUnifiedApp(${a.appId}, 'poliklinik')">Sil</button></td></tr>`),
    ...online.map(a => `<tr><td>${a.appId}</td><td>${escapeAttr(a.patientName)}</td><td>${escapeAttr(a.clinic)}</td><td>${escapeAttr(a.doctor)}</td><td>${escapeAttr(a.day)}</td><td>${escapeAttr(a.time)}</td><td>${renderChannelBadge('e-hekim')}</td><td>${renderStatusBadge(a.status)}</td><td><button type="button" class="btn-danger" onclick="cancelUnifiedApp(${a.appId}, 'e-hekim')">Sil</button></td></tr>`)
  ];
  b.innerHTML = rows.length ? rows.join("") : `<tr><td colspan="9" style="color:var(--muted);">Randevu bilgisi bulunmamaktadır.</td></tr>`;
}

/* ===================== Yönetici CSV / JSON Veri İçe-Dışa Aktarma ===================== */

function syncAppSeqFromC() {
  if (!wasmOk()) return;
  const poly = wasmJson("wasm_get_appointments_sorted");
  const online = wasmJson("wasm_get_online_appointments");
  let maxId = parseInt(localStorage.getItem(K.appSeq) || "5100", 10) || 5100;
  [...(Array.isArray(poly) ? poly : []), ...(Array.isArray(online) ? online : [])].forEach(a => {
    const aid = Number(a?.appId) || 0;
    if (aid > maxId) maxId = aid;
  });
  try { localStorage.setItem(K.appSeq, String(maxId)); } catch {}
}

function refreshAfterDataImport() {
  syncAppSeqFromC();
  persistClinicalSnapshotFromC();
  refreshClinicSelectOptions();
  updateHomeCounts();
  renderClinicsDirectory(activeClinicLetter);
  renderDoctorsDirectory();
  if (isAdmin()) {
    refreshAdminOverview();
    refreshAdminPatients();
    refreshAdminDoctors();
    refreshAdminClinics();
    refreshAdminAppointments();
    populateAdminScheduleDoctorSelect();
  }
  refreshAllAppointmentViews();
}

function downloadUtf8Blob(content, mime, filename) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function exportAdminCsv() {
  if (!isAdmin() || !wasmOk()) return showStatus("Bu işlem için yönetici yetkisi gereklidir.", true);
  const csv = Module.ccall("wasm_export_csv", "string", [], []) || "";
  if (!csv) return showStatus("Dışa aktarılacak CSV verisi bulunamadı.", true);
  downloadUtf8Blob("\uFEFF" + csv, "text/csv;charset=utf-8;", `medeniyet-randevular-${todayISO()}.csv`);
  showStatus("Randevu CSV dosyası UTF-8 olarak indirildi.");
}

function importAdminCsvFile(input) {
  if (!isAdmin() || !wasmOk()) {
    if (input) input.value = "";
    return showStatus("Bu işlem için yönetici yetkisi gereklidir.", true);
  }
  const file = input?.files?.[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const text = String(reader.result || "").replace(/^\uFEFF/, "");
      const res = wasmCallJson("wasm_import_csv", ["string"], [text]);
      if (res?.error === "unauthorized") return showStatus("Bu işlem için yönetici yetkisi gereklidir.", true);
      refreshAfterDataImport();
      showStatus(`CSV içe aktarma tamamlandı: ${Number(res.added) || 0} randevu eklendi, ${Number(res.skipped) || 0} kayıt atlandı.`);
    } catch {
      showStatus("CSV dosyası okunurken bir hata oluştu.", true);
    } finally {
      if (input) input.value = "";
    }
  };
  reader.onerror = () => {
    if (input) input.value = "";
    showStatus("CSV dosyası okunamadı.", true);
  };
  reader.readAsText(file, "UTF-8");
}

function exportAdminJson() {
  if (!isAdmin() || !wasmOk()) return showStatus("Bu işlem için yönetici yetkisi gereklidir.", true);
  const raw = Module.ccall("wasm_export_json", "string", [], []) || "";
  if (!raw || !raw.startsWith("{")) return showStatus("JSON yedek verisi oluşturulamadı.", true);
  downloadUtf8Blob(raw, "application/json;charset=utf-8;", `medeniyet-yedek-${todayISO()}.json`);
  showStatus("JSON yedek dosyası UTF-8 olarak indirildi.");
}

function importAdminJsonFile(input) {
  if (!isAdmin() || !wasmOk()) {
    if (input) input.value = "";
    return showStatus("Bu işlem için yönetici yetkisi gereklidir.", true);
  }
  const file = input?.files?.[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const raw = String(reader.result || "").replace(/^\uFEFF/, "");
      const data = JSON.parse(raw);
      if (!data || typeof data !== "object" || Array.isArray(data)) {
        return showStatus("Geçersiz JSON yedek biçimi.", true);
      }
      const hasSection = ["clinics", "patients", "appointments", "onlineApps", "exams", "prescriptions", "labTests"].some(k => Array.isArray(data[k]));
      if (!hasSection) return showStatus("JSON dosyasında yüklenebilir klinik veri bölümü bulunamadı.", true);

      let cAdded = 0, pLoaded = 0, aAdded = 0, aSkipped = 0, oAdded = 0, oSkipped = 0, eLoaded = 0, rLoaded = 0, tLoaded = 0;

      if (Array.isArray(data.clinics)) {
        data.clinics.forEach(c => {
          if (!c || !c.name) return;
          const act = c.active === undefined ? 1 : (c.active ? 1 : 0);
          if (cc("wasm_load_clinic", "number", ["number", "string", "string", "number"], [Number(c.id), String(c.name), String(c.desc || ""), act]) === 1) cAdded++;
        });
      }
      if (Array.isArray(data.patients)) {
        const tm = msLoadJ(K.tcMap, {});
        data.patients.forEach(p => {
          if (!p || !p.name) return;
          const pid = cc("wasm_load_patient_full", "number", ["number", "string", "number", "string", "string", "string", "string", "string"], [Number(p.id) || 0, String(p.name), Number(p.age) || 30, String(p.tc || ""), String(p.phone || ""), String(p.email || ""), String(p.bloodType || ""), String(p.address || "")]);
          if (pid > 0) {
            pLoaded++;
            if (p.tc) { cc("wasm_tc_register", "number", ["string", "number"], [String(p.tc), pid]); tm[String(p.tc)] = pid; }
          }
        });
        msSaveJ(K.tcMap, tm);
      }
      if (Array.isArray(data.appointments)) {
        data.appointments.forEach(a => {
          if (!a) { aSkipped++; return; }
          const cid = (a.clinicId !== null && a.clinicId !== undefined && Number(a.clinicId) >= 0) ? Number(a.clinicId) : -1;
          const r = cc("wasm_load_appointment_full", "number", ["number", "number", "number", "number", "string", "string", "string", "number", "string", "string"], [Number(a.appId) || 0, Number(a.patientId) || 0, Number(a.doctorId) || 0, cid, String(a.clinic || ""), String(a.doctor || ""), String(a.date || ""), Number(a.timeSlot) || 0, String(a.status || "Onaylandı"), String(a.channel || "poliklinik")]);
          if (r === 1) aAdded++; else aSkipped++;
        });
      }
      if (Array.isArray(data.onlineApps)) {
        data.onlineApps.forEach(a => {
          if (!a) { oSkipped++; return; }
          const cid = (a.clinicId !== null && a.clinicId !== undefined && Number(a.clinicId) >= 0) ? Number(a.clinicId) : -1;
          const r = cc("wasm_load_online_appointment_full", "number", ["number", "number", "number", "number", "string", "string", "string", "string", "string", "string", "string", "string"], [Number(a.appId) || 0, Number(a.patientId) || 0, Number(a.doctorId) || 0, cid, String(a.clinic || ""), String(a.doctor || ""), String(a.dateISO || ""), String(a.day || ""), String(a.time || ""), String(a.patientName || ""), String(a.tc || ""), String(a.status || "Onaylandı")]);
          if (r === 1) oAdded++; else oSkipped++;
        });
      }
      if (Array.isArray(data.exams)) {
        data.exams.forEach(e => {
          if (!e) return;
          if (cc("wasm_load_examination", "number", ["number", "number", "number", "number", "number", "string", "string", "string", "string"], [Number(e.examId) || 0, Number(e.patientId) || 0, Number(e.doctorId) || 0, Number(e.clinicId) || 0, Number(e.appointmentId) || 0, String(e.date || ""), String(e.complaint || ""), String(e.diagnosis || ""), String(e.notes || "")]) > 0) eLoaded++;
        });
      }
      if (Array.isArray(data.prescriptions)) {
        data.prescriptions.forEach(r => {
          if (!r) return;
          if (cc("wasm_load_prescription", "number", ["number", "number", "number", "number", "string", "string", "string", "string"], [Number(r.prescId) || 0, Number(r.examId) || 0, Number(r.patientId) || 0, Number(r.doctorId) || 0, String(r.date || ""), String(r.medications || ""), String(r.dosage || ""), String(r.notes || "")]) > 0) rLoaded++;
        });
      }
      if (Array.isArray(data.labTests)) {
        data.labTests.forEach(t => {
          if (!t) return;
          if (cc("wasm_load_lab_test", "number", ["number", "number", "number", "number", "string", "string", "string", "string", "string", "string", "string"], [Number(t.testId) || 0, Number(t.patientId) || 0, Number(t.doctorId) || 0, Number(t.clinicId) || 0, String(t.date || ""), String(t.category || ""), String(t.title || ""), String(t.resultValue || ""), String(t.referenceRange || ""), String(t.summary || ""), String(t.status || "Hazır")]) > 0) tLoaded++;
        });
      }

      refreshAfterDataImport();
      showStatus(`JSON yedek yüklendi: ${cAdded} birim, ${pLoaded} hasta, ${aAdded} randevu (${aSkipped} atlandı), ${oAdded} online (${oSkipped} atlandı), ${eLoaded} muayene, ${rLoaded} reçete, ${tLoaded} tahlil.`);
    } catch {
      showStatus("JSON dosyası ayrıştırılamadı. Lütfen geçerli bir UTF-8 JSON yedek dosyası seçin.", true);
    } finally {
      if (input) input.value = "";
    }
  };
  reader.onerror = () => {
    if (input) input.value = "";
    showStatus("JSON dosyası okunamadı.", true);
  };
  reader.readAsText(file, "UTF-8");
}

/* ===================== Çalışma Saatleri Editörleri ===================== */

function loadScheduleInputsForDoctor(docName, morningId, afternoonId, prefix) {
  let working = null;
  DAYS_ORDER.forEach(d => {
    const s = getDoctorScheduleFromC(docName, "", d);
    const cb = msById(prefix + d); if (cb) cb.checked = Number(s.off) === 1;
    if (!working && Number(s.off) === 0) working = s;
  });
  const base = working || getDoctorScheduleFromC(docName, "", "Pazartesi");
  if (msById(morningId)) msById(morningId).value = (base.morning || []).map(x => x.hhmm).join(", ");
  if (msById(afternoonId)) msById(afternoonId).value = (base.afternoon || []).map(x => x.hhmm).join(", ");
}
function loadDoctorScheduleEditor() { if (isDoctor()) loadScheduleInputsForDoctor(session.doctorName, "docMorningSlotsInput", "docAfternoonSlotsInput", "docOff-"); }
function saveScheduleToCAndStorage(docId, morningId, afternoonId, prefix) {
  const mNums = parseSlotCsvToNums(msById(morningId)?.value), aNums = parseSlotCsvToNums(msById(afternoonId)?.value), mask = buildOffMaskFromCheckboxes(prefix);
  if (wasmOk()) cc("wasm_set_doctor_schedule_csv", "number", ["number", "string", "string", "string"], [Number(docId), mNums.join(","), aNums.join(","), mask]);
  const map = msLoadJ(K.schedules, {}); map[String(docId)] = { morning: mNums, afternoon: aNums, offMask: mask }; msSaveJ(K.schedules, map);
  renderOnlineWeeklyGrid(); renderSlots(); renderDoctorSchedulePreview();
  showStatus("Çalışma saatleri güncellendi.");
}
function saveOwnDoctorSchedule() { if (!isDoctor()) return; saveScheduleToCAndStorage(session.docId, "docMorningSlotsInput", "docAfternoonSlotsInput", "docOff-"); }
function populateAdminScheduleDoctorSelect() {
  const sel = msById("adminSchedDocSelect"); if (!sel) return;
  const docs = wasmAllDoctors(), prev = sel.value;
  sel.innerHTML = docs.map(d => `<option value="${d.docId}">${escapeAttr(d.name)} (${escapeAttr(d.clinic)})</option>`).join("");
  if (prev && docs.some(d => String(d.docId) === prev)) sel.value = prev;
  loadAdminScheduleEditor();
}
function loadAdminScheduleEditor() {
  const docId = Number(msById("adminSchedDocSelect")?.value || 0), doc = wasmAllDoctors().find(d => Number(d.docId) === docId);
  if (doc) loadScheduleInputsForDoctor(doc.name, "adminMorningSlotsInput", "adminAfternoonSlotsInput", "adminOff-");
}
function saveAdminDoctorSchedule() {
  if (!isAdmin()) return;
  const docId = Number(msById("adminSchedDocSelect")?.value || 0), doc = wasmAllDoctors().find(d => Number(d.docId) === docId);
  if (doc) saveScheduleToCAndStorage(doc.docId, "adminMorningSlotsInput", "adminAfternoonSlotsInput", "adminOff-");
}

/* ===================== E-Randevu & E-Hekim Sıfırlama + Sihirbaz ===================== */

function resetWizardForm() {
  clearWizardDraft();
  currentStep = 1;
  maxUnlockedStep = 1;
  selectedDoctor = "";
  selectedSlot = null;
  selectedDateISO = allowedDates[0]?.iso || "";
  if (msById("clinicSelect")) msById("clinicSelect").value = "";
  ["pFirst", "pLast", "pTc", "pPhone"].forEach(id => { const el = msById(id); if (el) el.value = ""; });
  if (msById("kvkkCheck")) msById("kvkkCheck").checked = false;
  if (msById("confirmBox")) msById("confirmBox").innerHTML = "";
  loadDoctors("");
  renderDates();
  renderSlots();
  updateSummary();
}

function resetOnlineBookingForm() {
  selectedOnlineSlot = null;
  if (msById("onlineClinicSelect")) msById("onlineClinicSelect").value = "";
  if (msById("onlineDoctorSelect")) msById("onlineDoctorSelect").innerHTML = `<option value="">Önce birim seçiniz...</option>`;
  ["onlinePatientName", "onlinePatientTc", "onlineSelectedLabel"].forEach(id => { const el = msById(id); if (el) el.value = ""; });
  renderOnlineWeeklyGrid();
}

function saveWizardDraft() {
  try { sessionStorage.setItem(WIZARD_DRAFT_KEY, JSON.stringify({ clinicIdx: msById("clinicSelect")?.value ?? "", doctor: selectedDoctor || "", dateISO: selectedDateISO || "", slot: selectedSlot, maxUnlockedStep: Math.max(maxUnlockedStep, 5), pFirst: msById("pFirst")?.value || "", pLast: msById("pLast")?.value || "", pTc: msById("pTc")?.value || "", pPhone: msById("pPhone")?.value || "", kvkk: Boolean(msById("kvkkCheck")?.checked) })); } catch {}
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
  currentStep = 5;
  wizardPrefilled = true;
  switchView("wizard");
  goToStep(5);
  return true;
}
function requireWizardAuthForConfirm() {
  if (isUser() || isAdmin()) return true;
  if (isDoctor()) return false;
  saveWizardDraft(); pendingWizardResume = true; pendingView = "wizard"; openAuthModal("login");
  showStatus("Randevuyu tamamlamak için giriş yapın.");
  return false;
}

function goHomeClinic() { const v = msById("homeClinicSelect")?.value ?? ""; if (v === "") return showStatus("Lütfen bir tıbbi birim seçin.", true); openClinicDetail(parseInt(v, 10)); }
function goClinic(idx) {
  if (isDoctor()) return switchView("wizard");
  resetWizardForm();
  if (msById("clinicSelect")) msById("clinicSelect").value = String(idx);
  loadDoctors();
  maxUnlockedStep = 2;
  currentStep = 2;
  wizardPrefilled = true;
  switchView("wizard");
  goToStep(2);
}
function goClinicDoctor(idx, docName) {
  if (isDoctor()) return switchView("wizard");
  resetWizardForm();
  if (msById("clinicSelect")) msById("clinicSelect").value = String(idx);
  loadDoctors(docName);
  maxUnlockedStep = 3;
  currentStep = 3;
  wizardPrefilled = true;
  switchView("wizard");
  goToStep(3);
}
function buildDates() {
  if (wasmOk()) { const dts = wasmJson("wasm_get_dates", 0); if (Array.isArray(dts) && dts.length) { allowedDates = dts; selectedDateISO = dts[0].iso; renderDates(); return; } }
}
function renderDates() { const g = msById("dateCardsGrid"); if (!g) return; g.innerHTML = allowedDates.map(d => `<div class="date-card${d.iso === selectedDateISO ? " selected" : ""}" data-iso="${escapeAttr(d.iso)}"><div style="font-weight:800;font-size:.82rem;">${escapeAttr(d.day)}</div><div style="font-size:.76rem;color:var(--muted);">${escapeAttr(d.tr)}</div></div>`).join(""); g.querySelectorAll(".date-card[data-iso]").forEach(el => el.addEventListener("click", () => { selectedDateISO = el.getAttribute("data-iso"); selectedSlot = null; renderDates(); renderSlots(); updateSummary(); })); }
function loadDoctors(pref = "") {
  const raw = msById("clinicSelect")?.value ?? "", box = msById("doctorCards"); selectedDoctor = ""; selectedSlot = null;
  if (raw === "") { if (box) box.innerHTML = `<div style="color:var(--muted);">Önce tıbbi birim seçiniz.</div>`; updateSummary(); return; }
  const docs = wasmClinicDoctors(parseInt(raw, 10));
  if (pref && docs.some(d => d.name === pref)) selectedDoctor = pref;
  if (box) {
    box.innerHTML = docs.map(d => `<div class="doc-card${d.name === selectedDoctor ? " selected" : ""}" tabindex="0" data-doc="${escapeAttr(d.name)}"><strong>${escapeAttr(d.name)}</strong><div style="color:var(--muted);font-size:.82rem;">${escapeAttr(d.seniority)} Yıl Kıdem</div></div>`).join("") || `<div style="color:var(--muted);">Bu birimde hekim bulunmamaktadır.</div>`;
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
    if (!list.length) { el.innerHTML = `<div style="grid-column:1/-1;color:var(--muted);font-size:.85rem;">Bu seans için müsait saat bulunmuyor.</div>`; return; }
    el.innerHTML = list.map(item => {
      const booked = Number(item.booked) === 1, sel = !booked && Number(selectedSlot) === Number(item.slot);
      if (booked) return `<button type="button" class="slot-btn booked" data-wl-clinic="${escapeAttr(clinicName)}" data-wl-doc="${escapeAttr(selectedDoctor)}" data-wl-iso="${escapeAttr(activeDay.iso)}" data-wl-tr="${escapeAttr(activeDay.tr)}" data-wl-slot="${Number(item.slot)}" data-wl-hhmm="${escapeAttr(item.hhmm)}"><strong>${escapeAttr(item.hhmm)}</strong><span>Dolu · Yedek</span></button>`;
      return `<button type="button" class="slot-btn${sel ? " selected" : ""}" data-slot="${Number(item.slot)}"><strong>${escapeAttr(item.hhmm)}</strong><span>Müsait</span></button>`;
    }).join("");
    el.querySelectorAll(".slot-btn.booked").forEach(btn => btn.addEventListener("click", () => openWaitlistModal(btn.getAttribute("data-wl-clinic"), btn.getAttribute("data-wl-doc"), btn.getAttribute("data-wl-iso"), btn.getAttribute("data-wl-tr"), Number(btn.getAttribute("data-wl-slot")), btn.getAttribute("data-wl-hhmm"))));
    el.querySelectorAll(".slot-btn:not(.booked)").forEach(btn => btn.addEventListener("click", () => { selectedSlot = Number(btn.getAttribute("data-slot")); renderSlots(); updateSummary(); }));
  };
  put("morningSlotGrid", sched.morning); put("afternoonSlotGrid", sched.afternoon);
}
function goToStep(s) {
  if (s === 2 && (msById("clinicSelect")?.value ?? "") === "") return showStatus("Önce tıbbi birim seçin.", true);
  if (s === 3 && !selectedDoctor) return showStatus("Önce doktor seçin.", true);
  if (s > maxUnlockedStep) return showStatus("Önce mevcut adımı tamamlayın.", true);
  if (s === 5 && !requireWizardAuthForConfirm()) return;
  currentStep = s;
  for (let i = 1; i <= 5; i++) { msById("pane-" + i)?.classList.toggle("hidden", i !== s); msById("st-" + i)?.classList.toggle("active", i === s); }
  const t = ["", "Tıbbi Birimler", "Doktor Seçimi", "Tarih & Saat", "Kişisel Bilgiler", "Onay"];
  if (msById("stepHeading")) msById("stepHeading").textContent = t[s];
  if (msById("nextBtn")) msById("nextBtn").textContent = s === 5 ? "Onayla ✓" : "İleri →";
  if (s === 1) setTimeout(() => msById("clinicSelect")?.focus(), 0);
  if (s === 3) renderSlots();
  if (s === 4) {
    if (isUser()) {
      const p = wasmCallJson("wasm_get_account_profile", [], []);
      if (p && p.name && !msById("pFirst")?.value) { const parts = p.name.split(" "); if (msById("pFirst")) msById("pFirst").value = parts[0] || ""; if (msById("pLast")) msById("pLast").value = parts.slice(1).join(" "); }
      if (p && p.tc && !msById("pTc")?.value && msById("pTc")) msById("pTc").value = p.tc;
      if (p && p.phone && !msById("pPhone")?.value && msById("pPhone")) msById("pPhone").value = p.phone;
    }
    setTimeout(() => msById("pFirst")?.focus(), 0);
  }
  if (s === 5 && msById("confirmBox")) {
    const cName = clinicsList()[parseInt(msById("clinicSelect")?.value || "0", 10)] || "", trDate = allowedDates.find(x => x.iso === selectedDateISO)?.tr || trFromISO(selectedDateISO);
    msById("confirmBox").innerHTML = `<strong>Birim:</strong> ${escapeAttr(cName)}<br><strong>Doktor:</strong> ${escapeAttr(selectedDoctor)}<br><strong>Tarih:</strong> ${escapeAttr(trDate)}<br><strong>Saat:</strong> ${selectedSlot !== null ? slotNumToHHMM(selectedSlot) : "-"}`;
  }
  updateSummary();
}
function prevStep() { if (currentStep > 1) goToStep(currentStep - 1); }
function nextStep() {
  if (currentStep === 1 && (msById("clinicSelect")?.value ?? "") === "") return showStatus("Lütfen bir tıbbi birim seçin.", true);
  if (currentStep === 2 && !selectedDoctor) return showStatus("Lütfen bir doktor seçin.", true);
  if (currentStep === 3 && (!selectedDateISO || selectedSlot === null)) return showStatus("Lütfen tarih ve saat seçin.", true);
  if (currentStep === 4 && (!msById("pFirst")?.value.trim() || (msById("pTc")?.value.length || 0) !== 11 || !msById("kvkkCheck")?.checked)) return showStatus("Ad, 11 haneli TC ve KVKK onayı zorunludur.", true);
  if (currentStep === 5) return confirmApp();
  const next = currentStep + 1; if (next === 5 && !requireWizardAuthForConfirm()) return;
  maxUnlockedStep = Math.max(maxUnlockedStep, next); goToStep(next);
}
function updateSummary() { const raw = msById("clinicSelect")?.value ?? "", c = raw !== "" ? (clinicsList()[parseInt(raw, 10)] || "Seçilmedi") : "Seçilmedi", d = allowedDates.find(x => x.iso === selectedDateISO), sl = selectedSlot !== null ? slotNumToHHMM(selectedSlot) : ""; if (msById("s-clinic")) msById("s-clinic").textContent = c; if (msById("s-doctor")) msById("s-doctor").textContent = selectedDoctor || "Seçilmedi"; if (msById("s-datetime")) msById("s-datetime").textContent = d ? d.tr + (sl ? " • " + sl : "") : "Seçilmedi"; const p = ((msById("pFirst")?.value || "") + " " + (msById("pLast")?.value || "")).trim(); if (msById("s-patient")) msById("s-patient").textContent = p || "Girilmedi"; msById("stepTrailBox")?.classList.toggle("hidden", currentStep < 3); if (msById("trailClinicVal")) msById("trailClinicVal").textContent = c; if (msById("trailDoctorVal")) msById("trailDoctorVal").textContent = selectedDoctor || "-"; }

function confirmApp() {
  if (!requireWizardAuthForConfirm() || !wasmOk()) return;
  const tc = msById("pTc")?.value.trim() || "", phone = msById("pPhone")?.value.trim() || "";
  const name = ((msById("pFirst")?.value || "") + " " + (msById("pLast")?.value || "")).trim();
  const clinic = clinicsList()[parseInt(msById("clinicSelect")?.value || "0", 10)] || "";
  const trDate = allowedDates.find(x => x.iso === selectedDateISO)?.tr || trFromISO(selectedDateISO);
  const aid = (parseInt(localStorage.getItem(K.appSeq) || "5100", 10) || 5100) + 1;
  const pid = isUser() ? Number(session.patientId) : tcId(tc);

  if (isUser()) {
    const curProf = wasmCallJson("wasm_get_account_profile", [], []);
    cc("wasm_update_account_profile", "number", ["string", "string", "string", "number", "string", "string", "string"], [name, curProf?.email || session.email || "", phone, Number(curProf?.age) || 30, tc, curProf?.bloodType || "", curProf?.address || ""]);
  } else {
    cc("wasm_load_patient_full", "number", ["number", "string", "number", "string", "string", "string", "string", "string"], [pid, name, 30, tc, phone, "", "", ""]);
  }

  const res = cc("wasm_add_appointment", "number", ["number", "number", "string", "string", "string", "number"], [aid, pid, clinic, selectedDoctor, trDate, selectedSlot]);
  if (res !== 1) return showStatus(res === -3 ? "Seçilen saat doludur. Lütfen başka bir saat seçin." : "Randevu oluşturulamadı.", true);
  try { localStorage.setItem(K.appSeq, String(aid)); } catch {}
  persistClinicalSnapshotFromC();
  resetWizardForm();
  renderOnlineWeeklyGrid();
  openPatientInfo("appointments");
  showStatus("Randevunuz başarıyla oluşturuldu.");
}

function loadOnlineDoctors(pref = "") {
  const idxVal = msById("onlineClinicSelect")?.value ?? "", sel = msById("onlineDoctorSelect");
  selectedOnlineSlot = null; if (msById("onlineSelectedLabel")) msById("onlineSelectedLabel").value = "";
  if (idxVal === "") { if (sel) sel.innerHTML = `<option value="">Önce birim seçiniz...</option>`; renderOnlineWeeklyGrid(); return; }
  const docs = wasmClinicDoctors(parseInt(idxVal, 10));
  if (sel) { sel.innerHTML = `<option value="">Doktor seçiniz...</option>` + docs.map(d => `<option value="${escapeAttr(d.name)}">${escapeAttr(d.name)} (${escapeAttr(d.seniority)} Yıl)</option>`).join(""); if (pref && docs.some(d => d.name === pref)) sel.value = pref; }
  renderOnlineWeeklyGrid();
}
function goOnlineClinic(idx) {
  if (isDoctor()) return switchView("eHekim");
  if (!session) { pendingView = "eHekim"; openAuthModal("login"); return; }
  resetOnlineBookingForm();
  onlinePrefilled = true;
  switchView("eHekim");
  if (msById("onlineClinicSelect")) { msById("onlineClinicSelect").value = String(idx); loadOnlineDoctors(); }
}
function goOnlineDoctor(idx, docName) {
  if (isDoctor()) return switchView("eHekim");
  if (!session) { pendingView = "eHekim"; openAuthModal("login"); return; }
  resetOnlineBookingForm();
  onlinePrefilled = true;
  switchView("eHekim");
  if (msById("onlineClinicSelect")) msById("onlineClinicSelect").value = String(idx);
  loadOnlineDoctors(docName);
}
function renderOnlineWeeklyGrid() {
  const grid = msById("onlineWeeklyGrid"); if (!grid) return;
  const docName = msById("onlineDoctorSelect")?.value || "", cIdx = msById("onlineClinicSelect")?.value ?? "", clinicName = cIdx !== "" ? (clinicsList()[parseInt(cIdx, 10)] || "") : "";
  if (!docName) { grid.innerHTML = `<div class="panel" style="grid-column:1/-1;color:var(--muted);">Hekimin müsait saatlerini görmek için birim ve doktor seçiniz.</div>`; return; }
  grid.innerHTML = allowedDates.slice(0, 7).map(d => {
    const sched = getDoctorScheduleFromC(docName, d.iso, d.day);
    if (sched.off) return `<div class="day-col leave"><div class="day-title">${d.day}<br><small>${d.tr}</small></div><div class="day-leave-tag">Kapalı / İzinli</div></div>`;
    const slots = [...sched.morning, ...sched.afternoon];
    return `<div class="day-col"><div class="day-title">${d.day}<br><small>${d.tr}</small></div>` + (slots.length ? slots.map(item => {
      const booked = Number(item.booked) === 1, sel = !booked && selectedOnlineSlot?.dateISO === d.iso && selectedOnlineSlot?.time === item.hhmm;
      if (booked) return `<button type="button" class="slot-pill booked" data-wl-clinic="${escapeAttr(clinicName)}" data-wl-doc="${escapeAttr(docName)}" data-wl-iso="${escapeAttr(d.iso)}" data-wl-tr="${escapeAttr(d.tr)}" data-wl-slot="${Number(item.slot)}" data-wl-hhmm="${escapeAttr(item.hhmm)}">${escapeAttr(item.hhmm)} · Dolu</button>`;
      return `<button type="button" class="slot-pill${sel ? " selected" : ""}" data-os-iso="${escapeAttr(d.iso)}" data-os-day="${escapeAttr(d.day)}" data-os-tr="${escapeAttr(d.tr)}" data-os-hhmm="${escapeAttr(item.hhmm)}">${escapeAttr(item.hhmm)}</button>`;
    }).join("") : `<div class="day-leave-tag">Müsait Saat Yok</div>`) + `</div>`;
  }).join("");
  grid.querySelectorAll(".slot-pill.booked").forEach(btn => btn.addEventListener("click", () => openWaitlistModal(btn.getAttribute("data-wl-clinic"), btn.getAttribute("data-wl-doc"), btn.getAttribute("data-wl-iso"), btn.getAttribute("data-wl-tr"), Number(btn.getAttribute("data-wl-slot")), btn.getAttribute("data-wl-hhmm"))));
  grid.querySelectorAll(".slot-pill:not(.booked)").forEach(btn => btn.addEventListener("click", () => selectOnlineSlot(btn.getAttribute("data-os-iso"), btn.getAttribute("data-os-day"), btn.getAttribute("data-os-tr"), btn.getAttribute("data-os-hhmm"))));
}
function selectOnlineSlot(dateISO, day, tr, time) {
  selectedOnlineSlot = { dateISO, day, tr, time };
  if (msById("onlineSelectedLabel")) msById("onlineSelectedLabel").value = `${tr} (${day}) · ${time}`;
  renderOnlineWeeklyGrid();
  if (!msById("onlinePatientName")?.value) msById("onlinePatientName")?.focus();
}
function confirmOnlineAppointment() {
  if (!session) { pendingView = "eHekim"; openAuthModal("login"); return; }
  if (isDoctor()) return;
  const cIdx = msById("onlineClinicSelect")?.value ?? "", doc = msById("onlineDoctorSelect")?.value || "", name = msById("onlinePatientName")?.value.trim() || "", tc = msById("onlinePatientTc")?.value.trim() || "";
  if (cIdx === "" || !doc || !selectedOnlineSlot || !name || tc.length !== 11) return showStatus("Lütfen tüm zorunlu alanları doldurun.", true);
  const aid = (parseInt(localStorage.getItem(K.appSeq) || "5100", 10) || 5100) + 1;
  const clinic = clinicsList()[parseInt(cIdx, 10)] || "", day = `${selectedOnlineSlot.tr} (${selectedOnlineSlot.day})`;
  const res = cc("wasm_add_online_appointment", "number", ["number", "string", "string", "string", "string", "string", "string", "string"], [aid, clinic, doc, selectedOnlineSlot.dateISO, day, selectedOnlineSlot.time, name, tc]);
  if (res !== 1) return showStatus(res === -3 ? "Seçilen saat doludur. Lütfen başka bir saat seçin." : "Randevu oluşturulamadı.", true);
  try { localStorage.setItem(K.appSeq, String(aid)); } catch {}
  persistClinicalSnapshotFromC();
  resetOnlineBookingForm();
  refreshAllAppointmentViews();
  showStatus("Randevunuz başarıyla oluşturuldu.");
}
function renderOnlineAppointments() {
  const b = msById("onlineAppointmentsBody"); if (!b || !session || !wasmOk()) return;
  const list = wasmJson("wasm_get_online_appointments");
  b.innerHTML = list.length ? list.map(a => `<tr><td>${a.appId}</td><td>${escapeAttr(a.doctor)}</td><td>${escapeAttr(a.clinic)}</td><td>${escapeAttr(a.day)}</td><td>${escapeAttr(a.time)}</td><td>${escapeAttr(a.patientName)}</td><td><button type="button" class="btn-danger" onclick="cancelUnifiedApp(${Number(a.appId)}, 'e-hekim')">İptal</button></td></tr>`).join("") : `<tr><td colspan="7" style="color:var(--muted);">Online randevu bulunmamaktadır.</td></tr>`;
}

/* ===================== Bekleme Listesi, Hastalar, E-Sonuç, Rota, Arama ===================== */

function openWaitlistModal(clinic, doctor, dateISO, trDate, timeSlot, hhmm) {
  waitlistDraft = { clinic, doctor, dateISO, trDate, timeSlot, hhmm };
  if (msById("wlInfoBox")) msById("wlInfoBox").innerHTML = `<strong>Seçili Dolu Saat:</strong> ${escapeAttr(clinic)} · ${escapeAttr(doctor)} (${escapeAttr(trDate)} ${escapeAttr(hhmm)})`;
  if (msById("wlName")) msById("wlName").value = session?.name || "";
  if (msById("wlTc")) msById("wlTc").value = msById("pTc")?.value.trim() || "";
  msById("waitlistModal")?.classList.remove("hidden");
  setTimeout(() => msById("wlName")?.focus(), 0);
}
function closeWaitlistModal() { waitlistDraft = null; msById("waitlistModal")?.classList.add("hidden"); }
function submitWaitlistEntry() {
  if (!waitlistDraft || !wasmOk()) return;
  const name = msById("wlName")?.value.trim() || "", tc = msById("wlTc")?.value.trim() || "";
  if (!name || tc.length !== 11) return showStatus("Ad soyad ve 11 haneli TC zorunludur.", true);
  const pid = tcId(tc), label = `${waitlistDraft.clinic} · ${waitlistDraft.doctor} (${waitlistDraft.trDate} ${waitlistDraft.hhmm})`;
  cc("wasm_add_patient", "number", ["number", "string", "number"], [pid, name, 30]);
  cc("wasm_enqueue_waiting", "number", ["number", "string", "string", "number"], [pid, name, label, 1]);
  persistClinicalSnapshotFromC(); closeWaitlistModal(); refreshQueue();
  showStatus("Yedek bekleme sırasına eklendiniz.");
}

function refreshPatients(prefix = "") {
  const b = msById("patientsBody");
  if (!session || !isAdmin() || !wasmOk()) { syncStaffPatientsDom(false); return; }
  if (!b) return;
  const rawList = (prefix && prefix.trim()) ? wasmCallJson("wasm_trie_search_patients", ["string"], [prefix.trim()]) : wasmJson("wasm_get_patients");
  const arr = Array.isArray(rawList) ? rawList : [];
  b.innerHTML = arr.length ? arr.map(p => `<tr><td>${p.id}</td><td>${escapeAttr(p.tc || idTc(p.id))}</td><td><strong>${escapeAttr(p.name)}</strong></td><td>${Number(p.age) || 30}</td><td>${escapeAttr(p.phone || "-")} · ${escapeAttr(p.bloodType || "-")}</td><td><button type="button" class="btn-danger" onclick="delPatient(${Number(p.id)})">Sil</button></td></tr>`).join("") : `<tr><td colspan="6" style="color:var(--muted);">Hasta bulunamadı.</td></tr>`;
}

function delPatient(pid) {
  if (!wasmOk() || !isAdmin()) return;
  if (cc("wasm_delete_patient", "number", ["number"], [Number(pid)]) === 1) {
    persistClinicalSnapshotFromC(); refreshPatients(msById("patientTrieInput")?.value || ""); refreshAdminPatients(); refreshAdminOverview();
    showStatus("Hasta silindi.");
  } else showStatus("İşlem gerçekleştirilemedi.", true);
}

const loadQueueArchive = () => { const a = msLoadJ(K.queueArchive, []); return Array.isArray(a) ? a : []; };
const saveQueueArchive = a => msSaveJ(K.queueArchive, Array.isArray(a) ? a : []);
const loadQueueHistory = () => {
  const h = msLoadJ(K.queueHistory, null);
  return { undo: Array.isArray(h?.undo) ? h.undo : [], redo: Array.isArray(h?.redo) ? h.redo : [] };
};
const saveQueueHistory = h => msSaveJ(K.queueHistory, h);

function refreshQueueUndoButtons() {
  const h = loadQueueHistory();
  const uCnt = h.undo.length, rCnt = h.redo.length;
  document.querySelectorAll('[data-q-hist="undo"]').forEach(btn => {
    btn.disabled = uCnt <= 0;
    btn.textContent = uCnt > 0 ? `↶ Geri Al (${uCnt})` : "↶ Geri Al";
  });
  document.querySelectorAll('[data-q-hist="redo"]').forEach(btn => {
    btn.disabled = rCnt <= 0;
    btn.textContent = rCnt > 0 ? `↷ Yinele (${rCnt})` : "↷ Yinele";
  });
}

function renderQueueArchive() {
  const list = loadQueueArchive();
  const fifoItems = list.filter(x => x.mode === "fifo");
  const pqItems = list.filter(x => x.mode === "pq");
  const fb = msById("queueArchiveBody");
  if (fb) {
    fb.innerHTML = fifoItems.length
      ? fifoItems.map(x => `<tr><td>${escapeAttr(x.archivedAt || "-")}</td><td>${escapeAttr(x.tc || idTc(x.patientId))}</td><td>${escapeAttr(x.name)}</td><td>${escapeAttr(x.clinic)}</td></tr>`).join("")
      : `<tr><td colspan="4" style="color:var(--muted);">Arşivlenen kayıt bulunmamaktadır.</td></tr>`;
  }
  const pb = msById("pqArchiveBody");
  if (pb) {
    pb.innerHTML = pqItems.length
      ? pqItems.map(x => `<tr><td>${escapeAttr(x.archivedAt || "-")}</td><td>${priorityBadge(x.priority)}</td><td>${escapeAttr(x.tc || idTc(x.patientId))}</td><td>${escapeAttr(x.name)}</td><td>${escapeAttr(x.clinic)}</td></tr>`).join("")
      : `<tr><td colspan="5" style="color:var(--muted);">Öncelikli sıradan düşürülen kayıt bulunmamaktadır.</td></tr>`;
  }
}

function restoreFifoToFront(entry) {
  if (!wasmOk() || !entry) return;
  const rest = [];
  let guard = 0;
  while (guard++ < 300) {
    const cur = wasmCallJson("wasm_dequeue_waiting", [], []);
    if (!cur || cur.patientId === undefined) break;
    rest.push(cur);
  }
  cc("wasm_enqueue_waiting", "number", ["number", "string", "string", "number"], [Number(entry.patientId) || 0, String(entry.name || ""), String(entry.clinic || ""), Number(entry.priority) || 1]);
  rest.forEach(x => cc("wasm_enqueue_waiting", "number", ["number", "string", "string", "number"], [Number(x.patientId) || 0, String(x.name || ""), String(x.clinic || ""), Number(x.priority) || 1]));
  wasmSyncQueue();
}

function restorePqToFront(entry) {
  if (!wasmOk() || !entry) return;
  const rest = [];
  let guard = 0;
  while (guard++ < 300) {
    const cur = wasmCallJson("wasm_pq_dequeue", [], []);
    if (!cur || cur.patientId === undefined) break;
    rest.push(cur);
  }
  cc("wasm_pq_enqueue", "number", ["number", "string", "string", "number"], [Number(entry.patientId) || 0, String(entry.name || ""), String(entry.clinic || ""), Number(entry.priority) || 3]);
  rest.forEach(x => cc("wasm_pq_enqueue", "number", ["number", "string", "string", "number"], [Number(x.patientId) || 0, String(x.name || ""), String(x.clinic || ""), Number(x.priority) || 3]));
  wasmSyncPq();
}

function syncQueueViews() {
  refreshQueue();
  refreshPriorityQueue();
  renderQueueArchive();
  refreshQueueUndoButtons();
  if (isAdmin()) refreshAdminOverview();
}

function setQueueMode(mode) { queueMode = mode === "pq" ? "pq" : "fifo"; const isFifo = queueMode === "fifo"; msById("queuePaneFifo")?.classList.toggle("hidden", !isFifo); msById("queuePanePq")?.classList.toggle("hidden", isFifo); if (msById("qTabFifo")) msById("qTabFifo").className = isFifo ? "btn btn-cyan" : "btn btn-light"; if (msById("qTabPq")) msById("qTabPq").className = !isFifo ? "btn btn-cyan" : "btn btn-light"; if (isFifo) refreshQueue(); else refreshPriorityQueue(); renderQueueArchive(); refreshQueueUndoButtons(); }
function enqueueWaiting() { const tc = msById("qTc")?.value.trim() || "", n = msById("qName")?.value.trim() || "", c = msById("qClinic")?.value.trim() || "Yedek"; if (tc.length !== 11 || !n) return showStatus("11 haneli TC ve ad soyad zorunludur.", true); cc("wasm_enqueue_waiting", "number", ["number", "string", "string", "number"], [tcId(tc), n, c, 1]); wasmSyncQueue(); if (msById("qTc")) msById("qTc").value = ""; if (msById("qName")) msById("qName").value = ""; syncQueueViews(); showStatus("Bekleme listesine eklendi."); }
function refreshQueue() { const b = msById("queueBody"); if (!b || !wasmOk()) return; const list = wasmJson("wasm_get_waiting_queue"); wasmSyncQueue(); b.innerHTML = list.length ? list.map((x, i) => `<tr><td>${i + 1}</td><td>${escapeAttr(idTc(x.patientId))}</td><td>${escapeAttr(x.name)}</td><td>${escapeAttr(x.clinic)}</td></tr>`).join("") : `<tr><td colspan="4" style="color:var(--muted);">Bekleme listesi boş.</td></tr>`; }
const priorityBadge = p => { const n = Number(p) || 3; if (n <= 2) return `<span class="badge-red">${n} · Kritik</span>`; if (n === 3) return `<span class="badge-amber">3 · Acil</span>`; if (n === 4) return `<span class="badge-green">4 · Standart</span>`; return `<span class="badge-pill">5 · Kontrol</span>`; };
function enqueuePriority() { const tc = msById("pqTc")?.value.trim() || "", n = msById("pqName")?.value.trim() || "", c = msById("pqClinic")?.value.trim() || "Triyaj", pr = parseInt(msById("pqPriority")?.value || "3", 10) || 3; if (tc.length !== 11 || !n) return showStatus("11 haneli TC ve ad soyad zorunludur.", true); cc("wasm_pq_enqueue", "number", ["number", "string", "string", "number"], [tcId(tc), n, c, pr]); const hist = loadQueueHistory(); if (hist.redo.some(a => a.type === "DEQ_PQ")) { hist.redo = hist.redo.filter(a => a.type !== "DEQ_PQ"); saveQueueHistory(hist); } wasmSyncPq(); if (msById("pqTc")) msById("pqTc").value = ""; if (msById("pqName")) msById("pqName").value = ""; syncQueueViews(); showStatus("Öncelikli listeye eklendi."); }
function refreshPriorityQueue() { const b = msById("pqBody"); if (!b || !wasmOk()) return; const list = wasmJson("wasm_pq_get"); wasmSyncPq(); b.innerHTML = list.length ? list.map((x, i) => `<tr><td>${i + 1}</td><td>${priorityBadge(x.priority)}</td><td>${escapeAttr(idTc(x.patientId))}</td><td>${escapeAttr(x.name)}</td><td>${escapeAttr(x.clinic)}</td></tr>`).join("") : `<tr><td colspan="5" style="color:var(--muted);">Öncelikli bekleme listesi boş.</td></tr>`; }

function dequeueWaiting() {
  if (!isStaff() || !wasmOk()) return showStatus("Bu işlem için yetkiniz bulunmuyor.", true);
  const out = wasmCallJson("wasm_dequeue_waiting", [], []);
  if (!out || out.patientId === undefined) return showStatus("Bekleme listesi zaten boş.", true);
  const entry = {
    archId: `${Date.now()}-${Math.floor(Math.random() * 10000)}`,
    mode: "fifo",
    patientId: Number(out.patientId) || 0,
    tc: idTc(out.patientId),
    name: out.name || "",
    clinic: out.clinic || "",
    priority: Number(out.priority) || 1,
    archivedAt: new Date().toLocaleString("tr-TR")
  };
  const arch = loadQueueArchive(); arch.unshift(entry); saveQueueArchive(arch);
  const hist = loadQueueHistory(); hist.undo.push({ type: "DEQ_FIFO", entry }); hist.redo = []; saveQueueHistory(hist);
  wasmSyncQueue();
  syncQueueViews();
  showStatus(`${entry.name} yedek sıradan çıkarıldı ve arşive alındı.`);
}

function dequeuePriority() {
  if (!isStaff() || !wasmOk()) return showStatus("Bu işlem için yetkiniz bulunmuyor.", true);
  const out = wasmCallJson("wasm_pq_dequeue", [], []);
  if (!out || out.patientId === undefined) return showStatus("Öncelikli bekleme listesi zaten boş.", true);
  const entry = {
    archId: `${Date.now()}-${Math.floor(Math.random() * 10000)}`,
    mode: "pq",
    patientId: Number(out.patientId) || 0,
    tc: idTc(out.patientId),
    name: out.name || "",
    clinic: out.clinic || "",
    priority: Number(out.priority) || 3,
    archivedAt: new Date().toLocaleString("tr-TR")
  };
  const arch = loadQueueArchive(); arch.unshift(entry); saveQueueArchive(arch);
  const hist = loadQueueHistory(); hist.undo.push({ type: "DEQ_PQ", entry }); hist.redo = []; saveQueueHistory(hist);
  wasmSyncPq();
  syncQueueViews();
  showStatus(`${entry.name} öncelikli sıradan düşürüldü ve arşive alındı.`);
}

function undoQueueAction() {
  if (!isStaff() || !wasmOk()) return;
  const hist = loadQueueHistory();
  if (!hist.undo.length) return showStatus("Geri alınacak sıra işlemi bulunmuyor.", true);
  const act = hist.undo.pop();
  if (act.type === "DEQ_FIFO") restoreFifoToFront(act.entry);
  else if (act.type === "DEQ_PQ") restorePqToFront(act.entry);
  else return;
  const arch = loadQueueArchive().filter(x => x.archId !== act.entry.archId);
  saveQueueArchive(arch);
  hist.redo.push(act);
  saveQueueHistory(hist);
  syncQueueViews();
  showStatus(`${act.entry.name} sıraya geri eklendi.`);
}

function redoQueueAction() {
  if (!isStaff() || !wasmOk()) return;
  const hist = loadQueueHistory();
  if (!hist.redo.length) return showStatus("Yinelenecek sıra işlemi bulunmuyor.", true);
  const act = hist.redo.pop();
  let out = null;
  if (act.type === "DEQ_FIFO") {
    out = wasmCallJson("wasm_dequeue_waiting", [], []);
    if (!out || out.patientId === undefined) return saveQueueHistory(hist);
    wasmSyncQueue();
  } else if (act.type === "DEQ_PQ") {
    out = wasmCallJson("wasm_pq_dequeue", [], []);
    if (!out || out.patientId === undefined) return saveQueueHistory(hist);
    wasmSyncPq();
  } else return;
  const entry = {
    ...act.entry,
    patientId: Number(out.patientId) || act.entry.patientId,
    tc: idTc(out.patientId),
    name: out.name || act.entry.name,
    clinic: out.clinic || act.entry.clinic,
    priority: Number(out.priority) || act.entry.priority,
    archivedAt: new Date().toLocaleString("tr-TR")
  };
  const arch = loadQueueArchive(); arch.unshift(entry); saveQueueArchive(arch);
  hist.undo.push({ type: act.type, entry });
  saveQueueHistory(hist);
  syncQueueViews();
  showStatus(`${entry.name} yeniden sıradan çıkarıldı ve arşive alındı.`);
}

function renderESonucView() {
  const editor = msById("resultEditorCard"), sel = msById("resClinicSelect"), roleInfo = msById("eSonucRoleInfo"), authHint = msById("resultAuthHint"), sub = msById("eSonucSub");
  if (isAdmin()) { editor?.classList.remove("hidden"); if (sel) sel.disabled = false; if (roleInfo) { roleInfo.textContent = "Tüm Birimler"; roleInfo.className = "badge-green"; } if (authHint) authHint.textContent = "Yetkili Erişim"; }
  else if (isDoctor()) { editor?.classList.remove("hidden"); if (sel) { sel.value = String(session.clinicId >= 0 ? session.clinicId : 0); sel.disabled = true; } if (roleInfo) { roleInfo.textContent = clinicsList()[session.clinicId] || "Hekim"; roleInfo.className = "badge-green"; } if (authHint) authHint.textContent = "Birim Yetkisi"; }
  else { editor?.classList.add("hidden"); if (roleInfo) { roleInfo.textContent = "Salt Okunur"; roleInfo.className = "badge-pill"; } if (sub) sub.textContent = "Tahlil sonuçlarınız ve rapor belgeleriniz aşağıda listelenir."; }
  renderResultsAll();
}

function submitMedicalResult() {
  if (!isStaff() || !wasmOk()) return showStatus("Bu işlem için yetkiniz bulunmuyor.", true);
  const clinicIdx = isDoctor() ? (Number(session.clinicId) || 0) : parseInt(msById("resClinicSelect")?.value || "0", 10);
  const tc = msById("resPatientTc")?.value.trim() || "", pName = msById("resPatientName")?.value.trim() || "", title = msById("resTitle")?.value.trim() || "", cat = msById("resCategory")?.value || "Laboratuvar", dateISO = msById("resDate")?.value || todayISO(), summary = msById("resSummary")?.value.trim() || "";
  if (tc.length !== 11 || !pName || !title || !summary) return showStatus("Lütfen tüm zorunlu alanları doldurun.", true);
  const pid = tcId(tc);
  if (isAdmin()) cc("wasm_load_patient_full", "number", ["number", "string", "number", "string", "string", "string", "string", "string"], [pid, pName, 30, tc, "", "", "", ""]);
  const tid = cc("wasm_add_lab_test", "number", ["number", "number", "string", "string", "string", "string", "string", "string", "string"], [pid, clinicIdx, trFromISO(dateISO), cat, title, "Raporlandı", "-", summary, "Hazır"]);
  if (tid < 0) return showStatus("Sonuç eklenemedi. Hasta bilgilerini kontrol edin.", true);
  persistClinicalSnapshotFromC();

  const fileInput = msById("resFileInput"), file = fileInput?.files?.[0] || null;
  const saveDoc = (fn, ft, fd) => {
    const list = msLoadJ(K.results, []);
    list.unshift({ resId: tid, patientId: pid, clinicIndex: clinicIdx, clinic: clinicsList()[clinicIdx] || "", patientTc: tc, patientName: pName, title, category: cat, dateISO, summary, authorName: isDoctor() ? session.doctorName : "Hastane Yönetimi", fileName: fn || "", fileType: ft || "", fileData: fd || "" });
    msSaveJ(K.results, list);
    ["resPatientTc", "resPatientName", "resTitle", "resSummary"].forEach(id => { if (msById(id)) msById(id).value = ""; });
    if (fileInput) fileInput.value = "";
    renderResultsAll(); showStatus("Sonuç başarıyla yayınlandı.");
  };
  if (file) { const r = new FileReader(); r.onload = () => saveDoc(file.name, file.type || "application/octet-stream", String(r.result || "")); r.readAsDataURL(file); }
  else saveDoc("", "", "");
}

function renderResultsAll() {
  if (!session || !wasmOk()) return;
  const labs = wasmJson("wasm_get_lab_tests", 0);
  const fClinic = msById("resFilterClinic")?.value ?? "", q1 = norm(msById("resFilterSearch")?.value || ""), q2 = norm(msById("patientResultsSearch")?.value || "");
  const filterLab = (arr, q) => arr.filter(t => (fClinic === "" || String(t.clinicId) === fClinic) && (!q || norm(t.title).includes(q) || norm(t.clinic).includes(q) || norm(t.patientName).includes(q) || String(t.tc || "").includes(q)));

  const eLab = msById("eSonucLabBody");
  if (eLab) { const fl = filterLab(labs, q1); eLab.innerHTML = fl.length ? fl.map(t => `<tr><td><strong>${t.testId}</strong></td><td>${escapeAttr(t.date)}</td><td>${escapeAttr(t.clinic)}</td><td><strong>${escapeAttr(t.title)}</strong><div style="font-size:.75rem;color:var(--muted);">${escapeAttr(t.category)}</div></td><td><strong>${escapeAttr(t.resultValue)}</strong><div style="font-size:.75rem;color:var(--muted);">Ref: ${escapeAttr(t.referenceRange || "-")}</div></td><td>${escapeAttr(t.patientName)}</td><td>${escapeAttr(t.doctorName || "-")}</td><td><span class="badge-green">${escapeAttr(t.status)}</span></td></tr>`).join("") : `<tr><td colspan="8" style="color:var(--muted);">Tahlil sonucu bulunmamaktadır.</td></tr>`; }

  const pLab = msById("patientLabTestsBody");
  if (pLab) { const fl = filterLab(labs, q2); pLab.innerHTML = fl.length ? fl.map(t => `<tr><td><strong>${t.testId}</strong></td><td>${escapeAttr(t.date)}</td><td>${escapeAttr(t.clinic)}</td><td><strong>${escapeAttr(t.title)}</strong><div style="font-size:.75rem;color:var(--muted);">${escapeAttr(t.category)}</div></td><td><strong>${escapeAttr(t.resultValue)}</strong><div style="font-size:.75rem;color:var(--muted);">Ref: ${escapeAttr(t.referenceRange || "-")}</div></td><td>${escapeAttr(t.doctorName || "-")}</td><td>${escapeAttr(t.summary || "-")} <span class="badge-green">${escapeAttr(t.status)}</span></td></tr>`).join("") : `<tr><td colspan="7" style="color:var(--muted);">Tahlil sonucu bulunmamaktadır.</td></tr>`; }

  const allowedLabIds = new Set(labs.map(t => Number(t.testId)));
  const docs = msLoadJ(K.results, []).filter(r => isAdmin() || allowedLabIds.has(Number(r.resId)) || (isUser() && Number(r.patientId) === Number(session.patientId)));
  const rowHtml = r => `<tr><td><strong>${r.resId}</strong></td><td>${escapeAttr(trFromISO(r.dateISO))}</td><td>${escapeAttr(r.clinic)}</td><td><strong>${escapeAttr(r.title)}</strong><div style="font-size:.75rem;color:var(--muted);">${escapeAttr(r.category)}</div></td><td>${escapeAttr(r.patientName)}</td><td>${escapeAttr(r.authorName)}</td><td><button type="button" class="btn btn-cyan btn-sm" onclick="openDocPreview(${Number(r.resId)})">Belgeyi Gör</button></td></tr>`;
  const b1 = msById("eSonucBody"); if (b1) b1.innerHTML = docs.length ? docs.map(rowHtml).join("") : `<tr><td colspan="7" style="color:var(--muted);">Ek belge bulunmamaktadır.</td></tr>`;
  const b2 = msById("patientResultsBody"); if (b2) b2.innerHTML = docs.length ? docs.map(rowHtml).join("") : `<tr><td colspan="7" style="color:var(--muted);">Ek belge bulunmamaktadır.</td></tr>`;
}

function openDocPreview(resId) {
  const r = msLoadJ(K.results, []).find(x => Number(x.resId) === Number(resId)); if (!r) return;
  previewingResultId = r.resId;
  if (msById("docPreviewTitle")) msById("docPreviewTitle").textContent = r.title;
  let att = "";
  if (r.fileData && r.fileName) {
    if (r.fileType.startsWith("image/")) att = `<img class="doc-preview-img" src="${r.fileData}" alt=""/>`;
    else if (r.fileType === "application/pdf") att = `<iframe class="doc-preview-frame" src="${r.fileData}"></iframe>`;
  }
  if (msById("docPreviewBody")) msById("docPreviewBody").innerHTML = `<div class="doc-sheet" id="printableDocSheet"><div class="doc-sheet-head"><div><strong>MEDENİYET SAĞLIK HASTANESİ</strong><div>Resmi Tıbbi Sonuç Belgesi</div></div><div>Belge No: ${r.resId} · ${escapeAttr(trFromISO(r.dateISO))}</div></div><div class="doc-meta-grid"><div><strong>Hasta:</strong> ${escapeAttr(r.patientName)}</div><div><strong>TC:</strong> ${escapeAttr(r.patientTc)}</div><div><strong>Birim:</strong> ${escapeAttr(r.clinic)}</div><div><strong>Düzenleyen:</strong> ${escapeAttr(r.authorName)}</div></div><p style="white-space:pre-wrap;">${escapeAttr(r.summary)}</p>${att}</div>`;
  msById("docPreviewModal")?.classList.remove("hidden");
}
function closeDocPreview() { previewingResultId = null; msById("docPreviewModal")?.classList.add("hidden"); }
function downloadCurrentResultDoc() {
  const r = msLoadJ(K.results, []).find(x => Number(x.resId) === Number(previewingResultId)); if (!r) return;
  if (r.fileData && r.fileName) { const a = document.createElement("a"); a.href = r.fileData; a.download = r.fileName; a.click(); return; }
  const blob = new Blob([`MEDENİYET SAĞLIK\nBelge No: ${r.resId}\nHasta: ${r.patientName}\nBirim: ${r.clinic}\n\n${r.summary}`], { type: "text/plain;charset=utf-8;" });
  const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = `sonuc-${r.resId}.txt`; a.click();
}
function printCurrentResultDoc() {
  const html = msById("printableDocSheet")?.outerHTML; if (!html) return;
  const w = window.open("", "_blank", "width=820,height=680"); if (!w) return;
  w.document.write(`<!doctype html><html lang="tr"><head><meta charset="utf-8"/><title>Sonuç Belgesi</title></head><body style="font-family:sans-serif;padding:24px;">${html}<script>window.print();<\/script></body></html>`);
  w.document.close();
}

function getBlockedEdgeSet() { return wasmOk() ? new Set(wasmJson("wasm_get_blocked_edges").map(([a, b]) => Math.min(a, b) + "-" + Math.max(a, b))) : new Set(); }
function toggleEdgeBlock(a, b) { if (!wasmOk()) return; const blk = getBlockedEdgeSet().has(Math.min(a, b) + "-" + Math.max(a, b)); cc("wasm_set_edge_blocked", "number", ["number", "number", "number"], [a, b, blk ? 0 : 1]); calculateRoute(); }
function resetBlockedEdges() { if (!wasmOk()) return; EDGES.forEach(([a, b]) => cc("wasm_set_edge_blocked", "number", ["number", "number", "number"], [a, b, 0])); calculateRoute(); }
function calculateRoute() {
  if (!wasmOk() || !LOCS.length) return;
  const s = parseInt(msById("srcNode")?.value || "0", 10), d = parseInt(msById("dstNode")?.value || "6", 10), algo = msById("routeAlgoSelect")?.value || "dijkstra";
  const r = wasmCallJson(algo === "bfs" ? "wasm_shortest_path_bfs" : "wasm_shortest_path_dijkstra", ["number", "number"], [s, d]);
  const blocked = getBlockedEdgeSet();
  const pathIds = (r.path || []).map(nm => LOCS.find(n => n.name === nm)?.id).filter(x => x !== undefined);
  const segs = []; for (let i = 0; i < pathIds.length - 1; i++) { const a = pathIds[i], b = pathIds[i + 1], e = EDGES.find(x => (x[0] === a && x[1] === b) || (x[0] === b && x[1] === a)); segs.push({ from: LOCS[a], to: LOCS[b], meters: e ? e[2] : 0 }); }
  lastRouteData = { distance: r.distance ?? -1, segs };
  if (msById("routeResult")) msById("routeResult").innerHTML = r.distance < 0 ? `<strong style="color:var(--danger);">Ulaşılabilir rota bulunamadı.</strong>` : `<strong>Mesafe:</strong> ${r.distance} m · ${segs.length} geçiş`;
  if (msById("routeDistanceBadge")) msById("routeDistanceBadge").textContent = r.distance < 0 ? "Yol Yok" : `${r.distance} m`;
  if (msById("routeStepsList")) msById("routeStepsList").innerHTML = segs.map((g, i) => `<div class="route-step"><span>${i + 1}. ${escapeAttr(g.from.name)} → ${escapeAttr(g.to.name)}</span><span class="badge-pill">${g.meters} m</span></div>`).join("");
  if (msById("blockedEdgesList")) msById("blockedEdgesList").innerHTML = EDGES.map(([a, b, w]) => `<button type="button" class="edge-chip${blocked.has(Math.min(a, b) + "-" + Math.max(a, b)) ? " blocked" : ""}" onclick="toggleEdgeBlock(${a},${b})">${escapeAttr(LOCS[a].name)}–${escapeAttr(LOCS[b].name)} (${w}m)</button>`).join("");
  const svg = msById("routeGraphSvg"); if (!svg) return;
  const actE = new Set(segs.map(g => Math.min(g.from.id, g.to.id) + "-" + Math.max(g.from.id, g.to.id))), actN = new Set(pathIds);
  svg.innerHTML = EDGES.map(([a, b, w]) => { const na = LOCS[a], nb = LOCS[b], key = Math.min(a, b) + "-" + Math.max(a, b), isB = blocked.has(key), on = !isB && actE.has(key); return `<g style="cursor:pointer;" onclick="toggleEdgeBlock(${a},${b})"><line x1="${na.x}" y1="${na.y}" x2="${nb.x}" y2="${nb.y}" stroke="transparent" stroke-width="14"/><line x1="${na.x}" y1="${na.y}" x2="${nb.x}" y2="${nb.y}" stroke="${isB ? "#dc2626" : (on ? "#0e7490" : "#cbd5e1")}" stroke-width="${on ? 4.5 : 2}"${isB ? ' stroke-dasharray="6,5"' : ""}/><text x="${(na.x + nb.x) / 2}" y="${(na.y + nb.y) / 2 - 5}" text-anchor="middle" font-size="10" font-weight="700" fill="${isB ? "#b91c1c" : "#0b2545"}">${isB ? "KAPALI" : w + "m"}</text></g>`; }).join("") + LOCS.map(n => `<g transform="translate(${n.x},${n.y})"><circle r="20" fill="${actN.has(n.id) ? "#0891b2" : "#fff"}" stroke="#0b2545" stroke-width="2"/><text text-anchor="middle" y="3" font-size="10" font-weight="800" fill="${actN.has(n.id) ? "#fff" : "#0b2545"}">${n.block[0]}</text><text text-anchor="middle" y="34" font-size="10" font-weight="700" fill="#0b2545">${escapeAttr(n.name)}</text></g>`).join("");
}
function openGraphInNewWindow() { if (!lastRouteData) calculateRoute(); const w = window.open("", "_blank", "width=800,height=580"); if (!w) return; w.document.write(`<!doctype html><html lang="tr"><head><meta charset="utf-8"/><title>Harita</title></head><body style="font-family:sans-serif;padding:20px;">${msById("routeGraphSvg")?.outerHTML || ""}</body></html>`); w.document.close(); }

function onGlobalSearchInput() { const v = msById("globalSearchInput")?.value.trim() || ""; if (!v) { msById("searchBox")?.classList.add("hidden"); msById("globalAutocomplete")?.classList.add("hidden"); return; } renderAutocomplete("globalSearchInput", "globalAutocomplete"); }
function runSearch() {
  const raw = msById("globalSearchInput")?.value.trim() || "", box = msById("searchBox"), res = msById("searchResults");
  msById("globalAutocomplete")?.classList.add("hidden"); if (!box || !res) return; if (!raw) return box.classList.add("hidden");
  const cat = wasmOk() ? wasmCallJson("wasm_trie_search_catalog", ["string", "number"], [raw, 10]) : [];
  const cards = (Array.isArray(cat) ? cat : []).map(it => it.type === "doctor" ? `<div class="result-card"><div><strong>${escapeAttr(it.label)}</strong><div style="color:var(--muted);font-size:.78rem;">${escapeAttr(it.clinic)}</div></div><button type="button" class="btn btn-light btn-sm" onclick="clearSearch();openDoctorDetail(${Number(it.docId)})">Profil</button></div>` : `<div class="result-card"><div><strong>${escapeAttr(it.label)}</strong><div style="color:var(--muted);font-size:.78rem;">Tıbbi Birim</div></div><button type="button" class="btn btn-light btn-sm" onclick="clearSearch();openClinicDetail(${Number(it.clinicIndex)})">İncele</button></div>`);
  box.classList.remove("hidden"); res.innerHTML = cards.join("") || `<div style="color:var(--muted);">Sonuç bulunamadı.</div>`;
}
function renderAutocomplete(inId, listId) {
  const inp = msById(inId), list = msById(listId); if (!inp || !list || !wasmOk()) return;
  const raw = inp.value.trim(); if (raw.length < 2) { list.classList.add("hidden"); return; }
  const cat = wasmCallJson("wasm_trie_search_catalog", ["string", "number"], [raw, 6]);
  if (!Array.isArray(cat) || !cat.length) { list.classList.add("hidden"); return; }
  list.classList.remove("hidden");
  list.innerHTML = cat.map(it => `<div class="autocomplete-item"><span>${escapeAttr(it.label)}</span><span class="ac-tag">${it.type === "doctor" ? "Doktor" : "Birim"}</span></div>`).join("");
  list.querySelectorAll(".autocomplete-item").forEach((el, i) => el.addEventListener("mousedown", e => { e.preventDefault(); clearSearch(); if (cat[i].type === "doctor") openDoctorDetail(Number(cat[i].docId)); else openClinicDetail(Number(cat[i].clinicIndex)); }));
}
function clearSearch() { if (msById("globalSearchInput")) msById("globalSearchInput").value = ""; msById("searchBox")?.classList.add("hidden"); msById("globalAutocomplete")?.classList.add("hidden"); }

function refreshDsLab() {
  if (!isAdmin() || !wasmOk()) return;
  const g = msById("dsStatsGrid"); if (!g) return;
  const st = wasmJson("wasm_get_ds_stats");
  g.innerHTML = [
    ["Toplam Hasta", st.avlCount || 0],
    ["Toplam Randevu", (st.appointmentCount || 0) + (st.onlineCount || 0)],
    ["Muayene Sayısı", st.examCount || 0],
    ["Reçete / Tahlil", `${st.prescCount || 0} / ${st.labTestCount || 0}`],
    ["İşlem Geçmişi", `${st.undoDepth || 0} / ${st.redoDepth || 0}`],
    ["Bekleme / Öncelikli", `${st.fifoQueueCount || 0} / ${st.minHeapCount || 0}`],
    ["Kampüs Noktaları", `${st.graphNodes || 7} Bölüm`],
    ["Birim / Hekim", `${st.clinicCount || 21} / ${st.doctorCount || 49}`]
  ].map(([k, v]) => `<div class="ds-card"><div class="ds-k">${k}</div><div class="ds-v">${v}</div></div>`).join("");
}
function runDsEdgeTests() {
  if (!isAdmin() || !wasmOk()) return;
  const r = wasmJson("wasm_run_edge_tests");
  const labels = ["Boş Geçmiş Kontrolü", "Boş Bekleme Sırası Kontrolü", "Öncelik Sıralaması", "Hasta Denge Kontrolü", "Türkçe Arama Kontrolü", "Geçersiz Rota Kontrolü"];
  if (msById("edgeTestSummary")) msById("edgeTestSummary").textContent = `${r.passed}/${r.total} Başarılı`;
  if (msById("edgeTestList")) msById("edgeTestList").innerHTML = (r.cases || []).map((c, idx) => `<div class="route-step"><span>${labels[idx] || c.name}</span><span class="${c.ok ? "badge-green" : "badge-red"}">${c.ok ? "Başarılı" : "Hata"}</span></div>`).join("");
}
function runDsBenchmarks() {
  if (!isAdmin() || !wasmOk()) return;
  const n = parseInt(msById("benchSizeSelect")?.value || "500", 10) || 500, b = wasmJson("wasm_run_benchmarks", n);
  const rows = [["Hasta Ekleme", b.avlInsertMs], ["Hasta Arama", b.avlSearchMs], ["İsimle Arama", b.trieInsertMs], ["Doktor Sıralama", b.quickSortMs], ["Randevu Sıralama", b.mergeSortMs], ["Randevu Saat Kontrolü", b.binarySearchMs], ["Bekleme Sırası İşlemleri", (b.stackOpsMs || 0) + (b.queueOpsMs || 0) + (b.minHeapOpsMs || 0)], ["En Kısa Rota Hesabı", b.dijkstra1000Ms], ["En Az Geçişli Rota", b.bfs1000Ms]];
  if (msById("benchResultBody")) msById("benchResultBody").innerHTML = rows.map(([l, v]) => `<tr><td>${l}</td><td><strong>${Number(v || 0).toFixed(3)} ms</strong></td></tr>`).join("");
}

function refreshClinicSelectOptions() {
  const full = clinicsFullList();
  const opts = `<option value="">Birim seçiniz...</option>` + full.map(c => `<option value="${c.id}">${escapeAttr(c.name)}</option>`).join("");
  ["homeClinicSelect", "clinicDetailSelect", "clinicSelect", "onlineClinicSelect"].forEach(id => { const el = msById(id); if (el) el.innerHTML = opts; });
  const allOpts = full.map(c => `<option value="${c.id}">${escapeAttr(c.name)}</option>`).join("");
  if (msById("doctorsClinicFilter")) msById("doctorsClinicFilter").innerHTML = `<option value="">Tüm Birimler</option>` + allOpts;
  if (msById("newDocClinic")) msById("newDocClinic").innerHTML = allOpts;
  if (msById("resClinicSelect")) msById("resClinicSelect").innerHTML = allOpts;
  if (msById("resFilterClinic")) msById("resFilterClinic").innerHTML = `<option value="">Tüm Birimler</option>` + allOpts;
}

function updateHomeCounts() {
  if (msById("homeClinicCount")) msById("homeClinicCount").textContent = String(clinicsFullList().length);
  if (msById("homeDoctorCount")) msById("homeDoctorCount").textContent = String(wasmAllDoctors().length);
}

function populateAll() {
  refreshClinicSelectOptions();
  updateHomeCounts();
  if (msById("resDate")) msById("resDate").value = todayISO();
  if (msById("onlineDoctorSelect")) msById("onlineDoctorSelect").innerHTML = `<option value="">Önce birim seçiniz...</option>`;
  const cl = clinicsList(), feat = wasmOk() ? wasmJson("wasm_get_featured_clinics") : (typeof MS_FEATURED_CLINICS !== "undefined" ? MS_FEATURED_CLINICS : []);
  if (msById("featuredClinics")) msById("featuredClinics").innerHTML = feat.map(x => {
    const idx = Number(x.idx) || 0;
    const imgSrc = (typeof MS_CLINIC_IMAGES !== "undefined" && MS_CLINIC_IMAGES[idx]) ? MS_CLINIC_IMAGES[idx] : x.img;
    return `<div class="img-card" onclick="openClinicDetail(${idx})"><img class="card-bg" src="${escapeAttr(imgSrc)}" onerror="this.remove()" alt=""/><span>${escapeAttr(cl[idx] || "")}</span></div>`;
  }).join("");
  const nOpts = LOCS.map(n => `<option value="${n.id}">${escapeAttr(n.name)} · ${escapeAttr(n.block)}/${escapeAttr(n.floor)}</option>`).join("");
  if (msById("srcNode") && msById("dstNode")) { msById("srcNode").innerHTML = nOpts; msById("dstNode").innerHTML = nOpts; msById("dstNode").value = "6"; }
  if (msById("blockDirectoryBody")) msById("blockDirectoryBody").innerHTML = LOCS.map(n => `<tr><td><strong>${escapeAttr(n.name)}</strong></td><td>${escapeAttr(n.block)}</td><td>${escapeAttr(n.floor)}</td><td>${escapeAttr(n.note)}</td></tr>`).join("");
  const grp = {}; LOCS.forEach(n => { grp[n.block] = grp[n.block] || new Set(); grp[n.block].add(n.floor); });
  if (msById("blockFloorSummary")) msById("blockFloorSummary").innerHTML = Object.entries(grp).map(([b, fl]) => `<span class="floor-chip">${escapeAttr(b)}: ${[...fl].map(escapeAttr).join(", ")}</span>`).join("");
  buildDates(); loadDoctors(); renderClinicsDirectory(""); renderClinicDetail(0); renderCorporatePage(activeCorporatePage); renderDoctorsDirectory(); renderOnlineWeeklyGrid(); calculateRoute(); refreshUndoButtons();
}

function applyUrlNavigation() {
  const p = new URLSearchParams(location.search), view = p.get("view"), corpPage = p.get("page"), tabParam = p.get("tab"), clinicIdx = p.get("clinicIndex"), doc = p.get("doctor"), step = parseInt(p.get("step") || "0", 10), hash = (location.hash || "").replace(/^#/, "");
  if (view === "profile") { openProfileView(); return; }
  if (view === "patients" || tabParam === "patients" || hash === "patients") {
    if (isDoctor()) { switchView("doctorPanel"); setDoctorTab("patients"); return; }
    if (!isAdmin()) { blockUnauthorizedPatientsAccess(true); return; }
    openPatientInfo("patients"); return;
  }
  if (clinicIdx !== null && clinicIdx !== "") {
    const idx = Math.max(0, parseInt(clinicIdx, 10) || 0);
    if (doc) { goClinicDoctor(idx, doc); return; }
    if (view === "wizard" || step >= 2) { goClinic(idx); return; }
    openClinicDetail(idx); return;
  }
  if (view === "corporate") { openCorporatePage(corpPage || "hakkimizda"); return; }
  if (view === "patientInfo") { openPatientInfo(tabParam || "appointments"); return; }
  if (view) { if (view === "clinicDetail") openClinicDetail(activeClinicIdx || 0); else switchView(view); return; }
  if (CORPORATE_PAGES[hash]) { openCorporatePage(hash); return; }
  if (hash === "profile") { openProfileView(); return; }
  if (["appointments", "exams", "prescs", "results"].includes(hash)) openPatientInfo(hash);
  else if (["clinics", "clinicDetail", "doctors", "corporate", "queue", "route", "eHekim", "eSonuc", "wizard", "dsLab", "doctorPanel", "adminPanel"].includes(hash)) switchView(hash);
}

/* ===================== Genişletilmiş Enter Odak Geçişi & Onay Yöneticisi ===================== */

const ENTER_SUBMIT_HANDLERS = {
  goHomeClinic: () => goHomeClinic(),
  saveAccountProfile: () => saveAccountProfile(),
  submitAccountPasswordChange: () => submitAccountPasswordChange(),
  renderDoctorsDirectory: () => renderDoctorsDirectory(),
  confirmOnlineAppointment: () => confirmOnlineAppointment(),
  submitMedicalResult: () => submitMedicalResult(),
  nextStep: () => nextStep(),
  saveMyPatientProfile: () => saveMyPatientProfile(),
  enqueueWaiting: () => enqueueWaiting(),
  enqueuePriority: () => enqueuePriority(),
  calculateRoute: () => calculateRoute(),
  submitDoctorExam: () => submitDoctorExam(),
  saveExamNoteUpdate: arg => saveExamNoteUpdate(Number(arg)),
  submitDoctorPresc: () => submitDoctorPresc(),
  submitDoctorLabTest: () => submitDoctorLabTest(),
  saveOwnDoctorSchedule: () => saveOwnDoctorSchedule(),
  submitDoctorFollowupApp: () => submitDoctorFollowupApp(),
  savePatientByAdmin: () => savePatientByAdmin(),
  addDoctorByAdmin: () => addDoctorByAdmin(),
  updateDoctorByAdmin: arg => updateDoctorByAdmin(Number(arg)),
  saveClinicByAdmin: () => saveClinicByAdmin(),
  saveAdminDoctorSchedule: () => saveAdminDoctorSchedule(),
  submitLogin: () => submitLogin(),
  submitRegister: () => submitRegister(),
  submitDoctorLogin: () => submitDoctorLogin(),
  submitWaitlistEntry: () => submitWaitlistEntry()
};

function getVisibleEnterFields(scope) {
  if (!scope) return [];
  return Array.from(scope.querySelectorAll('input:not([type="hidden"]):not([type="file"]):not([disabled]):not([readonly]), select:not([disabled]), textarea:not([disabled]):not([readonly])'))
    .filter(el => el.offsetParent !== null && !el.closest(".hidden"));
}

function invokeScopeSubmit(scope) {
  const fnName = scope?.getAttribute("data-enter-submit") || "";
  const arg = scope?.getAttribute("data-enter-arg");
  const handler = ENTER_SUBMIT_HANDLERS[fnName];
  if (typeof handler === "function") handler(arg);
}

function isAnyModalOpen() {
  return ["authModal", "waitlistModal", "docPreviewModal"].some(id => {
    const el = msById(id);
    return el && !el.classList.contains("hidden");
  });
}

function bindEnterShortcuts() {
  msById("globalSearchInput")?.addEventListener("keydown", e => {
    if (e.key === "Enter") { e.preventDefault(); runSearch(); }
  });
  document.addEventListener("click", e => {
    if (!e.target?.closest(".topbar-search")) msById("globalAutocomplete")?.classList.add("hidden");
  });
  window.addEventListener("hashchange", applyUrlNavigation);

  document.addEventListener("keydown", e => {
    if (e.key === "Escape") {
      closeAllNavDropdowns();
      closeWaitlistModal();
      closeDocPreview();
      closeAuthModal(true);
      msById("globalAutocomplete")?.classList.add("hidden");
      return;
    }

    if (e.key !== "Enter" || e.isComposing) return;

    const target = e.target;
    if (!target || target.id === "globalSearchInput") return;

    const tag = (target.tagName || "").toLowerCase();
    if (tag === "textarea" && e.shiftKey) return;

    const scope = target.closest?.("[data-enter-scope]");
    if (scope && !scope.classList.contains("hidden")) {
      const fields = getVisibleEnterFields(scope);
      const idx = fields.indexOf(target);

      if (idx >= 0) {
        e.preventDefault();
        if (idx < fields.length - 1) {
          fields[idx + 1].focus();
        } else {
          invokeScopeSubmit(scope);
        }
        return;
      }

      if (scope.id === "pane-2" || scope.id === "pane-3" || scope.id === "pane-5") {
        e.preventDefault();
        nextStep();
        return;
      }

      if (scope.id === "view-eHekim" && target.classList?.contains("slot-pill")) {
        e.preventDefault();
        const nameEl = msById("onlinePatientName");
        if (nameEl && !nameEl.value.trim()) nameEl.focus();
        else confirmOnlineAppointment();
        return;
      }
      return;
    }

    if (!isAnyModalOpen() && !msById("view-wizard")?.classList.contains("hidden")) {
      if (tag === "button" || tag === "a") return;
      e.preventDefault();
      nextStep();
    }
  });
}

document.addEventListener("DOMContentLoaded", async () => {
  const earlySess = msLoadJ(K.session, null);
  const earlyRole = (earlySess && earlySess.role && Number(earlySess.exp) > Date.now()) ? earlySess.role : "guest";
  applyDocumentRole(earlyRole);
  syncStaffPatientsDom(earlyRole === "admin");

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
    showStatus("Sayfa yüklenirken bir sorun oluştu. Lütfen sayfayı yenileyin.", true);
  }
});