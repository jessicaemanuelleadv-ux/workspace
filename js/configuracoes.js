/* =========================================================
   configuracoes.js — tela "Configurações"
   Etapa 1: perfil, aparência, modo discreto, verificação do armazenamento
            e explicação sobre onde os dados ficam.
   Etapa 3: feriados, dias sem expediente e advogadas.
   Etapa 4: padrões da Amoratta.  Etapa 6: backup e dados de exemplo.
   ========================================================= */

const NOMES_DOS_TEMAS = { claro: 'Claro', escuro: 'Escuro', automatico: 'Automático' };

registrarTela('configuracoes', {
  titulo: 'Configurações',

  renderizar: function (container) {
    const config = dados.configuracoes;

    const botoesDeTema = Object.keys(NOMES_DOS_TEMAS).map(function (tema) {
      return '<button type="button" class="opcao' + (config.tema === tema ? ' ativa' : '') + '" data-tema="' + tema + '">' +
        NOMES_DOS_TEMAS[tema] + '</button>';
    }).join('');

    container.appendChild(criarElemento(
      '<div class="grade grade-2">' +

        // Perfil
        '<section class="cartao">' +
          '<h2 class="cartao-titulo">Seu perfil</h2>' +
          '<label class="campo">' +
            '<span class="campo-rotulo">Como você quer ser chamada?</span>' +
            '<input type="text" id="config-nome" maxlength="40" autocomplete="given-name" placeholder="Seu nome" value="' + escaparHtml(config.nome) + '">' +
          '</label>' +
          '<p class="texto-ajuda">Aparece na saudação da tela Hoje. É salvo assim que você sai do campo.</p>' +
        '</section>' +

        // Aparência
        '<section class="cartao">' +
          '<h2 class="cartao-titulo">Aparência</h2>' +
          '<div class="campo">' +
            '<span class="campo-rotulo">Tema</span>' +
            '<div class="grupo-opcoes" id="config-tema">' + botoesDeTema + '</div>' +
          '</div>' +
          '<p class="texto-ajuda">"Automático" segue o modo claro/escuro do seu computador ou celular.</p>' +
          '<label class="interruptor">' +
            '<input type="checkbox" id="config-discreto"' + (config.modoDiscreto ? ' checked' : '') + '>' +
            '<span class="interruptor-trilho"></span>' +
            '<span>Modo discreto</span>' +
          '</label>' +
          '<p class="texto-ajuda">Esconde nomes de clientes e valores para você compartilhar a tela. ' +
            'Prévia: <span class="sensivel">Maria Souza</span> · <span class="sensivel">' + formatarDinheiro(1250) + '</span></p>' +
        '</section>' +

        // Onde ficam os dados
        '<section class="cartao paragrafos">' +
          '<h2 class="cartao-titulo">Onde seus dados ficam</h2>' +
          '<p><strong>Só neste navegador, neste aparelho.</strong> Nada vai para a internet nem para nenhum servidor.</p>' +
          '<p><strong>Computador e celular têm dados separados.</strong> Para passar de um para o outro, use o backup e a restauração.</p>' +
          '<p><strong>Cuidado:</strong> limpar os dados do site, trocar de navegador ou mover a pasta do app pode fazer os dados "sumirem". Para recuperar, é só restaurar o último backup.</p>' +
          '<p><strong>O app não tem senha de acesso.</strong> Qualquer pessoa usando este computador consegue ver os dados.</p>' +
        '</section>' +

        // Verificação
        '<section class="cartao">' +
          '<h2 class="cartao-titulo">Verificação do armazenamento</h2>' +
          '<ul class="lista-status" id="status-armazenamento"><li><span>Verificando…</span></li></ul>' +
          '<div class="acoes"><button type="button" class="botao botao-secundario" id="botao-testar-anexos">' +
            icone('anexo') + 'Testar anexos</button></div>' +
        '</section>' +

      '</div>'
    ));

    container.appendChild(criarCartoesDeBackup());

    container.appendChild(criarConfiguracoesDoEscritorio());
    container.appendChild(criarConfiguracoesDaAmoratta());

    ligarEventosDasConfiguracoes(container);
    mostrarStatusDoArmazenamento();
  }
});

/* =========================================================
   BACKUP, RESTAURAÇÃO E DADOS DE EXEMPLO
   (as contas do backup e da senha ficam em dados.js)
   ========================================================= */
function criarCartoesDeBackup() {
  const ultimo = dados.configuracoes.ultimoBackup;
  const diasDesdeOUltimo = ultimo ? diferencaEmDias(ultimo.slice(0, 10), hojeTexto()) : null;
  const exemplos = contarItensDeExemplo();
  const semCriptografia = !criptografiaDisponivel();

  const bloco = criarElemento(
    '<div class="grade grade-2">' +
      '<section class="cartao cartao-backup">' +
        '<h2 class="cartao-titulo titulo-com-icone">' + icone('baixar') + 'Backup e restauração</h2>' +
        '<p class="' + (diasDesdeOUltimo === null || diasDesdeOUltimo > 7 ? 'texto-ambar' : 'texto-salvia') + '">' +
          (ultimo ? 'Último backup: ' + formatarData(ultimo.slice(0, 10)) + (diasDesdeOUltimo === 0 ? ' (hoje)' : ' (há ' + plural(diasDesdeOUltimo, 'dia', 'dias') + ')') : 'Você ainda não fez nenhum backup.') + '</p>' +
        '<p class="texto-suave texto-pequeno" data-tamanho-anexos>Calculando anexos…</p>' +
        '<label class="interruptor"><input type="checkbox" data-usar-senha' + (semCriptografia ? ' disabled' : '') + '>' +
          '<span class="interruptor-trilho"></span><span>Proteger o backup com senha</span></label>' +
        (semCriptografia ? '<p class="texto-ajuda">Este navegador não oferece criptografia aqui. Use o Chrome ou o Edge atualizados para proteger com senha.</p>' : '') +
        '<div class="formulario campos-senha" data-campos-senha hidden>' +
          '<label class="campo"><span class="campo-rotulo">Senha (mínimo 8 caracteres)</span><input type="password" data-senha autocomplete="new-password"></label>' +
          '<label class="campo"><span class="campo-rotulo">Repita a senha</span><input type="password" data-senha-repetida autocomplete="new-password"></label>' +
          '<p class="faixa-aviso faixa-ambar ocupa-tudo">' + icone('alerta') + '<span><strong>Se você esquecer a senha, o backup não poderá ser aberto.</strong> Não existe "esqueci minha senha": anote num lugar seguro.</span></p>' +
        '</div>' +
        '<div class="acoes acoes-backup">' +
          '<button type="button" class="botao botao-primario" data-baixar="completo">' + icone('baixar') + 'Backup completo</button>' +
          '<button type="button" class="botao botao-secundario" data-baixar="leve">' + icone('baixar') + 'Sem anexos (mais leve)</button>' +
        '</div>' +
        '<div class="restaurar">' +
          '<label class="botao botao-fantasma">' + icone('setaEsquerda') + 'Restaurar um backup…<input type="file" accept=".json,application/json" data-arquivo-backup hidden></label>' +
          '<p class="texto-ajuda texto-sem-margem">A restauração substitui todos os dados deste navegador. O app pergunta antes.</p>' +
        '</div>' +
        '<p class="texto-ajuda">Dica: faça um backup por semana e guarde o arquivo no Google Drive, no e-mail ou num pendrive. É também assim que você passa os dados do computador para o celular.</p>' +
      '</section>' +

      '<section class="cartao">' +
        '<h2 class="cartao-titulo titulo-com-icone">' + icone('estrela') + 'Dados de exemplo</h2>' +
        '<p class="texto-suave">Nomes e valores fictícios em todas as telas, para você explorar o app sem medo. Eles ficam marcados: dá para apagar só os exemplos depois, sem mexer no que você cadastrou.</p>' +
        '<div class="acoes">' +
          (exemplos > 0
            ? '<button type="button" class="botao botao-perigo" data-acao="apagar-exemplos">' + icone('lixeira') + 'Apagar os ' + exemplos + ' itens de exemplo</button>'
            : '<button type="button" class="botao botao-secundario" data-acao="carregar-exemplos">' + icone('estrela') + 'Carregar dados de exemplo</button>') +
        '</div>' +
      '</section>' +
    '</div>'
  );

  // Mostra quantos anexos (e quanto pesam) vão no backup completo
  listarAnexos().then(function (anexos) {
    const total = anexos.reduce(function (soma, a) { return soma + (a.tamanho || 0); }, 0);
    const texto = bloco.querySelector('[data-tamanho-anexos]');
    texto.textContent = anexos.length
      ? 'O backup completo leva ' + plural(anexos.length, 'anexo', 'anexos') + ' (' + formatarTamanho(total) + '). O backup sem anexos leva só os textos e números.'
      : 'Ainda não há anexos (prints, fotos, documentos): os dois backups ficam iguais.';
  }).catch(function () { bloco.querySelector('[data-tamanho-anexos]').textContent = ''; });

  const usarSenha = bloco.querySelector('[data-usar-senha]');
  usarSenha.addEventListener('change', function () {
    bloco.querySelector('[data-campos-senha]').hidden = !usarSenha.checked;
    if (usarSenha.checked) bloco.querySelector('[data-senha]').focus();
  });

  bloco.addEventListener('click', function (evento) {
    const baixar = evento.target.closest('[data-baixar]');
    if (baixar) baixarBackup(baixar, baixar.dataset.baixar === 'completo', bloco);
    if (evento.target.closest('[data-acao="carregar-exemplos"]')) carregarDadosDeExemplo();
    if (evento.target.closest('[data-acao="apagar-exemplos"]')) apagarDadosDeExemplo();
  });
  bloco.querySelector('[data-arquivo-backup]').addEventListener('change', function (evento) {
    const arquivo = evento.target.files[0];
    evento.target.value = ''; // permite escolher o mesmo arquivo de novo
    if (arquivo) lerArquivoDeBackup(arquivo);
  });
  return bloco;
}

