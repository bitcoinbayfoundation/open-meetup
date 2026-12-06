'use client'

import { useRef, useState, type RefObject, type SubmitEvent } from 'react'
import Link from 'next/link'
import { readApiError } from '@/lib/json'
import { hasText } from '@/lib/text'
import config from '@/site.config'
import {
  OTHER,
  VOLUNTEER_CONFIRMATION,
  otherKey,
  pagesFor,
  validatePage,
  type Answer,
  type Answers,
  type FormPage,
  type Question,
  type QuestionType,
} from '@/lib/portal/volunteer-form'

const inputClass =
  'w-full bg-t-surface/5 border border-t-surface/15 px-4 py-3 text-t-surface placeholder:text-t-surface/40 font-mono text-sm focus:border-t-accent focus:outline-none transition-colors'

const FALLBACK_ERROR = 'Something went wrong. Please try again.'

type Status = 'idle' | 'loading' | 'success' | 'error'

/** An answer by question id; a question left blank has no key. */
function answerFor(answers: Answers, id: string): Answer | undefined {
  return answers[id]
}

/** The text of a text-like answer, or '' when there is none. */
function textAnswer(answers: Answers, id: string): string {
  const answer = answerFor(answers, id)
  return typeof answer === 'string' ? answer : ''
}

/** The choices ticked, whether the answer is one choice or a list of them. */
function pickedChoices(answer: Answer | undefined): string[] {
  if (Array.isArray(answer)) return answer
  return hasText(answer) ? [answer] : []
}

function inputTypeFor(type: QuestionType): 'email' | 'tel' | 'text' {
  if (type === 'email') return 'email'
  if (type === 'tel') return 'tel'
  return 'text'
}

function autoCompleteFor(q: Question): string {
  if (q.id === 'name') return 'name'
  const type = inputTypeFor(q.type)
  return type === 'text' ? 'off' : type
}

function submitLabel(isLast: boolean, status: Status): string {
  if (!isLast) return 'next'
  return status === 'loading' ? 'sending...' : 'send'
}

function Confirmation({ topRef }: { topRef: RefObject<HTMLDivElement | null> }) {
  return (
    <div ref={topRef} className="border border-green-500/40 bg-green-500/10 p-6">
      <p className="mb-4 font-mono text-sm leading-relaxed text-green-400">
        {VOLUNTEER_CONFIRMATION}
      </p>
      <div className="flex flex-wrap gap-3">
        <Link
          href="/events"
          className="bg-t-accent px-6 py-2.5 font-mono text-[0.78rem] font-semibold tracking-[0.06em] text-t-surface lowercase transition-all hover:bg-t-surface hover:text-t-dark"
        >
          upcoming meetups
        </Link>
        <Link
          href="/bounties"
          className="border border-t-surface/25 px-6 py-2.5 font-mono text-[0.78rem] tracking-[0.06em] text-t-surface/80 lowercase transition-all hover:border-t-accent hover:text-t-accent"
        >
          open bounties
        </Link>
      </div>
    </div>
  )
}

function Progress({ step, pages }: { step: number; pages: FormPage[] }) {
  const page = pages[Math.min(step, pages.length - 1)]
  return (
    <div className="mb-8">
      <div className="mb-2 flex items-baseline justify-between gap-4 font-mono text-[0.7rem] text-t-surface/55">
        <span>
          step {step + 1} of {pages.length}
        </span>
        <span className="lowercase">{page.title}</span>
      </div>
      <div className="h-[3px] bg-t-surface/10" aria-hidden="true">
        <div
          className="h-full bg-t-accent transition-all duration-300"
          style={{ width: `${((step + 1) / pages.length) * 100}%` }}
        />
      </div>
    </div>
  )
}

function PageHeading({ page }: { page: FormPage }) {
  return (
    <div>
      <h2 className="font-mono text-xl font-semibold text-t-accent lowercase md:text-2xl">
        {page.title}
      </h2>
      {'description' in page && typeof page.description === 'string' && (
        <p className="mt-2 leading-relaxed text-t-surface/65">{page.description}</p>
      )}
      {hasText(page.help) && <p className="mt-2 text-sm text-t-surface/55">{page.help}</p>}
    </div>
  )
}

