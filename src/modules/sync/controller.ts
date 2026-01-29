import { Request, Response } from "express";
import { errorResponse, successResponse } from "../../utils/apiResponse";
import { SYNC_TYPES, SyncType } from "../../constants/syncConstant";
import { syncFromDBToTarget, syncFromSourceToDB } from "./services";

export const syncController = async (req: Request, res: Response) => {
  try {
    const type = req.body?.type as SyncType;
    if (!type || !SYNC_TYPES.includes(type)) {
      return errorResponse(res, { message: "Invalid or missing 'type'. Must be one of: companies, contacts, deals" });
    }
    const sourceResult = await syncFromSourceToDB(type);
    const targetResult = await syncFromDBToTarget(type);
    return successResponse(res, {
      message: `Full ${type} sync completed`,
      data: { source: sourceResult, target: targetResult },
    });
  } catch (error: any) {
    return errorResponse(res, { message: error.message || "Sync failed" });
  }
};
