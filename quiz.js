/* 問題画面の共通部品(2D の index.html と 3D の world.html の両方で使う)
   問題を1問出して、答えを記録し、まちがいノートに入れる。ゲームごとの動き(体力・マップなど)は cfg のコールバックで渡す。 */
const $=id=>document.getElementById(id);
const store={get(k,d){try{return JSON.parse(localStorage.getItem(k))??d}catch(e){return d}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}}};
let notebook=store.get("notebook",[]);

/* ===== 読み上げ(Kokoroの声のファイルを優先。なければ端末の声) ===== */
const TTS_DEV=("speechSynthesis" in window)&&typeof SpeechSynthesisUtterance!=="undefined";
const TTS=TTS_DEV||typeof Audio!=="undefined";   // 音を出せるか(リスニングを出してよいか)
const VOICES=[["af_heart","アメリカ 女性"],["am_michael","アメリカ 男性"],["bf_emma","イギリス 女性"],["bm_george","イギリス 男性"],["device","この端末の声"]];
const SAMPLE="I have lived here for ten years.";
let voice=null;
function pickVoice(){if(!TTS_DEV)return;const vs=speechSynthesis.getVoices();voice=vs.find(v=>/^en[-_]US/i.test(v.lang))||vs.find(v=>/^en/i.test(v.lang))||null}
if(TTS_DEV){pickVoice();speechSynthesis.onvoiceschanged=pickVoice}
function curVoice(){const v=store.get("voice","af_heart");return VOICES.some(x=>x[0]===v)?v:"af_heart"}
function setVoice(v){store.set("voice",v)}
/* 1つの <audio> を使い回す(iPhoneは、最初に画面をさわったときに鳴らしておかないと、あとで鳴らせない) */
const AU=typeof Audio!=="undefined"?new Audio():null;
let unlocked=false;
function unlockAudio(){
  if(unlocked||!AU)return;unlocked=true;
  try{AU.src="data:audio/mpeg;base64,SUQzBAAAAAAAI1RTU0UAAAAPAAADTGF2ZjU4Ljc2LjEwMAAAAAAAAAAAAAAA//tQxAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA";const p=AU.play();if(p&&p.catch)p.catch(()=>{unlocked=false})}catch(e){unlocked=false}
}
["pointerdown","keydown","touchend"].forEach(ev=>document.addEventListener(ev,unlockAudio,{passive:true}));
function speakDevice(t,rate){
  if(!TTS_DEV||!t)return;
  try{speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(t);u.lang="en-US";if(voice)u.voice=voice;u.rate=rate||0.9;speechSynthesis.speak(u)}catch(e){}
}
let speakToken=0;
function speak(t,rate){
  if(!TTS||!t)return;
  const v=curVoice(),tok=++speakToken;
  if(TTS_DEV)try{speechSynthesis.cancel()}catch(e){}
  if(v==="device"||!AU){speakDevice(t,rate);return}
  try{
    AU.pause();AU.onerror=()=>{if(tok===speakToken)speakDevice(t,rate)};   // ファイルが無い・読めないときは端末の声
    AU.src="audio/"+v+"/"+qhash(t)+".mp3";
    AU.preservesPitch=true;AU.webkitPreservesPitch=true;AU.defaultPlaybackRate=AU.playbackRate=(rate||0.9)/0.9;
    const p=AU.play();if(p&&p.catch)p.catch(e=>{if(tok===speakToken&&e&&e.name!=="AbortError")speakDevice(t,rate)});
  }catch(e){speakDevice(t,rate)}
}
function stopSpeak(){speakToken++;if(AU)try{AU.pause()}catch(e){}if(TTS_DEV)try{speechSynthesis.cancel()}catch(e){}}
function addSpeak(row,t,label,rate,key){
  const b=document.createElement("button");b.className="btn"+(key?" key":"");b.textContent=label;
  b.onclick=()=>speak(t,rate);row.appendChild(b);
}
/* 声えらび(タイトル画面に置く)。ボタンを押すと、その声で見本を読む */
function buildVoiceUI(box){
  if(!box||!TTS)return;box.innerHTML="";
  const lab=document.createElement("div");lab.className="vlabel";lab.textContent="英語の声(さわると聞けます)";box.appendChild(lab);
  const row=document.createElement("div");row.className="vrow";box.appendChild(row);
  VOICES.filter(x=>x[0]!=="device"||TTS_DEV).forEach(([id,name])=>{
    const b=document.createElement("button");b.className="btn vbtn"+(curVoice()===id?" on":"");b.textContent=name;
    b.onclick=()=>{setVoice(id);row.querySelectorAll(".vbtn").forEach(x=>x.classList.toggle("on",x===b));speak(SAMPLE,0.9)};
    row.appendChild(b);
  });
}
/* 読み上げる英文(4択の穴うめは、答えを入れた文) */
function speakText(item){
  if(item.l)return item.l;
  if(item.o)return item.o.join(" ")+(item.end||".");
  if(!/\( \)/.test(item.q))return "";
  let t=item.q.replace(/\([^()]*[ぁ-んァ-ヶ一-龥][^()]*\)/g,"").replace("( )",item.c[item.a]).trim();
  return /[ぁ-んァ-ヶ一-龥「」]/.test(t)?"":t;
}
function ansText(item){return item.o?item.o.join(" ")+(item.end||"."):item.c[item.a]}

