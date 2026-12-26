/* えいごの島(3D)。three.js の図形だけで作った低ポリの島。素材ファイルはありません。
   問題画面・記録・まちがいノートは quiz.js を2D版と共有。スタンプは 2D版と同じ "学年-単元" キーに書く。 */
(function(){
"use strict";
const NEED=4;                 // 番人に挑むのに倒すモンスターの数
const R_ISLAND=70, R_ZONE=14, R_RING=40, R_PLAZA=10;
const SPEED=7.2;
let grade=store.get("grade",1);
let wsave=store.get("world",{v:1,prog:{}});
if(!wsave.prog)wsave.prog={};
const prog=u=>{const g=wsave.prog[grade]=wsave.prog[grade]||{};return g[u]=g[u]||{n:0,boss:false}};
const saveW=()=>store.set("world",wsave);
const touch=matchMedia("(pointer:coarse)").matches;

/* ---------- 画面の準備 ---------- */
let renderer=null,scene,camera,built=false;
try{
  const cv=$("view");
  const test=cv.getContext("webgl2")||cv.getContext("webgl");
  if(!test)throw new Error("no webgl");
  renderer=new THREE.WebGLRenderer({canvas:cv,antialias:!touch,powerPreference:"high-performance"});
}catch(e){
  $("start").querySelector(".panel").innerHTML='<h1>えいごの島</h1><div class="sub" style="margin:8px 0 14px">この端末では3Dが使えないようです。2Dの「かんたんモード」で遊べます。</div><a class="btn key" href="index.html" style="display:block;text-align:center;text-decoration:none;padding-top:12px">かんたんモードへ</a>';
  return;
}
renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,touch?1.5:2));
$("view").addEventListener("webglcontextlost",e=>{e.preventDefault();$("lost").style.display="flex"});

const setGrade=g=>{grade=g;[...$("grades").children].forEach(b=>b.classList.toggle("on",+b.dataset.g===g))};
$("grades").onclick=e=>{if(e.target.dataset.g)setGrade(+e.target.dataset.g)};
setGrade(grade);

