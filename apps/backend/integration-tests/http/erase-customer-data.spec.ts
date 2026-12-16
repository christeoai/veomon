import { createHash } from "node:crypto"

import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import { medusaIntegrationTestRunner } from "@medusajs/test-utils"

import { CUSTOMER_ERASURE_MODULE } from "../../src/modules/customer-erasure"
import { ErasureRequestStatus } from "../../src/modules/customer-erasure/models/erasure-request"
import { eraseCustomerDataWorkflow } from "../../src/workflows/erase-customer-data"

jest.setTimeout(120 * 1000)

type CustomerService = {
  createCustomers: (data: Record<string, unknown>) => Promise<{ id: string }>
  createCustomerGroups: (data: Record<string, unknown>) => Promise<{ id: string }>
  addCustomerToGroup: (data: Record<string, unknown>) => Promise<unknown>
}

type NotificationService = {
  createNotifications: (
    data: Record<string, unknown>
  ) => Promise<{ id: string }>
}

type StockLocationService = {
  createStockLocations: (data: Record<string, unknown>) => Promise<{ id: string }>
}

type ErasureRequestService = {
  createErasureRequests: (
    data: Record<string, unknown>
  ) => Promise<{ id: string }>
}

type PgConnection = {
  raw?: (sql: string, bindings?: unknown[]) => Promise<{ rows?: Record<string, unknown>[] }>
  query?: (
    sql: string,
    bindings?: unknown[]
  ) => Promise<{ rows?: Record<string, unknown>[] }>
}

type CustomerRow = {
  id: string
  email: string
  first_name: string | null
  phone: string | null
  deleted_at: Date | null
}

type AddressRow = {
  id: string
  first_name: string | null
  last_name: string | null
  company: string | null
  address_1: string | null
  address_2: string | null
  city: string | null
  province: string | null
  postal_code: string | null
  country_code: string | null
  phone: string | null
}

type NotificationRow = {
  id: string
  to: string | null
  data: unknown
  provider_data: unknown
}

type ErasureRequestRow = {
  id: string
  status: string
  completed_at: Date | null
}

