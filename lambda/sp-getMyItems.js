// ✅ Lambda: sp-getMyItems.js - 내 보유 아이템 조회
const {
  DynamoDBClient,
  QueryCommand,
  GetItemCommand
} = require("@aws-sdk/client-dynamodb");

const client = new DynamoDBClient({ region: "ap-northeast-2" });
const TABLE_NAME = process.env.TABLE_NAME || "StandingParty";

exports.handler = async (event) => {
  console.log("[sp-getMyItems] invoked");

  try {
    const { roomId, phone } = event.queryStringParameters || {};

    if (!roomId || !phone) {
      return {
        statusCode: 400,
        headers: { "Access-Control-Allow-Origin": "*" },
        body: JSON.stringify({ error: "roomId, phone 필요" })
      };
    }

    const pk = `ROOM#${roomId}`;

    // 내 구매 기록 조회 (PURCHASE#로 시작)
    const purchasesRes = await client.send(new QueryCommand({
      TableName: TABLE_NAME,
      KeyConditionExpression: "PK = :pk AND begins_with(SK, :prefix)",
      FilterExpression: "phone = :phone AND #status = :status",
      ExpressionAttributeNames: {
        "#status": "status"
      },
      ExpressionAttributeValues: {
        ":pk": { S: pk },
        ":prefix": { S: "PURCHASE#" },
        ":phone": { S: phone },
        ":status": { S: "owned" } // 보유중인 아이템만
      }
    }));

    // 아이템별로 수량 집계
    const itemMap = new Map();

    for (const item of purchasesRes.Items || []) {
      const itemId = item.itemId?.S || "";
      const purchaseId = item.SK?.S || "";
      
      if (!itemMap.has(itemId)) {
        itemMap.set(itemId, {
          itemId,
          quantity: 0,
          purchaseIds: []
        });
      }
      
      const data = itemMap.get(itemId);
      data.quantity += 1;
      data.purchaseIds.push(purchaseId);
    }

    // 아이템 정보 가져오기
    const result = [];
    for (const [itemId, data] of itemMap.entries()) {
      try {
        const itemRes = await client.send(new GetItemCommand({
          TableName: TABLE_NAME,
          Key: {
            PK: { S: "SHOP_ITEM" },
            SK: { S: itemId }
          }
        }));

        if (itemRes.Item) {
          result.push({
            itemId,
            title: itemRes.Item.title?.S || itemId,
            description: itemRes.Item.description?.S || "",
            quantity: data.quantity,
            purchaseIds: data.purchaseIds // 사용할 때 필요
          });
        }
      } catch (err) {
        console.warn("아이템 정보 조회 실패:", itemId);
      }
    }

    return {
      statusCode: 200,
      headers: { "Access-Control-Allow-Origin": "*" },
      body: JSON.stringify(result)
    };
  } catch (err) {
    console.error("[sp-getMyItems] error:", err);
    return {
      statusCode: 500,
      headers: { "Access-Control-Allow-Origin": "*" },
      body: JSON.stringify({ error: "서버 오류", details: err.message })
    };
  }
};

