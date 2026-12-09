import 'dotenv/config';
import { drizzle } from 'drizzle-orm/node-postgres';
import ENV_VARS from '../config/env.config.js';

const db = drizzle(ENV_VARS.DATABASE_URL!);
export default db;