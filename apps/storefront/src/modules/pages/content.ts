/**
 * Editable copy for the informational pages (About, FAQ, Privacy, Shipping,
 * Returns, Terms, Contact). Everything rendered on those pages lives here, so
 * changing the wording is a single-file edit. Keep the shape and the pages
 * pick the new text up.
 */

export type ContentSection = {
  heading: string
  /** Paragraphs. Omit for a section that only has `items`. */
  body?: string[]
  /** Bullet list shown after the paragraphs. */
  items?: string[]
}

export type FaqEntry = {
  question: string
  answer: string
}

export type ContentPageCopy = {
  title: string
  description: string
  intro: string
  sections?: ContentSection[]
}

export const aboutPage: ContentPageCopy = {
  title: "About us",
  description: "Who we are, how we choose our pieces and what we care about.",
  intro:
    "We are a small studio making fine everyday jewellery — pieces you can wear to work, to dinner and everywhere in between.",
  sections: [
    {
      heading: "Our story",
      body: [
        "We started with a simple idea: good jewellery should be comfortable enough to forget you are wearing it. Every collection begins with a handful of sketches and ends only when a piece feels right on the skin.",
        "We design in small batches, release a few collections a year and keep the core range available all year round.",
      ],
    },
    {
      heading: "Materials",
      body: [
        "Our pieces are made from recycled sterling silver and solid gold, with freshwater pearls and hand-cut stones. We avoid plated finishes on anything meant for everyday wear, because solid metal ages better.",
        "Every item lists its materials in the product description so you know exactly what you are buying.",
      ],
    },
    {
      heading: "How we work",
      body: [
        "We work with a small number of long-term partners who share our standards for fair pay, safe workshops and responsible sourcing. Orders are packed by hand in recycled and recyclable packaging.",
      ],
    },
    {
      heading: "Say hello",
      body: [
        "Questions, custom requests or a piece that needs a little care? Write to us and a real person will answer.",
        "You can reach us through the contact page — we reply within two business days.",
      ],
    },
  ],
}

export type FaqPageCopy = ContentPageCopy & { entries: FaqEntry[] }

export const faqPage: FaqPageCopy = {
  title: "FAQ",
  description: "Answers to the questions we get asked most.",
  intro:
    "Everything you need to know about ordering, shipping, sizing and caring for your pieces. If something is missing, get in touch and we will add it.",
  entries: [
    {
      question: "How long does delivery take?",
      answer:
        "Orders are packed within 1–2 business days. Delivery then takes 2–4 business days within the EU and 5–10 business days elsewhere. You will receive a tracking link as soon as your parcel leaves us.",
    },
    {
      question: "How much is shipping?",
      answer:
        "Shipping is calculated at checkout based on your destination. Orders over €75 ship free. Import duties and taxes outside the EU are the responsibility of the recipient.",
    },
    {
      question: "Can I change or cancel my order?",
      answer:
        "If your order has not shipped yet, we can usually update the address or cancel it. Send us your order number as soon as possible and we will do what we can.",
    },
    {
      question: "What is your return policy?",
      answer:
        "Unworn pieces can be returned within 30 days of delivery in their original packaging. Start a return by contacting us with your order number. See the returns page for the full details.",
    },
    {
      question: "How do I find my ring size?",
      answer:
        "Measure the inner diameter of a ring that already fits you and compare it to the size chart on each product page. If you are between sizes, choose the larger one for wide bands.",
    },
    {
      question: "Will the jewellery tarnish?",
      answer:
        "Solid silver and gold do not tarnish the way plated metals do, but silver can darken over time. Store pieces dry, away from perfume and chlorine, and polish with the cloth included in your order.",
    },
    {
      question: "Do you repair or resize pieces?",
      answer:
        "Yes. We repair or resize anything bought from us for a small fee, depending on the work needed. Contact us with a photo of the piece and we will quote it first.",
    },
    {
      question: "Do you offer gift wrapping?",
      answer:
        "Every order arrives in a recyclable box with a cotton pouch, ready to give. Add a note at checkout if you would like the price left off the packing slip.",
    },
  ],
}

