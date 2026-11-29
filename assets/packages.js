/* Packages page: tabs per service line. Delegated, so it also works after the CMS re-renders the page. */
(function () {
  function show(id, push) {
    var panels = document.querySelectorAll('.pk-panel'), ok = false;
    panels.forEach(function (p) { if (p.getAttribute('data-pk-panel') === id) ok = true; });
    if (!ok) return;
    panels.forEach(function (p) { p.classList.toggle('on', p.getAttribute('data-pk-panel') === id); });
    document.querySelectorAll('.pk-tabs .tab').forEach(function (t) { t.classList.toggle('active', t.getAttribute('data-pk') === id); });
    if (push && history.replaceState) history.replaceState(null, '', '#' + id);
  }
  document.addEventListener('click', function (e) {
    var t = e.target.closest && e.target.closest('.pk-tabs .tab'); if (t) show(t.getAttribute('data-pk'), true);
  });
  var h = (location.hash || '').slice(1); if (h) show(h);
})();
