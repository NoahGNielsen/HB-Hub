"""Draws the captions and the logo of the trailer for Growth out of hand, as see-through pictures that are laid over the shots.

    python titles.py [--size 1920x1080] [--out DIR]    all of them, as caption-NAME-1920x1080.png, logo-..., wishlist-... and corner-...
    python titles.py --over DIR                        also puts them on the stills in DIR (record.py still ...), as DIR/with-captions/SHOT.jpg

The words are in CAPTIONS, and SHOTS says which of them each shot has. The letters are the game's own font (Raleway) in cream with a thick dark edge, as
the logo has, so they can be read over any crop, by day and by night. Wide pictures have them at the bottom. Tall ones have them in the middle third,
away from the buttons YouTube puts over a Short. The logo is the game's file as it is.

Uses the Brave from record.py, so don't run them at the same time.
"""
import argparse, base64, io
from pathlib import Path

from record import SRC, Brave, set_size # it also finds the packages in %LOCALAPPDATA%/farm-trailer/py
from PIL import Image

CAPTIONS = {
    'big': 'This got a little out of hand.',
    'nine': 'It started with nine tiles.',
    'grow': 'Grow it.',
    'drones': 'Let the drones do the work.',
    'sell': 'Sell it. Ship it. Bake it into pie.',
    'lab': 'Make crops nobody asked for.',
    'got-out': 'One of them got out.',
    'how-big': 'How big can it get?',
    'lab-night': 'Something got out of the lab.', # where the 30 seconds open with the sprout
}
SHOTS = {
    'big': 'big', 'nine': 'nine', 'grow4': 'grow', 'grow6': 'grow', 'grow9': 'grow', 'grow12': 'grow', 'drone1': 'drones', 'drone3': 'drones', 'drone10': 'drones',
    'giant': 'sell', 'golden': 'sell', 'mole': 'sell', 'truck': 'sell', 'pie': 'sell', 'lab': 'lab', 'strain': 'lab', 'sprout': 'got-out', 'vines': 'got-out', 'out': 'how-big',
}


def data(path, kind):
    return f'data:{kind};base64,{base64.b64encode(path.read_bytes()).decode()}'


def page(size, body):
    tall = size[1] > size[0]
    return f"""<!DOCTYPE html><meta charset="utf-8"><style>
        @font-face {{ font-family: Raleway; font-weight: 900; src: url({data(SRC / 'assets/fonts/raleway-latin-900-normal.woff2', 'font/woff2')}); }}
        html, body {{ margin: 0; height: 100%; overflow: hidden; background: transparent; }}
        body {{ font: 900 {104 if tall else 92}px/1.12 Raleway; color: #fff4d9; text-align: center; font-variant-numeric: lining-nums; }}
        p {{ margin: 0; -webkit-text-stroke: 20px #2e1b0e; paint-order: stroke fill; stroke-linejoin: round; filter: drop-shadow(0 5px 0 #2e1b0e); text-wrap: balance; }}
        .caption {{ position: absolute; left: 70px; right: {150 if tall else 70}px; {'top: 40%' if tall else f'bottom: 64px'}; }}
        .end {{ position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 34px;
            background: radial-gradient(closest-side, rgb(16 34 20 / 0.62), rgb(16 34 20 / 0.42) 60%, rgb(16 34 20 / 0.12)); }}
        .end img {{ width: {940 if tall else 1160}px; }}
        .corner {{ position: absolute; left: 44px; top: {180 if tall else 36}px; width: 300px; }}
    </style>{body}"""


def draw(brave, size, body):
    set_size(brave, size, 1)
    brave.send('Emulation.setDefaultBackgroundColorOverride', color={'r': 0, 'g': 0, 'b': 0, 'a': 0})
    frame = brave.send('Page.getFrameTree')['frameTree']['frame']['id']
    brave.send('Page.setDocumentContent', frameId=frame, html=page(size, body))
    brave.run('Promise.all([document.fonts.load("900 20px Raleway"), ...[...document.images].map((one) => one.decode())]).then(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))))')
    return Image.open(io.BytesIO(brave.picture())).convert('RGBA')


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--size', default='1920x1080', type=lambda text: tuple(map(int, text.split('x'))))
    parser.add_argument('--out', default=Path.home() / 'Videos/growth-out-of-hand-trailer/work', type=Path)
    parser.add_argument('--over', type=Path)
    args = parser.parse_args()
    args.out.mkdir(parents=True, exist_ok=True)
    logo = f'<img src="{data(SRC / "assets/images/games/growthOutOfHandLogo.svg", "image/svg+xml")}" alt="">'
    bodies = {f'caption-{name}': f'<p class="caption">{text}</p>' for name, text in CAPTIONS.items()}
    bodies['logo'] = f'<div class="end">{logo}</div>'
    bodies['wishlist'] = f'<div class="end">{logo}<p>Wishlist on Steam</p></div>'
    bodies['corner'] = logo.replace('<img', '<img class="corner"')
    wide = 'x'.join(map(str, args.size))
    brave = Brave('1', args.size)
    try:
        brave.send('Page.enable')
        pictures = {name: draw(brave, args.size, body) for name, body in bodies.items()}
    finally:
        brave.close()
    for name, picture in pictures.items():
        picture.save(args.out / f'{name}-{wide}.png')
    print(f'{len(pictures)} pictures in {args.out}')
    if args.over:
        to = args.over / 'with-captions'
        to.mkdir(exist_ok=True)
        for still in args.over.glob(f'*-{wide}.png'):
            shot = still.name.removesuffix(f'-{wide}.png')
            over = pictures['logo'] if shot == 'end' else pictures[f'caption-{SHOTS[shot]}'] if shot in SHOTS else None
            picture = Image.open(still).convert('RGBA')
            if over:
                picture = Image.alpha_composite(picture, over)
            picture.convert('RGB').save(to / f'{shot}.jpg', quality=88)
        print(f'the stills with their captions are in {to}')


if __name__ == '__main__':
    main()
