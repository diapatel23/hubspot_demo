
import { AnyBulkWriteOperation } from "mongoose";
import { sourceApi, targetApi } from "../../config/axios.config";
import { SyncStatus } from "./interface";
import companyModel from "../../models/company.model";

/**
 * 1️⃣ Get all companies from SOURCE account
 *    and create/update them in DB
 */
export const syncCompaniesFromSourceToDB = async () => {
  const response = await sourceApi.get("/crm/v3/objects/companies",{
    params:{
      limit: 100
    }
  });

  const companies = response.data.results;
  if (!companies.length) {
    return { message: "No companies found in source", count: 0 };
  }

  const bulkOps: AnyBulkWriteOperation<any>[] = companies.map(
    (company: any) => ({
      updateOne: {
        filter: { source_company_id: company.id },
        update: {
          $set: {
            name: company.properties.name,
            domain: company.properties.domain,
            source_company_id: company.id,
          },
          $setOnInsert: {
            status: SyncStatus.IN_PROGRESS,
          },
        },
        upsert: true,
      },
    })
  );
  
  await companyModel.bulkWrite(bulkOps);
  
  return {
    message: "Companies synced from source to DB",
    count: companies.length,
  };
};

/**
 * 2️⃣ Get all companies from DB
 *    and create them in TARGET account
 */
export const syncCompaniesFromDBToTarget = async () => {
  const companies = await companyModel.find({
    target_company_id: { $exists: false },
  });

  if (!companies.length) {
    return { message: "No companies to sync", count: 0 };
  }

  const inputs = companies.map((company) => ({
    properties: {
      name: company.name,
      domain: company.domain,
    },
  }));

  try {
    const response = await targetApi.post(
      "/crm/v3/objects/companies/batch/create",
      { inputs }
    );

    const idMap = new Map<string, string>();

    response.data.results.forEach((item: any, index: number) => {
      idMap.set(companies[index]._id.toString(), item.id);
    });

    const bulkOps: AnyBulkWriteOperation<any>[] = companies.map(
      (company) => {
        const targetId = idMap.get(company._id.toString());

        return {
          updateOne: {
            filter: { _id: company._id },
            update: {
              $set: {
                target_company_id: targetId,
                status: targetId
                  ? SyncStatus.SUCCESS
                  : SyncStatus.FAILED,
              },
            },
          },
        };
      }
    );

    await companyModel.bulkWrite(bulkOps);

    return {
      message: "Companies synced from DB to target",
      count: companies.length,
    };
  } catch (error) {
    await companyModel.updateMany(
      { _id: { $in: companies.map((c) => c._id) } },
      { status: SyncStatus.FAILED }
    );

    throw error;
  }
};
