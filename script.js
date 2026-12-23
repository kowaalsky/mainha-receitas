const UNID=[{s:""},{s:"xícara",p:"xícaras"},{s:"colher (sopa)",p:"colheres (sopa)"},{s:"colher (chá)",p:"colheres (chá)"},{s:"g",p:"g"},{s:"kg",p:"kg"},{s:"ml",p:"ml"},{s:"L",p:"L"},{s:"fatia",p:"fatias"},{s:"pitada",p:"pitadas"},{s:"medida",p:"medidas"},{s:"a gosto"}];
const LEG={"xíc.":"xícara","xic.":"xícara","fatia(s)":"fatia","unid.":""};
const CATS=["Bolos","Doces","Sobremesas","Salgados","Massas","Carnes","Aves","Peixes","Sopas","Saladas","Pães","Bebidas","Iogurtes","Almoço","Outros"];
const TEMPOS=["","15 min","30 min","45 min","1 h","1 h 30","2 h","Mais de 2 h"];
let token=null,recipes=[],busca="",cat="Todas";
try{token=sessionStorage.getItem("rm_token")}catch(e){}
const $=(s,r=document)=>r.querySelector(s);
const esc=s=>String(s??"").replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const norm=s=>String(s||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().trim();
const app=$("#app");
const MINUSC=new Set(["a","as","o","os","um","uma","uns","umas","de","da","das","do","dos","em","na","nas","no","nos","num","numa","por","pela","pelas","pelo","pelos","para","pra","com","sem","sob","sobre","ao","aos","à","às","e","ou","mas","que","nem"]);
const titulo=s=>s.trim().replace(/\s+/g," ").toLowerCase().split(" ").map((w,i)=>(i>0&&MINUSC.has(w))?w:w.replace(/\p{L}/u,c=>c.toUpperCase())).join(" ");
const cap=s=>String(s||"").replace(/^(\s*\**\s*)(\p{L})/u,(m,a,b)=>a+b.toUpperCase());
const caps=s=>String(s||"").split("\n").map(cap).join("\n");
const fmt=s=>esc(s).replace(/\*([^*\n]+)\*/g,"<strong>$1</strong>");
const fmtbr=s=>fmt(caps(s)).replace(/\n/g,"<br>");
const NUMP=/dois|duas|tr[eê]s|quatro|cinco|seis|sete|oito|nove|dez|d[uú]zia/i;
function qtdValor(q){
  q=String(q||"").toLowerCase();
  const t=q.match(/\d+\s*\/\s*\d+|\d+(?:[.,]\d+)?/g);
  if(t)return t.reduce((a,x)=>{if(x.includes("/")){const[n,d]=x.split("/").map(Number);return a+(d?n/d:0)}return a+parseFloat(x.replace(",","."))},0);
  if(NUMP.test(q))return 2;
  return /meia|meio/.test(q)?0.5:1;
}
const AV={otimo:{i:"star",l:"Ótimo",c:"av-otimo"},gostei:{i:"thumb_up",l:"Gostei",c:"av-gostei"},nao:{i:"thumb_down",l:"Não gostei",c:"av-nao"}};
const avIcone=k=>`<span class="material-symbols-outlined ${AV[k].c}">${AV[k].i}</span>`;
function avBtn(r,grande){
  const a=AV[r.avaliacao];
  return `<button type="button" class="av-btn noprint${grande?" av-grande":""}" data-av="${r.id}" aria-label="${a?"Avaliação: "+a.l+". Toque para alterar":"Avaliar receita"}">${a?avIcone(r.avaliacao):'<span class="material-symbols-outlined av-coracao">favorite</span>'}<span>${a?a.l:"Avaliar receita"}</span></button>`;
}
function ligarAv(){
  app.querySelectorAll("[data-av]").forEach(b=>b.onclick=e=>{e.preventDefault();e.stopPropagation();const r=recipes.find(x=>x.id===b.dataset.av);if(r)abrirAv(r)});
}
async function salvarAv(r,val){
  await api("PUT","?id="+r.id,{...r,avaliacao:val});
  await carregar();
  const h=location.hash.slice(1);
  if(h.startsWith("r/"))ver(recipes.find(x=>x.id===h.slice(2)),true);else resultados();
}
function abrirAv(r){
  let sel=r.avaliacao||null;
  let d=$("#avdlg");
  if(!d){d=document.createElement("dialog");d.id="avdlg";d.className="av-dlg";document.body.appendChild(d)}
  d.innerHTML=`<h3>Avaliar receita</h3><div class="mut">${fmt(r.nome)}</div>
  <div class="av-ops">${Object.entries(AV).map(([k,a])=>`<button type="button" class="av-op ${k===sel?"on":""}" data-k="${k}" aria-pressed="${k===sel}"><span class="material-symbols-outlined ${a.c}">${a.i}</span><span>${a.l}</span></button>`).join("")}</div>
  <div class="acts"><button type="button" class="btn" id="avok" disabled>Avaliar</button><button type="button" class="btn s" id="avcn">Cancelar</button>${r.avaliacao?'<button type="button" class="btn o" id="avrm">Remover avaliação</button>':""}</div><div class="err" id="averr"></div>`;
  const ok=$("#avok",d),err=$("#averr",d);
  d.querySelectorAll(".av-op").forEach(b=>b.onclick=()=>{
    sel=b.dataset.k;
    d.querySelectorAll(".av-op").forEach(x=>{const on=x.dataset.k===sel;x.classList.toggle("on",on);x.setAttribute("aria-pressed",on)});
    ok.disabled=sel===r.avaliacao;
  });
  const gravar=async(val,btn)=>{
    btn.disabled=true;err.textContent="";
    try{await salvarAv(r,val);d.close()}
    catch(e){if(e.auth)d.close();else{err.textContent=e.msg||"Não foi possível salvar a avaliação.";btn.disabled=false}}
  };
  ok.onclick=()=>gravar(sel,ok);
  $("#avcn",d).onclick=()=>d.close();
  const rm=$("#avrm",d);if(rm)rm.onclick=()=>gravar(null,rm);
  d.showModal();
}
function ingTexto(i){
  const un=LEG[i.un]??(i.un||""),qtd=(i.qtd||"").trim(),nome=i.nome||"";
  if(un==="a gosto")return nome+" a gosto";
  if(!un)return [qtd,nome].filter(Boolean).join(" ");
  const u=UNID.find(x=>x.s===un);
  const medida=(u&&u.p&&qtdValor(qtd)>1)?u.p:un;
  return [qtd,medida,"de",nome].filter(Boolean).join(" ");
}

/* ---------- API ---------- */
async function api(method,qs,body){
  const r=await fetch("/api/recipes"+qs,{method,headers:{"Content-Type":"application/json",Authorization:"Bearer "+token},body:body?JSON.stringify(body):undefined});
  if(r.status===401){sair(false);throw {auth:true}}
  const j=await r.json().catch(()=>({}));
  if(!r.ok)throw {msg:j.erro||"Algo deu errado."};
  return j;
}
async function carregar(){recipes=await api("GET","");}

/* ---------- Login ---------- */
function telaLogin(msg){
  app.innerHTML=`<div class="login"><h1>Receitas da Rose</h1><p class="mut">Digite a senha para entrar.</p>
  <input id="pw" type="password" placeholder="Senha" autocomplete="current-password" autofocus>
  <p><button class="btn" id="go" style="width:100%">Entrar</button></p><div class="err" id="e">${esc(msg||"")}</div></div>`;
  const go=async()=>{
    const b=$("#go");b.disabled=true;$("#e").textContent="";
    try{
      const r=await fetch("/api/login",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({senha:$("#pw").value})});
      const j=await r.json().catch(()=>({}));
      if(!r.ok)throw new Error(j.erro||"Não foi possível entrar.");
      token=j.token;try{sessionStorage.setItem("rm_token",token)}catch(e){}
      await carregar();route();
      try{window.natal2&&window.natal2.tocar&&window.natal2.tocar()}catch(e){}
    }catch(e){b.disabled=false;$("#e").textContent=e.message||"Erro ao entrar."}
  };
  $("#go").onclick=go;$("#pw").onkeydown=e=>{if(e.key==="Enter")go()};
}
function sair(manual=true){
  token=null;recipes=[];try{sessionStorage.removeItem("rm_token")}catch(e){}
  location.hash="";telaLogin(manual?"":"Sua sessão expirou. Entre novamente.");
}

