"""Franka + parallel gripper. All translations in metres, quaternions wxyz."""
from pathlib import Path
import sys, json, math
import numpy as np
import mujoco as mj
from scipy.spatial.transform import Rotation
import xml.etree.ElementTree as ET

ROOT=Path(__file__).resolve().parent
START=np.array([0.,-.38,0.,-2.15,0.,1.77,-np.pi/4,.039,.039])
DOWN=np.array([[0.,1,0],[1,0,0],[0,0,-1]])
OFFSET=.103
PARTS=['红方块','蓝方块','金色横梁']
SHAPES=[(.04,.04,.04),(.04,.04,.04),(.038,.15,.024)]
ORIG=np.array([[.386,-.215,.020],[.386,.215,.020],[.58,0,.012]])
CACHE=ROOT/'workcell.mjb'

def compile_model():
    tree=ET.parse(ROOT/'panda.xml')
    root=tree.getroot()
    root.remove(root.find('keyframe'))
    root.find('compiler').set('meshdir',str(ROOT/'assets'))
    root.find('option').attrib.update(timestep='0.002',cone='elliptic',impratio='10',iterations='40')
    world=root.find('worldbody')
    for body in world.iter('body'):
        body.set('gravcomp','1')
    # Stiffer pad servo than stock, with a limited force and compliant contact.
    grip=root.find("actuator/general[@name='actuator8']")
    grip.attrib.update(gainprm=str(1400*.04/255),biasprm='0 -1400 -16',forcerange='-34 34')
    ET.SubElement(world,'geom',name='desk',type='box',size='.51 .48 .025',pos='.32 0 -.025',friction='1 .005 .0001')
    for i,shape in enumerate(SHAPES):
        b=ET.SubElement(world,'body',name='part'+str(i),pos=' '.join(map(str,ORIG[i])))
        ET.SubElement(b,'freejoint')
        ET.SubElement(b,'geom',type='box',size=' '.join(str(v/2) for v in shape),
                      mass='.052' if i<2 else '.078',friction='1.35 .005 .0002',condim='4',
                      solref='.004 1',solimp='.97 .99 .001',priority='2')
    model=mj.MjModel.from_xml_string(ET.tostring(root,encoding='unicode'))
    mj.mj_saveModel(model,str(CACHE))
    return model

def load():
    if not CACHE.exists() or CACHE.stat().st_mtime<max((ROOT/'panda.xml').stat().st_mtime,Path(__file__).stat().st_mtime):
        return compile_model()
    return mj.MjModel.from_binary_path(str(CACHE))

