# Design tokens

The closed scales live in `:root` in `src/assets/css/mainStyle.css`. New steps need approval from both August and Noah. Choose the closest existing step otherwise.

## Mapping

Font sizes use increasing step numbers. At 16 px per rem the ten sizes range from 12 to 41.6 px. The relative caption is still used in six places. The three fixed avatar sizes now use the same rem scale. Spacing uses multiples of 4 px, with a half step and a 1 px hairline. Equal distances favour compact spacing except for 44 px of clearance. The minimum target size remains independent.

| Old token | New token | Old value | New value |
|---|---|---:|---:|
| `--font-micro` | `--font-1` | 0.7rem | 0.75rem |
| `--font-small-label` | `--font-1` | 0.72rem | 0.75rem |
| `--font-xs` | `--font-1` | 0.75rem | 0.75rem |
| `--font-detail` | `--font-2` | 0.78rem | 0.8rem |
| `--font-sm` | `--font-2` | 0.8rem | 0.8rem |
| `--font-caption` | `--font-3` | 0.85rem | 0.85rem |
| `--font-ui` | `--font-4` | 0.9rem | 0.9rem |
| `--font-nav` | `--font-5` | 0.95rem | 1rem |
| `--font-base` | `--font-5` | 1rem | 1rem |
| `--font-body` | `--font-5` | 1.05rem | 1rem |
| `--font-lead` | `--font-6` | 1.1rem | 1.125rem |
| `--font-intro` | `--font-6` | 1.15rem | 1.125rem |
| `--font-subtitle` | `--font-7` | 1.2rem | 1.25rem |
| `--font-subheading` | `--font-7` | 1.25rem | 1.25rem |
| `--font-lg` | `--font-7` | 1.3rem | 1.25rem |
| `--font-title` | `--font-8` | 1.4rem | 1.5rem |
| `--font-section` | `--font-8` | 1.5rem | 1.5rem |
| `--font-xl` | `--font-8` | 1.6rem | 1.5rem |
| `--font-heading` | `--font-9` | 2rem | 2rem |
| `--font-display` | `--font-10` | 2.6rem | 2.6rem |
| `--font-relative-caption` | `--font-relative-caption` | 0.85em | 0.85em |
| `--avatar-font-sm` | `--font-9` | 30px | 2rem |
| `--avatar-font-md` | `--font-10` | 40px | 2.6rem |
| `--avatar-font-lg` | `--font-10` | 52px | 2.6rem |
| `--space-px` | `--space-px` | 1px | 1px |
| `--space-0-5` | `--space-0-5` | 2px | 2px |
| `--space-0-75` | `--space-0-5` | 3px | 2px |
| `--space-1` | `--space-1` | 4px | 4px |
| `--space-1-5` | `--space-1` | 6px | 4px |
| `--space-2` | `--space-2` | 8px | 8px |
| `--space-2-5` | `--space-2` | 10px | 8px |
| `--space-3` | `--space-3` | 12px | 12px |
| `--space-3-5` | `--space-3` | 14px | 12px |
| `--space-4` | `--space-4` | 16px | 16px |
| `--space-4-5` | `--space-4` | 18px | 16px |
| `--space-5` | `--space-5` | 20px | 20px |
| `--space-6` | `--space-6` | 24px | 24px |
| `--space-7` | `--space-6` | 28px | 24px |
| `--space-8` | `--space-8` | 32px | 32px |
| `--space-10` | `--space-10` | 40px | 40px |
| `--space-11` | `--space-12` | 44px | 48px |
| `--space-12` | `--space-12` | 48px | 48px |
| `--target-min` | `--target-min` | 44px | 44px |
| `--radius-xs` | `--radius-xs` | 4px | 4px |
| `--radius-compact` | `--radius-sm` | 6px | 8px |
| `--radius-sm` | `--radius-sm` | 8px | 8px |
| `--radius-control` | `--radius-md` | 10px | 12px |
| `--radius-md` | `--radius-md` | 12px | 12px |
| `--radius-inset` | `--radius-md` | 14px | 12px |
| `--radius` | `--radius-lg` | 16px | 16px |
| `--radius-xl` | `--radius-lg` | 20px | 16px |
| `--radius-pill` | `--radius-full` | 999px | 999px |

