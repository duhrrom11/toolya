/* Toolya-Startseite „Luftschiff“: Karussell, Menü, Videos und Namensband. Keine Konto- oder Cloud-Zugriffe. */
(function(){
  "use strict";
  var ENGLISH = document.documentElement.lang === "en";
  function tr(de, en){ return ENGLISH ? en : de; }
  var BASE = "/assets/toolya/luftschiff/";
  var TINTS = ["rgba(10,74,110,.55)","rgba(178,106,60,.5)","rgba(201,151,63,.5)","rgba(120,72,28,.5)"];

  function icon(paths){ return '<svg viewBox="0 0 24 24" aria-hidden="true">'+paths+'</svg>'; }
  var ICONS = {
    budget: icon('<rect x="3" y="6" width="18" height="13" rx="2"/><path d="M3 10h18M7 15h4"/>'),
    wish:   icon('<path d="M4 8h16v13H4z"/><path d="M3 4h18v4H3zM12 4v17M12 4s-5 0-5-2.5C7 0 12 1 12 4zm0 0s5 0 5-2.5C17 0 12 1 12 4z"/>'),
    move:   icon('<path d="M3 8l9-5 9 5v8l-9 5-9-5z"/><path d="M3 8l9 5 9-5M12 13v8"/>'),
    plant:  icon('<path d="M12 21v-8"/><path d="M12 13c0-4-3-6-7-6 0 4 3 6 7 6zm0 0c0-4 3-6 7-6 0 4-3 6-7 6z"/>'),
    home:   icon('<path d="M4 11l8-7 8 7"/><path d="M6 10v10h12V10"/><path d="M10 20v-5h4v5"/>'),
    vault:  icon('<circle cx="8" cy="14" r="4.5"/><path d="M11.5 10.5L20 2M17 5l3 3M14.5 8l2.5 2.5"/>'),
    car:    icon('<path d="M4 16l1.5-6A2 2 0 0 1 7.4 8.5h9.2a2 2 0 0 1 1.9 1.5L20 16"/><path d="M3 16h18v4h-2.5M3 20h2.5"/><circle cx="7.5" cy="20" r="1.6"/><circle cx="16.5" cy="20" r="1.6"/>'),
    pet:    icon('<circle cx="7" cy="8" r="1.8"/><circle cx="12" cy="5.5" r="1.8"/><circle cx="17" cy="8" r="1.8"/><path d="M12 11c3 0 5.5 2.4 5.5 5 0 2-1.6 3-3.4 2.6-1.3-.3-2.9-.3-4.2 0C8.1 19 6.5 18 6.5 16c0-2.6 2.5-5 5.5-5z"/>'),
    park:   icon('<rect x="4" y="3" width="16" height="18" rx="3"/><path d="M9.5 17V7h3.2a2.8 2.8 0 0 1 0 5.6H9.5"/>'),
    lend:   icon('<path d="M4 8h13l-3-3M20 16H7l3 3"/>'),
    meter:  icon('<path d="M4 15a8 8 0 1 1 16 0"/><path d="M12 15l4.5-5.5"/><circle cx="12" cy="15" r="1.4"/><path d="M4 19h16"/>'),
    bake:   icon('<path d="M5 21h14M6 21c-1.2-2-1-4.5.5-6C5 13 6 10 8 10c.5-2 2-3 4-3s3.5 1 4 3c2 0 3 3 1.5 5 1.5 1.5 1.7 4 .5 6"/>')
  };

  // Die zwölf Stationen stehen vollständig im HTML (Suchmaschinen, Vorlesen);
  // das Karussell übernimmt Name und Bild von dort.
  var STATION_ICONS = ["budget", "wish", "move", "plant", "home", "vault", "car", "pet", "park", "lend", "meter", "bake"];
  var STATION_TINTS = [0, 1, 2, 3, 0, 1, 2, 3, 0, 1, 2, 3];
  var STATIONS = Array.prototype.map.call(document.querySelectorAll("#toolsGrid .detail-panel"), function(panel, i){
    return { name: panel.querySelector("h3").textContent.trim(), clip: panel.dataset.clip, icon: ICONS[STATION_ICONS[i]], img: STATION_TINTS[i] };
  });
  var N = STATIONS.length, COPIES = 3;

  /* =====================================================================
     MESS-EREIGNISSE / TRACKING (dataLayer) — beim Umzug auf toolya.app
     leicht zu finden an diesem Kommentarblock. Es wird bewusst KEIN
     GA4-/GTM-Script eingebunden; die Ereignisse werden nur in
     window.dataLayer gelegt und können auf der echten Seite von GA4/GTM
     übernommen werden:
       - band_click   { tool_name, station_index }
       - station_view { station_name, station_index }
       - cta_start    { cta_location: "hero" | "finale" | "kopfzeile" }
       - tool_open    { station_name, station_index }
     ===================================================================== */
  window.dataLayer = window.dataLayer || [];
  function trackEvent(payload){
    try { window.dataLayer.push(payload); } catch(e){ /* Tracking darf nie die Seite stören */ }
  }
  var lastStationViewed = -1;

  var track = document.getElementById("track");
  var viewport = document.getElementById("viewport");
  var counterNow = document.getElementById("counterNow");

  // Slides: 3 Kopien für den Endlos-Loop
  var html = "";
  for (var c = 0; c < COPIES; c++){
    for (var i = 0; i < N; i++){
      var s = STATIONS[i], no = ("0"+(i+1)).slice(-2);
      var media = '<img data-src="'+BASE+s.clip+'-360.webp" alt="" width="360" height="360" />'
        + '<video class="port-video" muted loop playsinline preload="none" data-src="'+BASE+s.clip+'.mp4" aria-hidden="true"></video>';
      html += '<div class="slide" data-idx="'+i+'" role="button" tabindex="0" aria-label="'+tr("Bullauge ","Porthole ")+no+': '+s.name+'">'
        + '<div class="port"><div class="port-inner">'
        + media
        + '<div class="port-tint" style="background:'+TINTS[s.img]+'"></div>'
        + '<div class="port-icon">'+s.icon+'</div>'
        + '</div></div>'
        + '<div class="slide-label"><div class="no">'+tr("BULLAUGE ","PORTHOLE ")+no+'</div> <div class="name">'+s.name+'</div></div></div>';
    }
  }
  track.innerHTML = html;
  var slides = track.children;

  var pos = N;               // Start: mittlere Kopie, Station 1
  var detailOpen = true;     // Die Detailkarte steht immer offen und folgt der mittleren Station
  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // Nur das Video der mittleren (aktiven) Station spielt — alle anderen pausieren.
  // Bei reduzierter Bewegung spielt gar nichts, es bleibt beim Poster-Standbild.
  function tryPlay(v){
    var p = v.play();
    if (p && p.catch) p.catch(function(){ /* Poster bleibt sichtbar */ });
  }
  // Bewegte Bilder starten erst, wenn die Seite fertig geladen ist; im Datensparmodus gar nicht.
  var bewegt = false, sparsam = !!(navigator.connection && navigator.connection.saveData);
  var beiBereit = [];
  function starteBewegung(){ if (sparsam) return; bewegt = true; syncVideos(); beiBereit.forEach(function(f){ f(); }); }
  var umkreis = 0; // erst nur die sichtbare Station, nach dem Laden auch die Nachbarn
  function nachLaden(){ setTimeout(function(){ umkreis = 2; syncVideos(); }, 0); setTimeout(starteBewegung, 1200); }
  if (document.readyState === "complete") nachLaden(); else window.addEventListener("load", nachLaden, { once: true });
  function syncVideos(){
    // Standbilder nur für die sichtbare Station und ihre Nachbarn laden.
    for (var b = Math.max(0, pos - umkreis); b <= Math.min(slides.length - 1, pos + umkreis); b++){
      var bild = slides[b].querySelector("img[data-src]");
      if (bild){ bild.src = bild.dataset.src; bild.removeAttribute("data-src"); }
    }
    if (!bewegt) return;
    for (var k = 0; k < slides.length; k++){
      var v = slides[k].querySelector("video.port-video");
      if (!v) continue;
      if (k === pos && !reduceMotion){
        if (!v.getAttribute("src")) v.setAttribute("src", v.getAttribute("data-src"));
        if (v.paused) tryPlay(v);
      } else if (!v.paused){
        v.pause();
      }
    }
    // Detail-Panel: nur das Video des aktiven Panels spielt, und nur wenn die Karte sichtbar ist
    var panels = document.querySelectorAll(".detail-panel");
    for (var pi = 0; pi < panels.length; pi++){
      var pv = panels[pi].querySelector("video.detail-panel-video");
      if (!pv) continue;
      if (panels[pi].classList.contains("active") && detailVisible && !reduceMotion){
        if (!pv.getAttribute("src") && pv.getAttribute("data-src")) pv.setAttribute("src", pv.getAttribute("data-src"));
        if (pv.paused) tryPlay(pv);
      } else if (!pv.paused){
        pv.pause();
      }
    }
  }

  function slideW(){
    if (slides.length < 2) return slides[0].offsetWidth;
    return slides[1].offsetLeft - slides[0].offsetLeft;
  }
  function activeIdx(){ return ((pos % N) + N) % N; }

  function render(animate){
    var w = slideW();
    var x = viewport.clientWidth/2 - w/2 - pos*w + (slides[0].offsetLeft - track.offsetLeft) - (slides[0].offsetLeft - slides[0].offsetLeft);
    // Präziser: erstes Slide zentrieren über offsetLeft des aktiven Slides
    var active = slides[pos];
    x = viewport.clientWidth/2 - (active.offsetLeft + active.offsetWidth/2) + track.offsetLeft*0;
    x = viewport.clientWidth/2 - active.offsetLeft - active.offsetWidth/2;
    track.style.transition = animate ? "transform .55s cubic-bezier(.22,.8,.3,1)" : "none";
    track.style.transform = "translateX(" + x + "px)";
    for (var k = 0; k < slides.length; k++){
      var on = k === pos;
      slides[k].classList.toggle("active", on);
      slides[k].setAttribute("tabindex", on ? "0" : "-1");
      if (on){ slides[k].setAttribute("role", "button"); slides[k].removeAttribute("aria-hidden"); }
      else { slides[k].removeAttribute("role"); slides[k].setAttribute("aria-hidden", "true"); }
    }
    var a = activeIdx();
    counterNow.textContent = ("0"+(a+1)).slice(-2);
    if (detailOpen) fillDetail(a);
    syncVideos();
  }
  function normalize(){
    if (pos < N){ pos += N; render(false); }
    else if (pos >= 2*N){ pos -= N; render(false); }
  }
  function go(delta){ pos += delta; render(true); }
  function goTo(idx){
    var a = activeIdx();
    var diff = (idx - a + N) % N;
    if (diff > N/2) diff -= N;
    if (diff === 0) return;
    pos += diff;
    // Direkt-Sprung: entfernte Ziele (mehr als eine Station Abstand) ohne
    // Animation direkt zeigen, statt durch alle Zwischenstationen zu drehen.
    // Nachbar-Ziele (Abstand 1) und Pfeile/Wischen animieren wie bisher.
    if (Math.abs(diff) > 1){
      render(false);
      normalize();
    } else {
      render(true);
    }
  }

  track.addEventListener("transitionend", function(e){
    if (e.target === track && e.propertyName === "transform") normalize();
  });

  document.getElementById("next").addEventListener("click", function(){ go(1); queueDetailScroll(620); });
  document.getElementById("prev").addEventListener("click", function(){ go(-1); queueDetailScroll(620); });

  // Klick auf Slide: daneben = dorthin fliegen, Mitte = zur immer sichtbaren Detailkarte scrollen
  track.addEventListener("click", function(e){
    var sl = e.target.closest(".slide");
    if (!sl || dragMoved) return;
    var idx = Array.prototype.indexOf.call(slides, sl);
    if (idx === pos){ showDetail(); }
    else { pos = idx; render(true); queueDetailScroll(620); }
  });
  track.addEventListener("keydown", function(e){
    var sl = e.target.closest(".slide");
    if (sl && (e.key === "Enter" || e.key === " ")){
      e.preventDefault();
      var idx = Array.prototype.indexOf.call(slides, sl);
      if (idx === pos) showDetail(); else { pos = idx; render(true); queueDetailScroll(620); }
    }
  });
  document.addEventListener("keydown", function(e){
    if (document.getElementById("menu").classList.contains("open")){
      if (e.key === "Escape") closeMenu();
      return;
    }
    // Pfeiltasten gehören in Eingabefeldern und offenen Dialogen dem Text, nicht dem Karussell.
    if (e.target.closest && e.target.closest("input, textarea, select, [role=dialog], dialog")) return;
    if (e.key === "ArrowRight") go(1);
    if (e.key === "ArrowLeft") go(-1);
  });

  // Wischen / Ziehen
  var dragMoved = false, dragging = false, startX = 0, startPos = 0;
  viewport.addEventListener("pointerdown", function(e){
    dragging = true; dragMoved = false; startX = e.clientX; startPos = pos;
    viewport.classList.add("dragging");
  });
  viewport.addEventListener("pointermove", function(e){
    if (!dragging) return;
    var dx = e.clientX - startX;
    if (Math.abs(dx) > 8) dragMoved = true;
    if (dragMoved){
      var w = slideW();
      var active = slides[pos];
      var x = viewport.clientWidth/2 - active.offsetLeft - active.offsetWidth/2 + dx;
      track.style.transition = "none";
      track.style.transform = "translateX(" + x + "px)";
      viewport.dataset.dx = dx;
    }
  });
  function endDrag(){
    if (!dragging) return;
    dragging = false; viewport.classList.remove("dragging");
    var dx = parseFloat(viewport.dataset.dx || "0");
    viewport.dataset.dx = "0";
    if (Math.abs(dx) > 45){ go(dx < 0 ? 1 : -1); queueDetailScroll(620); }
    else render(true);
    setTimeout(function(){ dragMoved = false; }, 50);
  }
  viewport.addEventListener("pointerup", endDrag);
  viewport.addEventListener("pointercancel", endDrag);
  viewport.addEventListener("pointerleave", endDrag);

  // Auf dem Handy nach jeder Bullaugen-Drehung (Pfeile, Wischen, Bullaugen-Tipp,
  // Namensband) zur Detailkarte der neuen Station scrollen. Der Scroll startet
  // erst, wenn die Karussell-Drehung durch ist (Queue mit Debounce: mehrfaches
  // Tippen/Wischen setzt den Timer zurück), und zielt per Fenster-Scroll exakt
  // auf den Kartenanfang unterhalb der klebenden Kopfzeile — scrollIntoView
  // wurde auf dem Handy vom laufenden Karussell-/Seiten-Scroll verschluckt.
  var detailScrollTimer = null;
  function scrollDetailNow(){
    if (!window.matchMedia("(max-width: 760px)").matches) return;
    var panel = document.querySelector(".detail-panel.active");
    if (!panel) panel = document.getElementById("toolsGrid");
    if (!panel) return;
    var header = document.querySelector("header.topbar");
    var offset = (header ? header.offsetHeight : 84) + 14;
    var y = panel.getBoundingClientRect().top + window.pageYOffset - offset;
    window.scrollTo({ top: Math.max(0, y), behavior: reduceMotion ? "auto" : "smooth" });
  }
  function queueDetailScroll(delay){
    if (!window.matchMedia("(max-width: 760px)").matches) return;
    if (detailScrollTimer) window.clearTimeout(detailScrollTimer);
    detailScrollTimer = window.setTimeout(function(){
      detailScrollTimer = null;
      scrollDetailNow();
    }, delay);
  }
  function scrollDetailOnMobile(){ queueDetailScroll(90); }

  // Detail-Panel
  var detail = document.getElementById("toolsGrid");
  var detailVisible = true;
  var panelEls = document.querySelectorAll(".detail-panel");
  function fillDetail(a){
    for (var pi = 0; pi < panelEls.length; pi++){
      var on = pi === a;
      panelEls[pi].classList.toggle("active", on);
      if (on) panelEls[pi].removeAttribute("hidden"); else panelEls[pi].setAttribute("hidden", "");
    }
    // MESS-EREIGNIS: station_view — nur bei echtem Stationswechsel feuern,
    // nicht bei jedem Render (z. B. Resize), darum der Guard.
    if (a !== lastStationViewed){
      lastStationViewed = a;
      trackEvent({ event:"station_view", station_name:STATIONS[a].name, station_index:a });
    }
  }
  if ("IntersectionObserver" in window){
    var dio = new IntersectionObserver(function(entries){
      detailVisible = entries[0].isIntersecting;
      syncVideos();
    }, { rootMargin: "120px" });
    var dpEl = document.getElementById("toolsGrid");
    if (dpEl) dio.observe(dpEl);
  }
  function showDetail(){
    if (window.matchMedia("(max-width: 760px)").matches){ scrollDetailNow(); return; }
    detail.scrollIntoView({ behavior:"smooth", block:"nearest" });
  }

  // Menü-Stationen
  var menuHtml = "";
  STATIONS.forEach(function(s, i){
    var no = ("0"+(i+1)).slice(-2);
    menuHtml += '<button data-goto="'+i+'"><b>'+no+'</b>'+s.name+'</button>';
  });
  document.getElementById("menuStations").innerHTML = menuHtml;

  document.addEventListener("click", function(e){
    var g = e.target.closest("[data-goto]");
    if (g){
      var idx = parseInt(g.getAttribute("data-goto"),10);
      closeMenu();
      goTo(idx);
      document.getElementById("toolDiscovery").scrollIntoView({ behavior:"smooth" });
    }
  });

  // Namensband: ein Name stellt genau diese Station in die Mitte des Karussells,
  // die immer sichtbare Detailkarte darunter zeigt dann diese Station.
  document.addEventListener("click", function(e){
    var b = e.target.closest("a[data-band-station]");
    if (b){
      e.preventDefault();
      var bandIdx = parseInt(b.getAttribute("data-band-station"),10);
      // MESS-EREIGNIS: band_click
      trackEvent({ event:"band_click", tool_name:STATIONS[bandIdx].name, station_index:bandIdx });
      goTo(bandIdx);
      if (window.matchMedia("(max-width: 760px)").matches){ scrollDetailOnMobile(); }
      else { document.getElementById("toolDiscovery").scrollIntoView({ behavior:"smooth" }); }
    }
  });

  // MESS-EREIGNISSE: cta_start und tool_open (siehe Kommentarblock bei trackEvent)
  document.addEventListener("click", function(e){
    var link = e.target.closest ? e.target.closest("a") : null;
    if (!link) return;
    var ctaLoc = link.getAttribute("data-cta-location");
    if (ctaLoc){
      // MESS-EREIGNIS: cta_start — Ort steht als data-cta-location am Button
      // (hero / finale / kopfzeile); Fallback über den umgebenden Bereich.
      trackEvent({ event:"cta_start", cta_location:ctaLoc });
      return;
    }
    if (link.textContent && link.textContent.trim() === tr("Kostenlos starten", "Start for free")){
      var loc = "kopfzeile";
      if (link.closest(".hero-cta")) loc = "hero";
      else if (link.closest(".finale-cta")) loc = "finale";
      trackEvent({ event:"cta_start", cta_location:loc });
      return;
    }
    // MESS-EREIGNIS: tool_open — beide „Tool öffnen"-Buttons in der Detailkarte
    var panel = link.closest ? link.closest(".detail-panel") : null;
    if (panel && link.textContent && link.textContent.trim() === tr("Tool öffnen", "Open tool")){
      var pIdx = parseInt((panel.id || "").replace("panel-", ""), 10);
      if (!isNaN(pIdx) && STATIONS[pIdx]){
        trackEvent({ event:"tool_open", station_name:STATIONS[pIdx].name, tool_name:STATIONS[pIdx].name, station_index:pIdx });
      }
    }
  });

  // Menü: Fokusführung — beim Öffnen wandert der Fokus ins Menü, Tab bleibt
  // im Menü gefangen, Escape schließt, und beim Schließen kehrt der Fokus
  // zum Menü-Button in der Kopfzeile zurück.
  var menu = document.getElementById("menu");
  var menuOpenBtn = document.getElementById("menuOpen");
  function menuFocusable(){
    var els = menu.querySelectorAll('a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])');
    return Array.prototype.filter.call(els, function(el){
      return el.getClientRects().length > 0 || el === document.activeElement;
    });
  }
  function openMenu(){
    menu.classList.add("open");
    if (menuOpenBtn) menuOpenBtn.setAttribute("aria-expanded", "true");
    var closeBtn = document.getElementById("menuClose");
    if (closeBtn) closeBtn.focus();
  }
  function closeMenu(){
    if (!menu.classList.contains("open")) return;
    menu.classList.remove("open");
    if (menuOpenBtn){
      menuOpenBtn.setAttribute("aria-expanded", "false");
      menuOpenBtn.focus();
    }
  }
  if (menuOpenBtn) menuOpenBtn.addEventListener("click", openMenu);
  document.getElementById("menuClose").addEventListener("click", closeMenu);
  menu.addEventListener("click", function(e){ if (e.target.closest("[data-close]")) closeMenu(); });
  menu.addEventListener("keydown", function(e){
    if (e.key === "Escape"){ e.preventDefault(); closeMenu(); return; }
    if (e.key !== "Tab") return;
    var focusables = menuFocusable();
    if (!focusables.length) return;
    var first = focusables[0], last = focusables[focusables.length - 1];
    if (e.shiftKey && document.activeElement === first){ e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last){ e.preventDefault(); first.focus(); }
  });

  // Hero-Video: bei reduzierter Bewegung pausieren (Poster bleibt als Standbild)
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var heroVid = document.getElementById("heroVideo");
  if (heroVid){
    beiBereit.push(function(){
      if (reduce) return;
      var srcEl = document.getElementById("heroSource");
      srcEl.src = heroVid.getAttribute(window.matchMedia("(max-width: 640px)").matches ? "data-mobile-src" : "data-desktop-src");
      heroVid.load();
      tryPlay(heroVid);
    });
  }
  // Videos unterhalb des Hero (Maschinenraum, Inside, Ko-fi): erst laden und abspielen,
  // wenn sie in die Naehe des sichtbaren Bereichs kommen — spart Anfangslast auf dem Handy.
  var lazyVideos = document.querySelectorAll("video.lazy-video");
  function loadLazy(v){
    if (v.dataset.poster){ v.poster = v.dataset.poster; v.removeAttribute("data-poster"); }
    if (reduce || !bewegt){ if (!reduce) beiBereit.push(function(){ loadLazy(v); }); return; }
    if (!v.getAttribute("src") && v.getAttribute("data-src")) v.setAttribute("src", v.getAttribute("data-src"));
    var lp = v.play();
    if (lp && lp.catch) lp.catch(function(){ /* Poster bleibt sichtbar */ });
  }
  if ("IntersectionObserver" in window){
    var vio = new IntersectionObserver(function(entries){
      entries.forEach(function(en){
        if (en.isIntersecting) loadLazy(en.target);
        else if (!en.target.paused) en.target.pause();
      });
    }, { rootMargin: "300px" });
    lazyVideos.forEach(function(v){ vio.observe(v); });
  } else {
    lazyVideos.forEach(loadLazy);
  }

  // Alltagsfragen: restliche Fragen auf- und wieder zuklappen
  var qToggle = document.getElementById("qToggle");
  var qToggleLess = document.getElementById("qToggleLess");
  var qMore = document.getElementById("qMore");
  function setQMore(open){
    if (!qMore || !qToggle) return;
    qMore.hidden = !open;
    qToggle.setAttribute("aria-expanded", open ? "true" : "false");
    qToggle.textContent = open ? tr("Weniger Fragen anzeigen", "Show fewer questions") : tr("18 weitere Fragen entdecken", "Discover 18 more questions");
  }
  if (qToggle && qMore){
    qToggle.addEventListener("click", function(){ setQMore(qMore.hidden); });
  }
  if (qToggleLess && qMore){
    qToggleLess.addEventListener("click", function(){
      setQMore(false);
      var fragen = document.getElementById("fragen");
      if (fragen) fragen.scrollIntoView({ behavior:"smooth", block:"start" });
    });
  }

  window.addEventListener("resize", function(){ render(false); });
  window.addEventListener("load", function(){ render(false); });
  render(false);
})();

