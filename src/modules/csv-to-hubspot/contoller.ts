import { Request, Response } from "express";
import { successResponse, errorResponse } from "../../utils/apiResponse";
import { syncCsvToHubSpot } from "./services";

export const CsvToHubSpotController = async (req: Request, res: Response) => {
  try {
    const stats = await syncCsvToHubSpot();

    return successResponse(res, {
      message: "CSV sync completed successfully",
      data: stats,
    });
  } catch (error: any) {
    return errorResponse(res, {
      message: error.message || "CSV sync failed",
    });
  }
};
