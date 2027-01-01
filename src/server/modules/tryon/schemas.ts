import { z } from "zod";
import { TRYON_KINDS } from "@/lib/tryonShades";

export const shadeBody = z.object({
  kind: z.enum(TRYON_KINDS),
  title: z.string().trim().min(2, "نام رنگ را بنویسید").max(40),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/, "رنگ نامعتبر است"),
});
