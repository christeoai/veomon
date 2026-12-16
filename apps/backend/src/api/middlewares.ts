import {
  authenticate,
  configureStoreSearch,
  defineMiddlewares,
  validateAndTransformBody,
  type MedusaNextFunction,
  type MedusaRequest,
  type MedusaResponse,
} from '@medusajs/framework/http'

import { SubmitReturnTrackingSchema } from './store/return-requests/validators'
import {
  createPasswordResetLimiter,
  normalizePasswordResetEmail,
} from '../lib/password-reset-rate-limit'

type DigitalDownloadsModule = {
  retrieveDigitalProductConfig: (id: string) => Promise<unknown>
  listDigitalEntitlements: (
    filters: Record<string, unknown>,
    config: { take: number }
  ) => Promise<unknown[]>
  listDigitalProductReleases: (
    filters: Record<string, unknown>,
    config: { take: number }
  ) => Promise<unknown[]>
  listLicensePolicies: (
    filters: Record<string, unknown>,
    config: { take: number }
  ) => Promise<unknown[]>
}

// The plugin hard-deletes a digital product row but never cascades its release,
// entitlement or license-policy rows, so PostgreSQL rejects the delete with a
// foreign-key error that Medusa reports as an unrelated 404. Reject these
// deletes up front with an actionable message instead. Published releases and
// purchased entitlements are historical delivery state: archiving the product
// stops new sales while keeping existing downloads available.
async function guardDigitalProductDelete(
  req: MedusaRequest,
  res: MedusaResponse,
  next: MedusaNextFunction
) {
  const id = req.params.id
  const service = req.scope.resolve(
    'digitalDownloads'
  ) as unknown as DigitalDownloadsModule

  try {
    await service.retrieveDigitalProductConfig(id)
  } catch (error) {
    if ((error as { type?: string })?.type === 'not_found') {
      return next()
    }
    throw error
  }

  const [entitlements, releases, licensePolicies] = await Promise.all([
    service.listDigitalEntitlements({ digital_product_id: id }, { take: 1 }),
    service.listDigitalProductReleases(
      { digital_product_id: id },
      { take: 1 }
    ),
    service.listLicensePolicies({ digital_product_id: id }, { take: 1 }),
  ])

  if (entitlements.length) {
    return res.status(409).json({
      type: 'conflict',
      code: 'digital_product_has_purchases',
      message:
        'This digital product has purchased entitlements and cannot be deleted, because deleting it would break customers\' downloads. Set its status to archived to stop selling it while keeping existing downloads available.',
    })
  }

  if (releases.length || licensePolicies.length) {
    return res.status(409).json({
      type: 'conflict',
      code: 'digital_product_has_release_history',
      message:
        'This digital product already has release or license records, which the digital downloads plugin does not delete together with the product. Set its status to archived instead.',
    })
  }

  return next()
}

// One limiter per process, shared by every reset request.
const passwordResetLimiter = createPasswordResetLimiter()

// Express only reports the socket address unless a trusted proxy is configured
// in front of Medusa. Client-supplied forwarding headers are deliberately not
// used, because they would let a caller mint a new bucket per request.
function requestAddress(req: MedusaRequest): string {
  const ip = (req as { ip?: unknown }).ip
  return typeof ip === 'string' && ip ? ip : 'unknown'
}

// The route always answers 201, so a throttled request gets exactly that status
// and never reaches the handler: no reset token is created and no email is
// queued. The caller cannot tell throttling apart from a normal request.
function limitPasswordResetRequests(
  req: MedusaRequest,
  res: MedusaResponse,
  next: MedusaNextFunction
) {
  const body = ((req as MedusaRequest & { validatedBody?: unknown })
    .validatedBody ?? req.body ?? {}) as { identifier?: unknown }
  const email = normalizePasswordResetEmail(body.identifier)
  const now = Date.now()
  const emailAllowed = email
    ? passwordResetLimiter.take('email', email, now)
    : true
  const addressAllowed = passwordResetLimiter.take(
    'address',
    requestAddress(req),
    now
  )

  if (emailAllowed && addressAllowed) {
    return next()
  }

  res.sendStatus(201)
}

// The product index declares filterable `status` and `sales_channel_ids`, so
// the route narrows it to published products in the key's sales channels.
export default defineMiddlewares({
  routes: [
    {
      // The only guard against mailing reset links to an address the caller
      // does not own: the core route always answers 201.
      method: ['POST'],
      matcher: '/auth/customer/emailpass/reset-password',
      middlewares: [limitPasswordResetRequests],
    },
    {
      method: ['POST'],
      matcher: '/store/search',
      middlewares: [
        configureStoreSearch({
          allowed_indexes: {
            product: true,
          },
        }),
      ],
    },
    {
      // Signed-out visitors may still read guest orders, so the customer is
      // resolved when present instead of required.
      method: ['GET'],
      matcher: '/store/orders/:id/tracking',
      middlewares: [
        authenticate('customer', ['session', 'bearer'], {
          allowUnauthenticated: true,
        }),
      ],
    },
    {
      // Invoice downloads follow the tracking route's ownership rule: the
      // customer is resolved when present, and the route itself rejects an
      // order that belongs to someone else.
      method: ['GET'],
      matcher: '/store/orders/:id/invoice',
      middlewares: [
        authenticate('customer', ['session', 'bearer'], {
          allowUnauthenticated: true,
        }),
      ],
    },
    {
      // Return requests belong to one customer: the routes read the customer
      // from the session and never from the body.
      method: ['GET', 'POST'],
      matcher: '/store/return-requests',
      middlewares: [authenticate('customer', ['session', 'bearer'])],
    },
    {
      method: ['GET'],
      matcher: '/store/return-requests/:id',
      middlewares: [authenticate('customer', ['session', 'bearer'])],
    },
    {
      // Starting a deletion needs a session: the request is always made for the
      // signed-in customer. Confirming it does not, because the one-time token
      // in the email is the credential and the link may open on another device.
      method: ['POST'],
      matcher: '/store/account/erasure',
      middlewares: [authenticate('customer', ['session', 'bearer'])],
    },
    {
      method: ['POST'],
      matcher: '/store/return-requests/:id/tracking',
      middlewares: [
        authenticate('customer', ['session', 'bearer']),
        validateAndTransformBody(SubmitReturnTrackingSchema),
      ],
    },
    {
      method: ['DELETE'],
      matcher: '/admin/digital-downloads/product-configs/:id',
      middlewares: [guardDigitalProductDelete],
    },
  ],
})
