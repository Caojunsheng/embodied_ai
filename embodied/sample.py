"""Orthographic, colour-coded projection of simulated part poses, for CV calibration."""
import cv2, numpy as np, subprocess
from sim import load,Sim,SHAPES
from scipy.spatial.transform import Rotation
from itertools import product
r=Sim(load()).run('bridge',True,104)
assert r['ok']
proc=subprocess.Popen(['ffmpeg','-loglevel','error','-y','-f','rawvideo','-pix_fmt','bgr24','-s','720x400','-r','25','-i','-','-c:v','libx264','-pix_fmt','yuv420p','-movflags','faststart','sample.mp4'],stdin=subprocess.PIPE)
for f in r['frames'][::4]+[r['frames'][-1]]*32:
    img=np.full((400,720,3),246,np.uint8);img[320:]=212
    cv2.putText(img,'MUJOCO    /    FRONT PROJECTION',(22,36),cv2.FONT_HERSHEY_SIMPLEX,.55,(90,90,90),1,cv2.LINE_AA)
    for shape,p,color in zip(SHAPES,np.reshape(f[1],(-1,7))[-3:],[(38,51,219),(206,89,31),(0,193,251)]):
        corners=np.array(list(product([-.5,.5],repeat=3)))*shape
        pts=Rotation.from_quat(p[[4,5,6,3]]).apply(corners)+p[:3]
        xy=np.int32(pts[:,1:]*[1320,-1320]+[360,320])
        cv2.fillConvexPoly(img,cv2.convexHull(xy),color)
    proc.stdin.write(img.tobytes())
proc.stdin.close();assert proc.wait()==0
