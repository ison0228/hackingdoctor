/* 해킹닥터 앱 화면 (#/…) — 보상 기대 중심 플로우
   index.html(라우터·로그인·푸시)이 기본 화면일 때 모든 #/… 라우트를 이 모듈에 넘긴다(window.HD 브리지). 옛 #/test/… 주소는 index.html이 #/…로 돌린다.
   저장: 참여 신청·참여자 수·단계·마감은 서버(Supabase group_interest + incident_public RPC). 로그인하지 않은 테스트 모드에서만 localStorage 'hd_test_apps'. 알림 목록·관심 설정은 localStorage. */
(function(){"use strict";
var HD=window.HD,E=window.HDEstimate;if(!HD||!E)return;
var esc=HD.esc,LS=HD.LS,LSset=HD.LSset;
/* 분류·정렬은 이번 방문 동안만 기억(앱을 새로 열면 최신순·전체) — 2026-12-22 */
function SSget(k,d){try{var v=sessionStorage.getItem(k);return v==null?d:v}catch(x){return d}}
function SSset(k,v){try{sessionStorage.setItem(k,v)}catch(x){}}
try{localStorage.removeItem('hd_test_sort');localStorage.removeItem('hd_test_cat')}catch(x){}
var KEY0={mute:'hd_test_mute',apps:'hd_test_apps',notis:'hd_test_notis',set:'hd_test_settings',mock:'hd_test_mocklogin',ui:'hd_ui_variant',kch:'hd_test_kch',watch:'hd_test_watch',watchOff:'hd_test_watchoff'};
/* 참여·알림·관심·카톡 상태는 로그인 사용자별로 분리 저장(로그아웃하면 안 보이고 다시 로그인하면 보임). 서버 연동 후에는 서버 값으로 교체. */
var KEY={set:KEY0.set,mock:KEY0.mock,ui:KEY0.ui};
['apps','notis','kch','watch','watchOff','mute'].forEach(function(k){Object.defineProperty(KEY,k,{get:function(){var u=(window.HD&&HD.S&&HD.S.user)||'';return KEY0[k]+(u?':'+String(u).slice(0,12):'')},enumerable:true})});
/* 카카오톡 채널 — 개설 뒤 채널 URL(https://pf.kakao.com/_xxxx)을 넣는다. 비어 있으면 안내만 표시. 친구 여부 실제 확인은 카카오 비즈 앱 + '카카오톡 채널 추가 상태 및 내역' 동의항목 승인 뒤 kakaoFriendCheck()에 연결 */
var KAKAO_CHANNEL='https://pf.kakao.com/_fxlixmX'; /* 빌드리머스 채널 (12-10 대표 전달). 친구 추가 페이지는 /friend */
var KAKAO_CHANNEL_ID='_fxlixmX',KAKAO_JS_KEY='157d3b4061706918c0f98818695a15d7'; /* JavaScript 키(공개용 클라이언트 키). 디벨로퍼스 Web 플랫폼에 hackingdoctor365.co.kr 등록 필요 */
var KAKAO_SDK='https://t1.kakaocdn.net/kakao_js_sdk/2.8.4/kakao.min.js';
function kakaoFriendCheck(){return LS(KEY.kch,false)} /* TODO: 비즈 앱 전환·'카카오톡 채널 추가 상태 및 내역' 동의항목 승인 뒤 카카오 API /v1/api/talk/channels 로 교체 */
function kakaoChannelUrl(){return KAKAO_CHANNEL?KAKAO_CHANNEL.replace(/\/$/,'')+'/friend':''}
var kkLoad=null;
function kakaoReady(){ /* SDK를 필요할 때만 불러온다 → Promise<Kakao|null> */
 if(window.Kakao&&window.Kakao.isInitialized&&window.Kakao.isInitialized())return Promise.resolve(window.Kakao);
 if(kkLoad)return kkLoad;
 kkLoad=new Promise(function(res){var sc=document.createElement('script');sc.src=KAKAO_SDK;sc.async=true;sc.crossOrigin='anonymous';
  sc.onload=function(){try{if(window.Kakao&&!window.Kakao.isInitialized())window.Kakao.init(KAKAO_JS_KEY);res(window.Kakao||null)}catch(e){res(null)}};sc.onerror=function(){kkLoad=null;res(null)};document.head.appendChild(sc)});
 return kkLoad}
var SHARE_IDX=null;function shareIdx(){if(SHARE_IDX===null){SHARE_IDX={};fetch('/img/share/index.json',{cache:'no-store'}).then(function(r){return r.json()}).then(function(j){SHARE_IDX=(j&&j.hash)||{}}).catch(function(){})}return SHARE_IDX}
function shareImg(i){var m=shareIdx(),h=m&&m[i.id];return location.origin+'/img/share/'+(h?encodeURIComponent(i.id)+'.png?v='+h:'default.png')}
function leakedShare(i){var items=leakedItems(i);if(!items.length)return '';return items.slice(0,3).map(function(x){return x.t}).join('·')+(items.length>3?' 외 '+(items.length-3)+'건':'')}
function shareDesc(i){var vt=vicApprox(i),cnt=applicantCounts(i.id).count,parts=[];
 if(vt&&vt!=='확인 중')parts.push(vt+' 피해');
 var lk=leakedShare(i);if(lk)parts.push(lk+' 유출');
 if(cnt>0)parts.push('지금 '+cnt+'명이 함께 참여 중');
 return parts.join(' · ')}
/* 공유 본문(2026-12-16 대표 지시): 설명 → 과거 유사 조정 사례 금액 → 참여 권유 한 줄. 금액은 사례집 값, 결과(불성립)는 쓰지 않음 */
function shareCases(i){var es=estOf(i),cs=es&&es.basis||[];if(!cs.length)return '';var a=amtText(cs);return a?'과거 유사 조정 사례 '+a+'('+cs.length+'건, 사례집 기준)':''}
function shareBody(i){var d=shareDesc(i),c=shareCases(i);return [d,c,'피해자 모임에 참여해 집단분쟁조정으로 내 정보 피해 보상을 요구해 보세요.'].filter(Boolean).join('\n')}
function doShareKakao(i){var url=shareUrl(i),lk={mobileWebUrl:url,webUrl:url};
 kakaoReady().then(function(K){if(!K||!K.Share){doShare(i);return}
  var soc=(window.HDSocial&&HDSocial.counts)?HDSocial.counts(i.id):null,es=estOf(i),fd=firstDate(i),lks=leakedShare(i),social={};
  if(soc){if(soc.ups>0)social.likeCount=soc.ups;if(soc.comments>0)social.commentCount=soc.comments;if(soc.views>0)social.viewCount=soc.views}
  var items=[{item:'피해 발생',itemOp:fd||'확인 중'},{item:'유출 항목',itemOp:lks||'확인 중'}];
  var pay={objectType:'feed',content:{title:dname(i)+' 쓰셨나요? 내 정보도 털렸는지 확인해 보세요',description:shareBody(i),imageUrl:shareImg(i),imageWidth:1200,imageHeight:630,link:lk},
   itemContent:{profileText:'해킹닥터',profileImageUrl:location.origin+'/icon-512.png',items:items},
   buttons:[{title:'내 피해 확인하고 같이 참여하기',link:lk}]};
  if(Object.keys(social).length)pay.social=social;
  try{K.Share.sendDefault(pay)}catch(e){doShare(i)}})}
var CHEV='<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>';
var ROUTES={main:'#/',feed:'#/',list:'#/list',inc:'#/inc/',applied:'#/applied',appliedOne:'#/applied/',notice:'#/notice',sw:'#/_switch',menu:'#/menu',me:'#/me',doc:'#/doc/',notices:'#/notices',noticeOne:'#/notices/',faq:'#/faq',intro:'#/intro',muted:'#/muted',nset:'#/notice/settings'};
var STAGES=['접수','모임 성립','조정 신청','조정 진행','조정 결과'];
var DIS='개인정보 분쟁조정 사례집에 실린 과거 사례예요. 이 사고의 결과나 보상액을 뜻하지 않고, 법률 판단이 아니에요.';
/* 적법 구조 개편(2026-12-15): 상시 고지(A)·하단 면책(E). 문구는 법무 확정 전 임시 */
var LEGAL_A='<div class="tlegal"><b>ⓘ 안내</b> 해킹닥터는 공개된 해킹·개인정보 유출 사고 정보와 피해자 자율 모임 통계만 제공한다. 법률상담·집단분쟁조정·소송 대리는 하지 않으며, 법적 절차는 이용자가 직접 고른 법무법인이 독립적으로 진행한다. 회원의 개인정보는 법무법인 등 외부에 제공하지 않는다.</div>';
var LEGAL_E=''; /* 2026-12-15 LEGAL_A에 합침 */
/* 사업자 표시(본인확인 통신사 심사 요건: 첫 화면에 상호·사업자등록번호·대표자·대표전화). tel 은 대표님이 정하면 채움 */
var BIZ={name:'빌드리머스',rep:'조혜성',reg:'301-41-68319',tel:'1800-0416',addr:'서울특별시 성동구 성수동1가 656-439, 310호',mail:'bdr3014@naver.com'};
function bizLine(){return '상호 '+BIZ.name+' · 대표자 '+BIZ.rep+' · 사업자등록번호 '+BIZ.reg+(BIZ.tel?' · 대표전화 '+BIZ.tel:'')+' · '+BIZ.addr+' · '+BIZ.mail}
function bizFoot(){return '<div class="tfoot tbiz"><div>'+bizLine()+'</div><div><a href="'+ROUTES.doc+'terms">이용약관</a> · <a href="'+ROUTES.doc+'privacy">개인정보처리방침</a> · <a href="'+ROUTES.faq+'">자주 묻는 질문</a> · <a href="'+ROUTES.intro+'">서비스 소개</a></div></div>'}
var PAGE_N=10; /* 사고 탭: 처음 10건, '더 보기'로 10건씩 (2026-12-28 대표 지시, 12-18의 무한 스크롤을 되돌림) */
var T={mb:[],pc:[],ext:{},st:null,cfg:{groupMin:50,deadlineDays:14,openTest:false},loaded:false,sheet:null,agree:true,msg:'',sort:SSget('hd_sort','new'),cat:SSget('hd_cat','all'),q:'',
 pub:{},pubOk:false,mine:null,mineUser:undefined,busy:false}; /* pub: incident_public() 결과(사고별 n·n24·stage·stage_at·reached_at·deadline_at), mine: 내 신청 {incident: created_at} */
var SORTS=[['new','최신순'],['vic','피해순'],['comp','예상보상액'],['app','참여자 수'],['dday','마감순']];var SORT_LABEL={new:['최신순','오래된순'],vic:['피해 큰순','피해 작은순'],comp:['보상액 높은순','보상액 낮은순'],app:['참여자 많은순','참여자 적은순'],dday:['마감 가까운순','마감 먼순']};

/* ===== 서버 (Supabase) — 참여 신청은 group_interest(회원 ID·사고 ID·신청 시각만), 공개 집계는 incident_public() ===== */
function sbc(){return (HD.sb&&HD.sb())||null}
function real(){return !!HD.S.user} /* 실제 로그인(서버 계정) 여부. 테스트 모드(openTest)는 로그인 없이도 화면을 쓰지만 서버에는 저장하지 않음 */
/* 방문 집계 (DAU·MAU·페이지뷰) — 운영 설정 visit_log 가 켜졌을 때만. 비회원은 하루마다 새로 만드는 임의 번호만 보내서 날짜 간 연결이 안 돼요 */
var VT={h:null,seen:''};
function vDay(){return new Date(Date.now()+9*3600000).toISOString().slice(0,10)}
function vId(){var d=vDay(),v='';try{var o=String(localStorage.getItem('hd_vd')||'').split('|');if(o[0]===d&&/^[a-z0-9]{16}$/.test(o[1]))return o[1]}catch(e){}
 var c='abcdefghijklmnopqrstuvwxyz0123456789',a=new Uint8Array(16);(window.crypto||{getRandomValues:function(x){for(var i=0;i<x.length;i++)x[i]=Math.random()*256|0;return x}}).getRandomValues(a);for(var i=0;i<16;i++)v+=c[a[i]%36];try{localStorage.setItem('hd_vd',d+'|'+v)}catch(e){}return v}
function visitTick(){var sb=sbc();if(!sb||!(T.cfg&&T.cfg.visitLog))return;var h=(location.hash||'#/').split('?')[0];if(h===VT.h)return;VT.h=h;
 sb.rpc('visit_hit',{p_vid:vId()}).then(function(){},function(){});seenTick()}
function seenTick(){var sb=sbc(),u=HD.S&&HD.S.user;if(!sb||!u||!(T.cfg&&T.cfg.visitLog))return;var k=u+vDay();if(VT.seen===k)return;VT.seen=k;sb.rpc('touch_seen').then(function(){},function(){VT.seen=''})}
window.addEventListener('hashchange',function(){setTimeout(visitTick,50)});
setInterval(seenTick,20000); /* 페이지를 연 뒤 로그인하거나 자정을 넘긴 경우 */
var srv={
 pub:function(){var sb=sbc();if(!sb){if((T.pubWait=(T.pubWait||0)+1)<40)setTimeout(srv.pub,500);return Promise.resolve()} /* supabase-js가 아직 로드 전이면 잠시 뒤 다시 */
  sb.rpc('cfg_public').then(function(r){if(r&&!r.error&&r.data&&typeof r.data==='object'){T.cfg=Object.assign({},T.cfg,r.data);visitTick();if(HD.appOn())HD.render()}},function(){}); /* 운영 설정(정원·마감·본인확인 필수·참여 문구)을 서버 값으로 */
  if(!T.pcSrv){T.pcSrv=true;sb.rpc('past_cases_public').then(function(r){if(r&&!r.error&&Array.isArray(r.data)&&r.data.length){T.pc=r.data;if(HD.appOn())HD.render()}},function(){T.pcSrv=false})} /* 조정 사례는 DB(관리자 편집) 우선, 정적 JSON은 예비 */
  return sb.rpc('incident_public2').then(function(r){if(r&&!r.error&&r.data){var m={};r.data.forEach(function(x){m[x.incident]=x});T.pub=m;T.pubOk=true;stageSweep();if(HD.appOn())HD.render()}},function(){})},
 /* 2026-12-16: 불러오기 실패 때 T.mineUser 를 비워 다음 렌더에서 다시 시도(전엔 한 번 실패하면 영영 비어 홈 '참여 중' 누락·참여 사고 미제외) */
 mine:function(){var sb=sbc(),u=HD.S.user||null;if(u&&!sb){setTimeout(srv.mine,500);return Promise.resolve()}T.mineUser=u;if(!u){T.mine=null;return Promise.resolve()}
  return sb.from('group_interest').select('incident,created_at').then(function(r){if(HD.S.user!==u)return;if(r&&!r.error){var m={};(r.data||[]).forEach(function(x){m[x.incident]=x.created_at});T.mine=m;stageSweep();pushMirror();if(HD.appOn())HD.render()}else{T.mineUser=undefined;T.mineErr=r&&r.error&&String(r.error.message||'')}},function(e){T.mineUser=undefined;T.mineErr=String(e&&e.message||e)})},
 sync:function(){if(T.mineUser!==(HD.S.user||null))srv.mine()}};
/* 내가 신청한 사고의 서버 단계가 마지막으로 본 값과 다르면 인앱 '진행 상황' 알림을 만든다(첫 확인 때는 기록만). 키는 로그인 사용자별 */
function stageSweep(){if(!real()||!T.mine||!T.pubOk)return;var k='hd_test_stageseen:'+String(HD.S.user).slice(0,12),seen=LS(k,null),first=!seen,out={};seen=seen||{};
 Object.keys(T.mine).forEach(function(id){var st=(T.pub[id]||{}).stage||STAGES[0];out[id]=st;if(!first&&seen[id]&&seen[id]!==st)notificationRepo.push({type:'APPLICATION_STATUS_CHANGED',incidentId:id,status:st})});
 LSset(k,out)}

/* ===== 저장소 ===== */
var watchRepo={ /* 관심 설정: 유출 항목이 아직 안 밝혀진 사고. 확인되면 '신청 가능' 알림 → 그때 참여 신청 */
 list:function(){return LS(KEY.watch,[])},has:function(id){return this.list().indexOf(id)>=0},
 add:function(id){var l=this.list();if(l.indexOf(id)<0){l.push(id);LSset(KEY.watch,l)}},
 remove:function(id){LSset(KEY.watch,this.list().filter(function(x){return x!==id}))},
 offList:function(){return LS(KEY.watchOff,[])},
 off:function(id){this.remove(id);var l=this.offList();if(l.indexOf(id)<0){l.push(id);LSset(KEY.watchOff,l)}}, /* 알림 끔: 관심 목록엔 남김 */
 on:function(id){LSset(KEY.watchOff,this.offList().filter(function(x){return x!==id}));this.add(id)},
 forget:function(id){this.remove(id);LSset(KEY.watchOff,this.offList().filter(function(x){return x!==id}))},
 all:function(){var on=this.list(),off=this.offList();return on.map(function(id){return {id:id,on:true}}).concat(off.filter(function(id){return on.indexOf(id)<0}).map(function(id){return {id:id,on:false}}))},
 sweep:function(){ /* 유출 항목이 확인된 관심 사고 → 신청 가능 알림 */
  var self=this;this.list().forEach(function(id){var i=HD.byId(id);if(i&&!pending(i)){notificationRepo.push({type:'INCIDENT_CONFIRMED',incidentId:id});self.remove(id)}})}};
var muteRepo={ /* 관심 없어요: 홈·목록·추천에서 숨기고 알림도 안 보냄. 로그인이면 서버(inc_mute)에도 저장 */
 list:function(){return LS(KEY.mute,[])},has:function(id){return this.list().indexOf(id)>=0},
 set:function(id,on){var l=this.list().filter(function(x){return x!==id});if(on)l.unshift(id);LSset(KEY.mute,l);pushMirror();var sb=sbc();if(real()&&sb)sb.rpc('mute_set',{p_incident:id,p_on:!!on}).then(function(){},function(){})},
 sync:function(){var sb=sbc();if(!real()||!sb||this._synced===HD.S.user)return;this._synced=HD.S.user;var self=this;sb.rpc('mute_list').then(function(r){if(r&&!r.error&&Array.isArray(r.data)){var loc=self.list(),merged=r.data.slice();loc.forEach(function(id){if(merged.indexOf(id)<0){merged.push(id);sb.rpc('mute_set',{p_incident:id,p_on:true}).then(function(){},function(){})}});LSset(KEY.mute,merged);pushMirror();HD.render()}},function(){})}};
/* 이미 참여 신청한 사고는 홈·사고 목록·추천에서 빼고 '내 참여'에서만 보여 준다 */
function notApplied(l){var m={};applicationRepo.list().forEach(function(a){m[a.incidentId]=1});return l.filter(function(i){return !m[i.id]})}
function notMuted(l){var m=muteRepo.list();if(!m.length)return l;return l.filter(function(i){return m.indexOf(i.id)<0})}
function pending(i){return leakedItems(i).length===0} /* 유출 항목 미확인 */
var applicationRepo={ /* 로그인 상태: 서버(T.mine + T.pub). 비로그인 테스트 모드: localStorage */
 list:function(){if(real()){var m=T.mine||{};return Object.keys(m).map(function(id){var p=T.pub[id]||{};return {incidentId:id,appliedAt:m[id],status:p.stage||STAGES[0],stageAt:p.stage_at||null,server:true}}).sort(function(a,b){return Date.parse(b.appliedAt)-Date.parse(a.appliedAt)})}return LS(KEY.apps,[])},
 get:function(id){return this.list().filter(function(a){return a.incidentId===id})[0]||null},
 add:function(id){ /* → Promise<boolean> */
  if(!real()){var l=LS(KEY.apps,[]);if(!l.some(function(a){return a.incidentId===id})){l.push({incidentId:id,appliedAt:new Date().toISOString(),status:STAGES[0],applicant:T.applicant==='guardian'?'guardian':'self'});LSset(KEY.apps,l);emit('APPLICATION_CREATED',{incidentId:id})}return Promise.resolve(true)}
  var sb=sbc();if(!sb)return Promise.resolve(false);
  return sb.from('group_interest').insert({incident:id,contact:'(미수집)',applicant:T.applicant==='guardian'?'guardian':'self'}).then(function(r){
   var dup=!!(r&&r.error&&String(r.error.code)==='23505');T.lastErr=r&&r.error?String(r.error.code||''):'';if(r&&r.error&&!dup)return false;
   if(!T.mine)T.mine={};if(!T.mine[id])T.mine[id]=new Date().toISOString();
   try{HD.S.mine[id]=1}catch(x){} /* 기존 화면(레거시)의 참여 상태와 맞춤 */
   var p=T.pub[id]||(T.pub[id]={incident:id,n:0,n24:0,stage:STAGES[0]});if(!dup){p.n=(Number(p.n)||0)+1;p.n24=(Number(p.n24)||0)+1}
   if(!dup)emit('APPLICATION_CREATED',{incidentId:id});pushMirror();srv.pub();return true},function(){return false})},
 remove:function(id){ /* 참여 취소 → Promise<boolean> */
  if(!real()){LSset(KEY.apps,LS(KEY.apps,[]).filter(function(a){return a.incidentId!==id}));return Promise.resolve(true)}
  var sb=sbc();if(!sb)return Promise.resolve(false);
  return sb.from('group_interest').delete().eq('incident',id).then(function(r){if(r&&r.error)return false;if(T.mine)delete T.mine[id];try{delete HD.S.mine[id]}catch(x){}var p=T.pub[id];if(p)p.n=Math.max(0,(Number(p.n)||1)-1);pushMirror();srv.pub();return true},function(){return false})},
 setStatus:function(id,st){if(real()){HD.toast('로그인 상태에서는 단계를 서버(운영자)가 관리해요.');return}var l=LS(KEY.apps,[]),ch=false;l.forEach(function(a){if(a.incidentId===id&&a.status!==st){a.status=st;a.stageAt=new Date().toISOString();ch=true}});if(ch){LSset(KEY.apps,l);emit('APPLICATION_STATUS_CHANGED',{incidentId:id,status:st})}},
 clear:function(){LSset(KEY.apps,[])}};
var notificationRepo={
 list:function(){return LS(KEY.notis,[])},
 unread:function(){return this.list().filter(function(n){return !n.read}).length},
 add:function(n){var l=this.list();n.id='n'+Date.now()+Math.floor(Math.random()*1000);n.createdAt=new Date().toISOString();n.read=false;l.unshift(n);LSset(KEY.notis,l.slice(0,100))},
 markRead:function(id){var l=this.list();l.forEach(function(n){if(!id||n.id===id)n.read=true});LSset(KEY.notis,l)},
 clear:function(){LSset(KEY.notis,[])},
 push:function(ev){ /* 이벤트 → 인앱 알림 + 알림톡 스텁 */
  if(ev.incidentId&&muteRepo.has(ev.incidentId)&&ev.type!=='STAGE_CHANGED')return;
  var i=HD.byId(ev.incidentId),nm=i?dname(i):ev.incidentId,st=settings();
  if(ev.type==='NEW_INCIDENT_PUBLISHED'&&st.newInc){var es=estOf(i);this.add({type:'new_incident',incidentId:ev.incidentId,title:nm+'에서 '+(i&&Number(i.victims)>0?HD.vic(i)+' 정보 유출':'정보 유출(규모 확인 중)'),body:(leakedShort(i)!=='유출 항목 확인 중'?'유출 '+leakedShort(i):'유출 항목 확인 중')})}
  if(ev.type==='INCIDENT_CONFIRMED'&&st.applyReady){var es2=estOf(i);this.add({type:'apply_ready',incidentId:ev.incidentId,title:nm+' 사고 내용이 확정됐어요 · 모임에 참여할 수 있어요',body:'피해자 모임에 참여하면 50명이 모일 때 알려 드려요'})}
  if(ev.type==='APPLICATION_STATUS_CHANGED'&&st.status)this.add({type:'status_update',incidentId:ev.incidentId,title:nm+' 사건이 \''+ev.status+'\' 단계로 넘어갔어요',body:'진행 상황을 확인해 보세요'});
  sendAlimtalk(ev)}};
var NTYPES=[['new_incident','사고 발생','newInc','사고가 처음 보도되면 바로 알려요'],['apply_ready','모임 참여 가능','applyReady','사고 내용이 확정되면 모임 참여를 안내해요'],['status_update','모임 현황','status','내가 참여한 모임이 50명을 넘거나 새 공식 소식이 오면 알려요']];
function settings(){var d={newInc:true,applyReady:true,status:true},v=LS(KEY.set,d);NTYPES.forEach(function(t){if(typeof v[t[2]]!=='boolean')v[t[2]]=d[t[2]]});return v}
/* 푸시용 미러: 알림 설정·내 신청·관심 설정을 기기 안 IndexedDB(hd-push)에 복사 → sw.js가 받은 푸시를 걸러 보여 준다. 서버로는 가지 않는다. */
function pushMirror(){try{if(!HD.pSet)return;HD.pSet('tset',settings());HD.pSet('tapps',applicationRepo.list().map(function(a){return a.incidentId}));HD.pSet('twatch',watchRepo.list());HD.pSet('tmute',muteRepo.list())}catch(e){}}
function pushCard(){var P=HD.PUSH;if(!P||!HD.pushOK||!HD.pushOK())return '<div class="tdis">이 브라우저에서는 앱 푸시를 쓸 수 없어요. 안드로이드 크롬이나 홈 화면에 추가한 앱에서 켤 수 있어요.</div>';
 if(!P.inited&&HD.pushInit)HD.pushInit();
 if(!P.key)return '<div class="tdis">알림 서버 준비 중이에요. 잠시 뒤 다시 열어 보세요.</div>';
 if(P.iosNeed)return '<div class="tdis">아이폰은 공유 버튼 → “홈 화면에 추가”를 한 뒤, 홈 화면의 해킹닥터를 열어서 켤 수 있어요.</div>';
 var msg=P.msg?'<div class="muted" role="status" style="font-size:12.5px;margin-top:6px">'+esc(P.msg)+'</div>':'';
 if(!P.on)return '<div class="card" style="display:flex;justify-content:space-between;align-items:center;gap:8px"><span><b>앱 푸시 <span class="tag" style="background:#EEF3F5;color:var(--soft)">꺼짐</span></b></span><button class="btn sm" data-t="tpushon">켜기</button></div>'+msg;
 return '<div class="card" style="display:flex;justify-content:space-between;align-items:center;gap:8px"><span><b>앱 푸시 <span class="tag ok">켜짐</span></b></span><span style="display:flex;gap:6px"><button class="btn sm sec" data-a="pushtest">테스트</button><button class="btn sm sec" data-a="pushoff">끄기</button></span></div>'+msg}
function ntOn(type){var st=settings(),t=NTYPES.filter(function(x){return x[0]===type})[0];return t?!!st[t[2]]:true}
function ntLabel(type){var t=NTYPES.filter(function(x){return x[0]===type})[0];return t?t[1]:type}
function emit(type,p){var ev={type:type,incidentId:p.incidentId,status:p.status,at:new Date().toISOString()};if(type!=='APPLICATION_CREATED')notificationRepo.push(ev);else sendAlimtalk(ev)}
function sendAlimtalk(ev){ /* TODO: 카카오 알림톡 발송 — 비즈니스 채널·발송 대행(서버) 필요. docs/test/alimtalk_templates.md 참고 */
 try{console.log('[alimtalk-stub]',ev.type,ev.incidentId,ev.status||'')}catch(e){}}
/* 신청자 수 — 서버 incident_public() 값만 쓴다(숫자를 지어내지 않음). 아직 못 불러왔으면 0. incident_ext.json의 applicantCount(_mock)는 더 이상 쓰지 않음. */
function applicantCounts(id){var p=T.pub[id];return {count:p?Number(p.n)||0:0,c24:p?Number(p.n24)||0:0}}

/* ===== 공통 ===== */
function short(n){return String(n||'').split(' (')[0]}
/* 회사명 + 브랜드 병기 (2026-12-16): 본그룹 (본죽·본도시락) 처럼 브랜드가 회사명과 다를 때만 괄호로 붙임 */
function dname(i){var n=short(i&&i.name),b=String(i&&i.brand||'').trim();if(!b)return n;var k=function(x){return String(x).toLowerCase().replace(/[\s·,()\[\]]/g,'')};if(k(n).indexOf(k(b))>=0||k(b).indexOf(k(n))>=0)return n;return n+' ('+b+')'}
function openTest(){return !!(T.cfg&&T.cfg.openTest)}
function logged(){return !!(HD.S.user||LS(KEY.mock,false)||openTest())}
function extOf(i){return T.ext[i.id]||{}}
var SENS=[[3,/주민\s*등록\s*번호|주민번호|여권|운전면허|면허|신분증|외국인등록|고유식별/],[2,/비밀번호|카드번호|CVC|계좌|인증|CI\b|DI\b|연계정보|건강|진료|병력|의료|처방|민감|장애|환자|이력서|학력|경력|직업|소득|사진|가족|자격|위치|체중|주문|구매|결제/],[1,/주소|생년월일|출생|전화|휴대|연락처|이메일|e-?mail|아이디|ID\b|회원번호|고객번호|성별|이름|성명|나이/i]];
function sensOf(t){for(var k=0;k<SENS.length;k++)if(SENS[k][1].test(t))return SENS[k][0];return 0}
function normItem(t){t=(t&&typeof t==='object')?t.t:t;return String(t||'').toLowerCase().replace(/[\s·,.()（）\-]/g,'').replace(/(번호|정보)$/,'').replace(/^(성명|이름|실명)$/,'이름').replace(/^(휴대폰|휴대전화|전화|연락처|핸드폰|휴대폰전화)$/,'전화').replace(/^(이메일|메일|이메일주소|e-?mail)$/,'이메일').replace(/^(주소|상세주소|배송지|배송지주소|집주소)$/,'주소').replace(/^(생년월일|생일|생년)$/,'생년월일').replace(/^(아이디|id|계정)$/,'아이디')}
function sameItem(a,b){var x=normItem(a),y=normItem(b);if(!x||!y)return false;if(x===y)return true;if(x.length<2||y.length<2)return false;return x.indexOf(y)>=0||y.indexOf(x)>=0}
function markSame(items,mine){return items.map(function(t){var hit=mine.some(function(m){return sameItem(t,m)});return hit?'<b style="color:#B42318">'+esc(t)+'</b>':esc(t)}).join('·')}
function leakedItems(i){var raw=extOf(i).leakedShort||String(i.leaked||'');raw=raw.replace(/[^.。]*접근(이|은|도)?\s*없[^.。]*[.。]?/g,'');raw=(HDEstimate.negStrip?HDEstimate.negStrip(raw):raw).replace(/암호화\s*(·|,|나|또는|및)\s*(일부\s*)?(가림|마스킹)(\s*처리)?(된|한)?/g,'암호화').replace(/(번호|내역|정보|이름|주소)(와|과)\s+/g,'$1·').replace(/\((보도|공개|민원|추정|유출 가능성|가능성)[^)]*\)/g,'·').replace(/[()]/g,'·').replace(/\s*등?\s*(이에요|예요|였어요|이었어요|에요)\.?/g,'·').replace(/(도|가|이)?\s*포함(돼요|됐어요|되었어요|된다고 해요)\.?/g,'·').replace(/[.。]\s+/g,'·').replace(/\s*등\s*$/,'');
 var seen={},out=[];raw.split(/[·,、/]|\s+및\s+|\s+등\s+|\s+와\s+|\s+과\s+|\s+그리고\s+/).forEach(function(t){t=t.replace(/^\s*(와|과|및|그리고|또는)\s+/,'').replace(/\s*도$/,'').replace(/^[^:]{1,8}:\s*/,'').replace(/^\s*(등|외)\s*|[()\s]+$/g,'').replace(/^\s+/,'').replace(/\s*(등|외)\s*\d*\s*(건|종|개|가지)?$/,'').replace(/\s*(약\s*)?\d[\d,.]*\s*(만|천)?\s*(건|명|개|종|가지|회)$/,'').trim();if(t.length>12&&/의\s+\S/.test(t))t=t.replace(/^.*의\s+/,'');if(!t||t.length>18||/^\d+(명|건|개|만|천)/.test(t)||/확인|미공개|불명|조사|보도|정황|규모|추정|여부|않|없|가능성|기준|전해짐|협박|함께|주로|열람|나와요|담겼|유출/.test(t)||seen[t])return;if(!sensOf(t)&&!/번호|내역|정보|이름|닉네임|소속|직급|직책|부서|사번|IP|기기|단말|국적|예약|적립|주주/.test(t))return;seen[t]=1;out.push({t:t,s:sensOf(t)})});
 out.sort(function(a,b){return b.s-a.s});return out}
/* 정정·삭제 요청: 사고명·주소를 채운 메일 (문의 주소는 처리방침에 공개된 주소) */
function fixLink(i){var q='subject='+encodeURIComponent('[해킹닥터] 정정·삭제 요청 - '+dname(i))+'&body='+encodeURIComponent('사고 페이지: '+shareUrl(i)+'\n바로잡거나 삭제할 내용:\n근거 자료:\n');
 return '<div class="muted" style="margin:6px 2px 0;font-size:13px;text-align:right">내용이 사실과 다른가요? <a href="mailto:costac74888@gmail.com?'+q+'">정정·삭제 요청</a> <span style="display:block;font-size:12px">메일 앱이 안 열리면 costac74888@gmail.com</span></div>'}
function lkLine(i,st){var t=leakedShort(i),u=t==='유출 항목 확인 중';return '<div class="lk"'+(st?' style="'+st+'"':'')+'>'+(u?'<b>유출 항목</b> 확인 중':'<b>유출</b> '+esc(t))+'</div>'}
function leakedShort(i){var it=leakedItems(i);if(!it.length)return '유출 항목 확인 중';return it.map(function(x){return x.t}).join('·')} /* 전부 표시('외 N' 없음). 카드는 CSS로 1줄, 상세는 버튼으로 펼침 */
function lkFull(i){var t=leakedShort(i),u=t==='유출 항목 확인 중',op=T.lkOpen===i.id;if(u)return '<div class="lk" style="margin-top:6px"><b>유출 항목</b> 확인 중</div>';
 return '<div class="lkwrap"><div class="lk'+(op?' open':'')+'" style="margin-top:6px"><b>유출</b> '+esc(t)+'</div><button type="button" class="tfoldbtn lkbtn'+(op?' on':'')+'" data-t="lkmore" data-id="'+esc(i.id)+'" aria-expanded="'+(op?'true':'false')+'" aria-label="유출 항목 전체 보기">'+CHEV+'</button></div>'}
function firstDate(i){var m=/(\d{4})[.\-/](\d{1,2})(?:[.\-/](\d{1,2}))?/.exec(String(i.occurred||''));if(m)return m[1]+'-'+('0'+m[2]).slice(-2)+(m[3]?'-'+('0'+m[3]).slice(-2):'');return (i.date||'').slice(0,10)||''}
function firstTs(i){var d=firstDate(i);var t=Date.parse(d.length===7?d+'-01':d);return isNaN(t)?HD.ts(i):t}
var PPL_ICO='<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="9" cy="8" r="3.2"/><path d="M3.5 19c0-3 2.5-5 5.5-5s5.5 2 5.5 5"/><circle cx="17" cy="9" r="2.6"/><path d="M15.5 14.3c2.6.2 5 2 5 4.7"/></svg>';
function voteMini(i){var c=window.HDSocial&&window.HDSocial.counts(i.id);var u=c?+c.ups||0:0,d=c?+c.downs||0:0,n=applicantCounts(i.id).count;return '<span class="tvm" aria-label="좋아요 '+u+' 싫어요 '+d+' 모임 참여 '+n+'명"><span class="up">▲ '+u+'</span><span class="dn">▼ '+d+'</span><span class="pp" title="모임 참여 인원">'+PPL_ICO+' '+n.toLocaleString('ko-KR')+'</span></span>'}
function knownChip(i){var ko=(HD.knownOf?HD.knownOf(i):null),d=ko&&ko.date||(i.date||'').slice(0,10),kind=ko?ko.kind:i.dateKind;if(!d)return '';var y=new Date(Date.now()+9*3600000).getUTCFullYear();return '<span class="tknown" title="처음 알려진 날'+(kind?' · '+esc(kind):'')+'">'+esc((d.slice(0,4)===String(y)?d.slice(5):d).replace(/-/g,'.'))+' 알려짐</span>'}
function firstLine(i){var d=firstDate(i);if(!d)return '';return '<span class="tfirst"><span>'+(/^\d{4}-\d{2}$/.test(d)?'피해 발생 일자 미공개':'피해 발생 '+esc(d)+(i.occurred?'':' (알려진 날 기준)'))+'</span>'+voteMini(i)+'</span>'}
function shareUrl(i){return location.origin+'/#/inc/'+encodeURIComponent(i.id)}
function shareText(i){var d=shareBody(i);return dname(i)+' 쓰셨나요? 내 정보도 털렸는지 확인해 보세요'+(d?'\n'+d:'')+' #해킹닥터'}
function shareBtn(i,cls){ /* 공유 버튼은 카카오톡 스타일 하나로 통일(12-10 대표 지시). 카카오 SDK가 안 열리면 OS 공유/복사로 자동 대체 */
 return '<button class="btn kk tshare '+(cls||'')+'" data-t="kshare" data-id="'+esc(i.id)+'">'+KK_ICO+' 공유하기</button>'}
var KK_ICO='<svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3C6.5 3 2 6.5 2 10.8c0 2.8 1.9 5.3 4.7 6.7l-1 3.6c-.1.4.3.7.6.5l4.2-2.8c.5.1 1 .1 1.5.1 5.5 0 10-3.5 10-7.8S17.5 3 12 3z" fill="#191919"/></svg>';
var SHARE_ICO='<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="M8.6 13.5l6.8 4M15.4 6.5l-6.8 4"/></svg>';
function doShare(i){var text=shareText(i),url=shareUrl(i);
 var copy=function(){var done=function(){HD.toast('공유 문구를 복사했어요. 카톡·SNS에 붙여넣기 하세요.')};
  try{if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(text).then(done,function(){prompt('아래 문구를 복사해 공유하세요',text)})}else prompt('아래 문구를 복사해 공유하세요',text)}catch(e){prompt('아래 문구를 복사해 공유하세요',text)}};
 if(navigator.share){navigator.share({title:dname(i)+' 피해 참여',text:text,url:url}).then(function(){HD.toast('공유했어요.')}).catch(function(e){if(!e||e.name!=='AbortError')copy()});return}
 copy()}
