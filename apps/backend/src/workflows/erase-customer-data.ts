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
import { RETURN_REQUEST_MODULE } from "../modules/return-request"
import { ErasureRequestStatus } from "../modules/customer-erasure/models/erasure-request"
import { isErasureTokenExpired } from "../lib/erasure-token"

/**
 * Erases the personal data of a customer who confirmed the deletion link.
 *
 * The steps delete data instead of changing it back, so they have no
 * compensation: a failed run stops where it is and the request stays pending.
 * Every step is safe to run again, which is what makes a retry possible.
 *
 * Orders are kept, because accounting law requires the sales record. Their
 * email and addresses are replaced with placeholders; item lines, amounts,
 * taxes and dates stay untouched.
 */

const PLACEHOLDER = "Removed"
const PLACEHOLDER_POSTAL_CODE = "0000"
const PLACEHOLDER_COUNTRY_CODE = "XX"
const INVALID_LINK_MESSAGE = "This deletion link is invalid or has expired."

export type EraseCustomerDataInput = {
  erasure_request_id: string
}

type OrderAddress = {
  id: string
  first_name?: string | null
  last_name?: string | null
  company?: string | null
  address_1?: string | null
  address_2?: string | null
  city?: string | null
  postal_code?: string | null
  province?: string | null
  country_code?: string | null
  phone?: string | null
}

type OrderRow = {
  id: string
  email?: string | null
  shipping_address?: OrderAddress | null
  billing_address?: OrderAddress | null
}

type OrderService = {
  listOrders: (
    filters: Record<string, unknown>,
    config?: Record<string, unknown>
  ) => Promise<{ id: string }[]>
  retrieveOrder: (
    id: string,
    config?: Record<string, unknown>
  ) => Promise<OrderRow>
  updateOrders: (
    id: string,
    data: Record<string, unknown>
  ) => Promise<unknown>
  updateOrderAddresses: (
    data: Record<string, unknown>
  ) => Promise<unknown>
}

type CartService = {
  listCarts: (
    filters: Record<string, unknown>,
    config?: Record<string, unknown>
  ) => Promise<{ id: string }[]>
  deleteCarts: (ids: string[]) => Promise<unknown>
}

type CustomerService = {
  retrieveCustomer: (id: string) => Promise<{
    id: string
    email?: string | null
  }>
  updateCustomers: (
    id: string,
    data: Record<string, unknown>
  ) => Promise<unknown>
  listCustomerAddresses: (
    filters: Record<string, unknown>
  ) => Promise<{ id: string }[]>
  deleteCustomerAddresses: (ids: string[]) => Promise<unknown>
  softDeleteCustomers: (ids: string[]) => Promise<unknown>
}

type AuthService = {
  listProviderIdentities: (
    filters: Record<string, unknown>
  ) => Promise<{ id: string; auth_identity_id?: string | null }[]>
  deleteProviderIdentities: (ids: string[]) => Promise<unknown>
  deleteAuthIdentities: (ids: string[]) => Promise<unknown>
}

type UserService = {
  listUsers: (
    filters: Record<string, unknown>,
    config?: Record<string, unknown>
  ) => Promise<{ id: string }[]>
}

type ReturnRequestService = {
  listReturnRequests: (
    filters: Record<string, unknown>
  ) => Promise<{ id: string }[]>
  deleteReturnRequests: (ids: string[]) => Promise<unknown>
}

type DigitalDownloadsService = {
  listDigitalEntitlements: (
    filters: Record<string, unknown>,
    config?: Record<string, unknown>
  ) => Promise<{ id: string }[]>
  deleteDigitalEntitlements: (ids: string[]) => Promise<unknown>
}

type QueryService = {
  graph: (input: {
    entity: string
    fields: string[]
    filters?: Record<string, unknown>
  }) => Promise<{ data: Record<string, unknown>[] }>
}

// `PG_CONNECTION` is the shared knex connection. `raw` takes `?` placeholders
// and returns the driver result, whose rows are what the callers read.
type KnexConnection = {
  raw: (
    sql: string,
    bindings: unknown[]
  ) => Promise<{ rows?: Record<string, unknown>[] }>
}

type NotificationService = {
  listNotifications: (
    filters: Record<string, unknown>,
    config?: Record<string, unknown>
  ) => Promise<
    { id: string; to?: string | null; data?: unknown; provider_data?: unknown }[]
  >
  updateNotifications: (
    data: Record<string, unknown> | Record<string, unknown>[]
  ) => Promise<unknown>
}

