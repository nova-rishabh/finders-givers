# Finders Givers

A lost and found board for a school or colony, where a claim needs proof.

Built for NYPO 2026, Round 3 (Vibecoding), Junior Track: "Virtual Lost & Found Board".

Live: https://nova-rishabh.github.io/finders-givers/

## The problem

Anyone can look at a found calculator and say "that's mine". Most lost and found boards also make you post a phone number for strangers to see. This board fixes both.

## See it in 30 seconds

![A 24-second tour: home page, sign in, the board, an item, the five-step hand-back walkthrough and the school map](docs/tour.gif)

1. Open the live link. The home page shows what the board is for.
2. Press "Sign in" and pick a demo student, such as Aanya.
3. On the board, press "See how a hand-back works". It walks through a full claim in five steps without changing the shared board.
4. To try it for real, open a second tab, sign in as Mateo, and claim Aanya's found keys with the answer to the proof question.

The staff desk (footer link) opens with the demo code 2026.

## Screenshots

| The board | An item, with a possible match |
|---|---|
| ![The board with luggage-tag cards and filters](docs/board.jpg) | ![An item sheet with its photo and details](docs/item.jpg) |
| **The walkthrough: the finder checks the answer** | **The office ledger** |
| ![Step 3 of the hand-back walkthrough](docs/walkthrough.jpg) | ![Charts of where and what goes missing](docs/ledger.jpg) |

## How it works

1. **Post** a lost or found item: name, category, where, when, a short description and an optional photo.
2. **Browse** the board. Filter by Lost or Found and by category, or search.
3. **Claim with proof.** Whoever posts a found item sets one question only the owner could answer, such as "What sticker is on the lid?". Pressing "This is mine" asks you that question. The finder reads the answer and accepts or declines.
4. **Chat in the app.** A private chat opens only after the finder accepts. There is no phone or email field anywhere, and the chat stops messages that contain one. For a lost item, the button is "I found this" and the chat opens at once.
5. **Hand back with a code.** The owner gets a 4-digit code and tells it to the finder only when the item is in their hands. The finder enters it, and the item leaves the board and moves to the Returned page. The owner can leave a thank-you note.

Possible matches are suggested between lost and found posts, with the reasons shown: same category, shared words such as a colour, same place, and dates that fit.

## More in the build

- **Match alerts.** Your own posts get a "possible match" alert at the top of the board, and the post form shows likely matches while you type.
- **Share and print.** Every item has its own link, and a printable notice for a real notice board. The proof question is never printed.
- **My posts, sorting and editing.** Filter to your own posts, sort by newest, oldest or missing longest, and edit a post.
- **The office ledger.** Where and what goes missing, the return rate, average days to return, a thank-you wall and top finders. Every number is computed from the stored posts.
- **Map of the school.** A simple plan of the school shows where things are lost (yellow dots) and found (green dots). Tap a place to filter the board to it.
- **Watch for something.** Save a few words, such as "red umbrella", without posting. Matching finds already on the board are listed, and a new matching find brings an alert.
- **Safety.** The chat and thank-you notes refuse phone numbers and emails, and a declined claimer gets one more try.
- **Home page.** Signed-out visitors see what the board is for: live counts, real listings, how a hand-back works, and a "Why it works" section, with gentle animation that turns off for people who prefer reduced motion.
- **Install the app.** On Android and desktop Chrome, an "Install the app" button on the home page adds Finders Givers to the home screen; it opens full screen and keeps working offline. On iPhone, the button explains Share, then Add to Home Screen. (The button only appears when the browser offers installing.)

## Requirements covered

| Requirement | Where |
|---|---|
| Post a lost or found item with name, category, where, when, description | Post tab |
| Browse all listings; filter Lost vs Found and by category | Board tab |
| Connect finder and owner without public phone numbers or emails | "This is mine" with a proof question, "I found this", Messages tab |
| Mark as Returned so it leaves the active board | Hand-back code in the chat, or "Mark as returned" on the item page; then Returned tab |
| Search bar | Board tab |
| Photo upload | Post tab (photos are shrunk in the browser) |
| Auto-suggest matches | Item page, "Possible matches" |
| Mobile-friendly design | Bottom tab bar and single-column board on phones |

## Try both sides

The site opens on a home page. Press "Sign in" and pick a demo student, or make a profile with a first name and class. "Look around first" lets anyone browse without signing in. "Sign out" in the header goes back to the home page. Sign-in is by profile, not password (see Known limits). Open the site in two tabs to be two people at once; the tabs update each other live.

## Shared board

Every device sees the same board. Posts, claims and chats are saved to a small Supabase table (`supabase.sql`) and refresh every two seconds. If the network drops, the app keeps working from the copy saved on the device, and it can be installed to the home screen.

The key in `js/config.js` is Supabase's publishable key, which is made to be public. Row level security limits it to that one table. No phone numbers, emails or passwords are stored anywhere.

## Lost property desk

The footer link opens the staff side: review reported listings and chats, log items handed in at the office, close listings nobody claimed, download a CSV, and print the day's found list for a real notice board. It opens with a staff code; the demo code for judges is 2026. A "Restore sample listings" button puts the sample board back if testing changed it.

## Tests

Open `tests.html` on the live site. It runs 47 checks on the matcher, the data layer and the contact blocker, in the browser, without touching real data.

## Known limits

- Sign-in has no password. People pick or make a profile, so anyone could act as anyone. A real school would connect its own sign-in.
- The demo table is open to anyone with the link, which suits a demo and not a real school.
- The listings on first open are sample data, and the footer says so. The sample photos were made with an AI image model.
- Match scores come from words, category, place, dates and the main photo colour. They do not recognise objects in photos.

## Stack

Plain HTML, CSS and JavaScript. No framework, no build step, no external libraries. Supabase (Postgres) for the shared board, called with plain `fetch`. Service worker for offline use. Fonts: Bricolage Grotesque and Atkinson Hyperlegible from Google Fonts.

## Files

- `index.html`, `styles.css`: page shell and design
- `js/store.js`: saving, cross-tab sync, helpers
- `js/data.js`: sample listings
- `js/app.js`: board, posting, filters, search, returned
- `js/claims.js`: proof claims and private chat
- `js/match.js`: match suggestions
- `js/alerts.js`, `alerts.css`: match alerts and the first-visit guide
- `js/insights.js`, `insights.css`: the office ledger
- `js/desk.js`, `desk.css`: lost property desk
- `js/live.js`, `live.css`: new-post alerts and sync status
- `js/campus.js`, `campus.css`: school map and watch list
- `js/home.js`, `home.css`: home page, sign in and sign out
- `fixes.css`: small layout fixes for phones and tablets
- `js/pwa.js`, `sw.js`, `manifest.json`, `icons/`: install and offline, app name and icons for installing
- `tests.html`, `js/tests.js`: browser tests
- `js/config.js`, `supabase.sql`: shared database

## How it was built

Built during the round with Claude Code (AI tools are allowed and encouraged in this round): the idea, the plan and the shared data layer first, then parallel agents for design, the board, claims, matching, the desk and tests, a review agent that looked for breaks, and testing in the browser. All code was written for this event.