/* ---------- 部品 ---------- */
function rng(seed){return()=>{seed|=0;seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
const matCache={};
function mat(c,opt){const k=c+JSON.stringify(opt||{});return matCache[k]||(matCache[k]=new THREE.MeshStandardMaterial(Object.assign({color:c,flatShading:true,roughness:1,metalness:0},opt||{})))}
function mesh(geo,m,x,y,z){const o=new THREE.Mesh(geo,m);o.position.set(x||0,y||0,z||0);return o}
function textTexture(lines,w,h,bg,fg,key){
  const c=document.createElement("canvas");c.width=w;c.height=h;const x=c.getContext("2d");
  x.fillStyle=bg;x.fillRect(0,0,w,h);x.strokeStyle=fg;x.lineWidth=6;x.strokeRect(8,8,w-16,h-16);
  x.textAlign="center";x.textBaseline="middle";
  lines.forEach(ln=>{x.fillStyle=ln.key?key:fg;x.font=ln.font;x.fillText(ln.t,w/2,ln.y)});
  const t=new THREE.CanvasTexture(c);t.anisotropy=2;return t;
}
function symbolSprite(ch,color){
  const c=document.createElement("canvas");c.width=c.height=96;const x=c.getContext("2d");
  x.fillStyle="#f6f1e4";x.beginPath();x.arc(48,48,40,0,Math.PI*2);x.fill();x.strokeStyle="#2b2a26";x.lineWidth=4;x.stroke();
  x.fillStyle=color;x.font="bold 56px sans-serif";x.textAlign="center";x.textBaseline="middle";x.fillText(ch,48,52);
  const s=new THREE.Sprite(new THREE.SpriteMaterial({map:new THREE.CanvasTexture(c),depthTest:false,transparent:true}));s.scale.set(1.2,1.2,1);s.renderOrder=10;return s;
}
const shadowGeo=new THREE.CircleGeometry(1,20);shadowGeo.rotateX(-Math.PI/2);
const shadowMat=new THREE.MeshBasicMaterial({color:0x000000,transparent:true,opacity:.2,depthWrite:false});
function shadow(r){const s=new THREE.Mesh(shadowGeo,shadowMat);s.scale.set(r,1,r);s.position.y=.04;return s}

function makeHero(){
  const g=new THREE.Group();
  const skin=mat(0xf0cfa8),jacket=mat(0x2f7d6d),pants=mat(0x3d4a5c),hair=mat(0x3a2f2a),shoe=mat(0xf6f1e4),pack=mat(0xc8553d),dark=mat(0x2b2a26);
  const body=mesh(new THREE.CapsuleGeometry(.34,.55,4,10),jacket,0,1.1,0);
  const head=mesh(new THREE.SphereGeometry(.34,14,12),skin,0,1.88,0);
  const cap=mesh(new THREE.SphereGeometry(.365,14,10,0,Math.PI*2,0,Math.PI*.52),hair,0,1.9,-.01);
  const eL=mesh(new THREE.SphereGeometry(.045,8,6),dark,-.12,1.9,.31),eR=mesh(new THREE.SphereGeometry(.045,8,6),dark,.12,1.9,.31);
  const bag=mesh(new THREE.BoxGeometry(.42,.5,.22),pack,0,1.1,-.38);
  const limb=(m,len,r)=>{const p=new THREE.Group();p.add(mesh(new THREE.CapsuleGeometry(r,len,3,8),m,0,-len/2-r,0));return p};
  const legL=limb(pants,.42,.12),legR=limb(pants,.42,.12);legL.position.set(-.16,.78,0);legR.position.set(.16,.78,0);
  legL.add(mesh(new THREE.BoxGeometry(.24,.12,.34),shoe,0,-.68,.05));legR.add(mesh(new THREE.BoxGeometry(.24,.12,.34),shoe,0,-.68,.05));
  const armL=limb(jacket,.36,.1),armR=limb(jacket,.36,.1);armL.position.set(-.46,1.4,0);armR.position.set(.46,1.4,0);
  g.add(body,head,cap,eL,eR,bag,legL,legR,armL,armR);
  g.userData={legL,legR,armL,armR,body,head};
  return g;
}
function makeMonster(boss){
  const g=new THREE.Group();
  const col=boss?0xe0a070:0xf3d98b;
  const body=mesh(new THREE.SphereGeometry(.85,16,12),mat(col),0,.8,0);body.scale.set(1,.88,1);
  const eyeW=mat(0xffffff),eyeB=mat(0x2b2a26);
  [-.3,.3].forEach(x=>{g.add(mesh(new THREE.SphereGeometry(.2,10,8),eyeW,x,1.0,.7));g.add(mesh(new THREE.SphereGeometry(.1,8,6),eyeB,x,1.0,.88))});
  g.add(mesh(new THREE.SphereGeometry(.2,8,6),mat(0xe58f84),0,.58,.8));
  [-.4,.4].forEach(x=>g.add(mesh(new THREE.SphereGeometry(.26,8,6),mat(col),x,.12,.3)));
  g.add(body);
  if(boss){
    const crown=new THREE.Group();
    for(let i=0;i<5;i++){const a=i/5*Math.PI*2;crown.add(mesh(new THREE.ConeGeometry(.16,.5,5),mat(0xc8553d),Math.cos(a)*.42,0,Math.sin(a)*.42))}
    crown.position.y=1.75;g.add(crown);
  }else{
    const leaf=mesh(new THREE.ConeGeometry(.16,.5,6),mat(0x6aa56c),0,1.65,0);leaf.rotation.z=.25;g.add(leaf);
  }
  g.userData.body=body;
  return g;
}

/* ---------- 世界を作る ---------- */
const clouds=[],zones=[],colliders=[],monsters=[],flowersAnim=[],birds=[],butterflies=[],gemList=[];
let cheerT=0,puffT=0;
let hero,heroParts,waterRing,shrine,mailbox;
const player={x:0,z:7,face:0,walk:0};
let hearts=3,quizActive=false,panelOpen=false,started=false,toastT=0;
const used={};

function build(){
  if(built)return;built=true;
  scene=new THREE.Scene();
  const SKY=0xcfe3e6;scene.background=new THREE.Color(SKY);scene.fog=new THREE.Fog(SKY,50,140);
  camera=new THREE.PerspectiveCamera(48,innerWidth/innerHeight,.5,320);
  scene.add(new THREE.HemisphereLight(0xffffff,0xa9bd86,.55));
  const sun=new THREE.DirectionalLight(0xfff1d6,.5);sun.position.set(30,55,22);scene.add(sun);

  // 島と海
  scene.add(mesh(new THREE.CylinderGeometry(R_ISLAND,R_ISLAND+3,2.4,56),mat(0xa3c67f),0,-1.2,0));
  scene.add(mesh(new THREE.CylinderGeometry(R_ISLAND+4,R_ISLAND+7,1.8,56),mat(0xe6d7a8),0,-1.6,0));
  scene.add(mesh(new THREE.CircleGeometry(260,48).rotateX(-Math.PI/2),mat(0x86bfcb,{roughness:.6}),0,-1.9,0));
  waterRing=mesh(new THREE.RingGeometry(R_ISLAND+8,R_ISLAND+10,56).rotateX(-Math.PI/2),new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.35}),0,-1.85,0);scene.add(waterRing);

  // 広場
  scene.add(mesh(new THREE.CylinderGeometry(R_PLAZA,R_PLAZA,.12,40),mat(0xd9d0bb),0,.04,0));
  scene.add(mesh(new THREE.RingGeometry(R_PLAZA-.5,R_PLAZA,40).rotateX(-Math.PI/2),mat(0xb8ae96),0,.12,0));
  // ほこら(まちがいノート)
  shrine=new THREE.Group();shrine.position.set(-5,0,-3);
  shrine.add(mesh(new THREE.BoxGeometry(2.6,1.6,2.2),mat(0xcfc8b8),0,.8,0));
  const roof=mesh(new THREE.ConeGeometry(2.3,1.4,4),mat(0xc8553d),0,2.3,0);roof.rotation.y=Math.PI/4;shrine.add(roof);
  shrine.add(mesh(new THREE.BoxGeometry(.9,1.1,.1),mat(0x4a4338),0,.6,1.12));
  const sTag=new THREE.Sprite(new THREE.SpriteMaterial({map:textTexture([{t:"ほこら",font:"bold 56px sans-serif",y:50},{t:"まちがいノート",font:"28px sans-serif",y:98}],256,128,"#f6f1e4","#2b2a26","#c8553d"),depthTest:false,transparent:true}));
  sTag.scale.set(4,2,1);sTag.position.set(0,4.2,0);sTag.renderOrder=9;shrine.add(sTag);scene.add(shrine);colliders.push({x:-5,z:-3,r:1.9});
  // ポスト(先生に記録を送る)
  mailbox=new THREE.Group();mailbox.position.set(5.5,0,-3);
  mailbox.add(mesh(new THREE.CylinderGeometry(.12,.12,1.4,8),mat(0x7a6a52),0,.7,0));
  mailbox.add(mesh(new THREE.BoxGeometry(1.1,.8,.8),mat(0xc8553d),0,1.7,0));
  const mTag=new THREE.Sprite(new THREE.SpriteMaterial({map:textTexture([{t:"ポスト",font:"bold 56px sans-serif",y:50},{t:"先生におくる",font:"28px sans-serif",y:98}],256,128,"#f6f1e4","#2b2a26","#c8553d"),depthTest:false,transparent:true}));
  mTag.scale.set(4,2,1);mTag.position.set(0,3.6,0);mTag.renderOrder=9;mailbox.add(mTag);scene.add(mailbox);colliders.push({x:5.5,z:-3,r:.8});

  // 単元のエリア
  const units=UNITS[grade],N=units.length;
  const rand=rng(1234+grade);
  units.forEach((label,i)=>{
    const u=i+1,a=-Math.PI/2+i*Math.PI*2/N,dx=Math.cos(a),dz=Math.sin(a);
    const cx=dx*R_RING,cz=dz*R_RING;
    const z={u,label,a,dx,dz,cx,cz,boss:null,flowers:[],banner:null,monsters:[]};
    zones.push(z);
    scene.add(mesh(new THREE.CylinderGeometry(R_ZONE,R_ZONE,.1,36),mat(0xb9d48f),cx,.03,cz));
    // 道
    const pathLen=R_RING-R_ZONE-R_PLAZA+4,pr=R_PLAZA-2+pathLen/2;
    const path=mesh(new THREE.BoxGeometry(3,.08,pathLen),mat(0xe3d5ab),dx*pr,.05,dz*pr);path.rotation.y=Math.atan2(dx,dz);scene.add(path);
    // 門(広場がわ)
    const gx=cx-dx*(R_ZONE+1),gz=cz-dz*(R_ZONE+1),gate=new THREE.Group();gate.position.set(gx,0,gz);gate.rotation.y=Math.atan2(-dx,-dz);
    const st=mat(0xcfc8b8);
    [-2.6,2.6].forEach(px=>{gate.add(mesh(new THREE.BoxGeometry(.9,4.4,.9),st,px,2.2,0));const ry=gate.rotation.y;colliders.push({x:gx+Math.cos(ry)*px,z:gz-Math.sin(ry)*px,r:.8})});
    gate.add(mesh(new THREE.BoxGeometry(6.6,.8,1),st,0,4.6,0));
    z.banner=new THREE.Mesh(new THREE.PlaneGeometry(4.2,2.1),new THREE.MeshBasicMaterial({map:null}));
    z.banner.position.set(0,2.5,0);gate.add(z.banner);
    const back=new THREE.Mesh(z.banner.geometry,z.banner.material);back.position.set(0,2.5,-.02);back.rotation.y=Math.PI;gate.add(back);scene.add(gate);z.gate=gate;
    paintBanner(z);
    for(let k=0;k<NEED+1;k++)addMonster(z,rand);
    const boss=makeMonster(true);boss.scale.setScalar(2.2);boss.position.set(cx,0,cz);boss.add(shadow(.9));scene.add(boss);
    const bs=symbolSprite("★","#c8553d");bs.scale.set(.6,.6,1);bs.position.set(0,2.6,0);boss.add(bs);
    const pil=mesh(new THREE.CylinderGeometry(.5,.5,8,14,1,true),new THREE.MeshBasicMaterial({color:0xc8553d,transparent:true,opacity:.22,side:THREE.DoubleSide,depthWrite:false}),0,4,0);boss.add(pil);boss.userData.pillar=pil;
    boss.add(mesh(new THREE.RingGeometry(1.1,1.35,32).rotateX(-Math.PI/2),new THREE.MeshBasicMaterial({color:0xc8553d,transparent:true,opacity:.5}),0,.06,0));
    z.boss={mesh:boss,x:cx,z:cz,phase:rand()*6,cool:0};boss.visible=false;
    if(prog(u).boss)growFlowers(z,false);
  });
  refreshBosses();

  // 広場のモンスター(ぜんぶの単元がまざる)
  const pz={u:0,label:"広場",cx:0,cz:0,monsters:[]};zones.plaza=pz;
  for(let k=0;k<3;k++)addMonster(pz,rand,R_PLAZA-3);

  // 木・岩(固定の乱数。毎回同じ島)
  const spots=[];let tries=0;
  const free=(x,z)=>{
    if(Math.hypot(x,z)<R_PLAZA+2)return false;
    for(const zn of zones)if(Math.hypot(x-zn.cx,z-zn.cz)<R_ZONE+2)return false;
    for(const zn of zones){const t=x*zn.dx+z*zn.dz;if(t>R_PLAZA-3&&t<R_RING){const d=Math.abs(x*zn.dz-z*zn.dx);if(d<3.5)return false}}
    return true;
  };
  while(spots.length<150&&tries++<4000){
    const ang=rand()*Math.PI*2,rad=Math.sqrt(rand())*(R_ISLAND-6);
    const x=Math.cos(ang)*rad,z=Math.sin(ang)*rad;
    if(!free(x,z))continue;
    if(spots.some(s=>Math.hypot(s.x-x,s.z-z)<3.2))continue;
    spots.push({x,z,s:.8+rand()*.7,pine:rand()<.45,c:rand()});
  }
  const trunkG=new THREE.CylinderGeometry(.25,.36,1.7,6);trunkG.translate(0,.85,0);
  const roundG=new THREE.IcosahedronGeometry(1.5,0);roundG.translate(0,2.7,0);
  const pineG=new THREE.ConeGeometry(1.35,3.6,7);pineG.translate(0,3,0);
  const pines=spots.filter(s=>s.pine),rounds=spots.filter(s=>!s.pine);
  const trunks=new THREE.InstancedMesh(trunkG,mat(0x8a6a4a),Math.max(spots.length,1));
  const fr=new THREE.InstancedMesh(roundG,mat(0xffffff),Math.max(rounds.length,1)),fp=new THREE.InstancedMesh(pineG,mat(0xffffff),Math.max(pines.length,1));
  const M=new THREE.Matrix4(),Sc=new THREE.Vector3(),Q4=new THREE.Quaternion(),P=new THREE.Vector3(),C=new THREE.Color();
  spots.forEach((s,i)=>{P.set(s.x,0,s.z);Sc.set(s.s,s.s,s.s);M.compose(P,Q4,Sc);trunks.setMatrixAt(i,M);colliders.push({x:s.x,z:s.z,r:.7*s.s})});
  rounds.forEach((s,i)=>{P.set(s.x,0,s.z);Sc.set(s.s,s.s,s.s);M.compose(P,Q4,Sc);fr.setMatrixAt(i,M);fr.setColorAt(i,C.setHex(0x6fa86c).offsetHSL(0,0,(s.c-.5)*.1))});
  pines.forEach((s,i)=>{P.set(s.x,0,s.z);Sc.set(s.s,s.s,s.s);M.compose(P,Q4,Sc);fp.setMatrixAt(i,M);fp.setColorAt(i,C.setHex(0x4f8a5c).offsetHSL(0,0,(s.c-.5)*.1))});
  trunks.count=spots.length;fr.count=rounds.length;fp.count=pines.length;
  scene.add(trunks,fr,fp);
  const rocks=new THREE.InstancedMesh(new THREE.DodecahedronGeometry(.8,0),mat(0xb9b2a2),30);
  for(let i=0,n=0;i<30&&n<600;n++){const ang=rand()*Math.PI*2,rad=Math.sqrt(rand())*(R_ISLAND-4);const x=Math.cos(ang)*rad,z=Math.sin(ang)*rad;if(!free(x,z))continue;const sc=.6+rand()*1.1;P.set(x,.2,z);Sc.set(sc,sc*.7,sc);Q4.setFromEuler(new THREE.Euler(0,rand()*6,0));M.compose(P,Q4,Sc);rocks.setMatrixAt(i,M);colliders.push({x,z,r:.8*sc});i++}
  scene.add(rocks);

  // 雲
  for(let i=0;i<7;i++){const c=new THREE.Group();[[0,0,0,3],[2.6,-.4,.6,2.4],[-2.6,-.5,-.4,2.2]].forEach(p=>c.add(mesh(new THREE.SphereGeometry(p[3],8,6),new THREE.MeshBasicMaterial({color:0xffffff}),p[0],p[1],p[2])));
    c.scale.y=.55;c.position.set((rand()-.5)*220,34+rand()*14,(rand()-.5)*220);c.userData.sp=.6+rand()*.8;scene.add(c);clouds.push(c)}

  // 主人公
  hero=makeHero();hero.add(shadow(.7));scene.add(hero);heroParts=hero.userData;
  player.x=0;player.z=7;
  // ことばのかけら(拾うと数がふえる。60秒でまた出る)
  const gemG=new THREE.OctahedronGeometry(.34,0),gemM=mat(0xc8553d,{emissive:0x7a2a18,roughness:.4});
  for(let i=0,n=0;i<36&&n<800;n++){
    const ang=rand()*Math.PI*2,rad=8+Math.sqrt(rand())*(R_ISLAND-14),x=Math.cos(ang)*rad,z=Math.sin(ang)*rad;
    if(!free(x,z)&&Math.hypot(x,z)>R_PLAZA+1)continue;
    if(colliders.some(c=>Math.hypot(c.x-x,c.z-z)<c.r+.8)||gemList.some(g=>Math.hypot(g.x-x,g.z-z)<4))continue;
    const m=new THREE.Mesh(gemG,gemM);m.position.set(x,1,z);scene.add(m);gemList.push({m,x,z,ph:rand()*6,back:0});i++;
  }
  // 鳥(島のまわりを回る)
  const birdM=mat(0x2b2a26);
  for(let i=0;i<6;i++){
    const b=new THREE.Group(),wl=new THREE.Group(),wr=new THREE.Group();
    wl.add(mesh(new THREE.BoxGeometry(.9,.04,.3),birdM,-.45,0,0));wr.add(mesh(new THREE.BoxGeometry(.9,.04,.3),birdM,.45,0,0));
    b.add(wl,wr,mesh(new THREE.BoxGeometry(.18,.16,.5),birdM,0,0,0));scene.add(b);
    birds.push({b,wl,wr,r:28+rand()*50,h:13+rand()*8,sp:(.12+rand()*.1)*(rand()<.5?1:-1),a:rand()*6.28,ph:rand()*6});
  }
}
function addMonster(zone,rand,radius){
  const m=makeMonster(false);m.add(shadow(.8));
  const sp=symbolSprite("?","#c8553d");sp.position.set(0,2.5,0);m.add(sp);
  scene.add(m);
  const o={mesh:m,zone,x:0,z:0,tx:0,tz:0,phase:rand()*6,t:rand()*4,state:"idle",timer:0,cool:0,rad:radius||R_ZONE-3};
  place(o);m.position.set(o.x,0,o.z);monsters.push(o);zone.monsters.push(o);return o;
}
function place(o){
  const z=o.zone,a=Math.random()*Math.PI*2,r=3+Math.random()*(o.rad-3);
  o.x=z.cx+Math.cos(a)*r;o.z=z.cz+Math.sin(a)*r;o.tx=o.x;o.tz=o.z;
}
function paintBanner(z){
  const cleared=prog(z.u).boss;
  const tex=textTexture([{t:"Unit "+z.u,font:"bold 84px sans-serif",y:84,key:cleared},{t:z.label.length>16?z.label.slice(0,15)+"…":z.label,font:"34px sans-serif",y:160},{t:cleared?"★ クリア":"",font:"bold 30px sans-serif",y:208,key:true}],512,256,cleared?"#efe3c3":"#f6f1e4","#2b2a26","#c8553d");
  if(z.banner.material.map)z.banner.material.map.dispose();
  z.banner.material.map=tex;z.banner.material.needsUpdate=true;
}
function refreshBosses(){zones.forEach(z=>{const p=prog(z.u);z.boss.mesh.visible=p.n>=NEED&&!p.boss})}
function growFlowers(z,animate){
  const pal=[0xc8553d,0xf6f1e4,0xf0c24a,0xd98aa0];const g=new THREE.Group();scene.add(g);
  for(let i=0;i<34;i++){
    const a=Math.random()*Math.PI*2,r=2+Math.random()*(R_ZONE-3);
    const f=new THREE.Group();f.position.set(z.cx+Math.cos(a)*r,0,z.cz+Math.sin(a)*r);
    f.add(mesh(new THREE.CylinderGeometry(.04,.04,.5,5),mat(0x5f9a62),0,.25,0));
    f.add(mesh(new THREE.SphereGeometry(.2,8,6),mat(pal[i%pal.length]),0,.55,0));
    f.scale.setScalar(animate?.01:1);g.add(f);if(animate)flowersAnim.push({f,t:-Math.random()*.8});
  }
  z.flowers.push(g);makeButterflies(z);
}