async function baixarBackup(botao, comAnexos, bloco) {
  const protegido = bloco.querySelector('[data-usar-senha]').checked;
  const senha = bloco.querySelector('[data-senha]').value;
  if (protegido) {
    if (senha.length < 8) { mostrarAviso('A senha precisa ter pelo menos 8 caracteres.', 'erro'); return; }
    if (senha !== bloco.querySelector('[data-senha-repetida]').value) { mostrarAviso('As duas senhas não são iguais.', 'erro'); return; }
  }
  const textoOriginal = botao.innerHTML;
  botao.disabled = true;
  botao.textContent = 'Preparando…';
  try {
    let conteudo = await montarBackup(comAnexos);
    if (protegido) conteudo = await criptografarBackup(conteudo, senha);
    const nome = 'workgirl-backup-' + hojeTexto() + (comAnexos ? '' : '-sem-anexos') + (protegido ? '-protegido' : '') + '.json';
    baixarArquivo(nome, JSON.stringify(conteudo), 'application/json');
    alterarConfiguracao('ultimoBackup', agoraIso());
    mostrarAviso('Backup baixado: ' + nome + '. Guarde o arquivo num lugar seguro.', 'sucesso', 6000);
    atualizarTela();
  } catch (erro) {
    console.error(erro);
    mostrarAviso('Não consegui gerar o backup. Tente de novo; se continuar, use o backup sem anexos.', 'erro');
    botao.disabled = false;
    botao.innerHTML = textoOriginal;
  }
}

// Lê o arquivo escolhido; se for protegido, pede a senha
function lerArquivoDeBackup(arquivo) {
  arquivo.text().then(function (texto) {
    let conteudo;
    try { conteudo = JSON.parse(texto); } catch (erro) { mostrarAviso('Este arquivo não é um backup válido (não consegui ler).', 'erro'); return; }
    if (conteudo && conteudo.app === 'work-girl' && conteudo.tipo === 'backup-protegido') pedirSenhaDoBackup(conteudo, arquivo.name);
    else confirmarRestauracao(conteudo, arquivo.name);
  });
}

function pedirSenhaDoBackup(envelope, nomeDoArquivo) {
  if (!criptografiaDisponivel()) { mostrarAviso('Este navegador não consegue abrir backups com senha. Use o Chrome ou o Edge.', 'erro'); return; }
  const formulario = criarElemento('<form novalidate><p>O arquivo <strong>' + escaparHtml(nomeDoArquivo) + '</strong> está protegido. Digite a senha usada ao fazer o backup.</p>' +
    '<label class="campo"><span class="campo-rotulo">Senha</span><input type="password" name="senha" autocomplete="current-password"></label></form>');
  let abrindo = false;
  function tentarAbrir(janela) {
    if (abrindo) return false;
    const senha = formulario.elements.senha.value;
    if (!senha) { formulario.elements.senha.focus(); return false; }
    abrindo = true;
    descriptografarBackup(envelope, senha).then(function (backup) {
      janela.fechar();
      confirmarRestauracao(backup, nomeDoArquivo);
    }).catch(function (erro) {
      abrindo = false;
      mostrarAviso(erro.message === 'senha-incorreta' ? 'Senha incorreta (ou o arquivo foi alterado).' : 'Não consegui abrir o backup.', 'erro');
      formulario.elements.senha.select();
    });
    return false;
  }
  const janela = abrirJanela({
    titulo: 'Backup protegido',
    conteudo: formulario,
    botoes: [
      { rotulo: 'Cancelar', estilo: 'secundario' },
      { rotulo: 'Abrir', estilo: 'primario', aoClicar: tentarAbrir }
    ]
  });
  formulario.addEventListener('submit', function (evento) { evento.preventDefault(); tentarAbrir(janela); });
}

function confirmarRestauracao(backup, nomeDoArquivo) {
  const conferencia = conferirBackup(backup);
  if (!conferencia.ok) { mostrarAviso(conferencia.erro, 'erro', 7000); return; }
  const c = conferencia.contagens;
  const resumo = [
    plural(c.tarefas, 'tarefa', 'tarefas'), plural(c.diario, 'registro no diário', 'registros no diário'),
    plural(c.processos, 'processo', 'processos'), plural(c.prazos, 'prazo', 'prazos'),
    plural(c.encomendas, 'encomenda', 'encomendas'), plural(c.produtos, 'produto', 'produtos'), plural(c.metas, 'meta', 'metas')
  ].join(' · ');

  abrirJanela({
    titulo: 'Restaurar este backup?',
    largo: true,
    conteudo:
      '<div class="pilha">' +
        '<p><strong>' + escaparHtml(nomeDoArquivo) + '</strong>, feito em ' + formatarData(String(backup.criadoEm).slice(0, 10)) + '.</p>' +
        '<p class="texto-suave">' + resumo + '</p>' +
        '<p class="texto-suave">' + (backup.comAnexos ? plural(conferencia.anexos, 'anexo incluído', 'anexos incluídos') + '.' : 'Backup sem anexos: os anexos que já estão neste navegador continuam aqui.') + '</p>' +
        '<p class="faixa-aviso faixa-ambar">' + icone('alerta') + '<span><strong>Todos os dados atuais deste navegador serão substituídos</strong> pelos do backup. ' +
          'Se tiver algo novo aqui que não está no backup, faça um backup agora antes de continuar.</span></p>' +
      '</div>',
    botoes: [
      { rotulo: 'Cancelar', estilo: 'secundario' },
      {
        rotulo: 'Substituir e restaurar', estilo: 'perigo',
        aoClicar: function (janela) {
          restaurarBackup(backup).then(function () {
            janela.fechar();
            mostrarAviso('Backup restaurado! Recarregando…');
            setTimeout(function () { location.reload(); }, 900);
          }).catch(function (erro) {
            console.error(erro);
            mostrarAviso('Não consegui restaurar (talvez falte espaço no navegador). Seus dados atuais não foram alterados.', 'erro', 8000);
          });
          return false;
        }
      }
    ]
  });
}


