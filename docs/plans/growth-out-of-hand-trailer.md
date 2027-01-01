**Last updated: 31/12/2026**

# Growth out of hand: the trailer

One 60-second gameplay trailer for the Steam page, and three shorter cuts of it (30, 15 and 6 seconds) for YouTube ads.

## The idea

The name is the story. It starts with 9 tiles and one android, and ends with 3,600 tiles and a sky full of drones. Every
shot is bigger than the one before it, except once, when something gets out of the lab.

- **It has to work without sound.** Many see it muted, so the captions tell the story on their own.
- **Real gameplay all the way**, with the game's own buttons visible in some of the shots. Valve asks for that in the first trailer.
- **Close-ups for the feeling, far out for the size.** A half-zoomed farm looks busy in a small player, so stay away from
  the middle.
- **No logo at the start.** The first second is the big farm.

## The 60-second trailer

| Time | Picture | Caption | Sound |
| --- | --- | --- | --- |
| 0:00-0:03 | The finished 60×60 farm by day, drones everywhere, the camera gliding over it | **This got a little out of hand.** | Only drones, many of them |
| 0:03-0:06 | Hard cut to the 3×3 field. The android stands alone beside it, the broken barn behind | **It started with nine tiles.** | A crow, wind. "Balance" fades in, very quiet |
| 0:06-0:09 | Niels walks up. His box: "Oh, you're here! I'm Niels, and this is my farm." | (his line is the caption) | His mumbling |
| 0:09-0:14 | Four close-ups: till, plant, water, harvest. The harvest pop is the last one. The camera is one long zoom through all four | none | The real sounds, one for each cut |
| 0:14-0:20 | One long, slow zoom at the same spot, and the farm jumps in size: 4×4, 6×6, 9×9, 12×12. The barn, the silo and Niels's house get repaired from jump to jump | **Grow it.** | The music almost stops at 0:18 |
| 0:20-0:28 | The first drone takes off exactly on the hit. Then 3, then 10, in different paint jobs, harvesting whole rows | **Let the drones do the work.** | **The music kicks in at 0:20** |
| 0:28-0:35 | Quick ones, about a second each: 3×3 pumpkins become a giant one, it's harvested, a golden crop is caught, a mole is chased off at dusk, a truck is filled, a pie comes out of the kitchen | **Sell it. Ship it. Bake it into pie.** | Each action's own sound on the beat |
| 0:35-0:41 | The DNA Lab: a crop in the scanner, genes chosen, a new strain made. Then a field of it | **Make crops nobody asked for.** | Music at full |
| 0:41-0:48 | Cut to night. A strange sprout at the edge of the field. It moves. Then vines over the crops | **One of them got out.** | "Balance" is cut off. "Biolumina" creeps in |
| 0:48-0:52 | Day again. The android cuts vines with the Shears, drones come in from both sides | none | **"Balance" hits again at 0:48** |
| 0:52-0:57 | One long zoom out: from the android, past greenhouses, wind turbines and silos, until the whole 60×60 farm is in the picture | **How big can it get?** | Music at full |
| 0:57-1:00 | The logo over the same farm, drones still flying | The logo | The last note rings out |

**Kept secret:** the heart of the vines, who writes the found pages, Unit 02's part in it, and what Niels does at the end
of chapter 10. The vines themselves are shown, as they're what sets this apart from other farming games. To keep them secret
too, leave out 0:41-0:52 and it's a 49-second trailer.

### Music

All the game's songs are CC0, so they can be used in ads. The places are found by measuring the loudness, not by listening, so
listen before cutting.

- **"Balance"** (`balance.mp3`): start it at 0:52 in the song when the trailer is at 0:03. The song is almost silent up to 1:08 and
  hits at 1:09, which is 0:20 in the trailer.
- **"Biolumina"** (`biolumina.mp3`): from 0:10 to 0:17 in the song, where it grows from quiet to loud.
- **"Balance" again** from 1:09, on the cut at 0:48.

Keep the links to the songs' OpenGameArt pages (`HBHUB_FARM_MUSIC` in `music.php`). If YouTube claims one by mistake, they're
the proof.

## The YouTube cuts

All are made from the same recordings. They end with the logo and **Wishlist on Steam** in plain text for at least 3 seconds. The Steam trailer
doesn't need that line, since those who see it are already on the page.

| Cut | Used as | What's in it |
| --- | --- | --- |
| **30 s**, 16:9 | Skippable ad | 0:00-0:06, the harvest pop, 4 seconds of growing, the drones, the giant pumpkin, the lab, 3 seconds of vines, logo |
| **15 s**, 16:9 and 9:16 | Non-skippable ad, and Shorts | Big farm (2 s), nine tiles (2 s), growing (3 s), drones (3 s), the sprout (2 s), logo (3 s) |
| **6 s**, 16:9 | Bumper | Nine tiles (1 s), growing fast to the whole 60×60 farm (3 s), logo (2 s, the exception to the 3 seconds) |

- **The first 5 seconds decide**, as a skippable ad can be skipped after that. So the big farm, the nine tiles and a small logo
  in the corner all have to be there before 0:05.
