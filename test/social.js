/* 해킹닥터 V3 — 사고 상세 하단: 관심(♥)·댓글·좋아요/싫어요·조회수, 대댓글, 신고.
   서버: tools/sql/social.sql (comments / comment_reports / inc_react / inc_views, RPC만 사용). 문체: 해요체. */
(function(){
'use strict';
var HD=window.HD;if(!HD)return;
var esc=HD.esc;
var S={data:{},cm:{},open:null,reply:null,report:null,busy:false,msg:'',kind:null,viewed:{}};
function sbc(){return (HD.sb&&HD.sb())||null}
function real(){return !!HD.S.user}
function rerender(){if(/^#\/test/.test(location.hash))HD.render()}
var REPORT_KINDS=[['spam','스팸·광고'],['inappropriate','부적절한 내용'],['hate','혐오 발언'],['false','허위 정보'],['other','기타']];
var KIND_KO={};REPORT_KINDS.forEach(function(k){KIND_KO[k[0]]=k[1]});

/* ---- 데이터 ---- */
function load(id,force){var sb=sbc();if(!sb)return;var d=S.data[id];if(d&&!force&&Date.now()-d.at<60000)return;
 if(!S.data[id])S.data[id]={at:0,hearts:0,ups:0,downs:0,comments:0,views:0,my_heart:false,my_vote:null,ok:false};
 S.data[id].at=Date.now();
 sb.rpc('inc_social',{p_incident:id}).then(function(r){if(r&&!r.error&&r.data&&r.data[0]){var x=r.data[0];S.data[id]={at:Date.now(),hearts:+x.hearts||0,ups:+x.ups||0,downs:+x.downs||0,comments:+x.comments||0,views:+x.views||0,my_heart:!!x.my_heart,my_vote:x.my_vote||null,ok:true};rerender()}});
 sb.rpc('comments_list2',{p_incident:id}).then(function(r){if(r&&!r.error){S.cm[id]=r.data||[];rerender()}})}
function viewOnce(id){var sb=sbc();if(!sb||S.viewed[id])return;S.viewed[id]=true;var k='hd_test_viewed',m={};try{m=JSON.parse(localStorage.getItem(k)||'{}')}catch(x){}var today=new Date(Date.now()+9*3600000).toISOString().slice(0,10);
 if(m[id]===today)return;m[id]=today;var keys=Object.keys(m);if(keys.length>400)keys.slice(0,keys.length-400).forEach(function(q){delete m[q]});try{localStorage.setItem(k,JSON.stringify(m))}catch(x){}
 sb.rpc('inc_view',{p_incident:id}).then(function(){},function(){})}
var ALL={at:0,m:{}};
function loadAll(){var sb=sbc();if(!sb||Date.now()-ALL.at<300000)return;ALL.at=Date.now();sb.rpc('inc_social_all').then(function(r){if(r&&!r.error){var m={};(r.data||[]).forEach(function(x){m[x.incident]=x});ALL.m=m;rerender()}})}
function counts(id){loadAll();var d=S.data[id];if(d&&d.ok)return d;return ALL.m[id]||null}
function fmt(n){n=+n||0;return n>=10000?(n/10000).toFixed(1).replace(/\.0$/,'')+'만':n.toLocaleString('ko-KR')}
function when(iso){var t=Date.parse(iso),d=Date.now()-t;if(d<60000)return '방금';if(d<3600000)return Math.floor(d/60000)+'분 전';if(d<86400000)return Math.floor(d/3600000)+'시간 전';var x=new Date(t+9*3600000);return x.getUTCFullYear()+'.'+('0'+(x.getUTCMonth()+1)).slice(-2)+'.'+('0'+x.getUTCDate()).slice(-2)}

/* ---- 화면 ---- */
function section(i){var id=i.id;if(!S.data[id])load(id);viewOnce(id);var d=S.data[id]||{};var tot=(d.ups||0)+(d.downs||0),pu=tot?Math.round(d.ups/tot*100):0,pd=tot?100-pu:0;
 var h='<div class="card tsoc"><div class="tsbar">'
  +'<button type="button" class="tsb'+(d.my_heart?' on':'')+'" data-s="heart" data-id="'+esc(id)+'" aria-pressed="'+(d.my_heart?'true':'false')+'" aria-label="관심">'+HEART+'<b>'+fmt(d.hearts)+'</b></button>'
  +'<span class="tsb" aria-label="댓글">'+CMT+'<b>'+fmt(d.comments)+'</b></span>'
  +'<span class="tsb up" aria-label="좋아요">'+UP+'<b>'+fmt(d.ups)+'</b></span><span class="tsb dn" aria-label="싫어요">'+DN+'<b>'+fmt(d.downs)+'</b></span>'
  +'<span class="tsv">조회 '+fmt(d.views)+'</span></div>'
  +'<h3 style="margin:14px 0 8px">이 사고, 회사 대응은 어떻게 보세요?</h3><div class="tvote">'
  +'<button type="button" class="tv up'+(d.my_vote==='up'?' on':'')+'" data-s="up" data-id="'+esc(id)+'" aria-pressed="'+(d.my_vote==='up'?'true':'false')+'"><span class="ic">'+UP+'</span><span class="lb">좋아요</span><span class="pc">'+(tot?pu+'%':'-')+'</span></button>'
  +'<button type="button" class="tv dn'+(d.my_vote==='down'?' on':'')+'" data-s="down" data-id="'+esc(id)+'" aria-pressed="'+(d.my_vote==='down'?'true':'false')+'"><span class="ic">'+DN+'</span><span class="lb">싫어요</span><span class="pc">'+(tot?pd+'%':'-')+'</span></button></div>'
  +'<div class="tdis" style="margin-top:6px">회원 의견이에요. 회사의 공식 입장이나 기관 판단과는 달라요.</div>'
  +comments(id)+'</div>'+(S.report?reportSheet():'');
 return h}
function comments(id){var l=S.cm[id];if(!l)return '<div class="muted" style="margin-top:14px">댓글을 불러오는 중이에요…</div>';
 var tops=l.filter(function(c){return !c.parent_id}),by={};l.forEach(function(c){if(c.parent_id){(by[c.parent_id]=by[c.parent_id]||[]).push(c)}});
 var n=l.filter(function(c){return c.state==='ok'}).length;
 var h='<div class="tcmh"><h3 style="margin:0">댓글 <span style="color:var(--ac)">'+n+'</span>개</h3>'+(tops.length>5?'<button type="button" class="tlink" data-s="cmtoggle" data-id="'+esc(id)+'">'+(S.open===id?'댓글 접기 ⌃':'댓글 모두 보기 ⌄')+'</button>':'')+'</div>';
 var show=S.open===id?tops:tops.slice(0,5);
 if(!tops.length)h+='<div class="muted" style="padding:10px 0">첫 댓글을 남겨 보세요.</div>';
 show.forEach(function(c){h+=one(c,id,false);var rs=by[c.id]||[];if(rs.length){var k='r:'+c.id,op=S[k];h+='<button type="button" class="tlink tcrep" data-s="rtoggle" data-k="'+esc(k)+'">답글 '+rs.length+'개 '+(op?'⌃':'⌄')+'</button>';if(op)h+='<div class="tcsub">'+rs.map(function(r){return one(r,id,true)}).join('')+'</div>'}
  if(S.reply===c.id)h+=composer(id,c.id)});
 h+=S.reply?'' :composer(id,null);
 return h}
function one(c,id,sub){var dead=c.state!=='ok'&&!(c.state==='pending'&&c.mine);
 return '<div class="tcm'+(sub?' sub':'')+'" id="cm-'+esc(c.id)+'"><div class="tcav" aria-hidden="true">'+AV+'</div><div class="tcbody">'
  +(dead?'<div class="muted" style="font-style:italic">'+(c.state==='hidden'?'신고가 누적되어 삭제된 댓글이에요.':c.state==='pending'?'운영자 확인 중인 댓글이에요.':'작성자가 삭제한 댓글이에요.')+'</div>'
   :c.state==='pending'?'<div class="tcnick">'+esc(c.nick||'회원')+' <span class="tag" style="font-size:11px;padding:1px 6px;background:#FEF3C7;color:#92400E">운영자 확인 중</span></div><div class="tctext">'+esc(c.body)+'</div><div class="tcmeta"><span>'+when(c.created_at)+'</span><span> · '+esc(c.reason||'확인 뒤 공개돼요.')+' 다른 사람에게는 아직 보이지 않아요.</span> · <button type="button" class="tlink" data-s="cmdel" data-id="'+esc(id)+'" data-c="'+esc(c.id)+'">삭제</button></div>'
   :'<div class="tcnick">'+esc(c.nick||'회원')+(c.mine?' <span class="tag" style="font-size:11px;padding:1px 6px">내 댓글</span>':'')+'</div><div class="tctext">'+esc(c.body)+'</div>'
    +'<div class="tcmeta"><span>'+when(c.created_at)+'</span> · <button type="button" class="tlike'+(c.liked?' on':'')+'" data-s="cmlike" data-id="'+esc(id)+'" data-c="'+esc(c.id)+'" aria-pressed="'+(c.liked?'true':'false')+'" aria-label="추천">'+THUMB+'<span>'+(c.likes||0)+'</span></button>'+(sub?'':' · <button type="button" class="tlink" data-s="reply" data-id="'+esc(id)+'" data-c="'+esc(c.id)+'">답글달기</button>')
    +(c.mine?' · <button type="button" class="tlink" data-s="cmdel" data-id="'+esc(id)+'" data-c="'+esc(c.id)+'">삭제</button>':(c.reported?' · <span class="muted">신고함</span>':' · <button type="button" class="tlink" data-s="report" data-id="'+esc(id)+'" data-c="'+esc(c.id)+'">신고하기</button>'))+'</div>')
  +'</div></div>'}
function composer(id,parent){var ph=parent?'답글을 입력해 보세요.':'댓글을 입력해 보세요.';
 if(!real())return '<div class="tcin off"><span class="muted">'+(parent?'답글':'댓글')+'을 쓰려면 로그인이 필요해요.</span><button type="button" class="btn sm" data-t="login">로그인</button>'+(parent?'<button type="button" class="btn sm sec" data-s="replyoff">취소</button>':'')+'</div>';
 return '<form class="tcin" data-s="cmform" data-id="'+esc(id)+'" data-p="'+esc(parent||'')+'"><div class="tcav" aria-hidden="true">'+AV+'</div><textarea name="body" rows="1" maxlength="500" placeholder="'+ph+'" required'+(parent?' autofocus':'')+'></textarea><button type="submit" class="tcsend" aria-label="등록"'+(S.busy?' disabled':'')+'>'+SEND+'</button>'+(parent?'<button type="button" class="tlink" data-s="replyoff">취소</button>':'')+'</form>'+(parent?'':'<div class="tdis" style="margin-top:6px">링크·전화번호·욕설이 있는 댓글은 자동으로 보류되고 운영자 확인 뒤 공개돼요. 최종 판단은 운영자가 해요.</div>')+(S.msg&&S.msgFor===(parent||id)?'<div class="err" role="alert">'+esc(S.msg)+'</div>':'')}
function reportSheet(){var r=S.report,len=(r.reason||'').length,ok=!!r.kind&&len>=10&&len<=150;
 return '<div class="tsheet" data-s="rclose"><div role="dialog" aria-modal="true" aria-label="댓글 신고"><h2 style="margin:0;font-size:20px">이 댓글을 신고할까요?</h2>'
  +'<div class="muted" style="font-size:13px">신고 유형을 고르고 사유를 10~150자로 적어 주세요. 같은 댓글은 한 번만 신고할 수 있어요. 여러 회원의 신고가 쌓이면 자동으로 숨겨져요.</div>'
  +'<div class="trk">'+REPORT_KINDS.map(function(k){return '<button type="button" class="trkb'+(r.kind===k[0]?' on':'')+'" data-s="rkind" data-k="'+k[0]+'">'+k[1]+'</button>'}).join('')+'</div>'
  +'<textarea id="rreason" rows="3" maxlength="150" placeholder="어떤 점이 문제인지 적어 주세요 (10자 이상)">'+esc(r.reason||'')+'</textarea><div class="muted" style="text-align:right;font-size:12px">'+len+' / 150'+(len&&len<10?' · 10자 이상 적어 주세요':'')+'</div>'
  +(r.msg?'<div class="err" role="alert">'+esc(r.msg)+'</div>':'')
  +'<button class="btn" data-s="rsend"'+(ok&&!S.busy?'':' disabled')+'>'+(S.busy?'보내는 중…':'신고하기')+'</button><button class="btn sec" data-s="rclose">닫기</button></div></div>'}

/* ---- 동작 ---- */
var LOCK={};function locked(k,ms){var t=Date.now();if(LOCK[k]&&t-LOCK[k]<ms)return true;LOCK[k]=t;return false} /* 연타·매크로 방지: 같은 버튼은 간격 안에 다시 안 눌림 */
function toggle(id,kind){if(!real()){HD.need(location.hash);return}var sb=sbc();if(!sb||S.busy)return;var d=S.data[id];if(!d)return;if(locked('r:'+id+':'+kind,900)){HD.toast('너무 빠르게 눌렀어요.');return}
 /* 낙관적 반영 */
 if(kind==='heart'){d.my_heart=!d.my_heart;d.hearts+=d.my_heart?1:-1}else{var was=d.my_vote;if(was===kind){d.my_vote=null;d[kind==='up'?'ups':'downs']--}else{if(was)d[was==='up'?'ups':'downs']--;d.my_vote=kind;d[kind==='up'?'ups':'downs']++}}
 rerender();sb.rpc('react_toggle',{p_incident:id,p_kind:kind}).then(function(r){if(r.error){var m=String(r.error.message||'');HD.toast(/눌렀|반복|쉬었/.test(m)?m:'잠시 뒤 다시 시도해 주세요.')}load(id,true)})}
function submit(form){var id=form.getAttribute('data-id'),p=form.getAttribute('data-p')||null,body=String(form.body.value||'').trim();if(!body)return;if(!real()){HD.need(location.hash);return}
 var sb=sbc();if(!sb||S.busy)return;if(locked('c:'+id,2500)){S.msg='너무 빠르게 연달아 적었어요. 잠시 뒤 다시 적어 주세요.';S.msgFor=p||id;rerender();return}S.busy=true;S.msg='';rerender();
 sb.rpc('comment_add',{p_incident:id,p_body:body,p_parent:p}).then(function(r){S.busy=false;if(r.error){var em=String(r.error.message||'');S.msg=em.indexOf('로그인')>=0?'로그인이 풀렸어요. 다시 로그인해 주세요.':/요\.$/.test(em)&&em.length<80?em:'댓글을 저장하지 못했어요. 잠시 뒤 다시 시도해 주세요.';S.msgFor=p||id;rerender();return}
  var d=r.data||{};S.reply=null;if(p)S['r:'+p]=true;load(id,true);HD.toast(d.held?(d.reason||'운영자 확인 뒤 공개돼요.'):(p?'답글을 남겼어요.':'댓글을 남겼어요.'))})}
function sendReport(){var r=S.report,sb=sbc();if(!r||!sb||S.busy)return;if(locked('rep',3000)){r.msg='너무 빠르게 눌렀어요. 잠시 뒤 다시 시도해 주세요.';rerender();return}S.busy=true;r.msg='';rerender();
 sb.rpc('comment_report',{p_id:r.cid,p_kind:r.kind,p_reason:r.reason}).then(function(x){S.busy=false;if(x.error){var m=String(x.error.message||'');r.msg=/이미/.test(m)?'이미 신고한 댓글이에요.':/내 댓글/.test(m)?'내 댓글은 신고할 수 없어요.':/눌렀|반복|쉬었/.test(m)?m:'신고를 보내지 못했어요. 잠시 뒤 다시 시도해 주세요.';rerender();return}
  var id=r.inc;S.report=null;load(id,true);HD.toast(x.data==='hidden'?'신고가 접수됐어요. 신고가 누적되어 댓글이 숨겨졌어요.':'신고가 접수됐어요. 운영자가 확인할게요.')})}

document.addEventListener('click',function(e){var t=e.target.closest&&e.target.closest('[data-s]');if(!t)return;var a=t.getAttribute('data-s'),id=t.getAttribute('data-id');
 if(a==='heart'||a==='up'||a==='down'){e.preventDefault();toggle(id,a);return}
 if(a==='cmtoggle'){S.open=S.open===id?null:id;rerender();return}
 if(a==='rtoggle'){var k=t.getAttribute('data-k');S[k]=!S[k];rerender();return}
 if(a==='reply'){if(!real()){HD.need(location.hash);return}S.reply=t.getAttribute('data-c');S.msg='';rerender();setTimeout(function(){var el=document.querySelector('.tcin textarea[autofocus]');if(el)el.focus()},50);return}
 if(a==='replyoff'){S.reply=null;S.msg='';rerender();return}
 if(a==='cmlike'){e.preventDefault();if(!real()){HD.need(location.hash);return}var lsb=sbc();if(!lsb||S.busy)return;var cid=t.getAttribute('data-c');if(locked('l:'+cid,900)){HD.toast('너무 빠르게 눌렀어요.');return}
  var arr=S.cm[id]||[],row=arr.filter(function(x){return x.id===cid})[0];if(row){row.liked=!row.liked;row.likes=(row.likes||0)+(row.liked?1:-1);rerender()}
  lsb.rpc('comment_like',{p_id:cid}).then(function(r){if(r&&r.error){HD.toast(r.error.message||'추천하지 못했어요.')}load(id,true)});return}
 if(a==='cmdel'){if(!confirm('이 댓글을 삭제할까요?'))return;var sb=sbc();if(!sb)return;sb.rpc('comment_del',{p_id:t.getAttribute('data-c')}).then(function(){load(id,true);HD.toast('삭제했어요.')});return}
 if(a==='report'){if(!real()){HD.need(location.hash);return}S.report={cid:t.getAttribute('data-c'),inc:id,kind:null,reason:'',msg:''};rerender();return}
 if(a==='rkind'){if(S.report){S.report.kind=t.getAttribute('data-k');var ta=document.getElementById('rreason');if(ta)S.report.reason=ta.value;rerender()}return}
 if(a==='rclose'){if(t.classList.contains('tsheet')&&e.target!==t)return;S.report=null;rerender();return}
 if(a==='rsend'){e.preventDefault();sendReport();return}
});
document.addEventListener('input',function(e){var t=e.target;if(t&&t.id==='rreason'&&S.report){S.report.reason=t.value.slice(0,150);var c=t.parentNode.querySelector('.muted[style*="right"]');if(c){var len=S.report.reason.length;c.textContent=len+' / 150'+(len&&len<10?' · 10자 이상 적어 주세요':'')}var b=t.parentNode.querySelector('[data-s="rsend"]');if(b)b.disabled=!(S.report.kind&&len>=10)}
 if(t&&t.tagName==='TEXTAREA'&&t.closest('.tcin')){t.style.height='auto';t.style.height=Math.min(140,t.scrollHeight)+'px'}});
document.addEventListener('submit',function(e){var f=e.target;if(f&&f.getAttribute&&f.getAttribute('data-s')==='cmform'){e.preventDefault();e.stopImmediatePropagation();submit(f)}},true);
document.addEventListener('keydown',function(e){if(e.key==='Enter'&&!e.shiftKey&&e.target&&e.target.tagName==='TEXTAREA'&&e.target.closest('.tcin')){e.preventDefault();var f=e.target.closest('form');if(f)submit(f)}});

var HEART='<svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 21s-7.5-4.6-9.6-9.2C.9 8.4 3 5 6.5 5c2 0 3.4 1.1 4.2 2.3h2.6C14.1 6.1 15.5 5 17.5 5 21 5 23.1 8.4 21.6 11.8 19.5 16.4 12 21 12 21z"/></svg>';
var CMT='<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a8 8 0 0 1-8 8H7l-4 3V12a8 8 0 0 1 8-8h2a8 8 0 0 1 8 8z"/></svg>';
var UP='<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 15l6-6 6 6"/></svg>';
var DN='<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>';
var THUMB='<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 22V11"/><path d="M3 11h4l4.5-8.5a2 2 0 0 1 3.8 1.2L14 11h5.5a2 2 0 0 1 2 2.3l-1.3 7A2 2 0 0 1 18.2 22H7"/></svg>';
var AV='<svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3.6-7 8-7s8 3 8 7z"/></svg>';
var SEND='<svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M3 11.5L21 3l-8.5 18-2.3-7.2z"/></svg>';

window.HDSocial={section:section,load:load,counts:counts,fmt:fmt,state:S,KIND_KO:KIND_KO};
})();
