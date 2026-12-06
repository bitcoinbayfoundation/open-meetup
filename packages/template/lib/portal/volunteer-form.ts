/**
 * Volunteer intake: everyone answers contact, background, area, availability
 * and last details; the main-area answer adds that area's page.
 */

import { z } from 'zod'
import config from '@/site.config'
import { containsUrl } from './text'
import { AREA_PAGES, AREAS } from './volunteer-areas'

export { AREA_PAGES, AREAS } from './volunteer-areas'

export type QuestionType = 'text' | 'email' | 'tel' | 'paragraph' | 'mc' | 'checkbox'

export interface Question {
  id: string
  type: QuestionType
  title: string
  help?: string
  required?: boolean
  /** mc and checkbox: adds an "Other" choice with a text box */
  other?: boolean
  choices?: readonly string[]
}

export interface FormPage {
  id: string
  title: string
  help?: string
  questions: Question[]
}

export interface AreaPage extends FormPage {
  /** the main-area choice that opens this page */
  area: string
  description: string
}

export const OTHER = 'Other'

export type VolunteerStatus = 'new' | 'contacted' | 'active' | 'archived'
export const VOLUNTEER_STATUSES: VolunteerStatus[] = ['new', 'contacted', 'active', 'archived']

const ORG = config.org.shortName

export const VOLUNTEER_INTRO = [
  `${ORG} runs on people who see something worth doing and do it. Tell us where you want to help and we will connect you with the right lead.`,
  `${config.org.name} is a ${config.legal.nonprofitStatus} nonprofit. ${config.org.mission} This form takes about 5 minutes.`,
]

export const VOLUNTEER_CONFIRMATION =
  'Thank you for signing up. A lead will reach out to you. Until then, find upcoming meetups on the events page.'

const CONTACT: FormPage = {
  id: 'contact',
  title: 'About you',
  questions: [
    { id: 'name', type: 'text', title: 'Full name', required: true },
    { id: 'email', type: 'email', title: 'Email', required: true },
    { id: 'phone', type: 'tel', title: 'Phone', help: 'Optional. For texts about events.' },
    {
      id: 'reach',
      type: 'mc',
      title: 'Best way to reach you',
      required: true,
      choices: ['Email', 'Text', 'Signal', 'Telegram'],
    },
    {
      id: 'home',
      type: 'text',
      title: 'Where do you live?',
      help: 'Your city or neighborhood.',
      required: true,
    },
    {
      id: 'adult',
      type: 'mc',
      title: 'Are you 18 or older?',
      help: 'We ask so we can match you with the right roles.',
      required: true,
      choices: ['Yes', 'No'],
    },
  ],
}

const BACKGROUND: FormPage = {
  id: 'background',
  title: 'Your background',
  help: 'Helps us match you to work you will enjoy.',
  questions: [
    {
      id: 'connection',
      type: 'checkbox',
      title: `How are you connected to ${ORG} today?`,
      required: true,
      choices: [
        `I am new to ${ORG}`,
        'I have been to a meetup',
        'I come to meetups regularly',
        'I donate (Supporter or Patron)',
        'I own or work at a business that accepts Bitcoin',
        'I am in the group chat',
      ],
    },
    {
      id: 'knowledge',
      type: 'mc',
      title: 'How well do you know Bitcoin?',
      required: true,
      choices: [
        'New to it, still learning the basics',
        'I use it and have my own wallet',
        'I can explain it to a beginner',
        'I can teach technical topics (self-custody, nodes, Lightning)',
      ],
    },
    {
      id: 'skills',
      type: 'checkbox',
      title: 'What skills do you bring?',
      other: true,
      choices: [
        'Writing',
        'Graphic design',
        'Photography',
        'Video and editing',
        'Public speaking',
        'Teaching',
        'Sales or business development',
        'Event planning',
        'Fundraising or grant writing',
        'Web development or coding',
        'Data and spreadsheets',
        'Legal or accounting',
        'Policy or government',
      ],
    },
    {
      id: 'languages',
      type: 'checkbox',
      title: 'Which languages do you speak?',
      help: 'Helps us reach merchants and families in their own language.',
      other: true,
      choices: ['English', 'Spanish', 'Portuguese', 'Haitian Creole', 'Vietnamese'],
    },
    {
      id: 'network',
      type: 'checkbox',
      title: 'Who do you know?',
      help: `Most of what ${ORG} does starts with an introduction. Check any that apply.`,
      choices: [
        'Local business owners',
        'Teachers, professors, or school staff',
        'Elected officials or city and county staff',
        'Reporters, podcasters, or influencers',
        'Companies that sponsor events',
        'Leaders of clubs, churches, or community groups',
        'Other Bitcoin meetups or communities',
      ],
    },
  ],
}

