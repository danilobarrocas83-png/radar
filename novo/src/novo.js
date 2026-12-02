/* ============================================================
   Novant Prospect: login, acessos, avisos, transferência e importação.
   Estas funções substituem as de mesmo nome definidas antes.
   ============================================================ */
var NP_LOGIN = { modo:"entrar", erro:"", ocupado:false, temDono:null };
var NP_TIME_ANTIGO = [["Guilherme Alencar","guilherme.alencar","vendedor","v14"],["Felipe","felipe","vendedor","v17"],["Ivyna","ivyna","vendedor","v18"],["Victor Matheus","victor.matheus","vendedor","v19"],["Victor","victor","vendedor","v20"],["Kawan","kawan","vendedor","v21"],["Danilo","danilo","dono","gestor"]];

function npB(tipo, k){ return NPD.temArquivo ? null : NP_BASE[tipo][k]; }
function npCampo(id, rot, tipo, ph, auto){
  return el("div",{style:"display:flex;flex-direction:column;gap:8px"},[
    el("label",{for:id,style:"font-size:13px;font-weight:600",text:rot}),
    el("input",{class:"fld",id:id,type:tipo,placeholder:ph||"",autocomplete:auto||"off",autocapitalize:"none",spellcheck:"false",style:"height:54px;border-radius:16px;font-size:16px"})]);
}
function npVal(id){ var e=document.getElementById(id); return e?e.value:""; }

/* ---------- entrada com usuário e senha ---------- */
function npGate(){
  var L=NP_LOGIN, primeiro=L.temDono===false, form;
  var enviar=function(ev){
    if(ev) ev.preventDefault();
    if(L.ocupado) return;
    var u=npVal("np-u").trim().toLowerCase(), s=npVal("np-s"), nome=npVal("np-n").trim();
    if(!u||!s||(primeiro&&!nome)){ L.erro="Preencha todos os campos."; npSoltar(); render(); return; }
    L.ocupado=true; L.erro=""; npSoltar(); render();
    var p=primeiro?NPB.rpc("criar_primeiro_dono",{ p_usuario:u, p_nome:nome, p_senha:s }).then(function(){ return NPB.entrar(u,s); }):NPB.entrar(u,s);
    p.then(function(id){ NPD.eu=id; return npCarregar(); })
     .then(function(){ L.ocupado=false; L.temDono=true; NP.view=null; render(); })
     .catch(function(e){ L.ocupado=false; L.erro=String(e.message||e); NPD.eu=null; STATE.vend=null; render(); });
  };
  form=el("form",{style:"width:100%;max-width:400px;display:flex;flex-direction:column;gap:20px",onsubmit:enviar},[
    el("div",{style:"display:flex;flex-direction:column;gap:8px"},[
      el("span",{class:"pill k",style:"align-self:flex-start",text:primeiro?"Primeiro acesso":"Acesso individual"}),
      el("h2",{style:"font-size:34px;letter-spacing:-.03em;font-weight:600",text:primeiro?"Criar o acesso do dono":"Entrar"}),
      el("p",{class:"mut",text:primeiro?"O sistema ainda não tem ninguém cadastrado. Crie o seu acesso para começar.":"Use o usuário e a senha que você recebeu."})]),
    primeiro?npCampo("np-n","Seu nome","text","Ícaro Costa","name"):null,
    npCampo("np-u","Usuário","text","nome.sobrenome","username"),
    npCampo("np-s",primeiro?"Crie uma senha (mínimo 8 caracteres)":"Senha","password","",primeiro?"new-password":"current-password"),
    L.erro?el("div",{class:"pill w",role:"alert",style:"white-space:normal;border-radius:14px;padding:10px 14px",text:L.erro}):null,
    el("button",{class:"btn",type:"submit",style:"min-height:56px;font-size:16px",text:L.ocupado?"Entrando":primeiro?"Criar e entrar":"Entrar no meu painel"}),
    primeiro?null:el("span",{class:"sm mut",text:"Esqueceu a senha? Fale com o Ícaro."})
  ]);
  return el("div",{class:"np-gate"},[
    el("section",{class:"np-gl"},[
      el("div",{class:"orb","aria-hidden":"true"}),
      el("div",{class:"row",style:"position:relative"},[el("img",{src:NP_LOGO,alt:"Novant",style:"height:22px"}),el("span",{style:"font-size:13px;letter-spacing:.32em;color:rgba(249,249,249,.72)",text:"PROSPECT"})]),
      el("div",{style:"position:relative;display:flex;flex-direction:column;gap:18px"},[
        el("h1",{text:"Prospecção guiada por dados."}),
        el("p",{style:"font-size:17px;color:rgba(249,249,249,.68);max-width:520px",text:"Cada contato feito alimenta o sistema. Ele mostra quais segmentos respondem, quem está performando e onde focar."})]),
      el("div",{style:"position:relative;font-size:12px;color:rgba(249,249,249,.5)",text:"Acesso restrito ao time Novant"})
    ]),
    el("section",{class:"np-gr"},[form])
  ]);
}
function npSoltar(){ try{ var a=document.activeElement; if(a&&a.blur) a.blur(); }catch(e){} }
function npSair(){ NPB.sair(); NPD.eu=null; NPD.carregado=false; STATE.vend=null; NP.view=null; NP.aberto=null; NP.ret=null; NP_LOGIN.erro=""; render(); }

