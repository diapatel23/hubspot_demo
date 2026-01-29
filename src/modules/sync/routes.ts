import { Router } from "express";
import { syncController } from "./controller";

const router = Router();

router.post("/", syncController);

export default router;
