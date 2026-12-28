"""Record every built-in German text with the open Thorsten voice.

    npm run audio -- FOLDER_WITH_THE_VOICE

Needs Python 3, `pip install piper-tts` and ffmpeg. The voice folder holds
de_DE-thorsten-high.onnx and de_DE-thorsten-high.onnx.json (see the README).

Only missing recordings are made, and recordings that no text uses any more are
deleted. The file name comes from the text, so a changed text gets a new file.
"""

import json
import os
import subprocess
import sys
import wave
from concurrent.futures import ProcessPoolExecutor
from io import BytesIO
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "public" / "audio"
VOICE = "de_DE-thorsten-high.onnx"
WORKERS = 4
voice = None


def start(path):
    global voice
    os.environ["OMP_NUM_THREADS"] = "1"
    from piper_tts import PiperVoice

    voice = PiperVoice.load(path)


def record(item):
    from piper_tts import SynthesisConfig

    text = item["text"]
    if text[-1] not in ".!?":
        text += "."
    buffer = BytesIO()
    with wave.open(buffer, "wb") as out:
        # Single words are spoken a little more slowly than sentences.
        speed = SynthesisConfig(length_scale=1.25 if item["slow"] else 1.12)
        voice.synthesize_wav(text, out, syn_config=speed)
    target = OUT / item["file"]
    part = target.with_suffix(".part")
    subprocess.run(
        ["ffmpeg", "-y", "-loglevel", "error", "-i", "-",
         # A short silence on both sides, so phones do not clip the first sound.
         "-af", "adelay=120,apad=pad_dur=0.15", "-ac", "1", "-ar", "22050",
         "-c:a", "libmp3lame", "-b:a", "40k", "-map_metadata", "-1",
         "-f", "mp3", str(part)],
        input=buffer.getvalue(), check=True,
    )
    part.rename(target)


def main():
    listing = subprocess.run(
        ["npx", "tsx", "scripts/audio-list.ts"],
        cwd=ROOT, check=True, capture_output=True, text=True,
    ).stdout
    items = json.loads(listing)
    OUT.mkdir(parents=True, exist_ok=True)
    wanted = {i["file"] for i in items}
    for old in OUT.iterdir():
        if old.name not in wanted:
            old.unlink()
    todo = [i for i in items if not (OUT / i["file"]).exists()]
    print(f"{len(items)} texts, {len(todo)} to record", flush=True)
    path = str(Path(sys.argv[1]) / VOICE)
    with ProcessPoolExecutor(WORKERS, initializer=start, initargs=(path,)) as pool:
        for n, _ in enumerate(pool.map(record, todo, chunksize=4), 1):
            if n % 200 == 0:
                print(n, flush=True)
    size = sum(f.stat().st_size for f in OUT.iterdir())
    print(f"{len(wanted)} files, {size / 1e6:.1f} MB")


if __name__ == "__main__":
    main()
