import type { Request, Response, NextFunction } from "express";
import { formatError, treeifyError, type ZodType } from "zod";
import { init_redis_client } from "../clients/redis.client.js";

export const validate =
  <T>(schema: ZodType<T>) =>
  async (req: Request, res: Response, next: NextFunction) => {
    const result = schema.safeParse(req.body);

    const cache = await init_redis_client();
    if (!result.success) {
      return res.status(400).json({ success: false, errors: treeifyError(result.error) });
    }
    next();
  };
