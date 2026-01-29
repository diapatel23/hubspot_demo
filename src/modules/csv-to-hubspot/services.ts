import path from "path";
import fs from "fs";
import { parse } from "csv-parse";
import {
  CSV_TO_HUBSPOT_MAPPING,
  dealStageMap,
  HUBSPOT_DATE_FIELDS,
} from "../../constants/csvtohubspotConstant";
import { targetApi } from "../../config/axios.config";


interface CsvSyncStats {
  totalCsvRows: number;
  batchesProcessed: number;
  dealsCreated: number;
  dealsUpdated: number;
  contactsCreatedGuest1: number; 
  contactsCreatedGuest2: number;
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export const syncCsvToHubSpot = async (): Promise<CsvSyncStats> => {
  return new Promise((resolve, reject) => {
    const csvPath = path.join(process.cwd(), "data/csv/vikingRecord.csv");
    const BATCH_SIZE = 100;
    const csvData: any[] = [];

    const stats: CsvSyncStats = {
      totalCsvRows: 0,
      batchesProcessed: 0,
      dealsCreated: 0,
      dealsUpdated: 0,
      contactsCreatedGuest1: 0,
      contactsCreatedGuest2: 0,
    };

    fs.createReadStream(csvPath)
      .pipe(parse({ columns: true, skip_empty_lines: true }))
      .on("data", (row) => csvData.push(row))
      .on("end", async () => {
        try {
          stats.totalCsvRows = csvData.length;

          for (let i = 0; i < csvData.length; i += BATCH_SIZE) {
            const batch = csvData.slice(i, i + BATCH_SIZE);
            stats.batchesProcessed++;

            const dealResult = await createOrUpdateDealsBatch(batch);
            if (!dealResult) continue;

            stats.dealsCreated += dealResult.created;
            stats.dealsUpdated += dealResult.updated;

            await sleep(10000);

            const contact1 = await createOrUpdateContactsBatch(
              batch,
              CSV_TO_HUBSPOT_MAPPING.guest1,
              dealResult.dealMap
            );
            if(contact1) stats.contactsCreatedGuest1 += contact1;

            await sleep(11000);

            const contact2 = await createOrUpdateContactsBatch(
              batch, 
              CSV_TO_HUBSPOT_MAPPING.guest2,
              dealResult.dealMap
            );
            if(contact2) stats.contactsCreatedGuest2 += contact2;
          }

          resolve(stats);
        } catch (err) {
          reject(err);
        }
      })
      .on("error", reject);
  });
};

const mapCsvRowToHubSpotProps = (row: any, mapping: any) => {
  const properties: Record<string, any> = {};

  for (const [csvKey, hubspotKeys] of Object.entries(mapping)) {
    let value;

    const isComposite = csvKey.includes("+") || csvKey.includes(" - ");
    if (isComposite) {
      const keys = csvKey.split(/\s*\+\s*|\s*-\s*/);
      let res = [];
      for (const key of keys) {
        res.push(row[key.trim()]);
      }
      value = res.length > 0 ? res.join(" ") : undefined;
    } else {
      value = row[csvKey];
    }

    const keys = Array.isArray(hubspotKeys) ? hubspotKeys : [hubspotKeys];
    for (const key of keys) {
      let finalValue = value;
      if (!isComposite && HUBSPOT_DATE_FIELDS.has(key)) {
        finalValue = toHubSpotDate(value);
      }
      if (
        (key === "guest_2_phone" || key === "phone") &&
        typeof finalValue === "string"
      ) {
        finalValue = finalValue.replace(/^\+/, "").trim();
      }
      if (key === "dealstage") {
        finalValue = dealStageMap[value];
      }
      properties[key] = finalValue;
    }
  }
  return { properties };
};

