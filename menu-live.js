(() => {
  const API = "/api/catalogo";
  const tabs = document.getElementById("live-menu-tabs");
  const panel = document.getElementById("live-menu-products");
  const status = document.getElementById("live-menu-status");
  if (!tabs || !panel) return;
  let categories = [];
  let products = [];
  let active = null;
  let lang = document.querySelector(".lang-btn[aria-pressed='true']")?.dataset.lang || "es";
  const esc = value => String(value ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const field = (item, base) => lang === "ca" ? (item[base+"_ca"] || item[base+"_es"] || item[base] || "") : (item[base+"_es"] || item[base] || "");
  const money = value => new Intl.NumberFormat("es-ES",{style:"currency",currency:"EUR"}).format(Number(value)||0);
  function render() {
    tabs.innerHTML = categories.map(c => {
      const selected = c.id === active;
      return '<button type="button" role="tab" aria-selected="'+selected+'" data-category="'+esc(c.id)+'" class="px-4 py-2 rounded-full border border-light-outline-variant font-label text-label-sm '+(selected?'bg-light-primary text-light-on-primary':'bg-light-surface-container text-light-on-surface-variant')+'">'+esc(field(c,"name"))+'</button>';
    }).join("");
    const list = products.filter(p => p.category_id === active);
    panel.innerHTML = list.length ? list.map(p =>
      '<article class="p-gutter-md rounded-lg bg-light-surface-container-lowest border border-light-outline-variant flex flex-col gap-gutter-xs">'+
      '<header class="flex items-start justify-between gap-gutter-sm"><h3 class="font-title text-title-md text-light-on-surface">'+esc(field(p,"name"))+'</h3><span class="font-mono text-mono-md text-light-secondary tabular-nums whitespace-nowrap">'+money(p.price)+'</span></header>'+
      (field(p,"description")?'<p class="font-body text-body-sm text-light-on-surface-variant">'+esc(field(p,"description"))+'</p>':'')+
      '</article>'
    ).join("") : '<p class="font-body text-body-sm text-light-on-surface-variant">No hay productos disponibles en esta categoría.</p>';
    status.textContent = products.length + (lang === "ca" ? " productes a la carta" : " productos en la carta");
  }
  tabs.addEventListener("click", event => {
    const button = event.target.closest("[data-category]");
    if (!button) return;
    active = button.dataset.category;
    render();
  });
  document.querySelectorAll(".lang-btn").forEach(button => button.addEventListener("click", () => {
    setTimeout(() => { lang = button.dataset.lang || "es"; render(); }, 0);
  }));
  fetch(API, {cache:"no-store", headers:{Accept:"application/json"}})
    .then(response => { if (!response.ok) throw new Error("HTTP "+response.status); return response.json(); })
    .then(data => {
      categories = Array.isArray(data.categories) ? data.categories : [];
      products = Array.isArray(data.products) ? data.products : [];
      active = categories[0]?.id || null;
      if (!categories.length || !products.length) throw new Error("El catálogo está vacío");
      render();
    })
    .catch(error => {
      panel.innerHTML = '<p class="font-body text-body-sm text-light-on-surface-variant">No hemos podido cargar la carta. Inténtalo de nuevo más tarde.</p>';
      status.textContent = "";
      console.error("Error cargando la carta pública:", error);
    });
})();