/* ---------- 入力 ---------- */
const keys={};let stick={x:0,y:0};
addEventListener("keydown",e=>{const k=e.key.toLowerCase();if(["arrowup","arrowdown","arrowleft","arrowright","w","a","s","d"," "].includes(k)){keys[k]=true;if(started&&!quizActive&&!panelOpen)e.preventDefault();if(k===" "&&!$("act").classList.contains("hide"))$("act").click()}});
addEventListener("keyup",e=>{keys[e.key.toLowerCase()]=false});
function resetInput(){for(const k in keys)keys[k]=false;stick={x:0,y:0};$("knob").style.transform=""}
(function(){
  const base=$("stick"),knob=$("knob");let id=null;
  const move=e=>{const r=base.getBoundingClientRect(),cx=r.left+r.width/2,cy=r.top+r.height/2;let dx=e.clientX-cx,dy=e.clientY-cy;const m=Math.hypot(dx,dy),max=r.width/2-8;if(m>max){dx*=max/m;dy*=max/m}
    knob.style.transform="translate("+dx+"px,"+dy+"px)";const n=Math.hypot(dx,dy)/max;stick={x:dx/max,y:dy/max};if(n<.12)stick={x:0,y:0}};
  base.addEventListener("pointerdown",e=>{id=e.pointerId;base.setPointerCapture(id);move(e)});
  base.addEventListener("pointermove",e=>{if(e.pointerId===id)move(e)});
  const end=e=>{if(e.pointerId===id){id=null;stick={x:0,y:0};knob.style.transform=""}};
  base.addEventListener("pointerup",end);base.addEventListener("pointercancel",end);
})();
function inputVec(){
  let x=stick.x,y=stick.y;
  if(keys.arrowleft||keys.a)x-=1;if(keys.arrowright||keys.d)x+=1;if(keys.arrowup||keys.w)y-=1;if(keys.arrowdown||keys.s)y+=1;
  const m=Math.hypot(x,y);if(m>1){x/=m;y/=m}return{x,y};
}

