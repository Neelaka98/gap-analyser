import Link from 'next/link'

export const metadata = { title: 'Privacy - Gap analyser' }

export default function PrivacyPage() {
  return (
    <main>
      <h1>Privacy</h1>
      <section aria-labelledby="stored-heading">
        <h2 id="stored-heading">What is stored</h2>
        <p>
          Without an account, nothing is stored. The posting, CV and API key stay in the page and are gone when you close
          it.
        </p>
        <p>
          With an account, the app stores your email address, the CVs you save, and each finished report together with
          its posting, the CV bullets it was run against and your edits to it. Your Anthropic API key is never stored.
        </p>
      </section>
      <section aria-labelledby="where-heading">
        <h2 id="where-heading">Where it goes</h2>
        <p>
          Supabase hosts the account data. Only you can read your CVs and reports; the database refuses every other
          account.
        </p>
        <p>
          When you run a live report with your own API key, the posting and the CV text are sent to Anthropic to produce
          it. Example reports send nothing.
        </p>
        <p>The free keyword check runs in your browser. Nothing from it is sent or stored.</p>
      </section>
      <section aria-labelledby="delete-heading">
        <h2 id="delete-heading">How to delete it</h2>
        <p>
          Delete a single CV from the analyser or a single report from My reports. To delete everything, use{' '}
          <Link href="/account">Delete my account and data</Link> on the account page. It removes your email address,
          CVs and reports at once.
        </p>
      </section>
      <section aria-labelledby="contact-heading">
        <h2 id="contact-heading">Contact</h2>
        <p>
          Questions about your data, or a request to delete it if you cannot sign in:{' '}
          <a href="mailto:contact@neelakaganegoda.com">contact@neelakaganegoda.com</a>.
        </p>
      </section>
    </main>
  )
}
