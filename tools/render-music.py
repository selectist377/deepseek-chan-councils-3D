#!/usr/bin/env python3
"""把本版实际使用的六首 Ogg 曲子解码为可编辑 WAV，另存到 dist/music。"""
from pathlib import Path
import json
import subprocess
import zipfile

ROOT = Path(__file__).resolve().parents[1]


def main():
    script = ("global.window={};require('./src/narrative.js');"
              "process.stdout.write(JSON.stringify(window.DeepseaContent.tracks))")
    tracks = json.loads(subprocess.check_output(["node", "-e", script], cwd=ROOT))
    out = ROOT / "dist" / "music"
    out.mkdir(exist_ok=True, parents=True)
    dest = ROOT / "dist/releases/Councils-v2-Music.zip"
    dest.parent.mkdir(exist_ok=True, parents=True)
    with zipfile.ZipFile(dest, "w", zipfile.ZIP_DEFLATED) as archive:
        for index, track in enumerate((t for t in tracks if not t.get("format")), 1):
            source = ROOT / "src/audio" / (track["id"] + ".ogg")
            wav = out / f"{index:02d}-{track['title']}.wav"
            subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", str(source),
                            "-c:a", "pcm_s16le", str(wav)], check=True)
            archive.write(wav, "鲸灯酒馆/" + wav.name)
    print(dest)


if __name__ == "__main__":
    main()
