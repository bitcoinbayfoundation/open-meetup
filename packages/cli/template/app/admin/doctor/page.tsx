import { connection } from 'next/server'
import { runDoctor } from '@/lib/doctor'
import DoctorReport from './doctor-report'

export default async function DoctorPage() {
  // Reads the live environment and database on every visit, never a build-time snapshot.
  await connection()
  return <DoctorReport result={await runDoctor()} />
}