/* ---------- Dados de exemplo ---------- */
// Todos os itens criados aqui ganham "exemplo: true", para poderem ser apagados depois.
function carregarDadosDeExemplo() {
  if (contarItensDeExemplo() > 0) { mostrarAviso('Os dados de exemplo já estão carregados.', 'info'); return; }
  const hoje = hojeTexto();
  function dia(n) { return somarDias(hoje, n); }
  // Dia "numero" do mês que fica "meses" para trás (ou para frente)
  function diaDoMes(meses, numero) { return somarMeses(hoje.slice(0, 8) + '01', meses).slice(0, 8) + doisDigitos(numero); }
  function diaMesDe(data) { return data.slice(5, 10); }
  function exemplo(lista, campos) {
    const item = Object.assign({ id: gerarId(PREFIXOS_DE_ID[lista]) }, campos, { exemplo: true, criadoEm: agoraIso(), alteradoEm: agoraIso() });
    dados[lista].push(item);
    return item;
  }
  // Número CNJ fictício com dígito verificador certo
  function numeroCnj(sequencial, ano, justica, tribunal, orgao) {
    const n = String(sequencial).padStart(7, '0');
    const resto = String(ano) + justica + doisDigitos(tribunal) + String(orgao).padStart(4, '0');
    let r = 0;
    (n + resto + '00').split('').forEach(function (d) { r = (r * 10 + Number(d)) % 97; });
    return formatarNumeroCnj(n + doisDigitos(98 - r) + resto);
  }
  const ano = Number(hoje.slice(0, 4));

  /* Escritório */
  const mariana = exemplo('clientesEscritorio', { espaco: 'escritorio', nome: 'Mariana Costa', iniciais: '', menorDeIdade: false, telefone: '(11) 98765-4321', email: 'mariana.costa@exemplo.com', origem: 'Indicação', statusAtendimento: 'fechado', indicadoPorMim: true,
    documentos: [{ nome: 'RG e CPF', recebido: true }, { nome: 'Comprovante de residência', recebido: true }, { nome: 'Procuração assinada', recebido: true }, { nome: 'Fotos dos defeitos do imóvel', recebido: false }],
    proximoPasso: 'Enviar atualização do processo', proximoPassoData: dia(3), notas: 'Prefere contato por WhatsApp.' });
  const paulo = exemplo('clientesEscritorio', { espaco: 'escritorio', nome: 'Paulo Henrique Lima', iniciais: '', menorDeIdade: false, telefone: '(11) 97654-1234', email: '', origem: 'WhatsApp', statusAtendimento: 'aguardando-documentos', indicadoPorMim: false,
    documentos: [{ nome: 'RG e CPF', recebido: true }, { nome: 'Contrato de locação', recebido: false }, { nome: 'Comprovantes de pagamento', recebido: false }], proximoPasso: 'Cobrar os documentos', proximoPassoData: dia(1), notas: '' });
  const menor = exemplo('clientesEscritorio', { espaco: 'escritorio', nome: '', iniciais: 'J.P.S.', menorDeIdade: true, telefone: '', email: '', origem: 'Escritório', statusAtendimento: 'fechado', indicadoPorMim: false, documentos: [{ nome: 'Certidão de nascimento', recebido: true }], proximoPasso: '', proximoPassoData: null, notas: 'Representado pela mãe.' });
  const fernanda = exemplo('clientesEscritorio', { espaco: 'escritorio', nome: 'Fernanda Alves', iniciais: '', menorDeIdade: false, telefone: '(11) 96543-2109', email: 'fernanda@exemplo.com', origem: 'Instagram', statusAtendimento: 'orcamento-enviado', indicadoPorMim: true, documentos: [], proximoPasso: 'Ligar para saber do orçamento', proximoPassoData: dia(-1), notas: '' });
  const ricardo = exemplo('clientesEscritorio', { espaco: 'escritorio', nome: 'Ricardo Nunes', iniciais: '', menorDeIdade: false, telefone: '(11) 95432-1098', email: '', origem: 'Site', statusAtendimento: 'triagem', indicadoPorMim: false, documentos: [], proximoPasso: 'Primeiro atendimento', proximoPassoData: dia(5), notas: '' });
  exemplo('clientesEscritorio', { espaco: 'escritorio', nome: 'Sônia Ribeiro', iniciais: '', menorDeIdade: false, telefone: '', email: '', origem: 'WhatsApp', statusAtendimento: 'nao-fechou', indicadoPorMim: false, documentos: [], proximoPasso: '', proximoPassoData: null, notas: 'Achou o valor alto.' });

  const processoMariana = exemplo('processos', { espaco: 'escritorio', numero: numeroCnj(1048217, ano, '8', 26, 100), clienteId: mariana.id, parteContraria: 'Construtora Horizonte Ltda.', comarca: 'São Paulo', vara: '3ª Vara Cível', tribunal: 'TJSP',
    tipoAcao: 'Indenização por vícios construtivos', polo: 'autor', fase: 'Réplica', advogada: 'Dra. Helena Prado', status: 'ativo', link: 'https://esaj.tjsp.jus.br', sigiloso: false,
    anotacoes: [{ data: dia(-40), texto: 'Ação distribuída.' }, { data: dia(-20), texto: 'Contestação juntada pela ré.' }, { data: dia(-10), texto: 'Intimação para réplica publicada no DJE.' }] });
  const processoMenor = exemplo('processos', { espaco: 'escritorio', numero: numeroCnj(1003562, ano, '8', 26, 2), clienteId: menor.id, parteContraria: 'R.S.', comarca: 'São Paulo', vara: '1ª Vara de Família e Sucessões', tribunal: 'TJSP',
    tipoAcao: 'Ação de alimentos', polo: 'autor', fase: 'Instrução', advogada: 'Dra. Helena Prado', status: 'ativo', link: '', sigiloso: true,
    anotacoes: [{ data: dia(-5), texto: 'Audiência de instrução designada.' }] });
  const processoPaulo = exemplo('processos', { espaco: 'escritorio', numero: numeroCnj(1012345, ano, '8', 26, 16), clienteId: paulo.id, parteContraria: 'Imobiliária Central', comarca: 'São Paulo', vara: 'Juizado Especial Cível', tribunal: 'TJSP',
    tipoAcao: 'Revisional de aluguel', polo: 'autor', fase: 'Aguardando sentença', advogada: 'Dra. Camila Torres', status: 'suspenso', link: '', sigiloso: false, anotacoes: [] });

  // Prazos calculados pelo próprio app
  function prazo(processo, campos) {
    const entrada = Object.assign({ contagem: 'uteis', emDobro: false, prazoInternoDias: dados.configuracoes.prazoInternoDiasUteis, tribunal: processo.tribunal }, campos);
    const resultado = calcularPrazo(entrada);
    delete entrada.tribunal;
    exemplo('prazos', Object.assign({ espaco: 'escritorio', processoId: processo.id, cumprido: false, cumpridoEm: null }, entrada, { dataFinal: resultado.dataFinal, dataInterna: resultado.dataInterna }, campos.cumprido ? { cumprido: true, cumpridoEm: campos.cumpridoEm } : {}));
  }
  prazo(processoMariana, { descricao: 'Réplica', dias: 15, tipoCiencia: 'dje', dataDisponibilizacao: dia(-10) });
  prazo(processoMenor, { descricao: 'Manifestação sobre o estudo social', dias: 5, tipoCiencia: 'portal', dataEnvioPortal: dia(-3) });
  prazo(processoPaulo, { descricao: 'Recurso inominado', dias: 10, tipoCiencia: 'dje', dataDisponibilizacao: dia(-30), cumprido: true, cumpridoEm: dia(-18) });

  exemplo('agenda', { espaco: 'escritorio', tipo: 'audiencia', titulo: 'Audiência de instrução', data: dia(2), hora: '14:00', modalidade: 'online', local: '', link: 'https://meet.exemplo.com/audiencia', processoId: processoMenor.id, clienteId: menor.id, notas: 'Testemunhas confirmadas.' });
  exemplo('agenda', { espaco: 'escritorio', tipo: 'reuniao', titulo: 'Reunião de equipe', data: hoje, hora: '16:30', modalidade: 'presencial', local: 'Escritório', link: '', processoId: null, clienteId: null, notas: '' });
  exemplo('agenda', { espaco: 'escritorio', tipo: 'atendimento', titulo: 'Primeiro atendimento', data: dia(5), hora: '10:00', modalidade: 'presencial', local: 'Escritório, sala 2', link: '', processoId: null, clienteId: ricardo.id, notas: 'Levar ficha de triagem.' });
  exemplo('agenda', { espaco: 'escritorio', tipo: 'audiencia', titulo: 'Audiência de conciliação', data: dia(-12), hora: '09:30', modalidade: 'presencial', local: 'Fórum Central', link: '', processoId: processoPaulo.id, clienteId: paulo.id, notas: '' });

  exemplo('honorarios', { espaco: 'escritorio', clienteId: mariana.id, processoId: processoMariana.id, situacao: 'contrato', tipo: 'parcelado', descricao: 'Honorários contratuais', valorTotal: 4500, indicacao: true, percentualMinhaParte: 50,
    parcelas: [
      { numero: 1, vencimento: dia(-50), valor: 1500, status: 'recebido', recebidoEm: dia(-50), repasseRecebido: true },
      { numero: 2, vencimento: dia(-20), valor: 1500, status: 'recebido', recebidoEm: dia(-19), repasseRecebido: false },
      { numero: 3, vencimento: dia(10), valor: 1500, status: 'a-receber', recebidoEm: null, repasseRecebido: false }] });
  exemplo('honorarios', { espaco: 'escritorio', clienteId: menor.id, processoId: processoMenor.id, situacao: 'contrato', tipo: 'fixo', descricao: 'Ação de alimentos', valorTotal: 3000, indicacao: false, percentualMinhaParte: 50,
    parcelas: [
      { numero: 1, vencimento: dia(-35), valor: 1500, status: 'recebido', recebidoEm: dia(-34), repasseRecebido: false },
      { numero: 2, vencimento: dia(-5), valor: 1500, status: 'a-receber', recebidoEm: null, repasseRecebido: false }] });
  exemplo('honorarios', { espaco: 'escritorio', clienteId: fernanda.id, processoId: null, situacao: 'orcamento', tipo: 'exito', descricao: '20% do proveito econômico', valorTotal: 8000, indicacao: true, percentualMinhaParte: 50,
    parcelas: [{ numero: 1, vencimento: '', valor: 8000, status: 'a-receber', recebidoEm: null, repasseRecebido: false }] });
  exemplo('honorarios', { espaco: 'escritorio', clienteId: paulo.id, processoId: processoPaulo.id, situacao: 'contrato', tipo: 'fixo', descricao: 'Revisional', valorTotal: 1800, indicacao: false, percentualMinhaParte: 50,
    parcelas: [{ numero: 1, vencimento: dia(-80), valor: 1800, status: 'recebido', recebidoEm: dia(-78), repasseRecebido: false }] });

  for (let m = 0; m < 4; m++) {
    const data = diaDoMes(-m, 5);
    if (data <= hoje) exemplo('despesas', { espaco: 'escritorio', data: data, categoria: 'Sistemas e assinaturas', descricao: 'Sistema de acompanhamento processual', valor: 89.9 });
  }
  exemplo('despesas', { espaco: 'escritorio', data: dia(-12), categoria: 'Deslocamento', descricao: 'Transporte até o fórum', valor: 38.5 });
  exemplo('despesas', { espaco: 'escritorio', data: dia(-25), categoria: 'Custas adiantadas', descricao: 'Custas iniciais (caso Horizonte)', valor: 184.3 });

  /* Amoratta */
  function insumo(nome, embalagemNome, quantidade, unidade, preco, estoque, minimo) {
    return exemplo('insumos', { espaco: 'amoratta', nome: nome, embalagemNome: embalagemNome, embalagemQuantidade: quantidade, embalagemUnidade: unidade, precoEmbalagem: preco, unidadeBase: unidadeBaseDe(unidade), estoqueAtual: estoque, estoqueMinimo: minimo });
  }
  const condensado = insumo('Leite condensado', 'lata', 395, 'g', 7.49, 1185, 790);
  const creme = insumo('Creme de leite', 'caixa', 200, 'g', 3.29, 600, 400);
  const chocolate = insumo('Chocolate em pó 50%', 'pacote', 200, 'g', 12.9, 150, 200);
  const manteiga = insumo('Manteiga', 'pote', 200, 'g', 11.5, 400, 200);
  const acucar = insumo('Açúcar', 'pacote', 1, 'kg', 4.99, 2000, 1000);
  const farinha = insumo('Farinha de trigo', 'pacote', 1, 'kg', 5.49, 3000, 1000);
  const ovos = insumo('Ovos', 'bandeja', 2.5, 'duzia', 24.9, 18, 12);
  const leite = insumo('Leite integral', 'caixa', 1, 'L', 5.19, 3000, 1000);
  const granulado = insumo('Granulado de chocolate', 'pacote', 500, 'g', 15.9, 300, 100);
  const forminhas = insumo('Forminhas nº 4', 'pacote', 100, 'un', 8.9, 250, 100);
  const leiteEmPo = insumo('Leite em pó', 'lata', 380, 'g', 18.9, 380, 380);

  function ingrediente(item, quantidade, unidade) { return { insumoId: item.id, quantidade: quantidade, unidade: unidade || item.unidadeBase }; }
  const tradicional = exemplo('produtos', { espaco: 'amoratta', nome: 'Brigadeiro tradicional', categoria: 'Brigadeiros', ativo: true,
    ingredientes: [ingrediente(condensado, 395), ingrediente(manteiga, 15), ingrediente(chocolate, 30), ingrediente(granulado, 60), ingrediente(forminhas, 30)],
    rendimentoQuantidade: 30, rendimentoUnidade: 'brigadeiros', custoEmbalagem: 0, custosIndiretosPercentual: null, taxaMaquininhaPercentual: null, margemPercentual: null, precoVenda: 2.5 });
  const ninho = exemplo('produtos', { espaco: 'amoratta', nome: 'Brigadeiro de ninho', categoria: 'Brigadeiros', ativo: true,
    ingredientes: [ingrediente(condensado, 395), ingrediente(manteiga, 15), ingrediente(leiteEmPo, 60), ingrediente(forminhas, 30)],
    rendimentoQuantidade: 30, rendimentoUnidade: 'brigadeiros', custoEmbalagem: 0, custosIndiretosPercentual: null, taxaMaquininhaPercentual: null, margemPercentual: null, precoVenda: 2.8 });
  const bolo = exemplo('produtos', { espaco: 'amoratta', nome: 'Bolo de chocolate (2 kg)', categoria: 'Bolos', ativo: true,
    ingredientes: [ingrediente(farinha, 300), ingrediente(acucar, 300), ingrediente(chocolate, 80), ingrediente(ovos, 4), ingrediente(leite, 240), ingrediente(manteiga, 100), ingrediente(condensado, 790), ingrediente(creme, 400)],
    rendimentoQuantidade: 1, rendimentoUnidade: 'bolo de 2 kg', custoEmbalagem: 8, custosIndiretosPercentual: 20, taxaMaquininhaPercentual: null, margemPercentual: null, precoVenda: 160 });
  const pote = exemplo('produtos', { espaco: 'amoratta', nome: 'Bolo de pote de ninho', categoria: 'Bolos de pote', ativo: true,
    ingredientes: [ingrediente(farinha, 150), ingrediente(acucar, 150), ingrediente(ovos, 2), ingrediente(leite, 120), ingrediente(condensado, 395), ingrediente(creme, 200), ingrediente(leiteEmPo, 40)],
    rendimentoQuantidade: 8, rendimentoUnidade: 'potes', custoEmbalagem: 1.8, custosIndiretosPercentual: null, taxaMaquininhaPercentual: null, margemPercentual: null, precoVenda: 0 });

  const ana = exemplo('clientesDoceria', { espaco: 'amoratta', nome: 'Ana Beatriz Souza', telefone: '(11) 91234-5678', datasEspeciais: [{ descricao: 'Aniversário', diaMes: diaMesDe(dia(4)) }], notas: 'Ama brigadeiro de ninho.' });
  const carla = exemplo('clientesDoceria', { espaco: 'amoratta', nome: 'Carla Menezes', telefone: '(11) 99876-5432', datasEspeciais: [{ descricao: 'Aniversário do filho Theo', diaMes: diaMesDe(dia(40)) }], notas: '' });
  const juliana = exemplo('clientesDoceria', { espaco: 'amoratta', nome: 'Juliana Rocha', telefone: '(11) 97654-3210', datasEspeciais: [], notas: 'Sem lactose no recheio quando possível.' });
  const patricia = exemplo('clientesDoceria', { espaco: 'amoratta', nome: 'Patrícia Gomes', telefone: '', datasEspeciais: [], notas: '' });

  function item(produto, quantidade, sabor, observacoes) {
    return { produtoId: produto.id, descricao: produto.nome, quantidade: quantidade, sabor: sabor || '', observacoes: observacoes || '', precoUnitario: precoDoProduto(produto) };
  }
  function encomenda(cliente, campos) {
    const nova = Object.assign({ espaco: 'amoratta', clienteId: cliente ? cliente.id : null, clienteNome: cliente ? cliente.nome : campos.clienteNome, telefone: cliente ? cliente.telefone : '',
      horaEntrega: '', formaEntrega: 'retirada', endereco: '', taxaEntrega: 0, fotoAnexoId: null, valorTotalManual: false, sinalPago: 0, baixaEstoqueFeita: false, notas: '' }, campos);
    nova.valorTotal = totalCalculadoDaEncomenda(nova);
    if (campos.sinalPago === 'tudo') nova.sinalPago = nova.valorTotal;
    return exemplo('encomendas', nova);
  }
  encomenda(ana, { dataEntrega: diaDoMes(-3, 12), status: 'entregue', itens: [item(tradicional, 50), item(bolo, 1, 'chocolate com brigadeiro')], sinalPago: 'tudo' });
  encomenda(carla, { dataEntrega: diaDoMes(-2, 20), status: 'entregue', itens: [item(ninho, 100)], sinalPago: 'tudo' });
  encomenda(juliana, { dataEntrega: diaDoMes(-1, 8), status: 'entregue', itens: [item(pote, 12)], sinalPago: 'tudo' });
  encomenda(ana, { dataEntrega: dia(-6), status: 'entregue', itens: [item(tradicional, 30), item(ninho, 30)], sinalPago: 'tudo' });
  encomenda(patricia, { dataEntrega: hoje, horaEntrega: '16:00', status: 'pronta', itens: [item(bolo, 1, 'chocolate', 'Escrever "Parabéns, Lu!"')], sinalPago: 80 });
  const encomendaCarla = encomenda(carla, { dataEntrega: dia(1), horaEntrega: '15:00', formaEntrega: 'entrega', endereco: 'Rua das Acácias, 120 – Jardim Primavera', taxaEntrega: 12, status: 'confirmada', itens: [item(ninho, 60, '', 'forminhas douradas')], sinalPago: 0, notas: 'Aniversário de 7 anos do Theo.' });
  encomenda(juliana, { dataEntrega: dia(2), horaEntrega: '10:00', status: 'producao', itens: [item(pote, 24)], sinalPago: 100 });
  encomenda(null, { clienteNome: 'Luana Martins', dataEntrega: dia(12), status: 'orcamento', itens: [item(tradicional, 100), item(bolo, 1)], notas: 'Kit festa — aguardando resposta.' });
  encomenda(patricia, { dataEntrega: dia(-15), status: 'cancelada', itens: [item(tradicional, 40)] });

  exemplo('vendasAvulsas', { espaco: 'amoratta', data: dia(-9), descricao: 'Feira do bairro', valor: 280 });
  exemplo('vendasAvulsas', { espaco: 'amoratta', data: diaDoMes(-1, 25), descricao: 'Pronta-entrega de brigadeiros', valor: 120 });
  [210, 340, 280, 390].forEach(function (valor, m) {
    const data = diaDoMes(-m, 3);
    if (data <= hoje) exemplo('despesas', { espaco: 'amoratta', data: data, categoria: 'Insumos', descricao: 'Compras do mês', valor: valor });
  });
  exemplo('despesas', { espaco: 'amoratta', data: dia(-7), categoria: 'Embalagens', descricao: 'Caixas para bolo', valor: 96 });
  exemplo('despesas', { espaco: 'amoratta', data: dia(-14), categoria: 'Gás e energia', descricao: 'Botijão de gás', valor: 125 });

  /* Comum: tarefas, diário, metas e revisão */
  exemplo('tarefas', { titulo: 'Redigir a réplica', espaco: 'escritorio', status: 'a-fazer', prazo: dia(2), prioridade: 'alta', notas: 'Rebater a tese de decadência.', processoId: processoMariana.id, clienteId: null, encomendaId: null, concluidaEm: null });
  exemplo('tarefas', { titulo: 'Separar documentos para a audiência', espaco: 'escritorio', status: 'andamento', prazo: dia(1), prioridade: 'media', notas: '', processoId: processoMenor.id, clienteId: null, encomendaId: null, concluidaEm: null });
  exemplo('tarefas', { titulo: 'Atualizar a planilha de honorários', espaco: 'escritorio', status: 'a-fazer', prazo: dia(-2), prioridade: 'baixa', notas: '', processoId: null, clienteId: null, encomendaId: null, concluidaEm: null });
  exemplo('tarefas', { titulo: 'Enviar contrato para a Mariana', espaco: 'escritorio', status: 'concluida', prazo: dia(-3), prioridade: 'media', notas: '', processoId: null, clienteId: mariana.id, encomendaId: null, concluidaEm: dia(-3) });
  exemplo('tarefas', { titulo: 'Comprar forminhas douradas', espaco: 'amoratta', status: 'a-fazer', prazo: dia(1), prioridade: 'alta', notas: '', processoId: null, clienteId: null, encomendaId: encomendaCarla.id, concluidaEm: null });
  exemplo('tarefas', { titulo: 'Testar bolo de pote de maracujá', espaco: 'amoratta', status: 'andamento', prazo: dia(4), prioridade: 'media', notas: '', processoId: null, clienteId: null, encomendaId: null, concluidaEm: null });
  exemplo('tarefas', { titulo: 'Postar o cardápio da semana', espaco: 'amoratta', status: 'concluida', prazo: dia(-1), prioridade: 'baixa', notas: '', processoId: null, clienteId: null, encomendaId: null, concluidaEm: dia(-1) });

  exemplo('diario', { data: hoje, espaco: 'amoratta', texto: 'Testei a receita de brigadeiro de pistache. Ficou ótima!', conquista: false, ligadoA: null, provas: [] });
  exemplo('diario', { data: dia(-1), espaco: 'escritorio', texto: 'Organizei os argumentos da réplica do caso Horizonte.', conquista: false, ligadoA: { tipo: 'processo', id: processoMariana.id }, provas: [] });
  exemplo('diario', { data: dia(-2), espaco: 'amoratta', texto: 'Recorde: 3 encomendas de bolo no mesmo dia!', conquista: true, ligadoA: null,
    provas: [{ tipo: 'mensagem', texto: '"O bolo estava perfeito, todo mundo amou!" — Ana' }] });
  exemplo('diario', { data: dia(-3), espaco: 'escritorio', texto: 'Fechei contrato com uma cliente que eu indiquei ao escritório.', conquista: true, ligadoA: null, provas: [] });
  exemplo('diario', { data: dia(-4), espaco: 'escritorio', texto: 'Assisti a uma palestra sobre Direito de Família na OAB.', conquista: false, ligadoA: null,
    provas: [{ tipo: 'link', url: 'https://www.oab.org.br' }] });

  const anoDasMetas = estadoDasMetas.ano;
  function marcos(textos, feitos) { return textos.map(function (texto, i) { return { texto: texto, feito: i < feitos, feitoEm: i < feitos ? dia(-10 + i) : null }; }); }
  exemplo('metas', { ano: anoDasMetas, espaco: 'escritorio', categoria: 'carreira', titulo: 'Concluir a pós em Direito de Família', prazo: anoDasMetas + '-12-15', marcos: marcos(['Escolher a instituição', 'Fazer a matrícula', 'Concluir os módulos', 'Apresentar o TCC'], 1) });
  exemplo('metas', { ano: anoDasMetas, espaco: 'escritorio', categoria: 'escritorio', titulo: 'Fechar 20 contratos no ano', prazo: anoDasMetas + '-12-31', marcos: marcos(['5 contratos', '10 contratos', '15 contratos', '20 contratos'], 0) });
  exemplo('metas', { ano: anoDasMetas, espaco: 'escritorio', categoria: 'networking', titulo: 'Participar de 4 eventos da OAB', prazo: null, marcos: marcos(['1º evento', '2º evento', '3º evento', '4º evento'], 1) });
  exemplo('metas', { ano: anoDasMetas, espaco: 'amoratta', categoria: 'amoratta', titulo: 'Lançar o cardápio de Páscoa', prazo: anoDasMetas + '-03-01', marcos: marcos(['Testar receitas', 'Fotografar', 'Divulgar no Instagram'], 1) });
  exemplo('metas', { ano: anoDasMetas, espaco: 'amoratta', categoria: 'financeiro', titulo: 'Faturar R$ 30 mil com a Amoratta', prazo: null, marcos: marcos(['R$ 10 mil', 'R$ 20 mil', 'R$ 30 mil'], 0) });
  exemplo('metas', { ano: anoDasMetas, espaco: 'escritorio', categoria: 'bem-estar', titulo: 'Tirar duas semanas de férias', prazo: null, marcos: marcos(['Escolher as datas', 'Viajar'], 0) });
  if (anoDasMetas !== ano) {
    exemplo('metas', { ano: ano, espaco: 'amoratta', categoria: 'aprendizado', titulo: 'Fazer um curso de confeitaria', prazo: ano + '-11-30', marcos: marcos(['Escolher o curso', 'Concluir as aulas', 'Aplicar no cardápio'], 2) });
  }

  exemplo('revisoesSemanais', { semana: somarDias(inicioDaSemana(hoje), -7), deuCerto: 'Entreguei todas as encomendas no horário.', melhorar: 'Separar um horário fixo para estudar.', focoProximaSemana: 'Fechar o mês sem prazos atrasados.' });

  salvarDados();
  mostrarAviso('Dados de exemplo carregados. Explore à vontade!', 'sucesso', 5000);
  atualizarTela();
}

