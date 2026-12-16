import { model } from "@medusajs/framework/utils"

export enum ErasureRequestStatus {
  PENDING = "pending",
  COMPLETED = "completed",
  EXPIRED = "expired",
}

// A customer's request to erase their personal data. Only the hash of the
// confirmation token is stored: the token itself exists in the email link and
// nowhere in the database, so a leaked table cannot confirm a deletion.
const ErasureRequest = model.define("erasure_request", {
  id: model.id({ prefix: "erreq" }).primaryKey(),
  customer_id: model.text(),
  token_hash: model.text(),
  status: model
    .enum(ErasureRequestStatus)
    .default(ErasureRequestStatus.PENDING),
  expires_at: model.dateTime(),
  // Set when the deletion workflow finished. The row stays as the record that
  // the request was handled; it holds no personal data.
  completed_at: model.dateTime().nullable(),
})

export default ErasureRequest