/* ---------- 画面の文字・ミニマップ ---------- */
function updateHearts(){$("hearts").textContent="♥".repeat(Math.max(hearts,0))+"♡".repeat(3-Math.max(hearts,0))}
function toast(t,ms){const el=$("toast");el.textContent=t;el.classList.add("on");clearTimeout(toastT);toastT=setTimeout(()=>el.classList.remove("on"),ms||2200)}
function nearestZone(){
  if(Math.hypot(player.x,player.z)<R_PLAZA+1)return zones.plaza;
  let best=null,bd=1e9;for(const z of zones){const d=Math.hypot(player.x-z.cx,player.z-z.cz);if(d<R_ZONE+1&&d<bd){best=z;bd=d}}return best;
}
let lastZoneText="";
function updateZoneBar(){
  const z=nearestZone();let t;
  if(!z)t="えいごの島";
  else if(z===zones.plaza)t="広場 ・ ぜんぶの単元の問題";
  else{const p=prog(z.u);
    const dots="●".repeat(Math.min(p.n,NEED))+"○".repeat(Math.max(NEED-p.n,0));
    t="Unit "+z.u+" "+z.label+" ・ "+(p.boss?"★ クリア!":(p.n>=NEED?"★ 番人が出た!":"モンスター "+dots))}
  if(t!==lastZoneText){$("zonetext").textContent=t;lastZoneText=t}
}
const mini=$("mini"),mx=mini.getContext("2d");
function drawMini(){
  const W=mini.width,s=W/2/(R_ISLAND+6);
  mx.clearRect(0,0,W,W);mx.fillStyle="#f6f1e4";mx.fillRect(0,0,W,W);
  mx.fillStyle="#cfe3e6";mx.beginPath();mx.arc(W/2,W/2,(R_ISLAND+4)*s,0,7);mx.fill();
  mx.fillStyle="#a3c67f";mx.beginPath();mx.arc(W/2,W/2,R_ISLAND*s,0,7);mx.fill();
  mx.fillStyle="#d9d0bb";mx.beginPath();mx.arc(W/2,W/2,R_PLAZA*s,0,7);mx.fill();
  zones.forEach(z=>{const p=prog(z.u);mx.fillStyle=p.boss?"#c8553d":"#f6f1e4";mx.strokeStyle="#2b2a26";mx.lineWidth=2;mx.beginPath();mx.arc(W/2+z.cx*s,W/2+z.cz*s,R_ZONE*s*.75,0,7);mx.fill();mx.stroke();
    mx.fillStyle=p.boss?"#f6f1e4":"#2b2a26";mx.font="bold 20px sans-serif";mx.textAlign="center";mx.textBaseline="middle";mx.fillText(z.u,W/2+z.cx*s,W/2+z.cz*s)});
  mx.fillStyle="#2b2a26";mx.beginPath();mx.arc(W/2+player.x*s,W/2+player.z*s,7,0,7);mx.fill();mx.strokeStyle="#fff";mx.lineWidth=2;mx.stroke();
}

