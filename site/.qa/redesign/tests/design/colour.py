# Colour share of a screenshot: every pixel is classified by hue, lightness and chroma (OKLCH).
import sys, math, json
from PIL import Image
def oklch(r,g,b):
    def lin(c):
        c/=255; return c/12.92 if c<=0.04045 else ((c+0.055)/1.055)**2.4
    r,g,b=lin(r),lin(g),lin(b)
    l=0.4122214708*r+0.5363325363*g+0.0514459929*b
    m=0.2119034982*r+0.6806995451*g+0.1073969566*b
    s=0.0883024619*r+0.2817188376*g+0.6299787005*b
    l,m,s=l**(1/3),m**(1/3),s**(1/3)
    L=0.2104542553*l+0.7936177850*m-0.0040720468*s
    a=1.9779984951*l-2.4285922050*m+0.4505937099*s
    bb=0.0259040371*l+0.7827717662*m-0.8086757660*s
    C=math.hypot(a,bb); h=math.degrees(math.atan2(bb,a))%360
    return L,C,h
def classify(rgb):
    L,C,h=oklch(*rgb)
    if C<0.012: return 'neutral'
    if 200<=h<=290: return 'blue'            # sky, card heads, deep bar, ink
    if 25<=h<62 and C>=0.09: return 'orange'  # the accent and its hover/pressed
    if 62<=h<=100 and C<0.09: return 'beige'  # surface, sunken, lines, edges on beige
    if 62<=h<100 and C>=0.09: return 'yellow' # anything that reads as yellow
    if 100<=h<=135: return 'yellow-green' if C>=0.05 else 'beige'
    if 25<=h<62: return 'beige'               # anti-aliasing between orange and beige, warm edges
    if h<25 or h>330: return 'red'
    return 'other'
def share(path, box=None):
    im=Image.open(path).convert('RGB')
    if box: im=im.crop(box)
    n=im.width*im.height
    tot={}
    yel=[]
    for cnt,rgb in im.getcolors(maxcolors=n):
        k=classify(rgb); tot[k]=tot.get(k,0)+cnt
        if k in('yellow','yellow-green'): yel.append((cnt,rgb))
    res={k:round(100*v/n,2) for k,v in sorted(tot.items(),key=lambda x:-x[1])}
    return res, sorted(yel,reverse=True)[:6], im.size
if __name__=='__main__':
    for a in sys.argv[1:]:
        if ':' in a:
            p,b=a.split(':'); box=tuple(int(x) for x in b.split(','))
        else: p,box=a,None
        res,yel,size=share(p,box)
        print(p,box or '',size,res,'yellowish:',yel)