export const privacyPage: ContentPageCopy = {
  title: "Privacy policy",
  description: "What personal data we collect, why, and the rights you have.",
  intro:
    "This policy explains what we collect when you visit our store or place an order, how we use it and the choices you have.",
  sections: [
    {
      heading: "Data we collect",
      body: [
        "When you place an order we collect your name, email address, phone number, shipping and billing address and the contents of your order. Payment details are handled by our payment provider — we never see or store your full card number.",
        "When you browse the store we collect basic technical data such as your device type, approximate location and the pages you visit. If you create an account, we store your order history and saved addresses.",
      ],
    },
    {
      heading: "Why we use it",
      items: [
        "To process, pack and deliver your order, and to handle returns or repairs.",
        "To send order confirmations, shipping updates and replies to your questions.",
        "To keep the store secure, prevent fraud and fix errors.",
        "To send marketing emails, only if you have opted in — you can unsubscribe at any time.",
      ],
    },
    {
      heading: "Cookies",
      body: [
        "We use cookies that are necessary for the store to work, such as keeping your cart and your sign-in session. Analytics and marketing cookies are only set with your consent where the law requires it.",
      ],
    },
    {
      heading: "Sharing",
      body: [
        "We share the minimum needed with the companies that run our store: payment processing, shipping and delivery, email delivery and hosting. They may only use your data to provide those services to us. We never sell personal data.",
      ],
    },
    {
      heading: "Retention",
      body: [
        "Order records are kept for as long as accounting rules require, usually 5–7 years. Marketing contact details are deleted when you unsubscribe. Support emails are deleted once the request is resolved and the legal retention period has passed.",
      ],
    },
    {
      heading: "Your rights",
      body: [
        "You can ask for a copy of your data, have it corrected or deleted, object to certain uses, or request that we transfer it. Write to us and we will respond within 30 days.",
        "If you have an account, you can delete it yourself at any time: sign in and open Account, then Privacy, then Delete my account. We email you a one-time link and delete your data when you open it. Orders and invoices stay without your personal details, because accounting law requires us to keep them.",
        "If you believe your data has been handled incorrectly you can complain to your local data protection authority.",
      ],
    },
    {
      heading: "Contact",
      body: [
        "For any privacy question, contact us through the contact page and mention “privacy” in the subject so it reaches the right person.",
      ],
    },
  ],
}

export const termsPage: ContentPageCopy = {
  title: "Terms of service",
  description: "The terms that apply when you shop with us.",
  intro:
    "These terms apply to every order placed in our store. By placing an order you accept them, so please read them before you check out.",
  sections: [
    {
      heading: "Orders",
      body: [
        "An order becomes binding when we confirm it by email. We may decline an order if an item is sold out, if the price was listed in error, or if we suspect fraud, and any payment taken is refunded in full.",
        "Please check your shipping address and item details before confirming — we cannot always change an order once it has been packed.",
      ],
    },
    {
      heading: "Prices and payment",
      body: [
        "Prices are shown in the currency selected at checkout and include VAT where applicable. Shipping and any duties are added at checkout before you pay.",
        "Payment is taken through our payment provider. We never store full card details. If a payment fails, the order is not placed.",
      ],
    },
    {
      heading: "Shipping and delivery",
      body: [
        "We dispatch orders within the time stated on the shipping page. Delivery times are estimates and depend on the carrier. Risk passes to you on delivery.",
        "If your parcel is lost or damaged in transit, contact us and we will open a claim with the carrier and arrange a replacement or refund.",
      ],
    },
    {
      heading: "Returns",
      body: [
        "Returns and exchanges are handled under our returns policy, which forms part of these terms. Nothing here limits your statutory rights.",
      ],
    },
    {
      heading: "Product information",
      body: [
        "We describe materials, dimensions and finishes as accurately as we can. Natural stones and pearls vary slightly in colour and shape, and screens render colours differently, so small deviations are not considered defects.",
      ],
    },
    {
      heading: "Intellectual property",
      body: [
        "The designs, photographs and text on this site belong to us and may not be copied or reused commercially without written permission.",
      ],
    },
    {
      heading: "Liability",
      body: [
        "We are responsible for losses that are a foreseeable result of our breach of these terms. We are not liable for indirect losses such as lost profit, and nothing in these terms excludes liability that cannot be excluded by law.",
      ],
    },
    {
      heading: "Changes and governing law",
      body: [
        "We may update these terms from time to time; the version published when you order is the one that applies. These terms are governed by the laws of the country in which our company is registered.",
      ],
    },
  ],
}