function apagarDadosDeExemplo() {
  const quantidade = contarItensDeExemplo();
  if (!quantidade) { mostrarAviso('Não há dados de exemplo.', 'info'); return; }
  confirmar('Os ' + quantidade + ' itens de exemplo serão apagados. O que você cadastrou continua.', {
    titulo: 'Apagar dados de exemplo?', rotuloConfirmar: 'Apagar exemplos', perigo: true
  }).then(function (sim) {
    if (!sim) return;
    // Arquivos anexados a itens de exemplo (provas do diário, fotos de encomendas) também saem
    const anexosDosExemplos = [];
    dados.diario.forEach(function (r) { if (r.exemplo) (r.provas || []).forEach(function (p) { if (p.anexoId) anexosDosExemplos.push(p.anexoId); }); });
    dados.encomendas.forEach(function (e) { if (e.exemplo && e.fotoAnexoId) anexosDosExemplos.push(e.fotoAnexoId); });
    anexosDosExemplos.forEach(function (id) { apagarAnexo(id).catch(function () { /* já não existia */ }); });
    COLECOES.forEach(function (nome) { dados[nome] = dados[nome].filter(function (item) { return !item.exemplo; }); });
    salvarDados();
    mostrarAviso('Dados de exemplo apagados');
    atualizarTela();
  });
}


