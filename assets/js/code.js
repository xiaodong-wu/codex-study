/* code.js —— 代码块/提示词卡复制按钮 */
(function () {
  'use strict';

  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(text);
    }
    // 兜底
    return new Promise((resolve, reject) => {
      try {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        const ok = document.execCommand('copy');
        document.body.removeChild(ta);
        ok ? resolve() : reject(new Error('copy failed'));
      } catch (e) { reject(e); }
    });
  }

  function bind(btn, getText) {
    let timer;
    btn.setAttribute('aria-label', '复制');
    btn.title = '复制';
    btn.addEventListener('click', () => {
      if (btn.disabled) return;
      clearTimeout(timer);
      btn.disabled = true;
      copyText(getText()).then(() => {
        btn.classList.add('is-done');
        announce('已复制');
      }).catch(() => {
        btn.classList.remove('is-done');
        announce('复制失败,请手动选择文本复制');
      }).finally(() => { btn.disabled = false; });
      function announce(message) {
        btn.setAttribute('aria-label', message);
        btn.title = message;
        document.getElementById('copy-status').textContent = message;
        timer = setTimeout(() => {
          btn.classList.remove('is-done');
          btn.setAttribute('aria-label', '复制');
          btn.title = '复制';
          document.getElementById('copy-status').textContent = '';
        }, 1800);
      }
    });
  }

  function init() {
    const status = document.createElement('span');
    status.id = 'copy-status';
    status.className = 'sr-only';
    status.setAttribute('role', 'status');
    document.body.appendChild(status);
    document.querySelectorAll('.code').forEach(block => {
      const btn = block.querySelector('.code__copy');
      const pre = block.querySelector('pre');
      if (!btn || !pre) return;
      bind(btn, () => pre.innerText);
    });
    document.querySelectorAll('.prompt-card').forEach(card => {
      const btn = card.querySelector('.prompt-card__copy');
      const body = card.querySelector('.prompt-card__body');
      if (!btn || !body) return;
      bind(btn, () => body.innerText.trim());
    });
  }

  document.addEventListener('DOMContentLoaded', init);
})();
