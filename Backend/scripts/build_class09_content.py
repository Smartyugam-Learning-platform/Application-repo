"""Copy the Class 9 textbook text from the dataset into the backend's content folder.

Run this only when the dataset changes:  python scripts/build_class09_content.py <dataset-folder>

The text is copied exactly as it is in the dataset. Page images are left out because of
their size. ``app/content/class_09/index.json`` holds the syllabus and names each source file.
"""

import json
import sys
from pathlib import Path
from typing import Any

CONTENT = Path(__file__).resolve().parents[1] / "app" / "content" / "class_09"
PAGE_KEYS = ("textbook_page", "textbook_page_number", "page_number")


def collect_pages(node: Any, found: dict[int, str]) -> None:
    """Gather page text from any of the layouts used in the dataset."""
    if isinstance(node, list):
        for item in node:
            collect_pages(item, found)
    elif isinstance(node, dict):
        text = node.get("text", node.get("content"))
        number = next((node[key] for key in PAGE_KEYS if node.get(key) is not None), None)
        if isinstance(text, str) and number is not None:
            if len(text) > len(found.get(int(number), "")):
                found[int(number)] = text
            else:
                found.setdefault(int(number), text)
        else:
            for item in node.values():
                collect_pages(item, found)


def main(dataset: Path) -> None:
    """Write one page file per chapter and report the totals."""
    index = json.loads((CONTENT / "index.json").read_text(encoding="utf-8"))
    total = 0
    for subject in index["subjects"]:
        for chapter in subject["chapters"]:
            source = json.loads((dataset / chapter["source_file"]).read_text(encoding="utf-8-sig"))
            pages: dict[int, str] = {}
            collect_pages(source, pages)
            rows = [{"page": number, "text": pages[number]} for number in sorted(pages)]
            target = CONTENT / "pages" / f"{chapter['key']}.json"
            target.write_text(json.dumps(rows, ensure_ascii=False, indent=0) + "\n", encoding="utf-8", newline="\n")
            total += len(rows)
    print(f"{total} pages written to {CONTENT}")


if __name__ == "__main__":
    main(Path(sys.argv[1]))
