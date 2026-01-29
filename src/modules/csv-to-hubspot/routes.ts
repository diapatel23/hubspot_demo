import { Router } from "express";
import { CsvToHubSpotController } from "./contoller";

const router = Router();

router.post("/", CsvToHubSpotController );

export default router;
