(function () {
  // Mobile Navigation Drawer
  var menuBtn = document.getElementById('mobileMenuBtn');
  var mobileNav = document.getElementById('mobileNav');
  if (menuBtn && mobileNav) {
    menuBtn.addEventListener('click', function () {
      var expanded = menuBtn.getAttribute('aria-expanded') === 'true';
      menuBtn.setAttribute('aria-expanded', String(!expanded));
      mobileNav.classList.toggle('open');
    });
  }

  // Touch & Keyboard Friendly Navigation Dropdowns
  var dropdownTriggers = document.querySelectorAll('[data-dropdown-trigger]');
  function closeAllDropdowns(exceptParent) {
    document.querySelectorAll('.nav-dropdown.open').forEach(function (dd) {
      if (dd !== exceptParent) {
        dd.classList.remove('open');
        var btn = dd.querySelector('[data-dropdown-trigger]');
        if (btn) btn.setAttribute('aria-expanded', 'false');
      }
    });
  }
  dropdownTriggers.forEach(function (trigger) {
    trigger.addEventListener('click', function (e) {
      var parent = trigger.closest('.nav-dropdown');
      if (!parent) return;
      var willOpen = !parent.classList.contains('open');
      // On touch or keyboard toggle, first click opens menu cleanly
      e.preventDefault();
      closeAllDropdowns(parent);
      parent.classList.toggle('open', willOpen);
      trigger.setAttribute('aria-expanded', String(willOpen));
    });
  });
  document.addEventListener('click', function (e) {
    if (!e.target.closest('.nav-dropdown')) closeAllDropdowns(null);
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') closeAllDropdowns(null);
  });

  // Admin Mobile Sidebar Drawer Toggle
  var adminMenuBtn = document.getElementById('adminMenuBtn');
  var adminNavWrap = document.getElementById('adminNavWrap');
  if (adminMenuBtn && adminNavWrap) {
    adminMenuBtn.addEventListener('click', function () {
      var expanded = adminMenuBtn.getAttribute('aria-expanded') === 'true';
      adminMenuBtn.setAttribute('aria-expanded', String(!expanded));
      adminNavWrap.classList.toggle('open');
    });
  }

  // Accordion toggles (Itinerary & FAQ)
  document.querySelectorAll('[data-accordion-trigger]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var targetId = btn.getAttribute('data-accordion-trigger');
      var panel = document.getElementById(targetId);
      if (!panel) return;
      var isHidden = panel.hasAttribute('hidden');
      if (isHidden) {
        panel.removeAttribute('hidden');
        btn.setAttribute('aria-expanded', 'true');
      } else {
        panel.setAttribute('hidden', '');
        btn.setAttribute('aria-expanded', 'false');
      }
    });
  });

  // Gallery Lightbox
  var lightbox = document.getElementById('galleryLightbox');
  var lbImg = document.getElementById('lightboxImage');
  var lbTitle = document.getElementById('lightboxTitle');
  var lbCaption = document.getElementById('lightboxCaption');
  var lbClose = document.getElementById('lightboxClose');

  document.querySelectorAll('[data-lightbox-src]').forEach(function (el) {
    el.addEventListener('click', function (e) {
      e.preventDefault();
      if (!lightbox || !lbImg) return;
      lbImg.src = el.getAttribute('data-lightbox-src');
      lbImg.alt = el.getAttribute('data-lightbox-title') || 'Travel gallery image';
      if (lbTitle) lbTitle.textContent = el.getAttribute('data-lightbox-title') || '';
      if (lbCaption) lbCaption.textContent = el.getAttribute('data-lightbox-caption') || '';
      lightbox.classList.add('open');
    });
  });

  if (lbClose && lightbox) {
    lbClose.addEventListener('click', function () {
      lightbox.classList.remove('open');
    });
    lightbox.addEventListener('click', function (e) {
      if (e.target === lightbox) lightbox.classList.remove('open');
    });
  }

  // Auto-sync Total Travellers on Inquiry Form
  var adultsInput = document.getElementById('adults');
  var childrenInput = document.getElementById('children');
  var totalInput = document.getElementById('total_travellers');
  function syncTravellers() {
    if (!adultsInput || !childrenInput || !totalInput) return;
    var a = parseInt(adultsInput.value || '0', 10) || 0;
    var c = parseInt(childrenInput.value || '0', 10) || 0;
    totalInput.value = Math.max(1, a + c);
  }
  if (adultsInput && childrenInput && totalInput) {
    adultsInput.addEventListener('input', syncTravellers);
    childrenInput.addEventListener('input', syncTravellers);
  }

  // Cookie Consent & Conditional GA4 Loader
  var banner = document.getElementById('cookieBanner');
  var acceptBtn = document.getElementById('cookieAcceptBtn');
  var declineBtn = document.getElementById('cookieDeclineBtn');
  var consent = localStorage.getItem('milvora_cookie_consent');

  function loadGa4IfConsented() {
    var gaId = document.documentElement.getAttribute('data-ga-id');
    if (!gaId || localStorage.getItem('milvora_cookie_consent') !== 'accepted') return;
    if (document.getElementById('ga4-script')) return;
    var s = document.createElement('script');
    s.id = 'ga4-script';
    s.async = true;
    s.src = 'https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(gaId);
    document.head.appendChild(s);
    window.dataLayer = window.dataLayer || [];
    function gtag() { window.dataLayer.push(arguments); }
    gtag('js', new Date());
    gtag('config', gaId);
  }

  if (banner && !consent) {
    banner.classList.add('show');
  } else if (consent === 'accepted') {
    loadGa4IfConsented();
  }

  if (acceptBtn) {
    acceptBtn.addEventListener('click', function () {
      localStorage.setItem('milvora_cookie_consent', 'accepted');
      if (banner) banner.classList.remove('show');
      loadGa4IfConsented();
    });
  }

  if (declineBtn) {
    declineBtn.addEventListener('click', function () {
      localStorage.setItem('milvora_cookie_consent', 'essential_only');
      if (banner) banner.classList.remove('show');
    });
  }
})();
