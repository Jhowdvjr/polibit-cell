// Painel da equipe. Esconder botões é só conforto: quem garante as permissões é o banco.
(async () => {
const { sb, ligado, STATUS, CARGOS, MARCAS, $, h, campo, entrada, escolha, form, ok, tenta, avisa, perfil, sair, dinheiro, data, quando } = P;
if (!ligado) return location.replace('entrar.html');
const eu = await perfil();
if (!eu) return location.replace('entrar.html');
if (eu.cargo === 'cliente') return location.replace('conta.html');
$('#sair').hidden = false;
$('#sair').onclick = sair;
$('#quem').textContent = `${eu.nome} (${CARGOS[eu.cargo]})`;

const balcao = ['atendente', 'gerente', 'administrador'].includes(eu.cargo);
const gestao = ['gerente', 'administrador'].includes(eu.cargo);
const opcoes = (lista, rotulo, vazio) => Object.fromEntries([...(vazio ? [['', vazio]] : []), ...lista.map((x) => [x.id, rotulo(x)])]);
const numero = (v) => (v === '' || v === undefined ? null : Number(v));
const botao = (texto, props = {}) => h('button', { class: 'bt', ...props }, texto);
const voltar = (f) => h('p', {}, botao('Voltar', { type: 'button', class: 'bt bt2', onclick: () => tenta(null, f) }));
const semAviso = 'Não anote a senha de desbloqueio do celular.';
const hojeSP = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' });
const encerrada = (o) => ['entregue', 'cancelado'].includes(o.status);
const TIPOS = ['Tela', 'Bateria', 'Conector de carga', 'Mais de um', 'Outro'];
// garantia de 90 dias, contados da primeira entrega; reabrir a ordem não renova
const GARANTIA_DIAS = 90;
function garantia(o) {
  if (!o.primeira_entrega_em || o.status === 'cancelado') return '';
  const fim = new Date(new Date(o.primeira_entrega_em).toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' }) + 'T12:00Z');
  fim.setUTCDate(fim.getUTCDate() + GARANTIA_DIAS);
  const dia = fim.toISOString().slice(0, 10);
  return dia < hojeSP() ? `Garantia vencida em ${data(dia)}.` : `Garantia até ${data(dia)}.`;
}

// ===== Listas em páginas =====
const POR_PAGINA = 20;
async function pagina(consulta, estado) {
  const pede = () => consulta().range(estado.pag * POR_PAGINA, (estado.pag + 1) * POR_PAGINA - 1);
  let r = await pede();
  // a página deixou de existir (a lista encolheu): volta para a primeira
  if (estado.pag && (r.error?.code === 'PGRST103' || r.data?.length === 0)) { estado.pag = 0; r = await pede(); }
  return { linhas: await ok(r), total: r.count };
}
function paginas(estado, total, recarrega) {
  const ultima = Math.max(Math.ceil(total / POR_PAGINA), 1) - 1;
  const vai = (texto, n) => botao(texto, { type: 'button', class: 'bt bt2', onclick: (ev) => tenta(ev.target, async () => { estado.pag = n; await recarrega(); }) });
  return ultima > 0 && h('p', { class: 'paginas' },
    estado.pag > 0 && vai('Anterior', estado.pag - 1),
    h('span', { class: 'suave' }, `Página ${estado.pag + 1} de ${ultima + 1} (${total})`),
    estado.pag < ultima && vai('Próxima', estado.pag + 1));
}

const abas = [['Início', inicio], ['Ordens', listaOrdens], balcao && ['Agendamentos', listaAgendamentos], balcao && ['Estoque', listaPecas], balcao && ['Clientes', listaClientes], gestao && ['Relatórios', relatorios], eu.cargo === 'administrador' && ['Funcionários', funcionarios]].filter(Boolean);
const miolo = h('div');
const barra = h('nav', { class: 'abas', role: 'tablist' }, abas.map(([nome, f], i) =>
  botao(nome, {
    type: 'button', class: 'bt bt2', role: 'tab', 'aria-selected': String(i === 0),
    onclick: (ev) => { [...barra.children].forEach((b) => b.setAttribute('aria-selected', b === ev.target)); tenta(null, f); },
  })));
$('#tela').replaceChildren(barra, miolo);
const mostra = (...el) => miolo.replaceChildren(...el.filter(Boolean));
const marcaAba = (nome) => [...barra.children].forEach((b) => b.setAttribute('aria-selected', String(b.textContent === nome)));

// ===== Início =====
async function inicio() {
  const [resumo, novos, baixas] = await Promise.all([ok(sb.rpc('resumo_ordens')),
    balcao ? total(sb.from('agendamentos').select('id', { count: 'exact', head: true }).eq('status', 'novo')) : 0,
    balcao ? total(sb.from('pecas').select('id', { count: 'exact', head: true }).eq('ativo', true).eq('no_minimo', true)) : 0]);
  if (balcao) apagaFotosVencidas().catch(() => {}); // faxina: se falhar, tenta na próxima vez
  const de = (status) => Number(resumo.find((r) => r.status === status)?.total ?? 0);
  const soma = (c) => resumo.reduce((t, r) => t + Number(r[c]), 0);
  const conta = (rotulo, n, status, classe = '') => h('button', {
    type: 'button', class: 'conta ' + (n ? classe : ''),
    onclick: () => tenta(null, async () => { Object.assign(filtros, { busca: '', tecnico: '', status, pag: 0 }); await listaOrdens(); }),
  }, h('strong', {}, String(n)), ' ', h('span', {}, rotulo));
  const vai = (rotulo, n, classe, destino) => h('button', { type: 'button', class: 'conta ' + (n ? classe : ''), onclick: () => tenta(null, destino) },
    h('strong', {}, String(n)), ' ', h('span', {}, rotulo));
  marcaAba('Início');
  mostra(h('h1', {}, 'Início'),
    balcao && h('div', { class: 'contas' }, vai('Agendamentos novos', novos, 'hoje', listaAgendamentos), vai('Peças no mínimo', baixas, 'atrasada', () => { Object.assign(filtrosPecas, { busca: '', baixas: true, pag: 0 }); return listaPecas(); })),
    h('div', { class: 'contas' }, conta('Atrasadas', soma('atrasadas'), 'atrasadas', 'atrasada'), conta('Vencem hoje', soma('vencem_hoje'), 'hoje', 'hoje')),
    h('h2', {}, 'Ordens por status'),
    h('div', { class: 'contas' }, Object.entries(STATUS).map(([k, v]) => conta(v, de(k), k))));
}

// só a contagem, sem trazer as linhas
async function total(consulta) {
  const r = await consulta;
  await ok(r);
  return r.count;
}

// ===== Ordens =====
const filtros = { busca: '', tecnico: '', status: '', pag: 0 };

async function equipeTecnica() {
  return balcao ? ok(sb.rpc('tecnicos')) : [];
}

const colunasOrdem = `*, aparelhos(marca, modelo)${balcao ? ', clientes(nome, telefone)' : ''}${gestao ? ', ordem_custos(custo_peca)' : ''}`;

// o técnico não lê a tabela de clientes: nome e telefone vêm de uma função própria
async function comContatos(ordens) {
  if (balcao) return ordens;
  const contatos = await ok(sb.rpc('contatos_das_minhas_ordens'));
  return ordens.map((o) => ({ ...o, clientes: contatos.find((c) => c.ordem_id === o.id) }));
}

function consultaOrdens() {
  let q = sb.rpc('buscar_ordens', { busca: filtros.busca }, { count: 'exact' }).select(colunasOrdem).order('numero', { ascending: false });
  if (['atrasadas', 'hoje'].includes(filtros.status)) {
    q = q.not('status', 'in', '(entregue,cancelado,pronto)');
    q = filtros.status === 'hoje' ? q.eq('prazo', hojeSP()) : q.lt('prazo', hojeSP());
  } else if (filtros.status && filtros.status !== 'todas') q = q.eq('status', filtros.status);
  // sem busca, as encerradas ficam escondidas; quem busca quer achar também as antigas
  else if (!filtros.status && !filtros.busca) q = q.not('status', 'in', '(entregue,cancelado)');
  if (filtros.tecnico === 'nenhum') q = q.is('tecnico_id', null);
  else if (filtros.tecnico) q = q.eq('tecnico_id', filtros.tecnico);
  return q;
}

// pronto não conta como atrasado: o conserto foi feito, falta o cliente buscar
const situacaoPrazo = (o) => (!o.prazo || encerrada(o) || o.status === 'pronto' ? '' : o.prazo < hojeSP() ? 'atrasada' : o.prazo === hojeSP() ? 'hoje' : '');
const selos = (o) => [
  h('span', { class: 'selo' }, STATUS[o.status]),
  situacaoPrazo(o) === 'atrasada' && h('span', { class: 'selo perigo' }, 'Atrasada'),
  situacaoPrazo(o) === 'hoje' && h('span', { class: 'selo hoje' }, 'Vence hoje'),
  balcao && o.status === 'entregue' && o.valor === null && h('span', { class: 'selo aviso' }, 'Entregue sem valor'),
].filter(Boolean).flatMap((e) => [e, ' ']);

async function listaOrdens() {
  const [{ linhas, total }, tecs] = await Promise.all([pagina(consultaOrdens, filtros), equipeTecnica()]);
  const ordens = await comContatos(linhas);
  const ativo = (id) => tecs.find((t) => t.id === id)?.ativo;
  const semTecnico = (o) => balcao && !encerrada(o) && !ativo(o.tecnico_id);
  marcaAba('Ordens');
  mostra(
    h('h1', {}, 'Ordens de serviço'),
    balcao && h('p', {}, botao('Novo atendimento', { type: 'button', onclick: () => tenta(null, novoAtendimento) })),
    form(async (d) => { Object.assign(filtros, { tecnico: '' }, d, { busca: d.busca.trim(), pag: 0 }); await listaOrdens(); },
      h('div', { class: 'grade' },
        campo('Número, nome ou telefone', entrada('busca', { value: filtros.busca, type: 'search' })),
        balcao && campo('Técnico', escolha('tecnico', { '': 'Todos', nenhum: 'Sem técnico', ...opcoes(tecs, (t) => t.nome) }, filtros.tecnico)),
        campo('Status', escolha('status', { '': 'Em andamento', atrasadas: 'Atrasadas', hoje: 'Vencem hoje', todas: 'Todas', ...STATUS }, filtros.status))),
      h('p', {}, botao('Filtrar', { class: 'bt bt2' }))),
    ...(ordens.length ? ordens.map((o) => h('article', { class: ['cartao', semTecnico(o) && 'alerta', situacaoPrazo(o)].filter(Boolean).join(' ') },
      h('h3', {}, `Ordem ${o.numero}: ${o.clientes?.nome ?? ''}`),
      h('p', {}, selos(o), semTecnico(o) && h('span', { class: 'selo aviso' }, 'Sem técnico')),
      h('p', {}, `${o.aparelhos?.marca} ${o.aparelhos?.modelo}: ${o.defeito}`),
      h('p', { class: 'suave' }, `Valor: ${dinheiro(o.valor)}. Prazo: ${data(o.prazo)}. ${garantia(o)}`),
      botao('Abrir', { type: 'button', class: 'bt bt2', onclick: () => tenta(null, () => abreOrdem(o.id)) })))
      : [h('p', { class: 'suave' }, 'Nenhuma ordem encontrada.')]),
    paginas(filtros, total, listaOrdens));
}

// ===== Aviso por WhatsApp: só abre a conversa com o texto pronto; quem envia é a pessoa =====
function numeroWhats(telefone) {
  const n = String(telefone ?? '').replace(/\D/g, '').replace(/^0+/, '');
  if (n.length === 10 || n.length === 11) return '55' + n;
  return (n.length === 12 || n.length === 13) && n.startsWith('55') ? n : '';
}
function mensagem(o) {
  const valor = o.valor === null ? '' : dinheiro(o.valor);
  const texto = {
    recebido: 'recebemos seu aparelho.',
    em_analise: 'seu aparelho está em análise.',
    aguardando_aprovacao: valor ? `o conserto fica em ${valor}. Podemos fazer?` : 'precisamos da sua aprovação para fazer o conserto.',
    aguardando_peca: 'estamos aguardando a peça chegar.',
    em_conserto: 'seu aparelho está em conserto.',
    pronto: 'seu aparelho está pronto para retirada.' + (valor ? ` Valor: ${valor}.` : ''),
    entregue: 'obrigado pela preferência! Qualquer dúvida, é só chamar.',
    cancelado: 'a ordem foi cancelada. Qualquer dúvida, é só chamar.',
  }[o.status];
  return `Olá, ${o.clientes.nome.split(' ')[0]}! Aqui é da Polibit Cell. Sobre a ordem ${o.numero} (${o.aparelhos.marca} ${o.aparelhos.modelo}): ${texto}`;
}
function avisarWhats(o) {
  const n = numeroWhats(o.clientes?.telefone);
  if (!n) return h('p', { class: 'suave' }, 'Para avisar no WhatsApp, cadastre o telefone com DDD.');
  return h('p', {}, h('a', { class: 'bt bt2', href: `https://wa.me/${n}?text=${encodeURIComponent(mensagem(o))}`, target: '_blank', rel: 'noopener' }, 'Avisar no WhatsApp'));
}

const camposOrdem = (o, tecs) => [
  // obrigatório só na ordem nova: as antigas podem ficar sem tipo
  campo('Tipo de defeito', escolha('tipo_defeito', { '': o.id ? 'Não informado' : 'Escolha', ...Object.fromEntries(TIPOS.map((t) => [t, t])) }, o.tipo_defeito, { required: !o.id })),
  campo('Defeito', h('textarea', { name: 'defeito', required: true, maxlength: 500, rows: 3, value: o.defeito ?? '' })),
  h('div', { class: 'grade' },
    campo('Valor do conserto (R$)', entrada('valor', { type: 'number', min: 0, step: '0.01', value: o.valor })),
    campo('Prazo', entrada('prazo', { type: 'date', value: o.prazo })),
    campo('Técnico', escolha('tecnico_id', { '': 'Sem técnico', ...opcoes(tecs.filter((t) => t.ativo || t.id === o.tecnico_id), (t) => t.nome + (t.ativo ? '' : ' (inativo)')) }, o.tecnico_id)),
    o.id && campo('Status', escolha('status', STATUS, o.status)),
    gestao && campo('Custo da peça (R$)', entrada('custo', { type: 'number', min: 0, step: '0.01', value: o.ordem_custos?.custo_peca }))),
];
const dadosOrdem = (d) => ({ defeito: d.defeito.trim(), tipo_defeito: d.tipo_defeito || null, valor: numero(d.valor), prazo: d.prazo || null, tecnico_id: d.tecnico_id || null });
// campo deixado em branco apaga o custo que já existia
async function gravaCusto(id, d, antes) {
  if (!gestao) return;
  if (d.custo !== '') await ok(sb.from('ordem_custos').upsert({ ordem_id: id, custo_peca: Number(d.custo) }));
  else if (antes) await ok(sb.from('ordem_custos').delete().eq('ordem_id', id));
}

async function novoAtendimento(ag) {
  const tecs = await equipeTecnica();
  let achados = [], pedido = 0, espera;
  const quem = escolha('cliente_id', { '': 'Cliente novo' }, '');
  const qual = escolha('aparelho_id', { '': 'Aparelho novo' }, '');
  const dica = h('p', { class: 'suave' }, 'Antes de cadastrar, busque: o cliente pode já existir.');
  // fieldset desligado não é validado nem enviado
  const clienteNovo = h('fieldset', {}, h('div', { class: 'grade' },
    campo('Nome', entrada('nome', { required: true, maxlength: 80 })),
    campo('Telefone com DDD', entrada('telefone', { type: 'tel', required: true, maxlength: 20 })),
    campo('E-mail (opcional)', entrada('email', { type: 'email', maxlength: 254 }))));
  const aparelhoNovo = h('fieldset', {}, h('div', { class: 'grade' },
    campo('Marca', escolha('marca', Object.fromEntries(MARCAS.map((m) => [m, m])), MARCAS[0])),
    campo('Modelo', entrada('modelo', { required: true, maxlength: 60 }))));
  const liga = (el, sim) => { el.hidden = el.disabled = !sim; };
  const lista = (sel, pares, valor) => { sel.replaceChildren(...pares.map(([v, t]) => h('option', { value: v }, t))); sel.value = valor; };
  const mudaAparelho = () => liga(aparelhoNovo, !qual.value);
  const mudaCliente = () => {
    const aparelhos = achados.find((c) => c.id === quem.value)?.aparelhos ?? [];
    liga(clienteNovo, !quem.value);
    lista(qual, [['', 'Aparelho novo'], ...aparelhos.map((a) => [a.id, `${a.marca} ${a.modelo}`])], aparelhos[0]?.id ?? '');
    mudaAparelho();
  };
  quem.addEventListener('change', mudaCliente);
  qual.addEventListener('change', mudaAparelho);
  const procura = async (texto) => {
    const vez = ++pedido;
    const r = texto ? await ok(sb.rpc('buscar_clientes', { busca: texto }).select('id, nome, telefone, aparelhos(id, marca, modelo)').order('nome').limit(20)) : [];
    if (vez !== pedido) return; // chegou depois de uma busca mais nova
    const antes = quem.value;
    achados = [...achados.filter((c) => c.id === antes && !r.some((x) => x.id === antes)), ...r];
    lista(quem, [['', 'Cliente novo'], ...achados.map((c) => [c.id, `${c.nome} (${c.telefone})`])], antes);
    dica.textContent = !texto ? 'Antes de cadastrar, busque: o cliente pode já existir.' : r.length ? `${r.length} encontrado(s). Escolha em "Cliente".` : 'Ninguém encontrado: preencha como cliente novo.';
  };
  mudaCliente();

  mostra(voltar(ag ? listaAgendamentos : listaOrdens), h('h1', {}, 'Novo atendimento'),
    form(async (d) => {
      const r = await ok(sb.rpc('novo_atendimento', { dados: d }));
      // a ordem já está gravada: falha no convite só vira aviso
      let convite = '';
      if (!d.cliente_id && d.email?.trim()) {
        convite = await chama({ acao: 'convidar_cliente', id: r.cliente_id }).then(() => ' Convite enviado por e-mail.', (e) => ` O convite não foi enviado (${e.message}); reenvie na aba Clientes.`);
      }
      if (ag) await ok(sb.from('agendamentos').update({ status: 'atendido', ordem_id: r.id }).eq('id', ag.id));
      await abreOrdem(r.id);
      avisa(`Ordem ${r.numero} aberta.` + convite);
    },
    h('h2', {}, 'Cliente'),
    campo('Buscar cliente por nome ou telefone', entrada('procura', {
      type: 'search', autocomplete: 'off',
      oninput: (ev) => { clearTimeout(espera); const texto = ev.target.value.trim(); espera = setTimeout(() => procura(texto).catch((e) => avisa(e.message, true)), 300); },
      onkeydown: (ev) => { if (ev.key === 'Enter') ev.preventDefault(); },
    })),
    dica, campo('Cliente', quem), clienteNovo,
    h('h2', {}, 'Aparelho'), campo('Aparelho', qual), aparelhoNovo,
    h('h2', {}, 'Ordem'), camposOrdem({}, tecs),
    h('p', { class: 'suave' }, semAviso),
    h('p', {}, botao('Abrir ordem'))));
  if (!ag) return;
  // preenche com o que o cliente escreveu no site e procura o cadastro pelo telefone
  const poe = (nome, valor) => { miolo.querySelector(`[name=${nome}]`).value = valor; };
  poe('nome', ag.nome);
  poe('telefone', ag.telefone);
  poe('marca', MARCAS.includes(ag.marca) ? ag.marca : 'Outra');
  poe('modelo', ag.modelo);
  poe('defeito', [ag.defeito, ag.observacao].filter(Boolean).join('. '));
  poe('tipo_defeito', ag.defeito.includes(',') ? 'Mais de um' : TIPOS.includes(ag.defeito) ? ag.defeito : 'Outro');
  poe('procura', ag.telefone);
  await procura(ag.telefone);
}

// ===== Agendamentos pedidos no site =====
const filtrosAg = { status: '', pag: 0 };
const NOMES_AG = { novo: 'Novo', confirmado: 'Confirmado', recusado: 'Recusado', atendido: 'Atendido' };
async function listaAgendamentos() {
  await ok(sb.rpc('limpar_agendamentos')); // apaga os não confirmados com mais de 30 dias
  const { linhas, total: quantos } = await pagina(() => {
    const q = sb.from('agendamentos').select('*', { count: 'exact' }).order('dia').order('hora').order('criado_em');
    return filtrosAg.status === 'todos' ? q : q.in('status', ['novo', 'confirmado']);
  }, filtrosAg);
  const muda = (a, status) => async () => {
    await ok(sb.from('agendamentos').update({ status }).eq('id', a.id));
    await listaAgendamentos();
    avisa(`Agendamento de ${a.nome}: ${NOMES_AG[status].toLowerCase()}.`);
  };
  const confirma = (a) => {
    const n = numeroWhats(a.telefone);
    const texto = `Olá, ${a.nome.split(' ')[0]}! Aqui é da Polibit Cell. Seu horário está confirmado para ${data(a.dia)} às ${a.hora}h.`;
    return n && h('a', { class: 'bt bt2', href: `https://wa.me/${n}?text=${encodeURIComponent(texto)}`, target: '_blank', rel: 'noopener' }, 'Avisar no WhatsApp');
  };
  marcaAba('Agendamentos');
  mostra(h('h1', {}, 'Agendamentos'),
    form(async (d) => { Object.assign(filtrosAg, { status: d.status, pag: 0 }); await listaAgendamentos(); },
      campo('Mostrar', escolha('status', { '': 'Em aberto', todos: 'Todos' }, filtrosAg.status)),
      h('p', {}, botao('Filtrar', { class: 'bt bt2' }))),
    ...(linhas.length ? linhas.map((a) => h('article', { class: 'cartao' },
      h('h3', {}, `${data(a.dia)} às ${a.hora}h: ${a.nome}`),
      h('p', {}, h('span', { class: 'selo' + (a.status === 'novo' ? ' hoje' : '') }, NOMES_AG[a.status])),
      h('p', {}, `${[a.marca, a.modelo].filter(Boolean).join(' ') || 'Aparelho não informado'}: ${a.defeito}`),
      a.observacao && h('p', { class: 'suave' }, a.observacao),
      h('p', { class: 'suave' }, `Telefone ${a.telefone}. Pedido em ${quando(a.criado_em)}.`),
      ['novo', 'confirmado'].includes(a.status) && h('p', { class: 'acoes' },
        a.status === 'novo' && botao('Confirmar', { type: 'button', onclick: (ev) => tenta(ev.target, muda(a, 'confirmado')) }),
        a.status === 'confirmado' && confirma(a),
        botao('Abrir atendimento', { type: 'button', class: 'bt bt2', onclick: () => tenta(null, () => novoAtendimento(a)) }),
        botao('Recusar', { type: 'button', class: 'bt bt2', onclick: (ev) => confirm(`Recusar o horário de ${a.nome}?`) && tenta(ev.target, muda(a, 'recusado')) }))))
      : [h('p', { class: 'suave' }, 'Nenhum agendamento.')]),
    paginas(filtrosAg, quantos, listaAgendamentos));
}

// ===== Estoque de peças =====
const filtrosPecas = { busca: '', baixas: false, pag: 0 };
const NOMES_MOV = { entrada: 'Entrada', saida: 'Saída', ajuste: 'Ajuste', uso: 'Usada na ordem', estorno: 'Devolvida' };
async function listaPecas() {
  const { linhas, total: quantos } = await pagina(() => {
    let q = sb.from('pecas').select('*', { count: 'exact' }).order('nome').order('modelo').order('id');
    // tira os caracteres que têm sentido especial no filtro
    const t = filtrosPecas.busca.replace(/[%*,()\\"]/g, ' ').trim();
    if (t) q = q.or(`nome.ilike.*${t}*,modelo.ilike.*${t}*`);
    if (filtrosPecas.baixas) q = q.eq('no_minimo', true).eq('ativo', true);
    return q;
  }, filtrosPecas);
  marcaAba('Estoque');
  mostra(h('h1', {}, 'Estoque'),
    h('p', {}, botao('Nova peça', { type: 'button', onclick: () => tenta(null, () => abrePeca({})) })),
    form(async (d) => { Object.assign(filtrosPecas, { busca: d.busca.trim(), baixas: !!d.baixas, pag: 0 }); await listaPecas(); },
      campo('Buscar por peça ou modelo', entrada('busca', { type: 'search', value: filtrosPecas.busca })),
      h('p', {}, h('label', {}, entrada('baixas', { type: 'checkbox', checked: filtrosPecas.baixas }), ' Só as que estão no mínimo')),
      h('p', {}, botao('Buscar', { class: 'bt bt2' }))),
    linhas.length ? h('ul', { class: 'lista' }, linhas.map((p) => h('li', {},
      h('span', {}, p.nome, ' ', h('span', { class: 'suave' }, p.modelo)),
      h('span', { class: 'selo' + (p.ativo && p.no_minimo ? ' perigo' : '') }, `${p.quantidade} em estoque`),
      !p.ativo && h('span', { class: 'selo aviso' }, 'Fora de uso'),
      botao('Abrir', { type: 'button', class: 'bt bt2', 'aria-label': `Abrir ${p.nome} ${p.modelo}`, onclick: () => tenta(null, () => abrePeca(p)) }))))
      : h('p', { class: 'suave' }, 'Nenhuma peça encontrada.'),
    paginas(filtrosPecas, quantos, listaPecas));
}

async function abrePeca(p) {
  const [custo, movimentos] = p.id ? await Promise.all([
    gestao ? ok(sb.from('peca_custos').select('custo').eq('peca_id', p.id)) : [],
    ok(sb.from('estoque_movimentos').select('*, ordens(numero)').eq('peca_id', p.id).order('id', { ascending: false }).limit(30)),
  ]) : [[], []];
  const recarrega = async () => abrePeca((await ok(sb.from('pecas').select('*').eq('id', p.id)))[0]);
  mostra(voltar(listaPecas), h('h1', {}, p.id ? p.nome : 'Nova peça'),
    p.id && h('p', {}, h('span', { class: 'selo' + (p.no_minimo ? ' perigo' : '') }, `${p.quantidade} em estoque`)),
    form(async (d) => {
      const linha = { nome: d.nome.trim(), modelo: d.modelo.trim(), minimo: Number(d.minimo), ativo: d.ativo === 'sim' };
      const [salva] = await ok(p.id ? sb.from('pecas').update(linha).eq('id', p.id).select() : sb.from('pecas').insert(linha).select());
      if (gestao && d.custo !== '') await ok(sb.from('peca_custos').upsert({ peca_id: salva.id, custo: Number(d.custo) }));
      else if (gestao && custo.length) await ok(sb.from('peca_custos').delete().eq('peca_id', salva.id));
      await abrePeca(salva);
      avisa('Peça salva.');
    },
    h('div', { class: 'grade' },
      campo('Peça', entrada('nome', { required: true, maxlength: 80, value: p.nome })),
      campo('Modelo compatível', entrada('modelo', { maxlength: 80, value: p.modelo })),
      campo('Avisar quando chegar a', entrada('minimo', { type: 'number', min: 0, step: 1, required: true, value: p.minimo ?? 1 })),
      campo('Situação', escolha('ativo', { sim: 'Em uso', nao: 'Fora de uso' }, p.ativo === false ? 'nao' : 'sim')),
      gestao && campo('Custo unitário (R$)', entrada('custo', { type: 'number', min: 0, step: '0.01', value: custo[0]?.custo }))),
    h('p', {}, botao('Salvar peça'))),
    p.id && h('h2', {}, 'Entrada, saída ou contagem'),
    p.id && form(async (d) => {
      await ok(sb.rpc('movimentar_estoque', { peca: p.id, tipo: d.tipo, qtd: Number(d.qtd), motivo: d.motivo }));
      await recarrega();
      avisa('Estoque atualizado.');
    },
    h('div', { class: 'grade' },
      campo('Tipo', escolha('tipo', { entrada: 'Entrada (compra)', saida: 'Saída (perda, defeito)', ajuste: 'Contagem (total na prateleira)' }, 'entrada')),
      campo('Quantidade', entrada('qtd', { type: 'number', min: 0, step: 1, required: true })),
      campo('Motivo (opcional)', entrada('motivo', { maxlength: 200 }))),
    h('p', {}, botao('Registrar'))),
    p.id && h('h2', {}, 'Movimentos'),
    p.id && h('ul', { class: 'lista' }, movimentos.map((m) => h('li', {},
      h('span', {}, `${NOMES_MOV[m.tipo]}${m.ordens ? ' ' + m.ordens.numero : ''}: ${m.quantidade > 0 ? '+' : ''}${m.quantidade}${m.motivo ? ' (' + m.motivo + ')' : ''}`),
      h('span', { class: 'suave' }, `${m.autor_nome}, ${quando(m.criado_em)}`)))));
}

async function secaoPecas(o) {
  const [movimentos, pecas] = await Promise.all([
    ok(sb.from('estoque_movimentos').select('*, pecas(nome, modelo)').eq('ordem_id', o.id).order('id')),
    ok(sb.from('pecas').select('id, nome, modelo, quantidade').eq('ativo', true).gt('quantidade', 0).order('nome').limit(500)),
  ]);
  const devolvidos = new Set(movimentos.map((m) => m.estorna));
  const usos = movimentos.filter((m) => m.tipo === 'uso' && !devolvidos.has(m.id));
  const pode = o.status !== 'cancelado' && (balcao || o.status !== 'entregue');
  return [h('h2', {}, 'Peças usadas'),
    usos.length ? h('ul', { class: 'lista' }, usos.map((m) => h('li', {},
      h('span', {}, `${-m.quantidade} x ${m.pecas?.nome} ${m.pecas?.modelo}`),
      pode && botao('Devolver ao estoque', { type: 'button', class: 'bt bt2', onclick: (ev) => confirm('Devolver essa peça ao estoque?') && tenta(ev.target, async () => {
        await ok(sb.rpc('estornar_uso', { movimento: m.id }));
        await abreOrdem(o.id);
        avisa('Peça devolvida ao estoque.');
      }) })))) : h('p', { class: 'suave' }, 'Nenhuma peça lançada.'),
    pode && pecas.length > 0 && form(async (d) => {
      await ok(sb.rpc('usar_peca', { ordem: o.id, peca: d.peca, qtd: Number(d.qtd) }));
      await abreOrdem(o.id);
      avisa('Peça lançada e baixada do estoque.');
    },
    h('div', { class: 'grade' },
      campo('Peça', escolha('peca', { '': 'Escolha', ...opcoes(pecas, (p) => `${p.nome} ${p.modelo} (${p.quantidade})`) }, '', { required: true })),
      campo('Quantidade', entrada('qtd', { type: 'number', min: 1, step: 1, required: true, value: 1 }))),
    h('p', {}, botao('Lançar peça', { class: 'bt bt2' })))].filter(Boolean);
}

// ===== Fotos na entrada =====
const fotosDe = () => sb.storage.from('fotos-entrada');
// reduz no próprio aparelho; redesenhar a imagem também descarta a localização e os outros dados do arquivo
async function reduz(arquivo) {
  const imagem = await createImageBitmap(arquivo).catch(() => { throw new Error('Não foi possível ler essa foto. Tire em JPG.'); });
  const k = Math.min(1, 1600 / Math.max(imagem.width, imagem.height));
  const tela = h('canvas', { width: Math.round(imagem.width * k), height: Math.round(imagem.height * k) });
  tela.getContext('2d').drawImage(imagem, 0, 0, tela.width, tela.height);
  return new Promise((pronto) => tela.toBlob(pronto, 'image/jpeg', 0.8));
}
async function apagaFotosVencidas() {
  const vencidas = await ok(sb.rpc('fotos_vencidas'));
  if (vencidas.length) await ok(fotosDe().remove(vencidas));
}
async function secaoFotos(o) {
  const arquivos = await ok(fotosDe().list(o.id));
  const caminhos = arquivos.map((a) => `${o.id}/${a.name}`);
  const links = caminhos.length ? await ok(fotosDe().createSignedUrls(caminhos, 600)) : []; // o link vale 10 minutos
  return [h('h2', {}, 'Fotos na entrada'),
    links.length ? h('div', { class: 'fotos' }, links.map((f, i) => h('figure', {},
      h('a', { href: f.signedUrl, target: '_blank', rel: 'noopener' }, h('img', { src: f.signedUrl, alt: `Foto ${i + 1} do aparelho` })),
      balcao && botao('Apagar', { type: 'button', class: 'bt bt2', 'aria-label': `Apagar foto ${i + 1}`, onclick: (ev) => confirm('Apagar essa foto? Não dá para desfazer.') && tenta(ev.target, async () => {
        await ok(fotosDe().remove([caminhos[i]]));
        await abreOrdem(o.id);
        avisa('Foto apagada.');
      }) })))) : h('p', { class: 'suave' }, 'Nenhuma foto.'),
    form(async (d, f) => {
      const escolhidas = [...f.querySelector('[type=file]').files].slice(0, 6);
      for (const arquivo of escolhidas) {
        await ok(fotosDe().upload(`${o.id}/${crypto.randomUUID()}.jpg`, await reduz(arquivo), { contentType: 'image/jpeg' }));
      }
      await abreOrdem(o.id);
      avisa(`${escolhidas.length} foto(s) enviada(s).`);
    },
    campo('Adicionar fotos (até 6 por vez)', entrada('foto', { type: 'file', accept: 'image/*', multiple: true, required: true })),
    h('p', { class: 'suave' }, 'Fotografe só o aparelho. Não fotografe a tela ligada com conversas, fotos ou senhas.'),
    h('p', {}, botao('Enviar fotos', { class: 'bt bt2' })))];
}

// ===== Comprovante de entrada: sem custo, observações internas nem nome do técnico =====
function comprovante(o) {
  const linha = (k, v) => [h('dt', {}, k), h('dd', {}, v)];
  mostra(h('p', { class: 'nao-imprime' },
      botao('Voltar', { type: 'button', class: 'bt bt2', onclick: () => tenta(null, () => abreOrdem(o.id)) }), ' ',
      botao('Imprimir', { type: 'button', onclick: () => window.print() })),
    h('article', { class: 'comprovante' },
      h('h1', {}, 'Polibit Cell'),
      h('p', {}, 'Rua Expedito de Oliveira Santos, 1381, Parque Santo Antônio, São Paulo, SP. Telefone (11) 96789-2909.'),
      h('h2', {}, `Comprovante de entrada: ordem ${o.numero}`),
      h('dl', {},
        linha('Entrada', quando(o.criado_em)),
        linha('Cliente', o.clientes?.nome),
        linha('Telefone', o.clientes?.telefone),
        linha('Aparelho', `${o.aparelhos?.marca} ${o.aparelhos?.modelo}`),
        linha('Defeito informado', o.defeito),
        linha('Valor do conserto', dinheiro(o.valor)),
        linha('Prazo', data(o.prazo))),
      h('p', {}, 'Garantia de 90 dias, contados da entrega.'),
      h('p', { class: 'assinatura' }, 'Assinatura do cliente'),
      h('p', { class: 'assinatura' }, 'Assinatura da loja')));
}

const NOMES_CAMPO = { status: 'Status', valor: 'Valor', prazo: 'Prazo', defeito: 'Defeito', tecnico: 'Técnico', custo_peca: 'Custo da peça' };

async function abreOrdem(id) {
  const [ordens, tecs, notas, historico] = await Promise.all([
    ok(sb.from('ordens').select(colunasOrdem).eq('id', id)).then(comContatos), equipeTecnica(),
    ok(sb.from('ordem_notas').select('*').eq('ordem_id', id).order('id')),
    ok(sb.from('ordem_historico').select('*').eq('ordem_id', id).order('id', { ascending: false })),
  ]);
  const [o] = ordens;
  if (!o) return listaOrdens();
  const [pecas, fotos] = await Promise.all([secaoPecas(o), secaoFotos(o)]);
  const texto = (c, v) => (v === null ? 'vazio' : c === 'status' ? STATUS[v] : c === 'prazo' ? data(v) : ['valor', 'custo_peca'].includes(c) ? dinheiro(v) : v);
  const resumo = `${o.clientes?.nome}, ${o.clientes?.telefone}. ${o.aparelhos?.marca} ${o.aparelhos?.modelo}.`;

  const edicao = balcao
    ? form(async (d) => {
        if (d.status === 'entregue' && d.valor === '' && !confirm('Entregar sem valor? Essa ordem não entra no faturamento.')) return;
        await ok(sb.from('ordens').update({ ...dadosOrdem(d), status: d.status }).eq('id', id));
        await gravaCusto(id, d, o.ordem_custos);
        await abreOrdem(id);
        avisa('Ordem salva.');
      }, camposOrdem(o, tecs), h('p', {}, botao('Salvar')))
    : h('div', {},
        h('p', {}, o.defeito),
        h('p', {}, `Valor: ${dinheiro(o.valor)}. Prazo: ${data(o.prazo)}.`),
        ['entregue', 'cancelado'].includes(o.status)
          ? h('p', {}, h('span', { class: 'selo' }, STATUS[o.status]))
          : form(async (d) => {
              await ok(sb.rpc('mudar_status', { ordem: id, novo: d.status }));
              await abreOrdem(id);
              avisa('Status atualizado.');
            },
            campo('Status', escolha('status', Object.fromEntries(Object.entries(STATUS).filter(([k]) => !['recebido', 'entregue', 'cancelado'].includes(k))), o.status, { required: true })),
            h('p', {}, botao('Atualizar status'))));

  mostra(voltar(listaOrdens), h('h1', {}, `Ordem ${o.numero}`), h('p', {}, resumo), h('p', {}, selos(o)), garantia(o) && h('p', {}, h('strong', {}, garantia(o))),
    balcao && h('p', {}, botao('Comprovante de entrada', { type: 'button', class: 'bt bt2', onclick: () => comprovante(o) })),
    balcao && avisarWhats(o), edicao, ...pecas, ...fotos,
    h('h2', {}, 'Observações internas'),
    h('ul', { class: 'lista' }, notas.map((n) => h('li', {}, h('span', {}, n.texto), h('span', { class: 'suave' }, `${n.autor_nome}, ${quando(n.criado_em)}`)))),
    form(async (d) => {
      await ok(sb.from('ordem_notas').insert({ ordem_id: id, texto: d.texto.trim() }));
      await abreOrdem(id);
    },
    campo('Nova observação', h('textarea', { name: 'texto', required: true, maxlength: 1000, rows: 2 })),
    h('p', { class: 'suave' }, 'O cliente não vê. ' + semAviso),
    h('p', {}, botao('Anotar'))),
    h('h2', {}, 'Histórico'),
    h('ul', { class: 'lista' }, historico.map((x) => h('li', {},
      h('span', {}, `${NOMES_CAMPO[x.campo]}: ${texto(x.campo, x.de)} → ${texto(x.campo, x.para)}`),
      h('span', { class: 'suave' }, `${x.autor_nome}, ${quando(x.criado_em)}`)))));
}

// ===== Clientes =====
const filtrosClientes = { busca: '', pag: 0 };
async function listaClientes() {
  const { linhas, total } = await pagina(() => sb.rpc('buscar_clientes', { busca: filtrosClientes.busca }, { count: 'exact' }).select('*').order('nome').order('id'), filtrosClientes);
  mostra(h('h1', {}, 'Clientes'),
    h('p', {}, botao('Novo cliente', { type: 'button', onclick: () => tenta(null, () => editaCliente({})) })),
    form(async (d) => { Object.assign(filtrosClientes, { busca: d.busca.trim(), pag: 0 }); await listaClientes(); },
      campo('Buscar por nome ou telefone', entrada('busca', { type: 'search', value: filtrosClientes.busca })),
      h('p', {}, botao('Buscar', { class: 'bt bt2' }))),
    linhas.length ? h('ul', { class: 'lista' }, linhas.map((c) => h('li', {},
      h('span', {}, c.nome, ' ', h('span', { class: 'suave' }, c.telefone)),
      botao('Abrir', { type: 'button', class: 'bt bt2', onclick: () => tenta(null, () => editaCliente(c)) }))))
      : h('p', { class: 'suave' }, 'Nenhum cliente encontrado.'),
    paginas(filtrosClientes, total, listaClientes));
}

async function editaCliente(c) {
  const aparelhos = c.id ? await ok(sb.from('aparelhos').select('*').eq('cliente_id', c.id).order('criado_em')) : [];
  mostra(voltar(listaClientes), h('h1', {}, c.id ? c.nome : 'Novo cliente'),
    form(async (d) => {
      const linha = { nome: d.nome.trim(), telefone: d.telefone.trim(), email: d.email.trim().toLowerCase() || null };
      // cadastro único: se o e-mail já é de outro cadastro, usa o que existe
      if (linha.email) {
        const [outro] = await ok(sb.from('clientes').select('*').eq('email', linha.email));
        if (outro && outro.id !== c.id) {
          if (!c.id) { await editaCliente(outro); avisa('Esse e-mail já estava cadastrado. Este é o cadastro dele.'); return; }
          if (c.usuario_id || !outro.usuario_id) throw new Error('Esse e-mail é de outro cliente: ' + outro.nome + '.');
          if (!confirm(`Esse e-mail é da conta de "${outro.nome}". Unir com o cadastro "${c.nome}"? Não dá para desfazer.`)) return;
          await ok(sb.from('clientes').update({ nome: linha.nome, telefone: linha.telefone }).eq('id', c.id));
          await ok(sb.rpc('unir_clientes', { balcao: c.id, conta: outro.id }));
          await editaCliente({ ...c, ...linha, usuario_id: outro.usuario_id });
          avisa('Cadastros unidos.');
          return;
        }
      }
      const [salvo] = await ok(c.id ? sb.from('clientes').update(linha).eq('id', c.id).select() : sb.from('clientes').insert(linha).select());
      await editaCliente(salvo);
      // e-mail novo sem conta: manda o convite
      if (salvo.email && !salvo.usuario_id && salvo.email !== c.email) {
        await chama({ acao: 'convidar_cliente', id: salvo.id });
        avisa('Cliente salvo. Convite enviado para ' + salvo.email + '.');
      } else avisa('Cliente salvo.');
    },
    h('div', { class: 'grade' },
      campo('Nome', entrada('nome', { required: true, maxlength: 80, value: c.nome })),
      campo('Telefone', entrada('telefone', { type: 'tel', required: true, maxlength: 20, value: c.telefone })),
      campo('E-mail (para o cliente ter acesso)', entrada('email', { type: 'email', maxlength: 254, value: c.email }))),
    h('p', { class: 'suave' }, c.usuario_id ? 'Este cliente tem conta no site.' : 'Com e-mail, o cliente recebe um convite para criar a senha e ver as ordens. Confira a digitação.'),
    h('p', {}, botao('Salvar cliente'))),
    c.id && c.email && !c.usuario_id && h('p', {}, botao('Reenviar convite', {
      type: 'button', class: 'bt bt2',
      onclick: (ev) => tenta(ev.target, async () => { await chama({ acao: 'convidar_cliente', id: c.id }); avisa('Convite enviado.'); }),
    })),
    c.id && h('h2', {}, 'Aparelhos'),
    c.id && h('ul', { class: 'lista' }, aparelhos.map((a) => h('li', {},
      h('span', {}, `${a.marca} ${a.modelo}`),
      botao('Editar', { type: 'button', class: 'bt bt2', 'aria-label': `Editar ${a.marca} ${a.modelo}`, onclick: () => tenta(null, () => editaAparelho(c, a)) }),
      botao('Remover', {
        type: 'button', class: 'bt bt2', 'aria-label': `Remover ${a.marca} ${a.modelo}`,
        onclick: (ev) => confirm(`Remover o aparelho ${a.marca} ${a.modelo}?`) && tenta(ev.target, async () => {
          await ok(sb.from('aparelhos').delete().eq('id', a.id)); // o banco recusa se estiver em uma ordem
          await editaCliente(c);
          avisa('Aparelho removido.');
        }),
      })))),
    c.id && form(async (d) => {
      await ok(sb.from('aparelhos').insert({ cliente_id: c.id, marca: d.marca, modelo: d.modelo.trim() }));
      await editaCliente(c);
    },
    camposAparelho({}),
    h('p', {}, botao('Adicionar aparelho'))));
}

const camposAparelho = (a) => h('div', { class: 'grade' },
  campo('Marca', escolha('marca', Object.fromEntries(MARCAS.map((m) => [m, m])), a.marca ?? MARCAS[0])),
  campo('Modelo', entrada('modelo', { required: true, maxlength: 60, value: a.modelo })));

function editaAparelho(c, a) {
  mostra(h('p', {}, botao('Voltar', { type: 'button', class: 'bt bt2', onclick: () => tenta(null, () => editaCliente(c)) })),
    h('h1', {}, 'Editar aparelho'),
    h('p', { class: 'suave' }, 'A correção vale também para as ordens já abertas com este aparelho. Se for outro celular, adicione um novo.'),
    form(async (d) => {
      await ok(sb.from('aparelhos').update({ marca: d.marca, modelo: d.modelo.trim() }).eq('id', a.id));
      await editaCliente(c);
      avisa('Aparelho salvo.');
    }, camposAparelho(a), h('p', {}, botao('Salvar aparelho'))));
}

// ===== Relatórios =====
async function relatorios() {
  const hoje = hojeSP();
  const saida = h('div');
  const gera = async (d) => {
    const periodo = { inicio: d.inicio, fim: d.fim };
    const [[r], grupos] = await Promise.all([ok(sb.rpc('relatorio', periodo)), ok(sb.rpc('relatorio_detalhado', periodo))]);
    const tabela = (titulo, grupo) => [h('h2', {}, titulo), h('ul', { class: 'lista' }, grupos.filter((g) => g.grupo === grupo).map((g) => h('li', {},
      h('span', {}, g.nome, ' ', h('span', { class: 'suave' }, `${g.entregues} entregue(s)` + (Number(g.sem_custo) ? `, ${g.sem_custo} sem custo` : ''))),
      h('span', {}, `Faturamento ${dinheiro(g.faturamento)}, margem ${dinheiro(g.margem)}`))))];
    saida.replaceChildren(h('ul', { class: 'lista' }, [
      ['Ordens recebidas', r.abertas], ['Ordens entregues', r.entregues], ['Faturamento', dinheiro(r.faturamento)],
      ['Custo de peças', dinheiro(r.custo)], ['Margem sobre peças', dinheiro(r.lucro)],
    ].map(([k, v]) => h('li', {}, h('span', {}, k), h('strong', {}, String(v))))),
    r.sem_custo > 0 && h('p', { class: 'selo aviso' }, `${r.sem_custo} entregue(s) sem custo informado: a margem está maior que a real.`) || '',
    ...(grupos.length ? [...tabela('Por técnico', 'tecnico'), ...tabela('Por tipo de defeito', 'defeito'),
      h('p', {}, botao('Exportar CSV', { type: 'button', class: 'bt bt2', onclick: () => baixaCSV(periodo, grupos) }))]
      : [h('p', { class: 'suave' }, 'Nenhuma entrega no período.')]));
  };
  const primeiro = hoje.slice(0, 8) + '01';
  mostra(h('h1', {}, 'Relatórios'),
    form(gera, h('div', { class: 'grade' },
      campo('De', entrada('inicio', { type: 'date', required: true, value: primeiro })),
      campo('Até', entrada('fim', { type: 'date', required: true, value: hoje }))),
      h('p', {}, botao('Gerar'))),
    saida);
  await gera({ inicio: primeiro, fim: hoje });
}

// separador ";" e vírgula decimal: abre direto no Excel em português
function celula(v) {
  let t = String(v);
  if (/^[=+\-@\t\r]/.test(t)) t = "'" + t; // texto digitado não pode virar fórmula na planilha
  return `"${t.replaceAll('"', '""')}"`;
}
function baixaCSV({ inicio, fim }, grupos) {
  const reais = (v) => `"${Number(v).toFixed(2).replace('.', ',')}"`; // número: pode ser negativo
  const linhas = [['De', 'Até', 'Agrupado por', 'Nome', 'Ordens entregues', 'Faturamento', 'Custo de peças', 'Margem sobre peças', 'Sem custo informado'].map(celula),
    ...grupos.map((g) => [celula(inicio), celula(fim), celula(g.grupo === 'tecnico' ? 'Técnico' : 'Tipo de defeito'), celula(g.nome),
      g.entregues, reais(g.faturamento), reais(g.custo), reais(g.margem), g.sem_custo])];
  // o BOM faz o Excel ler os acentos
  const url = URL.createObjectURL(new Blob(['\uFEFF' + linhas.map((l) => l.join(';')).join('\r\n')], { type: 'text/csv;charset=utf-8' }));
  h('a', { href: url, download: `relatorio-${inicio}-a-${fim}.csv` }).click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// ===== Funcionários (só administrador) =====
async function chama(corpo) {
  const { error } = await sb.functions.invoke('funcionarios', { body: corpo });
  if (!error) return;
  const detalhe = await error.context?.json?.().catch(() => null);
  throw new Error(detalhe?.erro || 'Não foi possível falar com o servidor.');
}

async function funcionarios() {
  const lista = await ok(sb.from('perfis').select('*').neq('cargo', 'cliente').order('nome'));
  const cargos = Object.fromEntries(Object.entries(CARGOS).filter(([k]) => k !== 'cliente'));
  const linha = (f) => {
    const proprio = f.id === eu.id;
    return h('li', {},
      h('span', {}, f.nome || f.email, ' ', h('span', { class: 'suave' }, f.email), ' ', !f.ativo && h('span', { class: 'selo aviso' }, 'Desativado')),
      escolha('cargo', cargos, f.cargo, {
        disabled: proprio, 'aria-label': 'Cargo de ' + f.nome,
        onchange: (ev) => tenta(ev.target, async () => {
          try { await chama({ acao: 'cargo', id: f.id, cargo: ev.target.value }); } catch (e) { ev.target.value = f.cargo; throw e; }
          await funcionarios();
          avisa('Cargo alterado.');
        }),
      }),
      !proprio && botao(f.ativo ? 'Desativar' : 'Reativar', {
        type: 'button', class: 'bt bt2',
        onclick: (ev) => confirm(`${f.ativo ? 'Desativar' : 'Reativar'} o acesso de ${f.nome}?`) && tenta(ev.target, async () => {
          await chama({ acao: 'ativo', id: f.id, ativo: !f.ativo });
          await funcionarios();
        }),
      }));
  };
  mostra(h('h1', {}, 'Funcionários'),
    h('ul', { class: 'lista' }, lista.map(linha)),
    h('h2', {}, 'Convidar funcionário'),
    form(async (d) => {
      await chama({ acao: 'convidar', ...d });
      await funcionarios();
      avisa('Convite enviado para ' + d.email + '.');
    },
    h('div', { class: 'grade' },
      campo('Nome', entrada('nome', { required: true, maxlength: 80 })),
      campo('E-mail', entrada('email', { type: 'email', required: true, maxlength: 254 })),
      campo('Cargo', escolha('cargo', cargos, 'atendente'))),
    h('p', {}, botao('Enviar convite'))),
    h('h2', {}, 'Promover cliente com conta'),
    form(async (d) => {
      const email = d.email.trim().toLowerCase();
      // procura pelo e-mail da conta, não pelo do cadastro, que o balcão pode editar
      const [p] = await ok(sb.from('perfis').select('id, nome, cargo').eq('email', email));
      if (!p) throw new Error('Não há conta com esse e-mail. Use Convidar funcionário.');
      if (p.cargo !== 'cliente') throw new Error('Essa pessoa já é da equipe. Troque o cargo na lista.');
      // a ligação com o cadastro de cliente só existe depois do e-mail confirmado
      const [c] = await ok(sb.from('clientes').select('id').eq('usuario_id', p.id));
      if (!c) throw new Error('Essa conta ainda não confirmou o e-mail.');
      if (!confirm(`Dar o cargo de ${cargos[d.cargo]} para ${p.nome || email} (${email})?`)) return;
      await chama({ acao: 'cargo', id: p.id, cargo: d.cargo });
      await funcionarios();
      avisa((p.nome || email) + ' agora faz parte da equipe.');
    },
    h('div', { class: 'grade' },
      campo('E-mail da conta', entrada('email', { type: 'email', required: true, maxlength: 254 })),
      campo('Cargo', escolha('cargo', cargos, 'atendente'))),
    h('p', {}, botao('Promover'))));
}

await inicio();
})().catch((e) => P.avisa(e.message, true));
