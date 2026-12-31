// Campos Marca e Modelo com sugestões: os de "Ver preço do meu conserto" (topo) e os do orçamento.
// Usa a lista APARELHOS e o cálculo de preço (registro) do index.html.
(() => {
const NOMES = { Apple: 'Apple (iPhone)' };
const nomeMarca = (m) => NOMES[m] || m;
const MODELOS = Object.entries(APARELHOS).flatMap(([daMarca, linhas]) => Object.entries(linhas).flatMap(([linha, lista]) =>
  lista.split(',').map((x) => {
    const nome = daMarca === 'Samsung' ? 'Galaxy ' + x : x;
    return { marca: daMarca, linha, nome, inteiro: norm(nome), curto: norm(nome.replace(/^(Galaxy|iPhone|Moto|Redmi|Poco|Xiaomi) /, '')) };
  })));

const cMarca = $('#v-marca'), cModelo = $('#v-modelo');
let querida = ''; // marca escolhida pela pessoa; a mostrada pode mudar durante a busca
let modelo = null;
let desenhado = '';

// Busca pelo começo do nome. Com uma letra só, "Galaxy", "Moto" etc. não contam, a não ser que nada mais sirva.
function procura(texto, lista) {
  const achados = peloComeco(texto, lista);
  if (achados.length) return achados;
  const certo = corrige(texto);
  return norm(certo) === norm(texto) ? achados : peloComeco(certo, lista);
}
function peloComeco(texto, lista) {
  const q = norm(texto);
  if (!q) return lista;
  const daLinha = lista.filter((m) => m.linha === linhaDaLetra(q));
  if (daLinha.length) return daLinha;
  const achados = lista.filter((m) => comeca(m.nome, q, m.marca));
  if (achados.length || q.length > 1) return achados;
  return lista.filter((m) => m.inteiro.startsWith(q));
}
// primeiro na marca escolhida; se não houver, nas outras
function sugestoes(texto, marca = querida) {
  if (!marca) return procura(texto, MODELOS);
  const naMarca = procura(texto, MODELOS.filter((m) => m.marca === marca));
  return naMarca.length ? naMarca : procura(texto, MODELOS.filter((m) => m.marca !== marca));
}
// posição do modelo com o nome exatamente igual ao digitado; -1 se não houver, ou se houver mais de um
function nomeExato(texto, lista) {
  let q = norm(texto);
  if (!q) return -1;
  if (!MODELOS.some((m) => comeca(m.nome, q, m.marca))) q = norm(corrige(texto)); // mesma tolerância da busca
  const onde = (formas) => lista.flatMap((m, i) => (formas(m).includes(q) ? [i] : []));
  let achou = onde((m) => [m.inteiro, norm(m.marca + m.nome), norm(nomeAparelho(nomeMarca(m.marca), m.nome))]);
  // sem "Galaxy", "iPhone" ou "Moto" também vale; "Redmi" e "Poco" fazem parte do nome
  if (!achou.length && /[a-z]/.test(q)) achou = onde((m) => [norm(m.nome.replace(/^(Galaxy|iPhone|Moto) /, ''))]); // número solto não é nome
  return achou.length === 1 ? achou[0] : -1;
}
// as sugestões de modelo, iguais nos dois lugares
const opcoesModelo = (texto, marca, escolhe) => sugestoes(texto, marca).map((m) => ({
  m, texto: m.nome, preco: precoDaLista(m), completo: [m.curto, m.inteiro],
  grupo: marca === m.marca ? m.linha : nomeMarca(m.marca) + ', ' + m.linha, escolhe: () => escolhe(m),
}));
function comNaoSei(opcoes, texto, escolhe) {
  const naoSei = { texto: NAO_SEI, classe: 'naosei', escolhe };
  return norm(texto) ? [...opcoes, naoSei] : [naoSei, ...opcoes];
}
function enterNoModelo(texto, opcoes) {
  if (semModelo(texto)) return opcoes.findIndex((o) => !o.m);
  const modelos = opcoes.filter((o) => o.m), i = nomeExato(texto, modelos.map((o) => o.m));
  return i < 0 ? -1 : opcoes.indexOf(modelos[i]);
}
const digitouNaoSei = (texto) => /^\s*n[ãa]o\s*sei/i.test(texto);
function marcasQueComecam(texto) {
  const q = norm(texto);
  return Object.keys(APARELHOS).filter((m) => norm(nomeMarca(m)).startsWith(q) || (m === 'Apple' && 'iphone'.startsWith(q)));
}

function elemento(tag, texto) {
  const e = document.createElement(tag);
  e.textContent = texto;
  return e;
}
// preço do modelo escolhido, só das peças marcadas (sem marcar nada, não mostra preço)
function desenhaPreco() {
  const caixa = $('#v-preco'), p = pecas(), quer = (x) => p.includes(x);
  const r = modelo.naoSei ? {} : registro(modelo.marca, modelo.nome);
  const linhas = [];
  if (!modelo.naoSei && quer('Tela')) {
    if (r.boa) linhas.push([OPCAO.boa[0], r.boa]);
    if (r.top) linhas.push([OPCAO.top[0], r.top]);
    if (!r.boa && !r.top) linhas.push(['Tela', 0]);
  }
  if (!modelo.naoSei && quer('Conector de carga')) linhas.push(['Conector de carga', r.conector || 0]);
  if (!modelo.naoSei && quer('Bateria')) linhas.push(['Bateria', 0]);

  const telas = r.boa && r.top && quer('Tela');
  const chave = JSON.stringify([modelo.marca, modelo.nome, linhas]);
  if (chave === desenhado) return; // evita redesenhar (e o leitor de tela repetir) sem mudança
  desenhado = chave;

  // o modelo daqui volta para o formulário, caso tenha sido trocado lá embaixo
  const pedir = elemento('button', 'Continuar');
  pedir.type = 'button';
  pedir.className = 'bt';
  pedir.onclick = () => { paraFormulario(); trocaModo('orc'); $('#pedido').scrollIntoView(); };
  const agendar = elemento('button', 'Agendar horário');
  agendar.type = 'button';
  agendar.className = 'bt bt2';
  agendar.onclick = () => { paraFormulario(); trocaModo('age'); $('#pedido').scrollIntoView(); };

  const consulta = () => {
    const a = elemento('a', 'Consultar preço no WhatsApp');
    a.className = 'v-consulta';
    a.target = '_blank';
    a.rel = 'noopener';
    return a;
  };
  const paragrafo = ([titulo, valor]) => {
    const e = document.createElement('p');
    e.append(elemento('b', titulo), valor ? elemento('strong', 'a partir de ' + reais(valor)) : consulta());
    const tela = Object.values(OPCAO).find(([nome]) => nome === titulo);
    if (tela) e.append(elemento('small', tela[1]));
    return e;
  };
  // com duas telas, a pessoa escolhe aqui; a escolha vai para o orçamento
  const escolhaTela = () => {
    const grupo = document.createElement('div');
    grupo.className = 'telas';
    grupo.setAttribute('role', 'radiogroup');
    grupo.setAttribute('aria-label', 'Escolha a tela');
    for (const o of ['boa', 'top']) {
      const rotulo = document.createElement('label'), marcador = document.createElement('input'), texto = document.createElement('span');
      marcador.type = 'radio';
      marcador.name = 'v-opcao';
      marcador.value = o;
      marcador.onchange = () => {
        paraFormulario(); // sem isso a escolha não marca quando o formulário está com outro modelo
        const doFormulario = $(`#p-op input[value=${o}]`);
        if (doFormulario) doFormulario.checked = true;
        pinta();
      };
      texto.append(elemento('b', OPCAO[o][0]), elemento('strong', 'a partir de ' + reais(r[o])), elemento('small', OPCAO[o][1]));
      rotulo.append(marcador, texto);
      grupo.append(rotulo);
    }
    return grupo;
  };
  const resto = telas ? linhas.filter(([titulo]) => titulo !== OPCAO.boa[0] && titulo !== OPCAO.top[0]) : linhas;
  caixa.replaceChildren(elemento('h3', nomeAparelho(modelo.marca, modelo.nome)),
    ...(telas ? [escolhaTela()] : []), ...resto.map(paragrafo),
    ...(linhas.length ? [] : [elemento('p', modelo.naoSei ? 'Sem o modelo não dá para mostrar o preço. Toque em Continuar e envie o pedido.' : 'Marque o defeito acima para ver o preço.')]), cxQuando, seloGarantia(), pedir, agendar);
}

function mostraBusca() {
  const texto = cModelo.value.trim(), p = pecas(), quando = val('quando');
  cQuando.value = quando; // o mesmo prazo do formulário lá de baixo
  // o campo do prazo fica dentro do quadro, depois do valor; sem quadro, volta para o lugar
  if (modelo) desenhaPreco(); else { desenhado = ''; $('#v-preco').after(cxQuando); }
  $('#v-preco').hidden = !modelo;
  $('.hero .acoes [data-modo=age]').hidden = !!modelo; // o cartão já mostra "Agendar horário"
  // modelo escolhido no topo: "Encontre seu aparelho" e o link dela no menu saem
  $('#aparelhos').hidden = $('header nav a[href="#aparelhos"]').hidden = !!modelo && !modelo.naoSei; // sem saber o modelo, a lista ajuda

  const semResultado = !!texto && !modelo && !sugestoes(texto).length;
  const marcaDesconhecida = !!cMarca.value.trim() && !marcasQueComecam(cMarca.value).length;
  $('#v-nao').hidden = !(semResultado || marcaDesconhecida);
  $('#v-nao-txt').textContent = 'Não achou o seu modelo?';
  const tela = p.includes('Tela') ? val('opcao') : '';
  $$('input[name=v-opcao]').forEach((i) => { i.checked = i.value === tela; });

  const aparelho = modelo && !modelo.naoSei ? nomeAparelho(modelo.marca, modelo.nome) : nomeAparelho(cMarca.value.trim(), texto);
  // o defeito e o aparelho escolhidos vão na mensagem
  const zap = (abertura, qual) => 'https://wa.me/' + LOJA.whatsapp + '?text=' + encodeURIComponent(
    [abertura, p.length && 'Defeito: ' + p.join(', '), qual && 'Aparelho: ' + qual, tela && 'Tela: ' + OPCAO[tela][0], quando && 'Para quando: ' + quando].filter(Boolean).join('\n'));
  $('#v-zap').href = zap('Olá! Quero saber o valor do conserto.', aparelho);
  $$('.v-consulta').forEach((a) => { a.href = zap('Olá! Quero saber o preço do conserto.', aparelho); });
  const qual = aparelho || nomeAparelho($('#marca').value, $('#modelo').value.trim());
  $$('[data-zap]').forEach((a) => {
    a.href = p.length || qual || quando ? zap('Olá! Vim pelo site da Polibit Cell.', qual) : 'https://wa.me/' + LOJA.whatsapp;
  });
}

// leva a escolha para o formulário de orçamento, mais abaixo
function paraFormulario() {
  $('#marca').value = modelo ? nomeMarca(modelo.marca) : ''; // em "não sei", a marca pode ficar vazia
  $('#modelo').value = modelo ? modelo.nome : '';
  $('#e-marca').textContent = $('#e-modelo').textContent = '';
  pinta(); // atualiza o resumo e, pelo evento 'pinta', o preço daqui
}
function limpaModelo() {
  if (!modelo) return mostraBusca();
  modelo = null;
  paraFormulario();
}
function escolheModelo(m) {
  modelo = m;
  querida = m.marca;
  cModelo.value = m.nome;
  cMarca.value = nomeMarca(m.marca);
  paraFormulario();
}
function escolheNaoSei() {
  modelo = { naoSei: true, marca: querida, nome: NAO_SEI };
  cModelo.value = NAO_SEI;
  paraFormulario();
}
function escolheMarca(m) {
  querida = m;
  cMarca.value = nomeMarca(m);
  if (modelo?.naoSei) { modelo.marca = m; return paraFormulario(); }
  if (modelo && modelo.marca === m) return mostraBusca();
  if (modelo) cModelo.value = '';
  limpaModelo();
  marcaNoFormulario(nomeMarca(m)); // só a marca escolhida em cima também vai para o orçamento
  pinta();
}

// preço ao lado de cada sugestão, só com defeito marcado
function precoDaLista(m) {
  const p = pecas(), tela = p.includes('Tela'), conector = p.includes('Conector de carga');
  if (!tela && !conector && !p.includes('Bateria')) return '';
  return precoCurto(m.marca, m.nome, !tela && conector, !tela && !conector);
}

// campo com a janelinha de sugestões: digitar, tocar ou usar as setas
// noEnter diz qual opção o Enter escolhe quando nenhuma foi marcada com as setas (-1: nenhuma)
function janelinha(campo, janela, opcoes, aoFocar, aoDigitar, noEnter = () => 0) {
  let itens = [], mostradas = [], ativo = -1;
  const fecha = () => {
    janela.hidden = true;
    ativo = -1;
    campo.setAttribute('aria-expanded', 'false');
    campo.removeAttribute('aria-activedescendant');
  };
  const abre = (texto) => {
    janela.textContent = '';
    itens = [];
    ativo = -1;
    let grupo = '';
    mostradas = opcoes(texto);
    for (const o of mostradas) {
      if (o.grupo && o.grupo !== grupo) {
        const g = elemento('div', grupo = o.grupo);
        g.className = 'grupo';
        g.setAttribute('role', 'presentation');
        janela.append(g);
      }
      const e = elemento('div', o.texto);
      if (o.classe) e.className = o.classe;
      if (o.preco) e.append(elemento('small', o.preco));
      e.id = janela.id + '-' + itens.length;
      e.setAttribute('role', 'option');
      e.onclick = () => { o.escolhe(); fecha(); campo.blur(); };
      janela.append(e);
      itens.push(e);
    }
    janela.hidden = !itens.length;
    janela.scrollTop = 0;
    campo.setAttribute('aria-expanded', String(!!itens.length));
  };
  const destaca = (i) => {
    itens[ativo]?.removeAttribute('aria-selected');
    ativo = (i + itens.length) % itens.length;
    itens[ativo].setAttribute('aria-selected', 'true');
    // rola só a janelinha, não a página
    const e = itens[ativo];
    if (e.offsetTop < janela.scrollTop) janela.scrollTop = e.offsetTop;
    else if (e.offsetTop + e.offsetHeight > janela.scrollTop + janela.clientHeight) janela.scrollTop = e.offsetTop + e.offsetHeight - janela.clientHeight;
    campo.setAttribute('aria-activedescendant', itens[ativo].id);
  };
  // no celular o teclado cobre a parte de baixo da tela: o campo sobe para a lista aparecer acima dele
  const sobe = () => { if (matchMedia('(pointer:coarse)').matches) campo.parentElement.scrollIntoView({ block: 'start' }); };
  janela.addEventListener('mousedown', (e) => e.preventDefault()); // o toque na lista não tira o foco do campo
  campo.addEventListener('focus', () => {
    campo.select();
    abre(aoFocar());
  });
  // só no clique, com o toque terminado: rolar já no foco faz o toque cair fora do campo e fechar a lista
  campo.addEventListener('click', () => { if (janela.hidden) abre(aoFocar()); sobe(); });
  campo.addEventListener('input', () => {
    sobe();
    aoDigitar();
    abre(campo.value);
    // nome completo e sem outra versão: escolhe e fecha sozinha
    const lista = opcoes(campo.value).filter((o) => o.classe !== 'naosei'), q = norm(campo.value);
    if (lista.length === 1 && lista[0].completo?.includes(q)) { lista[0].escolhe(); fecha(); campo.blur(); }
  });
  // toque fora do campo fecha a lista
  document.addEventListener('click', (e) => { if (!campo.parentElement.contains(e.target)) fecha(); });
  campo.addEventListener('blur', fecha);
  campo.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (janela.hidden) abre(aoFocar());
      if (itens.length) destaca(e.key === 'ArrowDown' ? ativo + 1 : ativo < 0 ? -1 : ativo - 1);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (!janela.hidden) itens[ativo >= 0 ? ativo : noEnter(campo.value, mostradas)]?.click();
    } else if (e.key === 'Escape') fecha();
  });
}

