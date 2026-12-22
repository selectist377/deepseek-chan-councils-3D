"""本地制作六首无缝配乐。只在改谱后运行，正常打包直接读取已渲染的 Ogg。"""
from pathlib import Path
from functools import lru_cache
import json
import math
import shutil
import subprocess
import sys

import numpy as np
from scipy.signal import butter, sosfilt, fftconvolve

ROOT = Path(__file__).resolve().parents[1]
RATE = 44100
# 歌名、速度、根音、节拍、音色、说明
SET = [
    ('潮窗微光', 79, 50, 4, 'felt', '轻摇摆 · 毡音钢琴与低音提琴'),
    ('七盏议灯', 88, 48, 4, 'bell', '室内乐 · 玻璃钟与拨弦'),
    ('群声碰杯', 104, 53, 4, 'nylon', '波萨诺瓦 · 尼龙弦与沙锤'),
    ('荒宴余烬', 111, 45, 3, 'felt', '小调圆舞曲 · 钢琴与弦乐'),
    ('鲸跃蓝流', 118, 50, 4, 'keys', '夜航律动 · 电钢琴与切分低音'),
    ('明天的第一壶茶', 72, 46, 4, 'felt', '晨间慢板 · 双钢琴与八音盒'),
]
IDS = ['tide-window','council-lamps','tavern-chorus','banquet-embers','whale-current','dawn-return']
# 低音与右手和弦的具体转位。不同段落保留共同音以平滑声部连接。
CH = {
    'Dm':(38,53,57,60,64), 'G':(43,53,57,59,64), 'C':(36,52,55,59,62),
    'Am':(33,52,55,60,64), 'Ao':(33,52,55,58,61), 'Em':(40,55,59,62,66),
    'F':(41,52,57,60,64), 'E':(40,50,56,59,65), 'Bb':(34,53,57,60,62),
    'B':(35,50,53,57,62), 'Cm':(36,51,55,58,62), 'F7':(41,51,55,57,62),
    'Gm':(31,53,58,62,65), 'Eb':(39,55,58,62,65), 'D7':(38,54,57,60,65),
    'Ab':(32,51,55,58,63), 'D':(38,54,57,61,64), 'A':(33,52,57,61,64),
    'Ds':(38,52,55,57,62), 'Cs':(36,52,57,60,62), 'A7':(33,52,55,59,61),
    'Gs':(43,53,57,60,62), 'G6':(43,55,59,62,64), 'Fs':(42,52,57,61,64),
    'Bm':(35,50,54,57,62), 'Eb6':(39,51,55,58,60), 'G7':(31,53,56,59,62),
}
FORM = [
    'Dm G C F B E Am Ao Dm G C F Bb Em Ao Dm F Em Dm G Bb Am Gm Ao',
    'C G Am Em F C Dm G C G Am Em F Dm Gs C Am Em F C Dm Em F G',
    'F Gm Am D7 Gm C F F7 Bb Eb Am D7 Gm C F C F Gm Am D7 Bb Gm C F',
    'Am E Am G F C B E Am E Am G F Dm E Am Dm Am F G C F B E',
    'D G6 Bm A D Cs G6 A Bm Fs G6 D Em D G6 A D Cs G6 A Bm Fs G6 A',
    'Bb Eb6 Cm F7 Bb Gm Eb F7 Gm Dm Eb Bb Cm Gm Eb6 F7',
]
# 每小节八个八分音符位置（三拍使用六个）。短横线表示留白，点表示连音。
LEAD = [
"""- 69 72 . 76 . 74 72|71 . - 69 67 . 64 65|67 . 71 . 74 . . -|72 . - 69 67 64 . -|
65 69 74 . 77 . 74 -|76 . 74 71 68 . 65 64|60 . 64 67 71 . 69 .|. - - 67 64 . 61 -|
62 . - 65 69 72 76 .|. 74 71 . 69 . 67 -|64 67 71 74 79 . - 76|77 . 76 72 69 . . -|
65 . 69 72 74 . 77 .|76 . 71 - 67 . 64 -|61 64 67 70 69 67 64 .|62 . . . - - - -""",
"""72 . - 76 79 . 76 -|74 71 . 67 - 69 71 .|72 . 76 . 81 . 79 76|71 . 67 . - - 64 67|
69 . 72 76 79 . 76 .|. 74 72 . 67 . - -|65 69 72 . 76 . 74 .|71 . . 67 - 69 71 -|
72 76 79 . 83 . . 79|81 . 79 . 74 71 . 67|69 72 76 . 79 . - 76|74 . 71 67 - . 64 -|
65 69 . 72 76 77 . .|74 . 69 - 65 . 69 72|74 76 74 . 72 69 67 .|64 . . . - - - -""",
"""69 - 72 76 . 74 72 -|70 . 69 67 - 62 65 67|69 . 72 76 79 . 76 -|78 . 74 - 72 . 69 -|
70 69 67 . - 70 74 -|76 . 74 72 . 67 64 -|65 69 72 . - 74 72 -|69 . 67 63 . 65 - -|
65 - 70 74 . 72 70 -|67 70 . 74 77 . 74 -|76 72 . - 69 72 76 -|78 . 76 72 69 . - -|
67 69 70 74 77 . 74 -|76 . 74 72 . 67 64 -|65 . . 69 72 . 76 -|74 . 67 . - 64 67 -""",
"""76 . 72 71 69 .|68 . 71 76 . 77|76 . 72 . 69 -|67 71 74 . . 71|
69 72 76 . 77 .|76 . 74 72 . 67|65 . 62 . 59 62|64 . 68 . 71 -|
72 . 76 79 81 .|80 . 76 71 . 68|69 72 76 . 72 -|71 74 79 . 74 71|
69 . 72 76 77 .|74 . 72 69 65 .|64 68 71 77 76 .|69 . . . - -""",
"""- 69 74 76 . 78 - 81|79 . 74 - 71 . 69 -|66 69 71 74 . - 78 -|76 . 73 69 . 71 73 -|
74 . - 69 66 69 74 .|72 . - 67 64 67 72 .|71 . 74 - 79 . 76 74|73 . 69 . - 64 69 -|
71 74 78 . - 81 78 -|73 76 78 . 76 73 69 -|71 74 . 79 78 76 74 -|69 . 66 . 64 66 69 -|
67 . 71 - 74 76 78 -|81 . 78 74 - 69 74 -|79 . 78 76 74 . 71 -|69 . 73 76 . - - -""",
"""65 . . 67 69 . 70 .|67 . 63 . - 65 67 70|74 . 72 . 67 . 63 -|65 . 69 70 72 . 69 .|
70 . 74 . . 72 70 .|67 . 65 62 . - - 65|67 70 74 . 77 . 74 .|72 . . 69 65 . - -|
74 . 70 . 67 . 70 74|77 . 76 74 . 72 69 .|70 . 67 . 63 67 70 .|65 . 62 . - - 65 69|
72 . 74 75 74 . 72 .|70 . 69 67 . - 62 65|67 . 70 72 75 . 72 .|69 . 67 . 65 . - -""",
]

