export interface IContact {
    email: string;
    first_name: string;
    last_name?: string;
    source_contact_id?: string;
    target_contact_id?: string;
    status: "in_progress" | "success" | "failed"
  }
  