janelinha(cMarca, $('#j-marca'),
  (texto) => marcasQueComecam(texto).map((m) => ({ texto: nomeMarca(m), escolhe: () => escolheMarca(m) })),
  () => '', // ao tocar, mostra todas as marcas
  () => {
    const achadas = marcasQueComecam(cMarca.value);
    querida = norm(cMarca.value) && achadas.length === 1 ? achadas[0] : '';
    if (modelo?.naoSei) { modelo.marca = querida; return paraFormulario(); }
    if (modelo) cModelo.value = '';
    limpaModelo();
  });

janelinha(cModelo, $('#j-modelo'),
  (texto) => comNaoSei(opcoesModelo(texto, querida, escolheModelo), texto, escolheNaoSei),
  () => (modelo ? '' : cModelo.value), // com um modelo já escolhido, mostra todos para trocar
  () => {
    // mostra a marca do que foi achado; volta para a escolhida quando ela voltar a ter resultado
    const marcas = [...new Set(sugestoes(cModelo.value).map((m) => m.marca))];
    cMarca.value = norm(cModelo.value) && marcas.length === 1 ? nomeMarca(marcas[0]) : querida ? nomeMarca(querida) : '';
    limpaModelo();
  }, enterNoModelo);

// quem escreve o nome inteiro e sai do campo, sem tocar na lista, também vê o resultado
cMarca.addEventListener('change', () => {
  const achadas = marcasQueComecam(cMarca.value);
  if (norm(cMarca.value) && achadas.length === 1) escolheMarca(achadas[0]);
});
cModelo.addEventListener('change', () => {
  if (modelo) return;
  if (digitouNaoSei(cModelo.value)) return escolheNaoSei();
  const lista = sugestoes(cModelo.value), i = nomeExato(cModelo.value, lista);
  if (i >= 0) return escolheModelo(lista[i]);
  // modelo que não está na lista: segue escrito para o orçamento
  if (cModelo.value.trim() && !lista.length) {
    $('#marca').value = cMarca.value.trim();
    $('#modelo').value = cModelo.value.trim();
    pinta();
  }
});

