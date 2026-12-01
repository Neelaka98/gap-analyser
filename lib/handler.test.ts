import Anthropic from '@anthropic-ai/sdk'
import { expect, test } from 'vitest'
import { RefusedError } from './anthropic'
import { chooseDeltas } from './demo'
import { handleAnalyse, type Deltas } from './handler'

const body = {
  posting: 'We are hiring a designer. '.repeat(10),
  bullets: [
    { id: 'b1', text: 'Designed the checkout flow in Figma' },
    { id: 'b2', text: 'Built the component library in React' },
    { id: 'b3', text: 'Ran usability tests with customers' },
  ],
}
const request = (json: unknown) =>
  new Request('http://test/api/analyse', { method: 'POST', body: JSON.stringify(json) })
const rowLine =
  JSON.stringify({ requirement: 'Figma', importance: 'required', status: 'covered', bulletIds: ['b1'], note: 'n' }) + '\n'
const events = async (res: Response) =>
  (await res.text()).trim().split('\n').map((l) => JSON.parse(l))
// The SDK error constructors take response details this test has no use for.
const rateLimitError = () => Object.create(Anthropic.RateLimitError.prototype)

test('a bad body is a 400 with input_invalid', async () => {
  const res = await handleAnalyse(request({ posting: 'short', bullets: [] }), async function* () {})
  expect(res.status).toBe(400)
  expect(await res.json()).toEqual({ code: 'input_invalid' })
})

test('rows stream as NDJSON and end with done', async () => {
  const deltas: Deltas = async function* () {
    yield rowLine
    yield rowLine
  }
  const res = await handleAnalyse(request(body), deltas)
  expect(res.status).toBe(200)
  expect(res.headers.get('content-type')).toContain('application/x-ndjson')
  expect((await events(res)).map((e) => e.type)).toEqual(['row', 'row', 'done'])
})

test('a refusal before any row is a 422', async () => {
  const deltas: Deltas = async function* () {
    throw new RefusedError()
  }
  const res = await handleAnalyse(request(body), deltas)
  expect(res.status).toBe(422)
  expect(await res.json()).toEqual({ code: 'refused' })
})

test('an upstream rate limit before any row is a 429', async () => {
  const deltas: Deltas = async function* () {
    throw rateLimitError()
  }
  const res = await handleAnalyse(request(body), deltas)
  expect(res.status).toBe(429)
  expect(await res.json()).toEqual({ code: 'rate_limited' })
})

test('a failure after two rows keeps the rows and ends with an error event', async () => {
  const deltas: Deltas = async function* () {
    yield rowLine
    yield rowLine
    throw new Error('socket closed')
  }
  const res = await handleAnalyse(request(body), deltas)
  expect(res.status).toBe(200)
  const list = await events(res)
  expect(list.map((e) => e.type)).toEqual(['row', 'row', 'error'])
  expect(list[2].code).toBe('upstream_error')
})

test('no key and no example is a 401 asking for a key', async () => {
  const res = await handleAnalyse(request(body), chooseDeltas(undefined))
  expect(res.status).toBe(401)
  expect(await res.json()).toEqual({ code: 'key_required' })
})

test('the timeout aborts the model call and reports timeout', async () => {
  const deltas: Deltas = async function* (...args) {
    const signal = args[2]
    await new Promise((resolve, reject) => signal.addEventListener('abort', () => reject(new Error('aborted'))))
  }
  const res = await handleAnalyse(request(body), deltas, 20)
  expect(res.status).toBe(504)
  expect(await res.json()).toEqual({ code: 'timeout' })
})
