import { init_redis_client } from "../clients/redis.client.js";
import { getKeyName, indexKey } from "./redis-keys.js";

export const create_index_restaurants = async () => {
  const cache = await init_redis_client();

  await cache.ft.create(
    indexKey,
    {
      name: {
        type: "TEXT",
      },
      location: {
        type: "TEXT",
      },
      views: {
        type: "NUMERIC",
        SORTABLE: true,
      },
    },
    {
      ON: "HASH",
      PREFIX: getKeyName("restaurants"),
    }
  );
};

await create_index_restaurants();
process.exit();