(function(){
  "use strict";
  // Namensband: ruhige Laufschrift über die Scrollposition des Bandes (ein Durchlauf ca. 55 s,
  // nahtlos, weil die Liste doppelt vorliegt). Anhalten bei Hover, Fokus, Berührung und per
  // Tippen aufs Band; bei reduzierter Bewegung bleibt das Band still stehen.
  var band = document.getElementById("namensband");
  var scroller = document.getElementById("namebandScroll");
  if (!band || !scroller) return;
  var userPaused = false, hovering = false, focused = false, touchHold = false;
  band.addEventListener("pointerdown", function(e){
    if (!e.target.closest("a")) userPaused = !userPaused;
  });
  band.addEventListener("pointerenter", function(){ hovering = true; });
  band.addEventListener("pointerleave", function(){ hovering = false; });
  band.addEventListener("focusin", function(){ focused = true; });
  band.addEventListener("focusout", function(){ focused = false; });
  band.addEventListener("touchstart", function(){ touchHold = true; }, { passive:true });
  band.addEventListener("touchend", function(){ setTimeout(function(){ touchHold = false; }, 1200); });
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  var half = 0;
  function measure(){ half = scroller.scrollWidth / 2; }
  measure();
  window.addEventListener("resize", measure);
  window.addEventListener("load", measure);
  var last = null;
  function step(ts){
    if (last === null) last = ts;
    var dt = Math.min(ts - last, 100); last = ts;
    if (!userPaused && !hovering && !focused && !touchHold && !document.hidden && half > scroller.clientWidth){
      var x = scroller.scrollLeft + (half / 55000) * dt;
      if (x >= half) x -= half;
      scroller.scrollLeft = x;
    }
    requestAnimationFrame(step);
  }
  requestAnimationFrame(step);
})();
