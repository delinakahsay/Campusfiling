# Campus Filing

A guided tax walkthrough for college students and recent graduates.
ISTM capstone, GW School of Business.

Fifteen static pages, no build step, no framework, no front-end dependencies.
Serverless functions under `api/` handle accounts (Supabase) and the
optional AI reader (Anthropic).

## Running it in VS Code

1. Open the `campus-filing` folder in VS Code (File, Open Folder).
2. Install the **Live Server** extension by Ritwick Dey if you do not have it.
3. Right click `index.html` and choose **Open with Live Server**.

The guides, FAQ, deadlines, glossary and privacy pages work this way. The
walkthrough and the estimator need a signed-in account, which needs the
`api/` functions, so for those run `vercel dev` with the environment
variables in DEPLOYMENT.md, or use the deployed site.

## Structure

```
campus-filing/
  index.html            Front page
  how-it-works.html     The three steps, the nine sections, what it does not do
  faq.html              Seven topic groups, deep linkable anchors
  estimate.html         Four question refund estimator
  deadlines.html        Season timeline
  privacy.html          What is collected and what is not
  account.html          Sign in, profile and saved plans
  plan.html             A saved plan, opened read-only
  dashboard.html        Staff view: usage, student seats, tax figures
  about.html            Problem statement, methodology, data sources
  guides/
    index.html          Guide hub
    documents.html      Every form a student might receive
    international.html  F-1 and J-1 filers
    glossary.html       25 terms, one line each
  app/
    file.html           The nine section walkthrough
  assets/
    css/base.css        Tokens, reset, typography
    css/layout.css      Header, footer, page shells, grids
    css/components.css  Buttons, cards, notes, tables, accordions
    css/wizard.css      Walkthrough only
    css/home.css        Front page only
    js/tax-constants.js Every dollar figure, both tax years
    js/theme.js         Light and dark, loaded in the head
    js/nav.js           Mobile menu
    js/glossary.js      Glossary filter
    js/estimator.js     Estimator logic
    js/extract.js       Reading figures out of PDFs, locally, no network
    js/assisted.js      The opt-in AI reader and the rule for believing it
    js/guide.js         The step-by-step filing guide, the point of the project
    js/wizard.js        Walkthrough logic
    js/assistant.js     "Ask about this step", scoped to the current section
    js/session.js       Who is signed in, and the navigation for their role
    js/require-account.js  Sends signed-out visitors to sign in
    js/account.js       Account page
    js/plan.js          Saved plan view
    js/dashboard.js     Staff dashboard
    js/content.js       Applies edits saved by the tax content manager
    fonts/              Public Sans and Newsreader, latin subsets
    vendor/pdfjs/       pdf.js 3.11.174, Apache 2.0
  api/
    _anthropic.js       Key, workspace, call and error handling, in one place
    read-document.js    Reads a document the local reader could not
    filing-guide.js     Writes the screen-by-screen guide for the chosen product
    _supabase.js        Supabase calls, session cookies, error wording
    auth.js             Sign up, sign in, sign out, reset, delete account
    plans.js            Saved plans, one per tax year, under Row Level Security
    ask.js              Answers questions about the current walkthrough step
    content.js          Saved page text and figure edits
    institution.js      Seats and subscription for a university administrator
    usage.js            Aggregate usage counts for staff, never row contents
  supabase/schema.sql   Tables, policies and functions, applied in the SQL editor
  supabase/roles.sql    Institutions and staff roles
  vercel.json           Security headers and the content security policy
  tests.js              Tax calculation
  tests-extract.js      Document reading, no browser needed
  tests-assisted.js     Reconciling the two readers
  tests-flow.js         Upload, assist, apply, with the API stubbed
  tests-ui.js           Walkthrough interactions against a stub DOM
  tests-accounts.js     Accounts and saved plans, Supabase stubbed
  tests-browser.js      Real browser, real pdf.js, contrast, offsite requests
```

## Tests

```
node tests.js           34 checks, tax math, credits, capital gain rates
node tests-extract.js   19 checks, document reading
node tests-assisted.js  21 checks, reconciling the two readers
node tests-ui.js        13 checks, walkthrough interactions
node tests-flow.js      24 checks, upload to applied to guided, API stubbed
node tests-accounts.js  49 checks, accounts and saved plans, Supabase stubbed
node tests-browser.js   69 checks, needs: npm install playwright
```

`tests-browser.js` is the one that matters most, and it exists because the
other three did not catch a live bug. The document reader was unit tested
against a hand written stand-in for pdf.js output, which passed while the
deployed site returned $2 of wages from a real W-2. It now runs the actual
library in a real browser. It skips cleanly if Playwright is not installed.

Header and footer markup is repeated in each page rather than injected with
JavaScript. That is intentional. `fetch()` fails on the file protocol, so an
injected header would break the moment someone double clicks a file instead
of running a server.

## Tax year

The site targets **tax year 2026**, filed by **April 15, 2027**. Figures come
from IRS Revenue Procedure 2025-32.

Calculation constants live in `assets/js/tax-constants.js`. Page examples,
fallback text, and some explanations also contain figures that need review. To roll the site to a new year:

1. Add a new year object to `TAX_YEARS`.
2. Change the `TAX` assignment below it.

Page copy stays in sync automatically. Any element with a `data-tax`
attribute is filled from the constants at load, for example:

```html
<span data-tax="singleStandardDeduction">$16,100</span>
```