type PaymentService = {
  deleteAccountHolder: (id: string) => Promise<unknown>
}

type CustomerGroupService = {
  listCustomerGroupCustomers: (
    filters: Record<string, unknown>,
    config?: Record<string, unknown>
  ) => Promise<{ customer_group_id: string }[]>
  removeCustomerFromGroup: (
    data: { customer_id: string; customer_group_id: string }[]
  ) => Promise<unknown>
}

type ErasureRequestService = {
  retrieveErasureRequest: (id: string) => Promise<{
    id: string
    customer_id: string
    status: string
    expires_at: Date | string
  }>
  updateErasureRequests: (data: Record<string, unknown>) => Promise<unknown>
}

function anonymizedAddress(address: OrderAddress): Record<string, unknown> {
  return {
    id: address.id,
    first_name: PLACEHOLDER,
    last_name: PLACEHOLDER,
    company: null,
    address_1: PLACEHOLDER,
    address_2: null,
    city: PLACEHOLDER,
    postal_code: PLACEHOLDER_POSTAL_CODE,
    province: address.province ?? null,
    country_code: address.country_code || PLACEHOLDER_COUNTRY_CODE,
    phone: null,
  }
}

const loadErasureRequestStep = createStep(
  "load-erasure-request",
  async (input: EraseCustomerDataInput, { container }) => {
    const service = container.resolve<ErasureRequestService>(
      CUSTOMER_ERASURE_MODULE
    )

    let request: Awaited<
      ReturnType<ErasureRequestService["retrieveErasureRequest"]>
    >

    try {
      request = await service.retrieveErasureRequest(input.erasure_request_id)
    } catch {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        INVALID_LINK_MESSAGE
      )
    }

    if (request.status !== ErasureRequestStatus.PENDING) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        INVALID_LINK_MESSAGE
      )
    }

    if (isErasureTokenExpired(request.expires_at)) {
      await service.updateErasureRequests({
        id: request.id,
        status: ErasureRequestStatus.EXPIRED,
      })

      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        INVALID_LINK_MESSAGE
      )
    }

    return new StepResponse({
      request_id: request.id,
      customer_id: request.customer_id,
    })
  }
)

const anonymizeOrdersStep = createStep(
  "anonymize-orders",
  async (customerId: string, { container }) => {
    const orderService = container.resolve<OrderService>(Modules.ORDER)
    const orders = await orderService.listOrders(
      { customer_id: customerId },
      { take: 1000, select: ["id"] }
    )

    for (const order of orders) {
      const full = await orderService.retrieveOrder(order.id, {
        relations: ["shipping_address", "billing_address"],
      })

      // Order addresses have their own service: `updateOrders` does not write
      // nested address fields. The order itself keeps the totals, items, taxes
      // and dates that accounting needs.
      if (full.shipping_address) {
        await orderService.updateOrderAddresses(
          anonymizedAddress(full.shipping_address)
        )
      }

      if (full.billing_address) {
        await orderService.updateOrderAddresses(
          anonymizedAddress(full.billing_address)
        )
      }

      // `updateOrders` treats a single object as a selector, so the id and the
      // new values must be two arguments.
      await orderService.updateOrders(order.id, {
        email: `deleted+${full.id}@example.invalid`,
      })
    }

    return new StepResponse({ anonymized_orders: orders.length })
  }
)

const deleteCartsStep = createStep(
  "delete-carts",
  async (customerId: string, { container }) => {
    const cartService = container.resolve<CartService>(Modules.CART)
    const carts = await cartService.listCarts(
      { customer_id: customerId },
      { take: 1000, select: ["id"] }
    )

    if (carts.length) {
      await cartService.deleteCarts(carts.map((cart) => cart.id))
    }

    return new StepResponse({ deleted_carts: carts.length })
  }
)

const deleteReturnRequestsStep = createStep(
  "delete-return-requests",
  async (customerId: string, { container }) => {
    const service = container.resolve<ReturnRequestService>(
      RETURN_REQUEST_MODULE
    )
    const requests = await service.listReturnRequests({
      customer_id: customerId,
    })

    if (requests.length) {
      await service.deleteReturnRequests(requests.map((request) => request.id))
    }

    return new StepResponse({ deleted_return_requests: requests.length })
  }
)

