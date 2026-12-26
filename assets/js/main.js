/* ==========================================================================
   Nirbhaya Shiwakoti — portfolio
   Vanilla JS. No dependencies, no build step, no analytics.
   Header state · reveals · nav scroll-spy · work preview list · copy email ·
   mobile menu · WebGL "Signal bloom" particle galaxy · scroll sky
   (sunset → night → dawn) · follow text · liquid glass
   ========================================================================== */
(function () {
  'use strict';

  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  /* ---------------------------------------------------------------------
     Header — transparent over the hero top, frosted once scrolled
     --------------------------------------------------------------------- */
  const head = $('[data-head]');
  if (head) {
    let headRaf = 0;
    const paintHead = () => {
      headRaf = 0;
      head.classList.toggle('is-stuck', window.scrollY > 24);
    };
    window.addEventListener('scroll', () => {
      if (!headRaf) headRaf = window.requestAnimationFrame(paintHead);
    }, { passive: true });
    paintHead();
  }

  /* ---------------------------------------------------------------------
     Scroll reveals — fast fade-and-rise
     --------------------------------------------------------------------- */
  const revealEls = $$('[data-reveal]');
  revealEls.forEach((el) => {
    const siblings = Array.from(el.parentElement ? el.parentElement.children : []).filter((c) => c.hasAttribute('data-reveal'));
    const index = siblings.indexOf(el);
    if (index > 0) el.style.setProperty('--rd', Math.min(index * 70, 280) + 'ms');
  });
  if (reduceMotion.matches || !('IntersectionObserver' in window)) {
    revealEls.forEach((el) => el.classList.add('is-in'));
  } else {
    const revealObserver = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-in');
          revealObserver.unobserve(entry.target);
        }
      });
    }, { rootMargin: '0px 0px -5% 0px', threshold: 0.06 });
    revealEls.forEach((el) => revealObserver.observe(el));
  }
  const revealAll = () => { if (reduceMotion.matches) revealEls.forEach((el) => el.classList.add('is-in')); };
  if (reduceMotion.addEventListener) reduceMotion.addEventListener('change', revealAll);
  else if (reduceMotion.addListener) reduceMotion.addListener(revealAll);

  /* ---------------------------------------------------------------------
     Header nav scroll-spy
     --------------------------------------------------------------------- */
  const navLinks = $$('[data-nav]');
  const navSections = navLinks
    .map((a) => document.getElementById(a.getAttribute('href').slice(1)))
    .filter(Boolean);
  if (navLinks.length && navSections.length) {
    let spyRaf = 0;
    const updateSpy = () => {
      spyRaf = 0;
      const line = window.innerHeight * 0.4;
      const atBottom = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2;
      let current = '';
      navSections.forEach((sec) => {
        if (sec.getBoundingClientRect().top <= line) current = sec.id;
      });
      if (atBottom) current = navSections[navSections.length - 1].id;
      navLinks.forEach((a) => {
        const on = current !== '' && a.getAttribute('href') === '#' + current;
        a.classList.toggle('is-active', on);
        if (on) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current');
      });
    };
    const requestSpy = () => {
      if (!spyRaf) spyRaf = window.requestAnimationFrame(updateSpy);
    };
    window.addEventListener('scroll', requestSpy, { passive: true });
    window.addEventListener('resize', requestSpy);
    updateSpy();
  }

  /* ---------------------------------------------------------------------
     Selected work — hovering or focusing a row swaps the sticky preview
     --------------------------------------------------------------------- */
  const work = $('[data-work]');
  if (work) {
    const rows = $$('.project', work);
    const previewImgs = $$('[data-preview-img]', work);
    const countEl = $('[data-preview-count]', work);
    const nameEl = $('[data-preview-name]', work);
    let activeId = '';

    const setActive = (id) => {
      if (!id || id === activeId) return;
      const match = rows.find((row) => row.dataset.project === id);
      if (!match) return;
      activeId = id;
      rows.forEach((row) => row.classList.toggle('is-active', row === match));
      previewImgs.forEach((img) => img.classList.toggle('is-active', img.dataset.previewImg === id));
      if (countEl) countEl.textContent = (match.dataset.index || '') + ' / ' + String(rows.length).padStart(2, '0');
      if (nameEl) nameEl.textContent = ($('.project__title', match) || match).textContent.trim();
    };

    rows.forEach((row) => {
      row.addEventListener('pointerenter', (event) => {
        if (event.pointerType === 'touch') return;
        setActive(row.dataset.project);
      });
      row.addEventListener('focusin', () => setActive(row.dataset.project));
    });

    if (rows.length) setActive(rows[0].dataset.project);
  }

  /* ---------------------------------------------------------------------
     Copy email — one-click feedback
     --------------------------------------------------------------------- */
  const copyBtn = $('[data-copy-email]');
  if (copyBtn) {
    const mailLink = $('.contact__mail');
    const email = mailLink
      ? mailLink.getAttribute('href').replace(/^mailto:/i, '').trim()
      : 'nirbhontop@gmail.com';
    const label = $('[data-copy-label]', copyBtn) || copyBtn;
    const status = $('[data-copy-status]');
    let resetTimer = 0;

    const copyText = async (text) => {
      try {
        if (navigator.clipboard && navigator.clipboard.writeText && window.isSecureContext) {
          await navigator.clipboard.writeText(text);
          return true;
        }
      } catch (err) { /* fall through to the legacy path */ }
      try {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.top = '-1000px';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        const ok = document.execCommand('copy');
        ta.remove();
        return ok;
      } catch (err) {
        return false;
      }
    };

    copyBtn.addEventListener('click', async () => {
      const ok = await copyText(email);
      window.clearTimeout(resetTimer);
      if (!ok) {
        if (status) status.textContent = 'Could not copy — select the address instead.';
        return;
      }
      copyBtn.classList.add('is-copied');
      label.textContent = 'Copied';
      if (status) status.textContent = 'Email address copied to clipboard.';
      resetTimer = window.setTimeout(() => {
        copyBtn.classList.remove('is-copied');
        label.textContent = 'Copy';
        if (status) status.textContent = '';
      }, 2400);
    });
  }

  /* ---------------------------------------------------------------------
     Mobile menu overlay
     --------------------------------------------------------------------- */
  const menu = $('[data-menu]');
  const menuOpeners = $$('[data-menu-open]');
  const menuCloseBtn = $('[data-menu-close]');
  let menuReturnFocus = null;

  const isMenuOpen = () => !!(menu && menu.classList.contains('is-open'));

  function setMenu(open, restoreFocus) {
    if (!menu || !menuOpeners.length || open === isMenuOpen()) return;
    if (open) menuReturnFocus = document.activeElement;
    menu.classList.toggle('is-open', open);
    menu.setAttribute('aria-hidden', String(!open));
    menuOpeners.forEach((btn) => btn.setAttribute('aria-expanded', String(open)));
    document.body.classList.toggle('nav-open', open);
    if (open) {
      window.setTimeout(() => {
        if (isMenuOpen() && menuCloseBtn) menuCloseBtn.focus({ preventScroll: true });
      }, 60);
    } else if (restoreFocus !== false) {
      const target = (menuReturnFocus && document.contains(menuReturnFocus)) ? menuReturnFocus : menuOpeners[0];
      window.setTimeout(() => target.focus({ preventScroll: true }), 0);
      menuReturnFocus = null;
    } else {
      menuReturnFocus = null;
    }
  }

  if (menu) {
    menuOpeners.forEach((btn) => btn.addEventListener('click', () => setMenu(true)));
    if (menuCloseBtn) menuCloseBtn.addEventListener('click', () => setMenu(false, true));
    $$('a[href]', menu).forEach((link) => {
      link.addEventListener('click', () => setMenu(false, false));
    });
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && isMenuOpen()) {
        event.preventDefault();
        setMenu(false, true);
        return;
      }
      if (event.key !== 'Tab' || !isMenuOpen()) return;
      const focusables = $$('a[href], button:not([disabled])', menu).filter((el) => el.getClientRects().length > 0);
      if (!focusables.length) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      const active = document.activeElement;
      if (event.shiftKey) {
        if (active === first || !menu.contains(active)) { event.preventDefault(); last.focus(); }
      } else if (active === last) {
        event.preventDefault();
        first.focus();
      }
    });
    const desktopQuery = window.matchMedia('(min-width: 861px)');
    const closeOnDesktop = (event) => { if (event.matches && isMenuOpen()) setMenu(false, true); };
    if (desktopQuery.addEventListener) desktopQuery.addEventListener('change', closeOnDesktop);
    else if (desktopQuery.addListener) desktopQuery.addListener(closeOnDesktop);
  }

  /* ---------------------------------------------------------------------
     Hero "Signal field" — a live WebGL particle vortex.
     ~150k additive points form a three-armed spiral tilted in 3D and slowly
     turning. Moving the pointer parts the dust around the cursor; a click
     or tap fires a scatter burst. Reduced motion draws one static frame.
     --------------------------------------------------------------------- */
  function initSignalField() {
    const hero = $('[data-field-hero]');
    const canvas = $('[data-field]', hero || document);
    if (!hero || !canvas) return;
    const root = document.documentElement;
    hero.dataset.fieldState = 'off';
    hero.dataset.scatter = 'false';
    hero.dataset.burst = 'false';

    let gl = null;
    try {
      gl = canvas.getContext('webgl', { alpha: true, antialias: false, premultipliedAlpha: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' })
        || canvas.getContext('experimental-webgl', { alpha: true, antialias: false, premultipliedAlpha: true, preserveDrawingBuffer: true });
    } catch (err) { gl = null; }
    if (!gl) { root.classList.add('no-gl'); return; }

    const VERT = [
      'precision highp float;',
      'attribute vec3 aPos;',
      'attribute vec3 aColor;',
      'attribute vec4 aMeta;', /* size, seed, angular speed, alpha */
      'uniform float uTime;',
      'uniform vec2 uCenter;',
      'uniform float uInvS;',
      'uniform float uAspect;',
      'uniform vec2 uMouse;',
      'uniform vec2 uParallax;',
      'uniform vec2 uWake;',
      'uniform float uWaveR;',
      'uniform float uWaveAmp;',
      'uniform float uEnergy;',
      'uniform float uBurst;',
      'uniform float uIntro;',
      'uniform float uDpr;',
      'uniform float uSize;',
      'varying vec3 vColor;',
      'varying float vAlpha;',
      'void main(){',
      '  vec3 p = aPos;',
      '  float seed = aMeta.y;',
      '  float ang = uTime * aMeta.z;',
      '  float c = cos(ang), s = sin(ang);',
      '  p.xz = mat2(c, -s, s, c) * p.xz;',
      '  float tx = 1.04; float cx = cos(tx), sx = sin(tx);',
      '  p.yz = mat2(cx, -sx, sx, cx) * p.yz;',
      '  float tz = -0.16; float cz = cos(tz), sz = sin(tz);',
      '  p.xy = mat2(cz, -sz, sz, cz) * p.xy;',
      /* gentle 3D parallax: the whole galaxy leans toward the pointer */
      '  float pa = uParallax.x * 0.24; float cpa = cos(pa), spa = sin(pa);',
      '  p.xz = mat2(cpa, -spa, spa, cpa) * p.xz;',
      '  float pb = -uParallax.y * 0.18; float cpb = cos(pb), spb = sin(pb);',
      '  p.yz = mat2(cpb, -spb, spb, cpb) * p.yz;',
      '  p += normalize(p + 1e-4) * (sin(uTime * 0.6 + seed * 17.0) * 0.006);',
      '  vec2 ndc = vec2(p.x * uInvS / uAspect, p.y * uInvS) + uCenter;',
      '  float front = clamp(0.5 + p.z * 0.55, 0.0, 1.0);',
      '  float ie = 1.0 - uIntro;', /* assemble from a scattered cloud */
      '  vec2 r2 = vec2(sin(seed * 91.7), cos(seed * 57.3));',
      '  ndc += r2 * ie * 0.26;',
      '  ndc = uCenter + (ndc - uCenter) * (1.0 + ie * 0.45);',
      /* pointer scatter: radial push + swirl + directional wake, in aspect-corrected NDC */
      '  vec2 d = ndc - uMouse;',
      '  d.x *= uAspect;',
      '  float dist = length(d);',
      '  float f = smoothstep(0.29, 0.0, dist);',
      '  f = f * f;',
      '  vec2 dir = d / max(dist, 1e-4);',
      '  float push = f * (0.065 + 0.21 * seed) * uEnergy;',
      '  vec2 pv = dir * push + vec2(-dir.y, dir.x) * push * 0.72 * (seed - 0.35);',
      '  pv += uWake * (0.35 + 0.65 * seed) * f * (0.45 + 0.55 * uEnergy);',
      '  pv.x /= uAspect;',
      '  ndc += pv;',
      '  float lit = f * uEnergy;',
      /* expanding shockwave ring + burst, both relative to the galaxy centre */
      '  vec2 fromC = ndc - uCenter;',
      '  float fc = length(fromC);',
      '  vec2 rad = fromC / max(fc, 1e-4);',
      '  float wd = (fc - uWaveR) / 0.085;',
      '  float ring = exp(-wd * wd) * uWaveAmp;',
      '  ndc += rad * ring * (0.11 + 0.14 * seed);',
      '  vec2 rndB = normalize(vec2(sin(seed * 47.3 + 1.0), cos(seed * 83.1)) + 1e-4);',
      '  ndc += (rad * (0.20 + 0.46 * seed) + rndB * 0.22 + vec2(-rad.y, rad.x) * 0.30 * (seed - 0.4)) * uBurst * (0.55 + fc * 0.95);',
      '  gl_Position = vec4(ndc, 0.0, 1.0);',
      '  float tw = 0.72 + 0.28 * sin(uTime * (0.5 + seed * 1.9) + seed * 43.0);',
      '  gl_PointSize = max(aMeta.x * uDpr * uSize * (0.82 + 0.34 * front) * (0.9 + 0.2 * tw) * (1.0 + lit * 0.22), 1.0);',
      '  vColor = aColor;',
      '  vAlpha = aMeta.w * (0.62 + 0.38 * tw) * uIntro * (0.7 + 0.3 * front) * (1.0 + lit * 0.6 + ring * 0.85 + uBurst * 0.25);',
      '}'
    ].join('\n');

    const FRAG = [
      'precision mediump float;',
      'varying vec3 vColor;',
      'varying float vAlpha;',
      'void main(){',
      '  vec2 q = gl_PointCoord - 0.5;',
      '  float d = dot(q, q);',
      '  if (d > 0.25) discard;',
      '  float a = 1.0 - smoothstep(0.0, 0.25, d);',
      '  a = pow(a, 2.4);',
      '  gl_FragColor = vec4(vColor * a * vAlpha, a * vAlpha);',
      '}'
    ].join('\n');

    let prog = null;
    try {
      const compile = (type, src) => {
        const sh = gl.createShader(type);
        gl.shaderSource(sh, src);
        gl.compileShader(sh);
        if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh) || 'shader');
        return sh;
      };
      prog = gl.createProgram();
      gl.attachShader(prog, compile(gl.VERTEX_SHADER, VERT));
      gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, FRAG));
      gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog) || 'link');
      gl.useProgram(prog);
    } catch (err) {
      root.classList.add('no-gl');
      return;
    }

    const U = {};
    ['uTime', 'uCenter', 'uInvS', 'uAspect', 'uMouse', 'uParallax', 'uWake', 'uWaveR', 'uWaveAmp', 'uEnergy', 'uBurst', 'uIntro', 'uDpr', 'uSize']
      .forEach((name) => { U[name] = gl.getUniformLocation(prog, name); });

    const REDUCED = reduceMotion.matches;
    const coarse = window.matchMedia('(pointer: coarse)').matches;
    const N = coarse ? 68000 : 150000;

    function gauss() {
      let u = 0, v = 0;
      while (u === 0) u = Math.random();
      while (v === 0) v = Math.random();
      return Math.sqrt(-2 * Math.log(u)) * Math.cos(6.283185307 * v);
    }
    const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
    const C = {
      sage: [0.95, 0.99, 0.95], ice: [0.74, 0.80, 1.0], peri: [0.42, 0.49, 1.0],
      indigo: [0.24, 0.29, 0.93], deep: [0.16, 0.19, 0.66]
    };
    function diskColor(r, seed) {
      let c;
      if (r < 0.24) c = mix(C.sage, C.ice, r / 0.24);
      else if (r < 0.62) c = mix(C.ice, C.peri, (r - 0.24) / 0.38);
      else c = mix(C.peri, r < 0.88 ? C.indigo : C.deep, (r - 0.62) / 0.38);
      if (seed > 0.95) c = mix(c, C.sage, 0.6);
      return c;
    }

    const pos = new Float32Array(N * 3), col = new Float32Array(N * 3), meta = new Float32Array(N * 4);
    const TAU = Math.PI * 2, ARMS = 3, WIND = 2.35;
    let i = 0;
    function put(x, y, z, c, size, speed, alpha) {
      if (i >= N) return;
      pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z;
      col[i * 3] = c[0]; col[i * 3 + 1] = c[1]; col[i * 3 + 2] = c[2];
      meta[i * 4] = size; meta[i * 4 + 1] = Math.random(); meta[i * 4 + 2] = speed; meta[i * 4 + 3] = alpha;
      i++;
    }

    /* 1 — three logarithmic spiral arms (55%) */
    const nArms = Math.floor(N * 0.55);
    for (let k = 0; k < nArms; k++) {
      const r = 0.07 + 0.95 * Math.pow(Math.random(), 0.92);
      const arm = Math.floor(Math.random() * ARMS);
      const seed = Math.random();
      const theta = arm * TAU / ARMS + WIND * Math.log(r / 0.07) + gauss() * (0.085 + 0.13 * r) + gauss() * 0.07;
      const rr = Math.max(0.02, r + gauss() * 0.016);
      const y = gauss() * (0.026 + 0.06 * Math.exp(-rr * 7)) + 0.011 * Math.sin(theta * 2 + rr * 22);
      const c = diskColor(Math.min(rr, 1.1), seed);
      const spark = seed > 0.955;
      const size = spark ? 2.3 + Math.random() * 1.6 : 0.9 + Math.random() * 1.1;
      const alpha = (spark ? 0.95 : 0.42 + Math.random() * 0.38) * (1 - 0.28 * Math.min(rr, 1));
      put(Math.cos(theta) * rr, y, Math.sin(theta) * rr, c, size, 0.055 + (1 - rr) * 0.02, alpha);
    }
    /* 2 — bright central bulge (8%) */
    const nBulge = Math.floor(N * 0.08);
    for (let k = 0; k < nBulge; k++) {
      const c = mix(C.sage, C.ice, Math.random() * 0.45);
      put(gauss() * 0.075, gauss() * 0.055, gauss() * 0.075, c, 0.8 + Math.random() * 1.1, 0.06, 0.34 + Math.random() * 0.34);
    }
    /* 3 — soft halo dust (20%) */
    const nHalo = Math.floor(N * 0.2);
    for (let k = 0; k < nHalo; k++) {
      const u = Math.random() * 2 - 1, a = Math.random() * TAU, rad = 0.16 + 0.98 * Math.pow(Math.random(), 0.72);
      const xy = Math.sqrt(1 - u * u);
      const c = mix(C.peri, k % 5 === 0 ? C.ice : C.deep, Math.random() * 0.8);
      put(Math.cos(a) * xy * rad, u * rad * 0.62, Math.sin(a) * xy * rad, c, 0.7 + Math.random() * 0.95, 0.022, 0.14 + Math.random() * 0.24);
    }
    /* 4 — thin orbital ring (11%) */
    const nRing = Math.floor(N * 0.11);
    for (let k = 0; k < nRing; k++) {
      const a = Math.random() * TAU, rr = 0.84 + gauss() * 0.022;
      const c = mix(C.ice, C.peri, Math.random() * 0.5);
      put(Math.cos(a) * rr, gauss() * 0.012, Math.sin(a) * rr, c, 0.9 + Math.random() * 1.1, 0.05, 0.42 + Math.random() * 0.34);
    }
    /* 5 — far dust (the remainder) */
    while (i < N) {
      const a = Math.random() * TAU, rr = 0.95 + Math.random() * 0.75;
      const c = mix(C.indigo, C.deep, Math.random());
      put(Math.cos(a) * rr, gauss() * 0.12, Math.sin(a) * rr, c, 0.6 + Math.random() * 0.7, 0.014, 0.10 + Math.random() * 0.2);
    }

    const bind = (data, size, name) => {
      const buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
      const loc = gl.getAttribLocation(prog, name);
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 0, 0);
    };
    bind(pos, 3, 'aPos');
    bind(col, 3, 'aColor');
    bind(meta, 4, 'aMeta');

    gl.disable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    gl.clearColor(0, 0, 0, 0);
    const clear = () => gl.clear(gl.COLOR_BUFFER_BIT);

    const S = { invS: 0.9, aspect: 1, size: 1, dpr: 1, draw: N, cy: 0.615 };
    let time = 0, energy = 0, burst = 0, intro = 1, introStart = 0, raf = 0, last = 0, visible = true, lastScatter = false;
    let waveAge = -1, lastPointerTime = 0;
    let frames = 0, sampleStart = 0;
    const mouse = { x: -10, y: -10, active: false, lastMove: 0 };
    const par = { x: 0, y: 0 };
    const wake = { x: 0, y: 0 };

    function resize() {
      const r = hero.getBoundingClientRect();
      const w = Math.max(1, Math.round(r.width)), h = Math.max(1, Math.round(r.height));
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      let cw = Math.round(w * dpr), ch = Math.round(h * dpr);
      const maxPx = 2.6e6;
      if (cw * ch > maxPx) { const k = Math.sqrt(maxPx / (cw * ch)); cw = Math.round(cw * k); ch = Math.round(ch * k); }
      if (canvas.width !== cw || canvas.height !== ch) { canvas.width = cw; canvas.height = ch; }
      S.aspect = w / h;
      S.invS = (2 * Math.min(w * 0.44, h * 0.47)) / h;
      S.size = Math.min(1.2, Math.max(0.68, Math.min(w, h) / 900));
      S.dpr = cw / w;
      S.cy = w < 700 ? 0.585 : 0.615;
      gl.viewport(0, 0, cw, ch);
      if (REDUCED) draw(0);
    }

    function draw(t) {
      clear();
      gl.uniform1f(U.uTime, t);
      gl.uniform2f(U.uCenter, 0, 1 - 2 * S.cy);
      gl.uniform1f(U.uInvS, S.invS);
      gl.uniform1f(U.uAspect, S.aspect);
      gl.uniform2f(U.uMouse, mouse.x, mouse.y);
      gl.uniform2f(U.uParallax, par.x, par.y);
      gl.uniform2f(U.uWake, wake.x * 0.16, wake.y * 0.16);
      let waveR = 0, waveAmp = 0;
      if (waveAge >= 0) {
        const wp = Math.min(1, waveAge / 0.95);
        waveR = 0.06 + wp * 1.08;
        waveAmp = Math.pow(1 - wp, 1.5) * 0.95;
      }
      gl.uniform1f(U.uWaveR, waveR);
      gl.uniform1f(U.uWaveAmp, waveAmp);
      gl.uniform1f(U.uEnergy, energy);
      gl.uniform1f(U.uBurst, burst);
      gl.uniform1f(U.uIntro, REDUCED ? 1 : intro);
      gl.uniform1f(U.uDpr, S.dpr);
      gl.uniform1f(U.uSize, S.size);
      gl.drawArrays(gl.POINTS, 0, S.draw);
      if (!REDUCED) {
        hero.style.setProperty('--px', par.x.toFixed(3));
        hero.style.setProperty('--py', par.y.toFixed(3));
      }
    }

    function frame(now) {
      raf = 0;
      if (!visible) return;
      const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
      last = now;
      time += dt;
      const t = Math.min(1, (now - introStart) / 1500);
      intro = 1 - Math.pow(1 - t, 3);
      const moving = mouse.active && (now - mouse.lastMove) < 220;
      energy += ((moving ? 1 : 0) - energy) * Math.min(1, dt * (moving ? 8 : 2.4));
      if (energy < 0.002) energy = 0;
      const wd = Math.exp(-dt * 6.5);
      wake.x *= wd; wake.y *= wd;
      /* galaxy + wordmark parallax lean toward the pointer */
      const px = mouse.active ? Math.max(-1, Math.min(1, mouse.x)) : 0;
      const py = mouse.active ? Math.max(-1, Math.min(1, mouse.y)) : 0;
      const pk = Math.min(1, dt * 3.2);
      par.x += (px - par.x) * pk;
      par.y += (py - par.y) * pk;
      burst *= Math.exp(-dt * 3.4);
      if (burst < 0.002) {
        burst = 0;
        if (hero.dataset.burst !== 'false') hero.dataset.burst = 'false';
      }
      if (waveAge >= 0) {
        waveAge += dt;
        if (waveAge > 0.95) waveAge = -1;
      }
      const scattering = energy > 0.16;
      if (scattering !== lastScatter) { lastScatter = scattering; hero.dataset.scatter = String(scattering); }
      draw(time);
      /* Adaptive quality: if frames run slow, draw fewer points. */
      frames++;
      if (!sampleStart) sampleStart = now;
      if (frames >= 100) {
        const avg = (now - sampleStart) / frames;
        if (avg > 30 && S.draw > 48000) S.draw = Math.max(48000, Math.round(S.draw * 0.7));
        frames = 0; sampleStart = now;
      }
      raf = window.requestAnimationFrame(frame);
    }

    function start() {
      if (REDUCED || raf || !visible || !prog) return;
      last = performance.now();
      if (!introStart) introStart = last;
      raf = window.requestAnimationFrame(frame);
    }
    function stop() { if (raf) window.cancelAnimationFrame(raf); raf = 0; }

    function setPointer(ev) {
      const r = hero.getBoundingClientRect();
      const nx = ((ev.clientX - r.left) / r.width) * 2 - 1;
      const ny = 1 - ((ev.clientY - r.top) / r.height) * 2;
      const now = performance.now();
      if (mouse.active && lastPointerTime) {
        const dtp = Math.max(0.008, (now - lastPointerTime) / 1000);
        const vx = Math.max(-2.4, Math.min(2.4, (nx - mouse.x) / dtp));
        const vy = Math.max(-2.4, Math.min(2.4, (ny - mouse.y) / dtp));
        wake.x += (vx - wake.x) * 0.32;
        wake.y += (vy - wake.y) * 0.32;
      }
      mouse.x = nx;
      mouse.y = ny;
      mouse.active = true;
      mouse.lastMove = now;
      lastPointerTime = now;
    }

    if (!REDUCED) {
      hero.addEventListener('pointermove', setPointer, { passive: true });
      hero.addEventListener('pointerup', (ev) => { if (ev.pointerType === 'touch') mouse.active = false; }, { passive: true });
      hero.addEventListener('pointerdown', (ev) => {
        setPointer(ev);
        burst = 1;
        waveAge = 0;
        hero.dataset.burst = 'true';
        start();
      }, { passive: true });
      const release = () => { mouse.active = false; lastPointerTime = 0; wake.x = 0; wake.y = 0; };
      hero.addEventListener('pointerleave', release, { passive: true });
      hero.addEventListener('pointercancel', release, { passive: true });
    }

    canvas.addEventListener('webglcontextlost', (ev) => {
      ev.preventDefault();
      stop();
      hero.dataset.fieldState = 'off';
      hero.dataset.scatter = 'false';
      hero.dataset.burst = 'false';
      root.classList.add('no-gl');
    }, false);

    if ('ResizeObserver' in window) new ResizeObserver(resize).observe(hero);
    else window.addEventListener('resize', resize);
    if ('IntersectionObserver' in window) {
      new IntersectionObserver((entries) => {
        visible = entries[0].isIntersecting;
        if (visible) start(); else stop();
      }, { threshold: 0.01 }).observe(hero);
    }

    resize();
    if (REDUCED) {
      draw(0);
      hero.dataset.fieldState = 'static';
    } else {
      intro = 0;
      introStart = performance.now();
      draw(0);
      start();
      hero.dataset.fieldState = 'live';
    }
  }

  /* ---------------------------------------------------------------------
     Scroll sky — sunset → night → dawn.
     Scroll progress p (0..1) drives the fixed sky layers, the sky clock
     (18:20 golden hour → 00:35 night → 05:50 dawn) and the reading palette:
     .sky-night flips editorial ink to light while the sky is deep blue.
     Reduced motion keeps one static golden-hour sky (p = 0.12).
     --------------------------------------------------------------------- */
  function initSunsetSky() {
    const root = document.documentElement;
    const hero = $('.hero');
    const contact = $('.contact');
    const sky = $('[data-sky]');
    const clockEls = $$('[data-sky-clock]');
    const phaseEls = $$('[data-sky-phase]');
    if (!hero || !contact || !sky) return;
    const clamp01 = (v) => Math.max(0, Math.min(1, v));
    const smooth = (v) => { const c = clamp01(v); return c * c * (3 - 2 * c); };

    // Narrative sky clock: [progress, minutes after 18:20]
    const SKY_STOPS = [[0, 0], [0.1, 40], [0.24, 95], [0.35, 195], [0.58, 375], [0.68, 530], [0.8, 630], [0.86, 656], [1, 690]];
    const SLUGS = { 'Golden hour': 'golden-hour', Sunset: 'sunset', Dusk: 'dusk', Night: 'night', 'First light': 'first-light', Dawn: 'dawn' };
    const NIGHT_FROM = 0.335;
    const NIGHT_TO = 0.745;

    function skyTime(p) {
      let i = 0;
      while (i < SKY_STOPS.length - 2 && p > SKY_STOPS[i + 1][0]) i++;
      const a = SKY_STOPS[i], b = SKY_STOPS[i + 1];
      const t = clamp01((p - a[0]) / (b[0] - a[0]));
      const total = Math.round(18 * 60 + 20 + a[1] + (b[1] - a[1]) * t);
      const mins = ((total % 1440) + 1440) % 1440;
      return String(Math.floor(mins / 60)).padStart(2, '0') + ':' + String(mins % 60).padStart(2, '0');
    }
    function skyPhase(p) {
      if (p < 0.1) return 'Golden hour';
      if (p < 0.24) return 'Sunset';
      if (p < 0.35) return 'Dusk';
      if (p < 0.68) return 'Night';
      if (p < 0.86) return 'First light';
      return 'Dawn';
    }

    let lastTime = '', lastPhase = '', lastMood = '';
    function paint(p) {
      const night = smooth((p - 0.22) / 0.22);
      const dawn = smooth((p - 0.64) / 0.16);
      const stars = smooth((p - 0.25) / 0.15) * (1 - smooth((p - 0.62) / 0.14));
      const isNight = p >= NIGHT_FROM && p < NIGHT_TO;
      const mood = isNight ? 'night' : (p >= NIGHT_TO ? 'dawn' : 'dusk');

      const setT = clamp01(p / 0.34);
      const setE = smooth(setT);
      const riseT = clamp01((p - 0.66) / 0.34);
      const riseE = smooth(riseT);
      const moonT = clamp01((p - 0.31) / 0.32);
      const moonOp = smooth((p - 0.31) / 0.08) * (1 - smooth((p - 0.58) / 0.08));
      const haze = 0.26 - 0.14 * night + 0.20 * dawn;

      const st = root.style;
      st.setProperty('--sky-p', p.toFixed(3));
      st.setProperty('--sky-night', night.toFixed(3));
      st.setProperty('--sky-dawn', dawn.toFixed(3));
      st.setProperty('--stars', stars.toFixed(3));
      st.setProperty('--moon-op', moonOp.toFixed(3));
      st.setProperty('--moon-x', (70 - 40 * moonT).toFixed(2) + '%');
      st.setProperty('--moon-y', (64 - 46 * Math.sin(moonT * Math.PI / 2)).toFixed(2) + '%');
      st.setProperty('--set-sun-x', (78 - 13 * setE).toFixed(2) + '%');
      st.setProperty('--set-sun-y', (27 + 30 * setE).toFixed(2) + '%');
      st.setProperty('--set-sun-op', (1 - smooth((p - 0.25) / 0.11)).toFixed(3));
      st.setProperty('--set-sun-disc', (0.82 - 0.16 * setT).toFixed(3));
      st.setProperty('--rise-sun-x', (88 - 2 * riseE).toFixed(2) + '%');
      st.setProperty('--rise-sun-y', (98 - 36 * riseE).toFixed(2) + '%');
      st.setProperty('--rise-sun-op', smooth((p - 0.68) / 0.12).toFixed(3));
      st.setProperty('--rise-sun-disc', (0.6 + 0.4 * smooth((p - 0.72) / 0.2)).toFixed(3));
      st.setProperty('--haze-a', (haze + 0.04).toFixed(3));
      st.setProperty('--haze-b', (haze - 0.04).toFixed(3));

      if (mood !== lastMood) {
        lastMood = mood;
        root.classList.toggle('sky-night', isNight);
        root.dataset.skyMood = mood;
      }
      const phase = skyPhase(p);
      if (phase !== lastPhase) {
        lastPhase = phase;
        sky.dataset.phase = SLUGS[phase] || phase;
        phaseEls.forEach((el) => { if (el.textContent !== phase) el.textContent = phase; });
      }
      const time = skyTime(p);
      if (time !== lastTime) {
        lastTime = time;
        clockEls.forEach((el) => { if (el.textContent !== time) el.textContent = time; });
      }
    }

    function progress() {
      const y = window.scrollY || window.pageYOffset || 0;
      const vh = window.innerHeight || 1;
      const start = hero.offsetHeight * 0.5;
      const contactTop = contact.getBoundingClientRect().top + y;
      const end = Math.max(start + 1, contactTop - vh * 0.55);
      return clamp01((y - start) / (end - start));
    }

    if (reduceMotion.matches) {
      paint(0.12);
      return;
    }

    let raf = 0;
    function update() {
      raf = 0;
      paint(progress());
    }
    function request() {
      if (!raf) raf = window.requestAnimationFrame(update);
    }
    window.addEventListener('scroll', request, { passive: true });
    window.addEventListener('resize', request);
    window.addEventListener('load', request);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(request).catch(() => {});
    update();
  }

  /* ---------------------------------------------------------------------
     Follow text — words of the About statement and contact heading resolve
     from quiet ink to full strength as the line crosses the viewport.
     --------------------------------------------------------------------- */
  function initFollowText() {
    const els = $$('[data-follow-text]');
    if (!els.length || reduceMotion.matches) return;
    const clamp01 = (v) => Math.max(0, Math.min(1, v));
    const groups = [];

    els.forEach((el) => {
      const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, null);
      const textNodes = [];
      while (walker.nextNode()) textNodes.push(walker.currentNode);
      const words = [];
      textNodes.forEach((node) => {
        if (!/\S/.test(node.nodeValue)) return;
        const frag = document.createDocumentFragment();
        node.nodeValue.split(/(\s+)/).forEach((part) => {
          if (!part) return;
          if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(part)); return; }
          const word = document.createElement('span');
          word.className = 'fw';
          word.textContent = part;
          frag.appendChild(word);
          words.push(word);
        });
        if (node.parentNode) node.parentNode.replaceChild(frag, node);
      });
      if (words.length) groups.push({ el, words });
    });
    if (!groups.length) return;

    let raf = 0;
    function update() {
      raf = 0;
      const vh = window.innerHeight || 1;
      const startY = vh * 0.86, endY = vh * 0.36;
      const span = startY - endY;
      const doc = document.documentElement;
      // At the very bottom of the page the contact CTA resolves completely,
      // even on small screens where the title never reaches 36% of the viewport.
      const atEnd = clamp01((window.scrollY + vh - (doc.scrollHeight - vh * 0.55)) / (vh * 0.55));
      groups.forEach(({ el, words }) => {
        const r = el.getBoundingClientRect();
        let p = clamp01((startY - r.top) / Math.max(1, span + r.height));
        if (el.closest('.contact')) p = Math.max(p, atEnd);
        const n = words.length;
        const lead = Math.max(1.5, Math.min(6, n * 0.3));
        for (let i = 0; i < n; i++) {
          const local = clamp01((p * (n + lead) - i) / lead);
          words[i].style.setProperty('--wo', (0.15 + 0.85 * local).toFixed(3));
          words[i].style.setProperty('--wy', ((1 - local) * 0.14).toFixed(3) + 'em');
        }
      });
    }
    function request() {
      if (!raf) raf = window.requestAnimationFrame(update);
    }
    window.addEventListener('scroll', request, { passive: true });
    window.addEventListener('resize', request);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(request).catch(() => {});
    update();
  }

  /* ---------------------------------------------------------------------
     Liquid glass — the specular caustic inside glass cards / preview follows
     the pointer (CSS vars --gx / --gy); ambient drift is pure CSS.
     --------------------------------------------------------------------- */
  function initLiquidGlass() {
    const els = $$('[data-liquid]');
    if (!els.length || window.matchMedia('(pointer: coarse)').matches) return;
    els.forEach((el) => {
      el.addEventListener('pointermove', (ev) => {
        const r = el.getBoundingClientRect();
        if (!r.width || !r.height) return;
        const gx = Math.max(0, Math.min(100, ((ev.clientX - r.left) / r.width) * 100));
        const gy = Math.max(0, Math.min(100, ((ev.clientY - r.top) / r.height) * 100));
        el.style.setProperty('--gx', gx.toFixed(1) + '%');
        el.style.setProperty('--gy', gy.toFixed(1) + '%');
      }, { passive: true });
      el.addEventListener('pointerleave', () => {
        el.style.removeProperty('--gx');
        el.style.removeProperty('--gy');
      }, { passive: true });
    });
  }

  initSunsetSky();
  initFollowText();
  initLiquidGlass();
  initSignalField();
})();