/* ---------- Rotas ---------- */
window.addEventListener("hashchange",()=>token&&route());
function route(){
  const h=location.hash.slice(1);
  if(h==="nova")return form(null);
  if(h.startsWith("editar/"))return form(recipes.find(r=>r.id===h.slice(7)));
  if(h.startsWith("r/"))return ver(recipes.find(r=>r.id===h.slice(2)));
  lista();
}

/* ---------- Lista e busca ---------- */
function lista(){
  const cats=["Todas",...new Set(recipes.map(r=>r.categoria).filter(Boolean))];
  app.innerHTML=`<div class="top"><h1>🍰 Receitas da Rose</h1><span><button class="btn" onclick="location.hash='nova'">Nova receita</button> <button class="btn s" onclick="sair()">Sair</button></span></div>
  <input id="q" type="search" placeholder="Buscar por nome ou ingrediente" value="${esc(busca)}">
  <div class="cats">${cats.map(c=>`<span class="chip ${c===cat?"on":""}" data-c="${esc(c)}">${esc(c)}</span>`).join("")}</div><div id="res"></div>`;
  $("#q").oninput=e=>{busca=e.target.value;resultados()};
  app.querySelectorAll(".chip").forEach(c=>c.onclick=()=>{cat=c.dataset.c;lista()});
  resultados();
}
function resultados(){
  const q=norm(busca);
  const f=recipes.filter(r=>(cat==="Todas"||r.categoria===cat)&&(!q||norm(r.nome).includes(q)||(r.ingredientes||[]).some(i=>norm(i.nome).includes(q))));
  const t=recipes.length;
  if(!t){$("#res").innerHTML='<div class="msg">Ainda não há receitas. Toque em “Nova receita” para cadastrar a primeira.</div>';return}
  const cnt=f.length===t?`${t} ${t===1?"receita cadastrada":"receitas cadastradas"}`:`${f.length} ${f.length===1?"receita encontrada":"receitas encontradas"} (de ${t} cadastradas)`;
  $("#res").innerHTML=`<p class="mut">${cnt}</p>`+(f.length?f.map(r=>`<div class="item" data-id="${r.id}" tabindex="0" role="link"><div class="av-lin"><div><b>${fmt(r.nome)}</b><br><span class="tag">${esc(r.categoria||"Outros")}</span><span class="mut">${[r.tempo,r.porcoes?r.porcoes+" porções":""].filter(Boolean).map(esc).join(" · ")}</span></div>${avBtn(r,false)}</div></div>`).join(""):'<div class="msg">Nenhuma receita encontrada.</div>');
  $("#res").querySelectorAll(".item").forEach(d=>{const ir=()=>{location.hash="r/"+d.dataset.id};d.onclick=ir;d.onkeydown=e=>{if(e.key==="Enter")ir()}});
  ligarAv();
}

/* ---------- Ver receita ---------- */
const li=i=>`<li>${fmt(ingTexto(i))}</li>`;
function ver(r,manter){
  if(!r){app.innerHTML='<div class="msg">Receita não encontrada.</div><p style="text-align:center"><button class="btn" onclick="location.hash=\'\'">Voltar</button></p>';return}
  const temRec=(r.recheio||[]).length||r.recheioModo||r.recheioDica;
  app.innerHTML=`<div class="top noprint"><button class="btn s" onclick="location.hash=''">Voltar</button><span><button class="btn s" onclick="print()">Imprimir</button> <button class="btn s" onclick="location.hash='editar/${r.id}'">Editar</button> <button class="btn o" id="ex">Excluir</button></span></div>
  <div class="av-lin"><div><h1>${fmt(r.nome)}</h1><span class="tag">${esc(r.categoria||"Outros")}</span><span class="mut">${[r.tempo,r.porcoes?r.porcoes+" porções":""].filter(Boolean).map(esc).join(" · ")}</span></div>${avBtn(r,true)}</div>
  <div class="av-print">${r.avaliacao&&AV[r.avaliacao]?"Avaliação: "+avIcone(r.avaliacao)+" "+AV[r.avaliacao].l:"Sem avaliação"}</div>
  <div id="delbox"></div>
  <h2>Ingredientes</h2><ul class="ing">${(r.ingredientes||[]).map(li).join("")}</ul>
  <h2>Modo de fazer</h2><ol>${(r.preparo||[]).map(p=>`<li>${fmt(cap(p))}</li>`).join("")}</ol>
  ${r.obs?`<h2>Dicas</h2><p>${fmtbr(r.obs)}</p>`:""}
  ${temRec?`<h2>Recheio</h2><ul class="ing">${(r.recheio||[]).map(li).join("")}</ul>${r.recheioModo?`<p>${fmtbr(r.recheioModo)}</p>`:""}${r.recheioDica?`<p><b>Dica do recheio:</b><br>${fmtbr(r.recheioDica)}</p>`:""}`:""}`;
  $("#ex").onclick=()=>confirmarExclusao(r);
  ligarAv();
  if(!manter)scrollTo(0,0);
}
function confirmarExclusao(r){
  $("#delbox").innerHTML=`<div class="box noprint"><b>Excluir “${esc(r.nome)}”?</b><p class="mut">Isso não pode ser desfeito. Para confirmar, digite <b>EXCLUIR RECEITA</b> (maiúsculas ou minúsculas).</p>
  <input id="cf" autocomplete="off" placeholder="EXCLUIR RECEITA"><div class="acts"><button class="btn d" id="cd" disabled>Excluir receita</button><button class="btn s" id="cc">Cancelar</button></div><div class="err" id="ce"></div></div>`;
  const cf=$("#cf");cf.focus();
  cf.oninput=()=>{$("#cd").disabled=cf.value.trim().toLowerCase()!=="excluir receita"};
  $("#cc").onclick=()=>{$("#delbox").innerHTML=""};
  $("#cd").onclick=async()=>{
    $("#cd").disabled=true;
    try{await api("DELETE","?id="+r.id+"&confirm="+encodeURIComponent(cf.value.trim()));await carregar();location.hash=""}
    catch(e){if(!e.auth){$("#ce").textContent=e.msg;$("#cd").disabled=false}}
  };
}

/* ---------- Cadastro / edição ---------- */
function linha(i={}){const un=LEG[i.un]??(i.un||"");
  return `<div class="row"><input placeholder="Qtd" value="${esc(i.qtd)}" aria-label="Quantidade"><select aria-label="Unidade">${UNID.map(u=>`<option value="${esc(u.s)}" ${u.s===un?"selected":""}>${u.s||"unid."}</option>`).join("")}</select><input placeholder="Ingrediente" value="${esc(i.nome)}" aria-label="Ingrediente"><button type="button" class="x" aria-label="Remover ingrediente">✕</button></div>`;
}
function addLinha(box,i){box.insertAdjacentHTML("beforeend",linha(i));const r=box.lastElementChild;r.querySelector(".x").onclick=()=>r.remove()}
function lerLinhas(box){return[...box.children].map(r=>{const[q,u,n]=r.querySelectorAll("input,select");return{qtd:q.value.trim(),un:u.value,nome:n.value.trim()}}).filter(i=>i.nome)}

