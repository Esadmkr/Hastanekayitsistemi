(function () {
  const topbarInner = document.querySelector(".topbar-inner");
  const navbarInner = document.querySelector(".navbar-inner");
  if (!navbarInner) return;

  const navbarEl = navbarInner.closest(".navbar") || document.querySelector(".navbar");
  const navLinksEl = navbarInner.querySelector(".nav-links");
  const LOGO_SRC = "img/logo-medeniyet.jpg";

  // Üst menüdeki Hasta Bilgisi ve Hastane Rotası bağlantılarından olası kilit ikonunu temizle
  ["#nav-patientInfo", "#nav-route"].forEach((sel) => {
    const el = navLinksEl?.querySelector(sel);
    if (el && el.textContent.includes("🔒")) {
      el.textContent = el.textContent.replace(/\s*🔒\s*/g, " ").replace(/\s+/g, " ").trim();
    }
  });

  const getActiveSession = () => {
    try {
      const st = JSON.parse(localStorage.getItem("ms_session_v4") || "null");
      if (st && st.role && Number(st.exp) > Date.now()) return st;
    } catch (e) {}
    return null;
  };

  const applyHtmlRole = (st) => {
    const r = st && (st.role === "admin" || st.role === "doctor" || st.role === "user") ? st.role : "guest";
    document.documentElement.setAttribute("data-ms-role", r);
    return r;
  };

  if (!document.getElementById("ms-nav-enhanced-style")) {
    const st = document.createElement("style");
    st.id = "ms-nav-enhanced-style";
    st.textContent =
      ".topbar,.topbar-inner,.topbar-right,.topbar-auth-slot,.navbar,.navbar-inner,.nav-links,.cta-group{overflow:visible!important;}" +
      ".navbar{position:sticky;top:0;z-index:900;}" +
      ".nav-dropdown{position:relative;z-index:910;}" +
      ".nav-dropdown-menu{z-index:960;}" +
      ".ms-drawer-backdrop{z-index:1040!important;}" +
      ".ms-drawer{z-index:1050!important;}" +
      ".brand-logo-frame{width:84px;height:48px;overflow:hidden;display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;}" +
      ".brand-logo-frame img{width:96px;height:96px;max-width:none;object-fit:contain;display:block;mix-blend-mode:multiply;}" +
      ".brand-fallback{display:none;align-items:center;gap:8px;font-weight:800;color:#0b2545;}" +
      ".brand-fallback span{color:#0e7490;}" +
      ".ms-drawer-brand{display:inline-flex;align-items:center;gap:8px;}" +
      ".ms-drawer-logo-frame{width:76px;height:44px;overflow:hidden;display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;}" +
      ".ms-drawer-logo-frame img{width:88px;height:88px;max-width:none;object-fit:contain;display:block;mix-blend-mode:multiply;}" +
      "html[data-ms-role='guest'] #userAccountMenu,html[data-ms-role='guest'] [data-role='auth-only']{display:none!important;}" +
      "html:not([data-ms-role='guest']) #loginOpenBtn{display:none!important;}" +
      "html:not([data-ms-role='doctor']):not([data-ms-role='admin']) [data-role='staff']," +
      "html:not([data-ms-role='doctor']):not([data-ms-role='admin']) #nav-patientsDropdownItem," +
      "html:not([data-ms-role='doctor']):not([data-ms-role='admin']) #tabBtnPatients," +
      "html:not([data-ms-role='doctor']):not([data-ms-role='admin']) #patientTabPatients," +
      "html:not([data-ms-role='doctor']):not([data-ms-role='admin']) #msDrawerPatientsItem{display:none!important;visibility:hidden!important;pointer-events:none!important;}" +
      "html:not([data-ms-role='doctor']) [data-role='doctor-only']{display:none!important;}" +
      "html[data-ms-role='doctor'] .patient-book-only," +
      "html[data-ms-role='doctor'] #nav-patientInfoGroup," +
      "html[data-ms-role='doctor'] #msDrawerPatientGroup{display:none!important;}" +
      /* Yalnızca yönetici oturumuna izole edilmiş masaüstü navbar kuralları */
      "@media (min-width:1281px){" +
        "html[data-ms-role='admin'] .navbar .container{width:97%;max-width:1600px;}" +
        "html[data-ms-role='admin'] .navbar-inner{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:nowrap;min-height:66px;}" +
        "html[data-ms-role='admin'] .navbar .brand{flex:0 0 auto;margin-right:2px;}" +
        "html[data-ms-role='admin'] .navbar .brand-logo-frame{width:72px;height:44px;}" +
        "html[data-ms-role='admin'] .navbar .brand-logo-frame img{width:82px;height:82px;}" +
        "html[data-ms-role='admin'] .navbar .nav-links{flex:1 1 auto;min-width:0;display:flex;align-items:center;justify-content:flex-start;gap:clamp(4px,0.55vw,11px);flex-wrap:nowrap;}" +
        "html[data-ms-role='admin'] .navbar .nav-links > a," +
        "html[data-ms-role='admin'] .navbar .nav-dropdown > .nav-trigger{white-space:nowrap;flex:0 0 auto;font-size:clamp(.76rem,0.81vw,.84rem);padding:7px clamp(5px,0.52vw,10px);line-height:1.2;}" +
        "html[data-ms-role='admin'] .navbar .nav-dropdown{flex:0 0 auto;}" +
        "html[data-ms-role='admin'] .navbar .cta-group{flex:0 0 auto;display:flex;align-items:center;gap:6px;margin-left:4px;position:relative;z-index:5;}" +
        "html[data-ms-role='admin'] .navbar .nav-e-group{display:flex;align-items:center;gap:6px;flex-wrap:nowrap;}" +
        "html[data-ms-role='admin'] .navbar .nav-e-btn{white-space:nowrap;flex:0 0 auto;padding:7px clamp(8px,0.65vw,11px);font-size:clamp(.75rem,0.8vw,.82rem);line-height:1.15;}" +
        "html[data-ms-role='admin'] .navbar.ms-admin-compact .navbar-inner{gap:8px;}" +
        "html[data-ms-role='admin'] .navbar.ms-admin-compact .nav-links{gap:4px;}" +
        "html[data-ms-role='admin'] .navbar.ms-admin-compact .nav-links > a," +
        "html[data-ms-role='admin'] .navbar.ms-admin-compact .nav-dropdown > .nav-trigger{font-size:.75rem;padding:6px 6px;}" +
        "html[data-ms-role='admin'] .navbar.ms-admin-compact .nav-e-group{gap:5px;}" +
        "html[data-ms-role='admin'] .navbar.ms-admin-compact .nav-e-btn{font-size:.74rem;padding:6px 8px;}" +
        "html[data-ms-role='admin'] .navbar.ms-admin-wrap .navbar-inner{flex-wrap:wrap;row-gap:8px;padding-top:8px;padding-bottom:8px;align-items:center;}" +
        "html[data-ms-role='admin'] .navbar.ms-admin-wrap .nav-links{flex:1 1 640px;flex-wrap:wrap;row-gap:5px;column-gap:8px;}" +
        "html[data-ms-role='admin'] .navbar.ms-admin-wrap .cta-group{margin-left:auto;}" +
      "}" +
      "@media (max-width:1280px){" +
        "html[data-ms-role='admin'] .navbar .cta-group{gap:6px;}" +
        "html[data-ms-role='admin'] .navbar .ms-quick-btn{white-space:nowrap;}" +
      "}" +
      ".ms-drawer-group{display:flex;flex-direction:column;gap:4px;}" +
      ".ms-drawer-group-btn{width:100%;display:flex;align-items:center;justify-content:space-between;background:transparent;border:none;text-align:left;cursor:pointer;font-family:inherit;font-size:inherit;color:inherit;}" +
      ".ms-drawer-group-btn .ms-caret{transition:transform .18s ease;font-size:.82rem;color:#0891b2;}" +
      ".ms-drawer-group.open .ms-drawer-group-btn .ms-caret{transform:rotate(180deg);}" +
      ".ms-drawer-sublist{display:none;flex-direction:column;gap:3px;padding:2px 0 6px 14px;border-left:2px solid #cffafe;margin-left:10px;}" +
      ".ms-drawer-group.open .ms-drawer-sublist{display:flex;}" +
      ".ms-drawer-subitem{display:block;padding:8px 12px;border-radius:8px;color:#0b2545;text-decoration:none;font-size:.86rem;font-weight:600;transition:background .15s ease,color .15s ease;}" +
      ".ms-drawer-subitem:hover,.ms-drawer-subitem.active{background:#ecfeff;color:#0e7490;}";
    document.head.appendChild(st);
  }

  // Alt sayfalarda navbar logosu metin halindeyse otomatik görsel logoyla eşitle
  const brandEl = navbarInner.querySelector(".brand");
  if (brandEl && !brandEl.querySelector(".brand-logo-frame")) {
    brandEl.innerHTML =
      '<span class="brand-logo-frame">' +
        '<img src="' + LOGO_SRC + '" alt="Medeniyet Hastanesi" onerror="this.parentElement.style.display=\'none\';this.parentElement.nextElementSibling.style.display=\'inline-flex\';"/>' +
      "</span>" +
      '<span class="brand-fallback"><span class="brand-mark">+</span>Medeniyet <span>Sağlık</span></span>';
  }

  // Alt sayfalarda ortak footer stilleri yoksa otomatik ekle
  if (!document.getElementById("ms-footer-shared-style") && !document.getElementById("msSiteFooter")) {
    const fst = document.createElement("style");
    fst.id = "ms-footer-shared-style";
    fst.textContent =
      ".ms-footer{margin-top:46px;background:linear-gradient(180deg,#eef8fa 0%,#e6f4f7 100%);border-top:1px solid #d4eaee;color:#0f2933;width:100%;}" +
      ".ms-footer .container{width:95%;max-width:1480px;margin:0 auto;}" +
      ".ms-footer-inner{padding:44px 0 32px;display:grid;grid-template-columns:minmax(0,1.45fr) minmax(0,.9fr) minmax(0,.95fr) minmax(0,1.2fr);gap:32px 30px;align-items:start;}" +
      ".ms-footer-col{min-width:0;}" +
      ".ms-footer-brand{display:inline-flex;align-items:center;gap:10px;color:#0b2545;font-size:1.38rem;font-weight:800;text-decoration:none;cursor:pointer;margin-bottom:12px;}" +
      ".ms-footer-logo-frame{width:132px;height:74px;overflow:hidden;display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;}" +
      ".ms-footer-logo-frame img{width:148px;height:148px;max-width:none;object-fit:contain;display:block;mix-blend-mode:multiply;}" +
      ".ms-footer-brand .brand-mark{width:34px;height:34px;border-radius:10px;background:#0e7490;color:#fff;display:inline-flex;align-items:center;justify-content:center;font-size:1.25rem;font-weight:800;flex-shrink:0;}" +
      ".ms-footer-brand span{color:#0e7490;}" +
      ".ms-footer-desc{margin:0 0 18px;color:#475569;font-size:.89rem;line-height:1.65;max-width:36ch;}" +
      ".ms-footer-contacts{display:flex;flex-direction:column;gap:12px;margin-bottom:18px;}" +
      ".ms-footer-contact{display:flex;align-items:flex-start;gap:11px;}" +
      ".ms-footer-cicon{width:32px;height:32px;border-radius:9px;background:#fff;border:1px solid #d4eaee;color:#0e7490;display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;margin-top:1px;}" +
      ".ms-footer-clabel{font-size:.68rem;font-weight:800;letter-spacing:.6px;text-transform:uppercase;color:#5b7680;line-height:1.2;margin-bottom:2px;}" +
      ".ms-footer-cval{font-size:.88rem;font-weight:700;color:#0b2545;text-decoration:none;line-height:1.4;overflow-wrap:anywhere;display:block;}" +
      "a.ms-footer-cval:hover{color:#0e7490;text-decoration:underline;}" +
      ".ms-footer-socials{display:flex;align-items:center;gap:8px;flex-wrap:wrap;}" +
      ".ms-social-btn{width:34px;height:34px;border-radius:9px;background:#fff;border:1px solid #d4eaee;color:#0b2545;display:inline-flex;align-items:center;justify-content:center;text-decoration:none;transition:background .16s ease,color .16s ease,border-color .16s ease,transform .14s ease;}" +
      ".ms-social-btn:hover{background:#0e7490;color:#fff;border-color:#0e7490;transform:translateY(-2px);}" +
      ".ms-footer-heading{margin:0 0 8px;color:#0b2545;font-size:1.02rem;font-weight:800;line-height:1.25;}" +
      ".ms-footer-line{width:34px;height:3px;border-radius:999px;background:#06b6d4;margin-bottom:16px;}" +
      ".ms-footer-links{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:9px;}" +
      ".ms-footer-links a{color:#334155;text-decoration:none;font-size:.89rem;font-weight:600;cursor:pointer;display:inline-flex;align-items:center;gap:6px;transition:color .14s ease,transform .14s ease;}" +
      ".ms-footer-links a:hover{color:#0e7490;transform:translateX(3px);}" +
      ".ms-footer-info-card{background:#fff;border:1px solid #d4eaee;border-radius:16px;padding:18px;box-shadow:0 8px 22px rgba(11,37,69,.06);}" +
      ".ms-footer-card-badge{display:inline-block;padding:3px 9px;border-radius:999px;background:#ecfeff;color:#0e7490;border:1px solid #cffafe;font-size:.72rem;font-weight:800;margin-bottom:9px;}" +
      ".ms-footer-info-card h4{margin:0 0 6px;color:#0b2545;font-size:.96rem;font-weight:800;}" +
      ".ms-footer-info-card p{margin:0 0 12px;color:#475569;font-size:.84rem;line-height:1.58;}" +
      ".ms-footer-hours{font-size:.8rem;color:#0b2545;background:#f8fcfd;border:1px solid #e2f1f4;border-radius:10px;padding:9px 11px;margin-bottom:12px;line-height:1.55;}" +
      ".ms-footer-card-actions{display:flex;gap:8px;flex-wrap:wrap;}" +
      ".ms-footer-card-actions .btn{flex:1 1 115px;text-align:center;padding:8px 10px;font-size:.8rem;border-radius:9px;text-decoration:none;font-weight:700;color:#fff;}" +
      ".ms-footer-card-actions .btn-cyan{background:#06b6d4;}" +
      ".ms-footer-card-actions .btn-indigo{background:#3b49b8;}" +
      ".ms-footer-card-actions .btn-emerald{background:#0f766e;}" +
      ".ms-footer-top-wrap{display:flex;justify-content:flex-end;margin-top:14px;}" +
      ".ms-scroll-top-btn{display:inline-flex;align-items:center;gap:7px;padding:9px 15px;border-radius:999px;border:none;background:#0b2545;color:#fff;font-size:.82rem;font-weight:700;cursor:pointer;box-shadow:0 6px 16px rgba(11,37,69,.18);}" +
      ".ms-scroll-top-btn:hover{background:#0e7490;transform:translateY(-2px);}" +
      ".ms-footer-bottom{border-top:1px solid #d4eaee;background:rgba(255,255,255,.55);padding:14px 0;}" +
      ".ms-footer-bottom-inner{display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;font-size:.82rem;color:#5b7680;}" +
      ".ms-footer-bottom-links{display:flex;align-items:center;gap:14px;flex-wrap:wrap;}" +
      ".ms-footer-bottom-links a{color:#0b2545;text-decoration:none;font-weight:600;cursor:pointer;}" +
      "@media (max-width:1024px){.ms-footer-inner{grid-template-columns:repeat(2,minmax(0,1fr));gap:28px 24px;}}" +
      "@media (max-width:640px){.ms-footer-inner{grid-template-columns:1fr;padding:30px 0 24px;gap:24px;}.ms-footer-top-wrap{justify-content:flex-start;}.ms-footer-bottom-inner{flex-direction:column;align-items:flex-start;}}";
    document.head.appendChild(fst);
  }

  const initSt = getActiveSession();
  const initRole = applyHtmlRole(initSt);

  const roleEl = document.getElementById("roleBadge");
  if (roleEl && initSt) {
    roleEl.textContent = initSt.doctorName || initSt.name || (initRole === "admin" ? "Sistem Yöneticisi" : "Hasta");
  }

  const page = (location.pathname.split("/").pop() || "index.html").toLowerCase();
  const isIndexPage = page === "" || page === "index.html";

  if (typeof window.scrollToPageTop !== "function") {
    window.scrollToPageTop = function () {
      window.scrollTo({ top: 0, behavior: "smooth" });
    };
  }

  /* ===== Sağ Üst Kullanıcı Açılır Menüsü ===== */
  const userMenu = document.getElementById("userAccountMenu");
  const userTrigger = document.getElementById("userMenuTrigger");

  const setUserMenuOpen = (isOpen) => {
    if (!userMenu) return;
    userMenu.classList.toggle("open", Boolean(isOpen));
    userTrigger?.setAttribute("aria-expanded", isOpen ? "true" : "false");
  };

  window.closeUserAccountMenu = () => setUserMenuOpen(false);

  if (userMenu && userTrigger) {
    userTrigger.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      const willOpen = !userMenu.classList.contains("open");
      closeAllDropdowns();
      setUserMenuOpen(willOpen);
    });
    userTrigger.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        setUserMenuOpen(!userMenu.classList.contains("open"));
      } else if (e.key === "Escape") {
        setUserMenuOpen(false);
        userTrigger.focus();
      }
    });
    userMenu.querySelectorAll(".user-menu-item").forEach((btn) => {
      btn.addEventListener("click", () => setUserMenuOpen(false));
    });
  }

  /* ===== Masaüstü & Dokunmatik Navbar Açılır Menüler ===== */
  const dropdowns = Array.from(navbarInner.querySelectorAll(".nav-dropdown"));
  const closeTimers = new WeakMap();

  const clearTimer = (dd) => { const t = closeTimers.get(dd); if (t) { clearTimeout(t); closeTimers.delete(dd); } };
  const setDropdownOpen = (dd, isOpen) => {
    if (!dd) return;
    clearTimer(dd);
    if (isOpen) {
      setUserMenuOpen(false);
      dropdowns.forEach((o) => {
        if (o !== dd) { clearTimer(o); o.classList.remove("open"); o.querySelector(".nav-trigger")?.setAttribute("aria-expanded", "false"); }
      });
    }
    dd.classList.toggle("open", Boolean(isOpen));
    dd.querySelector(".nav-trigger")?.setAttribute("aria-expanded", isOpen ? "true" : "false");
  };
  const closeAllDropdowns = () => dropdowns.forEach((dd) => setDropdownOpen(dd, false));

  window.closeAllNavDropdowns = function () {
    closeAllDropdowns();
    setUserMenuOpen(false);
    if (document.activeElement?.closest?.(".nav-dropdown,.user-menu")) document.activeElement.blur();
  };

  const isFinePointer = () => window.matchMedia && window.matchMedia("(hover: hover) and (pointer: fine)").matches;

  dropdowns.forEach((dd) => {
    const trigger = dd.querySelector(".nav-trigger");
    const menu = dd.querySelector(".nav-dropdown-menu");

    dd.addEventListener("mouseenter", () => {
      if (!isFinePointer()) return;
      if (typeof window.msSyncNavVisibility === "function") window.msSyncNavVisibility();
      setDropdownOpen(dd, true);
    });
    dd.addEventListener("mouseleave", () => {
      if (!isFinePointer()) return;
      clearTimer(dd);
      closeTimers.set(dd, setTimeout(() => setDropdownOpen(dd, false), 140));
    });

    if (trigger) {
      trigger.addEventListener("click", (e) => {
        e.preventDefault(); e.stopPropagation();
        if (typeof window.msSyncNavVisibility === "function") window.msSyncNavVisibility();
        setDropdownOpen(dd, !dd.classList.contains("open"));
      });
      trigger.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setDropdownOpen(dd, !dd.classList.contains("open")); }
        else if (e.key === "ArrowDown") { e.preventDefault(); setDropdownOpen(dd, true); menu?.querySelector("a:not(.hidden)")?.focus(); }
        else if (e.key === "Escape") { setDropdownOpen(dd, false); trigger.focus(); }
      });
    }

    if (menu) {
      menu.addEventListener("mouseenter", () => clearTimer(dd));
      menu.addEventListener("click", (e) => {
        if (e.target?.closest("a")) { setDropdownOpen(dd, false); document.activeElement?.blur?.(); }
      });
    }
  });

  document.addEventListener("click", (e) => {
    if (!e.target?.closest(".nav-dropdown")) closeAllDropdowns();
    if (!e.target?.closest(".user-menu")) setUserMenuOpen(false);
  });

  /* ===== Topbar & CTA Düzeni (Masaüstü / Mobil) ===== */
  const cta = navbarInner.querySelector(".cta-group") || navbarInner;
  const loginBtn = document.querySelector("#loginOpenBtn") || cta.querySelector(".btn-login-unified");

  /* ===== Yalnızca Yönetici Oturumuna Özel Dinamik Taşma & Çakışma Kontrolü ===== */
  const isVisibleEl = (el) => {
    if (!el || el.classList.contains("hidden")) return false;
    const cs = window.getComputedStyle(el);
    if (cs.display === "none" || cs.visibility === "hidden") return false;
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  };

  const hasAdminNavOverflow = () => {
    if (!navbarEl || !navLinksEl || !cta) return false;
    const innerRect = navbarInner.getBoundingClientRect();
    const ctaRect = cta.getBoundingClientRect();
    if (navbarInner.scrollWidth > navbarInner.clientWidth + 1) return true;
    if (navLinksEl.scrollWidth > navLinksEl.clientWidth + 1) return true;

    const navItems = Array.from(navLinksEl.children).filter(isVisibleEl);
    if (navItems.length) {
      if (brandEl && isVisibleEl(brandEl)) {
        const brandRight = brandEl.getBoundingClientRect().right;
        const firstLeft = navItems[0].getBoundingClientRect().left;
        if (firstLeft < brandRight + 4) return true;
      }
      const maxRight = Math.max(...navItems.map((el) => el.getBoundingClientRect().right));
      if (isVisibleEl(cta) && maxRight > ctaRect.left - 8) return true;
      if (maxRight > innerRect.right - 2) return true;
    }

    const ctaBtns = Array.from(cta.querySelectorAll(".nav-e-btn")).filter(isVisibleEl);
    for (let i = 0; i < ctaBtns.length; i++) {
      const br = ctaBtns[i].getBoundingClientRect();
      if (br.right > innerRect.right + 1) return true;
      if (i > 0 && br.left < ctaBtns[i - 1].getBoundingClientRect().right - 0.5) return true;
    }
    return false;
  };

  const syncAdminNavbarLayout = () => {
    if (!navbarEl) return;
    const st = getActiveSession();
    const isAdmin = Boolean(st && st.role === "admin");
    if (!isAdmin || window.innerWidth <= 1280) {
      navbarEl.classList.remove("ms-admin-compact", "ms-admin-wrap");
      return;
    }
    navbarEl.classList.remove("ms-admin-compact", "ms-admin-wrap");
    if (!hasAdminNavOverflow()) return;
    navbarEl.classList.add("ms-admin-compact");
    if (!hasAdminNavOverflow()) return;
    navbarEl.classList.add("ms-admin-wrap");
  };
  window.syncAdminNavbarLayout = syncAdminNavbarLayout;

  if (topbarInner) {
    let right = topbarInner.querySelector(".topbar-right");
    if (!right) { right = document.createElement("div"); right.className = "topbar-right"; topbarInner.appendChild(right); }
    let phone = topbarInner.querySelector(".topbar-phone");
    if (!phone) { phone = document.createElement("a"); phone.className = "topbar-phone"; phone.href = "tel:4440540"; phone.textContent = "📞 444 0 540"; }
    if (phone.parentElement !== topbarInner) topbarInner.insertBefore(phone, topbarInner.firstChild);
    let authSlot = right.querySelector(".topbar-auth-slot");
    if (!authSlot) { authSlot = document.createElement("div"); authSlot.className = "topbar-auth-slot"; right.appendChild(authSlot); }

    const syncAuthPlacement = () => {
      const isMobile = window.innerWidth <= 1280, target = isMobile ? cta : authSlot;
      const burgerEl = cta.querySelector(".ms-burger");
      if (loginBtn && loginBtn.parentElement !== target) {
        if (isMobile) cta.insertBefore(loginBtn, burgerEl || null);
        else authSlot.appendChild(loginBtn);
      }
      if (userMenu && userMenu.parentElement !== target) {
        if (isMobile) cta.insertBefore(userMenu, burgerEl || null);
        else authSlot.appendChild(userMenu);
      }
      syncAdminNavbarLayout();
    };
    syncAuthPlacement();
    window.addEventListener("resize", syncAuthPlacement);
  }

  if (!cta.querySelector(".nav-e-group")) {
    const eGroup = document.createElement("div");
    eGroup.className = "nav-e-group";
    eGroup.innerHTML =
      '<a class="nav-e-btn patient-book-only" href="index.html?view=wizard" data-view="wizard">E-Randevu</a>' +
      '<a class="nav-e-btn patient-book-only" href="index.html?view=eHekim" data-view="eHekim">E-Hekim</a>' +
      '<a class="nav-e-btn" href="index.html?view=eSonuc" data-view="eSonuc">E-Sonuç</a>';
    cta.prepend(eGroup);
  }

  if (!cta.querySelector(".ms-mobile-quick")) {
    const quick = document.createElement("div");
    quick.className = "ms-mobile-quick";
    quick.innerHTML =
      '<a class="ms-quick-btn patient-book-only" href="index.html?view=wizard" data-view="wizard">E-Randevu</a>' +
      '<a class="ms-quick-btn patient-book-only" href="index.html?view=eHekim" data-view="eHekim">E-Hekim</a>' +
      '<a class="ms-quick-btn" href="index.html?view=eSonuc" data-view="eSonuc">E-Sonuç</a>';
    cta.prepend(quick);
  }

  if (isIndexPage) {
    cta.querySelectorAll("[data-view]").forEach((link) => {
      link.addEventListener("click", (e) => {
        if (typeof window.switchView === "function") { e.preventDefault(); closeAllDropdowns(); window.switchView(link.getAttribute("data-view")); }
      });
    });
  }

  if (loginBtn && !loginBtn.textContent.includes("👤")) loginBtn.innerHTML = "👤 " + loginBtn.textContent.trim();

  /* ===== Mobil / Tablet Çekmece Menüsü ===== */
  let burger = cta.querySelector(".ms-burger");
  if (!burger) {
    burger = document.createElement("button");
    burger.type = "button"; burger.className = "ms-burger"; burger.setAttribute("aria-label", "Menü");
    burger.innerHTML = "<span></span><span></span><span></span>";
    cta.appendChild(burger);
  }

  let backdrop = document.querySelector(".ms-drawer-backdrop");
  if (!backdrop) { backdrop = document.createElement("div"); backdrop.className = "ms-drawer-backdrop"; document.body.appendChild(backdrop); }

  let drawer = document.querySelector(".ms-drawer");
  if (!drawer) {
    drawer = document.createElement("aside");
    drawer.className = "ms-drawer";
    drawer.innerHTML =
      '<div class="ms-drawer-head">' +
        '<div class="ms-drawer-brand">' +
          '<span class="ms-drawer-logo-frame"><img src="' + LOGO_SRC + '" alt="Medeniyet Hastanesi" onerror="this.parentElement.style.display=\'none\';this.parentElement.nextElementSibling.style.display=\'inline\';"/></span>' +
          '<strong style="display:none;">Medeniyet Sağlık</strong>' +
        "</div>" +
        '<button type="button" class="ms-drawer-close" aria-label="Kapat">✕</button>' +
      "</div>" +
      '<div class="ms-drawer-list">' +
      '<a class="ms-drawer-item" href="index.html" data-view="home">Ana Sayfa</a>' +
      '<a class="ms-drawer-item" href="index.html?view=clinics" data-view="clinics">Tıbbi Birimler</a>' +
      '<a class="ms-drawer-item" href="index.html?view=doctors" data-view="doctors">Hekimlerimiz</a>' +
      '<div class="ms-drawer-group" id="msDrawerCorpGroup">' +
      '<button type="button" class="ms-drawer-item ms-drawer-group-btn" id="msDrawerCorpToggle" aria-expanded="false"><span>Kurumsal</span><span class="ms-caret">▾</span></button>' +
      '<div class="ms-drawer-sublist">' +
      '<a class="ms-drawer-subitem" href="index.html?view=corporate&page=hakkimizda" data-corp-page="hakkimizda">Hakkımızda</a>' +
      '<a class="ms-drawer-subitem" href="index.html?view=corporate&page=vizyon-misyon" data-corp-page="vizyon-misyon">Vizyon / Misyon</a>' +
      '<a class="ms-drawer-subitem" href="index.html?view=corporate&page=kalite-politikamiz" data-corp-page="kalite-politikamiz">Kalite Politikamız</a>' +
      '<a class="ms-drawer-subitem" href="index.html?view=corporate&page=kurum-bilgileri" data-corp-page="kurum-bilgileri">Kurum Bilgileri</a>' +
      "</div></div>" +
      '<div class="ms-drawer-group" id="msDrawerPatientGroup">' +
      '<button type="button" class="ms-drawer-item ms-drawer-group-btn" id="msDrawerPatientToggle" aria-expanded="false"><span>Hasta Bilgisi</span><span class="ms-caret">▾</span></button>' +
      '<div class="ms-drawer-sublist" id="msDrawerPatientSublist">' +
      '<a class="ms-drawer-subitem" href="index.html?view=patientInfo&tab=appointments" data-patient-tab="appointments">Randevu Bilgileri</a>' +
      '<a class="ms-drawer-subitem" href="index.html?view=patientInfo&tab=exams" data-patient-tab="exams">Muayene Geçmişi</a>' +
      '<a class="ms-drawer-subitem" href="index.html?view=patientInfo&tab=prescs" data-patient-tab="prescs">Reçetelerim</a>' +
      '<a class="ms-drawer-subitem" href="index.html?view=patientInfo&tab=results" data-patient-tab="results">Tahlil Sonuçları</a>' +
      '<a class="ms-drawer-subitem" data-role="user-only" href="index.html?view=patientInfo&tab=profile" data-patient-tab="profile">Kişisel Bilgiler</a>' +
      "</div></div>" +
      '<a class="ms-drawer-item patient-book-only" href="index.html?view=wizard" data-view="wizard">E-Randevu</a>' +
      '<a class="ms-drawer-item patient-book-only" href="index.html?view=eHekim" data-view="eHekim">E-Hekim</a>' +
      '<a class="ms-drawer-item" href="index.html?view=eSonuc" data-view="eSonuc">E-Sonuç</a>' +
      '<a class="ms-drawer-item hidden" data-role="doctor-only" href="index.html?view=doctorPanel" data-view="doctorPanel">Doktor Paneli</a>' +
      '<a class="ms-drawer-item hidden" data-role="admin" href="index.html?view=adminPanel" data-view="adminPanel">Yönetim Paneli</a>' +
      '<a class="ms-drawer-item hidden" data-role="staff" href="index.html?view=queue" data-view="queue">Bekleme Listesi</a>' +
      '<a class="ms-drawer-item" href="index.html?view=route" data-view="route">Hastane Rotası</a>' +
      '<a class="ms-drawer-item hidden" data-role="admin" href="index.html?view=dsLab" data-view="dsLab">Performans Raporu</a>' +
      '<a class="ms-drawer-item hidden" data-role="auth-only" href="index.html?view=profile" data-view="profile">👤 Profilim</a>' +
      '<a class="ms-drawer-item hidden" data-role="auth-only" href="#" id="msDrawerLogoutBtn" style="color:#dc2626;">⏻ Hesaptan Çıkış Yap</a>' +
      '<a class="ms-drawer-item" href="tel:4440540">📞 444 0 540</a>' +
      "</div>";
    document.body.appendChild(drawer);
  }

  /* ===== Tüm Sayfalar İçin Ortak Kurumsal Footer Enjeksiyonu ve Bağlantıları ===== */
  let footerEl = document.getElementById("msSiteFooter");
  if (!footerEl) {
    footerEl = document.createElement("footer");
    footerEl.id = "msSiteFooter";
    footerEl.className = "ms-footer";
    footerEl.setAttribute("aria-label", "Site Alt Bilgisi");
    footerEl.innerHTML =
      '<div class="container ms-footer-inner">' +
        '<div class="ms-footer-col">' +
          '<a class="ms-footer-brand" href="index.html" data-footer-view="home" aria-label="Medeniyet Sağlık Ana Sayfa">' +
            '<span class="ms-footer-logo-frame"><img src="' + LOGO_SRC + '" alt="Medeniyet Hastanesi" onerror="this.parentElement.style.display=\'none\';this.parentElement.nextElementSibling.style.display=\'inline-flex\';"/></span>' +
            '<span class="brand-fallback"><span class="brand-mark">+</span>Medeniyet <span>Sağlık</span></span>' +
          '</a>' +
          '<p class="ms-footer-desc">İstanbul Kartal merkez kampüsümüzde 21 tıbbi birim ve uzman hekim kadromuzla güvenilir, modern ve ulaşılabilir sağlık hizmeti sunuyoruz.</p>' +
          '<div class="ms-footer-contacts">' +
            '<div class="ms-footer-contact"><span class="ms-footer-cicon" aria-hidden="true"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.12.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.34 1.85.58 2.81.7A2 2 0 0 1 22 16.92z"/></svg></span><div><div class="ms-footer-clabel">7/24 İletişim Hattı</div><a class="ms-footer-cval" href="tel:4440540">444 0 540</a></div></div>' +
            '<div class="ms-footer-contact"><span class="ms-footer-cicon" aria-hidden="true"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="4" width="20" height="16" rx="2"/><polyline points="22,6 12,13 2,6"/></svg></span><div><div class="ms-footer-clabel">E-Posta</div><a class="ms-footer-cval" href="mailto:info@medeniyet.edu.tr">info@medeniyet.edu.tr</a></div></div>' +
            '<div class="ms-footer-contact"><span class="ms-footer-cicon" aria-hidden="true"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg></span><div><div class="ms-footer-clabel">Adres</div><span class="ms-footer-cval">Cevizli Mah. Bağdat Cad. No: 120, Kartal / İstanbul</span></div></div>' +
          '</div>' +
          '<div class="ms-footer-socials" aria-label="Sosyal Medya">' +
            '<a class="ms-social-btn" href="#facebook" aria-label="Facebook" onclick="event.preventDefault()"><svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor"><path d="M14 9h3V6h-3c-2.2 0-4 1.8-4 4v2H8v3h2v6h3v-6h3l.5-3H13v-2c0-.6.4-1 1-1z"/></svg></a>' +
            '<a class="ms-social-btn" href="#instagram" aria-label="Instagram" onclick="event.preventDefault()"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="2" width="20" height="20" rx="5"/><path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z"/><line x1="17.5" y1="6.5" x2="17.51" y2="6.5"/></svg></a>' +
            '<a class="ms-social-btn" href="#x" aria-label="X" onclick="event.preventDefault()"><svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/></svg></a>' +
            '<a class="ms-social-btn" href="#youtube" aria-label="YouTube" onclick="event.preventDefault()"><svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M23.5 6.2a3 3 0 0 0-2.1-2.1C19.5 3.5 12 3.5 12 3.5s-7.5 0-9.4.6A3 3 0 0 0 .5 6.2 31.4 31.4 0 0 0 0 12a31.4 31.4 0 0 0 .5 5.8 3 3 0 0 0 2.1 2.1c1.9.6 9.4.6 9.4.6s7.5 0 9.4-.6a3 3 0 0 0 2.1-2.1A31.4 31.4 0 0 0 24 12a31.4 31.4 0 0 0-.5-5.8zM9.6 15.6V8.4l6.3 3.6-6.3 3.6z"/></svg></a>' +
            '<a class="ms-social-btn" href="#linkedin" aria-label="LinkedIn" onclick="event.preventDefault()"><svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor"><path d="M4.98 3.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5zM3 9h4v12H3V9zm7 0h3.8v1.7h.1c.5-1 1.8-2 3.8-2 4 0 4.8 2.6 4.8 6.1V21h-4v-5.5c0-1.3 0-3-1.8-3s-2.1 1.4-2.1 2.9V21h-4V9z"/></svg></a>' +
          '</div>' +
        '</div>' +
        '<div class="ms-footer-col">' +
          '<h3 class="ms-footer-heading">Kurumsal</h3><div class="ms-footer-line"></div>' +
          '<ul class="ms-footer-links">' +
            '<li><a href="index.html?view=corporate&page=hakkimizda" data-footer-corp="hakkimizda">Hakkımızda</a></li>' +
            '<li><a href="index.html?view=corporate&page=vizyon-misyon" data-footer-corp="vizyon-misyon">Vizyon / Misyon</a></li>' +
            '<li><a href="index.html?view=corporate&page=kalite-politikamiz" data-footer-corp="kalite-politikamiz">Kalite Politikamız</a></li>' +
            '<li><a href="index.html?view=corporate&page=kurum-bilgileri" data-footer-corp="kurum-bilgileri">Kurum Bilgileri</a></li>' +
          '</ul>' +
        '</div>' +
        '<div class="ms-footer-col">' +
          '<h3 class="ms-footer-heading">Hızlı Erişim</h3><div class="ms-footer-line"></div>' +
          '<ul class="ms-footer-links">' +
            '<li><a href="index.html?view=clinics" data-footer-view="clinics">Tıbbi Birimler</a></li>' +
            '<li><a href="index.html?view=doctors" data-footer-view="doctors">Hekimlerimiz</a></li>' +
            '<li class="patient-book-only"><a href="index.html?view=wizard" data-footer-view="wizard">E-Randevu</a></li>' +
            '<li class="patient-book-only"><a href="index.html?view=eHekim" data-footer-view="eHekim">E-Hekim</a></li>' +
            '<li><a href="index.html?view=eSonuc" data-footer-view="eSonuc">E-Sonuç</a></li>' +
            '<li><a href="index.html?view=route" data-footer-view="route">Hastane Rotası</a></li>' +
          '</ul>' +
        '</div>' +
        '<div class="ms-footer-col">' +
          '<h3 class="ms-footer-heading">Online İşlemler</h3><div class="ms-footer-line"></div>' +
          '<div class="ms-footer-info-card">' +
            '<span class="ms-footer-card-badge">7/24 Online Hizmet</span>' +
            '<h4>Hızlı ve Güvenli Erişim</h4>' +
            '<p>Randevu işlemlerinizi, tahlil sonuçlarınızı ve kampüs içi yönlendirmeyi dilediğiniz zaman takip edebilirsiniz.</p>' +
            '<div class="ms-footer-hours"><div><strong>Poliklinikler:</strong> Pzt – Cmt · 08:30 – 17:00</div><div><strong>Acil Servis:</strong> 7 Gün 24 Saat Açık</div></div>' +
            '<div class="ms-footer-card-actions">' +
              '<a class="btn btn-cyan patient-book-only" href="index.html?view=wizard" data-footer-view="wizard">E-Randevu</a>' +
              '<a class="btn btn-indigo hidden" data-role="doctor-only" href="index.html?view=doctorPanel" data-footer-view="doctorPanel">Doktor Paneli</a>' +
              '<a class="btn btn-emerald" href="index.html?view=eSonuc" data-footer-view="eSonuc">E-Sonuç</a>' +
            '</div>' +
          '</div>' +
          '<div class="ms-footer-top-wrap"><button type="button" class="ms-scroll-top-btn" aria-label="Sayfa başına dön"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><polyline points="18 15 12 9 6 15"/></svg><span>Yukarı Çık</span></button></div>' +
        '</div>' +
      '</div>' +
      '<div class="ms-footer-bottom"><div class="container ms-footer-bottom-inner"><span>© 2026 Medeniyet Sağlık. Tüm hakları saklıdır.</span><div class="ms-footer-bottom-links"><a href="index.html?view=corporate&page=kalite-politikamiz" data-footer-corp="kalite-politikamiz">Kalite Politikamız</a><a href="index.html?view=corporate&page=kurum-bilgileri" data-footer-corp="kurum-bilgileri">İletişim ve Kurum Bilgileri</a></div></div></div>';
    document.body.appendChild(footerEl);
  }

  if (footerEl) {
    footerEl.querySelectorAll(".ms-scroll-top-btn").forEach((btn) => {
      btn.addEventListener("click", () => window.scrollToPageTop());
    });

    if (isIndexPage) {
      footerEl.querySelectorAll("[data-footer-view]").forEach((link) => {
        link.addEventListener("click", (e) => {
          if (typeof window.switchView === "function") {
            e.preventDefault();
            closeAllDropdowns();
            window.switchView(link.getAttribute("data-footer-view"));
            window.scrollToPageTop();
          }
        });
      });

      footerEl.querySelectorAll("[data-footer-corp]").forEach((link) => {
        link.addEventListener("click", (e) => {
          if (typeof window.openCorporatePage === "function") {
            e.preventDefault();
            closeAllDropdowns();
            window.openCorporatePage(link.getAttribute("data-footer-corp") || "hakkimizda");
          }
        });
      });
    }
  }

  const closeDrawer = () => { drawer.classList.remove("open"); backdrop.classList.remove("open"); };
  const openDrawer = () => { if (window.innerWidth > 1280) return; window.msSyncNavVisibility(); drawer.classList.add("open"); backdrop.classList.add("open"); };

  [["msDrawerCorpGroup", "msDrawerCorpToggle"], ["msDrawerPatientGroup", "msDrawerPatientToggle"]].forEach(([gId, tId]) => {
    const g = drawer.querySelector("#" + gId), b = drawer.querySelector("#" + tId);
    b?.addEventListener("click", () => { const o = !g.classList.contains("open"); g.classList.toggle("open", o); b.setAttribute("aria-expanded", o ? "true" : "false"); });
  });

  // Doktor oturumunda Hasta Bilgisi menüsünü DOM'dan kaldır, diğer rollerde geri koy
  const navPatGroup = document.getElementById("nav-patientInfoGroup");
  const navPatAnchor = document.createComment("nav-patientInfoGroup-anchor");
  if (navPatGroup && navPatGroup.parentNode) navPatGroup.parentNode.insertBefore(navPatAnchor, navPatGroup);

  const drawerPatGroup = drawer.querySelector("#msDrawerPatientGroup");
  const drawerPatAnchor = document.createComment("msDrawerPatientGroup-anchor");
  if (drawerPatGroup && drawerPatGroup.parentNode) drawerPatGroup.parentNode.insertBefore(drawerPatAnchor, drawerPatGroup);

  const syncDoctorPatientInfoRemoval = (isDoctor) => {
    if (navPatGroup && navPatAnchor.parentNode) {
      if (isDoctor && navPatGroup.parentNode) navPatGroup.remove();
      else if (!isDoctor && !navPatGroup.parentNode) navPatAnchor.parentNode.insertBefore(navPatGroup, navPatAnchor.nextSibling);
    }
    if (drawerPatGroup && drawerPatAnchor.parentNode) {
      if (isDoctor && drawerPatGroup.parentNode) drawerPatGroup.remove();
      else if (!isDoctor && !drawerPatGroup.parentNode) drawerPatAnchor.parentNode.insertBefore(drawerPatGroup, drawerPatAnchor.nextSibling);
    }
  };

  const syncDrawerPatientsDom = (allowAdmin) => {
    const sublist = drawerPatGroup?.querySelector("#msDrawerPatientSublist");
    const existing = drawerPatGroup?.querySelector("#msDrawerPatientsItem");
    if (allowAdmin) {
      if (sublist && !existing) {
        const link = document.createElement("a");
        link.id = "msDrawerPatientsItem"; link.className = "ms-drawer-subitem";
        link.setAttribute("data-role", "staff"); link.setAttribute("data-patient-tab", "patients");
        link.href = "index.html?view=patientInfo&tab=patients"; link.textContent = "Hastalar";
        if (isIndexPage) link.addEventListener("click", (e) => { if (typeof window.openPatientInfo === "function") { e.preventDefault(); closeDrawer(); window.openPatientInfo("patients"); } });
        sublist.appendChild(link);
      }
    } else if (existing) existing.remove();
  };

  window.msSyncNavVisibility = function () {
    const st = getActiveSession(), role = applyHtmlRole(st);
    const ok = Boolean(st), isStaff = role === "admin" || role === "doctor", isAdmin = role === "admin", isDoctor = role === "doctor", isUser = role === "user";

    syncDoctorPatientInfoRemoval(isDoctor);

    if (typeof window.syncStaffPatientsDom === "function") window.syncStaffPatientsDom(isAdmin);
    else if (!isAdmin) { document.getElementById("nav-patientsDropdownItem")?.remove(); document.getElementById("tabBtnPatients")?.remove(); }
    syncDrawerPatientsDom(isAdmin);

    document.querySelectorAll('[data-role="staff"]').forEach(el => el.classList.toggle("hidden", !isStaff));
    document.querySelectorAll('[data-role="admin"]').forEach(el => el.classList.toggle("hidden", !isAdmin));
    document.querySelectorAll('[data-role="doctor-only"]').forEach(el => el.classList.toggle("hidden", !isDoctor));
    document.querySelectorAll('[data-role="user-only"]').forEach(el => el.classList.toggle("hidden", !isUser));
    document.querySelectorAll('[data-role="auth-only"]').forEach(el => el.classList.toggle("hidden", !ok));

    if (userMenu) userMenu.classList.toggle("hidden", !ok);
    if (loginBtn) loginBtn.classList.toggle("hidden", ok);

    const navDoc = document.getElementById("nav-doctorPanel");
    if (navDoc) navDoc.classList.toggle("hidden", !isDoctor);
    const panePats = document.getElementById("patientTabPatients");
    if (panePats && !isAdmin) panePats.classList.add("hidden");

    syncAdminNavbarLayout();
  };
  window.msSyncNavVisibility();

  if (isIndexPage) {
    drawer.querySelectorAll(".ms-drawer-item[data-view]").forEach((link) => {
      link.addEventListener("click", (e) => {
        if (typeof window.switchView === "function") {
          e.preventDefault();
          closeDrawer();
          const v = link.getAttribute("data-view");
          if (v === "profile" && typeof window.openProfileView === "function") window.openProfileView();
          else window.switchView(v);
        }
      });
    });
    drawer.querySelectorAll(".ms-drawer-subitem[data-corp-page]").forEach((link) => {
      link.addEventListener("click", (e) => {
        if (typeof window.openCorporatePage === "function") { e.preventDefault(); closeDrawer(); window.openCorporatePage(link.getAttribute("data-corp-page") || "hakkimizda"); }
      });
    });
    drawer.querySelectorAll(".ms-drawer-subitem[data-patient-tab]").forEach((link) => {
      link.addEventListener("click", (e) => {
        if (typeof window.openPatientInfo === "function") { e.preventDefault(); closeDrawer(); window.openPatientInfo(link.getAttribute("data-patient-tab") || "appointments"); }
      });
    });
    drawer.querySelector("#msDrawerLogoutBtn")?.addEventListener("click", (e) => {
      e.preventDefault();
      closeDrawer();
      if (typeof window.logout === "function") window.logout();
    });
  }

  burger.addEventListener("click", () => drawer.classList.contains("open") ? closeDrawer() : openDrawer());
  backdrop.addEventListener("click", closeDrawer);
  drawer.querySelector(".ms-drawer-close")?.addEventListener("click", closeDrawer);
  window.addEventListener("storage", (e) => { if (e.key === "ms_session_v4") window.msSyncNavVisibility(); });
  window.addEventListener("resize", () => {
    closeAllDropdowns();
    setUserMenuOpen(false);
    if (window.innerWidth > 1280) closeDrawer();
    syncAdminNavbarLayout();
  });
  window.addEventListener("load", () => syncAdminNavbarLayout());
  navbarInner.querySelector(".brand img")?.addEventListener("load", () => syncAdminNavbarLayout());
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => syncAdminNavbarLayout());
  }
  if (typeof ResizeObserver === "function") {
    let lastInnerW = Math.round(navbarInner.getBoundingClientRect().width);
    const ro = new ResizeObserver(() => {
      const w = Math.round(navbarInner.getBoundingClientRect().width);
      if (Math.abs(w - lastInnerW) > 1) {
        lastInnerW = w;
        syncAdminNavbarLayout();
      }
    });
    ro.observe(navbarInner);
  }
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") { closeAllDropdowns(); setUserMenuOpen(false); closeDrawer(); } });
  requestAnimationFrame(() => syncAdminNavbarLayout());
})();