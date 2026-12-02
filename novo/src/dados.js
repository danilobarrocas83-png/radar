/* ============================================================
   Novant Prospect: dados.
   Liga as regras de prospecção (motor.js) ao banco no Supabase.
   ============================================================ */
var NP_URL = "https://lzdikbhtlufaryoeiqze.supabase.co";
var NP_CHAVE = "sb_publishable_y0RqzBmK971MTkizz7V2ag_1uc3FltO";   /* chave pública: quem protege os dados são as regras do banco */
var NP_DOMINIO_LOGIN = "@novantprospect.app";

var NPD = { perfis:[], eu:null, leads:{}, eventos:[], avisos:[], ranking:{}, rankingEm:0, marca:"", carregado:false, temArquivo:false, erro:"" };
var FILA = [];            /* marcações ainda não gravadas no banco */
var HIST = { linhas:[] }; /* histórico de toques, no formato que as telas usam */
var RENDER_PEND = false, CACHE_FUP = {};
var COLS_LEAD = "id,empresa,nicho,cidade,uf,wa,tel,email,cnpj,capital,prio,gancho,oferta,fonte,lote,vendedor,vendedor_legado,status,motivo,primeira_em,ultima_em,nota,reuniao_em,transferido_para,transferido_por,transferido_em,transf_motivo,transf_recado,arquivado,atualizado_em";
var COLS_ARQ = "id,empresa,nicho,cidade,uf,capital,fonte,vendedor,vendedor_legado,status,motivo,primeira_em,ultima_em,arquivado,atualizado_em";

/* ---------- acesso ao banco (trocado por um banco de mentira nos testes) ---------- */
var NPB = window.__NP_FAKE || (function(){
  var sb = window.supabase.createClient(NP_URL, NP_CHAVE, { auth:{ persistSession:true, autoRefreshToken:true } });
  function ok(r){ if(r.error) throw new Error(r.error.message||String(r.error)); return r.data; }
  function paginar(montar){
    var tudo=[], PASSO=1000;
    function pg(i){ return montar().range(i, i+PASSO-1).then(function(r){ var d=ok(r)||[]; tudo=tudo.concat(d); return d.length<PASSO?tudo:pg(i+PASSO); }); }
    return pg(0);
  }
  return {
    sessao: function(){ return sb.auth.getSession().then(function(r){ return r.data&&r.data.session?r.data.session.user.id:null; }); },
    entrar: function(usuario, senha){ return sb.auth.signInWithPassword({ email:String(usuario).trim().toLowerCase()+NP_DOMINIO_LOGIN, password:senha }).then(function(r){ if(r.error) throw new Error("Usuário ou senha incorretos"); return r.data.user.id; }); },
    sair: function(){ return sb.auth.signOut(); },
    rpc: function(nome, args){ return sb.rpc(nome, args||{}).then(ok); },
    perfis: function(){ return sb.from("perfis").select("*").order("nome").then(ok); },
    leads: function(cols, arquivado, desde){ return paginar(function(){ var q=sb.from("leads").select(cols).eq("arquivado", arquivado).order("id"); if(desde) q=q.gt("atualizado_em", desde); return q; }); },
    eventos: function(desde){ return paginar(function(){ var q=sb.from("eventos").select("id,lead_id,autor,autor_legado,tipo,status,motivo,dia,primeiro,criado_em").order("id"); if(desde) q=q.gt("id", desde); return q; }); },
    avisos: function(){ return sb.from("avisos").select("*").order("criado_em",{ascending:false}).limit(60).then(ok); },
    atualizar: function(tabela, id, patch){ return sb.from(tabela).update(patch).eq("id", id).then(ok); },
    inserir: function(tabela, linhas){ return sb.from(tabela).insert(linhas).then(ok); },
    upsert: function(tabela, linhas){ return sb.from(tabela).upsert(linhas, { onConflict:"id" }).then(ok); },
    apagarImportados: function(){ return sb.from("eventos").delete().not("autor_legado","is",null).then(ok); },
    ouvirAvisos: function(meuId, cb){ try{ sb.channel("avisos-"+meuId).on("postgres_changes",{event:"INSERT",schema:"public",table:"avisos",filter:"para=eq."+meuId}, function(p){ cb(p.new); }).subscribe(); }catch(e){} }
  };
})();

