# Local English speech with NVIDIA Parakeet

Vanigakural can use NVIDIA Parakeet TDT 0.6B v2 INT8 for English speech on the production desk and field recorder. The app sends the completed recording to the worker on your server and feeds the returned transcript to its existing extraction and confirmation flow. The checkpoint is pretrained. Its output is kept as the raw transcript for review.

Select **Speech settings → I speak → English (India)** to prefer Parakeet. If the worker is unavailable at the start of a recording, the app uses its normal Wispr Flow or browser speech path. **Auto**, Tamil, Hindi, and mixed speech continue to use those providers because the v2 checkpoint supports English. Browser text-to-speech still reads replies using the configured reply language.

## Run with Docker

Use Python 3.11 to download the model once. Allow roughly 1.3 GB of disk space while the download is unpacked. The weights stay in the ignored `.parakeet/model` directory.

```powershell
py -3.11 services/parakeet/download.py
docker compose -f docker-compose.yml -f docker-compose.parakeet.yml up --build
```

The worker starts alongside the web app, loads a single CPU model, and listens inside the Compose network. Ordinary `docker compose up --build` continues to run the key-free demo without model weights.

## Run the worker on Windows without Docker

From the repository root, open PowerShell and run these commands once to prepare the environment.

```powershell
py -3.11 -m venv .parakeet/venv
& .parakeet/venv/Scripts/python.exe -m pip install -r services/parakeet/requirements.txt
py -3.11 services/parakeet/download.py
& .parakeet/venv/Scripts/python.exe services/parakeet/server.py
```

Add `PARAKEET_URL=http://127.0.0.1:8092` to `.env.local` and start or restart the local Next.js server. `GET /api/parakeet` reports whether the worker is ready. When using the Field PWA, the phone needs a connection to the Vanigakural server. The worker needs no internet connection after setup.

Recordings are capped at 30 seconds, converted to 16 kHz mono PCM WAV, and checked for usable signal before they reach the model. The worker handles one decode at a time and does not store audio. Use the existing **Edit transcript** and confirmation controls to correct material names or quantities.

The original weights are from [NVIDIA’s Parakeet v2 checkpoint](https://huggingface.co/nvidia/parakeet-tdt-0.6b-v2), licensed CC BY 4.0. The INT8 ONNX package is the [sherpa-onnx export](https://k2-fsa.github.io/sherpa/onnx/pretrained_models/offline-transducer/nemo-transducer-models.html).
