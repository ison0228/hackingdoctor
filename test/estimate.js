/* 해킹닥터 테스트 플로우 · 예상 보상액 추정 (v2 규칙 기반, 순수 함수)
   근거: 개인정보 분쟁조정 사례집 2022~2025의 해킹·대량유출 사례(data/test/past_cases.json).
   위원회의 금액 산정 방식을 그대로 따른다:
     ① 유출 항목 등급  T1 일반(성명·전화·이메일·주소·생년월일·성별·아이디·계좌번호)
                        T2 중요 정보 포함(학력·경력·직업·소득·차량·자격·이력서·사진·가족관계·건강·CI 등)
                        T3 고유식별정보 포함(주민등록번호·여권·운전면허번호·신분증 사본)
     ② 일반 항목 개수  2개 이하 / 3개 이상 (2025 Ⅵ-6)
     ③ 가중 사유        다크웹 공개·재발·통지 지연·규모 방대 → 상향 / 적극 사후조치·마스킹 → 하향 (사례의 factors로만 표시, 숫자는 사례값 그대로)
   estimateCompensation(incident, pastCases) → { max, min, typical, basis, confidence, tier, tierLabel, generalCount }
   - 매칭 사례가 0건이면 max = null (숫자를 만들어내지 않는다)
   - 브라우저(window.HDEstimate)와 Node(module.exports) 양쪽에서 동작 */
