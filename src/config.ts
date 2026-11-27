export const CONFIG = {
  /** Fuzzy name match below this score asks the user to confirm. */
  fuzzyMatchThreshold: 0.82,
  /** Extraction confidence below this triggers "I didn't catch that". */
  lowConfidenceThreshold: 0.6,
  /** Hard cap per TTS utterance. */
  ttsMaxWords: 35,
  ttsMaxSeconds: 15,
  /** RMS below this for ~1s shows "too quiet, move closer". Tune in M2. */
  tooQuietRms: 0.02,
  wispr: {
    sampleRate: 16000,
    tokenDurationSecs: 3600,
    refreshBeforeExpirySecs: 120,
  },
} as const;
