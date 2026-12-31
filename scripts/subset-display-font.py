"""Rebuilds public/fonts/dela-gothic-one.woff2: Latin, plus only the Japanese
characters the app really uses. Run it after adding a new one.

  pip install fonttools brotli
  python scripts/subset-display-font.py path/to/DelaGothicOne-Regular.ttf

The font is SIL OFL 1.1 (github.com/syakuzen/DelaGothic)."""
import pathlib
import sys
from fontTools import subset

root = pathlib.Path(__file__).resolve().parent.parent
text = "".join(p.read_text("utf8") for p in [root / "index.html", *root.glob("src/**/*.ts*"), *root.glob("src/**/*.css")])
japanese = sorted({c for c in text if "\u3000" <= c <= "\u30ff" or "\u4e00" <= c <= "\u9fff" or "\uff00" <= c <= "\uffef"})
out = root / "public/fonts/dela-gothic-one.woff2"
subset.main([sys.argv[1], f"--output-file={out}", "--flavor=woff2", "--layout-features=kern,liga,palt,vert",
             "--unicodes=U+0020-007E,U+00A0-00FF,U+2013,U+2014,U+2018-201D,U+2022,U+2026,U+20B9,U+2192,U+00D7,U+2212", f"--text={''.join(japanese)}"])
print(len(japanese), "Japanese characters,", out.stat().st_size, "bytes")