/* ---------- do banco para o formato das telas ---------- */
function npVendDe(x){ return x.vendedor || (x.vendedor_legado ? "legado:"+x.vendedor_legado : "sem-dono"); }
function npLeadTela(x){
  return { id:x.id, empresa:x.empresa, nicho:x.nicho||"", cidade:x.cidade||"", wa:x.wa||"", tel:x.tel||"", email:x.email||"", cnpj:x.cnpj||"",
           cap:x.capital||0, prio:x.prio||"", gancho:x.gancho||"", oferta:x.oferta||"", fonte:x.fonte||"", vend:npVendDe(x), loteData:x.lote||"", arq:!!x.arquivado };
}
function npRegDe(x){
  if(!x.status || x.status==="novo") return null;
  var r={ s:x.status, d:String(x.ultima_em||x.primeira_em||"").slice(0,10) };
  if(x.motivo) r.m=x.motivo; if(x.nota) r.o=x.nota; if(x.primeira_em) r.p=String(x.primeira_em).slice(0,10);
  return r;
}
function npMontar(){
  var ativos=[], at={}, arq=false;
  Object.keys(NPD.leads).forEach(function(id){
    var x=NPD.leads[id], vend=npVendDe(x), r=npRegDe(x);
    if(x.arquivado) arq=true; else ativos.push(npLeadTela(x));
    if(r) (at[vend]=at[vend]||{})[id]=r;
  });
  NPD.temArquivo=arq;
  var porData={};
  ativos.forEach(function(l){ (porData[l.loteData]=porData[l.loteData]||[]).push(l); });
  STATE.lotes=Object.keys(porData).sort().map(function(d){ return { _id:"lote-"+d, data:d, itens:porData[d] }; });
  STATE.atividade=at;
  HERDADO={}; PRIM={};
  Object.keys(at).forEach(function(v){ Object.keys(at[v]).forEach(function(k){ if(at[v][k].p) PRIM[v+"|"+k]=at[v][k].p; }); });
  HIST.linhas=NPD.eventos.filter(function(e){ return e.tipo==="toque"&&e.status; }).map(function(e){
    return { ev:String(e.id), vend:e.autor||("legado:"+(e.autor_legado||"")), lead:e.lead_id, s:e.status, m:e.motivo||null, d:String(e.dia).slice(0,10), ts:e.criado_em||"" }; });
}
function npEquipe(){
  STATE.equipe=NPD.perfis.map(function(p){ return { id:p.id, nome:p.nome, usuario:p.usuario, cota:p.cota, gestor:p.papel==="dono", prospecta:false, inativo:!p.ativo, legado:p.legado_id||"" }; });
  STATE.vend=NPD.eu?STATE.equipe.filter(function(p){ return p.id===NPD.eu; })[0]||null:null;
}
function eventosHistorico(){ return HIST.linhas.map(function(x){ return { vend:x.vend, lead:x.lead, s:x.s, m:x.m, d:x.d, ts:x.ts, real:true }; }); }

/* ---------- carga ---------- */
function npCarregar(){
  NPD.erro="";
  return NPB.perfis().then(function(ps){
    NPD.perfis=ps||[]; npEquipe();
    if(!STATE.vend) throw new Error("Seu acesso não está ativo. Fale com o Ícaro.");
    var dono=STATE.vend.gestor;
    return Promise.all([ NPB.leads(COLS_LEAD,false,""), dono?NPB.leads(COLS_ARQ,true,""):Promise.resolve([]), NPB.eventos(0), NPB.avisos(), npCarregarRanking(true) ]);
  }).then(function(r){
    NPD.leads={};
    r[0].concat(r[1]).forEach(function(x){ NPD.leads[x.id]=x; if(String(x.atualizado_em||"")>NPD.marca) NPD.marca=x.atualizado_em; });
    NPD.eventos=r[2]||[]; NPD.avisos=r[3]||[];
    npMontar(); NPD.carregado=true;
    NPB.ouvirAvisos(NPD.eu, function(a){ NPD.avisos.unshift(a); toast(a.texto); pedirRender(); });
    npEscoar();
  });
}
/* só o que mudou desde a última leitura */
function npAtualizar(){
  if(!NPD.carregado || !STATE.vend) return Promise.resolve(false);
  var ult=NPD.eventos.length?NPD.eventos[NPD.eventos.length-1].id:0;
  return Promise.all([ NPB.leads(COLS_LEAD,false,NPD.marca), NPB.eventos(ult), NPB.avisos(), npCarregarRanking(false), NPB.perfis() ]).then(function(r){
    var pend={}; FILA.forEach(function(f){ pend[f.lead]=1; });
    (r[0]||[]).forEach(function(x){ if(String(x.atualizado_em||"")>NPD.marca) NPD.marca=x.atualizado_em; if(!pend[x.id]) NPD.leads[x.id]=x; });
    NPD.eventos=NPD.eventos.concat(r[1]||[]); NPD.avisos=r[2]||NPD.avisos; NPD.perfis=r[4]||NPD.perfis;
    npEquipe(); npMontar();
    if(!digitando()) render();
    return true;
  }).catch(function(e){ NPD.erro=e.message; return false; });
}
function npCarregarRanking(forcar){
  if(!forcar && Date.now()-NPD.rankingEm<180000) return Promise.resolve();
  NPD.rankingEm=Date.now();
  return NPB.rpc("ranking",{ de:inicioSemana(HOJE), ate:HOJE }).then(function(l){ var m={}; (l||[]).forEach(function(x){ m[x.autor]=x; }); NPD.ranking=m; }).catch(function(){});
}
function rkContar(){
  return ativos().map(function(p){ var x=NPD.ranking[p.id]||{}; return { p:p, msgs:(+x.primeiras||0)+(+x.followups||0), reun:+x.reunioes||0 }; });
}

