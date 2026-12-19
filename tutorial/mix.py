"""Prepare a 60-second stereo master from the supplied take and the original score.
Run after music.cjs with ffmpeg on PATH. The dry take stays outside source control.
"""
import numpy as np
from pathlib import Path
import subprocess as sp
import sys

rate = 48000
length = 60 * rate
# (source time in an existing pause, cumulative offset). No tempo or pitch change.
cuts = [[0,0.92],[2.31,1.24],[4.95,1.52],[7.875,2.1],[13.365,2.975],[20.68,4.26],[26.51,4.51],[29.82,5.18],[33.31,5.58],[35.56,5.94],[37.58,6.32],[39.675,6.67],[42.79,7.16]]
def decode(path, channels):
    return np.frombuffer(sp.check_output([
        "ffmpeg","-v","error","-i",str(path),"-ar",str(rate),
        "-ac",str(channels),"-f","f32le","-"
    ]),dtype="<f4").reshape(-1,channels).copy()

def process(data, opts, out):
    sp.run(["ffmpeg","-y","-v","error","-f","f32le","-ar",str(rate),"-ac","2","-i","-",
            *opts,str(out)],input=data.astype("<f4").tobytes(),check=True)

take = decode(sys.argv[1],1)[:,0]
if abs(len(take)/rate - 52.61) > .12:
    raise ValueError("This timing map is for the 52.61 s Hindi recording.")
score = decode("public/saath.wav",2)
voice = np.zeros(length)
for i,(start,shift) in enumerate(cuts):
    end = cuts[i+1][0] if i+1<len(cuts) else len(take)/rate
    part = take[round(start*rate):round(end*rate)].copy()
    fade = np.linspace(0,1,round(.005*rate))
    part[:len(fade)] *= fade
    part[-len(fade):] *= fade[::-1]
    pos = round((start+shift)*rate)
    voice[pos:pos+len(part)] = part

# Measure speech in 10 ms windows. Anticipate syllables by 90 ms, hold through
# short pauses, and release gradually during the longer scene changes.
gain = 10**(4.2/20)
voice *= gain
levels = np.sqrt(np.mean(voice.reshape(-1,480)**2,axis=1))
speaking = np.minimum(1,levels/.012)
env = np.array([max(speaking[max(0,i-24):i+10]) for i in range(len(levels))])
for i in range(1,len(env)):
    env[i] = max(env[i],env[i-1]*.964)
env = np.convolve(np.pad(env,(8,8),'edge'), np.hanning(17)/8,'valid')
db = -12.5 - 5*env
music = score * 10**(np.interp(np.arange(length)/480,np.arange(len(db)),db)[:,None]/20)
for label,signal in [('Narration',voice),('Ducked score',music)]:
    print(label,'RMS dB',round(10*np.log10(np.mean(signal**2)),2))
master = music + voice[:,None]
print('Peak before limiting',round(20*np.log10(np.max(abs(master))),2))
process(master,['-af','alimiter=limit=0.79:attack=5:release=80:level=0:latency=1','-c:a','libmp3lame','-b:a','320k','-map_metadata','-1'],'public/mix.mp3')
