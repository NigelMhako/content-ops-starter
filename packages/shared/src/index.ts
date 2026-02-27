import { z } from 'zod';

export const roleSchema = z.enum(['customer', 'cook', 'admin']);
export type Role = z.infer<typeof roleSchema>;

export const allergenSchema = z.object({
  celery: z.boolean(),
  cerealsContainingGluten: z.boolean(),
  crustaceans: z.boolean(),
  eggs: z.boolean(),
  fish: z.boolean(),
  lupin: z.boolean(),
  milk: z.boolean(),
  molluscs: z.boolean(),
  mustard: z.boolean(),
  nuts: z.boolean(),
  peanuts: z.boolean(),
  sesame: z.boolean(),
  soybeans: z.boolean(),
  sulphurDioxideAndSulphites: z.boolean(),
});

export type AllergenFlags = z.infer<typeof allergenSchema>;
