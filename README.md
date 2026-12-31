# SAP Joule Agent Value Studio

Score fictional Joule-style AI agent use cases for enterprise value, governance readiness and payback, then defend the ranking.

**Live Interactive Demo: [Launch App](https://joulevalue.productbyronee.me)**

**Full Executive Portfolio: [productbyronee.me](https://productbyronee.me)**

## Preview

![Desktop preview](docs/preview-desktop.png)

![Phone preview](docs/preview-phone.png)

## Overview

An independent portfolio demo for product-leadership interviews. It ranks a fictional library of six Joule-style agent use cases, and any use cases you add, with a transparent weighted score.

Independent portfolio demo with fictional sample data. Not affiliated with SAP. No real SAP system, data or credentials. No clients, metrics or certifications are claimed.

## Audience

Product leaders, AI transformation teams and enterprise stakeholders who need a defensible way to prioritise agent pilots before funding them.

## Key Capabilities

- Six fictional sample use cases across Finance, Procurement, HR, Supply Chain, Customer Service and IT Operations
- Add your own use case: users, hours saved, hourly cost, build effort, data readiness, risk and governance controls
- Weighted score out of 100: value 35, data readiness 20, governance 20, risk 15, effort 10
- Annual value, estimated build cost, payback and first-year net, with the build-cost assumption shown in the app
- Governance readiness percentage and label from five controls
- Ranked cards and table, filter by verdict, delete entries, reset samples
- Copy an interview story, copy a portfolio summary, export CSV
- 3D value-stations walkthrough of the ranked portfolio: drag or arrow-key orbit, zoom, clickable hotspots, guided tour, and a plain station list with the same choices; reduced-motion safe
- Edge cases illustrated in the app (zero value, payback beyond a year, 1,000,000 users with the value score capped), computed with the same maths as real entries; out-of-range inputs are explained, never silently accepted
- Local storage persistence, light and dark themes following the system preference, responsive and keyboard accessible

## Tech Stack

Plain HTML, CSS and JavaScript ES modules. No framework, no CDN, no external fonts or assets, no backend and no payments. Pure scoring logic in `assets/logic.js` is unit-tested with Node's built-in test runner.

## Quickstart

```bash
python3 -m http.server 8000
# open http://localhost:8000
npm test
```

## Examples

- Open the demo and read the ranked fictional portfolio, starting with the top score ring.
- Add a use case with weak governance and watch its verdict fall to Validate first or Hold / redesign.
- Filter by Pilot candidate, export the CSV, then copy the interview story for a portfolio conversation.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). Keep sample data fictional and never add real SAP data, credentials or client claims.

## Licence

MIT. See [LICENSE](LICENSE).
