'use client'

import { useField, useFormFields } from '@payloadcms/ui'
import type {
  CheckboxFieldClientProps,
  JSONFieldClientProps,
  TextFieldClientProps,
} from 'payload'

import { slugify } from 'payload/shared'

export function PressSlug({ path, readOnly }: TextFieldClientProps) {
  const { value, setValue } = useField<string>({ path })
  const title = useFormFields(([fields]) => fields.title?.value)
  return (
    <div className="field-type text">
      <label htmlFor={`field-${path}`} className="field-label">
        slug
      </label>
      <div className="press-slug">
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
          onClick={() => setValue(slugify(String(title)))}
        >
          Regenerate
        </button>
      </div>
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

interface HtmlAttachment {
  name: string
  source: string
}

export function HtmlFile({ path, readOnly }: JSONFieldClientProps) {
  const { value, setValue } = useField<HtmlAttachment | null>({ path })
  return (
    <div className="press-file">
      <label htmlFor={`field-${path}`} className="field-label">
        html_file
      </label>
      <div className="press-file-input">
        <input
          id={`field-${path}`}
          type="file"
          accept=".htm,.html,text/html"
          disabled={readOnly}
          onChange={async (event) => {
            const file = event.currentTarget.files?.[0]
            event.currentTarget.value = ''
            if (file) setValue({ name: file.name, source: await file.text() })
          }}
        />
        {value && (
          <>
            <span>{value.name}</span>
            <button
              type="button"
              disabled={readOnly}
              onClick={() => setValue(null)}
            >
              Remove
            </button>
          </>
        )}
      </div>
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
