"""Packs every picture into one sheet of 'print density' (white = light never reached the paper)."""
import io,json,os,sys,cairosvg,numpy as np
from PIL import Image,ImageFilter
from scipy import ndimage as nd
sys.path.insert(0,os.path.dirname(__file__));import species,draw
SVG=os.environ.get('PHYLOPIC',os.path.expanduser('~/art/phylopic-tools'))
meta={x['slug']:x for x in json.load(open(SVG+'/images_metadata.json'))['images']}
C=200;IN=184;COLS=13
keys=sorted({a for k in species.WEBS for _,a in species.rows(k)})
rows=-(-len(keys)//COLS);sheet=np.zeros((rows*C,COLS*C),np.uint8);art={};credits=[]
rng=np.random.default_rng(1);noise=nd.gaussian_filter(rng.normal(size=(IN*2,IN*2)),(1.2,3))[:IN*2,:IN*2];noise/=noise.std()
for i,k in enumerate(keys):
    src=draw.draw(k[1:]) if k[0]=='~' else open(f'{SVG}/images/{k}.svg').read()
    g=Image.open(io.BytesIO(cairosvg.svg2png(bytestring=src.encode(),output_width=900))).convert('RGBA')
    b=Image.new('RGBA',g.size,'white');b.alpha_composite(g);m=255-np.asarray(b.convert('L')).astype(float)
    m[m<24]=0
    if k[0]!='~': m=np.where(m>60,255,m)
    ys,xs=np.nonzero(m>40);m=m[ys.min():ys.max()+1,xs.min():xs.max()+1]
    f=IN/max(m.shape);im=Image.fromarray(m.astype(np.uint8)).resize((max(8,round(m.shape[1]*f)),max(8,round(m.shape[0]*f))),Image.LANCZOS)
    a=np.asarray(im).astype(float)/255
    # thin parts let some light through, thick parts none: that is what makes a photogram look like one
    d=nd.distance_transform_edt(np.pad(a>.5,1))[1:-1,1:-1];thick=1-np.exp(-d/7)
    soft=nd.gaussian_filter(a,.6);h,w=a.shape
    v=soft*(.70+.30*thick)*(1+.05*noise[:h,:w]*(1-thick*.5))
    y0=i//COLS*C+(C-h)//2;x0=i%COLS*C+(C-w)//2
    sheet[y0:y0+h,x0:x0+w]=np.clip(v*255,0,255).astype(np.uint8)
    art[k]=dict(x=int(x0),y=int(y0),w=int(w),h=int(h),ink=round(float(a.mean()),3))
    if k[0]!='~': credits.append(dict(name=meta[k]['organism'],by=meta[k]['credit'],license=meta[k]['license'],uid=meta[k]['uid']))
os.makedirs('art',exist_ok=True)
Image.fromarray(sheet).save('art/prints.webp',quality=88,method=6)
json.dump(dict(size=[sheet.shape[1],sheet.shape[0]],art=art),open('data/art.json','w'),separators=(',',':'))
json.dump(credits,open('data/credits.json','w'),ensure_ascii=False,indent=0)
print(sheet.shape,os.path.getsize('art/prints.webp'),len(keys))
