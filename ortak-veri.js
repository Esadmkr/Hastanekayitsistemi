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
const MS_SEED_AUTH={"admin":{"email":"admin@medeniyet.edu.tr","salt":"a1b2c3d4e5f60718293a4b5c6d7e8f90","hash":"d42325ab9a63d74aefb9a25fe7764276b07cf481edcf7d793c6909173ddf52e3"},"doctors":{"101":{"salt":"6be302d5a1b2c3d46be302d55e6f7a8b","hash":"49a2f5a2271abcc9145414bc95f38c7b545d46330cda15214a644aa7643deec7"},"102":{"salt":"0a1a7c86a1b2c3d40a1a7c865e6f7a8b","hash":"3ff709f9e09655ffd329e8351da842e931a12ad9589b0a34cfc753a958f9bfc9"},"103":{"salt":"a851f637a1b2c3d4a851f6375e6f7a8b","hash":"bd968145d6432232628fd2bd68a6886f1d76e86e1dcf681edcaa47776573ef18"},"104":{"salt":"46896fe8a1b2c3d446896fe85e6f7a8b","hash":"43ece2b313aa044f5e58c2fabe676fa05f60d94c0e7423b6bfe06b447673f982"},"105":{"salt":"e4c0e999a1b2c3d4e4c0e9995e6f7a8b","hash":"ccf744c657400328a9701a1ed083dbb973ed3b3a1406d88af07f6a1b2fa2c244"},"106":{"salt":"82f8634aa1b2c3d482f8634a5e6f7a8b","hash":"4cfd0ab1e7bcc9507291c000a273ec4d5063610dea4acc17b5ea0d3a61d9697b"},"107":{"salt":"212fdcfba1b2c3d4212fdcfb5e6f7a8b","hash":"daa26b470070038512731379b83b430a3013b3a635c827f14d821f74b2401525"},"108":{"salt":"bf6756aca1b2c3d4bf6756ac5e6f7a8b","hash":"d524ec89a1217bf9fc381cf90db0a3d83c2806313686af7adcc9bc0988710123"},"109":{"salt":"5d9ed05da1b2c3d45d9ed05d5e6f7a8b","hash":"e7282dacb8b70c96b4476638f6137e5a4fd3d269e01d852f6a039963acb3f657"},"110":{"salt":"fbd64a0ea1b2c3d4fbd64a0e5e6f7a8b","hash":"0eb46c8ad18bf847e5b8428882d417aa8032bdbd9b81d9313a74bfc894f234a9"},"111":{"salt":"9a0dc3bfa1b2c3d49a0dc3bf5e6f7a8b","hash":"d8ce581e9f872f74e95a873504ecb92ac278bde0a81d15b6d8ac23ebbe3d5d58"},"112":{"salt":"38453d70a1b2c3d438453d705e6f7a8b","hash":"a3477ea14472b1d206d91ed31f1ef3c4a187cd10f07b8cb8088ece5137a45119"},"113":{"salt":"d67cb721a1b2c3d4d67cb7215e6f7a8b","hash":"4a530c7889ab45eb999bd89ae40727e1c2d2b3045a7cee4a30d766b560fb6e87"},"114":{"salt":"74b430d2a1b2c3d474b430d25e6f7a8b","hash":"9994ea1d0e8a2df8ab3f52fca624ec091be35aa7390a9f0ee8f097d0d87b6ea2"},"115":{"salt":"12ebaa83a1b2c3d412ebaa835e6f7a8b","hash":"543b17620857b61932dac403ab01178061d25ae91441db44b992e7704134017c"},"116":{"salt":"b1232434a1b2c3d4b12324345e6f7a8b","hash":"3a9c14c977fc6457d93e6f65285fb1e8d2482e0520f062c77ac17391a118b335"},"117":{"salt":"4f5a9de5a1b2c3d44f5a9de55e6f7a8b","hash":"c728863127a2e25a2f2b6e021272f4a08df154c1dcc736514a70200ef5a4506d"},"118":{"salt":"ed921796a1b2c3d4ed9217965e6f7a8b","hash":"e134e16c4de239398583ccd6081dbadc623af44c76ac472daed6bc01a78b7d70"},"119":{"salt":"8bc99147a1b2c3d48bc991475e6f7a8b","hash":"51c7f96392c973a65aedf5cf2bdfd7dfdfa293b2fd41877da7182ab591b2907e"},"120":{"salt":"2a010af8a1b2c3d42a010af85e6f7a8b","hash":"433aa040ddccfe563efab0ea00c8e6a9fa2c6565c559effbb0ac4d0108bd61cc"},"121":{"salt":"c83884a9a1b2c3d4c83884a95e6f7a8b","hash":"51c5bc066535a53ea7ce5ed9fa46596ca6d9a2b86c910b80e9c5fd0377dad926"},"122":{"salt":"666ffe5aa1b2c3d4666ffe5a5e6f7a8b","hash":"e5f15468b34b99d83fb50270d263d528f2bef7bc00bfa615cd414a3d1742f06d"},"123":{"salt":"04a7780ba1b2c3d404a7780b5e6f7a8b","hash":"09a7e4551bf62e2d2ed1dca58e553c454ad40760057ce8e575c64cf0e669610c"},"124":{"salt":"a2def1bca1b2c3d4a2def1bc5e6f7a8b","hash":"df06a5ee3bedb9bea7432423a2e427eacd1fd410e70354877a91a5525670e7a3"},"125":{"salt":"41166b6da1b2c3d441166b6d5e6f7a8b","hash":"7fa55618a09a29c93afddf6ab6ba263abd0bc42d1442dd109fc69f234cffdee5"},"126":{"salt":"df4de51ea1b2c3d4df4de51e5e6f7a8b","hash":"8327abcd2e7adc7aa7b08c55c1895d3b577941771da6754051d38c40947f3c6f"},"127":{"salt":"7d855ecfa1b2c3d47d855ecf5e6f7a8b","hash":"6484010a25fb44c56d2b60d55feb6184bbc7df14b3248720a31fef270e1f9cab"},"128":{"salt":"1bbcd880a1b2c3d41bbcd8805e6f7a8b","hash":"79c90b2e2e05f416029c03026a53371d342b8499ce6543a601ccd3b225173018"},"129":{"salt":"b9f45231a1b2c3d4b9f452315e6f7a8b","hash":"fc29619e8442640907422c5fbe0de22e249fb6fc8dab2ef5ed5ed9cf2b7b13a7"},"130":{"salt":"582bcbe2a1b2c3d4582bcbe25e6f7a8b","hash":"05a6c79c2adb538cd3916c527c0cfdcd99745c011f9ce785724ff63655a71c02"},"131":{"salt":"f6634593a1b2c3d4f66345935e6f7a8b","hash":"18cb875f04c1a3af69c94a4d37f6fd5d1ce28c92c1bddf147dbc7f2a7c4a51c7"},"132":{"salt":"949abf44a1b2c3d4949abf445e6f7a8b","hash":"0769a6ac893fe935131108fbaf58f00c68376238f6b31b796618f681e1e0068c"},"133":{"salt":"32d238f5a1b2c3d432d238f55e6f7a8b","hash":"a166c8d7704421fe3977012f56d9a48b5fc38017ae1cbb2ef2c5efd3692e2b22"},"134":{"salt":"d109b2a6a1b2c3d4d109b2a65e6f7a8b","hash":"0603613b8bc7a8e77ae86033d8f5e785880e6b69f33fefeef229038eb7f9d7de"},"135":{"salt":"6f412c57a1b2c3d46f412c575e6f7a8b","hash":"ec53b6c0c505838f62cee2b50b0c7ed7a1109825e18343bef7c5235c1d7cc3cf"},"136":{"salt":"0d78a608a1b2c3d40d78a6085e6f7a8b","hash":"72f10ca4250e5ad25c10653538a054edc86468f411f9d82dda125940cad80705"},"137":{"salt":"abb01fb9a1b2c3d4abb01fb95e6f7a8b","hash":"1bedb172c3868f61a67cd13fea69d3000a28fe991db451f3b6fa08ed27110397"},"138":{"salt":"49e7996aa1b2c3d449e7996a5e6f7a8b","hash":"7971cc1c34d22062ea17d0910683f94040accc73ed96adfc9dd968a2ed165294"},"139":{"salt":"e81f131ba1b2c3d4e81f131b5e6f7a8b","hash":"bbcd7cabf2c86075dd124d9735533dabf90bfdcb92620e6032a392d1776d55d0"},"140":{"salt":"86568ccca1b2c3d486568ccc5e6f7a8b","hash":"8d5a5c21460b841c7f867b498488fb8a399ef7b7f25511f15f0c206bbf9488bc"},"141":{"salt":"248e067da1b2c3d4248e067d5e6f7a8b","hash":"d988c42a786f349f603a13d8efb56848295db241e095a27326084ae82d355cfe"},"142":{"salt":"c2c5802ea1b2c3d4c2c5802e5e6f7a8b","hash":"5c687e12a667cea82f8d4123670453b64aa51be9f49b279dee0ea23ebce35e78"},"143":{"salt":"60fcf9dfa1b2c3d460fcf9df5e6f7a8b","hash":"92da2756afd04af8ee33b3069053808ce89f8588c5841f25e2f23385eff2f472"},"144":{"salt":"ff347390a1b2c3d4ff3473905e6f7a8b","hash":"af430e66f4b5a0be2a62d3e4c2bea15c6ab20c2788ec30f0b5ae932974377793"},"145":{"salt":"9d6bed41a1b2c3d49d6bed415e6f7a8b","hash":"2d7148c525933f6dfc6c0c9bc548ed43d135a73d1f49959d506c8a1a849533c7"},"146":{"salt":"3ba366f2a1b2c3d43ba366f25e6f7a8b","hash":"a648805305152dad2abb9e2c572cc0e5501d6aa7e1b3670b4a5d53812b10c236"},"147":{"salt":"d9dae0a3a1b2c3d4d9dae0a35e6f7a8b","hash":"083b7d2ce87a0af07c3b8d0fac3de133691dde65a02ac6148a2a41fcf1ea0c40"},"148":{"salt":"78125a54a1b2c3d478125a545e6f7a8b","hash":"93c03bedffe10f05336c60f69d2a20f2024848fc0fc2b178a65892cecf5821db"},"149":{"salt":"1649d405a1b2c3d41649d4055e6f7a8b","hash":"bb0cb77e5caea08d54f52b57a86c05473ecc8cbe42467489d1beb4a08653ef9d"}}};