/* =========================================================
   ESCRITÓRIO: advogadas, prazo interno, feriados e dias sem expediente
   ========================================================= */

// Ano mostrado na lista de feriados. Em novembro e dezembro, já começa pelo ano seguinte.
const estadoDasConfiguracoes = {
  anoDosFeriados: Number(hojeTexto().slice(0, 4)) + (Number(hojeTexto().slice(5, 7)) >= 11 ? 1 : 0)
};

function criarConfiguracoesDoEscritorio() {
  const config = dados.configuracoes;
  const ano = estadoDasConfiguracoes.anoDosFeriados;
  const anoAtual = Number(hojeTexto().slice(0, 4));
  const anos = [anoAtual - 1, anoAtual, anoAtual + 1, anoAtual + 2];

  const advogadas = (config.advogadas || []).map(function (nome, posicao) {
    return '<span class="chip">' + escaparHtml(nome) +
      '<button type="button" data-remover-advogada="' + posicao + '" aria-label="Remover ' + escaparHtml(nome) + '">' + icone('fechar') + '</button></span>';
  }).join('');

  const feriadosDoAno = dados.feriados.filter(function (f) { return f.data.slice(0, 4) === String(ano); })
    .sort(function (a, b) { return a.data.localeCompare(b.data); });
  const diasSemExpediente = dados.diasSemExpediente.slice().sort(function (a, b) { return b.data.localeCompare(a.data); });

  // Tribunais já usados nos processos, para sugerir no campo
  const tribunais = {};
  dados.processos.forEach(function (p) { if (p.tribunal) tribunais[p.tribunal] = true; });

  const bloco = criarElemento(
    '<div class="pilha" id="configuracoes-escritorio">' +
      '<h2 class="titulo-secao">' + icone('balanca') + 'Escritório</h2>' +
      '<div class="grade grade-2">' +

        '<section class="cartao">' +
          '<h3 class="cartao-titulo">Advogadas responsáveis</h3>' +
          '<div class="chips">' + (advogadas || '<span class="texto-suave texto-pequeno">Nenhuma cadastrada ainda.</span>') + '</div>' +
          '<form class="linha-formulario" data-form="advogada">' +
            '<input type="text" name="nome" maxlength="80" placeholder="Nome da advogada" aria-label="Nome da advogada">' +
            '<button type="submit" class="botao botao-secundario">' + icone('mais') + 'Adicionar</button>' +
          '</form>' +
          '<p class="texto-ajuda">Aparecem para escolher no cadastro do processo.</p>' +
        '</section>' +

        '<section class="cartao">' +
          '<h3 class="cartao-titulo">Prazo interno padrão</h3>' +
          '<label class="campo"><span class="campo-rotulo">Dias úteis antes do prazo fatal</span>' +
            '<input type="number" id="config-prazo-interno" min="0" max="30" step="1" inputmode="numeric" value="' + escaparHtml(config.prazoInternoDiasUteis) + '"></label>' +
          '<p class="texto-ajuda">É o prazo usado nos alertas da tela Hoje. Vale para os prazos novos; cada prazo pode ter o seu.</p>' +
        '</section>' +

        '<section class="cartao">' +
          '<div class="cartao-cabecalho"><h3 class="cartao-titulo">Feriados</h3>' +
            '<div class="grupo-opcoes grupo-opcoes-pequeno" role="group" aria-label="Ano">' + anos.map(function (umAno) {
              return '<button type="button" class="opcao' + (umAno === ano ? ' ativa' : '') + '" data-ano="' + umAno + '">' + umAno + '</button>';
            }).join('') + '</div></div>' +
          '<p class="texto-ajuda texto-sem-margem">Entram no cálculo dos prazos. Cadastre também os feriados estaduais e municipais da sua comarca.</p>' +
          '<button type="button" class="botao botao-secundario" data-acao="sugerir-feriados">' + icone('estrela') + 'Sugerir feriados de ' + ano + '</button>' +
          (feriadosDoAno.length === 0
            ? '<p class="texto-suave texto-pequeno">Nenhum feriado cadastrado em ' + ano + '.</p>'
            : '<ul class="lista-calendario">' + feriadosDoAno.map(function (feriado) {
              return '<li><span class="lista-calendario-data">' + formatarDataComDia(feriado.data) + '</span><span>' + escaparHtml(feriado.nome) + '</span>' +
                '<button type="button" class="botao-mini perigo" data-remover-feriado="' + feriado.id + '" aria-label="Remover feriado">' + icone('lixeira') + '</button></li>';
            }).join('') + '</ul>') +
          '<form class="linha-formulario linha-formulario-tripla" data-form="feriado">' +
            '<input type="date" name="data" required aria-label="Data do feriado">' +
            '<input type="text" name="nome" required maxlength="80" placeholder="Ex.: Aniversário da cidade" aria-label="Nome do feriado">' +
            '<button type="submit" class="botao botao-secundario">' + icone('mais') + 'Adicionar</button>' +
          '</form>' +
        '</section>' +

        '<section class="cartao">' +
          '<h3 class="cartao-titulo">Dias sem expediente</h3>' +
          '<p class="texto-ajuda texto-sem-margem">Suspensões de prazo, sistema fora do ar ou feriado de um tribunal só. Os prazos dos processos daquele tribunal pulam o dia.</p>' +
          (diasSemExpediente.length === 0
            ? '<p class="texto-suave texto-pequeno">Nenhum dia cadastrado.</p>'
            : '<ul class="lista-calendario">' + diasSemExpediente.map(function (dia) {
              const todos = !dia.tribunal || dia.tribunal === 'todos';
              return '<li><span class="lista-calendario-data">' + formatarDataComDia(dia.data) + '</span>' +
                '<span>' + escaparHtml(dia.motivo) + ' ' + etiqueta(todos ? 'Todos os tribunais' : dia.tribunal, todos ? 'neutra' : 'escritorio') + '</span>' +
                '<button type="button" class="botao-mini perigo" data-remover-sem-expediente="' + dia.id + '" aria-label="Remover dia sem expediente">' + icone('lixeira') + '</button></li>';
            }).join('') + '</ul>') +
          '<form class="formulario formulario-compacto" data-form="sem-expediente">' +
            '<label class="campo"><span class="campo-rotulo">Data</span><input type="date" name="data" required></label>' +
            '<label class="campo"><span class="campo-rotulo">Tribunal</span>' +
              '<input type="text" name="tribunal" maxlength="60" list="tribunais-sem-expediente" placeholder="Todos os tribunais">' +
              '<datalist id="tribunais-sem-expediente">' + opcoesDeDatalist(Object.keys(tribunais)) + '</datalist></label>' +
            '<label class="campo ocupa-tudo"><span class="campo-rotulo">Motivo</span><input type="text" name="motivo" required maxlength="120" placeholder="Ex.: Indisponibilidade do sistema"></label>' +
            '<div class="ocupa-tudo"><button type="submit" class="botao botao-secundario">' + icone('mais') + 'Adicionar dia</button></div>' +
          '</form>' +
        '</section>' +

      '</div>' +
    '</div>'
  );

  ligarEventosDoEscritorio(bloco);
  return bloco;
}

