/* 해킹닥터 운영자 화면 v2 (2026-12-10) — V3 기준으로 새로 만든 독립 화면.
   구 화면 보존본: /admin-legacy/ . 서버는 Supabase RPC만 사용(tools/sql/*.sql). 문체: 해요체. */
(function(){
'use strict';
var SB_URL='https://uvtsdamfxdrjwkuildqm.supabase.co',SB_KEY='sb_publishable_OSGe-HcxHinPfc7b46EDTQ_CfCd2P34',sb=null;
var S={uid:null,sbEmail:'',sbNick:'',sbProv:'',sbAdmin:null,sbSuper:false,admErr:'',msg:'',inc:[],loaded:false,otab:'dash',
  mem:undefined,memQ:'',memProv:'',memGm:'',memRole:'',memPg:0,memTab:'all',memOpen:null,memStat:undefined,sbRep:[],
  stg:undefined,stgOpen:null,stgMsg:'',stgErr:false,cmRep:null,cmRepSt:'auto',cmRev:null,banList:null,admList:null,pubN:null,dash:null,docs:null,docSel:'terms',docDraft:{},docMsg:''};
window.S=S;
var SEEN_ON=false;var STG=['접수','모임 성립','조정 신청','조정 진행','조정 결과','종료'];
var esc=function(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})};
function pad(n){return (n<10?'0':'')+n}
function nameOf(i){return String(i&&i.name||'').replace(/\s*[\(（][^)）]*[\)）]/g,'').trim()}
function incById(id){for(var k=0;k<S.inc.length;k++)if(S.inc[k].id===id)return S.inc[k];return null}
function kpi(l,v,s,go){return '<div class="card kpi"><div class="muted">'+l+'</div><div class="kv">'+v+'</div>'+(s?'<div class="muted">'+s+'</div>':'')+(go?'<a class="btn sm sec kgo" href="#'+go+'">바로가기 ›</a>':'')+'</div>'}
function fmtS(x){return admKstT(x)}

/* ---- 데이터 ---- */
fetch('/data.json',{cache:'no-store'}).then(function(r){return r.json()}).then(function(d){S.inc=(d&&d.incidents)||[];S.gen=d&&d.generatedAt;S.meta=(d&&d.meta)||{};S.loaded=true;render()}).catch(function(){S.loaded=true;render()});

/* ---- Supabase ---- */
(function initSb(){var s=document.createElement('script');s.src='https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/dist/umd/supabase.js';
 s.onload=function(){try{sb=window.supabase.createClient(SB_URL,SB_KEY,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:false}});window.sb=sb;
  sb.auth.onAuthStateChange(function(ev,ses){
   if(ses&&ses.user){var m=ses.user.user_metadata||{};S.uid=ses.user.id;S.sbEmail=String(ses.user.email||'').slice(0,120);S.sbProv=(ses.user.app_metadata&&ses.user.app_metadata.provider)||'';S.sbNick=String(m.nickname||m.name||m.full_name||'').slice(0,20);
    sb.rpc('is_admin').then(function(r){S.sbAdmin=!!(r&&r.data===true);if(S.sbAdmin){sb.rpc('is_super').then(function(q){S.sbSuper=!!(q&&q.data===true);render()});sbLoadAdmin()}else{S.admErr='운영자로 등록되지 않은 계정이에요. 최고관리자에게 등록을 요청해 주세요.';sb.auth.signOut()}render()})}
   else{S.uid=null;S.sbNick='';S.sbEmail='';S.sbAdmin=null;S.sbSuper=false}
   render()})}catch(x){sb=null;S.admErr='준비하지 못했어요. 새로고침해 주세요.';render()}};
 s.onerror=function(){S.admErr='서버 모듈을 불러오지 못했어요. 네트워크를 확인하고 새로고침해 주세요.';render()};document.head.appendChild(s)})();
function sbLoadAdmin(){admLoadList();crepLoad();dashLoad();giStatsLoad();sb.from('app_cfg').select('*').eq('id',1).maybeSingle().then(function(r){S.cfg=r.data||null;render()})}

/* ---- 로그인 ---- */
function admLoginForm(){return '<main class="login"><div class="card" style="max-width:420px;margin:60px auto"><h1 style="font-size:22px;text-align:center;margin:0 0 6px">운영자 로그인</h1><div class="muted" style="text-align:center;margin-bottom:14px">운영자 전용 이메일과 비밀번호로만 들어갈 수 있어요.</div><form id="admlogin" autocomplete="on" style="display:grid;gap:10px"><input class="inp" type="email" name="email" placeholder="운영자 이메일" required autocomplete="username"><input class="inp" type="password" name="pw" placeholder="비밀번호" required autocomplete="current-password"><button class="btn" type="submit">로그인</button></form>'+(S.admErr?'<div class="err">'+esc(S.admErr)+'</div>':'')+'<div class="muted" style="margin-top:12px;font-size:12px;line-height:1.6">비밀번호를 잊었다면 최고관리자가 Supabase에서 다시 설정해 줘요.</div></div></main>'}
document.addEventListener('submit',function(e){var f=e.target;if(!f||f.id!=='admlogin')return;e.preventDefault();if(!sb){S.admErr='아직 준비 중이에요. 잠시 뒤 다시 눌러 주세요.';render();return}
 var em=String(f.email.value||'').trim(),pw=String(f.pw.value||'');S.admErr='';render();
 sb.auth.signInWithPassword({email:em,password:pw}).then(function(r){if(r.error){var m=String(r.error.message||'');S.admErr=/invalid/i.test(m)?'이메일 또는 비밀번호가 맞지 않아요.':/rate|too many/i.test(m)?'너무 여러 번 시도했어요. 잠시 뒤 다시 해 주세요.':'로그인하지 못했어요. ('+m.slice(0,60)+')';render()}})});