def export(m):
    """Use MuJoCo's own visual mesh transforms in the WebGL player."""
    out=[]
    with (ROOT/'panda.bin').open('wb') as f:
        for g in range(m.ngeom):
            if m.geom_group[g]!=2:continue
            k=m.geom_dataid[g]
            if k<0:continue
            a=m.mesh_vertadr[k]; n=m.mesh_vertnum[k]
            b=m.mesh_faceadr[k]; count=m.mesh_facenum[k]*3
            desc=dict(body=int(m.geom_bodyid[g])-1,xyz=m.geom_pos[g].tolist(),q=m.geom_quat[g].tolist(),
                      color=m.mat_rgba[m.geom_matid[g],:3].tolist(),offset=f.tell(),n=int(n),count=int(count))
            m.mesh_vert[a:a+n].astype('<f4').tofile(f)
            m.mesh_normal[m.mesh_normaladr[k]:m.mesh_normaladr[k]+n].astype('<f4').tofile(f) if hasattr(m,'mesh_normaladr') and m.mesh_normalnum[k]==n else None
            desc['indices']=f.tell()
            m.mesh_face[b:b+count//3].astype('<u4').tofile(f)
            out.append(desc)
    (ROOT/'panda.json').write_text(json.dumps(out))

class Sim:
    def __init__(self,m,seed=0):
        self.m=m
        self.d=d=mj.MjData(m)
        self.ik=mj.MjData(m)
        self.hand=m.body('hand').id
        self.jaws=[m.body(i+'_finger').id for i in ['left','right']]
        self.ids=[m.body('part'+str(i)).id for i in range(3)]
        self.frames=[]
        self.events=[]
        self.q=START[:7].copy()
        d.qpos[:9]=START
        d.ctrl[:7]=self.q; d.ctrl[7]=255
        if seed:
            shifts=np.random.default_rng(seed).uniform(-.027,.027,(3,2))
            for i,xy in enumerate(shifts):d.qpos[9+7*i:11+7*i]+=xy
        mj.mj_forward(m,d)
        self.mark('待机')
        self.frame()
    def mark(self,label):
        self.events.append([len(self.frames),label])
    def tcp(self,d):
        return d.xpos[self.hand]+d.xmat[self.hand].reshape(3,3)[:,2]*OFFSET
    def contact(self,i):
        hits=set()
        for c in self.d.contact:
            a,b=self.m.geom_bodyid[c.geom]
            if self.ids[i] in (a,b):hits.update((a,b))
        return sum(j in hits for j in self.jaws)
    def frame(self):
        d=self.d
        pose=np.column_stack([d.xpos[1:],d.xquat[1:]]).round(6).flatten()
        self.frames.append([round(d.time,3),pose.tolist(),d.qpos[:9].round(5).tolist(),self.tcp(d).round(5).tolist(),[self.contact(i) for i in range(3)]])
    def solve(self,xyz,q):
        m,d=self.m,self.ik
        jp=np.zeros((3,m.nv)); jr=jp.copy()
        d.qpos[:7]=q
        for _ in range(65):
            mj.mj_kinematics(m,d);mj.mj_comPos(m,d)
            diff=xyz-self.tcp(d)
            rot=Rotation.from_matrix(DOWN@d.xmat[self.hand].reshape(3,3).T).as_rotvec()
            err=np.r_[diff,rot]
            if np.linalg.norm(err)<.00005:return d.qpos[:7].copy()
            mj.mj_jac(m,d,jp,jr,self.tcp(d),self.hand)
            j=np.vstack((jp[:,:7],jr[:,:7]))
            dq=j.T@np.linalg.solve(j@j.T+.0001*np.eye(6),err)
            d.qpos[:7]=np.clip(d.qpos[:7]+np.clip(dq,-.15,.15),m.jnt_range[:7,0]+.005,m.jnt_range[:7,1]-.005)
        raise ValueError('目标不可达，请缩小运动范围')
    def drive(self,q,opening,seconds):
        d=self.d
        start=d.ctrl.copy()
        target=np.r_[q,opening*255/.08]
        count=int(round(seconds/.002))
        for i in range(1,count+1):
            t=i/count; w=t*t*t*(10+t*(6*t-15))
            d.ctrl[:]=start+(target-start)*w
            mj.mj_step(self.m,d)
            if i%20==0:self.frame()
        self.q=q
    def move(self,label,xyz,op,seconds=.8,rest=.36):
        self.mark(label)
        q=self.q if xyz is None else self.solve(np.array(xyz),self.q)
        self.drive(q,op,seconds)
        self.drive(q,op,rest)
    def part(self,i):return self.d.xpos[self.ids[i]].copy()
    def pick(self,i,goal):
        name=PARTS[i]
        for attempt in range(2):
            x,y,z=self.part(i)
            self.move(('重试 · ' if attempt else '')+'接近'+name,[x,y,.151],.075,1.12)
            self.move('垂直下探',[x,y,max(.015,z+.001)],.075,.84)
            self.move('夹紧'+name,None,.017,.28,.2)
            self.move('抬升检测',[x,y,.151],.017,.84)
            if self.contact(i)==2 and self.part(i)[2]>.12:break
            self.move('松开复位',None,.075,.36)
        else:raise ValueError('抓取失败 · '+name)
        x,y,z=goal
        self.move('搬运'+name,[x,y,.151],.017,.96)
        if self.contact(i)!=2:raise ValueError('搬运时滑落 · '+name)
        delta=self.tcp(self.d)-self.part(i)
        self.move('对准支撑面',np.array([x,y,z+.002])+delta,.017,.96)
        self.move('释放'+name,None,.075,.32,.24)
        self.move('退回安全高度',[x,y,.151],.075,.84)
    def run(self,task='bridge',reverse=False,span=96):
        sign=-1 if reverse else 1
        dist=span/2000
        goals=[[.446,-sign*dist,.020],[.446,sign*dist,.020],[.446,0,.052]]
        if task=='stack':goals=[[.446,0,.020],[.446,0,.060]]
        if task=='single':goals=[[.446,0,.020]]
        error=''
        try:
            for i,g in enumerate(goals):self.pick(i,g)
            self.mark('返回初始姿态')
            self.drive(START[:7],.078,1.2)
        except ValueError as e:error=str(e)
        self.mark('静置检测')
        self.drive(self.q,self.d.ctrl[7]*.08/255,1.)
        errors=[round(float(np.linalg.norm(self.part(i)-g)*1000),2) for i,g in enumerate(goals)]
        ok=not error and max(errors)<5 and max(np.abs(self.d.qvel[9:]))<.015
        return dict(ok=bool(ok),error=error,errors=errors,goals=goals,events=self.events,frames=self.frames)
if __name__=='__main__':
    m=load()
    if 'export' in sys.argv:export(m)
    sim=Sim(m)
    r=sim.run()
    print(r['ok'],r['errors'],r['error'])
    for i,label in sim.events[1:]:
        t,p,q,h,c=sim.frames[i-1]
        print(t,label,np.round(h,4),c,np.round(np.reshape(p,(-1,7))[-3:,:3].flatten(),4))
