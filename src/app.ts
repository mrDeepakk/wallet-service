import express from "express";
import walletRoutes from "./routes/wallet.routes";
import { errorHandler } from "./middleware/error.middleware";


const app = express();

app.use(express.json());
app.use("/wallet", walletRoutes);

app.use(errorHandler);

export default app;
