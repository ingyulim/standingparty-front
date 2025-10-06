// ✅ Lambda: sp-deleteAllMissionsByRoom.js
// 특정 room의 모든 미션 제출 내역 삭제 (빙고/참가자/방 메타는 그대로 유지)

const {
    DynamoDBClient,
    QueryCommand,
    DeleteItemCommand
  } = require("@aws-sdk/client-dynamodb");
  const { S3Client, DeleteObjectCommand } = require("@aws-sdk/client-s3");
  const { unmarshall } = require("@aws-sdk/util-dynamodb");
  
  const dbClient = new DynamoDBClient({ region: "ap-northeast-2" });
  const s3Client = new S3Client({ region: "ap-northeast-2" });
  const TABLE_NAME = process.env.TABLE_NAME || "StandingParty";
  const UPLOAD_BUCKET = process.env.UPLOAD_BUCKET || "standingparty-uploads";
  
  exports.handler = async (event) => {
    console.log("[sp-deleteAllMissionsByRoom] invoked ✅");
  
    try {
      const body = JSON.parse(event.body || "{}");
      const { roomId } = body;
  
      if (!roomId) {
        return {
          statusCode: 400,
          body: JSON.stringify({ error: "roomId 필요" }),
          headers: { "Access-Control-Allow-Origin": "*" },
        };
      }
  
      const pk = `ROOM#${roomId}`;
  
      // ✅ 1. 방 안의 모든 아이템 조회
      const res = await dbClient.send(new QueryCommand({
        TableName: TABLE_NAME,
        KeyConditionExpression: "PK = :pk",
        ExpressionAttributeValues: {
          ":pk": { S: pk },
        }
      }));
  
      const items = res.Items || [];
  
      // ✅ 2. mission 제출만 필터링 (SK = SUBMIT#mission-...)
      const missionSubmits = items.filter(i => i.SK.S.startsWith("SUBMIT#mission-"));
      console.log(`🗑️ 삭제할 미션 제출 개수: ${missionSubmits.length}`);
  
      for (const item of missionSubmits) {
        const data = unmarshall(item);
  
        // DynamoDB 삭제
        await dbClient.send(new DeleteItemCommand({
          TableName: TABLE_NAME,
          Key: { PK: { S: pk }, SK: { S: data.SK } }
        }));
  
        // S3 삭제 (imageUrl 있으면)
        if (data.imageUrl) {
          try {
            const url = new URL(data.imageUrl);
            const key = url.pathname.startsWith("/") ? url.pathname.slice(1) : url.pathname;
            await s3Client.send(new DeleteObjectCommand({
              Bucket: UPLOAD_BUCKET,
              Key: key
            }));
          } catch (err) {
            console.error("⚠️ S3 삭제 실패:", err);
          }
        }
      }
  
      return {
        statusCode: 200,
        body: JSON.stringify({ success: true, deleted: missionSubmits.length }),
        headers: { "Access-Control-Allow-Origin": "*" },
      };
    } catch (err) {
      console.error("[sp-deleteAllMissionsByRoom] error", err);
      return {
        statusCode: 500,
        body: JSON.stringify({ error: err.message }),
        headers: { "Access-Control-Allow-Origin": "*" },
      };
    }
  };