/* ---------- menu ---------- */
function npNaoLidos(){ return NPD.avisos.filter(function(a){ return !a.lido; }).length; }
function npMenu(){
  var v=STATE.vend, av=npNaoLidos();
  if(v.gestor){
    var tr=npTransferidos().filter(function(x){ return !x.t.paraId||x.t.paraId===v.id; }).length, par=npParadas("",7).length;
    return [["visao","Visão geral"],["transferidos","Transferidos",tr,true],["funil","CRM"],["time","Time comercial"],["mercado","Inteligência de mercado"],["alertas","Alertas",par,false],["avisos","Avisos",av,true],["scripts","Respostas prontas"],["acessos","Acessos e logins"],["importar","Importar dados"]];
  }
  var pend=npPendentes(v.id).length, fila=loteDoDia(v.id).fila, conv=npParadas(v.id,0).length;
  return [["hoje","Meu dia"],["followups","Follow-ups",pend,true],["funil","Meu funil",conv,false],["fila","Minha fila",fila,false],["avisos","Avisos",av,true],["resultados","Meus resultados"],["scripts","Respostas prontas"]];
}
function npShell(){
  var v=STATE.vend;
  if(!NP.view) NP.view=v.gestor?"visao":"hoje";
  var side=el("nav",{class:"np-side","aria-label":"Menu"},[el("div",{class:"cap",text:v.gestor?"GESTÃO":"MEU TRABALHO"})]);
  npMenu().forEach(function(i){
    side.appendChild(el("button",{class:"np-nav"+(NP.view===i[0]?" on":""),onclick:function(){ npIr(i[0]); }},[
      el("span",{text:i[1]}), i[2]?el("span",{class:"b"+(i[3]?" hot":""),text:npNum(i[2])}):null ]));
  });
  side.appendChild(el("div",{class:"grow"}));
  side.appendChild(el("button",{class:"np-nav",onclick:npSair},[el("span",{text:"Sair"})]));
  side.appendChild(el("div",{class:"np-brand"},[el("img",{src:NP_LOGO,alt:"Novant"}),el("span",{text:"PROSPECT"})]));
  var main=el("main",{class:"np-main"});
  var barra=npBarraConfirmar(); if(barra) main.appendChild(barra);
  var telas={hoje:npViewHoje, followups:npViewFollowups, funil:npViewFunil, fila:npViewFila, resultados:npViewResultados, scripts:npViewScripts,
             visao:npViewVisao, transferidos:npViewTransferidos, time:npViewTime, mercado:npViewMercado, alertas:npViewAlertas,
             avisos:npViewAvisos, acessos:npViewAcessos, importar:npViewImportar};
  var tela=telas[NP.view];
  if(!tela || (!v.gestor && ["visao","transferidos","time","mercado","alertas","acessos","importar"].indexOf(NP.view)>=0)) tela=telas[v.gestor?"visao":"hoje"];
  tela(main);
  return el("div",{class:"np-app"},[side, main]);
}

