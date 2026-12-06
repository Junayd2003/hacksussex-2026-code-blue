"""Render the hand-scored district suites with VSCO 2 CE acoustic multisamples.

python tools/orchestra.py /path/to/VSCO-2-CE [rainline kitsune jade solstice menu]
Requires NumPy and FFmpeg. See SFX.md for the sample-library revision.
"""
import argparse
import json
import math
import os
from functools import lru_cache
from pathlib import Path
import re
import subprocess
import tempfile
import wave

import numpy as np

from orchestra_score import SCORES

HERE=Path(__file__).resolve().parent
RATE=44100
FFMPEG=os.environ.get('FFMPEG','ffmpeg')
PITCH={'C':0,'D':2,'E':4,'F':5,'G':7,'A':9,'B':11}
INTERVALS={'':[0,4,7],'m':[0,3,7],'sus':[0,5,7],'o':[0,3,6],'ø':[0,3,6,10]}


def pc(name):
    return PITCH[name[0]]+name.count('#')-name.count('b')


def notes(tokens):
    cursor=0
    for token in tokens:
        pitch,length=token.split(':')
        n=float(length)
        if pitch!='-':
            yield cursor,12*(int(pitch[-1])+1)+pc(pitch[:-1]),n
        cursor+=n


def harmony(symbol):
    chord,_,bass=symbol.partition('/')
    root,quality=re.fullmatch(r'([A-G][#b]?)(m|sus|o|ø)?',chord).groups()
    root=pc(root);bass=pc(bass) if bass else root
    bottom=36+bass if bass<8 else 24+bass
    return [root+i for i in INTERVALS[quality or '']],bottom


def around(pitchclass,register):
    return pitchclass+12*round((register-pitchclass)/12)


