import { sourceApi, targetApi } from "../../config/axios.config";
import {
  apiPathMap,
  associationMap,
  associationTypeMap,
  mapDBToTarget,
  mapSourceToDB,
  modelMap,
  SyncStatus,
  SyncType,
} from "../../constants/syncConstant";

// -------------------------
// 1️⃣ Sync from Source → DB
// -------------------------
export const syncFromSourceToDB = async (type: SyncType) => {
  const model = modelMap[type];
  const apiPath = apiPathMap[type].sourceList;

  let after: string | undefined = undefined;
  let totalCount = 0;

  do {
    const associationParams = associationMap[type]?.join(",");

    const response: any = await sourceApi.get(apiPath, {
      params: {
        limit: 100,
        after,
        associations: associationParams,
      },
    });

    const items = response.data.results || [];
    if (!items.length) break;

    for (const item of items) {
      const filter =
        type === "contacts"
          ? {
              $or: [{ source_id: item.id }, { email: item?.properties?.email }],
            }
          : { source_id: item.id };

      await model.findOneAndUpdate(
        filter,
        {
          $set: mapSourceToDB[type](item),
          $setOnInsert: { status: SyncStatus.IN_PROGRESS },
        },
        {
          upsert: true,
          new: true,
        }
      );

      // -------------------------
      // Handle Associations
      // -------------------------
      if (
        type !== "contacts" &&
        item.associations &&
        Object.keys(item.associations).length
      ) {
        await handleDBAssociations(item.id, item.associations, type);
      }
    }

    totalCount += items.length;
    after = response.data.paging?.next?.after;
  } while (after);

  if (!totalCount) {
    return { message: "No items found in source", count: 0 };
  }

  return {
    message: "Synced from source to DB",
    count: totalCount,
  };
};

// -------------------------
// 2️⃣ Sync from DB → HubSpot
// -------------------------
export const syncFromDBToTarget = async (type: SyncType) => {
  const model = modelMap[type];
  const paths = apiPathMap[type];
  const DB_BATCH_SIZE = 100;
  let createdCount = 0;
  let updatedCount = 0;
  let lastId: any = null;

  while (true) {
    // -------------------------
    // 1️⃣ Fetch DB batch
    // -------------------------
    const query = lastId ? { _id: { $gt: lastId } } : {};
    const dbItems = await model
      .find(query)
      .sort({ _id: 1 })
      .limit(DB_BATCH_SIZE);

    if (!dbItems.length) break;

    const sourceIds = dbItems.map((i: any) => i.source_id);

    // -------------------------
    // 2️⃣ Batch search in HubSpot
    // -------------------------
    const existingMap = await batchSearchInHubSpot(type, sourceIds);

    const createItems: any[] = [];
    const updateItems: any[] = [];

    for (const item of dbItems) {
      const existing = existingMap.get(item.source_id);
      if (existing) {
        updateItems.push({
          hubspotId: existing.id,
          item,
        });
      } else {
        createItems.push(item);
      }
    }

    // -------------------------
    // 3️⃣ Batch CREATE
    // -------------------------
    if (createItems.length) {
      const inputs = [];

      for (const item of createItems) {
        const base = mapDBToTarget[type](item);
        const associations = await buildAssociations(type, item);
        inputs.push({
          properties: base.properties,
          ...(associations ? { associations } : {}),
        });
      }

      const res = await targetApi.post(paths.batchCreate, { inputs });

      for (const result of res.data.results) {
        const sourceId = result.properties?.source_id;
        if (!sourceId) continue;

        const dbItem = dbItems.find((i: any) => i.source_id === sourceId);

        if (dbItem) {
          dbItem.target_id = result.id;
          dbItem.status = SyncStatus.SUCCESS;
          await dbItem.save();
          createdCount++;
        }
      }
    }

    // -------------------------
    // 4️⃣ Batch UPDATE
    // -------------------------
    if (updateItems.length) {
      const inputs = [];
      for (const { hubspotId, item } of updateItems) {
        const base = await mapDBToTarget[type](item);
        const associations = await buildAssociations(type, item);
        inputs.push({
          id: hubspotId,
          properties: base.properties,
          ...(associations ? { associations } : {}),
        });
      }
      const res = await targetApi.post(paths.batchUpdate, { inputs });
      for (const { hubspotId, item } of updateItems) {
        item.target_id = hubspotId;
        item.status = SyncStatus.SUCCESS;
        await item.save();
        updatedCount++;
      }
    }
    lastId = dbItems[dbItems.length - 1]._id;
  }

  return {
    message: "Synced from DB to HubSpot (batch search/create/update)",
    created: createdCount,
    updated: updatedCount,
    total: createdCount + updatedCount,
  };
};



// -------------------------
// Builds HubSpot association payload based on sync type
// -------------------------
const buildAssociations = async (type: SyncType, item: any) => {
  const associations: any[] = [];
  const relatedTypes = associationMap[type] as SyncType[];

  if (!relatedTypes) return associations;

  for (const relatedType of relatedTypes) {
    const relatedIds = item[relatedType];
    if (!Array.isArray(relatedIds) || !relatedIds.length) continue;

    const relatedModel = modelMap[relatedType];

    const relatedRecords = await relatedModel.find({
      _id: { $in: relatedIds },
      target_id: { $exists: true },
    });

    for (const record of relatedRecords) {
      associations.push({
        to: { id: record.target_id },
        types: [
          {
            associationCategory: "HUBSPOT_DEFINED",
            associationTypeId: getAssociationTypeId(type, relatedType),
          },
        ],
      });
    }
  }

  return associations;
};


