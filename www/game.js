/* game.js */
let audioCtx;
function initAudio(){ try{ if(!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)(); }catch(e){} }
function tone(f,type,t,v=0.1){ if(!audioCtx) return; const o=audioCtx.createOscillator(), g=audioCtx.createGain(); o.type=type; o.frequency.setValueAtTime(f,audioCtx.currentTime); g.gain.setValueAtTime(v,audioCtx.currentTime); g.gain.exponentialRampToValueAtTime(0.001,audioCtx.currentTime+t); o.connect(g); g.connect(audioCtx.destination); o.start(); o.stop(audioCtx.currentTime+t); }
const SND={
 jump:()=>{tone(350,'sine',0.08);tone(550,'sine',0.08);},
 collect:()=>{tone(1000,'sine',0.06);tone(1400,'sine',0.06);},
 portal:()=>{tone(600,'sine',0.1);tone(1000,'sine',0.2);},
 level:()=>{[300,400,500,600,800].forEach((f,i)=>setTimeout(()=>tone(f,'square',0.15),i*90));},
 die:()=>{tone(120,'sawtooth',0.5);tone(80,'sawtooth',0.5);},
 click:()=>{tone(900,'square',0.04)}
};
const SAVE='skybound_save';
let save={lvl:1,crystals:0,stars:{},unlocked:1,music:true,sfx:true};
function loadSave(){const r=localStorage.getItem(SAVE);if(r)save=Object.assign(save,JSON.parse(r));}
function saveGame(){localStorage.setItem(SAVE,JSON.stringify(save));}
let scene,camera,renderer,player,camPivot;
let plats=[],crys=[],obs=[],portal=null,parts=[];
let curLvl=1,levelCrystals=0,collected=0,gameState='MENU';
let keys={},joy={active:false,s:{x:0,y:0},c:{x:0,y:0},d:{x:0,y:0}};
let pv={x:0,y:0,z:0},onGround=false,last=performance.now();
function init3D(){
  scene=new THREE.Scene(); scene.background=new THREE.Color(0x87CEEB); scene.fog=new THREE.Fog(0x87CEEB,25,95);
  camera=new THREE.PerspectiveCamera(60,innerWidth/innerHeight,0.1,200);
  camPivot=new THREE.Object3D(); scene.add(camPivot);
  renderer=new THREE.WebGLRenderer({canvas:document.getElementById('gc'),antialias:true});
  renderer.setSize(innerWidth,innerHeight); renderer.setPixelRatio(Math.min(devicePixelRatio,2));
  const dl=new THREE.DirectionalLight(0xffffff,1); dl.position.set(10,25,10); scene.add(dl);
  scene.add(new THREE.AmbientLight(0xffffff,0.7));
  const g=new THREE.CapsuleGeometry(0.3,0.5,4,8); const m=new THREE.MeshPhongMaterial({color:0xff6b6b,emissive:0x220000});
  player=new THREE.Mesh(g,m); player.position.set(0,1,0); scene.add(player);
  addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth,innerHeight);});
}
function remLevel(){plats.forEach(p=>scene.remove(p.mesh));crys.forEach(c=>scene.remove(c.mesh));obs.forEach(o=>scene.remove(o.mesh));if(portal)scene.remove(portal.mesh);plats=[];crys=[];obs=[];parts=[];portal=null;}
function plat(x,y,z,w,h,d,o={}){
  const geo=new THREE.BoxGeometry(w,h,d); const mat=new THREE.MeshPhongMaterial({color:o.c||0x4a90e2,emissive:o.e||0});
  const mesh=new THREE.Mesh(geo,mat); mesh.position.set(x,y,z); mesh.castShadow=mesh.receiveShadow=true; scene.add(mesh);
  const p={mesh,x,y,z,w,h,d,...o, dir:1, sx:x}; plats.push(p); return p;
}
function cry(x,y,z){
  const geo=new THREE.IcosahedronGeometry(0.22,1); const mat=new THREE.MeshPhongMaterial({color:0xffd700,emissive:0xffaa00});
  const mesh=new THREE.Mesh(geo,mat); mesh.position.set(x,y,z); scene.add(mesh);
  crys.push({mesh,x,y,z,by:y,b:0});
}
function ob(x,y,z,w,h,d,mv=false,r=2,s=1){
  const geo=new THREE.BoxGeometry(w,h,d); const mat=new THREE.MeshPhongMaterial({color:0xff4444});
  const mesh=new THREE.Mesh(geo,mat); mesh.position.set(x,y,z); scene.add(mesh);
  obs.push({mesh,x,y,z,w,h,d,mv,r,s,dir:1,sx:x});
}
function port(x,y,z){
  const geo=new THREE.TorusKnotGeometry(0.45,0.18,60,16); const mat=new THREE.MeshPhongMaterial({color:0x00ffff,emissive:0x00ffff,emissiveIntensity:2});
  const mesh=new THREE.Mesh(geo,mat); mesh.position.set(x,y,z); scene.add(mesh);
  portal={mesh,x,y,z,r:0};
}
function loadLvl(n){
  remLevel(); curLvl=n; collected=0; levelCrystals=0;
  let z=0,x=0;
  plat(0,0,0,6,1,6); cry(0,1,0); levelCrystals++;
  const cnt=6+Math.floor(n/2);
  for(let i=1;i<=cnt;i++){
    const dy=(i%3===0)?1.5:0; const dx=(i%2===0)?-3:3; const w=3+(i%3);
    const mv=(i%4===0&&n>=3); const disp=(i%5===0&&n>=7);
    const p=plat(dx,dy,z,w,1,3,{m:mv,disp:disp,mr:3,ms:0.5+n*0.1,c:disp?0xaa44aa:0x4a90e2});
    if(i%2===0){cry(dx,dy+1,z); levelCrystals++;}
    if(n>=4&&i%3===0){ob(dx,dy+0.5,z,1,1,1,true,2,1+n*0.2);}
    z-=5-n*0.15; x=dx;
  }
  port(x,0.6,z-2.5);
  document.getElementById('hud-lvl').textContent='المستوى: '+curLvl;
  updateHUD();
}
function updateHUD(){
  document.getElementById('hud-crys').textContent='البلورات: '+collected+'/'+levelCrystals;
  const pct=levelCrystals?Math.round(collected/levelCrystals*100):0;
  document.getElementById('hud-pct').textContent='التقدم: '+pct+'%';}
