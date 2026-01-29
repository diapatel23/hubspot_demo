import { Router } from "express";
import { syncContactsController } from "./controller";

const router = Router();

router.post("/sync", syncContactsController);

export default router;
