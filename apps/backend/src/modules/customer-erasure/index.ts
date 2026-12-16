import { Module } from "@medusajs/framework/utils"
import CustomerErasureModuleService from "./service"

export const CUSTOMER_ERASURE_MODULE = "customer_erasure"

export default Module(CUSTOMER_ERASURE_MODULE, {
  service: CustomerErasureModuleService,
})