/* ---------- 問題 ---------- */
function pool(u){
  const ok=x=>TTS||!x.l;
  let l=Q[grade].filter(x=>ok(x)&&(u===0||x.u===u));
  if(!l.length)l=Q[grade].filter(ok);return l;
}
function pickFor(u){
  const l=pool(u),key=grade+"-"+u;used[key]=used[key]||[];
  let c=l.filter(x=>!used[key].includes(x.id));if(!c.length){used[key]=[];c=l}
  const it=c[Math.floor(Math.random()*c.length)];used[key].push(it.id);return it;
}
function runQuiz(item,tag,done){
  quizActive=true;resetInput();
  quizAsk({item,tag,retry:false,
    onResult(right){if(!right){hearts--;updateHearts()}},
    nextLabel:()=>hearts<=0?"気絶してしまった…":"つぎへ",
    onNext(right){if(hearts<=0){quizClose();quizActive=false;faint();return}done(right)}});
}
function endQuiz(){quizClose();quizActive=false;resetInput()}
function faint(){
  hearts=3;updateHearts();player.x=0;player.z=7;toast("気絶して、広場にもどされた。体力は全回復!",2800);
}
function onMonster(m){
  const z=m.zone,u=z.u;
  runQuiz(pickFor(u),(u?"Unit "+u:"広場")+" ・ モンスター",right=>{
    endQuiz();
    if(right){
      m.state="pop";m.timer=0;burst(m.x,1,m.z,0xf3d98b);cheerT=.9;addGems(1);
      if(u){const p=prog(u);if(p.n<NEED){p.n++;saveW();if(p.n===NEED&&!p.boss){refreshBosses();toast("Unit "+u+" の番人が出てきた!(★)",2800)}}}
    }else{m.cool=4;m.state="flee"}
  });
}
function onBoss(z){
  const u=z.u;let win=0,lose=0,round=1;
  const step=()=>runQuiz(pickFor(u),"Unit "+u+" ・ 番人 "+round+"/3",right=>{
    if(right)win++;else lose++;
    if(win>=2){endQuiz();victory(z);return}
    if(lose>=2){endQuiz();z.boss.cool=5;toast("番人に負けた…。もう一度挑戦しよう!",2400);return}
    round++;step();
  });
  step();
}
function victory(z){
  const p=prog(z.u);p.boss=true;saveW();
  const st=store.get("stamps",{});st[grade+"-"+z.u]=1;store.set("stamps",st);
  cheerT=1.6;addGems(5);
  z.boss.mesh.visible=false;burst(z.cx,2,z.cz,0xc8553d,28);burst(z.cx,2,z.cz,0xf6f1e4,18);
  growFlowers(z,true);paintBanner(z);
  const done=zones.filter(q=>prog(q.u).boss).length;
  toast("Unit "+z.u+" クリア!スタンプ "+done+"/"+zones.length,3200);
}

