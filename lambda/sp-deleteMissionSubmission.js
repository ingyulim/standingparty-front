// ✅ Lambda: sp-deleteMissionSubmission.js
// 특정 room + missionId + phone 기준으로 제출 내역 삭제 (admin 전용)
// DynamoDB 삭제 + S3 이미지 삭제 동기 처리

const {
    DynamoDBClient,
    DeleteItemCommand,
    GetItemCommand,
    UpdateItemCommand,
  } = require("@aws-sdk/client-dynamodb");
  const { S3Client, DeleteObjectCommand } = require("@aws-sdk/client-s3");
  
  const dbClient = new DynamoDBClient({ region: "ap-northeast-2" });
  const s3Client = new S3Client({ region: "ap-northeast-2" });
  const TABLE_NAME = process.env.TABLE_NAME || "StandingParty";
  const UPLOAD_BUCKET = process.env.UPLOAD_BUCKET || "standingparty-uploads";
  
  exports.handler = async (event) => {
    console.log("[sp-deleteMissionSubmission] invoked ✅");
    console.log("📦 event.body:", event.body);
  
    try {
      const body = JSON.parse(event.body || "{}");
      const { roomId, missionId, phone } = body;
  
      if (!roomId || !missionId || !phone) {
        return {
          statusCode: 400,
          headers: { "Access-Control-Allow-Origin": "*" },
          body: JSON.stringify({ error: "roomId, missionId, phone 모두 필요합니다." })
        };
      }
  
      const pk = `ROOM#${roomId}`;
      const sk = `SUBMIT#${missionId}#${phone}`;
  
      console.log("🗑️ 삭제 대상:", { pk, sk });
  
      // ✅ 1. 삭제할 제출 내역 조회 (이미지 URL 확인용)
      const submissionRes = await dbClient.send(new GetItemCommand({
        TableName: TABLE_NAME,
        Key: { PK: { S: pk }, SK: { S: sk } }
      }));
  
      if (!submissionRes.Item) {
        console.log("❌ 제출 내역 없음");
        return {
          statusCode: 404,
          headers: { "Access-Control-Allow-Origin": "*" },
          body: JSON.stringify({ error: "제출 내역을 찾을 수 없습니다." })
        };
      }
  
      const imageUrl = submissionRes.Item.imageUrl?.S;
      const penalty = submissionRes.Item.penalty?.BOOL || false;
      console.log("🖼️ 삭제할 이미지 URL:", imageUrl);
      console.log("⚠️ 감점 여부:", penalty);

      // ✅ 2. 미션 포인트 조회 (포인트 회수용)
      console.log("🔍 미션 조회 시작 - missionId:", missionId);
      
      const missionRes = await dbClient.send(new GetItemCommand({
        TableName: TABLE_NAME,
        Key: {
          PK: { S: "MISSION" },
          SK: { S: missionId }
        }
      }));

      if (!missionRes.Item) {
        console.log("⚠️ 미션을 찾을 수 없음 - 포인트 회수 스킵");
        // 미션이 없어도 제출 내역은 삭제
      } else {
        const missionPoints = parseInt(missionRes.Item?.points?.N || "0", 10);
        const pointsToDeduct = penalty ? -missionPoints : missionPoints; // 감점이었으면 반대로
        console.log("💰 회수할 포인트:", pointsToDeduct);

        // ✅ 3. 포인트 회수
        if (pointsToDeduct !== 0) {
          await dbClient.send(new UpdateItemCommand({
            TableName: TABLE_NAME,
            Key: {
              PK: { S: pk },
              SK: { S: `USER#${phone}` }
            },
            UpdateExpression: "ADD points :deduct",
            ExpressionAttributeValues: {
              ":deduct": { N: String(-pointsToDeduct) }
            }
          }));
          console.log("✅ 포인트 회수 완료:", -pointsToDeduct);
        }
      }
  
      // ✅ 4. DynamoDB에서 제출 내역 삭제
      await dbClient.send(new DeleteItemCommand({
        TableName: TABLE_NAME,
        Key: { PK: { S: pk }, SK: { S: sk } }
      }));
      console.log("✅ DynamoDB 제출 내역 삭제 완료");
  
      // ✅ 3. S3 이미지 삭제 (있을 경우만)
      if (imageUrl) {
        try {
          const url = new URL(imageUrl);
          // 예: mission/roomId/missionId/phone/photo.png
          const key = url.pathname.startsWith("/") ? url.pathname.slice(1) : url.pathname;
  
          console.log("🗑️ S3 삭제 key:", key);
  
          await s3Client.send(new DeleteObjectCommand({
            Bucket: UPLOAD_BUCKET,
            Key: key
          }));
          console.log("✅ S3 이미지 삭제 완료");
        } catch (s3err) {
          console.error("⚠️ S3 이미지 삭제 실패", s3err);
        }
      }
  
      return {
        statusCode: 200,
        headers: { "Access-Control-Allow-Origin": "*" },
        body: JSON.stringify({ success: true })
      };
    } catch (err) {
      console.error("[sp-deleteMissionSubmission] error ❌", err);
      return {
        statusCode: 500,
        headers: { "Access-Control-Allow-Origin": "*" },
        body: JSON.stringify({ error: "서버 오류", details: err.message })
      };
    }
  };
  