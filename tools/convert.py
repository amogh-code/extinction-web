"""Turns the published network files into data/raw/*.json.
Flow webs: R package enaR (Borrett & Lau), originals by Ulanowicz and co-workers.
Test webs: R package cheddar (Hudson et al.)."""
import json,os,sys;sys.path.insert(0,os.path.dirname(__file__))
from load import *
os.makedirs('data/raw',exist_ok=True)
L=list(ena().items())
r=lambda x:float('%.5g'%x)
for key,i in dict(chesapeake=37,marsh=47,swamp=49,bay=57).items():
    n,v=L[i];val,T=net(v)
    json.dump(dict(source=str(n),names=[str(x['vertex.names']) for x in val],living=[int(bool(x['living'])) for x in val],
      B=[r(float(x['storage'])) for x in val],R=[r(float(x['respiration'])) for x in val],ex=[r(float(x['export'])) for x in val],
      imp=[r(float(x['input'])) for x in val],flows=[[int(a),int(b),r(T[a,b])] for a,b in zip(*np.nonzero(T))]),open(f'data/raw/{key}.json','w'),separators=(',',':'))
    print(key,len(val),(T>0).sum())
os.makedirs('test/data',exist_ok=True)
def u(d,k): return next(d[q] for q in d if str(q)==k)
for f in ['TL84','TL86','Benguela','YthanEstuary','SkipwithPond']:
    c=rdata.conversion.convert(rdata.parser.parse_file(H+'cheddar/data/%s.RData'%f),constructor_dict={},force_default_encoding=True,default_encoding='latin1')
    x=c[f];nd=u(x,'nodes');tl=u(x,'trophic.links')
    g=lambda k:[None if str(z)=='nan' else (float(z) if not isinstance(z,str) else str(z)) for z in u(nd,k)] if any(str(q)==k for q in nd) else None
    dec=lambda c: [str(z) for z in c]
    try:o=dict(names=dec(u(nd,'node')),M=g('M'),N=g('N'),category=dec(u(nd,'category')) if any(str(q)=='category' for q in nd) else None,links=[[a,b] for a,b in zip(dec(u(tl,'resource')),dec(u(tl,'consumer')))])
    except Exception as e: print(f,e,list(nd));continue
    json.dump(o,open(f'test/data/{f}.json','w'));print(f,len(o['names']),len(o['links']),list(map(str,nd)))
