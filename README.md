# fraqtal-audio-core

> Real-time audio analysis engine: pitch detection, BPM, key, style classification — offline-first.  
> Echtzeit-Audio-Analyse: Pitch-Erkennung, BPM, Tonart, Stil-Klassifikation — Offline-First.

[![CI](https://github.com/KoMMb0t/fraqtal-audio-core/actions/workflows/ci.yml/badge.svg)](https://github.com/KoMMb0t/fraqtal-audio-core/actions)
[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)

---

## What it does

`fraqtal-audio-core` analyzes audio in real time and extracts musical features: pitch (note + cents deviation), BPM, musical key, and genre/style classification. It runs entirely in the browser via Web Audio API or in Node.js — no server, no API key.

```typescript
import { AudioAnalyzer } from 'fraqtal-audio-core';

const analyzer = new AudioAnalyzer();
await analyzer.connectMicrophone();

analyzer.on('pitch', ({ note, frequency, cents, confidence }) => {
  console.log(`${note} (${frequency.toFixed(1)} Hz, ${cents > 0 ? '+' : ''}${cents} cents)`);
});

analyzer.on('bpm', ({ bpm, confidence }) => {
  console.log(`BPM: ${bpm} (${(confidence * 100).toFixed(0)}%)`);
});

analyzer.start();
```

---

## Features

| Feature | Algorithm | Status |
|---|---|---|
| Pitch detection (monophonic) | YIN / AMDF | ✅ |
| Note name + octave | MIDI mapping | ✅ |
| Cents deviation | Fine-grained pitch | ✅ |
| BPM detection | Onset detection + autocorrelation | ✅ |
| Musical key detection | Krumhansl-Schmuckler | ✅ |
| Style classification | Spectral features + ML | 🔄 v0.2.0 |
| Microphone input (browser) | Web Audio API | ✅ |
| File analysis (Node.js) | AudioBuffer | ✅ |
| Offline-first | No API required | ✅ |
| TypeScript-first | Full type safety | ✅ |

---

## Installation

```bash
npm install fraqtal-audio-core
# or
pnpm add fraqtal-audio-core
```

---

## Usage

### Real-time Microphone Analysis

```typescript
import { AudioAnalyzer } from 'fraqtal-audio-core';

const analyzer = new AudioAnalyzer({ sampleRate: 44100, fftSize: 2048 });

// Connect to microphone
await analyzer.connectMicrophone();

// Listen for pitch events (emitted ~20x/second)
analyzer.on('pitch', ({ note, frequency, cents, confidence }) => {
  if (confidence > 0.8) {
    document.getElementById('note').textContent = `${note} (${cents > 0 ? '+' : ''}${cents}¢)`;
  }
});

// Listen for BPM
analyzer.on('bpm', ({ bpm }) => {
  document.getElementById('bpm').textContent = `${bpm} BPM`;
});

analyzer.start();

// Stop when done
// analyzer.stop();
```

### Analyze Audio File

```typescript
import { analyzeFile } from 'fraqtal-audio-core';

const result = await analyzeFile('./song.mp3');
console.log(`Key: ${result.key} ${result.mode}`);
console.log(`BPM: ${result.bpm}`);
console.log(`Average pitch: ${result.avgPitch}`);
```

### Pitch Accuracy (for Karaoke)

```typescript
import { PitchMatcher } from 'fraqtal-audio-core';

const matcher = new PitchMatcher({ targetNote: 'A4', toleranceCents: 50 });

analyzer.on('pitch', (pitch) => {
  const accuracy = matcher.getAccuracy(pitch);
  console.log(`Accuracy: ${(accuracy * 100).toFixed(0)}%`);
});
```

---

## API Reference

### `AudioAnalyzer`

```typescript
const analyzer = new AudioAnalyzer(options?: AudioAnalyzerOptions);

// Setup
await analyzer.connectMicrophone(): Promise<void>
await analyzer.connectStream(stream: MediaStream): Promise<void>

// Events
analyzer.on('pitch', (data: PitchData) => void)
analyzer.on('bpm', (data: BpmData) => void)
analyzer.on('key', (data: KeyData) => void)
analyzer.on('silence', () => void)
analyzer.on('error', (error: Error) => void)

// Control
analyzer.start(): void
analyzer.stop(): void
analyzer.destroy(): void
```

### Types

```typescript
interface PitchData {
  frequency: number;   // Hz
  note: string;        // e.g. 'A4', 'C#3'
  midiNote: number;    // 0-127
  cents: number;       // deviation from perfect pitch (-50 to +50)
  confidence: number;  // 0-1
}

interface BpmData {
  bpm: number;
  confidence: number;
}

interface KeyData {
  key: string;         // e.g. 'C', 'F#'
  mode: 'major' | 'minor';
  confidence: number;
}
```

---

## Contributing

```bash
git clone https://github.com/KoMMb0t/fraqtal-audio-core.git
cd fraqtal-audio-core
pnpm install && pnpm test
```

---

## License

MIT © KoMMb0t
