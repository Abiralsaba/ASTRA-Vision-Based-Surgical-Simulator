"""
ASTRA Vision Engine — Optional Native Python / OpenCV / NumPy Camera Quality &
Landmark Verification Utility (macOS Apple Silicon compatible).

Browser real-time inference runs locally via WebAssembly + MediaPipe Tasks Vision
in a dedicated Web Worker. This companion Python module supports native OpenCV
camera inspection, lighting histogram checks, and offline NumPy filter analysis.
"""

from __future__ import annotations

import json
import sys
from typing import Any


def analyze_frame_lighting_numpy(gray_frame: Any) -> dict[str, float]:
    """Computes luminance, contrast, and saturation metrics using NumPy."""
    import numpy as np

    arr = np.asarray(gray_frame, dtype=np.float32)
    mean_lum = float(np.mean(arr))
    std_contrast = float(np.std(arr))
    clipped_pct = float(np.mean((arr < 10.0) | (arr > 245.0)) * 100.0)

    if mean_lum < 45.0:
        score = max(0.15, mean_lum / 75.0)
    elif mean_lum > 235.0:
        score = 0.60
    elif 75.0 <= mean_lum <= 210.0 and std_contrast >= 22.0:
        score = 0.95
    else:
        score = 0.78

    return {
        "mean_luminance": round(mean_lum, 2),
        "contrast_std": round(std_contrast, 2),
        "clipped_percent": round(clipped_pct, 2),
        "lighting_score": round(score, 3),
    }


def inspect_native_camera(device_index: int = 0) -> dict[str, Any]:
    """Optional OpenCV probe for native macOS camera capabilities."""
    try:
        import cv2  # type: ignore
    except ImportError:
        return {
            "available": False,
            "error": "opencv-python is not installed in this Python environment",
        }

    cap = cv2.VideoCapture(device_index)
    if not cap.isOpened():
        return {"available": False, "error": f"Unable to open camera index {device_index}"}

    ok, frame = cap.read()
    width = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH))
    height = int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT))
    fps = float(cap.get(cv2.CAP_PROP_FPS))
    cap.release()

    if not ok or frame is None:
        return {"available": False, "error": "Camera opened but returned empty frame"}

    gray = cv2.cvtColor(frame, cv2.COLOR_BGR2GRAY)
    lighting = analyze_frame_lighting_numpy(gray)
    return {
        "available": True,
        "resolution": f"{width}x{height}",
        "reported_fps": fps,
        "lighting": lighting,
    }


if __name__ == "__main__":
    result = inspect_native_camera(int(sys.argv[1]) if len(sys.argv) > 1 else 0)
    print(json.dumps(result, indent=2))
