import 'dotenv/config';
import { defineConfig } from 'drizzle-kit';
import ENV_VARS from "./src/config/env.config.js"
export default defineConfig({
    out: './drizzle',
    schema: './src/db/schema.ts',
    dialect: 'postgresql',
    dbCredentials: {
        url: ENV_VARS.DATABASE_URL!,
    },
});
