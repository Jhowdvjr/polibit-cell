// Testa a conferência de preços sem acessar o fornecedor. Uso: node robo/teste-robo.mjs
import { conferir, lerCatalogo, calcular } from './atualizar-precos.mjs';

let falhas = 0;
const confere = (nome, ok) => { console.log((ok ? 'ok    ' : 'FALHOU ') + nome); if (!ok) falhas++; };
const dia = (n) => new Date(Date.UTC(2026, 0, 1 + n));
const marca = (n, preco = 300) => Object.fromEntries(Array.from({ length: n }, (_, i) => [`Galaxy A${i}`, { boa: preco }]));
const com = (precos) => ({ Samsung: { ...marca(20), ...precos } });
const publicado = com({ 'Galaxy X': { boa: 300, top: 500, conector: 120 } });
const x = (r) => r.precos.Samsung['Galaxy X'];

confere('o catálogo é lido do pagina.js', Object.keys(lerCatalogo()).includes('Samsung'));
confere('o cálculo dos preços continua funcionando', calcular({ 'Master Plus': [{ nome: 'Tela Samsung A15', aro: 'C', preco: 100 }] }).Samsung['Galaxy A15'].boa === 322);

let r = conferir(com({ 'Galaxy X': { boa: 420, top: 300, conector: 120 } }), publicado, undefined, '', dia(0));
confere('variação de até 40% é publicada', x(r).boa === 420 || x(r).top === 300);
confere('queda de 40% exatos é publicada', x(r).top === 300 && r.estado.itens.length === 0);

const novo = com({ 'Galaxy X': { boa: 310, top: 900, conector: 120 } });
r = conferir(novo, publicado, undefined, '', dia(0));
confere('variação acima de 40% não é publicada', x(r).top === 500 && x(r).boa === 310);
confere('e fica anotada para conferência', r.estado.itens.length === 1 && r.estado.itens[0].para === 900 && r.ineditos.length === 1);
const segundo = conferir(novo, r.precos, r.estado, '', dia(1));
confere('no dia seguinte segue retida, sem avisar de novo', x(segundo).top === 500 && segundo.ineditos.length === 0);
const vencido = conferir(novo, segundo.precos, segundo.estado, '', dia(6));
confere('depois de 5 dias o preço antigo sai do ar', !('top' in x(vencido)) && x(vencido).boa === 310);
const aindaRetido = conferir(novo, vencido.precos, vencido.estado, '', dia(7));
confere('e o novo continua sem ser publicado', !('top' in x(aindaRetido)) && aindaRetido.estado.itens[0].de === 500);
for (const pedido of ['tudo', 'galaxy x', 'Samsung']) {
  const a = conferir(novo, r.precos, r.estado, pedido, dia(1));
  confere(`aprovar "${pedido}" publica`, x(a).top === 900 && a.estado.itens.length === 0);
}
confere('aprovar outro modelo não publica', x(conferir(novo, r.precos, r.estado, 'Galaxy A1', dia(1))).top === 500);
const mudou = conferir(com({ 'Galaxy X': { boa: 310, top: 1200, conector: 120 } }), r.precos, r.estado, 'tudo', dia(1));
confere('aprovação não vale para um valor que ninguém viu', x(mudou).top === 500 && mudou.ineditos.length === 1);
const sumiu = conferir(com({}), r.precos, r.estado, '', dia(1));
const voltou = conferir(novo, sumiu.precos, sumiu.estado, '', dia(2));
confere('peça que some e volta continua retida', x(voltou).top === 500);
const normal = conferir(publicado, r.precos, r.estado, '', dia(1));
confere('preço que volta ao normal limpa a pendência', normal.estado.itens.length === 0 && x(normal).top === 500);
confere('conector também é conferido', x(conferir(com({ 'Galaxy X': { boa: 300, top: 500, conector: 400 } }), publicado, undefined, '', dia(0))).conector === 120);

// por marca
const antes = { Samsung: marca(20), Apple: marca(20) };
const quebrado = { Samsung: marca(20, 310), Apple: marca(3, 310) };
let m = conferir(quebrado, antes, undefined, '', dia(0));
confere('marca que veio quase sem preço mantém os anteriores', Object.keys(m.precos.Apple).length === 20 && m.precos.Apple['Galaxy A0'].boa === 300);
confere('as outras marcas são publicadas', m.precos.Samsung['Galaxy A0'].boa === 310 && !!m.estado.marcas.Apple && m.ineditos.length === 1);
const m2 = conferir(quebrado, m.precos, m.estado, '', dia(6));
confere('depois de 5 dias a marca passa a "consultar"', Object.keys(m2.precos.Apple).length === 0);
const m3 = conferir({ Samsung: marca(20), Apple: marca(20, 900) }, m2.precos, m2.estado, '', dia(7));
confere('quando a marca volta, preços muito diferentes ainda são conferidos', !m3.estado.marcas.Apple && m3.estado.itens.length === 20);
const aceita = conferir(quebrado, m.precos, m.estado, 'apple', dia(1));
confere('aprovar a marca aceita a lista menor', Object.keys(aceita.precos.Apple).length === 3 && !aceita.estado.marcas.Apple);
confere('marca que zerou é retida', !!conferir({ Samsung: marca(20), Apple: {} }, antes, undefined, '', dia(0)).estado.marcas.Apple);

console.log(falhas ? `\n${falhas} teste(s) falharam.` : '\nTodos os testes passaram.');
process.exit(falhas ? 1 : 0);
