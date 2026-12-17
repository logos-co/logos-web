'use client'

import { useTranslations } from 'next-intl'

import type { BasecampDownloadFile } from '@/lib/basecamp-download-file'

interface BasecampDownloadStepsProps {
  file: BasecampDownloadFile
}

const STEP_KEYS = ['step1', 'step2', 'step3'] as const

function LinuxSteps({ file }: BasecampDownloadStepsProps) {
  const t = useTranslations('basecampDownload.linux')
  const command = `chmod +x ${file.fileName}\n./${file.fileName}`

  return (
    <>
      <ol className="list-decimal space-y-2 pl-5">
        <li>{t('step1', { file: file.fileName })}</li>
        <li>
          {t('step2')}
          <pre className="mt-2 overflow-x-auto border border-brand-dark-green/30 bg-brand-dark-green/5 px-3 py-2 font-mono text-[12px] leading-[1.5]">
            <code>{command}</code>
          </pre>
        </li>
      </ol>
      <p className="mt-3 text-brand-dark-green/70">{t('note')}</p>
    </>
  )
}

function DesktopSteps({ file }: BasecampDownloadStepsProps) {
  const t = useTranslations(
    file.system === 'macos'
      ? 'basecampDownload.macos'
      : 'basecampDownload.windows'
  )

  return (
    <ol className="list-decimal space-y-2 pl-5">
      {STEP_KEYS.map((key) => (
        <li key={key}>{t(key, { file: file.fileName })}</li>
      ))}
    </ol>
  )
}

export function BasecampDownloadSteps({ file }: BasecampDownloadStepsProps) {
  return file.system === 'linux' ? (
    <LinuxSteps file={file} />
  ) : (
    <DesktopSteps file={file} />
  )
}