const AREA: FormPage = {
  id: 'area',
  title: 'Where you want to help',
  help: 'Pick the one area you want most. The next page asks about that area only.',
  questions: [
    {
      id: 'main_area',
      type: 'mc',
      title: 'Which area do you want to help with most?',
      required: true,
      choices: AREAS,
    },
    {
      id: 'other_areas',
      type: 'checkbox',
      title: 'Any other areas you would help with?',
      help: 'Optional. A lead from each area you check may contact you.',
      choices: AREAS,
    },
  ],
}

const AVAILABILITY: FormPage = {
  id: 'availability',
  title: 'Your time',
  help: 'No commitment. This helps leads plan.',
  questions: [
    {
      id: 'hours',
      type: 'mc',
      title: 'How many hours a month can you give?',
      required: true,
      choices: ['1 to 2', '3 to 5', '6 to 10', 'More than 10'],
    },
    {
      id: 'when',
      type: 'checkbox',
      title: 'When are you free?',
      required: true,
      choices: ['Weekday daytime', 'Weekday evenings', 'Weekends'],
    },
    {
      id: 'node_lead',
      type: 'mc',
      title: 'Do you want to lead a track as a Node Lead?',
      help: 'Node Leads run a track. They organize its volunteers, verify bounty claims, and get a quarterly sats budget to spend on the mission. Five verified bounties, or running something recurring, and you are in.',
      required: true,
      choices: ['Yes', 'Maybe, tell me more', 'Not right now'],
    },
  ],
}

const FINAL: FormPage = {
  id: 'final',
  title: 'Last details',
  questions: [
    {
      id: 'lightning',
      type: 'mc',
      title: 'Do you have a Lightning wallet?',
      help: `${ORG} bounties pay out in sats over Lightning.`,
      required: true,
      choices: ['Yes', 'No, I want help setting one up', 'Not sure'],
    },
    {
      id: 'npub',
      type: 'text',
      title: 'Nostr npub',
      help: `Optional. ${ORG} badges are issued on Nostr.`,
    },
    {
      id: 'chat',
      type: 'mc',
      title: `Do you want an invite to the ${ORG} group chat?`,
      choices: ['Yes', 'No', 'I am already in it'],
    },
    {
      id: 'heard',
      type: 'mc',
      title: 'How did you hear about this form?',
      other: true,
      choices: [
        `A ${ORG} meetup`,
        'The newsletter',
        'X',
        'Instagram',
        'Nostr',
        'A friend or member',
      ],
    },
    { id: 'anything_else', type: 'paragraph', title: 'Anything else we should know?' },
  ],
}

/** Page order for a given main area. */
export function pagesFor(mainArea: string | undefined): FormPage[] {
  const areaPage = AREA_PAGES.find((p) => p.area === mainArea)
  return [CONTACT, BACKGROUND, AREA, ...(areaPage ? [areaPage] : []), AVAILABILITY, FINAL]
}

/** Every page, for the admin view. */
export const ALL_PAGES: FormPage[] = [CONTACT, BACKGROUND, AREA, ...AREA_PAGES, AVAILABILITY, FINAL]