// Depois de mudar feriados ou dias sem expediente: recalcula os prazos e redesenha a tela
function depoisDeMudarOCalendario(mensagem) {
  const mudaram = recalcularPrazosAbertos();
  if (mudaram.length > 0) {
    mostrarAviso(mensagem + ' ' + plural(mudaram.length, 'prazo foi recalculado', 'prazos foram recalculados') + ': confira na tela Prazos.', 'info', 6000);
  } else {
    mostrarAviso(mensagem);
  }
  atualizarTela();
}

function ligarEventosDoEscritorio(bloco) {
  bloco.addEventListener('submit', function (evento) {
    evento.preventDefault();
    const formulario = evento.target;
    const valores = lerFormulario(formulario);
    const tipo = formulario.dataset.form;

    if (tipo === 'advogada') {
      if (!valores.nome) return;
      const lista = (dados.configuracoes.advogadas || []).slice();
      if (lista.some(function (nome) { return normalizarTexto(nome) === normalizarTexto(valores.nome); })) {
        mostrarAviso('Essa advogada já está na lista.', 'info');
        return;
      }
      lista.push(valores.nome);
      alterarConfiguracao('advogadas', lista);
      mostrarAviso('Advogada adicionada');
      atualizarTela();
    }

    if (tipo === 'feriado') {
      if (!ehDataValida(valores.data) || !valores.nome) { formulario.reportValidity(); return; }
      if (dados.feriados.some(function (f) { return f.data === valores.data; })) {
        mostrarAviso('Já existe um feriado nesse dia.', 'info');
        return;
      }
      adicionarItem('feriados', { data: valores.data, nome: valores.nome });
      estadoDasConfiguracoes.anoDosFeriados = Number(valores.data.slice(0, 4));
      depoisDeMudarOCalendario('Feriado adicionado.');
    }

    if (tipo === 'sem-expediente') {
      if (!ehDataValida(valores.data) || !valores.motivo) { formulario.reportValidity(); return; }
      const ehParaTodos = !valores.tribunal || normalizarTexto(valores.tribunal).indexOf('todos') === 0;
      adicionarItem('diasSemExpediente', { data: valores.data, tribunal: ehParaTodos ? 'todos' : valores.tribunal, motivo: valores.motivo });
      depoisDeMudarOCalendario('Dia sem expediente adicionado.');
    }
  });

  bloco.addEventListener('click', function (evento) {
    const botaoAno = evento.target.closest('[data-ano]');
    if (botaoAno) {
      estadoDasConfiguracoes.anoDosFeriados = Number(botaoAno.dataset.ano);
      atualizarTela();
      return;
    }
    const removerAdvogada = evento.target.closest('[data-remover-advogada]');
    if (removerAdvogada) {
      const lista = (dados.configuracoes.advogadas || []).slice();
      lista.splice(Number(removerAdvogada.dataset.removerAdvogada), 1);
      alterarConfiguracao('advogadas', lista);
      mostrarAviso('Advogada removida da lista (os processos dela não mudam)', 'info');
      atualizarTela();
      return;
    }
    const removerFeriado = evento.target.closest('[data-remover-feriado]');
    if (removerFeriado) {
      removerItem('feriados', removerFeriado.dataset.removerFeriado);
      depoisDeMudarOCalendario('Feriado removido.');
      return;
    }
    const removerDia = evento.target.closest('[data-remover-sem-expediente]');
    if (removerDia) {
      removerItem('diasSemExpediente', removerDia.dataset.removerSemExpediente);
      depoisDeMudarOCalendario('Dia sem expediente removido.');
      return;
    }
    if (evento.target.closest('[data-acao="sugerir-feriados"]')) abrirSugestaoDeFeriados(estadoDasConfiguracoes.anoDosFeriados);
  });

  bloco.querySelector('#config-prazo-interno').addEventListener('change', function (evento) {
    const dias = Math.max(0, Math.min(30, parseInt(evento.target.value, 10) || 0));
    evento.target.value = dias;
    alterarConfiguracao('prazoInternoDiasUteis', dias);
    mostrarAviso('Prazo interno padrão: ' + plural(dias, 'dia útil', 'dias úteis'));
  });
}

