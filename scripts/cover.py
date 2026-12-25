"""Draw an ivory rook, a steel knight and a chessboard for the README and the link preview."""

import os
import shutil
import subprocess
import sys
from pathlib import Path
from tempfile import TemporaryDirectory

ROOT = Path(__file__).resolve().parents[1]
KIT = Path(os.environ.get("RFS_BRAND_ROOT", ROOT.parent / "rfs-brand")).resolve()
ASSETS = ROOT / "docs/assets"


def board():
    """Project the eight ranks from a single vanishing point, lighting the c-file."""

    def vertex(row, col):
        width = 53 / (1 - row * 0.07)
        return f"{279 + (col - 4) * width:.2f},{265 + (width - 53) * 2.98:.2f}"

    for row in range(8):
        for col in range(8):
            points = " ".join(
                vertex(row + y, col + x) for x, y in [(0, 0), (0, 1), (1, 1), (1, 0)]
            )
            dark = (row + col) % 2 == 1
            fill = "#153858" if dark else "#98C4DE"
            if col == 2:
                fill = "#DE581B" if dark else "#FFD38D"
            yield f'<polygon fill="{fill}" stroke="{fill}" stroke-width=".65" points="{points}"/>\n'
    horizon = " ".join(vertex(r, c) for r, c in ((0, 0), (0, 8), (8, 8), (8, 0)))
    yield f'<polygon fill="url(#of-haze)" points="{horizon}"/>\n'
    for col in (2, 3):
        yield (
            f'<path d="M{vertex(0, col)}L{vertex(8, col)}" stroke="#FFE9AF" '
            'stroke-width="2" class="of-file"/>\n'
        )


def finishes():
    """Shared materials and highlights. The still frame works without CSS."""
    materials = {
        "porcelain": ("#5988AA", "#A6CCDF", "#ECF9FE", "#FFFAE9", "#FFE5A3", "#D37C45"),
        "enamel": ("#102839", "#255781", "#1A3E66", "#0A1F39", "#050D1B", "#491F20"),
        "gold": ("#9C471D", "#FE8A33", "#FFF0AA", "#FDAD50", "#A44A1B", "#FFE599"),
        "edge": ("#173F5B", "#5289AE", "#E3F4F9", "#FFFFFF", "#FFD592"),
        "onyx": ("#112F4B", "#143D61", "#091B2C", "#07111F", "#07101D", "#65432C"),
    }
    gradients = []
    for name, colors in materials.items():
        stops = "".join(
            f'<stop offset="{i / (len(colors) - 1):.2f}" stop-color="{color}"/>'
            for i, color in enumerate(colors)
        )
        gradients.append(f'<linearGradient id="of-{name}">{stops}</linearGradient>')
    return (
        "<defs>\n"
        + "\n".join(gradients)
        + """
    <linearGradient id="of-haze" x2="0" y2="1">
      <stop stop-color="#FFE49C" stop-opacity=".68"/>
      <stop offset=".13" stop-color="#FFF1C5" stop-opacity=".12"/>
      <stop offset=".42" stop-color="#184166" stop-opacity="0"/>
      <stop offset="1" stop-color="#071A31" stop-opacity=".42"/>
    </linearGradient>
    <path id="of-star" fill="#FFFCEB" d="M0-16Q1-2 13 0Q1 1 0 16Q-1 1-13 0Q-1-2 0-16"/>
    </defs>
    <style>
    @media (prefers-reduced-motion:no-preference){
      .of-rook{transform-origin:150px 364px;animation:of-move 1150ms cubic-bezier(.3,.04,.18,1) 210ms backwards}
      .of-file{animation:of-line 2280ms ease-out backwards}
      .of-glint{animation:of-light 2650ms ease-in-out 440ms backwards}
      @keyframes of-move{from{transform:translate(-16.6px,32.98px) scale(1.1284)}}
      @keyframes of-light{0%,50%{opacity:0}33%,100%{opacity:1}}
      @keyframes of-line{0%{opacity:0}53%{opacity:.55}70%{opacity:.28}100%{opacity:1}}
    }
    </style>"""
    )


