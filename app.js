const K={admin:"ms_admin_v4",users:"ms_users_v4",doctors:"ms_doctors_v4",patients:"ms_patients_v4",appointments:"ms_appointments_v4",onlineApps:"ms_online_appointments_v4",queue:"ms_queue_v4",pq:"ms_pq_v4",results:"ms_results_v4",session:"ms_session_v4",tcMap:"ms_tc_map_v4",appSeq:"ms_app_seq_v4"};
const DEFAULT_CLINICS=[
  "Ağız ve Diş Hastalıkları","Anesteziyoloji ve Reanimasyon","Beslenme ve Diyetetik","Beyin ve Sinir Cerrahisi",
  "Çocuk Cerrahisi","Çocuk Sağlığı ve Hastalıkları","Dahiliye (İç Hastalıkları)","Deri ve Zührevi Hastalıklar",
  "Enfeksiyon Hastalıkları ve Klinik Mikrobiyoloji","Erişkin Ruh Sağlığı ve Hastalıkları","Fizik Tedavi ve Rehabilitasyon",
  "Genel Cerrahi","Göğüs Hastalıkları","Göz Hastalıkları","Kadın Hastalıkları ve Doğum","Kardiyoloji",
  "Kulak Burun Boğaz Hastalıkları","Nöroloji","Ortopedi ve Travmatoloji","Plastik ve Rekonstrüktif Cerrahi","Üroloji"
];
const CLINIC_INFO=Object.fromEntries(DEFAULT_CLINICS.map(c=>[c,{desc:`${c} birimi, uzman hekim kadrosuyla tanı, tedavi ve izlem hizmeti sunar.`,scope:"Klinik muayene, tetkik koordinasyonu ve düzenli kontrol süreçleri yürütülür."}]));
const WIZARD_SLOTS_FALLBACK=[830,850,900,920,940,1000,1020,1040,1100,1120,1140,1300,1320,1340,1400,1420,1440,1500,1520,1540,1600,1620,1640];
let WIZARD_SLOTS=WIZARD_SLOTS_FALLBACK;
const LOCS_FALLBACK=[
  {id:0,name:"Ana Giriş",block:"A Blok",floor:"Zemin",note:"Danışma",x:90,y:265},
  {id:1,name:"Acil Servis",block:"A Blok",floor:"Zemin",note:"7/24 acil",x:90,y:100},
  {id:2,name:"Dahiliye",block:"A Blok",floor:"1. Kat",note:"A-1",x:230,y:175},
  {id:3,name:"MR / BT",block:"B Blok",floor:"Bodrum",note:"Radyoloji",x:340,y:275},
  {id:4,name:"Çocuk",block:"B Blok",floor:"1. Kat",note:"B-1",x:360,y:110},
  {id:5,name:"Ortopedi",block:"B Blok",floor:"2. Kat",note:"Asansör B",x:480,y:220},
  {id:6,name:"Cerrahi",block:"C Blok",floor:"2. Kat",note:"C-2",x:560,y:95}
];
const EDGES_FALLBACK=[[0,1,65],[0,2,45],[0,3,95],[1,2,55],[1,4,110],[2,3,70],[2,4,60],[3,5,85],[4,5,50],[4,6,90],[5,6,55]];
let LOCS=LOCS_FALLBACK,EDGES=EDGES_FALLBACK;
let currentStep=1,maxUnlockedStep=1,activeClinicIdx=0,selectedDoctor="",selectedDateISO="",selectedSlot=null,allowedDates=[],session=null,pendingView=null,pendingPatientTab="appointments",queueMode="fifo",lastRouteData=null,selectedOnlineSlot=null,waitlistDraft=null,previewingResultId=null;

