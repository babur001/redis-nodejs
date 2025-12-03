import type { NextFunction, Request, Response } from "express";
import { errorResponse } from "../utils/responses.js";
import { restaurantKeyById } from "../utils/redis-keys.js";
import { init_redis_client } from "../clients/redis.client.js";

export const check_restaurant_exists = async (
  _req: Request<{ id: string }>,
  res: Response,
  next: NextFunction
) => {
  const { id } = _req.params;
  const restaurantKey = restaurantKeyById(id);
  const cache = await init_redis_client();

  if (await cache.exists(restaurantKey)) {
    return next();
  }

  return errorResponse(res, 404, "Restaurant not found");
};
