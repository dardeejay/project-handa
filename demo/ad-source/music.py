"""Synthesizes the ad's soundtrack (65 s): rain bed, pad, plucked arpeggio, soft pulse."""
import numpy as np, wave, sys

SR, DUR = 44100, 65.0
N = int(SR * DUR)
t = np.arange(N) / SR
L = np.zeros(N); R = np.zeros(N)
rng = np.random.default_rng(7)

def hz(n):  # midi -> Hz
    return 440 * 2 ** ((n - 69) / 12)

def env(start, end, a, r):
    e = np.clip((t - start) / a, 0, 1) * np.clip((end - t) / r, 0, 1)
    return e * e

def smooth(x, k):  # one-pole lowpass
    y = np.empty_like(x); acc = 0.0
    for i in range(len(x)):
        acc += k * (x[i] - acc); y[i] = acc
    return y

# rain bed 0-14s
noise = rng.standard_normal(N)
rain = (noise - smooth(noise, 0.02)) * 0.5            # highpassed hiss
rain = smooth(rain, 0.35) * env(0, 14.5, 1.5, 2.5) * 0.18
L += rain; R += np.roll(rain, 300)

# pads: (start, end, midi notes)
chords = [
    (0.0, 13.6, [45, 52, 60, 64]),          # Am
    (13.6, 18.4, [41, 48, 57, 64, 67]),     # Fmaj7-ish
    (18.4, 23.2, [36, 48, 55, 64]),         # C
    (23.2, 28.0, [45, 52, 60, 67]),         # Am7
    (28.0, 32.8, [43, 50, 59, 62]),         # G
    (32.8, 37.6, [41, 48, 57, 64]),         # F
    (37.6, 42.4, [36, 48, 55, 64]),         # C
    (42.4, 47.2, [45, 52, 60, 67]),         # Am7
    (47.2, 52.0, [43, 50, 59, 62]),         # G
    (52.0, 55.6, [41, 48, 57, 65]),         # F
    (55.6, 60.0, [45, 52, 57, 64]),         # Asus
    (60.0, 65.0, [36, 43, 52, 55, 64]),     # C (home)
]
for s, e, notes in chords:
    g = env(s - 0.3, e + 0.6, 0.9, 1.0)
    for j, n in enumerate(notes):
        f = hz(n)
        v = (np.sin(2*np.pi*f*t) + 0.3*np.sin(2*np.pi*f*1.003*t + j) + 0.12*np.sin(2*np.pi*2*f*t)) * g
        amp = 0.05 if n < 50 else 0.035
        L += v * amp * (1 - 0.1*j); R += v * amp * (0.7 + 0.1*j)

# plucked arpeggio 13.6s - 55.6s, eighth notes at 100 bpm
step = 0.3
for s, e, notes in chords[1:10]:
    upper = [n + 12 for n in notes[1:]] + [notes[2] + 24]
    k = 0; tt = s
    while tt < e - 0.01 and tt < 55.4:
        n = upper[k % len(upper)]; f = hz(n)
        i0 = int(tt * SR); seg = np.arange(int(SR * 1.2)) / SR
        tone = (np.sin(2*np.pi*f*seg) + 0.4*np.sin(2*np.pi*2*f*seg)*np.exp(-seg*9)) * np.exp(-seg * 4.5)
        tone *= np.clip(seg / 0.004, 0, 1) * 0.07 * (0.8 + 0.2*(k % 2 == 0))
        i1 = min(N, i0 + len(tone)); pan = 0.5 + 0.35*np.sin(k*1.7)
        L[i0:i1] += tone[:i1-i0] * (1 - pan) * 2; R[i0:i1] += tone[:i1-i0] * pan * 2
        k += 1; tt += step

# soft kick on quarters 18.4s - 52s, plus a swell hit at reveals
def thump(at, gain, f0=110):
    i0 = int(at * SR); seg = np.arange(int(SR * 0.6)) / SR
    f = 45 + (f0 - 45) * np.exp(-seg * 30)
    x = np.sin(2*np.pi*np.cumsum(f)/SR) * np.exp(-seg * 7) * gain
    i1 = min(N, i0 + len(x)); L[i0:i1] += x[:i1-i0]; R[i0:i1] += x[:i1-i0]
b = 18.4
while b < 52.0:
    thump(b, 0.22); b += 0.6
for at in (13.6, 60.0):
    thump(at, 0.5, 160)

# stereo echo for space
d = int(0.3 * SR * 1.5)
L[d:] += R[:-d] * 0.25; R[d:] += L[:-d] * 0.25

master = np.clip((t) / 0.5, 0, 1) * np.clip((DUR - t) / 3.0, 0, 1)
L *= master; R *= master
peak = max(abs(L).max(), abs(R).max()); L /= peak / 0.85; R /= peak / 0.85
pcm = (np.stack([L, R], 1) * 32767).astype(np.int16)
with wave.open(sys.argv[1], 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes(pcm.tobytes())
