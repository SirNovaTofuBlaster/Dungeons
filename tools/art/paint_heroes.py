import random, os, sys

OUT = sys.argv[1] if len(sys.argv) > 1 else "campaigns/grimspire/art"
os.makedirs(OUT, exist_ok=True)


def strokes(colors, n, seed, box, wr=(8, 26), op=(0.12, 0.32), ln=(40, 170)):
    r = random.Random(seed)
    x0, y0, x1, y1 = box
    out = []
    for _ in range(n):
        x, y = r.uniform(x0, x1), r.uniform(y0, y1)
        a = r.uniform(-0.6, 0.6)
        L = r.uniform(*ln)
        x2, y2 = x + L, y + L * a
        cx, cy = (x + x2) / 2 + r.uniform(-20, 20), (y + y2) / 2 + r.uniform(-20, 20)
        out.append(
            f'<path d="M{x:.0f} {y:.0f}Q{cx:.0f} {cy:.0f} {x2:.0f} {y2:.0f}" stroke="{r.choice(colors)}" '
            f'stroke-width="{r.uniform(*wr):.0f}" stroke-linecap="round" fill="none" opacity="{r.uniform(*op):.2f}"/>'
        )
    return "".join(out)


def dots(colors, n, seed, box, rr=(1, 3), op=(0.4, 1)):
    r = random.Random(seed)
    x0, y0, x1, y1 = box
    return "".join(
        f'<circle cx="{r.uniform(x0,x1):.0f}" cy="{r.uniform(y0,y1):.0f}" r="{r.uniform(*rr):.1f}" fill="{r.choice(colors)}" opacity="{r.uniform(*op):.2f}"/>'
        for _ in range(n)
    )


def wrap(name, bg, fig, w=400, h=560, seed=3):
    svg = f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" width="{w}" height="{h}">
