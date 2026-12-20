const MS_CLINICS=[
  "Agiz ve Dis Hastaliklari",
  "Anesteziyoloji ve Reanimasyon",
  "Beslenme ve Diyetetik",
  "Beyin ve Sinir Cerrahisi",
  "Cocuk Cerrahisi",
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

const MS_DOCTORS=[
  {docId:101,name:"Dt. Selin Aydin",clinicIndex:0,seniority:6,email:"dr101@medeniyet.edu.tr"},
  {docId:102,name:"Prof. Dr. Kerem Yildiz",clinicIndex:0,seniority:18,email:"dr102@medeniyet.edu.tr"},
  {docId:103,name:"Uzm. Dr. Burak Kaya",clinicIndex:1,seniority:9,email:"dr103@medeniyet.edu.tr"},
  {docId:104,name:"Doc. Dr. Deniz Arslan",clinicIndex:1,seniority:15,email:"dr104@medeniyet.edu.tr"},
  {docId:105,name:"Dyt. Elif Celik",clinicIndex:2,seniority:4,email:"dr105@medeniyet.edu.tr"},
  {docId:106,name:"Uzm. Dyt. Mert Ozturk",clinicIndex:2,seniority:11,email:"dr106@medeniyet.edu.tr"},
  {docId:107,name:"Op. Dr. Hakan Demir",clinicIndex:3,seniority:8,email:"dr107@medeniyet.edu.tr"},
  {docId:108,name:"Prof. Dr. Ahmet Yilmaz",clinicIndex:3,seniority:24,email:"dr108@medeniyet.edu.tr"},
  {docId:109,name:"Doc. Dr. Ece Sahin",clinicIndex:3,seniority:16,email:"dr109@medeniyet.edu.tr"},
  {docId:110,name:"Op. Dr. Emre Koc",clinicIndex:4,seniority:10,email:"dr110@medeniyet.edu.tr"},
  {docId:111,name:"Prof. Dr. Zeynep Aksoy",clinicIndex:4,seniority:21,email:"dr111@medeniyet.edu.tr"},
  {docId:112,name:"Uzm. Dr. Ayse Kurt",clinicIndex:5,seniority:7,email:"dr112@medeniyet.edu.tr"},
  {docId:113,name:"Prof. Dr. Mustafa Ozkan",clinicIndex:5,seniority:22,email:"dr113@medeniyet.edu.tr"},
  {docId:114,name:"Doc. Dr. Gizem Yilmaz",clinicIndex:5,seniority:13,email:"dr114@medeniyet.edu.tr"},
  {docId:115,name:"Uzm. Dr. Ali Vural",clinicIndex:6,seniority:5,email:"dr115@medeniyet.edu.tr"},
  {docId:116,name:"Prof. Dr. Fatma Karahan",clinicIndex:6,seniority:20,email:"dr116@medeniyet.edu.tr"},
  {docId:117,name:"Doc. Dr. Onur Tas",clinicIndex:6,seniority:14,email:"dr117@medeniyet.edu.tr"},
  {docId:118,name:"Uzm. Dr. Ceren Bulut",clinicIndex:7,seniority:6,email:"dr118@medeniyet.edu.tr"},
  {docId:119,name:"Doc. Dr. Serkan Dogan",clinicIndex:7,seniority:15,email:"dr119@medeniyet.edu.tr"},
  {docId:120,name:"Uzm. Dr. Tuba Erdem",clinicIndex:8,seniority:8,email:"dr120@medeniyet.edu.tr"},
  {docId:121,name:"Prof. Dr. Ismail Keskin",clinicIndex:8,seniority:19,email:"dr121@medeniyet.edu.tr"},
  {docId:122,name:"Uzm. Dr. Melis Acar",clinicIndex:9,seniority:7,email:"dr122@medeniyet.edu.tr"},
  {docId:123,name:"Prof. Dr. Kemal Polat",clinicIndex:9,seniority:23,email:"dr123@medeniyet.edu.tr"},
  {docId:124,name:"Uzm. Dr. Sinan Cetin",clinicIndex:10,seniority:9,email:"dr124@medeniyet.edu.tr"},
  {docId:125,name:"Doc. Dr. Pinar Yavuz",clinicIndex:10,seniority:14,email:"dr125@medeniyet.edu.tr"},
  {docId:126,name:"Op. Dr. Volkan Tekin",clinicIndex:11,seniority:11,email:"dr126@medeniyet.edu.tr"},
  {docId:127,name:"Prof. Dr. Hasan Bozkurt",clinicIndex:11,seniority:25,email:"dr127@medeniyet.edu.tr"},
  {docId:128,name:"Doc. Dr. Esra Kaplan",clinicIndex:11,seniority:17,email:"dr128@medeniyet.edu.tr"},
  {docId:129,name:"Uzm. Dr. Gamze Tuncer",clinicIndex:12,seniority:6,email:"dr129@medeniyet.edu.tr"},
  {docId:130,name:"Prof. Dr. Omer Faruk Sen",clinicIndex:12,seniority:18,email:"dr130@medeniyet.edu.tr"},
  {docId:131,name:"Op. Dr. Berkay Yalcin",clinicIndex:13,seniority:8,email:"dr131@medeniyet.edu.tr"},
  {docId:132,name:"Prof. Dr. Nilufer Uysal",clinicIndex:13,seniority:21,email:"dr132@medeniyet.edu.tr"},
  {docId:133,name:"Doc. Dr. Kaan Gunes",clinicIndex:13,seniority:12,email:"dr133@medeniyet.edu.tr"},
  {docId:134,name:"Op. Dr. Derya Korkmaz",clinicIndex:14,seniority:10,email:"dr134@medeniyet.edu.tr"},
  {docId:135,name:"Prof. Dr. Sibel Ozdemir",clinicIndex:14,seniority:22,email:"dr135@medeniyet.edu.tr"},
  {docId:136,name:"Uzm. Dr. Tarik Avci",clinicIndex:15,seniority:7,email:"dr136@medeniyet.edu.tr"},
  {docId:137,name:"Prof. Dr. Mehmet Eren",clinicIndex:15,seniority:26,email:"dr137@medeniyet.edu.tr"},
  {docId:138,name:"Doc. Dr. Busra Cinar",clinicIndex:15,seniority:15,email:"dr138@medeniyet.edu.tr"},
  {docId:139,name:"Op. Dr. Yunus Emre Kilic",clinicIndex:16,seniority:9,email:"dr139@medeniyet.edu.tr"},
  {docId:140,name:"Prof. Dr. Levent Sari",clinicIndex:16,seniority:19,email:"dr140@medeniyet.edu.tr"},
  {docId:141,name:"Uzm. Dr. Irem Ak",clinicIndex:17,seniority:5,email:"dr141@medeniyet.edu.tr"},
  {docId:142,name:"Prof. Dr. Cengizhan Kara",clinicIndex:17,seniority:20,email:"dr142@medeniyet.edu.tr"},
  {docId:143,name:"Op. Dr. Gokhan Yuksel",clinicIndex:18,seniority:10,email:"dr143@medeniyet.edu.tr"},
  {docId:144,name:"Prof. Dr. Erhan Yildirim",clinicIndex:18,seniority:23,email:"dr144@medeniyet.edu.tr"},
  {docId:145,name:"Doc. Dr. Ugur Aslan",clinicIndex:18,seniority:16,email:"dr145@medeniyet.edu.tr"},
  {docId:146,name:"Op. Dr. Nazli Soylu",clinicIndex:19,seniority:8,email:"dr146@medeniyet.edu.tr"},
  {docId:147,name:"Prof. Dr. Koray Bayrak",clinicIndex:19,seniority:17,email:"dr147@medeniyet.edu.tr"},
  {docId:148,name:"Op. Dr. Furkan Duman",clinicIndex:20,seniority:6,email:"dr148@medeniyet.edu.tr"},
  {docId:149,name:"Prof. Dr. Orhan Guler",clinicIndex:20,seniority:21,email:"dr149@medeniyet.edu.tr"}
];

const MS_CLINIC_IMAGES={
  0:"img/images.jpeg",
  4:"img/cocuk-cerrahisi-5db5605d137bf.jpg",
  6:"img/images (1).jpeg",
  11:"img/images (5).jpeg",
  13:"img/images (2).jpeg",
  15:"img/images.webp",
  17:"img/images (3).jpeg",
  18:"img/images (4).jpeg"
};

const MS_FEATURED_CLINICS=[
  {idx:0,img:MS_CLINIC_IMAGES[0]},
  {idx:6,img:MS_CLINIC_IMAGES[6]},
  {idx:13,img:MS_CLINIC_IMAGES[13]},
  {idx:15,img:MS_CLINIC_IMAGES[15]},
  {idx:17,img:MS_CLINIC_IMAGES[17]},
  {idx:18,img:MS_CLINIC_IMAGES[18]},
  {idx:4,img:MS_CLINIC_IMAGES[4]},
  {idx:11,img:MS_CLINIC_IMAGES[11]}
];

const MS_DOCTOR_PROFILES={
  "Prof. Dr. Ahmet Tiryaki":{
    graduation:"Hacettepe Universitesi Tip Fakultesi (1996)",
    residency:"Hacettepe Universitesi Tip Fakultesi · Psikiyatri (2001)",
    experience:[
      "Karadeniz Teknik Universitesi Tip Fakultesi (Docent, 2011-2017)",
      "Karadeniz Teknik Universitesi Tip Fakultesi (Yardimci Docent, 2004-2011)",
      "Baskent Universitesi Konya Hastanesi (Uzman Dr., 2002-2003)",
      "Balikli Rum Hastanesi, Istanbul (Uzman Dr., 2002-2003)",
      "Ozel Bilgi Tip Merkezi, Ankara (Uzman Dr., 2002-2003)",
      "Hacettepe Universitesi Tip Fakultesi (Ars. Gor. Dr., 1996-2001)"
    ],
    interests:[
      "Sizofreni ve psikotik bozukluklar",
      "Bipolar bozukluklar ve duygudurum bozukluklari",
      "Obsesif kompulsif bozukluk (OKB)",
      "Anksiyete bozukluklari (Panik, YAB, Sosyal Kaygi)",
      "Yetiskin DEHB",
      "Yasli ruh sagligi"
    ]
  }
};

function msGetDoctorProfile(doc){
  if(MS_DOCTOR_PROFILES[doc.name])return MS_DOCTOR_PROFILES[doc.name];
  const faculties=[
    "Istanbul Universitesi Tip Fakultesi",
    "Hacettepe Universitesi Tip Fakultesi",
    "Ankara Universitesi Tip Fakultesi",
    "Ege Universitesi Tip Fakultesi",
    "Marmara Universitesi Tip Fakultesi"
  ];
  const sen=Number(doc.seniority)||10;
  const grad=Math.max(1986,2026-sen-6);
  const spec=grad+5;
  const fac=faculties[(Number(doc.docId)||sen)%faculties.length];
  const dept=doc.clinic||MS_CLINICS[doc.clinicIndex]||"Tibbi Birim";
  return{
    graduation:`${fac} (${grad})`,
    residency:`${dept} Uzmanlik Egitimi (${spec})`,
    experience:[
      `Medeniyet Saglik Hastanesi · ${dept} (${sen} Yil Kidem)`,
      `Egitim ve Arastirma Hastanesi · ${dept} Poliklinigi`
    ],
    interests:[
      `${dept} tani ve poliklinik takibi`,
      "Koruyucu hekimlik ve erken mudahale",
      "Kronik olgularda kontrol planlamasi"
    ]
  };
}

function msEncodeAssetPath(file){
  const clean=String(file||"").replace(/^(\.\/|assets\/|img\/)/i,"");
  return encodeURI("img/"+clean);
}