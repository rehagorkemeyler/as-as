// Audio manager: plays recorded CC0 sound files (from Freesound.org) with Web Audio.
// No sound is synthesized in code; every sound is a real audio file in assets/audio.

const BASE = new URL('../assets/audio/', import.meta.url).href;

class AudioManager {
  constructor() {
    this.ctx = null;
    this.buffers = new Map();
    this.loading = new Map();
    this.musicNode = null;
    this.musicName = null;
    this.musicGain = null;
    this.loops = new Map();
    let saved = null;
    try { saved = JSON.parse(localStorage.getItem('asas-audio') || 'null'); } catch (e) { /* storage blocked */ }
    this.sfxOn = saved ? saved.sfxOn !== false : true;
    this.musicOn = saved ? saved.musicOn !== false : true;
    this.musicVolume = 0.42;
  }

  save() {
    try { localStorage.setItem('asas-audio', JSON.stringify({ sfxOn: this.sfxOn, musicOn: this.musicOn })); } catch (e) { /* ignore */ }
  }

  ensure() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 1;
      this.master.connect(this.ctx.destination);
      this.sfxBus = this.ctx.createGain();
      this.sfxBus.connect(this.master);
      this.musicBus = this.ctx.createGain();
      this.musicBus.gain.value = this.musicOn ? 1 : 0;
      this.musicBus.connect(this.master);
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
    return this.ctx;
  }

  load(name) {
    if (this.buffers.has(name)) return Promise.resolve(this.buffers.get(name));
    if (this.loading.has(name)) return this.loading.get(name);
    const ctx = this.ensure();
    const p = fetch(BASE + name + '.mp3')
      .then(r => { if (!r.ok) throw new Error(name + ' ' + r.status); return r.arrayBuffer(); })
      .then(ab => new Promise((res, rej) => ctx.decodeAudioData(ab, res, rej)))
      .then(buf => { this.buffers.set(name, buf); return buf; })
      .catch(err => { console.warn('[audio] could not load', name, err); return null; });
    this.loading.set(name, p);
    return p;
  }

  preload(names, onProgress) {
    let done = 0;
    return Promise.all(names.map(n => this.load(n).then(b => { done++; onProgress && onProgress(done / names.length); return b; })));
  }

  play(name, { volume = 1, rate = 1, delay = 0, offset = 0, duration } = {}) {
    if (!this.sfxOn) return null;
    const ctx = this.ensure();
    const buf = this.buffers.get(name);
    if (!buf) { this.load(name); return null; }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.playbackRate.value = rate;
    const g = ctx.createGain();
    g.gain.value = volume;
    src.connect(g).connect(this.sfxBus);
    src.start(ctx.currentTime + delay, offset, duration);
    return { src, gain: g, stop: (fade = 0.15) => { try { g.gain.setTargetAtTime(0, ctx.currentTime, fade / 3); src.stop(ctx.currentTime + fade + 0.05); } catch (e) { /* already stopped */ } } };
  }

  // Looping sound effect (engine, ticking clock). Returns a handle with stop().
  loop(key, name, { volume = 0.5, rate = 1 } = {}) {
    this.stopLoop(key);
    if (!this.sfxOn) return null;
    const ctx = this.ensure();
    const buf = this.buffers.get(name);
    if (!buf) return null;
    const src = ctx.createBufferSource();
    src.buffer = buf; src.loop = true; src.playbackRate.value = rate;
    const g = ctx.createGain(); g.gain.value = 0;
    g.gain.setTargetAtTime(volume, ctx.currentTime, 0.08);
    src.connect(g).connect(this.sfxBus);
    src.start();
    const h = { src, gain: g };
    this.loops.set(key, h);
    return h;
  }

  stopLoop(key, fade = 0.2) {
    const h = this.loops.get(key);
    if (!h) return;
    this.loops.delete(key);
    try { h.gain.gain.setTargetAtTime(0, this.ctx.currentTime, fade / 3); h.src.stop(this.ctx.currentTime + fade + 0.1); } catch (e) { /* ignore */ }
  }

  async music(name, { volume = this.musicVolume, fade = 1.2 } = {}) {
    const ctx = this.ensure();
    if (this.musicName === name && this.musicNode) return;
    const buf = await this.load(name);
    if (!buf) return;
    this.stopMusic(fade);
    const src = ctx.createBufferSource();
    src.buffer = buf; src.loop = true;
    const g = ctx.createGain(); g.gain.value = 0;
    g.gain.setTargetAtTime(volume, ctx.currentTime, fade / 3);
    src.connect(g).connect(this.musicBus);
    src.start();
    this.musicNode = src; this.musicGain = g; this.musicName = name;
  }

  duckMusic(amount = 0.35, time = 0.3) {
    if (!this.musicGain) return;
    this.musicGain.gain.setTargetAtTime(this.musicVolume * amount, this.ctx.currentTime, time / 3);
  }

  unduckMusic(time = 0.6) {
    if (!this.musicGain) return;
    this.musicGain.gain.setTargetAtTime(this.musicVolume, this.ctx.currentTime, time / 3);
  }

  stopMusic(fade = 1) {
    if (!this.musicNode) return;
    const n = this.musicNode, g = this.musicGain;
    try { g.gain.setTargetAtTime(0, this.ctx.currentTime, fade / 3); n.stop(this.ctx.currentTime + fade + 0.2); } catch (e) { /* ignore */ }
    this.musicNode = null; this.musicGain = null; this.musicName = null;
  }

  setMusicOn(on) {
    this.musicOn = on; this.save();
    if (this.musicBus) this.musicBus.gain.setTargetAtTime(on ? 1 : 0, this.ctx.currentTime, 0.1);
  }

  setSfxOn(on) {
    this.sfxOn = on; this.save();
    if (!on) for (const k of [...this.loops.keys()]) this.stopLoop(k);
  }
}

export const audio = new AudioManager();
