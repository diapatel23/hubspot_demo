import { Schema, model, Document, Types } from "mongoose";

export type SyncStatus = "in_progress" | "success" | "failed";

export interface IContact extends Document {
  email: string;
  first_name?: string;
  last_name?: string;
  job_title?: string;
  phone_number?: string;
  source_id?: string;
  target_id?: string;
  status: SyncStatus;
}

const ContactSchema = new Schema<IContact>(
  {
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    first_name: String,
    last_name: String,

    source_id: {
      type: String,
      index: true,
    },
    target_id: {
      type: String,
      index: true,
    },
    status: {
      type: String,
      enum: ["in_progress", "success", "failed"],
      default: "in_progress",
    }
  },
  { timestamps: true }
);

export default model<IContact>("Contact", ContactSchema);
