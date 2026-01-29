import { Request, Response } from "express";
import { syncCompaniesFromDBToTarget, syncCompaniesFromSourceToDB } from "./services";
import { errorResponse, successResponse } from "../../utils/apiResponse";

export const syncCompaniesController = async (
  req: Request,
  res: Response
) => {
  try {
    const sourceResult = await syncCompaniesFromSourceToDB();
    const targetResult = await syncCompaniesFromDBToTarget();

    return successResponse(res, {
      message: "Full company sync completed",
      data: {
        source: sourceResult,
        target: targetResult,
      },
    });
  } catch (error: any) {
    return errorResponse(res, {
      message: error.message || "Company sync failed",
    });
  }
};
