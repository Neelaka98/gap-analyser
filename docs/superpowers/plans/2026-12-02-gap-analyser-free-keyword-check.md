# Free keyword check implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Visitors without an API key get a free keyword check of their CV against a design or front-end posting, computed in the browser.

**Architecture:** A pure module, `lib/keywords.ts`, holds the career gap tagger's 56 rules, its role detector and heading detector, and turns a posting and CV bullets into rows plus "other terms". `components/KeywordTable.tsx` renders the result. `components/Analyser.tsx` runs the check instead of calling `/api/analyse` when no key is entered. The sample check moves to `lib/samples.ts` so the page can offer the prewritten example report without importing the Anthropic SDK.

**Tech stack:** Next.js 16 (App Router), React 19, TypeScript, Vitest, Playwright with axe. No new dependency.

**Spec:** `docs/superpowers/specs/2026-12-02-gap-analyser-free-keyword-check-design.md`

## Global constraints

- Node 22.12 or later (`package.json` engines). The default `node` on Neelaka's machine is v20, where Supabase's client fails in `e2e/accounts.spec.ts` for lack of a native WebSocket; run `nvm use 24` first.
- pnpm only (`pnpm-lock.yaml`). Scripts: `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm e2e`.
- Rule patterns are copied from `CV-builder/Claude outputs/career-gap-tagger.js` without any change. Nothing else is copied from CV-builder.
- No new dependency, no server route, no change to `app/api/analyse`.
- Copy rules for every string and comment: no em dash, sentence case, straight quotes, plain words. Comments say why, not what.
- Commit or push only when Neelaka says to. Every commit message ends with the line `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- Work on a new branch `free-keyword-check` cut from `phase-3-dashboard` (which holds the spec), unless Neelaka names another base.

## File map

| File | Change | Responsibility |
| --- | --- | --- |
| `lib/keywords.ts` | Create | Rules, role detection, importance, CV matching, market shares, other terms |
| `lib/keywords.test.ts` | Create | Unit tests for the above |
| `lib/samples.ts` | Create | Sample postings and `sampleFor`, safe to import in the page |
| `lib/samples.test.ts` | Create | Unit test for `sampleFor` |
| `lib/demo.ts` | Modify | Uses `sampleFor`; re-exports `SAMPLE_POSTINGS` |
| `tsconfig.json` | Modify | `target` ES2017 to ES2018, for the heading detector's named groups |
| `components/KeywordTable.tsx` | Create | Role choice, limits notice, skills table, other terms |
| `components/ReportTable.tsx` | Modify | Exports `IMPORTANCE` |
| `components/Analyser.tsx` | Modify | No key runs the keyword check; example button; full report hidden meanwhile |
| `app/privacy/page.tsx` | Modify | One sentence on the keyword check |
| `e2e/fixtures.ts`, `e2e/accounts.spec.ts` | Modify | Full-report tests enter a key |
| `e2e/analyser.spec.ts` | Modify | Keyword check tests; the two no-key tests rewritten |
| `docs/superpowers/specs/2026-12-02-gap-analyser-free-keyword-check-design.md` | Modify | Two corrections found while planning |

### Task 1: Rules and role detection

**Files:**
- Create: `lib/keywords.ts`, `lib/keywords.test.ts`

**Interfaces:**
- Consumes: `TrackId` from `lib/postings.ts` (`'designer' | 'frontend'`), `postings` (the parsed dashboard data).
- Produces: `KEYWORD_RULES_VERSION` (1); `type Rule = { id: string; label: string; pattern: RegExp; tracks: TrackId[] }`; `RULES: Rule[]`; `dashboardLabel(track: TrackId, rule: Rule): string`; `detectTrack(posting: string): TrackId | null`.

- [ ] **Step 1: Neelaka approves the rules for the public repo**

Show Neelaka this list and the patterns in `CV-builder/Claude outputs/career-gap-tagger.js` lines 29 to 86. Do not go on without a yes. If any rule is refused, stop and ask how the spec should change.

| Id | Label | Tracks (d designer, f front-end) |
| --- | --- | --- |
| `prototyping` | Prototyping | d |
| `figma` | Figma | df |
| `pm_eng` | Working with PMs and engineers | d |
| `product_design_collab` | Working with product and design | f |
| `wireframes` | Wireframes and user flows | d |
| `design_systems` | Design systems, component libraries | df |
| `portfolio` | Portfolio | d |
| `brand_visual` | Brand and visual design | d |
| `stakeholders` | Stakeholder work | df |
| `research` | User research, usability testing | d |
| `accessibility` | Accessibility, WCAG | df |
| `ai_tools` | AI tools in your workflow | df |
| `interaction` | Interaction design | d |
| `product_thinking` | Product thinking, strategy | d |
| `analytics` | Analytics, data-informed design | df |
| `responsive` | Responsive design | df |
| `communication` | Communication | d |
| `mentoring` | Mentoring | df |
| `graphic` | Graphic design, illustration | d |
| `design_thinking` | Design thinking, user-centred design | d |
| `saas_b2b` | SaaS, B2B product | d |
| `adobe` | Adobe tools | d |
| `html_css` | HTML and CSS | df |
| `agile` | Agile | df |
| `ai_features` | Designing or building AI features | df |
| `motion` | Motion, animation | d |
| `ia` | Information architecture | d |
| `native_mobile` | Native mobile apps | df |
| `handoff` | Design handoff, design QA | d |
| `ab_testing` | A/B testing | d |
| `dashboards` | Dashboards, data visualisation | df |
| `sketch_xd` | Sketch or Adobe XD | d |
| `rtl` | Right-to-left, Arabic and English interfaces | d |
| `react` | React | f |
| `typescript` | TypeScript | f |
| `backend` | Node.js or backend work | f |
| `api` | REST or GraphQL API integration | f |
| `cicd_git` | CI/CD, Git, code review | f |
| `javascript` | JavaScript | f |
| `testing` | Automated testing | f |
| `state` | State management | f |
| `cloud` | Cloud and deploy | f |
| `performance` | Web performance, Core Web Vitals | f |
| `angular` | Angular | f |
| `nextjs` | Next.js | f |
| `vue` | Vue / Nuxt | f |
| `tailwind` | Tailwind | f |
| `build_tools` | Build tools (Vite, Webpack) | f |
| `storybook` | Storybook | df |
| `seo` | SEO | df |
| `wordpress` | WordPress, Webflow or other site builders | df |
| `security` | Web security | f |
| `microfrontends` | Micro-frontends | f |
| `other_fw` | Svelte, Remix or Astro | f |
| `webgl` | Three.js or WebGL | f |
| `cert` | Certifications named | df |

- [ ] **Step 2: Write the failing tests**

Create `lib/keywords.test.ts`:

```ts
import { expect, test } from 'vitest'
import { dashboardLabel, detectTrack, KEYWORD_RULES_VERSION, RULES } from './keywords'
import { postings } from './postings'

