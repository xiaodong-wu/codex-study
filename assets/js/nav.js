/* nav.js —— sidebar 注入、当前节高亮、完读追踪 */
(function () {
  'use strict';

  const STORAGE_KEY = 'codex-tutorial-read';
  const PARTIAL_VERSION = '20261201';
  const PARTIAL_CACHE_PREFIX = 'codex-tutorial-partial:';

  function getReadSet() {
    try {
      return new Set(JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]'));
    } catch {
      return new Set();
    }
  }

  function saveReadSet(set) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify([...set]));
    } catch {
      /* 忽略,无 localStorage 也无碍 */
    }
  }

  function getCachedPartial(name) {
    try {
      return localStorage.getItem(PARTIAL_CACHE_PREFIX + PARTIAL_VERSION + ':' + name);
    } catch {
      return null;
    }
  }

  function saveCachedPartial(name, html) {
    try {
      localStorage.setItem(PARTIAL_CACHE_PREFIX + PARTIAL_VERSION + ':' + name, html);
    } catch {
      /* 缓存失败不影响页面使用 */
    }
  }

  function getBasePath() {
    const p = location.pathname;
    return /\/(chapters|appendix|app)\//.test(p) ? '../' : './';
  }

  function getPartialPath(name) {
    const isLocal = /^(localhost|127\.0\.0\.1|0\.0\.0\.0)$/.test(location.hostname);
    return `partials/${name}${isLocal ? '.html' : ''}?v=${PARTIAL_VERSION}`;
  }

  function showSidebarFallback(slot, base) {
    slot.innerHTML = `
      <div class="partial-error" role="status">
        <strong>目录没有加载出来</strong>
        <span>请用本地服务器打开本教程,不要直接双击 HTML 文件。</span>
        <code>python3 -m http.server 8000</code>
      </div>
      <div class="sidebar__title">快速入口</div>
      <div class="sidebar__group">
        <a class="sidebar__item" href="${base}index.html"><span class="sidebar__num">↑</span><span>教程首页</span></a>
        <a class="sidebar__item" href="${base}app/00-overview.html"><span class="sidebar__num">App</span><span>桌面端 App 教程</span></a>
        <a class="sidebar__item" href="${base}chapters/00-intro.html"><span class="sidebar__num">CLI</span><span>CLI 教程</span></a>
      </div>`;
  }

  function showHeaderFallback(slot, base) {
    slot.innerHTML = `
      <div class="site-header__inner">
        <button class="nav-toggle" aria-label="打开目录" aria-expanded="false" aria-controls="sidebar">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="18" x2="21" y2="18"/></svg>
        </button>
        <a class="brand" href="${base}index.html">
          <span class="brand__mark">
            <img class="brand__logo" src="${base}assets/img/brand/codex-app-logo.png" alt="" width="28" height="28" loading="eager" decoding="async" />
          </span>
          <span class="brand__text">Codex 中文教程</span>
        </a>
        <div class="site-header__actions">
          <a class="nav-link nav-link--hide-on-mobile" href="${base}index.html">首页</a>
          <a class="nav-link nav-link--hide-on-mobile" href="${base}app/00-overview.html">桌面端 App</a>
          <a class="nav-link nav-link--hide-on-mobile" href="${base}chapters/00-intro.html">CLI 教程</a>
          <a class="nav-link nav-link--hide-on-mobile" href="${base}app/13-current-updates.html">更新记录</a>
          <a class="nav-link nav-link--search" href="${base}appendix/d-pitfalls-index.html">查问题</a>
        </div>
      </div>
      <div class="read-progress"></div>`;
  }

  function fetchPartial(name, base) {
    const cached = getCachedPartial(name);
    if (cached) return Promise.resolve(cached);
    return fetch(base + getPartialPath(name), { cache: 'force-cache' })
      .then(r => {
        if (!r.ok) throw new Error(`${name} fetch failed`);
        return r.text();
      })
      .then(html => {
        saveCachedPartial(name, html);
        return html;
      });
  }

  function injectSidebar() {
    const slot = document.getElementById('sidebar');
    if (!slot) return Promise.resolve();
    const base = getBasePath();
    return fetchPartial('sidebar', base)
      .then(html => {
        const adjusted = html.replace(/\{\{base\}\}/g, base);
        slot.innerHTML = adjusted;
        markCurrent(slot);
        applyReadDots(slot);
      })
      .catch(() => { showSidebarFallback(slot, base); });
  }

  function injectFooter() {
    const slot = document.getElementById('site-footer');
    if (!slot) return Promise.resolve();
    const base = getBasePath();
    return fetchPartial('footer', base)
      .then(html => { slot.innerHTML = html.replace(/\{\{base\}\}/g, base); })
      .catch(() => {});
  }

  function injectHeader() {
    const slot = document.getElementById('site-header');
    if (!slot) return Promise.resolve();
    const base = getBasePath();
    showHeaderFallback(slot, base);
    bindMobileToggle();
    return fetchPartial('header', base)
      .then(html => {
        slot.innerHTML = html.replace(/\{\{base\}\}/g, base);
        bindMobileToggle();
      })
      .catch(() => {});
  }

  function markCurrent(root) {
    const current = document.body.dataset.chapter; // e.g. "02-setup"
    if (!current) return;
    const link = root.querySelector(`[data-chapter="${current}"]`);
    if (link) {
      link.classList.add('is-active');
      link.setAttribute('aria-current', 'page');
      const archive = link.closest('details');
      if (archive) archive.open = true;
      root.scrollTop = Math.max(0, link.offsetTop - root.clientHeight / 2);
    }
  }

  function applyReadDots(root) {
    const read = getReadSet();
    root.querySelectorAll('[data-chapter]').forEach(el => {
      if (read.has(el.dataset.chapter)) el.classList.add('is-read');
    });
  }

  function trackCompletion() {
    const id = document.body.dataset.chapter;
    if (!id) return;
    let triggered = false;
    function check() {
      if (triggered) return;
      const docH = document.documentElement.scrollHeight;
      const viewH = window.innerHeight;
      const scrolled = window.scrollY + viewH;
      // 读到底部 90% 即视为读完
      if (scrolled >= docH - 60 || scrolled / docH > 0.9) {
        const set = getReadSet();
        set.add(id);
        saveReadSet(set);
        triggered = true;
        // 实时点亮
        document
          .querySelectorAll(`#sidebar [data-chapter="${id}"]`)
          .forEach(el => el.classList.add('is-read'));
      }
    }
    window.addEventListener('scroll', check, { passive: true });
    window.addEventListener('resize', check);
    setTimeout(check, 500);
  }

  function bindMobileToggle() {
    const sidebar = document.getElementById('sidebar');
    if (!sidebar) return;
    const media = window.matchMedia('(max-width: 820px)');
    const button = () => document.querySelector('.nav-toggle');
    if (document.body.dataset.navBound === 'true') {
      button()?.setAttribute('aria-expanded', String(sidebar.classList.contains('is-open')));
      return;
    }
    document.body.dataset.navBound = 'true';
    const scrim = document.createElement('div');
    scrim.className = 'sidebar-scrim';
    scrim.setAttribute('aria-hidden', 'true');
    document.body.appendChild(scrim);
    function setOpen(open, restoreFocus = true) {
      sidebar.classList.toggle('is-open', open);
      scrim.classList.toggle('is-open', open);
      sidebar.inert = media.matches && !open;
      button()?.setAttribute('aria-expanded', String(open));
      button()?.setAttribute('aria-label', open ? '关闭目录' : '打开目录');
      document.body.style.overflow = open ? 'hidden' : '';
      document.querySelectorAll('main, .content, .toc, #site-footer').forEach(el => { el.inert = open; });
      if (open) {
        sidebar.setAttribute('role', 'dialog');
        sidebar.setAttribute('aria-modal', 'true');
        sidebar.setAttribute('aria-label', '教程目录');
        sidebar.querySelector('button, a')?.focus();
      } else {
        sidebar.removeAttribute('role');
        sidebar.removeAttribute('aria-modal');
        if (restoreFocus && media.matches) button()?.focus();
      }
    }
    document.addEventListener('click', event => {
      if (event.target.closest('.nav-toggle')) setOpen(!sidebar.classList.contains('is-open'));
      if (event.target.closest('.sidebar__close') || event.target === scrim) setOpen(false);
      if (media.matches && event.target.closest('#sidebar a')) setOpen(false, false);
    });
    window.addEventListener('keydown', event => {
      if (!sidebar.classList.contains('is-open')) return;
      if (event.key === 'Escape') setOpen(false);
      if (event.key !== 'Tab') return;
      const items = [...sidebar.querySelectorAll('button, a, summary')].filter(el => el.getClientRects().length);
      const first = items[0], last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
      if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
    });
    media.addEventListener('change', () => setOpen(false, false));
    setOpen(false, false);
  }

  // 启动
  document.addEventListener('DOMContentLoaded', () => {
    Promise.all([injectHeader(), injectSidebar()]).then(() => {
      trackCompletion();
    });
    const runWhenIdle = window.requestIdleCallback || (fn => setTimeout(fn, 160));
    runWhenIdle(() => { injectFooter(); });
  });
})();