def plinth(dark=False):
    """Turned wood with a brass ring above the felt pad, centred on the square."""
    polish = "onyx" if dark else "porcelain"
    rim = "enamel" if dark else "edge"
    return f"""
    <path d="M-47-46Q0-39 47-46V-38Q65-28 68-15V-3Q68 10 0 10Q-68 10-68-3V-15Q-65-28-47-38Z"
          fill="url(#of-{polish})" stroke="#061324" stroke-width="3"/>
    <path d="M-67-12Q0 3 67-12V-3Q67 10 0 10Q-67 10-67-3Z" fill="#061525"/>
    <path d="M-66-14Q0-2 66-14V-5Q0 9-66-5Z" fill="url(#of-{rim})"/>
    <path d="M-66-16Q0-4 66-16M-46-38Q0-30 46-38" stroke="url(#of-gold)" stroke-width="3" fill="none"/>
    <path d="M-63-20L-25-28L-47-36Q-57-29-63-20Z" fill="#173D5F" opacity=".44"/>
    <path d="M47-36L34-31L57-22L64-19Z" fill="#FFE0A1"/>
    <path d="M-46-41Q0-32 46-41" stroke="#08182C" stroke-width="3" fill="none"/>"""


def rook():
    """One continuous crenellated crown above a turned ivory column."""
    return (
        """
    <g class="of-rook">
    <g transform="translate(150 364)">
      <path fill="#041428" opacity=".46" d="M-56-4L-113 15L-50 25L40 12L62 1Z"/>
      <ellipse cy="4" rx="78" ry="12" fill="#061120" opacity=".63"/>
      <path d="M-39-156H39Q32-94 47-48V-40Q0-32-47-40V-48Q-32-94-39-156Z"
            fill="url(#of-porcelain)" stroke="#06182C" stroke-width="3"/>
      <path d="M-37-146L-8-127L-30-52L-44-49Q-33-89-37-146Z" fill="#416D8D"/>
      <path d="M-36-146H37V-124Q4-136-36-118Z" fill="#173F5D" opacity=".68"/>
      <path d="M32-132L36-138Q34-89 44-51L36-56Z" fill="#FFEBB8"/>
      <path d="M-44-52Q0-42 44-52" stroke="url(#of-edge)" stroke-width="5" fill="none"/>
      <path d="M0-119L19-89L0-61L-19-89Z" fill="#133857" stroke="url(#of-gold)" stroke-width="2.5"/>
      <path d="M0-108L11-89L0-71L-11-89Z" fill="#FF922B"/>
      <path d="M0-108V-71L-11-89Z" fill="#FFCD69"/>
      <path d="M0-108V-89H11Z" fill="#FFF3CD"/>
      <path d="M-64-222H-30V-195H-16V-222H16V-195H30V-222H64V-177
               L47-158H41V-139Q0-130-41-139V-158H-47L-64-177Z"
            fill="url(#of-porcelain)" stroke="#071C36" stroke-width="3"/>
      <path d="M-62-220H-49L-40-174L-47-161L-62-178Z" fill="#416D94"/>
      <path d="M-49-220H-39L-31-173L-40-174Z" fill="#7DB4D9"/>
      <path d="M62-220H51L44-176L47-161L62-178Z" fill="#F6B354"/>
      <path d="M-63-177Q0-164 63-177L46-157Q0-145-46-157Z" fill="url(#of-enamel)"/>
      <path d="M-62-177Q0-165 62-177L46-165Q0-153-46-165Z" fill="url(#of-edge)"/>
      <path d="M-41-146Q0-139 41-146" stroke="#102A42" stroke-width="3" fill="none"/>
      <path d="M-45-151Q0-144 45-151" stroke="url(#of-gold)" stroke-width="5" fill="none"/>
      <path d="M-61-219H-32M-14-219H14M32-219H61M-61-178Q0-168 61-178"
            stroke="#FFF9DF" stroke-width="2" fill="none"/>
      <use href="#of-star" x="47" y="-220" class="of-glint"/>
    """.rstrip()
        + plinth()
        + "</g></g>"
    )


