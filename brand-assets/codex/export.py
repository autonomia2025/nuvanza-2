# Exporta assets/img/*.webp en HD desde los PNG originales de Codex.
# Uso: python3 brand-assets/codex/export.py [calidad=86]
from PIL import Image, ImageFilter
import os, sys
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','..'))
SRC='brand-assets/codex/'; DST='assets/img/'
# name: (target long edge, grayscale, crop fraction per side)
JOBS={
 'hero-desktop':(2560,False,0),'hero-mobile':(1920,False,0),
 'cierre-horizonte':(2560,False,0),'metodo-terreno':(2400,False,0),
 'mindset-cancha':(2560,True,0),'mindset-equipo':(2560,True,0),
 'mindset-ingeniero':(2560,True,0),'mindset-salida':(2560,True,0),
 'mx-inventor-d':(2560,True,.045),'mx-inventor-m':(1920,True,.045),
 'mx-codice-d':(2560,True,0),'mx-codice-m':(1920,True,0),
 'mx-garaje-d':(2560,True,0),'mx-garaje-m':(1920,True,0),
 'mx-silicio-d':(2560,True,0),'mx-silicio-m':(1920,True,0),
 'pieza-inteligencia':(1600,False,0),
}
q=int(sys.argv[1]) if len(sys.argv)>1 else 86
tot=0
for n,(edge,gray,cr) in JOBS.items():
    im=Image.open(SRC+n+'.png').convert('RGB')
    if cr:
        w,h=im.size; dx,dy=round(w*cr),round(h*cr); im=im.crop((dx,dy,w-dx,h-dy))
    if gray: im=im.convert('L')
    w,h=im.size; s=edge/max(w,h)
    if s>1:
        im=im.resize((round(w*s),round(h*s)),Image.LANCZOS)
        im=im.filter(ImageFilter.UnsharpMask(radius=1.2,percent=60,threshold=2))
    out=DST+n+'.webp'; im.save(out,'WEBP',quality=q,method=6)
    kb=os.path.getsize(out)//1024; tot+=kb; print(f'{n:22s}{im.size}  {kb} KB')
print('total',tot,'KB')
