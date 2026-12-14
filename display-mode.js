/* Applies the theme from display-config.js. ES5 for built-in TV browsers.
   Runs in <head> so the theme is in place before the first paint. */
(function () {
  'use strict';
  var config = window.BISWDisplayConfig || {};
  var match = /[?&]theme=([a-z-]+)/.exec(window.location.search);
  var theme = match ? match[1] : config.theme || 'default';
  var root = document.documentElement;
  // ?preview=1 is the staff Preview tab: the everyday board with every unreleased extra, ignoring takeovers.
  var preview = /[?&]preview=1(&|$)/.test(window.location.search);
  window.BISWPreview = preview;
  if (preview) root.className += ' board-preview';
  if (/^[a-z-]+$/.test(theme) && theme !== 'default') root.className += ' theme-' + theme;
  if (theme !== 'christmas' || !(preview || config.christmasExtras === true)) return;
  root.className += ' christmas-extras';

  // Greeting between the date and the clock: school days left before winter break (weekdays,
  // counting today), from winterBreakStarts in display-config.js.
  function day(y, m, d) { return new Date(y, m, d).getTime(); }
  function greeting(now) {
    var today = day(now.getFullYear(), now.getMonth(), now.getDate()), parts, start, left = 0, t, w;
    if (now.getMonth() === 11 && now.getDate() === 25) return 'Merry Christmas!';
    parts = /^(\d{4})-(\d{2})-(\d{2})$/.exec(config.winterBreakStarts || '');
    if (parts) {
      start = day(Number(parts[1]), Number(parts[2]) - 1, Number(parts[3]));
      for (t = new Date(today); t.getTime() < start; t.setDate(t.getDate() + 1)) { w = t.getDay(); if (w !== 0 && w !== 6) left++; }
      if (left === 1) return 'Last school day before winter break!';
      if (left > 1) return left + ' school days until winter break';
    }
    return 'Happy holidays from the IB team';
  }
  function paint() {
    var bar = document.querySelector('.display-timebar .header-date'), clock, box;
    if (!bar) return;
    box = document.getElementById('holiday-greeting');
    if (!box) {
      box = document.createElement('div');
      box.id = 'holiday-greeting';
      box.setAttribute('aria-live', 'off');
      clock = bar.querySelector('.live-clock');
      bar.insertBefore(box, clock || null);
    }
    box.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 2l2.6 6.3 6.8.5-5.2 4.4 1.6 6.6L12 16.3 6.2 19.8l1.6-6.6L2.6 8.8l6.8-.5z"/></svg><span></span>';
    box.querySelector('span').textContent = greeting(new Date());
  }
  // A light snowfall behind the cards: a few CSS-animated flakes, no script per frame.
  function snow() {
    var shell = document.querySelector('.display-shell'), box, html = '', i;
    if (!shell || document.getElementById('holiday-snow')) return;
    for (i = 0; i < 16; i++) {
      html += '<span style="left:' + ((i * 41 + 7) % 100) + '%;-webkit-animation-delay:-' + ((i * 2.3) % 18).toFixed(1) + 's;animation-delay:-' + ((i * 2.3) % 18).toFixed(1) +
        's;-webkit-animation-duration:' + (14 + (i * 5) % 11) + 's;animation-duration:' + (14 + (i * 5) % 11) + 's;width:' + (0.3 + (i % 3) * 0.15) + 'rem;height:' + (0.3 + (i % 3) * 0.15) + 'rem"></span>';
    }
    box = document.createElement('div');
    box.id = 'holiday-snow';
    box.setAttribute('aria-hidden', 'true');
    box.innerHTML = html;
    shell.insertBefore(box, shell.firstChild);
  }
  function start() { paint(); snow(); setInterval(paint, 600000); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
}());
