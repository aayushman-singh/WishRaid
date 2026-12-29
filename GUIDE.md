# Wishmallow

Open [Wishmallow](https://wishmallow.xyz).

See the [user flows](USER-FLOWS.md) and the [navigation and visual review](docs/ux/README.md).

Each event has one wishlist. The owner can publish the event or share a private invitation.
Anyone who has the correct link can read the list. Sign in to reserve or pledge.
The host sees names only for shipping requests. Group members see each other and their pledges.
Select Refresh to get new votes. Chat checks for messages every four seconds while the page is visible.
The event page waits ten seconds after each reply before it checks for event changes.
Both checks stop when you hide the tab. They resume when you return.
Inbox shows the latest 100 notices and messages. Choose Personal for direct messages, wall notes and friend requests.
Choose Events for joined chats and event notices. All combines both groups.
Select a chat notice to open its conversation. Repeated notices for one thread share one entry.
Under My events, select Public events to search by title, public host name or event code.
Public events and Following show current and future lists first. Select Include past events to see older lists.
Use Back to restore your search and position.
Anyone can browse this directory. Set a public host name in Account settings or select Add host name on the event.
The host name on the event takes priority over the account setting. Publishing requires a public host name.
Older listings without a public name show Host name not set. The owner can add one from the event page.
Each listing shows a short description and the first eight characters of its event ID. The code gives no private access.
Your sign-in name stays out of the directory. Check the preview before you publish.
Sign in and select Follow to save an event under Following. If you start as a guest, select Confirm follow after sign-in. Hosts cannot see who follows them.
Following gives no access to private events or delivery addresses. Making an event private removes its followers.
My events lists your events, invitations and past events. Dates use India Standard Time.

### Link previews

The homepage and [public directory](https://wishmallow.xyz/?view=events&section=public) appear in the [sitemap](https://wishmallow.xyz/sitemap.xml).
Individual events, badges and account pages ask search engines to exclude them.
A published event preview uses the event title, public host name and description excerpt.
Private invitations have a generic preview. If you make an event private, other services can keep an earlier preview.
Do not include addresses or invitation links in a public description.

### Yearly events

1. Select My birthday, Anniversary or a [festival](docs/festivals.md). These presets select Repeat yearly. Other presets select Once.
2. Check the date and Repeat setting. Select Create private list.
3. On an existing list, select Repeat yearly or Stop repeating.
4. To change the name, date or occasion, select Edit event. Select Save event.

After the event day ends, the same link shows the next date.
A 29 February event repeats on the next 29 February.
Check local festival dates. You can change this year's date without changing the festival for later years.
Stop repeating keeps the current date. A past event accepts no new reservations or pledges.
Guests get a notice when the host changes the date or name.
An open event page checks for changes every six seconds.

Unfulfilled wishes stay on the list. A reservation keeps its original time limit.
Pledge deadlines move by the same number of days as the event.
When an event starts a new year or reopens, each contributor must confirm an unpaid pledge again.
Open My gifts to confirm or decline. The total includes only confirmed amounts.
Purchased gifts and groups with payment details stay in Gift history when the list repeats.
Buyers can still record delivery. Owners can open delivered gifts and send thanks.
Archived wishes stay archived.
To remove a wish permanently, select Edit wish, Delete wish, then confirm the product.
You cannot delete a wish with a reservation, pledge, payment, purchase or delivery. You can archive it.

### Birthday lists and reminders

1. Open Character & birthday to change your birthday.
2. Confirm the new date to move your yearly My birthday lists. Cancel keeps their dates.
3. Open Account settings. Under Inbox reminders, select a time or Off for each type. Save the settings.

Home and Friends link to a friend's birthday list only if you have access and the birthday matches.
The inbox shows event and birthday reminders seven days in advance by default.
The other defaults are one day before a pledge deadline and six hours before a reservation expires.
Wishmallow removes reminders that no longer apply.

### Gift ideas

1. Open a wishlist that you own.
2. Under **Add to my list**, select a product name to check the shop page.
3. Select **+ Add** to import the product at the current shop price.
4. Select **More ideas** to see other products. You can also paste a shop link.

Select **Personalize gift ideas** on your profile or wishlist to change your age range or interest.
Both settings are optional and private. Your birthday month and day do not give the app your age.

Wishmallow ranks products from a small catalog. It uses the occasion and your preferences.
For weddings, it gives priority to mixers, washing machines and refrigerators.
It tracks the categories of your last 12 recognized additions across lists, including pasted links.
Newer choices have more weight. Guests cannot see your recommendations.
Select **Forget past picks**, then **Save preferences** to clear this history.
Your gifts stay on your lists. New additions start a new history.

### Friends and gifts

Use Friends to request or accept a connection, send a private message, or save a group.
1. Open Friends. Select Edit profile to change your @username or display name.
2. Select Copy username to share your @username.
3. In Find people, search by display name or @username. Select Add on the correct profile.
   You can also enter an exact username with or without @ and select Send request.
4. Ask your friend to open Friends and select Accept.

Use the new username for password sign-in. Google sign-in stays the same.
Only you can use your previous usernames again. Friend requests use your current username.
Display names can repeat. They do not change your public event host name.
Accounts appear in Find people by default. Select Edit profile and Hide me from Find people to leave the directory.
Only signed-in users can see the directory. It shows your character, display name and @username.
People can still send requests with your exact username when you hide your profile.

1. In Friends or Account settings, select Add photo. Choose a JPEG, PNG or WebP file up to 5 MB and 32 megapixels.
2. Check the square preview. Select Save photo.
3. To change the pixel frame, select Character & birthday. Compare the six frames. Choose a character and save your profile.
4. Select Change photo to replace or remove the photo.

Only you and accepted friends can see your photo. Find people always shows your character.
Removing a friend stops new requests for your photo. It cannot remove copies they already saved.
Select Sign out everywhere in Account settings to end all sessions. Sessions expire after 30 minutes of inactivity or seven days.
Background chat checks do not extend a session.
Open the avatar menu and select Character & birthday to choose a character. You can share your birth month and day with accepted friends.
Leave both fields private to remove your birthday. The app encrypts profile data.
Use Account settings to change the nickname on Home or hide your private wall.
Home shows eight achievements and thank-you cards for gifts you helped send.
Select a badge to see a larger preview. Three badges hide their names and goals until you earn them.
Badges stay on your account after you release a reservation or leave a group.
The app announces each new badge once. Turn on reduced motion on your device to disable badge animation.
Select a platform on the unlock banner or an earned badge to open its share page.
The share link is the same for everyone with that badge. It contains no account or event information.
Select Share to copy the link or save the image. Run `node build-cards.mjs` after changes to the mascot, badge artwork or titles. This also updates the Apple touch icon.
The wall also shows up to five notes from current friends in your last 100 inbox entries.
Use Write a wall note under Friends to send one. Private messages stay in the inbox.
Open an event to see its wishlist. The level banner suggests a step for your next event.
Select My birthday when you create an event to use your saved birthday. Check the date before you create the list.
Choose a preset or select More occasions to fill in the event name and description. Select Change preset to see the choices again.
Owners can change the description on the event page. Anyone with event access can read it.
Friends shows the gifts you helped deliver to each friend.
Sort wishes by priority or price. Guests can select a gift before sign-in and confirm the reservation after sign-in.
A group invitation gives each current member access to that event.
Removing a friend does not revoke a previous invitation. Expire the invite to revoke access.

### Shop links

1. Paste the product link under Add to my list. The shop must provide a name, photo and rupee price.
2. Give guests the event link. Anyone with a valid private invitation can read the list.
3. Select Full product name to see a long name. The card shows up to 48 characters.
4. Select the shop button, photo or title to open the product in a new tab. Check the variant before you buy.

### Shipping for hosts

Public and private lists use the same address rules. You can publish a list without an address.
Friends who reserve a gift or become the selected group buyer can see your saved address automatically.
Other buyers need your approval. The same rules apply to a post office box.
An invitation, a follow, a friend request or a pledge alone never gives access.
Never put your address in the event description, a wish, a message or a reply.

1. Open the event. Select Event access and shipping.
2. Select Add private address. Enter the delivery address. Select Save address.
3. Open a pending request from My events or select Open shipping in your inbox.
4. Check the account name and message. The request shows how the buyer joined. It hides the gift.
5. Use Reply privately if necessary. Confirm the identity of the buyer before you share your address.
6. Select Approve address or Deny address. The buyer gets an inbox notice.
7. Select Revoke address to stop further access. A buyer can keep a copy of an address they already saw.

Friends who buy can see the new address when you change it. Other buyers need approval again.
Removing a friend ends automatic access. Revoke a separate approval to end that permission.
If you deny or revoke access, that buyer needs approval even if you become friends.
Removing the address stops access for everyone. Changing the event date closes previous requests.

### Shipping for buyers

1. Sign in. Reserve a gift or become the selected group buyer.
2. If you see Friend access, select Show address. You can use the address for delivery.
3. Otherwise, select Ask for shipping details. Enter a note and select Request shipping details.
4. Check Shipping details or the inbox for the decision. Use Open shipping to return to the event.
5. After approval, select Show address. Use the address only for delivery.

Wishmallow checks your access each time you open the address. Notifications never include the address.
Access applies to your account and this event. It ends when you lose entry or have no more gifts to deliver.

### Wish details

Use Edit wish to add size, colour, priority and a pledge deadline.
Archiving hides the wish from new guests. Restore it to make it available again.
Wishmallow checks open gifts hourly for prices that are at least 24 hours old.
Select Check price for a new shop check. Wishmallow also checks before each reservation or pledge.
Review a changed price before you commit. A failed check or an item without stock blocks new commitments.
After a price change or loss of stock, contributors must confirm unpaid pledges again.
A new solo reservation expires after 48 hours. The app checks the time on each request.
When My gifts is empty, open public events or available invitations from that page.
Use My gifts to review your reservations and pledges. A purchase locks the gift.

## Pledges

1. Select Pitch in below Reserve solo.
2. Enter your pledge or check Split equally. The form divides the remaining price by the contributor count including you.
   The first split assumes two people. Wishmallow rounds up to the next paisa and keeps other pledges unchanged.
3. Clear the checkbox to restore your manual amount. Select Pledge to confirm.
4. Use Change pledge before buyer selection. The available balance includes your previous pledge.

## Group chat

1. Reserve a gift, pledge or receive a direct friend invitation to enter the event chat. Following alone gives no access.
2. Open Group chat at the bottom right. On small screens the panel starts closed. Main contains event messages.
3. Select Gift chat on a gift that you support or select its tab. Only its pledgers can read this thread.
4. Select Main to return. The panel keeps separate drafts while you switch tabs. Select the header to minimize it.

Hosts cannot read these conversations. New members can read messages from the time they join.
Leaving a gift removes access to its thread. Each event chat and gift thread keeps up to 500 messages.
The app removes messages after 90 days during daily cleanup or when a participant sends a message.
For older messages without timestamps, the period starts at migration.

## Payments and delivery

After a payment, the contributor records the transfer. The buyer confirms receipt separately.
The buyer can add an anonymous card after purchase. After delivery, the host can open the gift from the event date.
The host can send a thank-you to the group. Gift roulette uses available items within the selected budget.
Invited guests can post secret missions. The host cannot see them. A new invitation link starts a new thread.

New contributors can read messages sent after they join. Messages stay when someone leaves.
After full funding, contributors can volunteer, pass or vote.
A volunteer who receives more than half of all contributor votes becomes the buyer.
If everyone responds and only one person volunteers, that person becomes the buyer.
Contributors can change votes to resolve a tie.
The buyer can share a Unified Payments Interface (UPI) ID, bank details, or both.
Guests who lose access also lose unpurchased solo reservations and unlocked pledges.
Sharing payment details locks the group. Verify the payment details separately. Wishmallow moves no money.

## Operation

1. Install Node.js 22.23.1 and run `npm ci`.
2. Run `npm start`. Open http://localhost:3548.
3. Run `npm run check` for local checks. Run `npm test` for the full suite. It reads live shops and needs a published event.
4. Run `node acceptance.mjs` with Microsoft Edge installed for the production check.
   This creates accounts, an event, reservations, pledges, votes and an address request.
   It writes a private invite to the clipboard.
5. Run `node group-acceptance.mjs` to check five contributors on the live site.
   This creates a private event and checks chat access, votes and reservation release.
6. Run `node community-acceptance.mjs` to check friends, invitations, messaging, roulette and character selection on the live site.
7. Run `node inventory-acceptance.mjs` to import two products, check card alignment, change priority, sort and delete a wish.
8. Run `node events-acceptance.mjs` to check all presets and open a past event on the live site.
9. Run `node badge-acceptance.mjs` for live badge previews, announcements, reduced motion, reservation release and sharing. This check copies a badge link and downloads its image.
10. Run `node directory-acceptance.mjs` for publication, search, following and private access.
11. Run `node chat-acceptance.mjs` for host names, splits, chat access and inbox filters. This creates accounts, an event, gifts, pledges and messages.
12. Run `node security-acceptance.mjs` to check the sign-in controls and revoke two sessions for a new account.
13. Run `node yearly-acceptance.mjs` to check the next date, open wishes and gift history.
14. Run `node calendar-acceptance.mjs` to check birthday access, date changes, prices, reminders and pledge confirmation.
15. Run `node shipping-acceptance.mjs` to check shop links and address approval on private and public lists.
    Run `node shipping-acceptance.mjs --friends` to check friend access, removal, group buyers and approval for other buyers.
    The check uses published India Post office addresses. It clears the address and makes the event private.
    Run the checks in sequence to stay within the service request limits.
16. Run `node polling-acceptance.mjs <public-event-id>` with the event ID from a public link.
    This read-only check opens the event in Edge, selects Refresh and times two event checks.
    It reports the time, action, response status and size. It does not sign in or send messages.
17. Run `node profile-acceptance.mjs` to check usernames, directory visibility, requests, photo access and frames.
    The check creates two accounts. It removes the photo and hides both accounts from the directory.

18. Run `node seo-acceptance.mjs` to check the live page tags, badge image and browser navigation.
    The check creates a hidden account and a wishlist. It publishes the list briefly and restores private access.

### Hosting

Set `ORIGIN` to the site origin without a trailing slash. The default is `http://localhost:3548`.
The server uses this value for canonical URLs, link previews and request checks.
For a different domain, update the absolute URLs in [robots.txt](public/robots.txt) and [sitemap.xml](public/sitemap.xml).
Run `npm run build:preview` with Microsoft Edge to build [the share image](public/share.png) from the app artwork.

The production service uses wishraid.service behind Caddy.
Set GOOGLE_CLIENT_ID in /etc/wishraid.env only after you register the site origin with Google.
Cloudflare provides DNS for wishmallow.xyz. Caddy serves HTTPS and redirects www and the previous domains.
The redirect keeps the path and query. Users must sign in again on the new domain.
Restart wishraid after changes. Password accounts and Google accounts are separate.
There is no password recovery. The app encrypts event records and inbox contents with AES-256-GCM. Account names and relationships remain outside that encryption. The database stores session token hashes.
The app uses a keyed digest of the Google subject identifier. Existing Gmail accounts link on the next verified sign-in.
Before upgrading, back up the database and encryption key separately. The first start migrates existing sessions and account references.
Use `journalctl -u wishraid` to review request failures, rate limits, session expiry and account-wide sign-outs.
Keep a separate secure backup of /etc/wishraid.key. Loss of this key prevents access to events and messages.
For local use the app creates wish.db.key. With a custom DB path, set WISH_KEY to the key file path.
Protect the database and backups. The app uses the shop image URL directly.
The importer reads Open Graph tags and structured product offers. It rejects missing or ambiguous prices.
