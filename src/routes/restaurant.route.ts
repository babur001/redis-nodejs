import { Router, type Request } from "express";
import { validate } from "../middleware/validate.js";
import { RestaurantSchema, type Restaurant } from "../app/restaurant/schema.js";
import { init_redis_client } from "../clients/redis.client.js";
import { v7 } from "uuid";
import { restaurantCuisinesKeyById, restaurantKeyById } from "../utils/redis-keys.js";
import { errorResponse, successResponse } from "../utils/responses.js";

const Route = Router();

Route.post("/create", validate(RestaurantSchema), async (_req, res, _next) => {
  const _data = _req.body as Restaurant;

  const id = v7();
  const restaurant_key = restaurantKeyById(id);

  const cache = await init_redis_client();

  const hash_data = { id, name: _data.name, location: _data.location, views: 1 };
  const new_restaurant = await cache.hSet(restaurant_key, hash_data);
  const new_restaurant_cuisine = await cache.sAdd(
    restaurantCuisinesKeyById(id),
    _data.cuisines
  );

  console.log(`Added ${new_restaurant} restaurant`);

  return successResponse(res, hash_data);
});

Route.get("/:id", async (_req: Request<{ id: string }>, res) => {
  const { id } = _req.params;
  const restaurantKey = restaurantKeyById(id);
  const cache = await init_redis_client();

  if (await cache.HEXISTS(restaurantKey, "id")) {
    const restaurant_data = await cache.hGetAll(restaurantKey);
    const views = await cache.hIncrBy(restaurantKey, "views", 1);
    return successResponse(res, restaurant_data);
  }

  return errorResponse(res, 404, "Not found");
});

export { Route as restaurant_route };
