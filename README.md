# Wishmallow

**One wishlist per event. Friends can reserve a gift or split its cost without spoiling the surprise.**

[Open Wishmallow](https://wishmallow.xyz/) · [Browse public events](https://wishmallow.xyz/?view=events&section=public) · [User guide](GUIDE.md) · [Contribute](CONTRIBUTING.md)

[![Wishmallow homepage with the gift box mascot and event controls](public/wishmallow.png)](https://wishmallow.xyz/)

## How it works

1. Create an event and paste product links into the wishlist.
2. Share a private invitation or publish the event in the directory.
3. Reserve a gift alone or join a group. Group members can see each pledge and vote for a buyer.

Wishmallow records pledges. It does not transfer money. Anyone with a private invitation link can read the list.

## Run locally

1. Install Node.js 22.23.1.
2. Clone the repository and start the app.

   ```sh
   git clone https://github.com/aayushman-singh/WishRaid.git
   cd WishRaid
   npm ci
   npm start
   ```

3. Open [localhost on port 3548](http://localhost:3548). Use a password account for local access.

Keep `wish.db` and `wish.db.key` private. See the [operations guide](GUIDE.md#operation) for backups and configuration.

## Project links

[User flows](USER-FLOWS.md) · [Design review](docs/ux/README.md) · [Report a bug](https://github.com/aayushman-singh/WishRaid/issues/new/choose) · [Security reports](SECURITY.md)

## License

[MIT](LICENSE) © 2026 Aayushman Singh. Keep the copyright and permission notices in all copies or substantial portions of the software.