class Bank:
    def __init__(self,directory):
        self.directory=directory
        self.spec=json.loads((HERE/'orchestra-bank.json').read_text())['instruments']

    @lru_cache(maxsize=96)
    def sample(self,filename):
        raw=subprocess.check_output([FFMPEG,'-v','error','-i',str(self.directory / filename),
                                     '-f','f32le','-ar',str(RATE),'-ac','2','-'])
        audio=np.frombuffer(raw,'<f4').reshape(-1,2)
        # Keep the front of the acoustic attack; trim silence between the original takes.
        width=220
        blocks=audio[:len(audio)//width*width].reshape(-1,width,2)
        rms=np.sqrt(np.mean(blocks**2,axis=(1,2)))
        on=np.flatnonzero(rms>max(.00022,rms.max()*.028))
        start=max(0,(int(on[0])-2)*width) if len(on) else 0
        level=np.percentile(rms[rms>max(.0001,rms.max()*.15)],75)
        return audio[start:]*min(12,.175/max(.003,level))

    def read(self,inst,key):
        region=self.spec[inst]
        if inst=='percussion':
            return self.sample(region[key]),1
        root=min(map(int,region),key=lambda k:abs(k-key))
        return self.sample(region[str(root)]),2**((key-root)/12)


PAN={'vln':-.48,'vshort':-.44,'vla':-.06,'vashort':-.10,'vc':.26,'cshort':.27,
     'bass':.36,'bshort':.34,'horn':-.25,'hshort':-.23,'trumpet':.25,'trombone':.35,
     'oboe':-.18,'clar':.04,'flute':-.31,'harp':-.53,'percussion':.07}
LEVEL={'hush':.65,'call':.89,'ride':.94,'sing':.91,'build':.97,'flight':1.07,
       'tutti':1.16,'crown':1.20,'home':.97}
SHORT={'vshort','vashort','cshort','bshort','hshort'}


class Orchestra:
    def __init__(self,bank,frames,seed):
        self.bank=bank
        self.mix=np.zeros((frames,2),np.float32)
        self.rng=np.random.default_rng(seed)

    def play(self,at,inst,key,hold,volume,*,pan=None,retune=1):
        if volume<=0:return
        data,ratio=self.bank.read(inst,key)
        sustain=inst not in SHORT and inst not in ('harp','percussion')
        jitter=self.rng.uniform(-.009,.010)
        ratio*=retune*2**(self.rng.uniform(-3,3)/1200)
        release=(.14 if sustain else .11)
        n=min(int((hold+release)*RATE),int((len(data)-2)/ratio))
        if n<32:return
        pos=np.arange(n)*ratio
        i=pos.astype(np.int32); frac=(pos-i).astype(np.float32)
        mid=data[i]+(data[i+1]-data[i])*frac[:,None]
        t=np.arange(n)/RATE
        shape=np.minimum(1,t/.004)*np.clip((hold+release-t)/release,0,1)**1.5
        if sustain:
            shape*=.87+.13*np.sin(np.pi*np.minimum(1,t/max(.03,hold)))
        mono=(mid[:,0]+mid[:,1])*.5
        side=(mid[:,0]-mid[:,1])*.27
        pan=PAN[inst] if pan is None else pan
        gain=volume*shape*self.rng.uniform(.95,1.04)
        stereo=np.column_stack(((mono+side)*math.sqrt(1-pan)*gain,(mono-side)*math.sqrt(1+pan)*gain))
        # Wrap instrument releases into the repeated downbeat rather than cutting them at the seam.
        start=max(0,round((at+jitter)*RATE))%len(self.mix)
        keep=min(n,len(self.mix)-start)
        self.mix[start:start+keep]+=stereo[:keep]
        if keep<n:self.mix[:n-keep]+=stereo[keep:]

    def room(self):
        # Circular convolution using a short orchestral hall impulse with a diffuse late field.
        direct=self.mix.copy()
        block=32768; fft=131072
        for channel in (0,1):
            n=round(RATE*1.48);t=np.arange(n)/RATE
            noise=self.rng.normal(0,1,n)
            diffuse=np.convolve(noise,[.12,.23,.30,.23,.12],mode='same')*np.exp(-4.7*t)*np.minimum(1,t/.09)
            diffuse[:int(RATE*.024)]=0
            ir=diffuse*(.19/np.sqrt(np.sum(diffuse**2)))
            for delay,level in [(.029,.08),(.048,.075),(.068,.056),(.087,.049)]:
                ir[round(RATE*(delay+.003*channel))]+=level
            response=np.fft.rfft(ir,fft)
            source=direct[:,channel]*.64+direct[:,1-channel]*.36
            for start in range(0,len(source),block):
                part=source[start:start+block]
                wet=np.fft.irfft(np.fft.rfft(part,fft)*response,fft)[:len(part)+n-1]
                keep=min(len(wet),len(source)-start)
                self.mix[start:start+keep,channel]+=wet[:keep]
                if keep<len(wet):self.mix[:len(wet)-keep,channel]+=wet[keep:]


def melody_parts(district,scene):
    quiet=scene=='hush'; broad=scene in ('tutti','crown','flight')
    if district=='menu':return [('vc',-12,.93),('oboe',0,.45)] if quiet else [('vln',0,.88),('horn',-12,.42)]
    if district=='rainline':
        if quiet:return [('oboe',-12,.90),('vc',-12,.45)]
        if scene=='call':return [('horn',-12,1.18),('vln',0,.77)]
        if scene=='sing':return [('vln',0,1.04),('flute',0,.42)]
        if broad:return [('vln',0,1.08),('horn',-12,.84),('trumpet',-12,.53),('flute',0,.36)]
        return [('vln',0,.99),('horn',-12,.66)]
    if district=='kitsune':
        if quiet:return [('clar',-12,1.0),('oboe',0,.38)]
        return [('vln',0,.88),('flute',0,.68),('horn',-12,.52 if broad else .13)]
    if district=='jade':
        if quiet:return [('oboe',-12,.9),('vc',-12,.43)]
        if broad:return [('vln',0,1.12),('vc',-12,.74),('flute',0,.43)]
        return [('vln',0,.9),('clar',-12,.60)]
    if quiet or scene=='sing':return [('vc',-12,.91),('horn',-12,.80),('vln',0,.56)]
    return [('horn',-12,.89),('trumpet',0,.81),('vln',0,.8 if broad else .44)]


def arrange(name):
    title,meter,sections=SCORES[name];bars=[];now=0.
    for idx,(phrase,tempo,scene) in enumerate(sections):
        for bar,(symbol,tune,counter) in enumerate(phrase):
            for line in (tune,counter):
                assert sum(float(t.split(':')[1]) for t in line)==meter,(name,idx,bar,line)
            unit=60/tempo*(1.035 if bar==7 else .99 if bar in (1,5) else 1)
            if idx==len(sections)-1 and bar>=6:unit*=1.065
            bars.append((now,unit,scene,idx,bar,symbol,tune,counter))
            now+=unit*meter
    return title,meter,bars,now


def render(bank,name,temp):
    title,meter,bars,length=arrange(name)
    orch=Orchestra(bank,round(length*RATE),3157+list(SCORES).index(name))
    menu=name=='menu'
    for at,u,scene,section,bar,symbol,tune,counter in bars:
        scale=LEVEL[scene]*(.91+.018*bar);full=scene in ('tutti','flight','crown')
        quiet=scene=='hush' or menu
        chord,bottom=harmony(symbol)
        root,third,fifth=chord[:3]
        def play(offset,inst,key,span,level,**kw):
            orch.play(at+offset*u,inst,key,span*u,scale*level,**kw)
        for off,key,n in notes(tune):
            for inst,trans,amp in melody_parts(name,scene):
                # Spiccato on the fleet semiquaver passages; sing through the longer notes.
                articulation='vshort' if name=='kitsune' and n==1 and inst=='vln' else inst
                if inst=='horn' and n==1 and not quiet:articulation='hshort'
                play(off,articulation,key+trans,n*(.83 if n==1 else .96),amp)
        for off,key,n in notes(counter):
            instrument=('vc' if name in ('jade','rainline') else 'clar') if not full else 'horn'
            note=key if instrument!='vc' else key-12
            play(off+.045,instrument,note,n*.95,.50 if full else .62)
            if full: play(off+.07,'vla',key,n*.95,.49)

        # Pitched inner voices use different registers and releases, so the harmony breathes with the phrase.
        for inst,note,amp in [('vla',around(third,59),.34),('vc',around(fifth,51),.29),
                              ('vln',around(root,69),.25),('horn',around(third,56),.30)]:
            if quiet and inst in ('horn','vln'):continue
            play(0,inst,note,meter-.13,amp*(1.12 if full else .85))
        play(0,'bass',bottom,meter*.84,.48 if quiet else .60)
        if full or (name=='solstice' and scene!='sing'):
            play(0,'trombone',around(root,47),meter*.54,.46)
            play(meter*.63,'hshort',around(fifth,56),.82,.47)
        if name=='jade' or quiet or scene=='sing':
            harp=[bottom+12,around(fifth,54),around(third,63),around(root,71),around(fifth,78),around(third,75)]
            for j,k in enumerate(harp[:meter]):play(j+.025,'harp',k,2.1,.31 if j in (0,3) else .23)
        if not quiet:
            figures={'rainline':[(0,1), (1,0), (2,2), (3,1), (4.5,2), (5,0)],
                     'kitsune':[(0,0),(.75,2),(1.5,1),(2,2),(3,1),(3.5,2)],
                     'jade':[(0,0),(2,2),(3,1),(4,2),(5,1)],
                     'solstice':[(0,0),(1.5,0),(2,2),(3,1),(4,0),(5.5,2),(6,1),(7,2)]}
            for j,(off,degree) in enumerate(figures[name]):
                k=chord[degree]
                play(off,'cshort',around(k,47),.84,.52 if j in (0,3) else .33)
                if scene!='sing':
                    play(off+.035,'vashort',around(k,61),.68,.37)
                    if full or name=='kitsune':play(off+.06,'vshort',around(chord[(degree+1)%3],71),.61,.33)
            # Winds answer the end of the vocal phrase; a harp sweep leads into brass entries.
            if bar in (3,7) and scene!='sing':
                for j,k in enumerate([root,third,fifth,root+12]):
                    play(meter-2+j*.5,'flute',around(k,76)+(12 if j==3 else 0),.53,.34)
            if bar==7:
                for j,k in enumerate([root,third,fifth,root+12,third+12,fifth+12]):
                    play(meter-1.5+j*.25,'harp',around(root,55)+k-root,1.9,.36)
        if name=='menu':continue
        # Tune the timpani to the harmony; side drum flams, rolls and cymbal releases mark phrase boundaries.
        def hit(offset,key,span,level,ratio=1,pan=.12):
            play(offset,'percussion',key,span,level,retune=ratio,pan=pan)
        timpPitch=around(root,45)
        hit(0,'timp',3,.43 if quiet else .69,2**((timpPitch-47)/12))
        if bar%2==0 and not quiet:hit(0,'bassdrum',meter,.42 if not full else .62)
        if not quiet:
            accent={'rainline':[3],'kitsune':[2,3.5],'jade':[4],'solstice':[2,4,6]}[name]
            for j,off in enumerate(accent):
                if (name=='jade' or scene=='sing') and bar%2==0:continue
                hit(off-.09,'ghost',.48,.21);hit(off,'snare2' if (j+bar)%2 else 'snare',1,.46 if name!='jade' else .27)
            if bar%2==1:hit(meter-1,'timp',2,.42,2**((around(fifth,45)-47)/12))
        if bar==0 and full:hit(0,'crash',meter*2,.57,pan=-.27)
        if bar in (3,7) and not quiet:
            for j in range(6 if (bar==7 and full) else 3):
                off=meter-1.5+j*(.25 if (bar==7 and full) else .5)
                hit(off,'ghost' if j%2 else 'snare2',.7,.16+.046*j)
        if bar==7 and scene!='home':
            hit(meter-2,'roll',2.02,.35,2**((around(fifth,45)-42)/12),-.14)
            hit(meter-.08,'susp',meter,.37,pan=-.38)

    orch.room()
    # Headroom for the treatment cues. Preserve phrasing; tame only the tallest transients.
    peak=np.percentile(np.abs(orch.mix[::7]),99.96)
    mix=np.tanh(orch.mix*(1.17/max(.03,peak)))
    gain=min(.90/np.max(np.abs(mix)),.178/np.sqrt(np.mean(mix**2)))
    mix*=gain
    wav=temp/(name+'.wav')
    with wave.open(str(wav),'wb') as f:
        f.setparams((2,2,RATE,0,'NONE',''));f.writeframes(np.round(mix*32767).astype('<i2').tobytes())
    out=HERE.parent/'assets'/'audio'/('music-'+name+'.mp3')
    subprocess.run([FFMPEG,'-v','error','-y','-i',str(wav),'-c:a','libmp3lame','-q:a','2',
                    '-metadata','title='+title,'-metadata','album=CODE BLUE: Neon Run',str(out)],check=True)
    print(name,title,round(length,2),'seconds',flush=True)


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('samples',type=Path)
    parser.add_argument('tracks',nargs='*')
    args=parser.parse_args()
    bank=Bank(args.samples)
    with tempfile.TemporaryDirectory() as work:
        for track in args.tracks or SCORES:render(bank,track,Path(work))
