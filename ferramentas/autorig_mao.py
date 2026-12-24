"""Auto-rig para personagens humanoides em pose A/T (glb sem esqueleto).
Gera esqueleto com nomes Mixamo: corpo, 3 falanges por dedo (+ponta), mandibula e olhos.
Uso: python3 autorig.py entrada.glb saida.glb
"""
import sys, os, math, json, struct
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from glbio import *
from analyze_parts import comps, weld

def sub(a,b): return [a[i]-b[i] for i in range(3)]
def add(a,b): return [a[i]+b[i] for i in range(3)]
def mul(a,s): return [x*s for x in a]
def dot(a,b): return sum(a[i]*b[i] for i in range(3))
def norm(a):
    l=math.sqrt(dot(a,a)) or 1; return [x/l for x in a]
def length(a): return math.sqrt(dot(a,a))
def lerp(a,b,t): return [a[i]+(b[i]-a[i])*t for i in range(3)]
def ss(e0,e1,x):
    t=max(0.0,min(1.0,(x-e0)/(e1-e0))); return t*t*(3-2*t)
def seg_dist(p,a,b):
    ab=sub(b,a); t=max(0,min(1,dot(sub(p,a),ab)/(dot(ab,ab) or 1e-9)))
    return length(sub(p,add(a,mul(ab,t))))
def chain(bones,bs):
    """bones[0..n], bs[i]=quanto o vertice passou da fronteira i (0..1)"""
    w={}; acc=1.0
    for i,bn in enumerate(bones):
        f=(1-bs[i]) if i<len(bs) else 1.0
        if acc*f>1e-4: w[bn]=w.get(bn,0)+acc*f
        if i<len(bs): acc*=bs[i]
    return w
def mix(w1,w2,t):
    w={k:v*(1-t) for k,v in w1.items()}
    for k,v in w2.items(): w[k]=w.get(k,0)+v*t
    return w
def finalize(w):
    items=sorted(((v,k) for k,v in w.items() if v>1e-4),reverse=True)[:4]
    items=[(v,k) for v,k in items if v>0.01] or items[:1]
    tot=sum(v for v,_ in items); return [(v/tot,k) for v,k in items]