/* ---------- 粒 ---------- */
const parts=[];const partGeo=new THREE.SphereGeometry(.16,6,5);
function puff(x,z){
  const m=new THREE.Mesh(partGeo,new THREE.MeshBasicMaterial({color:0xefe6cf,transparent:true,opacity:.7}));m.position.set(x,.15,z);m.scale.setScalar(.8);scene.add(m);
  parts.push({m,vx:(Math.random()-.5)*.8,vy:.9,vz:(Math.random()-.5)*.8,t:0,g:1,life:.45});
}
function addGems(n){wsave.gems=(wsave.gems||0)+n;saveW();$("gems").textContent=wsave.gems}
function makeButterflies(z){
  const cols=[0xc8553d,0xf0c24a,0xd98aa0];
  for(let i=0;i<5;i++){
    const b=new THREE.Group(),wl=new THREE.Group(),wr=new THREE.Group(),m=new THREE.MeshBasicMaterial({color:cols[i%3],side:THREE.DoubleSide});
    wl.add(mesh(new THREE.PlaneGeometry(.3,.3).rotateX(-Math.PI/2),m,-.15,0,0));wr.add(mesh(new THREE.PlaneGeometry(.3,.3).rotateX(-Math.PI/2),m,.15,0,0));
    b.add(wl,wr);scene.add(b);butterflies.push({b,wl,wr,cx:z.cx,cz:z.cz,a:Math.random()*6.28,r:3+Math.random()*7,ph:Math.random()*6,sp:.4+Math.random()*.4});
  }
}
function burst(x,y,z,color,n){
  n=n||14;
  for(let i=0;i<n;i++){
    const m=new THREE.Mesh(partGeo,new THREE.MeshBasicMaterial({color,transparent:true}));m.position.set(x,y,z);scene.add(m);
    const a=Math.random()*Math.PI*2,s=2+Math.random()*4;parts.push({m,vx:Math.cos(a)*s,vy:3+Math.random()*4,vz:Math.sin(a)*s,t:0});
  }
}

/* ---------- パネル ---------- */
function openPanel(html){panelOpen=true;resetInput();$("panelbody").innerHTML=html;$("panelview").classList.remove("hide")}
function closePanel(){panelOpen=false;$("panelview").classList.add("hide")}
function openShrine(){
  const nb=notebook;
  openPanel('<h2>ほこら ・ まちがいノート</h2><div class="sub" style="margin-bottom:8px">間違えた問題がここにたまります。正解すると、ノートから卒業できます。</div>'+
    (nb.length?'<div style="max-height:36vh;overflow:auto;border-top:1px solid var(--line)">'+nb.map(n=>'<div class="item"><div>'+n.q+'</div><div class="a">答え: '+n.a+'</div><div class="e">'+n.e+'</div></div>').join("")+'</div>':'<div class="sub">まだありません。すばらしい!</div>')+
    '<div class="row" style="margin-top:12px">'+(nb.length?'<button class="btn key" id="p_try" style="flex:1">ノートの問題にちょうせん</button>':'')+'<button class="btn" id="p_close">とじる</button></div>');
  $("p_close").onclick=closePanel;
  if(nb.length)$("p_try").onclick=()=>{closePanel();practiceNotebook()};
}
function practiceNotebook(){
  const byQ={};for(const g in Q)Q[g].forEach(x=>byQ[x.q]=x);
  const list=notebook.map(n=>byQ[n.q]).filter(x=>x&&(TTS||!x.l)).slice(0,5);
  if(!list.length)return;let i=0,ok=0;
  const step=()=>{
    quizActive=true;resetInput();
    quizAsk({item:list[i],tag:"ほこら ・ ノートの問題 "+(i+1)+"/"+list.length,retry:true,
      onGraduate:n=>toast("ノートから1問、卒業!(のこり"+n+"問)",1800),
      onResult(right){if(right)ok++},
      nextLabel:()=>i+1<list.length?"つぎへ":"おわり",
      onNext(){i++;if(i<list.length)step();else{endQuiz();toast(list.length+"問中 "+ok+"問 せいかい!",2600)}}});
  };
  step();
}
function openMailbox(){
  openPanel('<h2>ポスト ・ 先生に記録を送る</h2><div class="sub" style="margin-bottom:12px">これまでの正答率を「記録コード」にして、先生にとどけます。2Dの画面で作れます。</div><div class="row"><a class="btn key" href="index.html?send=1" style="text-decoration:none;display:inline-block;padding-top:12px">記録コードを作る</a><button class="btn" id="p_close">とじる</button></div>');
  $("p_close").onclick=closePanel;
}
$("menu").onclick=()=>{
  openPanel('<h2>メニュー</h2><div class="row" style="flex-direction:column"><button class="btn" id="p_close">ゲームにもどる</button><a class="btn" href="world.html" style="text-decoration:none;text-align:center;padding-top:12px">学年をえらびなおす</a><a class="btn" href="index.html" style="text-decoration:none;text-align:center;padding-top:12px">2Dの「かんたんモード」へ</a></div>');
  $("p_close").onclick=closePanel;
};
$("act").onclick=()=>{
  if(quizActive||panelOpen)return;
  const d=o=>Math.hypot(player.x-o.position.x,player.z-o.position.z);
  if(d(shrine)<4.5)openShrine();else if(d(mailbox)<4)openMailbox();
};

