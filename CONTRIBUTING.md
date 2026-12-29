# Contribute to Wishmallow

Start with the [user flows](USER-FLOWS.md). For a large change, describe the problem in a [feature request](https://github.com/aayushman-singh/WishRaid/issues/new?template=feature.yml) first.

## Prepare a change

1. Search [existing issues](https://github.com/aayushman-singh/WishRaid/issues). Use [private reporting](SECURITY.md) for security or privacy problems.
2. Fork the repository. Create a branch from `main`.
3. Follow the [local setup](README.md#run-locally). Use your own local account and database.
4. Make one change at a time. Add a regression test for a bug.
5. Run `npm run check`. GitHub runs the same checks on pull requests.
6. Check the affected flow. For an interface change, check a small screen and a desktop screen.
7. Open a pull request against `main`. Include the issue, verification steps and results. Describe any change to data access.

## Choose the right checks

- `npm run check` runs without network access after installation. Keep checks for local development independent of production credentials.
- `npm test` also contacts live shops and the public site. Some shops restrict access by region. A public event must exist for the shipping privacy check. Report the exact failing check and response code.
- `*-acceptance.mjs` scripts create or change records on the production site. Run them only with the site owner's permission. Restore private visibility after publication checks.
- If you change the social card, run `npm run build:preview` with Microsoft Edge installed. Check `public/share.png` at full size and at a small width.

## Protect contributors and users

Keep database files, encryption keys, cookies, invitation links and addresses out of commits, screenshots and logs. Do not include payment details or private messages.

Follow the [code of conduct](CODE_OF_CONDUCT.md). Submit only work you can share under the [MIT license](LICENSE).
