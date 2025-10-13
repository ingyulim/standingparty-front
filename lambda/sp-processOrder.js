const { DynamoDBClient, UpdateItemCommand } = require("@aws-sdk/client-dynamodb");
const client = new DynamoDBClient({ region: "ap-northeast-2" });
const TABLE_NAME = process.env.TABLE_NAME || "StandingParty";

exports.handler = async (event) => {
  console.log("### sp-processOrder invoked");
  console.log("📦 전체 event:", JSON.stringify(event, null, 2));
  console.log("📦 event.body:", event.body);

  try {
    const body = JSON.parse(event.body);
    console.log("📦 파싱된 body:", body);
    const { roomId, orderId } = body;

    if (!roomId || !orderId) {
      console.log("❌ 필수 파라미터 누락:", { roomId, orderId });
      return {
        statusCode: 400,
        headers: { "Access-Control-Allow-Origin": "*" },
        body: JSON.stringify({ error: "roomId, orderId 필요" })
      };
    }

    console.log(`✅ 주문 처리 시도: ${orderId} in room: ${roomId}`);

    const pk = `ROOM#${roomId}`;
    const orderSK = `ORDER#${orderId}`;
    
    console.log(`🔍 업데이트할 키: PK=${pk}, SK=${orderSK}`);

    // 먼저 기존 주문이 있는지 확인
    const { GetItemCommand } = require("@aws-sdk/client-dynamodb");
    const existingOrder = await client.send(new GetItemCommand({
      TableName: TABLE_NAME,
      Key: {
        PK: { S: pk },
        SK: { S: orderSK }
      }
    }));
    
    console.log("🔍 기존 주문 확인:", existingOrder.Item);
    
    if (!existingOrder.Item) {
      console.log("❌ 주문을 찾을 수 없음");
      return {
        statusCode: 404,
        headers: { "Access-Control-Allow-Origin": "*" },
        body: JSON.stringify({ error: "주문을 찾을 수 없습니다." })
      };
    }

    // 주문 상태를 completed로 업데이트
    console.log("🔄 주문 상태 업데이트 시작...");
    const updateResult = await client.send(new UpdateItemCommand({
      TableName: TABLE_NAME,
      Key: {
        PK: { S: pk },
        SK: { S: orderSK }
      },
      UpdateExpression: "SET #status = :completed, processedAt = :now",
      ExpressionAttributeNames: {
        "#status": "status"
      },
      ExpressionAttributeValues: {
        ":completed": { S: "completed" },
        ":now": { S: new Date().toISOString() }
      }
    }));
    
    console.log("✅ 업데이트 결과:", updateResult);

    console.log("✅ 주문 처리 완료");
    return {
      statusCode: 200,
      headers: { "Access-Control-Allow-Origin": "*" },
      body: JSON.stringify({ 
        success: true,
        message: "주문이 처리되었습니다.",
        orderId,
        roomId
      })
    };
  } catch (err) {
    console.error("❌ sp-processOrder error:", err);
    console.error("❌ 에러 스택:", err.stack);
    return {
      statusCode: 500,
      headers: { "Access-Control-Allow-Origin": "*" },
      body: JSON.stringify({ error: "서버 오류", details: err.message })
    };
  }
};