function ErrorList({
  errors,
  status,
  serverError,
}: {
  errors: string[]
  status: Status
  serverError: string
}) {
  return (
    <>
      {errors.length > 0 && (
        <div role="alert" className="border border-t-accent-alt/40 bg-t-accent-alt/10 p-4">
          {errors.map((err) => (
            <p key={err} className="font-mono text-sm text-t-accent-alt">
              {err}
            </p>
          ))}
        </div>
      )}
      {status === 'error' && (
        <div role="alert" className="border border-t-accent-alt/40 bg-t-accent-alt/10 p-4">
          <p className="font-mono text-sm text-t-accent-alt">{serverError}</p>
        </div>
      )}
    </>
  )
}

function NewsletterOptIn({
  checked,
  onChange,
}: {
  checked: boolean
  onChange: (checked: boolean) => void
}) {
  return (
    <label className="flex cursor-pointer items-start gap-3">
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="mt-1 accent-t-accent"
      />
      <span className="text-sm text-t-surface/75">
        Add me to the {config.org.shortName} newsletter.
      </span>
    </label>
  )
}

export default function VolunteerForm() {
  const [answers, setAnswers] = useState<Answers>({})
  const [step, setStep] = useState(0)
  const [errors, setErrors] = useState<string[]>([])
  const [newsletter, setNewsletter] = useState(true)
  const [status, setStatus] = useState<Status>('idle')
  const [serverError, setServerError] = useState('')
  const topRef = useRef<HTMLDivElement>(null)

  const mainArea = answerFor(answers, 'main_area')
  const pages = pagesFor(typeof mainArea === 'string' ? mainArea : undefined)
  const page = pages[Math.min(step, pages.length - 1)]
  const isLast = step >= pages.length - 1

  function set(id: string, value: Answer) {
    setAnswers((prev) => ({ ...prev, [id]: value }))
  }

  function goTo(next: number) {
    setErrors([])
    setStep(next)
    topRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  async function handleSubmit(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault()
    const pageErrors = validatePage(page, answers)
    if (pageErrors.length > 0) {
      setErrors(pageErrors)
      return
    }
    if (!isLast) return goTo(step + 1)

    setStatus('loading')
    setServerError('')
    const honeypot = new FormData(e.currentTarget).get('website')
    try {
      const res = await fetch('/api/volunteer', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ answers, newsletter, website: honeypot }),
      })
      if (!res.ok) {
        const error = await readApiError(res, FALLBACK_ERROR)
        throw new Error(hasText(error) ? error : FALLBACK_ERROR)
      }
      setStatus('success')
      topRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    } catch (err) {
      setStatus('error')
      setServerError(err instanceof Error ? err.message : FALLBACK_ERROR)
    }
  }

  if (status === 'success') return <Confirmation topRef={topRef} />

  return (
    <div ref={topRef} className="scroll-mt-28">
      <Progress step={step} pages={pages} />

      <form onSubmit={(e) => void handleSubmit(e)} noValidate className="flex flex-col gap-8">
        <input
          type="text"
          name="website"
          autoComplete="off"
          tabIndex={-1}
          aria-hidden="true"
          className="pointer-events-none absolute size-0 overflow-hidden opacity-0"
        />

        <PageHeading page={page} />

        {page.questions.map((q) => (
          <QuestionField key={q.id} q={q} answers={answers} onChange={set} />
        ))}

        {isLast && <NewsletterOptIn checked={newsletter} onChange={setNewsletter} />}

        <ErrorList errors={errors} status={status} serverError={serverError} />

        <div className="flex flex-wrap items-center gap-3">
          {step > 0 && (
            <button
              type="button"
              onClick={() => goTo(step - 1)}
              className="cursor-pointer border border-t-surface/25 px-6 py-3 font-mono text-sm tracking-widest text-t-surface/80 uppercase transition-colors hover:border-t-accent hover:text-t-accent"
            >
              back
            </button>
          )}
          <button
            type="submit"
            disabled={status === 'loading'}
            className="cursor-pointer bg-t-accent px-8 py-3 font-mono text-sm tracking-widest text-t-surface uppercase transition-colors hover:bg-t-accent/90 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {submitLabel(isLast, status)}
          </button>
        </div>
      </form>
    </div>
  )
}

