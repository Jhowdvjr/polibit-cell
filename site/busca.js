// "Ver preço do meu conserto": campos Marca e Modelo no topo da página.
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
function sugestoes(texto) {
  if (!querida) return procura(texto, MODELOS);
  const naMarca = procura(texto, MODELOS.filter((m) => m.marca === querida));
  return naMarca.length ? naMarca : procura(texto, MODELOS.filter((m) => m.marca !== querida));
}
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
  const r = registro(modelo.marca, modelo.nome);
  const linhas = [];
  if (quer('Tela')) {
    if (r.boa) linhas.push([OPCAO.boa[0], r.boa]);
    if (r.top) linhas.push([OPCAO.top[0], r.top]);
    if (!r.boa && !r.top) linhas.push(['Tela', 0]);
  }
  if (quer('Conector de carga')) linhas.push(['Conector de carga', r.conector || 0]);
  if (quer('Bateria')) linhas.push(['Bateria', 0]);

  const telas = r.boa && r.top && quer('Tela');
  const chave = JSON.stringify([modelo.nome, linhas]);
  if (chave === desenhado) return; // evita redesenhar (e o leitor de tela repetir) sem mudança
  desenhado = chave;

  // o modelo daqui volta para o formulário, caso tenha sido trocado lá embaixo
  const pedir = elemento('button', 'Pedir orçamento');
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
      texto.append(elemento('b', OPCAO[o][0]), elemento('strong', 'a partir de ' + reais(r[o])));
      rotulo.append(marcador, texto);
      grupo.append(rotulo);
    }
    return grupo;
  };
  const resto = telas ? linhas.filter(([titulo]) => titulo !== OPCAO.boa[0] && titulo !== OPCAO.top[0]) : linhas;
  caixa.replaceChildren(elemento('h3', nomeAparelho(modelo.marca, modelo.nome)),
    ...(telas ? [escolhaTela()] : []), ...resto.map(paragrafo),
    ...(linhas.length ? [] : [elemento('p', 'Marque o defeito no começo da página para ver o preço.')]), pedir, agendar);
}

function mostraBusca() {
  const texto = cModelo.value.trim(), p = pecas(), quando = val('quando');
  cQuando.value = quando; // o mesmo prazo do formulário lá de baixo
  if (modelo) desenhaPreco(); else desenhado = '';
  $('#v-preco').hidden = !modelo;
  $$('.hero .acoes [data-modo=age], header .w > .bt, .modo, [data-ir]').forEach((e) => { e.hidden = !!modelo; });
  // aparelho já escolhido em cima: "Encontre seu aparelho" (e o link dela no menu) não precisa aparecer
  $('#aparelhos').hidden = $('header nav a[href="#aparelhos"]').hidden = !!modelo;

  const semResultado = !!texto && !modelo && !sugestoes(texto).length;
  const marcaDesconhecida = !!cMarca.value.trim() && !marcasQueComecam(cMarca.value).length;
  $('#v-nao').hidden = !(semResultado || marcaDesconhecida);
  $('#v-nao-txt').textContent = 'Não achou o seu modelo?';
  const tela = p.includes('Tela') ? val('opcao') : '';
  $$('input[name=v-opcao]').forEach((i) => { i.checked = i.value === tela; });

  const aparelho = modelo ? nomeAparelho(modelo.marca, modelo.nome) : nomeAparelho(cMarca.value.trim(), texto);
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
  $('#marca').value = modelo ? nomeMarca(modelo.marca) : '';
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
function escolheMarca(m) {
  querida = m;
  cMarca.value = nomeMarca(m);
  if (modelo && modelo.marca === m) return mostraBusca();
  if (modelo) cModelo.value = '';
  limpaModelo();
}

// preço ao lado de cada sugestão, só com defeito marcado
function precoDaLista(m) {
  const p = pecas(), tela = p.includes('Tela'), conector = p.includes('Conector de carga');
  if (!tela && !conector && !p.includes('Bateria')) return '';
  return precoCurto(m.marca, m.nome, !tela && conector, !tela && !conector);
}

// campo com a janelinha de sugestões: digitar, tocar ou usar as setas
function janelinha(campo, janela, opcoes, aoFocar, aoDigitar) {
  let itens = [], ativo = -1;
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
    for (const o of opcoes(texto)) {
      if (o.grupo && o.grupo !== grupo) {
        const g = elemento('div', grupo = o.grupo);
        g.className = 'grupo';
        g.setAttribute('role', 'presentation');
        janela.append(g);
      }
      const e = elemento('div', o.texto);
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
    itens[ativo].scrollIntoView({ block: 'nearest' });
    campo.setAttribute('aria-activedescendant', itens[ativo].id);
  };
  janela.addEventListener('mousedown', (e) => e.preventDefault()); // o toque na lista não tira o foco do campo
  campo.addEventListener('focus', () => {
    campo.select();
    abre(aoFocar());
    // no celular, sobe o campo para a lista caber acima do teclado
    if (matchMedia('(max-width:860px)').matches) campo.parentElement.scrollIntoView();
  });
  campo.addEventListener('click', () => { if (janela.hidden) abre(aoFocar()); });
  campo.addEventListener('input', () => {
    aoDigitar();
    abre(campo.value);
    // nome completo e sem outra versão: escolhe e fecha sozinha
    const lista = opcoes(campo.value), q = norm(campo.value);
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
      if (!janela.hidden) itens[Math.max(ativo, 0)]?.click();
    } else if (e.key === 'Escape') fecha();
  });
}

