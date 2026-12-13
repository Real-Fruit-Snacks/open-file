"""Draw the rook and chessboard for the README and the link preview."""
import os
from pathlib import Path
import shutil
import subprocess
import sys
from tempfile import TemporaryDirectory

ROOT = Path(__file__).resolve().parents[1]
KIT = Path(os.environ.get("RFS_BRAND_ROOT", ROOT.parent / "rfs-brand")).resolve()
ASSETS = ROOT / "docs/assets"


def board():
    """A chessboard receding towards the lake, with a lit file under the rook."""
    def vertex(row, col):
        width = 42 / (1 - row * 0.074)
        return f"{264 + (col - 4) * width:.2f},{309 + (width - 42) * 2.44:.2f}"

    for row in range(8):
        for col in range(8):
            points = " ".join(vertex(row + y, col + x) for x, y in
                              [(0, 0), (0, 1), (1, 1), (1, 0)])
            tint = ("#193653", "#8EB9DA")[(col + row) % 2]
            if col == 2:
                tint = ("#D25E24", "#FFD399")[row % 2]
            yield f'<polygon fill="{tint}" stroke="{tint}" points="{points}"/>'


def rook():
    """Use the same stepped crown and tapered shaft as the product icon."""
    return """
    <g transform="translate(84 174)">
      <ellipse cx="54" cy="186" rx="90" ry="12" fill="#030B16" opacity=".48"/>
      <path d="M0 0H32V28H50V0H81V28H99V0H129V44L112 60H17L0 44Z" fill="#132B43"/>
      <path d="M0 0H32V28H50V0H81V28H99V0H129V36L112 51H17L0 36Z" fill="#F5F7F9"/>
      <path d="M50 0H81V28H50Z" fill="#F06E2B" stroke="#163D5A" stroke-width="2"/>
      <path d="M104 0H129V36L112 51H84Z" fill="#FFD196"/>
      <path d="M0 0H19L38 51H17L0 36Z" fill="#7CB3DE"/>
      <path d="M20 64H109V76H20Z" fill="#E5EFF8"/>
      <path d="M20 64H48V76H20Z" fill="#619CCB"/>
      <path d="M25 81H104L119 146H10Z" fill="#8EC9F0"/>
      <path d="M25 81H79L48 146H10Z" fill="#245D85"/>
      <path d="M25 81H42L30 146H10Z" fill="#113D63"/>
      <path d="M94 81H104L119 146H102Z" fill="#F6D5AA"/>
      <path d="M10 151H119L134 168V185H-5V168Z" fill="#E6F1FA"/>
      <path d="M10 151H51L40 168H-5Z" fill="#7AB0D6"/>
      <path d="M119 151L134 168H40L51 151Z" fill="#FFF8E7"/>
      <path d="M-5 176H134V185H-5Z" fill="#7C9EBF"/>
    </g>"""


def main():
    with TemporaryDirectory() as directory:
        work = Path(directory)
        shutil.copyfile(ASSETS / "cover.toml", work / "cover.toml")
        for suffix in ("", "-light"):
            sky = KIT / f"docs/assets/cover-art{suffix}.svg"
            drawing = sky.read_text(encoding="utf8") + "".join(board()) + rook()
            (work / f"chess{suffix}.svg").write_text(drawing, encoding="utf8")
        subprocess.run([sys.executable, "-X", "utf8", str(KIT / "tools/make-cover.py"),
                        str(work / "cover.toml"), "--out", str(work)], check=True)
        for item in ("cover-dark.svg", "cover-light.svg"):
            shutil.copyfile(work / item, ASSETS / item)
        shutil.copyfile(work / "social-dark.png", ROOT / "public/social.png")
    print("[ok] Updated dark and light covers and public/social.png")


if __name__ == "__main__":
    main()