<defs>
<filter id="p" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="3" seed="{seed}" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="6" xChannelSelector="R" yChannelSelector="G"/></filter>
<filter id="g" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="0.75" numOctaves="2" seed="{seed+4}"/><feColorMatrix values="0 0 0 0 0.12 0 0 0 0 0.08 0 0 0 0 0.04 0 0 0 0.9 0"/></filter>
<filter id="b" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="22"/></filter>
<filter id="b2" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="6"/></filter>
<radialGradient id="v" cx="0.5" cy="0.45" r="0.78"><stop offset="0.55" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity="0.78"/></radialGradient>
</defs>
<g filter="url(#p)">{bg}</g>
<g filter="url(#p)">{fig}</g>
<rect width="{w}" height="{h}" filter="url(#g)" opacity="0.2"/>
<rect width="{w}" height="{h}" fill="url(#v)"/>
</svg>'''
    with open(os.path.join(OUT, name), "w") as f:
        f.write(svg)


def sky(id_, stops, w=400, h=560):
    s = "".join(f'<stop offset="{o}" stop-color="{c}"/>' for o, c in stops)
    return f'<linearGradient id="{id_}" x1="0" y1="0" x2="0" y2="1">{s}</linearGradient><rect width="{w}" height="{h}" fill="url(#{id_})"/>'


B = (0, 0, 400, 560)

# 1 Sir Honksworth — goose paladin
bg = sky("s", [(0, "#2a1606"), (0.55, "#7a4e1c"), (1, "#c88a3a")]) + \
    "".join(f'<polygon points="200,-40 {x},600 {x+70},600" fill="#ffd98a" opacity="0.10"/>' for x in (-120, 40, 200, 330)) + \
    '<ellipse cx="200" cy="230" rx="170" ry="190" fill="#ffd27a" opacity="0.55" filter="url(#b)"/>' + \
    strokes(["#e9b45a", "#5a3410", "#ffdf9a", "#9a6424"], 60, 1, B) + \
    '<path d="M0 520 Q200 490 400 520 L400 560 L0 560Z" fill="#2a1a0c"/>'
fig = '''
<path d="M305 395 L370 360 L350 400 L378 410 L330 430Z" fill="#e6e0d2"/>
<path d="M175 470 L170 530 M230 470 L236 530" stroke="#e0782a" stroke-width="12" stroke-linecap="round"/>
<path d="M150 532 L190 532 L170 520Z M215 534 L258 534 L236 520Z" fill="#e0782a"/>
<ellipse cx="225" cy="405" rx="110" ry="82" fill="#f4f0e6"/>
<ellipse cx="235" cy="445" rx="95" ry="40" fill="#c9c1b0" opacity="0.6"/>
<path d="M160 360 Q210 330 280 352 Q300 420 250 470 Q190 480 160 440Z" fill="#9aa4ae"/>
<path d="M170 365 Q210 345 262 358 Q270 380 255 395 Q205 380 172 392Z" fill="#e4ebf0" opacity="0.7"/>
<circle cx="220" cy="415" r="20" fill="#e2b04a"/><circle cx="220" cy="415" r="11" fill="#fff2c4"/>
<path d="M195 370 C160 300 158 235 192 192" stroke="#f4f0e6" stroke-width="46" stroke-linecap="round" fill="none"/>
<path d="M210 372 C185 310 182 245 205 205" stroke="#d6cfbf" stroke-width="10" stroke-linecap="round" fill="none" opacity="0.6"/>
<ellipse cx="200" cy="175" rx="38" ry="31" fill="#f4f0e6"/>
<path d="M228 172 L282 186 L230 198Z" fill="#e8782a"/><path d="M230 186 L276 187" stroke="#a44a12" stroke-width="2"/>
<path d="M160 172 Q160 128 202 124 Q240 126 242 168 L160 172Z" fill="#8d97a2"/>
<path d="M168 150 Q200 140 236 150" stroke="#e4ebf0" stroke-width="4" fill="none" opacity="0.8"/>
<rect x="196" y="158" width="44" height="7" rx="3" fill="#1a1d22"/>
<path d="M195 126 Q170 70 205 40 Q200 80 230 90 Q212 104 205 128Z" fill="#b3261e"/>
<circle cx="214" cy="178" r="5" fill="#111"/><path d="M204 168 L226 172" stroke="#111" stroke-width="4" stroke-linecap="round"/>
<path d="M130 455 Q95 400 120 340 Q150 380 165 440Z" fill="#dcd5c6"/>
<path d="M118 470 L70 215" stroke="#dfe5ea" stroke-width="12" stroke-linecap="round"/>
<path d="M70 215 L64 180" stroke="#fff8d8" stroke-width="7" stroke-linecap="round" opacity="0.9"/>
<path d="M96 380 L148 368" stroke="#d6a640" stroke-width="10" stroke-linecap="round"/>
<ellipse cx="72" cy="215" rx="22" ry="60" fill="#fff1b0" opacity="0.5" filter="url(#b2)"/>
<path d="M295 330 L355 330 L355 400 Q325 445 295 400Z" fill="#233f78" stroke="#d6a640" stroke-width="6"/>
<circle cx="325" cy="370" r="14" fill="#e2b04a"/>
'''
wrap("honksworth.svg", bg, fig, seed=2)

# 2 Granny Grudgewick — barbarian
bg = sky("s", [(0, "#140808"), (0.5, "#5a1a12"), (1, "#c0552a")]) + \
    strokes(["#3a0e0a", "#8a2a18", "#d86a3a", "#2a0a0a"], 60, 2, B) + \
    '<path d="M0 420 L70 330 L120 380 L190 280 L260 370 L320 310 L400 400 L400 560 L0 560Z" fill="#1c0c0a"/>' + \
    '<path d="M300 20 L280 90 L300 92 L270 170" stroke="#ffe38a" stroke-width="5" fill="none"/>' + \
    '<ellipse cx="200" cy="260" rx="150" ry="170" fill="#ff8a4a" opacity="0.35" filter="url(#b)"/>'
fig = '''
<path d="M150 300 L60 80" stroke="#cfd4da" stroke-width="8" stroke-linecap="round"/>
<path d="M250 300 L340 80" stroke="#cfd4da" stroke-width="8" stroke-linecap="round"/>
<circle cx="150" cy="300" r="11" fill="#b8322a"/><circle cx="250" cy="300" r="11" fill="#b8322a"/>
<path d="M110 560 L135 290 Q200 250 265 290 L295 560Z" fill="#5a3a22"/>
<path d="M150 560 L165 320 Q200 300 235 320 L250 560Z" fill="#6b4a7a"/>
<g fill="#d48ab0" opacity="0.8"><circle cx="185" cy="380" r="6"/><circle cx="220" cy="420" r="6"/><circle cx="190" cy="470" r="6"/><circle cx="225" cy="510" r="6"/></g>
<path d="M120 300 L135 275 L150 300 L165 270 L180 298 L200 268 L220 298 L235 270 L250 300 L265 275 L282 302 Q200 330 120 300Z" fill="#9a7a56"/>
<path d="M140 300 Q120 260 150 300" fill="#e8b896"/>
<path d="M128 300 L150 300 L155 330 L132 332Z" fill="#e8b896"/>
<path d="M250 300 L272 300 L268 332 L246 330Z" fill="#e8b896"/>
<circle cx="200" cy="200" r="44" fill="#e8b896"/>
<path d="M156 196 Q160 150 200 148 Q242 150 244 196 Q236 168 200 164 Q164 168 156 196Z" fill="#c9c6c0"/>
<circle cx="200" cy="142" r="28" fill="#d8d5cf"/><path d="M185 130 Q200 120 215 132" stroke="#a9a6a0" stroke-width="3" fill="none"/>
<circle cx="183" cy="200" r="13" fill="#fff" opacity="0.25" stroke="#2a2a2a" stroke-width="3"/><circle cx="217" cy="200" r="13" fill="#fff" opacity="0.25" stroke="#2a2a2a" stroke-width="3"/>
<path d="M196 200 L204 200" stroke="#2a2a2a" stroke-width="3"/>
<circle cx="184" cy="202" r="3.5" fill="#1a1a1a"/><circle cx="216" cy="202" r="3.5" fill="#1a1a1a"/>
<path d="M168 180 L194 190 M232 180 L206 190" stroke="#8a8680" stroke-width="5" stroke-linecap="round"/>
<path d="M184 228 Q200 220 216 228" stroke="#7a3a2a" stroke-width="4" fill="none" stroke-linecap="round"/>
<path d="M164 210 L176 214 M164 218 L176 222 M224 214 L236 210 M224 222 L236 218" stroke="#2a5ab0" stroke-width="3"/>
<circle cx="315" cy="480" r="36" fill="#b8322a"/>
<path d="M285 470 Q315 450 345 480 M290 492 Q318 470 342 500 M300 452 Q320 490 312 514" stroke="#e05a4a" stroke-width="3" fill="none"/>
<path d="M300 450 Q260 360 250 300" stroke="#e05a4a" stroke-width="3" fill="none"/>
'''
wrap("granny.svg", bg, fig, seed=5)

# 3 Mortimer Gloom — vegetable necromancer
bg = sky("s", [(0, "#040c0b"), (0.6, "#0f2e24"), (1, "#1e4a36")]) + \
    '<circle cx="300" cy="110" r="46" fill="#d8f0c0"/><circle cx="300" cy="110" r="90" fill="#a8e090" opacity="0.4" filter="url(#b)"/>' + \
    strokes(["#123a2c", "#2a6a4a", "#061a14", "#5a9a6a"], 55, 3, B) + \
    '<path d="M20 520 L20 450 Q45 425 70 450 L70 520Z M320 510 L320 455 Q340 435 360 455 L360 510Z M330 470 L350 470 M340 460 L340 490" fill="#08140f" stroke="#08140f"/>' + \
    '<path d="M0 500 Q200 470 400 500 L400 560 L0 560Z" fill="#0a1a12"/>' + \
    '<ellipse cx="200" cy="500" rx="220" ry="40" fill="#9ce08a" opacity="0.25" filter="url(#b)"/>'
fig = '''
<path d="M200 105 Q150 160 145 250 L115 560 L285 560 L255 250 Q250 160 200 105Z" fill="#2b1640"/>
<path d="M200 105 Q175 170 180 250 L165 560 L195 560 L200 250Z" fill="#40225a" opacity="0.7"/>
<path d="M140 560 L150 400 M260 560 L250 400" stroke="#5aff8a" stroke-width="3" opacity="0.5"/>
<ellipse cx="200" cy="190" rx="34" ry="44" fill="#0a0612"/>
<path d="M180 185 Q200 175 220 185 Q222 222 200 230 Q178 222 180 185Z" fill="#c8d4b8"/>
<circle cx="191" cy="196" r="4" fill="#9cff7a"/><circle cx="209" cy="196" r="4" fill="#9cff7a"/>
<circle cx="200" cy="196" r="22" fill="#9cff7a" opacity="0.2" filter="url(#b2)"/>
<path d="M192 216 Q200 211 208 216" stroke="#4a5a40" stroke-width="2.5" fill="none"/>
<path d="M300 540 L304 150" stroke="#5a3a1e" stroke-width="9" stroke-linecap="round"/>
<ellipse cx="304" cy="130" rx="26" ry="24" fill="#efe6f0"/><path d="M280 128 Q304 150 328 128 Q320 154 304 156 Q288 154 280 128Z" fill="#9a4ab0"/>
<path d="M304 108 Q290 70 270 64 M304 108 Q306 66 320 52 M304 108 Q326 80 344 80" stroke="#4aa040" stroke-width="7" stroke-linecap="round" fill="none"/>
<circle cx="304" cy="130" r="50" fill="#9cff7a" opacity="0.3" filter="url(#b)"/>
<circle cx="292" cy="300" r="12" fill="#c8d4b8"/>
<g>
<ellipse cx="60" cy="470" rx="22" ry="20" fill="#efe6f0"/><path d="M38 468 Q60 486 82 468 Q76 490 60 492 Q44 490 38 468Z" fill="#9a4ab0"/><path d="M60 450 L50 425 M60 450 L70 424" stroke="#4aa040" stroke-width="5" stroke-linecap="round"/>
<path d="M50 466 L56 470 M70 466 L64 470 M54 480 Q60 476 66 480" stroke="#2a1a2a" stroke-width="2.5" fill="none"/>
<ellipse cx="100" cy="420" rx="15" ry="14" fill="#efe6f0"/><path d="M85 419 Q100 431 115 419 Q110 434 100 435 Q90 434 85 419Z" fill="#9a4ab0"/><path d="M100 406 L94 390 M100 406 L107 389" stroke="#4aa040" stroke-width="4" stroke-linecap="round"/>
<path d="M93 416 L98 419 M107 416 L102 419" stroke="#2a1a2a" stroke-width="2"/>
<ellipse cx="345" cy="480" rx="18" ry="17" fill="#efe6f0"/><path d="M327 479 Q345 493 363 479 Q357 496 345 497 Q333 496 327 479Z" fill="#9a4ab0"/><path d="M345 463 L338 444 M345 463 L352 443" stroke="#4aa040" stroke-width="5" stroke-linecap="round"/>
<path d="M337 476 L342 479 M353 476 L348 479" stroke="#2a1a2a" stroke-width="2"/>
</g>
'''
wrap("mortimer.svg", bg, fig, seed=8)

# 4 Brenda — mimic bard
bg = sky("s", [(0, "#120406"), (0.7, "#3e0c14"), (1, "#2a1208")]) + \
    strokes(["#6a1420", "#2a0408", "#8a2030"], 40, 4, (0, 0, 400, 400), wr=(14, 34), ln=(10, 30)) + \
    "".join(f'<path d="M{x} 0 Q{x+12} 200 {x} 420" stroke="#5a0e18" stroke-width="18" fill="none" opacity="0.6"/>' for x in range(10, 400, 46)) + \
    '<polygon points="170,0 230,0 370,560 30,560" fill="#ffe7a0" opacity="0.16"/>' + \
    '<path d="M0 470 L400 470 L400 560 L0 560Z" fill="#4a2a14"/>' + \
    "".join(f'<path d="M0 {y} L400 {y}" stroke="#2a160a" stroke-width="3"/>' for y in (495, 525)) + \
    '<ellipse cx="200" cy="300" rx="150" ry="160" fill="#ffd27a" opacity="0.3" filter="url(#b)"/>'
fig = '''
<path d="M120 335 L90 230 Q200 170 300 220 L282 335Z" fill="#5a3218"/>
<path d="M128 330 L104 240 Q200 192 288 232 L274 330Z" fill="#5a0e1a"/>
<path d="M90 230 Q200 170 300 220" stroke="#d4a843" stroke-width="8" fill="none"/>
<path d="M120 335 L132 312 L144 335 L156 310 L168 335 L180 310 L192 335 L204 310 L216 335 L228 310 L240 335 L252 312 L264 335 L276 314 L282 335Z" fill="#f4ecd8"/>
<path d="M200 345 Q250 360 290 420 Q300 450 270 450 Q260 410 210 380Z" fill="#e0607a"/>
<rect x="110" y="340" width="180" height="140" rx="6" fill="#7a4a24"/>
<path d="M110 375 L290 375 M110 410 L290 410 M110 445 L290 445" stroke="#5a3418" stroke-width="3"/>
<rect x="110" y="340" width="180" height="140" rx="6" fill="none" stroke="#d4a843" stroke-width="8"/>
<path d="M150 340 L150 480 M250 340 L250 480" stroke="#d4a843" stroke-width="8"/>
<path d="M120 342 L132 362 L144 342 L156 364 L168 342 L180 364 L192 342 L204 364 L216 342 L228 364 L240 342 L252 364 L264 342 L276 362 L288 342Z" fill="#f4ecd8"/>
<rect x="186" y="398" width="28" height="34" rx="4" fill="#d4a843"/><circle cx="200" cy="412" r="5" fill="#3a2010"/>
<ellipse cx="170" cy="392" rx="13" ry="10" fill="#ffd84a"/><ellipse cx="230" cy="392" rx="13" ry="10" fill="#ffd84a"/>
<rect x="167" y="384" width="5" height="16" rx="2" fill="#1a0a04"/><rect x="227" y="384" width="5" height="16" rx="2" fill="#1a0a04"/>
<path d="M130 480 Q120 510 132 520 M270 480 Q282 512 268 520" stroke="#5a3218" stroke-width="12" stroke-linecap="round" fill="none"/>
<path d="M285 420 Q320 380 330 350" stroke="#e0607a" stroke-width="12" stroke-linecap="round" fill="none"/>
<ellipse cx="335" cy="345" rx="30" ry="40" fill="#b8742a" transform="rotate(30 335 345)"/>
<circle cx="335" cy="345" r="9" fill="#3a1a08"/>
<path d="M350 318 L400 240" stroke="#7a4a1a" stroke-width="10" stroke-linecap="round"/>
<path d="M326 352 L392 246 M332 356 L398 250" stroke="#f4e6c0" stroke-width="1.2"/>
<g fill="#ffd27a"><path d="M70 200 L70 160 L92 154 L92 192" stroke="#ffd27a" stroke-width="4" fill="none"/><circle cx="64" cy="200" r="8"/><circle cx="86" cy="192" r="8"/>
<path d="M290 150 L290 115" stroke="#ffd27a" stroke-width="4"/><circle cx="284" cy="150" r="8"/><path d="M290 115 Q305 122 302 136" stroke="#ffd27a" stroke-width="4" fill="none"/>
<path d="M60 300 L60 270" stroke="#ffd27a" stroke-width="3"/><circle cx="55" cy="300" r="6"/></g>
<g fill="#e8b840"><ellipse cx="90" cy="500" rx="10" ry="4"/><ellipse cx="320" cy="505" rx="10" ry="4"/><ellipse cx="335" cy="498" rx="10" ry="4"/></g>
'''
wrap("brenda.svg", bg, fig, seed=11)

# 5 Glorp — slime cleric
bg = sky("s", [(0, "#a8e8e0"), (0.25, "#2a7a7a"), (1, "#04161a")]) + \
    '<rect x="20" y="60" width="44" height="500" fill="#0a2a2e" opacity="0.8"/><rect x="336" y="60" width="44" height="500" fill="#0a2a2e" opacity="0.8"/>' + \
    "".join(f'<polygon points="200,-20 {x},560 {x+50},560" fill="#e0fff4" opacity="0.08"/>' for x in (60, 170, 280)) + \
    strokes(["#1e5a5a", "#5ab0a8", "#0a3034"], 50, 5, B) + \
    '<path d="M0 500 L400 500 L400 560 L0 560Z" fill="#082224"/>'
fig = '''
<ellipse cx="200" cy="140" rx="54" ry="14" fill="none" stroke="#ffe27a" stroke-width="7"/>
<ellipse cx="200" cy="140" rx="70" ry="24" fill="#ffe27a" opacity="0.35" filter="url(#b2)"/>
<path d="M70 500 Q50 380 110 300 Q150 210 205 205 Q270 210 300 300 Q350 380 330 500 Q200 530 70 500Z" fill="#4ec46a" opacity="0.88"/>
<path d="M70 500 Q200 530 330 500 Q320 460 200 470 Q90 460 70 500Z" fill="#2a8a44" opacity="0.7"/>
<path d="M95 320 Q60 290 70 250 Q90 270 115 300Z M305 320 Q345 290 335 248 Q312 272 288 300Z" fill="#4ec46a" opacity="0.88"/>
<ellipse cx="150" cy="270" rx="28" ry="14" fill="#fff" opacity="0.45" transform="rotate(-30 150 270)"/>
<ellipse cx="275" cy="360" rx="8" ry="30" fill="#fff" opacity="0.25"/>
<circle cx="170" cy="300" r="22" fill="#fff"/><circle cx="235" cy="300" r="22" fill="#fff"/>
<circle cx="174" cy="304" r="10" fill="#111"/><circle cx="231" cy="304" r="10" fill="#111"/>
<circle cx="178" cy="299" r="3" fill="#fff"/><circle cx="235" cy="299" r="3" fill="#fff"/>
<path d="M165 345 Q202 385 240 345 Q202 362 165 345Z" fill="#1a5a2a"/>
<g opacity="0.75"><circle cx="200" cy="430" r="20" fill="#e8b840"/><circle cx="200" cy="430" r="10" fill="#fff4c0"/>
<path d="M120 420 L130 395 L150 398 L150 440 L125 440Z" fill="#6a4020"/>
<path d="M260 420 L300 430 M270 410 L280 440 M285 412 L292 438" stroke="#e8e0d0" stroke-width="3"/>
<circle cx="250" cy="470" r="7" fill="none" stroke="#c0a040" stroke-width="3"/><path d="M256 470 L276 470 M270 470 L270 478" stroke="#c0a040" stroke-width="3"/></g>
<path d="M120 515 Q118 535 126 540 Q134 535 130 515Z M280 515 Q278 532 285 537 Q292 532 290 515Z" fill="#4ec46a" opacity="0.85"/>
'''
wrap("glorp.svg", bg, fig, seed=13)

# 6 Dave — just a guy (rogue)
bg = sky("s", [(0, "#0a0e18"), (0.6, "#1e2a42"), (1, "#141a26")]) + \
    "".join(f'<rect x="{x + (20 if (y//30)%2 else 0)}" y="{y}" width="38" height="24" fill="#2a3450" opacity="0.5"/>' for y in range(0, 480, 30) for x in range(-20, 420, 44)) + \
    '<circle cx="320" cy="90" r="60" fill="#ffcf7a" opacity="0.45" filter="url(#b)"/><rect x="310" y="70" width="20" height="30" rx="3" fill="#ffd98a"/>' + \
    strokes(["#3a4a6a", "#0a0e18", "#5a6a8a"], 45, 6, B) + \
    '<path d="M0 480 L400 480 L400 560 L0 560Z" fill="#10141e"/>'
fig = '''
<path d="M160 400 L150 535 L190 535 L198 420 L210 535 L250 535 L240 400Z" fill="#4a4238"/>
<path d="M140 540 L190 540 L190 528 L150 526Z M208 540 L258 540 L252 526 L210 528Z" fill="#2a1e16"/>
<path d="M140 265 Q200 240 260 265 L268 410 L132 410Z" fill="#b49a6a"/>
<path d="M185 255 L200 300 L215 255Z" fill="#f4f0e8"/>
<path d="M196 268 L204 268 L208 340 L200 350 L192 340Z" fill="#7a1e2a"/>
<path d="M175 262 L192 330 L188 410 M225 262 L208 330 L212 410" stroke="#9a7e50" stroke-width="3" fill="none"/>
<g fill="#5a4a30"><circle cx="186" cy="345" r="3"/><circle cx="186" cy="370" r="3"/><circle cx="186" cy="395" r="3"/></g>
<rect x="222" y="300" width="34" height="22" rx="2" fill="#fff"/><rect x="222" y="300" width="34" height="7" fill="#c0302a"/>
<text x="239" y="318" font-family="Arial" font-size="8" font-weight="700" text-anchor="middle" fill="#222">DAVE</text>
<path d="M140 270 Q110 330 120 380 L145 378 L155 300Z" fill="#a88e5e"/>
<rect x="92" y="350" width="62" height="78" rx="3" fill="#2a5a3a" transform="rotate(-8 123 389)"/>
<path d="M100 360 L146 354" stroke="#d4b060" stroke-width="3" transform="rotate(-8 123 389)"/>
<path d="M260 270 Q300 320 300 380 L275 384 L250 300Z" fill="#a88e5e"/>
<circle cx="288" cy="388" r="13" fill="#e8c09a"/>
<path d="M294 380 L330 330" stroke="#d8dee4" stroke-width="6" stroke-linecap="round"/><path d="M285 392 L300 376" stroke="#3a2a1a" stroke-width="7"/>
<path d="M326 334 L334 324" stroke="#fff" stroke-width="3" opacity="0.9"/>
<rect x="186" y="230" width="28" height="28" fill="#e8c09a"/>
<ellipse cx="200" cy="200" rx="38" ry="44" fill="#e8c09a"/>
<path d="M162 196 Q160 152 202 150 Q240 152 240 190 Q226 168 200 172 L176 170 Q166 180 162 196Z" fill="#5a3a20"/>
<circle cx="185" cy="202" r="11" fill="none" stroke="#2a2a2a" stroke-width="3"/><circle cx="215" cy="202" r="11" fill="none" stroke="#2a2a2a" stroke-width="3"/>
<path d="M196 202 L204 202" stroke="#2a2a2a" stroke-width="3"/>
<circle cx="185" cy="203" r="3" fill="#222"/><circle cx="215" cy="203" r="3" fill="#222"/>
<path d="M190 226 Q202 232 212 226" stroke="#8a4a3a" stroke-width="3" fill="none" stroke-linecap="round"/>
'''
wrap("dave.svg", bg, fig, seed=17)

# 7 Thistle Fizzbang — gnome wizard
bg = sky("s", [(0, "#0c0620"), (0.6, "#2e1658"), (1, "#4a2280")]) + \
    dots(["#fff", "#cfe0ff", "#ffe8a0"], 70, 7, (0, 0, 400, 400)) + \
    strokes(["#5a2aa0", "#1a0a3a", "#8a5ad0"], 50, 7, B) + \
    '<path d="M40 300 Q200 120 360 300" stroke="#b08aff" stroke-width="4" fill="none" opacity="0.35"/>' + \
    '<path d="M0 500 Q200 480 400 500 L400 560 L0 560Z" fill="#160a2a"/>'
conf = random.Random(77)
confetti = "".join(
    f'<rect x="{conf.uniform(250,380):.0f}" y="{conf.uniform(40,200):.0f}" width="9" height="5" fill="{conf.choice(["#ff5a8a","#5ad0ff","#ffe04a","#7aff7a","#ffffff"])}" transform="rotate({conf.uniform(0,180):.0f} {conf.uniform(250,380):.0f} {conf.uniform(40,200):.0f})"/>'
    for _ in range(40))
fig = f'''
<path d="M150 540 L160 400 Q200 370 240 400 L250 540Z" fill="#2a4a9a"/>
<path d="M150 540 L250 540 L250 528 L150 528Z" fill="#1a2a5a"/>
<ellipse cx="170" cy="543" rx="22" ry="9" fill="#5a2a14"/><ellipse cx="232" cy="543" rx="22" ry="9" fill="#5a2a14"/>
<path d="M165 330 Q200 470 235 330 L240 420 Q200 470 160 420Z" fill="#f0eee6"/>
<path d="M162 335 Q200 330 238 335 Q232 460 200 480 Q168 460 162 335Z" fill="#f4f2ec"/>
<ellipse cx="200" cy="310" rx="40" ry="34" fill="#f0c49a"/>
<circle cx="200" cy="322" r="13" fill="#e0706a"/>
<path d="M178 302 Q185 296 192 302 M208 302 Q215 296 222 302" stroke="#2a1a1a" stroke-width="3" fill="none" stroke-linecap="round"/>
<path d="M140 296 Q200 268 260 296 Q262 286 200 270 Q138 286 140 296Z" fill="#1a3a8a"/>
<path d="M150 290 Q170 180 190 110 Q200 60 250 40 Q215 90 225 150 Q232 220 252 290 Q200 274 150 290Z" fill="#2a50b0"/>
<path d="M190 110 Q200 60 250 40 Q222 80 222 120Z" fill="#3a64d0"/>
<g fill="#ffe27a"><path d="M195 200 l4 9 9 1 -7 6 2 9 -8 -5 -8 5 2 -9 -7 -6 9 -1Z"/><path d="M215 150 l3 6 6 1 -5 4 1 6 -5 -3 -5 3 1 -6 -5 -4 6 -1Z"/><circle cx="180" cy="250" r="4"/></g>
<path d="M245 400 Q270 340 275 300" stroke="#2a4a9a" stroke-width="20" stroke-linecap="round" fill="none"/>
<circle cx="276" cy="296" r="11" fill="#f0c49a"/>
<path d="M276 296 L300 200" stroke="#6a3a1a" stroke-width="6" stroke-linecap="round"/>
<circle cx="305" cy="180" r="38" fill="#ff8a2a" opacity="0.8" filter="url(#b2)"/>
<path d="M300 200 Q270 170 285 130 Q295 160 305 150 Q300 120 320 100 Q318 140 300 200Z" fill="#ff6a1a"/>
<path d="M300 200 Q284 175 293 150 Q300 168 306 162 Q306 145 314 135 Q314 170 300 200Z" fill="#ffd04a"/>
{confetti}
'''
wrap("thistle.svg", bg, fig, seed=19)

# 8 Lady Crumbsworth — baguette fighter
bg = sky("s", [(0, "#2a0e22"), (0.45, "#9a3a2a"), (0.75, "#f0a050"), (1, "#3a1e14")]) + \
    '<circle cx="300" cy="330" r="50" fill="#ffd58a" opacity="0.9"/>' + \
    strokes(["#c05a3a", "#5a1a2a", "#f0b060"], 45, 8, (0, 0, 400, 380)) + \
    '<path d="M0 380 Q100 330 220 370 Q320 400 400 360 L400 560 L0 560Z" fill="#3a1a1a"/>' + \
    "".join(f'<path d="M{x} 560 L{200+(x-200)*0.3:.0f} 380" stroke="#5a2a22" stroke-width="6" opacity="0.7"/>' for x in range(-100, 520, 60))
fig = '''
<path d="M170 470 L150 540 M215 470 L240 540" stroke="#3a2a40" stroke-width="18" stroke-linecap="round"/>
<ellipse cx="140" cy="543" rx="24" ry="10" fill="#e8b48a"/><ellipse cx="250" cy="543" rx="24" ry="10" fill="#e8b48a"/>
<path d="M124 540 L118 532 M134 536 L130 528 M258 536 L262 528 M266 540 L272 534" stroke="#6a3a1a" stroke-width="2"/>
<path d="M140 480 Q150 380 175 330 L230 330 Q250 380 260 480Z" fill="#8a2a3a"/>
<path d="M165 340 Q200 320 235 340 L240 420 L160 420Z" fill="#1e6a6a"/>
<g fill="#e8c050"><circle cx="200" cy="350" r="4"/><circle cx="200" cy="372" r="4"/><circle cx="200" cy="394" r="4"/></g>
<path d="M235 345 Q280 330 305 300" stroke="#1e6a6a" stroke-width="18" stroke-linecap="round" fill="none"/>
<circle cx="310" cy="296" r="11" fill="#e8b48a"/>
<path d="M300 306 L395 150" stroke="#c8863a" stroke-width="22" stroke-linecap="round"/>
<path d="M320 270 L332 262 M336 244 L348 236 M352 218 L364 210 M368 192 L380 184" stroke="#f0d090" stroke-width="4" stroke-linecap="round"/>
<path d="M305 300 L392 156" stroke="#a0602a" stroke-width="4" opacity="0.5"/>
<g fill="#e8b060"><circle cx="370" cy="130" r="3"/><circle cx="385" cy="120" r="2.5"/><circle cx="355" cy="140" r="2"/><circle cx="390" cy="140" r="2"/></g>
<path d="M165 345 Q135 380 155 410" stroke="#1e6a6a" stroke-width="16" stroke-linecap="round" fill="none"/>
<circle cx="200" cy="270" r="42" fill="#e8b48a"/>
<path d="M150 280 Q140 220 180 210 Q200 200 225 210 Q265 220 252 285 Q250 250 232 238 Q200 226 168 240 Q152 255 150 280Z" fill="#a0401a"/>
<g fill="#b8501e"><circle cx="152" cy="282" r="12"/><circle cx="248" cy="284" r="12"/><circle cx="158" cy="302" r="10"/><circle cx="244" cy="304" r="10"/></g>
<circle cx="186" cy="275" r="4" fill="#2a1a1a"/><circle cx="214" cy="275" r="4" fill="#2a1a1a"/>
<path d="M178 264 L192 268 M222 264 L208 268" stroke="#6a2a10" stroke-width="3" stroke-linecap="round"/>
<path d="M190 293 Q200 300 212 292" stroke="#8a2a2a" stroke-width="3" fill="none" stroke-linecap="round"/>
<ellipse cx="200" cy="222" rx="78" ry="16" fill="#6a1a2a"/>
<path d="M160 222 Q165 180 205 178 Q240 182 240 222Z" fill="#7a1e30"/>
<path d="M230 200 Q290 150 320 170 Q280 170 250 210Z" fill="#f4f0ea"/>
'''
wrap("crumbsworth.svg", bg, fig, seed=23)

# 9 Snorri Twobeard — dwarf ranger with Kevin
bg = sky("s", [(0, "#0a1408"), (0.6, "#1e3e1a"), (1, "#122a10")]) + \
    "".join(f'<rect x="{x}" y="0" width="{w}" height="560" fill="#0a1a08" opacity="0.8"/>' for x, w in ((10, 40), (90, 24), (300, 50), (370, 30))) + \
    "".join(f'<polygon points="{x},0 {x+40},0 {x+140},560 {x+60},560" fill="#e8ffb0" opacity="0.08"/>' for x in (120, 220)) + \
    strokes(["#2a5a1e", "#4a8a2a", "#0a1a06", "#8ab04a"], 60, 9, B) + \
    '<path d="M0 500 Q200 480 400 500 L400 560 L0 560Z" fill="#14240c"/>'
fig = '''
<path d="M110 400 Q200 160 290 400" stroke="#6a4020" stroke-width="7" fill="none"/>
<path d="M115 400 L285 400" stroke="#e8e0c0" stroke-width="1.5"/>
<path d="M130 540 L125 470 L275 470 L270 540Z" fill="#4a3220"/>
<rect x="118" y="530" width="70" height="20" rx="8" fill="#2a1a10"/><rect x="212" y="530" width="70" height="20" rx="8" fill="#2a1a10"/>
<path d="M110 480 Q105 330 200 300 Q295 330 290 480Z" fill="#3a5a2a"/>
<rect x="110" y="440" width="180" height="16" fill="#5a3418"/><rect x="188" y="436" width="24" height="24" rx="3" fill="#d4a843"/>
<path d="M300 300 L320 180 M312 300 L338 186 M290 300 L302 182" stroke="#8a6a3a" stroke-width="4"/>
<path d="M316 176 l-6 12 12 0Z M334 182 l-6 12 12 0Z M298 178 l-6 12 12 0Z" fill="#c0c8d0"/>
<circle cx="200" cy="250" r="46" fill="#e8b08a"/>
<path d="M150 250 Q140 190 200 186 Q260 190 250 250 Q240 214 200 212 Q160 214 150 250Z" fill="#3a5a2a"/>
<path d="M162 236 L192 246 M238 236 L208 246" stroke="#d06a20" stroke-width="10" stroke-linecap="round"/>
<circle cx="184" cy="254" r="4" fill="#1a1a1a"/><circle cx="216" cy="254" r="4" fill="#1a1a1a"/>
<ellipse cx="200" cy="270" rx="12" ry="10" fill="#d0907a"/>
<path d="M155 270 Q160 300 175 330 Q165 420 150 470 Q180 440 190 360 L200 300 L210 360 Q220 440 250 470 Q235 420 225 330 Q240 300 245 270 Q220 300 200 296 Q180 300 155 270Z" fill="#d06a20"/>
<path d="M162 380 Q172 384 180 380 M158 420 Q166 424 174 420 M222 380 Q230 384 238 380 M226 420 Q234 424 242 420" stroke="#e8c050" stroke-width="5" stroke-linecap="round"/>
<path d="M260 380 Q300 330 290 280" stroke="#3a5a2a" stroke-width="22" stroke-linecap="round" fill="none"/>
<circle cx="290" cy="272" r="14" fill="#e8b08a"/>
<ellipse cx="295" cy="240" rx="30" ry="24" fill="#8a8a88"/>
<ellipse cx="288" cy="232" rx="14" ry="8" fill="#b0b0ac" opacity="0.6"/>
<circle cx="285" cy="238" r="8" fill="#fff"/><circle cx="305" cy="238" r="8" fill="#fff"/>
<circle cx="287" cy="241" r="4" fill="#111"/><circle cx="302" cy="235" r="4" fill="#111"/>
<path d="M296 196 Q290 186 296 184 Q302 182 302 190 Q302 182 308 184 Q314 186 308 196 L302 204Z" fill="#e0505a"/>
'''
wrap("snorri.svg", bg, fig, seed=29)

# 10 Clank — haunted armour afraid of ghosts
bg = sky("s", [(0, "#04060c"), (0.6, "#141e36"), (1, "#0a0e18")]) + \
    '<path d="M40 380 L40 160 Q80 100 120 160 L120 380Z M280 380 L280 160 Q320 100 360 160 L360 380Z" fill="#3a5a9a" opacity="0.55"/>' + \
    '<path d="M80 140 L80 380 M40 260 L120 260 M320 140 L320 380 M280 260 L360 260" stroke="#0a0e18" stroke-width="5"/>' + \
    strokes(["#1e2a4a", "#3a4a7a", "#05070d"], 50, 10, B) + \
    '<path d="M0 470 L400 470 L400 560 L0 560Z" fill="#0c1020"/>'
fig = '''
<path d="M60 160 Q50 110 80 100 Q110 110 100 160 Q95 175 88 165 Q82 180 75 165 Q68 178 60 160Z" fill="#dff0ff" opacity="0.5"/>
<circle cx="74" cy="125" r="4" fill="#0a0e18"/><circle cx="88" cy="125" r="4" fill="#0a0e18"/><ellipse cx="81" cy="140" rx="5" ry="7" fill="#0a0e18"/>
<path d="M320 120 Q312 80 338 72 Q362 80 356 120 Q352 132 346 124 Q340 136 334 124 Q328 134 320 120Z" fill="#dff0ff" opacity="0.4"/>
<circle cx="332" cy="98" r="3" fill="#0a0e18"/><circle cx="344" cy="98" r="3" fill="#0a0e18"/>
<path d="M175 430 L160 535 M225 430 L240 535" stroke="#7a8494" stroke-width="30" stroke-linecap="round"/>
<path d="M190 470 L210 470" stroke="#5a6474" stroke-width="10"/>
<ellipse cx="200" cy="470" rx="16" ry="14" fill="#a0aab8"/>
<path d="M140 540 L180 540 L178 520 L150 520Z M220 540 L262 540 L250 520 L222 520Z" fill="#5a6474"/>
<path d="M140 280 Q200 255 260 280 L250 440 L150 440Z" fill="#8a94a4"/>
<path d="M160 290 Q200 275 230 290 L225 360 Q200 350 165 360Z" fill="#d0d8e2" opacity="0.6"/>
<path d="M150 400 L250 400" stroke="#5a6474" stroke-width="6"/>
<ellipse cx="130" cy="285" rx="34" ry="24" fill="#9aa4b4"/><ellipse cx="270" cy="285" rx="34" ry="24" fill="#9aa4b4"/>
<path d="M125 300 Q120 360 170 380 M275 300 Q280 360 230 380" stroke="#7a8494" stroke-width="22" stroke-linecap="round" fill="none"/>
<circle cx="182" cy="384" r="16" fill="#6a7484"/><circle cx="218" cy="384" r="16" fill="#6a7484"/>
<rect x="192" y="330" width="16" height="44" rx="3" fill="#f0e8d0"/>
<path d="M200 330 Q190 312 200 296 Q210 312 200 330Z" fill="#ffc04a"/>
<circle cx="200" cy="318" r="40" fill="#ffc04a" opacity="0.35" filter="url(#b)"/>
<path d="M160 260 L160 190 Q160 150 200 150 Q240 150 240 190 L240 260 Q200 272 160 260Z" fill="#9aa4b4"/>
<path d="M170 200 Q200 192 230 200" stroke="#d0d8e2" stroke-width="4" fill="none" opacity="0.8"/>
<rect x="168" y="210" width="64" height="16" rx="4" fill="#05070d"/>
<circle cx="186" cy="218" r="7" fill="#7af0ff"/><circle cx="214" cy="218" r="7" fill="#7af0ff"/>
<circle cx="200" cy="218" r="26" fill="#7af0ff" opacity="0.3" filter="url(#b2)"/>
<path d="M200 150 Q180 110 205 90 Q200 120 222 128" stroke="#b3261e" stroke-width="10" stroke-linecap="round" fill="none"/>
<path d="M118 240 Q108 260 118 280 M282 240 Q292 260 282 280 M100 330 Q92 350 102 370 M300 330 Q308 350 298 370" stroke="#cfe0ff" stroke-width="3" fill="none" opacity="0.7"/>
<path d="M248 196 Q244 206 248 210 Q252 206 248 196Z M152 230 Q148 240 152 244 Q156 240 152 230Z" fill="#9ad8ff"/>
'''
wrap("clank.svg", bg, fig, seed=31)

# ---------- Backgrounds (1600x900) ----------
W, H = 1600, 900
BB = (0, 0, W, H)

# Pub
bg = sky("s", [(0, "#1a0e08"), (0.6, "#3a2212"), (1, "#24140a")], W, H) + \
    strokes(["#5a3a1e", "#2a160a", "#7a4e26", "#1a0c06"], 160, 11, BB, wr=(10, 40), ln=(80, 300)) + \
    "".join(f'<rect x="0" y="{y}" width="{W}" height="26" fill="#1a0c06"/>' for y in (80, 300)) + \
    "".join(f'<rect x="{x}" y="0" width="30" height="640" fill="#1e1008"/>' for x in (120, 560, 980)) + \
    '<ellipse cx="1330" cy="560" rx="380" ry="320" fill="#ff8a30" opacity="0.45" filter="url(#b)"/>' + \
    '<path d="M1170 640 L1170 380 Q1330 290 1490 380 L1490 640Z" fill="#4a4440"/><path d="M1220 640 L1220 420 Q1330 360 1440 420 L1440 640Z" fill="#140806"/>' + \
    '<path d="M1250 640 Q1270 560 1300 600 Q1310 520 1340 580 Q1360 500 1380 590 Q1400 550 1410 640Z" fill="#ff7a1a"/><path d="M1280 640 Q1300 590 1320 610 Q1340 560 1360 620 Q1380 600 1390 640Z" fill="#ffd04a"/>' + \
    "".join(f'<circle cx="{x}" cy="190" r="40" fill="#ffc060" opacity="0.5" filter="url(#b)"/><rect x="{x-12}" y="170" width="24" height="34" rx="4" fill="#ffd98a"/><path d="M{x} 106 L{x} 170" stroke="#140806" stroke-width="3"/>' for x in (320, 760, 1180)) + \
    '<rect x="0" y="560" width="780" height="80" fill="#4a2a14"/><rect x="0" y="550" width="800" height="16" fill="#6a3e1e"/><rect x="0" y="640" width="780" height="160" fill="#2a160a"/>' + \
    "".join(f'<rect x="{x}" y="{y}" width="22" height="50" rx="5" fill="{c}" opacity="0.85"/>' for x, y, c in ((60, 480, "#3a6a3a"), (100, 470, "#7a2a1a"), (140, 484, "#c08a2a"), (420, 476, "#3a4a7a"), (460, 480, "#7a2a1a"))) + \
    '<rect x="40" y="532" width="500" height="10" fill="#2a160a"/>' + \
    '<path d="M0 800 L1600 800 L1600 900 L0 900Z" fill="#140a04"/>' + \
    "".join(f'<ellipse cx="{x}" cy="{y}" rx="60" ry="72" fill="#5a3218"/><path d="M{x-60} {y-20} L{x+60} {y-20} M{x-60} {y+24} L{x+60} {y+24}" stroke="#2a160a" stroke-width="6"/>' for x, y in ((880, 720), (1000, 740)))
fig = '''
<g fill="#0c0604">
<path d="M380 800 L395 640 Q380 600 400 560 Q430 520 470 540 Q500 520 520 470 L545 480 Q530 540 505 575 L520 640 L540 800 L500 800 L470 680 L440 800Z"/>
<circle cx="440" cy="520" r="34"/>
<path d="M640 800 L650 650 Q640 600 670 580 L700 560 Q740 570 750 610 L760 660 L800 610 L815 625 L770 700 L770 800 L730 800 L712 710 L690 800Z"/>
<circle cx="705" cy="530" r="38"/>
<path d="M1040 800 L1060 620 Q1080 580 1110 590 Q1150 610 1140 660 L1160 800Z"/><circle cx="1100" cy="555" r="30"/>
<path d="M200 800 L220 660 Q215 620 250 610 Q290 615 290 660 L300 800Z"/><circle cx="252" cy="580" r="30"/>
</g>
<g transform="rotate(-25 600 300)"><rect x="560" y="260" width="90" height="16" fill="#2a160a"/><rect x="565" y="276" width="10" height="70" fill="#2a160a"/><rect x="635" y="276" width="10" height="70" fill="#2a160a"/><rect x="560" y="200" width="10" height="60" fill="#2a160a"/><rect x="640" y="200" width="10" height="60" fill="#2a160a"/></g>
<g transform="rotate(30 900 380)"><rect x="880" y="360" width="40" height="52" rx="6" fill="#b8822a"/><ellipse cx="900" cy="358" rx="24" ry="10" fill="#f4ecd8"/></g>
<path d="M900 350 Q940 300 990 330" stroke="#f4ecd8" stroke-width="8" fill="none" stroke-linecap="round" opacity="0.8"/>
<g transform="rotate(-40 330 380)"><rect x="315" y="360" width="34" height="44" rx="5" fill="#b8822a"/><ellipse cx="332" cy="358" rx="20" ry="8" fill="#f4ecd8"/></g>
'''
wrap("pub.svg", bg, fig, W, H, seed=37)

# Castle Grimspire at dusk
bg = sky("s", [(0, "#140a26"), (0.45, "#4e2244"), (0.75, "#c0603a"), (1, "#2a1420")], W, H) + \
    '<circle cx="1280" cy="170" r="70" fill="#f4e2c0"/><circle cx="1280" cy="170" r="150" fill="#f0c8a0" opacity="0.4" filter="url(#b)"/>' + \
    strokes(["#6a2a54", "#e08a4a", "#2a1430", "#a0406a"], 140, 12, (0, 0, W, 600), wr=(10, 40), ln=(100, 320)) + \
    '<path d="M0 640 L180 520 L320 600 L480 500 L620 580 L780 470 L960 570 L1120 490 L1300 590 L1460 520 L1600 580 L1600 900 L0 900Z" fill="#2a1428" opacity="0.8"/>'
fig = '''
<path d="M420 900 L560 600 L640 560 L960 560 L1060 620 L1200 900Z" fill="#140a14"/>
<g fill="#1e1220">
<rect x="620" y="300" width="360" height="280"/>
<rect x="560" y="340" width="70" height="240"/><path d="M552 340 L595 250 L638 340Z"/>
<rect x="970" y="320" width="80" height="260"/><path d="M962 320 L1010 220 L1058 320Z"/>
<rect x="740" y="120" width="120" height="200"/><path d="M730 120 L800 -20 L870 120Z"/>
<rect x="650" y="230" width="60" height="80"/><path d="M644 230 L680 170 L716 230Z"/>
<rect x="890" y="200" width="60" height="110"/><path d="M884 200 L920 130 L956 200Z"/>
</g>
<g fill="#1e1220">''' + "".join(f'<rect x="{x}" y="286" width="22" height="18"/>' for x in range(620, 980, 40)) + '''</g>
<path d="M800 -20 L800 -70" stroke="#1e1220" stroke-width="4"/><path d="M800 -70 L840 -58 L800 -46Z" fill="#a02a2a"/>
<g fill="#ffcf6a">''' + "".join(f'<rect x="{x}" y="{y}" width="10" height="16" rx="5"/>' for x, y in ((785, 170), (810, 170), (790, 240), (590, 400), (1005, 380), (680, 380), (740, 420), (880, 400), (920, 460), (915, 240), (672, 260))) + '''</g>
<g fill="#ffcf6a" opacity="0.4" filter="url(#b2)"><circle cx="797" cy="178" r="22"/><circle cx="1010" cy="388" r="18"/></g>
<path d="M760 580 L840 580 L840 470 Q800 440 760 470Z" fill="#0a0408"/>
<path d="M760 470 L840 470 L850 440 L750 440Z" fill="#3a2214"/>
<path d="M0 760 Q800 720 1600 760 L1600 900 L0 900Z" fill="#1a1a34"/>
<path d="M200 790 L500 790 M900 800 L1300 800 M600 820 L800 820" stroke="#f0a070" stroke-width="3" opacity="0.5"/>
<g stroke="#0a0408" stroke-width="4" fill="none"><path d="M300 200 q12 -10 24 0 q12 -10 24 0"/><path d="M380 260 q10 -8 20 0 q10 -8 20 0"/><path d="M1100 280 q12 -10 24 0 q12 -10 24 0"/></g>
'''
wrap("castle.svg", bg, fig, W, H, seed=41)

# Castle summit, night
bg = sky("s", [(0, "#04060e"), (0.6, "#16224a"), (1, "#2a2050")], W, H) + \
    dots(["#fff", "#cfe0ff"], 160, 13, (0, 0, W, 600)) + \
    '<circle cx="800" cy="330" r="230" fill="#eef0e0"/><circle cx="800" cy="330" r="330" fill="#c0d0ff" opacity="0.35" filter="url(#b)"/>' + \
    '<circle cx="730" cy="280" r="40" fill="#d8dccc" opacity="0.6"/><circle cx="870" cy="400" r="28" fill="#d8dccc" opacity="0.6"/>' + \
    strokes(["#2a3a6a", "#0a0e20", "#4a5a9a"], 100, 14, (0, 0, W, 700), wr=(10, 30), ln=(100, 300), op=(0.08, 0.2))
fig = '''
<path d="M0 700 L1600 700 L1600 900 L0 900Z" fill="#0c0a14"/>
<g fill="#0c0a14">''' + "".join(f'<rect x="{x}" y="640" width="70" height="70"/>' for x in range(0, 1600, 130)) + '''</g>
<rect x="740" y="560" width="120" height="140" fill="#16121e"/>
<path d="M760 470 Q800 450 840 470 L832 560 L768 560Z" fill="#e0a830"/>
<path d="M760 470 Q800 490 840 470" stroke="#fff0a0" stroke-width="5" fill="none"/>
<path d="M840 490 Q880 500 870 530 Q860 550 834 540" stroke="#e0a830" stroke-width="10" fill="none"/>
<circle cx="800" cy="500" r="110" fill="#ffd060" opacity="0.4" filter="url(#b)"/>
<g fill="#0c0a14">
<path d="M950 560 Q990 500 1060 520 Q1100 470 1140 490 Q1120 500 1112 520 Q1150 560 1120 600 L960 600Z"/>
<path d="M1030 520 L1060 430 L1080 500 L1110 440 L1105 520Z"/>
<circle cx="1135" cy="487" r="4" fill="#ff7a2a"/>
<path d="M960 590 Q900 600 920 630 Q940 640 960 620"/>
</g>
<g fill="#0c0a14"><path d="M300 700 L320 560 Q340 520 370 540 L390 700Z"/><circle cx="350" cy="520" r="26"/><path d="M1300 700 L1310 580 Q1330 545 1360 560 L1380 700Z"/><circle cx="1340" cy="540" r="24"/></g>
'''
wrap("summit.svg", bg, fig, W, H, seed=43)

print(sorted(os.listdir(OUT)))
