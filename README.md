# DibsOnDat

Each event has one wishlist. The owner can publish the event or share a private invitation.
Anyone who has the correct link can read the list. Sign in to reserve or pledge.
The host sees names only for shipping requests. Group members see each other and their pledges.
Select Refresh to get new messages and votes.

1. Paste a product purchase link. The shop must publish the name, photo and price in Indian rupees.
2. Give guests the event link. A private invite grants access to anyone who has it.
3. Ask buyers to send a shipping request. Verify their identity outside the app before you select Add friend.
4. Enter the shipping address under Party access and shipping. Only approved solo buyers and selected group buyers get it.

New contributors can read messages sent after they join. Messages stay when someone leaves.
After full funding, contributors can volunteer, pass or vote.
A volunteer who receives more than half of all contributor votes becomes the buyer.
If everyone responds and only one person volunteers, that person becomes the buyer.
Contributors can change votes to resolve a tie.
The buyer can share a Unified Payments Interface (UPI) ID, bank details, or both.
Guests who lose access also lose solo reservations and unlocked pledges.
Sharing payment details locks the group. Verify the payment details separately. DibsOnDat moves no money.

## Operation

1. Install Node.js 22.23.1 and run `npm ci`.
2. Run `npm start`. Open http://localhost:3548.
3. Run `npm test` for the live product import checks.
4. Run `node acceptance.mjs` with Microsoft Edge installed for the production check.
   This creates accounts, an event, reservations, pledges, votes and an address request.
   It writes a private invite to the clipboard.
5. Run `node group-acceptance.mjs` to check five contributors on the live site.
   This creates a private event and checks chat access, votes and reservation release.

The production service uses wishraid.service behind Caddy.
Set GOOGLE_CLIENT_ID in /etc/wishraid.env only after you register the site origin with Google.
Restart wishraid after changes. Password accounts and Google accounts are separate.
There is no password recovery. The database stores shipping and payment details in plain text.
Protect the database and backups. The app uses the shop image URL directly.
The importer reads Open Graph tags and structured product offers. It rejects missing or ambiguous prices.