// Janela com os feriados do ano para marcar e confirmar
function abrirSugestaoDeFeriados(ano) {
  const sugeridos = feriadosSugeridosDoAno(ano);
  const jaCadastrados = {};
  dados.feriados.forEach(function (f) { jaCadastrados[f.data] = true; });

  function linhas(grupo) {
    return sugeridos.filter(function (f) { return f.grupo === grupo; }).map(function (feriado) {
      const existe = jaCadastrados[feriado.data];
      return '<li><label><input type="checkbox" class="marcador" value="' + feriado.data + '" data-nome="' + escaparHtml(feriado.nome) + '"' +
        (existe || grupo === 'nacional' ? ' checked' : '') + (existe ? ' disabled' : '') + '>' +
        '<span class="lista-calendario-data">' + formatarDataComDia(feriado.data) + '</span><span>' + escaparHtml(feriado.nome) +
        (existe ? ' <span class="texto-suave texto-pequeno">(já cadastrado)</span>' : '') + '</span></label></li>';
    }).join('');
  }

  const conteudo = criarElemento(
    '<div class="pilha">' +
      '<div><h4 class="subtitulo">Feriados nacionais</h4><ul class="lista-calendario lista-marcavel">' + linhas('nacional') + '</ul></div>' +
      '<div><h4 class="subtitulo">Sem expediente em muitos tribunais</h4>' +
        '<p class="texto-ajuda texto-sem-margem">Vêm desmarcados: marque só os que o calendário do seu tribunal confirmar. ' +
        'Um dia marcado por engano empurra o prazo para depois, o que é mais perigoso do que esquecer um.</p>' +
        '<ul class="lista-calendario lista-marcavel">' + linhas('forense') + '</ul></div>' +
      '<p class="texto-ajuda">' + icone('informacao') + ' Feriados estaduais e municipais não entram aqui: adicione um por um.</p>' +
    '</div>'
  );

  abrirJanela({
    titulo: 'Feriados de ' + ano,
    conteudo: conteudo,
    largo: true,
    botoes: [
      { rotulo: 'Cancelar', estilo: 'secundario' },
      {
        rotulo: 'Adicionar marcados', estilo: 'primario',
        aoClicar: function () {
          let quantidade = 0;
          conteudo.querySelectorAll('input[type="checkbox"]:checked:not(:disabled)').forEach(function (caixa) {
            dados.feriados.push({ id: gerarId('feriado'), data: caixa.value, nome: caixa.dataset.nome, criadoEm: agoraIso(), alteradoEm: agoraIso() });
            quantidade++;
          });
          if (quantidade === 0) { mostrarAviso('Nenhum feriado novo marcado.', 'info'); return true; }
          salvarDados();
          estadoDasConfiguracoes.anoDosFeriados = ano;
          depoisDeMudarOCalendario(plural(quantidade, 'feriado adicionado.', 'feriados adicionados.'));
          return true;
        }
      }
    ]
  });
}

