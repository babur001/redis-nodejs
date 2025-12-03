import { Router, type Request } from "express";
import { validate } from "../middleware/validate.js";
import {
  RestaurantDetailsSchema,
  RestaurantSchema,
  type Restaurant,
  type RestaurantDetails,
} from "../app/restaurant/schema.js";
import { init_redis_client } from "../clients/redis.client.js";
import { v7 } from "uuid";
import {
  cuisineKey,
  getKeyName,
  indexKey,
  restaurantCuisinesKeyById,
  restaurantDetailsKeyById,
  restaurantKeyById,
  restaurantsByRatingKey,
  reviewDetailsKeyById,
  reviewKeyById,
  weatherKeyById,
} from "../utils/redis-keys.js";
import { errorResponse, successResponse } from "../utils/responses.js";
import { check_restaurant_exists } from "../middleware/check-restaurant-exists.js";
import { ReviewSchema, type Review } from "../app/restaurant/review.js";

const Route = Router();

Route.get("/search", async (_req, res, _next) => {
  const text = _req.query.search as string;

  const cache = await init_redis_client();

  const results = await cache.ft.search(indexKey, `@name:${text}`);
  console.log(results);

  return successResponse(res, results);
});
Route.post("/create", validate(RestaurantSchema), async (_req, res, _next) => {
  const _data = _req.body as Restaurant;

  const id = v7();
  const restaurant_key = restaurantKeyById(id);

  const cache = await init_redis_client();

  const hash_data = { id, name: _data.name, location: _data.location, views: 1 };
  const new_restaurant = await cache.hSet(restaurant_key, hash_data);

  await Promise.all([
    // cuisine's restaurants
    ..._data.cuisines.map((cuisine) => cache.sAdd(cuisineKey(cuisine), id)),
    // Restaurant's cuisines
    cache.sAdd(restaurantCuisinesKeyById(id), _data.cuisines),
    // restaurant rating
    cache.zAdd(restaurantsByRatingKey, { score: 0, value: id }),
  ]);

  console.log(`Added ${new_restaurant} restaurant`);

  return successResponse(res, hash_data);
});

Route.post(
  "/:restaurant_id/details",
  validate(RestaurantDetailsSchema),
  async (_req: Request<{ restaurant_id: string }>, res, _next) => {
    const { restaurant_id } = _req.params;
    const _data = _req.body as RestaurantDetails;

    const cache = await init_redis_client();

    const inserted_restaurant_details = await cache.json.set(
      restaurantDetailsKeyById(restaurant_id),
      "$",
      _data
    );

    console.log(`Added ${inserted_restaurant_details} restaurant`);

    return successResponse(res, inserted_restaurant_details);
  }
);

Route.get(
  "/:restaurant_id/details",
  validate(RestaurantDetailsSchema),
  async (_req: Request<{ restaurant_id: string }>, res, _next) => {
    const { restaurant_id } = _req.params;
    const cache = await init_redis_client();

    const restaurant = await cache.json.get(restaurantDetailsKeyById(restaurant_id));

    return successResponse(res, restaurant);
  }
);

Route.get("/:id", check_restaurant_exists, async (_req: Request<{ id: string }>, res) => {
  const { id } = _req.params;
  const restaurantKey = restaurantKeyById(id);
  const cache = await init_redis_client();

  const [restaurant, cuisines] = await Promise.all([
    cache.hGetAll(restaurantKey),
    cache.sMembers(restaurantCuisinesKeyById(id)),
    cache.hIncrBy(restaurantKey, "views", 1),
  ]);

  const weather_key = restaurant.location || "";

  const getWeather = async (key: string) => {
    const cached_weather = await cache.get(key);

    if (cached_weather) return cached_weather;

    const api_weather = await fetch("https://jsonplaceholder.typicode.com/todos/2").then(
      (res) => res.json()
    );

    await cache.set(key, JSON.stringify(api_weather));
    return api_weather;
  };

  const curr_weather = await getWeather(weatherKeyById(weather_key));

  return successResponse(res, { restaurant, cuisines, curr_weather });
});

Route.get(
  "/:id/reviews",
  check_restaurant_exists,
  async (_req: Request<{ id: string }>, res) => {
    const { id: restaurant_id } = _req.params;

    const cache = await init_redis_client();

    const reviews_key = reviewKeyById(restaurant_id);
    const review_ids = await cache.lRange(reviews_key, 0, -1);

    const all_reviews = await Promise.all(
      review_ids.map((review_id) => {
        return cache.hGetAll(reviewDetailsKeyById(review_id));
      })
    );

    return successResponse(res, all_reviews);
  }
);

Route.post(
  "/:id/reviews/create",
  check_restaurant_exists,
  validate(ReviewSchema),
  async (_req: Request<{ id: string }>, res) => {
    const { id: restaurant_id } = _req.params;
    const _data = _req.body as Review;

    const cache = await init_redis_client();

    const review_key = reviewKeyById(restaurant_id);
    const review_id = v7();
    const review_details = {
      id: review_id,
      review: _data.review,
      rating: _data.rating,
      created_at: Date.now(),
    };

    const [reviews_count, cached_review_details] = await Promise.all([
      cache.lPush(review_key, [review_id]),
      cache.hSet(reviewDetailsKeyById(review_id), review_details),
      cache.zIncrBy(restaurantsByRatingKey, review_details.rating, restaurant_id),
    ]);

    console.log(`Added: ${cached_review_details}. Total reviews: ${reviews_count}`);

    return successResponse(res, { review_details, reviews_count });
  }
);

Route.delete(
  "/:restaurant_id/review/:review_id",
  async (_req: Request<{ restaurant_id: string; review_id: string }>, res) => {
    const { restaurant_id, review_id } = _req.params;
    const cache = await init_redis_client();

    if (!(await cache.exists(reviewDetailsKeyById(review_id))))
      return errorResponse(res, 404, "Review not found");

    const to_delete_review = await cache.hGetAll(reviewDetailsKeyById(review_id));

    await Promise.all([
      cache.lRem(reviewKeyById(restaurant_id), 1, review_id),
      cache.del(reviewDetailsKeyById(review_id)),
    ]);

    return successResponse(res, to_delete_review);
  }
);

export { Route as restaurant_route };