def knight():
    """A carved steel knight in profile, with the mane turned towards the sun."""
    return (
        """
    <g transform="translate(384 316) scale(.92)">
      <path d="M-60-6L-82 17L44 22L61 3Z" fill="#081C35" opacity=".56"/>
      <ellipse cy="5" rx="81" ry="11" fill="#041325" opacity=".76"/>
      <path d="M-44-41L-45-62Q-41-82-21-103Q-6-119-6-131L-28-119
               L-49-115L-62-99L-80-105L-91-121L-89-133L-57-180L-55-194L-36-208
               L-44-238L-15-217L0-231L5-210Q43-200 61-162L49-164Q75-136 75-111
               L62-119Q79-92 69-58L61-74L46-41Z"
            stroke="#071328" stroke-width="4" fill="url(#of-onyx)"/>
      <path d="M-41-235L-18-213L-8-201L-34-207Z" fill="#558CB8"/>
      <path d="M-13-216L0-228L2-203Z" fill="#E89036"/>
      <path d="M-21-202Q34-208 60-165L43-172L11-195L24-173L60-143L73-114L46-133L30-151
               Q71-92 68-64L50-92Q60-71 45-52L20-55Q45-111 12-166Z" fill="#20507A"/>
      <path d="M-3-204Q40-198 59-165L32-186L53-161L25-174L55-146L73-115L44-147
               L59-123L31-155L43-161L5-189Z" fill="#5291B8"/>
      <path d="M-39-233L-33-207L-54-193L-55-181L-87-131L-89-121L-80-108
               L-77-131L-43-169L-35-192L-18-202Z" fill="#6FAAD0"/>
      <path d="M-15-202L-33-187L-39-168L-72-129L-48-143L-12-151L-28-126
               Q19-136 15-172L3-190Z" fill="#215178"/>
      <path d="M-52-188L-23-185L-44-164L-56-169Z" fill="#081B30"/>
      <path d="M-48-181L-33-182L-45-174L-50-176Z" fill="#FFBB51"/>
      <path d="M-88-128L-73-132L-69-118L-81-116Z" fill="#143256"/>
      <path d="M-84-126L-77-128L-81-121Z" fill="#02050D"/>
      <path d="M-83-113L-64-119L-52-132L-68-104L-74-108L-67-114Z" fill="#33719D"/>
      <path d="M-11-162Q-9-140-27-124Q22-137 16-171L5-159Z" fill="#123355"/>
      <path d="M-45-60L-20-100Q4-125 0-140Q17-114-11-81L-17-55Z" fill="#29567E"/>
      <path d="M23-165Q52-130 39-84L22-57L32-108Z" fill="#4D86AC"/>
      <path d="M-47-52Q-7-58 10-93L3-64L22-49Z" fill="#0B203B"/>
      <path d="M-43-237L-35-208L-54-193L-56-180L-88-132M-82-106L-64-101L-49-116
               L-29-120L-5-133M-9-120Q-40-86-44-66M-43-188L-27-185"
            fill="none" stroke="#FFD792" stroke-width="3"/>
      <path d="M-41-237L-15-216L0-229L4-208Q43-199 60-164M53-157L73-114M63-115L71-90"
            fill="none" stroke="#5595BF" stroke-width="2.2"/>
      <path d="M-43-52Q0-44 45-52" stroke="url(#of-gold)" stroke-width="4" fill="none"/>
      <use href="#of-star" x="-35" y="-206" class="of-glint"/>
    """.rstrip()
        + plinth(dark=True)
        + "</g>"
    )


def main():
    with TemporaryDirectory() as directory:
        work = Path(directory)
        shutil.copyfile(ASSETS / "cover.toml", work / "cover.toml")
        for suffix in ("", "-light"):
            sky = KIT / f"docs/assets/cover-art{suffix}.svg"
            # Leave the sun clear of the notches between the battlements.
            landscape = sky.read_text(encoding="utf8")
            # The whole flock clears both the raised crown and the knight's ears.
            group = '<g class="birds"'
            if landscape.count(group) != 1:
                raise ValueError(f"Check the flock placement in {sky.name}")
            landscape = landscape.replace(
                group, group + ' transform="translate(-321 30)"'
            )
            background = f'<g transform="translate(37 0)">{landscape}</g>'
            drawing = background + finishes() + "".join(board()) + knight() + rook()
            (work / f"chess{suffix}.svg").write_text(drawing, encoding="utf8")
        subprocess.run(
            [
                sys.executable,
                "-X",
                "utf8",
                str(KIT / "tools/make-cover.py"),
                str(work / "cover.toml"),
                "--out",
                str(work),
            ],
            check=True,
        )
        for mode in ("dark", "light"):
            shutil.copyfile(work / f"cover-{mode}.svg", ASSETS / f"cover-{mode}.svg")
            shutil.copyfile(
                work / f"cover-{mode}.png", ASSETS / f"cover-{mode}-still.png"
            )
        shutil.copyfile(work / "social-dark.png", ROOT / "public/social.png")
    print("[ok] Updated both covers, their still frames and public/social.png")


if __name__ == "__main__":
    main()
