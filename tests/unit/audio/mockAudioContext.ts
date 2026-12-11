import type {
  AnalyserNodeLike,
  AudioBufferLike,
  AudioBufferSourceNodeLike,
  AudioContextLike,
  AudioNodeLike,
  AudioParamLike,
  BiquadFilterNodeLike,
  DynamicsCompressorNodeLike,
  FilterKind,
  GainNodeLike,
  OscillatorNodeLike,
  OscillatorWave,
} from '../../../src/audio/types.js';

export interface ScheduledParamCall {
  readonly method:
    | 'setValueAtTime'
    | 'linearRampToValueAtTime'
    | 'exponentialRampToValueAtTime'
    | 'setTargetAtTime';
  readonly value: number;
  readonly time: number;
}

export class MockAudioParam implements AudioParamLike {
  public value: number;
  public scheduledCalls: ScheduledParamCall[] = [];
  public cancelCalls = 0;
  private readonly getTime: () => number;

  constructor(initialValue = 0, getTime: () => number = () => 0) {
    this.value = initialValue;
    this.getTime = getTime;
  }

  public setValueAtTime(value: number, startTime: number): this {
    if (!Number.isFinite(value) || !Number.isFinite(startTime)) {
      throw new TypeError('AudioParam.setValueAtTime requires finite numbers');
    }
    if (startTime <= this.getTime()) {
      this.value = value;
    }
    this.scheduledCalls.push({ method: 'setValueAtTime', value, time: startTime });
    return this;
  }

  public linearRampToValueAtTime(value: number, endTime: number): this {
    if (!Number.isFinite(value) || !Number.isFinite(endTime)) {
      throw new TypeError('AudioParam.linearRampToValueAtTime requires finite numbers');
    }
    this.scheduledCalls.push({ method: 'linearRampToValueAtTime', value, time: endTime });
    return this;
  }

  public exponentialRampToValueAtTime(value: number, endTime: number): this {
    if (!Number.isFinite(value) || !Number.isFinite(endTime)) {
      throw new TypeError('AudioParam.exponentialRampToValueAtTime requires finite numbers');
    }
    if (value <= 0) {
      throw new RangeError('exponentialRampToValueAtTime target value must be strictly positive');
    }
    this.scheduledCalls.push({ method: 'exponentialRampToValueAtTime', value, time: endTime });
    return this;
  }

  public setTargetAtTime(target: number, startTime: number, timeConstant: number): this {
    if (!Number.isFinite(target) || !Number.isFinite(startTime) || !Number.isFinite(timeConstant)) {
      throw new TypeError('AudioParam.setTargetAtTime requires finite numbers');
    }
    this.scheduledCalls.push({ method: 'setTargetAtTime', value: target, time: startTime });
    return this;
  }

  public cancelScheduledValues(cancelTime: number): this {
    this.cancelCalls += 1;
    this.scheduledCalls = this.scheduledCalls.filter((c) => c.time < cancelTime);
    return this;
  }
}

export class MockAudioNodeBase implements AudioNodeLike {
  public readonly outputs = new Set<AudioNodeLike | AudioParamLike>();
  public readonly inputs = new Set<MockAudioNodeBase>();
  public disconnected = false;

  public connect(destination: AudioNodeLike | AudioParamLike): AudioNodeLike | AudioParamLike {
    this.disconnected = false;
    this.outputs.add(destination);
    if (destination instanceof MockAudioNodeBase) {
      destination.inputs.add(this);
    }
    return destination;
  }

  public disconnect(): void {
    this.disconnected = true;
    for (const dest of this.outputs) {
      if (dest instanceof MockAudioNodeBase) {
        dest.inputs.delete(this);
      }
    }
    this.outputs.clear();
  }
}

export class MockGainNode extends MockAudioNodeBase implements GainNodeLike {
  public readonly gain: MockAudioParam;

  constructor(getTime: () => number = () => 0) {
    super();
    this.gain = new MockAudioParam(1, getTime);
  }
}

export class MockBiquadFilterNode extends MockAudioNodeBase implements BiquadFilterNodeLike {
  public type: FilterKind | 'lowshelf' | 'highshelf' | 'peaking' | 'allpass' = 'lowpass';
  public readonly frequency: MockAudioParam;
  public readonly Q: MockAudioParam;

