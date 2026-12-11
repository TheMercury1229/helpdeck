import express, { Request, Response } from "express";
import ENV_VARS from "./config/env.config.js";
import { toNodeHandler } from "better-auth/node";
import { auth } from "./lib/auth.js";
import cors from "cors";
import { getCorsOrigins } from "./lib/origins.js";
const app = express();
const corsOrigins = getCorsOrigins();
if (corsOrigins.length > 0) {
    app.use(cors({
        origin: corsOrigins,
        credentials: true,
        methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS", "PATCH"],
        allowedHeaders: ["Content-Type", "Authorization"],
    }));
} else {
    console.warn("WARNING: CLIENT_URL is not defined in .env");
}
app.all('/api/auth/{*any}', toNodeHandler(auth));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.get("/", (req: Request, res: Response) => {
    res.json({
        message: "Node.js + TypeScript backend running!"
    });
});

const PORT: number = Number(ENV_VARS.PORT);

app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});