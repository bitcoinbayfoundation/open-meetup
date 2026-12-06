import { NextResponse } from 'next/server'
import { runDoctor } from '@/lib/doctor'

export async function GET() {
  return NextResponse.json(await runDoctor())
}
