"""Eye contact and head stability from the numbers the browser sends (FR-14, FR-15)."""

import numpy as np

from app.schemas import VisionPayload

MIN_TRACKED_S = 2.0  # less than this says nothing about a whole answer
# First guess: a head whose angles spread this many degrees scores 0. TODO (B): tune it on the recorded people.
UNSTEADY_DEGREES = 15.0


def vision_metrics(vision: VisionPayload) -> tuple[dict, list[str]]:
    """Returns numbers for Delivery, and messages for the user."""
    tracked = [frame for frame in vision.frames if frame.gaze != "untracked"]
    if not vision.frames:
        return {}, []
    numbers = {"tracked_pct": round(100 * len(tracked) / len(vision.frames))}
    if vision.fps <= 0 or len(tracked) / vision.fps < MIN_TRACKED_S:
        return numbers, ["Your face was not seen long enough to measure eye contact and head movement."]

    # Without calibration the gaze labels are empty, so there is nothing to count.
    labels = [frame.gaze for frame in tracked if frame.gaze is not None]
    if vision.calibration and labels:
        numbers["eye_contact_pct"] = round(100 * labels.count("camera") / len(labels))

    angles = [
        (frame.yaw, frame.pitch, frame.roll)
        for frame in tracked
        if frame.yaw is not None and frame.pitch is not None and frame.roll is not None
    ]
    if angles:
        spread = float(np.sqrt(np.var(np.array(angles), axis=0).sum()))
        numbers["head_stability"] = round(max(0.0, 1 - spread / UNSTEADY_DEGREES), 2)
    return numbers, []