/* ---------- transferência para os donos ---------- */
function npTransfLead(l){
  var x=NPD.leads[l.id]; if(!x||!x.transferido_para) return null;
  var d=x.transferido_em?dataBR(dataLocal(new Date(x.transferido_em))):"";
  return { para:npPrimeiro(nomeVend(x.transferido_para)), paraId:x.transferido_para, por:npPrimeiro(nomeVend(x.transferido_por||x.vendedor)), data:d, motivo:x.transf_motivo||"", recado:x.transf_recado||"" };
}
function npTransf(){ return null; }
function npTransferir(l, para, motivo, recado){
  var v=STATE.vend, dono=npGestores().filter(function(g){ return npPrimeiro(g.nome)===para&&!g.inativo; })[0];
  if(!dono){ toast("Escolha para quem transferir"); return; }
  var rec=String(recado||"").replace(/\n/g," ").trim();
  salvarReg(l.id,{ s:"proposta", d:HOJE, tipo:"transferencia", texto:motivo+(rec?" · "+rec:""),
    extra:{ transferido_para:dono.id, transferido_por:v.id, transferido_em:new Date().toISOString(), transf_motivo:motivo, transf_recado:rec },
    aviso:{ para:dono.id, de:v.id, tipo:"transferencia", lead_id:l.id, texto:npPrimeiro(v.nome)+" transferiu "+l.empresa+" para você. Motivo: "+motivo.toLowerCase()+"." } }, l.vend, true);
  NP.tr={lead:l.id, para:para};
  toast("Transferido para "+para);
  render();
}
function npTransferidos(){
  var out=[];
  todosLeads().forEach(function(l){
    var r=npReg(l); if(!r||r.s!=="proposta") return;
    out.push({l:l, r:r, t:npTransfLead(l)||{}, d:diasDesde(r.d)});
  });
  return out.sort(function(a,b){ return b.d-a.d; });
}
function npViewTransferidos(main){
  var v=STATE.vend, todos=npTransferidos();
  var lista=NP.trTodos?todos:todos.filter(function(x){ return !x.t.paraId||x.t.paraId===v.id; });
  npHead(main, "Leads que os vendedores passaram para vocês", "Transferidos",
    npSeg([["eu","Para mim"],["todos","Todos"]], NP.trTodos?"todos":"eu", function(k){ NP.trTodos=(k==="todos"); render(); }));
  if(!lista.length){ main.appendChild(el("div",{class:"np-card"},[el("div",{class:"mid",text:"Nenhum lead aguardando"}),el("p",{class:"mut",text:"Quando um vendedor transferir uma conversa, ela aparece aqui com o motivo e o recado."})])); return; }
  var g=el("section",{class:"np-grid w"});
  lista.forEach(function(x){
    var l=x.l, t=x.t, txt=npTextoDono(l, t.por||nomeVend(l.vend)), link=waLink(l.wa, txt);
    g.appendChild(el("article",{class:"np-card h"},[
      el("div",{class:"row sb wrap"},[el("span",{class:"pill "+(x.d>=1?"o":"k"),text:x.d===0?"Transferido hoje":"Aguardando há "+x.d+(x.d===1?" dia":" dias")}),el("span",{class:"sm mut",text:"por "+(t.por||nomeVend(l.vend))+(t.para?" para "+t.para:"")})]),
      el("button",{class:"mid",style:"border:0;background:transparent;padding:0;text-align:left",onclick:function(){ NP.aberto=l.id; render(); },text:l.empresa}),
      el("p",{class:"mut",style:"font-size:14px",text:[String(l.nicho||"").replace("/"," · "),l.cidade,l.wa].filter(Boolean).join(" · ")}),
      t.motivo?el("div",{class:"row wrap"},[el("span",{class:"pill w",text:t.motivo})]):null,
      t.recado?el("div",{class:"msg",style:"background:var(--soft);color:var(--ink)",text:t.recado}):null,
      el("div",{class:"row wrap"},[
        link?el("a",{class:"btn",href:link,target:"_blank",rel:"noopener",text:"Abrir WhatsApp do cliente"}):el("span",{class:"pill w",text:"Sem WhatsApp cadastrado"}),
        el("button",{class:"btn gh",onclick:function(){ NP.aberto=l.id; render(); },text:"Abrir ficha"})])
    ]));
  });
  main.appendChild(g);
}

