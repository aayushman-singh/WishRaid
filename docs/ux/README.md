# Wishmallow visual and navigation review

17 December 2026 · [Live site](https://wishmallow.aayushman.dev) · Application revision `f9f0f46`

**Keep the visual design. Fix the paths into gift giving.** The cream background, dark plum text and pink buttons make the next action easy to identify. The strongest sequence is Home, event, then product link. Guests have more work to do when they need to compare events or find a gift.

This review uses live interactions and screenshots in Microsoft Edge through Playwright. It includes 320, 390 and 1280 pixel widths. These are reviewer observations. No participant study or physical phone test took place.

## Follow-up on 17 December 2026

Revision `812d496` addresses the six findings below. The original screens remain for comparison.

| Check | Result |
| --- | --- |
| Public search and Back | Five Wedding results remained. The browser restored the original scroll position of 807 pixels. Search text stays out of the URL. |
| [Empty My gifts](nav-empty.png) | The page links directly to public events. A guest with an active invitation also reached the Invitations heading from this page. |
| Listing preview | The public excerpt matched the owner preview. A guest found the event by code. A code grants no private access. |
| [Mobile creation](nav-preset390.png) | After My birthday, the bottom of the submit button was at pixel 557 on a 390 × 844 viewport. All 24 presets passed. |
| Follow after sign-in | The selected row received focus and required confirmation. The follow, unfollow and privacy checks passed. |
| [Home without a side panel](nav-expanded.png) | At 1280 pixels, the eight badges filled four columns. |

Playwright checked directory event `91f447d6-21c8-44a8-ba1e-a7e07a6d0d4a`, invitation event `efb43714-c14f-4bcf-aa1a-ff67b01e4637` and account `routes-dfe04db3`.
The public directory passed a two-minute Bombadil run with `directory.bombadil.ts`. The trace includes event links, sign-in and Close actions.
The local Ubuntu trace is `/tmp/wishmallow-nav-1797454890.trace`.
The mobile checks used browser viewports. The physical phone keyboard remains unverified.

## What works

| Start | Add a wish | Share |
| --- | --- | --- |
| ![Home shows Create event beside the mascot](ux-home.png) | ![Product link and Import gift above the sharing controls](event-add-1.png) | ![Level two points to Share wishlist](events-1.png) |

- The [landing page](ux-landing.png) gives hosts and guests separate actions. The mascot leaves the instructions clear.
- The banner changes as the host makes progress. It leads to the correct field or button.
- The [guest view](inventory.png) shows product, priority and price together. Registration kept the chosen wish in focus.
- The [avatar menu](ux-menu.png) fits at 320 pixels. Escape closes it. No horizontal overflow appeared in the sampled views.
- The [desktop event page](ux-wide.png) separates existing lists from creation. The [mobile list](two-events.png) shows date, privacy and wish count together.

## Original findings in priority order

| Priority | Evidence | Change | Check after the change |
| --- | --- | --- | --- |
| 1 | **Back clears search.** In Public events, search for Wedding, open a result, then use browser Back. Five matches became all nine events. The search field cleared. This happened twice. | Restore the query and scroll position for that history entry. | Back returns to the same five matches and the same row for this data set. |
| 2 | **The empty [My gifts](ux-gifts.png) page has no next action.** It asks users to reserve or join a group. Finding a list requires leaving the page through My events. | Add a **Browse public events** link and a link to invitations when available. | A new buyer can open a list directory in one selection. |
| 3 | **Public events can look identical.** The [directory](ux-public.png) showed two Wedding rows with the same date, wish count and no public host name. Several test events were visible. | Show a short public description. Prompt the host to preview the listing before publication. Keep names optional. Return test events to private even when a test fails. | Guests can distinguish similar events without opening each one. Never expose a sign-in name. |
| 4 | **The last step of creation is easy to miss.** After [My birthday](ux-preset.png) at 390 × 844, the top of Create private list was at pixel 926. Two rows of navigation and more presets occupied much of the first screen. | Collapse the preset choices after selection. Keep a **Change preset** action. | Check that the date and submit action remain easy to reach on a phone with the keyboard open. |
| 5 | **Sign in to follow requires another selection.** Sign-in preserved Wedding and all five results. The selected event still said Follow. | Return focus to that row and ask the user to confirm the follow. | The selected row is clear. No other event changes. |
| 6 | With the wall hidden, [desktop Home](ux-desktop.png) leaves the right column empty below the banner. | Expand the badge grid when the wall is absent. | Check both wall settings at 1280 pixels. |

## Coverage of the [25 flows](../../USER-FLOWS.md)

| Flows | What the run confirmed | Limits |
| --- | --- | --- |
| A1–A5 | Password registration, sign-out and return, saved nickname, wall setting, avatar, saved birthday date, menu and banner. | Google served both buttons. No personal Google login. Friend visibility of birthday was not independently checked. |
| H1–H4 | All 24 presets, past events, two private lists, edit, invalid and duplicate links, import, archive, restore, priority and price sorting. | Apple and boAt returned ₹27,900 and ₹799. Shop availability can change. |
| H5–H7 | Private invite, group access, public discovery, withdrawal, private reply and event approval. | Link expiry and removal of access also had service checks. No real address was disclosed. |
| G1–G4 | Search, follow, unfollow, public read, anonymous visitor registration, solo reservation, release and visibility to a second buyer. | The run did not wait 48 hours for automatic expiry. |
| G5–G6 | Two contributors used the interface to split a price, pledge, volunteer, tie and change a vote. Five contributors used the service to check voting, message access and release. | Five-person coordination was a service test. |
| G7–G9 | The buyer could open the payment form. Empty details produced an error. An address request and reply reached the correct accounts. | No bank details, money transfer, purchase, shipment, gift opening or thank-you. Those completion steps remain unverified. |
| S1–S3 | Friend request, acceptance, group, wall note, private message, read state, secret mission and roulette. | No external messages. |
| S4 | Locked preview, first unlock, public card, copy, image download, share destinations and one-time announcement. | Ran the private portion of the badge check. No social post or third-product unlock. |

## Run evidence

Run these commands from the project root. Acceptance checks create live records. Some publish events temporarily or change the clipboard.
The tests use the production site. Keep passwords and private invitation links out of reports.

| Check | Result and record reference |
| --- | --- |
| `npm test` | 16 passed. |
| `node auth-acceptance.mjs` | Both Google buttons returned HTTP 200. Old directory URL redirected correctly. |
| `node events-acceptance.mjs` | Passed. Event `d22d90f8-740a-42b9-b15c-9fbc518db853`. |
| `node inventory-acceptance.mjs` | Passed. Events `d6fdb4a0-dec7-4d20-8125-499ff880ca93` and `f00dc9a3-5d9c-43a7-97ac-c1d2cf1db7a1`. |
| `node directory-acceptance.mjs` | Passed. Event `e329e406-eae2-4a37-9da8-feb4bbd5d4f4`. |
| `node acceptance.mjs` | Passed. Event `93a1910a-83ad-43a0-857b-5a47e9af2816`. Gift `177e1e60-3719-4442-9326-81718dfca799`. |
| `node community-acceptance.mjs` | Passed. Event `61eca260-08f5-45d0-9295-5a223e4f1cb6`. |
| `node group-acceptance.mjs` | Passed. Event `2c3e595a-8098-4b60-8387-c72206e20c27`. |
| Selected Playwright steps from `badge-acceptance.mjs` | Passed through the first earned badge and share preview. Private event `68b0c48a-b1ff-474d-a6fe-5719d333655d`. |
| Additional Playwright navigation checks | Accounts `ux-c145819` and `ux-1031a62`. Checked settings, birthday, search, browser Back and viewport dimensions. |
| Bombadil with `auth.bombadil.ts` | Two minutes on the live home page. At most one open dialog. No violation. Local trace at `/tmp/wishmallow-audit-1797454089.trace` in Ubuntu. |

Three acceptance scripts initially read the description metadata instead of the event text area. After the selector correction in `0eba6d2`, all three passed.
