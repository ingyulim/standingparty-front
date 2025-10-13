// ✅ Lambda: sp-purchaseItem.js - 아이템 구매 (포인트 차감, 중복구매 가능)
const {
  DynamoDBClient,
  GetItemCommand,
  UpdateItemCommand,
  PutItemCommand
} = require("@aws-sdk/client-dynamodb");

const client = new DynamoDBClient({ region: "ap-northeast-2" });
const TABLE_NAME = process.env.TABLE_NAME || "StandingParty";

exports.handler = async (event) => {
  console.log("[sp-purchaseItem] invoked");
  console.log("📦 event:", JSON.stringify(event));

  try {
    const body = JSON.parse(event.body);
    const { roomId, phone, itemId } = body;

    console.log("🛒 구매 요청:", { roomId, phone, itemId });

    if (!roomId || !phone || !itemId) {
      return {
        statusCode: 400,
        headers: { "Access-Control-Allow-Origin": "*" },
        body: JSON.stringify({ error: "roomId, phone, itemId 필요" })
      };
    }

    // 1. 아이템 정보 조회
    const itemRes = await client.send(new GetItemCommand({
      TableName: TABLE_NAME,
      Key: {
        PK: { S: "SHOP_ITEM" },
        SK: { S: itemId }
      }
    }));

    if (!itemRes.Item) {
      console.log("❌ 아이템 없음:", itemId);
      return {
        statusCode: 404,
        headers: { "Access-Control-Allow-Origin": "*" },
        body: JSON.stringify({ error: "아이템을 찾을 수 없습니다." })
      };
    }

    const itemPrice = Number(itemRes.Item.price?.N || 0);
    console.log("💰 아이템 가격:", itemPrice);

    // 2. 참가자 포인트 조회
    const pk = `ROOM#${roomId}`;
    const userRes = await client.send(new GetItemCommand({
      TableName: TABLE_NAME,
      Key: {
        PK: { S: pk },
        SK: { S: `USER#${phone}` }
      }
    }));

    if (!userRes.Item) {
      console.log("❌ 사용자 없음:", phone);
      return {
        statusCode: 404,
        headers: { "Access-Control-Allow-Origin": "*" },
        body: JSON.stringify({ error: "사용자를 찾을 수 없습니다." })
      };
    }

    const currentPoints = Number(userRes.Item.points?.N || 0);
    console.log("💎 현재 포인트:", currentPoints);

    // 3. 포인트 부족 체크
    if (currentPoints < itemPrice) {
      console.log("❌ 포인트 부족:", currentPoints, "<", itemPrice);
      return {
        statusCode: 400,
        headers: { "Access-Control-Allow-Origin": "*" },
        body: JSON.stringify({ error: "포인트가 부족합니다.", currentPoints, required: itemPrice })
      };
    }

    // 4. 포인트 차감
    await client.send(new UpdateItemCommand({
      TableName: TABLE_NAME,
      Key: {
        PK: { S: pk },
        SK: { S: `USER#${phone}` }
      },
      UpdateExpression: "SET points = :newPoints",
      ExpressionAttributeValues: {
        ":newPoints": { N: String(currentPoints - itemPrice) }
      }
    }));

    console.log("✅ 포인트 차감 완료:", currentPoints, "→", currentPoints - itemPrice);

    // 5. 구매 기록 저장 (중복 구매 가능하므로 타임스탬프 포함)
    const purchaseId = `PURCHASE#${itemId}#${phone}#${Date.now()}`;
    await client.send(new PutItemCommand({
      TableName: TABLE_NAME,
      Item: {
        PK: { S: pk },
        SK: { S: purchaseId },
        itemId: { S: itemId },
        phone: { S: phone },
        quantity: { N: "1" },
        status: { S: "owned" }, // owned: 보유중, used: 사용됨
        purchasedAt: { S: new Date().toISOString() }
      }
    }));

    console.log("✅ 구매 기록 저장 완료");

    return {
      statusCode: 200,
      headers: { "Access-Control-Allow-Origin": "*" },
      body: JSON.stringify({ 
        success: true, 
        newPoints: currentPoints - itemPrice,
        itemId
      })
    };
  } catch (err) {
    console.error("[sp-purchaseItem] ❌ error:", err);
    console.error("에러 상세:", err.message);
    return {
      statusCode: 500,
      headers: { "Access-Control-Allow-Origin": "*" },
      body: JSON.stringify({ error: "서버 오류", details: err.message })
    };
  }
};

