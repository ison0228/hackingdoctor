/* 해킹닥터 운영자 대시보드 — 회원·사고 통계 그래프 (외부 라이브러리 없이 SVG) */
(function(){
var C={s1:'#257de0',s2:'#f47230',s3:'#00b894',one:'#0E7C6B',grid:'#E3E9EC',ax:'#6B7280',ink:'#0B1F2A'};
function e(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
function n(v){return Number(v||0).toLocaleString('ko-KR')}
function nice(m){if(m<=0)return{max:4,step:1};var raw=m/4,p=Math.pow(10,Math.floor(Math.log10(raw))),f=raw/p,s=(f<=1?1:f<=2?2:f<=5?5:10)*p;s=Math.max(1,s);return{max:Math.ceil(m/s)*s,step:s}}
function vw(){return (window.innerWidth||1000)<760?360:640}
function rTop(x,y,w,h,r){r=Math.min(r,w/2,h);if(h<=0)return '';return 'M'+x+','+(y+h)+'V'+(y+r)+'Q'+x+','+y+' '+(x+r)+','+y+'H'+(x+w-r)+'Q'+(x+w)+','+y+' '+(x+w)+','+(y+r)+'V'+(y+h)+'Z'}
function legend(ser){if(ser.length<2)return '';return '<div class="vleg">'+ser.map(function(s){return '<span><i style="background:'+s.color+'"></i>'+e(s.name)+'</span>'}).join('')+'</div>'}
function table(head,rows){return '<details class="vtbl"><summary>표로 보기</summary><div class="scroll"><table><tr>'+head.map(function(h){return '<th>'+e(h)+'</th>'}).join('')+'</tr>'+rows.map(function(r){return '<tr>'+r.map(function(c,i){return '<td'+(i?' style="text-align:right"':'')+'>'+e(c)+'</td>'}).join('')+'</tr>'}).join('')+'</table></div></details>'}
/* 세로 막대(쌓기) — labels[], series[{name,color,vals}] */
function bars(labels,ser,o){o=o||{};var W=vw(),H=o.h||200,L=38,R=8,T=10,B=24,pw=W-L-R,ph=H-T-B,k=labels.length||1;
 var tot=labels.map(function(_,i){return ser.reduce(function(a,s){return a+(+s.vals[i]||0)},0)}),nm=nice(Math.max.apply(null,tot.concat([0]))),sc=ph/nm.max;
 var bw=pw/k,gap=Math.min(2,bw*.25),w=Math.max(1,bw-gap),g='';
 for(var v=0;v<=nm.max;v+=nm.step){var y=T+ph-v*sc;g+='<line x1="'+L+'" x2="'+(W-R)+'" y1="'+y+'" y2="'+y+'" stroke="'+C.grid+'"/><text x="'+(L-6)+'" y="'+(y+4)+'" text-anchor="end" font-size="11" fill="'+C.ax+'">'+n(v)+'</text>'}
 var every=Math.max(1,Math.ceil(k/(W<500?5:(o.ticks||8))));
 labels.forEach(function(lb,i){var x=L+i*bw+gap/2,y0=T+ph,tip=(o.tipL?o.tipL(lb):lb);
  var top=-1;ser.forEach(function(s,j){if(+s.vals[i]>0)top=j});
  ser.forEach(function(s,j){var v=+s.vals[i]||0;if(!v)return;var h=v*sc,y=y0-h;
   g+=j===top?'<path d="'+rTop(x,y,w,h,4)+'" fill="'+s.color+'"/>':'<rect x="'+x+'" y="'+(y+(j<top?2:0))+'" width="'+w+'" height="'+Math.max(0,h-(j<top?2:0))+'" fill="'+s.color+'"/>';y0=y});
  tip+=ser.length>1?ser.map(function(s){return '\n'+s.name+' '+n(s.vals[i])}).join('')+'\n합계 '+n(tot[i]):' · '+n(tot[i])+(o.unit||'');
  g+='<rect x="'+(L+i*bw)+'" y="'+T+'" width="'+bw+'" height="'+ph+'" fill="transparent" data-vtip="'+e(tip)+'"/>';
  if(i%every===0)g+='<text x="'+(L+i*bw+bw/2)+'" y="'+(H-6)+'" text-anchor="middle" font-size="11" fill="'+C.ax+'">'+e(o.fmt?o.fmt(lb):lb)+'</text>'});
 return legend(ser)+'<svg class="vsvg" viewBox="0 0 '+W+' '+H+'" role="img" aria-label="'+e(o.aria||'')+'">'+g+'</svg>'}
/* 꺾은선 */
function line(labels,vals,o){o=o||{};var W=vw(),H=o.h||200,L=38,R=10,T=12,B=24,pw=W-L-R,ph=H-T-B,k=labels.length;
 var mn=o.zero?0:Math.min.apply(null,vals),nm=nice(Math.max.apply(null,vals.concat([1]))),lo=o.zero?0:Math.max(0,Math.floor(mn/nm.step)*nm.step),sc=ph/((nm.max-lo)||1),g='';
 for(var v=lo;v<=nm.max;v+=nm.step){var y=T+ph-(v-lo)*sc;g+='<line x1="'+L+'" x2="'+(W-R)+'" y1="'+y+'" y2="'+y+'" stroke="'+C.grid+'"/><text x="'+(L-6)+'" y="'+(y+4)+'" text-anchor="end" font-size="11" fill="'+C.ax+'">'+n(v)+'</text>'}
 var X=function(i){return L+(k<2?pw/2:i*pw/(k-1))},Y=function(v){return T+ph-(v-lo)*sc};
 var d=vals.map(function(v,i){return (i?'L':'M')+X(i).toFixed(1)+','+Y(v).toFixed(1)}).join('');
 g+='<path d="'+d+'L'+X(k-1)+','+(T+ph)+'L'+X(0)+','+(T+ph)+'Z" fill="'+(o.color||C.one)+'" opacity=".08"/><path d="'+d+'" fill="none" stroke="'+(o.color||C.one)+'" stroke-width="2" stroke-linejoin="round"/>';
 g+='<circle cx="'+X(k-1)+'" cy="'+Y(vals[k-1])+'" r="4" fill="'+(o.color||C.one)+'" stroke="#fff" stroke-width="2"/><text x="'+(X(k-1)-6)+'" y="'+(Y(vals[k-1])-9)+'" text-anchor="end" font-size="12" font-weight="800" fill="'+C.ink+'">'+n(vals[k-1])+(o.unit||'')+'</text>';
 var every=Math.max(1,Math.ceil(k/(W<500?5:(o.ticks||8)))),sw=k<2?pw:pw/(k-1);
 labels.forEach(function(lb,i){g+='<rect x="'+(X(i)-sw/2)+'" y="'+T+'" width="'+sw+'" height="'+ph+'" fill="transparent" data-vtip="'+e((o.tipL?o.tipL(lb):lb)+' · '+n(vals[i])+(o.unit||''))+'" data-vx="'+X(i)+'"/>';
  if(i%every===0)g+='<text x="'+X(i)+'" y="'+(H-6)+'" text-anchor="middle" font-size="11" fill="'+C.ax+'">'+e(o.fmt?o.fmt(lb):lb)+'</text>'});
 return '<svg class="vsvg" viewBox="0 0 '+W+' '+H+'" role="img" aria-label="'+e(o.aria||'')+'">'+g+'</svg>'}
/* 여러 꺾은선 (null 은 끊김) — series[{name,color,vals}] */
function lines(labels,ser,o){o=o||{};var W=vw(),H=o.h||210,L=42,R=10,T=12,B=24,pw=W-L-R,ph=H-T-B,k=labels.length;
 var all=[];ser.forEach(function(s){s.vals.forEach(function(v){if(v!=null)all.push(+v)})});
 if(!all.length)return legend(ser)+'<div class="vempty">'+e(o.empty||'아직 기록이 없어요.')+'</div>';
 var nm=o.max?{max:o.max,step:o.max/4}:nice(Math.max.apply(null,all.concat([1]))),sc=ph/nm.max,g='';
 for(var v=0;v<=nm.max+1e-9;v+=nm.step){var y=T+ph-v*sc;g+='<line x1="'+L+'" x2="'+(W-R)+'" y1="'+y+'" y2="'+y+'" stroke="'+C.grid+'"/><text x="'+(L-6)+'" y="'+(y+4)+'" text-anchor="end" font-size="11" fill="'+C.ax+'">'+(o.pct?Math.round(v)+'%':n(v))+'</text>'}
 var X=function(i){return L+(k<2?pw/2:i*pw/(k-1))},Y=function(v){return T+ph-v*sc};
 ser.forEach(function(s){var d='',pen=false,last=-1;s.vals.forEach(function(v,i){if(v==null){pen=false;return}d+=(pen?'L':'M')+X(i).toFixed(1)+','+Y(+v).toFixed(1);pen=true;last=i});
  g+='<path d="'+d+'" fill="none" stroke="'+s.color+'" stroke-width="2" stroke-linejoin="round"/>';
  s.vals.forEach(function(v,i){if(v!=null&&(k<=31||i===last))g+='<circle cx="'+X(i)+'" cy="'+Y(+v)+'" r="'+(i===last?4:2.5)+'" fill="'+s.color+'" stroke="#fff" stroke-width="1.5"/>'})});
 var every=Math.max(1,Math.ceil(k/(W<500?5:(o.ticks||8)))),sw=k<2?pw:pw/(k-1),f=o.pct?function(v){return v==null?'-':(Math.round(v*10)/10)+'%'}:function(v){return v==null?'-':n(v)};
 labels.forEach(function(lb,i){g+='<rect x="'+(X(i)-sw/2)+'" y="'+T+'" width="'+sw+'" height="'+ph+'" fill="transparent" data-vtip="'+e((o.tipL?o.tipL(lb):lb)+ser.map(function(s){return '\n'+s.name+' '+f(s.vals[i])}).join(''))+'"/>';
  if(i%every===0)g+='<text x="'+X(i)+'" y="'+(H-6)+'" text-anchor="middle" font-size="11" fill="'+C.ax+'">'+e(o.fmt?o.fmt(lb):lb)+'</text>'});
 return legend(ser)+'<svg class="vsvg" viewBox="0 0 '+W+' '+H+'" role="img" aria-label="'+e(o.aria||'')+'">'+g+'</svg>'}
/* ===== 방문·성장 지표 (kpi_daily, 기업가치 보관용) ===== */
var KCOL=[['d','날짜'],['members_total','누적 회원'],['members_new','신규 가입'],['new_kakao','신규(카카오)'],['new_google','신규(구글)'],['new_other','신규(이메일·기타)'],['members_exit','탈퇴'],['dau','DAU(회원)'],['wau','WAU(회원)'],['mau','MAU(회원)'],['anon_uv','비회원 일 방문자'],['pageviews','페이지뷰'],['pageviews_member','페이지뷰(회원)'],['apps_new','참여 신청(신규)'],['apps_total','참여 신청(누적)'],['joiners_total','참여 회원(누적)'],['comments_new','댓글(신규)'],['push_subs','앱 알림 구독'],['verified_total','본인확인 회원(누적)'],['coh_d1','D1 대상'],['ret_d1','D1 재방문'],['coh_d7','D7 대상'],['ret_d7','D7 재방문'],['coh_d30','D30 대상'],['ret_d30','D30 재방문'],['final','확정']];
function kpiCsv(rows){var q=function(v){v=v==null?'':String(v);return /[",\n]/.test(v)?'"'+v.replace(/"/g,'""')+'"':v};
 return '\ufeff'+KCOL.map(function(c){return q(c[1])}).join(',')+'\n'+rows.map(function(r){return KCOL.map(function(c){return q(c[0]==='final'?(r.final?'확정':'오늘(진행 중)'):r[c[0]])}).join(',')}).join('\n')}
function growthSection(S){var rows=S.kpi,on=S.cfg&&S.cfg.visit_log,per=S.dperK||30;
 var h='<div class="vsec"><h2 style="margin:0">방문·성장 지표 <span class="muted" style="font-weight:400;font-size:13px">기업가치 보관용 · 매일 자동 저장</span></h2><div class="vchips">'+[[30,'최근 30일'],[90,'최근 90일'],[0,'전체']].map(function(x){return '<button class="vchip'+(x[0]===per?' on':'')+'" data-act="dperk" data-v="'+x[0]+'">'+x[1]+'</button>'}).join('')+'<button class="vchip" data-act="kpicsv"'+(rows&&rows.length?'':' disabled')+'>CSV 내려받기</button></div></div>';
 if(!on)h+='<div class="note">방문 집계가 <b>꺼져 있어요.</b> DAU·WAU·MAU·재방문율·페이지뷰는 개인정보처리방침에 \'서비스 이용 기록(방문 일자)\'을 반영·공지한 뒤 <a href="#sys">운영 설정</a>에서 켜면 그날부터 쌓여요. 가입·참여·댓글 같은 나머지 지표는 지금도 매일 저장돼요.</div>';
 if(rows===undefined||rows===null)return h+'<div class="card muted">불러오는 중…</div>';
 if(rows.err)return h+'<div class="card err">지표를 불러오지 못했어요: '+e(rows.err)+'</div>';
 var r=per?rows.slice(-per):rows,lb=r.map(function(x){return x.d}),last=rows[rows.length-1]||{},prev=rows.length>1?rows[rows.length-2]:{};
 var pct=function(a,b){return a!=null&&b>0?a/b*100:null},stick=r.map(function(x){return pct(x.dau,x.mau)});
 var avg=function(k){var v=r.map(function(x){return x[k]}).filter(function(v){return v!=null});return v.length?v.reduce(function(a,b){return a+ +b},0)/v.length:null};
 var rr=function(rk,ck){var a=0,b=0;r.forEach(function(x){if(x[rk]!=null&&x[ck]>0){a+=+x[rk];b+=+x[ck]}});return b?Math.round(a/b*1000)/10+'%':'-'};
 h+='<div class="kgrid">'
  +kp('DAU (어제)',prev.dau==null?'-':n(prev.dau)+'명','오늘 지금까지 '+(last.dau==null?'-':n(last.dau)+'명'))
  +kp('MAU (최근 30일)',last.mau==null?'-':n(last.mau)+'명','WAU '+(last.wau==null?'-':n(last.wau)+'명')+(last.mau==null?' · 집계 30일 뒤부터':''))
  +kp('고착도 DAU/MAU',last.mau?Math.round(last.dau/last.mau*100)+'%':'-','하루 평균 방문 회원 비율')
  +kp('재방문율 D1·D7·D30',rr('ret_d1','coh_d1')+' · '+rr('ret_d7','coh_d7')+' · '+rr('ret_d30','coh_d30'),'가입 n일 뒤 다시 온 회원 (기간 합산)')
  +kp('비회원 방문·페이지뷰 (일평균)',(avg('anon_uv')==null?'-':n(Math.round(avg('anon_uv'))))+' · '+(avg('pageviews')==null?'-':n(Math.round(avg('pageviews')))),'방문 집계를 켠 날부터')
  +kp('탈퇴',n(r.reduce(function(a,x){return a+(+x.members_exit||0)},0))+'명',(per?'최근 '+per+'일':'전체')+' · 누적 회원 '+n(last.members_total)+'명')+'</div>';
 h+='<div class="vgrid">'
  +card('활성 회원 DAU · WAU · MAU','로그인한 회원 기준',lines(lb,[{name:'DAU',color:C.s1,vals:r.map(function(x){return x.dau})},{name:'WAU',color:C.s2,vals:r.map(function(x){return x.wau})},{name:'MAU',color:C.s3,vals:r.map(function(x){return x.mau})}],{tipL:kd,fmt:md,empty:on?'오늘부터 쌓여요. 내일부터 선이 보여요.':'방문 집계가 꺼져 있어요.',aria:'DAU WAU MAU 추이'}))
  +card('고착도 DAU/MAU','높을수록 자주 오는 서비스',lines(lb,[{name:'DAU/MAU',color:C.one,vals:stick}],{pct:1,max:100,tipL:kd,fmt:md,empty:'MAU가 쌓이면 보여요.',aria:'고착도'}))
  +card('방문자 · 페이지뷰','비회원 방문자는 하루 단위로만 셈',lines(lb,[{name:'비회원 방문자',color:C.s1,vals:r.map(function(x){return x.final||x.anon_uv?x.anon_uv:null})},{name:'회원 방문자(DAU)',color:C.s2,vals:r.map(function(x){return x.dau})},{name:'페이지뷰',color:C.s3,vals:r.map(function(x){return x.pageviews})}],{tipL:kd,fmt:md,empty:on?'오늘부터 쌓여요.':'방문 집계가 꺼져 있어요.',aria:'방문자와 페이지뷰'}))
  +card('재방문율 (코호트)','그날 기준 1·7·30일 전 가입자 중 그날 다시 온 비율',lines(lb,[{name:'D1',color:C.s1,vals:r.map(function(x){return pct(x.ret_d1,x.coh_d1)})},{name:'D7',color:C.s2,vals:r.map(function(x){return pct(x.ret_d7,x.coh_d7)})},{name:'D30',color:C.s3,vals:r.map(function(x){return pct(x.ret_d30,x.coh_d30)})}],{pct:1,max:100,tipL:kd,fmt:md,empty:'가입 뒤 1일이 지난 회원이 생기면 보여요.',aria:'재방문율'}))
  +'</div>'+table(KCOL.slice(0,12).map(function(c){return c[1]}),r.slice().reverse().map(function(x){return KCOL.slice(0,12).map(function(c){return c[0]==='d'?x.d+(x.final?'':' (진행 중)'):(x[c[0]]==null?'-':n(x[c[0]]))})}));
 return h}

/* 가로 막대 — items[{label,n,href}] */
function hbar(items,o){o=o||{};if(!items.length)return '<div class="muted" style="padding:14px 0">'+e(o.empty||'아직 데이터가 없어요.')+'</div>';
 var mx=Math.max.apply(null,items.map(function(x){return x.n}).concat([1]));
 return '<div class="vhb">'+items.map(function(x){var p=Math.max(1.5,x.n/mx*100),lb=x.href?'<a href="'+e(x.href)+'" target="_blank" rel="noopener">'+e(x.label)+'</a>':e(x.label);
  return '<div class="vhr" data-vtip="'+e(x.label+' · '+n(x.n)+(o.unit||''))+'"><div class="vhl" title="'+e(x.label)+'">'+lb+'</div><div class="vht"><i style="width:'+p+'%;background:'+(x.color||o.color||C.one)+'"></i></div><div class="vhn">'+n(x.n)+(o.unit||'')+'</div></div>'}).join('')+'</div>'}
function card(title,sub,body){return '<div class="card vcard"><div class="vh"><h3>'+e(title)+'</h3>'+(sub?'<span class="muted">'+sub+'</span>':'')+'</div>'+body+'</div>'}
function chips(name,opts,cur){return '<div class="vchips">'+opts.map(function(x){return '<button class="vchip'+(String(x[0])===String(cur)?' on':'')+'" data-act="'+name+'" data-v="'+x[0]+'">'+e(x[1])+'</button>'}).join('')+'</div>'}
var md=function(d){var p=String(d).split('-');return (+p[1])+'/'+(+p[2])};
function kd(d){var p=String(d).split('-');return p[0]+'년 '+(+p[1])+'월 '+(+p[2])+'일'}

/* ===== 회원 통계 ===== */
function memberSection(S,incName){var per=S.dperM||30,d=S.dser&&S.dser[per];
 var h='<div class="vsec"><h2 style="margin:0">회원 통계</h2>'+chips('dperm',[[30,'최근 30일'],[90,'최근 90일'],[0,'전체']],per)+'</div>';
 if(!d)return h+'<div class="card muted">불러오는 중…</div>';
 if(d.err)return h+'<div class="card err">통계를 불러오지 못했어요: '+e(d.err)+'</div>';
 var days=d.days||[],lb=days.map(function(x){return x.d}),cum=[],acc=+d.base||0;
 days.forEach(function(x){acc+=(+x.kakao||0)+(+x.google||0)+(+x.other||0);cum.push(acc)});
 var sumN=days.reduce(function(a,x){return a+(+x.kakao||0)+(+x.google||0)+(+x.other||0)},0),sumA=days.reduce(function(a,x){return a+(+x.apps||0)},0),sumC=days.reduce(function(a,x){return a+(+x.cmts||0)},0);
 var pl=per?'최근 '+per+'일':'전체 기간';
 h+='<div class="kgrid">'
  +kp('누적 회원',n(acc)+'명',pl+' 신규 '+n(sumN)+'명')
  +kp('참여 신청',n(sumA)+'건',pl+' · 참여한 회원 누적 '+n(d.joiners)+'명')
  +kp('댓글',n(sumC)+'개',pl+' · 삭제 제외')
  +kp('앱 알림 구독',n(d.push)+'개','브라우저·기기 기준')+'</div>';
 var tl={tipL:kd,fmt:md};
 h+='<div class="vgrid">'
  +card('누적 회원 수','일 단위',line(lb,cum,{unit:'명',tipL:kd,fmt:md,aria:'누적 회원 수 추이'})+table(['날짜','누적 회원'],lb.map(function(x,i){return [x,n(cum[i])]}).reverse()))
  +card('일별 신규 가입','가입 경로별',bars(lb,[{name:'카카오',color:C.s1,vals:days.map(function(x){return x.kakao})},{name:'구글',color:C.s2,vals:days.map(function(x){return x.google})},{name:'이메일·기타',color:C.s3,vals:days.map(function(x){return x.other})}],{tipL:kd,fmt:md,aria:'일별 신규 가입'})+table(['날짜','카카오','구글','이메일·기타'],days.map(function(x){return [x.d,n(x.kakao),n(x.google),n(x.other)]}).reverse()))
  +card('일별 참여 신청','피해자 모임 참여',bars(lb,[{name:'참여 신청',color:C.one,vals:days.map(function(x){return x.apps})}],{unit:'건',tipL:kd,fmt:md,aria:'일별 참여 신청'})+table(['날짜','참여 신청'],days.map(function(x){return [x.d,n(x.apps)]}).reverse()))
  +card('일별 댓글','삭제 제외',bars(lb,[{name:'댓글',color:C.one,vals:days.map(function(x){return x.cmts})}],{unit:'개',tipL:kd,fmt:md,aria:'일별 댓글'})+table(['날짜','댓글'],days.map(function(x){return [x.d,n(x.cmts)]}).reverse()))
  +card('참여 신청 많은 사고','상위 10건 · 전체 기간',hbar((d.topApps||[]).map(function(x){return {label:incName(x.incident),n:+x.n,href:'/#/inc/'+x.incident}}),{unit:'명'}))
  +card('본인확인 회원','성별·연령대 (PASS 연동 후 집계)',verifyBlock(d.verify||{}))
  +'</div>';
 return h}
function verifyBlock(v){if(!(+v.total))return '<div class="muted" style="padding:14px 0">아직 본인확인한 회원이 없어요. PASS 연동 후 채워져요.</div>';
 var g=v.gender||{},a=v.age||{},GL={M:'남성',F:'여성',m:'남성',f:'여성','1':'남성','2':'여성'};
 var gi=Object.keys(g).map(function(k){return {label:GL[k]||k,n:+g[k]}}).sort(function(x,y){return y.n-x.n});
 var order=['10대','20대','30대','40대','50대','60대','미상'],ai=order.filter(function(k){return a[k]}).map(function(k){return {label:k==='60대'?'60대 이상':k==='10대'?'10대 이하':k,n:+a[k]}});
 return '<div class="muted" style="margin-bottom:6px">총 '+n(v.total)+'명</div><div class="vsub">성별</div>'+hbar(gi,{unit:'명'})+'<div class="vsub">연령대</div>'+hbar(ai,{unit:'명'})}
function kp(l,v,s){return '<div class="card kpi"><div class="muted">'+e(l)+'</div><div class="kv">'+v+'</div><div class="muted">'+e(s)+'</div></div>'}

/* ===== 사고 통계 (data.json) ===== */
var SECM={'공공기관':'공공','정보통신':'IT','커머스':'이커머스','비영리단체':'비영리','식음료':'식품','의료기기':'의료','의료 AI':'의료','관광':'여행'};
function secNorm(v){var s=String(v||'').split('·')[0].replace(/\(.*$/,'').trim();return SECM[s]||s||'미분류'}
function incSection(S){var per=S.dperI||'12';
 var inc=(S.inc||[]).filter(function(i){return i&&i.id&&i.name&&!i.dupOf}),now=new Date(Date.now()+9*3600000),ym=now.toISOString().slice(0,7);
 var h='<div class="vsec"><h2 style="margin:0">사고 통계</h2>'+chips('dperi',[['12','최근 12개월'],['36','최근 36개월'],['all','연도별 전체']],per)+'</div>';
 var lb=[],cnt={},ok={},pend={};
 if(per==='all'){var ys=inc.map(function(i){return +(String(i.date||'').slice(0,4))}).filter(function(y){return y>1990});var y0=Math.min.apply(null,ys),y1=+ym.slice(0,4);for(var y=y0;y<=y1;y++)lb.push(String(y))}
 else{var m=+per,yy=+ym.slice(0,4),mm=+ym.slice(5,7);for(var j=m-1;j>=0;j--){var t=new Date(Date.UTC(yy,mm-1-j,1));lb.push(t.toISOString().slice(0,7))}}
 var key=per==='all'?function(d){return String(d).slice(0,4)}:function(d){return String(d).slice(0,7)};
 var inRange=0;inc.forEach(function(i){var k=key(i.date||'');if(lb.indexOf(k)<0)return;inRange++;(i.status==='공식 확인'?ok:pend)[k]=((i.status==='공식 확인'?ok:pend)[k]||0)+1});
 var withV=inc.filter(function(i){return +i.victims>0}),vSum=withV.reduce(function(a,i){return a+(+i.victims)},0);
 var thisM=inc.filter(function(i){return String(i.date||'').slice(0,7)===ym}).length;
 h+='<div class="kgrid">'+kp('전체 사고',n(inc.length)+'건','공식 확인 '+n(inc.filter(function(i){return i.status==='공식 확인'}).length)+' · 확인 중 '+n(inc.filter(function(i){return i.status!=='공식 확인'}).length))
  +kp('이번 달 알려진 사고',n(thisM)+'건',ym.replace('-','년 ')+'월')
  +kp('피해 규모 공개 사고',n(withV.length)+'건','전체의 '+(inc.length?Math.round(withV.length/inc.length*100):0)+'% · 나머지는 수치 미공개')
  +kp('이 기간 사고',n(inRange)+'건',per==='all'?'연도별 전체':'최근 '+per+'개월')+'</div>';
 var fm=per==='all'?function(x){return x}:function(x){var p=x.split('-');return p[1]==='01'||x===lb[0]?p[0].slice(2)+'.'+(+p[1]):(+p[1])+'월'};
 var tm=per==='all'?function(x){return x+'년'}:function(x){var p=x.split('-');return p[0]+'년 '+(+p[1])+'월'};
 var secMap={};inc.forEach(function(i){var s=secNorm(i.sector);secMap[s]=(secMap[s]||0)+1});
 var secs=Object.keys(secMap).map(function(k){return {label:k,n:secMap[k]}}).sort(function(a,b){return b.n-a.n||a.label.localeCompare(b.label)}),top=secs.slice(0,12),rest=secs.slice(12).reduce(function(a,x){return a+x.n},0);if(rest)top.push({label:'그 밖의 업종',n:rest,color:'#9CA3AF'});
 var BK=[['공개되지 않음',function(v){return !(v>0)}],['1만 미만',function(v){return v>0&&v<1e4}],['1만~10만',function(v){return v>=1e4&&v<1e5}],['10만~100만',function(v){return v>=1e5&&v<1e6}],['100만 이상',function(v){return v>=1e6}]];
 var vb=BK.map(function(b){return {label:b[0],n:inc.filter(function(i){return b[1](+i.victims)}).length,color:b[0]==='공개되지 않음'?'#9CA3AF':null}});
 var vw=(S.dser&&S.dser[S.dperM||30]&&S.dser[S.dperM||30].topViews)||[];
 var nameOf=function(id){for(var k=0;k<inc.length;k++)if(inc[k].id===id)return inc[k].name;return id};
 h+='<div class="vgrid">'
  +card(per==='all'?'연도별 알려진 사고':'월별 알려진 사고','최초 공개일 기준',bars(lb,[{name:'공식 확인',color:C.s1,vals:lb.map(function(k){return ok[k]||0})},{name:'확인 중',color:C.s2,vals:lb.map(function(k){return pend[k]||0})}],{tipL:tm,fmt:fm,ticks:per==='36'?12:13,aria:'기간별 알려진 사고 수'})+table(['기간','공식 확인','확인 중'],lb.map(function(k){return [tm(k),n(ok[k]||0),n(pend[k]||0)]}).reverse()))
  +card('업종별 사고','전체 기간 · 상위 12개 업종',hbar(top,{unit:'건'}))
  +card('피해 규모 구간','전체 기간 · 기관·언론이 밝힌 수치',hbar(vb,{unit:'건'}))
  +card('조회 많은 사고','상위 10건 · 누적 조회',hbar(vw.map(function(x){return {label:nameOf(x.incident),n:+x.n,href:'/#/inc/'+x.incident}}),{unit:'회'}))
  +'</div>';
 return h}

function loadKpi(S,sb,render,force){if(!sb)return;if(S.kpi!==undefined&&!force)return;S.kpi=null;sb.rpc('admin_kpi_daily',{p_from:null}).then(function(r){S.kpi=r.error?{err:String(r.error.message||'오류')}:(r.data||[]);render()})}
function load(S,sb,render,per){if(!sb)return;S.dser=S.dser||{};if(S.dser[per]&&!S.dser[per].err)return;S.dser[per]={loading:1};
 sb.rpc('admin_dash_series',{p_days:per}).then(function(r){S.dser[per]=r.error?{err:String(r.error.message||'오류')}:(r.data||{});render()})}

/* 말풍선 */
var tip;function tipEl(){if(!tip){tip=document.createElement('div');tip.className='vtip';tip.setAttribute('role','status');document.body.appendChild(tip)}return tip}
function show(t,x,y){var el=tipEl();el.textContent=t;el.style.display='block';var w=el.offsetWidth,hh=el.offsetHeight,X=Math.min(window.innerWidth-w-8,Math.max(8,x+14)),Y=y-hh-12<8?y+16:y-hh-12;el.style.left=X+'px';el.style.top=Y+'px'}
var hot=null;
document.addEventListener('mousemove',function(ev){var t=ev.target.closest&&ev.target.closest('[data-vtip]');if(hot&&hot!==t){hot.classList.remove('vhot');hot=null}if(!t){if(tip)tip.style.display='none';return}hot=t;t.classList.add('vhot');show(t.getAttribute('data-vtip'),ev.clientX,ev.clientY)});
document.addEventListener('click',function(ev){var t=ev.target.closest&&ev.target.closest('[data-vtip]');if(t&&!ev.target.closest('a'))show(t.getAttribute('data-vtip'),ev.clientX,ev.clientY);else if(tip)tip.style.display='none'});
window.addEventListener('scroll',function(){if(tip)tip.style.display='none'},{passive:true});

window.HDCharts={memberSection:memberSection,incSection:incSection,growthSection:growthSection,load:load,loadKpi:loadKpi,kpiCsv:kpiCsv};
})();
