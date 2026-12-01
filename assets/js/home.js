(function () {
  'use strict';
  const input = document.getElementById('course-search');
  const clear = document.getElementById('course-clear');
  const groups = [...document.querySelectorAll('.catalog-group')];
  const normalize = text => text.normalize('NFKC').toLowerCase();
  const entries = groups.map(group => ({ group, lessons: [...group.querySelectorAll('.lesson')].map(link => ({ link, text: normalize(link.textContent) })) }));
  function filter() {
    const route = document.querySelector('input[name="route"]:checked').value;
    const terms = normalize(input.value.trim()).split(/\s+/).filter(Boolean);
    let total = 0;
    entries.forEach(({ group, lessons }) => {
      let count = 0;
      lessons.forEach(({ link, text }) => {
        const match = (route === 'all' || route === group.dataset.route) && terms.every(term => text.includes(term));
        link.hidden = !match;
        if (match) count++;
      });
      group.hidden = count === 0;
      total += count;
    });
    clear.hidden = !input.value;
    document.getElementById('course-count').textContent = `${total} 篇教程与工具书`;
    document.getElementById('course-empty').hidden = total !== 0;
  }
  input.addEventListener('input', filter);
  document.querySelectorAll('input[name="route"]').forEach(radio => radio.addEventListener('change', filter));
  function resetQuery() { input.value = ''; filter(); input.focus(); }
  clear.addEventListener('click', resetQuery);
  input.addEventListener('keydown', event => { if (event.key === 'Escape') resetQuery(); });
  filter();
})();