/* ---------- 毎フレーム ---------- */
let time=0,last=performance.now(),raf=0;
function update(dt){
  time+=dt;
  const blocked=quizActive||panelOpen;
  const v=blocked?{x:0,y:0}:inputVec();
  const sp=Math.hypot(v.x,v.y);
  if(sp>.05){
    player.x+=v.x*SPEED*dt;player.z+=v.y*SPEED*dt;
    const want=Math.atan2(v.x,v.y);let d=want-player.face;while(d>Math.PI)d-=Math.PI*2;while(d<-Math.PI)d+=Math.PI*2;player.face+=d*Math.min(1,dt*12);
    player.walk+=dt*SPEED*1.5*Math.max(sp,.5);
    puffT-=dt;if(puffT<=0){puffT=.13;puff(player.x-v.x*.3,player.z-v.y*.3)}
  }
  for(const c of colliders){const dx=player.x-c.x,dz=player.z-c.z,d=Math.hypot(dx,dz),min=c.r+.45;if(d<min&&d>.0001){player.x=c.x+dx/d*min;player.z=c.z+dz/d*min}}
  const rr=Math.hypot(player.x,player.z);if(rr>R_ISLAND-3){player.x*=(R_ISLAND-3)/rr;player.z*=(R_ISLAND-3)/rr}
  hero.position.set(player.x,0,player.z);hero.rotation.y=player.face;
  const sw=sp>.05?Math.sin(player.walk)*.9:0;
  heroParts.legL.rotation.x=sw;heroParts.legR.rotation.x=-sw;heroParts.armL.rotation.x=-sw*.8;heroParts.armR.rotation.x=sw*.8;
  const bob=sp>.05?Math.abs(Math.sin(player.walk))*.1:Math.sin(time*2)*.02;
  heroParts.body.position.y=1.1+bob;heroParts.head.position.y=1.88+bob;
  if(cheerT>0){cheerT-=dt;const k=Math.max(0,cheerT),jump=Math.abs(Math.sin(cheerT*7))*Math.min(1,k*3)*.9;hero.position.y=jump;heroParts.armL.rotation.x=heroParts.armR.rotation.x=-2.7;heroParts.armL.rotation.z=.3;heroParts.armR.rotation.z=-.3}
  else{hero.position.y=0;heroParts.armL.rotation.z=0;heroParts.armR.rotation.z=0}
  // モンスター
  let touched=null;
  for(const m of monsters){
    const o=m.mesh;
    m.t+=dt;
    if(m.cool>0)m.cool-=dt;
    if(m.state==="pop"){m.timer+=dt;o.scale.setScalar(Math.max(.001,1-m.timer*3));o.position.y=m.timer*2;if(m.timer>.35){o.visible=false;m.state="gone";m.timer=0}continue}
    if(m.state==="gone"){m.timer+=dt;if(m.timer>12){place(m);o.position.set(m.x,0,m.z);o.scale.setScalar(.01);o.visible=true;m.state="spawn";m.timer=0}continue}
    if(m.state==="spawn"){m.timer+=dt;const s=Math.min(1,m.timer*2.5);o.scale.setScalar(Math.max(s,.01));if(s>=1)m.state="idle"}
    const hz=m.zone;
    if(m.state==="flee"){
      const dx=m.x-player.x,dz=m.z-player.z,d=Math.hypot(dx,dz)||1;m.x+=dx/d*3.2*dt;m.z+=dz/d*3.2*dt;
      if(m.cool<=0)m.state="idle";
    }else if(m.state==="idle"){
      if(Math.hypot(m.tx-m.x,m.tz-m.z)<.4||m.t>5){m.t=0;const a=Math.random()*Math.PI*2,r=Math.random()*(m.rad-1);m.tx=hz.cx+Math.cos(a)*r;m.tz=hz.cz+Math.sin(a)*r}
      const dx=m.tx-m.x,dz=m.tz-m.z,d=Math.hypot(dx,dz)||1;m.x+=dx/d*1.3*dt;m.z+=dz/d*1.3*dt;
    }
    const dd=Math.hypot(m.x-hz.cx,m.z-hz.cz);if(dd>m.rad){m.x=hz.cx+(m.x-hz.cx)/dd*m.rad;m.z=hz.cz+(m.z-hz.cz)/dd*m.rad}
    o.position.x=m.x;o.position.z=m.z;
    const hop=Math.abs(Math.sin(time*3+m.phase));o.position.y=hop*.35;
    const bs=o.userData.body;bs.scale.set(1+(1-hop)*.06,.88+hop*.1,1+(1-hop)*.06);
    o.rotation.y=Math.atan2(player.x-m.x,player.z-m.z)*.35;
    if(m.state==="idle"||m.state==="flee")o.scale.setScalar(1);
    if(!touched&&!blocked&&m.cool<=0&&m.state==="idle"&&Math.hypot(player.x-m.x,player.z-m.z)<1.6)touched=m;
  }
  if(touched)onMonster(touched);
  // 番人
  for(const z of zones){
    const b=z.boss;if(!b.mesh.visible)continue;
    b.mesh.position.y=Math.abs(Math.sin(time*2+b.phase))*.4;b.mesh.rotation.y=Math.sin(time)*.4;const pl=b.mesh.userData.pillar;pl.material.opacity=.16+Math.sin(time*3)*.07;pl.rotation.y=time*.6;
    if(b.cool>0)b.cool-=dt;
    if(!quizActive&&!panelOpen&&b.cool<=0&&Math.hypot(player.x-b.x,player.z-b.z)<3.2){b.cool=1;onBoss(z);break}
  }
  // 花・粒・雲・水
  for(let i=flowersAnim.length-1;i>=0;i--){const a=flowersAnim[i];a.t+=dt;const s=Math.max(.01,Math.min(1,a.t*2));a.f.scale.setScalar(s);if(s>=1)flowersAnim.splice(i,1)}
  for(let i=parts.length-1;i>=0;i--){const p=parts[i];p.t+=dt;p.vy-=(p.g===undefined?14:p.g)*dt;p.m.position.x+=p.vx*dt;p.m.position.y+=p.vy*dt;p.m.position.z+=p.vz*dt;p.m.material.opacity=Math.max(0,1-p.t/(p.life||.7143))*(p.g!==undefined?.7:1);
    if(p.t>(p.life||.8)){scene.remove(p.m);p.m.material.dispose();parts.splice(i,1)}}
  for(const g of gemList){
    if(g.back>0){g.back-=dt;if(g.back<=0)g.m.visible=true;continue}
    g.m.rotation.y=time*2+g.ph;g.m.position.y=.9+Math.sin(time*2.4+g.ph)*.18;
    if(!blocked&&Math.hypot(player.x-g.x,player.z-g.z)<1.3){g.m.visible=false;g.back=60;addGems(1);burst(g.x,1,g.z,0xc8553d,8)}
  }
  for(const b of birds){b.a+=b.sp*dt;const x=Math.cos(b.a)*b.r,z=Math.sin(b.a)*b.r;b.b.position.set(x,b.h+Math.sin(time+b.ph)*.8,z);b.b.rotation.y=-b.a+(b.sp>0?0:Math.PI);const f=Math.sin(time*9+b.ph)*.6;b.wl.rotation.z=f;b.wr.rotation.z=-f}
  for(const f of butterflies){f.a+=f.sp*dt;f.b.position.set(f.cx+Math.cos(f.a)*f.r,1+Math.sin(time*1.7+f.ph)*.5+.3,f.cz+Math.sin(f.a*1.3)*f.r);f.b.rotation.y=-f.a;const w=Math.sin(time*18+f.ph)*.9;f.wl.rotation.z=w;f.wr.rotation.z=-w}
  clouds.forEach(c=>{c.position.x+=c.userData.sp*dt;if(c.position.x>130)c.position.x=-130});
  waterRing.scale.setScalar(1+Math.sin(time*.8)*.015);waterRing.material.opacity=.28+Math.sin(time*.8)*.1;
  // ほこら・ポスト
  const ds=Math.hypot(player.x-shrine.position.x,player.z-shrine.position.z),dm=Math.hypot(player.x-mailbox.position.x,player.z-mailbox.position.z);
  const act=$("act");
  if(!blocked&&(ds<4.5||dm<4)){act.classList.remove("hide");act.textContent=ds<4.5?"ほこらを見る":"ポストを見る"}else act.classList.add("hide");
  // カメラ
  const port=innerWidth/innerHeight<.8,H=port?19:15,D=port?15:13;
  camera.position.x+=(player.x-camera.position.x)*Math.min(1,dt*5);
  camera.position.y+=(H-camera.position.y)*Math.min(1,dt*3);
  camera.position.z+=(player.z+D-camera.position.z)*Math.min(1,dt*5);
  camera.lookAt(player.x,1,player.z);
  updateZoneBar();drawMini();
}
function frame(t){
  raf=requestAnimationFrame(frame);
  const dt=Math.min((t-last)/1000,.05);last=t;
  update(dt);
  renderer.render(scene,camera);
}
function resize(){
  if(!built)return;
  renderer.setSize(innerWidth,innerHeight,false);camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();
}
addEventListener("resize",resize);
document.addEventListener("visibilitychange",()=>{if(!started)return;if(document.hidden){cancelAnimationFrame(raf);stopSpeak()}else{last=performance.now();raf=requestAnimationFrame(frame)}});

