import contactModel from "../../models/contact.model";
import { sourceApi, targetApi } from "../../config/axios.config";
import companyModel from "../../models/company.model";
import { createBatchAssociations, getBatchAssociations } from "../associations/services";


enum SyncStatus {
  IN_PROGRESS = "in_progress",
  SUCCESS = "success",
  FAILED = "failed",
}


/**
 * 1️⃣ Get all contacts from SOURCE account
 *    and create/update them in DB
 */
export const syncContactsFromSourceToDB = async () => {
  const response = await sourceApi.get("/crm/v3/objects/contacts", {
    params: {
      limit: 100,
      properties: [
        "email",
        "firstname",
        "lastname",
      ],
    },
  });

  const contacts = response.data.results;

  for (const contact of contacts) {
    const props = contact.properties;
  
    if (!props.email) continue;
  
    await contactModel.findOneAndUpdate(
      { email: props.email },
      {
        $set: {
          first_name: props.firstname,
          last_name: props.lastname,
          source_id: contact.id,
        },
        $setOnInsert: {
          email: props.email,
          status: "in_progress",
        },
      },
      {
        upsert: true,
        new: true,
      }
    );
  }

  return {
    message: "Contacts synced from source to database",
    count: contacts.length,
  };
};


/**
 * 2️⃣ Get all contacts from DB
 *    and create them in TARGET account
 */
export const syncContactsFromDBToTarget = async () => {

  const contacts = await contactModel.find({
    target_contact_id: { $exists: false },
  });

  if (!contacts.length) {
    return {
      message: "No contacts to sync",
      count: 0,
    };
  }

  const inputs = contacts.map((contact) => ({
    properties: {
      email: contact.email,
      firstname: contact.first_name,
      lastname: contact.last_name,
    },
  }));

  try {
    const response = await targetApi.post(
      "/crm/v3/objects/contacts/batch/create",
      { inputs }
    );

    const emailToTargetId = new Map<string, string>();

    response.data.results.forEach((item: any) => {
      emailToTargetId.set(item.properties.email, item.id);
    });
    
    const bulkOps = contacts.map((contact) => {
      const targetId = emailToTargetId.get(contact.email);

      return {
        updateOne: {
          filter: { _id: contact._id },
          update: {
            $set: targetId
              ? {
                  target_contact_id: targetId,
                  status: SyncStatus.SUCCESS,
                }
              : {
                  status: SyncStatus.FAILED,
                },
          },
        },
      };
    });

    await contactModel.bulkWrite(bulkOps);

    return {
      message: "Contacts synced to target using HubSpot bulk create",
      count: contacts.length,
    };
  } catch (error) {
    await contactModel.updateMany(
      { _id: { $in: contacts.map((c) => c._id) } },
      { status: SyncStatus.FAILED }
    );

    throw error;
  }
};


/**
 *  Sync contacts → companies associations 
 */
export const syncContactsToCompaniesAssociations = async () => {
  
  const contacts = await contactModel.find({
    source_id: { $exists: true },
    target_contact_id: { $exists: true },
  });

  if (!contacts.length) {
    return { message: "No contacts found", count: 0 };
  }

  const companies = await companyModel.find({
    source_id: { $exists: true },
    target_company_id: { $exists: true },
  });

  const companiesMap = new Map(companies.map((c) => [c.source_id, c.target_id]));

  if (!companiesMap.size) {
    return { message: "No companies found", count: 0 };
  }

  const sourceAssociations = await getBatchAssociations({
    objectType: "contacts",
    toObjectType: "companies",
    objectIds: contacts
      .map(c => c.source_id)
      .filter((id): id is string => Boolean(id)),
  });
  
  console.log("🚀 ~ syncContactsToCompaniesAssociations ~ sourceAssociations:", sourceAssociations)
  
  return;

  if (!sourceAssociations.length) {
    return { message: "No associations found in source", count: 0 };
  }

  const associationInputs = sourceAssociations
    .map((assoc) => {
      const contact = contacts.find((c) => c.source_id === assoc.fromId);
      const targetCompanyId = companiesMap.get(assoc.toObjectId);
      if (!contact || !targetCompanyId) return null;
      return { fromId: contact.target_id, toId: targetCompanyId, type: "company_to_contact" };
    })
    .filter(Boolean) as { fromId: string; toId: string; type?: string }[];

  if (!associationInputs.length) {
    return { message: "No associations to create", count: 0 };
  }

  return await createBatchAssociations({
    fromObjectType: "contacts",
    toObjectType: "companies",
    associations: associationInputs,
  });
};