import {recognize} from '/studio/kits.mjs'
import {instruction} from '/planner.mjs'
import * as T from 'three'
import * as C from '/physics'
import {OrbitControls} from '/orbit'
import {examples,names,plan,local} from './plan.mjs'
const scene=new T.Scene(),camera=new T.PerspectiveCamera(36,1,.1,120),renderer=new T.WebGLRenderer({antialias:true}),main=document.querySelector('main')
main.append(renderer.domElement)
renderer.setPixelRatio(Math.min(devicePixelRatio,1.6))
renderer.setClearColor(0xe8eeef)
renderer.shadowMap.enabled=true
const orbit=new OrbitControls(camera,renderer.domElement)
orbit.maxPolarAngle=1.53
orbit.maxDistance=70
view.onclick=()=>{
 const d=Math.max(24,35/camera.aspect)
 orbit.target.set(-.45,2,0)
 camera.position.set(.22,.65,1).normalize().multiplyScalar(d).add(orbit.target)
 orbit.update()
}
view.onclick()
new ResizeObserver(()=>{let {clientWidth:w,clientHeight:h}=main;renderer.setSize(w,h);camera.aspect=w/h;camera.updateProjectionMatrix();view.onclick()}).observe(main)
scene.add(new T.HemisphereLight(0xffffff,0xd8e0ee,2))
let sun=new T.DirectionalLight(0xfff7e7,2.3)
sun.position.set(5,13,6);sun.castShadow=true
Object.assign(sun.shadow.camera,{left:-14,right:14,top:14,bottom:-14})
sun.shadow.mapSize.set(1024,1024);sun.shadow.bias=-.0004;scene.add(sun)
const V=(...a)=>new T.Vector3(...a),dark=0x234047,white=0xfafbf7,green=0x159c87
function mesh(g,c,x=0,y=0,z=0){
 let m=new T.Mesh(g,new T.MeshStandardMaterial({color:c,roughness:.55}))
 m.position.set(x,y,z);m.castShadow=m.receiveShadow=true;scene.add(m);return m
}
const box=(a,b,c,...args)=>mesh(new T.BoxGeometry(a,b,c),...args)
const cyl=(r,h,...args)=>mesh(new T.CylinderGeometry(r,r,h,40),...args)
box(18.6,.45,12.6,dark,0,-.3,0)
box(18.56,.1,12.56,white,0,-.05,0)
box(11.10,.012,9.10,0xcde1dd)
const grid=[]
for(let x=-5.5;x<=5.5;x++)grid.push(V(x,.012,-4.5),V(x,.012,4.5))
for(let z=-4.5;z<=4.5;z++)grid.push(V(-5.5,.012,z),V(5.5,.012,z))
scene.add(new T.LineSegments(new T.BufferGeometry().setFromPoints(grid),new T.LineBasicMaterial({color:0x81aca6})))
const colors=[0xf45840,0x18ac97,0xffb324,0x447cef,0xa679ed,0x00a4cf,0xf6789a,0x6fa234,0xff6233,0x665ce0,0xffad12,0x17b99a]
const dock=[-7.36,0]
box(3.44,.044,1.92,dark,dock[0],0,0)
box(3.24,.036,1.74,0xd1e1de,dock[0],.01,0)
for(const sign of [-1,1])box(.88,.028,.095,green,dock[0],.024,sign*.8)
function block(i){
 let c=colors[i]
 if(i>=5&&i<=9){
  const g=new T.CylinderGeometry([.49,.49,.34,0,0][i-5],i===9?.69:.49,1,[6,8,32,32,4][i-5])
  if(i===9)g.rotateY(Math.PI/4)
  return mesh(g,c)
 }
 if(i===10)return mesh(new T.SphereGeometry(.49,32,16,0,Math.PI*2,0,Math.PI/2).scale(1,1/.49,1).translate(0,-.5,0),c)
 if(i===1)return cyl(.49,1,c)
 if(i===0||i===2)return box(i===2?2.98:.98,1,.98,c)
 let s=new T.Shape()
 if(i===11){s.moveTo(-.49,-.5);s.lineTo(.49,.5);s.lineTo(.49,-.5)}
 else if(i===4){s.moveTo(-.49,-.5);s.lineTo(0,.5);s.lineTo(.49,-.5)}
 else{s.moveTo(-1.49,-.5);s.lineTo(-.8,-.5);s.absarc(0,-.5,.8,Math.PI,0,true);s.lineTo(1.49,-.5);s.lineTo(1.49,.5);s.lineTo(-1.49,.5)}
 return mesh(new T.ExtrudeGeometry(s,{depth:.98,bevelEnabled:false}).translate(0,0,-.49),c)
}
const supplies=colors.map((_,i)=>{
 const m=block(i)
 m.position.set(dock[0],.53,dock[1])
 return m
})
const base=V(0,1,-5.4),home=V(dock[0],3.2,dock[1])
cyl(.82,.3,dark,0,.15,-5.4);cyl(.6,.65,white,0,.62,-5.4);cyl(.61,.09,green,0,.79,-5.4)
const links=[.24,.19].map(r=>cyl(r,1,white)),joints=[.43,.36,.27].map(r=>mesh(new T.SphereGeometry(r,28,18),dark))
const palm=box(.56,.18,1.42,green),fingers=[-1,1].map(()=>box(.22,.77,.07,dark))
function arm(p,closed=false){
 let wrist=p.clone().add(V(0,.92,0)),d=wrist.clone().sub(base)
 let elbow=base.clone().lerp(wrist,.5).addScaledVector(V(-d.x*d.y,d.x*d.x+d.z*d.z,-d.z*d.y).normalize(),Math.sqrt(Math.max(0,49-d.lengthSq()/4)))
 let pts=[base,elbow,wrist]
 pts.forEach((q,i)=>joints[i].position.copy(q))
 links.forEach((l,i)=>{let v=pts[i+1].clone().sub(pts[i]);l.scale.y=v.length();l.position.copy(pts[i]).lerp(pts[i+1],.5);l.quaternion.setFromUnitVectors(V(0,1,0),v.normalize())})
 palm.position.copy(p).y+=.69
 fingers.forEach((f,i)=>f.position.copy(p).add(V(0,.29,(i?1:-1)*(closed?.525:.68))))
}
let world,placed=[],tasks=[],index,time,running,paused,item,version=0
function clear(){
 supplies.forEach(m=>m.visible=false);version++;running=paused=false;pause.textContent='暂停';bar.value=0;arm(home)
 for(let m of [...placed.map(a=>a.m),item])if(m){scene.remove(m);m.geometry.dispose();m.material.dispose()}
 item=null;placed=[];index=time=0
 world=new C.World({gravity:new C.Vec3(0,-9.81,0)})
 world.solver.iterations=24
 world.addBody(new C.Body({shape:new C.Box(new C.Vec3(9.3,.1,6.3)),position:new C.Vec3(0,-.1,0)}))
}
function release(m,{i,x,y,z,w}){
 let b=new C.Body({mass:w,position:new C.Vec3(x,y+.025,z)})
 const add=(a,h,u,v)=>b.addShape(new C.Box(new C.Vec3(a/2,h/2,.49)),new C.Vec3(u,v,0))
 if(i===5||i===6||i===7||i===8)b.addShape(new C.Cylinder(i===7?.34:i===8?.01:.49,.49,1,i===5?6:i===6?8:20))
 else if(i>=9)for(let n=0;n<8;n++){
  const r=.49*(1-n/8),v=new C.Vec3(i===11?.49-r:0,-.4375+n/8,0)
  b.addShape(i===10?new C.Cylinder(.49*Math.sqrt(1-(n/8)**2),.49*Math.sqrt(1-(n/8)**2),.125,16):new C.Box(new C.Vec3(r,.0625,i===11?.49:r)),v)
 }
 else if(i===1)b.addShape(new C.Cylinder(.49,.49,1,20))
 else if(i===3){add(2.98,.2,0,.4);for(let sign of [-1,1])add(.69,.8,sign*1.145,-.1)}
 else if(i===4)for(let n=0;n<8;n++)add(.98*(1-n/8),.125,0,-.4375+n/8)
 else add(w-.02,1,0,0)
 world.addBody(b);placed.push({m,b});item=null
}
function show(){
 supplies.forEach((m,i)=>m.visible=i===tasks[index]?.i)
 log.replaceChildren(...tasks.map(({i,x,z},j)=>{
 let el=document.createElement('div');el.style.color=j===index?'#147a69':'#728380'
 el.textContent=(j<index?'✓ ':j===index?'▸ ':'　')+(j+1)+'　'+names[i]+'　('+x+', '+z+')';return el
 }))
 bar.max=tasks.length;bar.value=index
}
let selected
function choose(k){
 selected=k;promptBox.value='';via.textContent='';clear();tasks=plan(examples[k]);show();msg.textContent='就绪 · '+k
 for(let b of choices.children)b.classList.toggle('active',b.textContent===k)
 if(document.querySelector('#engine').onchange)ready()
}
for(let k of Object.keys(examples)){let b=document.createElement('button');b.textContent=k;b.onclick=()=>choose(k);choices.append(b)}
choose(Object.keys(examples)[0])
reset.onclick=()=>choose(selected)
pause.onclick=()=>{if(running){paused=!paused;pause.textContent=paused?'继续':'暂停'}}
let config={},online=false,checking=0,working=false
const ui=id=>document.getElementById(id)
const engine=ui('engine'),note=ui('engineNote'),net=ui('net'),extra=ui('extra'),oneKey=ui('oneKey')
function isPrecision(text){
 const options=recognize(text)
 return options&&(options.kit==='bridge'||/精细|精密|细节|微缩|海湾灯塔/.test(text))?options:null
}
function ready(){
 const remote=engine.value==='deepseek' && promptBox.value.trim()
 const precision=engine.value==='local'&&isPrecision(promptBox.value)
 go.disabled=working||!!(remote&&!online)
 go.textContent=working?'模型规划中…':remote?'DeepSeek 规划并搭建':precision?'打开精细装配 ↗':'▶　开始搭建'
}
async function checkNetwork(){
 const id=++checking
 online=false;oneKey.hidden=true;oneKey.value='';ready()
 net.textContent='正在检查官方接口，检查时不发送密钥…'
 try{
   const r=await fetch('/deepseek-health')
   const health=await r.json()
   if(id!==checking)return
   online=health.online
 }catch{if(id!==checking)return}
 net.textContent=online?(config.deepseek?'已连通 · 使用服务器密钥':'已连通 · 可输入单次密钥，不保存'):
 '当前云端无法连接 api.deepseek.com。请在云环境网络设置中允许该域名。也可复制提示词，在模型中生成 JSON 后导入。'
 oneKey.hidden=!online||config.deepseek
 ready()
}
engine.onchange=()=>{
 checking++;oneKey.value='';extra.hidden=engine.value!=='deepseek'
 const free=engine.value==='local'
 note.textContent=free?'按示例名称匹配，也可逐层输入或粘贴坐标。':'只向所选模型发送造型描述和积木规则。按 API 用量计费，校验失败时重试一次。'
 promptBox.placeholder=free?'试试“两根六棱柱，横梁，三个圆锥”':'例如，搭一座有两个穹顶和中央拱门的海边宫殿'
 if(!extra.hidden)checkNetwork()
 ready()
}
promptBox.oninput=()=>{for(const b of choices.children)b.classList.toggle('active',!promptBox.value.trim()&&b.textContent===selected);ready()}
ui('check').onclick=checkNetwork
ui('copy').onclick=async()=>{
 copyArea.value=instruction+'\n造型：'+promptBox.value.trim()
 copyArea.hidden=false;copyArea.select()
 try{await navigator.clipboard.writeText(copyArea.value);net.textContent='已复制。将提示词发给模型，取得 JSON 后点“导入方案”。'}catch{net.textContent='请复制下方已选中的提示词。'}
}
ui('paste').onclick=()=>{copyArea.value='';copyArea.hidden=importPlan.hidden=false;copyArea.focus()}
ui('importPlan').onclick=()=>{
 try{
   const obj=JSON.parse(copyArea.value.trim().replace(/^```(?:json)?/i,'').replace(/```$/,''))
   const checked=plan(obj.blocks||obj)
   clear();tasks=checked;via.textContent='导入的 JSON · 已通过结构校验';show();running=true
 }catch{net.textContent='JSON 格式或支撑无效，请检查类型、坐标和层高。'}
}
fetch('/status').then(r=>r.json()).then(data=>{
 config=data;engine.options[2].hidden=!config.openai
 if(config.deepseek&&!promptBox.value&&engine.value==='local'){engine.value='deepseek';engine.onchange()}
}).catch(()=>{})
go.onclick=async()=>{
 if(working)return
 const options=engine.value==='local'&&isPrecision(promptBox.value)
 if(options){
   location.assign('/studio/?'+new URLSearchParams(options))
   return
 }
 clear();log.replaceChildren();via.textContent=''
 let id=version,text=promptBox.value.trim(),provider=engine.value
 try{
  if(!text){tasks=plan(examples[selected]);via.textContent='本地示例 · '+selected}
  else if(provider==='local'){tasks=plan(local(text));via.textContent='本地规则 · 未请求模型'}
  else{
   const temporary=oneKey.value.trim();oneKey.value=''
   if(provider==='deepseek'&&!online)throw Error('请检查 DeepSeek 网络连接')
   if(provider==='deepseek'&&!config.deepseek&&!temporary)throw Error('请提供本次使用的密钥')
   working=true;ready()
   msg.textContent='模型正在设计，完成校验后将自动搭建…'
   const r=await fetch('/plan',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({provider,text,temporary})})
   const data=await r.text();if(id!==version)return
   if(!r.ok)throw Error(data)
   const result=JSON.parse(data)
   tasks=plan(result.blocks)
   via.textContent=result.model+' · '+result.attempts+' 次请求 · '+tasks.length+' 块'
  }
  show();running=true
 }catch(e){if(id===version)msg.textContent=e.message}
 finally{working=false;ready()}
}
function step(dt){
 let t=tasks[index]
 if(t){
 let [x,z]=dock,a=V(x,.53,z),b=V(t.x,t.y+.025,t.z)
 const high=p=>V(p.x,7.92,p.z)
 let path=[index?high(a):home,high(a),a,high(a),high(b),b,high(b),high(a)]
 let n=Math.floor(time),u=time-n,p=path[n].clone().lerp(path[n+1],u*u*(3-2*u))
 if(n>=2&&n<5){supplies[t.i].visible=false;item??=block(t.i);item.position.copy(p)}
 if(n>=5&&item)release(item,t)
 arm(p,!!item)
 msg.textContent=(index+1)+' / '+tasks.length+'　'+['接近','下探','抓取','搬运','放置','松开','返回'][n]+' · '+names[t.i]
 time+=dt*2
 if(time>=7){time=0;index++;show()}
 }else if((time+=dt)<=1){
 arm(V(dock[0],7.92,dock[1]).lerp(home,time*time*(3-2*time)))
 }else{
 running=false;arm(home)
 let bad=placed.filter(({b},i)=>{let t=tasks[i];return b.position.distanceTo(new C.Vec3(t.x,t.y,t.z))>.13||Math.abs(b.quaternion.w)<.99})
 msg.textContent=bad.length?'有 '+bad.length+' 块偏移，请检查结构':'搭建完成 · '+placed.length+' 块位置正常'
 }
 world.step(1/120)
 for(let {m,b} of placed){m.position.copy(b.position);m.quaternion.copy(b.quaternion)}
}
let last=performance.now(),acc=0
renderer.setAnimationLoop(now=>{
 if(running&&!paused){acc+=Math.min(.1,(now-last)/1000)*Number(speed.value);while(acc>=1/120&&running){step(1/120);acc-=1/120}}
 last=now;renderer.render(scene,camera)
})

names.forEach((name,i)=>{
 const btn=document.createElement('button')
 btn.textContent=name
 btn.style.borderLeft='5px solid #'+colors[i].toString(16).padStart(6,'0')
 btn.onclick=()=>{promptBox.value+=(promptBox.value?'，':'')+name;promptBox.oninput();promptBox.focus()}
 palette.append(btn)
})
