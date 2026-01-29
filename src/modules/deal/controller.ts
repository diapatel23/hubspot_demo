import { Request, Response } from "express";
import { syncDealsFromDBToTarget, syncDealsFromSourceToDB } from "./services";
import { errorResponse, successResponse } from "../../utils/apiResponse";

export const syncDealsController = async (
  req: Request,
  res: Response
) => {
  try {
    const sourceResult = await syncDealsFromSourceToDB();
    const targetResult = await syncDealsFromDBToTarget();

    return successResponse(res, {
      message: "Full deal sync completed",
      data: {
        source: sourceResult,
        target: targetResult,
      },
    });
  } catch (error: any) {
    return errorResponse(res, {
      message: error.message || "Deal sync failed",
    });
  }
};
