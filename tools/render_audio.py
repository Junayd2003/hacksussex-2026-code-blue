"""Render the original Code Blue sound effects. Requires NumPy."""
from pathlib import Path
import wave

import numpy as np

OUT = Path(__file__).resolve().parents[1] / 'assets' / 'audio'
SR = 32000
TAU = 2 * np.pi
rng = np.random.default_rng(20261205)


def clock(seconds):
    return np.arange(max(2, round(seconds * SR))) / SR


def env(t, duration, attack, release):
    return np.minimum(1, t / attack) * np.clip((duration - t) / release, 0, 1)


def band_noise(n, low, high):
    spectrum = np.fft.rfft(rng.normal(size=n))
    hz = np.fft.rfftfreq(n, 1 / SR)
    band = np.minimum(1, (hz / low)**2) / (1 + (hz / high)**4)
    noise = np.fft.irfft(spectrum * band, n)
    return noise / max(.2, np.std(noise))


def drum(kind):
    duration, f, end, grit = {
        'kick':(.32,145,42,.08),'tom':(.45,155,68,.22),'lowdrum':(.68,118,42,.3),
        'rim':(.14,520,165,.72),'snare':(.27,230,145,.85),'hat':(.09,0,0,1),
        'openhat':(.24,0,0,1),'metal':(1.05,0,0,1)
    }[kind]
    t=clock(duration)
    decay = 6/duration
    pitch = TAU*(end*t+(f-end)*.048*(1-np.exp(-t/.048)))
    pitched = np.sin(pitch) + .24*np.sin(pitch*1.56)
    low,high = (4100,11000) if kind in ('hat','openhat','metal') else (520,4900)
    noise = band_noise(len(t),low,high)
    return ((1-grit)*pitched + grit*.52*noise) * np.exp(-t*decay) * env(t,duration,.002,.025)


def write_wav(path, samples):
    data = np.round(np.clip(samples,-.998,.998)*32767).astype('<i2')
    with wave.open(str(path),'wb') as w:
        w.setparams((1 if data.ndim==1 else data.shape[1],2,SR,0,'NONE',''))
        w.writeframes(data.tobytes())


def sweep(f0, f1, dur, edge=0, tail=2):
    t=clock(dur)
    pitch=f0*(f1/f0)**(t/dur)
    phase=TAU*np.cumsum(pitch)/SR
    s=np.sin(phase)+edge*(.48*np.sin(2*phase)+.23*np.sin(3*phase))
    return s*np.exp(-tail*t/dur)*env(t,dur,.006,min(.05,dur*.32))


def texture(dur, low, high, decay=4, ripple=0):
    t=clock(dur)
    return band_noise(len(t),low,high)*np.exp(-decay*t/dur)*env(t,dur,.012,.035)*(.72+.28*np.cos(TAU*ripple*t))


def chime(hz,dur):
    t=clock(dur); p=TAU*hz*t
    return (np.sin(p)+.4*np.exp(-t*10)*np.sin(2.71*p)+.23*np.exp(-t*18)*np.sin(4.08*p))*np.exp(-4*t/dur)*env(t,dur,.003,.04)


