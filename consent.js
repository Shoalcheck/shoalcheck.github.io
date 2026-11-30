/* The site's one question about cookies, and the Google tag behind it (OPS-76).

   Google Tag Manager (GTM-K4B2HXD9, which holds the GA4 tag) sets Analytics cookies, and in the EEA, the UK and
   Switzerland a site must ask before it does. So the tag loads only once it may: on a visit from one of those
   countries, or from a country that cannot be told, nothing is sent to Google until the reader presses Allow.
   Elsewhere it loads on arrival. The country is what Cloudflare, which already serves the site, sees of the
   connection (/cdn-cgi/trace); it is read here, kept for the browser session, and sent nowhere. Allow and Decline
   are the same button, as easy as each other; the choice is kept in this browser for six months, and anything
   marked data-consent-open (Cookie settings at the foot of the pages) asks again. Declining after an Allow also
   deletes the Analytics cookies.

   Only on shoalcheck.com. A local copy, landing-check's server or a preview loads no tag and asks nothing, so no
   gate is counted as a visit or waits on Google; ?consent=ask shows the question anywhere, for the gate that
   checks it, and still loads no tag off shoalcheck.com. */
(function () {
  var LIVE = /(^|\.)shoalcheck\.com$/.test(location.hostname);
  var FORCE = /[?&]consent=ask(&|$)/.test(location.search);
  var KEY = 'shoalcheck-consent', KEEP = 182 * 864e5;
  // Where the law asks first: the EU, the rest of the EEA, the UK and Switzerland. XX (not known) and T1 (Tor) are
  // asked too: a country that cannot be told is treated as one that requires the question.
  var ASK = ' AT BE BG HR CY CZ DK EE FI FR DE GR HU IE IT LV LT LU MT NL PL PT RO SK SI ES SE IS LI NO GB CH XX T1 ';
  var box = null, loaded = false;

  function get(store, k) { try { return window[store].getItem(k); } catch (e) { return null; } }
  function put(store, k, v) { try { window[store].setItem(k, v); } catch (e) { /* private window: the choice lasts the page */ } }
  function chosen() {
    var c = null;
    try { c = JSON.parse(get('localStorage', KEY)); } catch (e) { c = null; }
    return c && (c.v === 'granted' || c.v === 'denied') && Date.now() - c.t < KEEP ? c.v : null;
  }
  function gtag() { window.dataLayer = window.dataLayer || []; window.dataLayer.push(arguments); }

  // The container, with advertising refused: the site buys no ads, and Analytics is the only thing it is for.
  function load() {
    if (!LIVE || loaded) return;
    loaded = true;
    gtag('consent', 'default', { analytics_storage: 'granted', ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied' });
    window.dataLayer.push({ 'gtm.start': Date.now(), event: 'gtm.js' });
    var s = document.createElement('script');
    s.async = true;
    s.src = 'https://www.googletagmanager.com/gtm.js?id=GTM-K4B2HXD9';
    document.head.appendChild(s);
  }
  // A refusal after an Allow: Analytics stops on this page, and its cookies go, on the site's domain and on the host.
  function revoke() {
    if (loaded) gtag('consent', 'update', { analytics_storage: 'denied' });
    document.cookie.split(';').forEach(function (c) {
      var name = c.split('=')[0].trim();
      if (name !== '_ga' && name.indexOf('_ga_') !== 0) return;
      var gone = name + '=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/';
      document.cookie = gone;
      document.cookie = gone + '; domain=.' + location.hostname.replace(/^www\./, '');
    });
  }

  function choose(v) {
    put('localStorage', KEY, JSON.stringify({ v: v, t: Date.now() }));
    if (box) box.hidden = true;
    if (v === 'granted') load(); else revoke();
  }

  var CSS = '.sc-consent{position:fixed;z-index:999;left:16px;bottom:16px;box-sizing:border-box;max-width:380px;' +
    'padding:16px;border-radius:var(--r-lg,14px);background:var(--surface,#15171c);color:var(--fg,#e7e9ee);' +
    'border:1px solid var(--border-strong,rgba(127,127,127,.35));box-shadow:0 8px 32px rgba(0,0,0,.35);' +
    'font:14px/1.5 var(--font-sans,system-ui,-apple-system,"Segoe UI",sans-serif);text-align:left}' +
    '.sc-consent[hidden]{display:none}' +
    '.sc-consent p{margin:0 0 12px}' +
    '.sc-consent a{color:inherit;text-decoration:underline;text-underline-offset:2px}' +
    '.sc-consent-b{display:flex;gap:8px}' +
    '.sc-consent button{flex:1 1 0;min-height:44px;padding:0 16px;border-radius:var(--r-md,10px);cursor:pointer;' +
    'border:1px solid var(--border-strong,rgba(127,127,127,.45));background:transparent;color:inherit;font:inherit;font-weight:600}' +
    '.sc-consent button:hover{background:rgba(127,127,127,.16)}' +
    '.sc-consent button:focus-visible,.sc-consent a:focus-visible{outline:2px solid var(--primary,var(--accent,#818cf8));outline-offset:2px}' +
    '@media (max-width:520px){.sc-consent{left:12px;right:12px;bottom:calc(12px + env(safe-area-inset-bottom,0px));max-width:none}}' +
    '@media print{.sc-consent{display:none}}';

  function ask() {
    if (!box) {
      var st = document.createElement('style');
      st.textContent = CSS;
      document.head.appendChild(st);
      box = document.createElement('section');
      box.className = 'sc-consent';
      box.setAttribute('aria-label', 'Cookies');
      box.innerHTML = '<p>May we count this visit? If you allow it, Google Analytics sets cookies so we can see which ' +
        'pages are read. Until you do, nothing is sent to Google. <a href="/privacy.html#cookies">How it works</a></p>' +
        '<div class="sc-consent-b"><button type="button" data-v="granted">Allow</button>' +
        '<button type="button" data-v="denied">Decline</button></div>';
      box.addEventListener('click', function (e) {
        var b = e.target.closest('button[data-v]');
        if (b) choose(b.getAttribute('data-v'));
      });
      document.body.appendChild(box);
    }
    box.hidden = false;
  }

  // The visitor's country as Cloudflare sees it, or null when it cannot be told (the page is not behind Cloudflare,
  // the request failed or took more than three seconds).
  function country(done) {
    var known = get('sessionStorage', KEY + '-country');
    if (known) return done(known);
    var x = new XMLHttpRequest();
    x.open('GET', '/cdn-cgi/trace');
    x.timeout = 3000;
    x.onload = function () {
      var m = x.status === 200 && /^loc=([A-Z0-9]{2})$/m.exec(x.responseText || '');
      if (m) put('sessionStorage', KEY + '-country', m[1]);
      done(m ? m[1] : null);
    };
    x.onerror = x.ontimeout = function () { done(null); };
    x.send();
  }

  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('[data-consent-open]');
    if (!a) return;
    e.preventDefault();
    ask();
  });

  var v = chosen();
  if (v === 'granted') return load();
  if (v === 'denied') return;
  if (FORCE) return ask();
  if (!LIVE) return;
  country(function (c) {
    if (c && ASK.indexOf(' ' + c + ' ') < 0) load(); else ask();
  });
})();