type FieldProps = {
  q: Question
  answers: Answers
  onChange: (id: string, value: Answer) => void
}

function FieldLabel({ q }: { q: Question }) {
  return (
    <>
      {q.title}
      {q.required && <span className="text-t-accent"> *</span>}
    </>
  )
}

function FieldHelp({ q }: { q: Question }) {
  if (!hasText(q.help)) return null
  return (
    <span className="mt-1 block text-xs tracking-normal text-t-surface/50 normal-case">
      {q.help}
    </span>
  )
}

/** A multiple-choice or checkbox question: its choices, plus an "Other" box when it has one. */
function ChoiceField({ q, answers, onChange }: FieldProps) {
  const picked = pickedChoices(answerFor(answers, q.id))
  const choices = [...(q.choices ?? []), ...(q.other ? [OTHER] : [])]
  const toggle = (choice: string) => {
    if (q.type === 'mc') return onChange(q.id, choice)
    onChange(
      q.id,
      picked.includes(choice) ? picked.filter((p) => p !== choice) : [...picked, choice],
    )
  }
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-3 font-mono text-xs tracking-widest text-t-surface/80 uppercase">
        <FieldLabel q={q} />
        <FieldHelp q={q} />
      </legend>
      {choices.map((choice) => (
        <label
          key={choice}
          className={`flex cursor-pointer items-start gap-3 border px-4 py-3 transition-colors ${
            picked.includes(choice)
              ? 'border-t-accent/60 bg-t-accent/10'
              : 'border-t-surface/15 hover:border-t-surface/35'
          }`}
        >
          <input
            type={q.type === 'mc' ? 'radio' : 'checkbox'}
            name={q.id}
            value={choice}
            checked={picked.includes(choice)}
            onChange={() => toggle(choice)}
            className="mt-1 accent-t-accent"
          />
          <span className="text-sm text-t-surface/85">{choice}</span>
        </label>
      ))}
      {q.other && picked.includes(OTHER) && (
        <input
          type="text"
          aria-label={`${q.title}: other`}
          value={textAnswer(answers, otherKey(q.id))}
          onChange={(e) => onChange(otherKey(q.id), e.target.value)}
          placeholder="Tell us"
          maxLength={200}
          className={inputClass}
        />
      )}
    </fieldset>
  )
}

/** A free-text question: a line, an email, a phone number, or a paragraph. */
function TextField({ q, answers, onChange }: FieldProps) {
  const common = {
    id: q.id,
    value: textAnswer(answers, q.id),
    required: q.required,
    className: inputClass,
  }
  return (
    <div className="flex flex-col gap-2">
      <label
        htmlFor={q.id}
        className="font-mono text-xs tracking-widest text-t-surface/80 uppercase"
      >
        <FieldLabel q={q} />
        <FieldHelp q={q} />
      </label>
      {q.type === 'paragraph' ? (
        <textarea
          {...common}
          rows={5}
          maxLength={4000}
          onChange={(e) => onChange(q.id, e.target.value)}
          className={`${inputClass} resize-y`}
        />
      ) : (
        <input
          {...common}
          type={inputTypeFor(q.type)}
          autoComplete={autoCompleteFor(q)}
          maxLength={500}
          onChange={(e) => onChange(q.id, e.target.value)}
        />
      )}
    </div>
  )
}

function QuestionField(props: FieldProps) {
  return props.q.type === 'mc' || props.q.type === 'checkbox' ? (
    <ChoiceField {...props} />
  ) : (
    <TextField {...props} />
  )
}
