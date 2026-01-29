import { targetApi, sourceApi } from "../../config/axios.config";


/**
 * Generic batch read associations from source HubSpot account
 */
export const getBatchAssociations = async ({
  objectType,
  toObjectType,
  objectIds,
}: {
  objectType: string; 
  toObjectType: string;
  objectIds: string[];
}) => {
  if (!objectIds.length) return [];

  const response = await sourceApi.post(
    `/crm/v4/associations/${objectType}/${toObjectType}/batch/read`,
    {
      inputs: objectIds.map((id) => ({ id })),
    }
  );
  console.log("🚀 ~ getBatchAssociations ~ response:", JSON.stringify(response.data.results))

  const allAssociations: { fromId: string; toObjectId: string }[] = [];
  console.log("🚀 ~ getBatchAssociations ~ allAssociations:", allAssociations)

  response.data.results.forEach((item: any) => {
    if (item.to && item.to.length) {
      allAssociations.push(
        ...item.to.map((assoc: any) => ({
          fromId: item.from.id,
          toObjectId: assoc.id,
        }))
      );
    }
  });

  return allAssociations;
};


/**
 * Generic batch create associations in target HubSpot account
 */
export const createBatchAssociations = async ({
  fromObjectType,
  toObjectType,
  associations,
}: {
  fromObjectType: string;
  toObjectType: string;
  associations: { fromId: string; toId: string; type?: string }[];
}) => {
  if (!associations.length) return { message: "No associations to create", count: 0 };

  const batchSize = 100;
  for (let i = 0; i < associations.length; i += batchSize) {
    const batchInputs = associations.slice(i, i + batchSize).map((assoc) => ({
      from: { id: assoc.fromId },
      to: { id: assoc.toId },
      type: assoc.type,
    }));

    await targetApi.post(
      `/crm/v4/associations/${fromObjectType}/${toObjectType}/batch/create`,
      { inputs: batchInputs }
    );
  }

  return { message: "Batch associations created", count: associations.length };
};


// export const handleAssociations = async (
//   sourceId: string,
//   associations: any,
//   sourceType: SyncType
// ) => {
//   console.log("🚀 handleAssociations | sourceType:", sourceType);

//   /**
//    * STEP 1: Ensure SOURCE exists in DB + HubSpot
//    */
//   let sourceRecord = await getDBRecord(sourceType, sourceId);

//   if (!sourceRecord) {
//     skip("Source record not found in DB", { sourceType, sourceId });
//     return;
//   }

//   // const sourceExistsInHubSpot = await existsInHubSpotSafe(
//   //   sourceType,
//   //   sourceRecord.target_id
//   // );

//   // if (!sourceExistsInHubSpot) {
//   //   skip(" Source missing in HubSpot", { sourceType, sourceId });

//   //   sourceRecord = await createSourceInHubSpot(
//   //     sourceType,
//   //     sourceRecord
//   //   );
//   // }

//   /**
//    * STEP 2: Handle TARGET associations
//    */
//   const targetTypes = Object.keys(associations) as SyncType[];

//   for (const targetType of targetTypes) {
//     const results = associations[targetType]?.results ?? [];

//     for (const assoc of results) {
//       const targetSourceId = assoc.id;

//       let targetRecord = await getDBRecord(
//         targetType,
//         targetSourceId
//       );

//       /**
//        * CASE 1: Target NOT in DB → fetch from HubSpot → create in DB
//        */
//       if (!targetRecord) {
//         skip(" ⚠️ Target missing in DB → fetching from HubSpot", { targetType, targetSourceId });

//         // const hubspotTarget = await getHubSpotRecord(
//         //   targetType,
//         //   targetSourceId
//         // );

//         // targetRecord = await createTargetInDB(
//         //   targetType,
//         //   hubspotTarget
//         // );
//       }

