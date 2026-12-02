import {
  authenticate,
  configureStoreSearch,
  defineMiddlewares,
} from '@medusajs/framework/http'

// The product index declares filterable `status` and `sales_channel_ids`, so
// the route narrows it to published products in the key's sales channels.
export default defineMiddlewares({
  routes: [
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
  ],
})
