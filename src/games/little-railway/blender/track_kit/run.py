"""Python 3, Blender 4.3+ on PATH or BLENDER set to blender.exe."""
import os, shutil, subprocess, sys
from pathlib import Path
kit=Path(__file__).resolve().parent
work=kit/'work'
work.mkdir(exist_ok=True)
def run(script,scene=None):
    args=[os.getenv('BLENDER','blender'),'-b','--factory-startup']
    if scene: args.append(str(work/('TrackKit-'+scene+'.blend')))
    subprocess.run([*args,'--python-exit-code','1','-P',str(kit/script),'--',str(work)],check=True)
run('prepare.py')
run('build.py','Starter')
run('check_and_export.py','Source')
subprocess.run([sys.executable,str(kit/'audit_atlas.py'),str(work/'TrackKit.glb')],check=True)
run('webp.py')
run('review.py','Starter')
target=kit.parents[1]/'model'/'TrackKit.glb'
tmp=target.with_suffix('.pending')
shutil.copyfile(work/'TrackKit-Q90.glb',tmp)
tmp.replace(target)
print('Installed',target)
