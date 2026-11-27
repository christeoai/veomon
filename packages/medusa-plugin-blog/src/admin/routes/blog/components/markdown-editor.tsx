import { Button, Text, Textarea } from "@medusajs/ui"
import { useRef, useState } from "react"
import type { BlogMediaFile } from "../types"
import MediaPicker from "./media-picker"

type MarkdownEditorProps = {
  id: string
  value: string
  onChange: (value: string) => void
  rows?: number
  placeholder?: string
}

type Selection = {
  start: number
  end: number
  selected: string
}

const MarkdownEditor = ({
  id,
  value,
  onChange,
  rows = 14,
  placeholder = "## A heading\n\nWrite **markdown** here.",
}: MarkdownEditorProps) => {
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const imageSelection = useRef({ start: 0, end: 0 })
  const [mediaPickerOpen, setMediaPickerOpen] = useState(false)

  const replace = (
    start: number,
    end: number,
    text: string,
    selectionStart: number,
    selectionEnd: number
  ) => {
    onChange(value.slice(0, start) + text + value.slice(end))

    requestAnimationFrame(() => {
      const textarea = textareaRef.current
      if (!textarea) {
        return
      }

      textarea.focus()
      textarea.setSelectionRange(selectionStart, selectionEnd)
    })
  }

  const withSelection = (handler: (selection: Selection) => void) => {
    const textarea = textareaRef.current
    if (!textarea) {
      return
    }

    const start = textarea.selectionStart
    const end = textarea.selectionEnd

    handler({ start, end, selected: value.slice(start, end) })
  }

  const wrap = (before: string, after: string, fallback: string) =>
    withSelection(({ start, end, selected }) => {
      const inner = selected || fallback
      const text = `${before}${inner}${after}`

      replace(
        start,
        end,
        text,
        start + before.length,
        start + before.length + inner.length
      )
    })

  const prefixLines = (
    strip: RegExp,
    createPrefix: (index: number) => string,
    fallback: string
  ) =>
    withSelection(({ start, end }) => {
      const lineStart = value.lastIndexOf("\n", start - 1) + 1
      const lineEnd =
        end > start
          ? end
          : (() => {
              const nextBreak = value.indexOf("\n", start)
              return nextBreak === -1 ? value.length : nextBreak
            })()

      let counter = 0

      const nextBlock = value
        .slice(lineStart, lineEnd)
        .split("\n")
        .map((line) => {
          if (!line.trim()) {
            return line
          }

          const prefix = createPrefix(counter)
          counter += 1

          return `${prefix}${line.replace(strip, "")}`
        })
        .join("\n")

      const text = nextBlock.trim()
        ? nextBlock
        : `${createPrefix(0)}${fallback}`

      replace(lineStart, lineEnd, text, lineStart, lineStart + text.length)
    })

  const insertLink = () =>
    withSelection(({ start, end, selected }) => {
      if (selected) {
        const text = `[${selected}](https://)`
        const urlStart = start + selected.length + 3

        replace(start, end, text, urlStart, urlStart + 8)
        return
      }

      const text = "[link text](https://)"
      replace(start, end, text, start + 1, start + 10)
    })

  const openImagePicker = () => {
    const textarea = textareaRef.current

    imageSelection.current = {
      start: textarea?.selectionStart ?? value.length,
      end: textarea?.selectionEnd ?? value.length,
    }
    setMediaPickerOpen(true)
  }

  const insertImage = (file: BlogMediaFile) => {
    const { start, end } = imageSelection.current
    const alt =
      file.filename
        .replace(/\.[^.]+$/, "")
        .replace(/^\d+-/, "")
        .replace(/[-_]+/g, " ")
        .trim() || "image"
    const text = `![${alt}](${file.url})`
    const cursor = start + text.length

    onChange(value.slice(0, start) + text + value.slice(end))
    setMediaPickerOpen(false)

    requestAnimationFrame(() => {
      const textarea = textareaRef.current
      if (!textarea) {
        return
      }

      textarea.focus()
      textarea.setSelectionRange(cursor, cursor)
    })
  }

  const insertCodeBlock = () =>
    withSelection(({ start, end, selected }) => {
      const code = selected || "code"
      const text = `\`\`\`\n${code}\n\`\`\``

      replace(start, end, text, start + 4, start + 4 + code.length)
    })

  const insertDivider = () =>
    withSelection(({ start, end }) => {
      const before = value.slice(0, start)
      const after = value.slice(end)
      const lead =
        before.length === 0 || before.endsWith("\n\n")
          ? ""
          : before.endsWith("\n")
            ? "\n"
            : "\n\n"
      const trail = after.startsWith("\n\n")
        ? ""
        : after.startsWith("\n")
          ? "\n"
          : "\n\n"
      const text = `${lead}---${trail}`
      const cursor = start + lead.length + 3

      replace(start, end, text, cursor, cursor)
    })

  return (
    <div className="flex flex-col gap-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1">
        <Button
          type="button"
          size="small"
          variant="transparent"
          title="Large heading"
          onClick={() =>
            prefixLines(/^#{1,6}\s+/, () => "## ", "Heading")
          }
        >
          H2
        </Button>
        <Button
          type="button"
          size="small"
          variant="transparent"
          title="Small heading"
          onClick={() =>
            prefixLines(/^#{1,6}\s+/, () => "### ", "Heading")
          }
        >
          H3
        </Button>
        <Button
          type="button"
          size="small"
          variant="transparent"
          title="Bold"
          onClick={() => wrap("**", "**", "bold text")}
        >
          Bold
        </Button>
        <Button
          type="button"
          size="small"
          variant="transparent"
          title="Italic"
          onClick={() => wrap("*", "*", "italic text")}
        >
          Italic
        </Button>
        <Button
          type="button"
          size="small"
          variant="transparent"
          title="Bulleted list"
          onClick={() =>
            prefixLines(/^[-*+]\s+/, () => "- ", "List item")
          }
        >
          Bulleted list
        </Button>
        <Button
          type="button"
          size="small"
          variant="transparent"
          title="Numbered list"
          onClick={() =>
            prefixLines(/^\d+\.\s+/, (index) => `${index + 1}. `, "List item")
          }
        >
          Numbered list
        </Button>
        <Button
          type="button"
          size="small"
          variant="transparent"
          title="Quote"
          onClick={() => prefixLines(/^>\s*/, () => "> ", "Quote")}
        >
          Quote
        </Button>
        <Button
          type="button"
          size="small"
          variant="transparent"
          title="Link"
          onClick={insertLink}
        >
          Link
        </Button>
        <Button
          type="button"
          size="small"
          variant="transparent"
          title="Image from the file storage"
          onClick={openImagePicker}
        >
          Image
        </Button>
        <Button
          type="button"
          size="small"
          variant="transparent"
          title="Code block"
          onClick={insertCodeBlock}
        >
          Code
        </Button>
        <Button
          type="button"
          size="small"
          variant="transparent"
          title="Divider"
          onClick={insertDivider}
        >
          Divider
        </Button>
        </div>
      </div>
      <Textarea
        id={id}
        ref={textareaRef}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        rows={rows}
        className="font-mono text-xs"
        placeholder={placeholder}
      />
      <Text size="small" className="text-ui-fg-subtle">
        Select text, then pick a format. Formatting is saved as Markdown, so
        you can also edit it by hand.
      </Text>
      <MediaPicker
        open={mediaPickerOpen}
        onOpenChange={setMediaPickerOpen}
        onSelect={insertImage}
      />
    </div>
  )
}

export default MarkdownEditor
