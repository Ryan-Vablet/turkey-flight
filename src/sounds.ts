type Cue = 'launch' | 'flap' | 'bounce' | 'land' | 'stamp' | 'ratchet' | 'feather' | 'delivery' | 'bite' | 'ring' | 'duck' | 'snowball' | 'poop' | 'gate' | 'midnight' | 'balloon' | 'steam';
let audio: AudioContext | undefined;

export function unlockAudio() {
  try {
    audio ??= new AudioContext();
    if (audio.state === 'suspended') void audio.resume().catch(() => {});
  } catch { /* Some browsers make audio unavailable. Flight controls work independently. */ }
}

export function soundCue(cue: Cue) {
  if (!audio || audio.state !== 'running') return;
  const notes: Record<Cue, number[][]> = {
    launch: [[160, 480, .19, 0], [460, 680, .16, .11]],
    flap: [[265, 155, .10, 0]],
    bounce: [[140, 420, .16, 0], [415, 305, .09, .12]],
    land: [[310, 235, .10, 0], [236, 190, .14, .09]],
    stamp: [[330, 400, .08, 0], [494, 660, .14, .08]],
    bite: [[310, 140, .055, 0], [490, 640, .10, .09]],
    duck: [[420, 220, .115, 0]],
    snowball: [[720, 340, .06, 0], [310, 160, .13, .045]],
    gate: [[620, 420, .10, 0], [465, 205, .16, .06]],
    balloon: [[210, 86, .18, 0], [132, 98, .12, .10]],
    steam: [[460, 810, .12, 0], [725, 445, .16, .10]],
    midnight: [[523, 526, .72, 0], [784, 788, .55, .04], [659, 661, .4, .45],
      [784, 786, .45, .72], [1047, 1051, .85, 1.02], [659, 660, .72, 1.04]],
    poop: [[175, 92, .11, 0], [114, 85, .07, .1]],
    ring: [[294, 440, .12, 0], [440, 554, .12, .09], [554, 880, .21, .18]],
    ratchet: [[170, 95, .042, 0]],
    feather: [[420, 570, .11, 0], [580, 760, .12, .09]],
    delivery: [[392, 405, .10, 0], [494, 505, .10, .14], [587, 600, .19, .28],
      [494, 483, .11, .53], [587, 600, .12, .68], [784, 797, .34, .83]],
  };
  for (const [from, to, duration, delay] of notes[cue]) {
    const start = audio.currentTime + delay;
    const note = audio.createOscillator();
    const volume = audio.createGain();
    note.type = 'triangle';
    note.frequency.setValueAtTime(from, start);
    note.frequency.exponentialRampToValueAtTime(to, start + duration);
    volume.gain.setValueAtTime(.001, start);
    volume.gain.exponentialRampToValueAtTime(.075, start + .015);
    volume.gain.exponentialRampToValueAtTime(.001, start + duration);
    note.connect(volume).connect(audio.destination);
    note.onended = () => { note.disconnect(); volume.disconnect(); };
    note.start(start); note.stop(start + duration);
  }
}
