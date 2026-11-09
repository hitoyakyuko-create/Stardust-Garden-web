// 入力（タップ・ドラッグ・ボタン）と起動
const btn=id=>document.getElementById(id);
function tap(ev){
 if(busy||over)return;
 const r=cv.getBoundingClientRect(),py=(ev.clientY-r.top)/r.height*CH,px=(ev.clientX-r.left)/r.width*CW,u=(px-CW/2)/(TW/2),v=(py-CH/2)/(TH/2),X=Math.floor(camX+VW/2+(u+v)/2),Y=Math.floor(camY+VH/2+(v-u)/2);
 if(X<0||Y<0||X>=W||Y>=H)return;
 const o=[...U,...F,...E,...B].find(o=>o.x==X&&o.y==Y);   // タップしたマスにいるもの（味方・敵・防衛機関）
 if(o&&o!==sel&&(o.type=='U'||(o.type=='F'&&ctl(o)))){sel=o;insp=o;mode='m';draw();return;}   // 動かせる味方なら選択して、詳細も出す
 let hit=0;   // 移動先・攻撃先として使われたら1
 if(sel){
  if(mode=='m'){const c=reach(sel).find(c=>c.x==X&&c.y==Y);if(c){plan.set(sel,{path:c.p,dx:c.x,dy:c.y,t:null});mode='a';hit=1;}}
  else{const p=plan.get(sel),L=mode=='s'?skt(sel,p.dx,p.dy):tg(sel,p.dx,p.dy);if(L.some(c=>c.x==X&&c.y==Y)){p.t={x:X,y:Y};p.sk=mode=='s';sel=null;hit=1;}}
 }
 if(!hit&&o)insp=o;   // 操作に使われなかったタップは、敵や機関を調べる（詳細を下に出す）
 draw();
}
cv.onpointerdown=e=>{pd={x:e.clientX,y:e.clientY,cx:camX,cy:camY,mv:0};cv.setPointerCapture(e.pointerId);};
cv.onpointermove=e=>{if(!pd)return;const r=cv.getBoundingClientRect(),dx=e.clientX-pd.x,dy=e.clientY-pd.y;
 if(Math.hypot(dx,dy)>8)pd.mv=1;
 if(pd.mv){const u=dx/r.width*CW/(TW/2),v=dy/r.height*CH/(TH/2);camX=cc(pd.cx-(u+v)/2,W-VW);camY=cc(pd.cy-(v-u)/2,H-VH);draw();}};
cv.onpointerup=e=>{if(!pd)return;const m=pd.mv;pd=null;if(m){camX=Math.round(camX);camY=Math.round(camY);draw();}else tap(e);};
cv.onpointercancel=()=>{pd=null;};
// 上の味方カードをタップ＝マップで味方をタップしたのと同じ
btn('party').onclick=e=>{const c=e.target.closest('[data-k]');if(!c||busy||over)return;const a=[...U,...F][+c.dataset.k];if(!a)return;
 if(a.type=='U'||ctl(a)){sel=a;mode='m';}insp=a;draw();};
// 詳細欄のスキルをタップ＝技を切り替える（行動先を決めたあとなら、そのまま対象選びへ）
btn('skills').onclick=e=>{if(e.target.closest('[data-sb]')){skOpen=!skOpen;draw();return;}   // 「スキル」ボタン＝一覧の開閉
 const r=e.target.closest('[data-i]');if(!r||busy||over)return;const o=cur();if(!o||o.type!='U')return;
 const i=+r.dataset.i,s=o.skills[i];if(!s||o.sp<s.cost)return;
 o.skill=s;o.skillIdx=i;skOpen=false;if(o===sel&&mode=='a')mode='s';draw();};