const revokeDigitalEntitlementsStep = createStep(
  "revoke-digital-entitlements",
  async (customerId: string, { container }) => {
    // The plugin registers its module only when it is installed, so a project
    // without digital products simply skips this step.
    let service: DigitalDownloadsService

    try {
      service = container.resolve<DigitalDownloadsService>("digitalDownloads")
    } catch {
      return new StepResponse({ deleted_entitlements: 0 })
    }

    if (typeof service.listDigitalEntitlements !== "function") {
      return new StepResponse({ deleted_entitlements: 0 })
    }

    const entitlements = await service.listDigitalEntitlements(
      { customer_id: customerId },
      { take: 1000 }
    )

    if (entitlements.length) {
      await service.deleteDigitalEntitlements(
        entitlements.map((entitlement) => entitlement.id)
      )
    }

    return new StepResponse({ deleted_entitlements: entitlements.length })
  }
)

// Medusa 2.23 exposes no writable method for a fulfillment's delivery address:
// the fulfillment module injects the address repository but never registers a
// public method. The address still holds the customer's name, street and phone,
// so this is the one place that updates a table directly. The row is kept: the
// fulfillment record stays complete for accounting, with placeholder values.
const FULFILLMENT_ADDRESS_COLUMNS = [
  "first_name",
  "last_name",
  "company",
  "address_1",
  "address_2",
  "city",
  "postal_code",
  "province",
  "country_code",
  "phone",
]

// Every column this step knows about. A column that is not in this list can
// hold personal data that the step would leave behind, so the step stops and
// asks for a review instead of writing a partial anonymization.
const FULFILLMENT_ADDRESS_KNOWN_COLUMNS = new Set([
  ...FULFILLMENT_ADDRESS_COLUMNS,
  "id",
  "metadata",
  "created_at",
  "updated_at",
  "deleted_at",
])

const runSql = async (
  connection: KnexConnection,
  sql: string,
  bindings: unknown[]
): Promise<Record<string, unknown>[]> =>
  (await connection.raw(sql, bindings))?.rows ?? []

async function assertFulfillmentAddressColumns(
  connection: KnexConnection
): Promise<void> {
  const rows = await runSql(
    connection,
    `select "column_name" from "information_schema"."columns"
     where "table_schema" = current_schema() and "table_name" = ?`,
    ["fulfillment_address"]
  )

  const actual = rows.map((row) => String(row.column_name))

  if (!actual.length) {
    throw new MedusaError(
      MedusaError.Types.UNEXPECTED_STATE,
      'The table "fulfillment_address" was not found, so the deletion stopped before it changed any row. Check the database connection of the backend.'
    )
  }

  const missing = FULFILLMENT_ADDRESS_COLUMNS.filter(
    (column) => !actual.includes(column)
  )
  const unknown = actual.filter(
    (column) => !FULFILLMENT_ADDRESS_KNOWN_COLUMNS.has(column)
  )

  if (missing.length || unknown.length) {
    throw new MedusaError(
      MedusaError.Types.UNEXPECTED_STATE,
      `The columns of "fulfillment_address" changed. Missing: [${
        missing.join(", ") || "none"
      }]. New: [${unknown.join(", ") || "none"}]. Review the step "anonymize-fulfillment-addresses" in erase-customer-data before you run a deletion again, so that no personal data stays in the new columns.`
    )
  }
}

async function anonymizeFulfillmentAddress(
  connection: KnexConnection,
  address: OrderAddress,
  customerId: string
): Promise<void> {
  const assignments = FULFILLMENT_ADDRESS_COLUMNS.map(
    (column) => `"${column}" = ?`
  ).join(", ")

  const values = [
    PLACEHOLDER,
    PLACEHOLDER,
    null,
    PLACEHOLDER,
    null,
    PLACEHOLDER,
    PLACEHOLDER_POSTAL_CODE,
    address.province ?? null,
    address.country_code || PLACEHOLDER_COUNTRY_CODE,
    null,
  ]

  // The row must be the address of a fulfillment of one of this customer's
  // orders. The join is repeated here even though the graph query above already
  // picked the ids: a raw write must not touch a row that no longer belongs to
  // the customer.
  const rows = await runSql(
    connection,
    `update "fulfillment_address" set ${assignments}
     where "id" = ?
       and exists (
         select 1
         from "fulfillment" f
         inner join "order_fulfillment" ofr on ofr."fulfillment_id" = f."id"
         inner join "order" o on o."id" = ofr."order_id"
         where f."delivery_address_id" = "fulfillment_address"."id"
           and o."customer_id" = ?
       )
     returning "id"`,
    [...values, address.id, customerId]
  )

  if (rows.length !== 1) {
    throw new MedusaError(
      MedusaError.Types.UNEXPECTED_STATE,
      `Fulfillment address ${address.id} was not updated: it is not the address of a fulfillment of this customer's order, or the row is gone. The deletion stopped, so the order address may still hold personal data.`
    )
  }
}

