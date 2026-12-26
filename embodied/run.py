"""Read one validated request on stdin. Return a physical rollout or frame detections."""
import json, sys, math, base64
import numpy as np

def number(n,lo,hi):
    if type(n) not in (float,int) or not lo<=n<=hi:raise ValueError('控制参数超出范围')
    return n

def experiment(req):
    from sim import Sim,load,START,export
    m=load()
    seed=int(number(req.get('seed',0),0,1000000))
    sim=Sim(m,seed)
    task=req['task']
    if task=='init':
        return dict(frames=sim.frames,events=sim.events,errors=[],goals=[],ranges=np.degrees(m.jnt_range[:7]).round(1).tolist())
    if task in ('single','stack','bridge'):
        return sim.run(task,req.get('reverse') is True,number(req.get('span',96),80,116))
    if task!='manual':raise ValueError('任务类型错误')
    actions=req['commands']
    if not isinstance(actions,list) or not 1<=len(actions)<=12: raise ValueError('手动模式限 12 步，请重置后继续')
    for idx,a in enumerate(actions):
        width=number(a['grip'],0,80)/1000
        if 'xyz' in a:
            xyz=[number(x,*lim)/1000 for x,lim in zip(a['xyz'],[(250,650),(-320,320),(16,460)],strict=True)]
            sim.move(f'指令 {idx+1} · 末端定位',xyz,width,1.48,.44)
        else:
            q=np.radians([number(v,-180,220) for v in a['joints']])
            if q.shape!=(7,) or (q<m.jnt_range[:7,0]-.001).any() or (q>m.jnt_range[:7,1]+.001).any():raise ValueError('关节角度超出限制')
            sim.mark(f'指令 {idx+1} · 关节控制')
            sim.drive(q,width,1.8);sim.drive(q,width,.52)
    return dict(events=sim.events,frames=sim.frames,goals=[],errors=[])

def recognize(req):
    import cv2
    cv2.setNumThreads(1)
    def detect(raw):
        # Only receive downsampled JPEGs. OpenCV caps decompressed dimensions via env.
        img=cv2.imdecode(np.frombuffer(base64.b64decode(raw,validate=True),np.uint8),1)
        if img is None or max(img.shape[:2])>720:return None
        h,s,v=cv2.split(cv2.cvtColor(img,cv2.COLOR_BGR2HSV))
        boxes=[]
        for hue in [(h<10)|(h>=170),(h>=95)&(h<=133),(h>=16)&(h<=36)]:
            mask=np.uint8(hue&(s>85)&(v>65))*255
            contours=cv2.findContours(mask,cv2.RETR_EXTERNAL,cv2.CHAIN_APPROX_SIMPLE)[0]
            if not contours:return None
            obj=max(contours,key=cv2.contourArea)
            x,y,w,ht=cv2.boundingRect(obj)
            if cv2.contourArea(obj)<h.size*.002 or cv2.contourArea(obj)<.48*w*ht:return None
            boxes.append([x,y,w,ht])
        r,b,g=boxes
        if not all(.56<k[2]/k[3]<1.7 for k in [r,b]) or g[2]/g[3]<2:return None
        x1,x2=[k[0]+k[2]/2 for k in [r,b]]
        y1,y2=[k[1]+k[3]/2 for k in [r,b]]
        width=(r[2]+b[2])/2
        if abs(y1-y2)>.65*width or abs(x1-x2)<width or abs(x1-x2)>g[2]*1.1:return None
        if abs(g[0]+g[2]/2-(x1+x2)/2)>width*.55:return None
        if any(abs(g[1]+g[3]-k[1])>width*.5 for k in [r,b]):return None
        return dict(reverse=x1>x2,span=round(max(80,min(116,150*abs(x1-x2)/g[2]))),boxes=boxes)
    if len(req['images'])!=3:raise ValueError('需要三帧画面')
    seen=[detect(im) for im in req['images']]
    final=seen[-1]
    if not final or sum(1 for x in seen if x and x['reverse']==final['reverse'] and abs(x['span']-final['span'])<=10)<2:
        raise ValueError('未找到稳定桥形。请正面拍摄红蓝方块和上方的黄色横梁，结尾静止 1 秒。')
    return final

if __name__=='__main__':
    try:
        req=json.load(sys.stdin)
        out=recognize(req) if req.get('task')=='vision' else experiment(req)
        print(json.dumps(out,ensure_ascii=False,allow_nan=False,separators=(',',':')))
    except (ValueError,KeyError,TypeError,AttributeError,OverflowError) as e:
        print(json.dumps({'invalid': str(e)[:100] if isinstance(e,ValueError) else '参数无效'}))
