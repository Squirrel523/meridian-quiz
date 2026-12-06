'use strict';
const Quiz=(()=>{
const D=typeof DATA!=='undefined'?DATA:require('./data.js');
const M=D.meridians;
const shuffle=a=>{let b=[...a];for(let i=b.length-1;i>0;i--){let j=Math.floor(Math.random()*(i+1));[b[i],b[j]]=[b[j],b[i]];}return b;};
const take=(a,n)=>shuffle(a).slice(0,n);
const pick=a=>a[Math.floor(Math.random()*a.length)];
const get=(m,i)=>M[m-1].cards[i-1];
const title=i=>i<=20?M[i-1].name+'｜循行排序':({21:'經脈 → 循行字卡',22:'循行字卡 → 經脈',23:'解剖部位辨識',24:'經脈循行配合',25:'相似循行比較'})[i];
const norm=s=>s.replace(/[\p{P}\p{Z}\s]/gu,'').replaceAll('于','於').replaceAll('裏','裡').replaceAll('脣','唇').replaceAll('俠','挾').replaceAll('沖','衝');
function near(a,b){a=norm(a);b=norm(b);if(a===b)return true; if(Math.min(a.length,b.length)>=3&&(a.includes(b)||b.includes(a)))return true; if(Math.min(a.length,b.length)<4)return false;let A=new Set(Array.from({length:a.length-1},(_,i)=>a.slice(i,i+2))),B=new Set(Array.from({length:b.length-1},(_,i)=>b.slice(i,i+2)));let hit=[...A].filter(x=>B.has(x)).length;return 2*hit/(A.size+B.size)>=.62;}
const pool=M.flatMap(m=>m.diagnostic.map(i=>({m:m.id,i,text:get(m.id,i)})));
const compatible=(a,b)=>a.m!==b.m&&!near(a.text,b.text)&&!M[a.m-1].cards.some(t=>near(t,b.text))&&!M[b.m-1].cards.some(t=>near(t,a.text));
function independent(n,first){let a=first?[first]:[pick(pool)];for(const b of shuffle(pool)){if(a.every(x=>compatible(x,b)))a.push(b);if(a.length===n)return a;}return null;}
function multi(q,correct,others,ex,quote){return {kind:'choice',q,quote,options:shuffle([correct,...others]),answer:correct,ex};}
function pairText(m,ii){return (Array.isArray(ii)?ii:[ii]).map(i=>get(m,i)).join(' ／ ');}
function generate(i){
 if(i<=20){const m=M[i-1];return {kind:'sort',q:'請依 Word 原文順序排列全部字卡',cards:m.cards.map((text,j)=>({id:j,text})),ex:m.name+'｜原文循行順序'};}
 if(i===21||i===22||i===24){let a;for(let k=0;k<100&&!a;k++)a=independent(4);if(!a)throw Error('找不到足夠可區分的字卡');const x=a[0];
 if(i===21)return multi('依題庫原文，下列哪張字卡屬於'+M[x.m-1].name+'？',x.text,a.slice(1).map(y=>y.text),a.map(y=>M[y.m-1].name+'：'+y.text));
 if(i===22)return multi('依題庫原文，下列字卡屬於哪條經脈？',M[x.m-1].name,a.slice(1).map(y=>M[y.m-1].name),[M[x.m-1].name+'：'+x.text],x.text);
 return {kind:'match',q:'請將四條經脈與相應循行字卡一對一配合',pairs:shuffle(a.map(y=>({left:M[y.m-1].name,right:y.text}))),note:'依題庫原文配對。'};
 }
 if(i===23){let neg=Math.random()<.5;const loc=pick(D.anatomy.filter(x=>neg?x.yes.length>=3:x.yes.length>=1&&x.no.length>=3));const yes=neg?take(loc.yes,3):[pick(loc.yes)];const no=take(loc.no,neg?1:3);const answer=neg?M[no[0]-1].name:M[yes[0][0]-1].name;const opts=[...yes.map(y=>M[y[0]-1].name),...no.map(n=>M[n-1].name)];return multi('依本題庫所載循行（含分支），下列何經'+(neg?'未明文記載經過':'明文記載經過')+'「'+loc.site+'」？',answer,opts.filter(x=>x!==answer),[...yes.map(y=>M[y[0]-1].name+'：'+get(y[0],y[1])),...no.map(n=>M[n-1].name+'：本題庫未明文記載此部位。'),'未記載不等同於解剖上絕對不經過。']);}
 if(i===25){const g=pick(D.comparisons);return {kind:'match',q:g.title,pairs:shuffle(g.pairs.map(([m,ii])=>({left:pairText(m,ii),right:M[m-1].name}))),note:'請辨識每張字卡所屬經脈。／ 分隔相鄰原文字卡。'};}
 throw Error('Unknown page '+i);
}
return {D,M,shuffle,take,pick,title,generate,near,compatible,pool};})();
if(typeof module!=='undefined')module.exports=Quiz;
if(typeof document!=='undefined')(()=>{
const $=s=>document.querySelector(s), root=$('#app');
const raw=new URLSearchParams(location.search).get('q');const fixed=/^(?:[1-9]|1[0-9]|2[0-5])$/.test(raw||'')?Number(raw):0;
let queue=[],index=0,question=null,mode=0,locked=false,score=0,selected=null,available=[],ordered=[],answers=[],choices=[],dragged=null;
const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;};
const btn=(text,action,cls='secondary')=>{const b=el('button',cls,text);b.type='button';b.addEventListener('click',action);return b;};
function clear(){root.replaceChildren();}
function add(tag,cls,text,parent=root){let n=el(tag,cls,text);parent.append(n);return n;}
function start(qs){queue=qs;index=0;score=0;load();}
function home(){clear();add('p','eyebrow','MERIDIAN PATHWAY QUIZ');add('h1','','經脈循行測驗');add('p','muted','選擇一個分類，或進入混合練習。');const controls=add('div','panel');const select=add('select','',undefined,controls);select.setAttribute('aria-label','測驗類別');for(let i=0;i<=25;i++){const o=el('option','',i?`${String(i).padStart(2,'0')} · ${Quiz.title(i)}`:'全部 25 類混合練習');o.value=i;select.append(o);}const count=add('select','',undefined,controls);count.setAttribute('aria-label','混合測驗題數');for(const n of [5,10,15,20,25]){let o=el('option','',n+' 類／題');o.value=n;count.append(o);}count.value=25;select.onchange=()=>{count.disabled=select.value!=='0';};controls.append(btn('開始測驗',()=>{let i=+select.value;start(i?[i]:Quiz.take(Array.from({length:25},(_,j)=>j+1),+count.value));},'primary'));add('p','muted','排序題包含整條經脈的所有字卡，混合模式較適合分段練習。');}
function load(){mode=queue[index];question=Quiz.generate(mode);locked=false;selected=null;ordered=[];available=question.kind==='sort'?Quiz.shuffle(question.cards.map(c=>c.id)):[];if(available.length>1&&available.every((x,i)=>x===i))[available[0],available[1]]=[available[1],available[0]];answers=question.kind==='match'?question.pairs.map(()=> ''):[];choices=question.kind==='match'?Quiz.shuffle(question.pairs.map(p=>p.right)):[];render();}
function render(){clear();add('div','eyebrow',`${String(mode).padStart(2,'0')} · ${question.kind==='sort'?'ARRANGE IN ORDER':question.kind==='match'?'MATCHING':'SINGLE CHOICE'}${queue.length>1?`　${index+1}/${queue.length}`:''}`);add('h1','',Quiz.title(mode));add('p','prompt',question.q);if(question.quote)add('div','quote',question.quote);if(question.note)add('p','muted',question.note);
 if(question.kind==='sort')renderSort();else if(question.kind==='choice')renderChoice();else renderMatch();
 const bar=add('div','actions');if(!locked){bar.append(btn('重置作答',()=>{selected=null;answers=answers.map(()=> '');if(question.kind==='sort'){available=Quiz.shuffle(question.cards.map(c=>c.id));ordered=[];}render();}));const c=btn('確認答案',submit,'primary');c.id='check';c.disabled=!ready();bar.append(c);}else{renderFeedback();bar.append(btn('重新抽題',()=>{if(queue.length>1){score-=isCorrect()?1:0;}load();}));if(queue.length>1)bar.append(btn(index===queue.length-1?'查看成績':'下一題',()=>{index++;if(index>=queue.length)finish();else load();},'primary'));}
 if(!fixed)root.append(btn('返回分類選單',home,'link'));}
function ready(){return question.kind==='sort'?ordered.length===question.cards.length:question.kind==='choice'?selected!==null:answers.every(Boolean)&&new Set(answers).size===answers.length;}
function refreshCheck(){const c=$('#check');if(c)c.disabled=!ready();}
function renderChoice(){const list=add('div','choices');question.options.forEach((s,i)=>{const b=btn(String.fromCharCode(65+i)+'. '+s,()=>{selected=s;render();},'choice');b.setAttribute('aria-pressed',String(s===selected));if(s===selected)b.classList.add('selected');if(locked){b.disabled=true;if(s===question.answer){b.classList.add('correct');b.textContent+='　✓';}else if(s===selected){b.classList.add('wrong');b.textContent+='　×';}}list.append(b);});}
function renderMatch(){const list=add('div','choices');question.pairs.forEach((p,i)=>{let box=add('div','match',undefined,list);let l=add('label','',p.left,box);let s=add('select','',undefined,box);s.id='match'+i;l.htmlFor=s.id;let empty=el('option','','請選擇');empty.value='';s.append(empty);for(let c of choices){let o=el('option','',c);o.value=c;o.disabled=answers.includes(c)&&answers[i]!==c;s.append(o);}s.value=answers[i];s.disabled=locked;s.onchange=()=>{answers[i]=s.value;document.querySelectorAll('.match select').forEach((sel,j)=>{for(const o of sel.options)o.disabled=!!o.value&&answers.includes(o.value)&&answers[j]!==o.value;});refreshCheck();};if(locked){box.classList.add(answers[i]===p.right?'correct':'wrong');add('div','muted',answers[i]===p.right?'✓ 正確':'× 正解：'+p.right,box);}});}
function transfer(id,to,pos){let a=to==='ordered'?ordered:available,b=to==='ordered'?available:ordered;let old=a.indexOf(id);if(old>=0){a.splice(old,1);if(pos!==undefined&&old<pos)pos--;}else{let k=b.indexOf(id);if(k<0)return;b.splice(k,1);}a.splice(pos===undefined?a.length:Math.max(0,pos),0,id);renderSort(true);refreshCheck();}
function move(i,delta){let j=i+delta;if(j<0||j>=ordered.length)return;[ordered[i],ordered[j]]=[ordered[j],ordered[i]];renderSort(true);}
function renderSort(replace=false){const old=$('#sortArea');const scrolls=old?[...old.querySelectorAll('.stack')].map(x=>x.scrollTop):[0,0];const area=el('div','sort-area');area.id='sortArea';const note=add('p','muted','點擊待排字卡依序加入；已排字卡可用 ↑ ↓ 調整，或點字卡退回。電腦亦可拖曳。',area);const grid=add('div','sort-grid',undefined,area);
 for(const [name,ids] of [['ordered',ordered],['available',available]]){let panel=add('section','sort-panel',undefined,grid);add('h2','',name==='ordered'?`已排列 ${ordered.length} / ${question.cards.length}`:`待排列 ${available.length}`,panel);let stack=add('div','stack',undefined,panel);stack.setAttribute('aria-label',name==='ordered'?'已排列字卡':'待排列字卡');if(!ids.length)add('p','empty',name==='ordered'?'從下方選取第一張字卡':'全部已排列',stack);if(!locked){stack.ondragover=e=>e.preventDefault();stack.ondrop=e=>{e.preventDefault();if(dragged!==null)transfer(dragged,name);dragged=null;};}
 ids.forEach((id,i)=>{let item=add('div','sort-item',undefined,stack);if(name==='ordered')add('span','number',String(i+1),item);let b=btn(question.cards[id].text,()=>transfer(id,name==='ordered'?'available':'ordered'),'card-btn');b.disabled=locked;item.append(b);if(!locked){item.draggable=true;item.ondragstart=e=>{dragged=id;e.dataTransfer.setData('text/plain',String(id));e.dataTransfer.effectAllowed='move';};item.ondragend=()=>dragged=null;item.ondragover=e=>e.preventDefault();item.ondrop=e=>{e.preventDefault();e.stopPropagation();if(dragged!==null)transfer(dragged,name,i);dragged=null;};if(name==='ordered'){const arrows=add('div','arrows',undefined,item);let up=btn('↑',()=>move(i,-1));up.disabled=i===0;up.setAttribute('aria-label','上移 '+question.cards[id].text);let down=btn('↓',()=>move(i,1));down.disabled=i===ids.length-1;down.setAttribute('aria-label','下移 '+question.cards[id].text);arrows.append(up,down);}}else if(name==='ordered'){const ok=id===i||question.cards[id].text===question.cards[i].text;item.classList.add(ok?'correct':'wrong');add('span','number',ok?'✓':'×',item);}});}
 if(old)old.replaceWith(area);else root.append(area);[...area.querySelectorAll('.stack')].forEach((x,i)=>x.scrollTop=scrolls[i]);}
function isCorrect(){if(question.kind==='sort')return ordered.length===question.cards.length&&ordered.every((id,i)=>question.cards[id].text===question.cards[i].text);if(question.kind==='choice')return selected===question.answer;return question.pairs.every((p,i)=>answers[i]===p.right);}
function submit(){if(!ready()||locked)return;locked=true;score+=isCorrect()?1:0;render();$('#feedback')?.scrollIntoView({block:'nearest'});}
function renderFeedback(){const f=add('section','feedback');f.id='feedback';f.setAttribute('aria-live','polite');add('h2','',isCorrect()?'✓ 完全正確！':'× 尚有錯誤',f);if(question.kind==='sort'){add('p','',`位置正確 ${ordered.filter((id,i)=>question.cards[id].text===question.cards[i].text).length} / ${question.cards.length}；正確順序：`,f);const ol=add('ol','solution',undefined,f);question.cards.forEach(c=>add('li','',c.text,ol));}else if(question.kind==='match'){add('p','',`配對正確 ${question.pairs.filter((p,i)=>answers[i]===p.right).length} / ${question.pairs.length}`,f);question.pairs.forEach(p=>add('p','detail',p.left+' → '+p.right,f));}else{add('p','','正解：'+question.answer,f);question.ex.forEach(x=>add('p','detail',x,f));}}
function finish(){clear();add('h1','','測驗完成');add('p','prompt',`${score} / ${queue.length} 題完全正確`);add('p','muted','排序和配合題須全部正確才計一題。');root.append(btn('再練一次',()=>start(Quiz.shuffle(queue)),'primary'),btn('返回分類選單',home,'link'));}
if(fixed)start([fixed]);else home();
})();
