// ✅ Lambda: sp-getMissionSubmissions.js
// 특정 room + missionId에 대해 제출된 모든 참가자 답변/사진 조회 (admin 전용)

const {
    DynamoDBClient,
    QueryCommand,
    GetItemCommand,
  } = require("@aws-sdk/client-dynamodb");
  const { unmarshall } = require("@aws-sdk/util-dynamodb");
  
  const client = new DynamoDBClient({ region: "ap-northeast-2" });
  const TABLE_NAME = process.env.TABLE_NAME || "StandingParty";
  
  exports.handler = async (event) => {
    console.log("[sp-getMissionSubmissions] invoked ✅");
  
    try {
      const { roomId, missionId } = event.queryStringParameters || {};
      console.log("🔍 roomId:", roomId);
      console.log("🔍 missionId:", missionId);
  
      if (!roomId || !missionId) {
        return {
          statusCode: 400,
          headers: { "Access-Control-Allow-Origin": "*" },
          body: JSON.stringify({ error: "roomId, missionId가 필요합니다." })
        };
      }
  
      const pk = `ROOM#${roomId}`;
      const prefix = `SUBMIT#${missionId}#`;
  
      // ✅ 1. 특정 미션 제출 내역 조회
      const submissionsRes = await client.send(new QueryCommand({
        TableName: TABLE_NAME,
        KeyConditionExpression: "PK = :pk AND begins_with(SK, :prefix)",
        ExpressionAttributeValues: {
          ":pk": { S: pk },
          ":prefix": { S: prefix }
        }
      }));
  
      const submissions = submissionsRes.Items || [];
      console.log(`📦 submissions found: ${submissions.length}`);
  
      // ✅ 2. 참가자 닉네임 매핑
      const result = [];
      for (const item of submissions) {
        const data = unmarshall(item);
        const phone = data.phone;
        const userKey = {
          PK: { S: pk },
          SK: { S: `USER#${phone}` }
        };
  
        const userRes = await client.send(new GetItemCommand({
          TableName: TABLE_NAME,
          Key: userKey,
          ProjectionExpression: "nickname"
        }));
  
        const nickname = userRes.Item?.nickname?.S || "익명";
        result.push({
          phone,
          nickname,
          missionId: data.missionId,
          targetCode: data.targetCode,
          textAnswer: data.textAnswer || null,  // ✅ 텍스트 답변 포함
          completedAt: data.completedAt,
          penalty: data.penalty || false,
          imageUrl: data.imageUrl || null,  // ✅ 사진 URL 포함
        });
      }
  
      console.log("✅ 최종 제출 내역:", JSON.stringify(result, null, 2));
  
      return {
        statusCode: 200,
        headers: { "Access-Control-Allow-Origin": "*" },
        body: JSON.stringify(result)
      };
  
    } catch (err) {
      console.error("[sp-getMissionSubmissions] error ❌", err);
      return {
        statusCode: 500,
        headers: { "Access-Control-Allow-Origin": "*" },
        body: JSON.stringify({ error: "서버 오류", details: err.message })
      };
    }
  };
  