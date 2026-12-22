# v1 scope (draft)

## Checks

| Area | What we check |
|---|---|
| Email spoofing | SPF and DMARC. DKIM only where the selector can be found; otherwise `couldn't confirm` |
| Website connection | HTTPS works, HTTP redirects to it, certificate is valid and not about to expire |
| Website software | Any PHP version the site shows |
| Browser protections | HSTS and basic security headers |
| Domain | Registration status, and expiry date where the registry publishes it |
| Ten questions | Two-step login, backups and restore tests, updates, old accounts, admin access, password manager, payment-change checks, devices, who to call, incident plan |

## Rules

- A failed lookup is never counted as `pass` or `fix`.
- Fix advice is written in advance and reviewed by a person. Priority order is fixed.
- Each report shows the evidence, the time checked and the rules version.
- A visible version number does not prove a site is vulnerable, because hosts can backport fixes.

## Guardrails

- Answers to the ten questions stay private to the person who gave them.
- Ongoing alerts need proof that the person controls the domain.
- Rate limits, no public list of failing sites, and short data retention.
- The checker must refuse private, local and reserved network addresses, including after redirects.

## Test first

Run the check by hand with five organisations. Go ahead if at least three have fixed something two weeks later. If not, change the report before building more.

## Open decisions

- Who owns the project?
- Who reviews the fix advice?
- Which licence should the code use?
- If there is a paid service, does all revenue go to the For Good fund, or the surplus after costs?
