// Lê os preços de tela do fornecedor, aplica a conta da loja e grava site/precos.json.
// O arquivo publicado leva só o valor final ao cliente, nunca o custo da peça.
import {readFileSync,writeFileSync,existsSync} from 'node:fs';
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

const raiz=fileURLToPath(new URL('..',import.meta.url));
export const valorFinal=(c,obra=CONTA.maoDeObra)=>Math.round((c*CONTA.margemPeca+obra)*CONTA.taxa);
const iphoneNovo=n=>Number(n.match(/^iPhone (\d+)/)?.[1])>=13||/^iPhone (Air|Duo)/.test(n);
const obraConector=n=>iphoneNovo(n)?CONECTOR.maoDeObraIphoneNovo:CONECTOR.maoDeObra;

export function lerCatalogo(){
  const h=readFileSync(raiz+'site/index.html','utf8'),m=h.match(/const APARELHOS=(\{[\s\S]*?\n\});/);
  if(!m)throw new Error('Catálogo não encontrado no index.html');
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
export function gravar(porQualidade,conectores=[]){
  const precos=calcular(porQualidade,conectores),todos=Object.values(precos).flatMap(o=>Object.values(o)),n=todos.filter(o=>o.boa||o.top).length,arq=raiz+'site/precos.json';
  if(n<MINIMO_MODELOS)throw new Error(`Só ${n} modelos com preço. Nada foi alterado: o site do fornecedor pode ter mudado.`);
  if(existsSync(arq)){
    const a=JSON.parse(readFileSync(arq,'utf8')).precos;
    for(const m in precos)for(const k in precos[m])for(const o in precos[m][k]){const v=a[m]?.[k]?.[o],nv=precos[m][k][o];if(v&&Math.abs(nv/v-1)>.4)console.log(`Confira: ${k} (${o}) foi de R$ ${v} para R$ ${nv}`)}
  }
  writeFileSync(arq,JSON.stringify({atualizado:new Date().toISOString(),precos})+'\n');
  console.log(`${n} modelos com preço de tela, ${todos.filter(o=>o.conector).length} com preço de conector.`);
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
