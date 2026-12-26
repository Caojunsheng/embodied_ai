import * as T from 'three'
import {OrbitControls} from '/orbit'
const $=id=>document.getElementById(id)
const scene=new T.Scene(),cam=new T.PerspectiveCamera(35,1,.005,30),stage=$('stage')
cam.up.set(0,0,1)
const renderer=new T.WebGLRenderer({alpha:true,antialias:true})
renderer.setPixelRatio(Math.min(devicePixelRatio,1.6))
renderer.shadowMap.enabled=true
renderer.shadowMap.type=T.PCFSoftShadowMap
stage.append(renderer.domElement)
const orbit=new OrbitControls(cam,renderer.domElement)
orbit.maxPolarAngle=1.52;orbit.minDistance=.19;orbit.maxDistance=3
const sunlight=new T.DirectionalLight(0xfff7e8,2.15)
sunlight.position.set(1.2,-1,2.35);sunlight.castShadow=true
Object.assign(sunlight.shadow.camera,{left:-1,right:1,top:1,bottom:-1,near:.1,far:5})
sunlight.shadow.mapSize.set(1536,1536);sunlight.shadow.normalBias=.00065
const sky=new T.HemisphereLight(0xf9ffff,0xc3d0e4,1.82)
sky.position.set(0,0,2)
scene.add(sky,sunlight)
const parts=Array.from({length:14},()=>{let g=new T.Group();scene.add(g);return g})
const vec=(...a)=>new T.Vector3(...a)
function mesh(g,c,parent=scene,x=0,y=0,z=0){
 const m=new T.Mesh(g,new T.MeshStandardMaterial({color:c,roughness:.56,metalness:.035}))
 m.castShadow=m.receiveShadow=true;m.position.set(x,y,z);parent.add(m);return m
}
const box=(dims,...p)=>mesh(new T.BoxGeometry(...dims),...p)
box([1.02,.96,.046],0x243e4b,scene,.32,0,-.029)
box([1.02,.96,.008],0x11a38e,scene,.32,0,-.009)
box([1.02,.96,.008],0xfafcfc,scene,.32,0,-.004)
box([.5,.7,.001],0xe3efee,scene,.45,0,-.00025)
let grid=[]
for(let i=0;i<=10;i++)grid.push(.2+.05*i,-.35,.0004,.2+.05*i,.35,.0004)
for(let i=0;i<=14;i++)grid.push(.2,-.35+.05*i,.0004,.7,-.35+.05*i,.0004)
const lines=new T.BufferGeometry()
lines.setAttribute('position',new T.Float32BufferAttribute(grid,3))
scene.add(new T.LineSegments(lines,new T.LineBasicMaterial({color:0xb9d5d2})))
for(const x of [-.155,.795])for(const y of [-.445,.445]){
 let bolt=mesh(new T.CylinderGeometry(.009,.009,.004,16),0x889ba0,scene,x,y,0)
 bolt.rotation.x=Math.PI/2
}
const sizes=[[.04,.04,.04],[.04,.04,.04],[.038,.15,.024]]
const colors=[0xf14132,0x246de4,0xffb301]
sizes.forEach((dims,i)=>box(dims,colors[i],parts[11+i]))
const guides=new T.Group()
scene.add(guides)
function targets(goals){
 while(guides.children.length){const a=guides.children[0];guides.remove(a);a.geometry.dispose();a.material.dispose()}
 goals.forEach((p,i)=>{
  const m=new T.LineSegments(new T.EdgesGeometry(new T.BoxGeometry(...sizes[i])),new T.LineBasicMaterial({color:colors[i],transparent:true,opacity:.62}))
  m.position.fromArray(p);guides.add(m)
 })
}
function setQ(obj,q){obj.quaternion.set(q[1],q[2],q[3],q[0])}
async function loadRobot(){
 const [items,buf]=await Promise.all([fetch('/lab/panda.json').then(r=>r.json()),fetch('/lab/panda.bin').then(r=>r.arrayBuffer())])
 for(const o of items){
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.BufferAttribute(new Float32Array(buf,o.offset,o.n*3),3))
  g.setIndex(new T.BufferAttribute(new Uint32Array(buf,o.indices,o.count),1))
  if(o.indices===o.offset+o.n*24)g.setAttribute('normal',new T.BufferAttribute(new Float32Array(buf,o.offset+o.n*12,o.n*3),3))
  else g.computeVertexNormals()
  const m=mesh(g,new T.Color(...o.color).convertSRGBToLinear(),parts[o.body],...o.xyz)
  setQ(m,o.q)
 }
}
let view=0,dirty=true
function select(nodes,node){for(const b of nodes)b.classList.toggle('sel',b===node)}
function camera(n){
 view=n;orbit.enabled=n===0
 const buttons=document.querySelectorAll('.views button');select(buttons,buttons[n])
 cam.up.set(0,0,1)
 const ratio=Math.max(1,1.15/cam.aspect)
 cam.fov=35
 if(n===0){
  orbit.target.set(.28,0,.246)
  cam.position.copy(orbit.target).add(vec(1.38,-.83,.79).multiplyScalar(ratio*1.155))
  orbit.update()
 }else if(n===1){
  cam.up.set(-1,0,0);cam.position.set(.35,0,1.96*ratio);cam.lookAt(.35,0,0)
 }else cam.fov=70
 cam.updateProjectionMatrix()
 dirty=true
}
document.querySelectorAll('.views button').forEach((b,i)=>b.onclick=()=>camera(i))
new ResizeObserver(()=>{
 const w=stage.clientWidth,h=stage.clientHeight
 renderer.setSize(w,h);cam.aspect=w/h;camera(view)
}).observe(stage)
orbit.addEventListener('change',()=>dirty=true)
let frame=0,playing=false,initial,current,clock=0,last=0,tab=0,task='bridge',pending=false,commands=[],vision=null,requestData
const names={single:'单块搬运',stack:'双块堆叠',bridge:'三块积木搭桥'}
function status(s,fail=false){$('info').textContent=s;$('info').classList.toggle('fail',fail)}
function play(value){playing=value;$('play').textContent=playing?'暂停':frame>0&&frame===current.frames.length-1?'重播':'播放'}
function jump(index){
 frame=index
 const [t,poses,q,tcp,c]=current.frames[index]
 for(const [i,p] of parts.entries()){
  p.position.fromArray(poses,i*7);setQ(p,poses.slice(i*7+3,i*7+7))
 }
 $('time').textContent=t.toFixed(2)+' / '+current.frames.at(-1)[0].toFixed(2)+' s'
 $('phase').textContent=current.events.findLast(([i])=>i<=frame)?.[1]||'待机'
 $('width').textContent=((q[7]+q[8])*1000).toFixed(1)+' mm'
 $('touch').textContent=Math.max(...c)+' / 2'
 $('tcp').textContent='XYZ　'+tcp.map(n=>(n*1000).toFixed(1)).join('  ')+' mm'
 $('jointsLog').textContent=q.slice(0,7).map((v,i)=>'J'+(i+1)+' '+(v*180/Math.PI).toFixed(1)+'°').join('   ')
 $('timeline').value=frame
 guides.visible=frame<current.frames.length-1
 dirty=true
}
function display(r,index=0,run=false){
 current=r
 $('timeline').max=r.frames.length-1
 $('play').disabled=$('save').disabled=r===initial
 targets(r.goals);jump(index);clock=r.frames[index][0];play(run)
}
function animate(now){
 if(playing){
  clock+=Math.min((now-last)/1000,.15)*parseFloat($('rate').value)
  const i=Math.min(current.frames.length-1,Math.floor(clock*25+.0001))
  if(i!==frame)jump(i)
  if(i>=current.frames.length-1)play(false)
 }
 last=now
 if(dirty){
  if(view===2){
   const hand=parts[8]
   const wrist=(x,y,z)=>vec(x,y,z).applyQuaternion(hand.quaternion).add(hand.position)
   cam.position.copy(wrist(.076,0,.039))
   cam.up.copy(vec(1,0,0).applyQuaternion(hand.quaternion));cam.lookAt(wrist(0,0,.133))
  }
  renderer.render(scene,cam);dirty=false
 }
}
renderer.setAnimationLoop(animate)
$('play').onclick=()=>{if(!current)return;if(frame>=current.frames.length-1){clock=0;jump(0)}play(!playing)}
$('timeline').oninput=()=>{if(!current)return;play(false);jump(+$('timeline').value);clock=current.frames[frame][0]}
$('save').onclick=()=>{
 const blob=new Blob([JSON.stringify({request:requestData,format:['s','body[x,y,z,qw,qx,qy,qz] in m','qpos_rad_m','tcp_m','finger_contacts'],...current})],{type:'application/json'})
 const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='panda-'+Date.now()+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000)
}
async function post(data){
 const r=await fetch('/lab/run',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)})
 if(!r.ok)throw Error((await r.text()).slice(0,110))
 return r.json()
}
function refresh(){
 $('run').disabled=pending||!initial||(tab===2&&!vision)
 $('run').textContent=pending?'计算中…':tab===1?'执行下一步':tab===2?'按照视频搭桥':'▶　运行仿真'
 $('count').textContent=commands.length+' / 12 步'
 $('reset').disabled=pending
 document.querySelectorAll('.tabs button,#tasks button,aside input,aside select,#sample').forEach(el=>el.disabled=pending)
}
function reset(){
 commands=[]
 if(initial)display(initial)
 $('metrics').textContent='运行后查看各块位置误差和静置检测结果。'
 $('title').textContent=tab===1?'手动控制':tab===2?'视频示范':names[task]
 status(tab===2?'请先选择视频或试用样片':'就绪 · 运行后可拖动时间轴逐帧查看')
 refresh()
}
$('reset').onclick=reset
document.querySelectorAll('.tabs button').forEach((b,i)=>b.onclick=()=>{
 tab=i;select(document.querySelectorAll('.tabs button'),b)
 ;['auto','manual','demo'].forEach((x,j)=>$(x).hidden=i!==j)
 reset();if(tab===2&&vision)status('已识别桥形，可开始复现')
})
document.querySelectorAll('#tasks button').forEach(b=>b.onclick=()=>{
 task=b.dataset.id;select(document.querySelectorAll('#tasks button'),b)
 $('options').hidden=task!=='bridge';reset()
})
$('span').oninput=()=> $('span').nextElementSibling.textContent=$('span').value+' mm'
$('mode').onchange=()=>{$('xyz').hidden=$('mode').value!=='xyz';$('joints').hidden=!$('xyz').hidden}
function slider(id,name,min,max,value,unit){
 let l=document.createElement('label');l.className='range';l.textContent=name
 let el=document.createElement('input'),out=document.createElement('output')
 Object.assign(el,{type:'range',min,max,value})
 el.oninput=()=>out.textContent=el.value+unit;el.oninput()
 l.append(el,out);$(id).append(l)
}
const read=id=>Array.from($(id).querySelectorAll('input'),x=>Number(x.value))
$('run').onclick=async()=>{
 play(false);pending=true;refresh();status('云端正在计算关节运动和接触力…')
 const req=tab===0?{task,span:+$('span').value,reverse:$('reverse').checked,seed:$('randomize').checked?Math.floor(1+Math.random()*999999):0}:
 tab===1?{task:'manual',commands:[...commands,{[$('mode').value]:read($('mode').value),grip:read('grip')[0]}]}:
 {task:'bridge',reverse:vision.reverse,span:vision.span}
 try{
  const r=await post(req);requestData=req
  if(tab===1)commands=req.commands
  const start=tab===1?r.events.at(-1)[0]:0
  display(r,start,true)
  status(tab===1?'指令已计算 · 正在回放':r.ok?'静置检测通过 · 共 '+r.frames.at(-1)[0]+' 秒':r.error||'静置检测未通过',r.ok===false)
  $('metrics').textContent=tab===1?'手动指令只记录实际轨迹，不判定搭建成功。':
   '最终位置误差 · '+r.errors.map((v,i)=>['红','蓝','黄'][i]+' '+v.toFixed(2)+' mm').join(' / ')+'。静置 1 秒，位置误差小于 5 mm 并检查速度。'+(req.seed?' 随机种子 '+req.seed:'')
 }catch(e){status(e.message,true)}
 finally{pending=false;refresh()}
}
let clipURL
function waitFor(v,event){
 return new Promise((res,rej)=>{
  const done=()=>{clearTimeout(timer);v.onerror=null;v['on'+event]=null}
  const timer=setTimeout(()=>{done();rej(Error('视频读取超时'))},12000)
  v['on'+event]=()=>{done();res()}
  v.onerror=()=>{done();rej(Error('无法解码，请使用 H.264 MP4 或 WebM'))}
 })
}
async function analyze(url){
 const v=$('clip'),cv=$('frameView'),ctx=cv.getContext('2d')
 pending=true;vision=null;reset();cv.hidden=true;status('正在提取视频最后三帧…')
 try{
  const loaded=waitFor(v,'loadedmetadata');v.src=url;await loaded
  if(!Number.isFinite(v.duration)||v.duration<1)throw Error('视频应至少有 1 秒')
  const scale=Math.min(1,560/Math.max(v.videoWidth,v.videoHeight))
  cv.width=Math.round(v.videoWidth*scale);cv.height=Math.round(v.videoHeight*scale)
  const images=[]
  for(const dt of [.8,.45,.1]){
   const ready=waitFor(v,'seeked');v.currentTime=v.duration-dt;await ready
   ctx.drawImage(v,0,0,cv.width,cv.height);images.push(cv.toDataURL('image/jpeg',.84).split(',')[1])
  }
  cv.hidden=false
  vision=await post({task:'vision',images})
  ctx.strokeStyle='#09edbe';ctx.lineWidth=3
  for(const box of vision.boxes)ctx.strokeRect(...box)
  status('已识别 · '+(vision.reverse?'左蓝右红':'左红右蓝')+' · 桥墩间距 '+vision.span+' mm')
 }catch(e){status(e.message,true)}
 finally{pending=false;refresh()}
}
$('file').onchange=()=>{const f=$('file').files[0];if(f){if(clipURL)URL.revokeObjectURL(clipURL);clipURL=URL.createObjectURL(f);analyze(clipURL)}}
$('sample').onclick=async()=>{const url=URL.createObjectURL(await (await fetch('/lab/sample.mp4')).blob());try{await analyze(url)}finally{URL.revokeObjectURL(url)}}
async function boot(){
 const [r]=await Promise.all([post({task:'init'}),loadRobot()])
 initial=r
 slider('xyz','X',250,650,386,' mm');slider('xyz','Y',-320,320,-215,' mm');slider('xyz','Z',16,460,150,' mm')
 r.ranges.forEach(([a,b],i)=>slider('joints','J'+(i+1),Math.ceil(a),Math.floor(b),Math.round(r.frames[0][2][i]*180/Math.PI),'°'))
 slider('grip','开度',0,80,75,' mm')
 reset();$('loading').hidden=true
}
boot().catch(e=>{$('loading').textContent='加载失败 · '+e.message;status('请刷新重试',true)})
