/**
 * AudioAnalyzer — Real-time audio analysis orchestrator
 * Combines pitch, BPM, and key detection into a single event-driven API
 * @license MIT
 */

import { YINDetector } from '../pitch/YINDetector.js';
import type { PitchResult } from '../pitch/YINDetector.js';

export interface AudioAnalyzerOptions {
  sampleRate?: number;
  fftSize?: number;
  pitchThreshold?: number;
  emitIntervalMs?: number;
}

export interface BpmData { bpm: number; confidence: number; }
export interface KeyData { key: string; mode: 'major' | 'minor'; confidence: number; }

type AnalyzerEventMap = {
  pitch: PitchResult;
  bpm: BpmData;
  key: KeyData;
  silence: void;
  error: Error;
};

type Listener<T> = (data: T) => void;

export class AudioAnalyzer {
  private detector: YINDetector;
  private listeners: Partial<{ [K in keyof AnalyzerEventMap]: Listener<AnalyzerEventMap[K]>[] }> = {};
  private options: Required<AudioAnalyzerOptions>;
  private running = false;

  // Browser-specific (undefined in Node.js)
  private audioContext?: AudioContext;
  private analyserNode?: AnalyserNode;
  private sourceNode?: MediaStreamAudioSourceNode;
  private intervalId?: ReturnType<typeof setInterval>;

  // BPM detection state
  private onsetTimes: number[] = [];
  private lastEnergy = 0;

  constructor(options: AudioAnalyzerOptions = {}) {
    this.options = {
      sampleRate: options.sampleRate ?? 44100,
      fftSize: options.fftSize ?? 2048,
      pitchThreshold: options.pitchThreshold ?? 0.10,
      emitIntervalMs: options.emitIntervalMs ?? 50,
    };
    this.detector = new YINDetector({
      sampleRate: this.options.sampleRate,
      threshold: this.options.pitchThreshold,
      bufferSize: this.options.fftSize,
    });
  }

  // ─── Event System ─────────────────────────────────────────────────────────

  on<K extends keyof AnalyzerEventMap>(event: K, listener: Listener<AnalyzerEventMap[K]>): this {
    if (!this.listeners[event]) this.listeners[event] = [] as any;
    (this.listeners[event] as Listener<AnalyzerEventMap[K]>[]).push(listener);
    return this;
  }

  private emit<K extends keyof AnalyzerEventMap>(event: K, data: AnalyzerEventMap[K]): void {
    (this.listeners[event] as Listener<AnalyzerEventMap[K]>[] | undefined)?.forEach(fn => fn(data));
  }

  // ─── Setup ────────────────────────────────────────────────────────────────

  async connectMicrophone(): Promise<void> {
    if (typeof navigator === 'undefined') {
      throw new Error('connectMicrophone() is only available in browser environments');
    }
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
    await this.connectStream(stream);
  }

  async connectStream(stream: MediaStream): Promise<void> {
    this.audioContext = new AudioContext({ sampleRate: this.options.sampleRate });
    this.analyserNode = this.audioContext.createAnalyser();
    this.analyserNode.fftSize = this.options.fftSize;
    this.sourceNode = this.audioContext.createMediaStreamSource(stream);
    this.sourceNode.connect(this.analyserNode);
  }

  // ─── Control ──────────────────────────────────────────────────────────────

  start(): void {
    if (this.running) return;
    this.running = true;

    const buffer = new Float32Array(this.options.fftSize);

    this.intervalId = setInterval(() => {
      if (!this.analyserNode) return;

      this.analyserNode.getFloatTimeDomainData(buffer);

      // Silence detection
      const rms = Math.sqrt(buffer.reduce((sum, v) => sum + v * v, 0) / buffer.length);
      if (rms < 0.01) {
        this.emit('silence', undefined as void);
        return;
      }

      // Pitch detection
      const pitch = this.detector.detect(buffer);
      if (pitch && pitch.confidence > 0.7) {
        this.emit('pitch', pitch);
      }

      // BPM detection (onset-based)
      this.detectBPM(rms);

    }, this.options.emitIntervalMs);
  }

  stop(): void {
    this.running = false;
    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = undefined;
    }
  }

  destroy(): void {
    this.stop();
    this.audioContext?.close();
    this.listeners = {};
  }

  // ─── BPM Detection ────────────────────────────────────────────────────────

  private detectBPM(currentEnergy: number): void {
    const now = Date.now();
    const energyDiff = currentEnergy - this.lastEnergy;

    // Onset detection: significant energy increase
    if (energyDiff > 0.05) {
      this.onsetTimes.push(now);
      // Keep only last 20 onsets
      if (this.onsetTimes.length > 20) this.onsetTimes.shift();

      if (this.onsetTimes.length >= 4) {
        const intervals: number[] = [];
        for (let i = 1; i < this.onsetTimes.length; i++) {
          intervals.push(this.onsetTimes[i]! - this.onsetTimes[i - 1]!);
        }
        const avgInterval = intervals.reduce((a, b) => a + b, 0) / intervals.length;
        const bpm = Math.round(60_000 / avgInterval);

        if (bpm >= 40 && bpm <= 240) {
          this.emit('bpm', { bpm, confidence: Math.min(this.onsetTimes.length / 20, 1) });
        }
      }
    }

    this.lastEnergy = currentEnergy;
  }
}
