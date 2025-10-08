// Criativos
const { select, input, checkbox } = require('@inquirer/prompts');
const fs = require('fs').promises;
const chalk = require('chalk');          
const figlet = require('figlet');
const Table = require('cli-table3');
const os = require('os');
const path = require('path');

let mensagem = chalk.cyan('Bem-vindo ao App CRACKCÉL');
let criativos = [];
const ARQUIVO = 'dados.json';

// ========================== Menus fixo para cada pagina e separadores ==========================
async function selectFixo({ message, choices }) {
  const decoradas = [
    { name: '-----------------------', disabled: true },
    ...choices,
    { name: '-----------------------', disabled: true},
  ];
  return await select({
    message,
    choices: decoradas,
    pageSize: decoradas.length,
    loop: false,
  });
}
// ========================== Checkbox fixo para cada pagina e separadores ==========================
async function checkboxFixo({ message, choices, instructions = false }) {
  const decoradas = [
    { name: '-----------------------',  disabled: true},
    ...choices,
    { name: '-----------------------',  disabled: true},
  ];
  return await checkbox({
    message,
    choices: decoradas,
    instructions,
    pageSize: decoradas.length,
    loop: false,
  });
}

// ========================== Estilo ==========================
const S = {
  titulo: s => chalk.bold.cyan(s),
  ok:     s => '✅ ' + chalk.bold.green(s),
  erro:   s => '❌ ' + chalk.bold.red(s),
  aviso:  s => '⚠️  ' + chalk.bold.yellow(s),
  fraco:  s => chalk.dim(s),
};
const statusColor = (s) =>
  s === 'concluido'     ? chalk.green('CONCLUÍDO') :
  s === 'em_andamento'  ? chalk.cyan('EM ANDAMENTO') :
                          chalk.yellow('PLANEJANDO');

// ========================== Utilitários ==========================

// ======================= formatação de datas e horas ==========================
const hojeISO = () => new Date().toISOString().slice(0, 10);
const formatarMin = (min = 0) => {
  const h = Math.floor(min / 60), m = min % 60; // horas e minutos arrendondados para baixo
  return h ? `${h}h ${m}min` : `${m}min`; // exibe horas só se houver
};
const novoId = () => criativos.reduce((m, c) => Math.max(m, c.id || 0), 0) + 1; // incrimenta o ID

function banner() {
  console.clear(); // limpa a tela
  const ascii = figlet.textSync('CRACKCÉL', { font: 'Standard' }); // fonte padrão
  console.log(S.titulo(ascii)); // título estilizado
  console.log(S.fraco('Gerencie suas obras do CRACKCÉL\n')); // subtítulo
  if (mensagem) { console.log(mensagem + '\n'); mensagem = ''; } // mensagem temporária
}

// ========================= Leitura de dados =========================
async function lerTextoNaoVazio(pergunta) {
  while (true) {
    const v = (await input({ message: pergunta })).trim();// trim para remover espaços
    if (v) return v; // se não vazio, retorna
    console.log(S.erro('Valor inválido. Tente de novo.\n')); // erro e repete
  }
}
async function lerMinutos(pergunta, permitirZero = false) {
  while (true) {
    const v = parseInt(await input({ message: pergunta }), 10); 
    if (Number.isFinite(v) && (permitirZero ? v >= 0 : v > 0)) return v;
    console.log(S.erro('Número inválido.\n'));
  }
}

// ======================== Manipulação de dados =========================
async function carregarCriativos() {
  try {
    const dados = await fs.readFile(ARQUIVO, 'utf-8');// lê o arquivo
    const json = JSON.parse(dados); // tenta processar e transformar em forma de dados
    criativos = Array.isArray(json) ? json : []; // se for array, usa, senão vazio
  } catch {
    criativos = [];// se erro (arquivo não existe ou JSON inválido), começa vazio
  }
}
async function salvarCriativos() {
  await fs.writeFile(ARQUIVO, JSON.stringify(criativos, null, 2));// salva com indentação de 2 espaços
}
async function backupAutomatico() {
  try {
    const ts = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);// marcar precisão o momento em que o evento ocorreu
    await fs.mkdir('backups', { recursive: true }); // cria a pasta se não existir
    await fs.writeFile(`backups/backup-${ts}.json`, JSON.stringify(criativos, null, 2)); // salva o backup
  } catch {}
}

