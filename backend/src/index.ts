import express, { Request, Response } from "express";
import ENV_VARS from "./config/env.config.js";
import { toNodeHandler } from "better-auth/node";
import { auth } from "./lib/auth.js";

const app = express();
app.all('/api/auth/{*any}', toNodeHandler(auth));
app.use(express.json());

app.get("/", (req: Request, res: Response) => {
    res.json({
        message: "Node.js + TypeScript backend running!"
    });
});

const PORT: number = Number(ENV_VARS.PORT);

app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});