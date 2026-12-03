
import { ElementType } from "../types";

class AudioSynthesizer {
  private ctx: AudioContext | null = null;
  private gainNode: GainNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private chargeOsc: OscillatorNode | null = null;
  private chargeGain: GainNode | null = null;

  constructor() {
    try {
      this.ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
      this.gainNode = this.ctx.createGain();
      this.compressor = this.ctx.createDynamicsCompressor();
      
      this.gainNode.connect(this.compressor);
      this.compressor.connect(this.ctx.destination);
    } catch (e) {
      console.warn("Web Audio API not supported");
    }
  }

  private ensureContext() {
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  }

  public startChargingSound() {
    this.ensureContext();
    if (!this.ctx || !this.gainNode || this.chargeOsc) return;

    const t = this.ctx.currentTime;
    this.chargeOsc = this.ctx.createOscillator();
    this.chargeGain = this.ctx.createGain();

    this.chargeOsc.type = 'sine';
    this.chargeOsc.frequency.setValueAtTime(100, t);
    this.chargeOsc.frequency.linearRampToValueAtTime(300, t + 2); // Pitch up
    
    // LFO for pulsing effect - Reduced intensity
    const lfo = this.ctx.createOscillator();
    lfo.frequency.value = 8;
    const lfoGain = this.ctx.createGain();
    lfoGain.gain.value = 50; // Reduced from 500 to 50 for subtle pulse
    lfo.connect(lfoGain).connect(this.chargeOsc.frequency);
    lfo.start(t);

    this.chargeGain.gain.setValueAtTime(0, t);
    // Reduced max volume from 0.1 to 0.02
    this.chargeGain.gain.linearRampToValueAtTime(0.02, t + 0.5);

    this.chargeOsc.connect(this.chargeGain);
    this.chargeGain.connect(this.gainNode);
    this.chargeOsc.start(t);
  }

  public stopChargingSound() {
    if (this.chargeOsc) {
      try {
        const t = this.ctx!.currentTime;
        this.chargeGain?.gain.linearRampToValueAtTime(0, t + 0.1);
        this.chargeOsc.stop(t + 0.1);
      } catch(e) {}
      this.chargeOsc = null;
      this.chargeGain = null;
    }
  }

  public playChargeComplete() {
    this.ensureContext();
    if (!this.ctx || !this.gainNode) return;
    const t = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(800, t);
    osc.frequency.exponentialRampToValueAtTime(1200, t + 0.1);
    
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.05, t); // Reduced volume
    gain.gain.exponentialRampToValueAtTime(0.01, t + 0.5);
    
    osc.connect(gain).connect(this.gainNode);
    osc.start(t);
    osc.stop(t + 0.5);
  }

  public playFizzle() {
    this.ensureContext();
    if (!this.ctx || !this.gainNode) return;
    const t = this.ctx.currentTime;
    
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(100, t);
    osc.frequency.exponentialRampToValueAtTime(10, t + 0.3);
    
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.05, t); // Reduced volume
    gain.gain.exponentialRampToValueAtTime(0.01, t + 0.3);
    
    osc.connect(gain);
    gain.connect(this.gainNode);
    osc.start(t);
    osc.stop(t + 0.3);
  }

  public playSpellImpact(type: ElementType) {
    if(!this.ctx || !this.gainNode || this.ctx.state!=="running") return;
    const ctx=this.ctx, bus=this.gainNode, now=ctx.currentTime;
    function tone(shape:OscillatorType,from:number,to:number,delay:number,duration:number,volume:number){
      const t=now+delay,osc=ctx.createOscillator(),env=ctx.createGain();
      osc.type=shape;
      osc.frequency.setValueAtTime(from,t);osc.frequency.exponentialRampToValueAtTime(to,t+duration);
      env.gain.setValueAtTime(.0001,t);env.gain.exponentialRampToValueAtTime(volume,t+.012);
      env.gain.exponentialRampToValueAtTime(.0001,t+duration);
      osc.connect(env).connect(bus);osc.start(t);osc.stop(t+duration+.012);
      osc.onended=()=>{osc.disconnect();env.disconnect();};
    }
    tone('sine',type===ElementType.EARTH?104:82,37,0,.43,.13);
    if(type===ElementType.MOON){
      for(const [i,hz] of [247,370,554].entries())tone('sine',hz*1.03,hz,i*.035,.82,.044);
    }else if(type===ElementType.THUNDER){
      tone('triangle',1240,110,.01,.11,.075);tone('triangle',470,73,.085,.26,.07);
    }else if(type===ElementType.WIND){
      tone('sine',620,230,0,.31,.052);tone('sine',770,310,.07,.39,.035);
    }else if(type===ElementType.EARTH){
      for(let i=0;i<3;i++)tone('triangle',260-i*32,57,i*.07,.17,.06);
    }else{
      tone('triangle',228,46,0,.39,.10);
    }
  }

  public playSkillSound(type: ElementType) {
    this.ensureContext();
    if (!this.ctx || !this.gainNode) return;
    const t = this.ctx.currentTime;

    if (type === ElementType.FLAME) {
        // Explosion
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.frequency.setValueAtTime(100, t);
        osc.frequency.exponentialRampToValueAtTime(0.01, t + 1);
        gain.gain.setValueAtTime(0.3, t); // Reduced volume
        gain.gain.exponentialRampToValueAtTime(0.01, t+1);
        osc.connect(gain).connect(this.gainNode);
        osc.start(t);
        osc.stop(t+1);
    } else if (type === ElementType.THUNDER) {
        // Zap
        const osc = this.ctx.createOscillator();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(800, t);
        osc.frequency.exponentialRampToValueAtTime(100, t+0.3);
        const gain = this.ctx.createGain();
        gain.gain.setValueAtTime(0.1, t); // Reduced volume
        gain.gain.linearRampToValueAtTime(0, t+0.3);
        osc.connect(gain).connect(this.gainNode);
        osc.start(t);
        osc.stop(t+0.3);
    } else if (type === ElementType.WIND) {
        // Noise whoosh
        const bufferSize = this.ctx.sampleRate * 0.5;
        const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;
        const noise = this.ctx.createBufferSource();
        noise.buffer = buffer;
        const gain = this.ctx.createGain();
        gain.gain.setValueAtTime(0.3, t); // Reduced volume
        gain.gain.linearRampToValueAtTime(0, t+0.5);
        noise.connect(gain).connect(this.gainNode);
        noise.start(t);
    } else if (type === ElementType.EARTH) {
        // Heavy Thud (Square wave with Low Pass)
        const osc = this.ctx.createOscillator();
        osc.type = 'square';
        osc.frequency.setValueAtTime(80, t);
        osc.frequency.exponentialRampToValueAtTime(10, t + 0.3);
        
        const gain = this.ctx.createGain();
        gain.gain.setValueAtTime(0.3, t);
        gain.gain.exponentialRampToValueAtTime(0.01, t + 0.3);
        
        // Low pass filter
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(150, t);

        osc.connect(filter).connect(gain).connect(this.gainNode);
        osc.start(t);
        osc.stop(t + 0.3);
    } else {
        // Generic impact
        const osc = this.ctx.createOscillator();
        osc.frequency.setValueAtTime(200, t);
        osc.frequency.exponentialRampToValueAtTime(50, t+0.5);
        const gain = this.ctx.createGain();
        gain.gain.setValueAtTime(0.2, t); // Reduced volume
        gain.gain.linearRampToValueAtTime(0, t+0.5);
        osc.connect(gain).connect(this.gainNode);
        osc.start(t);
        osc.stop(t+0.5);
    }
  }
}

export const audioService = new AudioSynthesizer();