/* ===== 学習の記録(この端末の中だけ。先生に送るときは「記録コード」にして貼る) ===== */
function record(item,right){
  try{
    const L=store.get("log",{s:{},m:{}});L.s=L.s||{};L.m=L.m||{};
    const k=item.g+"-"+item.u+"-"+item.t;const a=L.s[k]||[0,0];a[0]++;if(right)a[1]++;L.s[k]=a;
    const m=L.m[item.id]||[0,0];m[0]++;if(!right)m[1]++;L.m[item.id]=m;
    L.last=Date.now();store.set("log",L);
  }catch(e){}
}

/* ===== まちがいノート ===== */
function addNote(item){
  if(notebook.some(n=>n.q===item.q))return;
  notebook.push({q:item.q,a:ansText(item),e:item.e});
  store.set("notebook",notebook);
}
function removeNote(item){
  const n=notebook.length;
  notebook=notebook.filter(x=>x.q!==item.q);
  if(notebook.length!==n){store.set("notebook",notebook);return true}
  return false;
}

/* ===== 問題を1問出す =====
   cfg.item        出す問題
   cfg.tag         画面の上の小さな見出し
   cfg.retry       true なら、正解した問題をノートから卒業させる
   cfg.onGraduate(のこり数)
   cfg.onResult(right)   答えが決まった直後(体力を減らす・画面を更新する)
   cfg.nextLabel(right)  「つぎへ」ボタンの文字
   cfg.onNext(right)     「つぎへ」を押したとき(画面を閉じるのは呼び出し側)  */