def rig(src,dst,height=1.8):
    g,b=load(src)
    # ---------- geometria em espaco de mundo, normalizada ----------
    parts=[]
    for ni,mi,W in world_meshes(g):
        for p in g['meshes'][mi]['primitives']:
            P=[xf(W,v) for v in read_acc(g,b,p['attributes']['POSITION'])]
            N=[norm(xf(W,v,0)) for v in read_acc(g,b,p['attributes']['NORMAL'])] if 'NORMAL' in p['attributes'] else None
            I=read_acc(g,b,p['indices']) if 'indices' in p else list(range(len(P)))
            parts.append({'prim':p,'P':P,'N':N,'I':I})
    allp=[v for pt in parts for v in pt['P']]
    ymin=min(v[1] for v in allp); s=height/(max(v[1] for v in allp)-ymin)
    cx=(min(v[0] for v in allp)+max(v[0] for v in allp))/2; cz=sum(v[2] for v in allp)/len(allp)
    for pt in parts:
        pt['P']=[[(v[0]-cx)*s,(v[1]-ymin)*s,(v[2]-cz)*s] for v in pt['P']]
        wm=weld(pt['P']); pt['wm']=wm
        U=[None]*(max(wm)+1)
        for i,w in enumerate(wm): U[w]=pt['P'][i]
        pt['U']=U; I=pt['I']; pt['T']=[(wm[I[k]],wm[I[k+1]],wm[I[k+2]]) for k in range(0,len(I)-2,3)]
    allp=[v for pt in parts for v in pt['P']]
    def zc(sel): return sum(v[2] for v in sel)/len(sel) if sel else 0
    torso_z=zc([v for v in allp if 1.0<v[1]<1.35 and abs(v[0])<0.12])
    head_z=zc([v for v in allp if v[1]>1.55])
    skel={}
    def J(n,p,pos): skel[n]=(p,[round(c,5) for c in pos])
    def pos(n): return skel[n][1]
    J('Hips',None,[0,0.95,torso_z]); J('Spine','Hips',[0,1.05,torso_z]); J('Spine1','Spine',[0,1.17,torso_z])
    J('Spine2','Spine1',[0,1.29,torso_z]); J('Neck','Spine2',[0,1.46,torso_z-0.005]); J('Head','Neck',[0,1.55,head_z])
    J('HeadTop_End','Head',[0,1.80,head_z])
    arms={}; legs={}
    for side,sg in (('Left',1),('Right',-1)):
        ap=[v for v in allp if sg*v[0]>0.26 and 0.70<v[1]<1.42]
        mx=sum(v[0] for v in ap)/len(ap); my=sum(v[1] for v in ap)/len(ap); mz=sum(v[2] for v in ap)/len(ap)
        sxx=sum((v[0]-mx)**2 for v in ap); syy=sum((v[1]-my)**2 for v in ap); sxy=sum((v[0]-mx)*(v[1]-my) for v in ap)
        ang=0.5*math.atan2(2*sxy,sxx-syy); d=[math.cos(ang),math.sin(ang),0]
        if d[0]*sg<0: d=mul(d,-1)
        c=[mx,my,mz]; tt=max(dot(sub(v,c),d) for v in ap); end=add(c,mul(d,tt))
        sh=add(end,mul(d,-0.74)); el=add(sh,mul(d,0.30)); wr=add(el,mul(d,0.26))
        arms[side]={'sh':sh,'el':el,'wr':wr,'end':end,'d':d,'sg':sg}
        J(side+'Shoulder','Spine2',[sg*0.04,sh[1]+0.01,torso_z]); J(side+'Arm',side+'Shoulder',sh)
        J(side+'ForeArm',side+'Arm',el); J(side+'Hand',side+'ForeArm',wr)
        def leg_c(y,w=0.03):
            sel=[v for v in allp if abs(v[1]-y)<w and 0.01<sg*v[0]<0.30]
            return [sum(v[0] for v in sel)/len(sel), y, sum(v[2] for v in sel)/len(sel)]
        k=leg_c(0.50); an=leg_c(0.10,0.02); hip=[sg*0.095,0.92,torso_z]
        toez=max(v[2] for v in allp if v[1]<0.08 and 0<sg*v[0]<0.35)
        tb=[an[0],0.03,an[2]+0.6*(toez-an[2])]
        legs[side]={'hip':hip,'knee':k,'ank':an,'toe':tb,'toez':toez}
        J(side+'UpLeg','Hips',hip); J(side+'Leg',side+'UpLeg',k); J(side+'Foot',side+'Leg',an)
        J(side+'ToeBase',side+'Foot',tb); J(side+'Toe_End',side+'ToeBase',[an[0],0.03,toez])

    # ---------- dedos (pela conectividade da malha) ----------
    hand_labels={}   # (part,weldid) -> (side,finger)
    fingers={}
    FN=['Index','Middle','Ring','Pinky']
    for side,A in arms.items():
        wr,d,sg=A['wr'],A['d'],A['sg']
        def inhand(u): return sg*u[0]>0 and dot(sub(u,wr),d)>-0.03 and seg_dist(u,wr,A['end'])<0.07
        best=max(range(len(parts)),key=lambda i:sum(1 for u in parts[i]['U'] if inhand(u)))
        pt=parts[best]; U=pt['U']; Aax=[dot(sub(u,wr),d) for u in U]
        hl=max(Aax[i] for i,u in enumerate(U) if inhand(u))
        def cs_at(t): return [c for c in comps(len(U),pt['T'],[Aax[i]>t and inhand(u) for i,u in enumerate(U)]) if len(c)>5]
        print('  mao inteira',side); continue
        tf=None
        for t10 in range(60,150,5):
            t=t10/1000; big=[c for c in cs_at(t) if max(Aax[i] for i in c)>0.72*hl]
            if len(big)==4: tf=t; fc=big; break
        if tf is None:
            print('  aviso: dedos colados na mao',side,'- separando por faixas'); continue
        fz=lambda c: sum(U[i][2] for i in c)/len(c)
        fc.sort(key=fz,reverse=True)   # polegar fica em +z: indicador primeiro
        thumb=None
        for t10 in range(20,int(tf*1000)+1,5):
            t=t10/1000
            cand=[c for c in cs_at(t) if max(Aax[i] for i in c)<0.72*hl and fz(c)>fz(fc[0])+0.01]
            if cand: thumb=max(cand,key=len); tt=t; break
        info={'part':best,'tf':tf,'f':[]}
        perp=lambda p: sub(sub(p,wr),mul(d,dot(sub(p,wr),d)))
        for k,c in enumerate(fc):
            a0=min(Aax[i] for i in c); bv=[i for i in c if Aax[i]<a0+0.012]   # vertices do inicio do dedo
            base=[sum(U[i][j] for i in bv)/len(bv) for j in range(3)]
            tip=U[max(c,key=lambda i:Aax[i])]
            j1=sub(base,mul(d,0.012)); j2=lerp(j1,tip,0.42); j3=lerp(j1,tip,0.72)
            nm=side+'Hand'+FN[k]
            J(nm+'1',side+'Hand',j1); J(nm+'2',nm+'1',j2); J(nm+'3',nm+'2',j3); J(nm+'4',nm+'3',tip)
            info['f'].append((nm,j1,j2,j3,tip,fz(c)))
            for i in c: hand_labels[(best,i)]=(side,k)
        if thumb:
            a0=min(Aax[i] for i in thumb); bv=[i for i in thumb if Aax[i]<a0+0.012]
            base=[sum(U[i][j] for i in bv)/len(bv) for j in range(3)]
            tip=U[max(thumb,key=lambda i:Aax[i])]
            j1=add(add(wr,mul(d,0.02)),mul(perp(base),0.6)); j2=base; j3=lerp(j2,tip,0.5)
            nm=side+'HandThumb'
            J(nm+'1',side+'Hand',j1); J(nm+'2',nm+'1',j2); J(nm+'3',nm+'2',j3); J(nm+'4',nm+'3',tip)
            info['t']=(nm,j1,j2,j3,tip)
            for i in thumb: hand_labels[(best,i)]=(side,'T')
        for nm in [f[0] for f in info['f']]+([info['t'][0]] if 't' in info else []):
            assert seg_dist(pos(nm+'1'),wr,A['end'])<0.06, f'junta {nm}1 fora da mao'
        fingers[side]=info

    # ---------- rosto: olhos e mandibula ----------
    face=None
    for pi,pt in enumerate(parts):
        U=pt['U']
        if not U or sum(u[1] for u in U)/len(U)<1.45: continue
        cs=comps(len(U),pt['T'],[True]*len(U))
        eyes={'Left':[],'Right':[]}
        for c in cs[1:]:
            ctr=[sum(U[i][j] for i in c)/len(c) for j in range(3)]
            if len(c)<300 and ctr[2]>head_z+0.02 and 1.58<ctr[1]<1.70 and 0.005<abs(ctr[0])<0.075 and all(U[i][0]*ctr[0]>0 for i in c):
                eyes['Left' if ctr[0]>0 else 'Right'].append(c)
        if eyes['Left'] and eyes['Right'] and (face is None or len(eyes['Left'])>len(face['eyes']['Left'])):
            face={'part':pi,'eyes':eyes,'main':cs[0]}
    eye_parts={}
    if face:
        pt=parts[face['part']]; U=pt['U']
        for side in ('Left','Right'):
            big=max(face['eyes'][side],key=len)
            ctr=[sum(U[i][j] for i in big)/len(big) for j in range(3)]
            J(side+'Eye','Head',[ctr[0],ctr[1],ctr[2]-0.012])
            for c in face['eyes'][side]:
                for i in c: eye_parts[(face['part'],i)]=side+'Eye'
        main=face['main']; chin_y=min(U[i][1] for i in main)
        eye_y=(pos('LeftEye')[1]+pos('RightEye')[1])/2
        mouth_y=chin_y+0.38*(eye_y-chin_y); chin_z=max(U[i][2] for i in main if U[i][1]<chin_y+0.015)
        J('Jaw','Head',[0,mouth_y+0.025,head_z]); J('Jaw_End','Jaw',[0,chin_y,chin_z])
        face['mouth_y']=mouth_y; face['main_set']=set(main)

    # ---------- acessorio em anel na cabeca (ex.: venda/faixa): osso proprio ----------
    band_parts={}
    for pi,pt in enumerate(parts):
        U=pt['U']
        if 'Venda' in skel or not U or sum(u[1] for u in U)/len(U)<1.45: continue
        for c in comps(len(U),pt['T'],[True]*len(U)):
            xs=[U[i][0] for i in c]; ys=[U[i][1] for i in c]; zs=[U[i][2] for i in c]
            if max(xs)-min(xs)>0.12 and max(ys)-min(ys)<0.09 and max(zs)-min(zs)>0.15 and 1.58<sum(ys)/len(ys)<1.72:
                ctr=[sum(U[i][j] for i in c)/len(c) for j in range(3)]; fr=max(c,key=lambda i:U[i][2])
                J('Venda','Head',ctr); J('Venda_Frente','Venda',[0,U[fr][1],U[fr][2]])
                for i in c: band_parts[(pi,i)]='Venda'
                break
    names=list(skel); idx={n:i for i,n in enumerate(names)}
    child_of={}
    for n,(p,_) in skel.items():
        if p and p not in child_of: child_of[p]=n
    segs={}
    for n in ('Hips','Spine','Spine1','Spine2','Neck','Head','LeftShoulder','RightShoulder','LeftUpLeg','RightUpLeg','LeftArm','RightArm'):
        segs[n]=(pos(n),pos('Spine') if n=='Hips' else pos(n.replace('Shoulder','Arm')) if 'Shoulder' in n else pos(child_of[n]))
    torso_set=list(segs)
    # ---------- pesos ----------
    def torso_w(v):
        ds=[(seg_dist(v,*segs[c]),c) for c in torso_set]
        ws=sorted(((1/(dd*dd+1e-5)**2,c) for dd,c in ds),reverse=True)[:3]
        return {c:w for w,c in ws}
    def body_w(v):
        x,y,z=v; sd='Left' if x>0 else 'Right'; A=arms[sd]; Lg=legs[sd]
        a=dot(sub(v,A['sh']),A['d'])
        d_arm=seg_dist(v,A['sh'],A['end'])
        d_body=min(seg_dist(v,pos('Hips'),pos('Neck')),seg_dist(v,Lg['hip'],Lg['knee']))
        if a>-0.08 and d_arm<0.12 and d_arm<0.95*d_body:
            L1=length(sub(A['el'],A['sh'])); L2=L1+length(sub(A['wr'],A['el']))
            w=chain([sd+'Shoulder',sd+'Arm',sd+'ForeArm',sd+'Hand'],
                    [ss(-0.06,0.03,a),ss(L1-0.05,L1+0.05,a),ss(L2-0.03,L2+0.015,a)])
            f=ss(-0.08,0.06,a)*ss(0.95,0.55,d_arm/max(d_body,1e-6))   # transicao suave axila/ombro
            if f<1: w=mix(torso_w(v),w,f)
            return w
        if y<0.90 and abs(x)<0.32:
            bs=[ss(Lg['hip'][1]+0.06,Lg['hip'][1]-0.14,y), ss(Lg['knee'][1]+0.07,Lg['knee'][1]-0.07,y),
                ss(Lg['ank'][1]+0.03,Lg['ank'][1]-0.03,y), ss(Lg['toe'][2]-0.015,Lg['toe'][2]+0.025,z) if y<Lg['ank'][1] else 0]
            w=chain(['Hips',sd+'UpLeg',sd+'Leg',sd+'Foot',sd+'ToeBase'],bs)
            if abs(x)<0.04 and y>Lg['knee'][1]:   # costura central: mistura as duas pernas
                o=('Right' if sd=='Left' else 'Left'); f=0.5*(1-abs(x)/0.04)
                for k in list(w):
                    if k.endswith('UpLeg') or k.endswith('Leg'):
                        ok=o+k[len(sd):]; w[ok]=w.get(ok,0)+w[k]*f; w[k]*=1-f
            return w
        return torso_w(v)
    def finger_w(pi,wid,v,w):
        for side,info in fingers.items():
            if info['part']!=pi: continue
            A=arms[side]; a=dot(sub(v,A['wr']),A['d'])
            lab=hand_labels.get((pi,wid))
            if lab and lab[0]==side:
                if lab[1]=='T':
                    nm,j1,j2,j3,tip=info['t']
                    t=dot(sub(v,j2),norm(sub(tip,j2)))/length(sub(tip,j2))
                    return chain([nm+'1',nm+'2',nm+'3'],[ss(-0.12,0.08,t),ss(0.42,0.58,t)])
                nm,j1,j2,j3,tip,_=info['f'][lab[1]]
                t=dot(sub(v,j1),norm(sub(tip,j1)))/length(sub(tip,j1))
                return chain([side+'Hand',nm+'1',nm+'2',nm+'3'],[ss(-0.10,0.40,t),ss(0.36,0.50,t),ss(0.66,0.78,t)])
            if A['sg']*v[0]>0 and a>info['tf']-0.03 and seg_dist(v,A['wr'],A['end'])<0.07:   # palma perto dos nos
                ks=sorted(range(4),key=lambda k:abs(v[2]-info['f'][k][5]))[:2]
                d1,d2=(abs(v[2]-info['f'][k][5]) for k in ks); sh=d2/(d1+d2+1e-9)
                fw={info['f'][ks[0]][0]+'1':sh, info['f'][ks[1]][0]+'1':1-sh}   # mistura suave entre os 2 dedos vizinhos
                return mix(w,fw,0.5*ss(info['tf']-0.03,info['tf'],a))
            if 't' in info and A['sg']*v[0]>0:
                nm,j1,j2,j3,tip=info['t']; dd=seg_dist(v,j1,j2)
                if dd<0.025 and a>-0.01: return mix(w,{nm+'1':1.0},0.8*(1-ss(0.008,0.025,dd)))
        return w
    nb=bytearray(); views=[]; accs=[]
    def pad():
        while len(nb)%4: nb.append(0)
    def put(raw,target=None):
        pad(); off=len(nb); nb.extend(raw); vv={'buffer':0,'byteOffset':off,'byteLength':len(raw)}
        if target: vv['target']=target
        views.append(vv); return len(views)-1
    def acc(vals,ct,typ,count,target=None,mm=False):
        f=CT[ct]; flat=[c for v in vals for c in (v if isinstance(v,(list,tuple)) else [v])]
        a={'bufferView':put(struct.pack('<'+f*len(flat),*flat),target),'componentType':ct,'count':count,'type':typ}
        if mm:
            n=NC[typ]; a['min']=[min(flat[i::n]) for i in range(n)]; a['max']=[max(flat[i::n]) for i in range(n)]
        accs.append(a); return len(accs)-1
    prims=[]
    for pi,pt in enumerate(parts):
        p=pt['prim']; P=pt['P']; np_={'attributes':{}}
        for k in ('material','mode'):
            if k in p: np_[k]=p[k]
        np_['attributes']['POSITION']=acc(P,5126,'VEC3',len(P),34962,True)
        if pt['N']: np_['attributes']['NORMAL']=acc(pt['N'],5126,'VEC3',len(P),34962)
        for k,ai in p['attributes'].items():
            if k in('POSITION','NORMAL','JOINTS_0','WEIGHTS_0'): continue
            a=g['accessors'][ai]; na=acc(read_acc(g,b,ai),a['componentType'],a['type'],a['count'],34962)
            if a.get('normalized'): accs[na]['normalized']=True
            np_['attributes'][k]=na
        cache={}; JJ=[];WW=[]
        for i,v in enumerate(P):
            wid=pt['wm'][i]
            if wid not in cache:
                if (pi,wid) in eye_parts: w={eye_parts[(pi,wid)]:1.0}
                elif (pi,wid) in band_parts: w={'Venda':1.0}
                else:
                    w=finger_w(pi,wid,v,body_w(v))
                    if face and pi==face['part'] and wid in face['main_set']:
                        my=face['mouth_y']; wj=ss(my+0.008,my-0.01,v[1])*ss(pos('Head')[2]-0.01,pos('Head')[2]+0.03,v[2])
                        if wj>0: w=mix(w,{'Jaw':1.0},wj)
                cache[wid]=finalize(w)
            ws=cache[wid]+[(0.0,'Hips')]*(4-len(cache[wid]))
            JJ.append([idx[c] for _,c in ws]); WW.append([w for w,_ in ws])
        np_['attributes']['JOINTS_0']=acc(JJ,5123,'VEC4',len(P),34962)
        np_['attributes']['WEIGHTS_0']=acc(WW,5126,'VEC4',len(P),34962)
        if 'indices' in p:
            a=g['accessors'][p['indices']]
            np_['indices']=acc(pt['I'],a['componentType'],'SCALAR',a['count'],34963)
        prims.append(np_)
    images=[]
    for im in g.get('images',[]):
        im=dict(im)
        if 'bufferView' in im:
            bv=g['bufferViews'][im['bufferView']]; o=bv.get('byteOffset',0)
            im['bufferView']=put(b[o:o+bv['byteLength']])
        images.append(im)
    nodes=[{'name':'Body','mesh':0,'skin':0}]
    for n in names:
        p,ps=skel[n]; lp=ps if p is None else sub(ps,pos(p))
        nodes.append({'name':n,'translation':[round(c,6) for c in lp]})
    for i,n in enumerate(names):
        if skel[n][0]: nodes[1+idx[skel[n][0]]].setdefault('children',[]).append(1+i)
    ibm=[[1,0,0,0,0,1,0,0,0,0,1,0,-pos(n)[0],-pos(n)[1],-pos(n)[2],1] for n in names]
    ai=acc(ibm,5126,'MAT4',len(names)); pad()
    out={'asset':{'version':'2.0','generator':'autorig (claude)'},'scene':0,
      'scenes':[{'name':'Scene','nodes':[1+idx['Hips'],0]}],'nodes':nodes,
      'meshes':[{'name':'Body','primitives':prims}],
      'skins':[{'name':'Armature','joints':[1+i for i in range(len(names))],'inverseBindMatrices':ai,'skeleton':1+idx['Hips']}],
      'accessors':accs,'bufferViews':views,'buffers':[{'byteLength':len(nb)}]}
    for k in ('materials','textures','samplers','extensionsUsed','extensionsRequired'):
        if k in g: out[k]=g[k]
    if images: out['images']=images
    js=json.dumps(out,separators=(',',':')).encode()
    while len(js)%4: js+=b' '
    with open(dst,'wb') as f:
        f.write(struct.pack('<III',0x46546C67,2,28+len(js)+len(nb)))
        f.write(struct.pack('<II',len(js),0x4E4F534A)); f.write(js)
        f.write(struct.pack('<II',len(nb),0x004E4942)); f.write(nb)
    print(os.path.basename(dst),'| ossos:',len(names),'| dedos:',{s:len(i['f'])+('t' in i) for s,i in fingers.items()},
          '| rosto:',bool(face),'| venda:',len(band_parts),'| vertices olho:',len(eye_parts))
if __name__=='__main__':
    rig(sys.argv[1],sys.argv[2])