/* =========================================================
   AMORATTA: padrões usados na precificação do cardápio
   ========================================================= */
function criarConfiguracoesDaAmoratta() {
  const config = dados.configuracoes;
  const padroes = [
    { chave: 'custosIndiretosPercentual', rotulo: 'Custos indiretos (%)', ajuda: 'Gás, energia, água e mão de obra, somados ao custo de cada produto.', maximo: 300 },
    { chave: 'taxaMaquininhaPercentual', rotulo: 'Taxa de maquininha ou aplicativo (%)', ajuda: 'Quanto a maquininha ou o app de delivery fica de cada venda.', maximo: 50 },
    { chave: 'margemPadraoPercentual', rotulo: 'Margem de lucro desejada (%)', ajuda: 'Quanto de cada venda você quer que seja lucro.', maximo: 95 }
  ];
  const bloco = criarElemento(
    '<div class="pilha">' +
      '<h2 class="titulo-secao titulo-amoratta">' + icone('bolo') + 'Amoratta</h2>' +
      '<section class="cartao">' +
        '<h3 class="cartao-titulo">Padrões da precificação</h3>' +
        '<div class="formulario formulario-tres">' + padroes.map(function (padrao) {
          return '<label class="campo"><span class="campo-rotulo">' + padrao.rotulo + '</span>' +
            '<input type="number" min="0" max="' + padrao.maximo + '" step="any" inputmode="decimal" data-padrao="' + padrao.chave + '" value="' + escaparHtml(config[padrao.chave]) + '">' +
            '<span class="texto-ajuda">' + padrao.ajuda + '</span></label>';
        }).join('') + '</div>' +
        '<p class="texto-ajuda">Valem para todos os produtos do Cardápio que não tiverem um valor próprio. Mudou aqui, o preço sugerido deles muda junto.</p>' +
      '</section>' +
    '</div>'
  );
  bloco.addEventListener('change', function (evento) {
    const campo = evento.target.closest('[data-padrao]');
    if (!campo) return;
    const padrao = padroes.find(function (p) { return p.chave === campo.dataset.padrao; });
    const valor = Math.max(0, Math.min(padrao.maximo, Number(String(campo.value).replace(',', '.')) || 0));
    campo.value = valor;
    alterarConfiguracao(padrao.chave, valor);
    mostrarAviso(padrao.rotulo.replace(' (%)', '') + ': ' + formatarPorcentagem(valor, valor % 1 ? 1 : 0));
  });
  return bloco;
}

function ligarEventosDasConfiguracoes(container) {
  // Nome: salva ao sair do campo (ou ao apertar Enter)
  const campoNome = container.querySelector('#config-nome');
  campoNome.addEventListener('change', function () {
    const nome = campoNome.value.trim();
    if (alterarConfiguracao('nome', nome)) {
      mostrarAviso(nome ? 'Nome salvo' : 'Nome removido');
      montarMenuLateral();
    }
  });
  campoNome.addEventListener('keydown', function (evento) {
    if (evento.key === 'Enter') campoNome.blur();
  });

  // Tema
  container.querySelectorAll('#config-tema .opcao').forEach(function (botao) {
    botao.addEventListener('click', function () {
      alterarConfiguracao('tema', botao.dataset.tema);
      aplicarTema();
      container.querySelectorAll('#config-tema .opcao').forEach(function (outro) {
        outro.classList.toggle('ativa', outro === botao);
      });
    });
  });

  // Modo discreto
  container.querySelector('#config-discreto').addEventListener('change', function (evento) {
    alterarConfiguracao('modoDiscreto', evento.target.checked);
    aplicarModoDiscreto();
  });

  // Teste de anexos
  const botaoTestar = container.querySelector('#botao-testar-anexos');
  botaoTestar.addEventListener('click', function () {
    botaoTestar.disabled = true;
    testarAnexos().then(function (funcionou) {
      botaoTestar.disabled = false;
      if (funcionou) mostrarAviso('Anexos funcionando: arquivo de teste salvo, lido e apagado.');
      else mostrarAviso('Os anexos não estão funcionando neste navegador.', 'erro');
      mostrarStatusDoArmazenamento();
    });
  });
}

function mostrarStatusDoArmazenamento() {
  verificarArmazenamento().then(function (resultado) {
    const lista = document.getElementById('status-armazenamento');
    if (!lista) return; // a pessoa já saiu da tela

    function linha(rotulo, ok, detalhe) {
      return '<li><span>' + rotulo + '</span><span class="' + (ok ? 'status-ok' : 'status-erro') + '">' +
        (ok ? 'Funcionando' : 'Indisponível') + (detalhe ? ' <span class="status-neutro">· ' + detalhe + '</span>' : '') +
        '</span></li>';
    }

    lista.innerHTML =
      linha('Textos e números (localStorage)', resultado.localStorage, formatarNumero(resultado.tamanhoDosDadosKb) + ' KB') +
      linha('Arquivos anexados (IndexedDB)', resultado.indexedDB,
        resultado.quantidadeDeAnexos + (resultado.quantidadeDeAnexos === 1 ? ' arquivo' : ' arquivos')) +
      '<li><span>Versão dos dados</span><span class="status-neutro">' + dados.versaoDados + '</span></li>';
  });
}
