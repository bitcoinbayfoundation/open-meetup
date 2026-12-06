import { pool } from './db'

export interface ContactMessage {
  id: string
  name: string
  email: string
  message: string
  notified_at: string | null
  created_at: string
}

export async function saveContactMessage(data: {
  name: string
  email: string
  message: string
}): Promise<ContactMessage> {
  const { rows } = await pool.query<ContactMessage>(
    `INSERT INTO contact_messages (name, email, message)
     VALUES ($1, $2, $3)
     RETURNING *`,
    [data.name, data.email, data.message],
  )
  return rows[0]
}

export async function markContactMessageNotified(id: string): Promise<void> {
  await pool.query(`UPDATE contact_messages SET notified_at = now() WHERE id = $1`, [id])
}

export async function listContactMessages(limit = 200): Promise<ContactMessage[]> {
  const { rows } = await pool.query<ContactMessage>(
    `SELECT * FROM contact_messages ORDER BY created_at DESC LIMIT $1`,
    [limit],
  )
  return rows
}
