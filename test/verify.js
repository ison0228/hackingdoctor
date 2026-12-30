/* 해킹닥터 휴대폰 본인확인(드림시큐리티 mobile-ok 표준창) — 사이트 쪽. 서버 쪽은 tools/relay/app.
   흐름: /verify/start(회원 토큰) → 표준창 스크립트 로드 → MOBILEOK.process(client-info URL) → 팝업에서 인증 → 릴레이가 결과를 검증·저장 → /verify/status 로 확인 */
(function(){
var RELAY='https://relay.hackingdoctor365.co.kr';
var V={st:null,busy:false,after:null,ticket:null,loaded:''};
function sb(){return (window.HD&&HD.sb&&HD.sb())||null}
function T(){return (window.HDT&&HDT.state)||{}}
function token(){var s=sb();if(!s)return Promise.resolve('');return s.auth.getSession().then(function(r){return (r&&r.data&&r.data.session&&r.data.session.access_token)||''},function(){return ''})}
function toast(m){if(window.HD&&HD.toast)HD.toast(m)}
function render(){if(window.HD&&HD.render)HD.render()}
/* 상태 조회(my_verify) — 캐시 */
function load(force){var s=sb();if(!s||!(window.HD&&HD.S&&HD.S.user)){V.st={verified:false};return Promise.resolve(V.st)}if(V.st&&!force)return Promise.resolve(V.st);if(V.loading)return V.loading;V.loading=s.rpc('my_verify').then(function(r){V.st=(r&&!r.error&&r.data)||{verified:false};V.loading=null;return V.st},function(){V.loading=null;V.st=V.st||{verified:false};return V.st});return V.loading}
function verified(){return !!(V.st&&V.st.verified)}
function required(){var c=T().cfg||{};return !!c.verifyRequired}
function loadScript(url){return new Promise(function(ok,no){if(V.loaded===url&&window.MOBILEOK)return ok();var el=document.createElement('script');el.src=url;el.onload=function(){V.loaded=url;ok()};el.onerror=function(){no(new Error('script'))};document.head.appendChild(el)})}
/* 시작. opts.after = 끝나면 이어서 참여할 사고 id */
function start(opts){opts=opts||{};if(V.busy)return;if(!(window.HD&&HD.S&&HD.S.user)){if(HD.need)HD.need(location.hash||'#/');return}
 V.busy=true;V.after=opts.after||null;V.result=null;render();
 token().then(function(tk){if(!tk)throw new Error('login');return fetch(RELAY+'/verify/start',{method:'POST',headers:{Authorization:'Bearer '+tk}}).then(function(r){return r.json().then(function(j){if(!r.ok)throw new Error(j.error||'start');return j})})})
 .then(function(j){V.ticket=j.ticket;V.env=j.env;return loadScript(j.scriptUrl).then(function(){if(!window.MOBILEOK||!MOBILEOK.process)throw new Error('mok');window.hdMokResult=function(payload){V.payload=payload;poll(0)};MOBILEOK.process(j.clientInfoUrl,j.device||'WB','hdMokResult');V.busy=false;V.waiting=true;render();setTimeout(function(){if(V.waiting&&!V.polling)poll(0)},25000)})})
 .catch(function(e){V.busy=false;V.waiting=false;var k=String(e&&e.message||'');toast(k==='too_many'?'잠시 뒤 다시 시도해 주세요(시도 횟수 초과).':k==='login'?'다시 로그인한 뒤 눌러 주세요.':k==='script'?'본인확인 창을 불러오지 못했어요. 광고 차단 기능을 끄고 다시 시도해 주세요.':'본인확인을 시작하지 못했어요. 잠시 뒤 다시 시도해 주세요.');render()})}
/* 결과 확인: 릴레이에 최대 30초(1.5초 간격) 물어봄 */
function poll(n){if(!V.ticket)return;V.polling=true;token().then(function(tk){return fetch(RELAY+'/verify/status?t='+encodeURIComponent(V.ticket),{headers:{Authorization:'Bearer '+tk}}).then(function(r){return r.json()})}).then(function(j){
 if(j&&j.status==='ok'){V.polling=false;V.waiting=false;V.ticket=null;return load(true).then(function(){toast('본인확인이 끝났어요.');var a=V.after;V.after=null;render();if(a&&window.HDT&&HDT.afterVerify)HDT.afterVerify(a)})}
 if(j&&j.status==='fail'){V.polling=false;V.waiting=false;V.ticket=null;toast(j.error==='di_duplicate'?'이미 다른 계정에서 본인확인한 번호예요. 기존 계정으로 로그인해 주세요.':'본인확인을 완료하지 못했어요. 다시 시도해 주세요.');render();return}
 if(n<20)setTimeout(function(){poll(n+1)},1500);else{V.polling=false;V.waiting=false;V.ticket=null;toast('본인확인 결과를 아직 받지 못했어요. 잠시 뒤 마이페이지에서 확인해 주세요.');render()}
}).catch(function(){if(n<20)setTimeout(function(){poll(n+1)},1500);else{V.polling=false;V.waiting=false;render()}})}
/* 마이페이지 카드 */
function card(){var st=V.st||{},esc=function(x){return String(x==null?'':x).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})};
 if(st.verified)return '<div class="card tverc ok"><div class="tverh"><b>본인확인 완료</b><span class="tag ok">확인됨</span></div><div class="muted">'+esc(st.name||'')+' · '+esc(st.phone||'')+(st.age!=null?' · 만 '+esc(st.age)+'세':'')+(st.verified_at?' · '+esc(String(st.verified_at).slice(0,10)):'')+'</div><div class="muted" style="font-size:12px;margin-top:4px">번호가 바뀌었으면 <button type="button" class="tlink" data-t="verify">다시 확인</button></div></div>';
 return '<div class="card tverc"><div class="tverh"><b>휴대폰 본인확인</b>'+(required()?'<span class="tag warn">참여 전 필수</span>':'')+'</div><div class="muted">피해자 모임 참여 인원이 실제 인원과 같도록 성인 여부와 1인 1계정을 확인해요. 이름·휴대폰·생년월일은 암호화해 보관하고 화면에는 가려서 보여요.</div><button type="button" class="btn" data-t="verify" style="margin-top:10px"'+(V.busy||V.waiting?' disabled':'')+'>'+(V.busy?'준비 중…':V.waiting?'인증 창에서 진행 중…':'휴대폰으로 본인확인')+'</button></div>'}
document.addEventListener('click',function(e){var t=e.target.closest&&e.target.closest('[data-t="verify"]');if(!t)return;e.preventDefault();start({})},true);
window.HDV={start:start,load:load,verified:verified,required:required,card:card,state:V};
})();