// ===== Marca e Modelo do orçamento: os mesmos campos com sugestões =====
const fMarca = $('#marca'), fModelo = $('#modelo');
const MARCAS_FORM = [...Object.keys(APARELHOS).map(nomeMarca), 'Outra'];
let marcaAntes = ''; // a marca que estava quando a pessoa entrou no campo Modelo
const marcasDoForm = (texto) => {
  const q = norm(texto);
  return MARCAS_FORM.filter((n) => norm(n).startsWith(q) || (n === nomeMarca('Apple') && 'iphone'.startsWith(q)));
};
// marca da lista escrita no campo; '' se vazio; null se for "Outra" ou uma marca fora da lista
function marcaDoTexto(texto) {
  if (!norm(texto)) return '';
  const exata = Object.keys(APARELHOS).find((m) => [norm(m), norm(nomeMarca(m))].includes(norm(texto)));
  if (exata) return exata;
  const achadas = marcasQueComecam(texto);
  return achadas.length === 1 ? achadas[0] : null;
}
// troca a marca; um modelo da lista que é de outra marca sai do campo
function marcaNoFormulario(nome) {
  fMarca.value = marcaAntes = nome;
  const iguais = MODELOS.filter((m) => m.inteiro === norm(fModelo.value));
  if (iguais.length && !iguais.some((m) => nomeMarca(m.marca) === nome)) fModelo.value = '';
  $('#e-marca').textContent = '';
}
function naoSeiNoFormulario() {
  fModelo.value = NAO_SEI;
  $('#e-marca').textContent = $('#e-modelo').textContent = '';
  pinta();
}
function modeloNoFormulario(m) {
  fMarca.value = marcaAntes = nomeMarca(m.marca);
  fModelo.value = m.nome;
  $('#e-marca').textContent = $('#e-modelo').textContent = '';
  pinta();
}
janelinha(fMarca, $('#j-f-marca'),
  (texto) => marcasDoForm(texto).map((n) => ({ texto: n, escolhe: () => { marcaNoFormulario(n); pinta(); } })),
  () => '',
  () => {});