// -------------------------
// Returns the HubSpot associationTypeId for linking two object types
// -------------------------
const getAssociationTypeId = (from: SyncType, to: string): number => {
  const key = `${from}-${to}`;
  return associationTypeMap[key];
};


/**
 * Batch search HubSpot objects by source_id
 * Uses IN operator for optimal performance
 */
export const batchSearchInHubSpot = async (
  type: SyncType,
  sourceIds: string[]
): Promise<Map<string, { id: string }>> => {
  const resultMap = new Map<string, { id: string }>();
  const paths = apiPathMap[type];
  const response = await targetApi.post(paths.search, {
    filterGroups: [
      {
        filters: [
          {
            propertyName: "source_id",
            operator: "IN",
            values: sourceIds,
          },
        ],
      },
    ],
    properties: ["source_id"],
    limit: sourceIds.length,
  });

  for (const item of response?.data?.results ?? []) {
    const sourceId = item?.properties?.source_id;
    if (sourceId) {
      resultMap.set(sourceId, { id: item.id });
    }
  }

  return resultMap;
};


/**
 * Handle Associations
 */
export const handleDBAssociations = async (
  sourceId: string,
  associations: any,
  sourceType: SyncType
) => {
  /**
   * STEP 1: Ensure SOURCE exists in DB + HubSpot
   */
  let sourceRecord = await getDBRecord(sourceType, sourceId);

  if (!sourceRecord) {
    skip("Source record not found in DB", { sourceType, sourceId });
    return;
  }

  /**
   * STEP 2: Handle TARGET associations
   */
  const targetTypes = Object.keys(associations) as SyncType[];

  for (const targetType of targetTypes) {
    const results = associations[targetType]?.results ?? [];

    for (const assoc of results) {
      const targetSourceId = assoc.id;

      let targetRecord = await getDBRecord(targetType, targetSourceId);

      /**
       * CASE 1: Target NOT in DB
       */
      if (!targetRecord) {
        skip(" ⚠️ Target missing in DB ", { targetType, targetSourceId });
        continue;
      }

      /**
       * STEP 2: Create DB association
       */
      await createDBAssociation({
        fromObjectType: sourceType,
        toObjectType: targetType,
        sourceId: sourceRecord._id,
        targetId: targetRecord._id,
      });
    }
  }
};


/**
 * Use case:
 * Fetch a record from DB by `source_id` to validate existence before associations.
 */
const getDBRecord = async (type: SyncType, sourceId: string) => {
  const model = modelMap[type];
  return model.findOne({ source_id: sourceId });
};


/**
 * Use case:
 * Centralized logging for skipped association scenarios.
 */
const skip = (reason: string, meta?: any) => {
  console.log(`⏭️ SKIPPED: ${reason}`, meta ?? "");
};


/**
 * Use case:
 * Create a local DB association between two existing records.
 */
export const createDBAssociation = async ({
  fromObjectType,
  toObjectType,
  sourceId,
  targetId,
}: {
  fromObjectType: SyncType;
  toObjectType: SyncType;
  sourceId: string;
  targetId: string;
}) => {
  const fromModel = modelMap[fromObjectType];
  if (!fromModel) {
    skip(" Model not found: ", { fromObjectType });
    return;
  }
  await fromModel.updateOne(
    { _id: sourceId },
    {
      $addToSet: {
        [toObjectType]: targetId,
      },
    }
  );
  skip(" DB association created: ", { fromObjectType });
};



/**
 * Use case:
 * 1️⃣ Converts source dealstage IDs to target dealstage IDs by matching stage labels.
 * 2️⃣ Used during deal sync to ensure correct dealstage is sent to HubSpot .
 */
export const buildDealStageMapping = async () => {
  const sourceRes = await sourceApi.get('/crm/v3/pipelines/deals');
  const targetRes = await targetApi.get('/crm/v3/pipelines/deals')

  const sourcePipelines = sourceRes.data.results;
  const targetPipelines = targetRes.data.results;

  const targetStageByLabel = new Map<string, string>();

  for (const pipeline of targetPipelines) {
    for (const stage of pipeline.stages || []) {
      targetStageByLabel.set(
        stage.label.trim().toLowerCase(),
        stage.id
      );
    }
  }

  const stageMapping: Record<string, string> = {};

  for (const pipeline of sourcePipelines) {
    for (const stage of pipeline.stages || []) {
      const normalizedLabel = stage.label.trim().toLowerCase();
      const targetStageId = targetStageByLabel.get(normalizedLabel);

      if (targetStageId) {
        stageMapping[stage.id] = targetStageId;
      }
    }
  }

  return stageMapping;
};


/**
 * Use case:
 * Returns mapped target dealstage ID for a given source dealstage ID.
 */
export const getMappedDealStage = async (sourceStageId?: string) => {
  if (!sourceStageId) return sourceStageId;

  const dealStageMap = await buildDealStageMapping();

  return dealStageMap[sourceStageId] ?? sourceStageId;
};