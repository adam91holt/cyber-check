# Decisions

| Decision | Why |
|---|---|
| React, Tailwind, Radix and Motion for the site | Replaced v1's plain pages at the owner's request. Radix gives keyboard and screen-reader behaviour we don't have to write |
| three.js used directly, not React Three Fiber | The scan is a sequence of timed moves. Plain code is easier to skip, stop and test, and it's one less library |
| The 3D scene loads after the form works | Slow phones and browsers without WebGL still get everything, with a still picture instead |
| The scan waits for real results | It can only act out something the checker has reported. It's slowed down, and says so |
| The example is made by running the real rules | It can't drift away from what the checker does |
| Three results only | "We don't know" is more useful than a guess |
| Email and domain checks use the main domain, website checks use the exact address entered | Email settings live on the main domain |
| `~all` passes in SPF | Own Your Online accepts both `~all` and `-all` |
| DMARC `p=none` is "fix soon" | It's the right first step, but it doesn't stop fakes |
| DNSSEC, CAA, CSP and `nosniff` are "nice to have" | Useful, but not where a small charity should start |
| An error page is never judged for headers | It may be a firewall page, not the real site |
| Certificate problems show as "couldn't confirm" | Workers can't say what is wrong with a certificate |
| Up to 512 KB of the homepage is read, then thrown away | Needed to recognise software and insecure links. Only short findings leave the rules, never page text |
| Software versions count only when the site shows them | Guessing from other files would mean opening more addresses |
| No CVE numbers or severity scores beside a site's software | It would read as "this site has this hole", which we haven't tested |
| Release data and notices are collected on a timer | The checked address never affects a request to anyone else |
| MTA-STS and TLS-RPT are "nice to have" | Extras for organisations that already have the basics |
| Any private address among a site's DNS answers stops the visit | Safer than picking the public one |

## Known limits

- **DNS can change between our check and the visit.** Workers can't pin a connection to an address we've already checked. In production the visit leaves from Cloudflare's network with `global_fetch_strictly_public` set, which is what keeps it away from private systems. In preview only The Colab's own site can be visited.
- **The rate limits are approximate.** Cloudflare counts them per location.
- Header checks look at the homepage only. Settings added by the page itself aren't seen.
- If release data is more than 14 days old, nothing is called current. A copy from the day of release is built in as a fallback.
- Plugin versions can't be compared, because we have no trusted release data for them.
