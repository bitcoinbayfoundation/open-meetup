import { requireAdmin } from '@/lib/require-admin'
import { listContactMessages } from '@/lib/contact-messages'
import { formatSiteDateTime } from '@/lib/datetime'
import { hasText } from '@/lib/text'

export default async function AdminMessagesPage() {
  await requireAdmin()
  const messages = await listContactMessages()

  return (
    <main className="scanlines flex-1 bg-t-dark text-t-surface">
      <div className="mx-auto max-w-[1400px] px-6 py-8 lg:px-12 lg:py-10">
        <div className="mb-6 font-mono text-[0.65rem] text-t-surface/65">
          <span className="text-t-accent">$</span>{' '}
          <span className="text-t-surface/70">tail ./contact</span>
        </div>
        <div className="mb-8 flex items-baseline justify-between gap-4">
          <h1 className="font-mono text-[clamp(2rem,5vw,3.5rem)] leading-[0.88] font-bold tracking-[-0.03em] text-t-surface lowercase">
            messages<span className="glow text-t-accent">.</span>
          </h1>
          <p className="font-mono text-[0.7rem] text-t-surface/50">
            {messages.length} from /contact
          </p>
        </div>

        {messages.length === 0 ? (
          <p className="font-mono text-sm text-t-surface/50">no messages yet.</p>
        ) : (
          <ul className="space-y-4">
            {messages.map((m) => (
              <li key={m.id} className="border border-t-surface/10 bg-t-dark-alt/40 p-5">
                <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2 font-mono text-[0.75rem]">
                  <span>
                    <span className="font-semibold">{m.name}</span>{' '}
                    <a href={`mailto:${m.email}`} className="text-t-accent hover:underline">
                      {m.email}
                    </a>
                  </span>
                  <span className="text-t-surface/40">
                    {formatSiteDateTime(m.created_at)}
                    {!hasText(m.notified_at) && (
                      <span className="ml-2 text-t-warm">· team not notified</span>
                    )}
                  </span>
                </div>
                <p className="text-sm leading-relaxed whitespace-pre-wrap text-t-surface/80">
                  {m.message}
                </p>
              </li>
            ))}
          </ul>
        )}
      </div>
    </main>
  )
}
