/* 해킹닥터 서비스워커: 화면 틀만 캐시하고 데이터는 항상 최신으로 받습니다. */
var V='hd-shell-v9',SHELL=['./','index.html','manifest.webmanifest','icon-192.png','icon-512.png','offline.html'];
self.addEventListener('install',function(e){e.waitUntil(caches.open(V).then(function(c){return c.addAll(SHELL)}).then(function(){return self.skipWaiting()}))});
self.addEventListener('activate',function(e){e.waitUntil(caches.keys().then(function(k){return Promise.all(k.filter(function(x){return x!==V}).map(function(x){return caches.delete(x)}))}).then(function(){return self.clients.claim()}))});
self.addEventListener('fetch',function(e){
  var r=e.request,u=new URL(r.url);
  if(r.method!=='GET'||u.origin!==location.origin)return;           /* 서버·로그인·외부 요청은 건드리지 않음 */
  if(/\.(json|xml)$/.test(u.pathname)){                              /* 사고 데이터: 네트워크 우선, 실패 시 마지막 사본 */
    e.respondWith(fetch(r).then(function(res){var c=res.clone();caches.open(V).then(function(h){h.put(r,c)});return res}).catch(function(){return caches.match(r)}));return}
  if(r.mode==='navigate'){                                           /* 페이지: 네트워크 우선, 오프라인이면 저장본 */
    e.respondWith(fetch(r).then(function(res){var c=res.clone();caches.open(V).then(function(h){h.put(r,c)});return res}).catch(function(){return caches.match(r).then(function(m){return m||caches.match('index.html')||caches.match('offline.html')})}));return}
  e.respondWith(caches.match(r).then(function(m){return m||fetch(r).then(function(res){if(res.ok&&/\.(png|svg|webmanifest)$/.test(u.pathname)){var c=res.clone();caches.open(V).then(function(h){h.put(r,c)})}return res})}));
});

