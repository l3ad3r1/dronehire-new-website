"""Merge filtered Google roof outlines with raster infill, in simulator metres."""
from pathlib import Path
import json, runpy, sys
import numpy as np
from rasterio.warp import transform
from shapely import Polygon, STRtree, box, Point

base=Path(__file__).parent
out=base.parent/'public'/'flight-lab'/'map'
keys=[(i,j) for i in range(-1,6) for j in range(-1,6)]
reserved=[Point(10227,7231).buffer(18),box(8890,2967,9017,3059),
          box(9995,7165,10060,7251),box(9280,8443,9360,8518)]
for i,j in keys:
    for x,z,w,d,_ in json.loads((out/f'{i}_{j}-infill.json').read_text()):
        a,b=x+i*2500,z+j*2500
        reserved.append(box(a+.5,b+.5,a+w-.5,b+d-.5))
index=STRtree(reserved)
selected=[]
for *_,ring in json.loads(Path(sys.argv[1]).read_text()):
    shape=Polygon(ring)
    if not index.query(shape,predicate='dwithin',distance=.4).size:
        selected.append((shape,ring))
# The same 2023 satellite height windows used for the main building layer.
grid=np.full((2,4676,4726),-99,dtype=np.float32)
for tile in runpy.run_path(str(base/'build-height-grid.py'))['TILES']:
    with np.load(Path(sys.argv[2])/(tile+'.npz')) as data:
        col,row=int((data['x']-217900)/4),int((1934100-data['y'])/4)
        a=data['grid']
        grid[:,row:row+a.shape[1],col:col+a.shape[2]]=a
centres=np.array([p.representative_point().coords[0] for p,_ in selected])
east,north=transform(4326,32644,78.386+centres[:,0]/106230,17.437-centres[:,1]/110680)
heights,confidence=grid[:,((1934100-np.array(north))/4).astype(int),((np.array(east)-217900)/4).astype(int)]
tiles={key:[] for key in keys}
for (shape,ring),h,c in zip(selected,heights,confidence):
    x,z,u,v=shape.bounds
    i,j=int(((x+u)/2+1250)//2500),int(((z+v)/2+1250)//2500)
    points=[[round(a-i*2500,1),round(b-j*2500,1)] for a,b in ring]
    height=round(float(h),1) if c>=.65 and 3<=h<=85 else 0
    tiles[i,j].append(['yes','',height,points])
for (i,j),rows in tiles.items():
    (out/f'{i}_{j}-google.json').write_text(json.dumps(rows,separators=(',',':')))
print('Additional Google polygons',len(selected),'estimated heights',sum(bool(r[2]) for rows in tiles.values() for r in rows))
