import { MediaPicker } from "medusa-admin-media"
import type { BlogMediaFile } from "../types"

type MediaPickerProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  onSelect: (file: BlogMediaFile) => void
}

// The picker itself lives in `medusa-admin-media`, shared with the CMS plugin.
const BlogMediaPicker = ({ open, onOpenChange, onSelect }: MediaPickerProps) => (
  <MediaPicker
    open={open}
    onOpenChange={onOpenChange}
    onSelect={onSelect}
    uploadHint="Files are stored by the File Module and served from /static."
  />
)

export default BlogMediaPicker
