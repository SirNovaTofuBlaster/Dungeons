"""Scene backgrounds for the Grimspire campaign (1600x900, painterly SVG)."""
import random, os, sys, math

OUT = sys.argv[1] if len(sys.argv) > 1 else "campaigns/grimspire/art"
os.makedirs(OUT, exist_ok=True)
W, H = 1600, 900
BB = (0, 0, W, H)


def strokes(colors, n, seed, box, wr=(10, 36), op=(0.1, 0.28), ln=(80, 280)):
    r = random.Random(seed)
    x0, y0, x1, y1 = box
    out = []
    for _ in range(n):
        x, y = r.uniform(x0, x1), r.uniform(y0, y1)
        a = r.uniform(-0.5, 0.5)
        L = r.uniform(*ln)
        x2, y2 = x + L, y + L * a
        cx, cy = (x + x2) / 2 + r.uniform(-25, 25), (y + y2) / 2 + r.uniform(-25, 25)
        out.append(f'<path d="M{x:.0f} {y:.0f}Q{cx:.0f} {cy:.0f} {x2:.0f} {y2:.0f}" stroke="{r.choice(colors)}" stroke-width="{r.uniform(*wr):.0f}" stroke-linecap="round" fill="none" opacity="{r.uniform(*op):.2f}"/>')
    return "".join(out)


def dots(colors, n, seed, box, rr=(1, 3), op=(0.4, 1)):
    r = random.Random(seed)
    x0, y0, x1, y1 = box
    return "".join(f'<circle cx="{r.uniform(x0,x1):.0f}" cy="{r.uniform(y0,y1):.0f}" r="{r.uniform(*rr):.1f}" fill="{r.choice(colors)}" opacity="{r.uniform(*op):.2f}"/>' for _ in range(n))


def sky(stops):
    s = "".join(f'<stop offset="{o}" stop-color="{c}"/>' for o, c in stops)
    return f'<linearGradient id="s" x1="0" y1="0" x2="0" y2="1">{s}</linearGradient><rect width="{W}" height="{H}" fill="url(#s)"/>'


def glow(cx, cy, rx, ry, color, op=0.45):
    return f'<ellipse cx="{cx}" cy="{cy}" rx="{rx}" ry="{ry}" fill="{color}" opacity="{op}" filter="url(#b)"/>'


def wrap(name, bg, fig, seed):
    svg = f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="{W}" height="{H}">
