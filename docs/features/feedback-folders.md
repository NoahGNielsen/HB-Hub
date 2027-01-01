# Feedback folders and In progress

The admin panel's Feedback page (`/admin/feedback`) works like a file explorer. All site admins share the same folders.

## What it does

- **Folders**: make, rename, move and delete your own, up to 6 deep and 200 in all. New feedback lands right under **Feedback**. The way to the open folder is at the top, and every folder shows how much is right in it (the folders inside it have their own numbers) and, in orange, how much of that is new. **Everything** shows and counts all feedback, whatever folder it's in.
- **Moving**: drag feedback by its handle, or a folder, to any folder. Dragging one that's selected takes all the selected ones along. **Move selected** and the folder's **Move** do the same without dragging (phone, keyboard).
- **In progress**: **Start** puts feedback in progress with a site admin (yourself unless you pick another) and the time. **Hand over** gives it to another admin, **Stop** makes it seen again, and Mark as done finishes it. If somebody else changed who's on it since your page was drawn, nothing happens and you're told.
- **Live**: the page asks for changes every 8 seconds while it's visible, but waits while you're typing, picking or dragging.
- **Deleting a folder** that isn't empty warns about what's in it. The folders inside it are deleted too, but the feedback never is: it moves up to the folder it was in. If the contents changed after the warning, nothing is deleted.

## Data model

| Where | Column | What |
| --- | --- | --- |
| `HBHub-FeedbackFolders` | `folderId` | Primary key |
| | `folderParentId` | The folder it's in, `NULL` at the top. Foreign key to itself, `ON DELETE CASCADE` |
| | `folderName` | 1-60 characters, not used twice in the same folder |
| | `folderCreatedByUserId`, `folderCreatedTimestamp` | Who made it, and when |
| `HBHub-Feedback` (new columns) | `feedbackFolderId` | The folder it's in, `NULL` at the top. `ON DELETE SET NULL`, so a folder can never take feedback with it |
| | `feedbackProgressUserId`, `feedbackProgressTimestamp` | Who's working on it, and since when |

The status isn't a column, it comes from the timestamps: done, otherwise in progress (`HBHUB_FEEDBACK_PROGRESS_SQL`), otherwise seen, otherwise new. The live site and the test sites share the database, so a site with older code shows feedback in progress as seen, or as new when it has no Mark as seen yet.

## Files

| File | What |
| --- | --- |
| `src/admin/feedback.php` | The page, its forms and the JSON for the script |
| `src/assets/php/feedbackExplorer.php` | Draws the tree, the open folder and the feedback |
| `src/assets/php/feedbackFolders.php` | The folders' rules: make, rename, move, delete, move feedback |
| `src/assets/php/feedback.php` | The statuses, and `hbHubFeedbackAssign()` for Start, Hand over and Stop |
| `src/assets/js/feedbackExplorer.js` | Dragging, sending without a reload, live updates |
| `src/assets/js/admin.js` | The popup, with the warning (`data-warning`) |
| `src/assets/css/admin.css` | The looks |

## Test cases

| # | Do | Should happen |
| --- | --- | --- |
| 1 | Make "Ore miner", then "ORE MINER" next to it | The second is refused |
| 2 | Make a folder with no name, or 61 characters | Refused |
| 3 | Make a folder 7 deep | Refused |
| 4 | Move a folder into itself or a folder inside it | Refused |
| 5 | Two admins move two folders into each other at once | At most one works, no folder disappears |
| 6 | Drag two selected feedback to a folder, then reload | Both are in it, its counter goes up and the one of the folder they came from goes down |
| 7 | Both admins press Start on the same feedback at once | Exactly one gets it, the other is told |
| 8 | One admin presses Start while the other has the page open | It shows up there within about 8 seconds, with name and time, and what's selected stays selected |
| 9 | Hand over, Stop, Mark as done, then Mark as new | Other name and time, seen, done, and new with nobody on it |
| 10 | Give feedback to somebody who isn't a site admin (changed form) | Refused |
| 11 | Delete a folder with folders and feedback in it | A warning with the right numbers, then the feedback is in the folder above |
| 12 | Something is added to the folder after the warning | Nothing is deleted |
| 13 | Delete the folder that's open | The folder it was in opens |
| 14 | Open the page or send its forms as a normal user | 404 |
| 15 | Send a form from another site | Refused |
| 16 | Turn JavaScript off | Folders, Move selected, Start and Stop still work |
