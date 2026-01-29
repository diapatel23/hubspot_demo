import { Router } from "express";
import { syncCompaniesController } from "./controller";

const router = Router();

router.post("/sync", syncCompaniesController);

export default router;