function burst(x,y,z){
  for(let i=0;i<8;i++) parts.push({x,y,z,vx:(Math.random()-0.5)*0.4,vy:Math.random()*0.4+0.2,vz:(Math.random()-0.5)*0.4,life:1});
}
addEventListener('keydown',e=>{keys[e.code]=true; if(e.code==='Escape'&&gameState==='PLAY')pauseGame();});
addEventListener('keyup',e=>{keys[e.code]=false;});
addEventListener('mousedown',e=>{if(gameState!=='PLAY')return; if(e.clientX<innerWidth/2){joy.active=true;joy.s={x:e.clientX,y:e.clientY};joy.c=joy.s;}else{pv.y=7;onGround=false;}});
addEventListener('mousemove',e=>{if(joy.active){joy.c={x:e.clientX,y:e.clientY};}});
addEventListener('mouseup',()=>{joy.active=false;});
addEventListener('touchstart',e=>{const t=e.touches[0]; if(gameState!=='PLAY')return; if(t.clientX<innerWidth/2){joy.active=true;joy.s={x:t.clientX,y:t.clientY};joy.c=joy.s;}else{pv.y=7;onGround=false;}},{passive:false});
addEventListener('touchmove',e=>{if(joy.active){const t=e.touches[0]; joy.c={x:t.clientX,y:t.clientY}; e.preventDefault();}},{passive:false});
addEventListener('touchend',()=>{joy.active=false;});
function gid(id){return document.getElementById(id);}
function show(s){
  gameState=s;
  gid('sc-start').style.display=s==='MENU'?'block':'none';
  gid('sc-lvls').style.display=s==='LVLS'?'block':'none';
  gid('sc-set').style.display=s==='SET'?'block':'none';
  gid('hud').style.display=s==='PLAY'?'block':'none';
  gid('sc-pause').style.display=s==='PAUSE'?'block':'none';
  gid('sc-win').style.display=s==='WIN'?'block':'none';
  gid('sc-dead').style.display=s==='DEAD'?'block':'none';
  gid('overlay').style.display=(s==='MENU'||s==='LVLS'||s==='SET')?'block':'none';
}
function startGame(){initAudio(); show('PLAY'); loadLvl(save.lvl); last=performance.now(); animate();}
function selectLvl(n){if(n>save.unlocked)return; loadLvl(n); show('PLAY'); last=performance.now(); animate();}
function pauseGame(){show('PAUSE');}
function resumeGame(){show('PLAY'); last=performance.now(); animate();}
function retry(){loadLvl(curLvl); show('PLAY'); last=performance.now(); animate();}
function nextLvl(){const nl=curLvl+1; if(nl>20){show('MENU');} else {save.unlocked=Math.max(save.unlocked,nl); saveGame(); loadLvl(nl); show('PLAY'); last=performance.now(); animate();}}
function die(){SND.die(); show('DEAD');}
function openLvls(){show('LVLS'); renderLvls();}
function openSet(){show('SET');}
function backMenu(){show('MENU');}
function renderLvls(){
  const c=gid('lvl-list'); c.innerHTML='';
  for(let i=1;i<=20;i++){
    const b=document.createElement('button');
    b.textContent='المستوى '+i;
    b.disabled=i>save.unlocked;
    b.onclick=()=>selectLvl(i);
    c.appendChild(b);
  }
}
function animate(){
  if(gameState!=='PLAY')return;
  const now=performance.now(); const dt=(now-last)/1000; last=now;
  let mx=0,mz=0;
  if(keys['KeyW']||keys['ArrowUp']) mz-=1;
  if(keys['KeyS']||keys['ArrowDown']) mz+=1;
  if(keys['KeyA']||keys['ArrowLeft']) mx-=1;
  if(keys['KeyD']||keys['ArrowRight']) mx+=1;
  if(joy.active){
    const dx=joy.c.x-joy.s.x, dy=joy.c.y-joy.s.y, dist=Math.hypot(dx,dy);
    if(dist>20){ joy.d={x:dx/dist,y:dy/dist}; mx+=joy.d.x*0.9; mz-=joy.d.y*0.9; }
  }
  if(keys['Space']&&onGround){ pv.y=7; onGround=false; SND.jump(); }
  pv.y-=0.018;
  player.position.x+=mx*0.12;
  player.position.z+=mz*0.12;
  player.position.y+=pv.y;
  pv.y*=0.95;
  onGround=false;
  plats.forEach(p=>{
    const dx=Math.abs(player.position.x-p.x), dz=Math.abs(player.position.z-p.z);
    if(dx<(p.w/2+0.35)&&dz<(p.d/2+0.35)){
      const top=p.y+p.h/2+0.25;
      if(player.position.y>p.y-p.h/2-0.25&&player.position.y<top+0.5&&pv.y<=0){
        player.position.y=top; pv.y=0; onGround=true;
      }
      if(p.m){ p.x+=p.dir*p.ms; if(Math.abs(p.x-p.sx)>p.mr)p.dir*=-1; p.mesh.position.x=p.x; }
    }
  });
  obs.forEach(o=>{
    if(o.mv){ o.x+=o.dir*o.s; if(Math.abs(o.x-o.sx)>o.r)o.dir*=-1; o.mesh.position.x=o.x; }
    const dx=Math.abs(player.position.x-o.x), dz=Math.abs(player.position.z-o.z);
    if(dx<0.6&&dz<0.6&&Math.abs(player.position.y-o.y)<0.6) die();
  });
  crys.forEach(c=>{
    const dx=Math.abs(player.position.x-c.x), dz=Math.abs(player.position.z-c.z);
    if(dx<0.5&&dz<0.5&&Math.abs(player.position.y-c.y)<0.8){
      scene.remove(c.mesh); SND.collect(); collected++; burst(c.x,c.y,c.z); updateHUD();
    }
    c.mesh.position.y=c.by+Math.sin(Date.now()*0.003)*0.2;
    c.mesh.rotation.y+=0.02;
  });
  crys=crys.filter(c=>scene.children.includes(c.mesh));
  if(portal){
    portal.mesh.rotation.y+=0.03; portal.mesh.position.y=portal.y+Math.sin(Date.now()*0.002)*0.15;
    const dx=Math.abs(player.position.x-portal.x), dz=Math.abs(player.position.z-portal.z);
    if(dx<0.8&&dz<0.8){ SND.portal(); levelComplete(); }
  }
  if(player.position.y<-20) die();
  camPivot.position.lerp(player.position,0.1);
  camera.position.lerp(new THREE.Vector3(player.position.x,player.position.y+5,player.position.z+8),0.1);
  camera.lookAt(camPivot.position);
  parts.forEach((p,i)=>{p.x+=p.vx;p.y+=p.vy;p.z+=p.vz;p.life-=0.05; if(p.life<=0)parts.splice(i,1);});
  renderer.render(scene,camera);
  requestAnimationFrame(animate);
}
function levelComplete(){
  SND.level();
  let stars=0; if(collected>=levelCrystals*0.5)stars=1; if(collected>=levelCrystals*0.8)stars=2; if(collected===levelCrystals)stars=3;
  const old=save.stars[curLvl]||0; if(stars>old)save.stars[curLvl]=stars;
  save.crystals+=collected; saveGame();
  gid('win-crys').textContent=collected;
  gid('win-stars').textContent='★'.repeat(stars)+'☆'.repeat(3-stars);
  show('WIN');
}
init3D(); loadSave(); renderLvls(); updateHUD(); show('MENU');