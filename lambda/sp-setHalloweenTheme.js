// Lambda: sp-setHalloweenTheme.js - 전역 할로윈 테마 설정
const { DynamoDBClient, UpdateItemCommand } = require("@aws-sdk/client-dynamodb");

const client = new DynamoDBClient({ region: "ap-northeast-2" });
const TABLE_NAME = process.env.TABLE_NAME || "StandingParty";

exports.handler = async (event) => {
  console.log("[sp-setHalloweenTheme] 전역 테마 설정 시작");
  console.log("📦 event:", JSON.stringify(event));
  
  try {
    const body = JSON.parse(event.body || "{}");
    console.log("📝 파싱된 body:", body);
    
    const { halloweenActive } = body;
    console.log("🎃 전역 할로윈 테마 요청:", { halloweenActive });
    
    if (typeof halloweenActive !== "boolean") {
      console.log("❌ 파라미터 타입 오류");
      return {
        statusCode: 400,
        headers: { "Access-Control-Allow-Origin": "*" },
        body: JSON.stringify({ error: "halloweenActive (boolean) required" })
      };
    }
    
    const pk = "GLOBAL";
    const sk = "THEME";
    console.log("🔍 업데이트 대상:", { pk, sk });
    
    const result = await client.send(new UpdateItemCommand({
      TableName: TABLE_NAME,
      Key: {
        PK: { S: pk },
        SK: { S: sk }
      },
      UpdateExpression: "SET halloweenActive = :halloweenActive, updatedAt = :updatedAt",
      ExpressionAttributeValues: {
        ":halloweenActive": { BOOL: halloweenActive },
        ":updatedAt": { S: new Date().toISOString() }
      },
      ReturnValues: "ALL_NEW"
    }));
    
    console.log("✅ DynamoDB 업데이트 결과:", JSON.stringify(result));
    console.log(`✅ 전역 할로윈 테마 ${halloweenActive ? '활성화' : '비활성화'} 완료`);
    
    return {
      statusCode: 200,
      headers: { "Access-Control-Allow-Origin": "*" },
      body: JSON.stringify({ 
        success: true,
        halloweenActive
      })
    };
  } catch (err) {
    console.error("[sp-setHalloweenTheme] ❌ error:", err);
    console.error("에러 상세:", err.message);
    console.error("스택:", err.stack);
    return {
      statusCode: 500,
      headers: { "Access-Control-Allow-Origin": "*" },
      body: JSON.stringify({ error: err.message })
    };
  }
};

