import 'dotenv/config';
import { drizzle } from 'drizzle-orm/node-postgres';
import ENV_VARS from '../config/env.config.js';
import * as schema from "./schema.js";

const db = drizzle(ENV_VARS.DATABASE_URL!, { schema });
export default db;