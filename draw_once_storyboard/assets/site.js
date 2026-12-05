/* Draw Once, Tell the Story — project page behaviour.
   No dependencies; the page is complete without JS. */
(function () {
  "use strict";

  var $  = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  /* ----------------------------------------------------------- top bar */
  var topbar = $("#topbar");
  function onScroll() { if (topbar) topbar.classList.toggle("scrolled", window.scrollY > 24); }
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  /* scroll spy */
  var navLinks = $$(".topbar nav a");
  if (navLinks.length && "IntersectionObserver" in window) {
    var spy = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        var id = e.target.id;
        navLinks.forEach(function (a) {
          a.classList.toggle("on", a.getAttribute("href") === "#" + id);
        });
      });
    }, { rootMargin: "-45% 0px -50% 0px" });
    $$("main section[id]").forEach(function (s) { spy.observe(s); });
  }

  /* ----------------------------------------------------------- lightbox */
  var look = $("#look"), lookImg = $("#look-img"), lookTitle = $("#look-title");
  if (look && lookImg) {
    $("#look-close").addEventListener("click", function () { look.close(); });
    look.addEventListener("click", function (e) { if (e.target === look) look.close(); });
    look.addEventListener("close", function () { lookImg.removeAttribute("src"); });

    document.addEventListener("click", function (e) {
      var fig = e.target.closest ? e.target.closest("figure.zoomable") : null;
      if (!fig) return;
      var img = e.target.closest("img");
      if (!img || !img.getAttribute("src")) return;
      lookImg.src = img.getAttribute("src");
      lookImg.alt = img.getAttribute("alt") || "";
      var cap = fig.querySelector("figcaption");
      lookTitle.textContent = cap ? cap.textContent.trim().slice(0, 180) : "";
      if (typeof look.showModal === "function") look.showModal();
    });
  }

  /* ----------------------------------------------------------- main video */
  var mainVideo = $("#main-video");
  if (mainVideo) {
    mainVideo.addEventListener("error", function () {
      var box = mainVideo.closest(".video-frame");
      if (!box) return;
      box.innerHTML = '<div class="video-missing"><span>the project video goes here</span>' +
                      '<code>assets/video/draw_once.mp4</code></div>';
    }, true);
  }

  /* ----------------------------------------------------------- bibtex copy */
  var copyBtn = $("#copy-bib");
  if (copyBtn) {
    copyBtn.addEventListener("click", function () {
      var t = $("#bib-text");
      if (!t || !navigator.clipboard) return;
      navigator.clipboard.writeText(t.textContent).then(function () {
        var was = copyBtn.textContent;
        copyBtn.textContent = "Copied";
        setTimeout(function () { copyBtn.textContent = was; }, 1400);
      });
    });
  }
})();
