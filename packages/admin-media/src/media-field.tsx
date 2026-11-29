import { Button, Input } from "@medusajs/ui"
import { useState } from "react"
import { MediaPicker } from "./media-picker"

export type MediaFieldProps = {
  value?: unknown
  onChange: (value: string) => void
  readOnly?: boolean
  allowDelete?: boolean
  uploadHint?: string
}

export const MediaField = ({
  value,
  onChange,
  readOnly,
  allowDelete,
  uploadHint,
}: MediaFieldProps) => {
  const [open, setOpen] = useState(false)
  const current = typeof value === "string" ? value : ""

  return (
    <div className="flex flex-col gap-y-2">
      <div className="flex items-start gap-x-3 rounded-lg border border-ui-border-base p-2.5">
        <div className="h-16 w-24 shrink-0 overflow-hidden rounded-md bg-ui-bg-subtle">
          {current && (
            <img
              src={current}
              alt=""
              className="h-full w-full object-cover"
              loading="lazy"
            />
          )}
        </div>
        <div className="flex min-w-0 flex-1 flex-col gap-y-2">
          <div className="flex items-center gap-x-2">
            <Button
              type="button"
              size="small"
              variant="secondary"
              disabled={readOnly}
              onClick={() => setOpen(true)}
            >
              {current ? "Change image" : "Choose image"}
            </Button>
            {current && !readOnly && (
              <Button
                type="button"
                size="small"
                variant="transparent"
                onClick={() => onChange("")}
              >
                Remove
              </Button>
            )}
          </div>
          <Input
            size="small"
            value={current}
            readOnly={readOnly}
            placeholder="Pick an image or paste a URL"
            onChange={(event) => onChange(event.target.value)}
          />
        </div>
      </div>

      <MediaPicker
        open={open}
        onOpenChange={setOpen}
        onSelect={(file) => onChange(file.url)}
        allowDelete={allowDelete}
        uploadHint={uploadHint}
      />
    </div>
  )
}

export default MediaField