/* TODO: 카카오톡 전용 공유(카카오 JS SDK, 앱 키 등록 필요) — navigator.share 가 없는 PC 브라우저용. docs/test/README.md 참고 */
var RELIEF_RULE='개인정보처리자와 분쟁해결이나 피해보상에 관한 <b>합의가 이루어진</b> 정보주체는 집단분쟁조정 대상에서 제외돼요. 회사 지원금을 받는 것이 \'합의\'에 해당하는지는 수령 조건(합의서·이의 제기 포기 조항)에 따라 달라질 수 있어요. 받기 전에 안내문의 조건을 확인하세요. 법률 판단이 아니에요.';
function reliefRow(i){var r=extOf(i).companyRelief;var lab='<span class="muted">회사 보상안</span>';
 if(!r)return '<div style="display:grid;grid-template-columns:78px 1fr;gap:8px;padding:6px 0;border-top:1px solid var(--line)">'+lab+'<span style="font-size:14px">공개된 자료 없음<div class="muted" style="font-size:12.5px;margin-top:4px">회사가 지원금·쿠폰·보험 가입 등을 안내하면 <b>받기 전에</b> 합의서·이의 제기 포기 조항이 있는지 확인하세요. 회사와 피해보상에 합의하면 집단분쟁조정 대상에서 제외될 수 있어요. 확인되는 대로 여기에 표시해요. 법률 판단이 아니에요.</div></span></div>';
 return '<div style="display:grid;grid-template-columns:78px 1fr;gap:8px;padding:6px 0;border-top:1px solid var(--line)">'+lab+'<span style="font-size:14px"><span class="tag" style="background:#FFF4D6;color:#7A4B00">'+esc(r.announced||'')+' 발표</span><ul style="margin:6px 0 0;padding-left:18px">'+(r.items||[]).map(function(x){return '<li>'+esc(x)+'</li>'}).join('')+'</ul><div class="twarn" style="margin-top:6px"><b>받기 전에 확인</b> 합의서·이의 제기 포기 조항: <b>'+esc(r.agreementClause||'공개된 자료 없음')+'</b><br>'+RELIEF_RULE+'</div><div class="muted" style="font-size:12px;margin-top:4px">출처: '+(r.sources||[]).map(function(x){return '<a href="'+esc(x.u)+'" target="_blank" rel="noopener noreferrer">'+esc(x.n)+' ↗</a>'}).join(' · ')+'</div></span></div>'}
function reliefChip(i){return extOf(i).companyRelief?'<span class="tag" style="background:#FFF4D6;color:#7A4B00">회사 보상안 있음</span>':''}
function deadlineOf(i){ /* 마감 = 서버 incident_stage.deadline_at(운영자 변경 가능) → 없으면 reached_at(50명 도달) + deadlineDays. 서버 값만 쓴다. */
 var p=T.pub[i.id]||{},c=T.cfg||{};if(p.deadline_at)return Date.parse(p.deadline_at);if(p.reached_at){var t=Date.parse(p.reached_at);if(!isNaN(t))return t+(c.deadlineDays||7)*86400000}return null}