/* ---------- はじめる ---------- */
buildVoiceUI($("voicebox"));
$("go").onclick=()=>{
  store.set("grade",grade);
  build();resize();updateHearts();$("gems").textContent=wsave.gems||0;
  $("start").classList.add("hide");
  ["hud","zonebar","stick"].forEach(id=>$(id).classList.remove("hide"));
  started=true;last=performance.now();raf=requestAnimationFrame(frame);
  toast("モンスターにさわると、問題が出るよ",2600);
};

/* ---------- 先生・テスト用の手がかり ---------- */
window.__w={
  get state(){return{hearts,quizActive,panelOpen,started,grade,prog:wsave.prog[grade]}},
  zones,monsters,player,gemList,
  tp(x,z){player.x=x;player.z=z},
  nearMonster(u){const z=u===0?zones.plaza:zones.find(q=>q.u===u);const m=z.monsters.find(x=>x.state==="idle")||z.monsters[0];m.cool=0;player.x=m.x+1.1;player.z=m.z;return[m.x,m.z]},
  nearBoss(u){const z=zones.find(q=>q.u===u);player.x=z.cx+2.5;player.z=z.cz;return[z.cx,z.cz]},
  info:()=>renderer.info.render,
  setHearts(n){hearts=n;updateHearts()}
};
})();
