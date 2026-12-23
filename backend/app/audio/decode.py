"""Turns an uploaded recording into 16 kHz mono samples."""

import subprocess
import tempfile
from pathlib import Path

import numpy as np

SAMPLE_RATE = 16000
MAX_SECONDS = 130  # the longest answer is 120 s, plus a little slack


class BadAudio(Exception):
    """The upload is not a readable recording."""


def decode(data: bytes) -> np.ndarray:
    # ffmpeg needs a real file for some formats (mp4). The folder is deleted even if ffmpeg fails (NFR-04).
    with tempfile.TemporaryDirectory(prefix="prepbot-") as folder:
        path = Path(folder) / "answer"
        path.write_bytes(data)
        result = subprocess.run(
            ["ffmpeg", "-nostdin", "-v", "error", "-protocol_whitelist", "file,pipe", "-i", str(path),
             "-map", "0:a:0", "-t", str(MAX_SECONDS), "-ac", "1", "-ar", str(SAMPLE_RATE), "-f", "f32le", "pipe:1"],
            capture_output=True,
            timeout=30,
        )
    if result.returncode != 0 or not result.stdout:
        raise BadAudio
    return np.frombuffer(result.stdout, dtype=np.float32)
