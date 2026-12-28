![Express Entry CRS calculator](assets/banner.png)

# Express Entry CRS score calculator

Estimate your Comprehensive Ranking System (CRS) score and see how a change in language results or work experience affects your total.

**[Open the calculator](https://canaone.ca/demo/crs/)** · [Русская версия](README_RU.md)

[![License MIT](https://img.shields.io/badge/License-MIT-156457)](LICENSE) [![Tests Node.js 18+](https://img.shields.io/badge/Tests-Node.js%2018%2B-156457)](package.json) [![Release v1.1.0](https://img.shields.io/badge/Release-v1.1.0-0E3B3B)](https://github.com/canaone-ca/express-entry-crs-calculator/releases/tag/v1.1.0)

> This is an estimate. IRCC determines your score. The calculator does not assess program eligibility or provide immigration advice.

![Express Entry calculator showing the score breakdown](assets/demo.png)

[Full-size screenshot](docs/en-1440.png)

## Quick start

1. Enter a sample profile and check the points for each factor.
2. Under **What would raise my score**, apply one change and compare the new total.
3. To run it offline, download the repository and open `index.html` in your browser.

## Features

The web app and its JavaScript library use the IRCC criteria dated November 3, 2026.

- **Score as you answer**, with points for every factor, with or without a spouse.
- **Language tests:** CELPIP-G, IELTS General Training, PTE Core, TEF Canada and TCF Canada by result band, or CLB/NCLC levels directly.
- **What would raise my score:** one more CLB level, French, work experience, a nomination and other changes. Each one is recalculated by the engine.
- **Comparison with 2026 draws:** the latest cut-off for each type of round. This is a snapshot of December 25, 2026.
- **Link with your answers**, to continue later or to show someone.
- **Calculation history.** Click **Save result**, change an answer and save again. Select the original result first and the new one second to see the change in sections A–D and the total.
- English and Russian, phone and desktop, light and dark.

<img src="docs/en-390.png" width="300" alt="Calculator on a phone">

## Privacy

Everything is calculated in your browser. The page makes no network requests and uses no cookies or trackers. Only when you click **Save result** does it store the date and time, total, A–D scores, age, education and Canadian work experience in `localStorage`. Anyone using this browser profile can see the last 20 saved results. Deleting a result or clearing history requires confirmation. If storage is blocked, the calculator still works but cannot save results.

"Copy link with my answers" puts the answers after the `#` in the address. Browsers do not send that part to the server, but anyone who gets the link can read it.

## How it was verified

On **December 25, 2026** the engine was compared with the [official IRCC CRS tool](https://ircc.canada.ca/english/immigrate/skilled/crs-tool.asp) on **60 profiles**. All 60 totals matched, and so did every factor and subtotal the tool shows.

The profiles change one or a few answers at a time: ages, all education levels, language levels, Canadian and foreign experience, high-wage work and job offers, trade certificates, French, nomination, and the limits. Four of them have an accompanying spouse.

The point tables for age, education, languages, Canadian experience and spouse factors are also compared with the [IRCC criteria page](https://www.canada.ca/en/immigration-refugees-citizenship/services/immigrate-canada/express-entry/check-score/crs-criteria.html).

This does not prove every combination of answers. If the rules change after the dates above, the calculator will be out of date until it is updated.

Run the tests with Node.js 18 or later. There is nothing to install:

```sh
node --test
```

The data is in [test/official-results.json](test/official-results.json) and [test/published-tables.json](test/published-tables.json).

## Run your own copy

Download the repository and open `index.html`, or put the files on any static host. There is no build step, and all paths are relative, so a subfolder works. Add `?lang=ru` for Russian.

| File | What it does |
|---|---|
| `crs-engine.js` | Calculates the score |
| `form-model.js` | Turns answers into a profile, builds links and the what-if list |
| `draws.js` | Snapshot of draws and the candidate pool; edit it to update the comparison |
| `i18n.js` | English and Russian texts |
| `app.js`, `index.html`, `style.css` | The page |

## Use the engine as a library

`crs-engine.js` has no dependencies. In Node.js use `require`; in a browser load it with `<script>` and use `window.CRS`.

```js
const { crs } = require('./crs-engine.js');

const result = crs({
  spouse: false,
  age: 29,
  edu: 'G',                                   // master's degree
  caEdu: 0,
  fol: { lang: 'en', s: 9, l: 10, r: 9, w: 9 }, // CLB levels
  sol: null,
  caExp: 1,
  hw: 0,
  frExp: 3,
  cert: false,
  job: 0,
  pnp: false,
  sib: false,
  sp: null
});

console.log(result.total);                    // 512
console.log(result.A.total, result.C.total);  // 412 100
```

### Input

| Field | Values | Meaning |
|---|---|---|
| `spouse` | boolean | The partner is coming to Canada and is not a citizen or permanent resident |
| `age` | number | Full years |
| `edu` | `'A'`–`'H'` | A less than secondary, B secondary, C one-year program, D two-year program, E bachelor's or 3+ years, F two or more credentials with one of 3+ years, G master's or professional degree, H doctorate |
| `caEdu` | `0`, `1`, `2` | Canadian credential: none, one or two years, three years or longer |
| `fol` | object | First official language: `lang` is `'en'` or `'fr'`; `s`, `l`, `r`, `w` are the levels for speaking, listening, reading and writing |
| `sol` | object or `null` | Second official language, same shape. It must be the other language |
| `caExp` | `0`–`5` | Years of skilled work in Canada, 5 means five or more |
| `hw` | `0`, `20`, `40`, `70` | Points tier for 12 months of Canadian work in high-wage occupations: 1.3, 1.5 or 2 times the median wage |
| `frExp` | `0`–`3` | Years of skilled work outside Canada, 3 means three or more |
| `cert` | boolean | Canadian certificate of qualification in a trade |
| `job` | `0`, `50`, `70`, `100` | Points tier of a job offer: 1.3, 1.5 or 2 times the median wage. Use 0 for other offers |
| `pnp` | boolean | Provincial or territorial nomination |
| `sib` | boolean | Brother or sister in Canada, 18 or older, citizen or permanent resident |
| `sp` | object or `null` | Partner: `edu` (`'A'`–`'H'`), `exp` (`0`–`5`), `clb` (`{ s, l, r, w }` or `null`). Counted only when `spouse` is `true` |

Levels are CLB or NCLC numbers: `4` to `10`, where 10 means 10 or higher, and `0` for anything below 4. `CRS.TESTS` holds the result bands of the five tests with their levels.

The engine does not validate input. Pass only the values listed here.

### Output

| Field | Contents |
|---|---|
| `total` | CRS score |
| `A` | Core factors: `age`, `edu`, `lang1`, `lang2`, `work`, `hw`, `job`, `lmi`, `total`. `lmi` is the higher of `work + hw` and `job` |
| `B` | Spouse factors: `edu`, `lang`, `exp`, `total` |
| `C` | Skill transferability: `edu`, `foreign`, `cert`, `total`, plus the parts `eduLang`, `eduWork`, `forLang`, `forWork` |
| `D` | Additional points: `pnp`, `study`, `sib`, `french`, `total` |

Block limits: A 570 (530 with a spouse), B 40, C 100, D 600. Like the official tool, the engine puts no separate limit on the total.

## Report a mistake

[Open an issue](https://github.com/canaone-ca/express-entry-crs-calculator/issues) with the answers you chose, the score you got, and the score from the official IRCC tool. The link from "Copy link with my answers" is enough for the first two. Issues are public, so leave out names and documents.

## License

[MIT](LICENSE), © 2026 Canada One. Made by [Canada One](https://canaone.ca/en/), a portal about life in Canada. Not affiliated with IRCC or the Government of Canada.

Changes: [CHANGELOG.md](CHANGELOG.md)
