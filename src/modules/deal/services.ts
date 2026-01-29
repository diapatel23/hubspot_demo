
import { AnyBulkWriteOperation } from "mongoose";
import { sourceApi, targetApi } from "../../config/axios.config";
import { SyncStatus } from "./interface";
import dealModel from "../../models/deal.model";

/**
 * 1️⃣ Get all deals from SOURCE account
 *    and create/update them in DB
 */
export const syncDealsFromSourceToDB = async () => {
  const response = await sourceApi.get("/crm/v3/objects/deals",{
    params:{
        limit: 100
    }
  });

  const deals = response.data.results;

  if (!deals.length) {
    return { message: "No deals found in source", count: 0 };
  }

  const bulkOps: AnyBulkWriteOperation<any>[] = deals.map((deal: any) => ({
    updateOne: {
      filter: { source_deal_id: deal.id },
      update: {
        $set: {
          dealname: deal.properties.dealname,
          amount: Number(deal.properties.amount),
          pipeline: deal.properties.pipeline,
          closedate: deal.properties.closedate,
        },
        $setOnInsert: {
          source_deal_id: deal.id,
          status: SyncStatus.IN_PROGRESS,
        },
      },
      upsert: true,
    },
  }));
  

  await dealModel.bulkWrite(bulkOps);

  return {
    message: "Deals synced from source to DB",
    count: deals.length,
  };
};

/**
 * 2️⃣ Get all deals from DB
 *    and create them in TARGET account
 */
export const syncDealsFromDBToTarget = async () => {
  const deals = await dealModel.find({
    target_deal_id: { $exists: false },
  });

  if (!deals.length) {
    return { message: "No deals to sync", count: 0 };
  }

  const inputs = deals.map((deal) => ({
    properties: {
      dealname: deal.dealname,
      amount: deal.amount,
      pipeline: deal.pipeline,
      closedate: deal.closedate,
    },
  }));

  try {
    const response = await targetApi.post(
      "/crm/v3/objects/deals/batch/create",
      { inputs }
    );

    const idMap = new Map<string, string>();

    response.data.results.forEach((item: any, index: number) => {
      idMap.set(deals[index]._id.toString(), item.id);
    });

    const bulkOps: AnyBulkWriteOperation<any>[] = deals.map((deal) => {
      const targetId = idMap.get(deal._id.toString());

      return {
        updateOne: {
          filter: { _id: deal._id },
          update: {
            $set: {
              target_deal_id: targetId,
              status: targetId ? SyncStatus.SUCCESS : SyncStatus.FAILED,
            },
          },
        },
      };
    });

    await dealModel.bulkWrite(bulkOps);

    return {
      message: "Deals synced from DB to target",
      count: deals.length,
    };
  } catch (error) {
    await dealModel.updateMany(
      { _id: { $in: deals.map((d) => d._id) } },
      { status: SyncStatus.FAILED }
    );
    throw error;
  }
};