<defs>
<filter id="p" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency="0.03" numOctaves="3" seed="{seed}" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="7" xChannelSelector="R" yChannelSelector="G"/></filter>
<filter id="g" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="0.75" numOctaves="2" seed="{seed+4}"/><feColorMatrix values="0 0 0 0 0.12 0 0 0 0 0.08 0 0 0 0 0.04 0 0 0 0.9 0"/></filter>
<filter id="b" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="30"/></filter>
<filter id="b2" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="8"/></filter>
<radialGradient id="v" cx="0.5" cy="0.45" r="0.8"><stop offset="0.55" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity="0.75"/></radialGradient>
</defs>
<g filter="url(#p)">{bg}</g>
<g filter="url(#p)">{fig}</g>
<rect width="{W}" height="{H}" filter="url(#g)" opacity="0.2"/>
<rect width="{W}" height="{H}" fill="url(#v)"/>
</svg>'''
    open(os.path.join(OUT, name), "w").write(svg)


R = random.Random(5)

# Road at night, cart tracks, rain
bg = sky([(0, "#0a0c1a"), (0.55, "#25304a"), (1, "#3a2a20")]) + \
    '<circle cx="1250" cy="160" r="55" fill="#e8e4d0"/>' + glow(1250, 160, 160, 160, "#c8d0ff", 0.35) + \
    strokes(["#3a4a6a", "#1a2034", "#5a6a8a"], 120, 21, (0, 0, W, 500)) + \
    '<path d="M0 520 Q400 430 800 470 Q1200 510 1600 440 L1600 900 L0 900Z" fill="#1c1a1a"/>' + \
    '<path d="M0 600 Q300 540 600 560 Q900 580 1200 520 Q1400 490 1600 500 L1600 900 L0 900Z" fill="#2a221a"/>'
fig = '<path d="M620 900 Q760 640 900 520 L940 520 Q880 640 1020 900Z" fill="#4a3a28"/>' + \
    '<path d="M700 900 Q800 680 912 530 M940 900 Q930 700 925 530" stroke="#1a140c" stroke-width="6" fill="none"/>' + \
    '<g fill="#0e0c10"><path d="M300 600 L320 380 L340 600Z"/><path d="M200 620 L240 330 L280 620Z"/><path d="M1300 560 L1340 300 L1380 560Z"/><path d="M1420 560 L1450 380 L1480 560Z"/></g>' + \
    '<g><rect x="880" y="470" width="70" height="40" fill="#2a1a10"/><circle cx="890" cy="512" r="10" fill="#1a100a"/><circle cx="942" cy="512" r="10" fill="#1a100a"/></g>' + \
    '<circle cx="915" cy="462" r="6" fill="#ffd27a"/>' + glow(915, 462, 40, 40, "#ffc060", 0.6) + \
    "".join(f'<path d="M{R.uniform(0,W):.0f} {R.uniform(0,H):.0f} l-10 30" stroke="#9ab0d0" stroke-width="2" opacity="0.35"/>' for _ in range(160))
wrap("road.svg", bg, fig, 51)

# Sewer tunnel
bg = sky([(0, "#0c120e"), (1, "#1a2418")]) + \
    strokes(["#2a3a28", "#0a100a", "#3a4a30"], 140, 22, BB) + \
    "".join(f'<rect x="{x + (24 if (y//40)%2 else 0)}" y="{y}" width="44" height="34" fill="#2a3424" opacity="0.6"/>' for y in range(0, 600, 40) for x in range(-30, 1640, 50))
fig = '<path d="M0 0 L0 900 L260 900 Q300 300 800 240 Q1300 300 1340 900 L1600 900 L1600 0Z" fill="#141a12"/>' + \
    '<path d="M520 900 Q560 420 800 400 Q1040 420 1080 900Z" fill="#050806"/>' + glow(800, 520, 180, 120, "#7ad07a", 0.25) + \
    '<path d="M0 760 Q800 700 1600 760 L1600 900 L0 900Z" fill="#2a3a1a"/>' + \
    '<path d="M300 790 Q800 740 1300 790" stroke="#8ab05a" stroke-width="3" opacity="0.5" fill="none"/>' + \
    "".join(f'<ellipse cx="{x}" cy="{y}" rx="6" ry="4" fill="#ff5a4a"/>' for x, y in ((700, 560), (716, 560), (880, 600), (896, 600), (760, 640), (774, 640))) + \
    '<circle cx="200" cy="300" r="30" fill="#ffd27a" opacity="0.9"/>' + glow(200, 300, 120, 120, "#ffc060", 0.5)
wrap("sewer.svg", bg, fig, 52)

# River with ferry and eel
bg = sky([(0, "#1a1430"), (0.45, "#5a3a5a"), (0.62, "#e0905a"), (1, "#1a2440")]) + \
    strokes(["#7a4a6a", "#e0a070", "#2a2040"], 110, 23, (0, 0, W, 520)) + \
    '<path d="M0 520 L300 430 L520 500 L800 400 L1100 490 L1400 420 L1600 480 L1600 560 L0 560Z" fill="#2a2038"/>'
fig = '<rect x="0" y="540" width="1600" height="360" fill="#1a2a44"/>' + \
    strokes(["#e0905a", "#4a6a9a", "#0a1428"], 80, 24, (0, 560, W, 900), wr=(4, 14), ln=(80, 260), op=(0.2, 0.5)) + \
    '<path d="M500 700 Q700 760 900 700 L870 740 L530 740Z" fill="#3a2414"/><path d="M700 700 L700 560" stroke="#3a2414" stroke-width="6"/><path d="M640 640 L760 600" stroke="#5a3a1e" stroke-width="5"/>' + \
    '<g fill="#0a0e18"><circle cx="620" cy="664" r="14"/><path d="M606 700 L610 674 L632 674 L636 700Z"/><circle cx="660" cy="668" r="12"/><circle cx="770" cy="668" r="13"/><circle cx="820" cy="672" r="11"/></g>' + \
    '<path d="M1100 900 Q1080 700 1180 620 Q1260 560 1320 620 Q1350 660 1310 690 Q1280 640 1230 680 Q1180 740 1220 900Z" fill="#2a4a3a"/>' + \
    '<circle cx="1290" cy="630" r="8" fill="#ffe04a"/><path d="M1330 650 Q1360 660 1352 676" stroke="#ff8aa0" stroke-width="5" fill="none"/>'
wrap("river.svg", bg, fig, 53)

# Whispering woods
bg = sky([(0, "#081008"), (0.6, "#183018"), (1, "#0c1a0a")]) + \
    "".join(f'<polygon points="{x},0 {x+60},0 {x+200},900 {x+80},900" fill="#d8ffb0" opacity="0.06"/>' for x in (300, 700, 1100)) + \
    strokes(["#2a5a1e", "#4a8a2a", "#0a1a06", "#7aa04a"], 180, 25, BB)
trees = ""
for i, (x, w) in enumerate(((60, 90), (260, 60), (480, 120), (980, 100), (1200, 70), (1420, 130))):
    trees += f'<path d="M{x} 900 L{x+10} 0 L{x+w-10} 0 L{x+w} 900Z" fill="#0a140a"/>'
    trees += f'<path d="M{x+w*0.3:.0f} {300+i*40} Q{x+w*0.5:.0f} {280+i*40} {x+w*0.7:.0f} {300+i*40}" stroke="#7ad07a" stroke-width="4" fill="none" opacity="0.7"/>'
    trees += f'<circle cx="{x+w*0.35:.0f}" cy="{260+i*40}" r="5" fill="#d8ffb0" opacity="0.8"/><circle cx="{x+w*0.65:.0f}" cy="{260+i*40}" r="5" fill="#d8ffb0" opacity="0.8"/>'
fig = trees + '<path d="M0 800 Q800 760 1600 800 L1600 900 L0 900Z" fill="#0a1808"/>' + \
    "".join(f'<circle cx="{x}" cy="{y}" r="9" fill="#8ad0ff"/><circle cx="{x}" cy="{y}" r="30" fill="#8ad0ff" opacity="0.3" filter="url(#b2)"/>' for x, y in ((700, 790), (760, 800), (820, 786), (880, 798), (640, 802))) + \
    '<circle cx="780" cy="740" r="40" fill="#ff9a40" opacity="0.6" filter="url(#b2)"/><path d="M760 780 Q780 720 800 780Z" fill="#ffb040"/>'
wrap("woods.svg", bg, fig, 54)

# Troll bridge over gorge
bg = sky([(0, "#2a3a5a"), (0.5, "#7a8aa0"), (1, "#3a4a5a")]) + \
    strokes(["#9aaac0", "#5a6a8a", "#c0c8d0"], 100, 26, (0, 0, W, 500)) + \
    '<path d="M0 360 L200 300 L400 380 L700 280 L1000 360 L1300 290 L1600 350 L1600 500 L0 500Z" fill="#4a5a6a" opacity="0.7"/>'
fig = '<path d="M0 420 L560 420 L520 900 L0 900Z" fill="#3a3028"/><path d="M1040 420 L1600 420 L1600 900 L1080 900Z" fill="#3a3028"/>' + \
    '<path d="M520 900 L560 420 L1040 420 L1080 900Z" fill="#0a0c10"/>' + \
    '<path d="M500 420 L1100 420 L1100 470 Q800 520 500 470Z" fill="#6a6058"/>' + \
    "".join(f'<rect x="{x}" y="398" width="26" height="22" fill="#5a5048"/>' for x in range(510, 1090, 46)) + \
    '<path d="M560 470 Q800 650 1040 470" stroke="#5a5048" stroke-width="30" fill="none"/>' + \
    '<g fill="#4a6a3a"><ellipse cx="800" cy="560" rx="110" ry="90"/><circle cx="800" cy="460" r="60"/><rect x="752" y="402" width="96" height="22" rx="6" fill="#2a3a8a"/><rect x="744" y="418" width="112" height="10" fill="#1a2a6a"/></g>' + \
    '<circle cx="782" cy="460" r="7" fill="#ffe04a"/><circle cx="818" cy="460" r="7" fill="#ffe04a"/><path d="M780 490 L790 500 L800 490 L810 500 L820 490" stroke="#e8e0d0" stroke-width="4" fill="none"/>' + \
    '<rect x="300" y="340" width="10" height="80" fill="#3a2a1a"/><rect x="250" y="320" width="110" height="40" fill="#c8b48a"/>' + \
    '<text x="305" y="346" font-family="Georgia" font-size="13" text-anchor="middle" fill="#3a2a1a">TOLL: 20 GOLD</text>'
wrap("bridge.svg", bg, fig, 55)

# Village of Little Mumbling
bg = sky([(0, "#3a4a70"), (0.55, "#c08a7a"), (0.75, "#f0c08a"), (1, "#5a4a3a")]) + \
    strokes(["#e0b090", "#7a7aa0", "#f0d0a0"], 100, 27, (0, 0, W, 520)) + \
    '<path d="M0 520 Q400 460 800 500 Q1200 540 1600 470 L1600 900 L0 900Z" fill="#4a5a2a"/>' + \
    '<path d="M1100 470 L1250 160 L1300 160 L1400 470Z" fill="#2a2030" opacity="0.6"/><rect x="1240" y="110" width="30" height="60" fill="#2a2030" opacity="0.6"/>'
houses = ""
for i, (x, y, w, h) in enumerate(((120, 520, 200, 160), (380, 540, 170, 140), (620, 500, 220, 180), (900, 550, 180, 150), (1150, 530, 210, 170))):
    houses += f'<rect x="{x}" y="{y}" width="{w}" height="{h}" fill="{["#e8d8b8","#d8c0a0","#f0e0c8","#d0b890","#e0ccaa"][i]}"/>'
    houses += f'<path d="M{x-20} {y} L{x+w/2:.0f} {y-90} L{x+w+20} {y}Z" fill="{["#7a3a2a","#5a4a3a","#8a4a2a","#6a3a2a","#7a5a3a"][i]}"/>'
    houses += f'<rect x="{x+w*0.2:.0f}" y="{y+40}" width="34" height="34" fill="#ffd27a"/><rect x="{x+w*0.6:.0f}" y="{y+h-70}" width="40" height="70" fill="#4a2a1a"/>'
fig = houses + '<path d="M0 760 Q800 720 1600 770 L1600 900 L0 900Z" fill="#6a5a3a"/>' + \
    "".join(f'<g fill="#2a2018"><circle cx="{x}" cy="700" r="13"/><path d="M{x-14} 760 L{x-10} 714 L{x+10} 714 L{x+14} 760Z"/></g><path d="M{x+16} 692 q10 -8 20 0" stroke="#fff" stroke-width="2" fill="none" opacity="0.7"/>' for x in (520, 580, 860, 1100))
wrap("village.svg", bg, fig, 56)

# Goblin camp karaoke night
bg = sky([(0, "#0a0614"), (0.6, "#2a1430"), (1, "#1a0e10")]) + dots(["#fff", "#ffd"], 80, 28, (0, 0, W, 400)) + \
    strokes(["#3a1a40", "#5a2a3a", "#0a0610"], 90, 28, BB) + \
    '<path d="M1200 360 L1260 140 L1300 140 L1360 360Z" fill="#14081a"/><path d="M1255 140 L1280 60 L1305 140Z" fill="#14081a"/><rect x="1272" y="180" width="10" height="16" fill="#ffd27a"/>'
fig = '<path d="M0 560 Q800 520 1600 560 L1600 900 L0 900Z" fill="#1a1008"/>' + \
    "".join(f'<path d="M{x} 640 L{x+90} 500 L{x+180} 640Z" fill="{c}"/>' for x, c in ((60, "#5a2a6a"), (260, "#6a3a2a"), (1280, "#5a2a6a"), (1420, "#4a3a2a"))) + \
    '<rect x="620" y="560" width="360" height="90" fill="#6a4a2a"/><path d="M620 590 L980 590 M620 620 L980 620" stroke="#3a2414" stroke-width="4"/>' + \
    '<polygon points="760,0 840,0 980,560 620,560" fill="#ff7aff" opacity="0.15"/>' + \
    '<g fill="#3a5a2a"><ellipse cx="800" cy="500" rx="60" ry="70"/><circle cx="800" cy="410" r="40"/></g><path d="M760 380 L800 330 L840 380Z" fill="#6a2a8a"/>' + \
    '<path d="M840 460 L880 420" stroke="#222" stroke-width="6"/><circle cx="884" cy="416" r="9" fill="#333"/>' + \
    '<ellipse cx="800" cy="760" rx="160" ry="60" fill="#ff7a20" opacity="0.5" filter="url(#b)"/><path d="M760 790 Q780 700 800 760 Q820 690 840 790Z" fill="#ffb040"/>' + \
    "".join(f'<g><circle cx="{x}" cy="{y}" r="14" fill="#3a5a2a"/><path d="M{x-12} {y-8} L{x} {y-30} L{x+12} {y-8}Z" fill="#6a2a8a"/></g>' for x, y in ((520, 720), (560, 740), (1040, 720), (1090, 735), (980, 780), (620, 790), (450, 760)))
wrap("camp.svg", bg, fig, 57)

# Topiary courtyard
bg = sky([(0, "#1a1430"), (0.5, "#4a2a4a"), (1, "#2a2030")]) + \
    strokes(["#5a3a5a", "#2a1a30", "#7a4a6a"], 80, 29, (0, 0, W, 400)) + \
    '<rect x="0" y="180" width="1600" height="420" fill="#3a3040"/>' + "".join(f'<rect x="{x}" y="150" width="60" height="40" fill="#3a3040"/>' for x in range(0, 1600, 110)) + \
    '<rect x="720" y="300" width="160" height="300" fill="#140c14"/><path d="M720 300 Q800 230 880 300Z" fill="#140c14"/>'
fig = '<rect x="0" y="600" width="1600" height="300" fill="#4a4a3a"/>' + strokes(["#6a6a5a", "#3a3a2a"], 60, 30, (0, 600, W, 900), wr=(4, 10)) + \
    '<g fill="#2a5a2a"><ellipse cx="800" cy="600" rx="200" ry="120"/><circle cx="660" cy="470" r="110"/><path d="M960 560 Q1060 470 1020 400" stroke="#2a5a2a" stroke-width="30" fill="none" stroke-linecap="round"/>' + \
    '<rect x="640" y="640" width="40" height="120"/><rect x="740" y="660" width="40" height="110"/><rect x="860" y="660" width="40" height="110"/><rect x="940" y="640" width="40" height="120"/></g>' + \
    strokes(["#3a7a3a", "#1a3a1a", "#5a9a4a"], 120, 31, (520, 360, 1060, 760), wr=(6, 16), ln=(20, 60), op=(0.4, 0.8)) + \
    '<circle cx="630" cy="460" r="9" fill="#ffe04a"/><circle cx="690" cy="460" r="9" fill="#ffe04a"/>' + \
    '<g fill="#2a5a2a"><ellipse cx="200" cy="640" rx="80" ry="60"/><circle cx="160" cy="560" r="40"/><ellipse cx="140" cy="500" rx="14" ry="50"/><ellipse cx="180" cy="500" rx="14" ry="50"/>' + \
    '<ellipse cx="1380" cy="640" rx="110" ry="70"/><circle cx="1300" cy="590" r="36"/><path d="M1460 610 Q1530 520 1500 470" stroke="#2a5a2a" stroke-width="20" fill="none"/></g>'
wrap("courtyard.svg", bg, fig, 58)

# Kitchen
bg = sky([(0, "#2a1408"), (1, "#4a2a12")]) + strokes(["#6a3a1a", "#3a1a08", "#8a5a2a"], 120, 32, BB) + \
    "".join(f'<rect x="{x}" y="{y}" width="58" height="58" fill="#5a3418" opacity="0.5" stroke="#2a1408" stroke-width="3"/>' for y in range(0, 560, 62) for x in range(0, 1600, 62))
fig = '<path d="M1100 560 L1100 220 Q1300 120 1500 220 L1500 560Z" fill="#3a3430"/><path d="M1160 560 L1160 280 Q1300 210 1440 280 L1440 560Z" fill="#140806"/>' + \
    glow(1300, 470, 200, 140, "#ff7a20", 0.6) + '<path d="M1200 560 Q1240 460 1270 520 Q1290 430 1320 510 Q1350 440 1380 560Z" fill="#ff8a2a"/>' + \
    "".join(f'<g transform="translate({x} 90)"><path d="M0 0 L0 30" stroke="#222" stroke-width="3"/><ellipse cx="0" cy="50" rx="34" ry="22" fill="#8a8a90"/><rect x="-46" y="44" width="12" height="6" fill="#555"/></g>' for x in (220, 360, 500, 640)) + \
    '<rect x="0" y="560" width="1600" height="340" fill="#5a3a1e"/><rect x="200" y="600" width="900" height="40" fill="#8a6a3a"/><rect x="200" y="640" width="900" height="260" fill="#4a2e14"/>' + \
    '<g><rect x="500" y="440" width="300" height="160" rx="10" fill="#f6c6d8"/><rect x="540" y="340" width="220" height="110" rx="10" fill="#f8d4e2"/><rect x="590" y="270" width="120" height="80" rx="8" fill="#fae0ea"/>' + \
    '<path d="M500 470 Q530 490 560 470 Q590 490 620 470 Q650 490 680 470 Q710 490 740 470 Q770 490 800 470" stroke="#fff" stroke-width="8" fill="none"/>' + \
    "".join(f'<rect x="{x}" y="230" width="8" height="40" fill="#7ac8ff"/><path d="M{x+4} 230 q-6 -12 0 -22 q6 10 0 22" fill="#ffc040"/>' for x in (610, 640, 670, 696)) + '</g>' + \
    '<g fill="#1a0e06"><ellipse cx="300" cy="420" rx="70" ry="90"/><circle cx="300" cy="300" r="46"/><rect x="262" y="230" width="76" height="40" rx="10" fill="#f0f0ea"/><ellipse cx="300" cy="230" rx="50" ry="26" fill="#f0f0ea"/></g>' + \
    '<path d="M272 320 Q300 336 328 320" stroke="#5a3a1e" stroke-width="10" fill="none"/>'
wrap("kitchen.svg", bg, fig, 59)

# Dungeon cells
bg = sky([(0, "#06080c"), (1, "#141820")]) + strokes(["#2a3040", "#0a0c12", "#3a4050"], 120, 33, BB) + \
    "".join(f'<rect x="{x + (30 if (y//48)%2 else 0)}" y="{y}" width="56" height="42" fill="#232836" opacity="0.7"/>' for y in range(0, 900, 48) for x in range(-30, 1640, 62))
fig = '<rect x="560" y="200" width="520" height="480" fill="#0a0c12"/>' + \
    glow(820, 260, 120, 60, "#c8d8ff", 0.4) + '<rect x="780" y="210" width="80" height="50" fill="#c8d8ff" opacity="0.5"/>' + \
    '<g fill="#e8c0d0"><ellipse cx="820" cy="560" rx="70" ry="110"/><circle cx="820" cy="420" r="34" fill="#f0d0b8"/><path d="M786 410 Q820 360 854 410 Q850 380 820 376 Q790 380 786 410Z" fill="#6a3a1a"/></g>' + \
    "".join(f'<rect x="{x}" y="200" width="12" height="480" fill="#4a4e58"/>' for x in range(570, 1080, 56)) + \
    '<rect x="560" y="190" width="520" height="16" fill="#4a4e58"/><rect x="560" y="440" width="520" height="12" fill="#4a4e58"/>' + \
    '<rect x="0" y="680" width="1600" height="220" fill="#1a1c24"/>' + \
    '<g fill="#2a2018"><rect x="240" y="560" width="120" height="130"/><ellipse cx="300" cy="520" rx="70" ry="60" fill="#3a3a44"/><circle cx="300" cy="450" r="34" fill="#c8a080"/></g>' + \
    '<path d="M286 450 L296 450 M304 450 L314 450" stroke="#2a1a10" stroke-width="3"/><text x="340" y="420" font-family="Georgia" font-size="26" fill="#c8d8ff" opacity="0.7">z z z</text>' + \
    '<circle cx="360" cy="560" r="36" fill="none" stroke="#c8a040" stroke-width="6"/>' + \
    '<rect x="1300" y="300" width="20" height="40" fill="#3a2a1a"/><circle cx="1310" cy="290" r="14" fill="#ffb040"/>' + glow(1310, 300, 120, 120, "#ffa040", 0.45)
wrap("dungeon.svg", bg, fig, 60)

# Great hall banquet of skeletons
bg = sky([(0, "#140a10"), (1, "#2a1418")]) + strokes(["#3a1a20", "#5a2a2a", "#140608"], 120, 34, BB) + \
    "".join(f'<path d="M{x} 900 L{x} 120 Q{x+70} 40 {x+140} 120 L{x+140} 900" fill="#1a0c10" stroke="#3a1e20" stroke-width="6"/>' for x in (80, 1380)) + \
    "".join(f'<rect x="{x}" y="160" width="90" height="220" rx="45" fill="#3a5a9a" opacity="0.4"/>' for x in (380, 620, 890, 1130)) + \
    "".join(f'<path d="M{x} 0 L{x} 400" stroke="#6a1a2a" stroke-width="40" opacity="0.6"/>' for x in (280, 1320))
fig = '<path d="M0 640 L1600 640 L1600 900 L0 900Z" fill="#2a1a10"/>' + \
    '<rect x="160" y="560" width="1280" height="40" fill="#6a3a1a"/><rect x="160" y="600" width="1280" height="120" fill="#3a2010"/><rect x="140" y="548" width="1320" height="16" fill="#e8dcc0"/>' + \
    "".join(f'<g><rect x="{x-30}" y="440" width="60" height="110" fill="#2a160a"/><circle cx="{x}" cy="480" r="24" fill="#e8e4d4"/><rect x="{x-14}" y="504" width="28" height="44" fill="#e8e4d4"/>' +
            f'<circle cx="{x-8}" cy="478" r="6" fill="#140808"/><circle cx="{x+8}" cy="478" r="6" fill="#140808"/><path d="M{x-12} 456 L{x} 420 L{x+12} 456Z" fill="{c}"/>' +
            f'<path d="M{x+16} 520 L{x+40} 490" stroke="#e8e4d4" stroke-width="6"/><rect x="{x+34}" y="476" width="14" height="18" fill="#c8a040"/></g>'
            for x, c in ((360, "#e05a8a"), (560, "#5ab0e0"), (980, "#e0c040"), (1180, "#7ae07a"))) + \
    "".join(f'<rect x="{x-24}" y="470" width="48" height="80" fill="#2a160a"/><path d="M{x-12} 470 L{x} 440 L{x+12} 470Z" fill="#c03a3a" opacity="0.6"/>' for x in (460, 680, 780, 880, 1080)) + \
    "".join(f'<rect x="{x}" y="520" width="8" height="28" fill="#f0e8d0"/><circle cx="{x+4}" cy="514" r="6" fill="#ffc040"/>' for x in (420, 640, 840, 1040, 1240)) + glow(800, 520, 600, 120, "#ffb040", 0.25)
wrap("hall.svg", bg, fig, 61)

# Library tower
bg = sky([(0, "#120c08"), (1, "#2a1c10")]) + strokes(["#3a2410", "#5a3a1a", "#140a04"], 100, 35, BB)
shelves = ""
r2 = random.Random(9)
for x0 in (0, 1180):
    shelves += f'<rect x="{x0}" y="0" width="420" height="900" fill="#2a1608"/>'
    for y in range(40, 860, 110):
        shelves += f'<rect x="{x0}" y="{y+90}" width="420" height="14" fill="#5a3418"/>'
        x = x0 + 10
        while x < x0 + 400:
            w = r2.randint(14, 30)
            h = r2.randint(60, 88)
            shelves += f'<rect x="{x}" y="{y+90-h}" width="{w}" height="{h}" fill="{r2.choice(["#7a2a1a","#2a4a6a","#4a6a2a","#8a6a2a","#5a2a5a","#3a3a3a"])}"/>'
            x += w + 2
fig = shelves + '<rect x="420" y="0" width="760" height="900" fill="#1a1008"/>' + \
    '<rect x="620" y="80" width="360" height="460" rx="180" fill="#2a3a6a" opacity="0.6"/>' + dots(["#fff"], 30, 36, (640, 100, 960, 500)) + \
    '<rect x="560" y="640" width="480" height="40" fill="#6a4020"/><rect x="590" y="680" width="30" height="220" fill="#4a2a10"/><rect x="980" y="680" width="30" height="220" fill="#4a2a10"/>' + \
    '<rect x="690" y="560" width="220" height="84" rx="6" fill="#5a1a10"/><rect x="690" y="560" width="220" height="84" rx="6" fill="none" stroke="#d4a843" stroke-width="5"/><rect x="785" y="588" width="30" height="34" rx="4" fill="#d4a843"/>' + \
    glow(800, 600, 200, 100, "#ffd27a", 0.4) + \
    "".join(f'<g transform="translate({x} {y}) rotate({a})"><path d="M0 0 L-40 -16 L-40 20 L0 30Z" fill="{c}"/><path d="M0 0 L40 -16 L40 20 L0 30Z" fill="{c}" opacity="0.8"/><path d="M-36 -8 L-4 2 M36 -8 L4 2" stroke="#f0e8d0" stroke-width="2"/></g>'
            for x, y, a, c in ((560, 260, -15, "#7a2a1a"), (1040, 220, 20, "#2a4a6a"), (900, 360, -8, "#4a6a2a"), (700, 380, 12, "#5a2a5a")))
wrap("library.svg", bg, fig, 62)

# Mirror ballroom
bg = sky([(0, "#0e0a1e"), (1, "#24183a")]) + strokes(["#3a2a5a", "#5a4a8a", "#140a24"], 110, 37, BB)
mirrors = ""
for i, x in enumerate((60, 360, 660, 960, 1260)):
    mirrors += f'<rect x="{x}" y="120" width="260" height="440" rx="130" fill="#8a9ac8" opacity="0.35" stroke="#d4a843" stroke-width="10"/>'
    mirrors += f'<g opacity="0.5" fill="#1a1430"><circle cx="{x+130}" cy="310" r="28"/><path d="M{x+100} 470 L{x+108} 340 L{x+152} 340 L{x+160} 470Z"/></g>'
fig = mirrors + dots(["#fff", "#ffe8a0"], 60, 38, (0, 0, W, 560), rr=(1, 4)) + \
    '<circle cx="800" cy="70" r="50" fill="#c8c8d8"/>' + "".join(f'<rect x="{770+dx}" y="{40+dy}" width="14" height="14" fill="#fff" opacity="0.6"/>' for dx in (0, 20, 40) for dy in (0, 20, 40)) + \
    glow(800, 70, 300, 120, "#ffffff", 0.2) + \
    '<rect x="0" y="600" width="1600" height="300" fill="#2a2040"/>' + \
    "".join(f'<path d="M{x} 900 L{800+(x-800)*0.25:.0f} 600" stroke="#4a3a6a" stroke-width="3"/>' for x in range(-400, 2000, 120)) + \
    '<path d="M0 700 L1600 700 M0 790 L1600 790" stroke="#4a3a6a" stroke-width="3"/>' + \
    "".join(f'<polygon points="{x},0 {x+40},0 {x+120},900 {x-40},900" fill="{c}" opacity="0.08"/>' for x, c in ((300, "#ff7aff"), (800, "#7ae0ff"), (1200, "#ffe07a")))
wrap("ballroom.svg", bg, fig, 63)

print(sorted(os.listdir(OUT)))
