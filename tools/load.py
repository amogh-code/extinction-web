import rdata,os,warnings,numpy as np
warnings.filterwarnings('ignore')
H=os.path.expanduser('~/src/')
def ena():
    p=rdata.parser.parse_file(H+'enaR/data/enaModels.rda')
    c=rdata.conversion.convert(p,constructor_dict={},force_default_encoding=True,default_encoding='latin1')
    return c[list(c)[0]]
def s(d,k):
    for kk in d:
        if str(kk)==k:
            v=d[kk]
            try: v=v[0]
            except Exception: pass
            return v
    return None
def net(v):
    val=[ {str(a):(b[0] if hasattr(b,'__len__') and not isinstance(b,str) and len(b)>0 else b) for a,b in x.items()} for x in s2(v,'val')]
    n=len(val);T=np.zeros((n,n))
    for e in s2(v,'mel'):
        i=int(s2(e,'outl')[0]);j=int(s2(e,'inl')[0]);a=s2(e,'atl')
        f=[a[k] for k in a if str(k)=='flow']
        T[i-1,j-1]+=float(f[0][0]) if f else 0
    return val,T
def s2(d,k):
    for kk in d:
        if str(kk)==k: return d[kk]
