// Recuperación automática contra Service Workers o chunks obsoletos
(function () {
  window.addEventListener('vite:preloadError', function () {
    window.location.reload();
  });

  window.addEventListener(
    'error',
    function (e) {
      var msg = (e && e.message) || '';
      var isModuleError =
        msg.indexOf('Failed to load module script') !== -1 ||
        (e.target && e.target.tagName === 'SCRIPT');
      if (isModuleError && !sessionStorage.getItem('sw_stale_recovered')) {
        sessionStorage.setItem('sw_stale_recovered', 'true');
        if ('serviceWorker' in navigator) {
          navigator.serviceWorker
            .getRegistrations()
            .then(function (regs) {
              return Promise.all(
                regs.map(function (r) {
                  return r.unregister();
                })
              );
            })
            .then(function () {
              if ('caches' in window) {
                return caches.keys().then(function (keys) {
                  return Promise.all(
                    keys.map(function (k) {
                      return caches.delete(k);
                    })
                  );
                });
              }
            })
            .then(function () {
              window.location.reload();
            });
        } else {
          window.location.reload();
        }
      }
    },
    true
  );
})();