// ======================== Escolher criativo ========================
async function escolherCriativo() {
  if (criativos.length === 0) { mensagem = S.aviso('Não há criativos cadastrados.'); return null; }// se vazio, avisa e sai
  const id = await selectFixo({
    message: 'Qual criativo?',// pergunta
    choices: criativos.map(c => ({ // retorna um array novo a partir do original
      name: `#${c.id} ${chalk.white(c.nome)} (${statusColor(c.status)})`, // exibe o nome e status colorido
      value: c.id 
    })),
  });
  const c = criativos.find(x => x.id === id); // procura o criativo pelo ID

  // ======================== normaliza dados antigos (compatibilidade) ========================
  c.etapas ||= []; // array de etapas
  c.inspiracoes ||= [];// array de inspirações
  c.tempoGastoMin = Number.isFinite(c.tempoGastoMin) ? c.tempoGastoMin : 0; // tempo em minutos
  c.status ||= 'planejando'; // status padrão

  return c;// retorna o criativo escolhido
}

// ======================== Cadastrar novo criativo ========================
async function cadastrarCriativo() {
  const nome = await lerTextoNaoVazio('Nome do criativo:'); 
  const tipo = await lerTextoNaoVazio('Tipo do criativo:'); 
  const descricao = await lerTextoNaoVazio('Descrição:');

  criativos.push({ // adiciona novo objeto ao array
    id: novoId(), 
    nome, tipo, descricao,
    status: 'planejando',   // planejando | em andamento | concluido
    dataInicio: hojeISO(),
    dataFim: null,
    etapas: [],             // { nome, concluida, data }
    inspiracoes: [],        // strings (links/notas)
    tempoGastoMin: 0,
  });

  mensagem = S.ok(`Criativo "${nome}" cadastrado.`); // mensagem de sucesso
}

async function gerenciarEtapas() {
  const c = await escolherCriativo(); if (!c) return;// se não escolheu, sai

  while (true) {// loop para gerenciar etapas
    const acao = await selectFixo({ 
      message: `Etapas — ${c.nome}`,
      choices: [
        { name: 'Adicionar etapa', value: 'add' },
        { name: 'Marcar/Desmarcar concluídas', value: 'tick' },
        { name: 'Voltar', value: 'back' },
      ],
    });
    if (acao === 'back') return; // se voltar, sai do loop

    if (acao === 'add') {
      const nomeEtapa = await lerTextoNaoVazio('Nome da etapa:'); // lê o nome da etapa
      c.etapas.push({ nome: nomeEtapa, concluida: false, data: null }); // adiciona ao array de etapas
      if (c.status === 'planejando') c.status = 'em_andamento'; // se estava planejando, muda para em andamento
      mensagem = S.ok(`Etapa "${nomeEtapa}" adicionada.`); // mensagem de sucesso
      continue;// volta ao início do loop
    }

    if (acao === 'tick') { // marcar/desmarcar etapas
      if (c.etapas.length === 0) { mensagem = S.aviso('Este criativo não tem etapas.'); continue; }// se não tiver etapas, avisa e volta

      const escolhidas = await checkboxFixo({// checkbox para múltipla escolha
        message: 'Marque as concluídas:',
        choices: c.etapas.map((e, i) => ({
          name: `${e.nome}${e.concluida ? ' ✓' : ''}`,// mostra ✓ se concluída
          value: i,
          checked: e.concluida,
        })),
        instructions: false,// desativa instruções
      });

      const d = hojeISO();// data de hoje para marcar etapas concluídas
      c.etapas.forEach((e, i) => { // atualiza cada etapa
        e.concluida = escolhidas.includes(i);// se está na lista de escolhidas, marca como concluída
        e.data = e.concluida ? d : null; // se concluída, define a data, senão null
      });

      const todasOk = c.etapas.length > 0 && c.etapas.every(e => e.concluida); // verifica se todas estão concluídas
      c.status = todasOk ? 'concluido' : 'em_andamento'; // atualiza o status do criativo
      c.dataFim = todasOk ? d : null; // se todas concluídas, define a data de fim, senão null

      mensagem = S.ok('Etapas atualizadas.'); // mensagem de sucesso
    }
  }
}

