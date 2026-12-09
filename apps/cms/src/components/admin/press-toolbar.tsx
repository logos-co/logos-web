'use client'

import type { ToolbarGroupItem } from '@payloadcms/richtext-lexical'
import {
  createClientFeature,
  useEditorConfigContext,
} from '@payloadcms/richtext-lexical/client'
import {
  $getSelection,
  CAN_REDO_COMMAND,
  CAN_UNDO_COMMAND,
  COMMAND_PRIORITY_LOW,
  REDO_COMMAND,
  UNDO_COMMAND,
} from '@payloadcms/richtext-lexical/lexical'
import { useLexicalComposerContext } from '@payloadcms/richtext-lexical/lexical/react/LexicalComposerContext'
import { useLexicalEditable } from '@payloadcms/richtext-lexical/lexical/react/useLexicalEditable'
import { useEffect, useMemo, useState } from 'react'

const actions = [
  ['bold', 'Bold'],
  ['italic', 'Italic'],
  ['underline', 'Underline'],
  ['strikethrough', 'Strikethrough'],
  ['inlineCode', 'Inline code'],
  ['subscript', 'Subscript'],
  ['superscript', 'Superscript'],
  ['inlineBlock-pressFootnote', 'Insert footnote'],
  ['link', 'Link'],
  ['upload', 'Media library'],
  ['block-pressVideo', 'Insert video'],
  ['blockquote', 'Block quote'],
  ['table', 'Insert table'],
  ['block-Code', 'Insert code block'],
  ['horizontalRule', 'Horizontal rule'],
  ['unorderedList', 'Bulleted list'],
  ['orderedList', 'Numbered list'],
  ['indentDecrease', 'Decrease indent'],
  ['indentIncrease', 'Increase indent'],
] as const
const headings = ['paragraph', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6']

function PressToolbar() {
  const [editor] = useLexicalComposerContext()
  const editable = useLexicalEditable()
  const context = useEditorConfigContext()
  const items = useMemo(
    () =>
      new Map(
        context.editorConfig.features.toolbarFixed?.groups.flatMap((group) =>
          group.items.map((item) => [item.key, item] as const)
        )
      ),
    [context.editorConfig]
  )
  const [states, setStates] = useState<
    Record<string, { active: boolean; enabled: boolean }>
  >({})
  const [canUndo, setCanUndo] = useState(false)
  const [canRedo, setCanRedo] = useState(false)

  useEffect(
    () =>
      editor.registerUpdateListener(({ editorState }) =>
        editorState.read(() => {
          const selection = $getSelection()
          if (!selection) return
          const args = { editor, editorConfigContext: context, selection }
          setStates(
            Object.fromEntries(
              [...items].map(([key, item]) => [
                key,
                {
                  active: item.isActive?.(args) ?? false,
                  enabled: item.isEnabled?.(args) ?? true,
                },
              ])
            )
          )
        })
      ),
    [context, editor, items]
  )
  useEffect(
    () =>
      editor.registerCommand(
        CAN_UNDO_COMMAND,
        (value) => {
          setCanUndo(value)
          return false
        },
        COMMAND_PRIORITY_LOW
      ),
    [editor]
  )
  useEffect(
    () =>
      editor.registerCommand(
        CAN_REDO_COMMAND,
        (value) => {
          setCanRedo(value)
          return false
        },
        COMMAND_PRIORITY_LOW
      ),
    [editor]
  )
  function run(item?: ToolbarGroupItem) {
    if (item)
      editor.focus(() =>
        item.onSelect?.({ editor, isActive: states[item.key]?.active ?? false })
      )
  }
  return (
    <div role="toolbar" aria-label="Editor toolbar" className="press-toolbar">
      <button
        type="button"
        disabled={!editable || !canUndo}
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => editor.dispatchCommand(UNDO_COMMAND, undefined)}
      >
        Undo
      </button>
      <button
        type="button"
        disabled={!editable || !canRedo}
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => editor.dispatchCommand(REDO_COMMAND, undefined)}
      >
        Redo
      </button>
      <select
        aria-label="Heading"
        disabled={!editable}
        value={headings.find((key) => states[key]?.active) ?? 'paragraph'}
        onChange={(e) => run(items.get(e.target.value))}
      >
        {headings.map((key, i) => (
          <option value={key} key={key}>
            {i ? `Heading ${i}` : 'Paragraph'}
          </option>
        ))}
      </select>
      {actions.map(([key, label]) => {
        const item = items.get(key)
        if (!item) return null
        const Icon = item.ChildComponent
        return (
          <button
            type="button"
            key={key}
            title={label}
            aria-label={label}
            aria-pressed={states[key]?.active ?? false}
            disabled={!editable || states[key]?.enabled === false}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => run(item)}
          >
            {Icon ? <Icon /> : label}
          </button>
        )
      })}
    </div>
  )
}

export const PressToolbarClient = createClientFeature({
  plugins: [{ Component: PressToolbar, position: 'aboveContainer' }],
})
