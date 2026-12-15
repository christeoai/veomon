import { model } from "@medusajs/framework/utils"

export enum ReturnRequestType {
  RETURN = "return",
  EXCHANGE = "exchange",
}

export enum ReturnRequestStatus {
  REQUESTED = "requested",
  APPROVED = "approved",
  REJECTED = "rejected",
  RECEIVED = "received",
  COMPLETED = "completed",
  CANCELED = "canceled",
}

// A customer's self-service request. It is a record for the merchant to review,
// not a Medusa return: the merchant approves it here and then creates the
// actual return or exchange in the order page, which keeps refunds, inventory
// and return shipping in the standard flow.
const ReturnRequest = model.define("return_request", {
  id: model.id({ prefix: "rreq" }).primaryKey(),
  order_id: model.text(),
  customer_id: model.text(),
  email: model.text().nullable(),
  type: model.enum(ReturnRequestType).default(ReturnRequestType.RETURN),
  reason: model.text(),
  note: model.text().nullable(),
  status: model
    .enum(ReturnRequestStatus)
    .default(ReturnRequestStatus.REQUESTED),
  // Snapshot of the requested lines: [{ item_id, title, variant_title, quantity }].
  // The order can change later, so the request keeps what the customer asked for.
  items: model.json(),
  admin_note: model.text().nullable(),
  tracking_number: model.text().nullable(),
  // Link to the carrier's tracking page, as the customer pasted it.
  tracking_url: model.text().nullable(),
  resolved_at: model.dateTime().nullable(),
})

export default ReturnRequest