export type Answer = string | string[]
export type Answers = Record<string, Answer>

/** The answer under `key`, if there is one: a question left blank has no key. */
function answerAt(answers: Answers, key: string): Answer | undefined {
  return answers[key]
}

/** Key for the "Other" text box of a question */
export function otherKey(questionId: string): string {
  return `${questionId}__other`
}

function isBlank(a: Answer | undefined): boolean {
  return a === undefined || (Array.isArray(a) ? a.length === 0 : a.trim() === '')
}

function validateChoice(q: Question, a: Answer, answers: Answers): string | null {
  if (q.type === 'mc' && Array.isArray(a)) return `Pick one answer for "${q.title}"`
  const picked = Array.isArray(a) ? a : [a]
  const allowed = new Set([...(q.choices ?? []), ...(q.other ? [OTHER] : [])])
  if (picked.some((p) => !allowed.has(p))) return `Pick from the list for "${q.title}"`
  if (picked.includes(OTHER) && isBlank(answers[otherKey(q.id)]))
    return `Fill in "Other" for "${q.title}"`
  return null
}

function validateText(q: Question, a: Answer): string | null {
  if (Array.isArray(a)) return `"${q.title}" takes text`
  if (q.type === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(a.trim()))
    return 'Enter a valid email address'
  // The name goes into the staff notification and the welcome email
  if (q.id === 'name' && containsUrl(a)) return 'Enter your name without a web address'
  if (a.length > (q.type === 'paragraph' ? 4000 : 500)) return `"${q.title}" is too long`
  return null
}

/** Validates one question. Returns an error message or null. */
export function validateQuestion(q: Question, answers: Answers): string | null {
  const a = answers[q.id]
  if (isBlank(a)) return q.required ? `Answer "${q.title}"` : null
  return q.type === 'mc' || q.type === 'checkbox'
    ? validateChoice(q, a, answers)
    : validateText(q, a)
}

/** Validates the questions on one page (the client uses it per step). */
export function validatePage(page: FormPage, answers: Answers): string[] {
  return page.questions
    .map((q) => validateQuestion(q, answers))
    .filter((e): e is string => e !== null)
}

/** The answers as the browser sent them, keyed by question id. */
const SubmittedAnswers = z.record(z.string(), z.unknown())

/**
 * Validates a full submission and keeps only answers to questions on the
 * pages this person saw (a changed main area drops the old area's answers).
 */
export function cleanSubmission(raw: unknown): { answers: Answers; errors: string[] } {
  // Anything but an object answers nothing
  const input = SubmittedAnswers.catch({}).parse(raw)
  const pages = pagesFor(typeof input.main_area === 'string' ? input.main_area : undefined)
  const answers: Answers = {}
  for (const q of pages.flatMap((p) => p.questions)) {
    const v = input[q.id]
    if (typeof v === 'string') answers[q.id] = v.trim()
    else if (Array.isArray(v)) answers[q.id] = v.filter((x): x is string => typeof x === 'string')
    const o = input[otherKey(q.id)]
    if (q.other === true && typeof o === 'string' && o.trim() !== '')
      answers[otherKey(q.id)] = o.trim().slice(0, 200)
  }
  const errors = pages.flatMap((p) => validatePage(p, answers))
  const mainArea = answerAt(answers, 'main_area')
  if (typeof mainArea !== 'string' || !AREAS.includes(mainArea))
    errors.push('Pick the area you want to help with most')
  return { answers, errors }
}

/** "Other" answers shown inline: ["X", "Other: Mastodon"] */
export function displayAnswer(q: Question, answers: Answers): string {
  const a = answers[q.id]
  if (isBlank(a)) return ''
  const other = answerAt(answers, otherKey(q.id))
  const otherText = other === undefined || other === '' ? null : String(other)
  const list = (Array.isArray(a) ? a : [a]).map((v) =>
    v === OTHER && otherText !== null ? `Other: ${otherText}` : v,
  )
  return list.join(', ')
}
