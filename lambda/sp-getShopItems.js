// ✅ Lambda: sp-getShopItems.js - 아이템 목록 조회
const {
  DynamoDBClient,
  QueryCommand
} = require("@aws-sdk/client-dynamodb");

const client = new DynamoDBClient({ region: "ap-northeast-2" });
const TABLE_NAME = process.env.TABLE_NAME || "StandingParty";

exports.handler = async (event) => {
  console.log("[sp-getShopItems] invoked");

  try {
    const res = await client.send(new QueryCommand({
      TableName: TABLE_NAME,
      KeyConditionExpression: "PK = :pk",
      ExpressionAttributeValues: {
        ":pk": { S: "SHOP_ITEM" }
      }
    }));

    const items = (res.Items || []).map(item => ({
      itemId: item.SK?.S || "",
      title: item.title?.S || "",
      description: item.description?.S || "",
      price: Number(item.price?.N || 0)
    }));

    return {
      statusCode: 200,
      headers: { "Access-Control-Allow-Origin": "*" },
      body: JSON.stringify(items)
    };
  } catch (err) {
    console.error("[sp-getShopItems] error", err);
    return {
      statusCode: 500,
      headers: { "Access-Control-Allow-Origin": "*" },
      body: JSON.stringify({ error: "서버 오류", details: err.message })
    };
  }
};