function ddayOf(i){var t=deadlineOf(i);if(t==null)return null;var d=Math.ceil((t-Date.now())/86400000);return isNaN(d)?null:d}
function deadlineText(i){var t=deadlineOf(i);return t==null?'':ymd(t)}
function vicApprox(i){var t=HD.vic(i),v=Number(i.victims);if(!(v>0))return t;if(/^약|이상|추정|미만/.test(t))return t;var exact=String(i.victimsExact||'')==='1'||(v<1000&&v%10!==0);return (exact?'':'약 ')+t+(i.victimsNote?' ('+i.victimsNote+')':'')}
function vicChip(i){var v=Number(i.victims),u=i.unit||'명';if(!(v>0))return '<span class="tvic unk">규모 확인 중</span>';var c=v>=1000000?'xl':(v>=10000?'lg':'sm');return '<span class="tvic '+c+'">'+esc(HD.vic(i))+'</span>'}
function ddayChip(i){var d=ddayOf(i);if(d==null)return '';return '<span class="tdday'+(d<0?' over':(d<=7?' soon':''))+'" title="마감 '+esc(deadlineText(i))+'">'+(d<0?'D+'+(-d):(d===0?'D-DAY':'D-'+d))+'</span>'}
function sortList(list,key){var k=key||T.sort,l=list.slice();
 if(k==='comp')l.sort(function(a,b){return (estOf(b).max||0)-(estOf(a).max||0)||HD.ts(b)-HD.ts(a)});
 else if(k==='app')l.sort(function(a,b){return applicantCounts(b.id).count-applicantCounts(a.id).count||HD.ts(b)-HD.ts(a)});
 else if(k==='vic')l.sort(function(a,b){var x=Number(a.victims)||0,y=Number(b.victims)||0;return (y-x)||(HD.ts(b)-HD.ts(a))});
 else if(k==='dday')l.sort(function(a,b){var x=ddayOf(a),y=ddayOf(b);if(x==null&&y==null)return HD.ts(b)-HD.ts(a);if(x==null)return 1;if(y==null)return -1;return x-y});
 else l.sort(function(a,b){return HD.ts(b)-HD.ts(a)||firstTs(b)-firstTs(a)});
 if(T.sortAsc&&!key){if(k==='dday'){var has=l.filter(function(x){return ddayOf(x)!=null}).reverse(),no=l.filter(function(x){return ddayOf(x)==null});l=has.concat(no)}else if(k==='vic'){var kn=l.filter(function(x){return Number(x.victims)>0}).reverse(),un=l.filter(function(x){return !(Number(x.victims)>0)});l=kn.concat(un)}else if(k==='comp'){var ke=l.filter(function(x){return estOf(x).max>0}).reverse(),ue=l.filter(function(x){return !(estOf(x).max>0)});l=ke.concat(ue)}else l.reverse()}
 return l} /* 최신순 = 세상에 알려진 순(firstAt). 피해 발생일이 오래된 새 사고도 위로 */
var CATS=[['all','전체'],['fin','금융'],['corp','사기업'],['pub','공공기관']];
function catOf(i){var sc=String(i.sector||''),nm=String(i.name||'');
 if(/공공|정부|지자체|행정|사법|국가|군|경찰|소방|지방/.test(sc))return 'pub';
 if(/금융|보험|증권|카드|은행|핀테크|결제|페이|저축|캐피탈|자산운용/.test(sc)||/증권|카드|은행|보험|캐피탈|저축은행|금융/.test(nm))return 'fin';
 if(/대학교|대학$|대학 |공단|공사$|진흥원|연구원|연구회|시청|구청|도청|군청|교육청|교육지원청|협의회|위원회|재단|부$|청$|처$|원$|공공|국립|시립|도립|병원$/.test(nm))return 'pub';
 return 'corp'}
function catBar(){return '<div class="tsort tcat" role="tablist" aria-label="분류">'+CATS.map(function(x){return '<button class="'+((T.cat||'all')===x[0]?'on':'')+'" data-t="cat" data-k="'+x[0]+'">'+x[1]+'</button>'}).join('')+'</div>'}
function searchBox(){return '<div class="tsearch"><input type="search" id="tq" placeholder="기업·기관명 검색" value="'+esc(T.q||'')+'" autocomplete="off" enterkeyhint="search">'+(T.q?'<button type="button" data-t="qclear" aria-label="지우기">×</button>':'')+'</div>'}
function filterList(l){var c=T.cat||'all',q=(T.q||'').trim().toLowerCase();return l.filter(function(i){if(c!=='all'&&catOf(i)!==c)return false;if(q&&String(i.name||'').toLowerCase().indexOf(q)<0&&dname(i).toLowerCase().indexOf(q)<0)return false;return true})}
function sortBar(){var asc=T.sortAsc;return '<div class="tsort" role="tablist" aria-label="정렬">'+SORTS.map(function(x){var on=T.sort===x[0];return '<button class="'+(on?'on':'')+'" data-t="sort" data-k="'+x[0]+'" aria-pressed="'+(on?'true':'false')+'" title="한 번 더 누르면 반대 순서">'+x[1]+(on?(asc?' ▲':' ▼'):'')+'</button>'}).join('')+'</div>'}
function estOf(i){if(!i)return {max:null,basis:[],confidence:'low'};if(pending(i))return {max:null,min:null,basis:[],confidence:'low',tier:'unknown',pending:true};var x=extOf(i);
 if(Number(x.expectedCompensationMax)>0)return {max:Number(x.expectedCompensationMax),basis:(x.expectedCompensationBasis||[]).map(function(id){return T.pc.filter(function(c){return c.id===id})[0]}).filter(Boolean),confidence:'manual'};
 return E.estimate({victims:i.victims,leaked:x.leakedShort?x.leakedShort+' '+(i.leaked||''):i.leaked},pcEst())}
/* R4(공격적): 우리가 계산한 금액 대신 '과거 유사 조정 사례 N건'과 그 사례들의 조정안 금액(사례집 값 그대로, 최소~최대)을 보여 준다.
   카드에서 누르면 사고 페이지로 들어가 사례 목록이 펼쳐지고(팝업 없음), 사고 페이지에서는 펼치기/접기 */
function amtText(cs){var v=cs.map(function(c){return Number(c.compensationPerPerson)||0}).filter(function(x){return x>0});if(!v.length)return '';var mn=Math.min.apply(null,v),mx=Math.max.apply(null,v);return mn===mx?'1인당 '+E.manwon(mx):'1인당 '+E.manwon(mn).replace('만원','만')+'~'+E.manwon(mx)}
function casesChip(i,es,inPage){var cs=es.basis||[],n=cs.length;if(es.pending)return '<span class="tcomp na">유출 항목 확인 중</span>';if(!n)return '<span class="tcomp na">유사 조정 사례 없음</span>';
 var amt=amtText(cs),txt='과거 유사 조정 사례 '+(amt?'<b class="amt">'+esc(amt)+'</b>':'<b>'+n+'건</b>');
 if(!inPage)return '<span class="tcomp3">'+txt+'</span>';
 return '<span class="tcomp3 big">'+txt+' <span class="muted" style="font-weight:600">· '+n+'건</span></span>'}
/* 사례 유출 항목이 이 사고의 유출 항목과 같은 종류면 강조(2026-12-16). 종류 판정은 estimate.js의 GEN 패턴(성명/연락처/이메일/주소/생년월일/성별/아이디/계좌/사번) + 문자열 포함 */
function itemCat(s){var G=(window.HDEstimate&&HDEstimate.GEN)||[];for(var g=0;g<G.length;g++)if(G[g].test(s))return g;return -1} /* 첫 일치 종류: '이메일 주소'는 이메일(주소 아님) */
function sameItem(i,x){var mine=leakedItems(i).map(function(k){return k.t}),s=String(x||'').trim(),cs=itemCat(s);
 for(var a=0;a<mine.length;a++){var m=String(mine[a]||'').trim();if(!m)continue;var cm=itemCat(m);if(cs>=0||cm>=0){if(cs===cm)return true}else if(m===s||m.indexOf(s)>=0||s.indexOf(m)>=0)return true}return false}
function casesBox(i,es){var cs=es.basis||[];if(!cs.length)return '';var k='b:'+i.id;
 return '<details class="tbasis tcases" data-k="'+esc(k)+'"'+(T.fold&&T.fold[k]?' open':'')+'><summary><span>비슷한 사례 '+cs.length+'건 기준</span><span class="chev">'+CHEV+'</span></summary>'
 +cs.map(function(c){var li=(c.leakedItems||[]);return '<div class="tcase"><div><b>'+esc(String(c.org||'').replace(/\(사례집 익명\)/,'').trim())+'</b> <span class="tag">'+esc(String(c.year||''))+'</span>'+(c.affected?' <span class="muted" style="font-size:12px">'+esc(String(c.affected))+'명</span>':'')+'</div><div class="muted">유출 '+li.map(function(x){return sameItem(i,x)?'<b class="same">'+esc(x)+'</b>':esc(x)}).join('·')+'</div><div class="money">조정안 1인당 '+esc(E.manwon(Number(c.compensationPerPerson)))+'</div></div>'}).join('')
 +'</details>'}
function stageIdx(a){var p=T.pub&&T.pub[a.incidentId];return Math.max(0,STAGES.indexOf((p&&p.stage)||a.status))}
function bar(title,back){var n=notificationRepo.unread();
 return '<div class="top sm"><a class="ib" href="'+(back||ROUTES.feed)+'" data-a="back" aria-label="뒤로">‹</a><a class="hlogo" href="'+ROUTES.main+'" data-a="logo" data-h="'+ROUTES.main+'" aria-label="해킹닥터 홈"><img src="/icon.svg?v=2" alt="" width="26" height="26" onerror="this.remove()"></a><b style="font-size:17px;flex:1">'+title+'</b><a class="hbell" href="'+ROUTES.notice+'" aria-label="알림">'+BELL+(n?'<em>'+(n>9?'9+':n)+'</em>':'')+'</a><a class="ib" href="'+ROUTES.menu+'" aria-label="마이페이지">☰</a></div>'}
var BELL='<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 17V11a6 6 0 0112 0v6l2 2H4z"/><path d="M10 21h4"/></svg>';
function bigBar(){var n=notificationRepo.unread();
 return '<div class="bar"><a href="'+ROUTES.main+'" style="color:inherit"><b><img src="/icon.svg?v=2" alt="" width="26" height="26" style="vertical-align:-6px;margin-right:6px;border-radius:6px" onerror="this.remove()">해킹닥터</b></a><span style="display:flex;align-items:center"><a class="hbell" href="'+ROUTES.notice+'" aria-label="알림">'+BELL+(n?'<em>'+(n>9?'9+':n)+'</em>':'')+'</a><a class="ib" href="'+ROUTES.menu+'" aria-label="마이페이지">☰</a></span></div>'}
function tnav(on){var n=notificationRepo.unread();return '<nav class="tnav" aria-label="하단 메뉴"><div>'+[['feed','홈',ROUTES.feed],['list','사고',ROUTES.list],['applied','내 참여',ROUTES.applied],['menu','마이페이지',ROUTES.menu]].map(function(x){return '<a href="'+x[2]+'" data-tab="'+x[0]+'"'+(on===x[0]?' class="on" aria-current="page"':'')+'>'+x[1]+'</a>'}).join('')+'</div></nav>'}
/* 단계 표시 색: 모집 중(노랑) → 모임 성립(파랑) → 조정 중(보라). '참여 가능'은 진한 초록(채움)으로 구분 */
function reached(id){var p=T.pub&&T.pub[id];if(!p)return false;var k=STAGES.indexOf(p.stage||'접수');return k>=1||!!p.reached_at||(applicantCounts(id).count>=(T.cfg.groupMin||50))}
var NEAR_MIN=30;
function nearList(min){var gm=T.cfg.groupMin||50,lo=min==null?NEAR_MIN:min,mute=(function(){try{return muteRepo.list()}catch(x){return []}})(),out=[];
 (HD.sorted()||[]).forEach(function(i){if(!i||pending(i)||applicationRepo.get(i.id)||mute.indexOf(i.id)>=0||reached(i.id))return;var c=applicantCounts(i.id).count;if(c>=lo&&c<gm&&c>0)out.push({i:i,c:c})});
 return out.sort(function(a,b){return b.c-a.c}).slice(0,3)}
function stTag(a){var gm=T.cfg.groupMin||50;if(reached(a.incidentId))return '<span class="tag blue">50명 충족</span>';return '<span class="tag mine">모임 참여 중 · '+applicantCounts(a.incidentId).count+'/'+gm+'</span>'}
/* 카드 간결화(2026-12-22): 4줄 — ①이름·규모 ②알려진 날·발생일(다를 때만)·반응(있을 때만) ③유출 항목 칩 3개+N ④과거 유사 조정 사례·상태. 관심 없어요는 오른쪽 아래 × 아이콘 */
var EYE_ICO='<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>';
function cardMeta(i){var ko=HD.knownOf?HD.knownOf(i):null,kd=(ko&&ko.date||(i.date||'').slice(0,10)),fd=firstDate(i),y=String(new Date(Date.now()+9*3600000).getUTCFullYear()),sh=function(d){return (d.slice(0,4)===y?d.slice(5):d).replace(/-/g,'.')};
 var parts=[];if(kd)parts.push(esc(sh(kd))+' 알려짐');if(fd&&fd!==kd&&i.occurred)parts.push(/^\d{4}-\d{2}$/.test(fd)?'발생 일자 미공개':'발생 '+esc(sh(fd)));
 var c=window.HDSocial&&window.HDSocial.counts(i.id),u=c?+c.ups||0:0,dn=c?+c.downs||0:0,n=applicantCounts(i.id).count,rx=[];if(u)rx.push('<span class="up">▲ '+u+'</span>');if(dn)rx.push('<span class="dn">▼ '+dn+'</span>');if(n)rx.push('<span class="pp" title="모임 참여 인원">'+PPL_ICO+' '+n.toLocaleString('ko-KR')+'</span>');var vw=c?+c.views||0:0;rx.push('<span class="vw" title="조회수">'+EYE_ICO+' '+(window.HDSocial?window.HDSocial.fmt(vw):vw)+'</span>');
 return '<div class="tmeta"><span>'+parts.join(' · ')+'</span>'+(rx.length?'<span class="tvm">'+rx.join('')+'</span>':'')+'</div>'}
function lkChips(i){var it=leakedItems(i);if(!it.length)return '<div class="tlkc"><span class="tlk0">유출 항목 확인 중</span></div>';var sh=it.slice(0,3),more=it.length-sh.length;
 return '<div class="tlkc" title="'+esc(leakedShort(i))+'"><span class="tlkl">유출</span>'+sh.map(function(x){return '<span class="tlkx">'+esc(x.t)+'</span>'}).join('')+(more>0?'<span class="tlkm">+'+more+'</span>':'')+'</div>'}
function card(i,opt){opt=opt||{};var es=estOf(i),ap=applicationRepo.get(i.id),joinable=!HD.inMed(i),v=Number(i.victims)>0;
 var st=ap?stTag(ap):(pending(i)?'<span class="tag'+(watchRepo.has(i.id)?' ok':'')+'" style="'+(watchRepo.has(i.id)?'':'background:#EEF3F5;color:var(--soft)')+'">'+(watchRepo.has(i.id)?'🔔 알림 설정됨':'유출 확인 중')+'</span>':'<span class="tag'+(joinable?' join':'')+'">'+(joinable?'참여 가능':'모임 중')+'</span>');
 return '<a class="tcard tc2'+(ap?' done':'')+'" href="'+ROUTES.inc+esc(i.id)+'"><div class="org"><span>'+esc(dname(i))+ddayChip(i)+'</span>'+(v?vicChip(i):'')+'</div>'+cardMeta(i)+lkChips(i)
 +'<div class="foot">'+(pending(i)?'<span></span>':casesChip(i,es))+'<span class="tsub">'+st+reliefChip(i)+(opt.nomute||!logged()?'':'<button type="button" class="tmutex" data-t="mute" data-id="'+esc(i.id)+'" title="관심 없어요 — 더 추천하지 않고 알림도 보내지 않아요" aria-label="관심 없어요">×</button>')+'</span></div></a>'}
function loading(){return '<div class="card muted">불러오는 중이에요…</div>'}

/* 올해(1월 1일~) 알려진 국내 사고의 유출 건수 합계. '곳'(기관 수) 단위와 규모 미확인은 제외 */
function yearStat(){var y=new Date(Date.now()+9*3600000).getUTCFullYear(),from=y+'-01-01',l=(HD.sorted&&HD.sorted())||[],names={},tot=0,n=0;
 l.forEach(function(i){if(String(i.date||'')<from)return;n++;names[i.name]=1;var v=Number(i.victims);if(v>0&&(i.unit==null||i.unit==='명'||i.unit==='건'||i.unit==='계정'))tot+=v});
 return {y:y,orgs:Object.keys(names).length,tot:tot,n:n}}
function heroYear(){var ys=yearStat();return '<h1>올해만 <span class="tcount" data-n="'+ys.orgs+'" data-u="개">'+ys.orgs+'</span>개 기업에서<br><span class="tcount" data-n="'+ys.tot+'" data-u="건">'+ys.tot.toLocaleString('ko-KR')+'</span>건의 정보가 털렸어요</h1>'} /* 기준 설명은 화면에 쓰지 않음(대표 지시 12-10). 산출 기준은 docs/test/README.md */
var COUNTED={};
function countUp(){var els=document.querySelectorAll('.tcount[data-n]');if(!els.length)return;els.forEach(function(el){var target=+el.getAttribute('data-n')||0,key=el.getAttribute('data-u')+':'+target,a=COUNTED[key];
  if(a){a.el=el;if(a.done)el.textContent=target.toLocaleString('ko-KR');return} /* 다시 그려도 진행 중인 카운트는 이어서 */
  a=COUNTED[key]={el:el,done:false,t0:performance.now()};var dur=1400;
  (function step(now){var p=Math.min(1,(now-a.t0)/dur),e=1-Math.pow(1-p,3),v=Math.round(target*e);if(a.el&&a.el.isConnected)a.el.textContent=v.toLocaleString('ko-KR');if(p<1)requestAnimationFrame(step);else a.done=true})(a.t0)})}
/* ===== 화면 ===== */
function vMain(){ /* T1 */
 var h='<div class="top">'+bigBar()+heroYear()+'</div><div class="pg">';
 if(!T.loaded||!HD.S.loaded)h+=loading();
 h+=items.slice(0,6).map(function(m){var i=HD.byId(m.incidentId||m.id)||{id:m.id,name:m.org,victims:m.affected,leaked:m.leakedSummary,date:m.date};var es=Number(m.expectedCompensationMax)>0?{max:m.expectedCompensationMax}:estOf(i);
  return '<a class="tcard" href="'+ROUTES.inc+esc(i.id)+'" data-t="gate" data-id="'+esc(i.id)+'"><div class="org">'+esc(m.org)+ddayChip(i)+'</div>'+firstLine(i)+'<div class="aff">'+esc(m.affectedLabel||HD.vic(i))+'</div><div class="lk"><b>유출</b> '+esc(m.leakedSummary?leakedShort({leaked:m.leakedSummary}):leakedShort(i))+'</div><div class="foot">'+compChip(es)+'<span class="tsub">'+esc(HD.dmd(m.date))+'</span></div></a>'}).join('');
 h+='<div style="margin-top:auto;display:grid;gap:8px"><button class="btn tcta" data-t="gate" data-id="">로그인 후 피해사실 확인하기</button><div class="tdis">'+DIS+'</div></div></div>';
 return h}
