import { AUDIO_FILES, BGM_PARTS, MUSIC, STAFFROOM_MUSIC, SFX, SOUND_KEY, SOUND_DEFAULTS, inputSound } from './audioAssets.js';

const clamp = (v, fallback) => typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : fallback;
const mod = (n, d) => ((n % d) + d) % d;

export class AudioManager {
  constructor(config, environment = {}) {
    this.config = config; this.environment = environment; this.context = null;
    this.buffers = new Map(); this.raw = new Map(); this.failures = new Set(); this.voices = new Set();
    this.settings = { ...SOUND_DEFAULTS }; this.trace = []; this.counts = {}; this.musicStarts = 0;
    try {
      this.storage = 'storage' in environment ? environment.storage : globalThis.localStorage;
      const saved = JSON.parse(this.storage?.getItem(SOUND_KEY) || 'null');
      if (saved) {
        this.settings.muted = saved.muted === true;
        for (const key of ['master', 'bgm', 'sfx']) this.settings[key] = clamp(saved[key], SOUND_DEFAULTS[key]);
      }
    } catch { /* Storage denial/corruption must not prevent play. */ }
  }
  get muted() { return this.settings.muted; }
  async fetchAudio(path){
    const fetcher=this.environment.fetch??globalThis.fetch;
    const parts=BGM_PARTS[path];
    const buffers=await Promise.all((parts??[path]).map(async url=>{const response=await fetcher(url);if(!response.ok)throw Error('audio asset unavailable');return new Uint8Array(await response.arrayBuffer());}));
    const joined=new Uint8Array(buffers.reduce((total,b)=>total+b.byteLength,0));let offset=0;
    for(const buffer of buffers){joined.set(buffer,offset);offset+=buffer.byteLength;}
    return joined.buffer;
  }
  init() {
    return this.loading ??= Promise.all(Object.entries(AUDIO_FILES).map(async ([id, path]) => {
      try {
        this.raw.set(id, await this.fetchAudio(path));
      } catch { this.failures.add(id); }
    })).then(() => { this.rawReady = true; return this.decode(); }).catch(() => {});
  }
  async unlock() {
    try {
      if (!this.context) {
        const Context = this.environment.AudioContext ?? globalThis.AudioContext ?? globalThis.webkitAudioContext;
        if (!Context) return;
        this.context = new Context({ latencyHint: 'interactive' });
        this.master = this.context.createGain(); this.musicBus = this.context.createGain(); this.sfxBus = this.context.createGain();
        // Final bus compression gives simultaneous cues headroom without
        // rescaling or re-encoding the supplied role-balanced samples.
        this.limiter = this.context.createDynamicsCompressor();
        for (const [key, value] of Object.entries({ threshold: -6, knee: 3, ratio: 20, attack: .001, release: .12 })) this.limiter[key].value = value;
        this.master.connect(this.limiter); this.limiter.connect(this.context.destination);
        this.musicBus.connect(this.master); this.sfxBus.connect(this.master);
        this.applyVolumes(true);
      }
      if (this.context.state !== 'running' && this.context.state !== 'closed') await this.context.resume();
      void this.init(); if (this.rawReady) await this.decode();
    } catch { /* Autoplay denial or unavailable audio is a silent fallback. */ }
  }
  async decode() {
    if (!this.context || !this.rawReady) return;
    return this.decoding ??= Promise.all([...this.raw].map(async ([id, data]) => {
      try { this.buffers.set(id, await this.context.decodeAudioData(data.slice(0))); }
      catch { this.failures.add(id); }
    })).then(() => { this.raw.clear(); }).catch(() => {});
  }
  applyVolumes(immediate = false) {
    if (!this.context) return;
    const at = this.context.currentTime;
    for (const [node, value] of [[this.master, this.muted ? 0 : this.settings.master], [this.musicBus, this.settings.bgm], [this.sfxBus, this.settings.sfx]]) {
      node.gain.cancelScheduledValues(at);
      if (immediate) node.gain.setValueAtTime(value, at);
      else node.gain.setTargetAtTime(value, at, .008);
    }
  }
  save() { try { this.storage?.setItem(SOUND_KEY, JSON.stringify(this.settings)); } catch {} }
  setMuted(value) { this.settings.muted = Boolean(value); this.applyVolumes(); this.save(); }
  toggle() { this.setMuted(!this.muted); return this.muted; }
  setVolume(key, value) { if (!['master', 'bgm', 'sfx'].includes(key)) return; this.settings[key] = clamp(value, this.settings[key]); this.applyVolumes(); this.save(); }
  setBgmVolume(value) { this.setVolume('bgm', value); }
  setSfxVolume(value) { this.setVolume('sfx', value); }
  setMasterVolume(value) { this.setVolume('master', value); }