function form(r){
  const novo=!r;r=r||{};
  app.innerHTML=`<h1>${novo?"Nova receita":"Editar receita"}</h1>
  <label for="nome">Nome da receita</label><input id="nome" value="${esc(r.nome)}" placeholder="Ex.: Bolo de cenoura">
  <div class="g2"><div><label for="cat">Categoria</label><select id="cat">${CATS.map(c=>`<option ${c===r.categoria?"selected":""}>${c}</option>`).join("")}</select></div>
  <div><label for="por">Porções</label><input id="por" type="number" min="1" value="${esc(r.porcoes)}"></div></div>
  <label for="tempo">Tempo de preparo</label><select id="tempo">${TEMPOS.map(t=>`<option value="${t}" ${t===r.tempo?"selected":""}>${t||"Escolher"}</option>`).join("")}</select>
  <label>Ingredientes</label><div id="ing"></div><button type="button" class="btn s" id="ai">Adicionar ingrediente</button>
  <label for="prep">Modo de fazer (um passo por linha)</label><textarea id="prep" style="min-height:170px">${esc((r.preparo||[]).join("\n"))}</textarea>
  <p class="dica">Dica: coloque *asteriscos* em volta de uma palavra para deixá-la em negrito.</p>
  <label for="obs">Dicas e observações</label><textarea id="obs">${esc(r.obs)}</textarea>
  <label>Ingredientes do recheio (se tiver)</label><div id="rec"></div><button type="button" class="btn s" id="ar">Adicionar ingrediente do recheio</button>
  <label for="rm">Modo de fazer o recheio</label><textarea id="rm">${esc(r.recheioModo)}</textarea>
  <label for="rd">Dica do recheio</label><textarea id="rd">${esc(r.recheioDica)}</textarea>
  <div class="acts"><button class="btn" id="sv">Salvar receita</button><button class="btn s" id="cn">Cancelar</button></div><div class="err" id="err"></div>`;
  const ing=$("#ing"),rec=$("#rec");
  (r.ingredientes?.length?r.ingredientes:[{},{},{}]).forEach(i=>addLinha(ing,i));
  (r.recheio||[]).forEach(i=>addLinha(rec,i));
  $("#ai").onclick=()=>addLinha(ing);$("#ar").onclick=()=>addLinha(rec);
  $("#cn").onclick=()=>{location.hash=novo?"":"r/"+r.id};
  $("#sv").onclick=async()=>{
    const nome=$("#nome").value.trim();
    if(!nome){$("#err").textContent="Dê um nome à receita.";return}
    const data={avaliacao:r.avaliacao||null,nome:titulo(nome),categoria:$("#cat").value,porcoes:$("#por").value,tempo:$("#tempo").value,ingredientes:lerLinhas(ing),recheio:lerLinhas(rec),
      recheioModo:caps($("#rm").value.trim()),recheioDica:caps($("#rd").value.trim()),preparo:$("#prep").value.split("\n").map(s=>cap(s.trim())).filter(Boolean),obs:caps($("#obs").value.trim())};
    $("#sv").disabled=true;$("#err").textContent="";
    try{
      const salva=novo?await api("POST","",data):await api("PUT","?id="+r.id,data);
      await carregar();location.hash="r/"+salva.id;
    }catch(e){if(!e.auth){$("#sv").disabled=false;$("#err").textContent=e.msg||"Não foi possível salvar."}}
  };
  scrollTo(0,0);
}

/* ---------- Início ---------- */
(async()=>{
  if(!token)return telaLogin();
  try{await carregar();route()}catch(e){if(!e.auth)telaLogin("Não foi possível carregar. Entre novamente.")}
})();