The text inside the tag is a fallback for anyone with JavaScript disabled,
so keep it accurate when you update the constants.

## What is real and what is simulated

Real:
- Dependency logic per IRC section 152 and Publication 501, both the
  qualifying child and the qualifying relative tests
- Filing thresholds and the dependent standard deduction formula
- Federal bracket math and self-employment tax
- Multi state filing order, reciprocity agreements for sixteen work states,
  and the states that do not tax nonresident wages at all
- **Document reading.** Genuine extraction from the PDF text layer. No
  filename matching and nothing canned.
- Form validation and navigation throughout

Simulated:
- Nothing. The practice figures button is clearly labelled as invented
  numbers, and every message about it says so.

Not possible here:
- Scans and photographs. There is no OCR. Those files are accepted and
  listed, and the walkthrough tells the person to type the figures.

### How document reading works

`assets/js/extract.js` loads pdf.js, pulls each page's text layer, and
keeps every text item with its coordinates. Lines are reconstructed from
those coordinates, and a value is looked for in the caption's own column
on the rows beneath it before anything to the caption's right.

That ordering is the whole point. A W-2 prints captions on one row and
amounts on the row beneath:

```
1 Wages, tips, other compensation   2 Federal income tax withheld
45,000.00                           3,200.00
```

An earlier version flattened the page into one string and took the first
number after a caption, which on that layout is the `2` belonging to the
next caption. A tested sample returned $2 of wages instead of $45,000.
`tests-extract.js` and `tests-browser.js` both pin that case.

Two further rules keep box numbers out of the answers: a bare integer
under 100 is never treated as money, and a number followed by a known
caption is rejected.

Nothing extracted is ever written into an answer. Every figure goes to a
review table with a confidence label, against the file it came from, and
the person applies it or does not. Removing a file reverses whatever it
contributed.

### No third party, enforced

The site loads nothing from anywhere else. pdf.js is vendored under
`assets/vendor/pdfjs` and the webfonts under `assets/fonts`, because a CDN
request tells a third party who opened a tax tool and when, and because
campus networks block CDNs often enough to break uploads for the students
least able to diagnose it.

`vercel.json` sets `default-src 'self'` with every directive self-only,
plus `form-action 'none'`, `frame-ancestors 'none'` and no inline script.
`tests-browser.js` records every request each page makes and fails if one
leaves the domain, so the privacy page's claim is tested rather than
asserted.

Deliberately absent:
- No field anywhere collects a Social Security number, bank account number,
  date of birth, or address. This is a design decision, not an oversight.
  Keep it that way, and if a reviewer asks, point at `privacy.html`.

## Accounts, roles and institutions

Built in November. Supabase holds accounts, saved plans (one per tax year)
and institutions, reached only through `/api/*` so the content security
policy stays self-only. Row Level Security decides whose rows any request
can touch. Three roles:

- **Student**: the walkthrough, the estimator and their own saved plans.
- **University administrator**: usage counts for their institution, and
  student seats they can release or restore. Never anyone's answers.
- **Tax content manager**: edits the tax figures and page text where
  students read them.

The walkthrough and estimator require an account because the licence is
priced per enrolled student; the reference pages stay open to everyone.
No real student tax data belongs in a class project database, and the
privacy page says what an account stores.

## Known gaps to discuss

1. **Line level guidance.** The plan names forms and boxes in plain language
   rather than saying "enter this on line 11a." Line numbers move between
   years, state forms renumber constantly, and instructing someone what to
   type on a specific line moves toward unlicensed tax preparation. If the
   team wants it, scope it to one state and one year and label it on screen.
2. **The kiddie tax is flagged, not computed.** A dependent with unearned
   income above the Form 8615 threshold gets a card saying it applies.
   Computing it needs a parent's taxable income, which the walkthrough
   deliberately does not ask for.
3. **State and local tax is guided, not estimated.** A mid-year move asks
   where from and in which month, names both part-year returns, and gives
   a month-based split of income to check against pay stubs. Local taxes
   (New York City, Yonkers, Philadelphia, Pennsylvania EIT, Ohio, Michigan
   cities, Kansas City, St. Louis, Kentucky, Maryland counties) get a card
   saying what applies and where it is filed. No state or local dollar
   figure is computed: fifty rule sets that change yearly are a bigger
   accuracy risk than a clear list of what to file.
4. **Education credit edge cases.** The estimate counts the American
   Opportunity or Lifetime Learning Credit for a student filing
   independently, net of tax-free aid, with the phase-out and the
   refundable share. It does not test the earned-income-versus-support
   rule for under 24s (the refundable part is left out for them, which is
   conservative), and it does not model choosing to treat scholarship as
   taxable to free up expenses for the credit.

Closed in November: education credits now net into the refund estimate,
qualified dividends and long-term gains are taxed at the 0, 15 and 20
percent rates, and moves between states and local income taxes are
covered on the plan. Saved plans live in the account, so the plan no longer
exists only in page memory.

## Data sources for the analysis component

- IRS Statistics of Income, individual returns and ZIP code data
- IRS Free File and Direct File program statistics
- IPEDS enrollment by institution
- National Society of Accountants fee survey
- FTC filings in the matter of Intuit


## September design update

See COPY-PASTE-GUIDE.md for the changed files and installation steps.
The homepage uses assets/css/home.css and assets/images/filing-folder.png.
The folder illustration is AI-generated. Preview labels are accessible HTML.
