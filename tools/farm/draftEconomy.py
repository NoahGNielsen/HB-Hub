# Unit 01's economy on paper: plays the prices in docs/plans/farming-game.md from the first radish to the first prestige,
# to see when each era starts. It's a rough model (rates, not single tiles), only for setting the draft's numbers before
# the game exists. Step 1.4 in docs/plans/farming-game-execution.md replaces it with a sim on the real rules.
# Use: python tools/farm/draftEconomy.py          the three players, era by era
#      python tools/farm/draftEconomy.py buys     and everything they buy
#
# What it leaves out: the hot crop of the day, orders, weather, crates, traits and the Giant Pumpkin (all extra income),
# and soil that's run down and badly timed watering (less income).
import sys

# name: (unlocked at coins earned, or era), seed, minutes to the first harvest, sells, minutes between regrowths, regrowths, crops per harvest
CROPS = {
    'radish': (0, 0, 0, .25, 2, 0, 0, 1), 'wheat': (0, 0, 3, .5, 8, 0, 0, 1), 'carrot': (0, 0, 5, .75, 14, 0, 0, 1),
    'potato': (0, 1500, 10, 1, 9, 0, 0, 3), 'corn': (0, 6000, 25, 2, 60, 0, 0, 1), 'tomato': (0, 15000, 40, 2, 35, 1, 5, 1),
    'strawberry': (3, 0, 80, 3, 70, 1.5, 5, 1), 'pumpkin': (3, 0, 150, 6, 360, 0, 0, 1),
    'grapes': (4, 0, 500, 10, 350, 5, 8, 1),
    'coffee': (5, 0, 2000, 20, 3600, 0, 0, 1), 'cacao': (5, 0, 5000, 30, 9000, 0, 0, 1),
    'vanilla': (6, 0, 20000, 60, 38000, 0, 0, 1), 'saffron': (6, 0, 50000, 120, 110000, 0, 0, 1),
}
PROCESSED = {'corn': 1.6, 'grapes': 1.5, 'strawberry': 1.5, 'coffee': 1.4, 'cacao': 1.4}  # with its building
SQUASH = (2500, 50, 400)  # the overnight crop: unlocked at, seed, sells
MARKET = .9  # what prices average once the player sells a lot
GOLDEN = 1.2  # golden crops, only while playing
COMBO = .25  # extra on hand harvests, on average
AWAY = .5  # workers' speed while away
SHIFT = 2, 4, 6  # hours everyone goes on working after the player leaves: at first, with Bunk Beds, with a Farm Manager

# (name, price, era it belongs to, needs). Bought in this order within an era, the next era's first thing opens it
SHOP = [
    ('expansion 1', 100, 1), ('better hoe', 150, 1), ('sprinkler 1', 300, 2), ('expansion 2', 300, 2), ('big can', 400, 2),
    ('gloves', 600, 2), ('expansion 3', 900, 2), ('seed bag', 2000, 2), ('sprinkler 2', 345, 2), ('silo 250', 1500, 2),
    ('expansion 4', 2700, 2), ('wheelbarrow', 4000, 2), ('sprinkler 3', 397, 2), ('expansion 5', 8100, 2),
    ('compost bin', 4000, 2), ('sprinkler 4', 456, 2), ('expansion 6', 20000, 2), ('hand tiller', 15000, 2),
    ('bunkhouse', 10000, 3), ('farmhand 1', 5000, 3), ('farmhand 2', 7500, 3), ('farmhand 3', 11000, 3),
    ('field 2', 25000, 3), ('silo 1000', 15000, 3), ('farmhand 4', 17000, 3), ('farmhand 5', 25000, 3), ('farmhand 6', 38000, 3),
    ('tractor', 100000, 4), ('pivot', 120000, 4), ('combine', 200000, 4), ('field 3', 200000, 4), ('grain silo', 200000, 4),
    ('sprayer', 300000, 4), ('bigger fields 8x8', 400000, 4), ('processing', 500000, 4), ('bunk beds', 600000, 4), ('field 4', 800000, 4), ('bigger fields 10x10', 1000000, 4),
    ('foreman', 2000000, 5), ('farm manager', 4000000, 5), ('serum', 6000000, 5), ('agronomist', 10000000, 5),
    ('greenhouses', 30000000, 6), ('drones', 50000000, 6), ('farm 2', 80000000, 6), ('robots', 120000000, 6), ('farm 3', 200000000, 6),
    ('research lab', 250000000, 7), ('vertical farm', 400000000, 7),
]
PRESTIGE = 1e9
ERA_NAMES = {2: 'Era 2 (first sprinkler)', 3: 'Era 3 (bunkhouse)', 4: 'Era 4 (tractor)', 5: 'Era 5 (foreman)', 6: 'Era 6 (greenhouses)', 7: 'Era 7 (research lab)'}


def tiles(own):
    """(tiles on the first field, tiles on the others)"""
    side = [(3, 3), (3, 4), (4, 4), (4, 5), (5, 5), (5, 6), (6, 6)][sum(f'expansion {i}' in own for i in range(1, 7))]
    first = side[0] * side[1] - sum(f'sprinkler {i}' in own for i in range(1, 5)) * ('pivot' not in own)
    later = 100 if 'bigger fields 10x10' in own else 64 if 'bigger fields 8x8' in own else 36
    if later > 36:
        first = later
    fields = sum(f'field {i}' in own for i in range(2, 5))
    farms = 1 + ('farm 2' in own) + ('farm 3' in own)
    return first, later * (fields + 4 * (farms - 1)) + (400 if 'vertical farm' in own else 0)