//       /**
//        * CASE 2: Target in DB but NOT in HubSpot → create in HubSpot
//        */
//       // const targetExistsInHubSpot = await existsInHubSpotSafe(
//       //   targetType,
//       //   targetRecord.target_id
//       // );

//       // if (!targetExistsInHubSpot) {
//       //   skip(" ⚠️ Target missing in HubSpot → creating", { targetType, targetSourceId });

//       //   targetRecord = await createTargetInHubSpot(
//       //     targetType,
//       //     targetRecord
//       //   );
//       // }

//       /**
//        * STEP 3: Create DB association
//        */
//       await createDBAssociation({
//         fromObjectType: sourceType,
//         toObjectType: targetType,
//         sourceId: sourceRecord._id,
//         targetId: targetRecord._id,
//       });

//       /**
//        * STEP 4: Create HubSpot association
//        */
//       // await createHubSpotAssociation({
//       //   fromObjectType: sourceType,
//       //   fromTargetId: sourceRecord.target_id,
//       //   toObjectType: targetType,
//       //   toTargetId: targetRecord.target_id,
//       // });

//       console.log("✅ Association created", {
//         from: `${sourceType}:${sourceRecord._id}`,
//         to: `${targetType}:${targetRecord._id}`,
//       });
//     }
//   }
// };




/**
 * Sync multiple associations from DB → HubSpot
 */
// export const syncAssociations = async ({ type }: { type: SyncType }) => {
//   const model = modelMap[type];
//   const targetTypes = associationMap[type];
//   const DB_BATCH_SIZE = 100;

//   if (!targetTypes || !targetTypes.length)
//     throw new Error(`No association mapping defined for type ${type}`);

//   let totalSynced = 0;
//   let lastId: any = null;

//   while (true) {
//     const query = lastId ? { _id: { $gt: lastId } } : {};
//     const dbItems = await model
//       .find(query)
//       .sort({ _id: 1 })
//       .limit(DB_BATCH_SIZE);
//     if (!dbItems.length) break;

//     const dbIdsWithTarget = dbItems
//       .filter((item: any) => item.source_id)
//       .map((item: any) => item.source_id);
//     if (!dbIdsWithTarget.length) {
//       lastId = dbItems[dbItems.length - 1]._id;
//       continue;
//     }

//     for (const toObjectType of targetTypes) {
//       const existingAssociations = await getBatchAssociations({
//         objectType: type,
//         toObjectType,
//         objectIds: dbIdsWithTarget,
//       });

//       if (!existingAssociations.length) continue;

//       // const dbAssocMap: Record<string, Set<string>> = {};
//       // dbItems.forEach((item:any) => {
//       //   const assocSet = new Set(
//       //     (item.associations?.[toObjectType] || []).map((id: string) => id.toString())
//       //   );
//       //   dbAssocMap[item.target_id] = assocSet;
//       // });

//       // const newAssociations: { fromId: string; toId: string }[] = [];
//       // const bulkOps: AnyBulkWriteOperation<any>[] = [];

//       // for (const assoc of existingAssociations) {
//       //   const fromId = assoc.fromId;
//       //   const toId = assoc.toObjectId;

//       //   if (!dbAssocMap[fromId]?.has(toId)) {
//       //     newAssociations.push({ fromId, toId });
//       //     bulkOps.push({
//       //       updateOne: {
//       //         filter: { target_id: fromId },
//       //         update: { $addToSet: { [`associations.${toObjectType}`]: toId } },
//       //       },
//       //     });
//       //     dbAssocMap[fromId]?.add(toId);
//       //   }
//       // }

//       // // Create associations in HubSpot if any
//       // if (newAssociations.length) {
//       //   await createBatchAssociations({
//       //     fromObjectType: type,
//       //     toObjectType,
//       //     associations: newAssociations,
//       //   });
//       // }

//       // if (bulkOps.length) {
//       //   await model.bulkWrite(bulkOps);
//       // }

//       // totalSynced += newAssociations.length;
//     }