/* ---- 메뉴·라우팅 ---- */
var MENU=[['현황',[['dash','대시보드']]],['회원',[['mem','회원'],['stage','참여 관리'],['crep','댓글 관리']]],['사고',[['inc','사고 관리'],['collect','수집']]],['시스템',[['notice','공지사항'],['sys','운영 설정'],['legacy','구 관리자 화면']]]];
function tabFromHash(){var h=(location.hash||'').replace(/^#/,'');var ok=MENU.some(function(g){return g[1].some(function(t){return t[0]===h})});return ok?h:'dash'}
window.addEventListener('hashchange',function(){S.otab=tabFromHash();render()});S.otab=tabFromHash();
function side(){var nCr=(S.cmRep||[]).length+(S.cmRev||[]).length;
 return '<nav class="side" aria-label="운영자 메뉴">'+MENU.map(function(g){return '<div class="g"><div class="gh">'+g[0]+'</div>'+g[1].map(function(t){var n=t[0]==='crep'?nCr:0;return '<a href="#'+t[0]+'" class="'+(S.otab===t[0]?'on':'')+'">'+t[1]+(n?' <i>'+n+'</i>':'')+'</a>'}).join('')+'</div>'}).join('')+'</nav>'}
function topbar(){return '<header class="tb"><a href="/?ui=test" class="brand" target="_blank" rel="noopener"><img src="/icon.svg?v=2" alt="" width="22" height="22">해킹닥터 <span class="muted" style="font-weight:600">운영자</span></a><span class="acct"><b>'+esc(S.sbNick||S.sbEmail||'운영자')+'</b> '+roleTag()+' <button class="btn sm sec" data-act="logout">로그아웃</button></span></header>'}

/* ---- 화면 ---- */
function render(){var app=document.getElementById('app');if(!app)return;
 if(!S.uid||!S.sbAdmin){app.innerHTML=admLoginForm();return}
 var pane='';
 switch(S.otab){case 'dash':pane=admDashPane();break;case 'inc':pane=admIncPane();break;case 'collect':pane=admCollectPane();break;case 'stage':pane=admStagePane();break;case 'crep':pane=admCrepPane();break;case 'mem':pane=admMemPane();break;case 'sys':pane=admSysPane();break;case 'notice':pane=admNoticePane();break;case 'legacy':pane=admLegacyPane();break;default:pane=admDashPane()}
 app.innerHTML=topbar()+'<div class="wrap">'+side()+'<main class="main">'+(S.msg?'<div class="note" style="margin-bottom:10px">'+esc(S.msg)+' <button class="tlink" data-act="msgx">닫기</button></div>':'')+pane+'</main></div>'+memModal()}
window.render=render;

function dashLoad(){if(!sb)return;S.dash={};sb.rpc('incident_public').then(function(r){var rows=r.error?[]:(r.data||[]);var m={};rows.forEach(function(x){m[x.incident]=+x.n||0});S.pubN=m;S.dash.apps=rows.reduce(function(a,x){return a+(+x.n||0)},0);S.dash.incs=rows.length;render()});
 sb.rpc('admin_members2',{p_q:'',p_limit:1,p_offset:0}).then(function(r){S.dash.members=r.error?null:((r.data&&r.data[0]&&r.data[0].total)||0);render()})}
function collectLoad(){if(!sb)return;sb.rpc('collect_status').then(function(r){S.collect=r.error?[]:(r.data||[]);render()})}
function collectCard(){if(S.collect===undefined){S.collect=null;collectLoad()}var l=S.collect||[],cur=l.filter(function(x){return x.status==='pending'||x.status==='started'})[0],last=l[0];
 var ST={pending:'대기 중(15분 안에 시작)',started:'수집 중(10분쯤 걸려요)',done:'완료',failed:'실패'};
 var h='<div class="card"><div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap"><div><h3 style="margin:0 0 4px">지금 수집하기</h3><div class="muted">정기 수집(매시 7분)·동기화(매시 25분)와 별도로, 최신 사고를 바로 찾아 사이트에 반영해요. 눌러 두면 늦어도 다음 37분에 시작되고(최대 1시간) 수집 6~8분 + 동기화 2~3분 뒤 반영돼요.</div></div><button class="btn" data-act="collectgo"'+(cur||S.collectBusy?' disabled':'')+'>'+(cur?'진행 중…':'지금 수집하기')+'</button></div>';
 h+='<div class="muted" style="margin-top:10px">데이터 생성 시각 <b>'+(S.gen?admKstT(S.gen):'-')+'</b>'+(last?' · 최근 요청 '+esc(admKstT(last.requested_at))+' → <b>'+(ST[last.status]||last.status)+'</b>'+(last.note?' · '+esc(last.note):''):'')+' <button class="tlink" data-act="collectref">새로고침</button></div></div>';
 return h}
function admDashPane(){var d=S.dash||{},today=new Date(Date.now()+9*3600000).toISOString().slice(0,10),newToday=S.inc.filter(function(i){return String(i.date||'')===today}).length;
 var h='<h2>대시보드</h2><div class="kgrid">'+kpi('회원',d.members==null?'…':admNum(d.members)+'명','','mem')+kpi('참여 신청',(d.apps==null?'…':admNum(d.apps))+'명','사고 '+(d.incs==null?'…':d.incs)+'건','stage')+kpi('댓글 처리 대기',((S.cmRev||[]).length+(S.cmRep||[]).length)+'건','자동 보류 '+(S.cmRev||[]).length+' · 신고 '+(S.cmRep||[]).length,'crep')+kpi('오늘 알려진 사고',newToday+'건','전체 '+S.inc.length+'건 · 데이터 '+(S.gen?admKstT(S.gen):'-'),'inc')+kpi('운영 설정',S.cfg?'성립 '+S.cfg.group_min+'명':'…',S.cfg?'마감 '+S.cfg.deadline_days+'일 · 자동 숨김 '+S.cfg.report_hide_n+'명':'','sys')+'</div>';
 h+='<div class="row"><a class="btn sm" href="#collect">수집 현황·지금 수집하기 ›</a><a class="btn sm sec" href="/?ui=test#/test/feed" target="_blank" rel="noopener">공개 화면 ↗</a><a class="btn sm sec" href="#legacy">구 관리자 화면</a></div>';
 return h}
function admIncPane(){var q=(S.incQ||'').trim(),srt=S.incSort||'new',stf=S.incSt||'';
 var pn=S.pubN||{},vic=function(i){var v=Number(i.victims);return v>0&&i.unit!=='곳'?v:0};
 var l=S.inc.filter(function(i){return (!q||String(i.name||'').indexOf(q)>=0||String(i.id).indexOf(q)>=0)&&(!stf||String(i.status||'')===stf)});
 var sorters={new:function(a,b){return String(b.date||'').localeCompare(String(a.date||''))},name:function(a,b){return nameOf(a).localeCompare(nameOf(b),'ko')},status:function(a,b){return String(a.status||'').localeCompare(String(b.status||''),'ko')||String(b.date||'').localeCompare(String(a.date||''))},vic:function(a,b){return vic(b)-vic(a)},apps:function(a,b){return (pn[b.id]||0)-(pn[a.id]||0)}};
 l.sort(sorters[srt]||sorters.new);var total=l.length;if(!q&&!stf&&srt==='new')l=l.slice(0,80);
 var sts={};S.inc.forEach(function(i){var k=String(i.status||'');if(k)sts[k]=(sts[k]||0)+1});
 var h='<h2>사고 관리</h2>';
 h+='<div class="row" style="margin-bottom:10px"><input class="inp" id="incq" placeholder="사고명·ID 검색" value="'+esc(q)+'" style="flex:1;min-width:200px"><select id="incst">'+'<option value="">상태: 전체</option>'+Object.keys(sts).sort().map(function(k){return '<option value="'+esc(k)+'"'+(stf===k?' selected':'')+'>'+esc(k)+' ('+sts[k]+')</option>'}).join('')+'</select><button class="btn sm" data-act="incgo">검색</button></div>';
 h+='<div class="tabs">'+[['new','최신순'],['name','가나다순'],['status','상태 기준'],['vic','피해 규모 기준'],['apps','참여 신청 기준']].map(function(t){return '<button data-act="incsort" data-v="'+t[0]+'" class="'+(srt===t[0]?'on':'')+'">'+t[1]+'</button>'}).join('')+'</div>';
 h+='<div class="card" style="padding:0;overflow:auto"><table class="inct"><tr><th>사고</th><th>알려진 날</th><th>상태</th><th style="text-align:right">피해 규모</th><th style="text-align:right">참여 신청</th><th></th></tr>'+l.map(function(i){return '<tr><td><b>'+esc(nameOf(i))+'</b><br><span class="muted">'+esc(i.id)+'</span></td><td style="white-space:nowrap">'+esc(i.date||'-')+'</td><td><span class="tag">'+esc(i.status||'-')+'</span></td><td style="text-align:right">'+(vic(i)?esc(admNum(vic(i))+(i.unit||'명')):'<span class="muted">미확인</span>')+'</td><td style="text-align:right">'+(pn[i.id]||0)+'명</td><td class="act"><a class="btn sm sec" href="/?ui=test#/test/inc/'+encodeURIComponent(i.id)+'" target="_blank" rel="noopener">화면 ↗</a><a class="btn sm sec" href="#stage">단계</a></td></tr>'}).join('')+'</table></div>';
 h+='<div class="muted" style="margin-top:8px">'+(l.length<total?'최근 '+l.length+'건만 보여요(전체 '+total+'건). 검색·필터로 좁혀 주세요.':total+'건')+'</div>';
 return h}
/* ---------- 수집 (자동 수집 설정·실행 기록·지금 수집하기) ---------- */
var SCHED=[
 ['국내 사고 수집(시간별)','매시 7분 (06~18시, 22시)','기관 게시판 5곳(개인정보위·KISA·과기정통부·보호나라·분쟁조정위) + 속보 검색 27회 이상(일반 12·날짜 4·매체 지정 8+풀·순환 3) → 신규 등록·경과 갱신·해요체 전환 25건. 06·12·18시엔 과거 사고 백필·시각 채우기 추가','아티팩트 DB'],
 ['공개판 데이터 동기화','매시 25분 (06~18시, 22시)','DB → data.json 내보내 GitHub Pages 반영. 06시·18시대엔 KISA 보호나라 RSS(경보 단계·점검 공지·주의 공지)로 boho.json 갱신','GitHub'],
 ['국외 사고 수집(영문)','월·수·금 04:43','해외 보안 매체 8곳·HIBP·CISA·NVD → global.json','GitHub'],
 ['공식 공지·처분 원문 링크 보강','화·금 10:12','기관 본인 공지·개인정보위 보도자료/결과 공표 링크를 사고에 연결(각 10건)','아티팩트 DB'],
 ['진행 절차 점검','매일 19:52','집단분쟁조정·소송·처분 불복 진행 상황 → 사고 라벨·경과·공지 반영(5건)','아티팩트 DB'],
 ['월별 정기수집 현황 통계','매월 1일 09:23','전월 통계 이메일 1통','Gmail'],
 ['수동 수집 요청 확인','매시 37분','운영자가 "지금 수집하기"를 누르면 수집 → 8분 뒤 동기화를 차례로 호출 (플랫폼 최소 주기가 1시간이라 15분 간격은 불가)','trig_01XmvtK8Nh9dvio5PmF4f6Y7'],
 ['Actions: 푸시 발송','매시 7·37분','단계 변경·신규·신청 가능 푸시','GitHub Actions'],
 ['Actions: 신선도 점검','2시간마다','data.json 생성 시각이 3.5시간(밤 11.5시간) 넘으면 실패 메일','GitHub Actions']
];
function admCollectPane(){var m=S.meta||{},log=(m.log||[]).slice().sort(function(a,b){return (b.at||0)-(a.at||0)});
 var h='<h2>수집</h2>'+collectCard();
 h+='<div class="card"><h3>자동 수집 설정</h3><div class="muted" style="margin-bottom:8px">예약 작업은 Claude 예약 작업(세션 외부)과 GitHub Actions로 돌아가요. 주기·항목을 바꾸려면 오실장에게 말씀해 주세요.</div><table><tr><th>작업</th><th>주기</th><th>하는 일</th><th>기록 위치</th></tr>'+SCHED.map(function(r){return '<tr><td><b>'+esc(r[0])+'</b></td><td style="white-space:nowrap">'+esc(r[1])+'</td><td>'+esc(r[2])+'</td><td class="muted">'+esc(r[3])+'</td></tr>'}).join('')+'</table></div>';
 h+='<div class="card"><h3>현재 상태</h3><div class="muted" style="line-height:1.8">누적 실행 <b>'+(m.runs||'-')+'</b>차 · 마지막 수집 <b>'+(m.lastRunAt?admKstT(m.lastRunAt):'-')+'</b> · 다음 예정 '+(m.nextRunAt?admKstT(m.nextRunAt):'-')+' · 데이터 생성 '+(S.gen?admKstT(S.gen):'-')+'<br>추가 매체 풀: '+esc(((m.mediaPool||[]).map(function(x){return x.name||x}).join(', '))||'없음')+' · 순환 위치 '+esc(String(m.mediaRot==null?'-':m.mediaRot))+'</div>'+(m.note?'<div style="margin-top:8px;padding:10px;background:#F7FAFB;border-radius:10px;font-size:13.5px;line-height:1.7;white-space:pre-wrap;word-break:break-word">'+esc(m.note)+'</div>':'')+'</div>';
 h+='<div class="card" style="padding:0;overflow:auto"><div style="padding:14px 16px 0"><h3 style="margin:0">실행 기록 <span class="muted" style="font-weight:400">최근 '+log.length+'회</span></h3></div><table class="inct"><tr><th>차수</th><th>시작</th><th style="text-align:right">소요</th><th>점검</th><th style="text-align:right">검색</th><th style="text-align:right">신규</th><th style="text-align:right">갱신</th><th>채우기</th><th>경고</th></tr>'+(log.length?log.map(function(x){return '<tr><td>'+esc(String(x.n||''))+'</td><td style="white-space:nowrap">'+esc(admKstT(x.at))+'</td><td style="text-align:right;white-space:nowrap">'+(x.min!=null?esc(String(x.min))+'분':'-')+'</td><td>'+esc(x.media||'')+'</td><td style="text-align:right">'+esc(String(x.hits==null?'-':x.hits))+'</td><td style="text-align:right">'+(x.added?'<b>'+x.added+'</b>':'0')+'</td><td style="text-align:right">'+esc(String(x.updated||0))+'</td><td class="muted">'+esc(x.fill||'')+'</td><td class="muted" style="max-width:260px">'+esc(x.warn||'')+'</td></tr>'}).join(''):'<tr><td colspan="9" class="muted">기록이 없어요.</td></tr>')+'</table></div>';
 return h}
function admSysPane(){var c=S.cfg||{};
 var h='<h2>운영 설정</h2>';
 h+='<div class="card"><h3>운영 설정 (app_cfg)</h3><div class="row"><label>모임 성립 인원<br><input id="stg_min" type="number" min="2" max="1000" value="'+esc(String(c.group_min||50))+'"></label><label>기본 마감(일)<br><input id="stg_days" type="number" min="1" max="90" value="'+esc(String(c.deadline_days||7))+'"></label><label>댓글 자동 숨김 신고 수<br><input id="stg_rep" type="number" min="1" max="50" value="'+esc(String(c.report_hide_n||3))+'"></label></div><div style="margin-top:10px">'+(S.sbSuper?'<button class="btn sm" data-act="stgcfg">저장</button>':'<span class="muted">최고관리자만 저장할 수 있어요</span>')+'</div></div>';
 h+='<div class="card"><h3>법적 문서 — 이용약관 · 개인정보처리방침 · 사업자 정보</h3>'+admDocsCard()+'</div>';
 h+='<div class="card"><h3>운영자 계정</h3>'+admAccountsCard()+'</div>';
 h+='<div class="card"><h3>데이터·자동화</h3><div class="muted" style="line-height:1.8">data.json 생성 시각: <b>'+(S.gen?admKstT(S.gen):'-')+'</b> · 사고 '+S.inc.length+'건<br>수집기(매시) → 동기화(25분) → GitHub Pages. 3.5시간 넘게 갱신이 없으면 GitHub Actions(freshness)가 메일로 알려요.<br><a href="https://github.com/ison0228/hackingdoctor/actions" target="_blank" rel="noopener">GitHub Actions ↗</a> · <a href="https://supabase.com/dashboard/project/uvtsdamfxdrjwkuildqm" target="_blank" rel="noopener">Supabase ↗</a></div></div>';
 return h}
var DOCN={terms:'이용약관',privacy:'개인정보처리방침',biz:'사업자 정보'},DOCURL={terms:'/terms.html',privacy:'/privacy.html',biz:'/biz.html'};
function docsLoad(){if(!sb)return;S.docs={};sb.from('legal_docs').select('slug,title,body,updated_at').then(function(r){S.docs={};(r.data||[]).forEach(function(d){S.docs[d.slug]=d});S.docsErr=r.error?String(r.error.message||''):'';render()})}
function admDocsCard(){if(S.docs===null)docsLoad();var d=(S.docs||{})[S.docSel]||{},draft=S.docDraft[S.docSel],val=draft!=null?draft:(d.body||''),dirty=draft!=null&&draft!==(d.body||'');
 var h='<div class="muted" style="line-height:1.7;margin-bottom:8px">여기서 저장하면 <b>공개 화면에 바로 반영</b>돼요(이용약관·개인정보처리방침·사업자 정보 페이지는 이 내용을 우선 보여 줘요). 법률 문구를 바꿀 때는 저장 전에 법무 확인을 거치고, 시행일과 개정 이력을 본문 맨 위에 적어 주세요. 빈 줄로 문단을 나누고, 줄 앞에 <code>## </code>는 제목, <code>- </code>는 목록으로 보여요.</div>';
 h+='<div class="row" style="margin-bottom:8px"><select id="docsel">'+Object.keys(DOCN).map(function(k){return '<option value="'+k+'"'+(S.docSel===k?' selected':'')+'>'+DOCN[k]+'</option>'}).join('')+'</select><span class="muted">마지막 저장 '+(d.updated_at?admKstT(d.updated_at):'기록 없음')+' · '+val.length.toLocaleString('ko-KR')+'자'+(dirty?' · <b style="color:var(--amber)">저장 안 된 변경 있음</b>':'')+'</span><a class="btn sm sec" style="margin-left:auto" href="'+DOCURL[S.docSel]+'" target="_blank" rel="noopener">공개 화면 ↗</a></div>';
 h+='<textarea id="docbody" rows="22" style="width:100%;font-family:ui-monospace,Menlo,Consolas,monospace;font-size:13.5px;line-height:1.6" placeholder="'+DOCN[S.docSel]+' 본문">'+esc(val)+'</textarea>';
 h+='<div class="row" style="margin-top:8px">'+(S.sbSuper?'<button class="btn sm" data-act="docsave"'+(dirty?'':' disabled')+'>저장(공개 반영)</button><button class="btn sm sec" data-act="docreset"'+(dirty?'':' disabled')+'>변경 취소</button>':'<span class="muted">최고관리자만 저장할 수 있어요(관리자는 읽기만).</span>')+(S.docMsg?'<span class="muted" style="margin-left:6px">'+esc(S.docMsg)+'</span>':'')+(S.docsErr?'<span class="err">'+esc(S.docsErr)+'</span>':'')+'</div>';
 return h}
function admAccountsCard(){var l=S.admList;
 return '<div class="muted" style="line-height:1.7;margin-bottom:8px">최고관리자(super)는 운영자 지정·해제와 운영 설정 변경, 관리자(admin)는 단계·마감·신청자·댓글 관리를 해요. 계정은 Supabase &gt; Authentication &gt; Users 에서 이메일·비밀번호로 먼저 만들고 여기서 지정해요.</div>'
 +(l&&l.length?'<table><tr><th>이메일</th><th>역할</th><th>마지막 로그인</th><th></th></tr>'+l.map(function(a){return '<tr><td>'+esc(a.email||'(소셜 계정)')+(a.nick?' <span class="muted">'+esc(a.nick)+'</span>':'')+'</td><td style="text-align:center">'+(a.role==='super'?'최고관리자':'관리자')+'</td><td style="text-align:center">'+(a.last_sign_in_at?admKst(a.last_sign_in_at):'-')+'</td><td style="text-align:right">'+(S.sbSuper&&a.role!=='super'&&a.email?'<button class="btn sm sec" data-act="admrevoke" data-v="'+esc(a.email)+'">해제</button>':'')+'</td></tr>'}).join('')+'</table>':'<div class="muted">불러오는 중…</div>')
 +(S.sbSuper?'<div class="row" style="margin-top:10px"><input id="adm_em" type="email" placeholder="운영자 이메일" style="flex:1;min-width:200px"><select id="adm_role"><option value="admin">관리자</option><option value="super">최고관리자</option></select><button class="btn sm" data-act="admgrant">지정</button></div>':'')}
/* ---------- 공지사항 ---------- */
function noticeLoad(){if(!sb)return;S.ntBusy=true;sb.rpc('admin_notices').then(function(r){S.ntBusy=false;S.nts=r.error?[]:(r.data||[]);S.ntErr=r.error?String(r.error.message||''):'';render()})}
function admNoticePane(){if(S.nts===undefined){S.nts=null;noticeLoad()}var l=S.nts||[],ed=S.ntEd;
 var h='<h2>공지사항</h2><div class="muted" style="margin-bottom:10px">마이페이지 → 도움 → 공지사항에 보여요. 공개로 저장한 것만 회원에게 보이고, 고정은 목록 맨 위에 올라가요. 본문은 줄바꿈 그대로 표시되고 링크(https://…)는 자동으로 눌러져요.</div>';
 if(ed){var n=ed.id?l.filter(function(x){return x.id===ed.id})[0]||{}:{};
  h+='<div class="card"><h3 style="margin-top:0">'+(ed.id?'공지 수정':'새 공지')+'</h3><label class="f">제목<input id="ntt" maxlength="80" value="'+esc(ed.title!=null?ed.title:(n.title||''))+'"></label><label class="f" style="margin-top:8px">본문<textarea id="ntb" rows="12" style="width:100%">'+esc(ed.body!=null?ed.body:(n.body||''))+'</textarea></label>'
   +'<div class="row" style="margin-top:8px"><label><input type="checkbox" id="ntp"'+((ed.published!=null?ed.published:n.published)?' checked':'')+'> 공개</label><label><input type="checkbox" id="ntn"'+((ed.pinned!=null?ed.pinned:n.pinned)?' checked':'')+'> 상단 고정</label></div>'
   +'<div class="row" style="margin-top:10px"><button class="btn sm" data-act="ntsave"'+(S.ntBusy?' disabled':'')+'>저장</button><button class="btn sm sec" data-act="ntcancel">취소</button>'+(ed.id?'<button class="btn sm sec" style="margin-left:auto;color:var(--red)" data-act="ntdel" data-id="'+ed.id+'">삭제</button>':'')+(S.ntMsg?'<span class="muted">'+esc(S.ntMsg)+'</span>':'')+'</div></div>'}
 else h+='<div class="row" style="margin-bottom:10px"><button class="btn sm" data-act="ntnew">새 공지 쓰기</button>'+(S.ntErr?'<span class="err">'+esc(S.ntErr)+'</span>':'')+(S.ntMsg?'<span class="muted">'+esc(S.ntMsg)+'</span>':'')+'</div>';
 h+='<div class="card" style="padding:0"><table><thead><tr><th>제목</th><th>상태</th><th>공개일</th><th>수정일</th><th></th></tr></thead><tbody>'+(S.nts===null?'<tr><td colspan="5" class="muted">불러오는 중…</td></tr>':(l.length?l.map(function(x){return '<tr><td>'+(x.pinned?'<span class="tag">고정</span> ':'')+esc(x.title)+'</td><td>'+(x.published?'<span class="tag ok">공개</span>':'<span class="tag">비공개</span>')+'</td><td>'+(x.published_at?admKst(x.published_at):'-')+'</td><td>'+admKst(x.updated_at)+'</td><td><button class="btn sm sec" data-act="ntedit" data-id="'+x.id+'">수정</button></td></tr>'}).join(''):'<tr><td colspan="5" class="muted">공지가 없어요.</td></tr>'))+'</tbody></table></div>';
 return h}
function admLegacyPane(){return '<h2>구 관리자 화면</h2><div class="card"><div class="muted" style="line-height:1.8">2026-12-10까지 쓰던 관리자 화면을 <b>/admin-legacy/</b>에 그대로 보존했어요(기능 추가 없음, 참고용). 로그인은 같은 운영자 계정으로 돼요. 방패 점수·평가 기준·모임방·접수 큐·사이트 문서 같은 옛 기능은 거기서 볼 수 있어요.</div><div class="row" style="margin-top:12px"><a class="btn" href="/admin-legacy/" target="_blank" rel="noopener">구 관리자 화면 열기 ↗</a></div></div>'}

/* ---- 공통 클릭 ---- */
document.addEventListener('input',function(e){var t=e.target;if(t&&t.id==='stgq'){S.stgQ=t.value;clearTimeout(S.stgQT);S.stgQT=setTimeout(function(){var el=document.getElementById('stgq'),pos=el?el.selectionStart:0;render();var n=document.getElementById('stgq');if(n){n.focus();try{n.setSelectionRange(pos,pos)}catch(x){}}},250)}});
document.addEventListener('change',function(e){var t=e.target;if(!t||!t.getAttribute)return;if(t.id==='stgf'){S.stgF=t.value;render();return}var a=t.getAttribute('data-act'),id=t.getAttribute('data-id');if(!a||!id||!sb)return;
 if(a==='stgchg'){var stv=t.value,row=(S.stg&&S.stg.rows||[]).filter(function(x){return x.incident===id})[0]||{};if(!confirm(admIncName(id)+' 단계를 "'+stv+'"(으)로 바꿀까요? 참여자에게 푸시가 나가요.')){t.value=row.stage||'접수';return}sb.rpc('stage_set',{p_incident:id,p_stage:stv,p_note:row.note||null}).then(function(r){if(r.error){stgDone('단계를 바꾸지 못했어요: '+String(r.error.message||''),true);return}stgDone(admIncName(id)+' → '+stv)})}
 else if(a==='stgdlchg'){if(!t.value){return}var iso=new Date(t.value+'T23:59:59+09:00').toISOString();sb.rpc('deadline_set',{p_incident:id,p_deadline:iso}).then(function(r){if(r.error){stgDone('마감을 바꾸지 못했어요: '+String(r.error.message||''),true);return}stgDone(admIncName(id)+' 마감 '+t.value)})}
});
document.addEventListener('focusout',function(e){var t=e.target;if(!t||!t.classList||!t.classList.contains('stgnote')||!sb)return;var id=t.getAttribute('data-id'),row=(S.stg&&S.stg.rows||[]).filter(function(x){return x.incident===id})[0];if(!row||(row.note||'')===t.value.trim())return;row.note=t.value.trim();sb.rpc('stage_set',{p_incident:id,p_stage:row.stage||'접수',p_note:row.note||null}).then(function(r){if(r.error){S.stgMsg='메모를 저장하지 못했어요: '+String(r.error.message||'');S.stgErr=true}else{S.stgMsg='메모 저장';S.stgErr=false}render()})});
document.addEventListener('click',function(e){var t=e.target.closest&&e.target.closest('[data-act]');if(!t)return;var a=t.getAttribute('data-act');
 if(a==='logout'){e.stopImmediatePropagation();sb&&sb.auth.signOut();return}
 if(a==='ntnew'){S.ntEd={id:null};S.ntMsg='';render();return}
 if(a==='ntedit'){S.ntEd={id:+t.getAttribute('data-id')};S.ntMsg='';render();return}
 if(a==='ntcancel'){S.ntEd=null;S.ntMsg='';render();return}
 if(a==='ntsave'){e.stopImmediatePropagation();if(!sb||!S.ntEd||S.ntBusy)return;var tt=document.getElementById('ntt'),tb=document.getElementById('ntb'),tp=document.getElementById('ntp'),tn=document.getElementById('ntn');if(!tt||!tt.value.trim()){S.ntMsg='제목을 적어 주세요.';render();return}
  S.ntEd.title=tt.value;S.ntEd.body=tb?tb.value:'';S.ntEd.published=!!(tp&&tp.checked);S.ntEd.pinned=!!(tn&&tn.checked);S.ntBusy=true;S.ntMsg='저장 중…';render();
  sb.rpc('notice_save',{p_id:S.ntEd.id,p_title:S.ntEd.title.trim(),p_body:S.ntEd.body,p_published:S.ntEd.published,p_pinned:S.ntEd.pinned}).then(function(r){S.ntBusy=false;if(r.error){S.ntMsg='저장하지 못했어요: '+String(r.error.message||'');render();return}S.ntEd=null;S.ntMsg='저장했어요.';noticeLoad()});return}
 if(a==='ntdel'){e.stopImmediatePropagation();if(!sb)return;var did=+t.getAttribute('data-id');if(!confirm('이 공지를 삭제할까요? 회원 화면에서 바로 사라져요.'))return;sb.rpc('notice_del',{p_id:did}).then(function(r){if(r.error){S.ntMsg='삭제하지 못했어요: '+String(r.error.message||'');render();return}S.ntEd=null;S.ntMsg='삭제했어요.';noticeLoad()});return}
 if(a==='docsave'){e.stopImmediatePropagation();if(!sb||!S.sbSuper)return;var ta=document.getElementById('docbody'),body=ta?ta.value:'';if(!body.trim()){S.docMsg='내용이 비어 있어요.';render();return}if(!confirm(DOCN[S.docSel]+'을(를) 저장하고 공개 화면에 바로 반영할까요?'))return;S.docMsg='저장 중…';render();sb.from('legal_docs').upsert({slug:S.docSel,title:DOCN[S.docSel],body:body,updated_at:new Date().toISOString()}).then(function(r){if(r.error){S.docMsg='저장하지 못했어요: '+String(r.error.message||'')}else{delete S.docDraft[S.docSel];S.docMsg='저장했어요. 공개 화면에 반영됐어요.';docsLoad()}render()});return}
 if(a==='nickset'){e.stopImmediatePropagation();var nuid=t.getAttribute('data-uid'),cur=t.getAttribute('data-n')||'';var nv=prompt('새 닉네임(2~12자, 한글·영문·숫자). 비워 두면 새 랜덤 닉네임을 줘요.',cur);if(nv===null||!sb)return;
  sb.rpc('admin_nick_set',{p_uid:nuid,p_nick:nv.trim()}).then(function(r){if(r.error){alert(r.error.message||'바꾸지 못했어요.');return}alert('닉네임을 "'+r.data+'"(으)로 바꿨어요.');
   if(S.memModal&&S.memModal.uid===nuid)sb.rpc('admin_member_one2',{p_uid:nuid}).then(function(x){if(S.memModal&&S.memModal.uid===nuid){S.memModal.row=x.error?null:((x.data||[])[0]||null);render()}});
   if(S.memOne&&S.memOne.uid===nuid)sb.rpc('admin_member_one2',{p_uid:nuid}).then(function(x){if(S.memOne&&S.memOne.uid===nuid){S.memOne.row=x.error?null:((x.data||[])[0]||null);render()}});
   memLoad();render()});return}
 if(a==='memmodal'){e.stopImmediatePropagation();var uid=t.getAttribute('data-uid');S.memModal={uid:uid,row:null,apps:null};render();if(!sb)return;sb.rpc('admin_member_one2',{p_uid:uid}).then(function(r){if(!S.memModal||S.memModal.uid!==uid)return;S.memModal.row=r.error?null:((r.data||[])[0]||null);S.memModal.err=r.error?String(r.error.message||''):'';render()});sb.rpc('admin_gm_list',{p_user:uid}).then(function(r){if(!S.memModal||S.memModal.uid!==uid)return;S.memModal.apps=r.error?[]:(r.data||[]);render()});return}
 if(a==='memmodalx'){if(t.classList.contains('modal')&&e.target!==t)return;e.stopImmediatePropagation();S.memModal=null;render();return}
 if(a==='docreset'){e.stopImmediatePropagation();delete S.docDraft[S.docSel];S.docMsg='';render();return}
 if(a==='banpg'){e.stopImmediatePropagation();S.banPg=(S.banPg||0)+Number(t.getAttribute('data-v')||0);render();return}
 if(a==='collectgo'){e.stopImmediatePropagation();if(!sb||S.collectBusy)return;if(!confirm('지금 수집을 요청할까요? 늦어도 다음 37분에 시작돼요.'))return;S.collectBusy=true;render();sb.rpc('collect_request').then(function(r){S.collectBusy=false;if(r.error){S.msg='요청하지 못했어요: '+String(r.error.message||'')}else{var d=r.data||{};S.msg=d.dup?'이미 요청이 대기 중이에요.':'수집을 요청했어요. 15분 안에 시작돼요.'}collectLoad()});return}
 if(a==='collectref'){e.stopImmediatePropagation();fetch('/data.json',{cache:'no-store'}).then(function(r){return r.json()}).then(function(d){S.inc=(d&&d.incidents)||S.inc;S.gen=d&&d.generatedAt||S.gen;collectLoad()}).catch(function(){collectLoad()});return}
 if(a==='msgx'){e.stopImmediatePropagation();S.msg='';render();return}
 if(a==='incgo'){e.stopImmediatePropagation();S.incQ=(document.getElementById('incq')||{}).value||'';S.incSt=(document.getElementById('incst')||{}).value||'';render();return}
 if(a==='memone'){S.memOne={uid:t.getAttribute('data-uid'),row:null};S.memOpen=null;if(sb)sb.rpc('admin_member_one2',{p_uid:S.memOne.uid}).then(function(r){if(!S.memOne)return;S.memOne.row=r.error?null:((r.data||[])[0]||null);S.memOne.err=r.error?String(r.error.message||''):'';render()});return}
 if(a==='memoneX'){e.stopImmediatePropagation();S.memOne=null;render();return}
 if(a==='incsort'){e.stopImmediatePropagation();S.incSort=t.getAttribute('data-v');render();return}
},true);
document.addEventListener('input',function(e){if(e.target&&e.target.id==='ban_q'){S.banQ=e.target.value;S.banPg=0;var v=e.target.value,pos=e.target.selectionStart;render();var el=document.getElementById('ban_q');if(el){el.focus();try{el.setSelectionRange(pos,pos)}catch(x){}}return}if(e.target&&e.target.id==='docbody'){S.docDraft[S.docSel]=e.target.value;var b=document.querySelector('[data-act="docsave"]'),c=document.querySelector('[data-act="docreset"]');var cur=((S.docs||{})[S.docSel]||{}).body||'';var dirty=e.target.value!==cur;if(b)b.disabled=!dirty;if(c)c.disabled=!dirty}},true);
document.addEventListener('change',function(e){var t=e.target;if(!t||!t.id)return;if(t.id==='docsel'){S.docSel=t.value;S.docMsg='';render();return}
 if(t.id==='memProv'||t.id==='memGm'||t.id==='memRole'){S[t.id]=t.value;S.memPg=0;S.memOpen=null;var q=document.getElementById('memq');S.memQ=q?q.value.trim().slice(0,40):'';memLoad();return}
 if(t.id==='incst'){S.incSt=t.value;S.incQ=(document.getElementById('incq')||{}).value||'';render();return}},true);
document.addEventListener('keydown',function(e){if(e.key==='Escape'&&S.memModal){S.memModal=null;render();return}if(e.key==='Enter'&&e.target&&e.target.id==='incq'){e.preventDefault();S.incQ=e.target.value;S.incSt=(document.getElementById('incst')||{}).value||'';render()}},true);

/* ===== 아래는 구 관리자 화면에서 그대로 옮긴 기능(참여 신청·단계 / 댓글·신고 / 회원 / 엑셀) ===== */
function roleTag(id){var r=null;if(id){var a=(S.admList||[]).filter(function(x){return x.user_id===id})[0];if(!a)return '';r=a.role}else r=S.sbSuper?'super':'admin';return '<span class="badge" style="background:'+(r==='super'?'#7a1f1f':'#1f4d7a')+';color:#fff;font-size:11px;padding:2px 7px;border-radius:999px;vertical-align:middle">'+(r==='super'?'최고관리자':'관리자')+'</span>'}
function admLoadList(){if(!sb)return;sb.rpc('admin_list').then(function(r){S.admList=r.error?[]:(r.data||[]);render()})}
function admKst(x){var t=typeof x==='number'?x:Date.parse(x);if(!t)return '-';return new Date(t+9*3600000).toISOString().slice(0,10)}
function admSetup(err){return '<div class="note" style="margin:10px 0;line-height:1.7"><b>서버에서 회원 목록을 불러오지 못했어요.</b> 잠시 뒤 새로고침해 주세요. 계속되면 오실장에게 아래 메시지를 알려 주세요.<br><code>'+esc(err||'')+'</code></div>'}
function memLoad(){if(!sb)return;S.mem=null;
  sb.rpc('admin_members2',{p_q:S.memQ||'',p_limit:20,p_offset:S.memPg*20,p_prov:S.memProv||'',p_gm:S.memGm||'',p_role:S.memRole||''}).then(function(r){
    if(r.error){var t=String(r.error.message||'')+String(r.error.code||'');S.mem={err:t,setup:/function|schema cache|42883|PGRST202/i.test(t)}}
    else{var a=r.data||[];S.mem={rows:a,total:a.length?Number(a[0].total)||0:0}}render()})}
function memStatLoad(){if(!sb)return;S.memStat=null;
  sb.rpc('admin_member_stats').then(function(r){S.memStat=r.error?{err:String(r.error.message||r.error.code||'오류')}:((r.data&&r.data[0])||{});render()})}
function admIncName(id){var i=null;try{i=incById(id)}catch(e){}return i?nameOf(i):String(id||'')}
function admNum(n){return String(Number(n||0)).replace(/\B(?=(\d{3})+(?!\d))/g,',')}
function nickBtn(r){return ' <button class="btn sm sec" data-act="nickset" data-uid="'+esc(r.id)+'" data-n="'+esc(r.nick||'')+'" style="margin-left:6px">닉네임 변경</button>'+(r.nick_set_by==='admin'?' <span class="muted" style="font-size:12px">운영자 지정</span>':'')}
function memOneCard(){var m=S.memOne;if(!m)return '';var r=m.row;
 return '<div class="card" style="border-color:var(--ac)"><div style="display:flex;justify-content:space-between;align-items:center;gap:8px"><h3 style="margin:0">회원 상세</h3><button class="tlink" data-act="memoneX">닫기</button></div>'+(r==null?(m.err?'<div class="err">'+esc(m.err)+'</div>':'<div class="muted">불러오는 중…</div>'):'<table style="margin-top:8px"><tr><th>닉네임</th><td><b>'+esc(r.nick||'(미부여)')+'</b> '+roleTag(r.id)+nickBtn(r)+'</td><th>가입 방식</th><td>'+esc({kakao:'카카오',google:'구글',email:'운영자(이메일)'}[r.provider]||r.provider||'-')+(r.kakao_nick?' <span class="muted">'+esc(r.kakao_nick)+'</span>':'')+'</td></tr><tr><th>이메일</th><td>'+esc(r.email||'-')+'</td><th>참여 신청</th><td><a href="#" class="tlink" data-act="memopen" data-k="gm" data-u="'+esc(r.id)+'" data-n="'+esc(r.nick||'회원')+'">'+esc(String(r.gm||0))+'건 보기</a></td></tr><tr><th>가입일</th><td>'+esc(admKstT(r.created_at))+'</td><th>마지막 로그인</th><td>'+esc(admKstT(r.last_sign_in_at))+'</td></tr><tr><th>회원 ID</th><td class="muted">'+esc(r.id)+'</td></tr></table>')+'</div>'}
function admMemPane(){
  if(S.mem===undefined)memLoad();if(S.memStat===undefined)memStatLoad();
  var st=S.memStat&&!S.memStat.err?S.memStat:null,rep=S.sbRep||[],BZC='기업·기관 도입 상담',biz=rep.filter(function(r){return r.category===BZC});
  var chip=function(k,l,n){return '<button class="btn sm '+(S.memTab===k?'':'sec')+'" data-act="memtab" data-v="'+k+'" style="margin-right:6px">'+l+' <b>'+n+'</b></button>'};
  var h=memOneCard()+'<div style="margin:12px 0">'+chip('all','개인 회원',st?admNum(st.total):'-')+chip('biz','기업·기관 상담',biz.length)+'</div>';
  if(S.memTab==='biz'){
    var st2={new:'새 제보',checking:'확인 중',done:'처리 완료',reject:'반려'};
    return h+'<div class="note" style="margin:0 0 10px">기업·기관은 따로 가입하지 않고 상담 신청으로 들어와요. 거래처 수 구간·구독 시작일은 결제 도입 전까지 상담 내용을 보고 직접 기록해요.</div><div class="scroll"><table><thead><tr><th>접수일</th><th>기관·업종</th><th>내용</th><th>상태</th></tr></thead><tbody>'+(biz.length?biz.map(function(r){return '<tr><td style="white-space:nowrap">'+esc(admKst(r.created_at))+'</td><td>'+esc(r.incident||'')+'</td><td style="white-space:normal;max-width:520px">'+esc(String(r.body||'').slice(0,160))+'</td><td>'+esc(st2[r.status]||r.status||'')+'</td></tr>'}).join(''):'<tr><td colspan="4" class="muted">상담 신청이 없어요.</td></tr>')+'</tbody></table></div>'}
  h+='<div class="filters"><input id="memq" placeholder="닉네임·카카오 이름·이메일 검색" value="'+esc(S.memQ||'')+'" style="min-height:42px;padding:0 12px;border:1px solid var(--line);border-radius:10px;flex:1;min-width:220px"><select id="memProv" style="min-height:42px;padding:0 10px;border:1px solid var(--line);border-radius:10px"><option value=""'+(S.memProv===''?' selected':'')+'>가입 방식: 전체</option><option value="kakao"'+(S.memProv==='kakao'?' selected':'')+'>카카오</option><option value="email"'+(S.memProv==='email'?' selected':'')+'>운영자(이메일)</option><option value="google"'+(S.memProv==='google'?' selected':'')+'>구글(정리 중)</option></select><select id="memGm" style="min-height:42px;padding:0 10px;border:1px solid var(--line);border-radius:10px"><option value=""'+(S.memGm===''?' selected':'')+'>참여 신청: 전체</option><option value="yes"'+(S.memGm==='yes'?' selected':'')+'>신청 있음</option><option value="no"'+(S.memGm==='no'?' selected':'')+'>신청 없음</option></select><select id="memRole" style="min-height:42px;padding:0 10px;border:1px solid var(--line);border-radius:10px"><option value=""'+(S.memRole===''?' selected':'')+'>구분: 전체</option><option value="admin"'+(S.memRole==='admin'?' selected':'')+'>운영자만</option><option value="member"'+(S.memRole==='member'?' selected':'')+'>일반 회원만</option></select><button class="btn sm" data-act="memgo">검색</button></div>';
  var m=S.mem;
  if(m&&m.err){return h+admSetup(m.err)}
  if(!m)return h+'<div class="muted">불러오는 중…</div>';
  var rows=m.rows.map(function(u){
    var prov=(u.provider==='google'?'구글':u.provider==='kakao'?'카카오':u.provider==='email'?'운영자(이메일)':esc(u.provider||'-'))+(u.kakao_nick?' <span class="muted">'+esc(u.kakao_nick)+'</span>':'');
    var cell=function(n,k){return Number(n)>0?'<a href="#" class="link" data-act="memopen" data-k="'+k+'" data-u="'+esc(u.id)+'" data-n="'+esc(u.nick||'')+'" style="font-weight:700;text-decoration:underline">'+n+'</a>':'0'};
    var seen=u.last_seen?esc(String(u.last_seen).slice(0,10)):(SEEN_ON?'-':'<span class="muted">수집 전</span>');
    return '<tr><td><b>'+esc(u.nick||'(미부여)')+'</b> '+roleTag(u.id)+'</td><td>'+prov+'</td><td>'+esc(admKst(u.created_at))+'</td><td>'+(u.email_masked?esc(u.email_masked):'<span class="muted">미수집</span>')+'</td><td style="text-align:center">'+cell(u.gm,'gm')+'</td><td style="white-space:nowrap">'+(u.last_sign_in_at?esc(fmtS(Date.parse(u.last_sign_in_at))):'-')+'</td></tr>'}).join('');
  var pages=Math.max(1,Math.ceil(m.total/20));
  h+='<div class="scroll"><table><thead><tr><th>닉네임</th><th>가입 방식 · 카카오 이름</th><th>가입일</th><th>이메일</th><th>참여 신청</th><th>마지막 로그인</th></tr></thead><tbody>'+(rows||'<tr><td colspan="6" class="muted">회원이 없어요.</td></tr>')+'</tbody></table></div>'
   +'<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-top:10px"><span class="muted">'+admNum(m.total)+'명 · 20명씩 서버에서 나눠 불러와요</span><span><button class="btn sm sec" data-act="mempg" data-v="-1"'+(S.memPg<=0?' disabled':'')+'>이전</button> <b>'+(S.memPg+1)+' / '+pages+'</b> <button class="btn sm sec" data-act="mempg" data-v="1"'+(S.memPg+1>=pages?' disabled':'')+'>다음</button></span></div>'
   +'<div class="muted" style="margin-top:10px;font-size:12px;line-height:1.7">내 사이트 목록·점검 기록·보관함은 이용자 기기에만 저장돼서 여기에 없어요. 이메일은 전부 보여요(카카오 가입자는 이메일을 받지 않아 비어 있어요. 운영자 계정만 있음). 「마지막 로그인」은 로그인 토큰이 새로 발급된 시각이에요(자동 갱신 포함).</div>';
  var o=S.memOpen;
  if(o){h+='<div class="card" style="margin-top:14px"><h3>'+esc(o.n||'회원')+' · '+(o.k==='rooms'?'참여 모임방':'참여 신청한 사고')+'</h3>'+(o.rows==null?'<div class="muted">불러오는 중…</div>':o.err?'<div class="note">'+esc(o.err)+'</div>':o.rows.length?o.rows.map(function(x){var cnt=(S.pubN||{})[x.incident];return '<div style="padding:8px 0;border-top:1px solid #E6EDEF;display:flex;gap:10px;align-items:center;flex-wrap:wrap"><b>'+esc(admIncName(x.incident))+'</b> <span class="muted">'+(o.k==='rooms'?'글 '+x.c+'개 · 최근 '+esc(admKst(x.last)):'접수 '+esc(admKst(x.created_at))+' · 연락처 '+esc(x.contact_masked||'-')+' · 현재 <b>'+(cnt==null?'…':admNum(cnt))+'명</b> 신청')+'</span><a class="btn sm sec" style="margin-left:auto" href="/?ui=test#/test/inc/'+encodeURIComponent(x.incident)+'" target="_blank" rel="noopener">사고 화면 ↗</a><a class="btn sm sec" href="#" data-act="otab" data-v="stage">단계 관리</a></div>'}).join('')+(o.k==='gm'?'<div style="margin-top:10px;display:flex;gap:8px;flex-wrap:wrap"><button class="btn sm" data-act="memxls">엑셀로 내보내기</button><span class="muted" style="align-self:center">이 회원의 참여 신청 목록(사고·접수일·현재 신청자 수·링크). </span></div>':''):'<div class="muted">없어요.</div>')+'<div style="margin-top:8px"><button class="btn sm sec" data-act="memclose">닫기</button></div></div>'}
  return h}
function admKstT(x){var t=typeof x==='number'?x:Date.parse(x);if(!t)return '-';var d=new Date(t+9*3600000).toISOString();return d.slice(0,10)+' '+d.slice(11,16)}
function stgLoad(){if(!sb)return;S.stg=null;
  Promise.all([sb.rpc('incident_public2'),sb.from('incident_stage').select('incident,note,updated_at'),sb.from('app_cfg').select('*').eq('id',1).maybeSingle()]).then(function(r){
    var p=r[0],n=r[1],c=r[2];if(p.error){S.stg={err:String(p.error.message||p.error.code||'오류')};render();return}
    var notes={};((n&&n.data)||[]).forEach(function(x){notes[x.incident]=x});
    S.stg={rows:(p.data||[]).map(function(x){x.note=(notes[x.incident]||{}).note||'';return x}).sort(function(a,b){return (b.n-a.n)||String(a.incident).localeCompare(b.incident)}),cfg:(c&&c.data)||null};render()},function(e){S.stg={err:String(e&&e.message||e)};render()})}
function dday(iso){if(!iso)return '';var t=Date.parse(iso);if(!t)return '';var d=Math.ceil((t-Date.now())/86400000);var txt=d>0?'D-'+d:d===0?'D-Day':'마감 지남';return '<span class="badge" style="background:'+(d<0?'#EEF3F5':d<=3?'#FDECEA':'#FFF4D6')+';color:'+(d<0?'var(--soft)':d<=3?'var(--red)':'var(--amber)')+'">'+txt+'</span> '}
function giStatsLoad(){if(!sb)return;sb.rpc('gi_stats').then(function(r){S.giStats=r.error?{}:((r.data&&r.data[0])||{});render()})}
function memModal(){var m=S.memModal;if(!m)return '';var r=m.row,apps=m.apps;
 return '<div class="modal" data-act="memmodalx"><div class="mbox" role="dialog" aria-modal="true" aria-label="회원 상세"><div style="display:flex;justify-content:space-between;align-items:center;gap:8px"><h3 style="margin:0">회원 상세</h3><button class="tlink" data-act="memmodalx">닫기</button></div>'
  +(r==null?(m.err?'<div class="err">'+esc(m.err)+'</div>':'<div class="muted" style="margin-top:10px">불러오는 중…</div>')
   :'<table style="margin-top:10px"><tr><th>닉네임</th><td><b>'+esc(r.nick||'(미부여)')+'</b> '+roleTag(r.id)+nickBtn(r)+'</td></tr><tr><th>이메일</th><td>'+esc(r.email||'-')+'</td></tr><tr><th>가입 방식</th><td>'+esc({kakao:'카카오',google:'구글',email:'운영자(이메일)'}[r.provider]||r.provider||'-')+(r.kakao_nick?' <span class="muted">'+esc(r.kakao_nick)+'</span>':'')+'</td></tr><tr><th>가입일</th><td>'+esc(admKstT(r.created_at))+'</td></tr><tr><th>마지막 로그인</th><td>'+esc(admKstT(r.last_sign_in_at))+'</td></tr><tr><th>회원 ID</th><td class="muted" style="font-size:12px">'+esc(r.id)+'</td></tr></table>'
    +'<h3 style="margin:14px 0 6px">참여 신청 '+(apps?apps.length+'건':'')+'</h3>'+(apps==null?'<div class="muted">불러오는 중…</div>':apps.length?'<table><tr><th>사고</th><th>신청일</th><th>연락처</th><th></th></tr>'+apps.map(function(x){return '<tr><td><b>'+esc(admIncName(x.incident))+'</b></td><td style="white-space:nowrap">'+esc(admKstT(x.created_at))+'</td><td>'+esc(x.contact_masked||'-')+'</td><td class="act"><a class="btn sm sec" href="/?ui=test#/test/inc/'+encodeURIComponent(x.incident)+'" target="_blank" rel="noopener">사고 화면 ↗</a></td></tr>'}).join('')+'</table>':'<div class="muted">없음</div>'))
  +'</div></div>'}
function stgDateVal(x){if(!x)return '';var t=Date.parse(x);if(!t)return '';return new Date(t+9*3600000).toISOString().slice(0,10)}
/* ---------- 댓글 신고 관리 (comments / comment_reports, tools/sql/social.sql) ---------- */
S.cmRep=null;S.cmRepSt='auto';S.cmRev=null;S.banList=null;
function crepLoad(){if(!sb)return;var st=(S.cmRepSt==='auto'||S.cmRepSt==='words')?'open':S.cmRepSt;sb.rpc('report_list',{p_status:st}).then(function(r){S.cmRep=r.error?[]:(r.data||[]);S.cmRepErr=r.error?String(r.error.message||''):'';render()});revLoad()}
function revLoad(){if(!sb)return;sb.rpc('review_list',{p_state:'pending'}).then(function(r){S.cmRev=r.error?[]:(r.data||[]);render()})}
function banLoad(){if(!sb)return;sb.rpc('ban_list').then(function(r){S.banList=r.error?[]:(r.data||[]);render()})}
function admRevPane(){var l=S.cmRev;if(l==null){revLoad();return '<div class="card muted">불러오는 중…</div>'}
  var h='<div class="muted" style="margin:6px 0 10px;line-height:1.7">링크·전화번호·메신저 아이디·금칙어가 있어 <b>저장은 됐지만 공개되지 않은</b> 댓글이에요. 작성자에게는 "운영자 확인 중"으로 보여요. <b>문제 없음</b>이면 공개, <b>삭제 확정</b>이면 숨김 유지. 도배·반복은 저장 자체를 막아서 여기 안 나와요.</div>';
  if(!l.length)return h+'<div class="card muted">확인할 댓글이 없어요.</div>';
  var HB={rule:'자동 규칙',ai:'AI 검토',admin:'운영자'};
  return h+l.map(function(r){var inc=(S.inc||[]).filter(function(i){return i.id===r.incident})[0];return '<div class="card" style="margin-top:10px"><div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap"><div><b>'+esc(r.nick||'회원')+'</b> <span class="muted">· '+esc(inc?nameOf(inc):r.incident)+' · '+esc(admKstT(r.created_at))+'</span></div><span class="badge" style="background:#B45309;color:#fff">'+(HB[r.hidden_by]||'보류')+'</span></div>'
    +'<div style="margin:8px 0;padding:10px;background:#F7FAFB;border-radius:10px;white-space:pre-wrap;word-break:break-word">'+esc(r.body)+'</div><div class="muted">사유: '+esc(r.reason||'-')+'</div>'
    +'<div style="display:flex;gap:8px;margin-top:10px;flex-wrap:wrap"><button class="btn sm sec" data-act="crepkeep" data-v="'+esc(r.comment_id)+'">문제 없음(공개)</button><button class="btn sm" style="background:#b42318" data-act="crepdel" data-v="'+esc(r.comment_id)+'">삭제 확정(숨김)</button><a class="btn sm sec" href="/?ui=test#/test/inc/'+encodeURIComponent(r.incident)+'" target="_blank" rel="noopener">사고 화면 ↗</a></div></div>'}).join('')}
function admBanPane(){var l=S.banList;if(l==null){banLoad();return '<div class="card muted">불러오는 중…</div>'}
  var q=(S.banQ||'').trim().toLowerCase(),f=q?l.filter(function(w){return String(w.word).toLowerCase().indexOf(q)>=0||String(w.note||'').toLowerCase().indexOf(q)>=0}):l;
  var per=10,pages=Math.max(1,Math.ceil(f.length/per));S.banPg=Math.min(Math.max(0,S.banPg||0),pages-1);var pg=S.banPg,rows=f.slice(pg*per,pg*per+per);
  var h='<div class="muted" style="margin:6px 0 10px;line-height:1.7">이 단어가 들어간 댓글은 자동 보류돼요(띄어쓰기·특수문자를 빼고 비교, 초성도 가능). 너무 자주 걸리는 단어는 빼고, 새로 보이는 표현은 더해 주세요. 바꾸면 바로 적용돼요. 전체 <b>'+l.length.toLocaleString('ko-KR')+'</b>개.</div>';
  h+='<div class="card"><div class="row"><input id="ban_w" placeholder="금칙어(2자 이상)" style="flex:1;min-width:160px"><input id="ban_n" placeholder="메모(선택)" style="flex:1;min-width:160px"><button class="btn sm" data-act="banadd">추가</button></div></div>';
  h+='<div class="card"><div class="row" style="margin-bottom:8px"><input id="ban_q" placeholder="금칙어 검색" value="'+esc(S.banQ||'')+'" style="flex:1;min-width:160px"><span class="muted">'+(q?f.length+'개 일치':'')+'</span></div>';
  h+='<table><tr><th style="width:60px">번호</th><th>금칙어</th><th>메모</th><th style="width:60px"></th></tr>'+(rows.length?rows.map(function(w,k){return '<tr><td class="muted">'+(pg*per+k+1)+'</td><td><b>'+esc(w.word)+'</b></td><td class="muted">'+esc(w.note||'')+'</td><td style="text-align:right"><button data-act="bandel" data-v="'+esc(w.word)+'" title="삭제" style="border:0;background:none;cursor:pointer;color:#b42318;font-weight:900;font-size:16px">×</button></td></tr>'}).join(''):'<tr><td colspan="4" class="muted">일치하는 금칙어가 없어요.</td></tr>')+'</table>';
  h+='<div class="row" style="justify-content:flex-end;align-items:center;margin-top:10px"><button class="btn sm sec" data-act="banpg" data-v="-1"'+(pg<=0?' disabled':'')+'>‹ 이전</button><span class="muted">'+(pg+1)+' / '+pages+'</span><button class="btn sm sec" data-act="banpg" data-v="1"'+(pg>=pages-1?' disabled':'')+'>다음 ›</button></div></div>';
  return h}
function admCrepPane(){if(S.cmRep===null)crepLoad();
  var KK={spam:'스팸·광고',inappropriate:'부적절한 내용',hate:'혐오 발언','false':'허위 정보',other:'기타'};
  var h='<div class="note" style="margin:10px 0;line-height:1.7">사고 상세의 <b>댓글</b>에 들어온 신고예요. 서로 다른 회원 <b>'+((S.stg&&S.stg.cfg&&S.stg.cfg.report_hide_n)||3)+'명</b>이 신고하면 자동으로 숨겨지고 화면에는 “신고가 누적되어 삭제된 댓글이에요”로 보여요. <b>문제 없음</b>을 누르면 복구되고 이후 자동 숨김에서 제외돼요. <b>삭제 확정</b>은 숨김을 유지해요. 신고자 정보는 화면에 보이지 않아요(Supabase 표 comment_reports).'+(S.cmRepErr?'<br><b style="color:#b42318">'+esc(S.cmRepErr)+'</b>':'')+'</div>';
   h+='<div class="tabs">'+[['auto','자동 보류(규칙)',(S.cmRev||[]).length],['open','신고 대기'],['kept','문제 없음 처리'],['removed','삭제 확정'],['all','신고 전체'],['words','금칙어 관리']].map(function(t){return '<button data-act="crepst" data-v="'+t[0]+'" class="'+(S.cmRepSt===t[0]?'on':'')+'">'+t[1]+(t[2]?' <i>'+t[2]+'</i>':'')+'</button>'}).join('')+'</div>';
  if(S.cmRepSt==='words')return h+admBanPane();
  if(S.cmRepSt==='auto')return h+admRevPane();
  var l=S.cmRep||[];if(!l.length)return h+'<div class="card muted">'+(S.cmRep===null?'불러오는 중…':'해당하는 신고가 없어요.')+'</div>';
  return h+l.map(function(r){var inc=(S.inc||[]).filter(function(i){return i.id===r.incident})[0];return '<div class="card" style="margin-top:10px"><div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap"><div><b>'+esc(r.nick||'회원')+'</b> <span class="muted">· '+esc(inc?nameOf(inc):r.incident)+' · '+esc(admKst(r.created_at))+'</span></div><span class="badge" style="background:'+(r.state==='ok'?'#1f7a4d':r.state==='hidden'?'#b42318':'#667085')+';color:#fff">'+(r.state==='ok'?'표시 중':r.state==='hidden'?'숨김':'작성자 삭제')+'</span></div>'
    +'<div style="margin:8px 0;padding:10px;background:#F7FAFB;border-radius:10px;white-space:pre-wrap;word-break:break-word">'+esc(r.body)+'</div>'
    +'<div class="muted" style="line-height:1.7">신고 <b>'+r.n_reports+'</b>명 · 유형: '+esc(String(r.kinds||'').split(',').map(function(k){return KK[k]||k}).join(', '))+' · 최근 '+esc(admKst(r.last_report))+'<br>사유: '+esc(r.reasons||'')+'</div>'
    +'<div style="display:flex;gap:8px;margin-top:10px;flex-wrap:wrap"><button class="btn sm sec" data-act="crepkeep" data-v="'+esc(r.comment_id)+'">문제 없음(복구)</button><button class="btn sm" style="background:#b42318" data-act="crepdel" data-v="'+esc(r.comment_id)+'">삭제 확정(숨김)</button><a class="btn sm sec" href="/?ui=test#/test/inc/'+encodeURIComponent(r.incident)+'" target="_blank" rel="noopener">사고 화면 ↗</a></div></div>'}).join('')}
/* ---------- 엑셀 내보내기 (운영자 전용, SheetJS를 필요할 때만 로드) ---------- */
function xlsxReady(cb){if(window.XLSX)return cb(window.XLSX);var s=document.createElement('script');s.src='https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js';s.onload=function(){cb(window.XLSX)};s.onerror=function(){S.msg='엑셀 모듈을 불러오지 못했어요. 잠시 뒤 다시 시도해 주세요.';render()};document.head.appendChild(s)}
function xlsxSave(name,sheet,rows){xlsxReady(function(X){var ws=X.utils.json_to_sheet(rows);var cols=Object.keys(rows[0]||{}).map(function(k){return {wch:Math.min(60,Math.max(10,k.length*2,rows.reduce(function(m,r){return Math.max(m,String(r[k]==null?'':r[k]).length)},0)+2))}});ws['!cols']=cols;var wb=X.utils.book_new();X.utils.book_append_sheet(wb,ws,sheet.slice(0,31));X.writeFile(wb,name)})}
function memXls(){var o=S.memOpen;if(!o||!o.rows||!o.rows.length){S.msg='내보낼 목록이 없어요.';render();return}
  var rows=o.rows.map(function(x){return {'회원':o.n||'회원','사고':admIncName(x.incident),'사고 ID':x.incident,'접수일':admKst(x.created_at),'연락처':x.contact_masked||'','현재 신청자 수':(S.pubN||{})[x.incident]==null?'':(S.pubN||{})[x.incident],'사고 화면':location.origin+'/?ui=test#/test/inc/'+encodeURIComponent(x.incident)}});
  xlsxSave('해킹닥터_참여신청_'+String(o.n||'회원').replace(/[\\/:*?"<>|]/g,'')+'_'+new Date(Date.now()+9*3600000).toISOString().slice(0,10)+'.xlsx','참여 신청',rows)}
function stgXls(id){var o=(S.stgOpenMap||{})[id];if(!o||!o.rows||!o.rows.length){S.msg='내보낼 목록이 없어요.';render();return}
  var rows=o.rows.map(function(r,k){return {'순번':k+1,'닉네임':r.nick||'','이메일':r.email||'','참여 신청일':admKstT(r.created_at),'구 화면 입력 연락처':(r.contact&&r.contact!==r.email?r.contact:''),'총 신청 수':r.applied_total||0,'회원 ID':r.user_id}});
  xlsxSave('해킹닥터_신청자_'+String(admIncName(id)).replace(/[\\/:*?"<>|]/g,'')+'_'+new Date(Date.now()+9*3600000).toISOString().slice(0,10)+'.xlsx','신청자',rows)}
function stgSorted(rows){var k=S.stgSort||'n',d=S.stgDir||-1;var hv=function(x,st){return (x.hist||{})[st]?Date.parse((x.hist||{})[st]):0};
 return rows.slice().sort(function(a,b){var va,vb;switch(k){case 'name':va=admIncName(a.incident);vb=admIncName(b.incident);return d*va.localeCompare(vb,'ko');case 'stage':va=STG.indexOf(a.stage||'접수');vb=STG.indexOf(b.stage||'접수');break;case 'n24':va=+a.n24||0;vb=+b.n24||0;break;case 'reached':va=hv(a,'모임 성립');vb=hv(b,'모임 성립');break;case 'deadline':va=a.deadline_at?Date.parse(a.deadline_at):0;vb=b.deadline_at?Date.parse(b.deadline_at):0;break;case 'first':va=a.opened_at?Date.parse(a.opened_at):0;vb=b.opened_at?Date.parse(b.opened_at):0;break;default:va=+a.n||0;vb=+b.n||0}return d*(va-vb)||String(a.incident).localeCompare(b.incident)})}
function stgTh(k,label,w){var on=(S.stgSort||'n')===k;return '<th'+(w?' style="width:'+w+'"':'')+'><button class="sortbtn'+(on?' on':'')+'" data-act="stgsort" data-k="'+k+'">'+label+(on?(S.stgDir===1?' ▲':' ▼'):' ⇅')+'</button></th>'}
function admStagePane(){
  if(S.stg===undefined)stgLoad();var g=S.stg;
  if(g&&g.err)return /function|schema cache|42883|PGRST202|does not exist/i.test(g.err)?'<div class="note" style="margin:10px 0;line-height:1.7"><b>서버 함수가 아직 없어요.</b> <code>tools/sql/incident_stage.sql</code>을 Supabase에서 한 번 실행하면 이 화면이 켜져요.</div>':'<div class="note">불러오지 못했어요: '+esc(g.err)+'</div>';
  if(!g)return '<div class="muted">불러오는 중…</div>';
  var cfg=g.cfg||{},gm=cfg.group_min||50,tot=g.rows.reduce(function(a,x){return a+(+x.n||0)},0);
  var h='<h2>참여 관리</h2><div class="muted" style="margin:0 0 10px;line-height:1.7">접수는 첫 신청과 함께 자동 시작, <b>모임 성립</b>은 '+gm+'명이 되는 순간 자동(마감 = +'+(cfg.deadline_days||7)+'일, 참여자에게 푸시). 조정 신청·진행·결과는 공식 통지를 받은 날 여기서 바꿔요(바꾸면 참여자에게 푸시). 날짜 칸을 누르면 고칠 수 있어요.'+(S.stgMsg?'<br><b style="color:'+(S.stgErr?'#b42318':'var(--teal2)')+'">'+esc(S.stgMsg)+'</b>':'')+'</div>';
  var gs=S.giStats||{};
  h+='<div class="kgrid">'+kpi('참여 신청',tot+'건',(gs.members!=null?'신청 회원 '+gs.members+'명':''))+kpi('참여 신청 사고',g.rows.length+'건','')+kpi('모임 성립 ('+gm+'명)',g.rows.filter(function(x){return x.stage&&x.stage!=='접수'}).length+'건','')+'</div>';
  if(!g.rows.length)return h+'<div class="card muted" style="margin-top:14px">아직 참여 신청이 없어요.</div>';
  var q=(S.stgQ||'').trim(),fs=S.stgF||'';
  var rows=g.rows.filter(function(x){if(fs&&(x.stage||'접수')!==fs)return false;if(q&&admIncName(x.incident).indexOf(q)<0&&String(x.incident).indexOf(q)<0)return false;return true});
  rows=stgSorted(rows);
  h+='<div class="row" style="margin:12px 0 8px;gap:8px;flex-wrap:wrap"><input id="stgq" placeholder="기관 검색" value="'+esc(q)+'" style="min-width:160px"><select id="stgf"><option value="">단계 전체</option>'+STG.map(function(k){return '<option value="'+k+'"'+(fs===k?' selected':'')+'>'+k+'</option>'}).join('')+'</select><span class="muted">'+rows.length+'건</span><button class="btn sm sec" style="margin-left:auto" data-act="stgreload">새로고침</button></div>';
  var dcell=function(id,k,at,extra){return '<td class="dc"><button class="tlink dc" data-act="stgdate" data-id="'+esc(id)+'" data-k="'+k+'" data-at="'+(at||'')+'" title="날짜 고치기">'+(at?esc(admKst(at)):'<span class="muted">-</span>')+'</button>'+(extra||'')+'</td>'};
  h+='<div class="card" style="padding:0"><div class="scroll"><table class="inct stgt"><thead><tr>'+stgTh('first','최초 신청','96px')+stgTh('name','기관')+stgTh('n','신청자','74px')+stgTh('n24','최근 24시간','86px')+stgTh('stage','단계','118px')+stgTh('reached','모임 성립','96px')+stgTh('deadline','마감','118px')+'<th style="width:96px">조정 신청</th><th style="width:96px">조정 진행</th><th style="width:96px">조정 결과</th><th>메모</th><th style="width:150px"></th></tr></thead><tbody>'
   +rows.map(function(x){var id=x.incident,hist=x.hist||{},cur=STG.indexOf(x.stage||'접수'),base=hist['모임 성립']||x.reached_at;
     var dp=function(k){var at=hist[k];if(!at||!base)return '';var n=Math.max(0,Math.floor((Date.parse(at)-Date.parse(base))/86400000));return '<div class="muted" style="font-size:11px">D+'+n+'</div>'};
     return '<tr data-id="'+esc(id)+'"'+(cur>0?' class="st'+cur+'"':'')+'><td style="white-space:nowrap">'+(x.opened_at?esc(admKst(x.opened_at)):'-')+'</td><td><b>'+esc(admIncName(id))+'</b><div class="muted" style="font-size:11px">'+esc(id)+'</div></td><td style="text-align:right"><b>'+(+x.n||0)+'</b><span class="muted">/'+gm+'</span></td><td style="text-align:right" title="최근 24시간 안에 들어온 신청">'+(+x.n24?'+'+x.n24:'')+'</td>'
      +'<td><select class="stgsel" data-id="'+esc(id)+'" data-act="stgchg">'+STG.map(function(k){return '<option value="'+k+'"'+((x.stage||'접수')===k?' selected':'')+'>'+k+'</option>'}).join('')+'</select></td>'
      +dcell(id,'모임 성립',hist['모임 성립']||x.reached_at)
      +'<td><input type="date" class="stgdl" data-id="'+esc(id)+'" data-act="stgdlchg" value="'+stgDateVal(x.deadline_at)+'" style="width:124px">'+(x.deadline_at?'<div class="muted" style="font-size:11px">'+dday(x.deadline_at)+'</div>':'')+'</td>'
      +dcell(id,'조정 신청',hist['조정 신청'],dp('조정 신청'))+dcell(id,'조정 진행',hist['조정 진행'],dp('조정 진행'))+dcell(id,'조정 결과',hist['조정 결과'],dp('조정 결과'))
      +'<td><input class="stgnote" data-id="'+esc(id)+'" maxlength="300" value="'+esc(x.note||'')+'" placeholder="메모" style="width:100%;min-width:140px"></td>'
      +'<td class="act" style="white-space:nowrap"><button class="btn sm sec" data-act="stglist" data-id="'+esc(id)+'">'+((S.stgOpenMap||{})[id]?'신청자 닫기':'신청자')+'</button> <button class="tlink" data-act="stgtest" data-id="'+esc(id)+'" title="모임 성립 푸시 테스트">🔔</button></td></tr>'}).join('')
   +'</tbody></table></div></div><div class="muted" style="margin-top:6px">단계·마감·메모는 바꾸면 바로 저장돼요(단계 변경은 확인 창이 떠요). 🔔은 그 사고 참여자에게 "모임 성립" 푸시를 보내는 테스트예요(최대 30분 뒤 발송, 즉시 보려면 GitHub Actions push → stage).</div>';
  Object.keys(S.stgOpenMap||{}).forEach(function(id){var o=S.stgOpenMap[id];if(!o)return;
    h+='<div class="card" style="margin-top:12px"><h3 style="margin:0 0 8px">'+esc(admIncName(id))+' 신청자</h3>'+(o.rows==null?'<div class="muted">불러오는 중…</div>':o.err?'<div class="note">'+esc(o.err)+'</div>':'<div class="scroll"><table class="inct"><thead><tr><th style="width:52px;white-space:nowrap">순번</th><th>닉네임</th><th>이메일</th><th>참여 신청일</th><th style="text-align:right">총 신청</th><th></th></tr></thead><tbody>'+o.rows.map(function(r,k){return '<tr><td class="muted">'+(k+1)+'</td><td><b>'+esc(r.nick||'(미부여)')+'</b> '+roleTag(r.user_id)+'</td><td>'+esc(r.email||'-')+(r.contact&&r.contact!==r.email?'<br><span class="muted">구 화면에서 입력한 연락처 '+esc(r.contact)+'</span>':'')+'</td><td style="white-space:nowrap">'+esc(admKstT(r.created_at))+'</td><td style="text-align:right">'+esc(String(r.applied_total||0))+'건</td><td class="act"><button class="btn sm sec" data-act="memmodal" data-uid="'+esc(r.user_id)+'">회원 보기</button></td></tr>'}).join('')+'</tbody></table></div><div class="muted" style="margin-top:6px;display:flex;gap:8px;align-items:center;flex-wrap:wrap"><span>'+o.rows.length+'명</span><button class="btn sm sec" data-act="stgxls" data-id="'+esc(id)+'">엑셀로 내보내기</button><button class="btn sm sec" data-act="stglist" data-id="'+esc(id)+'">닫기</button></div>')+'</div>'});
  return h}
function stgDone(msg,err){S.stgMsg=msg;S.stgErr=!!err;stgLoad();if(sb)sb.from('app_cfg').select('*').eq('id',1).maybeSingle().then(function(r){S.cfg=r.data||S.cfg;render()})}
document.addEventListener('click',function(e){
  var t=e.target.closest&&e.target.closest('[data-act]');if(!t)return;var a=t.getAttribute('data-act');
  if(a==='memtab'){e.stopImmediatePropagation();S.memTab=t.getAttribute('data-v')==='biz'?'biz':'all';render()}
  else if(a==='memgo'){e.stopImmediatePropagation();var q=document.getElementById('memq');S.memQ=q?q.value.trim().slice(0,40):'';['memProv','memGm','memRole'].forEach(function(k){var el=document.getElementById(k);if(el)S[k]=el.value});S.memPg=0;S.memOpen=null;memLoad()}
  else if(a==='mempg'){e.stopImmediatePropagation();S.memPg=Math.max(0,S.memPg+Number(t.getAttribute('data-v')||0));S.memOpen=null;memLoad()}
  else if(a==='memclose'){e.stopImmediatePropagation();S.memOpen=null;render()}
  else if(a==='stgsort'){e.stopImmediatePropagation();var sk=t.getAttribute('data-k');if((S.stgSort||'n')===sk)S.stgDir=-(S.stgDir||-1);else{S.stgSort=sk;S.stgDir=sk==='name'?1:-1}render()}
  else if(a==='stgreload'){e.stopImmediatePropagation();stgLoad()}
  else if(a==='stgtest'){e.stopImmediatePropagation();var tid=t.getAttribute('data-id');if(!sb||!confirm(admIncName(tid)+' 참여자에게 "모임 성립" 푸시를 보낼까요? (테스트)'))return;sb.rpc('stage_event_test',{p_incident:tid}).then(function(r){if(r.error){S.stgMsg='보내지 못했어요: '+String(r.error.message||'');S.stgErr=true}else{S.stgMsg='푸시 큐에 넣었어요. 최대 30분 안에 발송돼요(즉시: Actions push → stage).';S.stgErr=false}render()})}
  else if(a==='stglist'){e.stopImmediatePropagation();var id3=t.getAttribute('data-id');S.stgOpenMap=S.stgOpenMap||{};if(S.stgOpenMap[id3]){delete S.stgOpenMap[id3];render();return}S.stgOpenMap[id3]={id:id3,rows:null};render();
    sb.rpc('gi_admin_detail',{p_incident:id3}).then(function(r){var o=S.stgOpenMap[id3];if(!o)return;o.rows=r.error?[]:(r.data||[]);if(r.error)o.err=String(r.error.message||'오류');render()})}
  else if(a==='admgrant'){e.stopImmediatePropagation();var em=document.getElementById('adm_em').value.trim(),rl=document.getElementById('adm_role').value;if(!em)return;sb.rpc('admin_grant',{p_email:em,p_role:rl}).then(function(r){S.msg=r.error?String(r.error.message||'지정하지 못했어요'):'운영자로 지정했어요.';admLoadList()})}
  else if(a==='admrevoke'){e.stopImmediatePropagation();if(!confirm(t.getAttribute('data-v')+' 운영자 권한을 해제할까요?'))return;sb.rpc('admin_revoke',{p_email:t.getAttribute('data-v')}).then(function(r){S.msg=r.error?String(r.error.message||'해제하지 못했어요'):'해제했어요.';admLoadList()})}
  else if(a==='crepst'){e.stopImmediatePropagation();S.cmRepSt=t.getAttribute('data-v');if(S.cmRepSt!=='auto'&&S.cmRepSt!=='words')S.cmRep=null;render()}
  else if(a==='banadd'){e.stopImmediatePropagation();var bw=document.getElementById('ban_w').value.trim(),bn=document.getElementById('ban_n').value.trim();if(bw.length<2){S.msg='두 글자 이상 적어 주세요.';render();return}sb.rpc('ban_add',{p_word:bw,p_note:bn||null}).then(function(r){S.msg=r.error?String(r.error.message||'추가하지 못했어요'):'추가했어요.';banLoad()})}
  else if(a==='bandel'){e.stopImmediatePropagation();if(!confirm('"'+t.getAttribute('data-v')+'" 금칙어를 뺄까요?'))return;sb.rpc('ban_del',{p_word:t.getAttribute('data-v')}).then(function(){banLoad()})}
  else if(a==='crepkeep'||a==='crepdel'){e.stopImmediatePropagation();var act=a==='crepkeep'?'keep':'remove';if(act==='remove'&&!confirm('이 댓글을 삭제 확정(숨김 유지)할까요?'))return;sb.rpc('report_resolve',{p_comment:t.getAttribute('data-v'),p_action:act}).then(function(r){S.msg=r.error?String(r.error.message||'처리하지 못했어요'):(act==='keep'?'공개(복구)했어요.':'삭제 확정했어요.');S.cmRep=null;S.cmRev=null;render()})}
  else if(a==='memxls'){e.stopImmediatePropagation();memXls()}
  else if(a==='stgxls'){e.stopImmediatePropagation();stgXls(t.getAttribute('data-id'))}
  else if(a==='stgcfg'){e.stopImmediatePropagation();var mn=+document.getElementById('stg_min').value,dy=+document.getElementById('stg_days').value;if(!(mn>=2&&mn<=1000&&dy>=1&&dy<=90)){alert('인원 2~1000, 일수 1~90 범위로 넣어 주세요.');return}
    if(!confirm('모임 성립 '+mn+'명 · 마감 '+dy+'일로 저장할까요?'))return;S.stgMsg='저장 중…';S.stgErr=false;render();
    sb.from('app_cfg').update({group_min:mn,deadline_days:dy,report_hide_n:Math.max(1,+(document.getElementById('stg_rep')||{}).value||3),updated_at:new Date().toISOString()}).eq('id',1).select().then(function(r){if(r.error||!(r.data&&r.data.length))stgDone('설정을 저장하지 못했어요: '+String((r.error&&r.error.message)||'권한 없음'),true);else stgDone('운영 설정을 저장했어요.')})}
  else if(a==='memopen'){e.stopImmediatePropagation();e.preventDefault();var k=t.getAttribute('data-k')==='gm'?'gm':'rooms',u=t.getAttribute('data-u');S.memOpen={k:k,u:u,n:t.getAttribute('data-n'),rows:null};render();
    if(k==='gm'){sb.rpc('admin_gm_list',{p_user:u}).then(function(r){if(S.memOpen&&S.memOpen.u===u){S.memOpen.rows=r.error?[]:(r.data||[]);if(r.error)S.memOpen.err=String(r.error.message||'오류');render()}});sb.rpc('incident_public').then(function(r){if(r&&!r.error){var m={};(r.data||[]).forEach(function(x){m[x.incident]=+x.n||0});S.pubN=m;render()}})}
    else if(false)sb.from('posts').select('incident,created_at').eq('user_id',u).limit(500).then(function(r){if(!(S.memOpen&&S.memOpen.u===u))return;var by={};(r.data||[]).forEach(function(x){var o=by[x.incident]=by[x.incident]||{incident:x.incident,c:0,last:x.created_at};o.c++;if(x.created_at>o.last)o.last=x.created_at});S.memOpen.rows=Object.keys(by).map(function(i){return by[i]});if(r.error)S.memOpen.err=String(r.error.message||'오류');render()})}
},true);
document.addEventListener('keydown',function(e){if(e.key==='Enter'&&e.target&&e.target.id==='memq'){e.preventDefault();var b=document.querySelector('[data-act="memgo"]');if(b)b.click()}},true);
})();
