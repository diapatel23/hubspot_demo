export interface CreateHubSpotAssociationParams {
    sourceId: string;
    targetId: string;
    type: string; // e.g., "contact_to_company"
    modelType: "companies" | "contacts" | "deals"
  }