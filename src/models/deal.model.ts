import { Schema, model, Document } from "mongoose";
import { IDeal } from "../modules/deal/interface";
import { SyncStatus } from "../modules/companies/interface";

export interface DealDocument extends IDeal, Document {}

const DealSchema = new Schema<DealDocument>(
  {
    name: { type: String, trim: true },
    stage: { type: String, trim: true },
    amount: { type: Number },
    closedate: { type: String },

    source_id: { type: String },
    target_id: { type: String },

    status: {
      type: String,
      enum: Object.values(SyncStatus),
      default: SyncStatus.IN_PROGRESS,
    },
    companies: [{
      type: Schema.Types.ObjectId,
      ref: "Company",
      index: true,
    }],
    contacts: [{
      type: Schema.Types.ObjectId,
      ref: "Contact",
      index: true,
    }],
  },
  {
    timestamps: true,
  }
);

export default model<DealDocument>("Deal", DealSchema);