  // The title has its own loop; it cannot become a gameplay transport.
  startTitle() {
    if (this.titleMusic || this.context?.state !== 'running' || !this.buffers.has('title')) return false;
    try {
      const source = this.context.createBufferSource(), gain = this.context.createGain(), at = this.context.currentTime;
      source.buffer = this.buffers.get('title'); source.loop = true; source.loopStart = 0; source.loopEnd = 24;
      gain.gain.setValueAtTime(0, at); gain.gain.linearRampToValueAtTime(.80, at + .12);
      source.connect(gain); gain.connect(this.musicBus);
      this.titleMusic = { source, gain };
      source.onended = () => { source.disconnect(); gain.disconnect(); if (this.titleMusic?.source === source) this.titleMusic = null; };
      source.start(at + .005, 0); return true;
    } catch { this.stopTitle(); return false; }
  }
  stopTitle() {
    if (!this.titleMusic) return;
    const { source, gain } = this.titleMusic; this.titleMusic = null;
    try {
      const at = this.context.currentTime;
      gain.gain.cancelScheduledValues(at); gain.gain.setTargetAtTime(0, at, .005); source.stop(at + .025);
    } catch { /* a closed audio context cannot leak music */ }
  }
  // Optional staff-room loop is loaded lazily. It never delays the base
  // title/game audio manifest and never becomes the gameplay transport.
  loadStaffRoom() {
    if(!this.context)return;
    return this.staffRoomLoading??=(async()=>{
      try {
        const response={ok:true,arrayBuffer:()=>this.fetchAudio(STAFFROOM_MUSIC.path)};
        if(!response.ok)throw new Error('staff room audio unavailable');
        const buffer=await this.context.decodeAudioData(await response.arrayBuffer());
        if(Math.abs(buffer.duration-STAFFROOM_MUSIC.duration)>.05)throw new Error('staff room loop duration mismatch');
        this.buffers.set('staffroom',buffer);
      } catch {this.failures.add('staffroom');}
    })();
  }
  startStaffRoom() {
    if(this.staffRoomMusic||this.context?.state!=='running'||this.titleMusic||this.music)return false;
    if(!this.buffers.has('staffroom')){void this.loadStaffRoom();return false;}
    try {
      const source=this.context.createBufferSource(),gain=this.context.createGain(),at=this.context.currentTime;
      source.buffer=this.buffers.get('staffroom');source.loop=true;source.loopStart=0;source.loopEnd=STAFFROOM_MUSIC.duration;
      gain.gain.setValueAtTime(0,at);gain.gain.linearRampToValueAtTime(STAFFROOM_MUSIC.gain,at+.22);
      source.connect(gain);gain.connect(this.musicBus);
      this.staffRoomMusic={source,gain,startedAt:at+.005};
      source.onended=()=>{source.disconnect();gain.disconnect();if(this.staffRoomMusic?.source===source)this.staffRoomMusic=null;};
      source.start(at+.005,0);return true;
    } catch {this.stopStaffRoom();return false;}
  }
  stopStaffRoom() {
    if(!this.staffRoomMusic)return;
    const {source,gain}=this.staffRoomMusic;this.staffRoomMusic=null;
    try{const at=this.context.currentTime;gain.gain.cancelScheduledValues(at);gain.gain.setTargetAtTime(0,at,.012);source.stop(at+.06);}catch{}
  }
  prepareSession(session, tutorial = false) {
    this.stop(); this.session = session; this.tutorial = tutorial;
    this.started = false; this.finished = false; this.paused = false; this.wasFever = false;
    this.transportFrozen = false;
    this.feverUntil = 0; this.gameTime = 0; this.lastOrder = session.orders.at(0)?.index;
  }
  sync(session, time) {
    if (session !== this.session || this.finished) return;
    this.gameTime = time;
    if (this.paused) return;
    if (!this.started) { this.started = true; if (!this.tutorial) this.playSfx('game_start'); }
    if (!this.tutorial) {
      // Audio follows game time; it never drives it. A stopped developer clock
      // stops music; a browser audio interruption resynchronizes both tracks.
      this.transportFrozen = Boolean(session.clockManipulated);
      if (this.transportFrozen) this.stopMusic(); // Existing developer tools freeze their clock.
      else {
        // Silent contexts may be throttled by the browser. Keep the sources
        // while inaudible; catch up once at the current game position on unmute.
        const audible = !this.muted && this.settings.master > 0 && this.settings.bgm > 0;
        if (this.music && audible && this.context?.state === 'running' && Math.abs(this.getMusicTiming().positionSeconds - time / 1000) > .25) this.stopMusic();
        this.startMusic(time);
      }
      const order = session.orders.at(time)?.index;
      if (order !== undefined && order !== this.lastOrder) { this.lastOrder = order; this.playSfx('order_change'); }
      const fever = session.score.isFever(time);
      if (!fever && this.wasFever) this.playSfx('fever_end');
      this.wasFever = fever;
      const until = fever ? session.score.feverUntil : 0;
      if (until !== this.feverUntil || this.envelopeMusic !== this.music) {
        this.feverUntil = until; this.scheduleFever(time, until);
      }
    }
  }
  onEvent(event, session, time) {
    if (session !== this.session || this.finished || session.ended || this.paused || time - event.time >= session.config.timing.feedbackMs) return;
    this.gameTime = time;
    const id = inputSound(event, session);
    if (id) this.playSfx(id);
    if (event.kind === 'success') {
      if (event.feverStarted) this.playSfx('fever_start');
      else if (session.config.comboTiers.some(tier => tier.from > 0 && tier.from === session.score.combo)) this.playSfx('combo_milestone');
    }
    this.sync(session, time); // scan() may happen before the next rendered frame.
  }
  startMusic(time) {
    if (this.music || this.context?.state !== 'running' || this.tutorial || time >= MUSIC.duration * 1000) return;
    if (!this.buffers.has('normal')) return;
    if (!this.buffers.has('layer') && !this.failures.has('layer')) return;
    const music = { nodes: [], envelope: null };
    try {
      // The 5ms scheduling lead is also included in the source offset, so the
      // music sample at 'when' corresponds to logical game time at 'when'.
      const lead = .005, when = this.context.currentTime + lead, offset = Math.max(0, time / 1000 + lead);
      Object.assign(music, { when, offset, origin: when - offset }); this.music = music;
      for (const id of ['normal', 'layer']) {
        if (!this.buffers.has(id)) continue;
        const source = this.context.createBufferSource(), gain = this.context.createGain();
        source.buffer = this.buffers.get(id); source.loop = id === 'layer';
        if (source.loop) { source.loopStart = 0; source.loopEnd = MUSIC.layerLoop; }
        gain.gain.setValueAtTime(id === 'layer' ? 0 : 1, this.context.currentTime);
        source.connect(gain); gain.connect(this.musicBus); music.nodes.push({ id, source, gain });
        source.start(when, id === 'layer' ? mod(offset, MUSIC.layerLoop) : offset);
      }
      this.musicStarts++;
    } catch { this.stopMusic(); }
  }
  envelopeValue(at) {
    const e = this.music?.envelope;
    if (!e || at >= e.end) return 0;
    if (at < e.attackEnd) return e.from + (MUSIC.layerRatio - e.from) * Math.max(0, (at - e.start) / (e.attackEnd - e.start));
    if (at > e.releaseStart) return MUSIC.layerRatio * (e.end - at) / (e.end - e.releaseStart);
    return MUSIC.layerRatio;
  }
  scheduleFever(time, until) {
    this.envelopeMusic = this.music;
    const layer = this.music?.nodes.find(n => n.id === 'layer');
    if (!layer) return;
    const now = this.context.currentTime, current = this.envelopeValue(now), param = layer.gain.gain;
    param.cancelScheduledValues(now); param.setValueAtTime(current, now);
    if (until <= time) { param.linearRampToValueAtTime(0, now + .012); this.music.envelope = null; return; }
    const end = now + (until - time) / 1000;
    const attackEnd = Math.min(now + MUSIC.attack, end), releaseStart = Math.max(attackEnd, end - MUSIC.release);
    param.linearRampToValueAtTime(MUSIC.layerRatio, attackEnd);
    param.setValueAtTime(MUSIC.layerRatio, releaseStart); param.linearRampToValueAtTime(0, end);
    this.music.envelope = { start: now, from: current, attackEnd, releaseStart, end };
  }
  playSfx(id) {
    const role = SFX[id];
    if (!role || this.muted || !this.buffers.has(id) || this.context?.state !== 'running') return false;
    if (this.voices.size >= 8) {
      const low = [...this.voices].sort((a, b) => a.priority - b.priority)[0];
      if (low.priority > role.priority) return false;
      this.endVoice(low);
    }
    try {
      const source = this.context.createBufferSource(), gain = this.context.createGain();
      source.buffer = this.buffers.get(id); gain.gain.setValueAtTime(role.gain, this.context.currentTime);
      source.connect(gain); gain.connect(this.sfxBus);
      const voice = { source, gain, id, priority: role.priority }; this.voices.add(voice);
      source.onended = () => { this.voices.delete(voice); source.disconnect(); gain.disconnect(); };
      source.start(this.context.currentTime); // Never quantize, fetch or decode on input.
      this.counts[id] = (this.counts[id] || 0) + 1;
      this.trace.push({ id, contextTime: this.context.currentTime, gameTime: this.gameTime });
      if (this.trace.length > 32) this.trace.shift();
      return true;
    } catch { return false; }
  }
  endVoice(voice) {
    this.voices.delete(voice);
    try { const at = this.context.currentTime; voice.gain.gain.cancelScheduledValues(at); voice.gain.gain.setTargetAtTime(0, at, .004); voice.source.stop(at + .025); } catch {}
  }
  stopMusic(fade = 0) {
    if (!this.music) return;
    for (const { source, gain } of this.music.nodes) {
      try {
        const at = this.context.currentTime;
        if (fade) { gain.gain.cancelScheduledValues(at); gain.gain.setTargetAtTime(0, at, fade / 5); }
        source.onended = () => { source.disconnect(); gain.disconnect(); };
        source.stop(at + fade);
      } catch {}
    }
    this.music = null; this.envelopeMusic = null;
  }
  finish(session) {
    if (session !== this.session || this.finished) return;
    this.gameTime = session.config.durationMs;
    this.finished = true; this.wasFever = false; this.stopMusic(.08);
    for (const voice of [...this.voices]) this.endVoice(voice);
    if (!this.tutorial) this.playSfx('game_end');
  }
  pause(time = this.gameTime) { this.gameTime = time; this.paused = true; this.stopMusic(); for (const voice of [...this.voices]) this.endVoice(voice); }
  resume() { this.paused = false; void this.unlock(); }
  stop() {
    this.stopTitle(); this.stopStaffRoom(); this.stopMusic(); for (const voice of [...this.voices]) this.endVoice(voice);
    this.finished = true; this.wasFever = false;
  }
  getMusicTiming() {
    const positionSeconds = this.music ? Math.max(0, this.context.currentTime - this.music.origin) : this.gameTime / 1000 || 0;
    return { bpm: MUSIC.bpm, firstDownbeatSeconds: MUSIC.firstDownbeatSeconds, musicStartContextTime: this.music?.origin ?? null,
      sourceStartContextTime: this.music?.when ?? null, positionSeconds,
      beat: positionSeconds / MUSIC.beatSeconds, bar: positionSeconds / MUSIC.barSeconds,
      layerPhaseSeconds: mod(positionSeconds, MUSIC.layerLoop) };
  }
  diagnostics() {
    return { state: this.context?.state ?? 'locked', loaded: this.buffers.size, failed: [...this.failures],
      musicVoices: this.music?.nodes.length ?? 0, titleMusic: Boolean(this.titleMusic), staffRoomLoaded:this.buffers.has('staffroom'),staffRoomMusic:Boolean(this.staffRoomMusic),staffRoomLoopSeconds:this.buffers.get('staffroom')?.duration??null, staffRoomPosition:this.staffRoomMusic?mod(Math.max(0,this.context.currentTime-this.staffRoomMusic.startedAt),STAFFROOM_MUSIC.duration):null, musicStarts: this.musicStarts, sfxVoices: this.voices.size,
      feverGain: this.envelopeValue(this.context?.currentTime ?? 0), paused: this.paused, developerClockFrozen: Boolean(this.transportFrozen),
      timing: this.getMusicTiming(), settings: { ...this.settings }, counts: { ...this.counts }, trace: [...this.trace] };
  }
}
