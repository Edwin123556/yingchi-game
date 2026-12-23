# 把遊戲放進 assets：字型只留用到的字並內嵌，整包離線可用
import re, base64, io, glob, shutil
from fontTools.ttLib import TTFont
from fontTools import subset
import os
D=os.path.dirname(os.path.abspath(__file__)); os.chdir(D)
P='../game/'; F=os.environ.get('FONTS','fonts')+'/'  # 字型：在 fonts 裡 npm pack 後各自解開
h=open(P+'index.html').read(); e=open(P+'engine.js').read()
used=set(map(ord, h+e+'0123456789×−+％'))
css=[]; miss=set(c for c in used if c>0x2e7f)
def add(cssfile, folder, fam, wt):
    for m in re.finditer(r'@font-face\s*{(.*?)}', open(cssfile).read(), re.S):
        b=m.group(1); f=re.search(r'url\(\./files/([^)]+\.woff2)\)', b); u=re.search(r'unicode-range:\s*([^;]+)', b)
        if not f: continue
        rng=set()
        for q in (u.group(1).split(',') if u else ['U+0-10FFFF']):
            q=q.strip()[2:]; a,_,z=q.partition('-'); a=a.replace('?','0') if '?' in a else a; rng|=set(c for c in used if int(a,16)<=c<=int(z or a,16))
        if not rng: continue
        font=TTFont(folder+'/files/'+f.group(1)); have=set(font.getBestCmap())&rng
        if not have: continue
        o=subset.Options(); o.flavor='woff2'; o.layout_features=['*']; sb=subset.Subsetter(o); sb.populate(unicodes=have); sb.subset(font); font.flavor='woff2'
        out=io.BytesIO(); font.save(out); miss.difference_update(have)
        css.append('@font-face{font-family:"%s";font-weight:%s;src:url(data:font/woff2;base64,%s) format("woff2");unicode-range:%s}'%(fam,wt,base64.b64encode(out.getvalue()).decode(),','.join('U+%X'%c for c in sorted(have))))
W=glob.glob(F+'fontsource-lxgw-wenkai-tc-*/package')[0]; R=glob.glob(F+'fontsource-fredoka-*/package')[0]
for w in (400,700): add(f'{W}/{w}.css', W, 'LXGW WenKai TC', w)
for w in (500,600): add(f'{R}/{w}.css', R, 'Fredoka', w)
h,n=re.subn(r'<link rel="preconnect"[^>]*>\n<link rel="stylesheet" href="https://fonts[^>]*>','<style>'+'\n'.join(css).replace('\\','')+'</style>',h); assert n==1
assert 'https://fonts' not in h
open('assets/index.html','w').write(h); shutil.copy(P+'engine.js','assets/engine.js')
open('assets/FONT-LICENSES.txt','w').write(open(W+'/LICENSE').read()+'\n\n'+open(R+'/LICENSE').read())
print(len(css),'faces',len(h)//1024,'KB; missing:',''.join(map(chr,sorted(miss))))