janelinha(cMarca, $('#j-marca'),
  (texto) => marcasQueComecam(texto).map((m) => ({ texto: nomeMarca(m), escolhe: () => escolheMarca(m) })),
  () => '', // ao tocar, mostra todas as marcas
  () => {
    const achadas = marcasQueComecam(cMarca.value);
    querida = norm(cMarca.value) && achadas.length === 1 ? achadas[0] : '';
    if (modelo) cModelo.value = '';
    limpaModelo();
  });

janelinha(cModelo, $('#j-modelo'),
  (texto) => sugestoes(texto).map((m) => ({
    texto: m.nome, preco: precoDaLista(m),
    completo: [m.curto, m.inteiro], grupo: querida === m.marca ? m.linha : nomeMarca(m.marca) + ', ' + m.linha, escolhe: () => escolheModelo(m),
  })),
  () => (modelo ? '' : cModelo.value), // com um modelo já escolhido, mostra todos para trocar
  () => {
    // mostra a marca do que foi achado; volta para a escolhida quando ela voltar a ter resultado
    const marcas = [...new Set(sugestoes(cModelo.value).map((m) => m.marca))];
    cMarca.value = norm(cModelo.value) && marcas.length === 1 ? nomeMarca(marcas[0]) : querida ? nomeMarca(querida) : '';
    limpaModelo();
  });

// quem escreve o nome inteiro e sai do campo, sem tocar na lista, também vê o resultado
cMarca.addEventListener('change', () => {
  const achadas = marcasQueComecam(cMarca.value);
  if (norm(cMarca.value) && achadas.length === 1) escolheMarca(achadas[0]);
});
cModelo.addEventListener('change', () => {
  const q = norm(cModelo.value);
  const iguais = sugestoes(cModelo.value).filter((m) => m.curto === q || m.inteiro === q);
  if (!modelo && iguais.length === 1) escolheModelo(iguais[0]);
});

// prazo opcional: as opções são as mesmas do formulário, e a escolha vale para os dois
const cQuando = $('#v-quando');
$$('input[name=quando]').forEach((i) => cQuando.add(new Option(i.value, i.value)));
cQuando.addEventListener('change', () => {
  $$('input[name=quando]').forEach((i) => { i.checked = i.value === cQuando.value; });
  pinta();
});

$('#abre-ver').addEventListener('click', () => {
  $('#ver').hidden = false;
  $('#abre-ver').setAttribute('aria-expanded', 'true');
  $('#ver').scrollIntoView({ block: 'nearest' });
});
document.addEventListener('pinta', mostraBusca);
mostraBusca(); // já deixa os links do WhatsApp prontos
})();
