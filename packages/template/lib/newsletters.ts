import { authorName } from './author'
import { pool } from './db'
import { log } from './logger'
import { patched } from './patch'
import { slugify, uniqueSlug } from './slug'
import { hasText } from './text'

const logger = log('newsletters')

export interface NewsletterEvent {
  date: string
  name: string
  details: string
  url?: string
}

export interface Newsletter {
  id: string
  title: string
  slug: string
  body: string
  events: NewsletterEvent[]
  promo_text: string | null
  promo_button_label: string | null
  promo_button_url: string | null
  author_id: string
  author_name: string
  status: 'draft' | 'sent'
  sent_at: string | null
  created_at: string
  updated_at: string
}

/** A newsletters row as INSERT/UPDATE ... RETURNING * gives it: no joined author name. */
type NewsletterRow = Omit<Newsletter, 'author_name'>

const BASE_SELECT = `
  SELECT n.*, u.name AS author_name
  FROM newsletters n
  JOIN "user" u ON u.id = n.author_id
`

export async function getAllNewsletters(): Promise<Newsletter[]> {
  const { rows } = await pool.query<Newsletter>(`${BASE_SELECT} ORDER BY n.created_at DESC`)
  return rows
}

export async function getNewsletterById(id: string): Promise<Newsletter | null> {
  const { rows } = await pool.query<Newsletter>(`${BASE_SELECT} WHERE n.id = $1`, [id])
  return rows.at(0) ?? null
}

export async function getNewsletterBySlug(slug: string): Promise<Newsletter | null> {
  const { rows } = await pool.query<Newsletter>(`${BASE_SELECT} WHERE n.slug = $1`, [slug])
  return rows.at(0) ?? null
}

export async function createNewsletter(data: {
  title: string
  body: string
  author_id: string
  events?: NewsletterEvent[]
  promo_text?: string | null
  promo_button_label?: string | null
  promo_button_url?: string | null
  status?: string
}): Promise<Newsletter> {
  logger.info('creating newsletter', { title: data.title })
  const slug = await uniqueSlug('newsletters', slugify(data.title))
  const { rows } = await pool.query<NewsletterRow>(
    `INSERT INTO newsletters (title, slug, body, events, promo_text, promo_button_label, promo_button_url, author_id, status)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
     RETURNING *`,
    [
      data.title,
      slug,
      data.body,
      JSON.stringify(data.events ?? []),
      data.promo_text ?? null,
      data.promo_button_label ?? null,
      data.promo_button_url ?? null,
      data.author_id,
      data.status ?? 'draft',
    ],
  )

  const newsletter: Newsletter = {
    ...rows[0],
    author_name: await authorName(data.author_id),
  }
  logger.info('newsletter created', { id: newsletter.id })
  return newsletter
}

export async function updateNewsletter(
  id: string,
  data: Partial<{
    title: string
    body: string
    events: NewsletterEvent[]
    promo_text: string | null
    promo_button_label: string | null
    promo_button_url: string | null
    status: string
  }>,
): Promise<Newsletter | null> {
  logger.info('updating newsletter', { id })
  const existing = await getNewsletterById(id)
  if (!existing) {
    logger.warn('newsletter not found for update', { id })
    return null
  }

  if (existing.status === 'sent') {
    logger.warn('cannot update sent newsletter', { id })
    return null
  }

  const title = data.title ?? existing.title
  const slug =
    hasText(data.title) && data.title !== existing.title
      ? await uniqueSlug('newsletters', slugify(data.title), id)
      : existing.slug

  const { rows } = await pool.query<NewsletterRow>(
    `UPDATE newsletters
     SET title = $1, slug = $2, body = $3, events = $4,
         promo_text = $5, promo_button_label = $6, promo_button_url = $7,
         status = $8, updated_at = now()
     WHERE id = $9
     RETURNING *`,
    [
      title,
      slug,
      data.body ?? existing.body,
      JSON.stringify(data.events ?? existing.events),
      patched(data.promo_text, existing.promo_text),
      patched(data.promo_button_label, existing.promo_button_label),
      patched(data.promo_button_url, existing.promo_button_url),
      data.status ?? existing.status,
      id,
    ],
  )

  return { ...rows[0], author_name: await authorName(rows[0].author_id) }
}

export async function deleteNewsletter(id: string): Promise<boolean> {
  logger.info('deleting newsletter', { id })
  const existing = await getNewsletterById(id)
  if (!existing) return false
  if (existing.status === 'sent') {
    logger.warn('cannot delete sent newsletter', { id })
    return false
  }
  await pool.query(`DELETE FROM newsletters WHERE id = $1`, [id])
  return true
}

export async function markNewsletterSent(id: string): Promise<Newsletter | null> {
  const { rows } = await pool.query<NewsletterRow>(
    `UPDATE newsletters SET status = 'sent', sent_at = now(), updated_at = now()
     WHERE id = $1 RETURNING *`,
    [id],
  )
  const row = rows.at(0)
  if (!row) return null
  return { ...row, author_name: await authorName(row.author_id) }
}