/* ---------- gravação: a tela muda na hora e o banco recebe em seguida ---------- */
function npLerFila(){ try{ FILA=JSON.parse(localStorage.getItem("np_fila")||"[]")||[]; }catch(e){ FILA=[]; } }
function npGravarFila(){ try{ localStorage.setItem("np_fila", JSON.stringify(FILA)); }catch(e){} }
function salvarReg(leadId, patch, vid, semRender){
  var v=STATE.vend, x=NPD.leads[leadId]; if(!v||!x) return;
  var antes=x.status||"novo", primeiro=!!(patch.s && patch.s!=="novo" && antes==="novo");
  var muda={};
  if(patch.s!==undefined) muda.status=patch.s;
  if(patch.m!==undefined) muda.motivo=patch.m;
  if(patch.d!==undefined) muda.ultima_em=patch.d;
  if(patch.o!==undefined) muda.nota=patch.o;
  if(primeiro) muda.primeira_em=patch.d||HOJE;
  if(patch.extra) Object.keys(patch.extra).forEach(function(k){ muda[k]=patch.extra[k]; });
  Object.keys(muda).forEach(function(k){ x[k]=muda[k]; });
  var ev=null;
  if(patch.s){
    ev={ lead_id:leadId, autor:v.id, tipo:patch.tipo||"toque", status:patch.s, motivo:x.motivo||null, dia:patch.d||HOJE, primeiro:primeiro, texto:patch.texto||null };
    NPD.eventos.push({ id:(NPD.eventos.length?NPD.eventos[NPD.eventos.length-1].id:0), lead_id:leadId, autor:v.id, tipo:ev.tipo, status:ev.status, motivo:ev.motivo, dia:ev.dia, primeiro:primeiro, criado_em:new Date().toISOString() });
    var rk=NPD.ranking[v.id]||(NPD.ranking[v.id]={autor:v.id,primeiras:0,followups:0,respostas:0,reunioes:0});
    if(patch.s==="contatado") rk.primeiras=(+rk.primeiras||0)+1; else if(FUPS.indexOf(patch.s)>=0) rk.followups=(+rk.followups||0)+1; else if(patch.s==="reuniao") rk.reunioes=(+rk.reunioes||0)+1;
  }
  FILA.push({ lead:leadId, muda:muda, ev:ev, aviso:patch.aviso||null });
  npGravarFila(); npMontar(); npEscoar();
  if(!semRender) render();
}
var NP_ESCOANDO=false;
function npEscoar(){
  if(NP_ESCOANDO || !FILA.length) return;
  if(navigator.onLine===false){ STATE.sync="pendente"; pintarSync(); return; }
  NP_ESCOANDO=true; STATE.sync="enviando"; pintarSync();
  var item=FILA[0];
  NPB.atualizar("leads", item.lead, item.muda)
    .then(function(){ return item.ev?NPB.inserir("eventos",[item.ev]):null; })
    .then(function(){ return item.aviso?NPB.inserir("avisos",[item.aviso]):null; })
    .then(function(){ FILA.shift(); npGravarFila(); NP_ESCOANDO=false; STATE.sync=FILA.length?"pendente":"ok"; pintarSync(); if(FILA.length) npEscoar(); })
    .catch(function(e){ NP_ESCOANDO=false; STATE.sync="pendente"; NPD.erro=e.message; pintarSync(); });
}
function nLeadsDe(vid){ var n=0; STATE.lotes.forEach(function(lo){ lo.itens.forEach(function(it){ if(it.vend===vid) n++; }); }); return n; }
function digitando(){ var a=document.activeElement; if(!a) return false; var t=(a.tagName||"").toLowerCase(); return t==="input"||t==="textarea"||t==="select"; }
var _npRq=null;
function pedirRender(){ if(_npRq) return; _npRq=setTimeout(function(){ _npRq=null; render(); },120); }
function toast(m){ var t=document.getElementById("toast"); if(!t) return; t.textContent=m; t.classList.add("on"); clearTimeout(t._h); t._h=setTimeout(function(){ t.classList.remove("on"); },2600); }
STATE.sync="ok";
npLerFila();
