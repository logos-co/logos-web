'use client'

import {
  FieldDescription,
  FieldError,
  useField,
  useFormFields,
} from '@payloadcms/ui'
import type { CheckboxFieldClientProps, TextFieldClientProps } from 'payload'

import { slugifyPressTitle } from '@/services/press/slug'

export function PressSlug({
  field,
  path,
  readOnly,
  sourceField = 'title',
}: TextFieldClientProps & { sourceField?: string }) {
  const { value, setValue, showError, errorMessage } = useField<string>({
    path,
  })
  const title = useFormFields(([fields]) => fields[sourceField]?.value)
  return (
    <div className={`field-type text${showError ? ' error' : ''}`}>
      <label htmlFor={`field-${path}`} className="field-label">
        slug
      </label>
      <div className="press-slug field-type__wrap">
        <FieldError path={path} showError={showError} message={errorMessage} />
        <input
          id={`field-${path}`}
          type="text"
          value={value ?? ''}
          onChange={(event) => setValue(event.target.value)}
          readOnly={readOnly}
        />
        <button
          type="button"
          disabled={readOnly || typeof title !== 'string' || !title}
          onClick={() => setValue(slugifyPressTitle(String(title)))}
        >
          Regenerate
        </button>
      </div>
      <FieldDescription description={field?.admin?.description} path={path} />
    </div>
  )
}

export function FeaturedSwitch({ path, readOnly }: CheckboxFieldClientProps) {
  const { value, setValue } = useField<boolean>({ path })
  return (
    <div className="press-featured">
      <label className="field-label" htmlFor={`field-${path}`}>
        Featured
      </label>
      <button
        id={`field-${path}`}
        type="button"
        role="switch"
        aria-label="Featured"
        aria-checked={Boolean(value)}
        disabled={readOnly}
        onClick={() => setValue(!value)}
      >
        <span data-selected={!value}>False</span>
        <span data-selected={Boolean(value)}>True</span>
      </button>
    </div>
  )
}

interface HtmlSourceEntry {
  unsupported?: string[]
}

export function HtmlSourceWarning({ path }: { path: string }) {
  const sources = useFormFields(
    ([fields]) => fields.pressHtmlSources?.value
  ) as Record<string, HtmlSourceEntry | undefined> | null | undefined
  const unsupported = sources?.[path]?.unsupported ?? []
  if (unsupported.length === 0) return null
  return (
    <div className="press-source-warning" role="alert">
      <strong>The editor cannot show all of this text.</strong> The published
      version contains markup the editor drops: {unsupported.join(', ')}. It
      stays exactly as published until you change this field. Editing it
      rewrites the field and loses that markup, so check the result in the
      preview before you publish.
    </div>
  )
}

interface TextNode {
  text?: string
  children?: TextNode[]
  type?: string
}
function nodeText(node: TextNode): string {
  return (
    node.text ??
    (node.children ?? []).map(nodeText).join(node.type === 'root' ? '\n' : '')
  )
}
export function WritingCount({ path }: { path: string }) {
  const value = useFormFields(([fields]) => fields[path]?.value) as
    | { root?: TextNode }
    | undefined
  const text = value?.root ? nodeText(value.root) : ''
  return (
    <div className="press-count">
      Words: {text.trim() ? text.trim().split(/\s+/u).length : 0}
      <span>Characters: {Array.from(text.replace(/\n/g, '')).length}</span>
    </div>
  )
}

export function RelationLabel({
  path,
  title,
}: {
  path: string
  title: string
}) {
  const value = useFormFields(([fields]) => fields[path]?.value)
  return (
    <label className="field-label">
      {title} ({Array.isArray(value) ? value.length : 0})
    </label>
  )
}
