import {
  ContainerRegistrationKeys,
  MedusaError,
  Modules,
} from "@medusajs/framework/utils"
import {
  createStep,
  createWorkflow,
  StepResponse,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk"

import { CUSTOMER_ERASURE_MODULE } from "../modules/customer-erasure"
import { ErasureRequestStatus } from "../modules/customer-erasure/models/erasure-request"
import {
  createErasureToken,
  erasureTokenExpiresAt,
  hashErasureToken,
} from "../lib/erasure-token"
import {
  buildErasureConfirmUrl,
  sendErasureEmail,
} from "../lib/erasure-email"

export type RequestCustomerErasureInput = {
  customer_id: string
}

type ErasureRequestService = {
  listErasureRequests: (
    filters: Record<string, unknown>,
    config?: Record<string, unknown>
  ) => Promise<{ id: string; status: string }[]>
  updateErasureRequests: (
    data: Record<string, unknown> | Record<string, unknown>[]
  ) => Promise<unknown>
  createErasureRequests: (
    data: Record<string, unknown>
  ) => Promise<{ id: string }>
}

type CustomerService = {
  retrieveCustomer: (id: string) => Promise<{
    id: string
    email?: string | null
    first_name?: string | null
  }>
}

/**
 * Creates the pending request and sends the confirmation link.
 *
 * The plain token is generated inside this step and only survives in the email
 * link: the workflow output carries the request id, and the row keeps a hash.
 * A retried step expires the previous pending row before it creates a new one,
 * so at most one link is live per customer.
 */
const requestErasureStep = createStep(
  "request-erasure",
  async (input: RequestCustomerErasureInput, { container }) => {
    const customerService = container.resolve<CustomerService>(
      Modules.CUSTOMER
    )
    const service = container.resolve<ErasureRequestService>(
      CUSTOMER_ERASURE_MODULE
    )
    const logger = container.resolve(ContainerRegistrationKeys.LOGGER)

    const customer = await customerService.retrieveCustomer(
      input.customer_id
    )
    const email = customer.email?.trim()

    if (!email) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "This account has no email address, so a deletion link cannot be sent."
      )
    }

    const token = createErasureToken()
    const confirmUrl = buildErasureConfirmUrl(token)

    if (!confirmUrl) {
      throw new MedusaError(
        MedusaError.Types.UNEXPECTED_STATE,
        "The storefront URL is not configured, so the deletion link cannot be built."
      )
    }

    const pending = await service.listErasureRequests({
      customer_id: input.customer_id,
      status: ErasureRequestStatus.PENDING,
    })

    if (pending.length) {
      await service.updateErasureRequests(
        pending.map((request) => ({
          id: request.id,
          status: ErasureRequestStatus.EXPIRED,
        }))
      )
    }

    const created = await service.createErasureRequests({
      customer_id: input.customer_id,
      token_hash: hashErasureToken(token),
      status: ErasureRequestStatus.PENDING,
      expires_at: erasureTokenExpiresAt(),
    })

    const sent = await sendErasureEmail({
      to: email,
      confirmUrl,
      storeName: process.env.STORE_NAME,
    })

    if (!sent) {
      logger.warn(
        "[account-erasure] The confirmation email was not sent. Check the MAILER_SMTP_* settings."
      )
    }

    return new StepResponse({ id: created.id, email_sent: sent })
  }
)

export const requestCustomerErasureWorkflow = createWorkflow(
  "request-customer-erasure",
  function (input: RequestCustomerErasureInput) {
    const request = requestErasureStep(input)

    return new WorkflowResponse(request)
  }
)
