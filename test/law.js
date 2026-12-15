/* 해킹닥터 — 집단분쟁 대응 법무법인 안내(광고) 카드 (2026-12-15 적법 구조 개편 3차)
   원칙(명세서 v2 + 리스크 검토 대표 선택): 균등정액 광고 지면 · 수임·성과 비연동 · 접속마다 무작위 순서 · '광고' 표시 ·
   플랫폼은 추천·알선 없음 · 회원 정보 전달 없음(클릭 수만 집계, 회원번호 없이) · 카드 문구는 사실 항목만(R6 템플릿 고정).
   노출 조건(R1 공격적): 법정 요건 50명 충족 사고에만 카드 개방 — 모든 사고·모든 광고주에 같은 규칙. 미충족이면 안내 한 줄.
   서버: law_ads_public(incident) · law_ad_hit(id,'view'|'click') — tools/sql/law_ads.sql */
(function(){
'use strict';
var S={ads:{},busy:{},seen:{},order:{}};
function esc(s){return window.HD?HD.esc(String(s==null?'':s)):String(s)}
function shuffle(a){a=a.slice();for(var i=a.length-1;i>0;i--){var j=Math.floor(Math.random()*(i+1)),t=a[i];a[i]=a[j];a[j]=t}return a}
function load(id){if(S.busy[id]||!window.HD||!HD.sb)return;var sb=HD.sb();if(!sb)return;S.busy[id]=true;
 sb.rpc('law_ads_public',{p_incident:id}).then(function(r){S.busy[id]=false;var l=(r&&r.data)||[];S.ads[id]=l;S.order[id]=shuffle(l);
  if(l.length&&!S.seen[id]){S.seen[id]=true;l.forEach(function(a){sb.rpc('law_ad_hit',{p_id:a.id,p_kind:'view'}).then(function(){},function(){})})}
  HD.render()},function(){S.busy[id]=false;S.ads[id]=[];HD.render()})}
var NOTE='해킹닥터와 균등정액 광고 계약을 맺은 법무법인의 광고 지면이에요. 여러 곳이면 접속마다 무작위 순서로 보여요(개방형 슬롯). 해킹닥터는 추천이나 사건 알선을 하지 않아요.';
function head(){return '<div style="display:flex;justify-content:space-between;align-items:baseline"><h3 style="margin:0">집단분쟁 대응 법무법인 안내 <span class="tag" style="background:#FFF7E0;color:#7A4B00;vertical-align:middle">광고</span></h3><span class="muted" style="font-size:12px;white-space:nowrap">법무법인 운영</span></div>'}
function box(i,reached){var id=i.id;
 if(!reached)return '<div class="card tlaw"><div style="display:flex;justify-content:space-between;align-items:baseline"><h3 style="margin:0;color:var(--soft)">집단분쟁 대응 법무법인 안내 (광고)</h3><span class="muted" style="font-size:12px;white-space:nowrap">법무법인 운영</span></div><div class="muted" style="font-size:12.5px;margin-top:6px">모임 인원이 법정 요건 50명을 넘으면 이 자리에 광고 계약을 맺은 법무법인 안내가 열려요. 해킹닥터는 추천이나 사건 알선을 하지 않아요.</div></div>';
 if(S.ads[id]===undefined){load(id);return '<div class="card tlaw">'+head()+'<div class="muted" style="font-size:12.5px;margin-top:6px">불러오는 중이에요…</div></div>'}
 var l=S.order[id]||[];
 var cards=l.length?l.map(function(a){return '<div class="tlawc"><b style="font-size:15px">'+esc(a.name)+'</b><div class="muted" style="font-size:12.5px;line-height:1.5;margin:4px 0 8px">'+[a.bar_assoc?'소속 '+esc(a.bar_assoc):'',a.address?'사무소 '+esc(a.address):'',a.lawyer?'광고책임변호사 '+esc(a.lawyer):''].filter(Boolean).join('<br>')+'</div><a class="btn" href="'+esc(a.url)+'" target="_blank" rel="noopener noreferrer" data-t="lawclick" data-id="'+esc(a.id)+'" style="background:var(--navy)">'+esc(a.name)+' 위임 신청 전용 페이지로 이동 ↗</a><div class="muted" style="font-size:11px;text-align:center;margin-top:4px">해킹닥터 밖의 독립 페이지로 이동해요 · 입력 정보는 법무법인이 직접 수집해요</div></div>'}).join('')
  :'<div class="tlawc" style="border-style:dashed;text-align:center"><b style="color:var(--soft)">아직 안내 중인 법무법인이 없어요</b><div class="muted" style="font-size:12px;line-height:1.5;margin-top:4px">이 자리는 광고 계약을 맺은 법무법인에게 열려 있는 개방형 광고 지면이에요.</div></div>';
 return '<div class="card tlaw">'+head()+'<div class="muted" style="font-size:11.5px;line-height:1.45;margin:6px 0 10px">'+NOTE+'</div>'+cards+(l.length?'<div class="tlawc" style="border-style:dashed;text-align:center;padding:10px"><span class="muted" style="font-size:12px">개방형 광고 슬롯 · 다른 법무법인 자리</span></div>':'')+'</div>'}
document.addEventListener('click',function(e){var t=e.target.closest&&e.target.closest('[data-t="lawclick"]');if(!t||!window.HD||!HD.sb)return;var sb=HD.sb();if(!sb)return;var id=Number(t.getAttribute('data-id'));if(id)sb.rpc('law_ad_hit',{p_id:id,p_kind:'click'}).then(function(){},function(){})},true);
window.HDLaw={box:box,state:S,reload:function(id){delete S.ads[id];delete S.order[id]}};
})();
