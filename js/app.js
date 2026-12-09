/* ============================================================
   Valkjin — Portfolio 2026 · interactions
   Theme, reveal, progress, nav, mobile menu, signature, dialog
   ============================================================ */
(() => {
  'use strict';

  const root = document.documentElement;
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = (sel, ctx = document) => ctx.querySelector(sel);
  const $$ = (sel, ctx = document) => Array.from(ctx.querySelectorAll(sel));
  const SVG_NS = 'http://www.w3.org/2000/svg';
  const THEME_KEY = 'vj-theme';

  let signatureGradient = null;

  /* ---------------- Theme ---------------- */
  function cssVar(name) {
    return getComputedStyle(root).getPropertyValue(name).trim();
  }

  function paintSignatureGradient() {
    if (!signatureGradient) return;
    const stops = signatureGradient.querySelectorAll('stop');
    const ink = cssVar('--ink');
    const accent = cssVar('--accent');
    if (stops[0]) stops[0].setAttribute('stop-color', ink);
    if (stops[1]) stops[1].setAttribute('stop-color', ink);
    if (stops[2]) stops[2].setAttribute('stop-color', accent);
  }

  function applyTheme(theme) {
    root.setAttribute('data-theme', theme);
    const meta = $('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', theme === 'light' ? '#f7f5f0' : '#05070a');
    const btn = $('#themeToggle');
    if (btn) {
      btn.setAttribute('aria-pressed', String(theme === 'dark'));
      btn.setAttribute('aria-label', theme === 'dark' ? '切换浅色模式' : '切换深色模式');
    }
    paintSignatureGradient();
  }

  function initTheme() {
    let saved = null;
    try { saved = localStorage.getItem(THEME_KEY); } catch (_) { /* storage blocked */ }
    const initial = saved || 'dark';
    applyTheme(initial);

    const btn = $('#themeToggle');
    if (!btn) return;
    btn.addEventListener('click', () => {
      const next = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
      try { localStorage.setItem(THEME_KEY, next); } catch (_) { /* storage blocked */ }
      if (document.startViewTransition && !reduceMotion) {
        document.startViewTransition(() => applyTheme(next));
      } else {
        applyTheme(next);
      }
    });
  }

  /* ---------------- Handwritten signature ----------------
     The SVG is inlined in the HTML. Each filled path is revealed
     by a white stroke inside a mask, drawn one stroke at a time.
     The gradient follows the active theme.                       */
  function initSignature() {
    const host = $('#heroSignature');
    if (!host) return;
    const svg = host.querySelector('svg');
    host.classList.add('is-visible');
    if (!svg) return;

    const paths = $$('path', svg);
    if (!paths.length) return;

    const defs = document.createElementNS(SVG_NS, 'defs');
    const grad = document.createElementNS(SVG_NS, 'linearGradient');
    grad.setAttribute('id', 'vj-signature-gradient');
    grad.setAttribute('x1', '0%');
    grad.setAttribute('y1', '0%');
    grad.setAttribute('x2', '100%');
    grad.setAttribute('y2', '0%');
    ['0%', '58%', '100%'].forEach(offset => {
      const stop = document.createElementNS(SVG_NS, 'stop');
      stop.setAttribute('offset', offset);
      stop.setAttribute('stop-color', '#16171a');
      grad.appendChild(stop);
    });
    defs.appendChild(grad);
    svg.insertBefore(defs, svg.firstChild);
    signatureGradient = grad;
    paintSignatureGradient();

    paths.forEach(path => {
      path.removeAttribute('style');
      path.removeAttribute('stroke');
      path.removeAttribute('fill');
      path.style.fill = 'url(#vj-signature-gradient)';
    });

    if (reduceMotion) {
      svg.classList.add('svg-glow');
      return;
    }

    const strokes = [];
    let cursor = 0;

    paths.forEach((path, i) => {
      const mask = document.createElementNS(SVG_NS, 'mask');
      const id = 'vj-sig-mask-' + i;
      mask.setAttribute('id', id);
      mask.setAttribute('maskUnits', 'userSpaceOnUse');
      mask.setAttribute('x', '0');
      mask.setAttribute('y', '0');
      mask.setAttribute('width', '1200');
      mask.setAttribute('height', '700');

      const backdrop = document.createElementNS(SVG_NS, 'rect');
      backdrop.setAttribute('x', '0');
      backdrop.setAttribute('y', '0');
      backdrop.setAttribute('width', '1200');
      backdrop.setAttribute('height', '700');
      backdrop.setAttribute('fill', 'black');
      mask.appendChild(backdrop);

      const stroke = document.createElementNS(SVG_NS, 'path');
      stroke.setAttribute('d', path.getAttribute('d') || '');
      stroke.setAttribute('fill', 'none');
      stroke.setAttribute('stroke', 'white');
      stroke.setAttribute('stroke-width', '30');
      stroke.setAttribute('stroke-linecap', 'round');
      stroke.setAttribute('stroke-linejoin', 'round');
      mask.appendChild(stroke);
      defs.appendChild(mask);
      path.setAttribute('mask', 'url(#' + id + ')');

      let length = 400;
      try { length = stroke.getTotalLength() || 400; } catch (_) { /* fallback */ }
      stroke.style.strokeDasharray = String(length);
      stroke.style.strokeDashoffset = String(length);

      const duration = Math.max(0.4, Math.min(length / 150, 1.2));
      strokes.push({ stroke, duration, at: cursor });
      cursor += duration * 1000 * 0.55;
    });

    strokes.forEach(({ stroke, duration, at }) => {
      window.setTimeout(() => {
        stroke.style.transition = 'stroke-dashoffset ' + duration + 's ease-in-out';
        stroke.style.strokeDashoffset = '0';
      }, at + 140);
    });

    window.setTimeout(() => {
      paths.forEach(path => path.removeAttribute('mask'));
      svg.classList.add('svg-glow');
    }, cursor + 900);
  }

  /* ---------------- Reveal on scroll ---------------- */
  function initReveal() {
    const items = $$('.reveal');
    if (reduceMotion || !('IntersectionObserver' in window)) {
      items.forEach(el => el.classList.add('is-in'));
      return;
    }
    const io = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-in');
          io.unobserve(entry.target);
        }
      });
    }, { threshold: 0.08, rootMargin: '0px 0px -40px 0px' });
    items.forEach(el => io.observe(el));
  }

  /* ---------------- Scroll progress ---------------- */
  function initProgress() {
    const bar = $('#progressBar');
    if (!bar) return;
    let queued = false;
    const update = () => {
      const available = document.documentElement.scrollHeight - window.innerHeight;
      const pct = available > 0 ? Math.min(100, (window.scrollY / available) * 100) : 0;
      bar.style.width = pct.toFixed(2) + '%';
      queued = false;
    };
    window.addEventListener('scroll', () => {
      if (!queued) { queued = true; requestAnimationFrame(update); }
    }, { passive: true });
    window.addEventListener('resize', update, { passive: true });
    update();
  }

  /* ---------------- Active nav state ---------------- */
  function initNavState() {
    const links = $$('#desktopNav a');
    if (!links.length || !('IntersectionObserver' in window)) return;
    const sections = links
      .map(link => document.getElementById(link.getAttribute('href').slice(1)))
      .filter(Boolean);
    const io = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        links.forEach(link => {
          const active = link.getAttribute('href') === '#' + entry.target.id;
          if (active) link.setAttribute('aria-current', 'true');
          else link.removeAttribute('aria-current');
        });
      });
    }, { rootMargin: '-25% 0px -65% 0px' });
    sections.forEach(section => io.observe(section));
  }

  /* ---------------- Mobile menu ---------------- */
  function initMobileMenu() {
    const btn = $('#menuBtn');
    const panel = $('#mobilePanel');
    if (!btn || !panel) return;
    const setOpen = open => {
      panel.dataset.open = String(open);
      btn.setAttribute('aria-expanded', String(open));
      btn.setAttribute('aria-label', open ? '关闭菜单' : '打开菜单');
    };
    btn.addEventListener('click', () => setOpen(panel.dataset.open !== 'true'));
    $$('a', panel).forEach(link => link.addEventListener('click', () => setOpen(false)));
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape' && panel.dataset.open === 'true') setOpen(false);
    });
  }

  /* ---------------- Toast + copy ---------------- */
  let toastTimer = null;
  function showToast(message) {
    const toast = $('#toast');
    if (!toast) return;
    toast.textContent = message;
    toast.dataset.show = 'true';
    clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => { toast.dataset.show = 'false'; }, 2200);
  }

  async function copyText(text) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch (_) {
      const field = document.createElement('textarea');
      field.value = text;
      field.setAttribute('readonly', '');
      field.style.cssText = 'position:fixed;top:0;left:0;opacity:0;pointer-events:none';
      document.body.appendChild(field);
      field.select();
      let ok = false;
      try { ok = document.execCommand('copy'); } catch (_) { /* unsupported */ }
      field.remove();
      return ok;
    }
  }

  function initCopy() {
    const btn = $('#copyEmail');
    if (!btn) return;
    btn.addEventListener('click', async () => {
      const ok = await copyText(btn.dataset.email || '');
      showToast(ok ? '邮箱已复制到剪贴板' : '复制失败，请手动选择邮箱地址');
    });
  }

  /* ---------------- Easter egg dialog ---------------- */
  function initDialog() {
    const dlg = $('#eggDialog');
    const open = $('#eggBtn');
    const close = $('#eggClose');
    if (!dlg || !open) return;
    open.addEventListener('click', () => {
      if (typeof dlg.showModal === 'function') dlg.showModal();
      else dlg.setAttribute('open', '');
    });
    if (close) close.addEventListener('click', () => {
      if (typeof dlg.close === 'function') dlg.close();
      else dlg.removeAttribute('open');
    });
    dlg.addEventListener('click', event => {
      if (event.target === dlg && typeof dlg.close === 'function') dlg.close();
    });
  }

  /* ---------------- Ambient loop ----------------
     Decorative only: never autoplays on load, never has audio,
     and respects reduced-motion by leaving the poster visible. */
  function initAmbientVideo() {
    const video = $('#ambientVideo');
    if (!video) return;
    const hint = $('#videoHint');
    video.muted = true;

    if (reduceMotion) {
      if (hint) hint.textContent = '静态画面 · 已按系统偏好减少动效';
      return;
    }
    if (!('IntersectionObserver' in window)) {
      video.play().catch(() => {});
      return;
    }
    const io = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          const attempt = video.play();
          if (attempt && typeof attempt.then === 'function') {
            attempt.then(() => {
              if (hint) hint.textContent = '静音循环中 · 5 秒循环';
            }).catch(() => {});
          }
        } else {
          video.pause();
        }
      });
    }, { threshold: 0.35 });
    io.observe(video);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) video.pause();
    });
  }

  /* ---------------- 3D showcase ----------------
     Lazily loads three.js only when the block is near the viewport.
     Falls back to the static image when WebGL is unavailable, when
     reduced motion is requested, or when the model fails to load.   */
  function hasWebGL() {
    try {
      const canvas = document.createElement('canvas');
      return !!(window.WebGLRenderingContext && (canvas.getContext('webgl2') || canvas.getContext('webgl')));
    } catch (_) { return false; }
  }

  function initModels3D() {
    const hosts = $$('[data-model]');
    if (!hosts.length) return;

    const fallbackAll = message => {
      hosts.forEach(host => {
        const hint = host.querySelector('.model3d__hint');
        if (hint) hint.textContent = message;
      });
    };
    if (reduceMotion) { fallbackAll('静态画面 · 已按系统偏好减少动效'); return; }
    if (!hasWebGL()) { fallbackAll('静态画面 · 设备不支持 WebGL'); return; }
    hosts.forEach(setupModel);
  }

  function setupModel(host) {
    const hint = host.querySelector('.model3d__hint');
    const modelUrl = host.dataset.model;
    if (!modelUrl) return;
    const interactive = host.dataset.interactive === 'true';
    const parallax = host.dataset.parallax === 'true';
    const camY = parseFloat(host.dataset.camY || '0.37');
    const camZ = parseFloat(host.dataset.camZ || '2');

    const setHint = text => { if (hint) hint.textContent = text; };

    let started = false;
    const start = () => { if (!started) { started = true; load(); } };
    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver(entries => {
        if (entries[0].isIntersecting) { io.disconnect(); start(); }
      }, { rootMargin: '300px 0px' });
      io.observe(host);
    } else {
      start();
    }

    async function load() {
      try {
        const THREE = await import('three');
        const [{ GLTFLoader }, { MeshoptDecoder }] = await Promise.all([
          import('three/addons/loaders/GLTFLoader.js'),
          import('three/addons/libs/meshopt_decoder.module.js')
        ]);

        const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        renderer.outputColorSpace = THREE.SRGBColorSpace;
        const canvas = renderer.domElement;
        canvas.className = 'model3d__canvas';
        canvas.setAttribute('aria-hidden', 'true');
        host.appendChild(canvas);

        const scene = new THREE.Scene();
        const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 60);
        camera.position.set(0, camY, camZ);
        camera.lookAt(0, camY, 0);

        scene.add(new THREE.HemisphereLight(0xffffff, 0xbfb8ad, 1.5));
        const key = new THREE.DirectionalLight(0xffffff, 2);
        key.position.set(1.6, 2.4, 2.6);
        const rim = new THREE.DirectionalLight(0xff6b4f, 1.5);
        rim.position.set(-2.4, 1, -1.8);
        scene.add(key, rim);

        const resize = () => {
          const w = host.clientWidth || 1;
          const h = host.clientHeight || 1;
          renderer.setSize(w, h, false);
          camera.aspect = w / h;
          camera.updateProjectionMatrix();
        };
        resize();

        const loader = new GLTFLoader();
        loader.setMeshoptDecoder(MeshoptDecoder);
        loader.load(modelUrl, gltf => {
          const model = gltf.scene;
          scene.add(model);
          host.classList.add('is-ready');
          setHint(interactive ? '3D · 点击旋转并跳转' : '');

          let yaw = 0.4;
          let targetYaw = 0.4;
          let dragging = false;
          let lastX = 0;
          let downX = 0;
          let downY = 0;
          let downAt = 0;
          let moved = false;
          let spinLeft = 0;
          let spinDir = 1;
          let visible = true;
          let raf = 0;
          let hintTimer = 0;
          let parallaxX = 0;
          let parallaxY = 0;

          const SECTIONS = ['top', 'projects', 'about', 'now', 'off-duty', 'contact'];

          const jumpNext = () => {
            spinDir = -spinDir;
            spinLeft = Math.PI * 2;
            const viewport = window.innerHeight;
            const index = SECTIONS.findIndex(id => {
              const el = document.getElementById(id);
              if (!el) return false;
              const rect = el.getBoundingClientRect();
              return rect.top <= viewport * 0.5 && rect.bottom >= viewport * 0.3;
            });
            const next = document.getElementById(SECTIONS[(Math.max(index, 0) + 1) % SECTIONS.length]);
            if (!next) return;
            next.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
            next.classList.remove('is-arrived');
            void next.offsetWidth;
            next.classList.add('is-arrived');
            window.setTimeout(() => next.classList.remove('is-arrived'), 1500);
            const title = next.querySelector('.section-title, .hero-title');
            setHint(title ? '已跳到 · ' + title.textContent.replace(/\s+/g, ' ').trim() : '已跳转');
            clearTimeout(hintTimer);
            hintTimer = window.setTimeout(() => setHint('3D · 点击旋转并跳转'), 2600);
          };

          const loop = () => {
            if (!visible) { raf = 0; return; }
            if (spinLeft > 0) {
              const step = Math.min(spinLeft, 0.2);
              targetYaw += step * spinDir;
              spinLeft -= step;
            } else if (!dragging) {
              targetYaw += 0.004;
            }
            yaw += (targetYaw - yaw) * 0.1;
            model.rotation.y = yaw + parallaxX * 0.7;
            model.rotation.x = parallaxY * -0.28;
            renderer.render(scene, camera);
            raf = requestAnimationFrame(loop);
          };
          raf = requestAnimationFrame(loop);

          if (interactive) {
          host.addEventListener('pointerdown', event => {
            dragging = true;
            moved = false;
            lastX = event.clientX;
            downX = event.clientX;
            downY = event.clientY;
            downAt = performance.now();
            if (host.setPointerCapture) host.setPointerCapture(event.pointerId);
          });
          host.addEventListener('pointermove', event => {
            if (!dragging) return;
            if (Math.abs(event.clientX - downX) > 6 || Math.abs(event.clientY - downY) > 6) moved = true;
            targetYaw += (event.clientX - lastX) * 0.012;
            lastX = event.clientX;
          });
          const endDrag = event => {
            if (!dragging) return;
            dragging = false;
            const quick = performance.now() - downAt < 500;
            if (!moved && quick && event.type === 'pointerup') jumpNext();
          };
          host.addEventListener('pointerup', endDrag);
          host.addEventListener('pointercancel', endDrag);
          host.addEventListener('keydown', event => {
            if (event.key === 'Enter' || event.key === ' ') {
              event.preventDefault();
              jumpNext();
            }
          });
          }

          if (parallax) {
            window.addEventListener('pointermove', event => {
              parallaxX = event.clientX / window.innerWidth - 0.5;
              parallaxY = event.clientY / window.innerHeight - 0.5;
            }, { passive: true });
          }

          if ('IntersectionObserver' in window) {
            new IntersectionObserver(entries => {
              visible = entries[0].isIntersecting && !document.hidden;
              if (visible && !raf) raf = requestAnimationFrame(loop);
            }, { threshold: 0.05 }).observe(host);
          }
          document.addEventListener('visibilitychange', () => {
            visible = !document.hidden;
            if (visible && !raf) raf = requestAnimationFrame(loop);
          });
          if ('ResizeObserver' in window) new ResizeObserver(resize).observe(host);
        }, undefined, () => setHint('静态画面 · 模型加载失败'));
      } catch (_) {
        setHint('静态画面');
      }
    }
  }

  /* ---------------- Card tilt + spotlight ---------------- */
  function initTilt() {
    if (reduceMotion) return;
    if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
    let raf = 0;
    $$('.card').forEach(card => {
      card.addEventListener('pointermove', event => {
        if (event.pointerType !== 'mouse') return;
        const rect = card.getBoundingClientRect();
        const x = event.clientX - rect.left;
        const y = event.clientY - rect.top;
        const px = x / rect.width - 0.5;
        const py = y / rect.height - 0.5;
        cancelAnimationFrame(raf);
        raf = requestAnimationFrame(() => {
          card.style.setProperty('--rx', (-py * 5).toFixed(2) + 'deg');
          card.style.setProperty('--ry', (px * 6).toFixed(2) + 'deg');
          card.style.setProperty('--mx', x.toFixed(0) + 'px');
          card.style.setProperty('--my', y.toFixed(0) + 'px');
          card.style.setProperty('--glow', '1');
        });
      });
      card.addEventListener('pointerleave', () => {
        card.style.setProperty('--rx', '0deg');
        card.style.setProperty('--ry', '0deg');
        card.style.setProperty('--glow', '0');
      });
    });
  }

  /* ---------------- Number count-up ---------------- */
  function initCounters() {
    const items = $$('[data-count]');
    if (!items.length) return;
    const format = value => value.toLocaleString('en-US');
    const run = el => {
      const target = parseInt(el.dataset.count, 10);
      if (!Number.isFinite(target)) return;
      if (reduceMotion) { el.textContent = format(target); return; }
      const duration = 1200;
      const start = performance.now();
      const step = now => {
        const progress = Math.min(1, (now - start) / duration);
        const eased = 1 - Math.pow(1 - progress, 3);
        el.textContent = format(Math.round(target * eased));
        if (progress < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    };
    if (!('IntersectionObserver' in window)) { items.forEach(run); return; }
    const io = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (entry.isIntersecting) { run(entry.target); io.unobserve(entry.target); }
      });
    }, { threshold: 0.4 });
    items.forEach(el => io.observe(el));
  }

  /* ---------------- Boot ---------------- */
  initTheme();
  initSignature();
  initReveal();
  initProgress();
  initNavState();
  initMobileMenu();
  initCopy();
  initDialog();
  initAmbientVideo();
  initModels3D();
  initTilt();
  initCounters();
})();
