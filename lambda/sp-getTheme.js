// Lambda: sp-getTheme.js - 전역 테마 설정 조회
const { DynamoDBClient, GetItemCommand } = require("@aws-sdk/client-dynamodb");

const client = new DynamoDBClient({ region: "ap-northeast-2" });
const TABLE_NAME = process.env.TABLE_NAME || "StandingParty";

exports.handler = async (event) => {
  console.log("[sp-getTheme] 전역 테마 조회");
  
  try {
    const result = await client.send(new GetItemCommand({
      TableName: TABLE_NAME,
      Key: {
        PK: { S: "GLOBAL" },
        SK: { S: "THEME" }
      }
    }));
    
    const halloweenActive = result.Item?.halloweenActive?.BOOL ?? false;
    
    console.log("✅ 전역 테마 조회 완료:", { halloweenActive });
    
    return {
      statusCode: 200,
      headers: { "Access-Control-Allow-Origin": "*" },
      body: JSON.stringify({ 
        halloweenActive
      })
    };
  } catch (err) {
    console.error("[sp-getTheme] ❌ error:", err);
    return {
      statusCode: 500,
      headers: { "Access-Control-Allow-Origin": "*" },
      body: JSON.stringify({ error: err.message })
    };
  }
};