 const toHubSpotDate = (value?: string) => {
  if (!value) return undefined;
  const normalized =
    value.endsWith("Z") || value.includes("+") ? value : `${value}Z`;
  const date = new Date(normalized);
  return isNaN(date.getTime()) ? undefined : date.getTime();
};

const findDealsByDealIds = async (dealIds: string[]) => {
  if (!dealIds.length) return new Map();

  const res = await targetApi.post("/crm/v3/objects/deals/search", {
    filterGroups: [
      {
        filters: [
          {
            propertyName: "deal_id",
            operator: "IN",
            values: dealIds,
          },
        ],
      },   
    ],
    properties: ["deal_id"],
    limit: dealIds.length,
  });
  
  const map = new Map<string, any>();
  for (const deal of res.data.results || []) {
    const dealId = deal.properties?.deal_id; 
    if (dealId) {
      map.set(dealId, deal);
    } 
  }
  return map;
};

export const createOrUpdateDealsBatch = async (batch: any[]) => {
  let created = 0;
  let updated = 0;
  const dealInputs = batch
    .map((row) => {
      const payload = mapCsvRowToHubSpotProps(row, CSV_TO_HUBSPOT_MAPPING.deal);
      const dealId = payload.properties.deal_id;
      if (!dealId) return null;

      return {
        dealId,
        payload,
      };
    })
    .filter(Boolean) as { dealId: string; payload: any }[];

  if (!dealInputs.length) return;
  const dealMap = new Map<string, string>();
  const dealIdValues = dealInputs.map((d) => d.dealId);
  const existingDealsMap = await findDealsByDealIds(dealIdValues);

  const toCreate: any[] = [];
  const toUpdate: any[] = [];

  for (const { dealId, payload } of dealInputs) {
    const existing = existingDealsMap.get(dealId);

    if (existing) {
      toUpdate.push({
        id: existing.id,
        properties: payload.properties,
      });
      dealMap.set(dealId, existing.id);
    } else {
      toCreate.push(payload);
    }
  }

  if (toCreate.length) {
    const res = await targetApi.post("/crm/v3/objects/deals/batch/create", {
      inputs: toCreate,
    });
    created = res.data.results.length;
    for (const deal of res.data.results || []) {
      const csvDealId = deal.properties?.deal_id;
      if (!csvDealId) continue;
      dealMap.set(csvDealId, deal.id);
    }
    console.log('>>>>>>>>', `${toCreate.length} deal created`)
  }

  if (toUpdate.length) {
    await targetApi.post("/crm/v3/objects/deals/batch/update", {
      inputs: toUpdate,
    });
    updated = toUpdate.length;
    console.log('>>>>>>>>', `${toUpdate.length} deal updated`)
  }

  return { dealMap, created, updated };
};

const findContactsByEmail = async (emails: string[]) => {
  if (!emails.length) return new Map();

  const res = await targetApi.post("/crm/v3/objects/contacts/search", {
    filterGroups: [
      {
        filters: [
          {
            propertyName: "email",
            operator: "IN",
            values: emails,
          },
        ],
      },
    ],
    properties: ["email"],
    limit: emails.length,
  });

  const map = new Map<string, any>();
  for (const contact of res.data.results || []) {
    const email = contact.properties?.email;
    if (email) map.set(email, contact);
  }
  return map;
};

export const createOrUpdateContactsBatch = async (
  batch: any[],
  mapping: any, 
  dealMap: Map<string, any>
) => {
  const contactInputs = batch
    .map((row) => {
      const payload = mapCsvRowToHubSpotProps(row, mapping);
      let email = payload.properties.email;
      email = email.trim().toLowerCase();
      payload.properties.email = email;

      const dealKey = row["Booking Number"];
      const deal = dealMap.get(dealKey);
      if (!deal) return null;

      return {
        email,
        payload,
        dealId: deal,
      };
    })
    .filter(Boolean) as { email: string; payload: any; dealId: string }[];

  if (!contactInputs.length) return;

  const emails = contactInputs.map((c) => c.email);
  const existingContactsMap = await findContactsByEmail(emails);

  const batchEmailUsed = new Set<string>();

  const toCreate: any[] = [];

  for (const { email, payload, dealId } of contactInputs) {
    const existsInHubSpot = existingContactsMap.get(email);
    const existsInBatch = batchEmailUsed.has(email);

    const shouldNullifyEmail = existsInHubSpot || existsInBatch;

    const properties = shouldNullifyEmail
      ? {
          ...payload.properties,
          email: null,
          original_email: email,
        }
      : payload.properties;

    if (email) {
      batchEmailUsed.add(email);
    }

    toCreate.push({
      properties,
      associations: [
        {
          to: { id: dealId },
          types: [
            {
              associationCategory: "HUBSPOT_DEFINED",
              associationTypeId: 4,
            },
          ],
        },
      ],
    });
  }

  if (!toCreate.length) return;
  await targetApi.post("/crm/v3/objects/contacts/batch/create", {
    inputs: toCreate,
  });
  console.log('>>>>>>>>', `${toCreate.length} contact created`)
  return toCreate.length;
};
