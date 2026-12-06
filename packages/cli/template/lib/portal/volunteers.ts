import { pool } from '@/lib/db'
import type { Answer, Answers, VolunteerStatus } from './volunteer-form'

export { VOLUNTEER_STATUSES, type VolunteerStatus } from './volunteer-form'

export interface VolunteerRow {
  id: string
  name: string
  email: string
  phone: string | null
  main_area: string
  other_areas: string[]
  node_lead: string | null
  answers: Answers
  newsletter: boolean
  status: VolunteerStatus
  staff_notes: string | null
  notified_at: string | null
  created_at: string
  updated_at: string
}

/** A text answer, or null when it is blank or missing. */
function textOrNull(a: Answer | undefined): string | null {
  return typeof a === 'string' && a !== '' ? a : null
}

export async function saveVolunteer(answers: Answers, newsletter: boolean): Promise<VolunteerRow> {
  const other = Array.isArray(answers.other_areas) ? answers.other_areas : []
  const { rows } = await pool.query<VolunteerRow>(
    `INSERT INTO volunteer_signups (name, email, phone, main_area, other_areas, node_lead, answers, newsletter)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING *`,
    [
      answers.name,
      answers.email,
      textOrNull(answers.phone),
      answers.main_area,
      other.filter((a) => a !== answers.main_area),
      textOrNull(answers.node_lead),
      JSON.stringify(answers),
      newsletter,
    ],
  )
  return rows[0]
}

export async function markVolunteerNotified(id: string) {
  await pool.query(`UPDATE volunteer_signups SET notified_at = now() WHERE id = $1`, [id])
}

export async function listVolunteers(): Promise<VolunteerRow[]> {
  const { rows } = await pool.query<VolunteerRow>(
    `SELECT * FROM volunteer_signups ORDER BY created_at DESC LIMIT 1000`,
  )
  return rows
}

export async function getVolunteer(id: string): Promise<VolunteerRow | null> {
  const { rows } = await pool.query<VolunteerRow>(`SELECT * FROM volunteer_signups WHERE id = $1`, [
    id,
  ])
  return rows[0] ?? null
}

export async function updateVolunteer(
  id: string,
  fields: { status?: VolunteerStatus; staff_notes?: string | null },
): Promise<VolunteerRow | null> {
  const sets: string[] = ['updated_at = now()']
  const params: unknown[] = [id]
  if (fields.status !== undefined) {
    params.push(fields.status)
    sets.push(`status = $${params.length}`)
  }
  if (fields.staff_notes !== undefined) {
    params.push(fields.staff_notes)
    sets.push(`staff_notes = $${params.length}`)
  }
  const { rows } = await pool.query<VolunteerRow>(
    `UPDATE volunteer_signups SET ${sets.join(', ')} WHERE id = $1 RETURNING *`,
    params,
  )
  return rows[0] ?? null
}

/** Earlier signups from the same email, so staff see repeat submissions. */
export async function countSignupsByEmail(email: string): Promise<number> {
  const { rows } = await pool.query<{ n: number }>(
    `SELECT COUNT(*)::int AS n FROM volunteer_signups WHERE lower(email) = lower($1)`,
    [email],
  )
  return rows[0].n
}