//     lastId = dbItems[dbItems.length - 1]._id;
//   }

//   return {
//     message: "Associations synced from DB to HubSpot",
//     count: totalSynced,
//   };
// };




/**
 * Use case:
 * Create a HubSpot object from an existing DB record and persist target_id.
 */
// const createSourceInHubSpot = async (
//   type: SyncType,
//   dbRecord: any
// ) => {
//   const payload = mapDBToTarget[type](dbRecord).properties;

//   const response = await targetApi.post(
//     `/crm/v3/objects/${type}`,
//     payload
//   );

//   const hubspotId = response.data.id;

//   await modelMap[type].updateOne(
//     { _id: dbRecord._id },
//     { target_id: hubspotId, status: SyncStatus.SUCCESS }
//   );

//   return {
//     ...dbRecord.toObject(),
//     target_id: hubspotId,
//     status: SyncStatus.SUCCESS
//   };
// };


// /**
//  * Use case:
//  * Fetch a record directly from HubSpot using source object ID.
//  */
// const getHubSpotRecord = async (
//   type: SyncType,
//   sourceId: string
// ) => {
//   const res = await sourceApi.get(
//     `/crm/v3/objects/${type}/${sourceId}`
//   );
//   return res.data;
// };


// /**
//  * Use case:
//  * Create a local DB record from an existing HubSpot object.
//  */
// const createTargetInDB = async (
//   type: SyncType,
//   hubspotRecord: any
// ) => {
//   const model = modelMap[type];
//   const payload = mapSourceToDB[type](hubspotRecord);
//   return model.create(payload);
// };


// /**
//  * Use case:
//  * Create a HubSpot object from an existing DB record and store target_id.
//  */
// const createTargetInHubSpot = async (
//   type: SyncType,
//   dbRecord: any
// ) => {
//   const payload = mapDBToTarget[type](dbRecord).properties;

//   const res = await targetApi.post(
//     `/crm/v3/objects/${type}`,
//     payload
//   );

//   await modelMap[type].updateOne(
//     { _id: dbRecord._id },
//     { target_id: res.data.id }
//   );

//   return {
//     ...dbRecord.toObject(),
//     target_id: res.data.id,
//   };
// };




/**
 * Use case:
 * Check if a record exists in HubSpot before creating associations.
 */
// const existsInHubSpotSafe = async (
//   type: SyncType,
//   targetId?: string
// ): Promise<boolean> => {
//   if (!targetId) return false;

//   return checkHubSpotRecord({
//     objectType: type,
//     targetId,
//   });
// };



/**
 * Use case:
 * Verify existence of a HubSpot object using its target_id.
 */
// export const checkHubSpotRecord = async ({
//   objectType,
//   targetId,
// }: {
//   objectType: SyncType;
//   targetId: string;
// }): Promise<boolean> => {
//   try {
//     await targetApi.get(`/crm/v3/objects/${objectType}/${targetId}`);
//     return true;
//   } catch (err: any) {
//     if (err?.response?.status === 404) return false;
//     throw err;
//   }
// };


// /**
//  * Use case:
//  * Create an association between two existing HubSpot objects.
//  */
// export const createHubSpotAssociation = async ({
//   fromObjectType,
//   fromTargetId,
//   toObjectType,
//   toTargetId,
// }: {
//   fromObjectType: SyncType;
//   fromTargetId: string;
//   toObjectType: SyncType;
//   toTargetId: string;
// }) => {
//   try {
//     await targetApi.put(
//       `/crm/v4/objects/${fromObjectType}/${fromTargetId}/associations/default/${toObjectType}/${toTargetId}`
//     );
//     console.log(
//       `✅ HUbspot association created: ${fromObjectType}.${fromTargetId}.${toObjectType}.${toTargetId}`
//     );
//   } catch (err: any) {
//     if (err?.response?.status === 409) return;
//     throw err;
//   }
// };
