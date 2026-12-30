"""Reconstruct conservative infill masses on the Google Temporal 2023 4 m grid."""
import json, runpy, sys
from pathlib import Path
import numpy as np
from rasterio.warp import transform
from shapely import STRtree, box, Point

base=Path(__file__).parent
ms=runpy.run_path(str(base/'supplement-buildings.py'))
out=ms['OUT']
district,landscape=ms['city_grid']()
district['buildings'].extend(json.loads((out/'extra-buildings.json').read_text()))
keys=[(i,j) for i in range(-1,6) for j in range(-1,6)]
for i,j in keys:
    if max(i,j)>1:
        for *tags,ring in json.loads((out/'map'/f'{i}_{j}-roofs.json').read_text()):
            district['buildings'].append([*tags,[(x+i*2500,z+j*2500) for x,z in ring]])
print('Existing buildings',len(district['buildings']),flush=True)
blocked=STRtree(list(ms['exclusions'](district,landscape)))
del district,landscape
# Keep the new worksite, civic forecourts and outlying launch pads open.
reserved=STRtree([Point(10227,7231).buffer(18),box(8890,2967,9017,3059),
                  box(9995,7165,10060,7251),box(9280,8443,9360,8518)])
grid=np.full((2,4676,4726),-99,dtype=np.float32)
for tile in runpy.run_path(str(base/'build-height-grid.py'))['TILES']:
    with np.load(Path(sys.argv[1])/(tile+'.npz')) as data:
        col,row=int((data['x']-217900)/4),int((1934100-data['y'])/4)
        a=data['grid']
        grid[:,row:row+a.shape[1],col:col+a.shape[2]]=a
total=0
for i,j in keys:
    # One metre inside each edge. Sample all tiles in the same east/south frame.
    axis=np.arange(-1248,1248,4)+2
    x,z=np.meshgrid(axis+i*2500,axis+j*2500)
    east,north=transform(4326,32644,78.386+x.ravel()/106230,17.437-z.ravel()/110680)
    h,c=grid[:,((1934100-np.array(north))/4).astype(int),((np.array(east)-217900)/4).astype(int)].reshape(2,*x.shape)
    good=(c>=.65)&(h>=3)&(h<=85)
    rr,cc=np.where(good)
    xx,zz=x[rr,cc],z[rr,cc]
    bad=blocked.query(box(xx-2,zz-2,xx+2,zz+2),predicate='intersects')[0]
    good[rr[bad],cc[bad]]=False
    available=good.copy()
    good &= c>=.8
    roofs=[]
    for w,d in [(5,4),(4,5),(4,3),(3,4),(3,3),(3,2),(2,3),(2,2)]:
        mask=np.lib.stride_tricks.sliding_window_view(good,(d,w)).all(axis=(-2,-1))
        for r,k in zip(*np.where(mask)):
            patch=good[r:r+d,k:k+w]
            if not patch.all():continue
            height=h[r:r+d,k:k+w]
            if np.ptp(height)>max(6,np.mean(height)*.6):continue
            patch[:]=False
            roofs.append([int(axis[k]-2),int(axis[r]-2),w*4,d*4,round(float(np.median(height)),1)])
    # Recover the gaps left by the first pass. Allow mixed-confidence
    # edges only where the rectangle as a whole has strong roof evidence.
    for u,v,w,d,_ in roofs:
        r,k=(v+1248)//4,(u+1248)//4
        available[r:r+d//4,k:k+w//4]=False
    rr,cc=np.where(available)
    xx,zz=x[rr,cc],z[rr,cc]
    keepout=reserved.query(box(xx-2,zz-2,xx+2,zz+2),predicate='intersects')[0]
    available[rr[keepout],cc[keepout]]=False
    for w,d in [(4,3),(3,4),(3,3),(3,2),(2,3),(2,2),(4,1),(1,4),(3,1),(1,3)]:
        mask=np.lib.stride_tricks.sliding_window_view(available,(d,w)).all(axis=(-2,-1))
        for r,k in zip(*np.where(mask)):
            patch=available[r:r+d,k:k+w]
            if not patch.all():continue
            height=h[r:r+d,k:k+w]
            score=c[r:r+d,k:k+w]
            narrow=min(w,d)==1
            if score.mean()<.8 or (narrow and (score.min()<.8 or height.max()>15)):continue
            if np.ptp(height)>max(4,np.mean(height)*.45):continue
            patch[:]=False
            roofs.append([int(axis[k]-2),int(axis[r]-2),w*4,d*4,round(float(np.median(height)),1)])
    (out/'map'/f'{i}_{j}-infill.json').write_text(json.dumps(roofs,separators=(',',':')))
    total+=len(roofs)
    print(i,j,len(roofs),flush=True)
print('Total',total)
