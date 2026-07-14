/**
 * YIN Pitch Detector
 * Based on: de Cheveigné & Kawahara (2002) "YIN, a fundamental frequency estimator"
 * Optimized for real-time use in browser and Node.js
 * @license MIT
 */

export interface PitchResult {
  frequency: number;
  confidence: number;
  note: string;
  midiNote: number;
  cents: number;
}

const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

export class YINDetector {
  private threshold: number;
  private sampleRate: number;
  private bufferSize: number;
  private yinBuffer: Float32Array;

  constructor(options: { sampleRate?: number; threshold?: number; bufferSize?: number } = {}) {
    this.sampleRate = options.sampleRate ?? 44100;
    this.threshold = options.threshold ?? 0.10;
    this.bufferSize = options.bufferSize ?? 1024;
    this.yinBuffer = new Float32Array(this.bufferSize / 2);
  }

  detect(buffer: Float32Array): PitchResult | null {
    const halfSize = this.bufferSize / 2;

    // Step 1: Difference function
    this.difference(buffer, halfSize);

    // Step 2: Cumulative mean normalized difference
    this.cumulativeMeanNormalizedDifference(halfSize);

    // Step 3: Absolute threshold
    const tauEstimate = this.absoluteThreshold(halfSize);
    if (tauEstimate === -1) return null;

    // Step 4: Parabolic interpolation
    const betterTau = this.parabolicInterpolation(tauEstimate, halfSize);

    // Step 5: Best local estimate (skip for now)
    const frequency = this.sampleRate / betterTau;

    if (frequency < 50 || frequency > 2000) return null;

    const confidence = 1 - (this.yinBuffer[tauEstimate] ?? 1);
    const { note, midiNote, cents } = this.frequencyToNote(frequency);

    return { frequency, confidence, note, midiNote, cents };
  }

  private difference(buffer: Float32Array, halfSize: number): void {
    for (let tau = 0; tau < halfSize; tau++) {
      this.yinBuffer[tau] = 0;
      for (let i = 0; i < halfSize; i++) {
        const delta = (buffer[i] ?? 0) - (buffer[i + tau] ?? 0);
        this.yinBuffer[tau]! += delta * delta;
      }
    }
  }

  private cumulativeMeanNormalizedDifference(halfSize: number): void {
    this.yinBuffer[0] = 1;
    let runningSum = 0;
    for (let tau = 1; tau < halfSize; tau++) {
      runningSum += this.yinBuffer[tau] ?? 0;
      this.yinBuffer[tau]! *= tau / runningSum;
    }
  }

  private absoluteThreshold(halfSize: number): number {
    for (let tau = 2; tau < halfSize; tau++) {
      if ((this.yinBuffer[tau] ?? 1) < this.threshold) {
        while (tau + 1 < halfSize && (this.yinBuffer[tau + 1] ?? 1) < (this.yinBuffer[tau] ?? 1)) {
          tau++;
        }
        return tau;
      }
    }
    return -1;
  }

  private parabolicInterpolation(tauEstimate: number, halfSize: number): number {
    const x0 = tauEstimate < 1 ? tauEstimate : tauEstimate - 1;
    const x2 = tauEstimate + 1 < halfSize ? tauEstimate + 1 : tauEstimate;

    if (x0 === tauEstimate) {
      return (this.yinBuffer[tauEstimate] ?? 0) <= (this.yinBuffer[x2] ?? 0)
        ? tauEstimate : x2;
    }
    if (x2 === tauEstimate) {
      return (this.yinBuffer[tauEstimate] ?? 0) <= (this.yinBuffer[x0] ?? 0)
        ? tauEstimate : x0;
    }

    const s0 = this.yinBuffer[x0] ?? 0;
    const s1 = this.yinBuffer[tauEstimate] ?? 0;
    const s2 = this.yinBuffer[x2] ?? 0;

    return tauEstimate + (s2 - s0) / (2 * (2 * s1 - s2 - s0));
  }

  private frequencyToNote(frequency: number): { note: string; midiNote: number; cents: number } {
    const midiFloat = 69 + 12 * Math.log2(frequency / 440);
    const midiNote = Math.round(midiFloat);
    const cents = Math.round((midiFloat - midiNote) * 100);
    const octave = Math.floor(midiNote / 12) - 1;
    const noteIndex = midiNote % 12;
    const note = `${NOTE_NAMES[noteIndex]}${octave}`;
    return { note, midiNote, cents };
  }
}