def make_effects():
    # Each layer is (onset in seconds, waveform, gain). All transients and noise are synthesised.
    def layer(waveform, level=1, at=0): return (at,waveform,level)
    def motif(pitches, spacing=.065, length=.27):
        return [layer(chime(hz,length),.72,i*spacing) for i,hz in enumerate(pitches)]

    effects = {
      'dispatch': motif([220,330,440,659],.082,.31),
      'foot': [layer(texture(.095,480,3400,6),.72),layer(sweep(148,70,.085),.44)],
      'land': [layer(sweep(208,61,.16),.8),layer(texture(.18,290,3300),.8)],
      'fragile': [layer(texture(.24,1200,6000,3,48)),layer(chime(517,.22),.5)],
      'jump': [layer(texture(.16,650,5200),.35),layer(sweep(180,485,.19,.32),.75)],
      'double': [layer(sweep(440,806,.21,.40)),layer(chime(890,.17),.48,.042)],
      'dash': [layer(texture(.29,300,7300,2,27)),layer(sweep(410,69,.22,.7),.72)],
      'slide': [layer(texture(.42,420,5600,2.9,34)),layer(texture(.21,155,960,2,57),.57,.025)],
      'drop': [layer(sweep(570,118,.32,.46)),layer(texture(.28,950,4900,2),.55)],
      'pound': [layer(sweep(330,48,.34,.83)),layer(texture(.24,270,2700),.52,.035)],
      'slam': [layer(drum('lowdrum'),.97),layer(texture(.33,200,6200,5),.86),layer(drum('rim'),.32,.065)],
      'impact': [layer(sweep(178,45,.28,.75)),layer(texture(.26,440,4900,5,54)),layer(chime(207,.19),.45,.028)],
      'shot-hit': [layer(texture(.19,870,7500,4)),layer(sweep(520,56,.24,.8)),layer(sweep(95,47,.18),.65,.04)],
      'incident': motif([415,294],.10,.19),
      'coin': [layer(chime(1198,.13)),layer(chime(1796,.12),.47,.022)],
      'boost': [layer(sweep(93,645,.54,.8)),layer(texture(.48,700,6400,1.9),.34)]+motif([330,495,660,990],.064,.26),
      'warning': [layer(sweep(720,878,.10,.5)),layer(sweep(720,960,.12,.5),.87,.15)],
      'shot': [layer(sweep(840,77,.16,.7)),layer(texture(.12,1800,8000),.65)],
      'door-slow': [layer(sweep(510,106,.58,.55)),layer(texture(.43,440,3350,1.7),.22)],
      'net-in': [layer(sweep(100,620,.46,.53))]+motif([370,554,831],.083,.2),
      'net-out': [layer(sweep(560,150,.29,.32))]+motif([622,466],.093,.18),
      'triage': motif([392,523,784],.082,.22),
      'beat': [layer(sweep(866,842,.091)),layer(sweep(108,66,.13),.66,.012)],
      'turn': [layer(texture(.083,1100,5700,5)),layer(chime(440,.11),.5)],
      'valve': [layer(texture(.14,310,2100,3,42)),layer(sweep(320,191,.11),.55)],
      'module': [layer(sweep(358,555,.13,.57)),layer(chime(720,.13),.36,.034)],
      'wave': [layer(sweep(470,630,.13)),layer(sweep(594,710,.105),.39)],
      'step': [layer(chime(620,.071)),layer(texture(.055,1400,5100),.22)],
      'link': motif([588,882],.047,.17),
      'bump': [layer(texture(.11,180,1750)),layer(sweep(190,90,.12,.6))],
      'wrong': [layer(sweep(346,233,.11,.95)),layer(sweep(295,170,.14,.85),.77,.095)],
      'retry': [layer(sweep(305,125,.32,.75))]+motif([370,277,185],.09,.22),
      'healed': motif([523,659,784,1047],.087,.47)+[layer(sweep(156,313,.43),.30)],
      'life': motif([523,659,784,1047,1319],.083,.51)+[layer(chime(392,.64),.47)],
      'patient-lost': motif([349,293,220],.145,.38),
      'flatline': [layer(sweep(844,844,.75,0,.3),.49),layer(drum('lowdrum'),.76)],
      'fracture': [layer(texture(.51,150,7400,4,38)),layer(sweep(165,34,.52,.9)),layer(texture(.11,1200,5500),.42,.086)],
      'buy': motif([659,831,1109],.055,.21),
      'denied': [layer(sweep(217,160,.105,.8)),layer(sweep(195,139,.12,.8),.75,.10)],
      'equip': [layer(texture(.10,950,5200),.8),layer(chime(676,.17),.65,.032)],
      'menu-tap': [layer(chime(558,.084)),layer(texture(.043,1200,4000),.34)],
      'back': [layer(sweep(530,324,.11,.15))],
      'tick': [layer(chime(774,.11)),layer(sweep(145,87,.09),.5)],
      'go': motif([523,784,1047],.047,.25),
    }
    for name,layers in effects.items():
        total=max(round(at*SR)+len(data) for at,data,_ in layers)
        mix=np.zeros(total)
        for at,data,gain in layers:
            i=round(at*SR);mix[i:i+len(data)]+=data*gain
        mix=np.tanh(mix*1.13); mix*=.83/max(.01,np.max(np.abs(mix)))
        write_wav(OUT/('sfx-'+name+'.wav'),mix)
    print(len(effects),'effect files',flush=True)


if __name__=='__main__':
    OUT.mkdir(parents=True,exist_ok=True)
    make_effects()
