import { Router } from "express";
import { validate } from "../middleware/validate.js";
import { RestaurantSchema, type Restaurant } from "../app/restaurant/schema.js";

const Route = Router();

Route.post("/create", validate(RestaurantSchema), (_req, res, _next) => {
  const data = _req.body as Restaurant;

  res.status(200).json({ data });
});

export { Route as restaurant_route };
