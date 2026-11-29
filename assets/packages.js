/* Packages page: tabs per service line. Works without the CMS. */
(function () {
  var tabs = document.querySelectorAll('.pk-tabs .tab'), panels = document.querySelectorAll('.pk-panel');
  function show(id, push) {
    var ok = false;
    panels.forEach(function (p) { var on = p.getAttribute('data-pk-panel') === id; p.classList.toggle('on', on); if (on) ok = true; });
    if (!ok) return;
    tabs.forEach(function (t) { t.classList.toggle('active', t.getAttribute('data-pk') === id); });
    if (push && history.replaceState) history.replaceState(null, '', '#' + id);
  }
  tabs.forEach(function (t) { t.addEventListener('click', function () { show(t.getAttribute('data-pk'), true); }); });
  var h = (location.hash || '').slice(1); if (h) show(h);
})();