def bonus(own):
    """Growth, yield and quality from fertiliser, soil and later buildings, on top of the crop's own price"""
    b = 1 + .1 * ('compost bin' in own) + .25 * ('sprayer' in own) + .5 * ('serum' in own) + .15 * ('agronomist' in own)
    return b + .3 * ('greenhouses' in own) + .25 * ('research lab' in own)


def income(own, earned, era, taps, playing):
    """(coins a minute, crops into the silo a minute)"""
    first, others = tiles(own)
    n = first + others
    hands = taps * 60 * .75 if playing else 0
    crew = sum(f'farmhand {i}' in own for i in range(1, 7)) * 20
    if 'tractor' in own:
        crew += 150
    if 'combine' in own:
        crew += 150
    crew *= 1 + .25 * ('foreman' in own)
    if 'robots' in own:
        crew = 1e9
    elif 'farm manager' in own:
        crew = max(crew, 600) * (1 + ('farm 2' in own) + ('farm 3' in own))
    if not playing:
        crew *= AWAY
    wet = min(1, sum(f'sprinkler {i}' in own for i in range(1, 5)) * 8 / first) if 'pivot' not in own else 1
    best = (0, 0)
    for name, (from_era, at, seed, grow, sells, again, times, count) in CROPS.items():
        if era < from_era or earned < at:
            continue
        if name in PROCESSED and 'processing' in own:
            sells = sells * PROCESSED[name]
        length = grow + again * times
        harvests = 1 + times
        till = 0 if 'hand tiller' in own else .5 if 'better hoe' in own else 1
        plant = .25 if 'seed bag' in own else 1
        pick = (.25 if 'wheelbarrow' in own else 1) * harvests
        water = max(1, length) * (1 - wet) * (1 / 3 if 'big can' in own else 1)
        by_hand = hands / (till + plant + pick + water)
        by_crew = crew / (1 + harvests + (0 if wet == 1 else length))
        cycles = min(n / length * .85, by_hand + by_crew)
        share = by_hand / (by_hand + by_crew) if by_hand + by_crew else 0
        combo = COMBO * (1.2 if 'gloves' in own else 1) * share
        value = cycles * (sells * count * harvests * MARKET * bonus(own) * (1 + combo) - seed) * (GOLDEN if playing else 1)
        best = max(best, (value, cycles * count * harvests))
    wages = sum(f'farmhand {i}' in own for i in range(1, 7)) * 15 * (1 if playing else AWAY)
    return max(0, best[0] - min(wages, best[0] * .2)), best[1]


def play(label, taps, sessions, show_buys):
    """sessions: (hour of the day it starts, hours long). Day 1 starts with the first one."""
    own, coins, earned, era, t, played = set(), 0.0, 0.0, 1, 0.0, 0.0
    start = sessions[0][0] * 60
    left = list(SHOP)
    reached = {}
    print(f'\n{label}')
    last_at = 0
    while t < 40 * 1440:
        clock = (start + t) % 1440
        playing = any(s * 60 <= clock < (s + h) * 60 for s, h in sessions)
        if playing:
            step = 1 / 12 if played < 180 else 1
            value, _ = income(own, earned, era, taps, True)
            coins += value * step
            earned += value * step
            played += step
            while left and coins >= left[0][1]:
                name, price, its_era = left.pop(0)
                coins -= price
                own.add(name)
                if its_era > era:
                    era = its_era
                    reached[era] = (t, played)
                    print(f'  {ERA_NAMES[era]:26} day {1 + int((start + t) // 1440)}, {t / 60:6.1f} h since the start, {played:6.0f} min played, {value:12,.0f} coins/min')
                if show_buys:
                    print(f'      {name:22} {price:>12,} at {played:6.1f} min played (waited {played - last_at:.1f})')
                    last_at = played
            t += step
            if earned >= PRESTIGE:
                print(f'  {"Prestige":26} day {1 + int((start + t) // 1440)}, {t / 60:6.1f} h since the start, {played:6.0f} min played, {value:12,.0f} coins/min')
                return
        else:  # all the way to the next session at once
            waits = [((s * 60 - clock) % 1440) or 1440 for s, _ in sessions]
            away = min(waits)
            value, crops = income(own, earned, era, taps, False)
            silo = 20000 if 'grain silo' in own else 1000 if 'silo 1000' in own else 250 if 'silo 250' in own else 100
            shift = SHIFT[2] if 'farm manager' in own else SHIFT[1] if 'bunk beds' in own else SHIFT[0]
            minutes = min(away, shift * 60)
            if 'farm manager' not in own:  # nobody sells, so it also stops when the silo is full
                minutes = min(minutes, silo / crops if crops else 0)
            got = value * minutes
            if era <= 3 and earned >= SQUASH[0] and away >= 480:  # what was planted before leaving, ripe in the morning
                got = max(got, sum(tiles(own)) * (SQUASH[2] * MARKET - SQUASH[1]))
            coins += got
            earned += got
            if show_buys:
                print(f'      -- away {away / 60:.1f} h, {got:,.0f} coins')
            t += away
    print('  no prestige in 40 days, earned', f'{earned:,.0f}')


if __name__ == '__main__':
    buys = 'buys' in sys.argv
    play('Fast: 3 taps a second, 3 hours a day in 2 sessions', 3, [(10, 1.5), (19, 1.5)], buys)
    play('Normal: 1.5 taps a second, 3 hours a day in 2 sessions', 1.5, [(10, 1.5), (19, 1.5)], buys)
    play('Casual: 1 tap a second, 1 hour a day in 2 sessions', 1, [(12, .5), (19, .5)], buys)
