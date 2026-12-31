/* Pre-paint theme: a saved choice wins, otherwise follow the system.
   External file (factory CSP is script-src 'self', no inline scripts) and
   loaded synchronously in <head> before the stylesheet, so no FOUC. */
(function () {
  var saved = null;
  try { saved = localStorage.getItem('joulevalue-theme'); } catch (e) { /* storage unavailable */ }
  var dark = saved === 'dark' ||
    (saved !== 'light' && window.matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
})();
