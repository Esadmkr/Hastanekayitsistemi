const MS_HOSPITAL_NAME="Medeniyet Saglik Hastanesi";
const MS_CLINICS=[
"Agiz ve Dis Hastaliklari",
"Anesteziyoloji ve Reanimasyon",
"Beslenme ve Diyetetik",
"Beyin ve Sinir Cerrahisi",
"Cocuk Cerrahi",
"Cocuk Sagligi ve Hastaliklari",
"Dahiliye (Ic Hastaliklari)",
"Deri ve Zuhrevi Hastaliklari",
"Enfeksiyon Hastaliklari ve Klinik Mikrobiyoloji",
"Eriskin Ruh Sagligi ve Hastaliklari",
"Fizik Tedavi ve Rehabilitasyon",
"Genel Cerrahi",
"Gogus Hastaliklari",
"Goz Hastaliklari",
"Kadin Hastaliklari ve Dogum",
"Kardiyoloji",
"Kulak Burun Bogaz Hastaliklari",
"Noroloji",
"Ortopedi ve Travmatoloji",
"Plastik ve Rekonstruktif Cerrahi",
"Uroloji"
];
const MS_DOCTOR_SEED=[
{id:"101",docId:101,clinicIndex:0,name:"Dt. Selin Aydin",seniority:6},
{id:"102",docId:102,clinicIndex:0,name:"Prof. Dr. Kerem Yildiz",seniority:18},
{id:"103",docId:103,clinicIndex:1,name:"Uzm. Dr. Burak Kaya",seniority:9},
{id:"104",docId:104,clinicIndex:1,name:"Doc. Dr. Deniz Arslan",seniority:15},
{id:"105",docId:105,clinicIndex:2,name:"Dyt. Elif Celik",seniority:4},
{id:"106",docId:106,clinicIndex:2,name:"Uzm. Dyt. Mert Ozturk",seniority:11},
{id:"107",docId:107,clinicIndex:3,name:"Op. Dr. Hakan Demir",seniority:8},
{id:"108",docId:108,clinicIndex:3,name:"Prof. Dr. Ahmet Yilmaz",seniority:24},
{id:"109",docId:109,clinicIndex:3,name:"Doc. Dr. Ece Sahin",seniority:16},
{id:"110",docId:110,clinicIndex:4,name:"Op. Dr. Emre Koc",seniority:10},
{id:"111",docId:111,clinicIndex:4,name:"Prof. Dr. Zeynep Aksoy",seniority:21},
{id:"112",docId:112,clinicIndex:5,name:"Uzm. Dr. Ayse Kurt",seniority:7},
{id:"113",docId:113,clinicIndex:5,name:"Prof. Dr. Mustafa Ozkan",seniority:22},
{id:"114",docId:114,clinicIndex:5,name:"Doc. Dr. Gizem Yilmaz",seniority:13},
{id:"115",docId:115,clinicIndex:6,name:"Uzm. Dr. Ali Vural",seniority:5},
{id:"116",docId:116,clinicIndex:6,name:"Prof. Dr. Fatma Karahan",seniority:20},
{id:"117",docId:117,clinicIndex:6,name:"Doc. Dr. Onur Tas",seniority:14},
{id:"118",docId:118,clinicIndex:7,name:"Uzm. Dr. Ceren Bulut",seniority:6},
{id:"119",docId:119,clinicIndex:7,name:"Doc. Dr. Serkan Dogan",seniority:15},
{id:"120",docId:120,clinicIndex:8,name:"Uzm. Dr. Tuba Erdem",seniority:8},
{id:"121",docId:121,clinicIndex:8,name:"Prof. Dr. Ismail Keskin",seniority:19},
{id:"122",docId:122,clinicIndex:9,name:"Uzm. Dr. Melis Acar",seniority:7},
{id:"123",docId:123,clinicIndex:9,name:"Prof. Dr. Kemal Polat",seniority:23},
{id:"124",docId:124,clinicIndex:10,name:"Uzm. Dr. Sinan Cetin",seniority:9},
{id:"125",docId:125,clinicIndex:10,name:"Doc. Dr. Pinar Yavuz",seniority:14},
{id:"126",docId:126,clinicIndex:11,name:"Op. Dr. Volkan Tekin",seniority:11},
{id:"127",docId:127,clinicIndex:11,name:"Prof. Dr. Hasan Bozkurt",seniority:25},
{id:"128",docId:128,clinicIndex:11,name:"Doc. Dr. Esra Kaplan",seniority:17},
{id:"129",docId:129,clinicIndex:12,name:"Uzm. Dr. Gamze Tuncer",seniority:6},
{id:"130",docId:130,clinicIndex:12,name:"Prof. Dr. Omer Faruk Sen",seniority:18},
{id:"131",docId:131,clinicIndex:13,name:"Op. Dr. Berkay Yalcin",seniority:8},
{id:"132",docId:132,clinicIndex:13,name:"Prof. Dr. Nilufer Uysal",seniority:21},
{id:"133",docId:133,clinicIndex:13,name:"Doc. Dr. Kaan Gunes",seniority:12},
{id:"134",docId:134,clinicIndex:14,name:"Op. Dr. Derya Korkmaz",seniority:10},
{id:"135",docId:135,clinicIndex:14,name:"Prof. Dr. Sibel Ozdemir",seniority:22},
{id:"136",docId:136,clinicIndex:15,name:"Uzm. Dr. Tarik Avci",seniority:7},
{id:"137",docId:137,clinicIndex:15,name:"Prof. Dr. Mehmet Eren",seniority:26},
{id:"138",docId:138,clinicIndex:15,name:"Doc. Dr. Busra Cinar",seniority:15},
{id:"139",docId:139,clinicIndex:16,name:"Op. Dr. Yunus Emre Kilic",seniority:9},
{id:"140",docId:140,clinicIndex:16,name:"Prof. Dr. Levent Sari",seniority:19},
{id:"141",docId:141,clinicIndex:17,name:"Uzm. Dr. Irem Ak",seniority:5},
{id:"142",docId:142,clinicIndex:17,name:"Prof. Dr. Cengizhan Kara",seniority:20},
{id:"143",docId:143,clinicIndex:18,name:"Op. Dr. Gokhan Yuksel",seniority:10},
{id:"144",docId:144,clinicIndex:18,name:"Prof. Dr. Erhan Yildirim",seniority:23},
{id:"145",docId:145,clinicIndex:18,name:"Doc. Dr. Ugur Aslan",seniority:16},
{id:"146",docId:146,clinicIndex:19,name:"Op. Dr. Nazli Soylu",seniority:8},
{id:"147",docId:147,clinicIndex:19,name:"Prof. Dr. Koray Bayrak",seniority:17},
{id:"148",docId:148,clinicIndex:20,name:"Op. Dr. Furkan Duman",seniority:6},
{id:"149",docId:149,clinicIndex:20,name:"Prof. Dr. Orhan Guler",seniority:21}
];
const MS_CORPORATE_SECTIONS=[
{id:"hakkimizda",title:"Hakkimizda",summary:"Tek kampuste hizmet veren saglik merkezi.",bullets:["Birlesik hasta kaydi.","WASM tabanli randevu ve rota destegi."]},
{id:"insan-kaynaklari",title:"Insan Kaynaklari",summary:"Klinik rotasyon ve akademik destek.",bullets:["Vaka toplantilari.","Staj ve egitim programlari."]},
{id:"vizyon-misyon",title:"Vizyon / Misyon",summary:"Guvenli, etik ve erisilebilir saglik hizmeti.",bullets:["Vizyon: Bolgesel referans merkez.","Misyon: Hasta odakli tani ve tedavi."]},
{id:"kurum-bilgileri",title:"Kurum Bilgileri",summary:"Resmi iletisim ve bilgilendirme kayitlari.",bullets:["Cagri Merkezi: 444 0 540","E-Posta: destek@medeniyet.edu.tr"]},
{id:"anlasmali-kurumlar",title:"Anlasmali Kurumlar",summary:"Sigorta ve kurumsal saglik protokollari.",bullets:["Provizyon entegrasyonu.","Kurumsal check-up."]},
{id:"sosyal-sorumluluk",title:"Sosyal Sorumluluk Projeleri",summary:"Toplum sagligi ve farkindalik calismalari.",bullets:["Ilk yardim atolyeleri.","Erken tani seminerleri."]},
{id:"kalite-politikamiz",title:"Kalite Politikamiz",summary:"Hasta guvenligi ve enfeksiyon kontrolu.",bullets:["Cift kontrollu dogrulama.","Aylik kalite raporlamasi."]},
{id:"yayin-kurulu",title:"Web ve Yayin Kurulu",summary:"Dijital icerik denetimi.",bullets:["Uzman hekim onayi.","Guncel kaynakca."]}
];
function msExtractTitle(name){const m=(name||"").match(/^(Prof\. Dr\.|Doc\. Dr\.|Doç\. Dr\.|Op\. Dr\.|Uzm\. Dyt\.|Uzm\. Dr\.|Dyt\.|Dt\.)/i);return m?m[1]:"Uzm. Dr.";}
function msBuildAvatar(name){const clean=(name||"").replace(/^(Prof\. Dr\.|Doc\. Dr\.|Doç\. Dr\.|Op\. Dr\.|Uzm\. Dyt\.|Uzm\. Dr\.|Dyt\.|Dt\.)\s*/i,"").trim();const parts=clean.split(/\s+/).filter(Boolean);return(((parts[0]?.[0]||"")+(parts[parts.length-1]?.[0]||"")).toUpperCase()||"DR");}
const MS_DOCTORS=MS_DOCTOR_SEED.map((d,i)=>{
const docId=Number(d.docId||d.id||(101+i));
const clinicIndex=typeof d.clinicIndex==="number"?d.clinicIndex:0;
const clinic=MS_CLINICS[clinicIndex]||"";
const title=msExtractTitle(d.name);
const seniority=typeof d.seniority==="number"?d.seniority:5;
return{
id:String(docId),
docId,
clinicIndex,
seniority,
name:d.name,
title,
clinic,
phone:"444 0 540",
email:`dr${docId}@medeniyet.edu.tr`,
avatarText:msBuildAvatar(d.name),
story:`${clinic} biriminde ${seniority} yil kidemle gorev yapan ${d.name}.`,
graduation:"Tip Fakultesi",
specialty:`${clinic} Uzmanligi`,
experience:[{role:title,place:MS_HOSPITAL_NAME,period:`${seniority} Yil Kidem`}],
interests:[clinic,"Poliklinik Takibi"]
};
});
function msGetAllDoctors(){
  let stored=[];
  try{const raw=localStorage.getItem("ms_doctors_v4");stored=raw?JSON.parse(raw):[];}catch{stored=[];}
  if(!Array.isArray(stored)||stored.length===0)return MS_DOCTORS.slice();
  const byId=new Map(MS_DOCTORS.map(d=>[Number(d.docId),d]));
  const out=[];
  const seen=new Set();
  for(let i=0;i<stored.length;i++){
    const d=stored[i];
    if(!d)continue;
    const docId=Number(d.docId||d.id||(101+i));
    if(seen.has(docId))continue;
    seen.add(docId);
    const base=byId.get(docId)||{};
    const clinicIndex=typeof d.clinicIndex==="number"?d.clinicIndex:(typeof base.clinicIndex==="number"?base.clinicIndex:0);
    const clinic=MS_CLINICS[clinicIndex]||d.clinic||base.clinic||"";
    const name=d.name||base.name||"Hekim";
    const title=base.title||msExtractTitle(name);
    const seniority=typeof d.seniority==="number"?d.seniority:(typeof base.seniority==="number"?base.seniority:5);
    out.push({
      id:String(docId),
      docId,
      clinicIndex,
      seniority,
      name,
      title,
      clinic,
      phone:d.phone||base.phone||"444 0 540",
      email:d.email||base.email||`dr${docId}@medeniyet.edu.tr`,
      avatarText:base.avatarText||msBuildAvatar(name),
      story:base.story||`${clinic} biriminde ${seniority} yil kidemle gorev yapan ${name}.`,
      graduation:base.graduation||"Tip Fakultesi",
      specialty:base.specialty||`${clinic} Uzmanligi`,
      experience:base.experience||[{role:title,place:MS_HOSPITAL_NAME,period:`${seniority} Yil Kidem`}],
      interests:base.interests||[clinic,"Poliklinik Takibi"]
    });
  }
  for(let i=0;i<MS_DOCTORS.length;i++){
    const d=MS_DOCTORS[i];
    if(!seen.has(Number(d.docId)))out.push(d);
  }
  return out.sort((a,b)=>a.docId-b.docId);
}
