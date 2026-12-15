// Ore Mining Inc.'s 3D asteroid: draws the rock as cartoon vector shapes on a canvas, at the screen's full sharpness.
// Only how it looks: nothing here is part of the game's rules, saved or sent anywhere. spaceOreMiner.js uses it (see
// "The 3D asteroid" there) when the settings' Effects choice is Auto, Normal or Quality (effects.js); with Performance,
// Maximum performance or no graphics card the page keeps the classic CSS asteroid instead.
//
// window.hbHubMinerRock has:
//   STEPS                the usual asteroid's colour steps: [power of ten of the run's ore, name, light, mid, dark, glow]
//   stepAt(ore)          which step the run's ore is at (an index into STEPS)
//   powerOf(ore)         the whole power of ten of an amount (0 under 10)
//   crackOf(ore)         how far the cracks have grown towards the next power of ten, 0 to 1, linear in ore
//   heatOf(crack)        how much the cracks glow (the last 30 %)
//   glintOf(step)        how bright the ore veins are (from Gold on)
//   palette(light, mid, dark, glow, ore)   a palette from CSS colours, for drawRock()
//   makeRock(seed)       one asteroid, its shape, craters, cracks and veins all from the seed, as points on a sphere
//   rotation(angle)      the matrix it's turned with (around a tilted axis)
//   drawRock(canvas, rock, {M, pal, crack, heat, glint, time, still, picture, ratio, shadows})
//   pick(rock, M, dx, dy, size)               where a click lands on the rock, as a point on its sphere, or null
//   dig(rock, point, time)                    a hole there (or the one there deeper)
//   shatter(canvas, pal, ratio)               the picture cut into pieces for the break: [{el, x, y, w, h, mx, my, inner}]
//   ratio()              the devicePixelRatio to size the canvases with
// Everything about the rock is a point on a unit sphere, turned by a rotation matrix and drawn flat (orthographic), so
// the craters and cracks go round the back as it turns. The shading is soft cartoon bands made once per size.
(() => {
    const TAU = Math.PI * 2;

    // [power, name, light, mid, dark, glow]: every 3 powers up to 1e27, then every 10 up to 1e300
    const STEPS = [
        [0, 'Grey Rock', '#b4b4b8', '#86868c', '#3c3c44', 'rgba(160,170,200,.08)'],
        [3, 'Iron', '#d9c2ad', '#94735c', '#43302a', 'rgba(200,140,110,.1)'],
        [6, 'Copper', '#ffcfa6', '#cf7442', '#5e2c16', 'rgba(230,120,60,.2)'],
        [9, 'Bronze', '#f6deae', '#b08542', '#4e3416', 'rgba(220,170,90,.18)'],
        [12, 'Silver', '#ffffff', '#c4cad3', '#55607a', 'rgba(220,230,245,.22)'],
        [15, 'Gold', '#fff3b8', '#e8b83e', '#80541a', 'rgba(245,197,66,.3)'],
        [18, 'Platinum', '#f6fcff', '#d6e1ea', '#6d8298', 'rgba(210,235,255,.32)'],
        [21, 'Jade', '#dcffea', '#58c48d', '#17573e', 'rgba(90,220,150,.3)'],
        [24, 'Emerald', '#ccffdc', '#27b062', '#083e22', 'rgba(40,220,110,.38)'],
        [27, 'Sapphire', '#d8e8ff', '#3a6ce0', '#10205e', 'rgba(60,120,255,.4)'],
        [30, 'Ruby', '#ffd3d9', '#d82a48', '#500818', 'rgba(255,40,80,.4)'],
        [40, 'Amethyst', '#f4dfff', '#aa64ec', '#381462', 'rgba(180,110,255,.42)'],
        [50, 'Opal', '#ffffff', '#cdeaf2', '#8a7fb8', 'rgba(255,190,240,.42)'],
        [60, 'Crystal', '#e8fcff', '#76d6f4', '#2c5e92', 'rgba(139,233,255,.42)'],
        [70, 'Alien Core', '#f2ffd4', '#84f052', '#3f1c70', 'rgba(124,240,74,.5)'],
        [80, 'Molten', '#ffd5a4', '#e45a32', '#5e140a', 'rgba(255,90,40,.45)'],
        [90, 'Plasma', '#fff2ff', '#ff58da', '#4e0c6e', 'rgba(255,80,220,.5)'],
        [100, 'Solar', '#fffbe2', '#ffb42a', '#a42c04', 'rgba(255,190,40,.6)'],
        [110, 'Neutron', '#ffffff', '#c2daff', '#3e529e', 'rgba(200,225,255,.6)'],
        [120, 'Pulsar', '#e2fbff', '#3ce2ff', '#08346e', 'rgba(60,230,255,.6)'],
        [130, 'Quasar', '#ffffff', '#ffe474', '#5e2ed4', 'rgba(255,240,140,.7)'],
        [140, 'Black Hole Core', '#7a6cff', '#2e1e50', '#060312', 'rgba(255,120,60,.55)'],
        [150, 'Nebula Heart', '#fff2fb', '#ff76ca', '#3e60ff', 'rgba(255,130,220,.6)'],
        [160, 'Aurora', '#e8fff5', '#42f0b4', '#3e1e8e', 'rgba(80,255,190,.5)'],
        [170, 'Comet Ice', '#ffffff', '#b0eeff', '#2e6e8e', 'rgba(190,245,255,.5)'],
        [180, 'Starlight', '#ffffff', '#fff5cc', '#9e8e5e', 'rgba(255,250,210,.7)'],
        [190, 'Supernova', '#ffffff', '#ff9040', '#8e0e3e', 'rgba(255,150,80,.75)'],
        [200, 'Dark Matter', '#9a88ff', '#3e2e6e', '#080414', 'rgba(140,110,255,.5)'],
        [210, 'Antimatter', '#ffe2f2', '#ff4290', '#1e0c2e', 'rgba(255,60,140,.55)'],
        [220, 'Strange Matter', '#e8ffe2', '#a2ff44', '#1e3e0e', 'rgba(160,255,70,.55)'],
        [230, 'Void', '#8a8ab2', '#2e2e46', '#06060e', 'rgba(120,120,200,.35)'],
        [240, 'Eclipse', '#fff5d4', '#34343c', '#06060a', 'rgba(255,220,140,.7)'],
        [250, 'Cosmic String', '#ffffff', '#c6a8ff', '#2e0e5e', 'rgba(220,190,255,.7)'],
        [260, 'Wormhole', '#d4f5ff', '#4280ff', '#0e0434', 'rgba(80,150,255,.7)'],
        [270, 'Big Crunch', '#ffe2c4', '#ff6232', '#240404', 'rgba(255,90,40,.75)'],
        [280, 'Singularity', '#ffffff', '#f0f0ff', '#5e5eff', 'rgba(255,255,255,.85)'],
        [290, 'Multiverse', '#fff2fb', '#a276ff', '#04a2a2', 'rgba(200,140,255,.8)'],
        [300, 'Infinity', '#ffffff', '#ffe474', '#ff76ca', 'rgba(255,255,255,.9)'],
    ];

    /** The whole power of ten of an amount: 0 under 10. Checked against the number itself, as log10 can be a hair off. */
    const powerOf = (ore) => {
        if (!(ore >= 10)) return 0;
        let p = Math.floor(Math.log10(ore));
        if (Number('1e' + (p + 1)) <= ore) p++;
        else if (Number('1e' + p) > ore) p--;
        return p;
    };
    const stepAt = (ore) => {
        const p = powerOf(ore);
        return STEPS.findLastIndex((step) => p >= step[0]);
    };
    /** From 10^p to 10^(p+1), linear in ore (0 to 1). Under 1 ore, nothing yet. */
    const crackOf = (ore) => {
        if (!(ore >= 1)) return 0;
        const base = Number('1e' + powerOf(ore));
        return Math.min(1, Math.max(0, (ore / base - 1) / 9));
    };
    const heatOf = (crack) => Math.max(0, Math.min(1, (crack - 0.7) / 0.3));
    const glintOf = (step) => (step < 5 ? 0 : Math.min(1, (step - 4) / 8));

    // ---- Colours: CSS strings to [r, g, b, a] (0-255, alpha 0-1) and back. The browser reads them, so any CSS colour
    // works (the skins' registered colours come back from getComputedStyle as rgb()/rgba()).
    const reader = document.createElement('canvas').getContext('2d');
    const parsed = new Map();
    const parse = (str) => {
        let colour = parsed.get(str);
        if (colour) return colour;
        reader.fillStyle = '#000';
        reader.fillStyle = str;
        const s = reader.fillStyle;
        if (s[0] === '#') colour = [parseInt(s.slice(1, 3), 16), parseInt(s.slice(3, 5), 16), parseInt(s.slice(5, 7), 16), 1];
        else {
            const m = s.match(/[\d.]+/g);
            colour = [+m[0], +m[1], +m[2], m[3] === undefined ? 1 : +m[3]];
        }
        if (parsed.size > 400) parsed.clear(); // moving skins give a new colour every frame
        parsed.set(str, colour);
        return colour;
    };
    const css = (c, a = 1) => 'rgba(' + (c[0] | 0) + ',' + (c[1] | 0) + ',' + (c[2] | 0) + ',' + a + ')';
    const mix = (a, b, t) => a.map((v, i) => v + ((b[i] ?? v) - v) * t);
    /** A palette for drawRock(): the rock's colours and the ore inside it */
    const palette = (light, mid, dark, glow, ore) => ({ light: parse(light), mid: parse(mid), dark: parse(dark), glow: parse(glow), ore: parse(ore) });

    // ---- Small maths
    const rng = (seed) => () => {
        seed = (seed + 0x6D2B79F5) | 0;
        let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    const norm = (v) => {
        const l = Math.hypot(v[0], v[1], v[2]);
        return [v[0] / l, v[1] / l, v[2] / l];
    };
    const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    const unit = (r) => {
        const z = r() * 2 - 1, a = r() * TAU, q = Math.sqrt(1 - z * z);
        return [q * Math.cos(a), z, q * Math.sin(a)];
    };
    const smooth = (a, b, x) => {
        const t = x <= a ? 0 : x >= b ? 1 : (x - a) / (b - a);
        return t * t * (3 - 2 * t);
    };
    /** Rotation, object to world, row-major: turned by angle around the axis, which leans TILT towards us */
    const TILT = 0.42;
    const rotation = (angle) => {
        const ca = Math.cos(angle), sa = Math.sin(angle), cb = Math.cos(TILT), sb = Math.sin(TILT);
        return [ca, 0, sa, sb * sa, cb, -sb * ca, -cb * sa, sb, cb * ca];
    };
    const toWorld = (M, o) => [M[0] * o[0] + M[1] * o[1] + M[2] * o[2], M[3] * o[0] + M[4] * o[1] + M[5] * o[2], M[6] * o[0] + M[7] * o[1] + M[8] * o[2]];
    const toObj = (M, w) => [M[0] * w[0] + M[3] * w[1] + M[6] * w[2], M[1] * w[0] + M[4] * w[1] + M[7] * w[2], M[2] * w[0] + M[5] * w[1] + M[8] * w[2]];
    const LX = -0.68, LY = -0.73; // where the sun is, on screen (top left)
    // The rock's radius is the canvas's half-size / SPACE, leaving room round it for the bumps and the rim
    const SPACE = 1.24;

    /** A wobbly path over the sphere, from a point in a direction */
    const walk = (r, p, t, steps, step, jitter) => {
        const pts = [p];
        for (let k = 0; k < steps; k++) {
            const a = (r() - 0.5) * jitter, c = cross(p, t);
            t = norm([t[0] * Math.cos(a) + c[0] * Math.sin(a), t[1] * Math.cos(a) + c[1] * Math.sin(a), t[2] * Math.cos(a) + c[2] * Math.sin(a)]);
            p = norm([p[0] + t[0] * step, p[1] + t[1] * step, p[2] + t[2] * step]);
            const d = dot(t, p);
            t = norm([t[0] - p[0] * d, t[1] - p[1] * d, t[2] - p[2] * d]);
            pts.push(p);
        }
        return pts;
    };
    const tangentAt = (r, p) => {
        const g = unit(r), d = dot(g, p);
        return norm([g[0] - p[0] * d, g[1] - p[1] * d, g[2] - p[2] * d]);
    };

    /**
     * One asteroid, all from a seed: lumps that shape its outline, craters, light patches, cracks (each with the crack
     * level where it starts and ends, so they grow in turn) and ore veins. holes fills up as it's mined (dig()).
     */
    const makeRock = (seed) => {
        const r = rng(seed);
        const lumps = Array.from({ length: 10 }, () => ({ d: unit(r), a: (r() - 0.42) * 0.2, w: 0.45 + r() * 0.45 }));
        const craters = Array.from({ length: 9 + Math.floor(r() * 5) }, () => ({ d: unit(r), rc: 0.08 + r() ** 2 * 0.2 }));
        const patches = Array.from({ length: 7 }, () => ({ d: unit(r), rc: 0.3 + r() * 0.35 }));
        const cracks = [];
        for (let o = 0, n = 8 + Math.floor(r() * 3); o < n; o++) {
            const p = unit(r), from = r() * 0.12;
            for (let b = 0; b < 3; b++) {
                const pts = walk(r, p, tangentAt(r, p), 12 + Math.floor(r() * 8), 0.055, 0.9), to = Math.min(0.95, from + 0.45 + r() * 0.4);
                cracks.push({ pts, from, to, w: 1 });
                for (let s = 0, m = r() < 0.5 ? 1 : 2; s < m; s++) {
                    const k = 3 + Math.floor(r() * (pts.length - 5)), q = pts[k], t0 = norm(pts[k + 1].map((v, i) => v - q[i]));
                    const a = (r() < 0.5 ? -1 : 1) * (0.6 + r() * 0.5), c = cross(q, t0);
                    const t = [t0[0] * Math.cos(a) + c[0] * Math.sin(a), t0[1] * Math.cos(a) + c[1] * Math.sin(a), t0[2] * Math.cos(a) + c[2] * Math.sin(a)];
                    const sf = from + (to - from) * (k / pts.length) + 0.05;
                    cracks.push({ pts: walk(r, q, t, 5 + Math.floor(r() * 5), 0.05, 0.8), from: sf, to: Math.min(1, sf + 0.25 + r() * 0.2), w: 0.65 });
                }
            }
        }
        const veins = Array.from({ length: 4 }, () => {
            const p = unit(r);
            return walk(r, p, tangentAt(r, p), 26, 0.06, 0.35);
        });
        return { lumps, craters, patches, cracks, veins, holes: [] };
    };
    const holeSize = (h) => 0.05 + 0.01 * Math.min(h.n, 6);
    const HOLES = 16; // the most kept on one rock: the oldest is filled in for a new one

    /** How far out the surface is in a direction: the lumps, less any holes dug near the edge */
    const bumpAt = (rock, o) => {
        let b = 1;
        for (const l of rock.lumps) b += l.a * Math.exp((dot(l.d, o) - 1) / (l.w * l.w));
        for (const h of rock.holes) {
            const d = dot(h.d, o);
            if (d > 0.9) {
                const s = holeSize(h) * 1.2;
                b -= 0.06 * Math.min(1, h.n / 3) * h.grow * Math.exp((d - 1) / (s * s * 0.5));
            }
        }
        return b;
    };

    // The shading: soft cartoon bands for a sphere lit from the top left, made once per size (an alpha mask) and tinted
    // to each rock's shadow colour as it's drawn
    const shadeMasks = new Map();
    const shadeMask = (px) => {
        let out = shadeMasks.get(px);
        if (out) return out;
        const c = document.createElement('canvas');
        c.width = c.height = px;
        const g = c.getContext('2d'), img = g.createImageData(px, px), R = px / 2 / SPACE;
        const L = norm([LX * 0.8, LY * 0.8, 0.6]);
        for (let j = 0; j < px; j++) {
            for (let i = 0; i < px; i++) {
                const x = (i + 0.5 - px / 2) / R, y = (j + 0.5 - px / 2) / R, r2 = x * x + y * y, r = Math.sqrt(r2);
                const n = r2 < 1 ? [x, y, Math.sqrt(1 - r2)] : [x / r, y / r, 0];
                const ndl = dot(n, L);
                const shadow = 0.78 - smooth(-0.14, -0.04, ndl) * 0.42 - smooth(0.36, 0.44, ndl) * 0.36;
                img.data[(j * px + i) * 4 + 3] = shadow * 255;
            }
        }
        g.putImageData(img, 0, 0);
        const tint = document.createElement('canvas');
        tint.width = tint.height = px;
        out = { mask: c, tint, tctx: tint.getContext('2d') };
        if (shadeMasks.size > 12) shadeMasks.clear(); // sizes from resizing the window
        shadeMasks.set(px, out);
        return out;
    };

    /** A four-point sparkle */
    const star = (ctx, x, y, r, colour) => {
        if (r < 0.3) return;
        ctx.fillStyle = colour;
        ctx.beginPath();
        ctx.moveTo(x, y - r);
        ctx.quadraticCurveTo(x, y, x + r, y);
        ctx.quadraticCurveTo(x, y, x, y + r);
        ctx.quadraticCurveTo(x, y, x - r, y);
        ctx.quadraticCurveTo(x, y, x, y - r);
        ctx.fill();
    };

    /**
     * Draws the asteroid: its outline from the lumps, the base colour (or a picture, for the Noah skin), light patches,
     * craters, the holes dug and the cracks; then the cartoon shadow on top; then what glows (hot cracks, ore veins, the
     * ore in the holes), the rim light, a highlight and a dark outline. st: {M (rotation()), pal (palette()), crack,
     * heat, glint, time (s, for the holes growing and the twinkles), still (no twinkling or pulsing, for less motion),
     * picture (an image to fill it with, or null), ratio (canvas px per CSS px), shadows (false: no glow blur, which is
     * slow without a graphics card)}.
     */
    const drawRock = (canvas, rock, st) => {
        const ctx = canvas.getContext('2d'), px = canvas.width, ratio = st.ratio, S = px / ratio;
        ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
        ctx.clearRect(0, 0, S, S);
        const cx = S / 2, cy = S / 2, R = S / 2 / SPACE, s = R / 120, M = st.M, p = st.pal, now = st.time, picture = st.picture ?? null;
        const shadowColour = mix(mix(p.dark, [40, 36, 90], 0.3), p.glow, p.glow[3] * 0.3), line = mix(p.dark, [8, 6, 20], 0.6);
        const light = p.light, ore = p.ore;
        const at = (o) => {
            const w = toWorld(M, o), b = bumpAt(rock, o) * 0.985;
            return [cx + w[0] * R * b, cy + w[1] * R * b, w[2], Math.atan2(w[1], w[0])];
        };

        // The outline: the surface's edge as it's turned now, as a smooth curve
        const N = 80, edge = [];
        for (let k = 0; k < N; k++) {
            const th = (k / N) * TAU, b = bumpAt(rock, toObj(M, [Math.cos(th), Math.sin(th), 0]));
            edge.push([cx + Math.cos(th) * R * b, cy + Math.sin(th) * R * b]);
        }
        const blob = new Path2D(), mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
        const m0 = mid(edge[N - 1], edge[0]);
        blob.moveTo(m0[0], m0[1]);
        for (let k = 0; k < N; k++) {
            const m1 = mid(edge[k], edge[(k + 1) % N]);
            blob.quadraticCurveTo(edge[k][0], edge[k][1], m1[0], m1[1]);
        }
        blob.closePath();

        ctx.save();
        ctx.clip(blob);
        ctx.fillStyle = css(p.mid);
        ctx.fillRect(0, 0, S, S);
        // An ellipse lying on the surface (squashed towards the edge as it turns away)
        const onSurface = (x, y, w2, ang, a, draw) => {
            ctx.save();
            ctx.translate(x, y);
            ctx.rotate(ang);
            ctx.scale(Math.max(0.08, w2), 1);
            draw(a);
            ctx.restore();
        };
        const ell = (a, k = 1) => {
            ctx.beginPath();
            ctx.ellipse(0, 0, a * k, a * k, 0, 0, TAU);
        };
        if (picture !== null) {
            // A picture skin: it fills the rock, upright (it doesn't turn with it), no craters on it
            const w = R * 2.06, h = w * picture.naturalHeight / Math.max(1, picture.naturalWidth);
            ctx.drawImage(picture, cx - w / 2, cy - h / 2, w, h);
        } else {
            for (const pa of rock.patches) {
                const [x, y, w2, ang] = at(pa.d);
                if (w2 < -0.1) continue;
                onSurface(x, y, w2 + 0.1, ang, pa.rc * R, (a) => {
                    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, a);
                    g.addColorStop(0, css(light, 0.32));
                    g.addColorStop(0.6, css(light, 0.14));
                    g.addColorStop(1, css(light, 0));
                    ctx.fillStyle = g;
                    ell(a);
                    ctx.fill();
                });
            }
            // Craters: a lit lip on the sun side, a dark bowl, the far inner wall catching the light, a thin outline
            for (const c of rock.craters) {
                const [x, y, w2, ang] = at(c.d);
                if (w2 < 0.04) continue;
                const a = c.rc * R;
                ctx.globalAlpha = smooth(0.04, 0.3, w2);
                onSurface(x + LX * a * 0.1, y + LY * a * 0.1, w2, ang, a, (q) => {
                    ctx.fillStyle = css(light, 0.45);
                    ell(q, 1.14);
                    ctx.fill();
                });
                onSurface(x, y, w2, ang, a, (q) => {
                    ctx.fillStyle = css(mix(p.dark, p.mid, 0.25), 0.8);
                    ell(q);
                    ctx.fill();
                });
                onSurface(x - LX * a * 0.2, y - LY * a * 0.2, w2, ang, a, (q) => {
                    ctx.fillStyle = css(mix(p.mid, light, 0.15), 0.9);
                    ell(q, 0.66);
                    ctx.fill();
                });
                onSurface(x, y, w2, ang, a, (q) => {
                    ctx.strokeStyle = css(line, 0.45);
                    ctx.lineWidth = 1.3 * s / Math.max(0.3, w2);
                    ell(q);
                    ctx.stroke();
                });
                ctx.globalAlpha = 1;
            }
        }
        // Holes dug by mining: little cracks round them, a lit lip, a dark pit, the ore inside
        for (const h of rock.holes) {
            h.grow = Math.min(1, Math.max(0, (now - h.t0) / 0.18));
            const [x, y, w2, ang] = at(h.d);
            if (w2 < 0.04) continue;
            const a = holeSize(h) * R * 1.3 * (0.4 + 0.6 * h.grow);
            ctx.globalAlpha = smooth(0.04, 0.25, w2);
            ctx.strokeStyle = css(line, 0.8);
            ctx.lineWidth = 1.4 * s;
            ctx.lineCap = 'round';
            const sq = Math.max(0.3, w2), ca = Math.cos(ang), sa = Math.sin(ang);
            for (const ra of h.rays) {
                const ux = Math.cos(ra) * sq, uy = Math.sin(ra);
                const dx = ux * ca - uy * sa, dy = ux * sa + uy * ca;
                ctx.beginPath();
                ctx.moveTo(x + dx * a * 0.9, y + dy * a * 0.9);
                ctx.lineTo(x + dx * a * 1.8, y + dy * a * 1.8);
                ctx.stroke();
            }
            onSurface(x + LX * a * 0.12, y + LY * a * 0.12, w2, ang, a, (q) => {
                ctx.fillStyle = css(light, 0.55);
                ell(q, 1.16);
                ctx.fill();
            });
            onSurface(x, y, w2, ang, a, (q) => {
                ctx.fillStyle = css(mix(p.dark, [0, 0, 0], 0.35));
                ell(q);
                ctx.fill();
            });
            onSurface(x - LX * a * 0.18, y - LY * a * 0.18, w2, ang, a, (q) => {
                const g = ctx.createRadialGradient(-q * 0.15, -q * 0.15, 0, 0, 0, q * 0.62);
                g.addColorStop(0, css(mix(ore, [255, 255, 255], 0.6)));
                g.addColorStop(0.5, css(ore));
                g.addColorStop(1, css(mix(ore, [0, 0, 0], 0.45)));
                ctx.fillStyle = g;
                ell(q, 0.62);
                ctx.fill();
            });
            onSurface(x, y, w2, ang, a, (q) => {
                ctx.strokeStyle = css(line, 0.9);
                ctx.lineWidth = 1.6 * s / Math.max(0.3, w2);
                ell(q);
                ctx.stroke();
            });
            ctx.globalAlpha = 1;
        }
        // Cracks: drawn as far as the crack level, on the side facing us; a light lip, then the dark line
        const crackPaths = [];
        for (const c of rock.cracks) {
            const prog = Math.max(0, Math.min(1, (st.crack - c.from) / (c.to - c.from)));
            if (prog <= 0) continue;
            const end = prog * (c.pts.length - 1), path = new Path2D();
            let pen = false;
            for (let i = 0; i <= Math.ceil(end); i++) {
                let o = c.pts[i];
                if (i > end) {
                    const f = end - Math.floor(end), q = c.pts[i - 1];
                    o = norm(q.map((v, k) => v + (o[k] - v) * f));
                }
                const [x, y, w2] = at(o);
                if (w2 < 0.02) {
                    pen = false;
                    continue;
                }
                if (pen) path.lineTo(x, y);
                else {
                    path.moveTo(x, y);
                    pen = true;
                }
            }
            crackPaths.push([path, c.w]);
        }
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.save();
        ctx.translate(0.9 * s, 1 * s);
        for (const [path, w] of crackPaths) {
            ctx.strokeStyle = css(light, 0.55);
            ctx.lineWidth = 1.6 * s * w;
            ctx.stroke(path);
        }
        ctx.restore();
        for (const [path, w] of crackPaths) {
            ctx.strokeStyle = css(line, 0.95);
            ctx.lineWidth = 2.4 * s * w;
            ctx.stroke(path);
        }

        // The cartoon shadow, tinted to the rock's own dark colour (lighter over a picture, so it still shows)
        const sm = shadeMask(px);
        sm.tctx.globalCompositeOperation = 'copy';
        sm.tctx.drawImage(sm.mask, 0, 0);
        sm.tctx.globalCompositeOperation = 'source-in';
        sm.tctx.fillStyle = css(shadowColour);
        sm.tctx.fillRect(0, 0, px, px);
        if (picture !== null) ctx.globalAlpha = 0.55;
        ctx.drawImage(sm.tint, 0, 0, S, S);
        ctx.globalAlpha = 1;

        // What glows: hot cracks, ore veins, the ore in the holes
        if (st.heat > 0) {
            const hot = mix(light, [255, 214, 120], 0.5);
            if (st.shadows !== false) {
                ctx.shadowColor = css(hot);
                ctx.shadowBlur = 10 * s * ratio;
            }
            for (const [path, w] of crackPaths) {
                ctx.strokeStyle = css(hot, st.heat);
                ctx.lineWidth = 2.6 * s * w;
                ctx.stroke(path);
            }
            ctx.shadowBlur = 0;
            for (const [path, w] of crackPaths) {
                ctx.strokeStyle = css([255, 252, 240], st.heat * 0.95);
                ctx.lineWidth = 1 * s * w;
                ctx.stroke(path);
            }
        }
        if (st.glint > 0 && picture === null) {
            if (st.shadows !== false) {
                ctx.shadowColor = css(light);
                ctx.shadowBlur = 7 * s * ratio;
            }
            rock.veins.forEach((v, i) => {
                const path = new Path2D();
                let pen = false;
                for (const o of v) {
                    const [x, y, w2] = at(o);
                    if (w2 < 0.05) {
                        pen = false;
                        continue;
                    }
                    if (pen) path.lineTo(x, y);
                    else {
                        path.moveTo(x, y);
                        pen = true;
                    }
                }
                ctx.strokeStyle = css(mix(light, [255, 255, 255], 0.3), st.glint * (st.still ? 0.6 : 0.45 + 0.3 * Math.sin(now * 1.6 + i * 1.7)));
                ctx.lineWidth = 2.2 * s;
                ctx.stroke(path);
            });
            ctx.shadowBlur = 0;
        }
        for (const h of rock.holes) {
            const [x, y, w2] = at(h.d);
            if (w2 < 0.15) continue;
            const a = holeSize(h) * R * 1.3 * h.grow;
            for (let k = 0; k < 2; k++) {
                const tw = st.still ? 0.75 : 0.5 + 0.5 * Math.sin(now * 5 + h.seed + k * 2.1);
                const gx = x - LX * a * 0.18 + Math.cos(h.seed + k * 2.4) * a * 0.3 * w2, gy = y - LY * a * 0.18 + Math.sin(h.seed + k * 2.4) * a * 0.3;
                star(ctx, gx, gy, a * 0.32 * tw, css([255, 255, 255], 0.9 * tw));
            }
        }
        // Rim light on the sunny edge, the glow colour on the far edge, a soft highlight
        const g1 = ctx.createLinearGradient(cx - R * 0.9, cy - R * 0.95, cx + R * 0.1, cy + R * 0.1);
        g1.addColorStop(0, css(mix(light, [255, 255, 255], 0.4), 0.85));
        g1.addColorStop(1, css(light, 0));
        ctx.strokeStyle = g1;
        ctx.lineWidth = 9 * s;
        ctx.stroke(blob);
        const g2 = ctx.createLinearGradient(cx + R * 0.9, cy + R * 0.95, cx, cy);
        g2.addColorStop(0, css(p.glow, Math.min(1, 0.25 + p.glow[3] * 1.4)));
        g2.addColorStop(1, css(p.glow, 0));
        ctx.strokeStyle = g2;
        ctx.lineWidth = 8 * s;
        ctx.stroke(blob);
        ctx.fillStyle = 'rgba(255,255,255,.2)';
        ctx.beginPath();
        ctx.ellipse(cx - R * 0.38, cy - R * 0.44, R * 0.28, R * 0.15, -0.7, 0, TAU);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,.6)';
        ctx.beginPath();
        ctx.ellipse(cx - R * 0.47, cy - R * 0.5, R * 0.08, R * 0.045, -0.7, 0, TAU);
        ctx.fill();
        ctx.restore();
        // The cartoon outline
        ctx.strokeStyle = css(line);
        ctx.lineWidth = 2.8 * s;
        ctx.lineJoin = 'round';
        ctx.stroke(blob);
    };

    /**
     * Where a click lands on the rock, as a point on its sphere, or null for a miss. dx, dy: how far from the middle of
     * the canvas it was, size: the canvas's size, all in CSS px (so the page needn't be measured again for each click).
     */
    const pick = (rock, M, dx, dy, size) => {
        const R = size / 2 / SPACE;
        if (!(R > 0)) return null;
        const x = dx / R, y = dy / R, r = Math.hypot(x, y);
        const b = bumpAt(rock, toObj(M, [x / (r || 1), y / (r || 1), 0]));
        if (r > b) return null;
        let nx = x / b, ny = y / b, rr = nx * nx + ny * ny;
        if (rr > 0.97) {
            const k = Math.sqrt(0.97 / rr);
            nx *= k;
            ny *= k;
            rr = 0.97;
        }
        return toObj(M, [nx, ny, Math.sqrt(1 - rr)]);
    };

    /** A hole where a click landed (pick()), or the one already there made bigger. time in s, as drawRock()'s. */
    const dig = (rock, point, time) => {
        const near = rock.holes.find((h) => dot(h.d, point) > Math.cos(holeSize(h) * 1.4));
        if (near) {
            near.n++;
            near.t0 = Math.min(near.t0, time - 0.09);
            return;
        }
        rock.holes.push({ d: point, n: 1, t0: time, grow: 0, seed: Math.random() * 10, rays: Array.from({ length: 3 }, (_, i) => (i / 3) * TAU + Math.random() * 1.2) });
        if (rock.holes.length > HOLES) rock.holes.shift();
    };

    /**
     * Cuts the picture on a canvas drawn by drawRock() into rock pieces for the break: jagged cuts out from a point near
     * the middle and a jagged ring, so there are big outer pieces and smaller inner ones. Each piece is a canvas of its
     * own with a dark outline along its cut. x, y, w, h are in the canvas's pixels; mx, my which way it lies from the
     * middle.
     */
    const shatter = (canvas, pal, ratio) => {
        const px = canvas.width, c0 = px / 2 + (Math.random() - 0.5) * px * 0.06, c1 = px / 2 + (Math.random() - 0.5) * px * 0.06;
        const R = px / 2 / SPACE, K = 7, base = Math.random() * TAU, jag = () => (Math.random() - 0.5) * R * 0.12;
        const ang = Array.from({ length: K }, (_, i) => base + (i / K) * TAU + (Math.random() - 0.5) * 0.4);
        const pt = (a, r) => [c0 + Math.cos(a) * r, c1 + Math.sin(a) * r];
        const ringR = Array.from({ length: K }, () => R * (0.4 + Math.random() * 0.14));
        const cuts = ang.map((a, i) => [pt(a, ringR[i]), ...[0.75, 1.05].map((f) => {
            const q = pt(a, R * f);
            return [q[0] + jag(), q[1] + jag()];
        }), pt(a, R * 1.6)]);
        const ring = ang.map((a, i) => {
            let b = ang[(i + 1) % K];
            while (b <= a) b += TAU;
            return [1, 2].map((t) => pt(a + (b - a) * t / 3, (ringR[i] + ringR[(i + 1) % K]) / 2 + jag() * 0.8));
        });
        const pieces = [];
        for (let i = 0; i < K; i++) {
            const j = (i + 1) % K;
            let b = ang[j];
            while (b <= ang[i]) b += TAU;
            const arc = [1, 2, 3].map((t) => pt(ang[i] + (b - ang[i]) * t / 4, R * 1.6));
            pieces.push({ poly: [...cuts[i], ...arc, ...[...cuts[j]].reverse(), ...[...ring[i]].reverse()], inner: false });
            pieces.push({ poly: [[c0, c1], cuts[i][0], ...ring[i], cuts[j][0]], inner: true });
        }
        const line = css(mix(pal.dark, [8, 6, 20], 0.6));
        return pieces.map((pc) => {
            const xs = pc.poly.map((q) => q[0]), ys = pc.poly.map((q) => q[1]);
            const x0 = Math.max(0, Math.floor(Math.min(...xs))), y0 = Math.max(0, Math.floor(Math.min(...ys)));
            const x1 = Math.min(px, Math.ceil(Math.max(...xs))), y1 = Math.min(px, Math.ceil(Math.max(...ys)));
            if (x1 - x0 < 2 || y1 - y0 < 2) return null;
            const el = document.createElement('canvas');
            el.width = x1 - x0;
            el.height = y1 - y0;
            const g = el.getContext('2d'), path = new Path2D();
            pc.poly.forEach((q, k) => (k ? path.lineTo(q[0] - x0, q[1] - y0) : path.moveTo(q[0] - x0, q[1] - y0)));
            path.closePath();
            g.save();
            g.clip(path);
            g.drawImage(canvas, -x0, -y0);
            g.restore();
            // The cut faces: a dark outline and a light edge just inside, only where there's rock
            g.globalCompositeOperation = 'source-atop';
            g.strokeStyle = line;
            g.lineWidth = 5 * ratio;
            g.lineJoin = 'round';
            g.stroke(path);
            g.strokeStyle = css(pal.light, 0.5);
            g.lineWidth = 1.5 * ratio;
            g.save();
            g.translate(1.5 * ratio, 1.5 * ratio);
            g.stroke(path);
            g.restore();
            const mx = (Math.min(...xs) + Math.max(...xs)) / 2 - c0, my = (Math.min(...ys) + Math.max(...ys)) / 2 - c1;
            return { el, x: x0, y: y0, w: x1 - x0, h: y1 - y0, mx, my, inner: pc.inner };
        }).filter(Boolean);
    };

    /** The pixel ratio for the canvases: the Effects choice's (sharper with Quality), at most 2.5 so it stays quick */
    const ratio = () => Math.min(2.5, window.hbHubEffects?.canvasRatio?.() ?? window.devicePixelRatio ?? 1);

    window.hbHubMinerRock = Object.freeze({
        STEPS, SPACE, stepAt, powerOf, crackOf, heatOf, glintOf, palette, css, mix, makeRock, rotation, drawRock, pick, dig, shatter, ratio,
    });
})();