def filter_audio(x,cut,kind='lowpass'):
    return sosfilt(butter(2,cut,btype=kind,fs=RATE,output='sos'),x).astype('f')


def noise_envelope(rng,seconds,low,high,decay):
    t=np.arange(round(seconds*RATE),dtype='f')/RATE
    n=filter_audio(filter_audio(rng.standard_normal(len(t),dtype='f'),low,'highpass'),high)
    return (n/(np.max(abs(n))+.00001))*np.exp(-t/decay)*(1-np.exp(-t/.0009))


@lru_cache(maxsize=400)
def voice(midi,kind):
    # 每个音的琴弦拍频、触键噪声和泛音衰减由音高决定。重复音共享缓存。
    freq=440*2**((midi-69)/12)
    rng=np.random.default_rng(midi*373+ord(kind[0]))
    seconds={'bass':2.7,'strings':4.8,'bell':4.1,'nylon':2.4,'felt':3.6,'keys':3.1,'mallet':1.6,'pick':1.4}[kind]
    t=np.arange(round(RATE*seconds),dtype='f')/RATE
    phase=2*np.pi*freq*t
    if kind=='strings':
        x=np.zeros_like(t)
        for k in (1,2,3,4,5):
            for wobble in (-.003,0,.0027):
                x+=np.sin(phase*(1+wobble)*k+.043*k*np.sin(30*t)+rng.uniform(-3,3))/k**1.75
        x*=np.exp(-t*.49)*(1-np.exp(-t/.35))
    elif kind=='bass':
        phase+=1.26*(1-np.exp(-t/.009))
        x=np.sin(phase)*np.exp(-t*1.75)
        x+=.51*np.sin(2*phase+.31)*np.exp(-t*3.3)
        x+=.2*np.sin(3*phase-.33)*np.exp(-t*5.7)
        x+=.09*np.sin(5*phase)*np.exp(-t*17)
        x*=1-np.exp(-t/.007)
        x+=.2*noise_envelope(rng,seconds,85,900,.026)
    elif kind=='keys':
        dev=np.exp(-t*3.1)*1.38+.27
        x=np.sin(phase+np.sin(phase*2.003)*dev)*np.exp(-t*1.85)
        x+=.158*np.sin(phase*3.002)*np.exp(-t*5.8)
        x*=(1-np.exp(-t/.006))*(.92+.08*np.sin(2*np.pi*t*3.7))
    elif kind in ('bell','mallet'):
        x=np.zeros_like(t)
        for r,a,d in ((1,1,1.28),(2.006,.18,2.9),(3.98,.15,4.4),(5.43,.064,7),(7.43,.035,13)):
            if r*freq<15500:
                x+=a*np.cos(phase*r)*np.exp(-d*t*(2.9 if kind=='mallet' else 1))
        x*=1-np.exp(-t/.003)
    else:
        piano=kind=='felt'
        harmonics=[1,.42,.233,.079,.053,.031,.018,.011] if piano else [1,.52,.14,.051,.099,.062,.03,.009]
        x=np.zeros_like(t)
        for j,amp in enumerate(harmonics,1):
            r=j*(1+j*j*(.000085 if piano else .000032))
            if r*freq>16000:break
            decay=(.75+.21*j+.084*j*j)*(max(.74,freq/411)**.38)
            if not piano:decay*=1.67 if kind=='nylon' else 3
            ph=phase*r+rng.uniform(-.45,.45)
            x+=amp*(.7*np.sin(ph)+.3*np.sin(ph*1.00165))*np.exp(-t*decay)
        x*=1-np.exp(-t/(.0058 if piano else .0026))
        x+=(.094 if piano else .17)*noise_envelope(rng,seconds,460,3600,.016)
        if piano:
            x+=.029*np.sin(phase*.501)*np.exp(-3.8*t)
    x[-1600:]*=np.linspace(1,0,1600,dtype='f')
    return (x/(np.max(np.abs(x))+.00001)).astype('f')


