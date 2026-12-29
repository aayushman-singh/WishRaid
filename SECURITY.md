# Security reports

Use [GitHub private vulnerability reporting](https://github.com/aayushman-singh/WishRaid/security/advisories/new) for problems in the current `main` branch or the live site. Keep security reports out of public issues and pull requests.

1. Identify the affected page or action. Include the commit when you know it.
2. Describe what access you expected and what happened. Use only your own accounts and data.
3. Provide the minimum steps needed to reproduce the problem.
4. Remove private links, passwords, cookies, addresses, photos and payment details from the report.

Do not access another person's records. Stop if you see data that belongs to someone else.

## Self-hosted installations

1. Keep the database and encryption key outside the public directory. Back them up separately.
2. Set `ORIGIN` to the exact public origin without a trailing slash. Use HTTPS for public installations.
3. Follow the [operations guide](GUIDE.md#operation) before an upgrade. Never attach a database or encryption key to an issue.
