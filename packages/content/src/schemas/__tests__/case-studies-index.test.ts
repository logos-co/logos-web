import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

import {
  caseStudiesIndexCopySectionSchema,
  pageCopySchema,
  pageSectionSchema,
} from '../pages'

const fixture = JSON.parse(
  readFileSync(
    new URL(
      '../../../../../content/pages/en/case-studies.json',
      import.meta.url
    ),
    'utf8'
  )
)

function copyAt(root: unknown, path: string): unknown {
  return path
    .split('.')
    .reduce<unknown>(
      (node, key) =>
        node !== null && typeof node === 'object'
          ? (node as Record<string, unknown>)[key]
          : undefined,
      root
    )
}

const withoutWhitespace = (value: string) => value.replace(/\s/g, '')

test('case studies index survives the page loader and CMS schema round trip', () => {
  const page = pageCopySchema.parse(fixture)
  assert.deepEqual(page.sections[0], fixture.sections[0])
  assert.equal(
    pageSectionSchema.parse(page.sections[0]).componentType,
    'caseStudiesIndexCopy'
  )
})

test('case studies index line breaks only re-wrap the copy they point at', () => {
  const copy = caseStudiesIndexCopySectionSchema.parse(fixture.sections[0])
  const breaks = { ...copy.lineBreaks?.desktop, ...copy.lineBreaks?.mobile }
  const entries = [
    ...Object.entries(copy.lineBreaks?.desktop ?? {}),
    ...Object.entries(copy.lineBreaks?.mobile ?? {}),
  ]

  assert.ok(Object.keys(breaks).length > 0)
  for (const [path, lines] of entries) {
    const source = copyAt(copy, path)
    assert.equal(typeof source, 'string', `${path} must point at copy`)
    assert.equal(
      withoutWhitespace(lines),
      withoutWhitespace(source as string),
      `${path} line breaks must match its copy`
    )
  }
})

test('case studies index rejects unsafe links', () => {
  const copy = structuredClone(fixture.sections[0])
  copy.cases[0].action.href = 'javascript:alert(1)'
  assert.equal(caseStudiesIndexCopySectionSchema.safeParse(copy).success, false)
})
