// ✅ Lambda: sp-deleteShopItem.js - 아이템 삭제
const {
  DynamoDBClient,
  DeleteItemCommand
} = require("@aws-sdk/client-dynamodb");

const client = new DynamoDBClient({ region: "ap-northeast-2" });
const TABLE_NAME = process.env.TABLE_NAME || "StandingParty";

exports.handler = async (event) => {
  console.log("[sp-deleteShopItem] invoked");

  try {
    const itemId = event.pathParameters?.itemId;

    if (!itemId) {
      return {
        statusCode: 400,
        headers: { "Access-Control-Allow-Origin": "*" },
        body: JSON.stringify({ error: "itemId가 필요합니다." })
      };
    }

    await client.send(new DeleteItemCommand({
      TableName: TABLE_NAME,
      Key: {
        PK: { S: "SHOP_ITEM" },
        SK: { S: itemId }
      }
    }));

    return {
      statusCode: 200,
      headers: { "Access-Control-Allow-Origin": "*" },
      body: JSON.stringify({ success: true })
    };
  } catch (err) {
    console.error("[sp-deleteShopItem] error", err);
    return {
      statusCode: 500,
      headers: { "Access-Control-Allow-Origin": "*" },
      body: JSON.stringify({ error: "서버 오류", details: err.message })
    };
  }
};