const anonymizeFulfillmentAddressesStep = createStep(
  "anonymize-fulfillment-addresses",
  async (customerId: string, { container }) => {
    const query = container.resolve<QueryService>(
      ContainerRegistrationKeys.QUERY
    )
    const connection = container.resolve<KnexConnection>(
      ContainerRegistrationKeys.PG_CONNECTION
    )

    await assertFulfillmentAddressColumns(connection)

    const { data: orders } = await query.graph({
      entity: "order",
      fields: ["id", "fulfillments.id", "fulfillments.delivery_address.*"],
      filters: { customer_id: customerId },
    })

    const addresses = orders.flatMap((order) => {
      const fulfillments = (order.fulfillments ?? []) as {
        delivery_address?: OrderAddress | null
      }[]

      return fulfillments
        .map((fulfillment) => fulfillment.delivery_address)
        .filter((address): address is OrderAddress => Boolean(address))
    })

    for (const address of addresses) {
      await anonymizeFulfillmentAddress(connection, address, customerId)
    }

    return new StepResponse({ anonymized_addresses: addresses.length })
  }
)

const anonymizeNotificationsStep = createStep(
  "anonymize-notifications",
  async (customerId: string, { container }) => {
    const customerService = container.resolve<CustomerService>(
      Modules.CUSTOMER
    )
    const notificationService = container.resolve<NotificationService>(
      Modules.NOTIFICATION
    )

    const customer = await customerService.retrieveCustomer(customerId)
    const email = customer.email?.trim().toLowerCase()

    const byReceiver = await notificationService.listNotifications(
      { receiver_id: customerId },
      { take: 1000 }
    )
    const byAddress = email
      ? await notificationService.listNotifications({ to: email }, { take: 1000 })
      : []

    const notifications = new Map<
      string,
      Awaited<ReturnType<NotificationService["listNotifications"]>>[number]
    >()
    for (const notification of [...byReceiver, ...byAddress]) {
      notifications.set(notification.id, notification)
    }

    if (!notifications.size) {
      return new StepResponse({ anonymized_notifications: 0 })
    }

    // The delivery log is kept for support and troubleshooting, but the
    // recipient, the email payload and the provider payload no longer carry
    // personal data.
    await notificationService.updateNotifications(
      [...notifications.keys()].map((id) => ({
        id,
        to: `deleted+${id}@example.invalid`,
        data: null,
        provider_data: null,
      }))
    )

    return new StepResponse({ anonymized_notifications: notifications.size })
  }
)

const eraseAccountHoldersStep = createStep(
  "erase-account-holders",
  async (customerId: string, { container }) => {
    const query = container.resolve<QueryService>(
      ContainerRegistrationKeys.QUERY
    )
    const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
    const paymentService = container.resolve<PaymentService>(Modules.PAYMENT)

    let holders: { id: string }[] = []

    try {
      const { data } = await query.graph({
        entity: "customer",
        fields: ["id", "account_holders.id"],
        filters: { id: customerId },
      })
      holders = (data[0]?.account_holders ?? []) as { id: string }[]
    } catch {
      // Only the payment module registers this relation. Without it there is
      // no saved payment account to remove.
      logger.warn(
        "[account-erasure] Account holders could not be read from the customer relation. Check the payment module by hand."
      )
    }

    let erased = 0
    for (const holder of holders) {
      try {
        await paymentService.deleteAccountHolder(holder.id)
        erased += 1
      } catch {
        // A saved payment method can block the delete. The deletion continues:
        // the account itself is gone and the holder only holds provider data.
        logger.warn(
          "[account-erasure] One saved payment account could not be removed. Review the payment module by hand."
        )
      }
    }

    return new StepResponse({ erased_account_holders: erased })
  }
)

