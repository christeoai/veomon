import { MedusaService } from "@medusajs/framework/utils"
import ErasureRequest from "./models/erasure-request"

class CustomerErasureModuleService extends MedusaService({
  ErasureRequest,
}) {}

export default CustomerErasureModuleService
