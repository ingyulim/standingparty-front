// ✅ Lambda: sp-setShopActive.js - 상점 활성화/비활성화
const {
  DynamoDBClient,
  UpdateItemCommand
} = require("@aws-sdk/client-dynamodb");

const client = new DynamoDBClient({ region: "ap-northeast-2" });
const TABLE_NAME = process.env.TABLE_NAME || "StandingParty";

exports.handler = async (event) => {
  console.log("[sp-setShopActive] invoked");
  console.log("📦 event:", JSON.stringify(event));
  
  try {
    const body = JSON.parse(event.body);
    console.log("📝 파싱된 body:", body);
    
    const { roomId, shopActive } = body;
    console.log("🛒 상점 활성화 요청:", { roomId, shopActive });

    if (!roomId || typeof shopActive !== "boolean") {
      console.log("❌ 파라미터 누락 또는 타입 오류");
      return {
        statusCode: 400,
        headers: { "Access-Control-Allow-Origin": "*" },
        body: JSON.stringify({ error: "roomId and shopActive (boolean) required" })
      };
    }

    const pk = `ROOM#${roomId}`;
    const sk = "METADATA";
    console.log("🔍 업데이트 대상:", { pk, sk });

    await client.send(new UpdateItemCommand({
      TableName: TABLE_NAME,
      Key: {
        PK: { S: pk },
        SK: { S: sk }
      },
      UpdateExpression: "SET shopActive = :val",
      ExpressionAttributeValues: {
        ":val": { BOOL: shopActive }
      }
    }));

    console.log(`✅ 상점 ${shopActive ? "활성화" : "비활성화"} 완료`);

    return {
      statusCode: 200,
      headers: { "Access-Control-Allow-Origin": "*" },
      body: JSON.stringify({ success: true, shopActive })
    };
  } catch (err) {
    console.error("[sp-setShopActive] ❌ error:", err);
    console.error("에러 상세:", err.message);
    console.error("스택:", err.stack);
    return {
      statusCode: 500,
      headers: { "Access-Control-Allow-Origin": "*" },
      body: JSON.stringify({ error: err.message })
    };
  }
};

