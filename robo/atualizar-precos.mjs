// Lê os preços de tela do fornecedor, aplica a conta da loja e grava site/precos.json.
// O arquivo publicado leva só o valor final ao cliente, nunca o custo da peça.
// Mudança brusca de preço, ou marca que veio quase sem preço, espera conferência (robo/conferencia.json).
import {readFileSync,writeFileSync,existsSync,appendFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';

// ===== Conta da loja: mude aqui =====
export const CONTA={margemPeca:1.30,maoDeObra:150,taxa:1.15,preferirComAro:true};
// Conector de carga: mesma conta, com mão de obra menor. iPhone 13 em diante usa a segunda.
export const CONECTOR={maoDeObra:80,maoDeObraIphoneNovo:120,precoMinimo:120}; // precoMinimo: valor final ao cliente
// Bateria não tem preço no site: o cliente consulta pelo WhatsApp.
// Duas opções para o cliente. Em cada uma vale a primeira qualidade da lista que existir no fornecedor.
export const OPCOES={boa:['Master Plus','Master'],top:['Skytech Pro','Skytech Premium']};
const LOJA='https://www.skytechsolutions.com.br/',URL_BASE=LOJA+'frontal/';
const PAGINAS_CONECTOR=['apple','samsung','motorola','xiaomi'].map(m=>`${LOJA}componentes/componentes-${m}/`);
const MAX_PAGINAS=40,MINIMO_MODELOS=150;
// variacao: acima disso o preço novo não é publicado. quedaMarca: a marca precisa manter essa parte dos preços de tela.
// diasPendente: por quanto tempo o preço antigo continua no ar; depois o site mostra "consultar".
export const LIMITE={variacao:.4,quedaMarca:.6,diasPendente:5};

const raiz=fileURLToPath(new URL('..',import.meta.url));
export const valorFinal=(c,obra=CONTA.maoDeObra)=>Math.round((c*CONTA.margemPeca+obra)*CONTA.taxa);
const iphoneNovo=n=>Number(n.match(/^iPhone (\d+)/)?.[1])>=13||/^iPhone (Air|Duo)/.test(n);
const obraConector=n=>iphoneNovo(n)?CONECTOR.maoDeObraIphoneNovo:CONECTOR.maoDeObra;

export function lerCatalogo(){
  const h=readFileSync(raiz+'site/pagina.js','utf8').replace(/\r/g,''),m=h.match(/const APARELHOS=(\{[\s\S]*?\n\});/);
  if(!m)throw new Error('Catálogo não encontrado no pagina.js');
  return Function('return '+m[1])();
}
const norm=t=>t.toLowerCase().normalize('NFD').replace(/\+/g,'plus').replace(/[^a-z0-9]/g,'');
const chave=t=>norm(t.replace(/\b[45]G\b/gi,'').replace(/\b(galaxy|samsung|moto|motorola|xiaomi|mi)\b/gi,''))
  .replace(/^iphonese2a?geracao$/,'iphonese2020').replace(/^iphonese3a?geracao$/,'iphonese2022');

// "Samsung A15 4G / 5G - M15" -> [{chave:'a15',g4,g5},{chave:'m15'}]
export function modelosDoProduto(nome){
  let n=nome.replace(/\b(frontal|tela|display|lcd|com aro|sem aro|placa sub|conector de carga|flex de carga|galaxy|apple)\b/gi,' ').replace(/[()]/g,' ').replace(/\s+/g,' ').trim();
  if(/\b(tab|pad|ipad|watch)\b/i.test(n))return null;
  const marca=/^iphone/i.test(n)?'Apple':/^samsung/i.test(n)?'Samsung':/^(moto|motorola)\b/i.test(n)?'Motorola':/^(xiaomi|redmi|poco)/i.test(n)?'Xiaomi':null;
  if(!marca)return null;
  const itens=[];let pre='';
  for(let p of n.split(/\s+-\s*|\s*\/\s*/)){
    p=p.replace(/^(samsung|xiaomi)\s*/i,'').replace(/\bredm\b/i,'Redmi').trim();
    if(!p)continue;
    if(/^[45]G$/i.test(p)){const u=itens.at(-1);if(u)u[/5/.test(p)?'g5':'g4']=true;continue}
    if(marca==='Samsung')p=p.replace(/\s+[A-Z]\d{3}[A-Z]?$/i,'');
    if(/^[A-Z]?\d{3,4}[A-Z]{0,2}$/i.test(p)&&marca==='Samsung')continue;
    if(marca==='Apple'&&!/^iphone/i.test(p))p='iPhone '+p;
    if(marca==='Xiaomi'){
      const l=p.match(/^(redmi note|redmi|poco|mi)\b/i);
      if(l)pre=l[1];else if(/^note/i.test(p)){p='Redmi '+p;pre='Redmi Note'}
      else if(/^[a-z]\d/i.test(p)||/^\d/.test(p))p=(/^[a-z]/i.test(p)&&/note/i.test(pre)?'Redmi':pre)+' '+p;
    }
    if(marca==='Motorola'){if(/\bedge\b/i.test(p))pre='Edge';else if(/^\d/.test(p)&&pre)p=pre+' '+p}
    itens.push({chave:chave(p),g4:/\b4G\b/i.test(p),g5:/\b5G\b/i.test(p)});
  }
  return {marca,itens};
}

function calcularQualidade(produtos,cat=lerCatalogo(),obra=()=>CONTA.maoDeObra){
  const achados={};
  for(const pr of produtos){
    const m=modelosDoProduto(pr.nome);if(!m)continue;
    for(const i of m.itens)((achados[m.marca]??={})[i.chave]??=[]).push({...i,aro:pr.aro,preco:pr.preco});
  }
  const out={},origem={};
  for(const marca in cat){
    out[marca]={};
    const nomes=Object.values(cat[marca]).join(',').split(',');
    for(const x of nomes){
      const e5=/\b5G$/.test(x),k=chave(x),irmao=nomes.some(y=>y!==x&&chave(y)===k);
      let c=(achados[marca]?.[k]||[]).filter(p=>e5?(p.g5||(!p.g4&&!irmao)):(p.g4||!p.g5));
      if(!c.length&&!e5&&!irmao)c=achados[marca]?.[k]||[];
      if(!c.length)continue;
      if(CONTA.preferirComAro&&c.some(p=>p.aro==='C'))c=c.filter(p=>p.aro==='C');
      const p=c.reduce((a,b)=>b.preco<a.preco?b:a),nome=(marca==='Samsung'?'Galaxy ':'')+x;
      out[marca][nome]=valorFinal(p.preco,obra(nome));origem[nome]=p;
    }
  }
  return {precos:out,origem};
}

// porQualidade: {'Master Plus':[produtos], ...} -> {Apple:{'iPhone 13':{boa:367,top:681}}}
export function calcular(porQualidade,conectores=[]){
  const cat=lerCatalogo(),r={},out={};
  // A plaquinha completa vale primeiro; o conector solto só entra quando não há plaquinha.
  const con=[/^(placa|flex)/i,/^conector/i].map(re=>calcularQualidade(conectores.filter(p=>re.test(p.nome)),cat,obraConector).precos);
  for(const q in porQualidade)r[q]=calcularQualidade(porQualidade[q],cat).precos;
  for(const m in cat){
    out[m]={};
    for(const x of Object.values(cat[m]).join(',').split(',')){
      const k=(m==='Samsung'?'Galaxy ':'')+x,o={};
      for(const op in OPCOES)for(const q of OPCOES[op]){const v=r[q]?.[m]?.[k];if(v){o[op]=v;break}}
      if(o.boa&&o.top&&o.boa>=o.top)delete o.boa; // a melhor custa igual ou menos: mostra só ela
      const c=con[0][m]?.[k]??con[1][m]?.[k];if(c)o.conector=Math.max(c,CONECTOR.precoMinimo);
      else if(m!=='Apple')o.conector=CONECTOR.precoMinimo; // Android sem peça na lista: mostra o mínimo; iPhone fica como consulta
      if(Object.keys(o).length)out[m][k]=o;
    }
  }
  return out;
}

// Na listagem, cada produto traz: nome, "Com Aro"/"Sem Aro" e "R$104,40 no Pix".
export function lerPagina(html,nomeOk=/^(frontal\s+)?tela\b.{4,}/i,minimo=5){
  const t=html.replace(/<(script|style|noscript|template)\b[\s\S]*?<\/\1>/gi,' ').replace(/<!--[\s\S]*?-->/g,' ')
    .replace(/<[^>]+>/g,'\n').replace(/&nbsp;|&#160;/g,' ').replace(/&amp;/g,'&').replace(/&#8211;|–/g,'-')
    .split('\n').map(x=>x.replace(/\s+/g,' ').trim()).filter(Boolean);
  const texto=t.join('\n'),re=/R\$\s*([\d.]+,\d{2})\s*(?:no|com|via)?\s*pix/gi,out=[];let m,ini=0;
  while(m=re.exec(texto)){
    const linhas=texto.slice(ini,m.index).split('\n');ini=re.lastIndex;
    const i=linhas.findLastIndex(l=>nomeOk.test(l));if(i<0)continue;
    const resto=linhas.slice(i).join(' '),aro=/\bcom aro\b/i.test(resto)?'C':/\bsem aro\b/i.test(resto)?'S':'-';
    out.push({nome:linhas[i],aro,preco:Number(m[1].replace(/\./g,'').replace(',','.'))});
  }
  return out.filter(p=>p.preco>minimo);
}

async function buscar(url){
  for(let n=1;;n++){
    try{
      const r=await fetch(url,{headers:{'user-agent':'PolibitCell-Precos/1.0 (autorizado pela loja)','accept-language':'pt-BR'},signal:AbortSignal.timeout(30000)});
      if(r.status===404)return null;
      if(!r.ok)throw new Error('HTTP '+r.status);
      return await r.text();
    }catch(e){if(n===3)throw new Error(url+': '+e.message);await new Promise(s=>setTimeout(s,5000*n))}
  }
}
const telas=marca=>Object.values(marca).filter(o=>o.boa||o.top).length;

// Compara os preços calculados com os publicados e segura o que precisa de uma pessoa.
// aprovar: "tudo", ou marcas e modelos separados por vírgula.
export function conferir(novos,publicados={},estado={itens:[],marcas:{}},aprovar='',agora=new Date()){
  const pedido=aprovar.split(',').map(x=>x.trim().toLowerCase()).filter(Boolean);
  const aprovado=(...nomes)=>pedido.includes('tudo')||nomes.some(x=>pedido.includes(x.toLowerCase()));
  const vencido=desde=>agora-Date.parse(desde)>LIMITE.diasPendente*864e5;
  const precos={},itens=[],marcas={},ineditos=[];
  for(const m in novos){
    const retida=estado.marcas[m],ref=retida?.precos??publicados[m]??{},antes=telas(ref),depois=telas(novos[m]);
    const suspeita=(antes>0&&depois===0)||(antes>=10&&depois<antes*LIMITE.quedaMarca);
    if(suspeita&&!aprovado(m)){
      const desde=retida?.desde??agora.toISOString();
      marcas[m]={desde,antes,depois,precos:ref};
      if(!retida)ineditos.push(`${m}: só ${depois} modelos com preço de tela, antes eram ${antes}`);
      precos[m]=vencido(desde)?{}:ref;
      itens.push(...estado.itens.filter(i=>i.marca===m));
      continue;
    }
    precos[m]={};
    const vistos=new Set();
    for(const k in novos[m]){
      const o={...novos[m][k]};
      for(const op in o){
        const p=estado.itens.find(i=>i.marca===m&&i.modelo===k&&i.opcao===op),de=p?.de??ref[k]?.[op],para=o[op];
        if(p)vistos.add(p);
        if(!de||Math.abs(para/de-1)<=LIMITE.variacao)continue;
        // só vale a aprovação do valor que a pessoa viu
        if(p?.para===para&&aprovado(m,k))continue;
        const desde=p?.desde??agora.toISOString();
        itens.push({marca:m,modelo:k,opcao:op,de,para,desde});
        if(p?.para!==para)ineditos.push(`${k} (${op}): de R$ ${de} para R$ ${para}`);
        if(vencido(desde))delete o[op];else o[op]=de;
      }
      if(o.boa&&o.top&&o.boa>=o.top)delete o.boa;
      if(Object.keys(o).length)precos[m][k]=o;
    }
    // peça que sumiu do fornecedor hoje continua guardada, para não voltar sem conferência
    itens.push(...estado.itens.filter(i=>i.marca===m&&!vistos.has(i)));
  }
  return {precos,estado:{itens,marcas},ineditos};
}

export function gravar(porQualidade,conectores=[],aprovar=process.env.APROVAR||''){
  const novos=calcular(porQualidade,conectores),n=Object.values(novos).reduce((t,m)=>t+telas(m),0);
  const arq=raiz+'site/precos.json',pend=raiz+'robo/conferencia.json',ler=(a,se)=>existsSync(a)?JSON.parse(readFileSync(a,'utf8')):se;
  if(n<MINIMO_MODELOS)throw new Error(`Só ${n} modelos com preço. Nada foi alterado: o site do fornecedor pode ter mudado.`);
  const {precos,estado,ineditos}=conferir(novos,ler(arq,{precos:{}}).precos,ler(pend,undefined),aprovar);
  writeFileSync(arq,JSON.stringify({atualizado:new Date().toISOString(),precos})+'\n');
  writeFileSync(pend,JSON.stringify(estado,null,1)+'\n');
  const avisos=[...Object.entries(estado.marcas).map(([m,x])=>`Confira a marca ${m}: ${x.depois} modelos com preço de tela, antes eram ${x.antes}`),
    ...estado.itens.map(i=>`Confira: ${i.modelo} (${i.opcao}) de R$ ${i.de} para R$ ${i.para}`)];
  for(const a of avisos)console.log(a);
  if(process.env.GITHUB_STEP_SUMMARY&&avisos.length)appendFileSync(process.env.GITHUB_STEP_SUMMARY,'## Preços esperando conferência\n'+avisos.map(a=>'- '+a).join('\n')+'\n');
  if(process.env.GITHUB_OUTPUT)appendFileSync(process.env.GITHUB_OUTPUT,`novos=${ineditos.length}\n`);
  const todos=Object.values(precos).flatMap(o=>Object.values(o));
  console.log(`${todos.filter(o=>o.boa||o.top).length} modelos com preço de tela, ${todos.filter(o=>o.conector).length} com preço de conector. ${avisos.length} esperando conferência.`);
}
async function lerLista(titulo,url,filtro,ler){
  const todos=[];let antes='';
  for(let p=1;p<=MAX_PAGINAS;p++){
    const h=await buscar(url+(p===1?'':`page/${p}/`)+filtro);if(!h)break;
    if(h===antes||!/R\$/.test(h))break;
    antes=h;
    const l=ler(h),repetida=l.length&&l.every(x=>todos.some(y=>y.nome===x.nome&&y.preco===x.preco&&y.aro===x.aro));
    if(repetida&&p>1&&titulo!=='conector')break;
    todos.push(...l);await new Promise(s=>setTimeout(s,2000));
  }
  console.log(`${url}${filtro}: ${todos.length} peças lidas.`);
  if(!todos.length)throw new Error(`Nenhuma peça lida em ${url}${filtro}. Nada foi alterado.`);
  return todos;
}
if(process.argv[1]===fileURLToPath(import.meta.url)){
  const dados={},conectores=[];
  for(const q of Object.values(OPCOES).flat())dados[q]=await lerLista('tela',URL_BASE,'?Qualidade='+q.replace(/ /g,'+'),h=>lerPagina(h));
  for(const u of PAGINAS_CONECTOR)conectores.push(...await lerLista('conector',u,'',h=>lerPagina(h,/^(placa sub|conector de carga|flex de carga)\b.{3,}/i,0.5)));
  gravar(dados,conectores);
}
