from __future__ import annotations

from pathlib import Path


def project_root(start: Path) -> Path:
    # Walk up until we find a directory containing "data" and "src".
    current = start.resolve()
    for _ in range(5):
        if (current / "data").exists() and (current / "src").exists():
            return current
        if current.parent == current:
            break
        current = current.parent
    return start.resolve()