function vFeed(){ /* T2 홈: 최신 사고 5건 + 참여 중 사건 + 추천·조정 사례·공지 */
 var apps=applicationRepo.list(),all=HD.sorted();
 var h='<div class="top">'+bigBar()+heroYear()+(apps.length?'<a class="tag" href="'+ROUTES.applied+'" style="display:inline-block;margin-top:8px;background:rgba(255,255,255,.18);color:#fff;text-decoration:none">참여 중인 모임 '+apps.length+'건 ›</a>':'')+'</div><div class="pg tpad">';
 if(!HD.S.loaded||!T.loaded)h+=loading();
 var hs=notApplied(notMuted(all)).slice().sort(function(a,b){return HD.ts(b)-HD.ts(a)}),mn=muteRepo.list().length;
 h+='<div class="sec" style="display:flex;justify-content:space-between;align-items:baseline"><span>최근 알려진 사고</span><a class="tlink" href="'+ROUTES.list+'" style="font-size:12.5px;font-weight:400">전체 '+hs.length+'건</a></div>'+hs.slice(0,5).map(function(i){return card(i)}).join('')
  +'<a class="btn sec" href="'+ROUTES.list+'" style="width:auto;box-sizing:border-box">자세히 확인하기 ›</a>';
 if(apps.length){h+='<div class="sec" style="display:flex;justify-content:space-between;align-items:baseline"><span>내가 참여 중인 사건</span><a class="tlink" href="'+ROUTES.applied+'" style="font-size:12.5px;font-weight:400">내 참여 ›</a></div><div class="card tmgc">'
  +apps.slice(0,3).map(function(a){var i=HD.byId(a.incidentId);if(!i)return '';return '<a class="tmi" href="'+ROUTES.appliedOne+esc(i.id)+'"><span class="tmix"><b>'+esc(dname(i))+'</b><small>'+esc(HD.dfull(a.appliedAt))+' 신청</small></span>'+stTag(a)+'<span class="tmiv" aria-hidden="true">›</span></a>'}).join('')+(apps.length>3?'<a class="tmi" href="'+ROUTES.applied+'"><span class="tmix"><small>외 '+(apps.length-3)+'건 더 보기</small></span><span class="tmiv" aria-hidden="true">›</span></a>':'')+'</div>'}
 /* 모임 완성 임박(2026-12-22): 아직 50명 전이지만 NEAR_MIN(30)명 이상 모인 모임. 내가 참여했거나 관심 없음으로 숨긴 사고는 제외, 많이 모인 순 3건 */
 /* 항상 보이는 섹션(12-22): 30명 이상이 없으면 지금 가장 많이 모인 모임 3건을 대신 보여 준다 */
 var near=nearList(),nearFb=!near.length;if(nearFb)near=nearList(1);{var gmN=T.cfg.groupMin||50;h+='<div class="sec" style="display:flex;justify-content:space-between;align-items:baseline"><span>모임 완성 임박한 사건</span><span class="muted" style="font-size:12px;font-weight:400">'+(nearFb?'지금 가장 많이 모인 모임':NEAR_MIN+'명 이상 모인 모임')+'</span></div><div class="card tmgc">'+(near.length?'':'<div class="muted" style="font-size:13px;padding:4px 0">아직 모임이 시작된 사고가 없어요. 사고 탭에서 피해를 입은 사고를 찾아 먼저 참여해 보세요.</div>')
  +near.map(function(x){var i=x.i,c=x.c,left=Math.max(0,gmN-c),pct=Math.min(100,Math.round(c/gmN*100));return '<a class="tmi" href="'+ROUTES.inc+esc(i.id)+'"><span class="tmix"><b>'+esc(dname(i))+'</b><small class="tnl">'+esc(leakedShort(i)||'유출 항목 확인됨')+'</small><span class="tnear" aria-hidden="true"><i style="width:'+pct+'%"></i></span></span><span class="tag near">'+c+'/'+gmN+'명 · '+left+'명 남음</span><span class="tmiv" aria-hidden="true">›</span></a>'}).join('')+'</div>'}
 h+='<a href="#" class="card" data-t="pickopen" style="display:flex;align-items:center;gap:10px;text-decoration:none;color:inherit;margin-top:14px"><span class="mico" aria-hidden="true"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">'+MI.pick+'</svg></span><span style="flex:1"><b>추천 사고 보기</b><div class="muted" style="font-size:12.5px">다른 사람들이 관심 많은 사고를 골라 관심·모임 참여해요</div></span><span class="tmiv" aria-hidden="true">›</span></a>';
 h+=pastCasesBox();
 h+=homeNotices();
 if(mn)h+='<div style="text-align:center;margin-top:8px"><a class="tlink" href="'+ROUTES.muted+'">관심 없음으로 숨긴 사고 '+mn+'건</a></div>';
 h+='<div style="margin-top:14px">'+LEGAL_A+'</div>'+LEGAL_E+bizFoot()+'</div>'+tnav('feed');return h} /* 홈은 고지문을 맨 아래(대표 지시 12-15) */
/* 분쟁조정 사례집에 실린 결정 — 금액은 조정안(1인당)이며 사업자가 수락하지 않은 건은 그렇게 표시. 숫자는 data/test/past_cases.json(사례집 출처)만 쓴다 */
function pcEst(){return (T.pc||[]).filter(function(c){return !c.type||c.type==='해킹'||c.type==='노출'})} /* 금액 산정·유사 사례·홈 카드에 쓰는 사례: 해킹·노출만. '취급자 누설'(오발송 등 1인 과실)은 비교 대상이 아니라 제외 */
function pastCasesBox(){var pc=pcEst().filter(function(c){return c.compensationPerPerson>0}).slice(0,3);if(!pc.length)return '';
 return '<div class="sec">분쟁조정위는 이렇게 결정했어요</div><div class="card" style="padding-top:4px;padding-bottom:4px">'+pc.map(function(c){return '<div class="tcase"><div><b>'+esc(String(c.org||'').replace(/\(사례집 익명\)/,'').trim())+'</b> <span class="tag">'+esc(String(c.year||''))+'</span></div><div class="muted">유출 '+esc((c.leakedItems||[]).join('·'))+'</div><div><b style="color:var(--ac)">조정안 1인당 '+esc(E.manwon(c.compensationPerPerson))+'</b></div></div>'}).join('')+'<div class="tdis" style="margin:6px 0 4px">'+DIS+'</div></div>'}
function homeNotices(){noticesLoad();var l=(T.nts||[]).slice(0,2);if(!l.length)return '';
 return '<div class="sec" style="display:flex;justify-content:space-between;align-items:baseline"><span>공지사항</span><a class="tlink" href="'+ROUTES.notices+'" style="font-size:12.5px;font-weight:400">전체 보기 ›</a></div><div class="card tmgc">'+l.map(function(n){return '<a class="tmi" href="'+ROUTES.noticeOne+n.id+'"><span class="tmix"><b>'+(n.pinned?'<span class="tag" style="margin-right:6px">고정</span>':'')+esc(n.title)+'</b><small>'+esc(HD.dfull(n.published_at))+'</small></span><span class="tmiv" aria-hidden="true">›</span></a>'}).join('')+'</div>'}
/* 일괄 참여(2026-12-18): 목록에서 여러 사고를 체크해 한 번에 모임 참여. 선택 가능 = 유출 항목 확인됨 · 모임 중 아님 · 아직 미참여 */
/* 참여 insert가 RLS(42501)에 막힌 이유 안내. 서버 정책: 본인(auth.uid) · 계정당 30건 미만 · verify_ok(본인확인 필수일 때만) */
var JOIN_CAP_DEF=30;function joinCap(){var v=+(T.cfg&&T.cfg.joinCap);return v>0?v:JOIN_CAP_DEF} /* 관리자 설정 app_cfg.join_cap (기본 30) */
/* 본인확인 필수(운영 설정)인데 아직 안 했으면 표준창을 띄우고 true 를 돌려줌(참여 처리는 끝난 뒤 afterVerify 로 이어짐) */
function needVerify(afterId){if(!real()||!window.HDV||!HDV.required()||HDV.verified())return false;T.sheet=null;T.bsheet=false;T.busy=false;T.msg='';HD.toast('참여하려면 휴대폰 본인확인이 먼저 필요해요.');HDV.start({after:afterId});HD.render();return true}
function denyMsg(){var n=applicationRepo.list().length;if(T.cfg&&T.cfg.verifyRequired)return '본인확인을 먼저 해야 모임에 참여할 수 있어요. 마이페이지의 휴대폰 본인확인을 진행해 주세요.';if(n>=joinCap())return '한 계정에서 참여할 수 있는 모임은 최대 '+joinCap()+'건이에요(지금 '+n+'건). 내 참여에서 지난 모임을 취소하면 다시 참여할 수 있어요.';return '참여를 저장하지 못했어요. 로그인이 풀렸다면 다시 로그인한 뒤 눌러 주세요.'}
function bulkOk(i){return !pending(i)&&!HD.inMed(i)&&!applicationRepo.get(i.id)}
function bulkIds(){var b=T.bsel||{};return Object.keys(b).filter(function(k){return b[k]&&HD.byId(k)&&bulkOk(HD.byId(k))})}
function bulkCard(i){var on=!!(T.bsel&&T.bsel[i.id]),ok=bulkOk(i),es=estOf(i);
 return '<div class="tcard tbsel'+(on?' on':'')+(ok?'':' off')+'" data-t="bsel" data-id="'+esc(i.id)+'" role="checkbox" aria-checked="'+(on?'true':'false')+'" tabindex="0"><div class="org"><span><span class="tbck" aria-hidden="true">'+(on?'✓':'')+'</span>'+esc(dname(i))+knownChip(i)+'</span>'+vicChip(i)+'</div>'+firstLine(i)+lkLine(i)
 +'<div class="foot">'+casesChip(i,es)+'<span class="tsub">'+(ok?'<span class="tag join">모임 참여 가능</span>':(pending(i)?'<span class="tag" style="background:#EEF3F5;color:var(--soft)">유출 확인 중 · 선택 불가</span>':'<span class="tag">모임 중 · 선택 불가</span>'))+'</span></div></div>'}
function bulkBar(){var n=bulkIds().length;return '<div class="tbulkbar"><div><b>'+n+'건</b> 선택'+(n?'<button type="button" class="tlink" data-t="bclear">모두 해제</button>':'')+'</div><span style="display:flex;gap:6px"><button type="button" class="btn sm sec" data-t="bulkoff">취소</button><button type="button" class="btn sm" data-t="bulkgo"'+(n?'':' disabled')+'>'+(n?n+'건 참여하기':'사고를 골라 주세요')+'</button></span></div>'}
function bulkSheet(){var ids=bulkIds(),n=ids.length;
 return '<div class="tsheet" data-t="bsheetclose"><div role="dialog" aria-modal="true" aria-label="일괄 모임 참여 확인" class="tjoin"><div class="tjoin-body"><h2 style="margin:0;font-size:18px">선택한 '+n+'건 피해자 모임에 참여할까요?</h2><div class="muted" style="font-size:13px;margin-top:6px">실제로 이용했던 서비스의 사고만 참여해 주세요. 참여하면 각 사고의 <b>모임 인원 집계</b>에 포함되고, 50명이 모이거나 내용이 바뀌면 <b>앱 알림</b>으로 알려 드려요.</div>'
 +'<div class="tbulkl">'+ids.map(function(id){var i=HD.byId(id);return '<div><b>'+esc(dname(i))+'</b><small>'+esc(leakedShort(i)||'')+'</small></div>'}).join('')+'</div>'
 +'<div class="card" style="margin:10px 0 0;font-size:12.5px;line-height:1.55"><div><b>저장되는 것</b> 회원 번호 · 사고 ID · 참여 시각 · 본인/법정대리인 구분</div><div><b>받지 않는 것</b> 이름 · 이메일 · 주소 · 증빙 자료</div><div><b>법무법인 전달</b> 없음</div></div>'
 +(real()?'':'<div class="twarn" style="background:#EEF3F5;color:var(--soft)">로그인하지 않아 신청이 <b>이 기기에만</b> 저장돼요. <button type="button" class="tlink" data-t="login">로그인</button></div>')
 +'<div class="card" style="margin:6px 0 0;padding:10px 12px;font-size:13px;line-height:1.45"><b>'+esc(T.cfg.joinTitle||'누가 참여하나요?')+'</b>'
 +'<label class="ck" style="margin-top:4px"><input type="radio" name="tapp" value="self"'+(T.applicant!=='guardian'?' checked':'')+'><span><b>만 19세 이상 본인</b>이 직접 참여해요</span></label>'
 +'<label class="ck"><input type="radio" name="tapp" value="guardian"'+(T.applicant==='guardian'?' checked':'')+'><span><b>19세 미만 피해자의 법정대리인</b>(부모 등)으로 참여해요 — 선택한 모든 사고에 같은 구분이 적용돼요</span></label></div>'
 +'</div><div class="tjoin-foot">'
 +'<label class="ck"><input type="checkbox" id="tagree"'+(T.agree?' checked':'')+'><span>모임 소식 알림(앱 알림·카카오톡 채널) 수신에 동의해요 (필수)</span></label>'+(T.msg?'<div class="err" role="alert">'+esc(T.msg)+'</div>':'')
 +'<button class="btn" data-t="bulkok"'+(T.busy?' disabled':'')+'>'+(T.busy?'저장 중… ('+(T.bdone||0)+'/'+n+')':n+'건 모임에 참여할게요')+'</button><button class="btn sec" data-t="bsheetclose">다음에 할게요</button></div></div></div>'}
function vListT(){var tot=HD.sorted().length,all=sortList(filterList(notApplied(notMuted(HD.sorted())))),n=T.more||PAGE_N,show=all.slice(0,n),mn=muteRepo.list().length,bk=!!T.bulk;
 return bar('피해 사건',ROUTES.feed)+'<div class="pg tpad'+(bk?' tbulkpad':'')+'">'+searchBox()+catBar()+sortBar()+'<div class="tbulkrow">'+(all.length!==tot?'<div class="tlistnote">'+all.length+'건</div>':'<span></span>')+(bk?'<span class="muted" style="font-size:12.5px">카드를 눌러 체크하세요</span>':'<button type="button" class="tbulkbtn" data-t="bulkon">☑ 여러 건 한 번에 참여</button>')+'</div>'+(HD.S.loaded?(show.length?show.map(function(i){return bk?bulkCard(i):card(i)}).join(''):'<div class="card muted">조건에 맞는 사고가 없어요.</div>')+(all.length>n?'<div class="tmorewrap"><button type="button" class="btn sec tmore" data-t="more">'+Math.min(PAGE_N,all.length-n)+'건 더 보기 <span class="muted">(남은 '+(all.length-n)+'건)</span></button></div>':'')+(mn?'<div style="text-align:center;margin-top:8px"><a class="tlink" href="'+ROUTES.muted+'">관심 없음으로 숨긴 사고 '+mn+'건</a></div>':''):loading())+'<div style="margin-top:14px">'+LEGAL_A+'</div>'+LEGAL_E+'</div>'+tnav('list')+(bk?bulkBar():'')+(T.bsheet?bulkSheet():'')}
function vMutedT(){var l=muteRepo.list().map(function(id){return HD.byId(id)}).filter(Boolean);
 return bar('관심 없는 사건',ROUTES.menu)+'<div class="pg tpad">'+(l.length?'<div class="muted" style="margin-bottom:8px">홈·목록·추천에서 숨기고 알림도 보내지 않아요. 되돌리면 다시 보여요.</div>'+l.map(function(i){return '<div class="card" style="display:flex;align-items:center;gap:10px"><div style="flex:1;min-width:0"><b>'+esc(dname(i))+'</b><div class="muted" style="font-size:12.5px">'+esc(HD.dfull(i.date))+' 알려짐 · '+esc(vicApprox(i)||'규모 확인 중')+'</div></div><button class="btn sm sec" data-t="unmute" data-id="'+esc(i.id)+'">되돌리기</button></div>'}).join(''):'<div class="card muted">숨긴 사고가 없어요.</div>')+'</div>'+tnav('list')}
function vIncT(id){ /* T3 */
 var i=HD.byId(id);if(!HD.S.loaded)return bar('사고 상세',ROUTES.feed)+'<div class="pg">'+loading()+'</div>';
 if(!i)return bar('사고 상세',ROUTES.feed)+'<div class="pg"><div class="card">사고를 찾지 못했어요.</div></div>';
 var es=estOf(i),ap=applicationRepo.get(i.id),ac=applicantCounts(i.id);
 var row=function(k,v){return v?'<div style="display:grid;grid-template-columns:78px 1fr;gap:8px;padding:6px 0;border-top:1px solid var(--line)"><span class="muted">'+k+'</span><span style="font-size:14px">'+esc(v)+'</span></div>':''};
 var tl=(i.timeline||[]).slice().sort(function(a,b){return String(b.d).localeCompare(String(a.d))});
 var h=bar(esc(dname(i))+ddayChip(i),ROUTES.feed)+'<div class="pg tpad">';
 h+='<div class="tbig"><div style="margin:0 0 6px">'+casesChip(i,es,true)+'</div>'+lkFull(i)+casesBox(i,es)+'</div>';
 var wc=''; if(!ap&&pending(i)){var w=watchRepo.has(i.id);
  wc='<div class="card" style="border:2px solid #F59E0B;background:#FFFBEB"><h3 style="margin-bottom:6px">아직 어떤 개인정보가 유출됐는지 확인되지 않았어요</h3><div style="font-size:14px">유출 항목과 피해 사실이 확인되면 모임 참여가 열려요. 알림을 설정하면 그때 바로 알려 드려요.</div>'
   +(w?'<div class="tag ok" style="margin-top:10px;font-size:13px;padding:6px 10px">🔔 알림 설정됨 · 확인되면 모임 참여 가능 알림을 보내요</div><button class="btn sm sec" style="margin-top:8px" data-t="unwatch" data-id="'+esc(i.id)+'">알림 해제</button>':'<button class="btn" style="margin-top:10px" data-t="watch" data-id="'+esc(i.id)+'">피해 사실 확인되면 알림 받기</button>')+'</div>'}
 h+=wc;
 h+='<div class="card"><div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;flex-wrap:wrap"><h3 style="margin:0;font-size:18px">'+esc(dname(i))+' 개인정보 유출 사고</h3><span>'+(pending(i)?'<span class="tag" style="background:#EEF3F5;color:var(--soft)">유출 확인 중</span>':'')+(i.status&&i.status!=='확인 중'?'<span class="tag">'+esc(i.status)+'</span>':'')+'</span></div><p style="margin:8px 0">'+esc(i.summary||'')+'</p><p class="muted" style="margin:0 0 10px;font-size:12px;line-height:1.5">AI가 언론 보도·공식 자료를 요약했어요. 정확한 내용은 원문을 확인하세요.</p>'
  +row('피해 발생',firstDate(i)+(i.occurred?' · '+i.occurred:' (알려진 날 기준)'))+row('알려진 날',(function(){var ko=HD.knownOf(i);return HD.dfull(ko.date||i.date)+(ko.kind?' · '+ko.kind+' 기준':'')+(ko.date&&i.date&&ko.date<i.date.slice(0,10)?' ('+(i.dateKind||'공지')+' '+HD.dfull(i.date)+')':'')})())+row('피해 규모',vicApprox(i))+(i.leaked?'<div style="display:grid;grid-template-columns:78px 1fr;gap:8px;padding:6px 0;border-top:1px solid var(--line)"><span class="muted">유출 항목</span><span class="lk" style="font-size:14px;white-space:normal">'+esc(i.leaked)+'</span></div>':'')+row('원인',i.cause)+row('처분·결과',i.outcome)+reliefRow(i)+'</div>';
 if(HD.procs(i).length)h+='<div class="card"><h3>공식 절차</h3>'+HD.procs(i).map(function(p){return '<div style="padding:6px 0;border-top:1px solid var(--line)"><b style="font-size:14px">'+esc(p.t||'')+'</b><div class="muted">'+HD.dfull(p.d)+' · '+esc(p.m||'')+(p.sub?' · '+esc(p.sub):'')+'</div></div>'}).join('')+'</div>';
 var fold=function(title,n,body){var k='f:'+i.id+':'+title;return '<details class="card tfold" data-k="'+esc(k)+'"'+(T.fold&&T.fold[k]?' open':'')+'><summary><span>'+title+' <span class="muted" style="font-weight:400">'+n+'</span></span><span class="tfoldbtn" aria-hidden="true">'+CHEV+'</span></summary>'+body+'</details>'};
 if(tl.length)h+=fold('경과',tl.length+'건',tl.map(function(t){return '<div style="padding:6px 0;border-top:1px solid var(--line);font-size:14px"><span class="muted">'+HD.dfull(t.d)+'</span> '+esc(t.t||'')+' '+HD.srcLink(t.s)+'</div>'}).join(''));
 h+=fold('출처',(i.sources||[]).length+'곳','<div style="font-size:14px;display:grid;gap:4px;padding-top:6px">'+(i.sources||[]).slice(0,12).map(function(s){return '<div>'+HD.srcLink(s)+' <span class="muted">'+esc(s.k||'')+'</span></div>'}).join('')+'</div>');
 h+=fixLink(i);
 /* 행동 버튼: 출처 바로 아래 */
 h+='<div class="tgrid" style="margin:10px 0">'+(ap?'<a class="btn" href="'+ROUTES.appliedOne+esc(i.id)+'">모임 현황 보기</a>':(!pending(i)?'<button class="btn" data-t="apply" data-id="'+esc(i.id)+'">피해자 모임 참여하기</button>':''))+shareBtn(i,'')+'</div>'+(ap||pending(i)?'':'<div class="muted" style="font-size:12px;margin:-4px 0 8px">인원 집계와 사고 소식 알림에만 써요. 법무법인 위임 계약이 아니에요.</div>')+meetBox(i)+lawAdsBox(i);
 if(window.HDSocial)h+=window.HDSocial.section(i); /* 관심·댓글·긍정/부정·조회 (test/social.js) */
 h+='<div style="margin-top:14px">'+LEGAL_A+'</div>'+LEGAL_E+'</div>'+tnav('list')+(T.sheet===i.id?sheet(i,es):'');return h}