  constructor(getTime: () => number = () => 0) {
    super();
    this.frequency = new MockAudioParam(350, getTime);
    this.Q = new MockAudioParam(1, getTime);
  }
}

export class MockDynamicsCompressorNode
  extends MockAudioNodeBase
  implements DynamicsCompressorNodeLike
{
  public readonly threshold: MockAudioParam;
  public readonly knee: MockAudioParam;
  public readonly ratio: MockAudioParam;
  public readonly attack: MockAudioParam;
  public readonly release: MockAudioParam;

  constructor(getTime: () => number = () => 0) {
    super();
    this.threshold = new MockAudioParam(-24, getTime);
    this.knee = new MockAudioParam(30, getTime);
    this.ratio = new MockAudioParam(12, getTime);
    this.attack = new MockAudioParam(0.003, getTime);
    this.release = new MockAudioParam(0.25, getTime);
  }
}

export class MockOscillatorNode extends MockAudioNodeBase implements OscillatorNodeLike {
  public type: OscillatorWave | 'custom' = 'sine';
  public readonly frequency: MockAudioParam;
  public readonly detune: MockAudioParam;
  public startedAt: number | null = null;
  public stoppedAt: number | null = null;
  public readonly endedListeners: (() => void)[] = [];

  constructor(getTime: () => number = () => 0) {
    super();
    this.frequency = new MockAudioParam(440, getTime);
    this.detune = new MockAudioParam(0, getTime);
  }

  public start(when = 0): void {
    this.startedAt = when;
  }

  public stop(when = 0): void {
    this.stoppedAt = when;
  }

  public addEventListener(type: string, listener: () => void): void {
    if (type === 'ended') {
      this.endedListeners.push(listener);
    }
  }

  public triggerEnded(): void {
    for (const fn of this.endedListeners) {
      fn();
    }
  }
}

export class MockAudioBuffer implements AudioBufferLike {
  public readonly length: number;
  public readonly sampleRate: number;
  private readonly data: Float32Array;

  constructor(_channels: number, length: number, sampleRate: number) {
    this.length = length;
    this.sampleRate = sampleRate;
    this.data = new Float32Array(length);
  }

  public getChannelData(_channel: number): Float32Array {
    return this.data;
  }
}

export class MockAudioBufferSourceNode
  extends MockAudioNodeBase
  implements AudioBufferSourceNodeLike
{
  public buffer: AudioBufferLike | null = null;
  public loop = false;
  public startedAt: number | null = null;
  public stoppedAt: number | null = null;
  public readonly endedListeners: (() => void)[] = [];

  public start(when = 0): void {
    this.startedAt = when;
  }

  public stop(when = 0): void {
    this.stoppedAt = when;
  }

  public addEventListener(type: string, listener: () => void): void {
    if (type === 'ended') {
      this.endedListeners.push(listener);
    }
  }
}

export class MockAnalyserNode extends MockAudioNodeBase implements AnalyserNodeLike {
  public fftSize = 2048;
  private readonly getCtxTime: () => number;

  constructor(getCtxTime: () => number) {
    super();
    this.getCtxTime = getCtxTime;
  }

  public get frequencyBinCount(): number {
    return Math.floor(this.fftSize / 2);
  }

  public getByteTimeDomainData(array: Uint8Array<ArrayBuffer>): void {
    const amp = this.computeUpstreamAmplitude();
    for (let i = 0; i < array.length; i += 1) {
      const sample = amp * Math.sin(i * 0.35);
      array[i] = Math.max(0, Math.min(255, Math.round(128 + sample * 127)));
    }
  }

  public getFloatTimeDomainData(array: Float32Array<ArrayBuffer>): void {
    const amp = this.computeUpstreamAmplitude();
    for (let i = 0; i < array.length; i += 1) {
      array[i] = amp * Math.sin(i * 0.35);
    }
  }

