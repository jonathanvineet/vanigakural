import { CONFIG } from "@/config";
import type { TranscriptMeta, VoiceController } from "./controller";
import { toWav } from "./wav";
import { transcribeWispr, warmUpWispr } from "./wispr";
import { recognitionMode, type RecognitionSettings } from "./languages";
import { parakeetAvailable, transcribeParakeet } from "./parakeet";

type Recognition = {
  lang: string;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
};

export class VoiceCapture {
  private active: AbortController | null = null;
  private finish: (() => void) | null = null;
  private lastAudio: string | null = null;
  private recordedLanguage: RecognitionSettings = { mode: "en" };
  private provider: "parakeet" | "wispr" = "wispr";
  private observeSpeech: TranscriptMeta["onUsableSpeech"];

  constructor(private controller: Pick<VoiceController, "setLevel" | "setState" | "submit" | "setNotice" | "speechDictionary" | "retry"> & {
    getSnapshot(): { notice: string | null };
  }) {}

  stop() { this.finish?.(); }

  cancel() {
    this.active?.abort();
    this.active = null;
    this.finish = null;
    this.lastAudio = null;
    this.observeSpeech = undefined;
    this.controller.setLevel(0, false);
  }

  private error(code: "mic_denied" | "stt_failed", message: string) {
    this.controller.setState("ERROR", { error: { code, message, retryable: Boolean(this.lastAudio) } });
  }

  async start(browserOnly = false, language: RecognitionSettings = { mode: "en" }, observeSpeech?: TranscriptMeta["onUsableSpeech"]) {
    if (this.active) return;
    window.speechSynthesis?.cancel();
    this.lastAudio = null;
    this.recordedLanguage = language;
    this.observeSpeech = observeSpeech;
    const work = new AbortController();
    this.active = work;
    this.controller.setState("LISTENING", { error: null, notice: "Preparing microphone…" });
    this.finish = () => {
      this.cancel();
      this.controller.setState("IDLE", { notice: null });
    };

    try {
      if (browserOnly) {
        await this.browser(work, "Browser speech selected.");
        return;
      }
      if (await parakeetAvailable(language, work.signal)) {
        if (work.signal.aborted) return;
        this.provider = "parakeet";
        await this.record(work);
        return;
      }
      if (work.signal.aborted) return;
      this.provider = "wispr";
      const response = await fetch("/api/wispr-token", {
        cache: "no-store", signal: AbortSignal.any([work.signal, AbortSignal.timeout(3000)]),
      });
      if (!response.ok) throw new Error("Wispr status is unavailable.");
      const { configured } = await response.json();
      if (work.signal.aborted) return;
      if (!configured) {
        await this.browser(work, "Wispr Flow key is not set.");
        return;
      }
      warmUpWispr();
      await this.record(work);
    } catch (error) {
      if (!work.signal.aborted) {
        const denied = error instanceof DOMException && ["NotAllowedError", "SecurityError"].includes(error.name);
        this.error(denied ? "mic_denied" : "stt_failed",
          denied ? "Microphone access was denied. Allow access or type your update." :
            `${error instanceof Error ? error.message : "Voice capture failed."} Try browser speech or type your update.`);
      }
    } finally {
      if (this.active === work) {
        this.active = null;
        this.finish = null;
        this.controller.setLevel(0, false);
        if (this.controller.getSnapshot().notice === "Preparing microphone…") this.controller.setNotice(null);
      }
    }
  }

  private async browser(work: AbortController, reason: string) {
    const browser = window as Window & {
      SpeechRecognition?: new () => Recognition;
      webkitSpeechRecognition?: new () => Recognition;
    };
    const Speech = browser.SpeechRecognition ?? browser.webkitSpeechRecognition;
    this.controller.setNotice(reason);
    if (!Speech) throw new Error("Browser speech is unavailable.");
    const mode = recognitionMode(this.recordedLanguage);
    const fallback = mode.hints.length > 1
      ? ` Browser speech uses one language (${mode.locale}); you can edit the transcript.`
      : " Using browser speech.";
    this.controller.setNotice(reason + fallback);
    const recognition = new Speech();
    recognition.lang = mode.locale;
    const started = performance.now();
    const text = await new Promise<string>((resolve, reject) => {
      let heard = "";
      const cleanup = () => {
        clearTimeout(timer);
        work.signal.removeEventListener("abort", abort);
      };
      const abort = () => { cleanup(); recognition.abort(); resolve(""); };
      const timer = setTimeout(() => recognition.stop(), 30_000);
      work.signal.addEventListener("abort", abort, { once: true });
      this.finish = () => {
        this.controller.setState("TRANSCRIBING");
        recognition.stop();
      };
      recognition.onresult = (event) => { heard = event.results[0]?.[0]?.transcript ?? ""; };
      recognition.onerror = (event) => {
        cleanup();
        reject(event.error === "not-allowed" || event.error === "service-not-allowed"
          ? new DOMException("Microphone access denied", "NotAllowedError")
          : new Error("Browser speech was unavailable or heard no speech."));
      };
      recognition.onend = () => { cleanup(); resolve(heard); };
      try { recognition.start(); } catch (error) { cleanup(); reject(error); }
    });
    if (work.signal.aborted) return;
    if (!text.trim()) throw new Error("No speech was detected.");
    await this.controller.submit(text, { engine: "browser", latency_ms: Math.round(performance.now() - started), onUsableSpeech: this.observeSpeech });
  }

