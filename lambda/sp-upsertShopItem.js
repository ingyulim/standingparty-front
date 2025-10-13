// ✅ Lambda: sp-upsertShopItem.js - 아이템 등록/수정
const {
  DynamoDBClient,
  PutItemCommand
} = require("@aws-sdk/client-dynamodb");

const client = new DynamoDBClient({ region: "ap-northeast-2" });
const TABLE_NAME = process.env.TABLE_NAME || "StandingParty";

exports.handler = async (event) => {
  console.log("[sp-upsertShopItem] invoked");

  try {
    const body = JSON.parse(event.body);
    const { itemId, title, description, price } = body;

    if (!itemId || !title || price === undefined) {
      return {
        statusCode: 400,
        headers: { "Access-Control-Allow-Origin": "*" },
        body: JSON.stringify({ error: "itemId, title, price는 필수입니다." })
      };
    }

    const item = {
      PK: { S: "SHOP_ITEM" },
      SK: { S: itemId },
      title: { S: title },
      description: { S: description || "" },
      price: { N: String(price) },
      updatedAt: { S: new Date().toISOString() }
    };

    await client.send(new PutItemCommand({
      TableName: TABLE_NAME,
      Item: item
    }));

    return {
      statusCode: 200,
      headers: { "Access-Control-Allow-Origin": "*" },
      body: JSON.stringify({ success: true })
    };
  } catch (err) {
    console.error("[sp-upsertShopItem] error", err);
    return {
      statusCode: 500,
      headers: { "Access-Control-Allow-Origin": "*" },
      body: JSON.stringify({ error: "서버 오류", details: err.message })
    };
  }
};

