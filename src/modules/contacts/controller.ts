import { Request, Response } from "express";
import { syncContactsFromDBToTarget, syncContactsFromSourceToDB, syncContactsToCompaniesAssociations } from "./services";
import { errorResponse, successResponse } from "../../utils/apiResponse";


export const syncContactsController = async (
  req: Request,
  res: Response
) => {
  try {
    const sourceResult = await syncContactsFromSourceToDB();
    const targetResult = await syncContactsFromDBToTarget();
    const associationResult = await syncContactsToCompaniesAssociations();

    return successResponse(res, {
      message: "Full contact sync completed",
      data: {
        source: sourceResult,
        target: targetResult,
      },
    });
  } catch (error: any) {
    return errorResponse(res, {
      message: error.message || "Contact sync failed",
    });
  }
};
