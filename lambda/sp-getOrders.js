// ✅ Lambda: sp-getOrders.js - 주문 내역 조회 (관리자용)
const {
  DynamoDBClient,
  QueryCommand,
  GetItemCommand
} = require("@aws-sdk/client-dynamodb");

const client = new DynamoDBClient({ region: "ap-northeast-2" });
const TABLE_NAME = process.env.TABLE_NAME || "StandingParty";

exports.handler = async (event) => {
  console.log("[sp-getOrders] invoked");
  console.log("📦 event:", JSON.stringify(event));

  try {
    const { roomId } = event.queryStringParameters || {};
    console.log("🔍 roomId:", roomId);

    if (!roomId) {
      console.log("❌ roomId 누락");
      return {
        statusCode: 400,
        headers: { "Access-Control-Allow-Origin": "*" },
        body: JSON.stringify({ error: "roomId가 필요합니다." })
      };
    }

    const pk = `ROOM#${roomId}`;
    console.log("🔍 PK:", pk);

    // 주문 내역 조회 (SK가 ORDER#로 시작하는 항목)
    console.log("📋 주문 내역 조회 시작...");
    const ordersRes = await client.send(new QueryCommand({
      TableName: TABLE_NAME,
      KeyConditionExpression: "PK = :pk AND begins_with(SK, :prefix)",
      ExpressionAttributeValues: {
        ":pk": { S: pk },
        ":prefix": { S: "ORDER#" }
      }
    }));
    console.log("✅ 주문 개수:", ordersRes.Items?.length || 0);

    const orders = [];

    for (const item of ordersRes.Items || []) {
      const orderIdFull = item.SK?.S || ""; // ORDER#123456
      const orderId = item.orderId?.S || orderIdFull.replace("ORDER#", ""); // 123456만 추출
      const phone = item.phone?.S || "";
      const itemId = item.itemId?.S || "";
      const itemTitle = item.itemTitle?.S || itemId; // 이미 저장된 itemTitle 사용
      const status = item.status?.S || "pending";
      const orderedAt = item.orderedAt?.S || "";
      const processedAt = item.processedAt?.S || null;

      console.log(`📋 주문: ${orderId}, 상태: ${status}, 주문시간: ${orderedAt}`);

      orders.push({
        orderId,
        phone,
        itemId,
        itemTitle,
        status,
        orderedAt,
        processedAt
      });
    }

    console.log("✅ 최종 주문 내역:", orders.length);
    
    return {
      statusCode: 200,
      headers: { "Access-Control-Allow-Origin": "*" },
      body: JSON.stringify(orders)
    };
  } catch (err) {
    console.error("[sp-getOrders] ❌ error", err);
    console.error("에러 상세:", err.message);
    console.error("스택:", err.stack);
    return {
      statusCode: 500,
      headers: { "Access-Control-Allow-Origin": "*" },
      body: JSON.stringify({ error: "서버 오류", details: err.message })
    };
  }
};

