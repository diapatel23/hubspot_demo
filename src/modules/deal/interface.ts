import { Types } from "mongoose";

export enum SyncStatus {
    IN_PROGRESS = "in_progress",
    SUCCESS = "success",
    FAILED = "failed",
  }
  
  export interface IDeal {
    name?: string;
    stage?: string;
    amount?: number;
    closedate?: string;
    source_id?: string;
    target_id?: string;
    status?: SyncStatus;
    companies?: Types.ObjectId;
    contacts?: Types.ObjectId;
  }
  