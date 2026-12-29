# Wishmallow

[![Wishmallow · Shared wishlists and group gifts](public/share.png)](https://wishmallow.xyz/)

[![Checks](https://github.com/aayushman-singh/WishRaid/actions/workflows/checks.yml/badge.svg?branch=main)](https://github.com/aayushman-singh/WishRaid/actions/workflows/checks.yml)
[![MIT license](https://img.shields.io/github/license/aayushman-singh/WishRaid?color=ac1746)](LICENSE)
[![Node.js](https://img.shields.io/badge/Node.js-22.23.1-137061)](.nvmrc)

**Make one wishlist per event.** Share a private invitation or publish the list. Friends can reserve a gift or split the cost. The host keeps the surprise.

[Open Wishmallow](https://wishmallow.xyz/) · [Browse public events](https://wishmallow.xyz/?view=events&section=public) · [User guide](GUIDE.md) · [Contribute](CONTRIBUTING.md)

## How it works

1. Choose an occasion and date. Add product links to import names, prices and photos.
2. Find friends by `@username` and invite them. You can also share a private link or publish the list.
3. Reserve a gift or join a group. Contributors record pledges and select a buyer.

Wishmallow records pledges. It does not transfer money. Shop prices use Indian rupees. Dates use India Standard Time.

<details>
<summary>Privacy and link previews</summary>

- Anyone with a valid private invitation can read that list. Keep the complete link private.
- A published event preview can include its title, public host name and description excerpt. A private invitation has a generic preview.
- Signed-in users can search for people. You can hide your profile from the directory. Only you and accepted friends see your photo.
- A public wishlist does not make your delivery address public. Read the [access rules](GUIDE.md) before you share a list.

</details>

## Run locally

1. Install Node.js 22.23.1. This is the version in [`.nvmrc`](.nvmrc).
2. Clone the repository and start the app.

   ```sh
   git clone https://github.com/aayushman-singh/WishRaid.git
   cd WishRaid
   npm ci
   npm start
   ```

3. Open [localhost on port 3548](http://localhost:3548). Create a password account. Google sign-in is optional.

The first start creates `wish.db` and `wish.db.key`. Keep them private. Back them up separately. The key is necessary to read encrypted records.

## Development

| Command | Purpose |
| --- | --- |
| `npm run check` | Check syntax and run tests without live shops or a production account. |
| `npm test` | Run the full suite. It reads live shops and needs a published event on Wishmallow. |
| `npm run build:preview` | Use Playwright and Microsoft Edge to render the 1200 × 630 share card. |

The browser acceptance scripts write to the live site. Read [Contributing](CONTRIBUTING.md) before you run them.

| Area | Start here |
| --- | --- |
| Browser interface and link previews | [App](public/app.js) · [Styles](public/style.css) · [Page metadata](public/metadata.js) |
| Server and storage | [Server](server.js) · [Accounts](security.js) · [Encrypted records](vault.js) |
| Wishlists and events | [Gifts](gifting.js) · [Calendar](calendar.js) · [Shop imports](preview.js) |
| Friends and delivery | [Friends](community.js) · [Profile photos](photos.js) · [Shipping](shipping.js) |

[Self-hosting](GUIDE.md#operation) · [User flows](USER-FLOWS.md) · [Design review](docs/ux/README.md) · [Report a bug](https://github.com/aayushman-singh/WishRaid/issues/new?template=bug.yml) · [Request a feature](https://github.com/aayushman-singh/WishRaid/issues/new?template=feature.yml)

## Community

Follow the [code of conduct](CODE_OF_CONDUCT.md). Report security and privacy problems [privately](SECURITY.md).

## License

[MIT](LICENSE) © 2026 Aayushman Singh. Keep the copyright and permission notices with copies of the software.
