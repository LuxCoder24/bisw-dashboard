/* Shared "under maintenance" screen for the dashboard (app.js) and the TV display (tv.js).
   Plain ES5 so the TV's built-in browser can run it.
   Turn it on for every screen from Staff → Screen display → "Show maintenance page",
   which saves settings/display {view:'maintenance', expiresAt}.
   Preview it on one screen only, without touching Firestore, with ?maintenance=1 in the URL. */
(function () {
  var forced = /[?&]maintenance=(1|true|on)(&|$)/i.test(window.location.search);
  function active(display, now) {
    if (forced) return true;
    return !!(display && display.view === 'maintenance' && display.expiresAt > (now || Date.now()));
  }
  function markup() {
    return '<div class="maintenance-card" role="status" aria-live="polite">' +
      '<p class="maintenance-brand">BISW / IB COMMUNITY BOARD</p>' +
      '<p class="eyebrow">UNDER MAINTENANCE</p>' +
      '<h1>We’ll be back soon.</h1>' +
      '<p class="special-copy">The dashboard is being updated with new features. It will return here automatically when the work is done.</p>' +
      '<div class="special-meta">All events and data are safe. Thanks for your patience.</div>' +
      '</div>';
  }
  // Fills #special-view and hides the everyday dashboard. Returns true when maintenance is showing.
  function apply(display) {
    var on = active(display), view = document.getElementById('special-view');
    document.documentElement.classList.toggle('maintenance-on', on);
    if (!on || !view) return false;
    document.getElementById('dashboard').hidden = true;
    view.hidden = false;
    view.className = 'maintenance-mode';
    if (!view.querySelector('.maintenance-card')) view.innerHTML = markup();
    return true;
  }
  window.BISWMaintenance = { forced: forced, active: active, apply: apply };
}());
