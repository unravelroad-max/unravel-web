---
title: "A hotel's price goes live only when we approve it"
author: SAURAV-GGD
date: 2026-12-28
branch: main
id: l-4b342c8a
scope: repo
status: active
src: agent
touches:
  - web/private_lib/stays.php
  - web/private_lib/ops/prices.php
  - web/private_lib/partner.php
---

Nothing a hotel types reaches the website by itself. A price is public only after approval in /ops/prices/, at the suggested price (what the hotel receives ÷ 0.90, rounded up to the next ₹50) or at our own. The older rule, live after 48 hours, was tried and removed on the founder's word: do not bring it back.

"Change what the traveller pays" writes a new row and leaves the old one approved. So taking a price down must also decline the earlier rows of the same proposal, or the old price comes back on the site.

An invited hotel starts with no checks ticked: what we ticked before was about our own record, not what it sent.

Plans: the "for" list in plans.json decides who sees a plan. Honeymoon plans are never tagged solo or group, and an empty list shows only under Everyone. Never fill an empty page with another traveller's plans.
