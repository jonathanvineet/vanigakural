"""Serve one resident NVIDIA Parakeet recognizer over a private HTTP endpoint."""
import io
import json
import os
import socket
import struct
import wave
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Lock

import numpy as np
import sherpa_onnx

from download import FILES

MODEL = "parakeet-tdt-0.6b-v2-int8"
RATE = 16000
MAX_FRAMES = 30 * RATE
MAX_BYTES = 44 + MAX_FRAMES * 2
FRAME = RATE // 50  # 20 ms
MIN_VOICED_FRAMES = 6  # Keep short confirmations such as yes/no eligible.


def read_audio(body):
    try:
        with wave.open(io.BytesIO(body), "rb") as audio:
            if (audio.getframerate(), audio.getnchannels(), audio.getsampwidth(), audio.getcomptype()) != (RATE, 1, 2, "NONE"):
                raise ValueError("Expected 16 kHz mono PCM16 WAV.")
            count = audio.getnframes()
            if not 0 < count <= MAX_FRAMES:
                raise ValueError("The recording must be between zero and 30 seconds.")
            frames = audio.readframes(count)
            if len(frames) != count * 2:
                raise ValueError("The WAV recording is incomplete.")
    except (wave.Error, EOFError, struct.error) as error:
        raise ValueError("Invalid WAV recording.") from error
    return np.frombuffer(frames, dtype="<i2").astype(np.float32) / 32768.0


def has_voice(samples):
    complete = samples[:len(samples) // FRAME * FRAME].reshape(-1, FRAME)
    energy = np.sqrt(np.mean(complete * complete, axis=1))
    return np.count_nonzero(energy >= 0.008) >= MIN_VOICED_FRAMES


class ParakeetSTT:
    def __init__(self, directory):
        for name in FILES:
            if not (directory / name).is_file():
                raise FileNotFoundError(f"Missing {directory / name}. Run services/parakeet/download.py first.")
        encoder, decoder, joiner, tokens = [str(directory / name) for name in FILES]
        self.model = sherpa_onnx.OfflineRecognizer.from_transducer(
            encoder=encoder, decoder=decoder, joiner=joiner, tokens=tokens,
            model_type="nemo_transducer", num_threads=int(os.environ.get("PARAKEET_THREADS", "4")),
            provider="cpu", sample_rate=RATE,
        )

    def transcribe(self, samples):
        stream = self.model.create_stream()
        stream.accept_waveform(RATE, samples)
        self.model.decode_stream(stream)
        return stream.result.text.strip()


def handler(model):
    decoding = Lock()

    class Handler(BaseHTTPRequestHandler):
        def log_message(self, *_):
            pass  # Do not log audio, text, or request bodies.

        def send_json(self, status, payload):
            body = json.dumps(payload).encode("utf-8")
            try:
                self.send_response(status)
                self.send_header("Content-Type", "application/json")
                self.send_header("Content-Length", str(len(body)))
                self.send_header("Cache-Control", "no-store")
                self.end_headers()
                self.wfile.write(body)
            except (BrokenPipeError, ConnectionResetError):
                pass

        def do_GET(self):
            if self.path == "/health":
                self.send_json(200, {"ready": True, "model": MODEL})
            else:
                self.send_json(404, {"error": "Not found."})

        def do_POST(self):
            if self.path != "/transcribe":
                self.send_json(404, {"error": "Not found."})
                return
            if self.headers.get_content_type() != "audio/wav":
                self.send_json(415, {"error": "Expected audio/wav."})
                return
            try:
                size = int(self.headers.get("Content-Length", "0"))
            except ValueError:
                size = 0
            if not 44 < size <= MAX_BYTES:
                self.send_json(413, {"error": "Keep the recording under 30 seconds."})
                return
            if not decoding.acquire(blocking=False):
                self.send_json(503, {"error": "Parakeet is busy. Retry the recording."})
                return
            try:
                self.connection.settimeout(5)
                body = self.rfile.read(size)
                if len(body) != size:
                    raise ValueError("The WAV recording is incomplete.")
                samples = read_audio(body)
                text = model.transcribe(samples) if has_voice(samples) else ""
                self.send_json(200 if text else 422, {"text": text} if text else {"error": "No usable speech was detected."})
            except (ValueError, socket.timeout) as error:
                self.send_json(400, {"error": str(error)})
            except RuntimeError:
                self.send_json(500, {"error": "Parakeet could not process this recording."})
            finally:
                decoding.release()

    return Handler


if __name__ == "__main__":
    directory = Path(os.environ.get("PARAKEET_DIR", ".parakeet/model"))
    recognizer = ParakeetSTT(directory)
    address = (os.environ.get("PARAKEET_HOST", "127.0.0.1"), int(os.environ.get("PARAKEET_PORT", "8092")))
    with ThreadingHTTPServer(address, handler(recognizer)) as server:
        print(f"{MODEL} ready on {address[0]}:{address[1]}", flush=True)
        server.serve_forever()