## Changes larger than 2 px

These measurements describe commit `3468155`. The profile initial subsequently returned to 52 px at a 16 px root using `calc(var(--font-10) * 1.25)`. The comparison screenshots below preserve the original migration.

Each row compares a single length at a 16 px root. For two-axis gaps the changed value is the column gap. The UNO table changes its top padding. The lobby changes both gap axes in its base rule. The casino hint and settings card use horizontal padding. The slots machine changes only its bottom corners. The settings card padding also affects its divider, except where mobile or admin styles override it. The UNO direction arrow uses its own dimensions for centring, so its position stays the same.

| File | Selector | Property | Before | After |
|---|---|---|---:|---:|
| blackjack.css | `.bj-banner`  | `border-radius` | 20 px | 16 px |
| casino.css | `.casino-board > .casino-hint`  | `padding` | 28 px | 24 px |
| casino.css | `.casino-table th:last-child` | `padding-right` | 28 px | 24 px |
| casino.css | `.casino-table td:last-child` | `padding-right` | 28 px | 24 px |
| casino.css | `.casino-art-baccarat`  | `border-radius` | 20 px | 16 px |
| colorConnect.css | `.cc-play`  | `gap` | 28 px | 24 px |
| doodle.css | `.doodle-tool-row`  | `gap` | 28 px | 24 px |
| doodle.css | `.doodle-sizes`  | `padding-left` | 28 px | 24 px |
| lobby.css | `.lobby-hero`  | `gap` | 28 px | 24 px |
| matador.css | `.mt-board-area .games-zoom`  | `margin-top` | 28 px | 24 px |
| profile.css | `.profile-avatar-initial`  | `font-size` | 52 px | 41.6 px |
| roulette.css | `.rl-top` (max-width: 760px) | `border-radius` | 20 px | 16 px |
| roulette.css | `.rl-board-wrap` (max-width: 760px) | `border-radius` | 20 px | 16 px |
| settings.css | `.settings`  | `--settings-card-pad` | 28 px | 24 px |
| settings.css | `.settings-card`  | `padding` | 28 px | 24 px |
| settings.css | `.settings-divider`  | `margin` | -28 px | -24 px |
| settings.css | `.settings-look-avatar`  | `margin-top` | -44 px | -48 px |
| slots.css | `.sl`  | `gap` | 44 px | 48 px |
| slots.css | `.sl-machine`  | `border-radius` | 20 px | 16 px |
| solitaire.css | `.sol-play`  | `gap` | 28 px | 24 px |
| sudoku.css | `.sudoku-play`  | `gap` | 28 px | 24 px |
| uno.css | `.uno-table`  | `padding` | 28 px | 24 px |
| uno.css | `.uno-table` (max-width: 600px) | `gap` | 28 px | 24 px |

## Before and after

Chrome screenshots compare the same CSS selectors on `70a7d52` and after migration. The public games use the Docker preview with guest data. Sudoku generates a new board on each visit. The remaining examples use isolated HTML fixtures with the project's stylesheets and sample content. Each panel shows the previous layout on the left and the new layout on the right.

![Guest Roulette, Slots and Sudoku](design-tokens/public.png)

![Blackjack banner, leaderboard and Baccarat illustration](design-tokens/casino.png)

![Color Connect, Doodle, lobby and Matador](design-tokens/games.png)

![Profile initial, settings card, divider and avatar](design-tokens/account.png)

![Solitaire and UNO](design-tokens/tables.png)

## Ten component comparisons at both widths

These 40 Chrome screenshots use the stylesheets from `70a7d52` and `3468155` with identical sample markup. They are full-width crops of isolated components at 375 × 812 and 1280 × 900. Each link opens an original PNG. The measurements come from computed styles at each width. The selection covers the largest type change, prominent rounded surfaces and frequently visible changes to gaps and padding. Mobile overrides keep some values unchanged or reduce the difference.

