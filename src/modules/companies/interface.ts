import { Types } from "mongoose";

export enum SyncStatus {
    IN_PROGRESS = "in_progress",
    SUCCESS = "success",
    FAILED = "failed",
  }
  
  export interface ICompany {
    name: string;
    domain?: string;
    source_id?: string;
    target_id?: string;
    status?: SyncStatus;
    contacts?: Types.ObjectId;
  }
  