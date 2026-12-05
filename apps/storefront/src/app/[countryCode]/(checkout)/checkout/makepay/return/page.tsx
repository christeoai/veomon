import MakepayReturn from "@modules/checkout/components/makepay-return"
import { Metadata } from "next"

export const metadata: Metadata = {
  title: "MakePay payment",
  // The return URL carries an opaque, bearer-like checkout state.
  referrer: "no-referrer",
}

export default function MakepayReturnPage() {
  return <MakepayReturn />
}
