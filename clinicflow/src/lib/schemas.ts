import { z } from "zod";

export const appointmentsQuery = z.object({
  department: z.string().min(1).max(50).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});