btn('cm').onclick=()=>{const t=sel||U[0];if(t){camX=cc(Math.round(t.x-VW/2+.5),W-VW);camY=cc(Math.round(t.y-VH/2+.5),H-VH);}draw();};
btn('sk').onclick=()=>{if(sel&&sel.type=='U'&&mode=='a'&&sel.sp>=cost(sel))mode='s';draw();};
btn('un').onclick=()=>{if(busy||over)return;if(sel){plan.delete(sel);mode='m';}draw();};
btn('cl').onclick=()=>{if(busy||over)return;plan=new Map();sel=null;mode='m';draw();};
btn('go').onclick=run;
btn('skip').onclick=()=>{sel=null;draw();};
btn('rs').onclick=()=>{if(confirm('最初からやり直しますか？セーブデータも消えます'))newGame();};
// ===== 日常画面と、日常⇔バトルの切り替え =====
function show(battle){btn('title').hidden=true;btn('day').hidden=battle;btn('battle').hidden=!battle;}
function showDay(){
 saveGame();   // 場面が変わるたびに自動保存
 show(false);
 const v=dayView();
 btn('st').textContent=v.st;btn('dayTitle').textContent=v.title;btn('dayText').textContent=v.text;
 const box=btn('dayBtns');box.innerHTML='';
 // バトルへ移ったときは日常画面に戻さない
 if(v.dist)renderDist(box);
 for(const b of v.btns){const e=document.createElement('button');e.textContent=b.l;e.disabled=!!b.off;e.onclick=()=>{b.f();if(btn('battle').hidden)showDay();};box.appendChild(e);}
 {const e=document.createElement('button');e.textContent='タイトルへ';e.style.background='#3a3a6a';e.onclick=showTitle;box.appendChild(e);}   // 進行は場面ごとに自動保存されているので、確認なしで戻れる
}
// ===== 星屑の振り分け画面（カード＋スライダー＋ボタン）=====
let memOpen=false;   // 「記憶」カードを開いているか（画面だけの状態）
function renderDist(box){
 const mk=(t,c)=>{const e=document.createElement(t);if(c)e.className=c;return e;},ups=[];   // ups＝画面の数字を最新にする関数の一覧
 const head=mk('div','dh'),bar=mk('div','dbar'),fill=mk('i');bar.appendChild(fill);box.append(head,bar);
 const upd=()=>{const rem=distRemain();head.textContent='星屑 '+SV.star+'　未振り分け '+rem;fill.style.width=SV.star?((SV.star-rem)/SV.star*100)+'%':'0%';ups.forEach(f=>f());};
 // 1項目ぶんの操作：スライダーと −10／−1／＋1／＋10（持っている星屑を超えないよう自動で止まる）
 const ctl=(x,into)=>{
  const set=n=>{n=Math.max(0,Math.min(n,x.get()+distRemain()));x.add(n-x.get());upd();};
  const sl=mk('input','dsl');sl.type='range';sl.min=0;sl.max=SV.star;sl.step=1;sl.oninput=()=>set(+sl.value);sl.onchange=()=>saveGame();
  const row=mk('div','dbt'),v=mk('b','dv'),b=(t,d)=>{const e=mk('button');e.textContent=t;e.onclick=()=>{set(x.get()+d);saveGame();};return e;};
  row.append(b('−10',-10),b('−1',-1),v,b('＋1',1),b('＋10',10));into.append(sl,row);
  ups.push(()=>{sl.value=x.get();v.textContent=x.get();});
 };
 for(const x of distBuckets()){
  const c=mk('div','dc'),t=mk('div','dt'),nm=mk('b'),ft=mk('span'),ds=mk('div','dd');nm.textContent=x.l;ds.textContent=x.desc||'';t.append(nm,ft);c.append(t,ds);
  if(x.kids){
   const kb=mk('div');kb.hidden=!memOpen;t.style.cursor='pointer';
   t.onclick=()=>{memOpen=!memOpen;kb.hidden=!memOpen;upd();};
   for(const k of x.kids){const kc=mk('div','dkc'),kt=mk('div','dt'),kn=mk('b'),kf=mk('span');kn.textContent=k.l;kt.append(kn,kf);kc.appendChild(kt);ctl(k,kc);ups.push(()=>{kf.textContent=k.total()+' → '+(k.total()+k.get());});kb.appendChild(kc);}
   c.appendChild(kb);ups.push(()=>{ft.textContent='配分 '+x.kids.reduce((s,k)=>s+k.get(),0)+(memOpen?' ▲':' ▼');});
  }else{ctl(x,c);ups.push(()=>{ft.textContent=x.total()+(x.sfx||'')+' → '+(x.total()+x.get())+(x.sfx||'');});}
  box.appendChild(c);
 }
 upd();
}
function newGame(){SV=newSave();showDay();}
function startBattle(){show(true);btn('dawn').hidden=true;init(SV);}   // 夜のバトル（前日からの持ち越し付き）
function endBattle(){btn('dawn').hidden=false;}                       // バトルが終わったら「夜明けへ」を出す
btn('dawn').onclick=()=>{if(won){saveBattle();SV.step='clear';}else SV.step='lose';showDay();};
loadSprites();
loadImages();
// ===== 仮のタイトル画面（はじめから／つづきから）=====
function showTitle(){
 btn('day').hidden=true;btn('battle').hidden=true;btn('title').hidden=false;btn('st').textContent='';
 const s=loadGame();btn('tcont').disabled=!s;
 btn('tinfo').textContent=s?'セーブ：'+s.day+'日目 '+DATA.day.slots[s.slot]:'セーブデータはありません';
}
btn('tnew').onclick=()=>{if(loadGame()&&!confirm('セーブデータを消して、はじめからにしますか？'))return;newGame();};
btn('tcont').onclick=()=>{const s=loadGame();if(s){SV=s;showDay();}};
btn('ti').onclick=()=>{if(busy)return;if(confirm('バトルの途中経過は保存されません。タイトルへ戻りますか？'))showTitle();};
showTitle();