function sheet(i,es){return '<div class="tsheet" data-t="sheetclose"><div role="dialog" aria-modal="true" aria-label="모임 참여 확인" class="tjoin"><div class="tjoin-body"><h2 style="margin:0;font-size:18px">'+esc(dname(i))+' 피해자 모임에 참여할까요?</h2><div class="muted" style="font-size:13px;margin-top:6px">참여하면 이 사고의 <b>모임 인원 집계</b>에 포함되고, 50명이 모이거나 사고 내용이 바뀌면 <b>앱 알림</b>으로 알려 드려요.</div><div class="card" style="margin:6px 0 0;padding:10px 12px;font-size:12px;line-height:1.5"><div><b>저장되는 것</b> 회원 번호 · 사고 ID · 참여 시각 · 본인/법정대리인 구분</div><div><b>받지 않는 것</b> 이름 · 이메일 · 주소 · 증빙 자료</div><div><b>법무법인 전달</b> 없음 — 위임은 50명 충족 뒤 직접 고른 법무법인의 독립 페이지에서 따로 진행해요</div><div style="margin-top:4px">이 버튼은 모임 인원 집계용이에요. 법무법인 위임 계약이나 조정·소송 신청이 아니에요.</div></div>'
 +(extOf(i).companyRelief?'<div class="twarn">이 회사는 자체 지원금·보상안을 발표했어요. 그 지원을 받으면서 \'합의\'로 처리되면 집단분쟁조정 대상에서 빠질 수 있어요. 수령 조건을 먼저 확인하세요.</div>':'')
 +(real()?'':'<div class="twarn" style="background:#EEF3F5;color:var(--soft)">로그인하지 않아 신청이 <b>이 기기에만</b> 저장돼요. 로그인하면 서버에 기록되고 참여자 수에 반영돼요. <button type="button" class="tlink" data-t="login">로그인</button></div>')
 +'<div class="card" style="margin:6px 0 0;padding:10px 12px;font-size:13px;line-height:1.45"><b>'+esc(T.cfg.joinTitle||'누가 참여하나요?')+'</b>'
 +'<label class="ck" style="margin-top:4px"><input type="radio" name="tapp" value="self"'+(T.applicant!=='guardian'?' checked':'')+'><span><b>만 19세 이상 본인</b>이 직접 참여해요</span></label>'
 +'<label class="ck"><input type="radio" name="tapp" value="guardian"'+(T.applicant==='guardian'?' checked':'')+'><span><b>19세 미만 피해자의 법정대리인</b>(부모 등)으로 참여해요</span></label>'
 +'<div class="muted" style="font-size:11.5px;line-height:1.45;margin-top:2px">'+esc(T.cfg.joinNotice||'19세 미만은 분쟁조정을 단독으로 신청할 수 없고 법정대리인이 신청해야 해요(개인정보 분쟁조정위원회 신청 안내 기준). 법정대리인 확인 서류는 법무법인 위임 단계에서 따로 내요.')+'</div></div>'
 +'</div><div class="tjoin-foot">'
 +'<label class="ck" style="font-size:13px"><input type="checkbox" id="tagree"'+(T.agree?' checked':'')+'><span>모임 소식 알림(앱 알림·카카오톡 채널) 수신에 동의해요 (필수)</span></label>'+(T.msg?'<div class="err" role="alert">'+esc(T.msg)+'</div>':'')
 +'<button class="btn" data-t="applyok" data-id="'+esc(i.id)+'"'+(T.busy?' disabled':'')+'>'+(T.busy?'저장 중…':'모임에 참여할게요')+'</button><button class="btn sec" data-t="sheetclose">다음에 할게요</button></div></div></div>'}
function stageInfo(k){var st=(T.st&&T.st.stages)||[];return st.filter(function(x){return x.key===k})[0]||null}
function ymd(ms){var d=new Date(ms+9*3600000);return d.getUTCFullYear()+'.'+('0'+(d.getUTCMonth()+1)).slice(-2)+'.'+('0'+d.getUTCDate()).slice(-2)}
function ym(ms){return ymd(ms).slice(0,7)}
function daysSince(iso){return Math.max(0,Math.floor((Date.now()-Date.parse(iso))/86400000))}
function stageAt(a){ /* 단계 시작 시각: 사고 단위(모든 신청자 공통). 서버 incident_stage.stage_at(접수 단계면 첫 신청 시각) → 없으면 신청자 기록 */
 var p=T.pub[a.incidentId]||{};if(p.stage_at)return p.stage_at;return a.stageAt||a.appliedAt}
function dplus(fromIso,toIso){if(!fromIso||!toIso)return null;return Math.max(0,Math.floor((Date.parse(toIso)-Date.parse(fromIso))/86400000))}
function timeline(a){ /* 모임 현황 2단계: ① 모임 참여 접수 → ② 법정 요건 50명 충족. 조정 단계는 법무법인 영역(2026-12-15 개편) */
 var p=T.pub[a.incidentId]||{},hist=p.hist||{},base=hist['모임 성립']||p.reached_at||null,gm=T.cfg.groupMin||50,cnt=applicantCounts(a.incidentId).count,ok=reached(a.incidentId),st=hist['접수']||p.opened_at||null;
 var r1=ok?'<b class="tmed done">'+(base?HD.dfull(base)+' ':'')+'완료</b>':'<b class="tmed on">'+cnt+'명 / '+gm+'명</b>';
 var s1=ok?'<em>'+(st?HD.dfull(st)+' 시작 · ':'')+cnt+'명 참여</em>':'<em>모집 중'+(st?' · '+HD.dfull(st)+'부터':'')+'</em>';
 var r2=ok?'<b class="tmed done">달성</b>':'';
 var s2=ok?'<em>'+(base?HD.dfull(base):'')+' · 이후 절차는 각자 고른 법무법인이 진행해요</em>':'<em>'+gm+'명이 모이면 알려 드려요</em>';
 return '<div class="ttl"><div class="d'+(ok?'':' cur')+'"><i>'+(ok?'✓':'1')+'</i><span><b>모임 참여 접수</b>'+s1+'</span>'+r1+'</div><div class="'+(ok?'d cur':'')+'"><i>2</i><span><b>법정 요건 '+gm+'명 충족</b>'+s2+'</span>'+r2+'</div></div>'}
/* R10(공격적): 사고의 공식 진행 — 기업 공지·보도·개인정보위·분쟁조정위 공고를 출처·날짜와 함께. 로펌 정보 0, 예측 없음. 공개 자료가 없는 단계는 '공개 자료 없음' */
function officialBox(i){var tl=(i.timeline||[]).slice().sort(function(a,b){return String(a.d||'').localeCompare(String(b.d||''))});
 var has=function(re){return tl.some(function(t){return re.test((t.t||'')+' '+((t.s&&t.s.n)||''))})};
 var row=function(d,t,src,u,done){return '<div class="'+(done?'d':'')+'"><i>'+(done?'•':'')+'</i><span><em style="display:block;margin:0 0 2px">'+esc(d)+'</em><b style="font-weight:500">'+esc(t)+'</b>'+(src?' <a class="tsrc" '+(u?'href="'+esc(u)+'" target="_blank" rel="noopener noreferrer"':'')+'>'+esc(src)+(u?' ↗':'')+'</a>':'')+'</span></div>'};
 var h=tl.map(function(t){return row(t.d||'',t.t||'',(t.s&&(t.s.k?t.s.k+' · '+(t.s.n||''):t.s.n))||'',t.s&&t.s.u,true)}).join('');
 if(!has(/개인정보위|개인정보보호위원회/))h+=row('날짜 미정','개인정보위 조사·처분 — 공개된 자료 없음','개인정보위','',false);
 if(!has(/분쟁조정/))h+=row('날짜 미정','분쟁조정위 집단분쟁조정 절차 개시 공고 — 공개된 자료 없음','분쟁조정위','',false);
 return '<div class="card"><div style="display:flex;justify-content:space-between;align-items:baseline"><h3 style="margin:0">이 사고의 공식 진행</h3><span class="muted" style="font-size:11.5px">공식 자료·보도 기준</span></div><div class="ttl tofc">'+h+'</div></div>'}
/* 사고 상세의 모임 현황 요약(참여 전) */
function meetBox(i){var gm=T.cfg.groupMin||50,c=applicantCounts(i.id).count,ok=reached(i.id);
 return '<div class="card"><div style="display:flex;justify-content:space-between;align-items:baseline"><h3 style="margin:0">피해자 자율 모임 현황</h3><span class="muted" style="font-size:11.5px">해킹닥터 운영</span></div><div style="display:flex;align-items:baseline;gap:6px;margin:8px 0 6px"><b style="font-size:26px;color:var(--ac)">'+c+'명</b><span class="muted">/ 법정 기준 '+gm+'명'+(ok?' · 충족':'')+'</span></div><div class="tbar"><div style="width:'+Math.min(100,Math.round(c/gm*100))+'%"></div></div></div>'}
/* 3차: 법무법인 안내(광고) — law_ads 연동 전에는 빈 자리만 */
function lawAdsBox(i){if(!window.HDLaw)return '';var h=window.HDLaw.box(i,reached(i.id)||!!T.demo50);return (T.demo50&&!reached(i.id)?'<div class="tdis" style="margin:6px 0 -4px;color:#B45309"><b>미리보기</b> · 50명 충족 상태를 가정한 화면이에요(실제 인원 아님)</div>':'')+h}
function vApplied(id){ /* T4 */
 var apps=applicationRepo.list();
 if(!id){var mine={};apps.forEach(function(a){mine[a.incidentId]=1});
  var rec=sortList(HD.sorted().filter(function(i){return !mine[i.id]&&!HD.inMed(i)&&!pending(i)&&applicantCounts(i.id).count>0}),'app').slice(0,3);
  return bar('내 참여',ROUTES.feed)+'<div class="pg tpad">'+(apps.length?'<h3 style="margin:4px 0 8px">내가 참여 중인 모임</h3>':'')+(apps.length?apps.map(function(a){var i=HD.byId(a.incidentId);if(!i)return '';var es=estOf(i);return '<div class="tcard tmine"><a href="'+ROUTES.appliedOne+esc(i.id)+'"><div class="org">'+esc(dname(i))+'</div>'+firstLine(i)+'<div class="aff">현재 단계 · '+esc(a.status)+' · 신청 '+HD.dfull(a.appliedAt)+'</div></a><div class="foot" style="display:flex;justify-content:space-between;align-items:center;gap:8px">'+stTag(a)+shareBtn(i,'sm')+'</div></div>'}).join(''):'<div class="card muted">아직 신청한 사고가 없어요.</div>')
  +(function(){var ws=watchRepo.list().map(HD.byId).filter(Boolean);return ws.length?'<h3 style="margin:18px 0 6px">알림 설정한 사고</h3><div class="muted" style="font-size:12.5px;margin-bottom:8px">유출 항목이 확인되면 모임 참여 가능 알림을 보내요</div>'+ws.map(function(i){return card(i)}).join(''):''})()
  +(rec.length?'<h3 style="margin:18px 0 8px">지금 참여자가 많은 사고</h3>'+rec.map(function(i){return card(i)}).join(''):'')
  +'<a class="btn sec" href="'+ROUTES.feed+'">다른 사고도 확인하기</a><div style="margin-top:14px">'+LEGAL_A+'</div>'+LEGAL_E+'</div>'+tnav('applied')}
 var a=apps.filter(function(x){return x.incidentId===id})[0],i=HD.byId(id);
 if(!a||!i)return bar('모임 현황',ROUTES.feed)+'<div class="pg"><div class="card">참여 기록이 없어요. <a href="'+ROUTES.inc+esc(id)+'">사고 보기 ›</a></div></div>';
 var es=estOf(i),kf=kakaoFriendCheck();
 var acn=applicantCounts(i.id).count;
 return bar('모임 현황',ROUTES.applied)+'<div class="pg tpad"><div class="tbig" style="text-align:center"><h2 style="margin:0;font-size:21px">모임 참여가 등록됐어요</h2><div style="margin-top:6px;font-size:14px"><b>'+esc(HD.dfull(a.appliedAt))+' 참여</b>'+(acn?' · 참여자 <b>'+acn.toLocaleString('ko-KR')+'명</b>':'')+'</div><div class="muted" style="margin-top:2px">'+esc(dname(i))+'</div></div>'
  +'<div class="card"><h3>모임 현황</h3>'+timeline(a)+'<div style="font-size:14px;margin-top:4px"><b>50명이 모이면 앱 알림으로 알려 드려요</b> <span class="muted" style="font-weight:400">마이페이지 → 알림 설정에서 켤 수 있어요</span></div></div>'+officialBox(i)+lawAdsBox(i)
  /* 카카오톡 채널 추가 박스 제거(2026-12-16 대표 결정): 알림은 앱 푸시, 알림톡 미사용. 채널 링크는 마이페이지 문의 줄로 */
  +'<div class="card" style="border:2px solid var(--ac)"><h3>함께 모일수록 힘이 커져요</h3><div class="muted" style="margin-bottom:8px">카톡·SNS로 이 사고 모임 링크를 보내 주세요.</div>'+shareBtn(i,'')+'</div>'
  +'<a class="btn" href="'+ROUTES.inc+esc(i.id)+'">사고 내용 보기</a><div style="text-align:center;margin-top:10px"><button type="button" class="tlink" data-t="cancelask" data-id="'+esc(i.id)+'">모임 참여 취소</button></div><div style="margin-top:14px">'+LEGAL_A+'</div>'+LEGAL_E+'</div>'+tnav('applied')+(T.cancelSheet===i.id?cancelSheet(i):'')}
/* 모임 참여 취소 확인 시트 (2026-12-16). 모임(집계) 취소만 설명. 법무법인 위임 취소·분쟁조정 절차 안내는 하지 않음(법무법인 배너에서) */
function cancelSheet(i){var ac=applicantCounts(i.id),n=ac.count||0,gm=T.cfg.groupMin||50,rc=reached(i.id),below=rc&&(n-1)<gm;
 var h='<div class="tsheet" data-t="cancelclose"><div role="dialog" aria-modal="true" aria-label="모임 참여 취소 확인"><h2 style="margin:0;font-size:20px">모임 참여를 취소할까요?</h2>'
 +'<div class="muted" style="font-size:13px">'+esc(dname(i))+' 피해자 모임 · 현재 '+n.toLocaleString('ko-KR')+'명 참여 중</div>'
 +'<div class="card" style="margin:0;background:#F3FAF7;border-color:#CFE8DD;font-size:13.5px;line-height:1.55"><b>취소하면 바로 이렇게 돼요</b><ul style="margin:6px 0 0;padding-left:18px"><li>참여자 수에서 빠지고, 이 사고의 모임 소식 알림이 멈춰요.</li>'
 +(rc?'<li>이 모임은 이미 <b>법정 요건 50명</b>을 채웠어요. '+(below?'<b>지금 취소하면 '+(n-1)+'명이 되어 50명 아래로 내려가요.</b> 집단분쟁조정은 피해자 50명 이상이어야 신청할 수 있어서, 모임 전체에 영향을 줄 수 있어요.':'취소해도 50명은 유지되지만, 인원이 줄면 모임의 힘이 약해져요.')+'</li>':'<li>모집 중이라 마음이 바뀌면 마감 전까지 다시 참여할 수 있어요.</li>')
 +'</ul></div>'
 +'<div class="muted" style="font-size:12.5px">법무법인에 위임한 내용은 여기서 바뀌지 않아요. 위임 취소는 사고 화면의 법무법인 안내에서 진행해요.</div>'
 +'<label class="ck"><input type="checkbox" id="tcancelck"><span>위 내용을 확인했고, 그래도 취소할게요</span></label>'
 +(T.msg?'<div class="err">'+esc(T.msg)+'</div>':'')
 +'<div class="tgrid"><button type="button" class="btn sec" data-t="cancelclose">계속 참여할게요</button><button type="button" class="btn" style="background:#B42318" data-t="cancel" data-id="'+esc(i.id)+'">참여 취소하기</button></div></div></div>';
 return h}
function noticeFeed(){ /* 저장된 알림 + 최근 사고·내 참여 상태로 만든 알림 내역 (3종) */
 var saved=notificationRepo.list(),seen={},out=[];
 saved.forEach(function(n){seen[n.type+':'+n.incidentId]=1;out.push(n)});
 var na=0;HD.sorted().slice(0,80).forEach(function(i,k){var es=estOf(i),conf=i.status&&i.status!=='확인 중';
  if(k<20&&!seen['new_incident:'+i.id])out.push({id:'auto_n_'+i.id,type:'new_incident',incidentId:i.id,read:true,auto:true,createdAt:new Date(HD.ts(i)).toISOString(),title:dname(i)+(Number(i.victims)>0?((i.unit&&i.unit!=='명')?' '+HD.vic(i)+' 피해':'에서 '+HD.vic(i)+' 정보 유출'):' 정보 유출 보도'),body:'최초 보도 · '+(leakedShort(i)==='유출 항목 확인 중'?'유출 항목 확인 중':'유출 '+leakedShort(i))});
  if(conf&&es.max&&!pending(i)&&na<10&&!seen['apply_ready:'+i.id]){na++;out.push({id:'auto_a_'+i.id,type:'apply_ready',incidentId:i.id,read:true,auto:true,createdAt:new Date(HD.ts(i)+3600000).toISOString(),title:dname(i)+' 사고 내용 확정 · 모임에 참여할 수 있어요',body:'유출 항목이 확인됐어요 · 피해자 모임에 참여해 보세요'})}});
 applicationRepo.list().forEach(function(a){if(seen['status_update:'+a.incidentId])return;var i=HD.byId(a.incidentId);if(!i)return;out.push({id:'auto_s_'+a.incidentId,type:'status_update',incidentId:a.incidentId,read:true,auto:true,createdAt:a.stageAt||a.appliedAt,title:dname(i)+' 모임 참여 중 · '+(reached(a.incidentId)?'50명 충족':applicantCounts(a.incidentId).count+'/'+(T.cfg.groupMin||50)+'명'),body:'모임 현황과 공식 진행을 확인해 보세요'})});
 return out.filter(function(n){return ntOn(n.type)}).sort(function(x,y){return Date.parse(y.createdAt)-Date.parse(x.createdAt)})}
function vNoticeT(){ /* T5 */
 var st=settings(),all=noticeFeed(),f=T.nfilter||'all',lall=(f==='all'?all:all.filter(function(n){return n.type===f})),nshow=T.nshow||5,l=lall.slice(0,nshow);
 var h=bar('알림',ROUTES.feed)+'<div class="pg tpad">';
 var wl=watchRepo.all();
 h+='<div class="tsort tcat" role="tablist" aria-label="알림 종류"><button class="'+(f==='all'?'on':'')+'" data-t="nf" data-k="all">전체</button><button class="'+(f==='watch'?'on':'')+'" data-t="nf" data-k="watch">관심 사건'+(wl.length?' '+wl.length:'')+'</button>'+NTYPES.map(function(t){return '<button class="'+(f===t[0]?'on':'')+'" data-t="nf" data-k="'+t[0]+'">'+t[1]+(st[t[2]]?'':' (끔)')+'</button>'}).join('')+'</div>';
 if(f==='watch'){
  h+=wl.length?wl.map(function(w){var wi=HD.byId(w.id);if(!wi)return '';return '<div class="tnoti"><div class="t" style="display:flex;justify-content:space-between;align-items:center;gap:8px"><a href="'+ROUTES.inc+esc(w.id)+'" style="color:inherit;text-decoration:none"><b>'+esc(dname(wi))+'</b></a><label class="tsw" style="margin:0;padding:0;border:0"><span class="muted" style="font-size:12.5px">알림 '+(w.on?'켬':'끔')+'</span><input type="checkbox" data-t="wtoggle" data-id="'+esc(w.id)+'"'+(w.on?' checked':'')+'></label></div><div class="b">'+(pending(wi)?'유출 항목 확인 중':'유출 항목 확인됨 · 모임 참여 가능')+' · '+(firstDate(wi)?'피해 발생 '+esc(firstDate(wi)):'')+'</div><div class="r"><a class="btn sm sec" href="'+ROUTES.inc+esc(w.id)+'">자세히 보기 ›</a><button type="button" class="tlink" data-t="wforget" data-id="'+esc(w.id)+'">목록에서 빼기</button></div></div>'}).join(''):'<div class="card muted">아직 관심 사건이 없어요. 유출 항목이 확인되지 않은 사고 화면에서 "피해 사실 확인되면 알림 받기"를 누르면 여기에 모여요.</div>';
  return h+'</div>'+tnav('')}
 h+=l.length?l.map(function(n){var i=HD.byId(n.incidentId),ap=i&&applicationRepo.get(n.incidentId),cls=' style="margin-right:6px;'+(n.type==='apply_ready'?'background:#FFF4D6;color:#7A4B00':(n.type==='status_update'?'background:#E6F4EA;color:#1B6B3A':''))+'"';
  var cta=n.type==='status_update'?'<a class="btn sm sec" href="'+ROUTES.appliedOne+esc(n.incidentId)+'">모임 현황 보기 ›</a>':(ap?'<a class="btn sm sec" href="'+ROUTES.appliedOne+esc(n.incidentId)+'">참여 중 ›</a>':'<a class="btn sm'+(n.type==='apply_ready'?'':' sec')+'" href="'+ROUTES.inc+esc(n.incidentId)+'" data-t="read" data-n="'+esc(n.id)+'">자세히 보기 ›</a>');
  var op=!!(T.nopen&&T.nopen[n.id]);
  return '<div class="tnoti'+(n.read?'':' new')+(op?' open':'')+'"><button type="button" class="thd" data-t="nopen" data-n="'+esc(n.id)+'" aria-expanded="'+(op?'true':'false')+'"><span class="th"><span class="tag"'+cls+'>'+ntLabel(n.type)+'</span>'+(n.read?'':'<span class="tag hot">NEW</span>')+'<time>'+esc(HD.dfull(n.createdAt))+'</time></span><span class="t">'+esc(n.title)+'</span><span class="chev" aria-hidden="true">'+CHEV+'</span></button>'+(op?'<div class="b">'+esc(n.body)+'</div><div class="r">'+cta+'</div>':'')+'</div>'}).join(''):'<div class="card muted">아직 알림이 없어요.</div>';
 if(lall.length>l.length)h+='<button type="button" class="btn sec tmore" data-t="nmore">더보기 <span class="muted">(남은 '+(lall.length-l.length)+'건)</span></button>';
 if(T.sheet){var si=HD.byId(T.sheet);if(si)h+=sheet(si,estOf(si))}
 return h+'</div>'+tnav('')}
