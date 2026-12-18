/* Wildsy — the hunt: virtual animals on the map, tracks to follow, camera AR encounters, collectible cards.
   Game data never mixes with real sightings: cards live in their own tables (SQL v15) or, before the migration, on the device.
   Uses globals from index.html at call time: map, L, S, API, LANG, LS, $, $$, esc, toast, AN, localDay, meDot, renderPanelIfOpen, DEMO. */
(function(){
  const C = window.CREATURES, SPEC = Object.fromEntries(C.SPECIES.map(s => [s.id, s]));
  const art = id => window.C3D?.art(id) || C.svg(id);
  const L_ = () => (typeof LANG !== 'undefined' ? LANG : 'en');
  const HT = {
    pl:{ nearby:'w pobliżu', none:'Teraz nic tu nie ma. Nowe zwierzęta pojawiają się co 15 minut.', loc:'Włącz lokalizację, żeby polować.', tracks:'Tropy', follow:'Idź po tropach', far:'Podejdź bliżej — {m} m', go:'Złap!', track:'Tropić', found:'Jest! Znalazłeś zwierzę.', aim:'Wyceluj w zwierzę', perfect:'Idealne zdjęcie!', good:'Udało się!', miss:'Rozmazane…', fled:'Uciekło…', tries:'Zdjęcia: {n}', caught:'Złapane!', new:'Nowa karta!', common:'Zwykła', silver:'Srebrna', gold:'Złota', ultra:'Ultra', real:'Prawdziwa obserwacja', coll_h:'Twoje karty', coll_p:'Spaceruj, idź po tropach i fotografuj zwierzęta. Prawdziwe obserwacje dają najlepsze karty.', cam:'Kamera niedostępna — pokazujemy las.', turn_l:'Obróć się w lewo', turn_r:'Obróć się w prawo', close:'Zamknij', ok:'Super!', card_real:'Prawdziwe zwierzę — karta {tier}!', caught_n:'Złapane: {n}', tap_shot:'Naciśnij migawkę, gdy kółko jest najmniejsze', compass:'Obracaj telefon, żeby zobaczyć tropy', walk:'Idź w stronę tropów', perm:'Pozwól na kamerę i czujniki ruchu' },
    en:{ nearby:'nearby', none:'Nothing here right now. New animals appear every 15 minutes.', loc:'Turn on location to hunt.', tracks:'Tracks', follow:'Follow the tracks', far:'Come closer — {m} m', go:'Catch!', track:'Track', found:'There it is! You found it.', aim:'Aim at the animal', perfect:'Perfect shot!', good:'Got it!', miss:'Blurry…', fled:'It ran away…', tries:'Shots: {n}', caught:'Caught!', new:'New card!', common:'Common', silver:'Silver', gold:'Gold', ultra:'Ultra', real:'Real sighting', coll_h:'Your cards', coll_p:'Walk around, follow tracks and photograph animals. Real sightings give the best cards.', cam:'Camera unavailable — showing a forest.', turn_l:'Turn left', turn_r:'Turn right', close:'Close', ok:'Great!', card_real:'A real animal — {tier} card!', caught_n:'Caught: {n}', tap_shot:'Press the shutter when the ring is smallest', compass:'Turn your phone to see the tracks', walk:'Walk towards the tracks', perm:'Allow the camera and motion sensors' },
    de:{ nearby:'in der Nähe', none:'Gerade ist hier nichts. Neue Tiere erscheinen alle 15 Minuten.', loc:'Schalte den Standort ein, um zu jagen.', tracks:'Spuren', follow:'Folge den Spuren', far:'Komm näher – {m} m', go:'Fangen!', track:'Spuren lesen', found:'Da ist es! Du hast es gefunden.', aim:'Ziele auf das Tier', perfect:'Perfektes Foto!', good:'Geschafft!', miss:'Verwackelt…', fled:'Es ist weggelaufen…', tries:'Fotos: {n}', caught:'Gefangen!', new:'Neue Karte!', common:'Normal', silver:'Silber', gold:'Gold', ultra:'Ultra', real:'Echte Sichtung', coll_h:'Deine Karten', coll_p:'Geh spazieren, folge Spuren und fotografiere Tiere. Echte Sichtungen geben die besten Karten.', cam:'Kamera nicht verfügbar – wir zeigen einen Wald.', turn_l:'Dreh dich nach links', turn_r:'Dreh dich nach rechts', close:'Schließen', ok:'Super!', card_real:'Ein echtes Tier – Karte {tier}!', caught_n:'Gefangen: {n}', tap_shot:'Drück den Auslöser, wenn der Ring am kleinsten ist', compass:'Dreh das Handy, um die Spuren zu sehen', walk:'Geh in Richtung der Spuren', perm:'Erlaube Kamera und Bewegungssensoren' },
    it:{ nearby:'qui vicino', none:'Ora qui non c’è niente. Nuovi animali compaiono ogni 15 minuti.', loc:'Attiva la posizione per cacciare.', tracks:'Tracce', follow:'Segui le tracce', far:'Avvicinati — {m} m', go:'Cattura!', track:'Segui', found:'Eccolo! L’hai trovato.', aim:'Inquadra l’animale', perfect:'Foto perfetta!', good:'Preso!', miss:'Mossa…', fled:'È scappato…', tries:'Foto: {n}', caught:'Catturato!', new:'Nuova carta!', common:'Comune', silver:'Argento', gold:'Oro', ultra:'Ultra', real:'Avvistamento reale', coll_h:'Le tue carte', coll_p:'Cammina, segui le tracce e fotografa gli animali. Gli avvistamenti reali danno le carte migliori.', cam:'Fotocamera non disponibile — mostriamo un bosco.', turn_l:'Girati a sinistra', turn_r:'Girati a destra', close:'Chiudi', ok:'Fantastico!', card_real:'Un animale vero — carta {tier}!', caught_n:'Catturati: {n}', tap_shot:'Premi lo scatto quando l’anello è più piccolo', compass:'Gira il telefono per vedere le tracce', walk:'Cammina verso le tracce', perm:'Consenti fotocamera e sensori di movimento' },
  };
  const ht = (k, v = {}) => { let s = (HT[L_()] || HT.en)[k] ?? HT.en[k] ?? k; for(const [a, b] of Object.entries(v)) s = s.replace('{' + a + '}', b); return s; };
  const sname = id => { const s = SPEC[id]; return s ? (s.n[['pl','en','de','it'].indexOf(L_())] || s.n[1]) : id; };
  const TIER_ORDER = { common:0, silver:1, gold:2, ultra:3 };

  /* ---------- geometry ---------- */
  const R = 6371000, rad = Math.PI / 180;
  const dist = (a, b) => { const x = (b.lng - a.lng) * rad * Math.cos((a.lat + b.lat) / 2 * rad), y = (b.lat - a.lat) * rad; return Math.sqrt(x * x + y * y) * R; };
  const bearing = (a, b) => { const y = Math.sin((b.lng - a.lng) * rad) * Math.cos(b.lat * rad), x = Math.cos(a.lat * rad) * Math.sin(b.lat * rad) - Math.sin(a.lat * rad) * Math.cos(b.lat * rad) * Math.cos((b.lng - a.lng) * rad); return (Math.atan2(y, x) / rad + 360) % 360; };
  const offset = (p, deg, m) => ({ lat:p.lat + Math.cos(deg * rad) * m / 111320, lng:p.lng + Math.sin(deg * rad) * m / (111320 * Math.cos(p.lat * rad)) });
  const angDiff = (a, b) => ((b - a + 540) % 360) - 180;

  /* ---------- spawns: from the server (SQL v15) or generated on the device ---------- */
  const CELL_LAT = 0.003, CELL_LNG = 0.0045, WIN_MIN = 15;
  function h32(str){ let h = 2166136261; for(let i = 0; i < str.length; i++){ h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function rng(seed){ let x = h32(seed) || 1; return () => { x ^= x << 13; x >>>= 0; x ^= x >>> 17; x ^= x << 5; x >>>= 0; return x / 4294967296; }; }
  function localSpawns(p){
    const out = [], wnd = Math.floor(Date.now() / 60000 / WIN_MIN), cx0 = Math.floor(p.lat / CELL_LAT), cy0 = Math.floor(p.lng / CELL_LNG);
    for(let dx = -1; dx <= 1; dx++) for(let dy = -1; dy <= 1; dy++){
      const cx = cx0 + dx, cy = cy0 + dy, r0 = rng(`${cx}:${cy}:${wnd}:wildsy`), count = 1 + Math.floor(r0() * 2);
      for(let n = 0; n < count; n++){
        const r = rng(`${cx}:${cy}:${wnd}:${n}:wildsy`);
        const lat = (cx + r()) * CELL_LAT, lng = (cy + r()) * CELL_LNG;
        const hour = (new Date(wnd * WIN_MIN * 60000).getUTCHours() + lng / 15 + 24) % 24, night = hour < 6 || hour >= 19;
        const ws = C.SPECIES.map(s => s.w * (s.time === 'any' ? 1 : (s.time === 'night') === night ? 2 : 0.3));
        let pick = r() * ws.reduce((a, b) => a + b, 0), i = 0; while(pick > ws[i] && i < ws.length - 1){ pick -= ws[i]; i++; }
        const sp = C.SPECIES[i], tr = r();
        const tier = sp.ultra ? 'ultra' : tr < 0.06 ? 'gold' : tr < 0.24 ? 'silver' : 'common';
        out.push({ key:`${cx}:${cy}:${wnd}:${n}`, species:sp.id, tier, lat, lng, tracked:r() < 0.4, trail:Math.floor(r() * 360), expires:(wnd + 1) * WIN_MIN * 60000 });
      }
    }
    return out;
  }

  /* ---------- local card store (before SQL v15 / demo) ---------- */
  const LOCAL = {
    get(){ return LS.get('dk_cards_local', []); },
    add(c){ const a = this.get(); a.unshift(c); LS.set('dk_cards_local', a.slice(0, 2000)); },
  };

  const H = {
    pos:null, acc:null, watch:null, spawns:[], layer:null, lastFetch:0, lastFetchPos:null, cards:null, fled:new Set(), caughtKeys:new Set(), revealed:new Set(),
    server(){ return !!API?.gameSpawns && H.serverOk !== false; },

    init(){
      if(H.layer || typeof map === 'undefined' || !map) return;
      H.layer = L.layerGroup().addTo(map);
      H.caughtKeys = new Set(LS.get('dk_caught_keys', []));
      injectUi();
      H.loadCards();
      setInterval(() => H.refresh(), 30000);
      map.on('zoomend', () => H.draw());
      document.addEventListener('c3d-ready', () => H.draw());
    },
    // called by the app when the user's location is known; keeps watching while the app is open
    startWatch(){
      if(H.watch != null || !navigator.geolocation) return;
      H.watch = navigator.geolocation.watchPosition(p => {
        H.pos = { lat:p.coords.latitude, lng:p.coords.longitude }; H.acc = p.coords.accuracy || 30;
        try{ const ll = [H.pos.lat, H.pos.lng]; if(meDot) meDot.setLatLng(ll); }catch(e){}
        H.refresh(); H.onMove();
      }, () => {}, { enableHighAccuracy:true, maximumAge:5000, timeout:20000 });
    },
    here(){
      if(H.pos) return H.pos;
      try{ if(meDot) { const ll = meDot.getLatLng(); return { lat:ll.lat, lng:ll.lng }; } }catch(e){}
      if(typeof DEMO !== 'undefined' && DEMO && map){ const c = map.getCenter(); return { lat:c.lat, lng:c.lng }; }
      return null;
    },
    async refresh(force){
      const p = H.here(); if(!p) { H.draw(); return; }
      const moved = !H.lastFetchPos || dist(p, H.lastFetchPos) > 150, stale = Date.now() - H.lastFetch > 60000;
      const expired = H.spawns.some(s => s.expires < Date.now());
      if(force || moved || stale || expired){
        H.lastFetch = Date.now(); H.lastFetchPos = p;
        let list = null;
        if(H.server()){ try{ list = await API.gameSpawns(p.lat, p.lng); }catch(e){ list = null; } if(list === null) H.serverOk = false; }
        if(!list) list = localSpawns(p);
        H.spawns = list.filter(s => !H.caughtKeys.has(s.key) && !H.fled.has(s.key));
      }
      H.draw();
    },
    onMove(){
      const p = H.here(); if(!p) return;
      for(const s of H.spawns) if(s.tracked && !H.revealed.has(s.key) && dist(p, s) < 60){ H.revealed.add(s.key); toast('🐾 ' + ht('found'), 'xp'); AN.track('hunt_found', { species:s.species, tier:s.tier }); }
      if(ENC.mode === 'track' && ENC.s && dist(p, ENC.s) < 60){ ENC.toEncounter(); }
      H.draw();
    },
    visible(){ const p = H.here(); return p ? H.spawns.map(s => ({ ...s, d:dist(p, s) })).filter(s => s.d < 400).sort((a, b) => a.d - b.d) : []; },
    draw(){
      if(!H.layer) return;
      H.layer.clearLayers();
      const p = H.here(), list = H.visible();
      const fab = $('#huntFab');
      if(fab){ fab.hidden = !p; fab.querySelector('b').textContent = list.length; fab.classList.toggle('has', list.length > 0); }
      if(!p || map.getZoom() < 13) return;
      for(const s of list){
        const hidden = s.tracked && !H.revealed.has(s.key) && s.d >= 60;
        if(hidden){
          // trail of prints leading away from the animal
          const fp = footHtml(s.species);
          for(let i = 1; i <= 5; i++){
            const pt = offset(s, s.trail, 18 * i + 10), rot = (s.trail + 180) % 360;
            L.marker([pt.lat, pt.lng], { interactive:i === 5, icon:L.divIcon({ className:'', iconSize:[22,22], iconAnchor:[11,11],
              html:`<div class="hfoot" style="transform:rotate(${rot}deg) translateX(${i % 2 ? 4 : -4}px);opacity:${.35 + i * .12}">${fp}</div>` }) })
              .on('click', () => ENC.open(s, 'track')).addTo(H.layer);
          }
          L.marker([s.lat, s.lng], { icon:L.divIcon({ className:'', iconSize:[34,34], iconAnchor:[17,17], html:`<div class="hq">?</div>` }) })
            .on('click', () => ENC.open(s, 'track')).addTo(H.layer);
        } else {
          L.marker([s.lat, s.lng], { zIndexOffset:500, icon:L.divIcon({ className:'', iconSize:[54,54], iconAnchor:[27,40],
            html:`<div class="hpin t-${s.tier}">${art(s.species)}</div>` }) })
            .on('click', () => ENC.open(s, 'catch')).addTo(H.layer);
        }
      }
    },
    openList(){
      const p = H.here();
      if(!p){ toast(ht('loc')); try{ locate(false, 'hunt'); }catch(e){} return; }
      const list = H.visible();
      $('#mcard').innerHTML = `<div class="hlist"><h3>🐾 ${list.length} ${esc(ht('nearby'))}</h3>
        ${list.length ? list.map(s => { const hid = s.tracked && !H.revealed.has(s.key) && s.d >= 60;
          return `<button class="hrow" data-k="${esc(s.key)}">${hid ? `<span class="hq sm">?</span>` : `<span class="hmini t-${s.tier}">${art(s.species)}</span>`}
            <span><b>${esc(hid ? ht('tracks') : sname(s.species))}</b><small>${hid ? esc(ht('follow')) : esc(ht(s.tier))} · ${Math.round(s.d)} m</small></span>
            <span class="hgo">${esc(hid ? ht('track') : s.d <= 60 ? ht('go') : Math.round(s.d) + ' m')}</span></button>`; }).join('')
          : `<p class="muted">${esc(ht('none'))}</p>`}
        <button class="btn ghost block" id="hlClose">${esc(ht('close'))}</button></div>`;
      $('#modal').hidden = false;
      $('#hlClose').onclick = () => { $('#modal').hidden = true; };
      $$('#mcard [data-k]').forEach(b => b.onclick = () => { const s = H.spawns.find(x => x.key === b.dataset.k); $('#modal').hidden = true; if(!s) return;
        const hid = s.tracked && !H.revealed.has(s.key) && dist(p, s) >= 60; ENC.open(s, hid ? 'track' : 'catch'); });
      AN.track('hunt_list', { n:list.length });
    },

    /* ---------- cards ---------- */
    async loadCards(){
      let list = null;
      if(API?.gameCards){ try{ list = await API.gameCards(); }catch(e){ list = null; } }
      H.cards = (list || []).concat(list ? [] : LOCAL.get());
      H.cards.forEach(c => c.spawn_key && H.caughtKeys.add(c.spawn_key));
      renderPanelIfOpen?.('atlas');
    },
    async saveCatch(s){
      let r = null;
      if(H.server() && API.gameCatch){ try{ r = await API.gameCatch(s.key, H.here()); }catch(e){ r = null; } }
      if(!r){ r = { ok:true, species:s.species, tier:s.tier }; LOCAL.add({ species:s.species, tier:s.tier, source:'wild', caught_at:new Date().toISOString(), spawn_key:s.key }); }
      if(!r.ok){ toast(r.reason === 'far' ? ht('far', { m:r.m || '?' }) : r.reason === 'caught' ? ht('caught') : r.reason === 'limit' ? '⏳' : ht('fled')); H.spawns = H.spawns.filter(x => x.key !== s.key); H.draw(); return null; }
      H.caughtKeys.add(s.key); LS.set('dk_caught_keys', [...H.caughtKeys].slice(-300));
      const isNew = !(H.cards || []).some(c => c.species === r.species && c.tier === r.tier);
      (H.cards ||= []).unshift({ species:r.species, tier:r.tier, source:'wild', caught_at:new Date().toISOString(), spawn_key:s.key });
      H.spawns = H.spawns.filter(x => x.key !== s.key); H.draw();
      AN.track('hunt_catch', { species:r.species, tier:r.tier, new:isNew });
      return { ...r, isNew };
    },
    // a real sighting (from the report form) gives a strong card: photo → gold, no photo → silver; traces: photo → silver, else common
    async fromSighting(id, info = {}){
      const g = C.SPECIES.find(s => (s.real || []).includes(info.name_pl));
      let r = null;
      if(API?.gameCardFromSighting && id){ try{ r = await API.gameCardFromSighting(id); }catch(e){ r = null; } }
      if(!r){
        if(!g) return;
        const tier = info.evidence === 'traces' ? (info.photo ? 'silver' : 'common') : (info.photo ? 'gold' : 'silver');
        r = { ok:true, species:g.id, tier }; LOCAL.add({ species:g.id, tier, source:'real', caught_at:new Date().toISOString() });
      }
      if(!r?.ok || !r.species) return;
      const isNew = !(H.cards || []).some(c => c.species === r.species && c.tier === r.tier);
      (H.cards ||= []).unshift({ species:r.species, tier:r.tier, source:'real', caught_at:new Date().toISOString() });
      AN.track('hunt_real_card', { species:r.species, tier:r.tier });
      // show after the XP reward screen closes
      const wait = () => new Promise(res => { const t0 = Date.now(); const iv = setInterval(() => { if($('#modal').hidden || Date.now() - t0 > 60000){ clearInterval(iv); res(); } }, 300); });
      await wait(); revealCard({ ...r, isNew, real:true });
    },
    collectionHtml(){
      const cards = H.cards || [], by = {};
      for(const c of cards){ (by[c.species] ||= { common:0, silver:0, gold:0, ultra:0, real:0 })[c.tier]++; if(c.source === 'real') by[c.species].real++; }
      const uniq = new Set(cards.map(c => c.species + ':' + c.tier)).size;
      const total = C.SPECIES.reduce((a, s) => a + (s.ultra ? 1 : 3), 0);
      return `<div class="sec gcoll" id="gColl"><div class="sec-h"><h3>🃏 ${esc(ht('coll_h'))}</h3><span class="mono">${uniq}/${total}</span></div>
        <p class="muted" style="margin:0 0 10px;font-size:13px">${esc(ht('coll_p'))}</p>
        <div class="gcgrid">${C.SPECIES.map(s => { const b = by[s.id], best = b ? ['ultra','gold','silver','common'].find(t => b[t]) : null;
          return `<button class="gcmini${best ? ' t-' + best : ' locked'}" data-sp="${s.id}"><span class="art">${art(s.id)}</span><b>${esc(best ? sname(s.id) : '???')}</b>
            <span class="gems">${s.ultra ? `<i class="g ultra${b?.ultra ? ' on' : ''}"></i>` : ['common','silver','gold'].map(t => `<i class="g ${t}${b?.[t] ? ' on' : ''}"></i>`).join('')}</span></button>`; }).join('')}</div></div>`;
    },
    bindCollection(){ $$('#gColl [data-sp]').forEach(b => b.onclick = () => cardDetail(b.dataset.sp)); },
  };

  /* ---------- footprints ---------- */
  const FOOT = { paw:'<svg viewBox="0 0 24 24"><ellipse cx="12" cy="15" rx="5" ry="4.5"/><circle cx="6" cy="8.5" r="2.2"/><circle cx="10" cy="5.5" r="2.2"/><circle cx="14" cy="5.5" r="2.2"/><circle cx="18" cy="8.5" r="2.2"/></svg>',
    hoof:'<svg viewBox="0 0 24 24"><path d="M11 3 C7 4 6 12 8 19 C9 21 11 21 11 19 Z"/><path d="M13 3 C17 4 18 12 16 19 C15 21 13 21 13 19 Z"/></svg>',
    bird:'<svg viewBox="0 0 24 24"><path d="M12 22 L12 10 M12 10 L5 3 M12 10 L19 3 M12 10 L12 2" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" fill="none"/></svg>',
    hare:'<svg viewBox="0 0 24 24"><ellipse cx="9" cy="8" rx="3" ry="6"/><ellipse cx="15" cy="8" rx="3" ry="6"/><ellipse cx="12" cy="19" rx="2.5" ry="3.5"/></svg>' };
  const footKind = id => ({ boar:'hoof', deer:'hoof', unicorn:'hoof', spirit_moose:'hoof', owl:'bird', heron:'bird', hare:'hare' })[id] || 'paw';
  const footHtml = id => FOOT[footKind(id)];

  /* ---------- encounter: camera + creature, or tracking with prints ---------- */
  const ENC = {
    s:null, mode:null, stream:null, raf:0, heading:null, anchor:0, tries:3, t0:0, busy:false, orient:false,
    async open(s, mode){
      const p = H.here(); if(!p){ toast(ht('loc')); return; }
      const d = dist(p, s);
      if(mode === 'catch' && d > 70 && !(typeof DEMO !== 'undefined' && DEMO)){ toast(ht('far', { m:Math.round(d) })); return; }
      ENC.s = s; ENC.mode = mode; ENC.tries = s.tier === 'ultra' ? 4 : 3; ENC.busy = false;
      const el = $('#hunt'); el.hidden = false; el.className = 'hunt m-' + mode + ' t-' + s.tier;
      const has3d = mode === 'catch' && window.C3D?.has(s.species);
      $('#huntCr').innerHTML = `<div class="hunt-aura"></div>${has3d ? `<div class="c3d" id="huntC3d">${art(s.species)}</div>` : C.svg(s.species)}<div class="hunt-ring" id="huntRing"></div>`;
      ENC.view?.dispose(); ENC.view = null;
      if(has3d){ const host = $('#huntC3d');
        ENC.view = C3D.mount(host, s.species, { tier:s.tier, yaw:-0.45, dpr:1.75,
          onReady:() => host.querySelectorAll(':scope > :not(canvas)').forEach(e => e.remove()),
          onFail:() => { host.innerHTML = C.svg(s.species); } }); }
      $('#huntTitle').textContent = mode === 'track' ? ht('follow') : `${sname(s.species)} · ${ht(s.tier)}`;
      ENC.msg(mode === 'track' ? ht('compass') : ht('tap_shot'));
      ENC.updTries();
      AN.track('hunt_open', { mode, species:s.species, tier:s.tier, d:Math.round(d) });
      await ENC.sensors(); await ENC.camera();
      ENC.anchor = ENC.heading ?? 0; ENC.t0 = performance.now();
      cancelAnimationFrame(ENC.raf); ENC.loop();
    },
    async sensors(){
      if(ENC.orient) return;
      try{ if(typeof DeviceOrientationEvent !== 'undefined' && DeviceOrientationEvent.requestPermission) await DeviceOrientationEvent.requestPermission(); }catch(e){}
      const on = e => {
        let hd = e.webkitCompassHeading != null ? e.webkitCompassHeading : (e.absolute || e.type === 'deviceorientationabsolute') && e.alpha != null ? 360 - e.alpha : null;
        if(hd == null && e.alpha != null) hd = 360 - e.alpha;
        if(hd != null){ ENC.heading = ENC.heading == null ? hd : ENC.heading + angDiff(ENC.heading, hd) * 0.25; }
        ENC.beta = e.beta;
      };
      window.addEventListener('deviceorientationabsolute', on, true);
      window.addEventListener('deviceorientation', on, true);
      ENC.orient = true;
    },
    async camera(){
      const v = $('#huntCam');
      if(ENC.stream){ v.hidden = false; return; }
      try{
        ENC.stream = await navigator.mediaDevices.getUserMedia({ video:{ facingMode:{ ideal:'environment' } }, audio:false });
        v.srcObject = ENC.stream; v.hidden = false; await v.play().catch(() => {});
        $('#hunt').classList.add('cam');
      }catch(e){ v.hidden = true; $('#hunt').classList.remove('cam'); ENC.msg(ht('cam')); AN.track('hunt_nocam', { err:String(e?.name || e).slice(0, 40) }); }
    },
    close(){
      cancelAnimationFrame(ENC.raf);
      if(ENC.stream){ ENC.stream.getTracks().forEach(t => t.stop()); ENC.stream = null; }
      ENC.view?.dispose(); ENC.view = null;
      $('#hunt').hidden = true; ENC.s = null; ENC.mode = null;
    },
    msg(t){ const m = $('#huntMsg'); m.textContent = t; m.classList.remove('pop'); void m.offsetWidth; m.classList.add('pop'); },
    updTries(){ $('#huntTries').textContent = ENC.mode === 'catch' ? ht('tries', { n:ENC.tries }) : ''; },
    ringScale(now){ const T = { common:1700, silver:1350, gold:1050, ultra:850 }[ENC.s.tier] || 1500, ph = ((now - ENC.t0) % T) / T; return 0.55 + 1.05 * Math.abs(Math.cos(Math.PI * ph)); },
    loop(){
      const now = performance.now(), W = innerWidth, Hh = innerHeight, s = ENC.s; if(!s) return;
      if(ENC.mode === 'catch'){
        // the animal stays put in the world: when you turn the phone it slides across the screen
        let dx;
        if(ENC.heading != null){ dx = angDiff(ENC.heading, ENC.anchor) / 60 * W; if(s.tier !== 'common' && Math.random() < 0.004) ENC.anchor += (Math.random() - .5) * (s.tier === 'silver' ? 16 : 28); }
        else dx = Math.sin(now / (s.tier === 'common' ? 1600 : 1100)) * W * (s.tier === 'common' ? .12 : .22);
        const dy = Math.sin(now / 700) * 8 + (ENC.beta != null ? (ENC.beta - 80) * 3 : 0);
        ENC.dx = dx;
        const cr = $('#huntCr'); cr.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${Math.max(-Hh * .3, Math.min(Hh * .3, dy))}px))`;
        $('#huntRing').style.transform = `translate(-50%,-50%) scale(${ENC.ringScale(now).toFixed(3)})`;
        const off = Math.abs(dx) > W * .5;
        const ar = $('#huntArrow'); ar.hidden = !off; if(off) ar.className = 'hunt-arrow ' + (dx < 0 ? 'l' : 'r');
      } else ENC.drawTrack(now);
      ENC.raf = requestAnimationFrame(ENC.loop);
    },
    drawTrack(now){
      const cv = $('#trackCv'), W = cv.width = innerWidth * devicePixelRatio, Hh = cv.height = innerHeight * devicePixelRatio, x = cv.getContext('2d');
      const p = H.here(), s = ENC.s; if(!p) return;
      const d = dist(p, s), br = bearing(p, s), rel = ENC.heading != null ? angDiff(ENC.heading, br) : null;
      $('#huntTries').textContent = `≈ ${Math.round(d)} m`;
      x.clearRect(0, 0, W, Hh);
      const img = ENC.footImg || (ENC.footImg = (() => { const i = new Image(); i.src = 'data:image/svg+xml;utf8,' + encodeURIComponent(footHtml(s.species).replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" fill="#4A2F1C" color="#4A2F1C" ')); return i; })());
      const ang = rel == null ? 0 : Math.max(-80, Math.min(80, rel));
      // perspective trail from the bottom of the screen towards the animal's direction
      for(let i = 0; i < 9; i++){
        const tt = i / 8, depth = 1 - tt * .82, sz = 70 * depth * devicePixelRatio;
        const cx = W / 2 + Math.sin(ang * rad) * tt * W * .55 + (i % 2 ? 1 : -1) * 18 * depth * devicePixelRatio;
        const cy = Hh * .95 - tt * Hh * .45;
        const a = .25 + .65 * depth * (0.6 + 0.4 * Math.sin(now / 300 - i));
        x.save(); x.globalAlpha = a; x.translate(cx, cy); x.rotate(ang * rad * tt); x.scale(1, .55);
        if(img.complete) x.drawImage(img, -sz / 2, -sz / 2, sz, sz); x.restore();
      }
      if(rel != null && Math.abs(rel) > 70) ENC.msg(rel < 0 ? ht('turn_l') : ht('turn_r'));
      else if(!ENC.lastWalk || now - ENC.lastWalk > 6000){ ENC.lastWalk = now; ENC.msg(ht('walk')); }
    },
    toEncounter(){ toast('🐾 ' + ht('found'), 'xp'); H.revealed.add(ENC.s.key); const s = ENC.s; ENC.footImg = null; ENC.open(s, 'catch'); },
    async shoot(){
      if(ENC.busy || ENC.mode !== 'catch' || !ENC.s) return;
      const now = performance.now(), W = innerWidth, sc = ENC.ringScale(now);
      const flash = $('#huntFlash'); flash.classList.remove('go'); void flash.offsetWidth; flash.classList.add('go');
      if(Math.abs(ENC.dx || 0) > W * .22){ ENC.msg(ht('aim')); return; }
      ENC.busy = true;
      const q = sc < .8 ? 'perfect' : sc < 1.15 ? 'good' : 'miss';
      const base = { common:.85, silver:.62, gold:.45, ultra:.32 }[ENC.s.tier], mult = { perfect:1.35, good:1, miss:.45 }[q];
      const ok = Math.random() < Math.min(.97, base * mult);
      AN.track('hunt_shot', { tier:ENC.s.tier, q, ok });
      if(ok){
        ENC.msg(ht(q === 'perfect' ? 'perfect' : 'good'));
        $('#huntCr').classList.add('caught');
        const r = await H.saveCatch(ENC.s);
        setTimeout(() => { $('#huntCr').classList.remove('caught'); ENC.close(); if(r) revealCard(r); }, 700);
      } else {
        ENC.tries--; ENC.updTries();
        ENC.view?.hit();
        $('#huntCr').classList.add('shake'); setTimeout(() => $('#huntCr').classList.remove('shake'), 500);
        if(ENC.tries <= 0){ ENC.msg(ht('fled')); H.fled.add(ENC.s.key); AN.track('hunt_fled', { tier:ENC.s.tier });
          ENC.view?.flee();
          $('#huntCr').classList.add('flee'); setTimeout(() => { $('#huntCr').classList.remove('flee'); ENC.close(); H.spawns = H.spawns.filter(x => x.key !== ENC.s?.key); H.refresh(); }, 1100); }
        else { ENC.msg(ht('miss')); ENC.t0 = performance.now(); }
        setTimeout(() => ENC.busy = false, 450);
      }
    },
  };

  /* ---------- card reveal & detail ---------- */
  function cardHtml(sp, tier, real){
    return `<div class="gcard t-${tier}"><div class="gc-shine"></div><div class="gc-top"><span>${esc(ht(tier))}</span>${tier === 'ultra' ? '✦' : tier === 'gold' ? '★★★' : tier === 'silver' ? '★★' : '★'}</div>
      <div class="gc-art">${art(sp)}</div><div class="gc-name">${esc(sname(sp))}</div>${real ? `<div class="gc-real">📷 ${esc(ht('real'))}</div>` : ''}</div>`;
  }
  function revealCard(r){
    $('#mcard').innerHTML = `<div class="greveal">${r.isNew ? `<div class="gnew">${esc(ht('new'))}</div>` : `<div class="gnew dim">${esc(ht('caught'))}</div>`}
      <div class="gflip">${cardHtml(r.species, r.tier, r.real)}</div>
      ${r.real ? `<p class="muted" style="text-align:center;margin:0">${esc(ht('card_real', { tier:ht(r.tier) }))}</p>` : ''}
      <button class="btn moss block" id="gOk">${esc(ht('ok'))}</button></div>`;
    $('#modal').hidden = false; $('#gOk').onclick = () => { $('#modal').hidden = true; cardView?.dispose(); renderPanelIfOpen?.('atlas'); };
    card3d(r.species, r.tier);
  }
  // live 3D model inside the card (drag to turn it); the thumbnail stays until the model is ready
  let cardView = null;
  function card3d(sp, tier){
    cardView?.dispose(); cardView = null;
    const host = $('#mcard .gc-art'); if(!host || !window.C3D?.has(sp)) return;
    host.classList.add('c3d');
    cardView = C3D.mount(host, sp, { tier, interactive:true, yaw:-0.6, dpr:2,
      onReady:() => host.querySelectorAll(':scope > :not(canvas)').forEach(e => e.remove()) });
  }
  function cardDetail(sp){
    const cs = (H.cards || []).filter(c => c.species === sp);
    if(!cs.length){ return; }
    const best = ['ultra','gold','silver','common'].find(t => cs.some(c => c.tier === t));
    const n = t => cs.filter(c => c.tier === t).length;
    $('#mcard').innerHTML = `<div class="greveal">${cardHtml(sp, best, cs.some(c => c.tier === best && c.source === 'real'))}
      <div class="gcounts">${(SPEC[sp]?.ultra ? ['ultra'] : ['common','silver','gold']).map(t => `<span class="t-${t}"><i class="g ${t} on"></i>${esc(ht(t))} ×${n(t)}</span>`).join('')}</div>
      <p class="muted" style="text-align:center;margin:0;font-size:13px">${esc(ht('caught_n', { n:cs.length }))}</p>
      <button class="btn ghost block" id="gOk">${esc(ht('close'))}</button></div>`;
    $('#modal').hidden = false; $('#gOk').onclick = () => { $('#modal').hidden = true; cardView?.dispose(); };
    card3d(sp, best);
  }

  function injectUi(){
    if($('#hunt')) return;
    const d = document.createElement('div');
    d.innerHTML = `<div id="hunt" class="hunt" hidden>
      <video id="huntCam" playsinline muted autoplay hidden></video><div class="hunt-bg"></div><canvas id="trackCv"></canvas>
      <div class="hunt-top"><button class="hunt-x" id="huntX" aria-label="${esc(ht('close'))}">✕</button><div><b id="huntTitle"></b><small id="huntTries"></small></div></div>
      <div class="hunt-cr" id="huntCr"></div><div class="hunt-arrow" id="huntArrow" hidden></div>
      <div class="hunt-msg" id="huntMsg"></div><div class="hunt-flash" id="huntFlash"></div>
      <button class="hunt-shot" id="huntShot" aria-label="📷"></button></div>
      <button class="hunt-fab" id="huntFab" hidden><span>🐾</span><b>0</b></button>`;
    document.body.append(...d.children);
    $('#huntX').onclick = () => ENC.close();
    $('#huntShot').onclick = () => ENC.shoot();
    $('#huntFab').onclick = () => H.openList();
  }

  window.HUNT = H; window.HUNT_ENC = ENC; window.HUNT_T = ht;
})();
