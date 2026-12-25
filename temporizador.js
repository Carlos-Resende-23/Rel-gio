import { atualizarEstado, lerEstadoArmazenado } from "./tempo-utils.js"

export function iniciarTemporizador() {
  const temporizador = document.getElementById("temporizador")
  const avisoTemporizador = document.getElementById("aviso-temporizador")
  const horasTemporizador = document.getElementById("horas-temporizador")
  const minutosTemporizador = document.getElementById("minutos-temporizador")
  const segundosTemporizador = document.getElementById("segundos-temporizador")
  const btnIniciarTemporizador = document.getElementById("iniciar-temporizador")
  const btnPausarTemporizador = document.getElementById("pausar-temporizador")
  const btnReiniciarTemporizador = document.getElementById(
    "reiniciar-temporizador",
  )
  const btnSilenciarTemporizador = document.getElementById("silenciar-temporizador")
  const btnNotificacoesTemporizador = document.getElementById(
    "notificacoes-temporizador",
  )
  const statusTemporizador = document.getElementById("status-temporizador")
  const botoesPredefinicao = document.querySelectorAll(
    ".predefinicao-temporizador",
  )
  const container = document.querySelector(".temporizador-container")

  let tempoTemporizador = 0
  let intervaloTemporizador = null
  let avisoTemporizadorTimer = null
  let audioTemporizadorAtivado = true
  let audioContext = null
  const osciladoresAlarme = new Set()
  const duracaoAlarmeMs = 8000
  const duracaoAlarmeSegundos = duracaoAlarmeMs / 1000
  let fimTemporizador = 0
  let notificacaoJaEnviada = false
  let ultimoSalvamento = 0

  function salvarEstadoPeriodico() {
    const agora = Date.now()
    if (agora - ultimoSalvamento >= 1000) {
      ultimoSalvamento = agora
      salvarEstado()
    }
  }

  function salvarEstado() {
    atualizarEstado("temporizador", {
      tempo: tempoTemporizador,
      ativo: intervaloTemporizador !== null,
      inicio: intervaloTemporizador !== null ? Date.now() : 0,
      horas: horasTemporizador.value,
      minutos: minutosTemporizador.value,
      segundos: segundosTemporizador.value,
      somAtivado: audioTemporizadorAtivado,
      fim: fimTemporizador,
      notificacaoEnviada: notificacaoJaEnviada,
    })
  }

  function obterAudioContext() {
    if (!audioContext) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext
      if (!AudioCtx) {
        return null
      }
      audioContext = new AudioCtx()
    }

    if (audioContext.state === "suspended") {
      audioContext.resume()
    }

    return audioContext
  }

  function tocarAlarmeTemporizador() {
    if (!audioTemporizadorAtivado) {
      return
    }

    const context = obterAudioContext()
    if (!context) {
      return
    }

    const oscillator = context.createOscillator()
    const gainNode = context.createGain()
    const inicio = context.currentTime
    const duracaoCiclo = 4

    oscillator.type = "sawtooth"
    gainNode.gain.setValueAtTime(0.0001, inicio)
    gainNode.gain.linearRampToValueAtTime(0.12, inicio + 0.08)

    for (let ciclo = 0; ciclo < 2; ciclo += 1) {
      const inicioCiclo = inicio + ciclo * duracaoCiclo

      oscillator.frequency.setValueAtTime(650, inicioCiclo)
      oscillator.frequency.linearRampToValueAtTime(1200, inicioCiclo + 1)
      oscillator.frequency.linearRampToValueAtTime(650, inicioCiclo + 2)
      oscillator.frequency.linearRampToValueAtTime(1200, inicioCiclo + 3)
      oscillator.frequency.linearRampToValueAtTime(650, inicioCiclo + 4)

      gainNode.gain.setValueAtTime(0.12, inicioCiclo)
      gainNode.gain.setValueAtTime(0.12, inicioCiclo + duracaoCiclo - 0.08)
      gainNode.gain.linearRampToValueAtTime(
        0.0001,
        inicioCiclo + duracaoCiclo,
      )
    }

    oscillator.connect(gainNode)
    gainNode.connect(context.destination)
    osciladoresAlarme.add(oscillator)
    oscillator.addEventListener("ended", () => {
      osciladoresAlarme.delete(oscillator)
    })
    oscillator.start(inicio)
    oscillator.stop(inicio + duracaoAlarmeSegundos)
  }

  function pararAlarmeTemporizador() {
    osciladoresAlarme.forEach((oscillator) => {
      try {
        oscillator.stop()
      } catch {
        // O oscilador pode ter terminado antes do clique de silenciar.
      }
    })
    osciladoresAlarme.clear()
  }

  function atualizarBotaoNotificacoes() {
    if (!("Notification" in window)) {
      btnNotificacoesTemporizador.textContent = "🔕"
      btnNotificacoesTemporizador.disabled = true
      btnNotificacoesTemporizador.title =
        "Notificacoes nao suportadas neste navegador"
      return
    }

    const ativadas = Notification.permission === "granted"
    btnNotificacoesTemporizador.textContent = ativadas ? "🔔" : "🔕"
    btnNotificacoesTemporizador.setAttribute(
      "aria-label",
      ativadas
        ? "Notificacoes do temporizador ativadas"
        : "Ativar notificacoes do temporizador",
    )
    btnNotificacoesTemporizador.title = ativadas
      ? "Notificacoes ativadas"
      : "Ativar notificacoes"
  }

  async function solicitarPermissaoNotificacoes() {
    if (!("Notification" in window)) {
      return
    }

    if (Notification.permission === "granted") {
      atualizarBotaoNotificacoes()
      return
    }

    if (Notification.permission === "denied") {
      atualizarBotaoNotificacoes()
      alert("As notificacoes foram bloqueadas. Ative-as nas configuracoes do navegador.")
      return
    }

    const permissao = await Notification.requestPermission()
    if (permissao === "granted") {
      new Notification("Notificacoes ativadas", {
        body: "Voce sera avisado quando o temporizador terminar.",
        icon: "icon.svg",
      })
    }
    atualizarBotaoNotificacoes()
  }

  function finalizarTemporizador() {
    clearInterval(intervaloTemporizador)
    intervaloTemporizador = null
    fimTemporizador = 0
    mostrarAvisoTemporizador()
    atualizarBotoesTemporizador()
    statusTemporizador.textContent = "Tempo esgotado"

    if (
      !notificacaoJaEnviada &&
      "Notification" in window &&
      Notification.permission === "granted"
    ) {
      notificacaoJaEnviada = true
      new Notification("Tempo esgotado!", {
        body: "Seu temporizador chegou ao fim.",
        icon: "icon.svg",
        tag: "temporizador-esgotado",
      })
    }

    salvarEstado()
  }

  function atualizarBotoesTemporizador() {
    const temporizadorAtivo = intervaloTemporizador !== null
    const tempoDefinido = obterTempoTemporizador()

    btnIniciarTemporizador.disabled = temporizadorAtivo || tempoDefinido === 0
    btnPausarTemporizador.disabled = !temporizadorAtivo
    btnReiniciarTemporizador.disabled =
      tempoTemporizador === 0 && tempoDefinido === 0
    horasTemporizador.disabled = temporizadorAtivo
    minutosTemporizador.disabled = temporizadorAtivo
    segundosTemporizador.disabled = temporizadorAtivo
    botoesPredefinicao.forEach((botao) => {
      botao.disabled = temporizadorAtivo
    })
    atualizarPredefinicaoAtiva()
  }

  function atualizarPredefinicaoAtiva() {
    const tempoAtual = obterTempoTemporizador()

    botoesPredefinicao.forEach((botao) => {
      const minutos = Number(botao.dataset.minutos)
      const ativa = tempoAtual === minutos * 60 * 1000
      botao.classList.toggle("ativa", ativa)
      botao.setAttribute("aria-pressed", String(ativa))
    })
  }

  botoesPredefinicao.forEach((botao) => {
    botao.addEventListener("click", () => {
      if (intervaloTemporizador !== null) {
        return
      }

      esconderAvisoTemporizador()
      horasTemporizador.value = "0"
      minutosTemporizador.value = String(botao.dataset.minutos)
      segundosTemporizador.value = "0"
      tempoTemporizador = obterTempoTemporizador()
      notificacaoJaEnviada = false
      atualizarTemporizador()
      salvarEstado()
    })
  })

  function atualizarTemporizador() {
    const horas = Math.floor(tempoTemporizador / 3600000)
    const minutos = Math.floor((tempoTemporizador % 3600000) / 60000)
    const segundos = Math.floor((tempoTemporizador % 60000) / 1000)

    temporizador.textContent = [horas, minutos, segundos]
      .map((valor) => String(valor).padStart(2, "0"))
      .join(":")

    atualizarBotoesTemporizador()
  }

  function obterTempoTemporizador() {
    const horas = Number(horasTemporizador.value) || 0
    const minutos = Number(minutosTemporizador.value) || 0
    const segundos = Number(segundosTemporizador.value) || 0
    return (horas * 3600 + minutos * 60 + segundos) * 1000
  }

  function normalizarCamposTemporizador() {
    const campos = [
      { input: horasTemporizador, max: 99 },
      { input: minutosTemporizador, max: 59 },
      { input: segundosTemporizador, max: 59 },
    ]

    campos.forEach(({ input, max }) => {
      let valor = Number(input.value) || 0
      if (valor < 0) valor = 0
      if (valor > max) valor = max
      input.value = valor
    })
  }

  function mostrarAvisoTemporizador() {
    avisoTemporizador.hidden = false
    avisoTemporizador.classList.remove("visible")
    void avisoTemporizador.offsetWidth
    avisoTemporizador.classList.add("visible")

    clearTimeout(avisoTemporizadorTimer)
    avisoTemporizadorTimer = setTimeout(() => {
      avisoTemporizador.classList.remove("visible")
      avisoTemporizador.hidden = true
    }, duracaoAlarmeMs)

    tocarAlarmeTemporizador()
  }

  function esconderAvisoTemporizador() {
    clearTimeout(avisoTemporizadorTimer)
    avisoTemporizador.classList.remove("visible")
    avisoTemporizador.hidden = true
    pararAlarmeTemporizador()
  }

  function atualizarBotaoSilenciarTemporizador() {
    btnSilenciarTemporizador.textContent = audioTemporizadorAtivado ? "🔊" : "🔇"
    btnSilenciarTemporizador.setAttribute(
      "aria-label",
      audioTemporizadorAtivado
        ? "Silenciar alarme do temporizador"
        : "Ativar alarme do temporizador",
    )
  }

  btnIniciarTemporizador.addEventListener("click", () => {
    esconderAvisoTemporizador()
    normalizarCamposTemporizador()

    if (intervaloTemporizador !== null) {
      return
    }

    const tempoDefinido = obterTempoTemporizador()
    if (tempoDefinido === 0) {
      return
    }

    if (tempoTemporizador === 0) {
      tempoTemporizador = tempoDefinido
    }

    fimTemporizador = Date.now() + tempoTemporizador
    notificacaoJaEnviada = false
    statusTemporizador.textContent = "Temporizador iniciado"
    intervaloTemporizador = setInterval(() => {
      tempoTemporizador = Math.max(0, fimTemporizador - Date.now())
      atualizarTemporizador()
      salvarEstadoPeriodico()

      if (tempoTemporizador === 0) {
        finalizarTemporizador()
      }
    }, 100)

    atualizarBotoesTemporizador()
    salvarEstado()
  })

  btnPausarTemporizador.addEventListener("click", () => {
    if (intervaloTemporizador === null) {
      return
    }

    clearInterval(intervaloTemporizador)
    intervaloTemporizador = null
    fimTemporizador = 0
    atualizarBotoesTemporizador()
    statusTemporizador.textContent = "Temporizador pausado"
    salvarEstado()
  })

  btnReiniciarTemporizador.addEventListener("click", () => {
    clearInterval(intervaloTemporizador)
    intervaloTemporizador = null
    tempoTemporizador = obterTempoTemporizador()
    fimTemporizador = 0
    notificacaoJaEnviada = false
    esconderAvisoTemporizador()
    atualizarTemporizador()
    statusTemporizador.textContent = "Temporizador reiniciado"
    salvarEstado()
  })

  btnSilenciarTemporizador.addEventListener("click", () => {
    audioTemporizadorAtivado = !audioTemporizadorAtivado
    if (!audioTemporizadorAtivado) {
      esconderAvisoTemporizador()
    }
    atualizarBotaoSilenciarTemporizador()
    salvarEstado()
  })

  btnNotificacoesTemporizador.addEventListener("click", () => {
    solicitarPermissaoNotificacoes()
  })

  ;[horasTemporizador, minutosTemporizador, segundosTemporizador].forEach(
    (input) => {
      input.addEventListener("input", () => {
        normalizarCamposTemporizador()
        tempoTemporizador = obterTempoTemporizador()
        atualizarTemporizador()
        salvarEstado()
      })
    },
  )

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

    if (event.key === "Escape") {
      event.preventDefault()
      esconderAvisoTemporizador()
      statusTemporizador.textContent = "Alarme silenciado"
      return
    }

    if (event.code === "Space") {
      event.preventDefault()
      if (!btnPausarTemporizador.disabled) {
        btnPausarTemporizador.click()
      } else if (!btnIniciarTemporizador.disabled) {
        btnIniciarTemporizador.click()
      }
      return
    }

    if (
      event.key.toLowerCase() === "r" &&
      !btnReiniciarTemporizador.disabled
    ) {
      event.preventDefault()
      btnReiniciarTemporizador.click()
    }
  })

  function carregarEstado() {
    const estadoTemporizador = lerEstadoArmazenado().temporizador
    if (!estadoTemporizador) {
      return
    }

    horasTemporizador.value = estadoTemporizador.horas ?? "0"
    minutosTemporizador.value = estadoTemporizador.minutos ?? "0"
    segundosTemporizador.value = estadoTemporizador.segundos ?? "0"
    normalizarCamposTemporizador()
    audioTemporizadorAtivado = estadoTemporizador.somAtivado !== false

    tempoTemporizador = Number.isFinite(estadoTemporizador.tempo)
      ? estadoTemporizador.tempo
      : obterTempoTemporizador()
    notificacaoJaEnviada = estadoTemporizador.notificacaoEnviada === true

    if (estadoTemporizador.ativo) {
      const fimSalvo =
        Number(estadoTemporizador.fim) ||
        (Number(estadoTemporizador.inicio) || Date.now()) + tempoTemporizador
      fimTemporizador = fimSalvo
      tempoTemporizador = Math.max(0, fimSalvo - Date.now())

      if (tempoTemporizador > 0) {
        intervaloTemporizador = setInterval(() => {
          tempoTemporizador = Math.max(0, fimTemporizador - Date.now())
          atualizarTemporizador()
          salvarEstadoPeriodico()

          if (tempoTemporizador === 0) {
            finalizarTemporizador()
          }
        }, 100)
      } else {
        intervaloTemporizador = null
        finalizarTemporizador()
      }
    }
  }

  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible" && fimTemporizador > 0) {
      tempoTemporizador = Math.max(0, fimTemporizador - Date.now())
      atualizarTemporizador()
      if (tempoTemporizador === 0) {
        finalizarTemporizador()
      }
    }
  })

  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape" || event.repeat) {
      return
    }

    if (
      event.target instanceof HTMLInputElement ||
      event.target instanceof HTMLTextAreaElement ||
      event.target instanceof HTMLSelectElement ||
      event.target.isContentEditable
    ) {
      return
    }

    if (!avisoTemporizador.hidden) {
      esconderAvisoTemporizador()
      statusTemporizador.textContent = "Alarme silenciado"
    }
  })

  window.addEventListener("pagehide", salvarEstado)
  carregarEstado()
  atualizarTemporizador()
  atualizarBotaoSilenciarTemporizador()
  atualizarBotaoNotificacoes()
  salvarEstado()
}
