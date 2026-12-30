/* Puts the button row where Segments 6 and 8 have it: inside the activity card at the bottom,
   or on the picture when the picture is on its own. Narrow screens keep the row under the content.
   The row is only positioned, never moved in the page, so the reading and focus order stay the same. */
(function () {
  const S3 = (window.S3 = window.S3 || {});
  const wide = window.matchMedia('(min-width: 1001px) and (min-aspect-ratio: 1/1) and (min-height: 600px)');
  let queued = false;

  /* position inside .app, ignoring entrance animations */
  const offset = (el, root) => {
    let x = 0, y = 0;
    for (let n = el; n && n !== root; n = n.offsetParent) { x += n.offsetLeft - (n === el ? 0 : n.scrollLeft); y += n.offsetTop - (n === el ? 0 : n.scrollTop); }
    return { x, y, w: el.offsetWidth, h: el.offsetHeight };
  };

  function place() {
    queued = false;
    const app = document.getElementById('app');
    const row = app.querySelector('.row-btns');
    const lay = document.getElementById('lay');
    const stage = document.getElementById('stage');
    const pic = stage.querySelector('.scene-wrap');
    if (pic) app.style.setProperty('--pic-h', pic.offsetHeight + 'px');
    else app.style.removeProperty('--pic-h');

    let target = null, mode = 'card';
    if (wide.matches && app.dataset.screen !== 'start') {
      if (!lay.classList.contains('no-side')) target = document.getElementById('tray');
      else if (pic) { /* text beside the buttons would be unreadable on the artwork, so such rows stay below it */
        if (!stage.querySelector('.ans-bar') && !app.querySelector('.status').textContent.trim()) { target = pic; mode = 'picture'; } }
      else if (stage.children.length === 1) target = stage.firstElementChild;
    }
    app.querySelectorAll('[data-docked]').forEach((el) => { if (el !== target) el.removeAttribute('data-docked'); });
    const undock = () => {
      app.removeAttribute('data-dock');
      app.querySelectorAll('[data-docked]').forEach((el) => el.removeAttribute('data-docked'));
      row.style.left = row.style.top = row.style.width = '';
    };
    if (!target) return undock();
    app.dataset.dock = mode;
    target.setAttribute('data-docked', '');
    const t = offset(target, app);
    row.style.width = t.w + 'px';
    app.style.setProperty('--dock-h', row.offsetHeight + 'px');
    const pad = parseFloat(getComputedStyle(row).paddingLeft) || 12;
    const box = offset(target, app);
    row.style.left = box.x + 'px';
    row.style.top = (box.y + box.h - row.offsetHeight - pad) + 'px';
    /* if anything in the card would end up under the buttons (a long list on a short screen), keep the row underneath */
    if (mode === 'card') {
      const mine = [...row.querySelectorAll('button, .counter, .opt-tag')].filter((el) => el.offsetWidth).map((el) => el.getBoundingClientRect());
      const covered = [...target.querySelectorAll('button, img, input, textarea, p, li')].some((el) => {
        const r = el.getBoundingClientRect();
        return r.width > 2 && r.height > 2 && mine.some((m) => r.right > m.left + 2 && r.left < m.right - 2 && r.bottom > m.top + 2 && r.top < m.bottom - 2);
      });
      if (covered) undock();
    }
  }

  const queue = () => { if (!queued) { queued = true; requestAnimationFrame(place); } };

  S3.Dock = {
    place,
    start() {
      const app = document.getElementById('app');
      const sizes = new ResizeObserver(queue);
      ['app', 'stage', 'tray', 'lay', 'status'].forEach((id) => sizes.observe(document.getElementById(id)));
      sizes.observe(app.querySelector('.row-btns'));
      new MutationObserver(queue).observe(app, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['class', 'hidden', 'data-screen', 'data-stage'] });
      wide.addEventListener('change', queue);
      window.addEventListener('resize', queue);
      queue();
    }
  };
})();