// One phrase per tagger rule, so an accidental edit to a pattern fails here.
const PHRASES: Record<string, string> = {
  prototyping: 'Build interactive prototypes',
  figma: 'Daily work in Figma',
  pm_eng: 'Partner with product managers',
  product_design_collab: 'Collaborate closely with designers',
  wireframes: 'Sketch wireframes and user flows',
  design_systems: 'Maintain our design system',
  portfolio: 'Share a portfolio',
  brand_visual: 'Strong visual design skills',
  stakeholders: 'Present to stakeholders',
  research: 'Run usability testing sessions',
  accessibility: 'Build to WCAG 2.2 AA',
  ai_tools: 'Use AI tools such as Copilot',
  interaction: 'Interaction design for complex flows',
  product_thinking: 'Strong product thinking',
  analytics: 'Use analytics to guide decisions',
  responsive: 'Responsive layouts',
  communication: 'Excellent written and verbal communication skills',
  mentoring: 'Mentor other designers',
  graphic: 'Graphic design and illustration',
  design_thinking: 'User-centred design',
  saas_b2b: 'B2B SaaS products',
  adobe: 'Adobe Photoshop',
  html_css: 'Write semantic HTML and CSS',
  agile: 'Work in agile sprints',
  ai_features: 'Design AI-powered product experiences',
  motion: 'Motion design and animation',
  ia: 'Information architecture',
  native_mobile: 'Design for iOS and Android',
  handoff: 'Clean developer handoff',
  ab_testing: 'Run A/B tests',
  dashboards: 'Data visualisation dashboards',
  sketch_xd: 'Adobe XD',
  rtl: 'Right-to-left layouts',
  react: 'Build components in React',
  typescript: 'Write TypeScript',
  backend: 'Some Node.js experience',
  api: 'Integrate REST APIs',
  cicd_git: 'Review pull requests in GitHub',
  javascript: 'Modern JavaScript',
  testing: 'Write tests with Playwright',
  state: 'State management with Redux',
  cloud: 'Deploy to Vercel',
  performance: 'Improve Core Web Vitals',
  angular: 'Angular experience',
  nextjs: 'Next.js App Router',
  vue: 'Vue or Nuxt',
  tailwind: 'Style with Tailwind',
  build_tools: 'Bundling with Vite',
  storybook: 'Document components in Storybook',
  seo: 'Basic SEO',
  wordpress: 'Build sites in Webflow',
  security: 'Know the OWASP top ten',
  microfrontends: 'Micro-frontends architecture',
  other_fw: 'Svelte or Astro',
  webgl: 'Three.js scenes',
  cert: 'CPACC certification',
}

test('the rules are the 56 rules of tagger version 1, each matching its phrase', () => {
  expect(KEYWORD_RULES_VERSION).toBe(1)
  expect(RULES.map((r) => r.id).sort()).toEqual(Object.keys(PHRASES).sort())
  for (const rule of RULES) expect(rule.pattern.test(PHRASES[rule.id]), rule.id).toBe(true)
})

test.each(postings.tracks.map((t) => [t.id, t] as const))(
  'every %s dashboard requirement is reached by exactly one rule',
  (_id, track) => {
    for (const requirement of track.requirements) {
      const reaching = RULES.filter((r) => r.tracks.includes(track.id) && dashboardLabel(track.id, r) === requirement.label)
      expect(reaching, requirement.label).toHaveLength(1)
    }
  },
)

test('detectTrack reads the first three non-empty lines, front-end first', () => {
  expect(detectTrack('Product designer\n\nWe build ordering software.')).toBe('designer')
  expect(detectTrack('Senior front-end engineer\nRemote')).toBe('frontend')
  expect(detectTrack('UI developer for our design system team')).toBe('frontend')
  expect(detectTrack('Management accountant\nWe run month-end close.')).toBeNull()
  expect(detectTrack('Management accountant\n\nLine two\nLine three\nYou will design reports in Figma.')).toBeNull()
})
```

- [ ] **Step 3: Run them and see them fail**

Run: `pnpm vitest run lib/keywords.test.ts`
Expected: FAIL, `Failed to resolve import "./keywords"`.

- [ ] **Step 4: Create `lib/keywords.ts`**

The lines between `const TAGGER_RULES` and its closing `]` are lines 30 to 85 of the tagger with two spaces of indent removed. Copy them from the tagger rather than retyping them; the code below shows them as copied.

```ts
import type { TrackId } from './postings'

// Copied from the career gap tagger, version 1 (14 November 2026), in the
// private CV-builder repo. A rule changes only together with the tagger, so
// this check and the dashboard's shares keep meaning the same thing.
export const KEYWORD_RULES_VERSION = 1

