'use client'

import HCaptcha from '@hcaptcha/react-hcaptcha'
import type { NodeReferralProgrammeCopySection } from '@repo/content/schemas'
import { useId, useRef, useState, type FormEvent } from 'react'

import { EXTERNAL_URLS } from '@/constants/routes'
import { env } from '@/lib/env'

import { ProgrammeButton } from './_sections/button'
import { submitNodeProgrammeSignup } from './node-programme-signup'

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

type SignupStatus = 'idle' | 'loading' | 'success' | 'error'

interface NodeProgrammeSignupFormProps {
  copy: NodeReferralProgrammeCopySection['signup']
}

export function NodeProgrammeSignupForm({
  copy,
}: NodeProgrammeSignupFormProps) {
  const emailId = useId()
  const statusId = useId()
  const [email, setEmail] = useState('')
  const [status, setStatus] = useState<SignupStatus>('idle')
  const [error, setError] = useState('')
  const captcha = useRef<HCaptcha>(null)
  const [captchaReady, setCaptchaReady] = useState(false)
  const usesSignupApi = Boolean(env.NEXT_PUBLIC_NODE_PROGRAMME_SIGNUP_API_URL)
  const captchaSitekey = usesSignupApi
    ? env.NEXT_PUBLIC_HCAPTCHA_SITEKEY
    : undefined
  const isLoading = status === 'loading'

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (isLoading) return

    const trimmedEmail = email.trim()
    if (!EMAIL_PATTERN.test(trimmedEmail)) {
      setStatus('error')
      setError(copy.invalidEmail)
      return
    }

    setStatus('loading')
    setError('')

    try {
      let captchaToken: string | undefined
      if (usesSignupApi) {
        if (!captcha.current || !captchaSitekey)
          throw new Error('Captcha unavailable')
        const verification = await captcha.current.execute({ async: true })
        captchaToken = verification.response
      }
      await submitNodeProgrammeSignup({
        email: trimmedEmail,
        captchaToken,
        captchaSitekey,
      })
      setEmail('')
      setStatus('success')
    } catch {
      setStatus('error')
      setError(copy.genericError)
    } finally {
      captcha.current?.resetCaptcha()
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="w-full">
      <label
        htmlFor={emailId}
        className="block font-mono-body text-[10px] leading-[1.3] text-brand-dark-green/60 uppercase"
      >
        {copy.emailLabel}
      </label>
      <div className="mt-4 flex min-h-[57px] items-start gap-4 border-b border-brand-dark-green pb-4 focus-within:shadow-[inset_0_-1px_0_var(--color-brand-dark-green)]">
        <input
          id={emailId}
          name="email"
          type="email"
          required
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          disabled={isLoading}
          placeholder={copy.emailPlaceholder}
          autoComplete="email"
          aria-invalid={status === 'error'}
          aria-describedby={statusId}
          className="w-full min-w-0 flex-1 bg-transparent font-sans text-4xl leading-[1.1] tracking-[-0.02em] text-brand-dark-green outline-none placeholder:text-brand-dark-green/30"
        />
        <ProgrammeButton
          type="submit"
          disabled={isLoading || (Boolean(captchaSitekey) && !captchaReady)}
          className="mt-[4.5px] shrink-0 cursor-pointer disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isLoading ? copy.submitting : copy.submit}
        </ProgrammeButton>
      </div>
      {captchaSitekey ? (
        <HCaptcha
          ref={captcha}
          sitekey={captchaSitekey}
          size="invisible"
          onLoad={() => setCaptchaReady(true)}
          onError={() => {
            setStatus('error')
            setError(copy.genericError)
          }}
        />
      ) : null}
      <div
        id={statusId}
        role="status"
        aria-live="polite"
        className={`${status === 'idle' ? '' : 'mt-2'} font-sans text-sm leading-[1.3]`}
      >
        {status === 'success' ? (
          <p>
            {copy.successPrefix}{' '}
            <a
              href={EXTERNAL_URLS.discord}
              target="_blank"
              rel="noopener noreferrer"
              className="cursor-pointer font-bold underline underline-offset-2"
            >
              {copy.successLink}
            </a>{' '}
            {copy.successSuffix}
          </p>
        ) : null}
        {status === 'error' ? <p>{error}</p> : null}
      </div>
    </form>
  )
}
