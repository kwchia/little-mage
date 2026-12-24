# Paints the twin's shirt: Keaton's mage with a star in place of the moon. Uses the painter from
# the project's shared folder (concept-art/source/animation), copied to /tmp/art, like the approved mage.
import sys;sys.path.insert(0,'/tmp/art')
import numpy as np,json
import parts as P
from PIL import Image
m=[s for s in P.F if s.name=='moon'][0]
t=np.radians(-90)+np.arange(10)*np.pi/5;r=np.where(np.arange(10)%2==0,64,29)
m.pts=np.c_[566+r*np.cos(t),812+r*np.sin(t)]
A=str(__import__('pathlib').Path(__file__).resolve().parent.parent/'live')+'/';F=json.load(open(A+'sprites.json'))
for sh,n,o,x,y in P.job('torso'):
    k='twin'+sh[1];Image.fromarray(o).save(A+k+'.webp',quality=88);F[k]={'torso':[0,0,o.shape[1],o.shape[0],x,y]}
json.dump(F,open(A+'sprites.json','w'))
