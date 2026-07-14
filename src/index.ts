/**
 * fraqtal-audio-core — Public API
 * Real-time audio analysis: pitch, BPM, key, style
 * @license MIT
 */

export { AudioAnalyzer } from './analysis/AudioAnalyzer.js';
export { YINDetector } from './pitch/YINDetector.js';
export type { AudioAnalyzerOptions, BpmData, KeyData } from './analysis/AudioAnalyzer.js';
export type { PitchResult } from './pitch/YINDetector.js';
