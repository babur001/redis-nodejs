import express from "express";
import { restaurant_route } from "./routes/restaurant.route.js";

const app = express();
app.use(express.json());

app.use("/restaurant", restaurant_route);
// app.use("/cuisines", cuisine_route);

const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
  console.log(`App running on port: http://localhost:${PORT}`);
});