function vNotiSetT(){var st=settings();
 return bar('알림 설정',ROUTES.menu)+'<div class="pg tpad"><div class="card"><h3 style="margin:0 0 4px">받을 알림</h3>'+NTYPES.map(function(t){return '<label class="tsw"><span><b>'+t[1]+'</b><br><small class="muted">'+t[3]+'</small></span><input type="checkbox" data-t="set" data-k="'+t[2]+'"'+(st[t[2]]?' checked':'')+'></label>'}).join('')+'</div>'+pushCard()+'</div>'+tnav('')}
var MI={mute:'<path d="M3 3l18 18"/><path d="M6 17V11a6 6 0 0 1 9-5.2M18 13v4l2 2H4z"/><path d="M10 21h4"/>',pick:'<path d="M4 6h16M4 12h10M4 18h7"/><path d="M16 16l2 2 4-4"/>',user:'<path d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8z"/><path d="M4 21c0-4 3.6-7 8-7s8 3 8 7"/>',
 flag:'<path d="M5 21V4"/><path d="M5 4h12l-2 4 2 4H5"/>',heart:'<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.5A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/>',
 chat:'<path d="M21 12a8 8 0 0 1-8 8H6l-3 3V12a8 8 0 0 1 8-8h2a8 8 0 0 1 8 8z"/>',bell:'<path d="M6 17V11a6 6 0 0 1 12 0v6l2 2H4z"/><path d="M10 21h4"/>',
 card:'<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="8.5" cy="12" r="2"/><path d="M13 10h5M13 14h5"/>',doc:'<path d="M7 3h7l5 5v13H7z"/><path d="M14 3v5h5M10 13h6M10 17h6"/>',
 shield:'<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/><path d="M9 12l2 2 4-4"/>',faq:'<circle cx="12" cy="12" r="9"/><path d="M9.6 9.3a2.5 2.5 0 0 1 4.8.9c0 1.7-2.4 2.2-2.4 3.6"/><path d="M12 17h.01"/>',help:'<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.4-1 1-1 1.7"/><path d="M12 17h.01"/>',
 notice:'<path d="M3 11v2a1 1 0 0 0 1 1h2l5 4V6L6 10H4a1 1 0 0 0-1 1z"/><path d="M15 9a3 3 0 0 1 0 6"/><path d="M18 6a7 7 0 0 1 0 12"/>',biz:'<path d="M3 21h18"/><path d="M5 21V7l7-4 7 4v14"/><path d="M9 21v-5h6v5"/>',pen:'<path d="M4 20l4-1 10-10-3-3L5 16z"/><path d="M13 7l3 3"/>',admin:'<circle cx="12" cy="12" r="3"/><path d="M19 12a7 7 0 0 0-.1-1.2l2-1.5-2-3.5-2.4.9a7 7 0 0 0-2-1.2L14 3h-4l-.5 2.5a7 7 0 0 0-2 1.2l-2.4-.9-2 3.5 2 1.5A7 7 0 0 0 5 12a7 7 0 0 0 .1 1.2l-2 1.5 2 3.5 2.4-.9a7 7 0 0 0 2 1.2L10 21h4l.5-2.5a7 7 0 0 0 2-1.2l2.4.9 2-3.5-2-1.5A7 7 0 0 0 19 12z"/>'};
function mico(k){return '<span class="tmic" aria-hidden="true"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">'+MI[k]+'</svg></span>'}
function mitem(h,ic,t,d,right,act){var ext=/^\//.test(h)&&!/^\/#/.test(h);var tag=h?'a':'div';return '<'+tag+' class="tmi"'+(h?' href="'+esc(h)+'"':'')+(ext?' target="_blank" rel="noopener noreferrer"':'')+(act?' data-t="'+act+'"':'')+'>'+mico(ic)+'<span class="tmix"><b>'+t+'</b>'+(d?'<small>'+d+'</small>':'')+'</span>'+(right||'')+'<span class="tmiv" aria-hidden="true">›</span></'+tag+'>'}
function mgroup(title,items){return '<div class="tmg"><div class="tmgt">'+title+'</div><div class="card tmgc">'+items.join('')+'</div></div>'}
function statsLoad(){var sb=HD.sb&&HD.sb(),uid=HD.S.userObj&&HD.S.userObj.id;if(!sb||!uid||T.stBusy)return;if(T.st2&&T.st2Uid===uid)return;T.stBusy=true;T.st2Uid=uid;sb.rpc('my_stats').then(function(r){T.stBusy=false;if(r&&!r.error&&r.data){T.st2=r.data;HD.render()}},function(){T.stBusy=false})}
function vMenuT(){ /* T6 마이페이지 */
 var u=HD.S.userObj,on=logged(),apps=applicationRepo.list(),n=notificationRepo.unread(),kf=kakaoFriendCheck(),real=!!HD.S.user;
 if(real){nickLoad();statsLoad()}
 var nick=real?(T.nick&&T.nick.nick)||'…':'로그인이 필요해요';
 var st2=T.st2||{};
 var h=bar('마이페이지',ROUTES.feed)+'<div class="pg tpad">';
 h+='<div class="tmp"><div class="tmpav" aria-hidden="true"><svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">'+MI.user+'</svg></div>'
  +'<div class="tmpn">'+(real?'<a href="#" data-t="nickgo" class="tmpnick"><span class="kico" title="카카오 로그인" aria-label="카카오 로그인"><svg width="13" height="13" viewBox="0 0 24 24" fill="#3C1E1E" aria-hidden="true"><path d="M12 3C6.5 3 2 6.6 2 11c0 2.8 1.8 5.2 4.6 6.6L5.5 21l4.6-3c.6.1 1.2.1 1.9.1 5.5 0 10-3.6 10-8.1S17.5 3 12 3z"/></svg></span>'+esc(nick)+'<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-label="닉네임 바꾸기">'+MI.pen+'</svg></a>':'<b>'+esc(nick)+'</b>')+'</div>'
  +(real||on?'':'<div class="muted" style="font-size:13px">로그인하면 모임 참여와 알림을 쓸 수 있어요</div>')
  +(real?'<div class="tmps"><span>참여 중 <b>'+apps.length+'</b>건</span><span>받은 추천 <b>'+(st2.likes||0)+'</b></span><span>내 댓글 <b>'+(st2.comments||0)+'</b></span></div>':'<div style="margin-top:12px"><button class="btn" data-t="login" style="width:100%;max-width:360px;margin:0 auto;box-sizing:border-box">로그인</button></div>')
  +'</div>';
 if(real&&window.HDV){HDV.load();h+=HDV.card()} h+=mgroup('내 활동',[
  mitem(ROUTES.applied,'flag','참여 중인 사건','신청한 사고의 진행 단계를 봐요',apps.length?'<span class="tag ok">'+apps.length+'건</span>':''),
  mitem('#','pick','추천 사고 보기','최근 관심 많은 사고를 골라 관심·모임 참여해요','','pickopen'),
  mitem(ROUTES.notice,'heart','관심 사건','알림을 켜 둔 사고 모아 보기'),
  mitem(ROUTES.muted,'mute','관심 없는 사건','숨긴 사고 보기 · 되돌리기',muteRepo.list().length?'<span class="tag">'+muteRepo.list().length+'건</span>':''),
  mitem(ROUTES.notice,'bell','알림함','사고 발생 · 모임 참여 가능 · 모임 현황',n?'<span class="tag hot">'+n+'</span>':'')]);
 h+=mgroup('알림·소식',[
  mitem(ROUTES.nset,'bell','알림 설정','앱 푸시 · 받을 알림 종류'),
  mitem(KAKAO_CHANNEL?KAKAO_CHANNEL:'','chat','카카오톡 채널 (문의)','궁금한 점은 카카오톡 채널로 물어보세요. 사고 소식 알림은 앱 알림으로 보내요','',KAKAO_CHANNEL?'kch':'')]);
 h+=mgroup('도움',[
  mitem(ROUTES.notices,'notice','공지사항','서비스 소식 · 점검 안내'), mitem(ROUTES.faq,'faq','자주 묻는 질문','참여 신청 · 알림 · 계정 · 유출 대응'), mitem(ROUTES.intro,'shield','서비스 소개','해킹닥터가 하는 일 한눈에'),
  /* mitem('#/b','biz','기업·기관 서비스','거래처 사고 조회 · 사고 대응 안내'),  기관 페이지 손본 뒤 다시 켬 (12-11 대표) */
  mitem(KAKAO_CHANNEL||'','help','문의하기','카카오톡 채널로 의견을 남겨요')]);
 if(HD.S.admin)h+=mgroup('운영',[mitem('/admin/','admin','운영자 화면','운영자 전용')]);
 h+='<div class="tmpf"><a href="'+ROUTES.doc+'terms">이용약관</a><span>|</span><a href="'+ROUTES.doc+'privacy">개인정보처리방침</a>'+(real?'<span>|</span><button type="button" class="tlink" data-a="logout">로그아웃</button><span>|</span><a href="'+ROUTES.me+'">계정 삭제</a>':'')+'</div>';
 h+='<div class="tfoot"><div>'+bizLine()+'</div><div>화면 버전 '+esc((HD.UI_VERSION&&HD.UI_VERSION.test)||'')+'</div></div>';
 if(T.nickSheet&&real)h+=nickSheet();
 if(T.pickOpen)h+=pickSheet();
 return h+'</div>'+tnav('menu')}
function nickLoad(force){var sb=HD.sb&&HD.sb(),uid=HD.S.userObj&&HD.S.userObj.id;if(!sb||!uid)return;if(T.nick&&T.nickUid!==uid){T.nick=null}if(T.nick&&!force)return;if(T.nickBusy)return;T.nickBusy=true;T.nickUid=uid;sb.rpc('nick_me').then(function(r){T.nickBusy=false;if(r&&!r.error&&r.data){T.nick=r.data;HD.render()}})}
function fmtBody(t){return esc(t||'').replace(/(https?:\/\/[^\s<)]+)/g,function(u){return '<a href="'+u+'" target="_blank" rel="noopener noreferrer">'+u+'</a>'}).replace(/\n/g,'<br>')}
function noticesLoad(force){var sb=HD.sb&&HD.sb();if(!sb){if(!T.ntWait){T.ntWait=true;setTimeout(function(){HD.render()},500)}return}if(T.nts&&!force)return;if(T.ntsBusy)return;T.ntsBusy=true;sb.rpc('notices_list',{p_limit:50,p_offset:0}).then(function(r){T.ntsBusy=false;T.nts=r.error?[]:(r.data||[]);HD.render()},function(){T.ntsBusy=false;T.nts=[];HD.render()})}
/* ===== 서비스 소개 첫 화면 (2026-12-23) — 처음 온 비로그인 방문자에게 1회. 숫자는 모두 데이터에서 ===== */
var INTRO_KEY='hd_intro_seen', INTRO_CASES=['c2026-kca-coupang','c2025-06-01','c2024-06-08a'];
function introSeen(){try{return !!localStorage.getItem(INTRO_KEY)}catch(e){return true}}
function introMark(){try{localStorage.setItem(INTRO_KEY,String(Date.now()))}catch(e){}}
function introDue(){if(introSeen()||logged()||HD.S.user)return false;if(HD.S.consent==='need')return false;return true}
function introCases(){var pc=T.pc||[],out=[];INTRO_CASES.forEach(function(id){var c=pc.filter(function(x){return x.id===id})[0];if(c&&c.compensationPerPerson>0)out.push(c)});if(out.length<3)out=pcEst().filter(function(c){return c.compensationPerPerson>0&&c.type==='해킹'}).slice(0,3);return out}
function vIntroT(){var n=(HD.sorted&&HD.sorted()||[]).length,gm=T.cfg.groupMin||50,cs=introCases(),today=new Date(Date.now()+9*3600000).toISOString().slice(0,10);
 var btn=function(t,cls){return '<a class="btn'+(cls?' '+cls:'')+'" href="'+ROUTES.feed+'" data-t="introgo"'+(cls==='sec'?'':'')+'>'+t+'</a>'};
 var h='<div class="tintro">';
 h+='<div class="tib"><span>이미 참여 중이신가요?</span><a href="'+ROUTES.applied+'" data-t="introgo">내 참여 보기 ›</a></div>';
 h+='<section class="tis tih"><div class="w"><h1>내 개인정보 유출,<br><span class="em">혼자 해결하지 마세요</span></h1><p class="sub">해킹·개인정보 유출 사고를 한곳에서 확인하고<br>같은 피해자와 함께 대응해요</p>'
  +'<div class="tibadge"><small>지금까지 기록한 사고</small><b class="tcount" data-n="'+n+'" data-u="건">'+n.toLocaleString('ko-KR')+'</b><small>기관 공지 · 정부 자료 · 언론 보도</small></div>'
  +'<div>'+btn('내 피해 확인하기','y')+'</div><div class="fn">* '+esc(today)+' 기준 해킹닥터에 기록된 사고 수 · 사고마다 출처 링크를 함께 표시해요<br>* 해킹닥터는 민간 정보 서비스예요</div></div></section>';
 if(cs.length){h+='<section class="tis dark"><div class="w"><h2>과거 조정 사례에서는<br><span class="em">이렇게 인정</span>됐어요</h2><div class="ticases">'+cs.map(function(c){var it=(c.leakedItems||[]).slice(0,3).join('·'),more=(c.leakedItems||[]).length-3;return '<div class="ticase"><div class="o">'+esc(String(c.org||'').replace(/\(사례집 익명\)/,'').trim())+' <span>'+esc(String(c.year||''))+'</span></div><div class="l">유출 '+esc(it)+(more>0?' +'+more:'')+'</div><div class="a">1인당 '+esc(E.manwon(c.compensationPerPerson))+'</div></div>'}).join('')+'</div>'
  +'<p class="sub">내 사고와 비슷한 사례를 사고 카드에서 바로 볼 수 있어요</p>'+btn('비슷한 사례 찾아보기','y')+'<div class="fn">* 개인정보 분쟁조정 사례집 등 공개 자료에 실린 과거 사례의 금액이에요. 특정 사고의 결과를 뜻하지 않아요</div></div></section>'}
 h+='<section class="tis pale"><div class="w"><h2>나도 피해자일 수 있어요</h2><span class="tipill">1개라도 해당되면 꼭 확인하세요</span><div class="tichk">'+['유출 안내 문자·메일을 받았다','내가 쓰는 서비스가 뉴스에 나왔다','스팸·피싱 전화가 갑자기 늘었다','비밀번호 변경 안내 메일이 왔다','모르는 로그인 알림이 떴다','택배·결제 사칭 문자가 왔다'].map(function(x){return '<span>'+x+'</span>'}).join('')+'</div><a class="btn" href="'+ROUTES.list+'" data-t="introgo">내가 쓰는 서비스 사고 찾기</a></div></section>';
 h+='<section class="tis"><div class="w"><span class="tipill blue">이렇게 진행돼요</span><h2>혼자 말고, <span class="em">모여서</span> 대응해요</h2>'
  +'<div class="tisteps">'+[['사고<br>확인'],['모임<br>참여 신청'],[gm+'명 모이면<br>모임 성립'],['분쟁조정<br>경과 확인']].map(function(x,i){return '<div><i>'+(i+1)+'</i>'+x[0]+'</div>'}).join('')+'</div>'
  +'<p class="sub" style="font-size:13.5px">모임이 성립하면 분쟁조정 신청 방법을 단계별로 안내하고,<br>이후 경과를 해킹닥터가 직접 확인해 알림으로 알려 드려요</p>'+btn('지금 모임 참여하기')+'</div></section>';
 h+='<section class="tis pale"><div class="w"><h2>왜 <span class="em">해킹닥터</span>인가요?</h2><div class="tiwhy">'+[['01 출처가 있는 정보만','모든 사고에 기관·언론 원문 링크'],['02 받는 정보는 최소','카카오 닉네임만으로 시작'],['03 비용 없음','모든 기능 무료'],['04 끝까지 함께','모임 성립 후 경과도 계속 알림']].map(function(x){return '<div><small>'+x[0]+'</small><b>'+x[1]+'</b></div>'}).join('')+'</div>'+btn('시작하기')+'</div></section>';
 h+='<section class="tis"><div class="w"><h2>공식 자료를 바탕으로 기록해요</h2><p class="sub">아래 기관의 발표와 자료를 하루에도 여러 번 확인해요</p><div class="tisrc">'+['개인정보보호위원회','한국인터넷진흥원 · 보호나라','개인정보 분쟁조정위원회','과학기술정보통신부','기업 공식 공지','국내외 보안 전문 언론'].map(function(x){return '<span>'+x+'</span>'}).join('')+'</div>'
  +'<div class="tileg">ⓘ 해킹닥터는 공개된 사고 정보와 피해자 모임 현황을 제공하는 민간 서비스예요. 분쟁조정·소송은 이용자가 직접 진행하며, 해킹닥터는 그 절차와 경과를 안내해요.</div></div></section>';
 h+='<footer class="tift"><div class="w"><b>해킹닥터</b> · '+bizLine()+'<div style="margin:6px 0 12px"><a href="'+ROUTES.doc+'terms">이용약관</a> · <a href="'+ROUTES.doc+'privacy">개인정보처리방침</a> · <a href="'+ROUTES.faq+'">자주 묻는 질문</a></div><a class="btn sec sm" href="'+ROUTES.feed+'" data-t="introgo">홈으로 가기</a></div></footer></div>';
 setTimeout(countUp,0);return h}
