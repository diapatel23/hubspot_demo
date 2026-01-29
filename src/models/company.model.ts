import { Schema, model, Document } from "mongoose";
import { ICompany, SyncStatus } from "../modules/companies/interface";

export interface CompanyDocument extends ICompany, Document {}

const CompanySchema = new Schema<CompanyDocument>(
  {
    name: { type: String, trim: true,required: true, },
    domain: { type: String, trim: true },

    source_id: { type: String },
    target_id: { type: String },

    status: {
      type: String,
      enum: Object.values(SyncStatus),
      default: SyncStatus.IN_PROGRESS,
    },
    contacts: [{
      type: Schema.Types.ObjectId,
      ref: "Contact",
      index: true,
    }]
  },
  {
    timestamps: true,
  }
);

export default model<CompanyDocument>("Company", CompanySchema);