| Component | Selector | Measured property | 375 px | 1280 px |
|---|---|---|---|---|
| Profile | `.profile-avatar-initial` | `font-size` | [Before](design-tokens/comparison/profile-375-70a7d52.png) / [After](design-tokens/comparison/profile-375-3468155.png) 52px → 41.6px | [Before](design-tokens/comparison/profile-1280-70a7d52.png) / [After](design-tokens/comparison/profile-1280-3468155.png) 52px → 41.6px |
| Blackjack | `.bj-banner` | `border-top-left-radius` | [Before](design-tokens/comparison/blackjack-375-70a7d52.png) / [After](design-tokens/comparison/blackjack-375-3468155.png) 20px → 16px | [Before](design-tokens/comparison/blackjack-1280-70a7d52.png) / [After](design-tokens/comparison/blackjack-1280-3468155.png) 20px → 16px |
| Baccarat | `.casino-art-baccarat` | `border-top-left-radius` | [Before](design-tokens/comparison/baccarat-375-70a7d52.png) / [After](design-tokens/comparison/baccarat-375-3468155.png) 20px → 16px | [Before](design-tokens/comparison/baccarat-1280-70a7d52.png) / [After](design-tokens/comparison/baccarat-1280-3468155.png) 20px → 16px |
| Leaderboard | `.casino-board > .casino-hint` | `padding-left` | [Before](design-tokens/comparison/leaderboard-375-70a7d52.png) / [After](design-tokens/comparison/leaderboard-375-3468155.png) 16px → 16px | [Before](design-tokens/comparison/leaderboard-1280-70a7d52.png) / [After](design-tokens/comparison/leaderboard-1280-3468155.png) 28px → 24px |
| Doodle | `.doodle-tool-row` | `column-gap` | [Before](design-tokens/comparison/doodle-375-70a7d52.png) / [After](design-tokens/comparison/doodle-375-3468155.png) 28px → 24px | [Before](design-tokens/comparison/doodle-1280-70a7d52.png) / [After](design-tokens/comparison/doodle-1280-3468155.png) 28px → 24px |
| Lobby | `.lobby-hero` | `column-gap` | [Before](design-tokens/comparison/lobby-375-70a7d52.png) / [After](design-tokens/comparison/lobby-375-3468155.png) 18px → 16px | [Before](design-tokens/comparison/lobby-1280-70a7d52.png) / [After](design-tokens/comparison/lobby-1280-3468155.png) 28px → 24px |
| Matador | `.mt-board-area .games-zoom` | `margin-top` | [Before](design-tokens/comparison/matador-375-70a7d52.png) / [After](design-tokens/comparison/matador-375-3468155.png) 12px → 12px | [Before](design-tokens/comparison/matador-1280-70a7d52.png) / [After](design-tokens/comparison/matador-1280-3468155.png) 28px → 24px |
| Settings | `.settings-card` | `padding-left` | [Before](design-tokens/comparison/settings-375-70a7d52.png) / [After](design-tokens/comparison/settings-375-3468155.png) 16px → 16px | [Before](design-tokens/comparison/settings-1280-70a7d52.png) / [After](design-tokens/comparison/settings-1280-3468155.png) 28px → 24px |
| UNO | `.uno-table` | `padding-top` | [Before](design-tokens/comparison/uno-375-70a7d52.png) / [After](design-tokens/comparison/uno-375-3468155.png) 28px → 24px | [Before](design-tokens/comparison/uno-1280-70a7d52.png) / [After](design-tokens/comparison/uno-1280-3468155.png) 28px → 24px |
| Color Connect | `.cc-play` | `column-gap` | [Before](design-tokens/comparison/color-connect-375-70a7d52.png) / [After](design-tokens/comparison/color-connect-375-3468155.png) 28px → 24px | [Before](design-tokens/comparison/color-connect-1280-70a7d52.png) / [After](design-tokens/comparison/color-connect-1280-3468155.png) 28px → 24px |
