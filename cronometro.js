import {
  atualizarEstado,
  formatarTempo,
  lerEstadoArmazenado,
} from "./tempo-utils.js"

export function iniciarCronometro() {
  const cronometro = document.getElementById("cronometro")
  const tempoPrincipal = document.getElementById("tempo-principal")
  const milissegundos = document.querySelector(".milissegundos")
  const btnIniciar = document.getElementById("iniciar")
  const btnPausar = document.getElementById("pausar")
  const btnReiniciar = document.getElementById("reiniciar")
  const btnVolta = document.getElementById("volta")
  const btnLimparVoltas = document.getElementById("limpar-voltas")
  const listaVoltas = document.getElementById("lista-voltas")
  const statusCronometro = document.getElementById("status-cronometro")
  const container = document.querySelector(".cronometro-container")
  const voltas = []

  let tempoCronometro = 0
  let inicioCronometro = 0
  let tempoPausado = 0
  let intervalo = null
  let ultimoSalvamento = 0

  function salvarEstadoPeriodico() {
    const agora = Date.now()
    if (agora - ultimoSalvamento >= 1000) {
      ultimoSalvamento = agora
      salvarEstado()
    }
  }

  function salvarEstado() {
    atualizarEstado("cronometro", {
      tempo: tempoCronometro,
      tempoPausado,
      ativo: intervalo !== null,
      inicio: intervalo !== null ? inicioCronometro : 0,
      voltas: [...voltas],
    })
  }

  function atualizarBotoesCronometro() {
    const cronometroAtivo = intervalo !== null

    btnIniciar.disabled = cronometroAtivo
    btnPausar.disabled = !cronometroAtivo
    btnReiniciar.disabled = tempoCronometro === 0 && !cronometroAtivo
    btnVolta.disabled = tempoCronometro === 0
  }

  function atualizarCronometro() {
    const tempoFormatado = formatarTempo(tempoCronometro)

    tempoPrincipal.textContent = tempoFormatado.principal
    milissegundos.textContent = tempoFormatado.ms
    atualizarBotoesCronometro()
  }

  function mostrarVoltas() {
    listaVoltas.innerHTML = ""

    voltas.forEach((volta, index) => {
      const li = document.createElement("li")
      const tempoFormatado = formatarTempo(volta)
      const numeroVolta = document.createElement("span")
      numeroVolta.className = "numero-volta"
      numeroVolta.textContent = `Volta ${index + 1}`

      const tempoVolta = document.createElement("span")
      tempoVolta.className = "tempo-volta"
      tempoVolta.textContent = tempoFormatado.principal

      const milissegundosVolta = document.createElement("span")
      milissegundosVolta.className = "milissegundos"
      milissegundosVolta.textContent = tempoFormatado.ms

      tempoVolta.appendChild(milissegundosVolta)
      li.append(numeroVolta, tempoVolta)
      listaVoltas.appendChild(li)
    })
  }

  function carregarEstado() {
    const estadoCronometro = lerEstadoArmazenado().cronometro

    if (!estadoCronometro) {
      return
    }

    tempoPausado =
      Number.isFinite(estadoCronometro.tempoPausado)
        ? estadoCronometro.tempoPausado
        : Number.isFinite(estadoCronometro.tempo)
          ? estadoCronometro.tempo
          : 0
    tempoCronometro = tempoPausado

    if (estadoCronometro.ativo) {
      inicioCronometro = Number(estadoCronometro.inicio) || 0
      tempoCronometro = Date.now() - inicioCronometro
      tempoPausado = tempoCronometro
      intervalo = setInterval(() => {
        tempoCronometro = Date.now() - inicioCronometro
        tempoPausado = tempoCronometro
        atualizarCronometro()
        salvarEstadoPeriodico()
      }, 10)
    }

    if (Array.isArray(estadoCronometro.voltas)) {
      voltas.push(
        ...estadoCronometro.voltas.filter((volta) =>
          Number.isFinite(volta),
        ),
      )
    }
  }

  btnIniciar.addEventListener("click", () => {
    if (intervalo !== null) {
      return
    }

    inicioCronometro = Date.now() - tempoPausado
    intervalo = setInterval(() => {
      tempoCronometro = Date.now() - inicioCronometro
      atualizarCronometro()
      salvarEstadoPeriodico()
    }, 10)
    atualizarBotoesCronometro()
    statusCronometro.textContent = "Cronômetro iniciado"
    salvarEstado()
  })

  btnPausar.addEventListener("click", () => {
    if (intervalo === null) {
      return
    }

    clearInterval(intervalo)
    intervalo = null
    tempoPausado = tempoCronometro
    atualizarBotoesCronometro()
    statusCronometro.textContent = "Cronômetro pausado"
    salvarEstado()
  })

  btnReiniciar.addEventListener("click", () => {
    clearInterval(intervalo)
    intervalo = null
    tempoCronometro = 0
    tempoPausado = 0
    atualizarCronometro()
    statusCronometro.textContent = "Cronômetro reiniciado"
    salvarEstado()
  })

  btnVolta.addEventListener("click", () => {
    if (tempoCronometro === 0) {
      return
    }

    voltas.push(tempoCronometro)
    mostrarVoltas()
    salvarEstado()
  })

  btnLimparVoltas.addEventListener("click", () => {
    voltas.length = 0
    mostrarVoltas()
    salvarEstado()
  })

  container.tabIndex = -1

  container.addEventListener("pointerdown", (event) => {
    if (
      event.target instanceof HTMLButtonElement ||
      event.target instanceof HTMLInputElement ||
      event.target instanceof HTMLTextAreaElement ||
      event.target instanceof HTMLSelectElement
    ) {
      return
    }

    container.focus()
  })

  container.addEventListener("keydown", (event) => {
    if (event.repeat || event.ctrlKey || event.altKey || event.metaKey) {
      return
    }

    const elemento = event.target
    if (
      elemento instanceof HTMLInputElement ||
      elemento instanceof HTMLTextAreaElement ||
      elemento instanceof HTMLSelectElement ||
      elemento instanceof HTMLButtonElement ||
      elemento.isContentEditable
    ) {
      return
    }

    if (event.code === "Space") {
      event.preventDefault()
      if (!btnPausar.disabled) {
        btnPausar.click()
      } else if (!btnIniciar.disabled) {
        btnIniciar.click()
      }
      return
    }

    if (event.key.toLowerCase() === "l" && !btnVolta.disabled) {
      event.preventDefault()
      btnVolta.click()
    }
  })

  window.addEventListener("pagehide", salvarEstado)

  carregarEstado()
  mostrarVoltas()
  atualizarCronometro()
}
