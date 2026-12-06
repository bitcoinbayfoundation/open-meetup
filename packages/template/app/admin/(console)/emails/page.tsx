import Link from 'next/link'

const templates = [
  {
    name: 'welcome',
    label: 'Welcome Email',
    description: 'Sent when a user subscribes to the newsletter.',
    trigger: 'Newsletter subscribe, contact form, agent API',
  },
  {
    name: 'contact-receipt',
    label: 'Contact Receipt',
    description: 'Confirms receipt of a contact form submission.',
    trigger: 'Contact form submit',
  },
  {
    name: 'new-post',
    label: 'New Post Announcement',
    description: 'Announces a new blog post to subscribers.',
    trigger: 'Admin triggers after publishing a post',
  },
  {
    name: 'new-event',
    label: 'New Event Announcement',
    description: 'Announces an upcoming event to subscribers.',
    trigger: 'Admin triggers for event spotlight',
  },
  {
    name: 'newsletter',
    label: 'Newsletter',
    description: 'Community update with editorial content, promos, and upcoming events.',
    trigger: 'Admin composes and sends — content rendered at send time, not a stored template',
  },
]

export default function EmailsIndexPage() {
  return (
    <div className="mx-auto max-w-[800px] px-6 py-12">
      <div className="mb-4 font-mono text-xs text-t-surface/50">
        <span className="text-t-accent">$</span> ls emails/
      </div>
      <h1 className="mb-2 font-mono text-3xl font-bold text-t-surface">
        Email Templates<span className="text-t-accent">.</span>
      </h1>
      <p className="mb-10 font-mono text-sm text-t-surface/50">
        Preview and iterate on email templates. Click to view rendered output.
      </p>

      <div className="grid gap-4">
        {templates.map((t) => (
          <Link
            key={t.name}
            href={`/admin/emails/${t.name}`}
            className="group block border border-t-surface/10 bg-t-surface/[0.02] p-5 transition-colors hover:border-t-accent/40"
          >
            <div className="mb-2 flex items-baseline justify-between">
              <h2 className="font-mono text-base font-semibold text-t-surface transition-colors group-hover:text-t-accent">
                {t.label}
              </h2>
              <span className="font-mono text-xs text-t-surface/30">{t.name}.tsx</span>
            </div>
            <p className="mb-2 font-mono text-sm text-t-surface/60">{t.description}</p>
            <p className="font-mono text-xs text-t-surface/30">trigger: {t.trigger}</p>
          </Link>
        ))}
      </div>
    </div>
  )
}