/* ===== COLAR RECEITA — INÍCIO (bloco NOVO: cole logo antes do </script> final; não altera nenhum código antigo) ===== */
(function(){
  const sn=s=>String(s||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
  const FR={"½":"1/2","¼":"1/4","¾":"3/4","⅓":"1/3","⅔":"2/3","⅛":"1/8"};
  const NUMW={um:"1",uma:"1",dois:"2",duas:"2",tres:"3",quatro:"4",cinco:"5",meia:"1/2",meio:"1/2"};
  /* Títulos de seção que o programa reconhece (ex.: "Ingredientes", "Modo de preparo", "Recheio", "Dicas") */
  const HDR=[
    ["recp",/^(modo de (preparo|fazer) (d[oa] |o |a )?(recheio|cobertura|calda)|preparo d[oa] (recheio|cobertura|calda)|como fazer (o |a )?(recheio|cobertura|calda))$/],
    ["rec",/^(ingredientes (d[oa]|para [oa]) (recheio|cobertura|calda)|(para )?[oa] (recheio|cobertura|calda)|recheio|cobertura|calda|recheio e cobertura)$/],
    ["ing",/^(ingredientes( d[aoe] massa| para a massa)?|(para )?a massa|massa)$/],
    ["prep",/^(modo de (preparo|fazer)( d[aoe] massa)?|preparo( d[aoe] massa)?|como fazer|instrucoes|passo a passo|preparacao)$/],
    ["dica",/^(dicas?( d[aoe] (chef|receita))?|dicas e observacoes|observacoes?|obs|segredinho|segredo|notas?)$/]
  ];
  const VERBOS=/^(misture|bata|leve|junte|adicione|coloque|asse|unte|despeje|mexa|acrescente|reserve|deixe|retire|forre|pre-?aqueca|aqueca|derreta|corte|passe|ferva|cozinhe|frite|refogue|tempere|sirva|desenforme|espalhe|cubra|modele|abra|amasse|peneire|dissolva|use|em |numa? |no |na |quando|depois|por |com |ate |apos|primeiro|comece|inicie|finalize|decore|recheie|monte|lave|descasque|rale|pique|triture|processe|esprema|escorra|incorpore|dobre|forme|enrole|doure|grelhe|sele|regue|polvilhe|distribua|nivele|transfira)/;

  const limpa=l=>String(l||"").replace(/^[^\p{L}\p{N}*½¼¾⅓⅔⅛(]+/u,"").replace(/^\*\s+/,"").trim();

  function cabecalho(l){
    if(l.length>70)return null;
    const c=sn(l.replace(/\(.*?\)/g,"")).replace(/[^a-z\s]/g," ").replace(/\s+/g," ").trim();
    if(!c||c.length>45)return null;
    for(const [k,re] of HDR)if(re.test(c))return k;
    return null;
  }
  function mins(t){
    const h=t.match(/(\d+)\s*(?:h|hora|horas)(?![a-z])\s*(?:e\s*)?(\d+)?/);
    if(h)return +h[1]*60+(h[2]?+h[2]:0);
    const m=t.match(/(\d+)\s*(?:min|minutos?)/);
    return m?+m[1]:0;
  }
  function meta(l,out){
    const t=sn(l).replace(/^[^a-z0-9]+/,"");
    let m=t.match(/^(rendimento|rende|serve|porcoes?|porcao)(?![a-z])[^0-9]{0,15}(\d+)/);
    if(m){if(!out.porcoes)out.porcoes=m[2];return true}
    m=t.match(/^(tempo( de (preparo|cozimento|forno|preparacao))?|preparo)\s*[:\-]?\s*(.*\d.*)$/);
    if(m){const v=mins(m[4]);if(v){out.min+=v;return true}}
    return false;
  }
  function ehIng(l){
    const t=sn(l).replace(/^[^a-z0-9]+/,"");
    if(/^\d+\s*[.)]\s+[a-z]/.test(t))return false;           /* "1. Misture..." é passo numerado */
    if(/^(\d|uma?\s|duas?\s|dois\s|tres\s|meia\s|meio\s)/.test(t))return true;
    if(/(a gosto|q\.?\s?b\.?)\s*\.?$/.test(t))return true;
    return t.length<=45&&!/[.!?]$/.test(t)&&!VERBOS.test(t);
  }
  function tituloDe(l){
    let t=limpa(l).replace(/[*_]/g,"").replace(/[:.\s]+$/,"").trim();
    const t2=t.replace(/^receita\s+(?:de\s+|do\s+|da\s+)?/i,"").replace(/^receita\s*[:\-–]\s*/i,"").trim();
    if(t2)t=t2;
    if(t.length<2||t.length>90||/^[\d½¼¾⅓⅔⅛]/.test(t)||(t.length>60&&/[.!?]$/.test(t)))return "";
    return t;
  }
  const UN=[
    [/^colher(?:es)?\s*(?:\(|de\s+)?\s*sopa\)?(?=[\s.,]|$)/,"colher (sopa)"],
    [/^colher(?:es)?\s*(?:\(|de\s+)?\s*cha\)?(?=[\s.,]|$)/,"colher (chá)"],
    [/^colher(?:es)?(?=[\s.,]|$)/,"colher (sopa)"],
    [/^xicaras?(?=[\s.,(]|$)/,"xícara"],
    [/^xic\.?(?=[\s.,(]|$)/,"xícara"],
    [/^(?:kg|quilos?|kilos?)(?=[\s.,]|$)/,"kg"],
    [/^(?:gramas?|gr|g)(?=[\s.,]|$)/,"g"],
    [/^(?:mililitros?|ml)(?=[\s.,]|$)/,"ml"],
    [/^(?:litros?|lt|l)(?=[\s.,]|$)/,"L"],
    [/^fatias?(?=[\s.,]|$)/,"fatia"],
    [/^pitadas?(?=[\s.,]|$)/,"pitada"],
    [/^medidas?(?=[\s.,]|$)/,"medida"]
  ];
  /* Transforma uma linha como "2 xícaras (chá) de leite" em {qtd, un, nome} */
  function ingr(raw){
    let t=limpa(raw).replace(/[½¼¾⅓⅔⅛]/g,c=>" "+FR[c]+" ").replace(/\s+/g," ").trim().replace(/[.;,]+$/,"");
    if(!t)return null;
    let m=t.match(/^(.+?)[,;]?\s+(?:a gosto|q\.?\s?b\.?)$/i);
    if(m&&!/^\d/.test(t))return{qtd:"",un:"a gosto",nome:m[1].trim()};
    let qtd="";
    m=t.match(/^(\d+(?:[.,]\d+)?\s*(?:-|–|a|ou)\s*\d+(?:[.,]\d+)?|\d+(?:[.,]\d+)?\s+(?:e\s+)?\d+\/\d+|\d+\/\d+|\d+(?:[.,]\d+)?)/);
    if(m){qtd=m[1].replace(/\s*–\s*/,"-").replace(/\s+/g," ");t=t.slice(m[0].length).trim()}
    else{
      const w=t.split(" "),k=sn(w[0]),nx=sn(w[1]||"");
      if(NUMW[k]&&w.length>1&&!/^(pouco|fio|toque|punhado|dose)/.test(nx)){qtd=NUMW[k];t=w.slice(1).join(" ")}
    }
    let un="";const n=sn(t);
    for(const [re,u] of UN){const mm=n.match(re);if(mm){un=u;t=t.slice(mm[0].length).trim();break}}
    if(un==="xícara")t=t.replace(/^\s*(\(\s*ch[aá]\s*\)|de\s+ch[aá](?![a-zá-ú]))/i,"").trim();
    t=t.replace(/^de\s+/i,"").replace(/^[,\-–:]\s*/,"").trim();
    if(!t)return{qtd:"",un:"",nome:limpa(raw)};
    return{qtd,un,nome:t};
  }
  /* Limpa a numeração, junta linhas quebradas e separa frases em passos */
  function passos(lines){
    const out=[];
    for(let l of lines){
      l=limpa(l).replace(/^(?:passo\s*\d+\s*[:.\-–)]?|\d+\s*[.)\-–:])\s*/i,"").trim();
      if(!l)continue;
      if(out.length&&!/[.!?:;]$/.test(out[out.length-1])&&/^[a-zà-ú]/.test(l))out[out.length-1]+=" "+l;
      else out.push(l);
    }
    if(out.length<=2)return out.join(" ").replace(/([.!?])\s+(?=[A-ZÁÉÍÓÚÂÊÔÃÕÇ])/g,"$1\n").split("\n").map(x=>x.trim()).filter(Boolean);
    return out;
  }
  /* Palpite de categoria pelo nome (só vale se a categoria existir na lista do site) */
  const CATG=[["Bolos",/\bbolos?\b/],["Iogurtes",/\biogurt/],["Pães",/\b(pao|paes|focaccia|brioche)\b/],["Sopas",/\b(sopa|caldo|canja)\b/],["Saladas",/\bsalada/],
    ["Massas",/\b(macarrao|lasanha|nhoque|espaguete|talharim|panqueca|massa)\b/],["Aves",/\b(frango|galinha|peru|chester)\b/],
    ["Peixes",/\b(peixe|salmao|tilapia|bacalhau|camarao|sardinha|atum|moqueca)\b/],["Carnes",/\b(carne|bife|costela|picanha|strogonoff|hamburguer|lombo|linguica|churrasco|feijoada)\b/],
    ["Bebidas",/\b(suco|vitamina|drink|caipirinha|smoothie|refresco|limonada|batida)\b/],["Sobremesas",/\b(pudim|mousse|sorvete|sobremesa|manjar|pave)\b|\bgelad/],
    ["Doces",/\b(brigadeiro|docinho|cookie|brownie|doce|biscoito|trufa|beijinho|cocada|bombom)\b/],["Salgados",/\b(coxinha|pastel|empada|esfiha|quiche|pizza|salgad\w*|croquete|risole|enroladinho)\b/]];
  const TEMPOS=[[15,"15 min"],[30,"30 min"],[45,"45 min"],[60,"1 h"],[90,"1 h 30"],[120,"2 h"]];
  const tempoOpt=m=>!m?"":m>120?"Mais de 2 h":TEMPOS.find(x=>x[0]>=m)[1];

  function ler(texto){
    const out={nome:"",categoria:"",porcoes:"",min:0,tempo:"",ingredientes:[],recheio:[],recheioModo:"",preparo:[],obs:""};
    const lines=String(texto||"").replace(/\r/g,"").split("\n").map(l=>l.trim()).filter(Boolean);
    const sec={pre:[],ing:[],rec:[],recp:[],prep:[],dica:[]};
    let cur="pre",sawIng=false,sawPrep=false;
    for(const l of lines){
      if(meta(l,out))continue;
      const h=cabecalho(l);
      if(h){cur=h;if(h==="ing")sawIng=true;if(h==="prep")sawPrep=true;continue}
      sec[cur].push(l);
    }
    const pre=sec.pre.slice(),extra=[];
    if(pre.length){const t=tituloDe(pre[0]);if(t){out.nome=t;pre.shift()}}
    if(!sawIng){for(const l of pre){if(ehIng(l))sec.ing.push(l);else if(!sawPrep)sec.prep.push(l);else extra.push(l)}}
    else extra.push(...pre);
    if(sawIng&&!sawPrep){const keep=[];for(const l of sec.ing)(ehIng(l)?keep:sec.prep).push(l);sec.ing=keep}
    const recIng=[],recMod=[];
    for(const l of sec.rec)(ehIng(l)?recIng:recMod).push(l);
    recMod.push(...sec.recp);
    out.ingredientes=sec.ing.map(ingr).filter(Boolean);
    out.recheio=recIng.map(ingr).filter(Boolean);
    out.recheioModo=passos(recMod).join("\n");
    out.preparo=passos(sec.prep);
    out.obs=[...sec.dica,...extra].map(limpa).filter(Boolean).join("\n");
    const nn=sn(out.nome);
    for(const [c,re] of CATG)if(re.test(nn)){out.categoria=c;break}
    out.tempo=tempoOpt(out.min);
    return out;
  }
  window.lerReceitaColada=ler;

  /* ----- Caixinha "Colar uma receita pronta" dentro do formulário ----- */
  function setSel(sel,v){
    const s=$(sel);if(!s||!v)return;
    if([...s.options].some(o=>o.value===v))s.value=v;
  }
  const formOriginal=form;
  form=function(r){
    formOriginal(r);
    const h=app.querySelector("h1");if(!h)return;
    h.insertAdjacentHTML("afterend",`<details class="colar" ${r&&r.id?"":"open"}><summary>Colar uma receita pronta</summary>
      <p class="dica">Copie a receita de um site, PDF ou WhatsApp, cole aqui e toque em “Preencher os campos”. Depois é só conferir e salvar. Quem preferir pode continuar preenchendo na mão.</p>
      <textarea id="colado" placeholder="Cole a receita aqui"></textarea>
      <div class="acts"><button type="button" class="btn" id="preencher">Preencher os campos</button><button type="button" class="btn s" id="limparcolado">Limpar</button></div>
      <div class="ok" id="colarmsg" role="status"></div></details>`);
    const msg=t=>{$("#colarmsg").textContent=t};
    $("#limparcolado").onclick=()=>{$("#colado").value="";msg("")};
    $("#preencher").onclick=()=>{
      const txt=$("#colado").value;
      if(!txt.trim()){msg("Cole a receita na caixa primeiro.");return}
      const d=ler(txt);
      if(!d.nome&&!d.ingredientes.length&&!d.preparo.length){msg("Não consegui identificar a receita. Confira se o texto foi colado inteiro.");return}
      const preenchido=$("#nome").value.trim()||lerLinhas($("#ing")).length||$("#prep").value.trim();
      if(preenchido&&!confirm("Isso vai substituir o que já está preenchido nos campos. Continuar?"))return;
      if(d.nome)$("#nome").value=(typeof titulo==="function"?titulo(d.nome):d.nome);
      setSel("#cat",d.categoria);
      if(d.porcoes)$("#por").value=d.porcoes;
      setSel("#tempo",d.tempo);
      const ing=$("#ing"),rec=$("#rec");ing.innerHTML="";rec.innerHTML="";
      (d.ingredientes.length?d.ingredientes:[{}]).forEach(i=>addLinha(ing,i));
      d.recheio.forEach(i=>addLinha(rec,i));
      if($("#rm"))$("#rm").value=d.recheioModo;
      $("#prep").value=d.preparo.join("\n");
      $("#obs").value=d.obs;
      let t=`Pronto! Preenchi ${d.ingredientes.length} ingrediente(s) e ${d.preparo.length} passo(s). Confira tudo antes de salvar.`;
      if(!d.ingredientes.length)t+=" Não achei os ingredientes, preencha na mão.";
      if(!d.preparo.length)t+=" Não achei o modo de fazer.";
      msg(t);
      const det=app.querySelector("details.colar");if(det)det.open=false;
      $("#nome").scrollIntoView({behavior:"smooth",block:"center"});
    };
  };
})();
/* ===== COLAR RECEITA — FIM ===== */

/* ==================== NATAL 2 — INÍCIO (tema de 01/10 a 31/12) ==================== */
/* =====================================================================
   NATAL 2  —  tema completo de 01/10 a 31/12   (arquivo NOVO)
   Cenário de cabana: filetes em "tijolinho", calendário (dezembro), boneco de neve,
   mesinha, presentes, árvore, poste, janela (dia/noite, neve, pisca-pisca) e festão no topo.
   Está no fim deste script.js. Precisa do bloco NATAL 2 do style.css e das imagens em files/natal/
   ===================================================================== */
(function(){
'use strict';

/* ---------------- CONFIGURAÇÃO (pode mexer aqui) ---------------- */
var BASE='files/natal/';                       /* pasta das imagens */
var MES_INICIO=10;                             /* ativa a partir de 1º de outubro … */
var MES_FIM=12;                                /* … até 31 de dezembro */
var COR={ dia:{ceu:'#a4c1c7',pinho:'#496b73'},      /* 06:00 às 17:00 */
          noite:{ceu:'#2a2c41',pinho:'#080b1d'} };  /* 17:00 às 06:00 */
var AMANHECE=[5,6];                            /* transição da noite p/ o dia: das 05:00 às 06:00 */
var ANOITECE=[16,17];                          /* transição do dia p/ a noite: das 16:00 às 17:00 */
var PISCA_SUAVE=false;                         /* true = pisca-pisca da janela mais calmo (em vez do seu .webp) */
var LUZ_LIGA=17, LUZ_DESLIGA=6;                /* pisca-pisca da janela: liga 17:00, apaga 06:00 */
var VIDRO={x0:179,y0:99,x1:593,y1:553};        /* área do vidro dentro da janela.png (onde cai a neve) */
var NEVE=true;                                 /* false = sem neve na janela (serve para testar se é ela que pisca) */
var FLOCOS=85;                                 /* quantidade de bolinhas de neve */
var CORES_LUZ=['#ffd54a','#ff5252','#58c46a','#4aa8ff','#ff9a2e'];

/* posições no layout de 1920x1080 (achadas no seu layout_site.png) */
var ITENS=[ /* nome, arquivo, x, y, largura, altura, camada (maior = mais na frente), essencial (sempre aparece) */
  ['poste','poste.png',1532,2,340,1068,1,true],
  ['mesa','mesa.png',831,672,373,418,2,false],
  ['presentes','presentes.png',1134,787,400,292,3,false],   /* no seu layout os presentes estão um pouco "achatados" (400x292); para o tamanho original use 400x325 e y=754 */
  ['boneco','boneco.png',386,396,584,684,4,false],
  ['arvore','arvore_natal.png',1446,-3,474,1083,5,true],    /* a árvore fica na frente dos presentes e do poste */
  ['papai_noel','papai_noel.png',0,520,520,569,3,false],    /* Papai Noel na cadeira de balanço, à esquerda do boneco (balança: veja [J] no style.css) */
  ['rena','rena.png',300,858,360,240,5,false],                /* a rena deitada nos pés dele */
  ['guirlanda','guirlanda.png',422,104,300,306,6,false]      /* a guirlanda (coroa de Natal) onde era o calendário */
];
var JANELA={x:817,y:20,w:774,h:640};
var CAL={x:131,y:175,w:258,h:317};   /* calendário: acima do Papai Noel */

/* ---------------- HORA / DATA (fuso de São Paulo) ---------------- */
var PV=null;
(function(){ /* teste: coloque ?n2=12-14T20:30 no endereço para ver outro dia/hora */
  try{
    var m=(location.search.match(/[?&]n2=(\d{1,2})-(\d{1,2})T(\d{1,2}):(\d{2})/)||[]);
    if(m.length)PV={mes:+m[1],dia:+m[2],min:(+m[3])*60+(+m[4])};
  }catch(e){}
})();
function agora(){
  if(PV)return PV;
  var d=new Date();
  try{
    var o={};
    new Intl.DateTimeFormat('en-GB',{timeZone:'America/Sao_Paulo',hour12:false,month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit'})
      .formatToParts(d).forEach(function(p){o[p.type]=p.value});
    return {mes:+o.month,dia:+o.day,min:(+o.hour%24)*60+(+o.minute)+(+o.second)/60};
  }catch(e){
    return {mes:d.getMonth()+1,dia:d.getDate(),min:d.getHours()*60+d.getMinutes()};
  }
}
function ativo(){var m=agora().mes;return m>=MES_INICIO&&m<=MES_FIM}
window.natal2={ativo:ativo};
if(!ativo())return;

/* ---------------- utilidades ---------------- */
var sm=function(x){x=Math.max(0,Math.min(1,x));return x*x*(3-2*x)};
function hex(c){return [parseInt(c.substr(1,2),16),parseInt(c.substr(3,2),16),parseInt(c.substr(5,2),16)]}
function mix(a,b,t){var A=hex(a),B=hex(b);return 'rgb('+A.map(function(v,i){return Math.round(v+(B[i]-v)*t)}).join(',')+')'}
/* 0 = dia, 1 = noite, com transição suave */
function fator(min){
  var a0=AMANHECE[0]*60,a1=AMANHECE[1]*60,n0=ANOITECE[0]*60,n1=ANOITECE[1]*60;
  if(min>=a1&&min<=n0)return 0;
  if(min>n0&&min<n1)return sm((min-n0)/(n1-n0));
  if(min>=n1||min<=a0)return 1;
  return 1-sm((min-a0)/(a1-a0));
}
var noite=function(min){return min>=LUZ_LIGA*60||min<LUZ_DESLIGA*60};
var reduzido=false;try{reduzido=matchMedia('(prefers-reduced-motion:reduce)').matches}catch(e){}
function mk(tag,id,parent,css){
  var e=document.createElement(tag);if(id)e.id=id;if(css)e.style.cssText=css;if(parent)parent.appendChild(e);return e;
}
function box(e,x,y,w,h,z){e.style.left=x+'px';e.style.top=y+'px';e.style.width=w+'px';e.style.height=h+'px';if(z!=null)e.style.zIndex=z}
function maskUrl(e,file){var u='url("'+BASE+file+'")';e.style.webkitMaskImage=u;e.style.maskImage=u}

/* ---------------- montagem ---------------- */
var els={};
function montar(){
  var html=document.documentElement;html.classList.add('n2-on');
  var bg=mk('div','n2-bg',document.body);
  /* se o body for um "stack" próprio, joga a camada para o começo */
  document.body.insertBefore(bg,document.body.firstChild);
  mk('div','n2-menu',bg);
  var st=mk('div','n2-stage',bg);els.stage=st;

  ITENS.forEach(function(it){
    var im=mk('img','n2-'+it[0],st);im.alt='';im.draggable=false;im.src=BASE+it[1];
    box(im,it[2],it[3],it[4],it[5],it[6]);els[it[0]]=im;im.dataset.ess=it[7]?'1':'0';
  });

  /* calendário (só em dezembro) */
  var cal=mk('div','n2-calendario',st);box(cal,CAL.x,CAL.y,CAL.w,CAL.h,6);els.cal=cal;cal.dataset.ess='0';
  var ci=mk('img',null,cal);ci.alt='';ci.draggable=false;ci.src=BASE+'calendario.png';ci.style.cssText='position:absolute;left:0;top:0;width:100%;height:100%';
  els.dia=mk('div','n2-cal-dia',cal);

  /* janela: céu -> pinheiros -> neve -> pisca-pisca -> janela.png */
  var jn=mk('div','n2-janela',st);box(jn,JANELA.x,JANELA.y,JANELA.w,JANELA.h,7);els.janela=jn;jn.dataset.ess='0';
  els.ceu=mk('div','n2-ceu',jn);maskUrl(els.ceu,'janela_vidro.png');
  els.pinho=mk('div','n2-pinho',jn);maskUrl(els.pinho,'pinheiros.png');
  els.neve=mk('canvas','n2-neve',jn);els.neve.width=JANELA.w*2;els.neve.height=JANELA.h*2;   /* a máscara do vidro é aplicada dentro do próprio canvas (ver neve()), não por CSS: evita piscadas */
  els.neve.style.width=JANELA.w+'px';els.neve.style.height=JANELA.h+'px';
  /* pisca-pisca da janela: usa o SEU piscapisca.webp animado. Aparece às 17h e some às 6h (LUZ_LIGA / LUZ_DESLIGA lá em cima).
     PISCA_SUAVE=true troca o seu .webp por uma versão que alterna devagar (mais calma, sem a troca rápida).
     Se o .webp não carregar, entra automaticamente a versão suave no lugar. */
  var pk=mk('div','n2-pisca',jn);els.pisca=pk;
  function piscaSuave(){pk.innerHTML='';['a','b'].forEach(function(n){var q=mk('img','n2-pisca-'+n,pk);q.alt='';q.draggable=false;q.src=BASE+'piscapisca_'+n+'.png'});pk.classList.add('suave')}
  if(PISCA_SUAVE)piscaSuave();
  else{var pw=mk('img','n2-pisca-webp',pk);pw.alt='';pw.draggable=false;pw.onerror=piscaSuave;pw.src=BASE+'piscapisca.webp'}
  var jj=mk('img','n2-janela-img',jn);jj.alt='';jj.draggable=false;jj.src=BASE+'janela.png';

  els.top=mk('div','n2-top',document.body);
  tijolinho();escala();cenario(true);dia();festao();neve();
}

/* "tijolinho": 1 filete reto em cima e, embaixo, filetes que se encontram no meio */
function tijolinho(){
  var im=new Image();
  im.onload=function(){
    var W=im.naturalWidth||400,H=im.naturalHeight||84;
    var c=document.createElement('canvas');c.width=W;c.height=H*2;
    var x=c.getContext('2d');x.fillStyle='#582d00';x.fillRect(0,0,c.width,c.height);   /* rejunte */
    x.drawImage(im,0,0);                         /* fileira de cima */
    x.drawImage(im,-W/2,H);x.drawImage(im,W/2,H);/* fileira de baixo, deslocada meio filete */
    document.getElementById('n2-bg').style.setProperty('--n2-tile','url("'+c.toDataURL('image/png')+'")');
  };
  im.src=BASE+'filete.png';
}

/* escala do cenário conforme a tela */
var MOB={papai_noel:[955,520,520,569],rena:[1235,858,360,240]};   /* posições no CELULAR: Papai Noel e rena encostados na árvore */
function escala(){
  var vw=innerWidth,vh=innerHeight,cel=vw<=760;
  /* celular: cenário bem menor (a árvore ocupa só uns 45% da largura); PC: como antes */
  var s=cel?Math.min(vh/1080,vw/1020):((vw<vh)?vh/1080:Math.min(vh/1080,vw/1555));
  document.documentElement.style.setProperty('--n2-s',s.toFixed(4));
  var visEsq=1920-vw/s;                          /* o que fica à esquerda disto, não cabe na tela */
  document.documentElement.classList.toggle('n2-cel',cel);
  ITENS.forEach(function(it){                    /* devolve cada item à posição do PC (ou do celular) */
    var e=els[it[0]];if(!e)return;var m=cel&&MOB[it[0]],r=m||[it[2],it[3],it[4],it[5]];
    box(e,r[0],r[1],r[2],r[3]);
  });
  if(cel){                                       /* celular: só árvore, poste, Papai Noel e rena */
    [els.presentes,els.mesa,els.boneco,els.cal,els.guirlanda].forEach(function(e){if(e)e.style.display='none'});
    ['papai_noel','rena'].forEach(function(n){if(els[n])els[n].style.display=''});
    /* janela (com pinheiros, neve e pisca-pisca) acima do Papai Noel, menorzinha: x, y e tamanho (0.72 = 72%) */
    box(els.janela,906,39,JANELA.w,JANELA.h);els.janela.style.transformOrigin='0 0';els.janela.style.transform='scale(.72)';els.janela.style.display='';
    return;
  }
  box(els.janela,JANELA.x,JANELA.y,JANELA.w,JANELA.h);els.janela.style.transform='';
  [els.presentes,els.mesa,els.boneco,els.cal,els.janela,els.guirlanda].forEach(function(e){
    if(!e)return;var x=parseFloat(e.style.left);e.style.display=(x>=visEsq-2)?'':'none';
  });
  /* Papai Noel e rena andam juntos: se faltar um pouquinho de tela à esquerda eles deslizam para a direita; se faltar muito, somem os dois */
  var cabe=visEsq<=90,dx=cabe?Math.max(0,visEsq+4):0;
  [els.papai_noel,els.rena].forEach(function(e){
    if(!e)return;e.style.display=cabe?'':'none';e.style.left=(parseFloat(e.style.left)+dx)+'px';
  });
  if(els.cal)els.cal.style.display=(els.cal.style.display==='none'||agora().mes!==12)?'none':'';
}

/* cor do céu/pinheiros e pisca-pisca conforme a hora */
function cenario(primeira){
  var a=agora(),f=fator(a.min);
  if(primeira){els.ceu.style.transition=els.pinho.style.transition='none';}
  els.ceu.style.backgroundColor=mix(COR.dia.ceu,COR.noite.ceu,f);
  els.pinho.style.backgroundColor=mix(COR.dia.pinho,COR.noite.pinho,f);
  if(primeira){void els.ceu.offsetWidth;els.ceu.style.transition=els.pinho.style.transition='';}
  els.pisca.classList.toggle('on',noite(a.min));
}
function dia(){var a=agora();els.dia.textContent=a.mes===12?a.dia:''}

/* festão no teto: a imagem files/natal/festao.png repetida lado a lado, com as lâmpadas piscando por cima.
   TAM_FESTAO = largura de cada pedaço do festão (px). Menor = mais repetições e festão mais baixo. */
var TAM_FESTAO=280;
function festao(){
  var W=innerWidth,top=els.top,N=Math.max(3,Math.round(W/TAM_FESTAO)),w=W/N,h=Math.round(w*724/2172);
  top.innerHTML='';top.style.height=(h+6)+'px';
  document.documentElement.style.setProperty('--n2-top-h',(h+6)+'px');
  var f=document.createElement('div');f.className='n2-fest';
  f.style.height=h+'px';f.style.backgroundImage='url("'+BASE+'festao.png")';f.style.backgroundSize=w+'px '+h+'px';
  top.appendChild(f);
  /* lâmpadas por cima: acompanham a curva do festão (pontas mais altas, meio mais baixo) */
  var seed=20261214;function R(){seed=(seed*1664525+1013904223)%4294967296;return seed/4294967296}
  var m=Math.max(4,Math.round(w/38)),j=0;
  for(var i=0;i<N;i++){
    for(var k=0;k<m;k++){
      var t=(k+.5)/m,x=i*w+t*w,y=h*(.30+.27*4*t*(1-t))+(R()-.5)*4;
      var col=CORES_LUZ[j%CORES_LUZ.length],d=document.createElement('div');
      d.className='n2-b n2-b'+(j%3);d.style.left=x+'px';d.style.top=y+'px';d.style.setProperty('--lz',col);
      d.style.transform='translate(-50%,0) rotate('+((R()-.5)*24)+'deg)';
      d.innerHTML='<i class="s"></i><i class="v"></i>';top.appendChild(d);j++;
    }
  }
}

/* neve (bolinhas brancas, o tempo todo) — só aparece dentro do vidro por causa da máscara */
var neveLoop=null;
function neve(){
  var cv=els.neve;if(!NEVE){cv.style.display='none';return}
  var ctx=cv.getContext('2d'),S=2,fl=[],gw=VIDRO.x1-VIDRO.x0,gh=VIDRO.y1-VIDRO.y0;
  var vidro=new Image(),vok=false;vidro.onload=function(){vok=true;desenha()};vidro.src=BASE+'janela_vidro.png';
  for(var i=0;i<FLOCOS;i++)fl.push({x:VIDRO.x0+Math.random()*gw,y:VIDRO.y0+Math.random()*gh,r:1.1+Math.random()*2.4,v:16+Math.random()*34,a:Math.random()*6.28,w:.5+Math.random()*1,d:6+Math.random()*14,o:.65+Math.random()*.35});
  function desenha(){
    if(!vok)return;                               /* só desenha depois de carregar o vidro, para a neve nunca aparecer fora dele */
    ctx.globalCompositeOperation='source-over';ctx.clearRect(0,0,cv.width,cv.height);ctx.fillStyle='#fff';
    for(var i=0;i<fl.length;i++){var f=fl[i];ctx.globalAlpha=f.o;ctx.beginPath();ctx.arc(f.x*S,f.y*S,f.r*S,0,6.2832);ctx.fill()}
    ctx.globalAlpha=1;
    ctx.globalCompositeOperation='destination-in';ctx.drawImage(vidro,0,0,cv.width,cv.height);   /* recorta no formato do vidro */
    ctx.globalCompositeOperation='source-over';
  }
  desenha();if(reduzido)return;
  var ult=0,ultDes=0;
  function quadro(t){
    neveLoop=requestAnimationFrame(quadro);
    var dt=Math.min(.05,(t-ult)/1000||0);ult=t;
    for(var i=0;i<fl.length;i++){
      var f=fl[i];f.y+=f.v*dt;f.a+=f.w*dt;f.x+=Math.sin(f.a)*f.d*dt;
      if(f.y>VIDRO.y1+f.r){f.y=VIDRO.y0-f.r;f.x=VIDRO.x0+Math.random()*gw}
      if(f.x<VIDRO.x0-4)f.x=VIDRO.x1+3;if(f.x>VIDRO.x1+4)f.x=VIDRO.x0-3;
    }
    if(t-ultDes>=32){ultDes=t;desenha()}          /* desenha no máx. 30 vezes por segundo (mais leve, a neve cai devagar mesmo) */
  }
  neveLoop=requestAnimationFrame(quadro);
}

/* ---------------- música de Natal + luzes no ritmo ----------------
   Ao abrir o site (no período do tema) toca o MUSICA_ARQUIVO (fica na raiz do site, junto do index.html).
   Enquanto toca, aparecem luzinhas espalhadas pela tela e as lâmpadas do festão piscam no ritmo (graves, médios e agudos).
   Quando a música acaba, as luzinhas somem e fica só o pisca-pisca clássico do festão.
   Obs.: o navegador só deixa tocar som depois que a pessoa mexe na página (clica, toca ou digita). Se ele bloquear o
   início automático, a música começa no primeiro toque/tecla (por exemplo, ao clicar na senha). */
var MUSICA_ARQUIVO='mchris.mp3', MUSICA_VOLUME=.85, MUSICA_LUZES=46;
var TR=[0,0,0];var MUSICA_AJ={r1:1.4,r2:1.3,ref:130,dec:.80,med:.98,piso:.00002};   /* sensibilidade: r1/r2 maiores = só as batidas mais fortes; ref = tempo mínimo (ms) entre duas piscadas */
function musica(){
  if(!ativo())return;
  var au=new Audio(MUSICA_ARQUIVO);au.preload='auto';au.volume=MUSICA_VOLUME;
  var html=document.documentElement,usado=false,fim_=false,ctx=null,an=null,dados=null,raf=0,fake=0,camada=null,btn=null,luzes=[],avgE=[0,0,0],eAnt=[0,0,0],pulso=[0,0,0],ultB=[0,0,0];
  var esperando=['pointerdown','keydown','touchstart'];
  function tirarEspera(){esperando.forEach(function(ev){removeEventListener(ev,tentar,true)})}
  function tentar(){
    if(usado||fim_)return;
    var pr;try{pr=au.play()}catch(e){return}
    if(pr&&pr.then)pr.then(comecou,function(){/* bloqueado: espera o próximo toque */});
    else comecou();
  }
  function comecou(){
    if(usado)return;usado=true;tirarEspera();
    criarLuzes();criarBotao();html.classList.add('n2-festa');
    var AC=window.AudioContext||window.webkitAudioContext,ligou=false;
    try{
      ctx=new AC();
      ctx.resume().then(function(){
        if(ctx.state==='running'&&!fim_){
          var src=ctx.createMediaElementSource(au);an=ctx.createAnalyser();an.fftSize=1024;an.smoothingTimeConstant=0;
          src.connect(an);an.connect(ctx.destination);dados=new Float32Array(an.frequencyBinCount);ligou=true;
        }
        window.natal2.aj=MUSICA_AJ;window.natal2.au=au;window.natal2.tr=TR;window.natal2.modo=ligou?'analisador':'ritmo-fixo';if(!ligou)ritmoFalso();
        loop();
      },function(){ritmoFalso();loop()});
    }catch(e){ritmoFalso();loop()}
  }
  /* se não der para "ouvir" a música, as luzes piscam num ritmo fixo de festa (≈ 110 batidas por minuto) */
  var fakeP=[0,0,0];
  function ritmoFalso(){var t0=performance.now();fake=setInterval(function(){var b=((performance.now()-t0)/545)%4;fakeP=[b%1<.25?1:0,(b+.5)%1<.2?.9:0,Math.random()<.3?1:0]},40)}
  function criarLuzes(){
    camada=document.createElement('div');camada.id='n2-festa';document.body.appendChild(camada);
    var vw=innerWidth,vh=innerHeight,w=document.querySelector('.w'),R=w?w.getBoundingClientRect():{left:vw,right:vw,top:vh,bottom:vh};
    var topo=(parseFloat(getComputedStyle(html).getPropertyValue('--n2-top-h'))||60)+10,n=vw>760?MUSICA_LUZES:Math.round(MUSICA_LUZES*.6),tentativas=0,pos=[];
    while(pos.length<n&&tentativas<900){
      tentativas++;var x=Math.random()*(vw-14),y=topo+Math.random()*(vh-topo-14);
      if(vw<=760){x=Math.random()<.5?-3+Math.random()*4:vw-9-Math.random()*4}            /* celular: só nas margens, para não cobrir o texto */
      else if(x>R.left-12&&x<R.right+12&&y>R.top-12&&y<R.bottom+12)continue;           /* PC: nunca por cima do painel */
      var perto=pos.some(function(q){return Math.abs(q[0]-x)<34&&Math.abs(q[1]-y)<34});if(perto)continue;
      pos.push([x,y]);
    }
    var cores=CORES_LUZ.concat(['#ff7bb0','#ffffff']);
    pos.forEach(function(q,i){
      var d=document.createElement('i');d.className='n2-fl';d.style.left=q[0]+'px';d.style.top=q[1]+'px';d.style.setProperty('--lz',cores[i%cores.length]);
      camada.appendChild(d);luzes.push({el:d,banda:i%3,thr:.3+Math.random()*.6,nivel:0,fest:false});
    });
    /* as lâmpadas do festão também entram no ritmo enquanto a música toca */
    document.querySelectorAll('#n2-top .n2-b').forEach(function(d,i){luzes.push({el:d,banda:i%3,thr:.3+Math.random()*.5,nivel:0,fest:true})});
  }
  function criarBotao(){
    btn=document.createElement('button');btn.id='n2-som';btn.type='button';btn.textContent='♪ Parar música';
    btn.onclick=function(){au.pause();fim()};document.body.appendChild(btn);
  }
  function loop(){
    if(fim_)return;raf=requestAnimationFrame(loop);
    var p=[0,0,0];
    if(an){
      an.getFloatFrequencyData(dados);
      var f=[[1,6],[7,40],[41,160]],agora_=performance.now();          /* graves, médios, agudos */
      for(var b=0;b<3;b++){
        /* o analisador entrega decibéis; volto para volume "de verdade" e procuro SALTOS de volume na banda = batida/sino */
        var e=0,n=f[b][1]-f[b][0]+1;for(var k=f[b][0];k<=f[b][1];k++)e+=Math.pow(10,dados[k]/20);e/=n;
        var sobe=e/(eAnt[b]+1e-9);
        if(e>MUSICA_AJ.piso&&e>avgE[b]*MUSICA_AJ.r1&&sobe>MUSICA_AJ.r2&&agora_-ultB[b]>MUSICA_AJ.ref){pulso[b]=1;ultB[b]=agora_;TR[b]++}
        avgE[b]=avgE[b]*MUSICA_AJ.med+e*(1-MUSICA_AJ.med);eAnt[b]=e;pulso[b]*=MUSICA_AJ.dec;p[b]=pulso[b];
      }
    }else p=fakeP;
    for(var i=0;i<luzes.length;i++){
      var L=luzes[i],pb=p[L.banda];if(an&&L.vis!==TR[L.banda]){L.vis=TR[L.banda];L.on=Math.random()<.5}var alvo=(an?L.on:pb>L.thr)&&pb>.25?.5+.5*pb:0;
      L.nivel=Math.max(L.nivel*.75,alvo);
      L.el.style.opacity=(.14+.86*L.nivel).toFixed(2);
    }
  }
  function fim(){
    if(fim_)return;fim_=true;tirarEspera();cancelAnimationFrame(raf);clearInterval(fake);
    if(camada){var c=camada;c.classList.add('sai');setTimeout(function(){if(c.parentNode)c.parentNode.removeChild(c)},900)}    /* as luzinhas somem */
    if(btn&&btn.parentNode)btn.parentNode.removeChild(btn);
    luzes.forEach(function(L){if(L.fest)L.el.style.opacity=''});                     /* festão volta ao pisca clássico */
    html.classList.remove('n2-festa');
    try{if(ctx)ctx.close()}catch(e){}
  }
  au.addEventListener('ended',fim);
  au.addEventListener('error',function(){fim_=true;tirarEspera()});                  /* sem arquivo: fica tudo como era */
  tentar();                                                                          /* tenta tocar já; se o navegador bloquear, espera o 1º toque */
  if(!usado)esperando.forEach(function(ev){addEventListener(ev,tentar,true)});
}

/* ---------------- liga tudo ---------------- */
function iniciar(){
  montar();
  var tocou=false;window.natal2.tocar=function(){if(tocou)return;tocou=true;musica()};   /* a música só começa DEPOIS do login */
  try{if(sessionStorage.getItem('rm_token'))window.natal2.tocar()}catch(e){}
  setInterval(function(){cenario(false);dia();escala()},20000);   /* atualiza cor, pisca-pisca e dia */
  var tm;addEventListener('resize',function(){clearTimeout(tm);tm=setTimeout(function(){escala();festao()},120)});
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',iniciar);else iniciar();
})();

/* ==================== NATAL 2 — FIM ==================== */