/* ---------- avisos ---------- */
function npViewAvisos(main){
  npHead(main, "O que aconteceu e pede a sua atenção", "Avisos");
  var novos=NPD.avisos.filter(function(a){ return !a.lido; });
  if(novos.length){
    novos.forEach(function(a){ a.lido=true; NPB.atualizar("avisos", a.id, { lido:true }).catch(function(){}); });
    setTimeout(pedirRender, 1500);
  }
  if(!NPD.avisos.length){ main.appendChild(el("div",{class:"np-card"},[el("div",{class:"mid",text:"Nenhum aviso por enquanto"}),el("p",{class:"mut",text:"Transferências e outros avisos aparecem aqui assim que acontecem."})])); return; }
  main.appendChild(el("section",{class:"np-card"},[el("div",{class:"list"},NPD.avisos.map(function(a){
    var quando=a.criado_em?new Date(a.criado_em):null;
    return el("div",{class:"li"},[
      el("span",{class:"np-av s","aria-hidden":"true",text:iniciais(nomeVend(a.de)||"N")}),
      el("div",{class:"tx"},[el("div",{style:"font-weight:600;white-space:normal",text:a.texto}),el("div",{class:"sm mut",text:quando?dataBR(dataLocal(quando))+" às "+("0"+quando.getHours()).slice(-2)+":"+("0"+quando.getMinutes()).slice(-2):""})]),
      a.lead_id&&NPD.leads[a.lead_id]?el("button",{class:"btn sm",onclick:function(){ NP.aberto=a.lead_id; render(); },text:"Abrir"}):null
    ]); }))]));
}

/* ---------- acessos: só os donos ---------- */
function npViewAcessos(main){
  var A=NP.ac||(NP.ac={papel:"vendedor",erro:"",ok:"",ocupado:false,sug:null});
  npHead(main, "Só os donos enxergam esta tela", "Acessos e logins");
  var tb=el("table",{class:"tb"},[el("thead",{},[el("tr",{},["Pessoa","Usuário","Perfil","Leads na fila","Situação",""].map(function(c){ return el("th",{text:c}); }))])]), corpo=el("tbody",{});
  NPD.perfis.forEach(function(p){
    corpo.appendChild(el("tr",{},[
      el("td",{},[el("span",{class:"row"},[el("span",{class:"np-av s","aria-hidden":"true",text:iniciais(p.nome)}),el("b",{text:p.nome})])]),
      el("td",{class:"mut",text:p.usuario}),
      el("td",{},[el("span",{class:"pill"+(p.papel==="dono"?" o":""),text:p.papel==="dono"?"Dono":"Vendedor"})]),
      el("td",{text:p.papel==="dono"?"Vê tudo":npNum(nLeadsDe(p.id))}),
      el("td",{text:p.ativo?"Ativo":"Bloqueado"}),
      el("td",{},[p.id===NPD.eu?null:el("button",{class:"btn gh sm",onclick:function(){
        NPB.atualizar("perfis", p.id, { ativo:!p.ativo }).then(function(){ p.ativo=!p.ativo; npEquipe(); toast(p.ativo?"Acesso liberado":"Acesso bloqueado"); render(); }).catch(function(e){ toast(e.message); });
      },text:p.ativo?"Bloquear":"Liberar"})])
    ]));
  });
  tb.appendChild(corpo);
  var faltam=NP_TIME_ANTIGO.filter(function(t){ return !NPD.perfis.some(function(p){ return p.usuario===t[1]||p.legado_id===t[3]; }); });
  var criar=function(ev){
    if(ev) ev.preventDefault(); if(A.ocupado) return;
    var nome=npVal("np-an").trim(), u=npVal("np-au").trim().toLowerCase(), s=npVal("np-as");
    A.erro=""; A.ok="";
    if(!nome||!u||!s){ A.erro="Preencha nome, usuário e senha."; npSoltar(); render(); return; }
    A.ocupado=true; npSoltar(); render();
    var leg=(NP_TIME_ANTIGO.filter(function(t){ return t[1]===u; })[0]||[])[3]||null;
    NPB.rpc("criar_acesso",{ p_usuario:u, p_nome:nome, p_papel:A.papel, p_senha:s, p_legado:leg })
      .then(function(){ return NPB.perfis(); })
      .then(function(ps){ NPD.perfis=ps; npEquipe(); A.ocupado=false; A.sug=null; A.ok="Acesso criado para "+nome+". Usuário: "+u; render(); })
      .catch(function(e){ A.ocupado=false; A.erro=String(e.message||e); render(); });
  };
  var form=el("form",{class:"np-card dark",onsubmit:criar},[
    el("h2",{class:"t",text:"Criar acesso"}),
    npCampo("np-an","Nome","text","Nome da pessoa","off"), npCampo("np-au","Usuário","text","nome.sobrenome","off"), npCampo("np-as","Senha, definida por você","password","Mínimo 8 caracteres","new-password"),
    el("div",{class:"row"},[["vendedor","Vendedor"],["dono","Dono"]].map(function(o){ return el("button",{type:"button",class:"opt"+(A.papel===o[0]?" on":""),style:"flex:1 1 0",onclick:function(){ A.sug={n:npVal("np-an"),u:npVal("np-au")}; A.papel=o[0]; npSoltar(); render(); },text:o[1]}); })),
    A.erro?el("div",{class:"pill w",role:"alert",style:"white-space:normal;border-radius:14px;padding:10px 14px",text:A.erro}):null,
    A.ok?el("div",{class:"pill o",role:"status",style:"white-space:normal;border-radius:14px;padding:10px 14px",text:A.ok}):null,
    el("button",{class:"btn inv",type:"submit",text:A.ocupado?"Criando":"Criar acesso"}),
    el("p",{class:"sm mut",text:"Ninguém se cadastra sozinho. Você cria, envia o usuário e a senha, e pode bloquear a qualquer momento."})
  ]);
  main.appendChild(el("section",{class:"np-grid w",style:"align-items:start"},[
    el("article",{class:"np-card span2"},[el("div",{class:"row sb wrap"},[el("h2",{class:"t",text:"Pessoas com acesso"}),el("span",{class:"sm mut",text:npPl(NPD.perfis.length,"pessoa","pessoas")})]),el("div",{class:"scroll"},[tb]),
      faltam.length?el("div",{style:"display:flex;flex-direction:column;gap:8px"},[el("span",{class:"sm mut",text:"Do time atual, ainda falta criar o acesso de:"}),
        el("div",{class:"row wrap",style:"gap:8px"},faltam.map(function(t){ return el("button",{class:"opt",onclick:function(){ A.sug={n:t[0],u:t[1]}; A.papel=t[2]; A.erro=""; A.ok=""; npSoltar(); render(); },text:t[0]}); }))]):null]),
    form
  ]));
  if(A.sug){ var s=A.sug; A.sug=null; setTimeout(function(){ var a=document.getElementById("np-an"), b=document.getElementById("np-au"); if(a) a.value=s.n||""; if(b) b.value=s.u||""; var c=document.getElementById("np-as"); if(c&&s.n&&s.u) npTry(function(){ c.focus(); }); },30); }
}

