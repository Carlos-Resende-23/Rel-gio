import { iniciarRelogioETema } from "./relogio-tema.js"
import { iniciarCronometro } from "./cronometro.js"
import { iniciarTemporizador } from "./temporizador.js"

iniciarRelogioETema()
iniciarCronometro()
iniciarTemporizador()

if ("serviceWorker" in navigator) {
  window.addEventListener("load", async () => {
    try {
      const registration = await navigator.serviceWorker.register("./sw.js")
      const avisoAtualizacao = document.getElementById("aviso-atualizacao")
      const botaoAtualizar = document.getElementById("atualizar-aplicativo")

      function mostrarAvisoAtualizacao(worker) {
        avisoAtualizacao.hidden = false
        botaoAtualizar.onclick = () => {
          botaoAtualizar.disabled = true
          botaoAtualizar.textContent = "Atualizando..."
          worker.postMessage({ type: "SKIP_WAITING" })
        }
      }

      if (registration.waiting) {
        mostrarAvisoAtualizacao(registration.waiting)
      }

      registration.addEventListener("updatefound", () => {
        const worker = registration.installing
        if (!worker) {
          return
        }

        worker.addEventListener("statechange", () => {
          if (
            worker.state === "installed" &&
            navigator.serviceWorker.controller
          ) {
            mostrarAvisoAtualizacao(worker)
          }
        })
      })

      navigator.serviceWorker.addEventListener(
        "controllerchange",
        () => window.location.reload(),
        { once: true },
      )
    } catch {
      // O aplicativo continua funcionando sem cache offline.
    }
  })
}
