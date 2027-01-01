import { z } from "zod";

const id = z.string().min(1).max(40);
const money = z.number().int().min(0).max(100_000_000);
const minutes = z.number().int().min(0).max(600);

export const styleBody = z.object({ serviceId: id, title: z.string().trim().min(2).max(60), mediaId: id, priceDelta: money.default(0), durationDelta: minutes.default(0) });
export const stylePatch = z.object({ title: z.string().trim().min(2).max(60), priceDelta: money, durationDelta: minutes }).partial();
export const extraBody = z.object({ extra: money });
export const bookedQuery = z.object({ ids: z.string().min(1).max(4000).transform((s) => s.split(",").slice(0, 100)) });

/** What a booking request may carry about the wanted look. */
export const wantedFields = {
  styleId: id.optional(),
  link: z.string().trim().max(300).regex(/^https?:\/\//i, "لینک باید با http شروع شود").optional(),
  photo: z.string().min(30).max(950_000).optional(), // data URL
};
