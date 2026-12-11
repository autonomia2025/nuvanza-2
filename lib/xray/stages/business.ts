import { BusinessProfileSchema } from "../schemas"
import { callStage, sourceContext, type StageContext } from "./context"

export async function business(context: StageContext) {
  const { output } = await callStage(context, "business", BusinessProfileSchema,
    `Extract the company's identity (the "name" claim text must be only the company or brand name, without commentary), offer, business model, positioning, market, and location. Ask up to three optional consultative questions with unique short IDs. Base the questions on concrete uncertainty about the business or its operations.
Website evidence:
${sourceContext(context.sources, 3_000)}`)
  return output
}
