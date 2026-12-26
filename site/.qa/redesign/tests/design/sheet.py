import sys
from PIL import Image
out=sys.argv[1]; h=int(sys.argv[2]); files=sys.argv[3:]
ims=[]
for f in files:
    im=Image.open(f).convert('RGB'); w=round(im.width*h/im.height); ims.append(im.resize((w,h),Image.LANCZOS))
W=sum(i.width for i in ims)+8*(len(ims)-1)
sheet=Image.new('RGB',(W,h),(255,0,255))
x=0
for i in ims: sheet.paste(i,(x,0)); x+=i.width+8
sheet.save(out)
print(out,sheet.size)