/* ---- 폰 알림(웹 푸시) ---- 거래처·서비스 목록은 이 기기 안에서만 비교한다(서버로 보내지 않음). */
function kvOpen(){return new Promise(function(res,rej){var q=indexedDB.open('hd-push',1);q.onupgradeneeded=function(){q.result.createObjectStore('kv')};q.onsuccess=function(){res(q.result)};q.onerror=function(){rej(q.error)}})}
function kvGet(k){return kvOpen().then(function(d){return new Promise(function(res){var r=d.transaction('kv').objectStore('kv').get(k);r.onsuccess=function(){res(r.result)};r.onerror=function(){res(undefined)}})}).catch(function(){return undefined})}
function pnorm(s){return String(s||'').toLowerCase().replace(/[\s\(\)\[\]·\-_.]/g,'')}
function pshow(t,b,u,tag){return self.registration.showNotification(t,{body:b,tag:tag||'hd-new',renotify:true,icon:'icon-192.png',badge:'icon-192.png',data:{u:u||'#/'}})}
function pquiet(){return self.registration.showNotification('해킹닥터',{tag:'hd-quiet',silent:true}).then(function(){return self.registration.getNotifications({tag:'hd-quiet'})}).then(function(l){l.forEach(function(n){n.close()})})}
self.addEventListener('push',function(e){
  var p={};try{p=e.data?e.data.json():{}}catch(x){}
  e.waitUntil(Promise.all([kvGet('names'),kvGet('mode')]).then(function(r){
    if(p.k==='test')return pshow('해킹닥터 알림 테스트','알림이 잘 도착했어요.','#/notice','hd-test');
    /* 관리자 수동 알림: 전체(all) 또는 특정 사고 참여자만(incident, 기기 안 tapps로 거름). 문구는 서버에서 금액·결과 단어를 거른 것 */
    if(p.k==='manual'){return Promise.all([kvGet('tapps'),kvGet('tmute')]).then(function(t){var apps=t[0]||[],mute=t[1]||[],it=(p.items||[]).filter(function(m){if(m.tg==='incident')return m.inc&&apps.indexOf(m.inc)>=0&&mute.indexOf(m.inc)<0;return true});if(!it.length)return pquiet();var m=it[0];return pshow(m.t,m.b+(it.length>1?' (외 '+(it.length-1)+'건)':''),m.u||(m.inc?'#/inc/'+encodeURIComponent(m.inc):'#/notice'),'hd-manual-'+m.id)})}
    /* 새 화면(#/) 알림 3종 — 설정(tset)·내 신청(tapps)·관심 설정(twatch)은 기기 안 IndexedDB에만 있다 */
    if(p.k==='ready'||p.k==='stage'||p.k==='new'){
      return Promise.all([kvGet('tset'),kvGet('tapps'),kvGet('twatch'),kvGet('tmute')]).then(function(t){var ts=t[0]||null,apps=t[1]||[],watch=t[2]||[],mute=t[3]||[],items=(p.items||[]).filter(function(i){return mute.indexOf(i.id)<0}); /* 관심 없어요로 숨긴 사고는 알리지 않음 */
        if(p.k==='ready'){ if(!ts||ts.applyReady===false)return pquiet(); var w=items.filter(function(i){return watch.indexOf(i.id)>=0}),use=w.length?w:items; if(!use.length)return pquiet(); var o=use[0];
          return pshow(o.n+' 사고 내용이 확정됐어요 · 모임에 참여할 수 있어요'+(use.length>1?' 외 '+(use.length-1)+'건':''),'유출 항목이 확인됐어요 · 피해자 모임에 참여해 보세요','#/inc/'+encodeURIComponent(o.id),'hd-ready')}
        if(p.k==='stage'){ if(ts&&ts.status===false)return pquiet(); var mine=items.filter(function(i){return apps.indexOf(i.id)>=0}); if(!mine.length)return pquiet(); var m=mine[0],
            body=m.kind==='reached'?('법정 요건 50명이 모였어요.'+(m.dl?' 모임 집계는 '+m.dl+'에 마감돼요.':'')+' 모임 현황을 확인해 보세요'):(m.kind==='deadline'?'신청 마감일이 바뀌었어요. 진행 상황을 확인해 보세요':'진행 상황과 예상 일정을 확인해 보세요');
          return pshow(m.kind==='reached'?m.n+' 모임에 50명이 모였어요':m.n+' 모임 소식이 있어요'+(mine.length>1?' 외 '+(mine.length-1)+'건':''),body,'#/applied/'+encodeURIComponent(m.id),'hd-stage')}
        if(ts&&ts.newInc===false)return pquiet(); /* 새 화면에서 '사고 발생' 알림을 끈 기기 */
        { /* 새 화면만 쓰므로 모든 새 사고를 알린다(구 화면 거래처 필터는 쓰지 않음) */ var one2=items.length===1; if(!items.length)return pquiet();
          return pshow(one2?'새 해킹 사고: '+items[0].n:'새 해킹 사고 '+items.length+'건',(one2?'':items.slice(0,3).map(function(i){return i.n}).join(', ')+' · ')+'눌러서 유출 항목과 과거 유사 조정 사례를 확인하세요',one2?'#/inc/'+encodeURIComponent(items[0].id):'#/')}
        return legacyNew(r,items)})}
    return legacyNew(r,p.items||[]);
    function legacyNew(r,items){
    if(p.k==='upd')return kvGet('gnames').then(function(g){var gn=(g||[]).map(pnorm).filter(function(x){return x.length>=2}),it=(p.items||[]).filter(function(i){var n=pnorm(i.n);return n.length>=2&&gn.some(function(m){return n.indexOf(m)>=0||m.indexOf(n)>=0})});if(!it.length)return pquiet();return pshow('참여한 집단분쟁 새 소식: '+it[0].n+(it.length>1?' 외 '+(it.length-1)+'건':''),it[0].t||'공식 절차에 변동이 있어요.','#/','hd-upd')});
    var names=(r[0]||[]).map(pnorm).filter(function(x){return x.length>=2}),all=(r[1]||'mine')==='all';
    var use=all?items:items.filter(function(i){var n=pnorm(i.n);return n.length>=2&&names.some(function(m){return n.indexOf(m)>=0||m.indexOf(n)>=0})});
    if(!use.length)return pquiet();
    var one=use.length===1;
    return pshow(one?'새 해킹 사고: '+use[0].n:'새 해킹 사고 '+use.length+'건',(one?'':use.slice(0,3).map(function(i){return i.n}).join(', ')+' · ')+'눌러서 출처와 해야 할 일을 확인하세요.',one?'#/inc/'+encodeURIComponent(use[0].id):'#/')
    }
  }))
});
self.addEventListener('notificationclick',function(e){
  e.notification.close();var u=(e.notification.data&&e.notification.data.u)||'#/';if(u==='#home')u='#/';if(u.indexOf('#/test/')===0)u='#/'+u.slice(7); /* 옛 #/test/ 주소만 바꾼다(예전엔 모든 #/ 주소를 잘라 잘못 열렸음) */var full=new URL('./'+u,self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({type:'window',includeUncontrolled:true}).then(function(l){
    for(var i=0;i<l.length;i++){if(l[i].url.indexOf(self.registration.scope)===0){return l[i].focus().then(function(c){try{return c.navigate(full)}catch(x){}})}}
    return self.clients.openWindow(full)}))
});
