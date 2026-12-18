#!/usr/bin/env python3
"""Convert a Telegram Desktop JSON export (result.json) into data/telegram/<channel>.jsonl: the first line describes the
channel, then one post per line. Only metadata is kept (the export has no audio files: those come later through
tools/fetch_audio.py). Run once per channel, again whenever there is a newer export:

    python tools/export_to_jsonl.py ~/Downloads/ChatExport_…/result.json doros_dafrani
"""
import json, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DROP = {"reactions", "thumbnail", "photo", "photo_file_size"}   # not needed to build the site


def main(src, channel):
    d = json.loads(Path(src).expanduser().read_text(encoding="utf-8"))
    out = ROOT / "data" / "telegram" / f"{channel}.jsonl"
    out.parent.mkdir(parents=True, exist_ok=True)
    with out.open("w", encoding="utf-8") as f:
        f.write(json.dumps({"channel": channel, "name": d.get("name"), "id": d.get("id"), "type": d.get("type")}, ensure_ascii=False) + "\n")
        for m in d.get("messages", []):
            f.write(json.dumps({k: v for k, v in m.items() if k not in DROP}, ensure_ascii=False, separators=(",", ":")) + "\n")
    print(f"{out.relative_to(ROOT)}: {len(d.get('messages', []))} posts")


if __name__ == "__main__":
    if len(sys.argv) != 3: sys.exit(__doc__)
    main(sys.argv[1], sys.argv[2])
