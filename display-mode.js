/* Applies the theme from display-config.js. ES5 for built-in TV browsers.
   Runs in <head> so the theme is in place before the first paint. */
(function () {
  'use strict';
  var config = window.BISWDisplayConfig || {};
  var match = /[?&]theme=([a-z-]+)/.exec(window.location.search);
  var theme = match ? match[1] : config.theme || 'default';
  if (/^[a-z-]+$/.test(theme) && theme !== 'default') document.documentElement.className += ' theme-' + theme;
}());
