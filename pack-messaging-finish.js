/* Phone composer controls. The first row stays compact; optional tools expand below it. */
(function () {
  'use strict';
  const form = document.getElementById('messageForm');
  const toggle = document.getElementById('genesisComposerMore');
  if (!form || !toggle) return;

  const phone = window.matchMedia('(max-width: 720px)');
  function sync() {
    if (phone.matches) {
      toggle.hidden = false;
      toggle.setAttribute('aria-label', form.classList.contains('genesis-tools-open') ? 'Hide message tools' : 'More message tools');
      toggle.setAttribute('aria-expanded', String(form.classList.contains('genesis-tools-open')));
    } else {
      toggle.hidden = true;
      form.classList.remove('genesis-tools-open');
      toggle.setAttribute('aria-expanded', 'false');
    }
  }

  toggle.addEventListener('click', function () {
    if (!phone.matches) return;
    const open = form.classList.toggle('genesis-tools-open');
    toggle.setAttribute('aria-expanded', String(open));
    toggle.setAttribute('aria-label', open ? 'Hide message tools' : 'More message tools');
  });

  if (typeof phone.addEventListener === 'function') phone.addEventListener('change', sync);
  else if (typeof phone.addListener === 'function') phone.addListener(sync);
  sync();
})();
