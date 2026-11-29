import { MediaField as SharedMediaField } from "medusa-admin-media"
import type { MediaFieldProps } from "medusa-admin-media"

// The picker itself lives in `medusa-admin-media`, shared with the blog plugin.
// Deleting stays off here: the blog's delete guard only knows about post covers,
// so removing an image from a page editor would skip a real usage check.
const MediaField = (props: MediaFieldProps) => (
  <SharedMediaField
    {...props}
    allowDelete={false}
    uploadHint="Uploads land in the same media library the blog uses."
  />
)

export default MediaField