const removeCustomerGroupsStep = createStep(
  "remove-customer-groups",
  async (customerId: string, { container }) => {
    const customerService = container.resolve<CustomerGroupService>(
      Modules.CUSTOMER
    )

    const links = await customerService.listCustomerGroupCustomers({
      customer_id: customerId,
    })

    if (links.length) {
      await customerService.removeCustomerFromGroup(
        links.map((link) => ({
          customer_id: customerId,
          customer_group_id: link.customer_group_id,
        }))
      )
    }

    return new StepResponse({ removed_group_links: links.length })
  }
)

const deleteAuthIdentitiesStep = createStep(
  "delete-auth-identities",
  async (customerId: string, { container }) => {
    const customerService = container.resolve<CustomerService>(
      Modules.CUSTOMER
    )
    const authService = container.resolve<AuthService>(Modules.AUTH)
    const userService = container.resolve<UserService>(Modules.USER)
    const logger = container.resolve(ContainerRegistrationKeys.LOGGER)

    const customer = await customerService.retrieveCustomer(customerId)
    const email = customer.email?.trim().toLowerCase()

    if (!email) {
      return new StepResponse({ deleted_identities: 0 })
    }

    const identities = await authService.listProviderIdentities({
      entity_id: email,
    })

    const authIdentityIds = [
      ...new Set(
        identities
          .map((identity) => identity.auth_identity_id)
          .filter((id): id is string => Boolean(id))
      ),
    ]

    if (!authIdentityIds.length) {
      return new StepResponse({ deleted_identities: 0 })
    }

    // An admin user can share the customer's email address. Deleting that auth
    // identity would lock the admin out of the dashboard, so it is kept and
    // flagged for a person to review.
    const adminUsers = await userService.listUsers(
      { email },
      { take: 1, select: ["id"] }
    )

    if (adminUsers.length) {
      logger.warn(
        "[account-erasure] Skipped deleting an auth identity because an admin user uses the same email address. Review this account by hand."
      )
      return new StepResponse({ deleted_identities: 0 })
    }

    await authService.deleteProviderIdentities(
      identities.map((identity) => identity.id)
    )
    await authService.deleteAuthIdentities(authIdentityIds)

    return new StepResponse({ deleted_identities: authIdentityIds.length })
  }
)

const deleteCustomerProfileStep = createStep(
  "delete-customer-profile",
  async (customerId: string, { container }) => {
    const customerService = container.resolve<CustomerService>(
      Modules.CUSTOMER
    )

    const addresses = await customerService.listCustomerAddresses({
      customer_id: customerId,
    })

    if (addresses.length) {
      await customerService.deleteCustomerAddresses(
        addresses.map((address) => address.id)
      )
    }

    // The row itself is rewritten before the soft delete, so the email, name
    // and phone do not survive in the table behind `deleted_at`.
    // `updateCustomers` treats a single object as a selector, so the id and the
    // new values must be two arguments.
    await customerService.updateCustomers(customerId, {
      email: `deleted+${customerId}@example.invalid`,
      first_name: PLACEHOLDER,
      last_name: PLACEHOLDER,
      phone: null,
      company_name: null,
      metadata: null,
    })

    await customerService.softDeleteCustomers([customerId])

    return new StepResponse({ deleted_customer: customerId })
  }
)

const completeErasureRequestStep = createStep(
  "complete-erasure-request",
  async (requestId: string, { container }) => {
    const service = container.resolve<ErasureRequestService>(
      CUSTOMER_ERASURE_MODULE
    )

    await service.updateErasureRequests({
      id: requestId,
      status: ErasureRequestStatus.COMPLETED,
      completed_at: new Date(),
    })

    return new StepResponse({ request_id: requestId })
  }
)

export const eraseCustomerDataWorkflow = createWorkflow(
  "erase-customer-data",
  function (input: EraseCustomerDataInput) {
    const request = loadErasureRequestStep(input)

    anonymizeOrdersStep(request.customer_id)
    deleteCartsStep(request.customer_id)
    deleteReturnRequestsStep(request.customer_id)
    revokeDigitalEntitlementsStep(request.customer_id)
    anonymizeFulfillmentAddressesStep(request.customer_id)
    anonymizeNotificationsStep(request.customer_id)
    eraseAccountHoldersStep(request.customer_id)
    removeCustomerGroupsStep(request.customer_id)
    deleteAuthIdentitiesStep(request.customer_id)
    deleteCustomerProfileStep(request.customer_id)
    completeErasureRequestStep(request.request_id)

    return new WorkflowResponse({ request_id: request.request_id })
  }
)