  private computeUpstreamAmplitude(): number {
    const now = this.getCtxTime();
    let total = 0;

    const visit = (node: MockAudioNodeBase, downstreamGain: number, depth: number): void => {
      if (depth > 12 || node.disconnected || downstreamGain <= 0) {
        return;
      }

      let nextGain = downstreamGain;
      if (node instanceof MockGainNode) {
        const g = Math.max(0, Math.min(1, this.resolveGainAtTime(node.gain, now)));
        nextGain *= g;
        if (nextGain <= 0) {
          return;
        }
      }

      if (node instanceof MockOscillatorNode || node instanceof MockAudioBufferSourceNode) {
        if (node.startedAt !== null) {
          const active =
            node.stoppedAt === null || (node.stoppedAt > now && node.startedAt <= now + 0.12);
          if (active) {
            total += nextGain;
          }
        }
        return;
      }

      for (const input of node.inputs) {
        visit(input, nextGain, depth + 1);
      }
    };

    visit(this, 1, 0);
    return Math.min(1, total);
  }

  private resolveGainAtTime(param: MockAudioParam, now: number): number {
    if (param.scheduledCalls.length === 0) {
      return param.value;
    }
    let hasPastOrPresent = false;
    let resolved = param.value;
    let latestTime = -Infinity;
    for (const call of param.scheduledCalls) {
      if (call.time <= now && call.time >= latestTime) {
        hasPastOrPresent = true;
        latestTime = call.time;
        resolved = call.value;
      }
    }
    if (hasPastOrPresent) {
      return resolved;
    }
    let lookaheadPeak = 0;
    for (const call of param.scheduledCalls) {
      if (call.time <= now + 0.02 && call.value > lookaheadPeak) {
        lookaheadPeak = call.value;
      }
    }
    return lookaheadPeak;
  }
}

export interface MockAudioContextOptions {
  initialState?: 'suspended' | 'running' | 'closed' | undefined;
  resumeShouldStaySuspended?: boolean | undefined;
  resumeShouldReject?: boolean | undefined;
}

export class MockAudioContext implements AudioContextLike {
  public state: 'suspended' | 'running' | 'closed';
  public currentTime = 0;
  public readonly sampleRate = 48000;
  public readonly destination = new MockAudioNodeBase();

  public readonly gains: MockGainNode[] = [];
  public readonly oscillators: MockOscillatorNode[] = [];
  public readonly filters: MockBiquadFilterNode[] = [];
  public readonly bufferSources: MockAudioBufferSourceNode[] = [];
  public readonly compressors: MockDynamicsCompressorNode[] = [];
  public readonly analysers: MockAnalyserNode[] = [];

  public resumeCalls = 0;
  public closeCalls = 0;

  private readonly resumeShouldStaySuspended: boolean;
  private readonly resumeShouldReject: boolean;

  constructor(options?: MockAudioContextOptions) {
    this.state = options?.initialState ?? 'suspended';
    this.resumeShouldStaySuspended = options?.resumeShouldStaySuspended ?? false;
    this.resumeShouldReject = options?.resumeShouldReject ?? false;
  }

  public advanceTime(deltaSec: number): void {
    this.currentTime += deltaSec;
  }

  public createGain(): GainNodeLike {
    const g = new MockGainNode(() => this.currentTime);
    this.gains.push(g);
    return g;
  }

  public createOscillator(): OscillatorNodeLike {
    const osc = new MockOscillatorNode(() => this.currentTime);
    this.oscillators.push(osc);
    return osc;
  }

  public createBiquadFilter(): BiquadFilterNodeLike {
    const f = new MockBiquadFilterNode(() => this.currentTime);
    this.filters.push(f);
    return f;
  }

  public createBufferSource(): AudioBufferSourceNodeLike {
    const src = new MockAudioBufferSourceNode();
    this.bufferSources.push(src);
    return src;
  }

  public createBuffer(channels: number, length: number, sampleRate: number): AudioBufferLike {
    return new MockAudioBuffer(channels, length, sampleRate);
  }

  public createDynamicsCompressor(): DynamicsCompressorNodeLike {
    const comp = new MockDynamicsCompressorNode();
    this.compressors.push(comp);
    return comp;
  }

  public createAnalyser(): AnalyserNodeLike {
    const analyser = new MockAnalyserNode(() => this.currentTime);
    this.analysers.push(analyser);
    return analyser;
  }

  public async resume(): Promise<void> {
    this.resumeCalls += 1;
    await Promise.resolve();
    if (this.resumeShouldReject) {
      throw new Error('Mock resume rejected');
    }
    if (!this.resumeShouldStaySuspended && this.state === 'suspended') {
      this.state = 'running';
    }
  }

  public async close(): Promise<void> {
    this.closeCalls += 1;
    await Promise.resolve();
    this.state = 'closed';
  }
}
