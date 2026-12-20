(function(){
  const css=`
.ms-burger{display:none;flex-direction:column;justify-content:center;gap:5px;width:42px;height:42px;border-radius:10px;border:1.5px solid #cbd5e1;background:#fff;cursor:pointer;padding:8px;align-items:center;}
.ms-burger span{display:block;width:22px;height:2.5px;background:#0b2545;border-radius:2px;transition:transform .2s,opacity .2s;}
.ms-drawer-backdrop{position:fixed;inset:0;background:rgba(11,37,69,.45);z-index:120;display:none;}
.ms-drawer-backdrop.open{display:block;}
.ms-drawer{position:fixed;top:0;right:0;width:min(380px,92vw);height:100vh;background:#f8fcfd;z-index:130;transform:translateX(100%);transition:transform .24s ease;display:flex;flex-direction:column;box-shadow:-12px 0 32px rgba(11,37,69,.18);overflow-y:auto;}
.ms-drawer.open{transform:translateX(0);}
.ms-drawer-head{display:flex;justify-content:space-between;align-items:center;padding:14px 18px;background:#fff;border-bottom:1px solid #d4eaee;position:sticky;top:0;z-index:2;}
.ms-drawer-close{width:36px;height:36px;border-radius:9px;border:1px solid #d4eaee;background:#ecfeff;color:#0e7490;font-size:1.2rem;font-weight:800;cursor:pointer;}
.ms-drawer-search-wrap{position:relative;margin:14px 16px;}
.ms-drawer-search{display:flex;align-items:center;gap:8px;background:#fff;border:1.5px solid #cfe7ec;border-radius:14px;padding:8px 10px 8px 14px;}
.ms-drawer-search input{flex:1;border:none;background:transparent;font-size:.95rem;outline:none;color:#0f2933;}
.ms-drawer-search button{width:38px;height:38px;border-radius:10px;border:none;background:#ecfeff;color:#0e7490;font-weight:800;font-size:1.1rem;cursor:pointer;}
.ms-drawer-ac{position:absolute;top:calc(100% + 4px);left:0;right:0;background:#fff;border:1px solid #cfe7ec;border-radius:10px;box-shadow:0 8px 20px rgba(11,37,69,.14);z-index:20;max-height:170px;overflow-y:auto;padding:3px;display:none;}
.ms-drawer-ac.open{display:block;}
.ms-drawer-ac-item{padding:6px 10px;border-radius:7px;cursor:pointer;display:flex;justify-content:space-between;align-items:center;gap:8px;font-size:.82rem;color:#0b2545;}
.ms-drawer-ac-item:hover,.ms-drawer-ac-item.active{background:#ecfeff;}
.ms-drawer-list{display:flex;flex-direction:column;padding:0 8px 24px;}
.ms-drawer-item{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:14px 12px;border-bottom:1px solid #e2eff2;text-decoration:none;color:#0b2545;font-weight:700;font-size:1rem;cursor:pointer;background:transparent;border-left:none;border-right:none;border-top:none;width:100%;text-align:left;}
.ms-drawer-item:hover{background:#ecfeff;}
.ms-drawer-left{display:flex;align-items:center;gap:12px;}
.ms-drawer-ico{width:40px;height:40px;border-radius:12px;background:#ecfeff;color:#0891b2;display:flex;align-items:center;justify-content:center;font-size:1.1rem;flex-shrink:0;}
.ms-drawer-sub{display:none;flex-direction:column;background:#fff;border-bottom:1px solid #e2eff2;padding:6px 12px 10px 64px;gap:6px;}
.ms-drawer-sub.open{display:flex;}
.ms-drawer-sub a,.ms-drawer-sub button{text-decoration:none;color:#0e7490;font-weight:600;font-size:.92rem;padding:6px 0;background:none;border:none;text-align:left;cursor:pointer;}
@media (max-width:960px){
  .nav-links{display:none!important;}
  .ms-burger{display:flex;}
}
`;
  const style=document.createElement("style");
  style.textContent=css;
  document.head.appendChild(style);

  const navbarInner=document.querySelector(".navbar-inner");
  if(!navbarInner)return;

  const burger=document.createElement("button");
  burger.type="button";
  burger.className="ms-burger";
  burger.setAttribute("aria-label","Menü");
  burger.innerHTML="<span></span><span></span><span></span>";

  const actions=navbarInner.querySelector("div:last-child");
  if(actions)actions.appendChild(burger);
  else navbarInner.appendChild(burger);

  const backdrop=document.createElement("div");
  backdrop.className="ms-drawer-backdrop";

  const drawer=document.createElement("aside");
  drawer.className="ms-drawer";
  drawer.innerHTML=`
    <div class="ms-drawer-head">
      <strong>Medeniyet Sağlık</strong>
      <button type="button" class="ms-drawer-close" aria-label="Kapat">✕</button>
    </div>
    <div class="ms-drawer-search-wrap">
      <div class="ms-drawer-search">
        <span>🔍</span>
        <input type="search" id="msDrawerSearchInput" autocomplete="off" placeholder="Hastane, doktor, birim ara..."/>
        <button type="button" id="msDrawerSearchBtn">›</button>
      </div>
      <div class="ms-drawer-ac" id="msDrawerAc"></div>
    </div>
    <div class="ms-drawer-list">
      <button type="button" class="ms-drawer-item" data-toggle="sub-birim">
        <span class="ms-drawer-left"><span class="ms-drawer-ico">🩺</span><span>Tıbbi Birimler</span></span>
        <span>⌄</span>
      </button>
      <div class="ms-drawer-sub" id="sub-birim">
        <a href="index.html" data-view="wizard">E-Randevu Sihirbazı</a>
        <a href="e-randevu.html">E-Randevu Sayfası</a>
      </div>
      <a class="ms-drawer-item" href="hekimlerimiz.html">
        <span class="ms-drawer-left"><span class="ms-drawer-ico">👨‍⚕️</span><span>Hekimlerimiz</span></span>
        <span>›</span>
      </a>
      <a class="ms-drawer-item" href="kurumsal.html">
        <span class="ms-drawer-left"><span class="ms-drawer-ico">🏥</span><span>Kurumsal</span></span>
        <span>›</span>
      </a>
      <button type="button" class="ms-drawer-item" data-toggle="sub-islemler">
        <span class="ms-drawer-left"><span class="ms-drawer-ico">📋</span><span>Randevu & Kuyruk</span></span>
        <span>⌄</span>
      </button>
      <div class="ms-drawer-sub" id="sub-islemler">
        <a href="index.html" data-view="appointments">Randevularım</a>
        <a href="index.html" data-view="patients">Hastalar</a>
        <a href="index.html" data-view="queue">Kuyruk</a>
        <a href="index.html" data-view="route">Hastane Rotası</a>
      </div>
    </div>
  `;

  document.body.appendChild(backdrop);
  document.body.appendChild(drawer);

  const closeDrawer=()=>{drawer.classList.remove("open");backdrop.classList.remove("open");document.getElementById("msDrawerAc")?.classList.remove("open");};
  const openDrawer=()=>{drawer.classList.add("open");backdrop.classList.add("open");};

  burger.addEventListener("click",()=>drawer.classList.contains("open")?closeDrawer():openDrawer());
  backdrop.addEventListener("click",closeDrawer);
  drawer.querySelector(".ms-drawer-close").addEventListener("click",closeDrawer);

  drawer.querySelectorAll("[data-toggle]").forEach(btn=>{
    btn.addEventListener("click",()=>{
      const sub=document.getElementById(btn.dataset.toggle);
      if(sub)sub.classList.toggle("open");
    });
  });

  const buildFallbackSuggestions=(q)=>{
    const s=(q||"").trim().toLowerCase();
    if(s.length<2)return[];
    const clinics=(typeof MS_CLINICS!=="undefined"?MS_CLINICS:[]).map((c,i)=>({label:c,type:"Birim",href:`index.html?clinicIndex=${i}&step=2`}));
    const docs=(typeof MS_DOCTORS!=="undefined"?MS_DOCTORS:[]).map(d=>({label:d.name,type:"Hekim",href:`index.html?clinicIndex=${d.clinicIndex}&doctor=${encodeURIComponent(d.name)}&step=3`}));
    return [...clinics,...docs].filter(x=>x.label.toLowerCase().includes(s)).slice(0,5);
  };

  const renderDrawerAc=()=>{
    const inp=document.getElementById("msDrawerSearchInput");
    const ac=document.getElementById("msDrawerAc");
    if(!inp||!ac)return;
    const list=buildFallbackSuggestions(inp.value);
    if(!list.length){ac.classList.remove("open");ac.innerHTML="";return;}
    ac.classList.add("open");
    ac.innerHTML=list.map((it,idx)=>`<div class="ms-drawer-ac-item${idx===0?" active":""}"><span>${it.label}</span><span>${it.type}</span></div>`).join("");
    ac.querySelectorAll(".ms-drawer-ac-item").forEach((el,idx)=>{
      el.addEventListener("mousedown",e=>{
        e.preventDefault();
        inp.value=list[idx].label;
        closeDrawer();
        location.href=list[idx].href;
      });
    });
  };

  const runDrawerSearch=()=>{
    const val=(document.getElementById("msDrawerSearchInput")?.value||"").trim();
    const topInput=document.getElementById("globalSearchInput");
    if(topInput){
      topInput.value=val;
      if(typeof window.runSearch==="function")window.runSearch();
      closeDrawer();
    }else if(val){
      const match=buildFallbackSuggestions(val)[0];
      location.href=match?match.href:"hekimlerimiz.html?q="+encodeURIComponent(val);
    }
  };

  const drawerInput=document.getElementById("msDrawerSearchInput");
  drawerInput.addEventListener("input",renderDrawerAc);
  document.getElementById("msDrawerSearchBtn").addEventListener("click",runDrawerSearch);
  drawerInput.addEventListener("keydown",e=>{
    const ac=document.getElementById("msDrawerAc");
    const items=ac?Array.from(ac.querySelectorAll(".ms-drawer-ac-item")):[];
    const cur=items.findIndex(x=>x.classList.contains("active"));
    if(e.key==="ArrowDown"&&items.length){e.preventDefault();const next=(cur+1)%items.length;items.forEach((x,i)=>x.classList.toggle("active",i===next));return;}
    if(e.key==="ArrowUp"&&items.length){e.preventDefault();const prev=(cur-1+items.length)%items.length;items.forEach((x,i)=>x.classList.toggle("active",i===prev));return;}
    if(e.key==="Enter"){
      e.preventDefault();
      if(ac&&ac.classList.contains("open")&&items[Math.max(cur,0)])items[Math.max(cur,0)].dispatchEvent(new MouseEvent("mousedown",{bubbles:true}));
      else runDrawerSearch();
    }
  });

  drawer.querySelectorAll("[data-view]").forEach(a=>{
    a.addEventListener("click",e=>{
      if(typeof window.switchView==="function"&&document.getElementById("view-"+a.dataset.view)){
        e.preventDefault();
        closeDrawer();
        window.switchView(a.dataset.view);
      }
    });
  });

  document.addEventListener("keydown",e=>{
    if(e.key==="Escape"){closeDrawer();document.getElementById("globalAutocomplete")?.classList.add("hidden");}
    if(e.key!=="Enter")return;
    const t=e.target;
    if(!t||t.tagName==="TEXTAREA"||t.id==="msDrawerSearchInput")return;

    const ac=document.getElementById("globalAutocomplete");
    if(t.id==="globalSearchInput"&&ac&&!ac.classList.contains("hidden")){
      const items=Array.from(ac.querySelectorAll(".autocomplete-item"));
      const active=ac.querySelector(".autocomplete-item.active")||items[0];
      if(active){e.preventDefault();active.dispatchEvent(new MouseEvent("mousedown",{bubbles:true}));return;}
    }
    const authModal=document.getElementById("authModal");
    if(authModal&&!authModal.classList.contains("hidden")&&typeof window.submitLogin==="function"){
      e.preventDefault();window.submitLogin();return;
    }
    if(t.id==="globalSearchInput"&&typeof window.runSearch==="function"){
      e.preventDefault();window.runSearch();return;
    }
    if((t.id==="qTc"||t.id==="qName")&&typeof window.enqueueWaiting==="function"){
      e.preventDefault();window.enqueueWaiting();return;
    }
    if((t.id==="newDocName"||t.id==="newDocEmail")&&typeof window.addDoctorByAdmin==="function"){
      e.preventDefault();window.addDoctorByAdmin();return;
    }
    if(t.tagName==="INPUT"||t.tagName==="SELECT"){
      const form=t.closest("form");
      if(form){
        const submitBtn=form.querySelector('button[type="submit"],.btn-cyan,.btn-navy');
        if(submitBtn){e.preventDefault();submitBtn.click();return;}
      }
    }
    const wizard=document.getElementById("view-wizard");
    if(wizard&&!wizard.classList.contains("hidden")&&t.tagName!=="INPUT"&&t.tagName!=="SELECT"&&typeof window.nextStep==="function"){
      e.preventDefault();window.nextStep();
    }
  });
})();