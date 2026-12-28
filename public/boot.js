// Runs before the app: the right background from the first moment, and the saved copy for later visits.
(function () {
  var dark = matchMedia('(prefers-color-scheme: dark)').matches;
  try {
    var saved = JSON.parse(localStorage.getItem('ofogh:settings') || 'null');
    var theme = saved && saved.state && saved.state.theme;
    if (theme === 'dark' || theme === 'light') dark = theme === 'dark';
  } catch (e) {
    // No storage, or nothing readable in it: the system's own choice stands.
  }
  if (dark) document.documentElement.dataset.theme = 'dark';
  if ('serviceWorker' in navigator && location.protocol === 'https:') {
    addEventListener('load', function () {
      navigator.serviceWorker.register('/sw.js').catch(function () {});
    });
  }
})();
