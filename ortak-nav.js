(function () {
  const topbarInner = document.querySelector(".topbar-inner");
  const navbarInner = document.querySelector(".navbar-inner");
  if (!navbarInner) return;

  const getActiveSession = () => {
    try {
      const st = JSON.parse(localStorage.getItem("ms_session_v4") || "null");
      if (st && st.exp > Date.now()) return st;
    } catch (e) {}
    return null;
  };

  const roleEl = document.getElementById("roleBadge");
  const initSt = getActiveSession();
  if (roleEl && initSt) {
    roleEl.textContent = initSt.doctorName || initSt.name || initSt.role || "Misafir";
  }

  const page = (location.pathname.split("/").pop() || "index.html").toLowerCase();
  navbarInner.querySelectorAll(".nav-links > a").forEach((a) => {
    const href = (a.getAttribute("href") || "").toLowerCase();
    if (href && href.split("?")[0].split("#")[0] === page) {
      a.classList.add("active");
    }
  });

  const cta = navbarInner.querySelector(".cta-group") || navbarInner;
  const loginBtn =
    document.querySelector("#loginOpenBtn") ||
    cta.querySelector(".nav-login-btn") ||
    cta.querySelector(".btn-login-unified");
  const logoutBtn = document.querySelector("#logoutBtn");

  if (topbarInner) {
    let right = topbarInner.querySelector(".topbar-right");
    if (!right) {
      right = document.createElement("div");
      right.className = "topbar-right";
      const status = topbarInner.querySelector(".topbar-status");
      if (status) right.appendChild(status);
      topbarInner.appendChild(right);
    }

    let phone = topbarInner.querySelector(".topbar-phone");
    if (!phone) {
      phone = document.createElement("a");
      phone.className = "topbar-phone";
      phone.href = "tel:4440540";
      phone.textContent = "📞 444 0 540";
    }
    if (phone.parentElement !== topbarInner) {
      topbarInner.insertBefore(phone, topbarInner.firstChild);
    }

    let authSlot = right.querySelector(".topbar-auth-slot");
    if (!authSlot) {
      authSlot = document.createElement("div");
      authSlot.className = "topbar-auth-slot";
      right.appendChild(authSlot);
    }

    const syncAuthPlacement = () => {
      const isMobile = window.innerWidth <= 1280;
      const target = isMobile ? cta : authSlot;
      if (loginBtn && loginBtn.parentElement !== target) {
        if (isMobile) {
          const quick = cta.querySelector(".ms-mobile-quick");
          cta.insertBefore(loginBtn, quick ? quick.nextSibling : null);
        } else {
          authSlot.prepend(loginBtn);
        }
      }
      if (logoutBtn && logoutBtn.parentElement !== target) {
        target.appendChild(logoutBtn);
      }
    };

    syncAuthPlacement();
    window.addEventListener("resize", syncAuthPlacement);
  }

  if (!cta.querySelector(".nav-e-group")) {
    const eGroup = document.createElement("div");
    eGroup.className = "nav-e-group";
    eGroup.innerHTML =
      '<a class="nav-e-btn" href="index.html?view=wizard" data-view="wizard">E-Randevu</a>' +
      '<a class="nav-e-btn" href="index.html?view=eHekim" data-view="eHekim">E-Hekim</a>' +
      '<a class="nav-e-btn" href="index.html?view=eSonuc" data-view="eSonuc">E-Sonuç</a>';

    if (loginBtn && loginBtn.parentElement === cta) {
      cta.insertBefore(eGroup, loginBtn);
    } else {
      cta.prepend(eGroup);
    }
  }

  const isIndexPage = page === "" || page === "index.html";
  if (isIndexPage) {
    cta.querySelectorAll(".nav-e-btn[data-view]").forEach((link) => {
      link.addEventListener("click", (e) => {
        if (typeof window.switchView === "function") {
          e.preventDefault();
          window.switchView(link.getAttribute("data-view"));
        }
      });
    });
  }

  if (loginBtn && !loginBtn.textContent.includes("👤")) {
    loginBtn.innerHTML = "👤 " + loginBtn.textContent.trim();
  }

  if (!cta.querySelector(".ms-mobile-quick")) {
    const quick = document.createElement("div");
    quick.className = "ms-mobile-quick";
    quick.innerHTML =
      '<a class="ms-quick-btn" href="index.html?view=wizard" data-view="wizard">E-Randevu</a>' +
      '<a class="ms-quick-btn" href="index.html?view=eHekim" data-view="eHekim">E-Hekim</a>' +
      '<a class="ms-quick-btn" href="index.html?view=eSonuc" data-view="eSonuc">E-Sonuç</a>';
    cta.prepend(quick);
  }

  if (isIndexPage) {
    cta.querySelectorAll(".ms-quick-btn[data-view]").forEach((link) => {
      link.addEventListener("click", (e) => {
        if (typeof window.switchView === "function") {
          e.preventDefault();
          window.switchView(link.getAttribute("data-view"));
        }
      });
    });
  }

  let burger = cta.querySelector(".ms-burger") || navbarInner.querySelector(".hamburger-btn");
  if (!burger) {
    burger = document.createElement("button");
    burger.type = "button";
    burger.className = "ms-burger";
    burger.setAttribute("aria-label", "Menü");
    burger.innerHTML = "<span></span><span></span><span></span>";
    cta.appendChild(burger);
  } else {
    burger.classList.add("ms-burger");
    burger.removeAttribute("onclick");
  }

  let backdrop = document.querySelector(".ms-drawer-backdrop");
  if (!backdrop) {
    backdrop = document.createElement("div");
    backdrop.className = "ms-drawer-backdrop";
    document.body.appendChild(backdrop);
  }

  let drawer = document.querySelector(".ms-drawer");
  if (!drawer) {
    drawer = document.createElement("aside");
    drawer.className = "ms-drawer";
    drawer.innerHTML =
      '<div class="ms-drawer-head"><strong>Medeniyet Sağlık</strong><button type="button" class="ms-drawer-close" aria-label="Kapat">✕</button></div>' +
      '<div class="ms-drawer-list">' +
      '<a class="ms-drawer-item" href="index.html">Ana Sayfa</a>' +
      '<a class="ms-drawer-item" href="index.html?view=clinicDetail">Tıbbi Birimler</a>' +
      '<a class="ms-drawer-item" href="index.html?view=doctors">Hekimlerimiz</a>' +
      '<a class="ms-drawer-item" href="index.html?view=corporate">Kurumsal</a>' +
      '<a class="ms-drawer-item" href="index.html?view=wizard">E-Randevu</a>' +
      '<a class="ms-drawer-item" href="index.html?view=eHekim">E-Hekim</a>' +
      '<a class="ms-drawer-item" href="index.html?view=eSonuc">E-Sonuç</a>' +
      '<a class="ms-drawer-item" href="index.html#appointments">Hasta Bilgisi</a>' +
      '<a class="ms-drawer-item" data-role="staff" href="index.html?view=queue">Bekleme Listesi</a>' +
      '<a class="ms-drawer-item" href="index.html?view=route">Hastane Rotası</a>' +
      '<a class="ms-drawer-item" data-role="admin" href="index.html?view=dsLab">Sistem Analizi</a>' +
      '<a class="ms-drawer-item" href="tel:4440540">📞 444 0 540</a>' +
      "</div>";
    document.body.appendChild(drawer);
  }

  window.msSyncNavVisibility = function () {
    const st = getActiveSession();
    const role = st?.role || "";
    const isStaff = role === "admin" || role === "doctor";
    const isAdmin = role === "admin";
    const isDoctor = role === "doctor";

    document.querySelectorAll('[data-role="staff"]').forEach((el) => {
      el.classList.toggle("hidden", !isStaff);
    });
    document.querySelectorAll('[data-role="admin"]').forEach((el) => {
      el.classList.toggle("hidden", !isAdmin);
    });

    const navDoc = document.getElementById("nav-doctorPanel");
    const navAdm = document.getElementById("nav-adminPanel");
    const navDs = document.getElementById("nav-dsLab");
    const navQ = document.getElementById("nav-queue");
    if (navDoc) navDoc.classList.toggle("hidden", !isDoctor);
    if (navAdm) navAdm.classList.toggle("hidden", !isAdmin);
    if (navDs) navDs.classList.toggle("hidden", !isAdmin);
    if (navQ) navQ.classList.toggle("hidden", !isStaff);
  };
  window.msSyncNavVisibility();

  const closeDrawer = () => {
    drawer.classList.remove("open");
    backdrop.classList.remove("open");
  };
  const openDrawer = () => {
    if (window.innerWidth > 1280) return;
    window.msSyncNavVisibility();
    drawer.classList.add("open");
    backdrop.classList.add("open");
  };

  burger.addEventListener("click", () =>
    drawer.classList.contains("open") ? closeDrawer() : openDrawer()
  );
  backdrop.addEventListener("click", closeDrawer);
  drawer.querySelector(".ms-drawer-close")?.addEventListener("click", closeDrawer);
  window.addEventListener("resize", () => {
    if (window.innerWidth > 1280) closeDrawer();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") closeDrawer();
  });
})();