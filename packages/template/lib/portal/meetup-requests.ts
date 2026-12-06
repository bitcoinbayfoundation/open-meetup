import { pool } from '@/lib/db'
import { OTHER_TOPIC } from './config'

export interface MeetupRequest {
  id: string
  topic: string
  topic_other: string | null
  location: string | null
  email: string | null
  status: 'new' | 'scheduled' | 'dismissed'
  notified_at: string | null
  created_at: string
}

export async function saveMeetupRequest(data: {
  topic: string
  topic_other: string | null
  location: string | null
  email: string | null
}): Promise<MeetupRequest> {
  const { rows } = await pool.query<MeetupRequest>(
    `INSERT INTO meetup_requests (topic, topic_other, location, email)
     VALUES ($1, $2, $3, $4) RETURNING *`,
    [data.topic, data.topic_other, data.location, data.email],
  )
  return rows[0]
}

export async function markMeetupRequestNotified(id: string) {
  await pool.query(`UPDATE meetup_requests SET notified_at = now() WHERE id = $1`, [id])
}

export async function listMeetupRequests(): Promise<MeetupRequest[]> {
  const { rows } = await pool.query<MeetupRequest>(
    `SELECT * FROM meetup_requests ORDER BY created_at DESC LIMIT 500`,
  )
  return rows
}

export interface MeetupTopicTally {
  topic: string
  open: number
  with_email: number
}

/** Open requests per topic: "enough requests and it goes on the calendar". */
export async function getMeetupRequestTally(): Promise<MeetupTopicTally[]> {
  const { rows } = await pool.query<MeetupTopicTally>(
    `SELECT CASE WHEN topic = $1 THEN COALESCE(topic_other, topic) ELSE topic END AS topic,
            COUNT(*)::int AS open,
            COUNT(email)::int AS with_email
       FROM meetup_requests WHERE status = 'new'
      GROUP BY 1 ORDER BY open DESC`,
    [OTHER_TOPIC],
  )
  return rows
}

export async function setMeetupRequestStatus(
  id: string,
  status: MeetupRequest['status'],
): Promise<boolean> {
  const { rowCount } = await pool.query(`UPDATE meetup_requests SET status = $2 WHERE id = $1`, [
    id,
    status,
  ])
  return (rowCount ?? 0) > 0
}
