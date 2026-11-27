/*
 * FLORESTA DAS COBRAS — Jogo Educacional de Ciências
 * Estilo Snake.io com missões sobre animais invertebrados e cadeia alimentar.
 */
(function () {
  "use strict";

  // 1. Configurações gerais da arena e dos controles
  var CONFIG = {
    slug: "floresta-das-cobras",
    title: "Floresta das Cobras",
    larguraArena: 800,
    alturaArena: 460,
    velocidadeNormal: 135,
    velocidadeCorrendo: 225,
    velocidadeGiro: 3.6,
    raioCabeca: 12,
    espacoSegmentos: 8,
    maxScore: 600
  };

  // Tipos de bichinhos invertebrados que aparecem na floresta
  var TIPOS_BICHINHOS = {
    inseto: {
      id: "inseto",
      nome: "Inseto",
      exemplos: ["Formiga", "Besouro", "Grilo"],
      cor: "#f59e0b",
      explicacaoAcerto: "Isso! Insetos têm 3 pares de patas (6 no total) e antenas.",
      explicacaoErro: "Ops! Esse era um inseto (6 patas), não o bichinho pedido na missão."
    },
    aranha: {
      id: "aranha",
      nome: "Aranha",
      exemplos: ["Aranha"],
      cor: "#a855f7",
      explicacaoAcerto: "Muito bem! Aranhas são aracnídeos e têm 4 pares de patas (8 no total).",
      explicacaoErro: "Cuidado! A aranha é um aracnídeo (8 patas), diferente do alvo da missão."
    },
    minhoca: {
      id: "minhoca",
      nome: "Minhoca",
      exemplos: ["Minhoca"],
      cor: "#f43f5e",
      explicacaoAcerto: "Boa! Minhocas são anelídeos: não têm patas e possuem o corpo em anéis.",
      explicacaoErro: "Atenção! A minhoca é um anelídeo sem patas, não fazia parte desta missão."
    }
  };

  // 2 conjuntos de 3 missões (total de 6 missões, aumentando a dificuldade)
  var NIVEIS = [
    {
      numero: 1,
      qtdCobrasRivais: 3,
      velocidadeRivais: 105,
      missoes: [
        { texto: "Coma 3 insetos (6 patas)", alvo: "inseto", meta: 3 },
        { texto: "Coma 2 aranhas (8 patas)", alvo: "aranha", meta: 2 },
        { texto: "Coma 3 minhocas (corpo em anéis)", alvo: "minhoca", meta: 3 }
      ]
    },
    {
      numero: 2,
      qtdCobrasRivais: 5,
      velocidadeRivais: 128,
      missoes: [
        { texto: "Coma 4 insetos rápidos", alvo: "inseto", meta: 4 },
        { texto: "Coma 3 aranhas na floresta", alvo: "aranha", meta: 3 },
        { texto: "Coma 4 minhocas para fechar", alvo: "minhoca", meta: 4 }
      ]
    }
  ];

  // Estado atual da partida
  var estado = {
    rodando: false,
    finalizado: false,
    pontos: 0,
    nivelAtual: 0,
    missaoAtual: 0,
    progressoMissoes: [0, 0, 0],
    tempoInicio: null,
    ultimoFrame: 0,
    virandoDireita: false,
    virandoEsquerda: false,
    correndo: false,
    jogador: null,
    rivais: [],
    bichinhos: []
  };

  // Elementos da tela
  var els = {
    canvas: document.getElementById("game-canvas"),
    ctx: document.getElementById("game-canvas").getContext("2d"),
    score: document.getElementById("score"),
    timer: document.getElementById("timer"),
    restart: document.getElementById("restart"),
    levelLabel: document.getElementById("level-label"),
    missionList: document.getElementById("mission-list"),
    feedback: document.getElementById("feedback"),
    startOverlay: document.getElementById("start-overlay"),
    startBtn: document.getElementById("start-btn"),
    btnTurn: document.getElementById("btn-turn"),
    btnBoost: document.getElementById("btn-boost"),
    result: document.getElementById("result"),
    resultIcon: document.getElementById("result-icon"),
    resultTitle: document.getElementById("result-title"),
    resultText: document.getElementById("result-text"),
    resultLesson: document.getElementById("result-lesson"),
    playAgain: document.getElementById("play-again")
  };

  // Contrato com o portal: avisa que o jogo carregou
  window.parent.postMessage({ type: "vrgame:ready" }, "*");

  function formatarTempo(ms) {
    return (ms / 1000).toFixed(1).replace(".", ",") + "s";
  }

  function mostrarFeedback(texto, tipo) {
    els.feedback.textContent = texto;
    els.feedback.className = "feedback";
    if (tipo === "bom") els.feedback.classList.add("is-good");
    if (tipo === "ruim") els.feedback.classList.add("is-bad");
  }

  // Cria uma cobra (jogador ou rival) com rastro suave estilo Snake.io
  function criarCobra(x, y, angulo, tamanhoInicial, corPrincipal, corSecundaria, ehJogador) {
    var trilha = [];
    var totalPontosTrilha = tamanhoInicial * CONFIG.espacoSegmentos;
    for (var i = 0; i <= totalPontosTrilha; i++) {
      trilha.push({
        x: x - Math.cos(angulo) * i * 1.5,
        y: y - Math.sin(angulo) * i * 1.5
      });
    }
    return {
      x: x,
      y: y,
      angulo: angulo,
      comprimento: tamanhoInicial,
      corPrincipal: corPrincipal,
      corSecundaria: corSecundaria,
      ehJogador: ehJogador,
      trilha: trilha,
      tempoDecisao: 0
    };
  }

  // Gera as cobras rivais de acordo com a dificuldade do nível
  function criarRivaisDoNivel(nivelObj) {
    var coresRivais = [
      ["#ef4444", "#fca5a5"],
      ["#3b82f6", "#93c5fd"],
      ["#eab308", "#fef08a"],
      ["#ec4899", "#f9a8d4"],
      ["#06b6d4", "#a5f3fc"]
    ];
    var lista = [];
    for (var i = 0; i < nivelObj.qtdCobrasRivais; i++) {
      var margem = 70;
      var rx = margem + Math.random() * (CONFIG.larguraArena - margem * 2);
      var ry = margem + Math.random() * (CONFIG.alturaArena - margem * 2);
      // Evita nascer colada no jogador
      if (Math.hypot(rx - estado.jogador.x, ry - estado.jogador.y) < 150) {
        rx = CONFIG.larguraArena - margem;
        ry = margem + i * 65;
      }
      var parCores = coresRivais[i % coresRivais.length];
      lista.push(
        criarCobra(
          rx,
          ry,
          Math.random() * Math.PI * 2,
          7 + nivelObj.numero * 2,
          parCores[0],
          parCores[1],
          false
        )
      );
    }
    return lista;
  }

  // Cria um bichinho invertebrado em posição livre da floresta
  function criarBichinho(tipoForcado, xFixo, yFixo) {
    var chaves = ["inseto", "aranha", "minhoca"];
    var tipoId = tipoForcado || chaves[Math.floor(Math.random() * chaves.length)];
    var info = TIPOS_BICHINHOS[tipoId];
    var exemplo = info.exemplos[Math.floor(Math.random() * info.exemplos.length)];
    var margem = 34;

    return {
      tipo: tipoId,
      rotulo: exemplo,
      cor: info.cor,
      x: typeof xFixo === "number" ? xFixo : margem + Math.random() * (CONFIG.larguraArena - margem * 2),
      y: typeof yFixo === "number" ? yFixo : margem + Math.random() * (CONFIG.alturaArena - margem * 2),
      raio: 11,
      pulso: Math.random() * Math.PI * 2
    };
  }

  // Garante que sempre haja bichinhos suficientes, incluindo o da missão ativa
  function reporBichinhos() {
    var nivelObj = NIVEIS[estado.nivelAtual];
    var missao = nivelObj.missoes[estado.missaoAtual];
    var alvoAtual = missao ? missao.alvo : "inseto";

    while (estado.bichinhos.length < 14) {
      estado.bichinhos.push(criarBichinho());
    }

    var qtdAlvo = 0;
    for (var i = 0; i < estado.bichinhos.length; i++) {
      if (estado.bichinhos[i].tipo === alvoAtual) qtdAlvo++;
    }
    while (qtdAlvo < 4) {
      estado.bichinhos.push(criarBichinho(alvoAtual));
      qtdAlvo++;
    }
  }

  // Atualiza o painel visual das 3 missões do nível
  function atualizarPainelMissoes() {
    var nivelObj = NIVEIS[estado.nivelAtual];
    els.levelLabel.textContent = "Nível " + nivelObj.numero + " de " + NIVEIS.length + " — Missões da Floresta";
    els.missionList.innerHTML = "";

    for (var i = 0; i < nivelObj.missoes.length; i++) {
      var m = nivelObj.missoes[i];
      var atual = estado.progressoMissoes[i];
      var li = document.createElement("li");
      li.className = "mission-item";

      if (i < estado.missaoAtual) {
        li.classList.add("is-done");
      } else if (i === estado.missaoAtual) {
        li.classList.add("is-active");
      }

      var textoSpan = document.createElement("span");
      textoSpan.textContent = (i + 1) + ". " + m.texto;

      var badgeSpan = document.createElement("span");
      badgeSpan.className = "mission-badge";
      badgeSpan.textContent = i < estado.missaoAtual ? "OK" : atual + "/" + m.meta;

      li.appendChild(textoSpan);
      li.appendChild(badgeSpan);
      els.missionList.appendChild(li);
    }
  }

  // Prepara uma nova partida do zero
  function prepararPartida() {
    estado.rodando = false;
    estado.finalizado = false;
    estado.pontos = 0;
    estado.nivelAtual = 0;
    estado.missaoAtual = 0;
    estado.progressoMissoes = [0, 0, 0];
    estado.tempoInicio = null;
    estado.virandoDireita = false;
    estado.virandoEsquerda = false;
    estado.correndo = false;

    els.score.textContent = "0";
    els.timer.textContent = "0,0s";
    els.result.hidden = true;

    estado.jogador = criarCobra(150, CONFIG.alturaArena / 2, 0, 8, "#22c55e", "#bbf7d0", true);
    estado.rivais = criarRivaisDoNivel(NIVEIS[0]);
    estado.bichinhos = [];
    reporBichinhos();
    atualizarPainelMissoes();
    mostrarFeedback("Missão 1: " + NIVEIS[0].missoes[0].texto + ". Use Virar e Correr!", "neutro");
    desenharCena();
  }

  function iniciarJogo() {
    if (estado.finalizado) prepararPartida();
    els.startOverlay.hidden = true;
    estado.rodando = true;
    if (!estado.tempoInicio) {
      estado.tempoInicio = Date.now();
    }
    estado.ultimoFrame = performance.now();
    window.requestAnimationFrame(loopPrincipal);
  }

  // Atualiza a posição e os segmentos do corpo de uma cobra
  function moverCobra(cobra, velocidade, dt) {
    cobra.x += Math.cos(cobra.angulo) * velocidade * dt;
    cobra.y += Math.sin(cobra.angulo) * velocidade * dt;

    cobra.trilha.unshift({ x: cobra.x, y: cobra.y });
    var limiteTrilha = Math.ceil((cobra.comprimento * CONFIG.espacoSegmentos) / 1.5) + 10;
    if (cobra.trilha.length > limiteTrilha) {
      cobra.trilha.length = limiteTrilha;
    }
  }

  // Retorna os pontos do corpo da cobra para desenho e colisão
  function obterSegmentos(cobra) {
    var segmentos = [];
    var distanciaAcumulada = 0;
    var proximoAlvo = CONFIG.espacoSegmentos;

    for (var i = 1; i < cobra.trilha.length && segmentos.length < cobra.comprimento; i++) {
      var p1 = cobra.trilha[i - 1];
      var p2 = cobra.trilha[i];
      var d = Math.hypot(p2.x - p1.x, p2.y - p1.y);
      distanciaAcumulada += d;
      if (distanciaAcumulada >= proximoAlvo) {
        segmentos.push(p2);
        proximoAlvo += CONFIG.espacoSegmentos;
      }
    }
    return segmentos;
  }

  // Movimento inteligente simples das cobras rivais
  function atualizarRival(rival, velocidade, dt) {
    rival.tempoDecisao -= dt;
    if (rival.tempoDecisao <= 0) {
      rival.tempoDecisao = 0.5 + Math.random() * 1.1;
      rival.giroAtual = (Math.random() - 0.5) * 3.0;
    }

    // Desvia antes de bater nas paredes da floresta
    var margem = 55;
    if (
      rival.x < margem ||
      rival.x > CONFIG.larguraArena - margem ||
      rival.y < margem ||
      rival.y > CONFIG.alturaArena - margem
    ) {
      var anguloCentro = Math.atan2(CONFIG.alturaArena / 2 - rival.y, CONFIG.larguraArena / 2 - rival.x);
      var diff = Math.atan2(Math.sin(anguloCentro - rival.angulo), Math.cos(anguloCentro - rival.angulo));
      rival.angulo += Math.sign(diff) * 3.2 * dt;
    } else {
      rival.angulo += (rival.giroAtual || 0) * dt;
    }

    moverCobra(rival, velocidade, dt);
  }

  // Quando uma cobra rival bate no corpo do jogador, ela vira bichinhos bônus!
  function transformarRivalEmBichinhos(rival) {
    var segs = obterSegmentos(rival);
    for (var i = 0; i < segs.length; i += 2) {
      estado.bichinhos.push(criarBichinho(null, segs[i].x, segs[i].y));
    }
  }

  // Verifica se o jogador comeu algum bichinho e valida com a missão de Ciências
  function verificarComidaJogador() {
    var nivelObj = NIVEIS[estado.nivelAtual];
    var missao = nivelObj.missoes[estado.missaoAtual];
    var infoAlvo = TIPOS_BICHINHOS[missao.alvo];

    for (var i = estado.bichinhos.length - 1; i >= 0; i--) {
      var b = estado.bichinhos[i];
      var dist = Math.hypot(estado.jogador.x - b.x, estado.jogador.y - b.y);

      if (dist <= CONFIG.raioCabeca + b.raio) {
        var infoComido = TIPOS_BICHINHOS[b.tipo];
        estado.bichinhos.splice(i, 1);

        if (b.tipo === missao.alvo) {
          // Acertou o invertebrado da missão!
          estado.pontos += 100;
          els.score.textContent = String(estado.pontos);
          estado.jogador.comprimento += 2;
          estado.progressoMissoes[estado.missaoAtual] += 1;

          mostrarFeedback(infoComido.explicacaoAcerto, "bom");
          avancarMissaoSeCompleta();
          reporBichinhos();
        } else {
          // Comeu o bichinho errado da missão
          finalizarPartida(
            false,
            "Você comeu um(a) " + infoComido.nome.toLowerCase() + ", mas a missão pedia " + infoAlvo.nome.toLowerCase() + "!",
            infoComido.explicacaoErro
          );
        }
        return;
      }
    }
  }

  // Avança para a próxima missão ou próximo conjunto de 3 missões
  function avancarMissaoSeCompleta() {
    var nivelObj = NIVEIS[estado.nivelAtual];
    var missao = nivelObj.missoes[estado.missaoAtual];

    if (estado.progressoMissoes[estado.missaoAtual] >= missao.meta) {
      estado.missaoAtual += 1;

      if (estado.missaoAtual >= nivelObj.missoes.length) {
        // Completou as 3 missões do nível atual!
        estado.nivelAtual += 1;

        if (estado.nivelAtual >= NIVEIS.length) {
          atualizarPainelMissoes();
          finalizarPartida(
            true,
            "Parabéns! Você completou todas as 6 missões da Floresta das Cobras!",
            "Você dominou a diferença entre insetos (6 patas), aracnídeos (8 patas) e anelídeos (corpo em anéis)."
          );
          return;
        }

        // Muda para o segundo conjunto de 3 missões com mais cobras rivais
        estado.missaoAtual = 0;
        estado.progressoMissoes = [0, 0, 0];
        estado.rivais = criarRivaisDoNivel(NIVEIS[estado.nivelAtual]);
        mostrarFeedback(
          "Nível 2 liberado! Novas missões e mais cobras na floresta: " + NIVEIS[1].missoes[0].texto,
          "bom"
        );
      } else {
        var proxima = nivelObj.missoes[estado.missaoAtual];
        mostrarFeedback("Missão concluída! Próxima: " + proxima.texto, "bom");
      }
    }

    atualizarPainelMissoes();
  }

  // Verifica colisões com paredes e entre cobras
  function verificarColisoes() {
    var j = estado.jogador;

    // 1. Parede da floresta
    if (
      j.x <= CONFIG.raioCabeca ||
      j.x >= CONFIG.larguraArena - CONFIG.raioCabeca ||
      j.y <= CONFIG.raioCabeca ||
      j.y >= CONFIG.alturaArena - CONFIG.raioCabeca
    ) {
      finalizarPartida(
        false,
        "Sua cobra bateu na cerca da floresta!",
        "Dica: use o botão Virar antes de chegar perto das bordas da arena."
      );
      return;
    }

    var segsJogador = obterSegmentos(j);

    // 2. Cobras rivais
    for (var r = estado.rivais.length - 1; r >= 0; r--) {
      var rival = estado.rivais[r];
      var segsRival = obterSegmentos(rival);

      // Cabeça do jogador bate na cabeça ou corpo da rival -> jogador perde
      if (Math.hypot(j.x - rival.x, j.y - rival.y) < CONFIG.raioCabeca * 1.7) {
        finalizarPartida(
          false,
          "Você bateu de frente com outra cobra da floresta!",
          "No estilo Snake.io, faça a rival bater no seu corpo para transformar ela em bichinhos."
        );
        return;
      }

      for (var s = 0; s < segsRival.length; s++) {
        if (Math.hypot(j.x - segsRival[s].x, j.y - segsRival[s].y) < CONFIG.raioCabeca + 7) {
          finalizarPartida(
            false,
            "Sua cobra encostou no corpo de uma cobra rival!",
            "Use o botão Correr para cortar a frente das outras cobras com segurança."
          );
          return;
        }
      }

      // Cabeça da rival bate no corpo do jogador -> rival vira comida!
      for (var sj = 0; sj < segsJogador.length; sj++) {
        if (Math.hypot(rival.x - segsJogador[sj].x, rival.y - segsJogador[sj].y) < CONFIG.raioCabeca + 7) {
          transformarRivalEmBichinhos(rival);
          estado.rivais.splice(r, 1);
          estado.pontos += 50;
          els.score.textContent = String(estado.pontos);
          mostrarFeedback("Boa jogada! Uma cobra rival bateu em você e virou bichinhos!", "bom");

          // Repõe uma nova cobra rival após um instante
          window.setTimeout(function () {
            if (estado.rodando) {
              var novas = criarRivaisDoNivel({ numero: estado.nivelAtual + 1, qtdCobrasRivais: 1 });
              estado.rivais.push(novas[0]);
            }
          }, 2200);
          break;
        }
      }
    }
  }

  // Encerra a partida e envia o resultado ao portal
  function finalizarPartida(venceu, mensagem, licao) {
    estado.rodando = false;
    estado.finalizado = true;

    var tempoMs = estado.tempoInicio ? Date.now() - estado.tempoInicio : 0;
    els.timer.textContent = formatarTempo(tempoMs);

    els.resultIcon.textContent = venceu ? "🏆" : "🐍";
    els.resultTitle.textContent = venceu ? "Vitória na Floresta!" : "Fim de Jogo!";
    els.resultText.textContent = mensagem + " Pontuação: " + estado.pontos + " em " + formatarTempo(tempoMs) + ".";
    els.resultLesson.textContent = licao;
    els.result.hidden = false;

    // Contrato obrigatório com o portal
    window.parent.postMessage(
      {
        type: "vrgame:finish",
        score: estado.pontos,
        maxScore: CONFIG.maxScore,
        timeMs: tempoMs,
        detail: { jogo: CONFIG.slug, venceu: venceu }
      },
      "*"
    );
  }

  // Desenha uma cobra na arena com olhinhos na cabeça
  function desenharCobra(ctx, cobra) {
    var segs = obterSegmentos(cobra);

    for (var i = segs.length - 1; i >= 0; i--) {
      ctx.beginPath();
      ctx.arc(segs[i].x, segs[i].y, CONFIG.raioCabeca - 2, 0, Math.PI * 2);
      ctx.fillStyle = i % 2 === 0 ? cobra.corPrincipal : cobra.corSecundaria;
      ctx.fill();
    }

    // Cabeça
    ctx.save();
    ctx.translate(cobra.x, cobra.y);
    ctx.rotate(cobra.angulo);

    ctx.beginPath();
    ctx.arc(0, 0, CONFIG.raioCabeca, 0, Math.PI * 2);
    ctx.fillStyle = cobra.corPrincipal;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = "#052e16";
    ctx.stroke();

    // Olhos
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(4, -5, 3.2, 0, Math.PI * 2);
    ctx.arc(4, 5, 3.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#0f172a";
    ctx.beginPath();
    ctx.arc(5, -5, 1.6, 0, Math.PI * 2);
    ctx.arc(5, 5, 1.6, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  // Desenha cada bichinho com forma própria (inseto, aranha ou minhoca) e legenda
  function desenharBichinho(ctx, b) {
    ctx.save();
    ctx.translate(b.x, b.y);

    if (b.tipo === "inseto") {
      // Corpo oval + 6 patinhas + antenas
      ctx.strokeStyle = "#fde68a";
      ctx.lineWidth = 1.6;
      for (var p = -1; p <= 1; p++) {
        ctx.beginPath();
        ctx.moveTo(p * 4, -9);
        ctx.lineTo(p * 4, 9);
        ctx.stroke();
      }
      ctx.fillStyle = b.cor;
      ctx.beginPath();
      ctx.ellipse(0, 0, 8, 5, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (b.tipo === "aranha") {
      // Corpo redondo + 8 patinhas
      ctx.strokeStyle = "#e9d5ff";
      ctx.lineWidth = 1.5;
      for (var a = 0; a < 4; a++) {
        var ang = -0.6 + a * 0.4;
        ctx.beginPath();
        ctx.moveTo(-10, Math.sin(ang) * 10);
        ctx.lineTo(10, -Math.sin(ang) * 10);
        ctx.stroke();
      }
      ctx.fillStyle = b.cor;
      ctx.beginPath();
      ctx.arc(0, 0, 6.5, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Minhoca: 3 anéis rosados
      ctx.fillStyle = b.cor;
      ctx.beginPath();
      ctx.arc(-5, 0, 4.2, 0, Math.PI * 2);
      ctx.arc(0, -1.5, 4.2, 0, Math.PI * 2);
      ctx.arc(5, 0, 4.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Nome pequeno abaixo do bichinho para ajudar na leitura
    ctx.font = "bold 10px sans-serif";
    ctx.textAlign = "center";
    ctx.fillStyle = "#ecfdf5";
    ctx.fillText(b.rotulo, 0, 19);

    ctx.restore();
  }

  // Renderiza o cenário completo da floresta
  function desenharCena() {
    var ctx = els.ctx;
    var w = CONFIG.larguraArena;
    var h = CONFIG.alturaArena;

    // Gramado da floresta
    ctx.fillStyle = "#14532d";
    ctx.fillRect(0, 0, w, h);

    // Grade sutil para dar noção de movimento estilo Snake.io
    ctx.strokeStyle = "rgba(187, 247, 208, 0.08)";
    ctx.lineWidth = 1;
    for (var x = 0; x <= w; x += 40) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    for (var y = 0; y <= h; y += 40) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }

    // Borda de perigo da floresta
    ctx.strokeStyle = "#f59e0b";
    ctx.lineWidth = 4;
    ctx.strokeRect(2, 2, w - 4, h - 4);

    // Bichinhos
    for (var i = 0; i < estado.bichinhos.length; i++) {
      desenharBichinho(ctx, estado.bichinhos[i]);
    }

    // Cobras rivais
    for (var r = 0; r < estado.rivais.length; r++) {
      desenharCobra(ctx, estado.rivais[r]);
    }

    // Cobra do jogador
    if (estado.jogador) {
      desenharCobra(ctx, estado.jogador);
    }
  }

  // Loop principal da animação
  function loopPrincipal(agora) {
    if (!estado.rodando) return;

    var dt = Math.min(0.05, (agora - estado.ultimoFrame) / 1000);
    estado.ultimoFrame = agora;

    if (estado.tempoInicio) {
      els.timer.textContent = formatarTempo(Date.now() - estado.tempoInicio);
    }

    // Controle de direção do jogador
    if (estado.virandoDireita) {
      estado.jogador.angulo += CONFIG.velocidadeGiro * dt;
    }
    if (estado.virandoEsquerda) {
      estado.jogador.angulo -= CONFIG.velocidadeGiro * dt;
    }

    var velJogador = estado.correndo ? CONFIG.velocidadeCorrendo : CONFIG.velocidadeNormal;
    moverCobra(estado.jogador, velJogador, dt);

    // Move cobras rivais
    var velRival = NIVEIS[estado.nivelAtual].velocidadeRivais;
    for (var i = 0; i < estado.rivais.length; i++) {
      atualizarRival(estado.rivais[i], velRival, dt);
    }

    verificarComidaJogador();
    if (estado.rodando) {
      verificarColisoes();
    }

    desenharCena();

    if (estado.rodando) {
      window.requestAnimationFrame(loopPrincipal);
    }
  }

  // Eventos dos 2 botões principais (funcionam tanto com toque quanto com mouse)
  function configurarBotaoSegurar(botao, aoPressionar, aoSoltar) {
    botao.addEventListener("pointerdown", function (e) {
      e.preventDefault();
      botao.classList.add("is-pressed");
      aoPressionar();
    });
    var soltar = function () {
      botao.classList.remove("is-pressed");
      aoSoltar();
    };
    botao.addEventListener("pointerup", soltar);
    botao.addEventListener("pointerleave", soltar);
    botao.addEventListener("pointercancel", soltar);
  }

  configurarBotaoSegurar(
    els.btnTurn,
    function () {
      estado.virandoDireita = true;
    },
    function () {
      estado.virandoDireita = false;
    }
  );

  configurarBotaoSegurar(
    els.btnBoost,
    function () {
      estado.correndo = true;
    },
    function () {
      estado.correndo = false;
    }
  );

  // Atalhos de teclado opcionais no computador
  window.addEventListener("keydown", function (e) {
    if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") {
      estado.virandoDireita = true;
      els.btnTurn.classList.add("is-pressed");
    }
    if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") {
      estado.virandoEsquerda = true;
      els.btnTurn.classList.add("is-pressed");
    }
    if (e.key === " " || e.key === "ArrowUp" || e.key === "Shift") {
      estado.correndo = true;
      els.btnBoost.classList.add("is-pressed");
    }
  });

  window.addEventListener("keyup", function (e) {
    if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") {
      estado.virandoDireita = false;
      els.btnTurn.classList.remove("is-pressed");
    }
    if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") {
      estado.virandoEsquerda = false;
      els.btnTurn.classList.remove("is-pressed");
    }
    if (e.key === " " || e.key === "ArrowUp" || e.key === "Shift") {
      estado.correndo = false;
      els.btnBoost.classList.remove("is-pressed");
    }
  });

  els.startBtn.addEventListener("click", iniciarJogo);
  els.restart.addEventListener("click", function () {
    prepararPartida();
    iniciarJogo();
  });
  els.playAgain.addEventListener("click", function () {
    prepararPartida();
    iniciarJogo();
  });

  // Tema claro/escuro e redimensionamento para o portal
  function aplicarTema(theme) {
    if (theme === "dark" || theme === "light") {
      document.documentElement.dataset.theme = theme;
    }
  }

  function temaPreferido() {
    try {
      var query = new URLSearchParams(window.location.search).get("theme");
      if (query === "dark" || query === "light") return query;
    } catch (e) {}
    return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  }

  var ultimaAltura = 0;
  function avisarAltura() {
    var altura = Math.ceil(document.body.getBoundingClientRect().height);
    if (Math.abs(altura - ultimaAltura) < 4) return;
    ultimaAltura = altura;
    window.parent.postMessage({ type: "vrgame:resize", height: altura }, "*");
  }

  window.addEventListener("message", function (event) {
    if (!event.data) return;
    if (event.data.type === "vrgame:theme") {
      aplicarTema(event.data.theme);
    }
    if (event.data.type === "vrgame:fullscreen") {
      document.documentElement.classList.toggle("is-fullscreen", Boolean(event.data.fullscreen));
    }
  });

  window.addEventListener("resize", avisarAltura);
  if ("ResizeObserver" in window) {
    new ResizeObserver(avisarAltura).observe(document.body);
  }

  aplicarTema(temaPreferido());
  prepararPartida();
  window.requestAnimationFrame(avisarAltura);
})();