medusaIntegrationTestRunner({
  testSuite: ({ getContainer }) => {
    let counter = 0

    const nextId = (prefix: string) => {
      counter += 1
      return `${prefix}_erasure_${Date.now()}_${counter}`
    }

    const pg = () =>
      getContainer().resolve(ContainerRegistrationKeys.PG_CONNECTION) as unknown as PgConnection

    // The fixture writes the order, fulfillment and address rows directly:
    // Medusa 2.23 has no public method to create a fulfillment delivery
    // address, which is the reason the workflow itself writes that table.
    const rows = async <T>(sql: string, bindings: unknown[] = []): Promise<T[]> => {
      const connection = pg()
      if (typeof connection.raw === "function") {
        return ((await connection.raw(sql, bindings)).rows ?? []) as T[]
      }
      if (typeof connection.query === "function") {
        let index = 0
        const text = sql.replace(/\?/g, () => `$${++index}`)
        return ((await connection.query(text, bindings)).rows ?? []) as T[]
      }
      throw new Error("No database connection in the test container.")
    }

    const createFixture = async (label: string) => {
      const container = getContainer()
      const email = `erasure.${label}.${Date.now()}.${counter}@example.com`
      const customerService = container.resolve<CustomerService>(Modules.CUSTOMER)
      const notificationService = container.resolve<NotificationService>(
        Modules.NOTIFICATION
      )
      const stockLocationService = container.resolve<StockLocationService>(
        Modules.STOCK_LOCATION
      )
      const erasureService = container.resolve<ErasureRequestService>(
        CUSTOMER_ERASURE_MODULE
      )

      const customer = await customerService.createCustomers({
        email,
        first_name: `Name ${label}`,
        last_name: `Last ${label}`,
        phone: "+4512345678",
      })

      const group = await customerService.createCustomerGroups({
        name: `Erasure group ${label}`,
      })
      await customerService.addCustomerToGroup({
        customer_id: customer.id,
        customer_group_id: group.id,
      })

      const notification = await notificationService.createNotifications({
        channel: "email",
        template: "order-placed",
        to: email,
        receiver_id: customer.id,
        data: { customer_email: email },
      })

      const accountHolderId = nextId("acct_holder")
      await rows(
        `insert into "account_holder" (id, provider_id, external_id, email, data, created_at, updated_at)
         values (?, ?, ?, ?, ?::jsonb, now(), now())`,
        [accountHolderId, "pp_system_default", accountHolderId, email, JSON.stringify({ email })]
      )
      await rows(
        `insert into "customer_account_holder" (id, customer_id, account_holder_id, created_at, updated_at)
         values (?, ?, ?, now(), now())`,
        [nextId("cusacct"), customer.id, accountHolderId]
      )

      const location = await stockLocationService.createStockLocations({
        name: `Erasure location ${label}`,
      })

      const orderId = nextId("order")
      const addressId = nextId("fuladdr")
      const fulfillmentId = nextId("ful")

      await rows(
        `insert into "order" (id, status, is_draft_order, currency_code, customer_id, email, created_at, updated_at)
         values (?, 'completed', false, 'eur', ?, ?, now(), now())`,
        [orderId, customer.id, email]
      )

      await rows(
        `insert into "fulfillment_address"
           (id, company, first_name, last_name, address_1, address_2, city, province, postal_code, country_code, phone, created_at, updated_at)
         values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, now(), now())`,
        [
          addressId,
          `${label} Company`,
          `Name ${label}`,
          `Last ${label}`,
          `${label} Street 1`,
          "Floor 2",
          "Copenhagen",
          "Hovedstaden",
          "1050",
          "dk",
          "+4512345678",
        ]
      )

      // The order counts as fulfilled and shipped, so the record the merchant
      // keeps for accounting is realistic.
      await rows(
        `insert into "fulfillment"
           (id, location_id, delivery_address_id, requires_shipping, shipped_at, created_at, updated_at)
         values (?, ?, ?, true, now(), now(), now())`,
        [fulfillmentId, location.id, addressId]
      )

      await rows(
        `insert into "order_fulfillment" (id, order_id, fulfillment_id, created_at, updated_at)
         values (?, ?, ?, now(), now())`,
        [nextId("ordful"), orderId, fulfillmentId]
      )

      const tokenHash = createHash("sha256").update(`token-${label}`).digest("hex")
      const request = await erasureService.createErasureRequests({
        customer_id: customer.id,
        token_hash: tokenHash,
        status: ErasureRequestStatus.PENDING,
        expires_at: new Date(Date.now() + 30 * 60 * 1000),
      })

      return {
        email,
        customerId: customer.id,
        groupId: group.id,
        notificationId: notification.id,
        accountHolderId,
        orderId,
        addressId,
        fulfillmentId,
        requestId: request.id,
      }
    }

    it("anonymizes a fulfilled and shipped order for one customer only", async () => {
      const erased = await createFixture("a")
      const kept = await createFixture("b")

      await eraseCustomerDataWorkflow(getContainer()).run({
        input: { erasure_request_id: erased.requestId },
      })

      // Fulfillment address of the erased customer: placeholder values.
      const [address] = await rows<AddressRow>(
        `select * from "fulfillment_address" where id = ?`,
        [erased.addressId]
      )
      expect(address).toEqual(
        expect.objectContaining({
          first_name: "Removed",
          last_name: "Removed",
          company: null,
          address_1: "Removed",
          address_2: null,
          city: "Removed",
          postal_code: "0000",
          country_code: "dk",
          phone: null,
        })
      )
      // The province is not personal data and stays for the accounting record.
      expect(address.province).toEqual("Hovedstaden")

      // The order is kept, and only its email is anonymized.
      const [order] = await rows<{ id: string; email: string; currency_code: string }>(
        `select id, email, currency_code from "order" where id = ?`,
        [erased.orderId]
      )
      expect(order).toEqual({
        id: erased.orderId,
        email: `deleted+${erased.orderId}@example.invalid`,
        currency_code: "eur",
      })

      const [fulfillment] = await rows<{ shipped_at: Date | null }>(
        `select shipped_at from "fulfillment" where id = ?`,
        [erased.fulfillmentId]
      )
      expect(fulfillment.shipped_at).not.toBeNull()

      // Notification record: recipient and payloads are anonymized.
      const [notification] = await rows<NotificationRow>(
        `select id, "to", data, provider_data from "notification" where id = ?`,
        [erased.notificationId]
      )
      expect(notification).toEqual({
        id: erased.notificationId,
        to: `deleted+${erased.notificationId}@example.invalid`,
        data: null,
        provider_data: null,
      })

      // Payment account holder and group link are removed.
      const holders = await rows(
        `select id from "account_holder" where id = ?`,
        [erased.accountHolderId]
      )
      expect(holders).toHaveLength(0)

      const groupLinks = await rows(
        `select id from "customer_group_customer" where customer_id = ?`,
        [erased.customerId]
      )
      expect(groupLinks).toHaveLength(0)

      // Customer profile is anonymized and soft deleted.
      const [customer] = await rows<CustomerRow>(
        `select id, email, first_name, phone, deleted_at from "customer" where id = ?`,
        [erased.customerId]
      )
      expect(customer.email).toEqual(
        `deleted+${erased.customerId}@example.invalid`
      )
      expect(customer.first_name).toEqual("Removed")
      expect(customer.phone).toBeNull()
      expect(customer.deleted_at).not.toBeNull()

      const [request] = await rows<ErasureRequestRow>(
        `select id, status, completed_at from "erasure_request" where id = ?`,
        [erased.requestId]
      )
      expect(request.status).toEqual(ErasureRequestStatus.COMPLETED)
      expect(request.completed_at).not.toBeNull()

      // The second customer keeps every record untouched, which proves the
      // direct address update does not write rows outside the customer.
      const [keptAddress] = await rows<AddressRow>(
        `select * from "fulfillment_address" where id = ?`,
        [kept.addressId]
      )
      expect(keptAddress).toEqual(
        expect.objectContaining({
          first_name: "Name b",
          last_name: "Last b",
          address_1: "b Street 1",
          city: "Copenhagen",
          postal_code: "1050",
          province: "Hovedstaden",
          country_code: "dk",
          phone: "+4512345678",
        })
      )

      const [keptOrder] = await rows<{ email: string }>(
        `select email from "order" where id = ?`,
        [kept.orderId]
      )
      expect(keptOrder.email).toEqual(kept.email)

      const [keptNotification] = await rows<NotificationRow>(
        `select id, "to", data, provider_data from "notification" where id = ?`,
        [kept.notificationId]
      )
      expect(keptNotification.to).toEqual(kept.email)
      expect(keptNotification.data).toEqual({ customer_email: kept.email })

      const keptHolders = await rows(
        `select id from "account_holder" where id = ?`,
        [kept.accountHolderId]
      )
      expect(keptHolders).toHaveLength(1)

      const keptGroupLinks = await rows(
        `select id from "customer_group_customer" where customer_id = ?`,
        [kept.customerId]
      )
      expect(keptGroupLinks).toHaveLength(1)

      const [keptCustomer] = await rows<CustomerRow>(
        `select id, email, first_name, phone, deleted_at from "customer" where id = ?`,
        [kept.customerId]
      )
      expect(keptCustomer.email).toEqual(kept.email)
      expect(keptCustomer.deleted_at).toBeNull()
    })
  },
})