/* 자주 묻는 질문: DB legal_docs(slug=faq) 우선, 없으면 /data/faq.md. '# 묶음' '## 질문' 다음 줄부터 답. {성립인원}{마감일}{참여한도}{닉네임변경일}은 운영 설정 값으로 바뀜 */
function faqLoad(){if(T.faq)return;T.faq={state:'loading'};var done=function(b){T.faq={state:'ok',body:b};HD.render()},st=function(){fetch('/data/faq.md?v='+Date.now(),{cache:'no-store'}).then(function(r){if(!r.ok)throw 0;return r.text()}).then(done).catch(function(){T.faq={state:'err'};HD.render()})};var sb=HD.sb&&HD.sb();if(!sb){st();return}sb.from('legal_docs').select('body').eq('slug','faq').maybeSingle().then(function(r){var b=r&&!r.error&&r.data&&r.data.body;if(b&&b.trim())done(b);else st()},st)}
function faqFill(t){var c=T.cfg||{};return t.replace(/\{성립인원\}/g,String(c.groupMin||50)).replace(/\{마감일\}/g,String(c.deadlineDays||14)).replace(/\{참여한도\}/g,String(joinCap())).replace(/\{닉네임변경일\}/g,String(c.nickChangeDays||7))}
function faqParse(b){var gs=[],g=null,q=null;faqFill(String(b||'')).split(/\r?\n/).forEach(function(l){var m;if((m=/^#\s+(.+)/.exec(l))){g={t:m[1].trim(),qs:[]};gs.push(g);q=null}else if((m=/^##\s+(.+)/.exec(l))){if(!g){g={t:'',qs:[]};gs.push(g)}q={q:m[1].trim(),a:[]};g.qs.push(q)}else if(q)q.a.push(l)});return gs.filter(function(x){return x.qs.length})}
function faqAns(lines){var out=[],ul=null;lines.join('\n').trim().split(/\n/).forEach(function(l){var t=l.trim();if(!t){ul=null;return}if(/^- /.test(t)){if(!ul){ul=[];out.push(ul)}ul.push(t.slice(2));return}ul=null;out.push(t)});return out.map(function(x){return Array.isArray(x)?'<ul>'+x.map(function(y){return '<li>'+fmtBody(y)+'</li>'}).join('')+'</ul>':'<p>'+fmtBody(x)+'</p>'}).join('')}
function vFaqT(){faqLoad();var f=T.faq||{},h=bar('자주 묻는 질문',ROUTES.menu)+'<div class="pg tpad">';
 if(f.state==='ok'){var gs=faqParse(f.body),q=(T.faqQ||'').trim().toLowerCase();
  h+='<input class="tfaqq" type="search" id="faqq" placeholder="궁금한 내용을 검색해 보세요" value="'+esc(T.faqQ||'')+'" autocomplete="off">';
  var any=0;gs.forEach(function(g){var qs=g.qs.filter(function(x){return !q||(x.q+' '+x.a.join(' ')).toLowerCase().indexOf(q)>=0});if(!qs.length)return;any++;h+=(g.t?'<div class="sec">'+esc(g.t)+'</div>':'')+'<div class="card tfaq">'+qs.map(function(x){return '<details'+(q?' open':'')+'><summary>'+esc(x.q)+'</summary><div class="tfaqa">'+faqAns(x.a)+'</div></details>'}).join('')+'</div>'});
  if(!any)h+='<div class="card muted">찾는 질문이 없어요. 마이페이지 → 문의하기로 물어보세요.</div>';
  h+='<div class="muted" style="font-size:12.5px;text-align:center;margin:14px 0">더 궁금한 점은 <a href="'+ROUTES.menu+'">마이페이지</a> → 문의하기로 남겨 주세요.</div>'}
 else if(f.state==='err')h+='<div class="card muted">질문 목록을 불러오지 못했어요. 잠시 뒤 다시 열어 주세요.</div>';
 else h+='<div class="card muted">불러오는 중…</div>';
 return h+'</div>'+tnav('menu')}
document.addEventListener('input',function(e){if(e.target&&e.target.id==='faqq'){T.faqQ=e.target.value;if(e.isComposing)return;var pos=e.target.selectionStart;HD.render();var el=document.getElementById('faqq');if(el){el.focus();try{el.setSelectionRange(pos,pos)}catch(x){}}}});
document.addEventListener('compositionend',function(e){if(e.target&&e.target.id==='faqq'){T.faqQ=e.target.value;var pos=e.target.selectionStart;HD.render();var el=document.getElementById('faqq');if(el){el.focus();try{el.setSelectionRange(pos,pos)}catch(x){}}}});
function vNoticesT(){noticesLoad();var l=T.nts;
 var h=bar('공지사항',ROUTES.menu)+'<div class="pg tpad">';
 if(!l)h+='<div class="card muted">불러오는 중…</div>';
 else if(!l.length)h+='<div class="card muted">아직 공지가 없어요.</div>';
 else h+='<div class="card tmgc">'+l.map(function(n){return '<a class="tmi" href="'+ROUTES.noticeOne+n.id+'"><span class="tmix"><b>'+(n.pinned?'<span class="tag" style="margin-right:6px">고정</span>':'')+esc(n.title)+'</b><small>'+esc(HD.dfull(n.published_at))+'</small></span><span class="tmiv" aria-hidden="true">›</span></a>'}).join('')+'</div>';
 return h+'</div>'+tnav('menu')}
function vNoticeOneT(id){var sb=HD.sb&&HD.sb();T.ntOne=T.ntOne||{};var d=T.ntOne[id];
 if(!d){if(sb){T.ntOne[id]={state:'loading'};sb.rpc('notice_one',{p_id:+id}).then(function(r){T.ntOne[id]=(r.error||!r.data||!r.data[0])?{state:'err'}:r.data[0];HD.render()})}else if(!T.ntWait){T.ntWait=true;setTimeout(function(){HD.render()},500)}}
 var h=bar('공지사항',ROUTES.notices)+'<div class="pg tpad">';
 if(!d||d.state==='loading')h+='<div class="card muted">불러오는 중…</div>';
 else if(d.state==='err')h+='<div class="card muted">공지를 찾지 못했어요.</div>';
 else h+='<div class="card tdoc"><h1 style="font-size:18px">'+esc(d.title)+'</h1><div class="muted" style="font-size:12.5px;margin-bottom:12px">'+esc(HD.dfull(d.published_at))+(d.updated_at&&d.updated_at.slice(0,10)!==(d.published_at||'').slice(0,10)?' · 수정 '+esc(HD.dfull(d.updated_at)):'')+'</div><div>'+fmtBody(d.body)+'</div></div>';
 return h+'</div>'+tnav('menu')}
var DOCS={terms:['이용약관','/terms.html'],privacy:['개인정보처리방침','/privacy.html']};
function docLoad(slug){T.docs=T.docs||{};if(T.docs[slug]&&T.docs[slug].state!=='err')return;T.docs[slug]={state:'loading'};
 var done=function(d){T.docs[slug]=d;HD.render()};
 var fromStatic=function(){fetch(DOCS[slug][1],{cache:'no-store'}).then(function(r){return r.text()}).then(function(t){var m=t.match(/<div id="b">([\s\S]*?)<\/div>\s*<p class="upd"|<div id="b">([\s\S]*?)<\/main>/);var body=m?(m[1]||m[2]):'';if(!body)throw 0;done({state:'ok',title:DOCS[slug][0],body:body,updated_at:null})}).catch(function(){done({state:'err'})})};
 var sb=HD.sb&&HD.sb();
 if(sb){sb.from('legal_docs').select('title,body,updated_at').eq('slug',slug).limit(1).then(function(r){var d=r&&r.data&&r.data[0];if(d&&d.body){done({state:'ok',title:d.title||DOCS[slug][0],body:d.body,updated_at:d.updated_at})}else fromStatic()},fromStatic)}
 else if(!T.docWait){T.docWait=true;setTimeout(function(){T.docs[slug]=null;docLoad(slug)},500)} /* 서버 연결 전이면 잠깐 기다렸다 다시 */
 else fromStatic()}
function vDocT(slug){ /* 약관·방침 앱 내 보기 */
 if(!DOCS[slug]){location.replace(ROUTES.menu);return ''}
 docLoad(slug);var d=(T.docs||{})[slug]||{};
 var h=bar(DOCS[slug][0],ROUTES.menu)+'<div class="pg tpad">';
 if(d.state==='ok')h+='<div class="card tdoc">'+d.body+(d.updated_at?'<div class="muted" style="font-size:12.5px;margin-top:18px">최종 수정 '+esc(HD.dfull(d.updated_at))+'</div>':'')+'</div>';
 else if(d.state==='err')h+='<div class="card">문서를 불러오지 못했어요. <a href="'+DOCS[slug][1]+'" target="_blank" rel="noopener noreferrer">새 창에서 보기</a></div>';
 else h+='<div class="card muted">불러오는 중…</div>';
 return h+'</div>'+tnav('menu')}
function vMeT(){ /* T7 계정 삭제 */
 var u=HD.S.userObj,on=logged();
 var h=bar('계정 삭제',ROUTES.menu)+'<div class="pg tpad">';
 if(!on||!u)return h+'<div class="card">로그인한 계정만 삭제할 수 있어요.<button class="btn" style="margin-top:10px" data-t="login">로그인</button></div>'+(on?'<div style="text-align:center;margin-top:14px"><button type="button" class="tlink" data-t="reset">이 기기의 테스트 데이터 지우기</button></div>':'')+'</div>'+tnav('menu');
 h+='<div class="card" style="border:2px solid #B42318"><h3 style="color:#B42318">계정·데이터 삭제</h3><div style="font-size:14px">삭제하면 <b>로그인 계정과 서버의 닉네임·모임 참여·댓글·반응 기록이 즉시 삭제</b>되고 되돌릴 수 없어요. 이 기기에 저장된 참여·알림 목록도 함께 지워요.</div>'+(u?'<label class="f" style="display:block;margin-top:10px">확인을 위해 “삭제”를 입력하세요<input id="delc" autocomplete="off" style="display:block;width:100%;margin-top:4px;min-height:42px;border:1px solid var(--line);border-radius:10px;padding:0 10px;font:inherit"></label><button class="btn" style="margin-top:10px;background:#B42318;border-color:#B42318" data-t="acctdel2">계정과 데이터를 삭제할게요</button>':'')+(HD.S.msg?'<div class="err" role="alert" style="margin-top:8px">'+esc(HD.S.msg)+'</div>':'')+'</div>';
 return h+'</div>'+tnav('menu')}
function nickSheet(){var n=T.nick;if(!n){nickLoad();return ''}
 var nx=n.next_change_at?HD.dfull(n.next_change_at):'';
 var h='<div class="sheet" data-t="nickoff"><div role="dialog" aria-modal="true" aria-label="닉네임 바꾸기" data-t="noop"><h2 style="margin:0 0 4px;font-size:19px">닉네임 바꾸기</h2><div class="muted" style="font-size:13px">댓글·추천에 보이는 이름이에요. 2~12자, 한글·영문·숫자.</div>';
 if(n.can_change){h+='<input id="nickin" maxlength="12" value="'+esc(T.nickVal||n.nick)+'" autocomplete="off" style="display:block;width:100%;margin-top:12px;min-height:44px;border:1px solid var(--line);border-radius:10px;padding:0 12px;font:inherit;font-size:16px">'+(T.nickMsg?'<div class="err" role="alert" style="margin-top:6px">'+esc(T.nickMsg)+'</div>':'')+'<div class="muted" style="font-size:12px;margin-top:6px">바꾸면 '+n.days+'일 뒤에 다시 바꿀 수 있어요.</div><button class="btn" style="margin-top:12px" data-t="nicksave"'+(T.nickBusy?' disabled':'')+'>저장</button>'}
 else h+='<div style="margin-top:12px;font-size:15px"><b>'+esc(n.nick)+'</b></div><div class="muted" style="font-size:13px;margin-top:6px">'+(nx?nx+' 이후에 바꿀 수 있어요.':'')+'</div>';
 return h+'<button class="btn sec" style="margin-top:8px" data-t="nickoff">닫기</button></div></div>'}
function vSwitch(){ /* T0 운영자 패널 */
 var v=LS(KEY.ui,HD.UI_DEFAULT||'legacy'),mock=LS(KEY.mock,false),apps=applicationRepo.list(),VER=HD.UI_VERSION||{};
 return bar('화면 전환 패널',ROUTES.main)+'<div class="pg"><div class="card"><h3>화면 선택 (이 기기)</h3><div class="muted" style="margin-bottom:8px">현재: <b>'+(v==='test'?'새 화면 '+esc(VER.test||''):'기존 화면 '+esc(VER.legacy||''))+'</b> · 홈(#/) 진입 시 적용. 전체 기본값: <b>'+(HD.UI_DEFAULT==='test'?'새 화면':'기존 화면')+'</b> (index.html의 UI_DEFAULT). 기존 화면 코드는 git 태그 legacy-v3.16에 보관.</div><div class="tgrid"><button class="btn sm'+(v==='test'?' sec':'')+'" data-t="ui" data-v="legacy">기존 화면(v3.16)으로 보기</button><button class="btn sm'+(v==='test'?'':' sec')+'" data-t="ui" data-v="test">새 화면으로 보기</button></div></div>'
 +'<div class="card"><h3>데모·검수</h3><div class="tops"><button class="btn sm '+(mock?'':'sec')+'" data-t="mock">로그인 상태 강제 토글 (mock) · 지금 '+(logged()?'로그인됨':'비로그인')+'</button><button class="btn sm sec" data-t="mknew">새 사고 알림 1건 만들기</button><button class="btn sm sec" data-t="mksample">단계별 샘플 5건 만들기(접수~조정 결과)</button><button class="btn sm sec" data-t="mkstatus"'+(apps.length?'':' disabled')+'>첫 신청 건 다음 단계로 (진행 알림 생성)</button><button class="btn sm sec" data-t="reset">applications · notifications 초기화</button></div><div class="tdis">샘플·단계 변경·초기화는 이 기기의 테스트 데이터만 다뤄요. 로그인 상태에서는 참여·단계가 서버(incident_public) 값이라 운영자 화면(/admin/)에서 바꿔요.</div></div>'
 +'<div class="card"><h3>바로 가기</h3><div class="tgrid"><a class="btn sm sec" href="'+ROUTES.main+'">T1 메인</a><a class="btn sm sec" href="'+ROUTES.feed+'">T2 홈</a><a class="btn sm sec" href="'+ROUTES.applied+'">T4 내 참여</a><a class="btn sm sec" href="'+ROUTES.notice+'">T5 알림</a></div></div>'
 +'<div class="tdis">신청 '+apps.length+'건 · 알림 '+notificationRepo.list().length+'건 · 사례집 '+T.pc.filter(function(c){return c.compensationPerPerson>0}).length+'건(금액 있음) · 메인 카드 '+T.mb.length+'건</div></div>'}

/* ===== 라우팅 (index.html이 #/… 를 넘긴다) ===== */
/* ---------- 첫 방문: 내가 쓰는 서비스 고르기 (A방식: 체크=관심, 토글=참여 신청까지) ---------- */
var PICK_KEY='hd_pick_done';
function pickDone(){return !!LS(PICK_KEY,null)}
function pickAll(){var now=Date.now(),all=notApplied(notMuted(HD.sorted())),seen={},out=[];
 function score(i){var v=Number(i.victims)||0,ap=applicantCounts(i.id).count||0;return (i.pinned?1e12:0)+(/공식/.test(String(i.status||''))?1e9:0)+Math.log10(1+v)*1e6+ap*1e4+(pending(i)?0:1e3)}
 var recent=all.filter(function(i){return HD.ts(i)>now-90*86400000}),mid=all.filter(function(i){var t=HD.ts(i);return t<=now-90*86400000&&t>now-365*86400000}),old=all.filter(function(i){return HD.ts(i)<=now-365*86400000});
 [recent,mid,old].forEach(function(g){g.sort(function(a,b){return score(b)-score(a)});g.forEach(function(i){if(seen[i.name])return;seen[i.name]=1;out.push(i)})});
 return out} /* 최근 90일 → 1년 → 그 이전 순, 각 묶음 안에서는 고정·공식 확인·규모·참여자 순 */
function pickList(){var all=pickAll(),PS=12,pages=Math.max(1,Math.ceil(all.length/PS)),pg=((T.pickPage||0)%pages+pages)%pages;T.pickPage=pg;T.pickPages=pages;return all.slice(pg*PS,pg*PS+PS)}
/* 추천 사고 창을 띄울지: 로그인 회원은 서버 onboard_at(계정 단위)만 본다 — 같은 폰에서 다른 계정으로 새로 가입해도 뜨게. 동의 창이 떠 있으면 그 뒤에. 비로그인은 기기 플래그 */
function pickShouldShow(){if(T.pickShown||!HD.S.loaded||!T.loaded||T.sheet)return false;if(real()){if(HD.S.consent==='need')return false;if(!T.nick){nickLoad();return false}if(T.nickUid!==HD.S.user)return false;return !T.nick.onboard_at}return !pickDone()&&openTest()}
function pickIntro(){return '<div class="sheet tpick tpintro" data-t="pickbg"><div role="dialog" aria-modal="true" aria-label="안내" data-t="noop" style="text-align:center"><h2 style="margin:4px 0 6px;font-size:19px">최근 다른 사람들이 관심 많은<br>사고를 먼저 둘러볼까요?</h2><div class="muted" style="font-size:13.5px;margin-bottom:14px">내가 쓰는 서비스를 고르면 새 소식을 알려 드려요.</div><button class="btn" data-t="pickyes">확인하기</button><button class="btn sec" data-t="pickskip">괜찮아요</button></div></div>'}
function pickSheet(){if(!T.pickStep)return pickIntro();var l=pickList();if(!l.length)return '';var pk=T.pick||(T.pick={sel:{},app:{}}),n=Object.keys(pk.sel).filter(function(k){return pk.sel[k]}).length;
 var h='<div class="sheet tpick" data-t="pickbg"><div role="dialog" aria-modal="true" aria-label="추천 사고 보기" data-t="noop"><h2 style="margin:0 0 4px;font-size:20px">추천 사고 보기</h2><div class="muted" style="font-size:13.5px">내가 쓰는 서비스를 고르면 관심 사건으로 등록되고 새 소식이 오면 알려 드려요.</div><div class="tpickl">';
 l.forEach(function(i){var on=!!pk.sel[i.id],ap=!!pk.app[i.id],can=!pending(i)&&!applicationRepo.get(i.id);
  h+='<label class="tpk'+(on?' on':'')+'"><input type="checkbox" data-t="picksel" data-id="'+esc(i.id)+'"'+(on?' checked':'')+'><span class="tpkb"><b>'+esc(dname(i))+'</b><small>'+esc((i.date||'').slice(5).replace('-','.'))+' 알려짐 · '+esc(vicApprox(i)||'규모 확인 중')+'</small>'+(leakedShare(i)?'<small class="lk">'+esc(leakedShare(i))+'</small>':'<small class="lk">유출 항목 확인 중</small>')+'</span>'+vicChip(i)+'</label>';
  if(on){if(can)h+='<label class="tpka"><input type="checkbox" data-t="pickapp" data-id="'+esc(i.id)+'"'+(ap?' checked':'')+'> 모임 참여도 할래요</label>';else h+='<div class="tpka muted" style="font-weight:500">'+(applicationRepo.get(i.id)?'이미 참여 신청한 사고예요':'유출 항목이 확인되면 참여 신청할 수 있어요')+'</div>'}});
 h+='</div>'+(T.pickPages>1?'<button type="button" class="btn sec" data-t="pickmore">↻ 다른 사고 보기 <span class="muted">('+(T.pickPage+1)+'/'+T.pickPages+')</span></button>':'')+'<button class="btn" data-t="pickgo"'+(n?'':' disabled')+'>'+(n?'선택한 '+n+'개 관심 등록':'서비스를 골라 주세요')+'</button><button class="btn sec" data-t="pickskip">나중에 할게요</button></div></div>';
 return h}
var PICK_PENDING='hd_pick_pending';
function pickFinish(skip){LSset(PICK_KEY,{at:Date.now()});T.pickShown=true;var sb=HD.sb&&HD.sb();
 if(!skip&&!real()){ /* 로그인해야 관심·참여 신청이 계정에 저장됨 → 선택을 보관하고 로그인 창으로, 로그인 뒤 이어서 처리 */
  var pk0=T.pick||{sel:{},app:{}},n0=Object.keys(pk0.sel).filter(function(k){return pk0.sel[k]}).length;if(n0){LSset(PICK_PENDING,pk0);T.pick=null;HD.toast('로그인하면 고른 사고가 계정에 저장돼요.');HD.need(ROUTES.feed);return}}
 if(real()&&sb){sb.rpc('onboard_done').then(function(){if(T.nick)T.nick.onboard_at=new Date().toISOString()},function(){})}
 if(skip){T.pick=null;HD.render();return}
 var pk=T.pick||{sel:{},app:{}},ids=Object.keys(pk.sel).filter(function(k){return pk.sel[k]}),na=0,nw=ids.length;
 ids.forEach(function(id){var i=HD.byId(id);if(!i)return;if(pending(i))watchRepo.on(id);if(real()&&sb)sb.rpc('react_set',{p_incident:id,p_kind:'heart',p_on:true}).then(function(){},function(){});
  if(pk.app[id]&&!applicationRepo.get(id)){na++;applicationRepo.add(id)}});
 T.pick=null;HD.toast('관심 '+nw+'건'+(na?' · 모임 참여 '+na+'건':'')+' 등록했어요.');HD.render()}
function pickResume(){if(!real()||!HD.S.loaded||T.pickResuming)return;var pend=LS(PICK_PENDING,null);if(!pend)return;if(!T.nick){nickLoad();return}T.pickResuming=true;LSset(PICK_PENDING,null);T.pick=pend;T.pickShown=true;setTimeout(function(){pickFinish(false);T.pickResuming=false},0)}
function view(p){srv.sync();try{muteRepo.sync()}catch(x){}try{pickResume()}catch(x){}if(HD.S.loaded&&T.loaded&&!T.swept){T.swept=true;try{watchRepo.sweep()}catch(x){}}var r=p[0]||'',id=p[1]||'';
 /* 미리보기(2026-12-16): #/inc/<id>?demo=50 → 50명 충족 상태로 법무법인 광고 카드만 열어 봄(실제 집계·단계는 바꾸지 않음) */
 T.demo50=/[?&]demo=50\b/.test(location.hash);if(id&&id.indexOf('?')>=0)id=id.slice(0,id.indexOf('?'));
 if(!r||r==='main'||r==='feed')setTimeout(countUp,0);
 /* 홈 = 주소 없는 루트(/). '#/'·'#/feed'(옛 주소·푸시·즐겨찾기)로 들어와도 피드를 그리고 주소창의 해시는 지운다(2026-12-18) */
 if(r===''||r==='feed'){if(location.hash){try{history.replaceState(null,'',location.pathname+location.search)}catch(x){}}r='feed'} if(r==='feed'&&introDue())return vIntroT(); /* 처음 온 비로그인 방문자에게 소개 화면 1회(2026-12-23 대표 결정: 로그인하면 안 보임) */
 if(r==='intro')return vIntroT();
 if(r==='_switch')return vSwitch();
 if(r==='menu')return vMenuT()+(!T.pickOpen&&pickShouldShow()?pickSheet():'');
 if(r==='doc')return vDocT(id);
 if(r==='notices')return id?vNoticeOneT(id):vNoticesT(); if(r==='faq')return vFaqT();
 if(r==='muted')return vMutedT();
 if(r==='me')return vMeT();
 if(r==='applied'&&!logged()){if(!HD.S.login)HD.need(location.hash);return vFeed()} /* need()가 render()를 다시 부르므로 로그인 창이 이미 떠 있으면 재호출하지 않는다(무한 재귀 방지) */ /* 내 참여만 로그인 필요. 홈·목록·상세·알림은 로그인 없이 열람 */
 var pk=function(h){return h+(pickShouldShow()||T.pickOpen?pickSheet():'')}; /* 첫 로그인 뒤 어느 화면에 있든 추천 사고 창을 먼저 */
 if(r==='feed')return pk(vFeed());if(r==='list')return pk(vListT());if(r==='inc')return pk(vIncT(id));if(r==='applied')return pk(vApplied(id));if(r==='notice')return pk(id==='settings'?vNotiSetT():vNoticeT());
 return pk(vFeed())}

/* ===== 이벤트 ===== */
/* 하단 탭을 누르면 그 탭은 처음 상태로(검색어·일괄 선택 지움, 맨 위). 뒤로가기는 index.html에서 보던 위치 복원 — 2026-12-22 */
document.addEventListener('click',function(e){var a=e.target.closest&&e.target.closest('.tnav a[data-tab]');if(!a)return;var k=a.getAttribute('data-tab');
 if(k==='list'){T.q='';T.more=PAGE_N;T.bulk=false;T.bsel={};T.bsheet=false}
 try{HD.tabReset&&HD.tabReset(a.getAttribute('href'))}catch(x){}
 if(a.classList.contains('on')){e.preventDefault();HD.render();try{window.scrollTo({top:0,behavior:'smooth'})}catch(x){window.scrollTo(0,0)}}},true);
document.addEventListener('input',function(e){if(e.target&&e.target.id==='tq'){var v=e.target.value;clearTimeout(T._qt);T._qt=setTimeout(function(){T.q=v;T.more=PAGE_N;var el=document.getElementById('tq'),pos=el&&el.selectionStart;HD.render();var n=document.getElementById('tq');if(n){n.focus();try{n.setSelectionRange(pos,pos)}catch(x){}}},250)}});
document.addEventListener('click',function(e){var t=e.target.closest&&e.target.closest('[data-t]');if(!t)return;var a=t.getAttribute('data-t'),id=t.getAttribute('data-id');
 if(a==='login'){HD.need(location.hash||ROUTES.menu);return}
 if(a==='gate'){e.preventDefault();if(!logged()){HD.need(id?ROUTES.inc+id:ROUTES.feed);return}location.hash=id?ROUTES.inc+id:ROUTES.feed;return}
 if(a==='share'){e.preventDefault();e.stopPropagation();var si=HD.byId(id);if(si)doShare(si);return}
 if(a==='tpushon'){e.preventDefault();try{HD.PUSH.mode='all';HD.pSet('mode','all')}catch(x){}pushMirror();HD.pushAct('pushon');setTimeout(pushMirror,3000);return}
 if(a==='kshare'){e.preventDefault();e.stopPropagation();var ki=HD.byId(id);if(!ki)return;if(KAKAO_JS_KEY)doShareKakao(ki);else doShare(ki);return}
 if(a==='lkmore'){T.lkOpen=T.lkOpen===id?null:id;HD.render();return}
 if(a==='nickgo'){e.preventDefault();T.nickSheet=true;T.nickMsg='';T.nickVal='';HD.render();setTimeout(function(){var el=document.getElementById('nickin');if(el){el.focus();el.select()}},30);return}
 if(a==='noop'){e.stopPropagation();return}
 if(a==='nickoff'){if(e.target!==t&&t.classList.contains('sheet'))return;T.nickSheet=false;T.nickMsg='';HD.render();return}
 if(a==='nicksave'){var ni=document.getElementById('nickin'),nsb=HD.sb&&HD.sb();if(!ni||!nsb||T.nickBusy)return;T.nickVal=ni.value;T.nickBusy=true;T.nickMsg='';HD.render();
  nsb.rpc('nick_set',{p_nick:ni.value.trim()}).then(function(r){T.nickBusy=false;if(r&&r.error){T.nickMsg=r.error.message||'바꾸지 못했어요.';HD.render();return}T.nick=r.data;T.nickSheet=false;HD.toast('닉네임을 바꿨어요.');HD.render()});return}
 if(a==='deltoggle'){T.delOpen=!T.delOpen;HD.S.msg='';HD.render();return}
 if(a==='acctdel2'){var dc=document.getElementById('delc');if(!dc||dc.value.trim()!=='삭제'){HD.S.msg='확인 칸에 “삭제”라고 입력해 주세요.';HD.render();return}var sb=HD.sb&&HD.sb();if(!sb||!confirm('정말 계정을 삭제할까요? 되돌릴 수 없어요.'))return;sb.rpc('delete_my_account').then(function(r){if(r.error||r.data!==true){HD.S.msg='삭제하지 못했어요. 잠시 뒤 다시 시도해 주세요.';HD.render();return}Object.keys(localStorage).forEach(function(k){if(/^hd_test_/.test(k))try{localStorage.removeItem(k)}catch(x){}});['hd3-gsig','hd-agree','hd-agree-sent'].forEach(function(k){try{localStorage.removeItem(k)}catch(x){}});sb.auth.signOut().finally(function(){HD.S.msg='';HD.S.user=null;HD.S.mine={};T.delOpen=false;location.hash='#/page/deleted'})});return}
 if(a==='nf'){T.nshow=5;T.nfilter=t.getAttribute('data-k');HD.render();return}
 if(a==='nopen'){var nid=t.getAttribute('data-n');T.nopen=T.nopen||{};T.nopen[nid]=!T.nopen[nid];if(T.nopen[nid])notificationRepo.markRead(nid);HD.render();return}
 if(a==='nmore'){T.nshow=(T.nshow||5)+5;HD.render();return}
 if(a==='cat'){T.cat=t.getAttribute('data-k');SSset('hd_cat',T.cat);T.more=PAGE_N;HD.render();return}
 if(a==='qclear'){T.q='';T.more=PAGE_N;HD.render();return}
 if(a==='sort'){var sk=t.getAttribute('data-k');if(T.sort===sk)T.sortAsc=!T.sortAsc;else{T.sort=sk;T.sortAsc=false}SSset('hd_sort',T.sort);T.more=PAGE_N;HD.render();return}
 if(a==='picksel'){T.pick=T.pick||{sel:{},app:{}};var pid=t.getAttribute('data-id');T.pick.sel[pid]=t.checked;if(!t.checked)T.pick.app[pid]=false;var box=document.querySelector('.tpick>div'),sc=box?box.scrollTop:0;HD.render();var box2=document.querySelector('.tpick>div');if(box2)box2.scrollTop=sc;return}
 if(a==='pickapp'){T.pick=T.pick||{sel:{},app:{}};T.pick.app[t.getAttribute('data-id')]=t.checked;return}
 if(a==='pickyes'){T.pickStep=1;T.pickPage=0;HD.render();return}
 if(a==='pickmore'){T.pickPage=(T.pickPage||0)+1;HD.render();var bx=document.querySelector('.tpick>div');if(bx)bx.scrollTop=0;return}
 if(a==='pickgo'){T.pickOpen=false;T.pickStep=0;pickFinish(false);return}
 if(a==='pickskip'){T.pickOpen=false;T.pickStep=0;pickFinish(true);return}
 if(a==='pickbg'){if(e.target!==t)return;T.pickOpen=false;T.pickStep=0;pickFinish(true);return}
 if(a==='pickopen'){e.preventDefault();T.pickOpen=true;T.pickStep=1;T.pickPage=0;T.pickShown=false;T.pick=null;HD.render();return}
 if(a==='mute'){e.preventDefault();e.stopPropagation();var mid=t.getAttribute('data-id'),mi=HD.byId(mid);if(!logged()){HD.need(location.hash||ROUTES.feed);return}muteRepo.set(mid,true);HD.toast((mi?dname(mi):'이 사고')+'을(를) 숨겼어요. 마이페이지 → 관심 없는 사고에서 되돌릴 수 있어요.');HD.render();return}
 if(a==='unmute'){muteRepo.set(t.getAttribute('data-id'),false);HD.toast('다시 보여요.');HD.render();return}
 if(a==='more'){var prev=T.more||PAGE_N;T.more=prev+PAGE_N;HD.render();setTimeout(function(){var el=document.querySelectorAll('.tc2,.tcard');var k=el[prev];if(k)k.scrollIntoView({behavior:'smooth',block:'start'})},30);return}
 if(a==='watch'){watchRepo.on(id);pushMirror();HD.toast('알림을 설정했어요. 피해 사실이 확인되면 알려 드려요.');HD.render();return}
 if(a==='unwatch'){watchRepo.off(id);pushMirror();HD.render();return}
 if(a==='wforget'){watchRepo.forget(id);pushMirror();HD.render();return}
 if(a==='apply'){var pi=HD.byId(id);if(pi&&pending(pi)){HD.toast('유출 항목이 확인된 뒤 신청할 수 있어요.');return}if(!real()&&!openTest()){HD.need(location.hash);return}T.sheet=id;T.msg='';HD.render();return}
 if(a==='applyfrom'){notificationRepo.markRead(t.getAttribute('data-n'));if(!real()&&!openTest()){HD.need(location.hash);return}T.sheet=id;T.msg='';HD.render();return}
 if(a==='read'){notificationRepo.markRead(t.getAttribute('data-n'));return}
 if(a==='sheetclose'){if(t.classList.contains('tsheet')&&e.target!==t)return;T.sheet=null;HD.render();return}
 if(a==='bulkon'){if(!real()&&!openTest()){HD.need(location.hash||ROUTES.list);return}T.bulk=true;T.bsel={};T.bsheet=false;HD.render();return}
 if(a==='bulkoff'){T.bulk=false;T.bsel={};T.bsheet=false;T.msg='';HD.render();return}
 if(a==='bclear'){T.bsel={};HD.render();return}
 if(a==='bsel'){e.preventDefault();var bi=HD.byId(id);if(!bi||!bulkOk(bi)){HD.toast(bi&&pending(bi)?'유출 항목이 확인된 뒤 참여할 수 있어요.':'지금은 선택할 수 없는 사고예요.');return}T.bsel=T.bsel||{};T.bsel[id]=!T.bsel[id];HD.render();return}
 if(a==='bulkgo'){if(!bulkIds().length)return;T.bsheet=true;T.msg='';HD.render();return}
 if(a==='bsheetclose'){if(t.classList.contains('tsheet')&&e.target!==t)return;if(T.busy)return;T.bsheet=false;T.msg='';HD.render();return}
 if(a==='bulkok'){var bc=document.getElementById('tagree');T.agree=!!(bc&&bc.checked);var bra=document.querySelector('input[name="tapp"]:checked');T.applicant=bra&&bra.value==='guardian'?'guardian':'self';if(!T.agree){T.msg='알림 수신에 동의해야 진행 상황을 알려 드릴 수 있어요.';HD.render();return}if(T.busy)return;
  var ids=bulkIds();if(!ids.length)return;if(needVerify('bulk:'+ids.join(',')))return;if(real()&&applicationRepo.list().length+ids.length>joinCap()){T.msg='한 계정에서 참여할 수 있는 모임은 최대 '+joinCap()+'건이에요(지금 '+applicationRepo.list().length+'건). 선택을 줄여 주세요.';HD.render();return}T.busy=true;T.bdone=0;T.msg='';HD.render();var okN=0,failN=0,lastErr='';
  ids.reduce(function(pr,bid){return pr.then(function(){return applicationRepo.add(bid).then(function(ok){if(ok)okN++;else{failN++;lastErr=T.lastErr||''}T.bdone=okN+failN;HD.render()})})},Promise.resolve()).then(function(){
   T.busy=false;T.bsheet=false;T.bulk=false;T.bsel={};
   if(failN&&lastErr==='42501'){T.msg='';HD.toast(denyMsg());HD.render();return}
   HD.toast(okN?okN+'건 모임에 참여했어요.'+(failN?' ('+failN+'건은 저장하지 못했어요)':''):'신청을 저장하지 못했어요. 로그인이 풀렸다면 다시 로그인한 뒤 눌러 주세요.');if(okN)location.hash=ROUTES.applied;HD.render()});return}
 if(a==='applyok'){var c=document.getElementById('tagree');T.agree=!!(c&&c.checked);var ra=document.querySelector('input[name="tapp"]:checked');T.applicant=ra&&ra.value==='guardian'?'guardian':'self';if(!T.agree){T.msg='알림 수신에 동의해야 진행 상황을 알려 드릴 수 있어요.';HD.render();return}if(T.busy)return;if(needVerify(id))return;T.busy=true;T.msg='';HD.render();
  if(real()&&applicationRepo.list().length>=joinCap()){T.busy=false;T.msg=denyMsg();HD.render();return}
  applicationRepo.add(id).then(function(ok){T.busy=false;if(!ok){T.msg=T.lastErr==='42501'?denyMsg():'신청을 저장하지 못했어요. 로그인이 풀렸다면 다시 로그인한 뒤 눌러 주세요.';HD.render();return}T.sheet=null;T.msg='';location.hash=ROUTES.appliedOne+id;HD.render()});return}
 if(a==='cancelask'){T.cancelSheet=t.getAttribute('data-id');T.msg='';HD.render();return}
  if(a==='cancelclose'){if(t.classList.contains('tsheet')&&e.target!==t)return;T.cancelSheet=null;T.msg='';HD.render();return}
  if(a==='cancel'){if(T.busy)return;var ck=document.getElementById('tcancelck');if(!(ck&&ck.checked)){T.msg='확인 체크를 눌러 주세요.';HD.render();return}T.cancelSheet=null;T.msg='';T.busy=true;applicationRepo.remove(id).then(function(ok){T.busy=false;HD.toast(ok?'참여 신청을 취소했어요.':'취소하지 못했어요. 잠시 뒤 다시 시도해 주세요.');if(ok)location.hash=ROUTES.applied;HD.render()});return}
 if(a==='introgo'){introMark();return} /* 링크 이동은 그대로, 소개 봤음만 기록 */
 if(a==='kch'){if(!KAKAO_CHANNEL){e.preventDefault();HD.toast('카카오톡 채널을 개설한 뒤 연결돼요.');return}return} /* 새 창에서 채널 추가 → 돌아와서 '채널 추가했어요'(자기 신고). 실제 확인은 동의항목 승인 뒤 */
 if(a==='kchdone'){LSset(KEY.kch,true);HD.toast('카톡으로 진행 상황을 알려 드릴게요.');HD.render();return}
 if(a==='ui'){LSset(KEY.ui,t.getAttribute('data-v'));HD.render();return}
 if(a==='mock'){LSset(KEY.mock,!LS(KEY.mock,false));HD.render();return}
 if(a==='mksample'){var inc=HD.sorted().filter(function(i){return !HD.inMed(i)}).slice(0,5);if(inc.length<5){HD.toast('사고 목록을 아직 불러오지 못했어요.');return}var off=[3,30,80,160,250];var l=inc.map(function(i,k){var sa=new Date(Date.now()-[3,5,20,40,10][k]*86400000).toISOString();return {incidentId:i.id,appliedAt:new Date(Date.now()-off[k]*86400000).toISOString(),stageAt:sa,status:STAGES[k]}});LSset(KEY.apps,l);HD.toast('단계별 샘플 5건을 만들었어요. 내 참여에서 확인하세요.');location.hash=ROUTES.applied;return}
 if(a==='mknew'){var i=HD.sorted()[0];if(!i){HD.toast('사고 목록을 아직 불러오지 못했어요.');return}notificationRepo.push({type:'NEW_INCIDENT_PUBLISHED',incidentId:i.id});HD.toast('새 사고 알림을 만들었어요.');return}
 if(a==='mkstatus'){var ap=applicationRepo.list()[0];if(!ap)return;var k=Math.min(STAGES.length-1,stageIdx(ap)+1);applicationRepo.setStatus(ap.incidentId,STAGES[k]);HD.toast('단계를 바꾸고 알림을 만들었어요.');return}
 if(a==='reset'){Object.keys(localStorage).forEach(function(k){if(/^hd_test_(apps|notis|watch|kch)/.test(k))try{localStorage.removeItem(k)}catch(x){}});HD.toast('초기화했어요.');HD.render();return}
});
document.addEventListener('toggle',function(e){var d=e.target;if(!d||!d.getAttribute)return;var k=d.getAttribute('data-k');if(k){T.fold=T.fold||{};T.fold[k]=!!d.open}},true); /* 다시 그려도(링크 클릭·자동 갱신) 펼침 상태 유지 */
document.addEventListener('change',function(e){var t=e.target;if(t.getAttribute&&t.getAttribute('data-t')==='wtoggle'){if(t.checked)watchRepo.on(t.getAttribute('data-id'));else watchRepo.off(t.getAttribute('data-id'));pushMirror();HD.render();return}if(t.getAttribute&&t.getAttribute('data-t')==='set'){var s=settings();s[t.getAttribute('data-k')]=!!t.checked;LSset(KEY.set,s);pushMirror();HD.render()}});

/* ===== 데이터 ===== */
function j(u){return fetch(u,{cache:'no-cache'}).then(function(r){if(!r.ok)throw 0;return r.json()})}
Promise.all([j('/data/test/major_breaches.json').catch(function(){return {items:[]}}),j('/data/test/past_cases.json').catch(function(){return {cases:[]}}),j('/data/test/incident_ext.json').catch(function(){return {items:{}}}),j('/data/test/stage_stats.json').catch(function(){return null}),j('/data/test/config.json').catch(function(){return null})]).then(function(r){T.mb=r[0].items||[];T.pc=r[1].cases||[];T.ext=r[2].items||{};T.st=r[3];if(r[4])T.cfg=r[4];T.loaded=true;try{if(HD.S.loaded)watchRepo.sweep()}catch(x){}if(HD.appOn())HD.render()});
srv.pub();setInterval(function(){if(document.visibilityState==='visible'&&HD.appOn())srv.pub()},300000);
document.addEventListener('visibilitychange',function(){if(document.visibilityState==='visible'&&HD.appOn())srv.pub()});
setTimeout(function(){try{shareIdx()}catch(e){}},1500);
/* 렌더 뒤 보정(2026-12-16): 유출 항목이 한 줄에 다 들어가면 펼침(∨) 버튼 숨김 */
function afterRender(){try{if(HD.S&&HD.S._anim){var pg=document.querySelector('#app .pg');if(pg){pg.classList.remove('rtin','rtback');void pg.offsetWidth;pg.classList.add(HD.S._anim)}HD.S._anim=''}}catch(x){}try{document.body.classList.toggle('hasbulk',!!document.querySelector('.tbulkbar'))}catch(x){}document.querySelectorAll('.lkwrap').forEach(function(w){var lk=w.querySelector('.lk'),b=w.querySelector('.lkbtn');if(!lk||!b)return;if(lk.classList.contains('open'))return;b.style.visibility=(lk.scrollHeight>lk.clientHeight+1)?'':'hidden'})}
function afterVerify(a){if(!a)return;if(String(a).indexOf('bulk:')===0){var ids=String(a).slice(5).split(',');T.bulk=true;T.bsel={};ids.forEach(function(k){T.bsel[k]=true});T.bsheet=true;location.hash=ROUTES.list;HD.render();return}if(HD.byId(a)){T.sheet=a;T.msg='';if(!/^#\/inc\//.test(location.hash))location.hash=ROUTES.inc+a;HD.render()}}
window.HDT={view:view,afterRender:afterRender,afterVerify:afterVerify,ROUTES:ROUTES,applicationRepo:applicationRepo,notificationRepo:notificationRepo,applicantCounts:applicantCounts,srv:srv,state:T};
if(HD.appOn())HD.render();
})();
