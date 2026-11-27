import {
  createWorkflow,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk"
import type {
  CreateBlogCategoryInput,
  UpdateBlogCategoryInput,
} from "../types/blog"
import {
  createCategoryStep,
  deleteCategoryStep,
  updateCategoryStep,
} from "./steps/category-steps"

export const createCategoryWorkflow = createWorkflow(
  "create-category",
  (input: CreateBlogCategoryInput) => {
    const category = createCategoryStep(input)
    return new WorkflowResponse(category)
  }
)

export const updateCategoryWorkflow = createWorkflow(
  "update-category",
  (input: UpdateBlogCategoryInput) => {
    const category = updateCategoryStep(input)
    return new WorkflowResponse(category)
  }
)

export const deleteCategoryWorkflow = createWorkflow(
  "delete-category",
  (input: { id: string }) => {
    const result = deleteCategoryStep(input)
    return new WorkflowResponse(result)
  }
)