/* ---------- importação do sistema antigo: só os donos ---------- */
var NP_IMP = { rodando:false, linhas:[], feito:false, erro:"" };
var NP_ANTIGO = { pagina:"https://danilobarrocas83-png.github.io/radar/radar.html", bruto:"https://raw.githubusercontent.com/danilobarrocas83-png/radar/",
  versoes:["8a7543f902f633cfe1ebc0d30635becb9a746a05","71ac8f0a1a8d77a62ab0ba930b917057dc165b8d","29c68ea15e4f4a5430db6e1f18e6dbd9c0f2e87b","572cfce07db7e7f7c4dab4539562d99a0e5610e8","9cbb24e2d9f0b0b390f246e735123e31e7a0ac02","519a691ea19c274ee787851e55c84e69b4b38b54","75cf6e0fb9e9e688876a90794c8d6a935cdb8398","0bb701a356debc5582aa3f6ead4544cb3878b5cb","75daede6087b1ad08e1e1bd77e1f8fd9fb43c529","72de5c9cbb68749e197391a97c75735938b68a6f"] };
function npImpLog(t){ NP_IMP.linhas.push(t); if(NP.view==="importar"&&!digitando()) render(); }
function npExtrai(html, nome){
  var k=html.indexOf("var "+nome+"="); if(k<0) return null;
  var i=k+nome.length+5, abre=html[i], fecha=abre==="["?"]":"}", d=0, j=i, str=false, esc=false, c;
  for(;j<html.length;j++){ c=html[j];
    if(str){ if(esc) esc=false; else if(c==="\\") esc=true; else if(c==='"') str=false; }
    else if(c==='"') str=true; else if(c===abre) d++; else if(c===fecha){ d--; if(!d) break; } }
  return JSON.parse(html.slice(i,j+1));
}
function npFsValor(v){ if(!v) return null; if("stringValue" in v) return v.stringValue; if("timestampValue" in v) return v.timestampValue; if("booleanValue" in v) return v.booleanValue; return null; }
function npFsLer(banco, token, colecao){
  var tudo=[], base="https://firestore.googleapis.com/v1/projects/"+banco.projeto+"/databases/(default)/documents";
  function pg(cursor){
    var q={ from:[{collectionId:colecao}], orderBy:[{field:{fieldPath:"__name__"},direction:"ASCENDING"}], limit:2000 };
    if(cursor) q.startAt={ values:[{referenceValue:cursor}], before:false };
    return fetch(base+":runQuery",{ method:"POST", headers:{"Content-Type":"application/json","Authorization":"Bearer "+token}, body:JSON.stringify({structuredQuery:q}) })
      .then(function(r){ if(!r.ok) throw new Error("O banco antigo recusou a leitura ("+r.status+")"); return r.json(); })
      .then(function(arr){ var docs=(arr||[]).filter(function(x){ return x&&x.document; }).map(function(x){ return x.document; });
        docs.forEach(function(d){ var o={}, f=d.fields||{}; Object.keys(f).forEach(function(k){ o[k]=npFsValor(f[k]); }); tudo.push(o); });
        return docs.length<2000?tudo:pg(docs[docs.length-1].name); });
  }
  return pg(null);
}
function npEmLotes(lista, n, fn){ var i=0; function prox(){ if(i>=lista.length) return Promise.resolve(); var parte=lista.slice(i,i+n); i+=n; return fn(parte, i).then(prox); } return prox(); }
function npImportar(){
  if(NP_IMP.rodando) return;
  NP_IMP={ rodando:true, linhas:[], feito:false, erro:"" }; render();
  var atual, equipe, banco, antigos={}, ativ, hist, porLegado={};
  NPD.perfis.forEach(function(p){ if(p.legado_id) porLegado[p.legado_id]=p.id; });
  npImpLog("Lendo a base de leads atual do sistema antigo.");
  fetch(NP_ANTIGO.pagina,{cache:"no-store"}).then(function(r){ if(!r.ok) throw new Error("Não consegui abrir o sistema antigo ("+r.status+")"); return r.text(); })
  .then(function(html){
    atual=npExtrai(html,"LEADS_EMBUTIDOS")||[]; equipe=npExtrai(html,"EQUIPE_FIXA")||[];
    var m=/projeto:\s*"([^"]+)"[\s\S]{0,400}?chave:\s*"([^"]+)"/.exec(html); if(!m) throw new Error("Não achei a configuração do banco antigo");
    banco={ projeto:m[1], chave:m[2] };
    npImpLog(npNum(atual.length)+" leads na base atual. Buscando o cadastro das empresas já trabalhadas.");
    return npEmLotes(NP_ANTIGO.versoes, 1, function(parte){
      return fetch(NP_ANTIGO.bruto+parte[0]+"/radar.html").then(function(r){ return r.ok?r.text():""; }).then(function(t){
        (t?npExtrai(t,"LEADS_EMBUTIDOS")||[]:[]).forEach(function(l){ if(!antigos[l.id]) antigos[l.id]=l; }); });
    });
  }).then(function(){
    npImpLog(npNum(Object.keys(antigos).length)+" empresas encontradas no histórico. Lendo as marcações do time.");
    return fetch("https://identitytoolkit.googleapis.com/v1/accounts:signUp?key="+encodeURIComponent(banco.chave),{ method:"POST", headers:{"Content-Type":"application/json"}, body:JSON.stringify({returnSecureToken:true}) })
      .then(function(r){ if(!r.ok) throw new Error("O banco antigo recusou o acesso ("+r.status+")"); return r.json(); });
  }).then(function(j){
    return npFsLer(banco, j.idToken, "atividade").then(function(a){ ativ=a; return npFsLer(banco, j.idToken, "historico"); }).then(function(h){ hist=h; });
  }).then(function(){
    npImpLog(npNum(ativ.length)+" marcações e "+npNum(hist.length)+" toques lidos. Gravando no sistema novo.");
    var idsAtuais={}, linhas={}, fora={zz_teste:1,v99:1};
    var base=function(l, arq){ return { id:l.id, empresa:l.empresa||l.id, nicho:l.nicho||null, cidade:l.cidade||null, uf:l.cidade?String(l.cidade).split(/,\s*|\s+-\s+/).pop().trim().slice(0,2).toUpperCase():null,
      wa:l.wa||null, tel:l.tel||null, email:l.email||null, cnpj:l.cnpj||null, capital:l.cap?Math.round(+l.cap):null, prio:l.prio||null, gancho:l.gancho||null, oferta:l.oferta||null,
      fonte:l.fonte||(l.pageId?"anuncios":null), lote:l.loteData||null, vendedor:porLegado[l.vend]||null, vendedor_legado:l.vend||null, status:"novo", motivo:null, primeira_em:null, ultima_em:null, nota:null, arquivado:arq }; };
    atual.forEach(function(l){ idsAtuais[l.id]=1; linhas[l.id]=base(l,false); });
    /* cada lead fica com a marcação mais recente; lead da base atual só aceita a do dono atual */
    ativ.forEach(function(x){
      if(!x||!x.lead||!x.vend||!x.s||fora[x.vend]) return;
      var L=linhas[x.lead];
      if(!L){ var a=antigos[x.lead]; L=linhas[x.lead]=base(a||{id:x.lead,empresa:x.lead,vend:x.vend},true); L.vendedor=porLegado[x.vend]||null; L.vendedor_legado=x.vend; }
      else if(!L.arquivado && L.vendedor_legado!==x.vend) return;
      var d=String(x.d||"").slice(0,10)||null;
      if(L.ultima_em && d && d<L.ultima_em) return;
      if(L.arquivado){ L.vendedor=porLegado[x.vend]||null; L.vendedor_legado=x.vend; }
      L.status=x.s; L.motivo=x.m||null; L.ultima_em=d; L.primeira_em=String(x.p||"").slice(0,10)||d; L.nota=x.o||null;
    });
    var lista=Object.keys(linhas).map(function(k){ return linhas[k]; });
    var semDono=lista.filter(function(l){ return !l.arquivado&&!l.vendedor; }).length;
    if(semDono) npImpLog("Atenção: "+npNum(semDono)+" leads da base atual são de vendedores que ainda não têm acesso criado. Eles entram sem dono e só os donos enxergam.");
    return npEmLotes(lista, 400, function(parte, i){ return NPB.upsert("leads", parte).then(function(){ if(i%2000<400) npImpLog("Leads gravados: "+npNum(Math.min(i,lista.length))+" de "+npNum(lista.length)); }); })
      .then(function(){ return NPB.apagarImportados(); })
      .then(function(){
        var evs=hist.filter(function(x){ return x&&x.lead&&x.vend&&x.s&&!fora[x.vend]&&linhas[x.lead]; }).map(function(x){
          return { lead_id:x.lead, autor:porLegado[x.vend]||null, autor_legado:x.vend, tipo:"toque", status:x.s, motivo:x.m||null, dia:String(x.d||x.ts||"").slice(0,10)||HOJE, primeiro:x.p1===true, criado_em:x.ts||x.t||new Date().toISOString() }; });
        return npEmLotes(evs, 500, function(parte){ return NPB.inserir("eventos", parte); }).then(function(){ npImpLog("Histórico gravado: "+npNum(evs.length)+" toques."); });
      });
  }).then(function(){ npImpLog("Recarregando o sistema com os dados importados."); return npCarregar(); })
  .then(function(){ NP_IMP.rodando=false; NP_IMP.feito=true; npImpLog("Importação concluída."); render(); })
  .catch(function(e){ NP_IMP.rodando=false; NP_IMP.erro=String(e.message||e); render(); });
}
function npViewImportar(main){
  npHead(main, "Traz os leads e todo o histórico do sistema antigo", "Importar dados");
  var total=Object.keys(NPD.leads).length, semAcesso=NP_TIME_ANTIGO.filter(function(t){ return !NPD.perfis.some(function(p){ return p.legado_id===t[3]; }); });
  main.appendChild(el("section",{class:"np-grid w",style:"align-items:start"},[
    el("article",{class:"np-card"},[el("h2",{class:"t",text:"Como funciona"}),
      el("p",{class:"mut",text:"O sistema lê a base de leads e todas as marcações do sistema antigo e copia para cá. Nada é alterado no sistema antigo. Pode ser repetida: ela atualiza o que mudou, sem duplicar."}),
      el("div",{class:"row wrap"},[el("span",{class:"pill",text:npNum(total)+" leads neste sistema"}),el("span",{class:"pill",text:npNum(NPD.eventos.length)+" toques no histórico"})]),
      semAcesso.length?el("div",{class:"np-card warn",style:"padding:16px;border-radius:20px;font-size:13px",text:"Antes de importar, crie o acesso de: "+semAcesso.map(function(t){ return t[0]; }).join(", ")+". Os leads de quem ainda não tem acesso entram sem dono."}):null,
      el("div",{class:"row wrap"},[el("button",{class:"btn",onclick:npImportar,disabled:NP_IMP.rodando?"":null,text:NP_IMP.rodando?"Importando":"Importar agora"}),semAcesso.length?el("button",{class:"btn gh",onclick:function(){ npIr("acessos"); },text:"Criar acessos"}):null]),
      el("p",{class:"sm mut",text:"Atenção: depois que o time começar a trabalhar aqui, uma nova importação traz de volta o estado do sistema antigo para os leads da base atual."})]),
    el("article",{class:"np-card dark"},[el("span",{class:"cap2",text:"ANDAMENTO"}),
      NP_IMP.linhas.length?el("div",{style:"display:flex;flex-direction:column;gap:8px;font-size:14px"},NP_IMP.linhas.map(function(t){ return el("div",{text:t}); })):el("p",{class:"mut",text:"Nenhuma importação em andamento."}),
      NP_IMP.erro?el("div",{class:"pill w",role:"alert",style:"white-space:normal;border-radius:14px;padding:10px 14px",text:"A importação parou: "+NP_IMP.erro}):null,
      NP_IMP.feito?el("span",{class:"pill o",style:"align-self:flex-start",text:"Concluída"}):null])
  ]));
}

