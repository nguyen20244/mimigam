"""Generate short original creature and action sounds, no samples required."""
import math, random, wave, struct
from pathlib import Path

root = Path(__file__).resolve().parents[1] / 'apps/game/public/sounds'
rate = 24000
rng = random.Random(51)
for sound, duration in [('chirp',.48), ('crunch',.41), ('sneeze',.61), ('flap',.54)]:
    samples = []
    phase = low = 0
    for i in range(round(rate * duration)):
        t = i / rate
        u = t / duration
        noise = rng.uniform(-1,1)
        low += .18*(noise-low)
        hump = lambda center, width: math.exp(-((u-center)/width)**2)
        phase += math.tau*(365+320*hump(.37,.21)-140*u+16*math.sin(55*t))/rate
        voice = math.sin(phase)+.27*math.sin(2*phase)+.18*math.sin(3*phase)
        if sound=='chirp':
            sample = voice*(hump(.24,.18)+.7*hump(.68,.16))
        elif sound=='crunch':
            sample = (noise+low)*(hump(.17,.05)+.55*hump(.32,.06)+.7*hump(.66,.07))
        elif sound=='sneeze':
            sample = voice*(.35*hump(.2,.12)+.45*hump(.52,.09))+(noise+low)*hump(.59,.15)
        else:
            sample = 3*low*(hump(.22,.12)+.7*hump(.7,.14))
        samples.append(sample*min(1,u*40,(1-u)*30))
    gain = 21500/max(map(abs,samples))
    with wave.open(str(root/('dragon-'+sound+'.wav')), 'wb') as f:
        f.setparams((1,2,rate,0,'NONE',''))
        f.writeframes(b''.join(struct.pack('<h',round(v*gain)) for v in samples))