(function(root,f){if(typeof module==='object'&&module.exports)module.exports=f();else root.HDEstimate=f()})(this,function(){
 var T3=/주민\s*등록\s*번호|주민번호|여권|운전면허|면허번호|신분증|외국인등록/;
 var T2=/이력서|학력|경력|직업|소득|차량|자격|증명사진|사진|가족|건강|진료|병력|의료|처방|민감|장애|환자|CI\b|DI\b|연계정보|본인확인|인증 ?정보|카드번호|CVC|비밀번호 ?\(평문|평문 비밀번호|구매 ?내역|주문 ?내역|결제 ?내역|위치|체중/;
 var GEN=[/성명|이름/,/휴대전화|휴대폰|핸드폰|전화번호|연락처/,/이메일|전자우편|e-?mail/i,/주소|우편번호/,/생년월일|출생|나이/,/성별/,/아이디|ID\b|회원번호|고객번호/,/계좌/,/직원번호|사번/];
 var UNK=/확인 중|확인 필요|미공개|조사 중|파악 중/;
 function negStrip(text){text=String(text||'').replace(/\([^)]*(?:않|제외|미포함|없다|없음|미보유)[^)]*\)/g,' ');return text.split(/[.。]|\s*\/\s*/).filter(function(x){return !/않|제외|미포함|없다고|없음|미보유/.test(x)}).join('. ')}
 function tierOf(text){
  text=negStrip(text);
  var g=GEN.filter(function(r){return r.test(text)}).length;
  if(!text||(UNK.test(text)&&g===0&&!T3.test(text)&&!T2.test(text)))return {tier:'unknown',generalCount:0};
  if(T3.test(text))return {tier:'T3',generalCount:g};
  if(T2.test(text))return {tier:'T2',generalCount:g};
  if(g===0)return {tier:'unknown',generalCount:0};
  return {tier:'T1',generalCount:g}}
 var LABEL={T3:'고유식별정보 포함',T2:'중요 정보 포함',T1a:'일반 정보 3개 이상',T1b:'일반 정보 2개 이하',unknown:'유출 항목 확인 중'};
 function tierLabel(t,g){if(t==='T1')return g>=3?LABEL.T1a:LABEL.T1b;return LABEL[t]||LABEL.unknown}
 var RANK={T1:1,T2:2,T3:3};
 function bucket(n){n=Number(n);if(!(n>0))return null;if(n<100000)return 's';if(n<1000000)return 'm';return 'l'}
 function cTier(c){if(c.tier)return c.tier;return tierOf((c.leakedItems||[]).join(' ')).tier}
 function cGen(c){if(typeof c.generalCount==='number')return c.generalCount;return tierOf((c.leakedItems||[]).join(' ')).generalCount}
 function score(inc,c,nowYear){
  var s=0,it=inc.tier,ct=cTier(c);
  if(!RANK[it]||!RANK[ct])return 0;
  var d=Math.abs(RANK[it]-RANK[ct]);
  s+=d===0?4:(d===1?1.5:0);
  if(it==='T1'&&ct==='T1'){var ia=inc.generalCount>=3,ca=cGen(c)>=3;s+=ia===ca?1.5:0}
  var ib=bucket(inc.affected),cb=bucket(c.affected);
  if(ib&&cb)s+=ib===cb?1:0.3;else s+=0.5;
  if(c.year&&nowYear-c.year<=3)s+=1;
  if(c.type&&c.type!=='해킹')s-=1;
  return s}
 function estimateCompensation(incident,pastCases,opt){
  opt=opt||{};var nowYear=opt.year||new Date().getFullYear();
  var t=incident.tier?{tier:incident.tier,generalCount:incident.generalCount||0}:tierOf(incident.leaked||incident.leakedShort||incident.leakedSummary);
  var inc={tier:t.tier,generalCount:t.generalCount,affected:incident.affected!=null?incident.affected:incident.victims};
  var base={max:null,min:null,typical:null,basis:[],confidence:'low',tier:inc.tier,tierLabel:tierLabel(inc.tier,inc.generalCount),generalCount:inc.generalCount};
  if(inc.tier==='unknown')return base;
  var cs=(pastCases||[]).filter(function(c){return c&&Number(c.compensationPerPerson)>0});
  var scored=cs.map(function(c){return {c:c,s:score(inc,c,nowYear)}}).filter(function(x){return x.s>=4}).sort(function(a,b){return b.s-a.s||(b.c.year||0)-(a.c.year||0)||Number(b.c.compensationPerPerson)-Number(a.c.compensationPerPerson)});
  var top=scored.slice(0,3).map(function(x){return x.c});
  if(!top.length)return base;
  var vals=top.map(function(c){return Number(c.compensationPerPerson)}).sort(function(a,b){return a-b});
  var max=Math.ceil(Math.max.apply(null,vals)/10000)*10000,min=Math.floor(Math.min.apply(null,vals)/10000)*10000;
  var typical=vals[Math.floor((vals.length-1)/2)];
  var same=top.filter(function(c){return cTier(c)===inc.tier}).length;
  var recent=top.filter(function(c){return nowYear-(c.year||0)<=3}).length;
  var conf=(same>=2&&recent>=2)?'high':(same>=1?'mid':'low');
  return {max:max,min:min,typical:typical,basis:top,confidence:conf,tier:inc.tier,tierLabel:tierLabel(inc.tier,inc.generalCount),generalCount:inc.generalCount}}
 /* LLM 전환용 스텁 — 지금은 호출하지 않는다. 같은 시그니처를 유지한다. */
 function estimateCompensationLLM(incident,pastCases){throw new Error('estimateCompensationLLM: 아직 연결하지 않았어요 (USE_LLM=false)')}
 var USE_LLM=false;
 function estimate(incident,pastCases,opt){return USE_LLM?estimateCompensationLLM(incident,pastCases):estimateCompensation(incident,pastCases,opt)}
 function manwon(n){if(!(n>0))return null;return Math.ceil(n/10000)+'만원'}
 /* 하위 호환 */
 function sensitivityOf(text){var t=tierOf(text).tier;return t==='T3'?'high':t==='T2'?'mid':t==='T1'?'low':'unknown'}
 return {GEN:GEN,T2:T2,negStrip:negStrip,estimateCompensation:estimateCompensation,estimateCompensationLLM:estimateCompensationLLM,estimate:estimate,tierOf:tierOf,tierLabel:tierLabel,sensitivityOf:sensitivityOf,bucket:bucket,manwon:manwon,USE_LLM:USE_LLM};
});
