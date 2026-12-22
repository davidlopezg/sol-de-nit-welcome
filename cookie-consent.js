(() => {
  "use strict";
  const MEASUREMENT_ID = "G-4EJQ2YWVP1";
  const STORAGE_KEY = "soldenit_cookie_consent_v1";
  const CONSENT_DAYS = 180;
  const readConsent = () => {
    try {
      const value = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
      if (!value || !value.updatedAt || Date.now() - value.updatedAt > CONSENT_DAYS * 86400000) return null;
      return value;
    } catch { return null; }
  };
  let consent = readConsent();
  let analyticsReady = false;
  let settingsOpen = false;

  const style = document.createElement("style");
  style.textContent = `
    #sdn-cookie-banner,#sdn-cookie-settings{font:14px/1.5 system-ui,-apple-system,Segoe UI,sans-serif;color:#171713}
    #sdn-cookie-banner{position:fixed;z-index:9998;left:16px;right:16px;bottom:16px;max-width:760px;margin:auto;background:#fffdf8;border:1px solid #d8d0c3;box-shadow:0 12px 40px #1717132b;padding:20px;border-radius:12px}
    #sdn-cookie-banner p{margin:7px 0 14px;color:#55534b}
    #sdn-cookie-banner .sdn-actions{display:flex;flex-wrap:wrap;gap:8px}
    #sdn-cookie-banner button,#sdn-cookie-settings button{border:1px solid #171713;border-radius:999px;padding:10px 16px;font-weight:600;background:#fffdf8;color:#171713}
    #sdn-cookie-banner button.primary,#sdn-cookie-settings button.primary{background:#171713;color:white}
    #sdn-cookie-banner a,#sdn-cookie-settings a{text-decoration:underline}
    #sdn-cookie-settings{position:fixed;z-index:9999;inset:0;background:#17171388;display:grid;place-items:center;padding:16px}
    #sdn-cookie-settings[hidden],#sdn-cookie-banner[hidden]{display:none}
    #sdn-cookie-settings .panel{width:min(520px,100%);max-height:90vh;overflow:auto;background:#fffdf8;border-radius:14px;padding:22px;box-shadow:0 12px 40px #17171355}
    #sdn-cookie-settings h2{font:400 27px Georgia,serif;margin:0 0 8px}
    #sdn-cookie-settings p{color:#55534b}
    #sdn-cookie-settings .choice{display:flex;justify-content:space-between;align-items:center;gap:16px;padding:14px 0;border-top:1px solid #e4ded2}
    #sdn-cookie-settings .choice small{display:block;color:#77766f}
    #sdn-cookie-settings input{width:20px;height:20px;accent-color:#b53c27}
    #sdn-cookie-settings .sdn-actions{display:flex;gap:8px;flex-wrap:wrap;margin-top:18px}
    #sdn-cookie-manage{position:fixed;z-index:9997;bottom:12px;left:12px;border:1px solid #d8d0c3;border-radius:999px;background:#fffdf1;color:#171713;padding:8px 12px;font:12px system-ui;box-shadow:0 3px 12px #1717131c}
    @media(max-width:520px){#sdn-cookie-banner{left:8px;right:8px;bottom:8px;padding:16px}#sdn-cookie-banner .sdn-actions button{flex:1}}
  `;
  document.head.appendChild(style);

  const banner = document.createElement("section");
  banner.id = "sdn-cookie-banner";
  banner.setAttribute("role", "dialog");
  banner.setAttribute("aria-label", "Preferencias de cookies");
  banner.hidden = true;
  banner.innerHTML = `
    <strong>Tu privacidad importa</strong>
    <p>Utilizamos almacenamiento técnico necesario para que la web funcione. Si lo autorizas, mediremos de forma agregada algunas acciones de la web de pedidos y utilizaremos Google Analytics. No activamos publicidad personalizada.</p>
    <div class="sdn-actions">
      <button type="button" data-choice="reject">Rechazar opcionales</button>
      <button type="button" data-choice="settings">Configurar</button>
      <button type="button" class="primary" data-choice="accept">Aceptar</button>
    </div>`;
  document.body.appendChild(banner);

  const settings = document.createElement("div");
  settings.id = "sdn-cookie-settings";
  settings.hidden = true;
  settings.innerHTML = `
    <section class="panel" role="dialog" aria-modal="true" aria-labelledby="sdn-cookie-title">
      <h2 id="sdn-cookie-title">Preferencias de privacidad</h2>
      <p>Las opciones técnicas son necesarias para prestar el servicio. Puedes cambiar tu decisión más adelante desde «Cookies».</p>
      <div class="choice"><div><strong>Técnicas / necesarias</strong><small>Seguridad, navegación y funcionamiento del pedido. Siempre activas.</small></div><input type="checkbox" checked disabled aria-label="Siempre activas"></div>
      <div class="choice"><div><strong>Analítica</strong><small>Recuentos agregados de acciones de pedidos y Google Analytics 4. Solo se activan si das permiso.</small></div><input id="sdn-analytics-choice" type="checkbox"></div>
      <div class="choice"><div><strong>Publicidad personalizada</strong><small>No se utiliza actualmente en esta web.</small></div><input type="checkbox" disabled aria-label="No utilizada"></div>
      <div class="sdn-actions"><button type="button" data-save="reject">Rechazar opcionales</button><button type="button" data-save="save">Guardar selección</button><button type="button" class="primary" data-save="accept">Aceptar analítica</button></div>
    </section>`;
  document.body.appendChild(settings);

  const manage = document.createElement("button");
  manage.id = "sdn-cookie-manage";
  manage.type = "button";
  manage.textContent = "Cookies";
  manage.hidden = true;
  document.body.appendChild(manage);

  function loadAnalytics() {
    if (analyticsReady || !consent?.analytics) return;
    analyticsReady = true;
    window.dataLayer = window.dataLayer || [];
    window.gtag = function(){ window.dataLayer.push(arguments); };
    window.gtag("js", new Date());
    window.gtag("consent", "default", {
      analytics_storage: "granted",
      ad_storage: "denied",
      ad_user_data: "denied",
      ad_personalization: "denied"
    });
    const script = document.createElement("script");
    script.async = true;
    script.src = "https://www.googletagmanager.com/gtag/js?id=" + MEASUREMENT_ID;
    script.onload = () => {
      window.gtag("config", MEASUREMENT_ID, { send_page_view: false, allow_google_signals: false, allow_ad_personalization_signals: false });
      const isOrderPage = /pedido(?:\.html)?\/?$/.test(location.pathname);
      window.gtag("event", isOrderPage ? "pedido_page_view" : "page_view", { page_location: location.href, page_title: document.title });
    };
    document.head.appendChild(script);
  }

  function save(next) {
    const wasAnalyticsEnabled = !!consent?.analytics;
    consent = { necessary: true, analytics: !!next.analytics, advertising: false, updatedAt: Date.now() };
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(consent)); } catch {}
    settings.hidden = true;
    banner.hidden = true;
    manage.hidden = false;
    if (analyticsReady && wasAnalyticsEnabled !== consent.analytics) {
      window.gtag("consent", "update", {
        analytics_storage: consent.analytics ? "granted" : "denied",
        ad_storage: "denied",
        ad_user_data: "denied",
        ad_personalization: "denied"
      });
      if (!consent.analytics) {
        document.cookie.split(";").forEach(cookie => {
          const name = cookie.split("=")[0].trim();
          if (name === "_ga" || name.startsWith("_ga_")) {
            document.cookie = name + "=; Max-Age=0; path=/";
            document.cookie = name + "=; Max-Age=0; path=/; domain=" + location.hostname;
          }
        });
      }
    }
    if (consent.analytics) loadAnalytics();
  }

  function openSettings() {
    settingsOpen = true;
    document.getElementById("sdn-analytics-choice").checked = !!consent?.analytics;
    settings.hidden = false;
  }

  window.SolDeNitCookies = { openSettings };

  banner.addEventListener("click", event => {
    const button = event.target.closest("[data-choice]");
    if (!button) return;
    if (button.dataset.choice === "accept") save({ analytics: true });
    if (button.dataset.choice === "reject") save({ analytics: false });
    if (button.dataset.choice === "settings") openSettings();
  });
  settings.addEventListener("click", event => {
    if (event.target === settings) { settings.hidden = true; return; }
    const button = event.target.closest("[data-save]");
    if (!button) return;
    if (button.dataset.save === "accept") save({ analytics: true });
    if (button.dataset.save === "reject") save({ analytics: false });
    if (button.dataset.save === "save") save({ analytics: document.getElementById("sdn-analytics-choice").checked });
  });
  manage.addEventListener("click", openSettings);

  window.SolDeNitAnalytics = {
    track(name, params = {}) {
      if (!consent?.analytics || typeof window.gtag !== "function") return;
      window.gtag("event", name, params);
    }
  };

  if (consent) {
    manage.hidden = false;
    if (consent.analytics) loadAnalytics();
  } else {
    banner.hidden = false;
  }
})();
