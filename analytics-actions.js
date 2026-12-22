(() => {
  "use strict";
  const allowed = new Set(["pedido_page_view", "add_to_cart", "view_cart", "begin_checkout"]);
  const CONSENT_KEY = "soldenit_cookie_consent_v1";
  const CONSENT_DAYS = 180;

  function hasAnalyticsConsent() {
    try {
      const value = JSON.parse(localStorage.getItem(CONSENT_KEY) || "null");
      return !!value?.analytics &&
        Number.isFinite(value.updatedAt) &&
        Date.now() - value.updatedAt <= CONSENT_DAYS * 86400000;
    } catch {
      return false;
    }
  }

  function track(eventName) {
    if (!allowed.has(eventName) || !hasAnalyticsConsent()) return;
    try {
      fetch("/api/analitica/evento", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ eventName }),
        keepalive: true,
        credentials: "same-origin"
      }).catch(() => undefined);
    } catch {
      // La analítica nunca debe interferir con el pedido.
    }
  }

  let checkoutStarted = false;
  const pageView = () => track("pedido_page_view");
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", pageView, { once: true });
  } else {
    pageView();
  }

  document.addEventListener("click", (event) => {
    const target = event.target instanceof Element ? event.target : null;
    if (!target) return;
    if (target.closest("[data-add]")) {
      track("add_to_cart");
      return;
    }
    if (target.closest("#openCart, #continue")) {
      const count = Number(document.getElementById("topCount")?.textContent || 0);
      if (count > 0) track("view_cart");
    }
  });

  document.addEventListener("focusin", (event) => {
    const target = event.target instanceof Element ? event.target : null;
    if (!checkoutStarted && target?.closest("#checkoutForm")) {
      checkoutStarted = true;
      track("begin_checkout");
    }
  });
})();