type TrackCode = 'd' | 'f' | 'df'
// id, label, pattern, tracks it applies to ('d' designer, 'f' front-end)
const TAGGER_RULES: [string, string, RegExp, TrackCode][] = [
  ['prototyping', 'Prototyping', /prototyp/i, 'd'],
  ['figma', 'Figma', /\bfigma\b/i, 'df'],
  ['pm_eng', 'Working with PMs and engineers', /product manag|product owner|\bpms?\b(?! *o'?clock)|(work|collaborat|partner)[a-z]*[^.]{0,60}(engineer|developer)s?\b|cross[\s-]?functional/i, 'd'],
  ['product_design_collab', 'Working with product and design', /(work|collaborat|partner)[a-z]*[^.]{0,60}(designers?|ux|product (team|manag|owner))/i, 'f'],
  ['wireframes', 'Wireframes and user flows', /wirefram|user flows?|user journeys?|journey map/i, 'd'],
  ['design_systems', 'Design systems, component libraries', /design systems?|component librar|design tokens?|style guides?|pattern librar/i, 'df'],
  ['portfolio', 'Portfolio', /portfolio/i, 'd'],
  ['brand_visual', 'Brand and visual design', /\bbrand|visual design|visual identity|typograph/i, 'd'],
  ['stakeholders', 'Stakeholder work', /stakeholder/i, 'df'],
  ['research', 'User research, usability testing', /user research|usability test|user test|user interviews?|\bux research|research methods|discovery (sessions?|workshops?|research)/i, 'd'],
  ['accessibility', 'Accessibility, WCAG', /accessib|\bwcag\b|\ba11y\b|\baria\b|screen reader/i, 'df'],
  ['ai_tools', 'AI tools in your workflow', /ai[\s-](tools?|assisted|powered tools|coding)|copilot|\bcursor\b|claude|chatgpt|generative ai tools|\bllm tools|using ai\b|ai in (your|the|our) (work|design|development)/i, 'df'],
  ['interaction', 'Interaction design', /interaction design|micro[\s-]?interactions?/i, 'd'],
  ['product_thinking', 'Product thinking, strategy', /product (thinking|strategy|sense|vision)|roadmap|business (goals|objectives|outcomes)|\bstrategic/i, 'd'],
  ['analytics', 'Analytics, data-informed design', /analytics|data[\s-](driven|informed)|\bga4\b|hotjar|amplitude|mixpanel|metrics/i, 'df'],
  ['responsive', 'Responsive design', /responsive|mobile[\s-]first|cross[\s-]browser/i, 'df'],
  ['communication', 'Communication', /communication skills|communicat(e|or) (clearly|effectively)|present(ing|ation) skills|excellent (written|verbal)/i, 'd'],
  ['mentoring', 'Mentoring', /mentor|coach(ing)? (junior|other|team)/i, 'df'],
  ['graphic', 'Graphic design, illustration', /graphic design|illustrat|iconograph/i, 'd'],
  ['design_thinking', 'Design thinking, user-centred design', /design thinking|user[\s-]cent(er|re)d|human[\s-]cent(er|re)d/i, 'd'],
  ['saas_b2b', 'SaaS, B2B product', /\bsaas\b|\bb2b\b|enterprise (software|product|application)/i, 'd'],
  ['adobe', 'Adobe tools', /adobe|photoshop|illustrator|indesign|after effects|creative (cloud|suite)/i, 'd'],
  ['html_css', 'HTML and CSS', /\bhtml5?\b|\bcss3?\b|\bsass\b|\bscss\b/i, 'df'],
  ['agile', 'Agile', /\bagile\b|\bscrum\b|\bkanban\b|sprints?\b/i, 'df'],
  ['ai_features', 'Designing or building AI features', /ai[\s-](powered|driven|native|first|enabled) (product|feature|experience|application|interface)|(design|build|develop)[a-z]*[^.]{0,40}(ai|llm|genai|generative|agentic|conversational)[^.]{0,20}(feature|product|experience|interface|application|agent)|ai products?\b|\bllms?\b|\bagentic|conversational (ui|interface|design)|prompt engineering/i, 'df'],
  ['motion', 'Motion, animation', /motion (design|graphics)|animation|after effects|lottie|\brive\b|\bgsap\b|framer motion/i, 'd'],
  ['ia', 'Information architecture', /information architecture|\bsitemaps?\b|content hierarchy|taxonom/i, 'd'],
  ['native_mobile', 'Native mobile apps', /\bios\b|\bandroid\b|react native|flutter|swiftui|native (mobile|app)|mobile apps?\b|human interface guidelines|material design/i, 'df'],
  ['handoff', 'Design handoff, design QA', /hand[\s-]?off|design qa|design specs?|specifications? for (developers|engineers)|dev mode/i, 'd'],
  ['ab_testing', 'A/B testing', /a\/b test|ab test|split test|multivariate|experimentation/i, 'd'],
  ['dashboards', 'Dashboards, data visualisation', /dashboard|data visuali[sz]ation|\bcharts?\b|\bd3(\.js)?\b/i, 'df'],
  ['sketch_xd', 'Sketch or Adobe XD', /\bsketch\b(?! (out|ideas|concepts))|adobe xd|\bxd\b/i, 'd'],
  ['rtl', 'Right-to-left, Arabic and English interfaces', /\brtl\b|right[\s-]to[\s-]left|bilingual|arabic (and|&|\/) english|arabic (ui|ux|interface|typograph|layout)/i, 'd'],
  ['react', 'React', /\breact(\.?js)?\b(?! native)/i, 'f'],
  ['typescript', 'TypeScript', /typescript|\bts\b/i, 'f'],
  ['backend', 'Node.js or backend work', /node(\.?js)?\b|\bexpress(\.js)?\b|back[\s-]?end|full[\s-]?stack|\bpython\b|\bjava\b|\.net\b|\bphp\b|\bsql\b|databases?/i, 'f'],
  ['api', 'REST or GraphQL API integration', /\brest(ful)?\b|graphql|\bapis?\b/i, 'f'],
  ['cicd_git', 'CI/CD, Git, code review', /ci\/cd|continuous (integration|delivery|deployment)|\bgit\b|github|gitlab|bitbucket|code reviews?|pull requests?|pipelines?/i, 'f'],
  ['javascript', 'JavaScript', /javascript|\bes6\b|ecmascript/i, 'f'],
  ['testing', 'Automated testing', /\bjest\b|vitest|cypress|playwright|testing library|unit tests?|e2e|end[\s-]to[\s-]end test|test[\s-]driven|\btdd\b|automated test/i, 'f'],
  ['state', 'State management', /redux|zustand|mobx|recoil|react query|tanstack|state management|\bngrx\b|pinia|vuex/i, 'f'],
  ['cloud', 'Cloud and deploy', /\baws\b|azure|\bgcp\b|google cloud|vercel|netlify|docker|kubernetes|cloudflare|serverless/i, 'f'],
  ['performance', 'Web performance, Core Web Vitals', /performance optimi|web performance|core web vitals|lighthouse|page speed|load times?|optimi[sz](e|ing) (for )?(speed|performance)/i, 'f'],
  ['angular', 'Angular', /\bangular/i, 'f'],
  ['nextjs', 'Next.js', /next\.?js|\bnext 1\d\b/i, 'f'],
  ['vue', 'Vue / Nuxt', /\bvue(\.?js)?\b|\bnuxt/i, 'f'],
  ['tailwind', 'Tailwind', /tailwind/i, 'f'],
  ['build_tools', 'Build tools (Vite, Webpack)', /\bvite\b|webpack|rollup|esbuild|turbopack|\bbabel\b/i, 'f'],
  ['storybook', 'Storybook', /storybook/i, 'df'],
  ['seo', 'SEO', /\bseo\b|search engine optimi/i, 'df'],
  ['wordpress', 'WordPress, Webflow or other site builders', /wordpress|webflow|shopify|framer\b|elementor|wix\b|squarespace/i, 'df'],
  ['security', 'Web security', /owasp|\bxss\b|\bcsrf\b|web security|secure coding/i, 'f'],
  ['microfrontends', 'Micro-frontends', /micro[\s-]?front[\s-]?ends?|module federation/i, 'f'],
  ['other_fw', 'Svelte, Remix or Astro', /svelte|\bremix\b|\bastro\b/i, 'f'],
  ['webgl', 'Three.js or WebGL', /three\.?js|webgl/i, 'f'],
  ['cert', 'Certifications named', /\bcpacc\b|\biaap\b|certified scrum|\bcsm\b|aws certified|google ux (design )?certificate|interaction design foundation|\bnn\/?g\b certif/i, 'df'],
]

export type Rule = { id: string; label: string; pattern: RegExp; tracks: TrackId[] }
const TRACKS: Record<TrackCode, TrackId[]> = { d: ['designer'], f: ['frontend'], df: ['designer', 'frontend'] }
export const RULES: Rule[] = TAGGER_RULES.map(([id, label, pattern, code]) => ({ id, label, pattern, tracks: TRACKS[code] }))

// The tagger's title rule, front-end first. The tagger also drops junior and
// intern titles; this check does not, so a junior designer still gets one.
const TRACK_TITLE: [TrackId, RegExp][] = [
  ['frontend', /front[\s-]?end|react|\bui engineer|ui developer|web developer|javascript (developer|engineer)|software engineer.{0,12}(ui|web)/i],
  ['designer', /design|\bux\b|\bui\b/i],
]
// The dashboard's export renamed some tagger labels. Keyed by track, then rule id.
const DASHBOARD_LABEL: Record<TrackId, Record<string, string>> = {
  designer: { ai_features: 'Designing AI features' },
  frontend: {
    accessibility: 'Accessibility',
    ai_features: 'Building AI features',
    analytics: 'Analytics',
    cloud: 'Cloud and deploy (AWS, Vercel, Docker)',
    design_systems: 'Design systems',
    native_mobile: 'Native mobile, React Native',
    responsive: 'Responsive web',
    state: 'State management (Redux, Zustand, React Query)',
    testing: 'Automated testing (Jest, Vitest, Cypress, Playwright)',
  },
}

export const dashboardLabel = (track: TrackId, rule: Rule) => DASHBOARD_LABEL[track][rule.id] ?? rule.label

export function detectTrack(posting: string): TrackId | null {
  const head = posting
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .slice(0, 3)
    .join('\n')
  return TRACK_TITLE.find(([, title]) => title.test(head))?.[0] ?? null
}
```

- [ ] **Step 5: Run the tests and see them pass**

Run: `pnpm vitest run lib/keywords.test.ts`
Expected: PASS, 4 tests (the dashboard test runs once per track).

- [ ] **Step 6: Lint, typecheck, commit**

Run: `pnpm lint && pnpm typecheck`
Expected: exit 0.

```bash
git add lib/keywords.ts lib/keywords.test.ts
git commit -m "Add the tagger's keyword rules and role detection"
```

### Task 2: Other terms in a posting

**Files:**
- Modify: `lib/keywords.ts`, `lib/keywords.test.ts`

**Interfaces:**
- Consumes: `RULES` (task 1), `Bullet` from `lib/report.ts` (`{ id: string; text: string }`).
- Produces: `type OtherTerm = { term: string; bulletIds: string[] }`; `otherTerms(posting: string, bullets: Bullet[]): OtherTerm[]`.

- [ ] **Step 1: Write the failing tests**

In `lib/keywords.test.ts`, change the `./keywords` import to:

```ts
import { dashboardLabel, detectTrack, KEYWORD_RULES_VERSION, otherTerms, RULES } from './keywords'
```

and append:

```ts
const bullet = (id: string, text: string) => ({ id, text })

test('other terms skip sentence starts, stop words and rule-covered names, and keep multi-word names together', () => {
  const posting = [
    'Senior product designer',
    'About the role',
    'You will work with Miro, Jira and Contentful every day. We use Notion for docs.',
    '- Experience with Framer and Maze',
    'We care about Core Web Vitals. Based in Berlin, Monday to Friday.',
    'Tools: Miro, Google Analytics, Looker Studio.',
  ].join('\n')
  const terms = otherTerms(posting, [bullet('b1', 'Ran workshops in Miro and tracked work in jira'), bullet('b2', 'Reports in Looker Studio')])
  expect(terms).toEqual([
    { term: 'Miro', bulletIds: ['b1'] },
    { term: 'Jira', bulletIds: ['b1'] },
    { term: 'Contentful', bulletIds: [] },
    { term: 'Notion', bulletIds: [] },
    { term: 'Maze', bulletIds: [] },
    { term: 'Berlin', bulletIds: [] },
    { term: 'Looker Studio', bulletIds: ['b2'] },
  ])
})

test('other terms match bullets as whole words only', () => {
  const terms = otherTerms('Product designer\nYou will use Jira daily.', [bullet('b1', 'Named the Jiraffe project'), bullet('b2', 'JIRA admin')])
  expect(terms).toEqual([{ term: 'Jira', bulletIds: ['b2'] }])
})

test('other terms stop at 15', () => {
  const names = 'Alpha Bravo Charlie Delta Echo Foxtrot Golf Hotel India Juliett Kilo Lima Mike Oscar Papa Quebec Romeo Sierra'.split(' ')
  const terms = otherTerms(`Product designer\nWe use ${names.join(', ')} and more.`, [])
  expect(terms.map((t) => t.term)).toEqual(names.slice(0, 15))
})

test('other terms stay fast on long whitespace runs before many terms', () => {
  const posting = ['Product designer', ' '.repeat(3000), 'Tools include Miro', '\n'.repeat(3000), 'We use Jira, '.repeat(500)].join('\n')
  expect(posting.length).toBeLessThan(15000)
  const start = performance.now()
  const terms = otherTerms(posting, [bullet('b1', 'Ran workshops in Miro')])
  expect(performance.now() - start).toBeLessThan(200)
  expect(terms).toEqual([
    { term: 'Miro', bulletIds: ['b1'] },
    { term: 'Jira', bulletIds: [] },
  ])
})

test('other terms escape + in names such as C++', () => {
  const terms = otherTerms('Product designer\nYou will also write C++ daily.', [bullet('b1', 'Wrote C++ tools'), bullet('b2', 'Wrote C tools')])
  expect(terms).toEqual([{ term: 'C++', bulletIds: ['b1'] }])
})
```

- [ ] **Step 2: Run them and see them fail**

Run: `pnpm vitest run lib/keywords.test.ts`
Expected: FAIL in the five new tests, because `otherTerms` is not exported yet.

- [ ] **Step 3: Implement**

In `lib/keywords.ts`, add below the first import:

```ts
import type { Bullet } from './report'
```

and append to the end of the file:

```ts
export type OtherTerm = { term: string; bulletIds: string[] }

const MAX_OTHER_TERMS = 15
// Capitalised filler that is not a skill or a tool.
const STOP = new Set(
  (
    'january february march april may june july august september october november december ' +
    'monday tuesday wednesday thursday friday saturday sunday ' +
    'we you your our us they the this that these those and but for with will are who what why how ' +
    'about join apply please if all any each its their there here new team role job company'
  ).split(' '),
)
const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

// A word is a capital letter and two or more letters, digits, + or #, with a dot only inside (Next.js).
const WORD = String.raw`[A-Z](?:[A-Za-z0-9+#]|\.(?=[A-Za-z0-9])){2,}`
const TERM = new RegExp(String.raw`\b${WORD}(?:[ \t]+${WORD})*`, 'g')

// Looks only at the characters just before the term. A regex over the whole prefix goes quadratic on long whitespace runs.
function startsSentence(text: string, index: number): boolean {
  let end = index
  while (text[end - 1] === ' ' || text[end - 1] === '\t') end--
  if (end === 0) return true
  let markerStart = end
  if ('-*•–·▪'.includes(text[end - 1])) markerStart = end - 1
  else if ((text[end - 1] === '.' || text[end - 1] === ')') && /\d/.test(text[end - 2] ?? '')) {
    markerStart = end - 1
    while (/\d/.test(text[markerStart - 1] ?? '')) markerStart--
  }
  return endsSentence(text, end) || (markerStart !== end && endsSentence(text, markerStart))
}

// True when the text before `end` ends in sentence punctuation, a newline, or nothing at all.
function endsSentence(text: string, end: number): boolean {
  let i = end
  let sawNewline = false
  while (i > 0 && /\s/.test(text[i - 1])) {
    if (text[i - 1] === '\n') sawNewline = true
    i--
  }
  return i === 0 || sawNewline || '.!?:'.includes(text[i - 1])
}

export function otherTerms(posting: string, bullets: Bullet[]): OtherTerm[] {
  const seen = new Set<string>()
  const terms: OtherTerm[] = []
  // Runs of capitalised words stay together, so "Core Web Vitals" is one term and a rule can claim it.
  for (const m of posting.matchAll(TERM)) {
    const term = m[0]
    const key = term.toLowerCase()
    // Start of a line (after any list marker) or of a sentence: capitalised by grammar, not because it is a name.
    if (startsSentence(posting, m.index)) continue
    if (STOP.has(key) || seen.has(key)) continue
    if (RULES.some((rule) => rule.pattern.test(term))) continue
    seen.add(key)
    const whole = new RegExp(`(?<![A-Za-z0-9])${escape(term)}(?![A-Za-z0-9])`, 'i')
    terms.push({ term, bulletIds: bullets.filter((b) => whole.test(b.text)).map((b) => b.id) })
    if (terms.length === MAX_OTHER_TERMS) break
  }
  return terms
}
```

- [ ] **Step 4: Run the tests and see them pass**

Run: `pnpm vitest run lib/keywords.test.ts`
Expected: PASS, 9 tests.

- [ ] **Step 5: Lint, typecheck, commit**

Run: `pnpm lint && pnpm typecheck`
Expected: exit 0.

```bash
git add lib/keywords.ts lib/keywords.test.ts
git commit -m "Find other capitalised terms in a posting"
```

### Task 3: The keyword check

**Files:**
- Modify: `lib/keywords.ts`, `lib/keywords.test.ts`, `tsconfig.json`

**Interfaces:**
- Consumes: `RULES`, `dashboardLabel` (task 1), `otherTerms`, `OtherTerm` (task 2), `postings` from `lib/postings.ts`.
- Produces: `type Importance = 'required' | 'preferred' | 'mentioned'`; `type KeywordRow = { id: string; label: string; importance: Importance; bulletIds: string[]; share: number | null; overCounts: boolean }`; `type KeywordResult = { rows: KeywordRow[]; otherTerms: OtherTerm[] }`; `checkKeywords(posting: string, bullets: Bullet[], track: TrackId): KeywordResult`.

- [ ] **Step 1: Neelaka checks the sample rows**

Show Neelaka the two expected row lists in the last tests below, next to `data/sample-postings.json` and `data/sample-cv.json`. They come from running the module during planning. Ask whether each row and each cited bullet is what a keyword match should give. If Neelaka disagrees with a row, the cause is a tagger rule: stop and ask, since rules change only with the tagger.

- [ ] **Step 2: Write the failing tests**

In `lib/keywords.test.ts`, replace the imports at the top with:

```ts
import { expect, test } from 'vitest'
import sampleCv from '@/data/sample-cv.json'
import samplePostings from '@/data/sample-postings.json'
import { splitBullets } from './cv'
import { checkKeywords, dashboardLabel, detectTrack, KEYWORD_RULES_VERSION, otherTerms, RULES } from './keywords'
import { postings } from './postings'
```

and append:

```ts
const HEADED = [
  'Product designer',
  'What you will do',
  'Design new screens in Figma.',
  'Requirements',
  '- Prototyping in any tool',
  '- Figma',
  'Nice to have',
  '- Motion design',
  'About the role',
  'You will talk to stakeholders every week.',
].join('\n')

const importanceOf = (posting: string, id: string) =>
  checkKeywords(posting, [], 'designer').rows.find((r) => r.id === id)?.importance

test('importance comes from the heading a match sits under, required first', () => {
  expect(importanceOf(HEADED, 'prototyping')).toBe('required')
  expect(importanceOf(HEADED, 'figma')).toBe('required')
  expect(importanceOf(HEADED, 'motion')).toBe('preferred')
  expect(importanceOf(HEADED, 'stakeholders')).toBe('mentioned')
  expect(importanceOf(HEADED, 'react')).toBeUndefined()
})

test('a row lists every bullet its pattern matches, and none when only the posting matches', () => {
  const posting = 'Product designer\nRequirements\nFigma, usability testing and information architecture.'
  const bullets = [
    bullet('b1', 'Prototyped the checkout in Figma'),
    bullet('b2', 'Ran usability tests with buyers'),
    bullet('b3', 'Kept the Figma library tidy'),
  ]
  const rows = checkKeywords(posting, bullets, 'designer').rows
  expect(rows.find((r) => r.id === 'figma')?.bulletIds).toEqual(['b1', 'b3'])
  expect(rows.find((r) => r.id === 'research')?.bulletIds).toEqual(['b2'])
  expect(rows.find((r) => r.id === 'ia')?.bulletIds).toEqual([])
})

test('only the chosen track runs its rules, with that track shares and labels', () => {
  const posting = 'Front-end engineer\nRequirements\nReact, accessibility, Node.js and SEO.'
  const frontend = checkKeywords(posting, [], 'frontend').rows
  const share = (label: string) =>
    postings.tracks.find((t) => t.id === 'frontend')!.requirements.find((r) => r.label === label)!.share
  expect(frontend.find((r) => r.id === 'accessibility')).toMatchObject({ label: 'Accessibility, WCAG', share: share('Accessibility') })
  expect(frontend.find((r) => r.id === 'backend')).toMatchObject({ overCounts: true })
  expect(frontend.find((r) => r.id === 'seo')?.share).toBeNull()
  expect(checkKeywords(posting, [], 'designer').rows.find((r) => r.id === 'react')).toBeUndefined()
})

test('rows put not found first, then required, preferred, mentioned, then the larger share', () => {
  const posting = 'Product designer\nRequirements\nFigma, prototyping and information architecture.\nNice to have\nStakeholder work.'
  const rows = checkKeywords(posting, [bullet('b1', 'Built prototypes in Figma')], 'designer').rows
  expect(rows.map((r) => r.id)).toEqual(['ia', 'stakeholders', 'prototyping', 'figma'])
})

const SAMPLE_BULLETS = splitBullets(sampleCv.join('\n'))
const sample = (id: string) => samplePostings.find((p) => p.id === id)!.text
const summary = (posting: string) => {
  const track = detectTrack(posting)!
  return { track, rows: checkKeywords(posting, SAMPLE_BULLETS, track).rows.map((r) => [r.id, r.importance, r.bulletIds]) }
}

// Neelaka checked these rows against the sample posting and CV before they were written here.
test('the sample CV against the product designer posting', () => {
  expect(summary(sample('product-designer'))).toEqual({
    track: 'designer',
    rows: [
      ['pm_eng', 'required', []],
      ['native_mobile', 'required', []],
      ['stakeholders', 'preferred', []],
      ['prototyping', 'required', ['b3', 'b12']],
      ['figma', 'required', ['b3', 'b12', 'b13', 'b17', 'b21', 'b25']],
      ['design_systems', 'required', ['b25']],
      ['research', 'required', ['b4', 'b8']],
      ['accessibility', 'required', ['b3', 'b18', 'b23']],
      ['ia', 'required', ['b20']],
      ['interaction', 'preferred', ['b12']],
      ['saas_b2b', 'preferred', ['b5', 'b6']],
      ['html_css', 'preferred', ['b1', 'b17', 'b23']],
    ],
  })
})

test('the sample CV against the front-end engineer posting', () => {
  expect(summary(sample('front-end-engineer'))).toEqual({
    track: 'frontend',
    rows: [
      ['api', 'required', []],
      ['testing', 'required', []],
      ['product_design_collab', 'preferred', []],
      ['react', 'required', ['b25']],
      ['typescript', 'required', ['b23']],
      ['cicd_git', 'required', ['b11', 'b15']],
      ['html_css', 'required', ['b1', 'b17', 'b23']],
      ['responsive', 'required', ['b1', 'b16', 'b17']],
      ['accessibility', 'required', ['b3', 'b18', 'b23']],
      ['nextjs', 'required', ['b23']],
      ['performance', 'preferred', ['b23']],
      ['figma', 'preferred', ['b3', 'b12', 'b13', 'b17', 'b21', 'b25']],
      ['tailwind', 'preferred', ['b1', 'b23']],
      ['ai_tools', 'mentioned', ['b15']],
    ],
  })
})

test('checkKeywords returns the other terms with the rows', () => {
  expect(checkKeywords('Product designer\nYou will use Miro daily.', [], 'designer').otherTerms).toEqual([{ term: 'Miro', bulletIds: [] }])
})
```

- [ ] **Step 3: Run them and see them fail**

Run: `pnpm vitest run lib/keywords.test.ts`
Expected: FAIL in the seven new tests, because `checkKeywords` is not exported yet.

- [ ] **Step 4: Raise the TypeScript target**

The tagger's heading pattern uses named groups, which `tsc` rejects below ES2018. Next compiles with its own settings, so this changes type checking only. In `tsconfig.json` change `"target": "ES2017",` to `"target": "ES2018",`.

Then delete the stale incremental cache, or `tsc` keeps reporting the old error: `rm -f tsconfig.tsbuildinfo` (it is git-ignored).

- [ ] **Step 5: Implement**

In `lib/keywords.ts`, change the first import to:

```ts
import { postings, type TrackId } from './postings'
```

and append to the end of the file:

```ts
// Headings that start a preferred (p), required (r) or role-description (o) part.
const CUE = /(?<p>nice[\s-]to[\s-]haves?|bonus( points)?|preferred( qualifications| skills| experience)?|desirable|good to have|a plus\b|would be (a plus|great|nice)|advantageous|extra credit)|(?<r>requirements?|must[\s-]haves?|what you('ll| will)? (need|bring)|you have\b|you bring\b|qualifications|what we('re| are) looking for|who you are|about you|skills (and|&) experience|essential (skills|criteria)|your (profile|experience|skills|background)|minimum qualifications|key skills)|(?<o>responsibilit|what you('ll| will) (do|be doing)|the role\b|about the (role|job|position)|your (role|mission|impact)|day[\s-]to[\s-]day|duties)/gi
export type Importance = 'required' | 'preferred' | 'mentioned'
export type KeywordRow = {
  id: string
  label: string
  importance: Importance
  bulletIds: string[]
  share: number | null
  overCounts: boolean
}
export type KeywordResult = { rows: KeywordRow[]; otherTerms: OtherTerm[] }

type Part = 'p' | 'r' | 'o'

function parts(text: string): [number, Part][] {
  return Array.from(text.matchAll(CUE), (m) => [m.index, m.groups?.p ? 'p' : m.groups?.r ? 'r' : 'o'])
}

function partAt(marks: [number, Part][], position: number): Part {
  let part: Part = 'o'
  for (const [index, kind] of marks) {
    if (index > position) break
    part = kind
  }
  return part
}

// Same precedence as the tagger: any match in a required part wins, then preferred.
function importanceOf(pattern: RegExp, text: string, marks: [number, Part][]): Importance | null {
  const found = Array.from(text.matchAll(new RegExp(pattern.source, 'gi')), (m) => partAt(marks, m.index))
  if (found.length === 0) return null
  return found.includes('r') ? 'required' : found.includes('p') ? 'preferred' : 'mentioned'
}

const IMPORTANCE_ORDER: Importance[] = ['required', 'preferred', 'mentioned']

export function checkKeywords(posting: string, bullets: Bullet[], track: TrackId): KeywordResult {
  const marks = parts(posting)
  const requirements = postings.tracks.find((t) => t.id === track)?.requirements ?? []
  const rows: KeywordRow[] = []
  for (const rule of RULES) {
    if (!rule.tracks.includes(track)) continue
    const importance = importanceOf(rule.pattern, posting, marks)
    if (!importance) continue
    const market = requirements.find((r) => r.label === dashboardLabel(track, rule))
    rows.push({
      id: rule.id,
      label: rule.label,
      importance,
      bulletIds: bullets.filter((b) => rule.pattern.test(b.text)).map((b) => b.id),
      share: market?.share ?? null,
      overCounts: market?.overCounts ?? false,
    })
  }
  rows.sort(
    (a, b) =>
      Number(a.bulletIds.length > 0) - Number(b.bulletIds.length > 0) ||
      IMPORTANCE_ORDER.indexOf(a.importance) - IMPORTANCE_ORDER.indexOf(b.importance) ||
      (b.share ?? -1) - (a.share ?? -1) ||
      a.label.localeCompare(b.label),
  )
  return { rows, otherTerms: otherTerms(posting, bullets) }
}
```

- [ ] **Step 6: Run the tests and see them pass**

Run: `pnpm vitest run lib/keywords.test.ts`
Expected: PASS, 16 tests.

- [ ] **Step 7: Lint, typecheck, commit**

Run: `pnpm lint && pnpm typecheck`
Expected: exit 0.

```bash
git add lib/keywords.ts lib/keywords.test.ts tsconfig.json
git commit -m "Check a CV against a posting by keyword"
```

### Task 4: Sample check the page can import

**Files:**
- Create: `lib/samples.ts`, `lib/samples.test.ts`
- Modify: `lib/demo.ts`, the lines above `// Example rows go through the same line parser`

**Interfaces:**
- Consumes: `splitBullets` from `lib/cv.ts`.
- Produces: `SAMPLE_POSTINGS: { id: string; title: string; text: string }[]`; `sampleFor(posting: string, bullets: Bullet[]): string | null`, the sample posting's id when the posting is a sample and the CV is the untouched sample CV. `lib/demo.ts` keeps exporting `SAMPLE_POSTINGS` and `exampleFor` unchanged.

- [ ] **Step 1: Write the failing test**

Create `lib/samples.test.ts`:

```ts
import { expect, test } from 'vitest'
import sampleCv from '@/data/sample-cv.json'
import { splitBullets } from './cv'
import { SAMPLE_POSTINGS, sampleFor } from './samples'

const bullets = splitBullets(sampleCv.join('\n'))

test('sampleFor names the sample posting only with the untouched sample CV', () => {
  expect(sampleFor(SAMPLE_POSTINGS[0].text + '\n', bullets)).toBe(SAMPLE_POSTINGS[0].id)
  expect(sampleFor(SAMPLE_POSTINGS[0].text, bullets.slice(1))).toBeNull()
  expect(sampleFor('Some other posting', bullets)).toBeNull()
})
```

- [ ] **Step 2: Run it and see it fail**

Run: `pnpm vitest run lib/samples.test.ts`
Expected: FAIL, `Failed to resolve import "./samples"`.

- [ ] **Step 3: Create `lib/samples.ts`**

```ts
import sampleCv from '@/data/sample-cv.json'
import postings from '@/data/sample-postings.json'
import { splitBullets } from './cv'
import type { Bullet } from './report'

// Kept apart from demo.ts, which imports the Anthropic SDK, so the page can use it.
export const SAMPLE_POSTINGS: { id: string; title: string; text: string }[] = postings
const SAMPLE_BULLETS = splitBullets(sampleCv.join('\n'))

// The example reports cite sample bullets by id, so they only make sense for
// the untouched sample CV and an untouched sample posting. Returns that posting's id.
export function sampleFor(posting: string, bullets: Bullet[]): string | null {
  const sample = SAMPLE_POSTINGS.find((p) => p.text.trim() === posting.trim())
  const sameCv =
    bullets.length === SAMPLE_BULLETS.length &&
    bullets.every((b, i) => b.id === SAMPLE_BULLETS[i].id && b.text === SAMPLE_BULLETS[i].text)
  return sample && sameCv ? sample.id : null
}
```

- [ ] **Step 4: Make `lib/demo.ts` use it**

Replace everything in `lib/demo.ts` above the line `// Example rows go through the same line parser and citation check as live output.` with:

```ts
import reports from '@/data/example-reports.json'
import { KeyRequiredError, textDeltas } from './anthropic'
import type { Deltas } from './handler'
import type { Bullet } from './report'
import { sampleFor } from './samples'

export { SAMPLE_POSTINGS } from './samples'
const EXAMPLE_REPORTS: Record<string, unknown[]> = reports

export function exampleFor(posting: string, bullets: Bullet[]): unknown[] | null {
  const id = sampleFor(posting, bullets)
  return id ? (EXAMPLE_REPORTS[id] ?? null) : null
}

```

- [ ] **Step 5: Run all unit tests**

Run: `pnpm test`
Expected: PASS, including the existing `lib/demo.test.ts`, which covers `exampleFor` unchanged.

- [ ] **Step 6: Lint, typecheck, commit**

Run: `pnpm lint && pnpm typecheck`
Expected: exit 0.

```bash
git add lib/samples.ts lib/samples.test.ts lib/demo.ts
git commit -m "Move the sample check where the page can import it"
```

### Task 5: Full-report browser tests enter a key

Once task 6 lands, a run without a key never reaches `/api/analyse`. The tests that mock the route for a full report must enter a key first. This change is committed together with task 6.

**Files:**
- Modify: `e2e/fixtures.ts`, `e2e/accounts.spec.ts`

**Interfaces:**
- Produces: `fillInputs(page)` now also fills the key field with `sk-test`.

- [ ] **Step 1: Update `fillInputs` in `e2e/fixtures.ts`**

Replace:

```ts
export async function fillInputs(page: Page) {
  await page.goto('/')
  await page.getByLabel('Job posting').fill(POSTING)
  await page.getByRole('button', { name: 'Use the sample CV' }).click()
}
```

with:

```ts
// Without a key the page runs the free keyword check, so a full run needs one.
// The route is mocked in these tests, so the key is never checked.
export async function fillInputs(page: Page) {
  await page.goto('/')
  await page.getByLabel('Job posting').fill(POSTING)
  await page.getByRole('button', { name: 'Use the sample CV' }).click()
  await page.getByLabel('Anthropic API key (optional)').fill('sk-test')
}
```

- [ ] **Step 2: Enter a key in `runAndOpenSavedReport` in `e2e/accounts.spec.ts`**

Replace:

```ts
  await pasteCv(page)
  await page.getByRole('button', { name: 'Analyse' }).click()
  await page.getByRole('link', { name: 'Saved to My reports' }).click()
```

with:

```ts
  await pasteCv(page)
  await page.getByLabel('Anthropic API key (optional)').fill('sk-test')
  await page.getByRole('button', { name: 'Analyse' }).click()
  await page.getByRole('link', { name: 'Saved to My reports' }).click()
```

- [ ] **Step 3: Run the browser tests**

Run: `nvm use 24 && pnpm e2e`
Expected: all pass except "with no key, an own posting asks for a key from the real route", which now fails because `fillInputs` enters a key. Task 6 replaces that test. If any other test fails, stop and find out why.

- [ ] **Step 4: Do not commit yet**

The known failure would sit in history. Task 6 commits these files with its own.

### Task 6: Keyword check on the page

**Files:**
- Create: `components/KeywordTable.tsx`
- Modify: `components/ReportTable.tsx` (line 12), `components/Analyser.tsx`, `e2e/analyser.spec.ts`

**Interfaces:**
- Consumes: `checkKeywords`, `detectTrack` (task 3), `sampleFor` (task 4), `TrackId` from `lib/postings.ts`, `IMPORTANCE` from `components/ReportTable.tsx`.
- Produces: `KeywordTable` with props `{ posting: string; bullets: Bullet[]; track: TrackChoice | null; onTrackChange: (track: TrackChoice) => void; onExample?: () => void }`; `type TrackChoice = TrackId | 'other'`.

- [ ] **Step 1: Write the failing browser tests**

In `e2e/analyser.spec.ts`, delete the two tests "with no key, the sample CV and a sample posting show the example report from the real route" and "with no key, an own posting asks for a key from the real route", and put these in their place:

```ts
test('with no key, the sample CV and a sample posting get the keyword check and the example report', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Use the sample posting: Product designer' }).click()
  await page.getByRole('button', { name: 'Use the sample CV' }).click()
  await page.getByRole('button', { name: 'Analyse' }).click()
  await expect(page.getByRole('table', { name: 'Keyword check' })).toBeVisible()

  await page.getByRole('button', { name: 'See an example full report' }).click()
  await expect(page.getByRole('table', { name: 'Gap report' }).getByRole('row')).toHaveCount(13)
  await expect(page.getByText(/Example report, written in advance by Claude/)).toBeVisible()
  await expect(rowFor(page, 'Information architecture')).toContainText('Wording gap')
  await expect(page.getByRole('table', { name: 'Keyword check' })).toHaveCount(0)
})

test('editing the posting after a sample check removes the example report button', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Use the sample posting: Product designer' }).click()
  await page.getByRole('button', { name: 'Use the sample CV' }).click()
  await page.getByRole('button', { name: 'Analyse' }).click()
  await expect(page.getByRole('table', { name: 'Keyword check' })).toBeVisible()

  const posting = page.getByLabel('Job posting')
  await posting.fill((await posting.inputValue()) + ' Edited.')

  await expect(page.getByText('The inputs changed since this report was made.')).toBeVisible()
  await expect(page.getByRole('button', { name: 'See an example full report' })).toHaveCount(0)
})

test('with no key, an own posting gets the keyword check and nothing is sent', async ({ page }) => {
  let called = false
  await page.route('**/api/analyse', (route) => {
    called = true
    return route.abort()
  })
  await page.goto('/')
  await page.getByLabel('Job posting').fill(POSTING)
  await page.getByRole('button', { name: 'Use the sample CV' }).click()
  await page.getByRole('button', { name: 'Analyse' }).click()

  await expect(page.getByRole('group', { name: 'Checked as a designer role' })).toBeVisible()
  await expect(page.getByText(/This check looks for keywords/)).toBeVisible()
  await expect(rowFor(page, 'Figma')).toContainText('Found')
  await expect(rowFor(page, 'Working with PMs and engineers')).toBeVisible()
  await expect(page.getByRole('button', { name: 'See an example full report' })).toHaveCount(0)
  expect(called).toBe(false)
})

test('switching the role reruns the keyword check with that role', async ({ page }) => {
  await page.goto('/')
  await page.getByLabel('Job posting').fill(POSTING)
  await page.getByRole('button', { name: 'Use the sample CV' }).click()
  await page.getByRole('button', { name: 'Analyse' }).click()
  await page.getByRole('radio', { name: 'Front-end role' }).check()

  await expect(page.getByRole('group', { name: 'Checked as a front-end role' })).toBeVisible()
  await expect(rowFor(page, 'Working with PMs and engineers')).toHaveCount(0)
  await expect(rowFor(page, 'Figma')).toContainText('of front-end postings')
})

test('a posting for neither role asks which kind it is', async ({ page }) => {
  await page.goto('/')
  await page.getByLabel('Job posting').fill(
    'Management accountant\n\nWe are looking for a management accountant to run month-end close, prepare board packs and forecasts, keep the general ledger in order and work with budget holders across the business on spending and savings.',
  )
  await page.getByRole('button', { name: 'Use the sample CV' }).click()
  await page.getByRole('button', { name: 'Analyse' }).click()

  await expect(page.getByRole('group', { name: 'What kind of role is this?' })).toBeVisible()
  await expect(page.getByRole('table', { name: 'Keyword check' })).toHaveCount(0)
  await page.getByRole('radio', { name: 'Something else' }).check()
  await expect(page.getByText('The free check covers design and front-end roles for now.')).toBeVisible()
})

test('editing the posting marks the keyword check stale', async ({ page }) => {
  await page.goto('/')
  await page.getByLabel('Job posting').fill(POSTING)
  await page.getByRole('button', { name: 'Use the sample CV' }).click()
  await page.getByRole('button', { name: 'Analyse' }).click()
  await page.getByLabel('Job posting').fill(POSTING + ' Experience with motion design is a bonus.')
  await expect(page.getByText('The inputs changed since this report was made.')).toBeVisible()
})

test('the keyword check has no detectable accessibility violations', async ({ page }) => {
  await page.goto('/')
  await page.getByLabel('Job posting').fill(POSTING)
  await page.getByRole('button', { name: 'Use the sample CV' }).click()
  await page.getByRole('button', { name: 'Analyse' }).click()
  await expect(page.getByRole('table', { name: 'Keyword check' })).toBeVisible()
  const results = await new AxeBuilder({ page }).analyze()
  expect(results.violations).toEqual([])
})
```

In the test "a key is sent in a header and the report is not labelled as an example", add as its last line:

```ts
  await expect(page.getByRole('heading', { name: 'Keyword check' })).toHaveCount(0)
```

- [ ] **Step 2: Run them and see them fail**

Run: `nvm use 24 && pnpm e2e e2e/analyser.spec.ts`
Expected: the six new tests fail (no "Keyword check" table or role group); the rest pass.

- [ ] **Step 3: Export `IMPORTANCE` from `components/ReportTable.tsx`**

Change line 12 from `const IMPORTANCE = ...` to `export const IMPORTANCE = ...`, rest of the line unchanged.

- [ ] **Step 4: Create `components/KeywordTable.tsx`**

```tsx
'use client'

import { checkKeywords } from '@/lib/keywords'
import type { TrackId } from '@/lib/postings'
import type { Bullet } from '@/lib/report'
import { IMPORTANCE } from './ReportTable'

export type TrackChoice = TrackId | 'other'

type Props = {
  posting: string
  bullets: Bullet[]
  // null when the posting's first lines name neither track: the visitor chooses.
  track: TrackChoice | null
  onTrackChange: (track: TrackChoice) => void
  // Only passed for the sample CV with a sample posting, which has a prewritten report.
  onExample?: () => void
}

const TRACK_NAME: Record<TrackId, string> = { designer: 'designer', frontend: 'front-end' }
const CHOICES: { value: TrackChoice; label: string }[] = [
  { value: 'designer', label: 'Designer role' },
  { value: 'frontend', label: 'Front-end role' },
  { value: 'other', label: 'Something else' },
]

export function KeywordTable({ posting, bullets, track, onTrackChange, onExample }: Props) {
  const textOf = new Map(bullets.map((b) => [b.id, b.text]))
  const known = track && track !== 'other' ? track : null
  const result = known ? checkKeywords(posting, bullets, known) : null

  return (
    <section aria-labelledby="keyword-heading">
      <h2 id="keyword-heading">Keyword check</h2>
      <fieldset>
        <legend>{known ? `Checked as a ${TRACK_NAME[known]} role` : 'What kind of role is this?'}</legend>
        {CHOICES.map((choice) => (
          <label key={choice.value}>
            <input
              type="radio"
              name="keyword-track"
              value={choice.value}
              checked={track === choice.value}
              onChange={() => onTrackChange(choice.value)}
            />{' '}
            {choice.label}
          </label>
        ))}
      </fieldset>

      {track === 'other' && (
        <p className="notice">
          The free check covers design and front-end roles for now. Add your Anthropic API key for a full report on any
          job.
        </p>
      )}

      {known && result && (
        <>
          <p className="notice">
            This check looks for keywords. It cannot tell whether a bullet proves a skill, and it misses skills you
            describe in other words. Not found means the word is not in your CV, not that you lack the skill. Add your
            API key for a full report.
          </p>
          {onExample && (
            <p>
              <button type="button" onClick={onExample}>
                See an example full report
              </button>
            </p>
          )}
          {result.rows.length === 0 ? (
            <p>None of the skills this check knows appear in this posting.</p>
          ) : (
            <table aria-label="Keyword check">
              <thead>
                <tr>
                  <th scope="col">Skill</th>
                  <th scope="col">Importance</th>
                  <th scope="col">In your CV</th>
                  <th scope="col">Asked for by</th>
                </tr>
              </thead>
              <tbody>
                {result.rows.map((row) => (
                  <tr key={row.id}>
                    <th scope="row">{row.label}</th>
                    <td>{IMPORTANCE[row.importance]}</td>
                    <td>
                      {row.bulletIds.length > 0 ? (
                        <>
                          <span aria-hidden="true">✓</span> Found
                          {row.bulletIds.map((id) => (
                            <p key={id} className="cited">
                              {id}: {textOf.get(id)}
                            </p>
                          ))}
                        </>
                      ) : (
                        <>
                          <span aria-hidden="true">✕</span> Not found
                        </>
                      )}
                    </td>
                    <td>
                      {row.share !== null && `${row.share}% of ${TRACK_NAME[known]} postings`}
                      {row.overCounts && <div>This tag also matches nearby phrases, so the share is too high.</div>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          {result.otherTerms.length > 0 && (
            <section aria-labelledby="other-terms-heading">
              <h3 id="other-terms-heading">Other terms in this posting</h3>
              <ul>
                {result.otherTerms.map((t) => (
                  <li key={t.term}>
                    {t.term}: {t.bulletIds.length > 0 ? `found in ${t.bulletIds.join(', ')}` : 'not found'}
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}
    </section>
  )
}
```

- [ ] **Step 5: Wire it into `components/Analyser.tsx`**

Make these replacements. Each `old` text appears exactly once in the file.

Imports. Replace `import { inputProblems } from '@/lib/limits'` with:

```ts
import { detectTrack } from '@/lib/keywords'
import { inputProblems } from '@/lib/limits'
```

Replace `import { useReport } from '@/lib/useReport'` with:

```ts
import { sampleFor } from '@/lib/samples'
import { useReport } from '@/lib/useReport'
```

Replace `import { FailureNotice } from './FailureNotice'` with:

```ts
import { FailureNotice } from './FailureNotice'
import { KeywordTable, type TrackChoice } from './KeywordTable'
```

State. Replace `  const [ranWithKey, setRanWithKey] = useState(false)` with:

```ts
  const [ranWithKey, setRanWithKey] = useState(false)
  // Set while the free keyword check is showing; the full report is hidden until the next run with a key.
  const [checked, setChecked] = useState<{ input: AnalyseInput; track: TrackChoice | null } | null>(null)
```

Staleness and starting a run. Replace everything from `  const stale = hasReport && report.status !== 'running' && report.fingerprint !== fingerprint(input)` down to the closing `}` of `function start()` with:

```ts
  const stale = checked
    ? fingerprint(checked.input) !== fingerprint(input)
    : hasReport && report.status !== 'running' && report.fingerprint !== fingerprint(input)

  function start() {
    setShowProblems(true)
    if (hasProblems) return
    if (!apiKey.trim()) {
      setChecked({ input, track: detectTrack(posting) })
      return
    }
    runReport(apiKey.trim())
  }

  // Without a key the route only answers the sample CV with a sample posting, with its prewritten report.
  function runReport(key: string | undefined) {
    if (Object.keys(overrides).length > 0 && !window.confirm('Regenerating discards your edits to the report. Continue?')) {
      return
    }
    setChecked(null)
    setOverrides({})
    overridesRef.current = {}
    setSavedId(null)
    setRunInput(input)
    setRanWithKey(Boolean(key))
    run({ input, apiKey: key })
  }
```

Announcement. Replace:

```ts
  const announcement =
    report.status === 'running' && report.rows.length > 0
```

with:

```ts
  const announcement = checked
    ? 'Keyword check finished'
    : report.status === 'running' && report.rows.length > 0
```

Key section copy. Replace:

```tsx
          The sample CV with a sample posting shows an example report for free. To analyse your own posting or an
          edited CV, add your own Anthropic API key. Your key pays for the report.
```

with:

```tsx
          Without a key you get a free keyword check, which runs in this page. With your own Anthropic API key you get a
          full report that judges each requirement against your CV. Your key pays for the report.
```

Button label. Replace `{hasReport ? 'Regenerate' : 'Analyse'}` with `{hasReport && !checked ? 'Regenerate' : 'Analyse'}`.

Result area. Replace `      {report.rows.length > 0 && !ranWithKey && (` with:

```tsx
      {checked && (
        <KeywordTable
          posting={checked.input.posting}
          bullets={checked.input.bullets}
          track={checked.track}
          onTrackChange={(track) => setChecked({ ...checked, track })}
          onExample={!stale && sampleFor(checked.input.posting, checked.input.bullets) ? () => runReport(undefined) : undefined}
        />
      )}

      {!checked && report.rows.length > 0 && !ranWithKey && (
```

Hide the rest of the full report while the keyword check shows:

| Old | New |
| --- | --- |
| `{report.status === 'failed' && report.failure && (` | `{!checked && report.status === 'failed' && report.failure && (` |
| `{report.rows.length > 0 && (` (followed by `<ReportTable`) | `{!checked && report.rows.length > 0 && (` |
| `{savedId && (` | `{!checked && savedId && (` |
| `{saveReport.isError && (` | `{!checked && saveReport.isError && (` |
| `{report.status === 'running' && <p>Analysing...</p>}` | `{!checked && report.status === 'running' && <p>Analysing...</p>}` |
| `{report.status === 'done' && report.dropped &&` | `{!checked && report.status === 'done' && report.dropped &&` |

Retry repeats the run it retries rather than switching to the keyword check. Replace `          onRetry={start}` with:

```tsx
          onRetry={() => runReport(apiKey.trim() || undefined)}
```

- [ ] **Step 6: Run everything**

Run: `nvm use 24 && pnpm lint && pnpm typecheck && pnpm test && pnpm e2e`
Expected: all exit 0. During planning the same code passed in a scratch copy: 67 unit tests and 28 browser tests (the copy did not yet have `lib/samples.test.ts`).

- [ ] **Step 7: Look at it**

Run `pnpm dev`, open the analyser, press Analyse with the sample CV and the product designer sample and no key, and check the role line, notice, table and example button by eye, and with VoiceOver reading the table headers. Then paste a posting for another kind of job and choose "Something else".

- [ ] **Step 8: Commit tasks 5 and 6**

```bash
git add e2e/fixtures.ts e2e/accounts.spec.ts e2e/analyser.spec.ts components/KeywordTable.tsx components/ReportTable.tsx components/Analyser.tsx
git commit -m "Run a free keyword check when no API key is given"
```

### Task 7: Privacy page, spec corrections, pull request

**Files:**
- Modify: `app/privacy/page.tsx`, `docs/superpowers/specs/2026-12-02-gap-analyser-free-keyword-check-design.md`

- [ ] **Step 1: Privacy page**

In `app/privacy/page.tsx`, in the "Where it goes" section, replace:

```tsx
          it. Example reports send nothing.
        </p>
```

with:

```tsx
          it. Example reports send nothing.
        </p>
        <p>The free keyword check runs in your browser. Nothing from it is sent or stored.</p>
```

- [ ] **Step 2: Correct the spec**

Two details in the spec were wrong; the code follows the corrected version.

1. In "How it works", replace `(11 of them, for example` with `(10 of them, for example`.
2. In "How it works", replace the "Other terms" item's text from `capitalised tokens of three or more characters, as the tagger collects them,` up to and including `"You", "Our").` with:

```markdown
runs of capitalised words of three or more characters, so "Core Web Vitals" stays one term, minus runs at the start of a line (after any list marker) or straight after `.`, `!`, `?` or `:`, minus runs any rule matches, minus a short fixed stop list (months, days, and common capitalised filler such as "We", "You", "Our").
```

- [ ] **Step 3: Full check**

Run: `nvm use 24 && pnpm lint && pnpm typecheck && pnpm test && pnpm e2e`
Expected: all exit 0.

- [ ] **Step 4: Commit**

```bash
git add app/privacy/page.tsx docs/superpowers/specs/2026-12-02-gap-analyser-free-keyword-check-design.md
git commit -m "Say on the privacy page that the keyword check runs in the browser"
```

- [ ] **Step 5: Pull request, when Neelaka says**

Push `free-keyword-check` and open a pull request against `main`, titled "Free keyword check for design and front-end roles". The body says what a visitor without a key now gets, that nothing leaves the browser, that the rules were approved and copied unchanged from the tagger, and the test results. It ends with:

```
🤖 Generated with [Claude Code](https://claude.com/claude-code)
```

## Spec coverage

| Spec item | Task |
| --- | --- |
| No key runs the check; with a key, full report only | 6 |
| Sample: check plus "See an example full report" | 4, 6 |
| Rules from the tagger, approved by Neelaka | 1 |
| TypeScript in the browser, no server route, no dependency | 1 to 6 |
| Checks never saved | 6 (no save path is touched) |
| Role line, guess, switch, "something else" | 1, 6 |
| Limits notice | 6 |
| Skills table: importance, found with bullets, share, over-count note, order | 3, 6 |
| No matching skill message | 6 |
| Other terms, at most 15 | 2, 6 |
| Same validation as the full report | 6 (`start` checks `hasProblems` first) |
| `DASHBOARD_LABEL` join and its test | 1 |
| Stale notice for the check | 6 |
| Privacy sentence | 7 |
| Vitest and Playwright tests, axe | 1 to 6 |
| Definition of done | 7 |
