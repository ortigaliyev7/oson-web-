import subprocess, os
R='/home/claude/oson-web-/android/app/src/main/res'
M='''<mask id="g" maskUnits="userSpaceOnUse" x="0" y="0" width="100" height="100"><path fill="#fff" d="M0 0h100v100H0z"/><path d="M35.5 48.5 48.5 61.5 100.500 1.300" fill="none" stroke="#000" stroke-width="20.5" stroke-linecap="round" stroke-linejoin="round"/><path d="M54.11 16.25A34 34 0 0 1 62.38 18.33M35.77 19.12A34 34 0 0 1 43.89 16.55M21.66 31.21A34 34 0 0 1 27.23 24.75M16.02 48.90A34 34 0 0 1 17.36 40.49M20.51 66.92A34 34 0 0 1 17.23 59.06M33.80 79.89A34 34 0 0 1 26.88 74.93M51.93 83.95A34 34 0 0 1 43.43 83.36M69.48 77.87A34 34 0 0 1 61.93 81.84M81.22 63.48A34 34 0 0 1 76.88 70.82M83.64 45.06A34 34 0 0 1 83.81 53.58" fill="none" stroke="#000" stroke-width="3"/></mask>'''
def logo(ring,tick): return M+f'<circle cx="50" cy="50" r="34" fill="none" stroke="{ring}" stroke-width="17" mask="url(#g)"/><path d="M35.5 48.5 L48.5 61.5 L86.5 17.5" fill="none" stroke="{tick}" stroke-width="12.5" stroke-linecap="round" stroke-linejoin="round"/>'
def svg(body,box='0 0 108 108'): return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{box}">{body}</svg>'
def png(s,px,p):
    os.makedirs(os.path.dirname(p),exist_ok=True); open('/tmp/i.svg','w').write(s); subprocess.check_call(['rsvg-convert','-w',str(px),'-h',str(px),'/tmp/i.svg','-o',p])
# adaptiv belgi: 108 dp, logo markazda 56 dp (xavfsiz doira 66 dp)
fg=lambda a,b,w=58: f'<g transform="translate({54-w/2-1} {54-w/2+0.5}) scale({w/100})">{logo(a,b)}</g>'
for n,k in dict(mdpi=1,hdpi=1.5,xhdpi=2,xxhdpi=3,xxxhdpi=4).items():
    png(svg(fg('#fff','#FFC93C')),int(108*k),f'{R}/mipmap-{n}/belgi_old.png')
    png(svg(fg('#fff','#fff')),int(108*k),f'{R}/mipmap-{n}/belgi_mono.png')
    png(svg(f'<rect x="2" y="2" width="44" height="44" rx="11" fill="#0D6450"/><g transform="translate(6 7) scale(.35)">{logo("#fff","#FFC93C")}</g>','0 0 48 48'),int(48*k),f'{R}/mipmap-{n}/belgi.png')
    if n in('xhdpi','xxhdpi','xxxhdpi'): png(svg(logo('#0F6E56','#22C493'),'0 0 100 100'),int(112*k),f'{R}/drawable-{n}/logo.png')
