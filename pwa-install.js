(() => {
  let installPrompt = null;
  const buttons = () => [...document.querySelectorAll("[data-pwa-install]")];
  const standalone = () =>
    window.matchMedia("(display-mode: standalone)").matches ||
    window.navigator.standalone === true;

  function showMessage(button, message) {
    let note = button.parentElement.querySelector("[data-pwa-install-note]");
    if (!note) {
      note = document.createElement("p");
      note.dataset.pwaInstallNote = "";
      note.setAttribute("role", "status");
      note.style.cssText = "font-size:12px;line-height:1.5;color:#77766f;margin:8px 0 0";
      button.insertAdjacentElement("afterend", note);
    }
    note.textContent = message;
  }

  window.addEventListener("beforeinstallprompt", event => {
    event.preventDefault();
    installPrompt = event;
  });

  window.addEventListener("appinstalled", () => {
    installPrompt = null;
    buttons().forEach(button => {
      button.hidden = true;
      showMessage(button, "Sol de Nit ya está instalado en tu móvil.");
    });
  });

  buttons().forEach(button => {
    if (standalone()) {
      button.hidden = true;
      return;
    }
    button.addEventListener("click", async () => {
      if (installPrompt) {
        installPrompt.prompt();
        const choice = await installPrompt.userChoice;
        installPrompt = null;
        if (choice?.outcome === "accepted") {
          button.hidden = true;
          showMessage(button, "Sol de Nit se está instalando.");
        }
        return;
      }

      const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent) ||
        (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
      if (isIOS) {
        showMessage(button, "Para instalarla: abre esta página en Safari, pulsa Compartir y elige «Añadir a pantalla de inicio».");
      } else {
        showMessage(button, "Abre el menú de tu navegador y selecciona «Instalar aplicación» o «Añadir a pantalla de inicio».");
      }
    });
  });

  if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("/sw.js").catch(error => {
        console.error("No se pudo registrar el modo instalable:", error);
      });
    });
  }
})();