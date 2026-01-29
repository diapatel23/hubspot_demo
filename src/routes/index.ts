import { Router } from "express";

import contactRoutes from "../modules/contacts/routes";
import companyRoutes from "../modules/companies/routes";
import dealRoutes from "../modules/deal/routes"
import syncRoutes from "../modules/sync/routes"
import csvToHubspot from "../modules/csv-to-hubspot/routes"

const router = Router();

// Register all module routes
router.use("/sync", syncRoutes);
router.use("/contacts", contactRoutes);
router.use("/companies", companyRoutes);
router.use("/deals", dealRoutes);
router.use("/sync-csvtohubspot", csvToHubspot);

export default router;
