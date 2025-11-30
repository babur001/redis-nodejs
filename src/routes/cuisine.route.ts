import { Router } from "express";

const Route = Router();

Route.get("/list");
Route.get("/create");
export { Route as cuisine_route };
