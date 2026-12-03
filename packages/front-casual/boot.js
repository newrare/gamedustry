/*
  front-casual — the mount. Last of the package: every file above has
  registered what it does with `__CZ__.onMount`, and they run here, in load
  order, once the page is ready — after the shell's own mount, which
  registered first (packages/webshell/menu.js).
*/
(function () {
  "use strict";

  var CZ = window.__CZ__;
  if (!CZ) return;                      // not a game on this front

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", CZ.mount);
  else CZ.mount();
})();