async function gerenciarInspiracoes() {
  const c = await escolherCriativo(); if (!c) return; // se não escolheu, sai

  const acao = await selectFixo({
    message: `Inspirações — ${c.nome}`,// menu de ações
    choices: [
      { name: 'Adicionar link/nota', value: 'add' },
      { name: 'Listar', value: 'listar' },
      { name: 'Remover', value: 'remover' },
      { name: 'Voltar', value: 'back' },
    ],
  });
  if (acao === 'back') return;

  if (acao === 'add') {
    const texto = await lerTextoNaoVazio('Cole o link ou escreva a nota:');
    c.inspiracoes.push(texto);
    mensagem = S.ok('Inspiração adicionada.');
    return;
  }

  if (acao === 'listar') {
    console.clear();
    console.log(S.titulo(`Inspirações — ${c.nome}\n`));
    if (c.inspiracoes.length === 0) {
      console.log(S.fraco('Nenhuma inspiração ainda.\n'));
    } else {
      c.inspiracoes.forEach((s, i) => console.log(`${i + 1}. ${s}`));// lista numerada
      console.log(''); 
    }
    await input({ message: 'Enter para voltar' });
    return;// volta ao menu de inspirações
  }

  if (acao === 'remover') {
    if (c.inspiracoes.length === 0) { mensagem = S.aviso('Nada para remover.'); return; }
    const idx = await selectFixo({
      message: 'Qual remover?',
      choices: [
        ...c.inspiracoes.map((s, i) => ({ name: `${i + 1}. ${s}`, value: i })),
        { name: 'Cancelar', value: -1 },
      ],
    });
    if (idx === -1) return;
    c.inspiracoes.splice(idx, 1);// remove a inspiração selecionada
    mensagem = S.ok('Inspiração removida.');// mensagem de sucesso
    return;
  }
}

async function registrarTempo() {// adicionar ou definir tempo gasto
  const c = await escolherCriativo(); if (!c) return;

  const acao = await selectFixo({// menu de ações
    message: `Tempo — ${c.nome} | Total: ${formatarMin(c.tempoGastoMin)}`,// mostra o tempo total atual
    choices: [// opções
      { name: 'Somar minutos', value: 'add' },
      { name: 'Definir total', value: 'set' },
      { name: 'Voltar', value: 'back' },
    ],
  });
  if (acao === 'back') return;

  if (acao === 'add') {
    const m = await lerMinutos('Minutos a somar (ex: 120):');// lê minutos para somar
    c.tempoGastoMin += m;// adiciona ao total
    mensagem = S.ok(`+${m} min → Total ${formatarMin(c.tempoGastoMin)}`);
  } else {
    const m = await lerMinutos('Novo total em minutos (ex: 120):', true);// lê o novo total (pode ser zero)
    c.tempoGastoMin = m;// define o total
    mensagem = S.ok(`Total ajustado para ${formatarMin(c.tempoGastoMin)}`);
  }
}

async function verGaleria() {// ver detalhes de criativos concluídos
  const concluidos = criativos.filter(x => x.status === 'concluido');// filtra só os concluídos
  if (concluidos.length === 0) { mensagem = S.aviso('Nenhum criativo concluído ainda.'); return; } 

  const id = await selectFixo({// menu para escolher qual ver
    message: 'Galeria — escolha',
    choices: [
      ...concluidos.map(c => ({ name: `#${c.id} ${c.nome} • ${formatarMin(c.tempoGastoMin)}`, value: c.id })),// mostra o nome e tempo gasto
      { name: 'Voltar', value: -1 }, 
    ],
  });
  if (id === -1) return;

  const c = criativos.find(x => x.id === id);// procura o criativo pelo ID

  console.clear();
  console.log(S.titulo('Resumo do Criativo') + '\n');
  console.log(`Nome:   ${chalk.white(c.nome)}`);
  console.log(`Tipo:   ${chalk.white(c.tipo)}`);
  console.log(`Status: ${statusColor(c.status)}`);
  console.log(`Início: ${c.dataInicio}  Fim: ${c.dataFim || '-'}`);
  console.log(`Tempo:  ${formatarMin(c.tempoGastoMin)}\n`);

  const tot = c.etapas.length, ok = c.etapas.filter(e => e.concluida).length;
  if (tot) { // se tiver etapas, mostra o progresso
    const tbl = new Table({ head: ['#', 'Etapa', 'Feita', 'Data'].map(h => chalk.bold(h)), style: { head: [], border: [] } });// tabela para etapas
    c.etapas.forEach((e, i) => tbl.push([(i + 1).toString().padStart(2, ' '), e.nome, e.concluida ? chalk.green('✓') : chalk.gray('—'), e.data || '-']));// adiciona cada etapa
    console.log(tbl.toString() + '\n');// exibe a tabela
  } else {
    console.log(S.fraco('Sem etapas ainda.\n'));// se não tiver etapas, avisa
  }

  if (c.inspiracoes.length) { // se tiver inspirações, lista
    console.log(S.titulo('Inspirações'));
    c.inspiracoes.forEach((s, i) => console.log(`${i + 1}. ${s}`));// lista numerada
    console.log('');// espaço
  }
  await input({ message: 'Enter para voltar' });
}