let quizOpen=false;
function quizAsk(cfg){
  const item=cfg.item;
  quizOpen=true;
  $("qtag").textContent=cfg.tag+(item.o?"  ・  ならべかえ":"")+(item.l?"  ・  リスニング":"");
  const LR=$("listen");LR.innerHTML="";LR.classList.add("hide");
  $("qtext").textContent=item.l?"音声をきいて、意味が合うものをえらぼう。":item.q;
  if(item.l){LR.classList.remove("hide");addSpeak(LR,item.l,"▶ きく",0.9,true);addSpeak(LR,item.l,"ゆっくり",0.6);setTimeout(()=>{if(quizOpen)speak(item.l,0.9)},350)}
  $("fb").innerHTML="";$("next").classList.add("hide");
  const box=$("choices");box.innerHTML="";
  let answered=false;
  function finish(right){
    answered=true;
    record(item,right);
    if(!right)addNote(item);
    else if(cfg.retry&&removeNote(item)&&cfg.onGraduate)cfg.onGraduate(notebook.length);
    $("fb").innerHTML='<div class="res" style="color:'+(right?"var(--ok)":"var(--ng)")+'">'+(right?"正解!":"ざんねん…")+'</div>'+
      (item.o&&!right?'<div style="margin:4px 0">正しい文: <b>'+ansText(item)+'</b></div>':'')+
      (item.l?'<div style="margin:4px 0">英文: <b>'+item.l+'</b></div>':'')+item.e;
    if(!item.l){const st=speakText(item);if(TTS&&st){LR.classList.remove("hide");addSpeak(LR,st,"🔊 正しい文を聞く",0.9)}}
    cfg.onResult(right);
    const nx=$("next");nx.classList.remove("hide");
    nx.textContent=cfg.nextLabel(right);
    nx.onclick=()=>cfg.onNext(right);
  }
  if(item.o){
    const words=item.o.map((w,i)=>({w,i}));
    for(let t=0;t<10;t++){
      for(let i=words.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[words[i],words[j]]=[words[j],words[i]]}
      if(words.map(o=>o.w).join(" ")!==item.o.join(" "))break;
    }
    let placed=[];
    const slot=document.createElement("div");slot.className="slot";
    const bank=document.createElement("div");bank.className="bank";
    const ctl=document.createElement("div");ctl.className="row";ctl.style.marginTop="10px";
    const check=document.createElement("button");check.className="btn key";check.textContent="こたえあわせ";check.style.flex="1";
    const reset=document.createElement("button");reset.className="btn";reset.textContent="やりなおし";
    ctl.appendChild(check);ctl.appendChild(reset);
    const render=()=>{
      slot.innerHTML="";bank.innerHTML="";
      placed.forEach(o=>{
        const b=document.createElement("button");b.className="btn w";b.textContent=o.w;
        b.onclick=()=>{if(answered)return;placed=placed.filter(x=>x!==o);render()};
        slot.appendChild(b);
      });
      if(placed.length===words.length){const e=document.createElement("span");e.className="endmark";e.textContent=item.end||".";slot.appendChild(e)}
      if(!placed.length){const h=document.createElement("span");h.className="sub";h.textContent="下のことばをタップして、文をつくろう";slot.appendChild(h)}
      words.filter(o=>!placed.includes(o)).forEach(o=>{
        const b=document.createElement("button");b.className="btn w";b.textContent=o.w;
        b.onclick=()=>{if(answered)return;placed.push(o);render()};
        bank.appendChild(b);
      });
      check.disabled=answered||placed.length!==words.length;
      check.style.opacity=check.disabled?".45":"1";
    };
    reset.onclick=()=>{if(!answered){placed=[];render()}};
    check.onclick=()=>{
      if(answered||placed.length!==words.length)return;
      const right=placed.map(o=>o.w).join(" ")===item.o.join(" ");
      slot.classList.add(right?"ok":"ng");
      finish(right);render();reset.disabled=true;
    };
    box.appendChild(slot);box.appendChild(bank);box.appendChild(ctl);
    render();
  }else{
    const order=item.c.map((t,i)=>({t,ok:i===item.a}));
    for(let i=order.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[order[i],order[j]]=[order[j],order[i]]}
    order.forEach(o=>{
      const b=document.createElement("button");b.className="btn";b.textContent=o.t;
      b.onclick=()=>{
        if(answered)return;
        [...box.children].forEach((el,i)=>{if(order[i].ok)el.classList.add("ok")});
        if(!o.ok)b.classList.add("ng");
        finish(o.ok);
      };
      box.appendChild(b);
    });
  }
  $("overlay").classList.add("on");
}
function quizClose(){quizOpen=false;stopSpeak();$("overlay").classList.remove("on")}
