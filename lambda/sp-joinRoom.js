// ✅ Lambda: sp-joinRoom.js (profileImageUrl 필수 반영)
const {
  DynamoDBClient,
  GetItemCommand,
  PutItemCommand,
  QueryCommand,
} = require("@aws-sdk/client-dynamodb");

const client = new DynamoDBClient({ region: "ap-northeast-2" });
const TABLE_NAME = process.env.TABLE_NAME;

// 4자리 고유 코드 생성
async function generateUniqueCode(roomId) {
  const maxAttempts = 10;
  const pk = `ROOM#${roomId}`;

  for (let i = 0; i < maxAttempts; i++) {
    const code = Math.floor(1000 + Math.random() * 9000).toString();

    const checkRes = await client.send(
      new QueryCommand({
        TableName: TABLE_NAME,
        KeyConditionExpression: "PK = :pk",
        FilterExpression: "#code = :code",
        ExpressionAttributeNames: { "#code": "code" },
        ExpressionAttributeValues: {
          ":pk": { S: pk },
          ":code": { S: code },
        },
      })
    );

    if (checkRes.Items.length === 0) return code;
  }

  throw new Error("고유 코드 생성 실패");
}

exports.handler = async (event) => {
  console.log("### sp-joinRoom invoked");

  try {
    const body = JSON.parse(event.body);
    const { roomId, phone, nickname, gender, profileImageUrl } = body;

    if (!roomId || !phone) {
      return {
        statusCode: 400,
        headers: { "Access-Control-Allow-Origin": "*" },
        body: JSON.stringify({ error: "roomId and phone are required" }),
      };
    }

    const pk = `ROOM#${roomId}`;
    const sk = `USER#${phone}`;

    const getRes = await client.send(
      new GetItemCommand({
        TableName: TABLE_NAME,
        Key: { PK: { S: pk }, SK: { S: sk } },
      })
    );

    // 이미 존재하는 사용자면 그대로 반환
    if (getRes.Item) {
      const existingUser = {
        nickname: getRes.Item.nickname?.S || "",
        gender: getRes.Item.gender?.S || "",
        code: getRes.Item.code?.S || "",
        profileImageUrl: getRes.Item.profileImageUrl?.S || null,
      };

      return {
        statusCode: 200,
        headers: { "Access-Control-Allow-Origin": "*" },
        body: JSON.stringify({
          isNew: false,
          roomId,
          ...existingUser,
        }),
      };
    }

    // 새 유저인데 필수값이 부족하면 → 프론트에서 추가 정보 받도록
    if (!nickname || !gender || !profileImageUrl) {
      return {
        statusCode: 200,
        headers: { "Access-Control-Allow-Origin": "*" },
        body: JSON.stringify({
          isNew: true,
          roomId,
        }),
      };
    }

    const code = await generateUniqueCode(roomId);

    const item = {
      PK: { S: pk },
      SK: { S: sk },
      nickname: { S: nickname },
      gender: { S: gender },
      phone: { S: phone },
      code: { S: code },
      points: { N: "0" },
      createdAt: { S: new Date().toISOString() },
      profileImageUrl: { S: profileImageUrl },
    };

    await client.send(
      new PutItemCommand({
        TableName: TABLE_NAME,
        Item: item,
      })
    );

    return {
      statusCode: 200,
      headers: { "Access-Control-Allow-Origin": "*" },
      body: JSON.stringify({
        isNew: false,
        roomId,
        nickname,
        gender,
        code,
        profileImageUrl,
      }),
    };
  } catch (err) {
    console.error("Error in joinRoom:", err);
    return {
      statusCode: 500,
      headers: { "Access-Control-Allow-Origin": "*" },
      body: JSON.stringify({ error: err.message }),
    };
  }
};