// ======================= Listar ou Filtrar ========================
async function listarOuFiltrarCriativos() {
  if (criativos.length === 0) { mensagem = S.aviso('Nenhum criativo cadastrado.'); return; }

  const modo = await selectFixo({
    message: 'Listar/Filtrar',
    choices: [
      { name: 'Todos', value: 'todos' },
      { name: 'Filtrar por STATUS', value: 'status' },
      { name: 'Filtrar por TIPO', value: 'tipo' },
      { name: 'Voltar', value: 'back' },
    ],
  });
  if (modo === 'back') return;

  let itens = [...criativos];// cópia do array original para filtrar

  if (modo === 'status') {// filtrar por status
    const s = await selectFixo({
      message: 'Qual status?',
      choices: [
        { name: 'planejando', value: 'planejando' },
        { name: 'em_andamento', value: 'em_andamento' },
        { name: 'concluido', value: 'concluido' },
        { name: 'Voltar', value: 'back' },
      ],
    });
    if (s === 'back') return;
    itens = itens.filter(c => c.status === s);
  }

  if (modo === 'tipo') {// filtrar por tipo
    const tipos = [...new Set(criativos.map(c => c.tipo))].filter(Boolean);// tipos únicos e não vazios
    if (tipos.length === 0) { mensagem = S.aviso('Nenhum tipo para filtrar.'); return; } // se não tiver tipos, avisa e sai
    const t = await selectFixo({// menu para escolher o tipo
      message: 'Qual tipo?',
      choices: [...tipos.map(x => ({ name: x, value: x })), { name: 'Voltar', value: 'back' }], // mapeia para o formato esperado
    });
    if (t === 'back') return;
    itens = itens.filter(c => c.tipo === t);// filtra pelo tipo escolhido
  }

  console.clear();
  console.log(S.titulo('Lista de Criativos') + '\n');

  if (itens.length === 0) {// se não houver itens após o filtro, avisa
    console.log('— Sem resultados —\n');
    await input({ message: 'Enter para voltar' });
    return;
  }

  const tbl = new Table({ head: ['ID', 'Nome', 'Tipo', 'Status', 'Tempo', 'Etapas'].map(h => chalk.bold(h)), style: { head: [], border: [] } });// tabela para exibir os itens
  itens.forEach(c => {// para cada criativo, adiciona uma linha na tabela
    const feitas = (c.etapas || []).filter(e => e.concluida).length;// conta as etapas concluídas
    const total  = (c.etapas || []).length;// conta o total de etapas
    tbl.push([c.id, c.nome, c.tipo, c.status, formatarMin(c.tempoGastoMin || 0), `${feitas}/${total}`]);// adiciona a linha na tabela
  });
  console.log(tbl.toString() + '\n');// exibe a tabela formatada
  await input({ message: 'Enter para voltar' });// espera pressionar Enter para voltar
}

// ======================= Buscar ========================
async function buscarCriativos() {
  if (criativos.length === 0) { mensagem = S.aviso('Nenhum criativo.'); return; }
  const q = (await input({ message: 'Buscar (nome, tipo, descrição, etapa, inspiração):' })).toLowerCase().trim();// busca em minúsculas e sem espaços
  if (!q) { mensagem = S.aviso('Busca vazia.'); return; }

  const hit = c => // função para verificar se o criativo corresponde à busca
    [c.nome, c.tipo, c.descricao, ...(c.inspiracoes || []), ...(c.etapas || []).map(e => e.nome)]// array com campos a buscar
      .some(v => (v || '').toLowerCase().includes(q));// verifica se algum campo inclui a query

  const itens = criativos.filter(hit);// filtra os criativos que correspondem à busca

  console.clear();
  console.log(S.titulo(`Resultados para "${q}" (${itens.length})\n`));// título com o número de resultados
  if (itens.length === 0) {
    console.log('— Sem resultados —\n');
    await input({ message: 'Enter para voltar' });
    return;
  }

  itens.forEach(c => {// exibe cada criativo encontrado
    const feitas = (c.etapas || []).filter(e => e.concluida).length;// conta as etapas concluídas
    const total  = (c.etapas || []).length;// conta o total de etapas
    console.log(`#${c.id} | ${c.nome} [${c.tipo}] — ${c.status} — ${formatarMin(c.tempoGastoMin || 0)} — etapas ${feitas}/${total}`);// exibe resumo
  });
  console.log('');
  await input({ message: 'Enter para voltar' });
}

