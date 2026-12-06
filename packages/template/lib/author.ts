import { pool } from './db'

/** A user's display name, for content they wrote; empty when there is no such user. */
export async function authorName(userId: string): Promise<string> {
  const { rows } = await pool.query<{ name: string }>(`SELECT name FROM "user" WHERE id = $1`, [
    userId,
  ])
  return rows.at(0)?.name ?? ''
}
