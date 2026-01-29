import { Router } from "express";
import { syncDealsController } from "./controller";

const router = Router();

router.post("/sync", syncDealsController);

export default router;
