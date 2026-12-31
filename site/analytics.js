/* ==========================================================================
   Newrare — analytics

   Vercel Web Analytics, and nothing else. The script is served from the
   deployment's own origin (/_vercel/insights/script.js), so the site keeps its
   rule of no third-party host, no CDN and no web font: there is still exactly
   one origin on the network tab.

   Three properties this file is built around:
     1. It is inert off newrare.app. The disk copy, localhost, a preview and the
        *.vercel.app twin of production make no request at all, so none of them
        pollutes the numbers.
     2. It is optional. Every call goes through track(), which does nothing when
        the collector was never loaded, so no caller has to check.
     3. It never reaches the games. The playables are copied verbatim into
        dist/site/games/<slug>/ and stay self-contained files with zero
        requests; what they report, they report by postMessage (see below).

   AN EVENT IS SENT AS A PAGE VIEW. Vercel's custom events are a Pro feature:
   on the Hobby plan they leave the page and are shown nowhere. Page views are
   shown, so an event is the view of a page that does not exist, and the "Pages"
   panel reads it back:

     /event/play/vipera              a game started, by game
     /event/play-from/yt-vipera      the same start, by the post that sent it
     /event/play_end/vipera/1-3min   how long it held them
     /event/arrival/yt-vipera        a visit opened from a link we posted

   The price is that these views are counted in the page view total, and a visit
   that starts a game is no longer a bounce. The visitor count does not move.

   What we measure and why: phase 6 of docs/INDUSTRIALIZATION.md decides which
   games go further from how often they are started and replayed.
   ========================================================================== */
'use strict';

var Analytics = (function () {
  var COLLECTOR = '/_vercel/insights/script.js';
  var HOST = 'newrare.app'; // www redirects here
  /* Robots that run the page in a real Chrome, which the collector does not
     filter: Google Play opens the privacy page of every app it reviews, and
     that was a good part of the "visitors". */
  var ROBOTS = /PlayStore-Google|Google-Safety|bot\b|crawler|spider/i;

  var enabled = false;
  var ready = false; // the collector has run, its own page view is out
  var waiting = [];

  function shouldLoad() {
    return location.hostname === HOST && !ROBOTS.test(navigator.userAgent);
  }

  function init() {
    if (!shouldLoad()) return;
    enabled = true;

    var tag = document.createElement('script');
    tag.src = COLLECTOR;
    /* Held until the collector has sent the real page view: a path given to it
       earlier would replace the address of that first view. */
    tag.onload = function () {
      ready = true;
      waiting.forEach(send);
      waiting = [];
    };
    document.head.appendChild(tag);

    listenToGames();
  }

  function send(path) {
    if (typeof window.va === 'function') window.va('pageview', { path: path });
  }

  function view(parts) {
    var path = '/event/' + parts.map(function (part) {
      return String(part).toLowerCase().replace(/[^a-z0-9_-]+/g, '-').slice(0, 40);
    }).join('/');
    if (ready) send(path);
    else waiting.push(path);
  }

  function lasted(seconds) {
    if (seconds < 10) return 'under-10s';
    if (seconds < 60) return '10-60s';
    if (seconds < 180) return '1-3min';
    return 'over-3min';
  }

  /* One event, one name, a flat bag of scalars. What the path keeps of the bag
     is what the event is about: a game, a store, a language, a source. */
  function track(name, data) {
    if (!enabled) return;
    data = data || {};
    var parts = [name];
    var about = name === 'arrival' ? data.source : data.game || data.store || data.lang;
    if (about) parts.push(about);
    if (typeof data.seconds === 'number') parts.push(lasted(data.seconds));
    view(parts);

    if ((name === 'play' || name === 'play_tab') && data.source) view(['play-from', data.source]);
  }

  /* The games run in a same-origin iframe. They send nothing today; the web
     adapter (phase 4) is what will make Platform.track() post to the parent.
     The listener lives here so that when it does, the site side already exists
     and the games still ship as files with no analytics code of their own. */
  function listenToGames() {
    window.addEventListener('message', function (e) {
      if (e.origin !== location.origin) return;
      var msg = e.data;
      if (!msg || msg.source !== 'newrare' || typeof msg.event !== 'string') return;

      var data = { game: String(msg.game || 'unknown') };
      if (msg.data && typeof msg.data === 'object') {
        for (var key in msg.data) {
          if (!Object.prototype.hasOwnProperty.call(msg.data, key)) continue;
          var value = msg.data[key];
          var type = typeof value;
          if (type === 'string' || type === 'number' || type === 'boolean') data[key] = value;
        }
      }
      track('game-' + msg.event, data);
    });
  }

  return { init: init, track: track };
})();

Analytics.init();