def score(k):
    title,bpm,root,meter,lead,mood=SET[k]
    beat=60/bpm
    chords=FORM[k].split()
    bars=[bar.split() for bar in LEAD[k].split('|')]
    assert all(len(b)==meter*2 for b in bars),title
    length=round(beat*len(chords)*meter*RATE)
    bus=np.zeros((length,2),dtype='f')
    send=np.zeros_like(bus)
    rng=np.random.default_rng(48403+k)
    swing=(.103,.0,.037,.014,.03,.015)[k]
    drums=[noise_envelope(rng,.24,4800,13700,.038),noise_envelope(rng,.35,1700,8100,.089),
           noise_envelope(rng,.32,800,7800,.074),noise_envelope(rng,.17,6200,11600,.023)]
    t=np.arange(round(.38*RATE),dtype='f')/RATE
    kick=np.sin(2*np.pi*(49*t+.93*(1-np.exp(-t/.012))))*np.exp(-t*13)*(1-np.exp(-t/.0018))
    snare=drums[2]+.26*np.sin(np.arange(len(drums[2]))*(2*np.pi*174/RATE))*np.exp(-np.arange(len(drums[2]))/(RATE*.04))
    brush=noise_envelope(rng,.48,2200,9200,.18)
    brush*=np.sin(np.linspace(0,np.pi,len(brush)))**1.2

    def mix(x,offset,vol,pan,wet):
        begin=round((offset*beat+rng.normal(0,.0047))*RATE)%length
        v=vol*rng.uniform(.927,1.041)
        # 尾音按小节总长度回绕，使下一个循环的第一个采样点包含前一轮的余韵。
        for chan,g in enumerate((math.sqrt((1-pan)*.5),math.sqrt((1+pan)*.5))):
            start=(begin+round(max(0,pan*(1 if chan==0 else -1))*RATE*.006))%length
            part=min(length-start,len(x))
            y=x*(g*v)
            bus[start:start+part,chan]+=y[:part]
            if wet:send[start:start+part,chan]+=y[:part]*wet
            if part<len(x):
                bus[:len(x)-part,chan]+=y[part:]
                if wet:send[:len(x)-part,chan]+=y[part:]*wet

    def note(midi,at,dur,vel,kind='felt',pan=0,wet=.23):
        sound=voice(int(midi),kind)
        release={'strings':.6,'bell':.77,'bass':.127,'felt':.295}.get(kind,.162)
        sustain=max(512,round(dur*beat*RATE))
        if sustain<len(sound):
            sound=sound[:sustain+round(release*RATE)].copy()
            trail=len(sound)-sustain
            sound[sustain:]*=.5+.5*np.cos(np.linspace(0,np.pi,trail,dtype='f'))
        mix(sound,at,vel,pan,wet)

    for i,symbol in enumerate(chords):
        low,*h=CH[symbol];bar=i*meter
        next_low=CH[chords[(i+1)%len(chords)]][0]
        # 开头让主旋律先说话，后半段加入对位与节奏，结尾抽掉鼓组。
        fill=(i+1)%8==0
        v=.83 if i==0 or fill else 1
        mid=8<=i<16
        if i<16:
            phrase=bars[i]
            for j,n in enumerate(phrase):
                if n in ('.','-'):continue
                duration=1
                while j+duration<len(phrase) and phrase[j+duration]=='.':duration+=1
                pos=bar+j*.5+(swing if j%2 else 0)
                gain=.27 if j%2==0 else .215
                note(int(n),pos,.45*duration,gain,lead,.08,.33)
                if j%4==0 and mid:
                    note(int(n)+(12 if int(n)<74 else -12),pos+.017,.7,.071,'bell' if k!=1 else 'felt',.36,.47)
        else:
            tones=[h[1]+12,h[3]+12,h[2]+12,h[1]+12,h[0]+12]
            for j,at in enumerate(([.0,1.5,2.5] if meter==3 else [0,.75,1.5,2.5,3.5]) if i%2==0 else [0,1,2]):
                n=tones[(j+i*2)%5]
                if i==len(chords)-1 and j>0:break
                note(n,bar+at,.68,.167,'bell' if k in (0,3,5) else 'nylon',.27,.38)
                if j==0:note(h[3],bar+.018,1.7,.145,lead,-.09,.37)
        bass_pattern=[
            [(0,low,1.6),(2,low+7,.82),(3,next_low+(-1 if i%2 else 2),.74)],
            [(0,low,2),(2.5,low+7,1.28)],
            [(0,low,1.2),(1.5,low,.4),(2,low+7,1.25),(3.5,low+7,.46)],
            [(0,low,1.42),(2,low+7,.77)],
            [(0,low,.69),(.75,low+12,.34),(1.5,low,.39),(2.5,low+7,.5),(3,low+12,.55)],
            [(0,low,2.7),(3,low+7,.85)]
        ][k]
        for at,n,dur in bass_pattern:
            if fill and at>=meter-1:continue
            note(n,bar+at,dur,.287 if at==0 else .205,'bass',-.025,.038)
        chord_pattern=[
            [(.5+swing,.6),(2.5+swing,1.1)] if i%2==0 else [(0,1.4),(1.5+swing,.46),(3,.78)],
            [(0,2.87)],[(0,.68),(1.5,.5),(2.5,.58)] if i%2==0 else [(.5,.62),(2,.61),(3.5,.32)],
            [(1,.72),(2,.61)],[(.5,.54),(1.5,.62),(3,.58)],[(0,2.95)]
        ][k]
        chord_voice=['keys','strings','nylon','felt','keys','felt'][k]
        for at,dur in chord_pattern:
            for j,n in enumerate(h):
                note(n,bar+at+j*(.018 if k!=5 else .055),dur,v*(.063 if k in (1,5) else .093),chord_voice,-.38+j*.09,.211)
        if k in (1,3,5) or mid:
            for j,n in enumerate(h[1:3]):
                note(n,bar+.016,meter-.11,.051 if k!=3 else .078,'strings',[-.52,.61][j],.38)
        if k in (1,5) or mid and k in (0,3):
            for j,ch in enumerate([0,1,2,3,2,1,2,3][:meter*2]):
                if j%2==0 and k in (0,3):continue
                note(h[ch],bar+j/2,.44,.079,'nylon' if k!=5 else 'mallet',.45,.28)
        if k==5 or k==1 and i<4 or fill and i==len(chords)-1:continue
        level=(.75 if not mid else 1)*(.5 if k in (1,3) else 1)
        if k==0 or k==3:
            mix(brush,bar+.42,.1*level,-.44,.16)
            mix(brush[::-1],bar+meter-.73,.082*level,.33,.18)
        for j in range(meter*2):
            at=bar+j*.5+(swing if j%2 else 0)
            if (j not in (0,4) or k==2) and not (fill and j>=meter*2-1):
                mix(drums[1 if j==5 else 0],at,(.059 if j%2 else .026)*level,-.24 if j%2 else .37,.19)
            if k in (0,2,4) and j in ([0,3,5] if k==4 else [0,4]):
                mix(kick,at,(.262 if k==4 else .117)*level,0,.017)
            if j in ([2,6] if k!=3 else [2]):
                mix(snare,at+.013,(.17 if k==4 else .083)*level,.14,.215)
            if k==2 and j in [1,4,7]:
                note(85,at,.052,.073,'mallet',.39,.22)
    # 为左右声道分别生成一个短房间脉冲，包含早期反射。卷积尾部同样回绕。
    for ch in range(2):
        sec=1.84 if k in (1,5) else 1.42
        t=np.arange(round(RATE*sec),dtype='f')/RATE
        ir=filter_audio(rng.standard_normal(len(t),dtype='f'),5750)
        ir*=np.exp(-t*5.35/sec)*(1-np.exp(-t/.021))
        ir[:round(.019*RATE)]=0
        ir/=math.sqrt(np.sum(ir**2))
        ir[round((.048+.024*ch)*RATE)]+=.38
        ir[round((.12-.014*ch)*RATE)]+=.195
        reverbed=fftconvolve(.71*send[:,ch]+.29*send[:,1-ch],ir)
        bus[:,ch]+=reverbed[:length];bus[:len(reverbed)-length,ch]+=reverbed[length:]
        bus[:,ch]=filter_audio(np.concatenate([bus[-RATE:,ch],bus[:,ch]]),32,'highpass')[RATE:]
    rms=np.sqrt(np.mean(bus**2))
    bus=.93*np.tanh(bus*(.172/rms))
    return bus


def render(k):
    data=score(k)
    out=ROOT/'src'/'audio'
    out.mkdir(exist_ok=True)
    dest=out/(IDS[k]+'.ogg')
    args=[shutil.which('ffmpeg') or 'ffmpeg','-hide_banner','-loglevel','error','-y',
          '-f','f32le','-ar',str(RATE),'-ac','2','-i','pipe:0','-c:a','libvorbis','-q:a','3.4',
          '-metadata','title='+SET[k][0],str(dest)]
    subprocess.run(args,input=data.astype('<f4').tobytes(),check=True)
    print(IDS[k],round(len(data)/RATE,2),'s',dest.stat().st_size,'bytes',flush=True)


if __name__=='__main__':
    for k in (map(int,sys.argv[1:]) if len(sys.argv)>1 else range(6)):
        render(k)