fMarca.addEventListener('change', () => {
  const achadas = marcasDoForm(fMarca.value);
  if (norm(fMarca.value) && achadas.length === 1) marcaNoFormulario(achadas[0]);
  pinta();
});
fModelo.addEventListener('focus', () => { marcaAntes = fMarca.value; }); // antes da janelinha abrir
janelinha(fModelo, $('#j-f-modelo'),
  (texto) => {
    const marca = marcaDoTexto(marcaAntes);
    return comNaoSei(marca === null ? [] : opcoesModelo(texto, marca, modeloNoFormulario), texto, naoSeiNoFormulario);
  },
  () => (semModelo(fModelo.value) || MODELOS.some((m) => m.nome === fModelo.value) ? '' : fModelo.value),
  () => {
    const marca = marcaDoTexto(marcaAntes);
    if (marca === null) return;
    const marcas = [...new Set(sugestoes(fModelo.value, marca).map((m) => m.marca))];
    fMarca.value = norm(fModelo.value) && marcas.length === 1 ? nomeMarca(marcas[0]) : marcaAntes;
  }, enterNoModelo);
fModelo.addEventListener('change', () => {
  if (digitouNaoSei(fModelo.value)) return naoSeiNoFormulario();
  const marca = marcaDoTexto(marcaAntes);
  if (marca === null) return;
  const lista = sugestoes(fModelo.value, marca), i = nomeExato(fModelo.value, lista);
  if (i >= 0) modeloNoFormulario(lista[i]);
});

// prazo opcional: as opções são as mesmas do formulário, e a escolha vale para os dois
const cQuando = $('#v-quando'), cxQuando = cQuando.parentElement;
$$('input[name=quando]').forEach((i) => cQuando.add(new Option(i.value, i.value)));
cQuando.addEventListener('change', () => {
  $$('input[name=quando]').forEach((i) => { i.checked = i.value === cQuando.value; });
  pinta();
});

$('#abre-ver').addEventListener('click', () => {
  $('#ver').hidden = false;
  $('#abre-ver').setAttribute('aria-expanded', 'true');
});
document.addEventListener('pinta', mostraBusca);
mostraBusca(); // já deixa os links do WhatsApp prontos
})();
