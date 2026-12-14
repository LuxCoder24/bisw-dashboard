/* "Something wintry is coming" teaser screen for the dashboard (app.js) and the TV (tv.js).
   Plain ES5 so the TV's built-in browser can run it.
   Owner only: Staff -> Screen display -> "Show winter teaser" saves settings/display
   {view:'teaser', expiresAt}. The countdown runs to expiresAt, the moment the teaser ends.
   Preview it in one tab only, without touching Firestore, with ?teaser=1 in the URL. */
(function () {
  var forced = /[?&]teaser=(1|true|on)(&|$)/i.test(window.location.search);
  var revealAt = 0, timer = null;
  function active(display, now) {
    if (forced) return true;
    return !!(display && display.view === 'teaser' && display.expiresAt > (now || Date.now()));
  }
  function flakes() {
    var html = '', i;
    for (i = 0; i < 18; i++) {
      html += '<span class="teaser-flake" style="left:' + ((i * 37) % 100) + '%;animation-delay:-' + ((i * 1.7) % 12).toFixed(1) +
        's;animation-duration:' + (10 + (i * 3) % 9) + 's;font-size:' + (0.8 + (i % 4) * 0.45) + 'rem">❄</span>';
    }
    return html;
  }
  function unit(value, label) {
    return '<div class="teaser-unit"><strong>' + (value < 10 ? '0' : '') + value + '</strong><span>' + label + '</span></div>';
  }
  function countdown() {
    var left = Math.max(0, revealAt - Date.now()), s = Math.floor(left / 1000);
    var d = Math.floor(s / 86400), h = Math.floor(s % 86400 / 3600), m = Math.floor(s % 3600 / 60), sec = s % 60;
    return left ? unit(d, 'days') + unit(h, 'hours') + unit(m, 'minutes') + unit(sec, 'seconds') : '<p class="teaser-now">Any moment now…</p>';
  }
  function tick() {
    var box = document.getElementById('teaser-countdown');
    if (!box) { clearInterval(timer); timer = null; return; }
    box.innerHTML = countdown();
  }
  function markup() {
    return '<div class="teaser-snow" aria-hidden="true">' + flakes() + '</div>' +
      '<div class="teaser-card">' +
      '<p class="eyebrow">COMING SOON TO THE IB BOARD</p>' +
      '<h1>Something wintry<br>is on its way.</h1>' +
      '<p class="special-copy">A brand-new winter look for the board is almost ready. Keep an eye on this screen.</p>' +
      (forced && !revealAt ? '' : '<p class="teaser-label">Reveal in</p><div class="teaser-countdown" id="teaser-countdown" aria-live="off"></div>') +
      '</div>';
  }
  // Fills #special-view and hides the everyday dashboard. Returns true when the teaser is showing.
  function apply(display) {
    var on = active(display), view = document.getElementById('special-view');
    document.documentElement.classList.toggle('teaser-on', on);
    if (!on || !view) return false;
    revealAt = display && display.view === 'teaser' ? display.expiresAt : (forced ? Date.now() + 3 * 86400000 : 0);
    document.getElementById('dashboard').hidden = true;
    view.hidden = false;
    view.className = 'teaser-mode';
    if (!view.querySelector('.teaser-card')) view.innerHTML = markup();
    tick();
    if (!timer) timer = setInterval(tick, 1000);
    return true;
  }
  window.BISWTeaser = { forced: forced, active: active, apply: apply };
}());