  private async record(work: AbortController) {
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      throw new Error("Microphone recording requires a supported browser on HTTPS or localhost.");
    }
    const stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true } });
    let context: AudioContext | undefined;
    let frame = 0;
    try {
      if (work.signal.aborted) return;
      context = new AudioContext();
      const analyser = context.createAnalyser();
      context.createMediaStreamSource(stream).connect(analyser);
      const samples = new Float32Array(analyser.fftSize);
      let lastLoud = performance.now();
      const meter = () => {
        analyser.getFloatTimeDomainData(samples);
        const rms = Math.sqrt(samples.reduce((sum, n) => sum + n * n, 0) / samples.length);
        if (rms >= CONFIG.tooQuietRms) lastLoud = performance.now();
        this.controller.setLevel(rms, performance.now() - lastLoud > 1000);
        frame = requestAnimationFrame(meter);
      };
      const recorder = new MediaRecorder(stream);
      this.controller.setNotice(this.provider === "parakeet" ? "Recording for NVIDIA Parakeet." : "Recording for Wispr Flow.");
      frame = requestAnimationFrame(meter);
      let timedOut = false;
      const blob = await new Promise<Blob>((resolve, reject) => {
        const chunks: Blob[] = [];
        const stop = () => { if (recorder.state === "recording") recorder.stop(); };
        const cleanup = () => {
          clearTimeout(timer);
          work.signal.removeEventListener("abort", stop);
        };
        const timer = setTimeout(() => { timedOut = true; stop(); }, 30_000);
        this.finish = stop;
        work.signal.addEventListener("abort", stop, { once: true });
        recorder.ondataavailable = (event) => chunks.push(event.data);
        recorder.onstop = () => { cleanup(); resolve(new Blob(chunks, { type: recorder.mimeType })); };
        recorder.onerror = () => { cleanup(); reject(new Error("Microphone recording failed.")); };
        try { recorder.start(); } catch (error) { cleanup(); reject(error); }
      });
      cancelAnimationFrame(frame);
      stream.getTracks().forEach((track) => track.stop());
      if (work.signal.aborted) return;
      if (timedOut && this.provider === "parakeet") throw new Error("The recording reached 30 seconds. Record a shorter update.");
      this.controller.setLevel(0, false);
      this.controller.setState("TRANSCRIBING", { notice: this.provider === "parakeet" ? "Transcribing with NVIDIA Parakeet…" : "Transcribing with Wispr Flow…" });
      const audio = await toWav(blob, context, CONFIG.wispr.sampleRate);
      if (work.signal.aborted) return;
      this.lastAudio = audio;
      await this.send(work);
    } finally {
      cancelAnimationFrame(frame);
      stream.getTracks().forEach((track) => track.stop());
      if (context) await context.close();
    }
  }

  private async send(work: AbortController) {
    if (!this.lastAudio) return;
    const result = this.provider === "parakeet"
      ? await transcribeParakeet(this.lastAudio, AbortSignal.any([work.signal, AbortSignal.timeout(27_000)]))
      : await transcribeWispr(this.lastAudio, AbortSignal.any([work.signal, AbortSignal.timeout(15_000)]),
        this.recordedLanguage, this.controller.speechDictionary());
    if (work.signal.aborted) return;
    this.lastAudio = null;
    this.controller.setNotice(null);
    await this.controller.submit(result.text, { ...result.meta, onUsableSpeech: this.observeSpeech });
  }

  async retry(language = this.recordedLanguage) {
    if (!this.lastAudio) return this.controller.retry();
    if (this.active) return;
    this.recordedLanguage = language;
    const work = new AbortController();
    this.active = work;
    this.controller.setState("TRANSCRIBING", { notice: this.provider === "parakeet" ? "Retrying NVIDIA Parakeet…" : "Retrying Wispr Flow…", error: null });
    try {
      // The user can change the language before retrying. Check the provider again.
      const available = await parakeetAvailable(language, work.signal);
      if (work.signal.aborted) return;
      this.provider = available ? "parakeet" : "wispr";
      await this.send(work);
    } catch (error) {
      if (!work.signal.aborted) this.error("stt_failed", `${error instanceof Error ? error.message : "Transcription failed."} Try browser speech or type your update.`);
    } finally {
      if (this.active === work) this.active = null;
    }
  }
}
