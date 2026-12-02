import { expect, test } from 'vitest'
import { dashboardLabel, detectTrack, KEYWORD_RULES_VERSION, otherTerms, RULES } from './keywords'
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
