import struct,json,sys
import numpy as np
b=open(sys.argv[1],'rb').read()
# minimal miniSEED2 reader, Steim1/2, big endian, 512-byte records
def steim(data,n,ver):
    x0=xn=None;d=[]
    for f in range(len(data)//64):
        w=struct.unpack('>16I',data[f*64:f*64+64]);c=w[0]
        for i in range(1,16):
            k=(c>>(30-2*i))&3;v=w[i]
            if f==0 and i==1:x0=struct.unpack('>i',struct.pack('>I',v))[0];continue
            if f==0 and i==2:xn=struct.unpack('>i',struct.pack('>I',v))[0];continue
            def sp(bits,cnt):
                for j in range(cnt-1,-1,-1):
                    q=(v>>(bits*j))&((1<<bits)-1)
                    d.append(q-(1<<bits) if q>>(bits-1) else q)
            if k==0:continue
            if k==1:sp(8,4)
            elif ver==1:
                sp(16,2) if k==2 else sp(32,1)
            else:
                t=v>>30
                if k==2:{1:lambda:sp(30,1),2:lambda:sp(15,2),3:lambda:sp(10,3)}[t]()
                else:{0:lambda:sp(6,5),1:lambda:sp(5,6),2:lambda:sp(4,7)}[t]()
    d=np.array(d[:n],dtype=np.int64);out=np.cumsum(d);out=out-out[0]+x0
    assert out[-1]==xn,(out[-1],xn)
    return out
recs=[];p=0
while p+48<=len(b):
    h=b[p:p+48];yr,doy,H,M,Sx,_,fr=struct.unpack('>HHBBBBH',h[20:30]);n,rf,rm=struct.unpack('>Hhh',h[30:36]);nb=h[39];do,bo=struct.unpack('>HH',h[44:48])
    q=p+bo;enc=ln=None
    while True:
        t,nx=struct.unpack('>HH',b[q:q+4])
        if t==1000:enc,ln=b[q+4],1<<b[q+6]
        if nx==0:break
        q=p+nx
    recs.append((H*3600+M*60+Sx+fr/1e4,n,steim(b[p+do:p+ln],n,enc-9),rf*rm if rm>0 else rf/-rm));p+=ln
recs.sort(key=lambda r:r[0]);sr=recs[0][3];x=np.concatenate([r[2] for r in recs]).astype(float)
print('sr',sr,'n',len(x),'start',recs[0][0]/3600,'dur',len(x)/sr,'gap?',recs[-1][0]+recs[-1][1]/sr-recs[0][0]-len(x)/sr,'min/max',x.min(),x.max())
x-=np.median(x[:int(sr*30)])
# 10 Hz min/max envelope-safe decimation, normalised to int8-ish
k=max(1,int(sr//10));m=len(x)//k;y=x[:m*k].reshape(m,k);
out=y[np.arange(m),np.abs(y).argmax(1)];pk=np.abs(out).max()
json.dump({'station':'IU.ANTO.00.BHZ','start':'2023-02-06T01:17:00Z','hz':sr/k,'peakCounts':int(pk),'v':[int(round(a/pk*999)) for a in out]},open(sys.argv[2],'w'),separators=(',',':'))
print(m,pk); 
for s in range(0,m,int(sr/k)*30):print(s/(sr/k),int(np.abs(out[s:s+300]).max()/pk*999),end=' | ')
