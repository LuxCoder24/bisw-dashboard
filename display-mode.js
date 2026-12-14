/* Applies display-config.js: holiday theme and maintenance page. ES5 for built-in TV browsers.
   Runs in <head> so the theme is in place before the first paint. */
(function () {
  'use strict';
  var config = window.BISWDisplayConfig || {}, root = document.documentElement;
  function param(name) {
    var match = new RegExp('[?&]' + name + '=([^&#]*)').exec(window.location.search);
    return match ? decodeURIComponent(match[1]) : null;
  }
  var theme = param('theme') || config.theme || 'default';
  var maintenance = param('maintenance');
  maintenance = maintenance === null ? config.maintenance === true : maintenance === '1' || maintenance === 'true';
  if (/^[a-z-]+$/.test(theme) && theme !== 'default') root.className += ' theme-' + theme;
  if (!maintenance) return;
  root.className += ' maintenance-mode';
  function show() {
    var shell = document.querySelector('.display-shell'), view, footer;
    if (!shell || document.getElementById('maintenance-view')) return;
    view = document.createElement('main');
    view.id = 'maintenance-view';
    view.setAttribute('role', 'status');
    view.innerHTML = '<div class="maintenance-card">' +
      '<svg class="maintenance-symbol" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<path d="M14.7 6.3a4 4 0 0 0-5.4 5.2L3.6 17.2a1.6 1.6 0 0 0 2.3 2.3l5.7-5.7a4 4 0 0 0 5.2-5.4l-2.5 2.5-2.1-.4-.4-2.1 2.9-2.1Z"/></svg>' +
      '<p class="eyebrow">BISW DASHBOARD</p><h1></h1><p class="maintenance-copy"></p></div>';
    view.querySelector('h1').textContent = config.maintenanceTitle || 'Under maintenance';
    view.querySelector('.maintenance-copy').textContent = config.maintenanceMessage || 'We will be back shortly.';
    footer = shell.querySelector('.display-footer');
    shell.insertBefore(view, footer || null);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', show);
  else show();
}());
