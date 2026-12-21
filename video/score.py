"""Original score and UI tones, 80 BPM, rendered locally."""
import numpy as np
import wave
rate=48000
mix=np.zeros((rate*88,2),dtype=np.float32)
rng=np.random.default_rng(42)
def pos(t,d):
    a=round(rate*t);b=min(len(mix),a+round(rate*d))
    return mix[a:b],np.arange(b-a)/rate
def place(buf,y,pan=0):
    buf[:,0]+=y*np.sqrt(1-pan)
    buf[:,1]+=y*np.sqrt(1+pan)
def tone(at,note,level,decay=1,pan=0,kind='bell'):
    buf,t=pos(at,decay*2.7)
    a=2*np.pi*440*(2**((note-69)/12))*t
    if kind=='keys':
        sound=.68*np.sin(a+.57*np.sin(2*a)*np.exp(-5*t))+.24*np.sin(1.002*a)+.11*np.sin(2*a+.1)
        attack=.022
    elif kind=='bell':
        sound=np.sin(a)+.21*np.sin(2.004*a)*np.exp(-11*t)+.06*np.sin(3.008*a)
        attack=.008
    elif kind=='bass':
        sound=np.sin(a)+.24*np.sin(2*a)+.07*np.sin(3*a)
        attack=.019
    env=np.minimum(t/attack,1)*np.exp(-2.6*t/decay)*np.minimum(1,(t[-1]-t)*8)
    place(buf,level*env*sound,pan)
def noise(at,d,level,pan,bright):
    b,t=pos(at,d)
    n=rng.normal(size=len(t))
    n=np.diff(n,prepend=0) if bright else np.convolve(n,np.ones(6)/6,'same')
    place(b,level*n*np.exp(-7*t/d)*np.minimum(t/.002,1),pan)
def kick(at,l):
    b,t=pos(at,.33)
    place(b,l*np.sin(2*np.pi*(50*t+2.55*(1-np.exp(-43*t))))*np.exp(-13*t)*np.minimum(t/.003,1))
chords=[(38,[54,57,61,64]),(33,[52,56,59,61]),(35,[54,57,61,62]),(31,[50,54,57,59]),(38,[54,57,61,64]),(37,[52,56,59,64]),(35,[50,54,57,61]),(31,[50,54,59,62])]
for bar in range(29):
    start=bar*3
    root,notes=chords[bar%8] if bar<28 else chords[0]
    for i,n in enumerate(notes):
        tone(start+.016*i,n,.064,2.52,[-.5,.1,-.12,.52][i],'keys')
    tone(start,root,.118,1.42,0,'bass')
    if bar not in (0,11,19,28):tone(start+1.86,root+7 if bar%2 else root+12,.075,.92,0,'bass')
    if 1<=bar<=27:
        rhythm=[(0,0),(.775,2),(1.135,1),(1.88,3),(2.28,2)] if bar%2==0 else [(.39,1),(1.12,3),(1.88,2),(2.62,0)]
        if bar in (11,12,19,20):rhythm=rhythm[:2]
        for j,(when,idx) in enumerate(rhythm):
            tone(start+when,notes[idx]+12,.028 if j!=2 else .022,.62,(-1)**j*.39)
    if 2<=bar<=27 and bar not in (11,19):
        for beat in [0,1.5]:kick(start+beat,.095)
        for beat in [.75,2.25]:
            noise(start+beat,.15,.062,.1,False)
            tone(start+beat,61,.021,.108,.13)
        for i in range(8):
            noise(start+.375*i+.012,.068,.008 if i%2==0 else .015,(-1)**i*.46,True)
for at in [8,8.78,9.5,10.22,11.12,12.06,14,17.3,21.1,23,27,30.2,36.3,39.74,44.28,46.5,48.02,51.5,58.27,65.01,66.77,69,70.08,74.5,77.5]:
    noise(at,.049,.112,0,False)
    tone(at,80,.091,.061)
    tone(at+.046,70,.06,.085)
for at in [14.17,23.19,30.36,40.01,58.55,65.14,77.65,84.6]:
    tone(at,78,.06,.4,-.08)
    tone(at+.13,85,.052,.57,.08)
for offset,gain in [(.227,.09),(.396,.07),(.569,.055)]:
    k=round(offset*rate)
    mix[k:]+=mix[:-k,::-1]*gain
mix[:rate//4]*=np.linspace(.01,1,rate//4)[:,None]
mix[-2*rate:]*=np.linspace(1,0,rate*2)[:,None]**1.5
mix=.44*mix/np.max(np.abs(mix))
with wave.open('public/day.wav','wb') as f:
    f.setparams((2,2,rate,len(mix),'NONE','not compressed'))
    f.writeframes((mix*32767).astype('<i2').tobytes())
print(float(np.max(abs(mix))),np.sqrt(np.mean(mix**2)))
