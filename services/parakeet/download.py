"""Fetch the sherpa-onnx export of NVIDIA Parakeet v2 into a local model directory."""
import shutil
import sys
import tarfile
import tempfile
from pathlib import Path
from urllib.request import urlopen

PACKAGE = "sherpa-onnx-nemo-parakeet-tdt-0.6b-v2-int8"
URL = f"https://github.com/k2-fsa/sherpa-onnx/releases/download/asr-models/{PACKAGE}.tar.bz2"
FILES = ("encoder.int8.onnx", "decoder.int8.onnx", "joiner.int8.onnx", "tokens.txt")


def download(directory: Path):
    directory.mkdir(parents=True, exist_ok=True)
    if all((directory / name).is_file() for name in FILES):
        return
    with tempfile.TemporaryDirectory(dir=directory) as scratch:
        temporary = Path(scratch)
        archive = temporary / "model.tar.bz2"
        with urlopen(URL, timeout=60) as response, archive.open("wb") as destination:
            shutil.copyfileobj(response, destination)
        with tarfile.open(archive, "r:bz2") as bundle:
            for name in (*FILES, "test_wavs/0.wav"):
                members = [member for member in bundle.getmembers() if member.name.lstrip("./") == f"{PACKAGE}/{name}"]
                if not members and name not in FILES:
                    continue
                if len(members) != 1 or not members[0].isfile():
                    raise ValueError(f"Invalid model archive: {name}")
                target = temporary / name
                target.parent.mkdir(exist_ok=True)
                with bundle.extractfile(members[0]) as source, target.open("wb") as destination:
                    shutil.copyfileobj(source, destination)
        for name in (*FILES, "test_wavs"):
            source = temporary / name
            if source.is_dir():
                shutil.copytree(source, directory / name, dirs_exist_ok=True)
            elif source.is_file():
                source.replace(directory / name)


if __name__ == "__main__":
    directory = Path(sys.argv[1]) if len(sys.argv) == 2 else Path(".parakeet/model")
    download(directory)
