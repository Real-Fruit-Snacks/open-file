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
    # At the base (y=359) the lit file is 75 units wide, centred at x=148.5.
    def vertex(row, col):
        width = 50 / (1 - row * 0.074)
        return f"{336 + (col - 4) * width:.2f},{309 + (width - 50) * 2:.2f}"

    for row in range(8):
        for col in range(8):
            points = " ".join(vertex(row + y, col + x) for x, y in
                              [(0, 0), (0, 1), (1, 1), (1, 0)])
            tint = ("#193653", "#8EB9DA")[(col + row) % 2]
            if col == 1:
                tint = ("#D25E24", "#FFD399")[row % 2]
            yield f'<polygon fill="{tint}" stroke="{tint}" points="{points}"/>'


def rook():
    """A continuous ivory crown and a bevel that catches the light from the lake."""
    return """
    <g transform="translate(84 174)">
      <path d="M5 183L-63 201L63 204L133 184Z" fill="#06182C" opacity=".36"/>
      <ellipse cx="63" cy="185" rx="76" ry="6" fill="#031220" opacity=".65"/>
      <path d="M30 62H99L118 151H11Z" fill="#133D60"/>
      <path d="M44 63H95L108 149H24Z" fill="#2C6893"/>
      <path d="M70 65H94L107 149H48Z" fill="#8FBFE0"/>
      <path d="M89 65H99L118 150H100Z" fill="#FFDBA6"/>
      <path d="M25 84L30 62H99L104 84H44L26 94Z" fill="#07182C" opacity=".34"/>
      <path d="M0 0H31V25H49V0H80V25H98V0H129V42L110 58H19L0 42Z" fill="#D8E8F6"/>
      <path d="M49 0H80V25H98V0H129V39L111 50H46L49 25Z" fill="#F7FAFD"/>
      <path d="M0 0H19L31 50H16L0 38Z" fill="#70A8D2"/>
      <path d="M112 0H129V38L113 50H100Z" fill="#FFD393"/>
      <path d="M0 38L16 48H113L129 38V43L110 59H104V75H25V59H19L0 43Z" fill="#102E4C"/>
      <path d="M16 48H113L105 55H25Z" fill="#749BBC"/>
      <path d="M113 48L129 38V43L110 59H103Z" fill="#D18A52"/>
      <path d="M21 62H108V73H21Z" fill="#DFEEF8"/>
      <path d="M21 62H51L47 73H21Z" fill="#70A8D2"/>
      <path d="M98 62H108V73H95Z" fill="#FADB9A"/>
      <path d="M10 143H119V151L134 166V185H-5V166L10 151Z" fill="#0F304E"/>
      <path d="M10 148H119V151L134 166V180H-5V166L10 151Z" fill="#7EA6C6"/>
      <path d="M10 148H119V151L134 166H-5L10 151Z" fill="#D8E8F6"/>
      <path d="M47 148H101L115 166H33Z" fill="#FCFBF5"/>
      <path d="M10 148H47L33 166H-5L10 151Z" fill="#74A6CE"/>
      <path d="M101 148H119V151L134 166H115Z" fill="#FFD395"/>
      <path d="M-5 166H33V180H-5Z" fill="#44759A"/>
      <path d="M33 166H115V180H33Z" fill="#B7D1E5"/>
      <path d="M115 166H134V180H115Z" fill="#D2985E"/>
    </g>"""


def main():
    with TemporaryDirectory() as directory:
        work = Path(directory)
        shutil.copyfile(ASSETS / "cover.toml", work / "cover.toml")
        for suffix in ("", "-light"):
            sky = KIT / f"docs/assets/cover-art{suffix}.svg"
            # Leave the sun clear of the notches between the battlements.
            landscape = sky.read_text(encoding="utf8")
            # Keep the flock inside the crop at both aspect ratios.
            landscape = landscape.replace(
                '<g class="birds"', '<g class="birds" transform="translate(-245 20)"'
            )
            background = f'<g transform="translate(72 0)">{landscape}</g>'
            drawing = background + "".join(board()) + rook()
            (work / f"chess{suffix}.svg").write_text(drawing, encoding="utf8")
        subprocess.run([sys.executable, "-X", "utf8", str(KIT / "tools/make-cover.py"),
                        str(work / "cover.toml"), "--out", str(work)], check=True)
        for item in ("cover-dark.svg", "cover-light.svg"):
            shutil.copyfile(work / item, ASSETS / item)
        shutil.copyfile(work / "social-dark.png", ROOT / "public/social.png")
    print("[ok] Updated dark and light covers and public/social.png")


if __name__ == "__main__":
    main()
