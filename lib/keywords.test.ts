import { expect, test } from 'vitest'
import sampleCv from '@/data/sample-cv.json'
import samplePostings from '@/data/sample-postings.json'
import { splitBullets } from './cv'
import { checkKeywords, dashboardLabel, detectTrack, KEYWORD_RULES_VERSION, otherTerms, RULES } from './keywords'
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
