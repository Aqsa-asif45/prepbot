"""Phase 0 spike (member C): Whisper speed and filler retention.

Usage (from backend/, venv active):
    python spikes/spike_whisper.py spike_clips/clip30.webm spike_clips/clip60.webm spike_clips/clip120.webm

Record the output for each laptop in docs/spikes.md. The first run downloads the model (~500 MB).
"""

import sys
import time

from faster_whisper import WhisperModel

FILLER_PROMPT = "Umm, so, uh, I think, like, you know, I mean, hmm."
FILLERS = {"um", "umm", "uh", "uhh", "hmm", "erm"}


def main(paths):
    model = WhisperModel("small", device="cpu", compute_type="int8")
    for path in paths:
        for prompt in (None, FILLER_PROMPT):
            start = time.time()
            segments, info = model.transcribe(
                path, language="en", vad_filter=True, word_timestamps=True, initial_prompt=prompt
            )
            words = [w.word.strip(" ,.?!").lower() for s in segments for w in s.words]
            took = time.time() - start
            fillers = sum(w in FILLERS for w in words)
            print(
                f"{path} | prompt={'yes' if prompt else 'no'} | audio={info.duration:.0f}s "
                f"| took={took:.1f}s | words={len(words)} | um/uh={fillers}"
            )


if __name__ == "__main__":
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    main(sys.argv[1:])
