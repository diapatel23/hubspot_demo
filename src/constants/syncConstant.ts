import companyModel from "../models/company.model";
import contactModel from "../models/contact.model";
import dealModel from "../models/deal.model";
import { getMappedDealStage } from "../modules/sync/services";

export const SYNC_TYPES = ["companies", "contacts", "deals"] as const;

export type SyncType = (typeof SYNC_TYPES)[number];

export enum SyncStatus {
  IN_PROGRESS = "in_progress",
  SUCCESS = "success",
  FAILED = "failed",
}

export const modelMap: Record<SyncType, any> = {
  companies: companyModel,
  contacts: contactModel,
  deals: dealModel,
};

export const apiPathMap: Record<
  SyncType,
  {
    sourceList: string;
    search: string;
    create: string;
    update: (id: string) => string;
    batchCreate: string;
    batchUpdate: string;
  }
> = {
  companies: {
    sourceList: "/crm/v3/objects/companies",
    search: "/crm/v3/objects/companies/search",
    create: "/crm/v3/objects/companies",
    update: (id) => `/crm/v3/objects/companies/${id}`,
    batchCreate: "/crm/v3/objects/companies/batch/create",
    batchUpdate: "/crm/v3/objects/companies/batch/update",
  },

  contacts: {
    sourceList: "/crm/v3/objects/contacts",
    search: "/crm/v3/objects/contacts/search",
    create: "/crm/v3/objects/contacts",
    update: (id) => `/crm/v3/objects/contacts/${id}`,
    batchCreate: "/crm/v3/objects/contacts/batch/create",
    batchUpdate: "/crm/v3/objects/contacts/batch/update",
  },

  deals: {
    sourceList: "/crm/v3/objects/deals",
    search: "/crm/v3/objects/deals/search",
    create: "/crm/v3/objects/deals",
    update: (id) => `/crm/v3/objects/deals/${id}`,
    batchCreate: "/crm/v3/objects/deals/batch/create",
    batchUpdate: "/crm/v3/objects/deals/batch/update",
  },
};

export const mapSourceToDB: Record<
  SyncType,
  (item: any) => Record<string, any>
> = {
  companies: (c) => ({
    name: c.properties.name,
    domain: c.properties.domain,
    source_id: c.id,
  }),
  contacts: (c) => ({
    email: c.properties.email,
    first_name: c.properties.firstname,
    last_name: c.properties.lastname,
    source_id: c.id,
  }),
  deals: (d) => ({
    name: d.properties.dealname,
    stage: d.properties.dealstage,
    closedate: d.properties.closedate,
    amount: d.properties.amount,
    source_id: d.id,
  }),
};

export const mapDBToTarget: Record<
  SyncType,
  (item: any) => Record<string, any>
> = {
  companies: (c) => ({
    properties: { name: c.name, domain: c.domain, source_id: c.source_id },
  }),
  contacts: (c) => ({
    properties: {
      email: c.email,
      firstname: c.first_name,
      lastname: c.last_name,
      source_id: c.source_id,
    },
  }),
  deals: async (d) => ({
    properties: {
      dealname: d.name,
      dealstage: dealStageMap[d.stage],
      closedate: d.closedate,
      amount: d.amount,
      source_id: d.source_id,
    },
  }),
};

export const associationMap: Record<SyncType, string[] | null> = {
  contacts: null,
  companies: ["contacts"],
  deals: ["contacts", "companies"],
};

export const associationTypeMap: Record<string, number> = {
  "companies-contacts": 280,
  "deals-contacts": 3,
  "deals-companies": 5,
};

const dealStageMap: Record<string, string> = {
  "1856454381": "qualifiedtobuy",
  "1856454382": "presentationscheduled",
  appointmentscheduled: "appointmentscheduled",
  decisionmakerboughtin: "decisionmakerboughtin",
  contractsent: "contractsent",
  closedwon: "closedwon",
  closedlost: "closedlost",
};
