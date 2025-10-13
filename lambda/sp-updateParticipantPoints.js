const { DynamoDBClient, GetItemCommand, UpdateItemCommand } = require("@aws-sdk/client-dynamodb");

const client = new DynamoDBClient({ region: "ap-northeast-2" });
const TABLE_NAME = process.env.TABLE_NAME || "StandingParty";

exports.handler = async (event) => {
  console.log("[sp-updateParticipantPoints] 시작");
  
  try {
    const body = JSON.parse(event.body);
    const { roomId, phone, adjustment } = body;

    console.log("포인트 조정 요청:", { roomId, phone, adjustment });

    if (!roomId || !phone || adjustment === undefined || adjustment === null) {
      return {
        statusCode: 400,
        headers: { "Access-Control-Allow-Origin": "*" },
        body: JSON.stringify({ message: "roomId, phone, adjustment required" }),
      };
    }

    // adjustment는 숫자여야 함
    const numAdjustment = Number(adjustment);
    if (isNaN(numAdjustment)) {
      return {
        statusCode: 400,
        headers: { "Access-Control-Allow-Origin": "*" },
        body: JSON.stringify({ message: "adjustment must be a number" }),
      };
    }

    const PK = `ROOM#${roomId}`;
    const SK = `USER#${phone}`;

    // 참여자 정보 가져오기 (현재 포인트 확인)
    const getRes = await client.send(new GetItemCommand({
      TableName: TABLE_NAME,
      Key: { PK: { S: PK }, SK: { S: SK } }
    }));

    if (!getRes.Item) {
      return {
        statusCode: 404,
        headers: { "Access-Control-Allow-Origin": "*" },
        body: JSON.stringify({ message: "Participant not found" }),
      };
    }

    // DB의 최신 포인트 가져오기
    const currentPoints = Number(getRes.Item.points?.N || 0);
    const newPoints = currentPoints + numAdjustment;

    console.log(`포인트 변경: ${currentPoints} + (${numAdjustment}) = ${newPoints}`);

    // 포인트 업데이트
    await client.send(new UpdateItemCommand({
      TableName: TABLE_NAME,
      Key: { PK: { S: PK }, SK: { S: SK } },
      UpdateExpression: "SET points = :points",
      ExpressionAttributeValues: {
        ":points": { N: String(newPoints) }
      }
    }));

    console.log(`✅ 포인트 업데이트 완료: ${phone} → ${newPoints}점`);

    return {
      statusCode: 200,
      headers: { "Access-Control-Allow-Origin": "*" },
      body: JSON.stringify({ 
        message: "Points updated successfully",
        phone,
        oldPoints: currentPoints,
        adjustment: numAdjustment,
        newPoints: newPoints
      }),
    };

  } catch (err) {
    console.error("❌ Error updating points:", err);
    return {
      statusCode: 500,
      headers: { "Access-Control-Allow-Origin": "*" },
      body: JSON.stringify({ message: "Internal Server Error", error: err.message }),
    };
  }
};

