import { postings, type TrackId } from './postings'
import type { Bullet } from './report'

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

// The track must be one the app knows (a rule list is chosen by it). Rows come back sorted:
// not found first, then importance, then market share, then label.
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