// ======================= Exportar CSV ========================
async function getDesktopDir() {// tenta localizar a pasta Desktop
  const home = os.homedir();// diretório home do usuário
  const candidatos = [// possíveis caminhos para Desktop
    path.join(home, 'Desktop'),
    path.join(home, 'OneDrive', 'Desktop'),
    path.join(home, 'OneDrive', 'Área de Trabalho'),
    path.join(home, 'Área de Trabalho'),
  ];
  for (const p of candidatos) {// verifica cada caminho
    try { await fs.access(p); return p; } catch {}// se existir, retorna
  }
  return process.cwd();// se não encontrar, retorna o diretório atual
}
function csvCell(val) {// formata um valor para célula CSV, escapando aspas
  const s = String(val ?? '').replace(/"/g, '""');
  return `"${s}"`;// envolve em aspas
}

async function exportarCSV() {// exporta dois arquivos CSV na área de trabalho
  if (criativos.length === 0) { mensagem = 'Nada para exportar.'; return; }// se vazio, avisa e sai

  const sep = ';';
  const bom = '\ufeff'; 
  const desktopDir = await getDesktopDir();// tenta localizar a pasta Desktop

  // Visão geral
  const head1 = ['ID','Nome','Tipo','Status','Início','Fim','Tempo (min)','Tempo (fmt)','Etapas feitas','Etapas total','Progresso (%)'];
  const linhas1 = [head1.join(sep)];// array para as linhas do CSV

  criativos.forEach(c => {// para cada criativo, cria uma linha
    const etapas = c.etapas || [];
    const feitas = etapas.filter(e => e.concluida).length;
    const total  = etapas.length;
    const prog   = total ? Math.round((feitas / total) * 100) : 0; // progresso em %
    const tempoFmt = formatarMin(c.tempoGastoMin || 0);// tempo formatado

    linhas1.push([// cada campo da linha
      c.id,
      csvCell(c.nome),
      csvCell(c.tipo),
      c.status,
      c.dataInicio,
      c.dataFim || '',
      c.tempoGastoMin || 0,
      csvCell(tempoFmt),// tempo formatado
      feitas,
      total,
      prog
    ].join(sep));// junta os campos com o separador
  });

  await fs.writeFile(path.join(desktopDir, 'criativos.csv'), bom + linhas1.join('\r\n'), 'utf-8');// salva o arquivo CSV

  // Detalhado
  const head2 = ['ID','Nome','Tipo','Status','Início','Fim','Tempo (min)','Tempo (fmt)','Etapas feitas (✓)','Etapas pendentes','Inspirações'];// cabeçalho detalhado
  const linhas2 = [head2.join(sep)];// array para as linhas do CSV detalhado

  criativos.forEach(c => {
    const etapas = c.etapas || [];
    const feitasLista    = etapas.filter(e => e.concluida).map(e => e.nome).join(' | ');
    const pendentesLista = etapas.filter(e => !e.concluida).map(e => e.nome).join(' | ');
    const inspLista      = (c.inspiracoes || []).join(' | ');
    const tempoFmt       = formatarMin(c.tempoGastoMin || 0);

    linhas2.push([
      c.id,
      csvCell(c.nome),
      csvCell(c.tipo),
      c.status,
      c.dataInicio,
      c.dataFim || '',
      c.tempoGastoMin || 0,
      csvCell(tempoFmt),
      csvCell(feitasLista),
      csvCell(pendentesLista),
      csvCell(inspLista),
    ].join(sep));
  });

  await fs.writeFile(path.join(desktopDir, 'criativos_detalhado.csv'), bom + linhas2.join('\r\n'), 'utf-8');

  mensagem = `CSV exportado:\n- ${path.join(desktopDir, 'criativos.csv')}\n- ${path.join(desktopDir, 'criativos_detalhado.csv')}`;// mensagem com os caminhos dos arquivos
}

// ======================= Ver estatísticas ========================
async function verEstatisticas() {
  if (criativos.length === 0) { mensagem = S.aviso('Nada para calcular.'); return; }

  const total = criativos.length;// total de criativos
  const porStatus = { planejando: 0, em_andamento: 0, concluido: 0 };// contadores por status
  let tempoTotal = 0, etapasTotal = 0, etapasFeitas = 0;// acumuladores

  criativos.forEach(c => {// percorre cada criativo
    porStatus[c.status] = (porStatus[c.status] || 0) + 1; // conta por status
    tempoTotal += c.tempoGastoMin || 0;// acumula o tempo gasto
    const tot = (c.etapas || []).length;// total de etapas
    const ok  = (c.etapas || []).filter(e => e.concluida).length;// etapas concluídas
    etapasTotal += tot; etapasFeitas += ok;// acumula etapas
  });

  const mediaTempo = total ? Math.round(tempoTotal / total) : 0; // média de tempo por criativo
  const progressoEtapas = etapasTotal ? Math.round((etapasFeitas / etapasTotal) * 100) : 0; // progresso geral de etapas
  const barra = (n) => '█'.repeat(n);// barra de progresso simples

  console.clear();
  console.log(S.titulo('Estatísticas') + '\n');
  console.log(`Criativos: ${total}`);
  console.log(`Tempo total: ${tempoTotal} min (média ${mediaTempo} min/criativo)`);
  console.log(`Progresso geral de etapas: ${progressoEtapas}%\n`);
  console.log(`Status:
  planejando   ${porStatus.planejando} ${chalk.yellow(barra(porStatus.planejando))}
  em_andamento ${porStatus.em_andamento} ${chalk.cyan(barra(porStatus.em_andamento))}
  concluido    ${porStatus.concluido} ${chalk.green(barra(porStatus.concluido))}\n`);
  await input({ message: 'Enter para voltar' });
}

// ====================== Remover criativo ========================
async function removerCriativo() {
  if (criativos.length === 0) { mensagem = S.aviso('Não há criativos para remover.'); return; }

  const ids = await checkboxFixo({// checkbox para múltipla escolha
    message: 'Selecione criativos para remover (Espaço marca, Enter confirma):',// instruções personalizadas
    choices: criativos.map(c => ({ name: `#${c.id} ${c.nome}`, value: c.id })), 
    instructions: false,
  });
  if (!ids || ids.length === 0) { mensagem = S.aviso('Nada selecionado.'); return; }// se nada selecionado, avisa e sai

  const confirm = await selectFixo({
    message: `Confirmar remoção de ${ids.length} item(ns)?`,
    choices: [
      { name: 'Não', value: 'n' },
      { name: 'Sim, remover', value: 's' },
    ],
  });
  if (confirm !== 's') { mensagem = S.aviso('Remoção cancelada.'); return; }

  criativos = criativos.filter(c => !ids.includes(c.id));
  mensagem = S.ok('Criativos removidos.');
}

// ======================= Loop principal ========================
async function start() {// função principal 
  await carregarCriativos();// carrega os dados do arquivo
  await backupAutomatico(); // faz backup automático ao iniciar apenas 1 por vez

  while (true) { 
    banner();
    await salvarCriativos();// salva os dados a cada ação

    // ======================= Menu principal ========================

    const opcao = await selectFixo({
      message: 'Menu >',
      choices: [
        { name: 'Cadastrar criativo', value: 'cad' },
        { name: 'Etapas', value: 'etp' },
        { name: 'Inspirações', value: 'insp' },
        { name: 'Tempo', value: 'tmp' },
        { name: 'Listar/Filtrar criativos', value: 'list' },
        { name: 'Buscar', value: 'busca' },
        { name: 'Estatísticas', value: 'stats' },
        { name: 'Exportar CSV', value: 'csv' },
        { name: 'Galeria (concluídos)', value: 'gal' },
        { name: 'Remover criativos', value: 'del' },
        { name: 'Sair', value: 'bye' },
      ],
    });

    switch (opcao) { // executa a ação escolhida
      case 'cad':   await cadastrarCriativo();        break;
      case 'etp':   await gerenciarEtapas();          break;
      case 'insp':  await gerenciarInspiracoes();     break;
      case 'tmp':   await registrarTempo();           break;
      case 'list':  await listarOuFiltrarCriativos(); break;
      case 'busca': await buscarCriativos();          break;
      case 'stats': await verEstatisticas();          break;
      case 'csv':   await exportarCSV();              break;
      case 'gal':   await verGaleria();               break;
      case 'del':   await removerCriativo();          break;
      case 'bye':
        console.log('\n-----------------------');
        console.log(chalk.bold('Até a próxima!'));
        console.log('-----------------------\n');
        return;
    }
  }
}

start(); // inicia o programa