- **Vertical is filmed on its own**, not cropped out of the wide one: the window in 9:16, the camera close, the captions in the middle
  third, away from the buttons in Shorts.
- **Test two openings** of the 30-second cut against each other: A is the big farm first, B is the strange sprout at night first
  ("Something got out of the lab."). Keep the one that gets the most wishlists for the money, not the most views.
- Link the ads to the Steam page with a tag of their own for each cut (`?utm_source=youtube&utm_campaign=30a`), so Steam's
  traffic report shows which one worked.

## Recording

**How it's done:** `tools/farm-trailer/` makes every shot again from the game's own page and code, on made-up farms, with nothing sent to or fetched
from the site. `edit.py` has how to run it, `record.py` records the shots, `shots.js` the farms and the shots, and `titles.py` the captions and the logo. The rest of this part is what
it goes by.

The 60 seconds are also made in 4K without the captions and the logo (`edit.py trailer-60 --size 3840x2160 --no-text --av1`), as those are put on in a
video program.

What had to be different from the first idea, as the game doesn't work that way:

- **The mole comes at dusk.** They only come out once the sun has set, so that shot is just after sunset.
- **The vines spread faster than in the game.** There they grow every 20 seconds. Here they come one tile after another, in the same order.
- **Popups are a bit lower than in the game**, so the caption fits under them and doesn't cover the genes.
- **Whoever is at the fence at night, and their footprints, never come.** The game shows them while there are vines, and they're one of the secrets.

Don't record a real save. Make these farms as test saves in the local preview, so no live data is touched:

1. 3×3, brand new, with the barn, the silo and Niels's house broken
2. The same farm at 4×4, 6×6, 9×9 and 12×12, repaired as in the chapters
3. About 15×15 with 10 drones in different paint jobs, and 9 pumpkins about to become a giant one
4. The DNA Lab with genes researched, and a field of the strain
5. Night, a sprout at the edge, and the same field full of vines
6. 60×60 with greenhouses, turbines, all the silos and as many drones as possible

- 1920×1080 at 60 fps, all effects on, Performance mode off.
- **HB Hub's top bar and side menu must not be in the picture**, and neither must the chat, as it has real people's names. The game has no full
  screen of its own, so it needs a small recording mode, or the bars hidden by hand in the browser's dev tools.
- Record each shot at least 5 seconds longer than needed, and two versions of the big ones: with and without the buttons.
- If the 60×60 farm isn't smooth while recording, move the camera slower and speed it up in the edit.
- Music and sound effects are recorded or added separately, so the cuts can be moved without breaking the song.

## What Steam and YouTube ask for

- **Steam's file**: up to 1920×1080, 30 or 60 fps, .mp4 with H.264 and AAC, over 5,000 Kbps (Valve's own preset is 20 Mbps), sound at
  44 or 48 kHz.
- **Steam's little hover video** is made from six 1-second pieces of the first trailer, and can't be edited. That's another reason to
  have no black screens or text cards.
- **The thumbnail** has to be a frame from the video. Use the giant pumpkin with drones over it, at about 0:29.
- **YouTube's file**: 1920×1080, and 1080×1920 for the vertical one.
- **What a skippable ad costs**: paid per view, it counts when someone has seen 30 seconds, or all of a shorter one, or clicks.

## The order to do it in

1. Decide how the game gets onto Steam (below), as it changes what can be promised.
2. Make the test saves and the recording mode, and record.
3. Cut the 60 seconds, and show it to 3-5 people who don't know the game, muted. Ask what the game is about. If they can't say, fix the captions.
4. Put up the Steam page as Coming Soon, with the trailer first. Ask for the review at least 7 business days before it should be up.
5. Cut the 30, 15 and 6 seconds, and only then start the ads, so the clicks have somewhere to go.

## To sort out before Steam

- **There's no Steam version yet.** The game runs on HB Hub, behind its login, and the server checks every move. Steam needs a build
  that can be downloaded, and players without an HB Hub account.
- **AI has to be declared.** Steam asks if AI made any of what players see or hear, also on the store page and in marketing. Drawings, dialogue
  and sounds made with Claude most likely count, and the answer is shown on the store page.
- **Price and time**: 100 USD for the app, paid back after 1,000 USD in revenue. A Coming Soon page has to be up for at least two weeks
  before release.
- **Age**: Google Ads requires you to be 18. Valve's rule wasn't found, but there's a contract to sign, so someone under 18 should
  expect to need a parent for both.

Sources, read 31 December 2026: Steamworks on [trailers](https://partner.steamgames.com/doc/store/trailer),
[Coming Soon](https://partner.steamgames.com/doc/store/coming_soon) and [the fee](https://partner.steamgames.com/doc/gettingstarted/appfee),
[VGC on Steam's AI rules](https://www.videogameschronicle.com/news/valve-has-significantly-rewritten-steams-rules-for-how-developers-much-disclose-ai-use),
and Google on [ad formats](https://support.google.com/google-ads/answer/2375464?hl=en),
[video specs](https://support.google.com/google-ads/answer/13547298?hl=en) and [age](https://support.google.com/accounts/answer/1350409?hl=en).