const msById=id=>document.getElementById(id);
const msLoadJ=(k,f)=>{try{const v=JSON.parse(localStorage.getItem(k));return v===null||v===undefined?f:v;}catch{return f;}};
const msSaveJ=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v));}catch{}};
const norm=s=>String(s||"").trim().toLowerCase();
const clinicsList=()=>{if(wasmOk()){const w=wasmJson("wasm_get_clinics");if(w&&w.length>=DEFAULT_CLINICS.length)return w;}return typeof MS_CLINICS!=="undefined"&&Array.isArray(MS_CLINICS)&&MS_CLINICS.length>=DEFAULT_CLINICS.length?MS_CLINICS:DEFAULT_CLINICS;};
const doctorsSeed=()=>typeof MS_DOCTORS!=="undefined"&&Array.isArray(MS_DOCTORS)?MS_DOCTORS:[];
const slotNumToHHMM=s=>{if(wasmOk()){try{return Module.ccall("wasm_format_slot","string",["number"],[Number(s)]);}catch{}}return String(Math.floor(Number(s)/100)).padStart(2,"0")+":"+String(Number(s)%100).padStart(2,"0");};
const escapeAttr=s=>String(s||"").replace(/&/g,"&amp;").replace(/"/g,"&quot;").replace(/'/g,"&#39;").replace(/</g,"&lt;").replace(/>/g,"&gt;");
const wasmOk=()=>Boolean(typeof Module!=="undefined"&&window.wasmReady&&Module.ccall);
const cc=(name,ret,args,vals)=>Module.ccall(name,ret,args,vals);
const trFromISO=iso=>{const p=String(iso||"").split("-");return p.length===3?`${p[2]}/${p[1]}/${p[0]}`:String(iso||"");};
const isoFromTR=tr=>{const p=String(tr||"").split("/");return p.length===3?`${p[2]}-${p[1]}-${p[0]}`:String(tr||"");};
const wasmJson=(name,...vals)=>{try{return JSON.parse(Module.UTF8ToString(cc(name,"number",Array(vals.length).fill("number"),vals))||"[]");}catch{return [];}};
const wasmCallJson=(name,types,vals)=>{try{return JSON.parse(Module.UTF8ToString(cc(name,"number",types,vals))||"{}");}catch{return {};}};
const wasmStr=(name,...vals)=>wasmOk()?Module.ccall(name,"string",Array(vals.length).fill("number"),vals):"";
const wasmSessionGet=()=>{try{const s=wasmStr("wasm_session_get");if(!s||s==="null")return null;const o=JSON.parse(s);return o&&o.role?o:null;}catch{return null;}};

const isAdmin=()=>session?.role==="admin";
const isDoctor=()=>session?.role==="doctor";
const isStaff=()=>isAdmin()||isDoctor();

function getLoggedInDoctorInfo(){
  if(!isDoctor())return null;
  const docs=wasmOk()?wasmAllDoctors():msLoadJ(K.doctors,[]);
  return docs.find(d=>norm(d.email)===norm(session.email)||d.name===session.doctorName)||null;
}

function sessionStart(role,email,name,doctorName){
  const ttl=8*3600;
  if(wasmOk()){
    cc("wasm_session_set","number",["string","string","string","string","number"],[String(role||""),String(email||""),String(name||""),String(doctorName||""),ttl]);
    const g=wasmSessionGet();
    session=g?{role:g.role,email:g.email||"",name:g.name||"",doctorName:g.doctorName||"",exp:Date.now()+(Number(g.remaining)||ttl)*1000}:null;
    if(session)msSaveJ(K.session,session);else try{localStorage.removeItem(K.session);}catch{}
    return session;
  }
  session={role,email,name:name||"",doctorName:doctorName||"",exp:Date.now()+ttl*1000};
  msSaveJ(K.session,session);
  return session;
}

function wasmLoadStatic(){
  if(!wasmOk())return;
  const l=wasmJson("wasm_get_locations"),e=wasmJson("wasm_get_edges"),s=wasmJson("wasm_get_slots");
  if(Array.isArray(l)&&l.length&&l[0]&&l[0].name)LOCS=l;
  if(Array.isArray(e)&&e.length)EDGES=e;
  if(Array.isArray(s)&&s.length)WIZARD_SLOTS=s;
}

const randomSaltHex=()=>{if(wasmOk()){const s=Module.ccall("wasm_random_salt","string",[],[]);if(s&&s.length===32)return s;}return Array.from(crypto.getRandomValues(new Uint8Array(16))).map(b=>b.toString(16).padStart(2,"0")).join("");};
const waitForWasm=(ms=8000)=>new Promise(res=>{
  if(wasmOk())return res(true);
  const t0=Date.now();
  const done=ok=>{clearInterval(tm);document.removeEventListener("wasm-ready",onEv);res(ok);};
  const onEv=()=>{if(wasmOk())done(true);};
  const tm=setInterval(()=>{if(wasmOk())done(true);else if(Date.now()-t0>=ms)done(false);},50);
  document.addEventListener("wasm-ready",onEv);
});

function toggleMobileDrawer(force){
  const drawer=document.querySelector(".ms-drawer"),backdrop=document.querySelector(".ms-drawer-backdrop");
  if(drawer&&backdrop){
    const open=typeof force==="boolean"?force:!drawer.classList.contains("open");
    drawer.classList.toggle("open",open);
    backdrop.classList.toggle("open",open);
    return;
  }
  const el=msById("mobileDrawer");
  if(!el)return;
  const open=typeof force==="boolean"?force:el.classList.contains("hidden");
  el.classList.toggle("hidden",!open);
}

function fallbackHash(p,saltHex){
  const str=saltHex+":"+p;let h1=2166136261,h2=0x811c9dc5;
  for(let i=0;i<str.length;i++){const c=str.charCodeAt(i);h1^=c;h1=Math.imul(h1,16777619);h2^=c;h2=Math.imul(h2,2246822519);}
  return{salt:saltHex,hash:((h1>>>0).toString(16).padStart(8,"0")+(h2>>>0).toString(16).padStart(8,"0")).repeat(4)};
}
async function hashP(p,saltHex=null){
  const enc=new TextEncoder();
  let s;
  if(saltHex&&/^[0-9a-fA-F]{32}$/.test(saltHex)){s=new Uint8Array(saltHex.match(/.{1,2}/g).map(h=>parseInt(h,16)));}
  else if(globalThis.crypto?.getRandomValues){s=crypto.getRandomValues(new Uint8Array(16));}
  else{const hex=Array.from({length:32},()=>((Math.random()*16)|0).toString(16)).join("");return fallbackHash(p,hex);}
  const hexSalt=Array.from(s).map(x=>x.toString(16).padStart(2,"0")).join("");
  if(globalThis.crypto?.subtle){
    const k=await crypto.subtle.importKey("raw",enc.encode(String(p)),"PBKDF2",false,["deriveBits"]);
    const b=await crypto.subtle.deriveBits({name:"PBKDF2",salt:s,iterations:120000,hash:"SHA-256"},k,256);
    return{salt:hexSalt,hash:Array.from(new Uint8Array(b)).map(x=>x.toString(16).padStart(2,"0")).join("")};
  }
  return fallbackHash(p,hexSalt);
}
async function verifyP(p,r){return Boolean(r&&r.passwordHash&&r.passwordSalt&&(await hashP(p,r.passwordSalt)).hash===r.passwordHash);}
function tcId(tc){const m=msLoadJ(K.tcMap,{});if(wasmOk()){const id=cc("wasm_tc_to_id","number",["string"],[String(tc)]);m[tc]=id;msSaveJ(K.tcMap,m);return id;}if(m[tc])return m[tc];let h=2166136261;for(let i=0;i<tc.length;i++){h^=tc.charCodeAt(i);h=Math.imul(h,16777619);}const id=((h>>>0)%2000000000)+1000;m[tc]=id;msSaveJ(K.tcMap,m);return id;}
const idTc=id=>{if(wasmOk()){const tc=wasmStr("wasm_id_to_tc",Number(id));if(tc)return tc;}const m=msLoadJ(K.tcMap,{});for(const[tc,v]of Object.entries(m))if(v===id)return tc;return String(id);};

async function initStores(){
  const cl=clinicsList();
  if(!msLoadJ(K.admin,null)){const a=(typeof MS_SEED_AUTH!=="undefined"&&MS_SEED_AUTH.admin)||null;if(a)msSaveJ(K.admin,{email:a.email,passwordSalt:a.salt,passwordHash:a.hash});else{const c=await hashP("Admin#Medeniyet2026!");msSaveJ(K.admin,{email:"admin@medeniyet.edu.tr",passwordSalt:c.salt,passwordHash:c.hash});}}
  if(!Array.isArray(msLoadJ(K.users,null)))msSaveJ(K.users,[]);
  if(!Array.isArray(msLoadJ(K.doctors,null))||!msLoadJ(K.doctors,[]).length){const docs=[];for(const d of doctorsSeed()){const idx=Number(d.clinicIndex)||0;const seed=(typeof MS_SEED_AUTH!=="undefined"&&MS_SEED_AUTH.doctors&&MS_SEED_AUTH.doctors[d.docId])||null;const c=seed?{salt:seed.salt,hash:seed.hash}:(await hashP("Doc#"+d.docId+"!Medeniyet2026"));docs.push({docId:d.docId,name:d.name,clinicIndex:idx,clinic:cl[idx]||"",seniority:d.seniority,email:d.email,passwordSalt:c.salt,passwordHash:c.hash});}msSaveJ(K.doctors,docs);}
  if(!Array.isArray(msLoadJ(K.patients,null)))msSaveJ(K.patients,[]);
  if(!Array.isArray(msLoadJ(K.appointments,null)))msSaveJ(K.appointments,[]);
  if(!Array.isArray(msLoadJ(K.onlineApps,null)))msSaveJ(K.onlineApps,[]);
  if(!Array.isArray(msLoadJ(K.queue,null)))msSaveJ(K.queue,[]);
  if(!Array.isArray(msLoadJ(K.pq,null)))msSaveJ(K.pq,[]);
  if(!Array.isArray(msLoadJ(K.results,null))){
    msSaveJ(K.results,[
      {resId:7001,clinicIndex:15,clinic:cl[15]||"Kardiyoloji",patientTc:"11111111111",patientName:"Örnek Hasta",title:"EKG ve Ekokardiyografi Raporu",category:"Radyoloji",dateISO:"2026-12-18",summary:"Sinüs ritmi normal (72 atım/dk). Sol ventrikül sistolik fonksiyonları normal (EF %62). 6 ay sonra rutin kontrol önerilir.",authorName:"Prof. Dr. Mehmet Eren",authorRole:"doctor",fileName:"",fileType:"",fileData:""},
      {resId:7002,clinicIndex:6,clinic:cl[6]||"Dahiliye (İç Hastalıkları)",patientTc:"11111111111",patientName:"Örnek Hasta",title:"Hemogram ve Biyokimya Paneli",category:"Laboratuvar",dateISO:"2026-12-19",summary:"Hemoglobin 14.2 g/dL, açlık kan şekeri 91 mg/dL, TSH 1.8 mIU/L. Tüm değerler referans aralığındadır.",authorName:"Prof. Dr. Fatma Karahan",authorRole:"doctor",fileName:"",fileType:"",fileData:""}
    ]);
  }
}

function wasmRestore(){
  if(!wasmOk())return;
  const tm=msLoadJ(K.tcMap,{});Object.keys(tm).forEach(k=>cc("wasm_tc_register","number",["string","number"],[String(k),Number(tm[k])]));
  const sst=msLoadJ(K.session,null);
  if(sst&&sst.exp>Date.now()){const rem=Math.floor((sst.exp-Date.now())/1000);if(rem>0)cc("wasm_session_set","number",["string","string","string","string","number"],[String(sst.role||""),String(sst.email||""),String(sst.name||""),String(sst.doctorName||""),rem]);else cc("wasm_session_clear","number",[],[]);}
  const seen=new Set();
  const addP=(pid,name,age)=>{pid=Number(pid);if(!pid||seen.has(pid))return;seen.add(pid);cc("wasm_add_patient","number",["number","string","number"],[pid,String(name||""),Number(age)||30]);};
  msLoadJ(K.patients,[]).forEach(p=>addP(p.patientId||p.id||tcId(p.tc||""),p.name||p.patientName,p.age));
  const apps=msLoadJ(K.appointments,[]);
  apps.forEach(a=>{const pid=a.patientId||tcId(a.tc||"");addP(pid,a.patientName,a.age);});
  apps.forEach(a=>{const pid=a.patientId||tcId(a.tc||"");cc("wasm_add_appointment","number",["number","number","string","string","string","number"],[Number(a.appId),pid,String(a.clinic||""),String(a.doctor||""),String(a.date||trFromISO(a.dateISO)),Number(a.timeSlot)]);});
  msLoadJ(K.queue,[]).forEach(q=>{const pid=q.patientId||tcId(q.tc||"");cc("wasm_enqueue_waiting","number",["number","string","string","number"],[pid,String(q.name||""),String(q.clinic||""),Number(q.priority)||1]);});
  msLoadJ(K.pq,[]).forEach(q=>{const pid=q.patientId||tcId(q.tc||"");cc("wasm_pq_enqueue","number",["number","string","string","number"],[pid,String(q.name||""),String(q.clinic||""),Number(q.priority)||3]);});
  msLoadJ(K.onlineApps,[]).forEach(a=>{cc("wasm_add_online_appointment","number",["number","string","string","string","string","string","string","string"],[Number(a.appId),String(a.clinic||""),String(a.doctor||""),String(a.dateISO||""),String(a.day||""),String(a.time||""),String(a.patientName||""),String(a.tc||"")]);});
  msLoadJ(K.doctors,[]).forEach(d=>{cc("wasm_set_doctor_auth","number",["number","string","string","string"],[Number(d.docId),String(d.email||""),String(d.passwordSalt||""),String(d.passwordHash||"")]);cc("wasm_add_doctor","number",["number","string","number","number","string","string","string"],[Number(d.docId),String(d.name||""),Number(d.clinicIndex)||0,Number(d.seniority)||5,String(d.email||""),String(d.passwordSalt||""),String(d.passwordHash||"")]);});
  msLoadJ(K.users,[]).forEach(u=>{cc("wasm_load_user","number",["string","string","string","string"],[String(u.name||""),String(u.email||""),String(u.passwordSalt||""),String(u.passwordHash||"")]);});
  const adm=msLoadJ(K.admin,null);if(adm)cc("wasm_set_admin","number",["string","string","string"],[String(adm.email||""),String(adm.passwordSalt||""),String(adm.passwordHash||"")]);
  cc("wasm_clear_history","number",[],[]);
}

function wasmSyncApps(){
  if(!wasmOk())return;
  const list=wasmJson("wasm_get_appointments_sorted");
  msSaveJ(K.appointments,list.map(a=>{const tr=String(a.date||"");return {appId:a.appId,patientId:a.patientId,tc:idTc(a.patientId),patientName:a.patientName,clinic:a.clinic,doctor:a.doctor,dateISO:isoFromTR(tr),date:tr,timeHHMM:slotNumToHHMM(a.timeSlot),timeSlot:a.timeSlot};}));
}
function wasmSyncPatients(){
  if(!wasmOk())return;
  const list=wasmJson("wasm_get_patients");
  msSaveJ(K.patients,list.map(p=>({patientId:p.id,tc:idTc(p.id),name:p.name,age:Number(p.age)||30})));
}
function wasmSyncQueue(){
  if(!wasmOk())return;
  const list=wasmJson("wasm_get_waiting_queue");
  msSaveJ(K.queue,list.map(q=>({patientId:q.patientId,tc:idTc(q.patientId),name:q.name,clinic:q.clinic,priority:q.priority})));
}
function wasmSyncPq(){
  if(!wasmOk())return;
  const list=wasmJson("wasm_pq_get");
  msSaveJ(K.pq,list.map(q=>({patientId:q.patientId,tc:idTc(q.patientId),name:q.name,clinic:q.clinic,priority:q.priority})));
}
function wasmSyncOnline(){
  if(!wasmOk())return;
  const list=wasmJson("wasm_get_online_appointments");
  msSaveJ(K.onlineApps,list.map(a=>({appId:a.appId,clinic:a.clinic,doctor:a.doctor,dateISO:a.dateISO,day:a.day,time:a.time,patientName:a.patientName,tc:a.tc})));
}
function wasmSyncUsers(){
  if(!wasmOk())return;
  const list=wasmJson("wasm_get_users_full");
  msSaveJ(K.users,list.map(u=>({name:u.name,email:u.email,passwordSalt:u.salt,passwordHash:u.hash})));
}

const wasmAllDoctors=()=>wasmOk()?wasmJson("wasm_get_doctors_all").map(d=>({docId:d.id,name:d.name,clinicIndex:d.clinicIndex,clinic:d.clinic,seniority:d.seniority,email:d.email})):[];
const wasmClinicDoctors=idx=>{const i=Number(idx)||0;if(!wasmOk())return [];const cl=wasmJson("wasm_get_clinics");return wasmJson("wasm_get_doctors_by_clinic",i).map(d=>({docId:d.id,name:d.name,clinicIndex:i,clinic:cl[i]||"",seniority:d.seniority}));};

function showStatus(msg,err=false){const el=msById("statusBar");if(!el)return;el.textContent=msg;el.className=err?"err":"ok";}

function openPatientInfo(tab="appointments"){
  if(tab==="patients"&&!isStaff())tab="appointments";
  pendingPatientTab=tab;
  if(!session){pendingView="patientInfo";openAuthModal("login");return;}
  switchView("patientInfo");
  setPatientTab(tab);
}

function setPatientTab(tab){
  if(tab==="patients"&&!isStaff())tab="appointments";
  pendingPatientTab=tab;
  const isApps=tab==="appointments",isRes=tab==="results",isPats=tab==="patients";
  msById("patientTabAppointments")?.classList.toggle("hidden",!isApps);
  msById("patientTabResults")?.classList.toggle("hidden",!isRes);
  msById("patientTabPatients")?.classList.toggle("hidden",!isPats);
  if(msById("tabBtnAppointments"))msById("tabBtnAppointments").className=isApps?"btn btn-cyan":"btn btn-light";
  if(msById("tabBtnResults"))msById("tabBtnResults").className=isRes?"btn btn-cyan":"btn btn-light";
  if(msById("tabBtnPatients"))msById("tabBtnPatients").className=isPats?"btn btn-cyan":"btn btn-light";
  if(isApps)refreshApps();
  else if(isRes)renderResultsAll();
  else refreshPatients(msById("patientTrieInput")?.value||"");
}

function buildClinicFaq(name){
  const info=CLINIC_INFO[name]||{desc:`${name} birimi, uzman hekim kadrosuyla tanı, tedavi ve izlem hizmeti sunar.`,scope:"Klinik muayene, tetkik koordinasyonu ve düzenli kontrol süreçleri yürütülür."};
  return[
    {id:"faq-1",num:"01",q:`${name} Nedir?`,p:[`${name}, ${info.desc} Medeniyet Sağlık kampüsünde güncel tıbbi kılavuzlara ve multidisipliner hasta güvenliği standartlarına uygun olarak yapılandırılmıştır.`]},
    {id:"faq-2",num:"02",q:`${name} Neye Bakar?`,p:[`Birimimiz ${info.scope} İlk muayenede ayrıntılı anamnez alınır, gerekli görülürse ilgili branşlarla konsültasyon planlanır.`]},
    {id:"faq-3",num:"03",q:`${name} Hastalıkları Nelerdir?`,p:[`${name} kapsamında doğumsal, edinsel, enflamatuvar, metabolik ve dejeneratif tablolar ele alınır.`]},
    {id:"faq-4",num:"04",q:`${name} Belirtileri Nelerdir?`,p:[`Uzayan ağrı, fonksiyon kısıtlılığı, tekrarlayan şikayetler veya laboratuvar sapmaları ${name} değerlendirmesi gerektirir.`]},
    {id:"faq-5",num:"05",q:`${name} Tanı ve Testler Nelerdir?`,p:[`Tanı süreci fizik muayene bulgularının laboratuvar, görüntüleme ve klinik testlerle desteklenmesiyle ilerler.`]},
    {id:"faq-6",num:"06",q:`${name} Tedavi Yöntemleri`,p:[`Tedavi planı medikal yaklaşımlar, yaşam tarzı düzenlemeleri veya cerrahi seçeneklerle oluşturulur.`]},
    {id:"faq-7",num:"07",q:`${name} Sonrası Takip`,p:[`Tedavi veya işlem sonrasında düzenli kontrol randevuları ile iyileşme yanıtı ve olası nüks riskleri izlenir.`]}
  ];
}

function renderClinicDetail(idx){
  const cl=clinicsList();activeClinicIdx=Math.max(0,Math.min(Number(idx)||0,Math.max(0,cl.length-1)));const name=cl[activeClinicIdx]||"Tıbbi Birim";
  if(msById("clinicBreadcrumbName"))msById("clinicBreadcrumbName").textContent=name;
  if(msById("clinicDetailTitle"))msById("clinicDetailTitle").textContent=name;
  if(msById("clinicDetailDesc"))msById("clinicDetailDesc").textContent=(wasmOk()?wasmStr("wasm_get_clinic_desc",activeClinicIdx):(CLINIC_INFO[name]?.desc))||`${name} birimi hakkında bilgilendirici rehber ve uzman hekim kadrosu.`;
  const sel=msById("clinicDetailSelect");if(sel)sel.value=String(activeClinicIdx);
  const items=wasmOk()?wasmJson("wasm_get_clinic_faq",activeClinicIdx):buildClinicFaq(name);
  if(msById("clinicTocList"))msById("clinicTocList").innerHTML=items.map((it,i)=>`<a class="toc-item${i===0?" active":""}" href="#${it.id}" onclick="setActiveToc(this)"><span class="toc-num">${it.num}</span><span>${it.q}</span></a>`).join("")+`<a class="toc-item" href="#sec-hekimler" onclick="setActiveToc(this)"><span class="toc-num">08</span><span>İlgili Bölüm Hekimleri</span></a>`;
  if(msById("clinicFaqSections"))msById("clinicFaqSections").innerHTML=items.map(it=>`<section class="faq-section" id="${it.id}"><h2>${it.q}</h2>${it.p.map(par=>`<p>${par}</p>`).join("")}</section>`).join("");
  const docs=wasmOk()?wasmClinicDoctors(activeClinicIdx):msLoadJ(K.doctors,[]).filter(d=>Number(d.clinicIndex)===activeClinicIdx);
  const grid=msById("clinicDoctorsGrid");
  if(grid){
    grid.innerHTML=docs.map(d=>`<div class="dept-doc-card"><div><div style="font-size:.76rem;font-weight:700;color:var(--cyan-deep);">${escapeAttr(name)}</div><div style="font-size:1rem;font-weight:800;color:var(--navy);">${escapeAttr(d.name)}</div><div style="color:var(--muted);font-size:.82rem;">${escapeAttr(d.seniority)} Yıl Kıdem</div></div><div style="display:flex;gap:6px;flex-wrap:wrap;"><button type="button" class="btn btn-cyan" data-action="poly" data-doc="${escapeAttr(d.name)}">E-Randevu</button><button type="button" class="btn btn-indigo" data-action="online" data-doc="${escapeAttr(d.name)}">E-Hekim</button></div></div>`).join("");
    grid.querySelectorAll("button[data-action]").forEach(btn=>btn.addEventListener("click",()=>{const docName=btn.getAttribute("data-doc")||"";if(btn.getAttribute("data-action")==="poly")goClinicDoctor(activeClinicIdx,docName);else goOnlineDoctor(activeClinicIdx,docName);}));
  }
}
function setActiveToc(el){document.querySelectorAll("#clinicTocList .toc-item").forEach(x=>x.classList.remove("active"));el?.classList.add("active");}
function openClinicDetail(idx){renderClinicDetail(idx);switchView("clinicDetail");window.scrollTo({top:0,behavior:"smooth"});}

function switchView(v){
  if((v==="route"||v==="patientInfo"||v==="eHekim"||v==="eSonuc")&&!session){pendingView=v;openAuthModal("login");return;}
  if(v==="queue"&&!isStaff()){showStatus("Bekleme Listesi yalnızca doktor ve yönetici hesaplarına açıktır.",true);if(!session){pendingView="queue";openAuthModal("doctor");}return;}
  if((v==="adminPanel"||v==="dsLab")&&!isAdmin()){showStatus("Bu alan yalnızca yönetici hesabına açıktır.",true);if(!session){pendingView=v;openAuthModal("login");}return;}
  if(v==="doctorPanel"&&!isDoctor()){pendingView="doctorPanel";openAuthModal("doctor");return;}
  ["home","clinicDetail","eHekim","eSonuc","wizard","patientInfo","queue","route","dsLab","doctorPanel","adminPanel"].forEach(id=>{msById("view-"+id)?.classList.toggle("hidden",id!==v);msById("nav-"+id)?.classList.toggle("active",id===v);});
  msById("nav-patientInfoGroup")?.classList.toggle("active",v==="patientInfo");
  msById("stepperFooter")?.classList.toggle("hidden",v!=="wizard");
  if(v==="clinicDetail")renderClinicDetail(activeClinicIdx);
  if(v==="eHekim"){renderOnlineWeeklyGrid();renderOnlineAppointments();}
  if(v==="eSonuc")renderESonucView();
  if(v==="wizard")goToStep(currentStep||1);
  if(v==="patientInfo")setPatientTab(pendingPatientTab||"appointments");
  if(v==="queue"){refreshQueue();refreshPriorityQueue();}
  if(v==="route")calculateRoute();
  if(v==="dsLab")refreshDsLab();
  if(v==="doctorPanel")refreshDoc();
  if(v==="adminPanel")refreshAdmin();
}

function populateAll(){
  const cl=clinicsList(),opts=`<option value="">Birim seçiniz...</option>`+cl.map((c,i)=>`<option value="${i}">${escapeAttr(c)}</option>`).join("");
  ["homeClinicSelect","clinicDetailSelect","clinicSelect","onlineClinicSelect"].forEach(id=>{const el=msById(id);if(el){el.innerHTML=opts;el.value="";}});
  if(msById("newDocClinic"))msById("newDocClinic").innerHTML=cl.map((c,i)=>`<option value="${i}">${escapeAttr(c)}</option>`).join("");
  if(msById("resClinicSelect"))msById("resClinicSelect").innerHTML=cl.map((c,i)=>`<option value="${i}">${escapeAttr(c)}</option>`).join("");
  if(msById("resFilterClinic"))msById("resFilterClinic").innerHTML=`<option value="">Tüm Birimler</option>`+cl.map((c,i)=>`<option value="${i}">${escapeAttr(c)}</option>`).join("");
  if(msById("resDate"))msById("resDate").value=new Date().toISOString().slice(0,10);
  if(msById("onlineDoctorSelect"))msById("onlineDoctorSelect").innerHTML=`<option value="">Önce birim seçiniz...</option>`;
  const feat=wasmOk()?wasmJson("wasm_get_featured_clinics"):((typeof MS_FEATURED_CLINICS!=="undefined"&&Array.isArray(MS_FEATURED_CLINICS))?MS_FEATURED_CLINICS:[]);
  if(msById("featuredClinics"))msById("featuredClinics").innerHTML=feat.map(x=>`<div class="img-card" onclick="openClinicDetail(${Number(x.idx)||0})"><img class="card-bg" src="${escapeAttr(x.img)}" onerror="this.remove()" alt=""/><span>${escapeAttr(cl[Number(x.idx)||0]||"")}</span></div>`).join("");
  const nOpts=LOCS.map(n=>`<option value="${n.id}">${escapeAttr(n.name)} · ${escapeAttr(n.block)}/${escapeAttr(n.floor)}</option>`).join("");
  if(msById("srcNode")&&msById("dstNode")){msById("srcNode").innerHTML=nOpts;msById("dstNode").innerHTML=nOpts;msById("dstNode").value="6";}
  if(msById("blockDirectoryBody"))msById("blockDirectoryBody").innerHTML=LOCS.map(n=>`<tr><td><strong>${escapeAttr(n.name)}</strong></td><td>${escapeAttr(n.block)}</td><td>${escapeAttr(n.floor)}</td><td>${escapeAttr(n.note)}</td></tr>`).join("");
  const grp={};LOCS.forEach(n=>{grp[n.block]=grp[n.block]||new Set();grp[n.block].add(n.floor);});
  if(msById("blockFloorSummary"))msById("blockFloorSummary").innerHTML=Object.entries(grp).map(([b,fl])=>`<span class="floor-chip">${escapeAttr(b)}: ${[...fl].map(escapeAttr).join(", ")}</span>`).join("");
  buildDates();loadDoctors();renderClinicDetail(0);renderOnlineWeeklyGrid();renderOnlineAppointments();calculateRoute();
}

function isDoctorSlotBooked(doctorName,dateISO,slotHHMM){
  if(wasmOk())return cc("wasm_is_slot_booked","number",["string","string","string"],[String(doctorName),String(dateISO),String(slotHHMM)])===1;
  const polyBooked=msLoadJ(K.appointments,[]).some(a=>a.doctor===doctorName&&a.dateISO===dateISO&&(a.timeHHMM===slotHHMM||(typeof a.timeSlot==="number"&&slotNumToHHMM(a.timeSlot)===slotHHMM)));
  if(polyBooked)return true;
  return msLoadJ(K.onlineApps,[]).some(a=>a.doctor===doctorName&&a.dateISO===dateISO&&(a.time===slotHHMM||a.timeHHMM===slotHHMM));
}

/* ===================== Yedek Bekleme Sirasi Modal (FIFO Kuyruk) ===================== */
function openWaitlistModal(clinic,doctor,dateISO,trDate,timeSlot,hhmm){
  waitlistDraft={clinic,doctor,dateISO,trDate,timeSlot,hhmm};
  const info=msById("wlInfoBox");
  if(info){
    info.innerHTML=`<strong>Seçili Dolu Saat:</strong> ${escapeAttr(clinic)} · ${escapeAttr(doctor)}<br><strong>Tarih & Saat:</strong> ${escapeAttr(trDate)} · ${escapeAttr(hhmm)}<br><small>Bu saatte bir randevu iptal edildiğinde bekleme sırasındaki ilk hasta otomatik olarak atanır.</small>`;
  }
  if(msById("wlName"))msById("wlName").value=session?.name||((msById("pFirst")?.value||"")+" "+(msById("pLast")?.value||"")).trim()||"";
  if(msById("wlTc"))msById("wlTc").value=msById("pTc")?.value.trim()||msById("onlinePatientTc")?.value.trim()||"";
  msById("waitlistModal")?.classList.remove("hidden");
  setTimeout(()=>msById("wlName")?.focus(),0);
}
function closeWaitlistModal(){waitlistDraft=null;msById("waitlistModal")?.classList.add("hidden");}
function submitWaitlistEntry(){
  if(!waitlistDraft)return;
  const name=msById("wlName")?.value.trim()||"",tc=msById("wlTc")?.value.trim()||"";
  if(!name||tc.length!==11)return showStatus("Ad soyad ve 11 haneli TC kimlik numarası zorunludur.",true);
  const pid=tcId(tc);
  const label=`${waitlistDraft.clinic} · ${waitlistDraft.doctor} (${waitlistDraft.trDate} ${waitlistDraft.hhmm})`;
  if(wasmOk()){
    cc("wasm_add_patient","number",["number","string","number"],[pid,name,30]);
    cc("wasm_enqueue_waiting","number",["number","string","string","number"],[pid,name,label,1]);
    wasmSyncQueue();wasmSyncPatients();
  }else{
    const q=msLoadJ(K.queue,[]);
    q.push({patientId:pid,tc,name,clinic:label,priority:1});
    msSaveJ(K.queue,q);
  }
  closeWaitlistModal();
  refreshQueue();
  showStatus(`${name} yedek bekleme sırasına eklendi. Randevu iptal edilirse sırayla atanacaktır.`);
}

/* ===================== E-Hekim ===================== */
function loadOnlineDoctors(pref=""){
  const idxVal=msById("onlineClinicSelect")?.value??"",sel=msById("onlineDoctorSelect");
  selectedOnlineSlot=null;if(msById("onlineSelectedLabel"))msById("onlineSelectedLabel").value="";
  if(idxVal===""){if(sel)sel.innerHTML=`<option value="">Önce birim seçiniz...</option>`;renderOnlineWeeklyGrid();return;}
  const docs=wasmOk()?wasmClinicDoctors(parseInt(idxVal,10)):msLoadJ(K.doctors,[]).filter(d=>Number(d.clinicIndex)===parseInt(idxVal,10));
  if(sel){sel.innerHTML=`<option value="">Doktor seçiniz...</option>`+docs.map(d=>`<option value="${escapeAttr(d.name)}">${escapeAttr(d.name)} (${escapeAttr(d.seniority)} Yıl)</option>`).join("");if(pref&&docs.some(d=>d.name===pref))sel.value=pref;}
  renderOnlineWeeklyGrid();
}
function goOnlineClinic(idx){if(!session){pendingView="eHekim";openAuthModal("login");return;}switchView("eHekim");if(msById("onlineClinicSelect")){msById("onlineClinicSelect").value=String(idx);loadOnlineDoctors();}}
function goOnlineDoctor(idx,docName){if(!session){pendingView="eHekim";openAuthModal("login");return;}switchView("eHekim");if(msById("onlineClinicSelect"))msById("onlineClinicSelect").value=String(idx);loadOnlineDoctors(docName);}
function renderOnlineWeeklyGrid(){
  const grid=msById("onlineWeeklyGrid");if(!grid)return;
  const docName=msById("onlineDoctorSelect")?.value||"";
  const cIdx=msById("onlineClinicSelect")?.value??"";
  const clinicName=cIdx!==""?(clinicsList()[parseInt(cIdx,10)]||""):"";
  if(!docName){grid.innerHTML=`<div class="panel" style="grid-column:1/-1;color:var(--muted);">E-Randevu ile senkron takvimi görmek için birim ve hekim seçiniz.</div>`;return;}
  const days=allowedDates.slice(0,7);
  grid.innerHTML=days.map(d=>{
    if(d.day==="Pazar")return `<div class="day-col leave"><div class="day-title">${d.day}<br><small>${d.tr}</small></div><div class="day-leave-tag">Kapalı</div></div>`;
    return `<div class="day-col"><div class="day-title">${d.day}<br><small>${d.tr}</small></div>`+WIZARD_SLOTS.map(s=>{
      const hhmm=slotNumToHHMM(s);
      const booked=isDoctorSlotBooked(docName,d.iso,hhmm);
      const isSel=selectedOnlineSlot?.dateISO===d.iso&&selectedOnlineSlot?.time===hhmm;
      if(booked){
        return `<button type="button" class="slot-pill booked" title="Yedek sıraya gir" onclick="openWaitlistModal('${escapeAttr(clinicName)}','${escapeAttr(docName)}','${d.iso}','${d.tr}',${s},'${hhmm}')">${hhmm} · Yedek</button>`;
      }
      return `<button type="button" class="slot-pill${isSel?" selected":""}" onclick="selectOnlineSlot('${d.iso}','${d.day}','${d.tr}','${hhmm}')">${hhmm}</button>`;
    }).join("")+`</div>`;
  }).join("");
}
function selectOnlineSlot(dateISO,day,tr,time){selectedOnlineSlot={dateISO,day,tr,time};if(msById("onlineSelectedLabel"))msById("onlineSelectedLabel").value=`${tr} (${day}) · ${time}`;renderOnlineWeeklyGrid();}
function confirmOnlineAppointment(){
  if(!session){pendingView="eHekim";openAuthModal("login");return;}
  const cIdx=msById("onlineClinicSelect")?.value??"",doc=msById("onlineDoctorSelect")?.value||"",name=msById("onlinePatientName")?.value.trim()||"",tc=msById("onlinePatientTc")?.value.trim()||"";
  if(cIdx===""||!doc||!selectedOnlineSlot||!name||tc.length!==11)return showStatus("Birim, doktor, slot, ad soyad ve 11 haneli TC zorunlu.",true);
  if(isDoctorSlotBooked(doc,selectedOnlineSlot.dateISO,selectedOnlineSlot.time))return showStatus("Bu saat E-Randevu veya E-Hekim tarafında dolu.",true);
  const aid=(parseInt(localStorage.getItem(K.appSeq)||"5000",10)||5000)+1;
  const clinic=clinicsList()[parseInt(cIdx,10)]||"";
  const day=`${selectedOnlineSlot.tr} (${selectedOnlineSlot.day})`;
  if(wasmOk()){
    const res=cc("wasm_add_online_appointment","number",["number","string","string","string","string","string","string","string"],[aid,clinic,doc,String(selectedOnlineSlot.dateISO),day,String(selectedOnlineSlot.time),name,tc]);
    if(res!==1)return showStatus(res===-3?"Bu saat E-Randevu veya E-Hekim tarafında dolu.":"Online randevu oluşturulamadı.",true);
    try{localStorage.setItem(K.appSeq,String(aid));}catch{}
    wasmSyncOnline();
  }else{
    try{localStorage.setItem(K.appSeq,String(aid));}catch{}
    const list=msLoadJ(K.onlineApps,[]);
    list.push({appId:aid,clinic,doctor:doc,dateISO:selectedOnlineSlot.dateISO,day,time:selectedOnlineSlot.time,patientName:name,tc});
    msSaveJ(K.onlineApps,list);
  }
  selectedOnlineSlot=null;if(msById("onlineSelectedLabel"))msById("onlineSelectedLabel").value="";
  renderOnlineWeeklyGrid();renderOnlineAppointments();renderSlots();
  showStatus("Online randevu oluşturuldu (#"+aid+"). E-Randevu takviminde kilitlendi.");
}
function renderOnlineAppointments(){
  const b=msById("onlineAppointmentsBody");if(!b)return;
  const list=wasmOk()?wasmJson("wasm_get_online_appointments"):msLoadJ(K.onlineApps,[]);
  if(wasmOk())wasmSyncOnline();
  b.innerHTML=list.length?list.map(a=>`<tr><td>#${a.appId}</td><td>${escapeAttr(a.doctor)}</td><td>${escapeAttr(a.clinic)}</td><td>${escapeAttr(a.day)}</td><td>${escapeAttr(a.time)}</td><td>${escapeAttr(a.patientName)}</td><td><button type="button" class="btn-danger" onclick="delOnlineApp(${Number(a.appId)})">İptal</button></td></tr>`).join(""):`<tr><td colspan="7" style="color:var(--muted);">Kayıtlı online randevu yok.</td></tr>`;
}
function delOnlineApp(id){if(wasmOk()){cc("wasm_delete_online_appointment","number",["number"],[Number(id)]);wasmSyncOnline();}else msSaveJ(K.onlineApps,msLoadJ(K.onlineApps,[]).filter(a=>a.appId!==id));renderOnlineWeeklyGrid();renderOnlineAppointments();renderSlots();refreshDoc();}

/* ===================== E-Sonuc (Belge & Dokuman Yonetimi) ===================== */
function canManageResultClinic(clinicIdx){
  if(isAdmin())return true;
  if(isDoctor()){
    const doc=getLoggedInDoctorInfo();
    return Boolean(doc&&Number(doc.clinicIndex)===Number(clinicIdx));
  }
  return false;
}

function renderESonucView(){
  const editor=msById("resultEditorCard"),sel=msById("resClinicSelect"),roleInfo=msById("eSonucRoleInfo"),authHint=msById("resultAuthHint"),sub=msById("eSonucSub");
  if(isAdmin()){
    editor?.classList.remove("hidden");
    if(sel)sel.disabled=false;
    if(roleInfo){roleInfo.textContent="Yönetici · Tüm Birimler";roleInfo.className="badge-green";}
    if(authHint)authHint.textContent="Yönetici Yetkisi (Tüm Birimler)";
    if(sub)sub.textContent="Yönetici olarak tüm tıbbi birimler için sonuç ve belge dökümanı yayınlayabilir veya yönetebilirsiniz.";
  }else if(isDoctor()){
    const doc=getLoggedInDoctorInfo();
    editor?.classList.remove("hidden");
    if(sel&&doc){sel.value=String(doc.clinicIndex);sel.disabled=true;}
    if(roleInfo){roleInfo.textContent=`Hekim · ${doc?.clinic||"Birim Yetkisi"}`;roleInfo.className="badge-green";}
    if(authHint)authHint.textContent=`Yalnızca Kendi Biriminiz: ${doc?.clinic||"-"}`;
    if(sub)sub.textContent="Hekim olarak yalnızca görevli olduğunuz tıbbi birim adına tıbbi sonuç ve belge yükleyebilirsiniz.";
  }else{
    editor?.classList.add("hidden");
    if(roleInfo){roleInfo.textContent="Salt Okunur Erişim (Hasta)";roleInfo.className="badge-pill";}
    if(sub)sub.textContent="Tahlil, görüntüleme ve muayene raporlarınızı belge olarak görüntüleyebilir ve indirebilirsiniz.";
  }
  renderResultsAll();
}

function submitMedicalResult(){
  if(!isStaff())return showStatus("Sonuç ve belge ekleme yetkisi yalnızca yönetici ve birim hekimlerine aittir.",true);
  const doc=isDoctor()?getLoggedInDoctorInfo():null;
  const clinicIdx=isDoctor()&&doc?Number(doc.clinicIndex):parseInt(msById("resClinicSelect")?.value||"0",10);
  if(!canManageResultClinic(clinicIdx))return showStatus("Yalnızca kendi tıbbi biriminiz için sonuç girebilirsiniz.",true);
  const tc=msById("resPatientTc")?.value.trim()||"",pName=msById("resPatientName")?.value.trim()||"",title=msById("resTitle")?.value.trim()||"",category=msById("resCategory")?.value||"Laboratuvar",dateISO=msById("resDate")?.value||new Date().toISOString().slice(0,10),summary=msById("resSummary")?.value.trim()||"";
  if(tc.length!==11||!pName||!title||!summary)return showStatus("11 haneli TC, hasta adı, belge başlığı ve rapor içeriği zorunludur.",true);

  const fileInput=msById("resFileInput");
  const file=fileInput?.files?.[0]||null;
  if(file&&file.size>1.5*1024*1024)return showStatus("Yüklenecek belge en fazla 1.5 MB olabilir.",true);

  const saveRecord=(fileName,fileType,fileData)=>{
    const list=msLoadJ(K.results,[]);
    const nextId=list.reduce((mx,x)=>Math.max(mx,Number(x.resId)||7000),7000)+1;
    list.unshift({
      resId:nextId,
      clinicIndex:clinicIdx,
      clinic:clinicsList()[clinicIdx]||"",
      patientTc:tc,
      patientName:pName,
      title,
      category,
      dateISO,
      summary,
      authorName:isDoctor()?(session.doctorName||session.email):"Hastane Yönetimi",
      authorRole:session.role,
      fileName:fileName||"",
      fileType:fileType||"",
      fileData:fileData||""
    });
    msSaveJ(K.results,list);
    if(msById("resPatientTc"))msById("resPatientTc").value="";
    if(msById("resPatientName"))msById("resPatientName").value="";
    if(msById("resTitle"))msById("resTitle").value="";
    if(msById("resSummary"))msById("resSummary").value="";
    if(fileInput)fileInput.value="";
    renderResultsAll();
    showStatus(`Sonuç belgesi yayınlandı (#${nextId}).`);
  };

  if(file){
    const reader=new FileReader();
    reader.onload=()=>saveRecord(file.name,file.type||"application/octet-stream",String(reader.result||""));
    reader.onerror=()=>showStatus("Dosya okunamadı.",true);
    reader.readAsDataURL(file);
  }else{
    saveRecord("","","");
  }
}

function deleteMedicalResult(resId){
  const list=msLoadJ(K.results,[]);
  const target=list.find(x=>Number(x.resId)===Number(resId));
  if(!target)return;
  if(!canManageResultClinic(target.clinicIndex))return showStatus("Bu belgeyi silme yetkiniz yok.",true);
  msSaveJ(K.results,list.filter(x=>Number(x.resId)!==Number(resId)));
  renderResultsAll();
  showStatus("Sonuç belgesi silindi.");
}

function buildResultRowHtml(r){
  const canDel=canManageResultClinic(r.clinicIndex);
  const attachBadge=r.fileName?`<span class="badge-pill" style="margin-left:4px;">📎 Ek</span>`:"";
  return `<tr>
    <td><strong>#${r.resId}</strong></td>
    <td>${escapeAttr(trFromISO(r.dateISO))}</td>
    <td>${escapeAttr(r.clinic)}</td>
    <td><strong>${escapeAttr(r.title)}</strong><div style="font-size:.76rem;color:var(--muted);">${escapeAttr(r.category)}${attachBadge}</div></td>
    <td>${escapeAttr(r.patientName)}<div style="font-size:.76rem;color:var(--muted);">${escapeAttr(r.patientTc)}</div></td>
    <td>${escapeAttr(r.authorName)}</td>
    <td style="display:flex;gap:6px;flex-wrap:wrap;">
      <button type="button" class="btn btn-cyan" style="padding:5px 10px;font-size:.78rem;" onclick="openDocPreview(${Number(r.resId)})">Belgeyi Gör</button>
      ${canDel?`<button type="button" class="btn-danger" onclick="deleteMedicalResult(${Number(r.resId)})">Sil</button>`:""}
    </td>
  </tr>`;
}

function renderResultsAll(){
  const list=msLoadJ(K.results,[]);
  const fClinic=msById("resFilterClinic")?.value??"";
  const q1=norm(msById("resFilterSearch")?.value||"");
  const filteredMain=list.filter(r=>(fClinic===""||String(r.clinicIndex)===fClinic)&&(!q1||norm(r.title).includes(q1)||norm(r.clinic).includes(q1)||norm(r.patientName).includes(q1)||String(r.patientTc).includes(q1)));
  const b1=msById("eSonucBody");
  if(b1)b1.innerHTML=filteredMain.length?filteredMain.map(buildResultRowHtml).join(""):`<tr><td colspan="7" style="color:var(--muted);">Görüntülenecek sonuç belgesi bulunmuyor.</td></tr>`;

  const q2=norm(msById("patientResultsSearch")?.value||"");
  const filteredPat=list.filter(r=>!q2||norm(r.title).includes(q2)||norm(r.clinic).includes(q2)||norm(r.patientName).includes(q2)||String(r.patientTc).includes(q2));
  const b2=msById("patientResultsBody");
  if(b2)b2.innerHTML=filteredPat.length?filteredPat.map(buildResultRowHtml).join(""):`<tr><td colspan="7" style="color:var(--muted);">Kayıtlı sonuç belgesi bulunmuyor.</td></tr>`;
}

function openDocPreview(resId){
  const r=msLoadJ(K.results,[]).find(x=>Number(x.resId)===Number(resId));
  if(!r)return;
  previewingResultId=r.resId;
  if(msById("docPreviewTitle"))msById("docPreviewTitle").textContent=`#${r.resId} · ${r.title}`;
  let attachHtml="";
  if(r.fileData&&r.fileName){
    if(r.fileType.startsWith("image/")){
      attachHtml=`<div style="margin-top:14px;"><strong>Ekli Belge (${escapeAttr(r.fileName)}):</strong><img class="doc-preview-img" src="${r.fileData}" alt="${escapeAttr(r.fileName)}"/></div>`;
    }else if(r.fileType==="application/pdf"){
      attachHtml=`<div style="margin-top:14px;"><strong>Ekli PDF Belgesi (${escapeAttr(r.fileName)}):</strong><iframe class="doc-preview-frame" src="${r.fileData}"></iframe></div>`;
    }else{
      attachHtml=`<div style="margin-top:14px;" class="info-banner">📎 Ekli Dosya: <strong>${escapeAttr(r.fileName)}</strong> — Yukarıdaki "Belgeyi İndir" butonuyla indirebilirsiniz.</div>`;
    }
  }
  if(msById("docPreviewBody")){
    msById("docPreviewBody").innerHTML=`
      <div class="doc-sheet" id="printableDocSheet">
        <div class="doc-sheet-head">
          <div>
            <div style="font-size:1.15rem;font-weight:800;color:var(--navy);">MEDENİYET SAĞLIK HASTANESİ</div>
            <div style="font-size:.82rem;color:var(--muted);">Resmi Tıbbi Sonuç ve Rapor Belgesi</div>
          </div>
          <div style="text-align:right;font-size:.82rem;">
            <div><strong>Belge No:</strong> #${r.resId}</div>
            <div><strong>Tarih:</strong> ${escapeAttr(trFromISO(r.dateISO))}</div>
          </div>
        </div>
        <div class="doc-meta-grid">
          <div><strong>Hasta Ad Soyad:</strong> ${escapeAttr(r.patientName)}</div>
          <div><strong>TC Kimlik No:</strong> ${escapeAttr(r.patientTc)}</div>
          <div><strong>Tıbbi Birim:</strong> ${escapeAttr(r.clinic)}</div>
          <div><strong>Kategori:</strong> ${escapeAttr(r.category)}</div>
          <div><strong>Belge Başlığı:</strong> ${escapeAttr(r.title)}</div>
          <div><strong>Düzenleyen:</strong> ${escapeAttr(r.authorName)}</div>
        </div>
        <div>
          <strong style="color:var(--navy);">Klinik Değerlendirme ve Sonuç Detayı</strong>
          <p style="white-space:pre-wrap;margin:8px 0 0;color:var(--text);">${escapeAttr(r.summary)}</p>
        </div>
        ${attachHtml}
      </div>`;
  }
  msById("docPreviewModal")?.classList.remove("hidden");
}
function closeDocPreview(){previewingResultId=null;msById("docPreviewModal")?.classList.add("hidden");}
function downloadCurrentResultDoc(){
  const r=msLoadJ(K.results,[]).find(x=>Number(x.resId)===Number(previewingResultId));
  if(!r)return;
  if(r.fileData&&r.fileName){
    const a=document.createElement("a");
    a.href=r.fileData;a.download=r.fileName;document.body.appendChild(a);a.click();a.remove();
    return;
  }
  const txt=`MEDENİYET SAĞLIK HASTANESİ - TIBBİ SONUÇ BELGESİ\n================================================\nBelge No   : #${r.resId}\nTarih      : ${trFromISO(r.dateISO)}\nBirim      : ${r.clinic}\nKategori   : ${r.category}\nBaşlık     : ${r.title}\nHasta      : ${r.patientName} (TC: ${r.patientTc})\nDüzenleyen : ${r.authorName}\n------------------------------------------------\nRAPOR İÇERİĞİ:\n${r.summary}\n`;
  downloadTextFile(`sonuc-belgesi-${r.resId}.txt`,txt,"text/plain;charset=utf-8;");
}
function printCurrentResultDoc(){
  const html=msById("printableDocSheet")?.outerHTML;
  if(!html)return;
  const win=window.open("","_blank","width=820,height=680");
  if(!win)return;
  win.document.write(`<!doctype html><html lang="tr"><head><meta charset="utf-8"/><title>Sonuç Belgesi</title><style>body{font-family:'Segoe UI',sans-serif;padding:24px;color:#0f2933;}.doc-sheet-head{display:flex;justify-content:space-between;border-bottom:2px solid #0b2545;padding-bottom:10px;margin-bottom:14px;}.doc-meta-grid{display:grid;grid-template-columns:1fr 1fr;gap:8px;background:#f8fcfd;border:1px solid #d4eaee;padding:12px;margin-bottom:14px;}</style></head><body>${html}<script>window.print();<\/script></body></html>`);
  win.document.close();
}

/* ===================== Hastane Rotasi ===================== */
function getBlockedEdgeSet(){
  if(!wasmOk())return new Set();
  const arr=wasmJson("wasm_get_blocked_edges");
  return new Set((Array.isArray(arr)?arr:[]).map(([a,b])=>Math.min(a,b)+"-"+Math.max(a,b)));
}
function toggleEdgeBlock(a,b){
  if(!wasmOk())return;
  const key=Math.min(a,b)+"-"+Math.max(a,b);
  const blocked=getBlockedEdgeSet().has(key);
  cc("wasm_set_edge_blocked","number",["number","number","number"],[a,b,blocked?0:1]);
  calculateRoute();
}
function resetBlockedEdges(){
  if(!wasmOk())return;
  EDGES.forEach(([a,b])=>cc("wasm_set_edge_blocked","number",["number","number","number"],[a,b,0]));
  calculateRoute();
  showStatus("Tüm koridorlar açıldı.");
}
function shortestPathFallback(src,dst){
  const n=LOCS.length,dist=Array(n).fill(Infinity),prev=Array(n).fill(-1),used=Array(n).fill(false);dist[src]=0;
  for(let i=0;i<n;i++){let u=-1;for(let j=0;j<n;j++)if(!used[j]&&(u===-1||dist[j]<dist[u]))u=j;if(u===-1||dist[u]===Infinity)break;used[u]=true;for(const[a,b,w]of EDGES){if(a===u&&dist[u]+w<dist[b]){dist[b]=dist[u]+w;prev[b]=u;}if(b===u&&dist[u]+w<dist[a]){dist[a]=dist[u]+w;prev[a]=u;}}}
  if(dist[dst]===Infinity)return{unreachable:true,distance:-1,hops:-1,path:[],segs:[]};
  const path=[];for(let cur=dst;cur!==-1;cur=prev[cur]){path.unshift(cur);if(path.length>n)break;}
  const segs=[];for(let i=0;i<path.length-1;i++){const a=path[i],b=path[i+1],e=EDGES.find(x=>(x[0]===a&&x[1]===b)||(x[0]===b&&x[1]===a));segs.push({from:LOCS[a],to:LOCS[b],meters:e?e[2]:40});}
  return{distance:dist[dst],hops:segs.length,path,segs};
}
function wasmRoute(s,d,algo){
  try{
    const fn=algo==="bfs"?"wasm_shortest_path_bfs":"wasm_shortest_path_dijkstra";
    const r=JSON.parse(Module.UTF8ToString(cc(fn,"number",["number","number"],[s,d])));
    if(!r||typeof r.distance!=="number")return null;
    if(r.distance<0)return{unreachable:true,distance:-1,hops:-1,path:[],segs:[]};
    const path=(r.path||[]).map(name=>LOCS.find(n=>n.name===name)?.id).filter(id=>id!==undefined);
    if(s===d)return{distance:0,hops:0,path:[s],segs:[]};
    if(path.length<2||path[0]!==s||path[path.length-1]!==d)return null;
    const segs=[];for(let i=0;i<path.length-1;i++){const a=path[i],b=path[i+1],e=EDGES.find(x=>(x[0]===a&&x[1]===b)||(x[0]===b&&x[1]===a));segs.push({from:LOCS[a],to:LOCS[b],meters:e?e[2]:0});}
    return {distance:r.distance,hops:typeof r.hops==="number"?r.hops:segs.length,path,segs};
  }catch{return null;}
}
function calculateRoute(){
  const s=parseInt(msById("srcNode")?.value||"0",10),d=parseInt(msById("dstNode")?.value||"6",10);
  const algo=msById("routeAlgoSelect")?.value||"dijkstra";
  const res=(wasmOk()&&wasmRoute(s,d,algo))||shortestPathFallback(s,d);
  lastRouteData=res;
  const blockedSet=getBlockedEdgeSet();
  const algoLabel=algo==="bfs"?"En Az Geçişli Rota":"En Kısa Mesafe Rotası";
  if(msById("routeResult")){
    if(res.unreachable){
      msById("routeResult").innerHTML=`<strong style="color:var(--danger);">Ulaşılabilir rota yok!</strong> Kapalı koridorlar nedeniyle <strong>${escapeAttr(LOCS[s].name)}</strong> → <strong>${escapeAttr(LOCS[d].name)}</strong> geçişi kesildi.`;
    }else{
      msById("routeResult").innerHTML=`<strong>${algoLabel}:</strong> ${res.distance} m · ${res.hops} geçiş · <strong>${escapeAttr(LOCS[s].block)}/${escapeAttr(LOCS[s].floor)}</strong> → <strong>${escapeAttr(LOCS[d].block)}/${escapeAttr(LOCS[d].floor)}</strong>`;
    }
  }
  if(msById("routeDistanceBadge"))msById("routeDistanceBadge").textContent=res.unreachable?"Yol Yok":(res.distance+" m · "+res.hops+" geçiş");
  if(msById("routeStepsList")){
    msById("routeStepsList").innerHTML=res.unreachable?`<div class="route-step" style="color:var(--danger);">Kapalı koridorlardan birini açarak yeniden deneyin.</div>`:(res.segs.length?res.segs.map((g,i)=>`<div class="route-step"><span>${i+1}. ${escapeAttr(g.from.name)} (${escapeAttr(g.from.block)}) → ${escapeAttr(g.to.name)} (${escapeAttr(g.to.block)})</span><span class="badge-pill">${g.meters} m</span></div>`).join(""):`<div class="route-step">Başlangıç ve hedef aynı konumda.</div>`);
  }
  const bBox=msById("blockedEdgesList");
  if(bBox){
    bBox.innerHTML=EDGES.map(([a,b,w])=>{
      const key=Math.min(a,b)+"-"+Math.max(a,b),isBlk=blockedSet.has(key);
      return `<button type="button" class="edge-chip${isBlk?" blocked":""}" onclick="toggleEdgeBlock(${a},${b})">${escapeAttr(LOCS[a].name)}–${escapeAttr(LOCS[b].name)} (${w}m)</button>`;
    }).join("");
  }
  const svg=msById("routeGraphSvg");if(!svg)return;
  const actE=new Set(res.segs.map(g=>Math.min(g.from.id,g.to.id)+"-"+Math.max(g.from.id,g.to.id))),actN=new Set(res.path);
  const eSvg=EDGES.map(([a,b,w])=>{
    const na=LOCS[a],nb=LOCS[b],key=Math.min(a,b)+"-"+Math.max(a,b),isBlk=blockedSet.has(key),on=!isBlk&&actE.has(key),mx=(na.x+nb.x)/2,my=(na.y+nb.y)/2;
    const stroke=isBlk?"#dc2626":(on?"#0e7490":"#cbd5e1"),dash=isBlk?' stroke-dasharray="6,5"':"";
    return `<g style="cursor:pointer;" onclick="toggleEdgeBlock(${a},${b})"><line x1="${na.x}" y1="${na.y}" x2="${nb.x}" y2="${nb.y}" stroke="transparent" stroke-width="14"/><line x1="${na.x}" y1="${na.y}" x2="${nb.x}" y2="${nb.y}" stroke="${stroke}" stroke-width="${on?4.5:(isBlk?3:2)}"${dash}/><text x="${mx}" y="${my-5}" text-anchor="middle" font-size="10" font-weight="700" fill="${isBlk?"#b91c1c":"#0b2545"}">${isBlk?"KAPALI":w+"m"}</text></g>`;
  }).join("");
  const nSvg=LOCS.map(n=>{const on=actN.has(n.id);return `<g transform="translate(${n.x},${n.y})"><circle r="20" fill="${on?"#0891b2":"#fff"}" stroke="#0b2545" stroke-width="2"/><text text-anchor="middle" y="3" font-size="10" font-weight="800" fill="${on?"#fff":"#0b2545"}">${n.block[0]}</text><text text-anchor="middle" y="34" font-size="10" font-weight="700" fill="#0b2545">${escapeAttr(n.name)}</text></g>`;}).join("");
  svg.innerHTML=eSvg+nSvg;
}
function openGraphInNewWindow(){if(!lastRouteData)calculateRoute();const win=window.open("","_blank","width=800,height=580");if(!win)return;win.document.write(`<!doctype html><html lang="tr"><head><meta charset="utf-8"/><title>Hastane Haritası</title></head><body style="font-family:sans-serif;padding:20px;"><h3>Hastane Rotası (${lastRouteData.distance} m)</h3>${msById("routeGraphSvg")?.outerHTML||""}</body></html>`);win.document.close();}

/* ===================== Sihirbaz & Randevu ===================== */
function goHomeClinic(){const v=msById("homeClinicSelect")?.value??"";if(v==="")return showStatus("Lütfen bir birim seçin.",true);openClinicDetail(parseInt(v,10));}
function goClinic(idx){if(msById("clinicSelect"))msById("clinicSelect").value=String(idx);loadDoctors();maxUnlockedStep=Math.max(maxUnlockedStep,2);switchView("wizard");goToStep(2);}
function goClinicDoctor(idx,docName){if(msById("clinicSelect"))msById("clinicSelect").value=String(idx);loadDoctors(docName);maxUnlockedStep=Math.max(maxUnlockedStep,3);switchView("wizard");goToStep(3);}
function buildDates(){if(wasmOk()){const dts=wasmJson("wasm_get_dates",0);if(Array.isArray(dts)&&dts.length){allowedDates=dts;selectedDateISO=allowedDates[0]?.iso||"";renderDates();return;}}const days=["Pazar","Pazartesi","Salı","Çarşamba","Perşembe","Cuma","Cumartesi"],base=new Date();base.setHours(0,0,0,0);allowedDates=[];for(let i=0;i<15;i++){const dt=new Date(base.getTime()+i*86400000);const y=dt.getFullYear(),m=String(dt.getMonth()+1).padStart(2,"0"),d=String(dt.getDate()).padStart(2,"0");allowedDates.push({iso:`${y}-${m}-${d}`,tr:`${d}/${m}/${y}`,day:days[dt.getDay()]});}selectedDateISO=allowedDates[0]?.iso||"";renderDates();}
function renderDates(){const g=msById("dateCardsGrid");if(g)g.innerHTML=allowedDates.map(d=>`<div class="date-card${d.iso===selectedDateISO?" selected":""}" onclick="selectedDateISO='${d.iso}';selectedSlot=null;renderDates();renderSlots();updateSummary();"><div style="font-weight:800;font-size:.82rem;">${d.day}</div><div style="font-size:.76rem;color:var(--muted);">${d.tr}</div></div>`).join("");}
function loadDoctors(pref=""){
  const raw=msById("clinicSelect")?.value??"",box=msById("doctorCards");
  selectedDoctor="";selectedSlot=null;
  if(raw===""){if(box)box.innerHTML=`<div style="color:var(--muted);">Önce tıbbi birim seçiniz.</div>`;updateSummary();return;}
  const idx=parseInt(raw,10),docs=wasmOk()?wasmClinicDoctors(idx):msLoadJ(K.doctors,[]).filter(d=>Number(d.clinicIndex)===idx);
  if(pref&&docs.some(d=>d.name===pref))selectedDoctor=pref;
  if(box){
    box.innerHTML=docs.map(d=>`<div class="doc-card${d.name===selectedDoctor?" selected":""}" data-doc="${escapeAttr(d.name)}"><strong>${escapeAttr(d.name)}</strong><div style="color:var(--muted);font-size:.82rem;">${escapeAttr(d.seniority)} Yıl Kıdem</div></div>`).join("");
    box.querySelectorAll(".doc-card[data-doc]").forEach(card=>card.addEventListener("click",()=>{const docName=card.getAttribute("data-doc")||"";loadDoctors(docName);renderSlots();}));
  }
  updateSummary();
}
function renderSlots(){
  const m=WIZARD_SLOTS.filter(s=>s<1200),a=WIZARD_SLOTS.filter(s=>s>=1200);
  const cIdx=msById("clinicSelect")?.value??"";
  const clinicName=cIdx!==""?(clinicsList()[parseInt(cIdx,10)]||""):"";
  const trDate=allowedDates.find(x=>x.iso===selectedDateISO)?.tr||trFromISO(selectedDateISO);
  const put=(id,arr)=>{
    const el=msById(id);if(!el)return;
    el.innerHTML=arr.map(s=>{
      const hhmm=slotNumToHHMM(s);
      const booked=selectedDoctor&&selectedDateISO&&isDoctorSlotBooked(selectedDoctor,selectedDateISO,hhmm);
      const sel=selectedSlot===s&&!booked;
      if(booked){
        return `<button type="button" class="slot-btn booked" title="Yedek sıraya gir" onclick="openWaitlistModal('${escapeAttr(clinicName)}','${escapeAttr(selectedDoctor)}','${selectedDateISO}','${trDate}',${s},'${hhmm}')"><strong>${hhmm}</strong><span>Dolu · Yedek</span></button>`;
      }
      return `<button type="button" class="slot-btn${sel?" selected":""}" onclick="selectedSlot=${s};renderSlots();updateSummary();"><strong>${hhmm}</strong><span>Müsait</span></button>`;
    }).join("");
  };
  put("morningSlotGrid",m);put("afternoonSlotGrid",a);
}
function goToStep(s){if(s===2&&(msById("clinicSelect")?.value??"")==="")return showStatus("Önce tıbbi birim seçin.",true);if(s===3&&!selectedDoctor)return showStatus("Önce doktor seçin.",true);if(s>maxUnlockedStep)return showStatus("Önce mevcut adımı tamamlayın.",true);currentStep=s;for(let i=1;i<=5;i++){msById("pane-"+i)?.classList.toggle("hidden",i!==s);msById("st-"+i)?.classList.toggle("active",i===s);}const t=["","Tıbbi Birimler","Doktor Seçimi","Tarih & Saat","Kişisel Bilgiler","Onay"];if(msById("stepHeading"))msById("stepHeading").textContent=t[s];if(msById("nextBtn"))msById("nextBtn").textContent=s===5?"Onayla ✓":"İleri →";if(s===3)renderSlots();if(s===5&&msById("confirmBox"))msById("confirmBox").innerHTML=`<strong>Birim:</strong> ${escapeAttr(clinicsList()[parseInt(msById("clinicSelect")?.value||"0",10)]||"")}<br><strong>Doktor:</strong> ${escapeAttr(selectedDoctor)}<br><strong>Saat:</strong> ${selectedSlot!==null?slotNumToHHMM(selectedSlot):"-"}`;updateSummary();}
function prevStep(){if(currentStep>1)goToStep(currentStep-1);}
function nextStep(){if(currentStep===1&&(msById("clinicSelect")?.value??"")==="")return showStatus("Birim seçin.",true);if(currentStep===2&&!selectedDoctor)return showStatus("Doktor seçin.",true);if(currentStep===3&&(!selectedDateISO||selectedSlot===null))return showStatus("Tarih ve saat seçin.",true);if(currentStep===4&&(!msById("pFirst")?.value.trim()||(msById("pTc")?.value.length||0)!==11||!msById("kvkkCheck")?.checked))return showStatus("Ad, TC ve KVKK zorunlu.",true);if(currentStep===5)return confirmApp();maxUnlockedStep=Math.max(maxUnlockedStep,currentStep+1);goToStep(currentStep+1);}
function updateSummary(){const raw=msById("clinicSelect")?.value??"",c=raw!==""?(clinicsList()[parseInt(raw,10)]||"Seçilmedi"):"Seçilmedi",d=allowedDates.find(x=>x.iso===selectedDateISO),sl=selectedSlot!==null?slotNumToHHMM(selectedSlot):"";if(msById("s-clinic"))msById("s-clinic").textContent=c;if(msById("s-doctor"))msById("s-doctor").textContent=selectedDoctor||"Seçilmedi";if(msById("s-datetime"))msById("s-datetime").textContent=d?d.tr+(sl?" • "+sl:""):"Seçilmedi";const p=((msById("pFirst")?.value||"")+" "+(msById("pLast")?.value||"")).trim();if(msById("s-patient"))msById("s-patient").textContent=p||"Girilmedi";msById("stepTrailBox")?.classList.toggle("hidden",currentStep<3);if(msById("trailClinicVal"))msById("trailClinicVal").textContent=c;if(msById("trailDoctorVal"))msById("trailDoctorVal").textContent=selectedDoctor||"-";}
function confirmApp(){
  if(!selectedDoctor||!selectedDateISO||selectedSlot===null)return showStatus("Doktor, tarih ve saat seçimi eksik.",true);
  const tc=msById("pTc")?.value.trim()||"",hhmm=slotNumToHHMM(selectedSlot);
  if(isDoctorSlotBooked(selectedDoctor,selectedDateISO,hhmm))return showStatus("Seçilen saat E-Randevu veya E-Hekim tarafında dolu.",true);
  const aid=(parseInt(localStorage.getItem(K.appSeq)||"5000",10)||5000)+1;
  const name=((msById("pFirst")?.value||"")+" "+(msById("pLast")?.value||"")).trim();
  const clinic=clinicsList()[parseInt(msById("clinicSelect")?.value||"0",10)]||"";
  const trDate=allowedDates.find(x=>x.iso===selectedDateISO)?.tr||trFromISO(selectedDateISO);
  if(wasmOk()){
    const pid=tcId(tc);
    cc("wasm_add_patient","number",["number","string","number"],[pid,name,30]);
    const res=cc("wasm_add_appointment","number",["number","number","string","string","string","number"],[aid,pid,clinic,selectedDoctor,trDate,selectedSlot]);
    if(res!==1)return showStatus(res===-3?"Seçilen saat E-Randevu veya E-Hekim tarafında dolu.":"Randevu oluşturulamadı.",true);
    try{localStorage.setItem(K.appSeq,String(aid));}catch{}
    wasmSyncApps();wasmSyncPatients();renderOnlineWeeklyGrid();
    showStatus("Poliklinik randevusu oluşturuldu (#"+aid+"). E-Hekim takviminde kilitlendi.");
    openPatientInfo("appointments");
    return;
  }
  try{localStorage.setItem(K.appSeq,String(aid));}catch{}
  const arr=msLoadJ(K.appointments,[]);
  arr.push({appId:aid,patientId:tcId(tc),tc,patientName:name,clinic,doctor:selectedDoctor,dateISO:selectedDateISO,date:trDate,timeHHMM:hhmm,timeSlot:selectedSlot});
  msSaveJ(K.appointments,arr);renderOnlineWeeklyGrid();
  showStatus("Poliklinik randevusu oluşturuldu (#"+aid+"). E-Hekim takviminde kilitlendi.");
  openPatientInfo("appointments");
}

/* ===================== Geri Al / Yinele, CSV/JSON & Hasta Yonetimi ===================== */
function refreshUndoButtons(){const u=msById("undoBtn"),r=msById("redoBtn");if(!u&&!r)return;const cu=wasmOk()&&cc("wasm_can_undo","number",[],[])===1,cr=wasmOk()&&cc("wasm_can_redo","number",[],[])===1;if(u)u.disabled=!cu;if(r)r.disabled=!cr;}
function undoLast(){if(!wasmOk())return;const res=cc("wasm_undo","number",[],[]);if(res===1||res===2){wasmSyncApps();refreshApps();refreshPatients();renderOnlineWeeklyGrid();renderSlots();showStatus(res===1?"Son randevu ekleme geri alındı.":"Son randevu silme geri alındı.");}else{showStatus("Geri alınacak işlem yok.",true);refreshUndoButtons();}}
function redoLast(){if(!wasmOk())return;const res=cc("wasm_redo","number",[],[]);if(res===1||res===2){wasmSyncApps();refreshApps();refreshPatients();renderOnlineWeeklyGrid();renderSlots();showStatus(res===1?"Randevu yeniden eklendi.":"Randevu yeniden silindi.");}else{showStatus("Yinelenecek işlem yok.",true);refreshUndoButtons();}}

function downloadTextFile(filename,content,mime){
  const blob=new Blob([content],{type:mime});
  const url=URL.createObjectURL(blob);
  const a=document.createElement("a");
  a.href=url;a.download=filename;document.body.appendChild(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
}
function exportAppointmentsCSV(){
  if(!wasmOk())return showStatus("Sistem henüz hazır değil.",true);
  const csv=wasmStr("wasm_export_csv");
  downloadTextFile("medeniyet-randevular.csv",csv,"text/csv;charset=utf-8;");
  showStatus("Randevular CSV dosyası olarak indirildi.");
}
function exportAllJSON(){
  if(!wasmOk())return showStatus("Sistem henüz hazır değil.",true);
  const json=wasmStr("wasm_export_json");
  downloadTextFile("medeniyet-hastane-veri.json",json,"application/json;charset=utf-8;");
  showStatus("Tüm kayıtlar JSON dosyası olarak indirildi.");
}
function importAppointmentsCSV(file){
  if(!file)return;
  if(!isStaff())return showStatus("CSV yükleme yetkisi yalnızca doktor ve yöneticilere aittir.",true);
  if(!wasmOk())return showStatus("Sistem henüz hazır değil.",true);
  const reader=new FileReader();
  reader.onload=()=>{
    const text=String(reader.result||"");
    const res=wasmCallJson("wasm_import_csv",["string"],[text]);
    wasmSyncApps();wasmSyncPatients();
    const maxId=msLoadJ(K.appointments,[]).reduce((mx,a)=>Math.max(mx,Number(a.appId)||0),parseInt(localStorage.getItem(K.appSeq)||"5000",10)||5000);
    try{localStorage.setItem(K.appSeq,String(maxId));}catch{}
    refreshApps();refreshPatients();renderOnlineWeeklyGrid();renderSlots();
    showStatus(`CSV içe aktarıldı: ${res.added||0} randevu eklendi, ${res.skipped||0} satır atlandı.`);
  };
  reader.readAsText(file,"utf-8");
}

function refreshApps(){refreshUndoButtons();if(!session)return;const list=wasmOk()?wasmJson("wasm_get_appointments_sorted").map(a=>({appId:a.appId,patientName:a.patientName,tc:idTc(a.patientId),clinic:a.clinic,doctor:a.doctor,date:a.date,timeHHMM:slotNumToHHMM(a.timeSlot)})):msLoadJ(K.appointments,[]);if(wasmOk())wasmSyncApps();const b=msById("appointmentsBody");if(b)b.innerHTML=list.length?list.map(a=>`<tr><td>#${a.appId}</td><td>${escapeAttr(a.patientName)}</td><td>${escapeAttr(a.tc)}</td><td>${escapeAttr(a.clinic)}</td><td>${escapeAttr(a.doctor)}</td><td>${escapeAttr(a.date)}</td><td>${escapeAttr(a.timeHHMM||slotNumToHHMM(a.timeSlot))}</td><td><button type="button" class="btn-danger" onclick="delApp(${Number(a.appId)})">İptal</button></td></tr>`).join(""):`<tr><td colspan="8" style="color:var(--muted);">Kayıtlı randevu bulunmuyor.</td></tr>`;}

function delApp(id){
  const prevApps=wasmOk()?wasmJson("wasm_get_appointments_sorted"):msLoadJ(K.appointments,[]);
  const cancelled=prevApps.find(a=>Number(a.appId)===Number(id));
  if(wasmOk()){
    cc("wasm_delete_appointment","number",["number"],[Number(id)]);
    /* Bekleme Listesinde (FIFO) hasta varsa ilk siradaki otomatik cagrilip bosalan saate atanir */
    if(cancelled){
      const nextWait=wasmJson("wasm_dequeue_waiting");
      if(nextWait&&nextWait.patientId&&nextWait.name){
        const newAid=(parseInt(localStorage.getItem(K.appSeq)||"5000",10)||5000)+1;
        cc("wasm_add_patient","number",["number","string","number"],[Number(nextWait.patientId),String(nextWait.name),30]);
        const assigned=cc("wasm_add_appointment","number",["number","number","string","string","string","number"],[newAid,Number(nextWait.patientId),String(cancelled.clinic),String(cancelled.doctor),String(cancelled.date),Number(cancelled.timeSlot)]);
        if(assigned===1){
          try{localStorage.setItem(K.appSeq,String(newAid));}catch{}
          wasmSyncApps();wasmSyncQueue();wasmSyncPatients();
          refreshApps();refreshQueue();renderOnlineWeeklyGrid();renderSlots();
          showStatus(`Randevu #${id} iptal edildi. Bekleme listesindeki ilk hasta (${nextWait.name}) boşalan ${slotNumToHHMM(cancelled.timeSlot)} saatine otomatik atandı (#${newAid}).`);
          return;
        }
      }
      wasmSyncQueue();
    }
    wasmSyncApps();
  }else{
    msSaveJ(K.appointments,msLoadJ(K.appointments,[]).filter(a=>a.appId!==id));
  }
  refreshApps();refreshQueue();renderOnlineWeeklyGrid();renderSlots();
  showStatus(`Randevu #${id} iptal edildi.`);
}

function refreshPatients(prefix=""){
  if(!session||!isStaff())return;
  const b=msById("patientsBody");if(!b)return;
  const q=String(prefix||"").trim();
  if(wasmOk()){
    const list=q?wasmCallJson("wasm_trie_search_patients",["string"],[q]):wasmJson("wasm_get_patients");
    const arr=Array.isArray(list)?list:[];
    b.innerHTML=arr.length?arr.map(p=>`<tr><td>${escapeAttr(idTc(p.id))}</td><td>${escapeAttr(p.name)}</td><td>${Number(p.age)||30}</td><td><button type="button" class="btn-danger" onclick="delPatient(${Number(p.id)})">Sil</button></td></tr>`).join(""):`<tr><td colspan="4" style="color:var(--muted);">Eşleşen hasta kaydı bulunamadı.</td></tr>`;
    return;
  }
  b.innerHTML=msLoadJ(K.appointments,[]).map(a=>`<tr><td>${escapeAttr(a.tc)}</td><td>${escapeAttr(a.patientName)}</td><td>30</td><td>-</td></tr>`).join("");
}
function delPatient(pid){
  if(!wasmOk()||!isStaff())return;
  const apps=wasmJson("wasm_get_appointments_sorted");
  if(apps.some(a=>Number(a.patientId)===Number(pid))){
    return showStatus("Bu hastanın aktif randevusu var; önce randevusunu iptal edin.",true);
  }
  const ok=cc("wasm_delete_patient","number",["number"],[Number(pid)]);
  if(ok===1){
    wasmSyncPatients();
    refreshPatients(msById("patientTrieInput")?.value||"");
    showStatus("Hasta kaydı silindi.");
  }else{
    showStatus("Hasta kaydı silinemedi.",true);
  }
}

/* ===================== Bekleme Listesi (Yedek Randevu Kuyrugu) ===================== */
function setQueueMode(mode){
  queueMode=mode==="pq"?"pq":"fifo";
  const isFifo=queueMode==="fifo";
  msById("queuePaneFifo")?.classList.toggle("hidden",!isFifo);
  msById("queuePanePq")?.classList.toggle("hidden",isFifo);
  if(msById("qTabFifo"))msById("qTabFifo").className=isFifo?"btn btn-cyan":"btn btn-light";
  if(msById("qTabPq"))msById("qTabPq").className=!isFifo?"btn btn-cyan":"btn btn-light";
  if(isFifo)refreshQueue();else refreshPriorityQueue();
}
function enqueueWaiting(){const tc=msById("qTc")?.value.trim()||"",n=msById("qName")?.value.trim()||"",c=msById("qClinic")?.value.trim()||"Yedek Randevu";if(tc.length!==11||!n)return showStatus("11 haneli TC ve ad soyad zorunlu.",true);const pid=tcId(tc);if(wasmOk()){cc("wasm_enqueue_waiting","number",["number","string","string","number"],[pid,n,c,1]);wasmSyncQueue();}else{const q=msLoadJ(K.queue,[]);q.push({patientId:pid,tc,name:n,clinic:c});msSaveJ(K.queue,q);}if(msById("qTc"))msById("qTc").value="";if(msById("qName"))msById("qName").value="";refreshQueue();showStatus("Hasta bekleme listesine eklendi.");}
function dequeueWaiting(){if(wasmOk()){const out=wasmJson("wasm_dequeue_waiting");wasmSyncQueue();refreshQueue();if(out&&out.name)showStatus("Bekleme listesinden sıradaki hasta çağrıldı: "+out.name);else showStatus("Bekleme listesi boş.",true);}else{const q=msLoadJ(K.queue,[]);q.shift();msSaveJ(K.queue,q);refreshQueue();}}
function refreshQueue(){const list=wasmOk()?wasmJson("wasm_get_waiting_queue").map(q=>({patientId:q.patientId,tc:idTc(q.patientId),name:q.name,clinic:q.clinic})):msLoadJ(K.queue,[]);if(wasmOk())wasmSyncQueue();const b=msById("queueBody");if(b)b.innerHTML=list.length?list.map((x,i)=>`<tr><td>${i+1}</td><td>${escapeAttr(x.tc||idTc(x.patientId))}</td><td>${escapeAttr(x.name)}</td><td>${escapeAttr(x.clinic)}</td></tr>`).join(""):`<tr><td colspan="4" style="color:var(--muted);">Bekleme listesi boş.</td></tr>`;}

const priorityBadge=p=>{const n=Number(p)||3;if(n===1)return `<span class="badge-red">1 · Kırmızı (Kritik)</span>`;if(n===2)return `<span class="badge-red">2 · Turuncu</span>`;if(n===3)return `<span class="badge-amber">3 · Sarı</span>`;if(n===4)return `<span class="badge-green">4 · Yeşil</span>`;return `<span class="badge-pill">5 · Mavi</span>`;};
function enqueuePriority(){
  const tc=msById("pqTc")?.value.trim()||"",n=msById("pqName")?.value.trim()||"",c=msById("pqClinic")?.value.trim()||"Acil Triyaj",pr=parseInt(msById("pqPriority")?.value||"3",10)||3;
  if(tc.length!==11||!n)return showStatus("11 haneli TC ve ad soyad zorunlu.",true);
  const pid=tcId(tc);
  if(wasmOk()){cc("wasm_pq_enqueue","number",["number","string","string","number"],[pid,n,c,pr]);wasmSyncPq();}
  else{const q=msLoadJ(K.pq,[]);q.push({patientId:pid,tc,name:n,clinic:c,priority:pr});q.sort((a,b)=>a.priority-b.priority);msSaveJ(K.pq,q);}
  if(msById("pqTc"))msById("pqTc").value="";if(msById("pqName"))msById("pqName").value="";
  refreshPriorityQueue();showStatus("Hasta öncelikli bekleme listesine eklendi (Öncelik "+pr+").");
}
function dequeuePriority(){
  if(wasmOk()){
    const out=wasmJson("wasm_pq_dequeue");
    wasmSyncPq();refreshPriorityQueue();
    if(out&&out.name)showStatus(`En öncelikli hasta çağrıldı: ${out.name} (Öncelik ${out.priority})`);
    else showStatus("Öncelikli bekleme listesi boş.",true);
  }
}
function refreshPriorityQueue(){
  const list=wasmOk()?wasmJson("wasm_pq_get").map(q=>({patientId:q.patientId,tc:idTc(q.patientId),name:q.name,clinic:q.clinic,priority:q.priority})):msLoadJ(K.pq,[]);
  if(wasmOk())wasmSyncPq();
  const b=msById("pqBody");
  if(b)b.innerHTML=list.length?list.map((x,i)=>`<tr><td>#${i+1}</td><td>${priorityBadge(x.priority)}</td><td>${escapeAttr(x.tc||idTc(x.patientId))}</td><td>${escapeAttr(x.name)}</td><td>${escapeAttr(x.clinic)}</td></tr>`).join(""):`<tr><td colspan="5" style="color:var(--muted);">Öncelikli bekleme listesi boş.</td></tr>`;
}

/* ===================== Arama & Otomatik Tamamlama ===================== */
function onGlobalSearchInput(){
  const v=msById("globalSearchInput")?.value.trim()||"";
  if(!v){
    msById("searchBox")?.classList.add("hidden");
    msById("globalAutocomplete")?.classList.add("hidden");
    return;
  }
  msById("searchBox")?.classList.add("hidden");
  renderAutocomplete("globalSearchInput","globalAutocomplete");
}

function runSearch(){
  const raw=msById("globalSearchInput")?.value.trim()||"",box=msById("searchBox"),res=msById("searchResults");
  msById("globalAutocomplete")?.classList.add("hidden");
  if(!box||!res)return;
  if(!raw)return box.classList.add("hidden");
  if(wasmOk()){
    const cat=wasmCallJson("wasm_trie_search_catalog",["string","number"],[raw,10]);
    const items=Array.isArray(cat)?cat:[];
    const cards=items.map(it=>{
      if(it.type==="doctor"){
        return `<div class="result-card"><div><strong>${escapeAttr(it.label)}</strong><div style="color:var(--muted);font-size:.78rem;">${escapeAttr(it.clinic)} · ${Number(it.seniority)||0} Yıl</div></div><button type="button" class="btn btn-cyan" style="padding:4px 9px;" data-doc="${escapeAttr(it.label)}" data-idx="${Number(it.clinicIndex)||0}">Randevu</button></div>`;
      }
      return `<div class="result-card"><div><strong>${escapeAttr(it.label)}</strong><div style="color:var(--muted);font-size:.78rem;">Tıbbi Birim</div></div><button type="button" class="btn btn-light" style="padding:4px 9px;" onclick="clearSearch();openClinicDetail(${Number(it.clinicIndex)||0});">İncele</button></div>`;
    });
    if(isStaff()){
      const pats=wasmCallJson("wasm_trie_search_patients",["string"],[raw]);
      if(Array.isArray(pats)){
        pats.slice(0,4).forEach(p=>{
          cards.push(`<div class="result-card"><div><strong>${escapeAttr(p.name)}</strong><div style="color:var(--muted);font-size:.78rem;">Hasta · TC: ${escapeAttr(idTc(p.id))}</div></div><button type="button" class="btn btn-light" style="padding:4px 9px;" onclick="clearSearch();openPatientInfo('patients');">Hasta</button></div>`);
        });
      }
    }
    box.classList.remove("hidden");
    res.innerHTML=cards.join("")||"<div style='color:var(--muted);'>Sonuç bulunamadı.</div>";
    res.querySelectorAll("button[data-doc]").forEach(btn=>btn.addEventListener("click",()=>{clearSearch();goClinicDoctor(parseInt(btn.getAttribute("data-idx")||"0",10),btn.getAttribute("data-doc")||"");}));
    return;
  }
  const q=norm(raw);
  const docs=msLoadJ(K.doctors,[]).filter(d=>norm(d.name).includes(q)||norm(d.clinic).includes(q)).slice(0,4).map(d=>`<div class="result-card"><div><strong>${escapeAttr(d.name)}</strong><div style="color:var(--muted);font-size:.78rem;">${escapeAttr(d.clinic)}</div></div><button type="button" class="btn btn-cyan" style="padding:4px 9px;" data-doc="${escapeAttr(d.name)}" data-idx="${Number(d.clinicIndex)||0}">Randevu</button></div>`);
  const cls=clinicsList().map((c,i)=>({c,i})).filter(x=>norm(x.c).includes(q)).slice(0,3).map(x=>`<div class="result-card"><div><strong>${escapeAttr(x.c)}</strong><div style="color:var(--muted);font-size:.78rem;">Tıbbi Birim</div></div><button type="button" class="btn btn-light" style="padding:4px 9px;" onclick="clearSearch();openClinicDetail(${x.i});">İncele</button></div>`);
  box.classList.remove("hidden");res.innerHTML=[...docs,...cls].join("")||"<div style='color:var(--muted);'>Sonuç bulunamadı.</div>";
  res.querySelectorAll("button[data-doc]").forEach(btn=>btn.addEventListener("click",()=>{clearSearch();goClinicDoctor(parseInt(btn.getAttribute("data-idx")||"0",10),btn.getAttribute("data-doc")||"");}));
}

function getAutocompleteSuggestions(q){
  const raw=String(q||"").trim();
  if(raw.length<2)return[];
  if(wasmOk()){
    const cat=wasmCallJson("wasm_trie_search_catalog",["string","number"],[raw,6]);
    const out=[];
    if(Array.isArray(cat)){
      cat.forEach(it=>out.push(it.type==="doctor"
        ?{label:it.label,tag:"Doktor",action:()=>goClinicDoctor(Number(it.clinicIndex)||0,it.label)}
        :{label:it.label,tag:"Birim",action:()=>openClinicDetail(Number(it.clinicIndex)||0)}
      ));
    }
    if(isStaff()){
      const pats=wasmCallJson("wasm_trie_search_patients",["string"],[raw]);
      if(Array.isArray(pats)){
        pats.slice(0,2).forEach(p=>out.push({label:p.name,tag:"Hasta",action:()=>openPatientInfo("patients")}));
      }
    }
    return out.slice(0,6);
  }
  const s=norm(raw),out=[];
  clinicsList().forEach((c,i)=>{if(norm(c).includes(s))out.push({label:c,tag:"Birim",action:()=>openClinicDetail(i)});});
  msLoadJ(K.doctors,[]).forEach(d=>{if(norm(d.name).includes(s))out.push({label:d.name,tag:"Doktor",action:()=>goClinicDoctor(Number(d.clinicIndex)||0,d.name)});});
  return out.slice(0,6);
}
function renderAutocomplete(inId,listId){const inp=msById(inId),list=msById(listId);if(!inp||!list)return;const items=getAutocompleteSuggestions(inp.value);if(!items.length){list.classList.add("hidden");return;}list.classList.remove("hidden");list.innerHTML=items.map(it=>`<div class="autocomplete-item"><span>${escapeAttr(it.label)}</span><span class="ac-tag">${escapeAttr(it.tag||"Öneri")}</span></div>`).join("");list.querySelectorAll(".autocomplete-item").forEach((el,i)=>el.addEventListener("mousedown",e=>{e.preventDefault();inp.value=items[i].label;clearSearch();items[i].action();}));}
function clearSearch(){const inp=msById("globalSearchInput");if(inp)inp.value="";msById("searchBox")?.classList.add("hidden");msById("globalAutocomplete")?.classList.add("hidden");}

/* ===================== Sistem Analizi (Yoneticiye Ozel) ===================== */
function refreshDsLab(){
  if(!isAdmin())return;
  const g=msById("dsStatsGrid");if(!g)return;
  if(!wasmOk()){g.innerHTML=`<div class="ds-card"><div class="ds-k">Durum</div><div class="ds-v">Yükleniyor</div></div>`;return;}
  const st=wasmJson("wasm_get_ds_stats");
  const cards=[
    {k:"AVL Hasta / Yükseklik",v:`${st.avlCount||0} / h=${st.avlHeight||0}`},
    {k:"Trie Düğüm (Hasta / Katalog)",v:`${st.patientTrieNodes||0} / ${st.catalogTrieNodes||0}`},
    {k:"Randevu (Poliklinik / E-Hekim)",v:`${st.appointmentCount||0} / ${st.onlineCount||0}`},
    {k:"Stack (Undo / Redo)",v:`${st.undoDepth||0} / ${st.redoDepth||0}`},
    {k:"Bekleme Listesi (FIFO)",v:`${st.fifoQueueCount||0} kişi`},
    {k:"Öncelikli Kuyruk (Min-Heap)",v:`${st.minHeapCount||0} kişi`},
    {k:"Hastane Grafı (V / E)",v:`${st.graphNodes||7} / ${st.graphEdges||11}`},
    {k:"Klinik / Hekim",v:`${st.clinicCount||21} / ${st.doctorCount||49}`}
  ];
  g.innerHTML=cards.map(c=>`<div class="ds-card"><div class="ds-k">${c.k}</div><div class="ds-v">${c.v}</div></div>`).join("");
}
function runDsEdgeTests(){
  if(!isAdmin()||!wasmOk())return;
  const res=wasmJson("wasm_run_edge_tests");
  const okAll=res.passed===res.total;
  const sum=msById("edgeTestSummary");
  if(sum){sum.textContent=`${res.passed}/${res.total} Başarılı`;sum.className=okAll?"badge-green":"badge-red";}
  const box=msById("edgeTestList");
  if(box&&Array.isArray(res.cases)){
    box.innerHTML=res.cases.map(c=>`<div class="route-step"><span>${escapeAttr(c.name)}</span><span class="${c.ok?"badge-green":"badge-red"}">${c.ok?"PASS":"FAIL"}</span></div>`).join("");
  }
  refreshDsLab();
}
function runDsBenchmarks(){
  if(!isAdmin()||!wasmOk())return;
  const n=parseInt(msById("benchSizeSelect")?.value||"500",10)||500;
  const b=wasmJson("wasm_run_benchmarks",n);
  const rows=[
    [`AVL Insert (${b.n} kayıt, h=${b.avlHeight})`,b.avlInsertMs],
    [`AVL Search (${b.n} sorgu)`,b.avlSearchMs],
    [`AVL Delete (${b.n} kayıt)`,b.avlDeleteMs],
    [`Trie Insert (${b.n} kayıt)`,b.trieInsertMs],
    [`Trie Prefix Search (${b.n} sorgu)`,b.trieSearchMs],
    [`QuickSort (${b.n} doktor)`,b.quickSortMs],
    [`MergeSort (${b.n} kayıt)`,b.mergeSortMs],
    [`Binary Search (${b.n} sorgu)`,b.binarySearchMs],
    [`Stack Push+Pop`,b.stackOpsMs],
    [`Queue Enqueue+Dequeue`,b.queueOpsMs],
    [`Min-Heap Push+ExtractMin`,b.minHeapOpsMs],
    [`Dijkstra (1000 tekrar)`,b.dijkstra1000Ms],
    [`BFS (1000 tekrar)`,b.bfs1000Ms]
  ];
  const tb=msById("benchResultBody");
  if(tb)tb.innerHTML=rows.map(([lbl,val])=>`<tr><td>${lbl}</td><td><strong>${Number(val||0).toFixed(3)} ms</strong></td></tr>`).join("");
  refreshDsLab();
}

/* ===================== Kimlik Dogrulama & Paneller ===================== */
function setAuthTab(tab){["login","register","doctor"].forEach(t=>{msById("authTab-"+t)?.classList.toggle("active",t===tab);msById("authPane-"+t)?.classList.toggle("hidden",t!==tab);});}
function openAuthModal(tab="login"){setAuthTab(tab);msById("authModal")?.classList.remove("hidden");setTimeout(()=>msById(tab==="doctor"?"docAuthEmail":tab==="register"?"regName":"authEmail")?.focus(),0);}
function closeAuthModal(){pendingView=null;msById("authModal")?.classList.add("hidden");}
async function submitRegister(){
  const name=msById("regName")?.value.trim()||"",email=norm(msById("regEmail")?.value||""),pass=msById("regPassword")?.value||"";
  if(!name||!email||pass.length<6)return showStatus("Ad soyad, e-posta ve en az 6 karakter şifre girin.",true);
  if(wasmOk()){
    const res=cc("wasm_add_user","number",["string","string","string","string"],[name,email,pass,randomSaltHex()]);
    if(res===0)return showStatus("Bu e-posta zaten kayıtlı.",true);
    if(res<0)return showStatus("Hesap oluşturulamadı.",true);
    wasmSyncUsers();
  }else{
    const users=msLoadJ(K.users,[]);if(users.some(u=>norm(u.email)===email))return showStatus("Bu e-posta zaten kayıtlı.",true);
    const c=await hashP(pass);users.push({name,email,passwordSalt:c.salt,passwordHash:c.hash});msSaveJ(K.users,users);
  }
  sessionStart("user",email,name,"");
  const t=pendingView||"home";msById("authModal")?.classList.add("hidden");pendingView=null;restoreSession();switchView(t);showStatus("Hesap oluşturuldu ve giriş yapıldı.");
}
async function submitLogin(mode="any"){
  const e=norm((mode==="doctor"?msById("docAuthEmail")?.value:msById("authEmail")?.value)||"");
  const p=(mode==="doctor"?msById("docAuthPassword")?.value:msById("authPassword")?.value)||"";
  if(wasmOk()){
    if(mode!=="doctor"){
      const ad=wasmCallJson("wasm_login_admin",["string","string"],[e,p]);
      if(ad&&ad.role==="admin"){const t=pendingView||"adminPanel";sessionStart("admin",ad.email,"","");msById("authModal")?.classList.add("hidden");pendingView=null;restoreSession();switchView(t);return;}
    }
    const doc=wasmCallJson("wasm_login_doctor",["string","string"],[e,p]);
    if(doc&&doc.role==="doctor"){const t=(pendingView==="eHekim"||pendingView==="eSonuc"||pendingView==="queue")?pendingView:"doctorPanel";sessionStart("doctor",doc.email,"",doc.name);msById("authModal")?.classList.add("hidden");pendingView=null;restoreSession();switchView(t);return;}
    if(mode!=="doctor"){
      const usr=wasmCallJson("wasm_login_user",["string","string"],[e,p]);
      if(usr&&usr.role==="user"){const t=pendingView||"home";sessionStart("user",usr.email,usr.name,"");msById("authModal")?.classList.add("hidden");pendingView=null;restoreSession();switchView(t);return;}
    }
    showStatus("Giriş hatalı.",true);
    return;
  }
  const ad=msLoadJ(K.admin,null);
  if(mode!=="doctor"&&ad&&norm(ad.email)===e&&await verifyP(p,ad)){const t=pendingView||"adminPanel";session={role:"admin",email:ad.email,exp:Date.now()+8*3600*1000};msSaveJ(K.session,session);msById("authModal")?.classList.add("hidden");pendingView=null;restoreSession();switchView(t);return;}
  const doc=msLoadJ(K.doctors,[]).find(d=>norm(d.email)===e);
  if(doc&&await verifyP(p,doc)){const t=(pendingView==="eHekim"||pendingView==="eSonuc"||pendingView==="queue")?pendingView:"doctorPanel";session={role:"doctor",email:doc.email,doctorName:doc.name,exp:Date.now()+8*3600*1000};msSaveJ(K.session,session);msById("authModal")?.classList.add("hidden");pendingView=null;restoreSession();switchView(t);return;}
  const usr=msLoadJ(K.users,[]).find(u=>norm(u.email)===e);
  if(mode!=="doctor"&&usr&&await verifyP(p,usr)){const t=pendingView||"home";session={role:"user",name:usr.name,email:usr.email,exp:Date.now()+8*3600*1000};msSaveJ(K.session,session);msById("authModal")?.classList.add("hidden");pendingView=null;restoreSession();switchView(t);return;}
  showStatus("Giriş hatalı.",true);
}
function logout(){if(wasmOk())cc("wasm_session_clear","number",[],[]);session=null;pendingView=null;try{localStorage.removeItem(K.session);}catch{}restoreSession();switchView("home");}
function restoreSession(){
  let st=null;
  if(wasmOk()){
    const g=wasmSessionGet();
    st=g?{role:g.role,email:g.email||"",name:g.name||"",doctorName:g.doctorName||"",exp:Date.now()+(Number(g.remaining)||0)*1000}:null;
    if(st)msSaveJ(K.session,st);else try{localStorage.removeItem(K.session);}catch{}
  }else{
    const raw=msLoadJ(K.session,null);
    st=raw&&raw.exp>Date.now()?raw:null;
  }
  session=st;
  const ok=Boolean(session);
  const staff=isStaff(),admin=isAdmin(),doctor=isDoctor();
  if(msById("roleBadge"))msById("roleBadge").textContent=ok?(session.doctorName||session.name||session.role):"Misafir";
  const loginBtn=msById("loginOpenBtn");
  if(loginBtn){loginBtn.innerHTML="👤 Giriş Yap";loginBtn.classList.toggle("hidden",ok);}
  msById("logoutBtn")?.classList.toggle("hidden",!ok);
  msById("nav-doctorPanel")?.classList.toggle("hidden",!doctor);
  msById("nav-adminPanel")?.classList.toggle("hidden",!admin);
  msById("nav-dsLab")?.classList.toggle("hidden",!admin);
  msById("nav-queue")?.classList.toggle("hidden",!staff);
  msById("nav-patientsDropdownItem")?.classList.toggle("hidden",!staff);
  msById("tabBtnPatients")?.classList.toggle("hidden",!staff);
  msById("csvImportBtn")?.classList.toggle("hidden",!staff);
  msById("patientAddResultBtn")?.classList.toggle("hidden",!staff);
  if(typeof window.msSyncNavVisibility==="function")window.msSyncNavVisibility();
}
function refreshDoc(){
  if(!session?.doctorName)return;
  const doc=getLoggedInDoctorInfo();
  if(msById("doctorClinicSubtitle"))msById("doctorClinicSubtitle").textContent=doc?`${doc.name} · ${doc.clinic} (${doc.seniority} Yıl Kıdem)`:session.doctorName;
  const b=msById("doctorOnlineBody");
  if(b){
    const list=(wasmOk()?wasmJson("wasm_get_online_appointments"):msLoadJ(K.onlineApps,[])).filter(a=>a.doctor===session.doctorName);
    if(wasmOk())wasmSyncOnline();
    b.innerHTML=list.length?list.map(a=>`<tr><td>#${a.appId}</td><td>${escapeAttr(a.day)}</td><td>${escapeAttr(a.time)}</td><td>${escapeAttr(a.patientName)}</td><td>${escapeAttr(a.tc)}</td><td><button type="button" class="btn-danger" onclick="delOnlineApp(${Number(a.appId)})">İptal</button></td></tr>`).join(""):`<tr><td colspan="6" style="color:var(--muted);">Online randevu yok.</td></tr>`;
  }
  const pb=msById("doctorPolyBody");
  if(pb){
    const plist=(wasmOk()?wasmJson("wasm_get_appointments_sorted"):msLoadJ(K.appointments,[])).filter(a=>a.doctor===session.doctorName);
    pb.innerHTML=plist.length?plist.map(a=>`<tr><td>#${a.appId}</td><td>${escapeAttr(a.date)}</td><td>${escapeAttr(slotNumToHHMM(a.timeSlot))}</td><td>${escapeAttr(a.patientName)}</td><td>${escapeAttr(idTc(a.patientId))}</td><td>${escapeAttr(a.clinic)}</td></tr>`).join(""):`<tr><td colspan="6" style="color:var(--muted);">Poliklinik randevusu yok.</td></tr>`;
  }
}
async function addDoctorByAdmin(){
  const docs=wasmOk()?wasmAllDoctors():msLoadJ(K.doctors,[]),name=msById("newDocName")?.value.trim()||"",idx=parseInt(msById("newDocClinic")?.value||"0",10),email=norm(msById("newDocEmail")?.value||"");
  if(!name||!email)return showStatus("Doktor adı ve e-posta zorunlu.",true);
  const docId=Date.now()%100000;
  if(wasmOk()){
    const salt=randomSaltHex();
    const hash=Module.UTF8ToString(cc("wasm_hash_password","number",["string","string"],["Doc#999!Medeniyet2026",salt]));
    if(!hash)return showStatus("Doktor eklenemedi.",true);
    const res=cc("wasm_add_doctor","number",["number","string","number","number","string","string","string"],[docId,name,idx,5,email,salt,hash]);
    if(res!==1)return showStatus("Doktor eklenemedi.",true);
    docs.push({docId,name,clinicIndex:idx,clinic:clinicsList()[idx]||"",seniority:5,email,passwordSalt:salt,passwordHash:hash});
    msSaveJ(K.doctors,docs);refreshAdmin();showStatus("Doktor eklendi.");return;
  }
  const c=await hashP("Doc#999!Medeniyet2026");
  docs.push({docId,name,clinicIndex:idx,clinic:clinicsList()[idx]||"",seniority:5,email,passwordSalt:c.salt,passwordHash:c.hash});
  msSaveJ(K.doctors,docs);refreshAdmin();showStatus("Doktor eklendi.");
}
function refreshAdmin(){const b=msById("adminDoctorsBody");if(b)b.innerHTML=(wasmOk()?wasmAllDoctors():msLoadJ(K.doctors,[])).map(d=>`<tr><td>#${d.docId}</td><td>${escapeAttr(d.name)}</td><td>${escapeAttr(d.clinic)}</td><td>${escapeAttr(d.email)}</td><td><button type="button" class="btn-danger" onclick="remDoc(${Number(d.docId)})">Çıkar</button></td></tr>`).join("");}
function remDoc(id){if(wasmOk())cc("wasm_remove_doctor","number",["number"],[Number(id)]);msSaveJ(K.doctors,msLoadJ(K.doctors,[]).filter(d=>d.docId!==id));refreshAdmin();}

function applyUrlNavigation(){
  const p=new URLSearchParams(location.search);
  const view=p.get("view");
  const clinicIdx=p.get("clinicIndex");
  const doc=p.get("doctor");
  const step=parseInt(p.get("step")||"0",10);
  const hash=(location.hash||"").replace(/^#/,"");
  if(clinicIdx!==null&&clinicIdx!==""){
    const idx=Math.max(0,parseInt(clinicIdx,10)||0);
    if(doc){goClinicDoctor(idx,doc);if(step>=1&&step<=5){maxUnlockedStep=Math.max(maxUnlockedStep,step);goToStep(step);}return;}
    if(view==="wizard"||step>=2){goClinic(idx);if(step>=1&&step<=5){maxUnlockedStep=Math.max(maxUnlockedStep,step);goToStep(step);}return;}
    openClinicDetail(idx);
    return;
  }
  if(view){if(view==="clinicDetail")openClinicDetail(activeClinicIdx||0);else switchView(view);return;}
  if(hash==="appointments")openPatientInfo("appointments");
  else if(hash==="results")openPatientInfo("results");
  else if(hash==="patients")openPatientInfo("patients");
  else if(["queue","route","eHekim","eSonuc","wizard","dsLab","clinicDetail"].includes(hash))switchView(hash);
}

function bindEnterShortcuts(){
  msById("globalSearchInput")?.addEventListener("keydown",e=>{
    if(e.key==="Enter"){e.preventDefault();runSearch();}
  });
  document.addEventListener("click",e=>{
    if(!e.target?.closest(".topbar-search"))msById("globalAutocomplete")?.classList.add("hidden");
  });
  ["qTc","qName","qClinic"].forEach(id=>msById(id)?.addEventListener("keydown",e=>{if(e.key==="Enter"){e.preventDefault();enqueueWaiting();}}));
  ["pqTc","pqName","pqClinic"].forEach(id=>msById(id)?.addEventListener("keydown",e=>{if(e.key==="Enter"){e.preventDefault();enqueuePriority();}}));
  ["newDocName","newDocEmail"].forEach(id=>msById(id)?.addEventListener("keydown",e=>{if(e.key==="Enter"){e.preventDefault();addDoctorByAdmin();}}));
  ["onlinePatientName","onlinePatientTc"].forEach(id=>msById(id)?.addEventListener("keydown",e=>{if(e.key==="Enter"){e.preventDefault();confirmOnlineAppointment();}}));
  window.addEventListener("hashchange",applyUrlNavigation);
  document.addEventListener("keydown",e=>{
    if(e.key==="Escape"){toggleMobileDrawer(false);closeWaitlistModal();closeDocPreview();msById("globalAutocomplete")?.classList.add("hidden");return;}
    if(e.key!=="Enter")return;
    const tag=(e.target?.tagName||"").toLowerCase();
    if(tag==="textarea"||e.target?.closest("form")||e.target?.closest("#authModal:not(.hidden)")||e.target?.closest("#waitlistModal:not(.hidden)")||e.target?.closest("#docPreviewModal:not(.hidden)"))return;
    if(!msById("view-wizard")?.classList.contains("hidden")){
      e.preventDefault();
      nextStep();
    }
  });
}

document.addEventListener("DOMContentLoaded",async()=>{try{await waitForWasm();wasmLoadStatic();await initStores();wasmRestore();populateAll();restoreSession();bindEnterShortcuts();applyUrlNavigation();}catch(err){showStatus("Başlatma hatası: "+(err?.message||err),true);}});