/* ---------- desenho e partida ---------- */
function render(){
  if(typeof NP==="undefined"||!NP) return;
  if(digitando()){ RENDER_PEND=true; return; }
  RENDER_PEND=false;
  CACHE_DIA={}; CACHE_FUP={}; CACHE_LEADS=null; NP_VIVO=null;
  var root=document.getElementById("root"), y=window.scrollY;
  var ds=document.querySelector(".np-sheet"), dy=ds?ds.scrollTop:0;
  root.innerHTML="";
  if(NP_LOGIN.temDono===null || (NPD.eu && !NPD.carregado && !NP_LOGIN.erro)){ root.appendChild(el("div",{class:"np-load"},[el("div",{class:"np-ring"}),el("div",{text:"Carregando o Novant Prospect"})])); return; }
  if(!STATE.vend){ root.appendChild(npGate()); return; }
  root.appendChild(npShell());
  if(NP.aberto){ var f=npFicha(); if(f){ root.appendChild(f); var n=f.querySelector(".np-sheet"); if(n&&dy) n.scrollTop=dy; } else NP.aberto=null; }
  if(y) window.scrollTo(0,y);
}
document.addEventListener("focusout", function(){ setTimeout(function(){ if(RENDER_PEND&&!digitando()) render(); },60); });
window.addEventListener("online", npEscoar);
setInterval(function(){ if(FILA.length) npEscoar(); }, 20000);
setInterval(function(){ var h=dataLocal(); if(h!==HOJE){ HOJE=h; pedirRender(); } if(!document.hidden && !digitando()) npAtualizar(); }, 300000);
document.addEventListener("visibilitychange", function(){ if(!document.hidden && NPD.carregado && Date.now()-(NP.visto||0)>60000){ NP.visto=Date.now(); npAtualizar(); } });
(function(){
  render();
  NPB.sessao().then(function(id){
    if(id){ NPD.eu=id; NP_LOGIN.temDono=true; render(); return npCarregar().then(function(){ render(); }); }
    return NPB.rpc("tem_dono").then(function(t){ NP_LOGIN.temDono=!!t; render(); });
  }).catch(function(e){ NP_LOGIN.temDono=true; NP_LOGIN.erro=String(e.message||e); NPD.eu=null; STATE.vend=null; render(); });
})();
