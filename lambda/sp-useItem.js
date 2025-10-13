const { DynamoDBClient, GetItemCommand, PutItemCommand, DeleteItemCommand } = require("@aws-sdk/client-dynamodb");
const client = new DynamoDBClient({ region: "ap-northeast-2" });
const TABLE_NAME = process.env.TABLE_NAME || "StandingParty";

exports.handler = async (event) => {
  console.log("### sp-useItem invoked");
  console.log("📦 event.body:", event.body);

  try {
    const body = JSON.parse(event.body);
    const { roomId, phone, purchaseId, itemId, itemTitle } = body;

    if (!roomId || !phone || !purchaseId || !itemId) {
      return {
        statusCode: 400,
        headers: { "Access-Control-Allow-Origin": "*" },
        body: JSON.stringify({ error: "roomId, phone, purchaseId, itemId 필요" })
      };
    }

    console.log(`🎯 아이템 사용 시도: ${purchaseId}`);

    const pk = `ROOM#${roomId}`;
    // purchaseId가 이미 전체 SK 형식이면 그대로 사용, 아니면 조립
    const purchaseSK = purchaseId.startsWith("PURCHASE#") 
      ? purchaseId 
      : `PURCHASE#${phone}#${purchaseId}`;
    
    console.log(`🔍 조회할 SK: ${purchaseSK}`);

    // 1. 구매 기록 확인
    console.log("🔍 구매 기록 조회 중...");
    const purchaseResult = await client.send(new GetItemCommand({
      TableName: TABLE_NAME,
      Key: {
        PK: { S: pk },
        SK: { S: purchaseSK }
      }
    }));

    if (!purchaseResult.Item) {
      console.log("❌ 구매 기록을 찾을 수 없음");
      return {
        statusCode: 404,
        headers: { "Access-Control-Allow-Origin": "*" },
        body: JSON.stringify({ error: "구매 기록을 찾을 수 없습니다." })
      };
    }

    console.log("✅ 구매 기록 확인됨");

    // 2. 주문 내역 생성
    const orderId = `${Date.now()}`;
    const orderSK = `ORDER#${orderId}`;
    
    console.log("📝 주문 내역 생성 중...");
    await client.send(new PutItemCommand({
      TableName: TABLE_NAME,
      Item: {
        PK: { S: pk },
        SK: { S: orderSK },
        orderId: { S: orderId },
        phone: { S: phone },
        itemId: { S: itemId },
        itemTitle: { S: itemTitle || "알 수 없는 아이템" },
        orderedAt: { S: new Date().toISOString() },
        status: { S: "pending" } // pending, completed
      }
    }));
    console.log("✅ 주문 내역 생성 완료");

    // 3. 구매 기록 삭제 (인벤토리에서 제거)
    console.log("🗑 구매 기록 삭제 중 (인벤토리에서 제거)...");
    await client.send(new DeleteItemCommand({
      TableName: TABLE_NAME,
      Key: {
        PK: { S: pk },
        SK: { S: purchaseSK }
      }
    }));
    console.log("✅ 구매 기록 삭제 완료");

    console.log("🎉 아이템 사용 완료!");
    return {
      statusCode: 200,
      headers: { "Access-Control-Allow-Origin": "*" },
      body: JSON.stringify({ 
        success: true,
        message: "아이템을 사용했습니다. 관리자에게 주문이 전달되었습니다.",
        orderId
      })
    };
  } catch (err) {
    console.error("❌ sp-useItem error:", err);
    return {
      statusCode: 500,
      headers: { "Access-Control-Allow-Origin": "*" },
      body: JSON.stringify({ error: "서버 오류", details: err.message })
    };
  }
};