export const contactPage: ContentPageCopy = {
  title: "Contact",
  description: "How to reach us about an order, a return or a repair.",
  intro:
    "Questions about an order, shipping, a return or a piece that needs care? Write to us and a real person will answer — usually within two business days.",
  sections: [
    {
      heading: "Email",
      body: [
        "hello@example.com — replace this address with your own before launch.",
        "Please include your order number in the subject line so we can find your order faster.",
      ],
    },
    {
      heading: "Orders and shipping",
      body: [
        "For a wrong address, a delayed parcel or a missing delivery, send us the order number and the tracking link. We will check it with the carrier and get back to you.",
      ],
    },
    {
      heading: "Returns, repairs and resizing",
      body: [
        "Tell us which piece you would like to return or repair and attach a photo if it is damaged. We will reply with the return address or a quote for the work.",
      ],
    },
    {
      heading: "Wholesale and press",
      body: [
        "For stockist enquiries, collaborations or press requests, write to the same address with “wholesale” or “press” in the subject so it reaches the right person.",
      ],
    },
    {
      heading: "Opening hours",
      body: [
        "We answer email Monday to Friday, 9:00–17:00 CET. Messages that arrive over the weekend or on public holidays are answered on the next business day.",
      ],
    },
  ],
}

export const shippingPage: ContentPageCopy = {
  title: "Shipping information",
  description:
    "Shipping rates, delivery times and what happens after dispatch.",
  intro:
    "Orders are packed by hand and dispatched from our studio. Rates and delivery estimates for your region are shown below and confirmed again at checkout.",
  sections: [
    {
      heading: "Dispatch",
      body: [
        "Orders placed before 14:00 on a business day are usually packed the same day. Everything else is packed on the next business day. You will get an email with a tracking link as soon as your parcel leaves us.",
      ],
    },
    {
      heading: "Tracking",
      body: [
        "Every parcel is sent with tracking. If the link has not arrived within two business days of your order confirmation, check your spam folder, then contact us with your order number and we will resend it.",
      ],
    },
    {
      heading: "Duties and taxes",
      body: [
        "Orders shipped inside the EU include VAT. Orders shipped elsewhere may be subject to import duties and taxes charged by your customs office, which are the responsibility of the recipient.",
      ],
    },
    {
      heading: "Address changes",
      body: [
        "We can usually change the delivery address before your order is packed. Once it has shipped, the carrier can sometimes redirect it — contact us as soon as possible and we will help where we can.",
      ],
    },
    {
      heading: "Missing or delayed parcels",
      body: [
        "Delivery estimates are averages, and customs checks can add a few days. If your tracking has not moved for five business days, or the parcel is marked delivered but never arrived, contact us and we will open a claim with the carrier and arrange a replacement or refund.",
      ],
    },
  ],
}

export const returnsPage: ContentPageCopy = {
  title: "Returns & exchanges",
  description: "How to return an item, get a refund or exchange a piece.",
  intro:
    "Changed your mind, or not quite the right fit? Unworn pieces can be returned within 30 days of delivery.",
  sections: [
    {
      heading: "Condition of returned items",
      items: [
        "Unworn and unaltered, in the original packaging with the cotton pouch.",
        "Earrings can only be returned if the hygiene seal is unbroken.",
        "Custom, engraved and resized pieces cannot be returned unless faulty.",
      ],
    },
    {
      heading: "How to return",
      body: [
        "Contact us with your order number and the item you would like to send back. We will reply with the return address and a short form to include in the parcel.",
        "Pack the piece securely and use a tracked service — returns are your responsibility until they reach us. Keep the tracking number until your refund is confirmed.",
      ],
    },
    {
      heading: "Refunds",
      body: [
        "Once your return arrives we check it within 3 business days and refund the original payment method within 5 business days. Shipping costs are refunded only if the item was faulty or we sent the wrong piece.",
        "We will email you as soon as the refund has been issued; your bank may take a few extra days to show it.",
      ],
    },
    {
      heading: "Exchanges",
      body: [
        "For a different size or colour, return the piece as above and place a new order — that is the fastest way to secure the item before it sells out. If the piece is faulty we cover the return shipping and send the replacement free of charge.",
      ],
    },
    {
      heading: "Faulty items",
      body: [
        "Every piece is checked before it ships. If something arrives damaged or breaks within six months of normal wear, contact us with a photo and your order number and we will repair, replace or refund it.",
      ],
    },
  ],
}
