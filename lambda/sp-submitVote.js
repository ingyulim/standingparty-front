const { DynamoDBClient, GetItemCommand, PutItemCommand, QueryCommand, UpdateItemCommand } = require("@aws-sdk/client-dynamodb");
const { unmarshall } = require("@aws-sdk/util-dynamodb");

const client = new DynamoDBClient({ region: "ap-northeast-2" });
const TABLE_NAME = process.env.TABLE_NAME;

exports.handler = async (event) => {
  try {
    const { roomId, fromPhone, toCode, timestamp } = JSON.parse(event.body || "{}");

    if (!roomId || !fromPhone || !toCode) {
      return { statusCode: 400, body: JSON.stringify({ error: "roomId, fromPhone, toCode required" }) };
    }

    const pk = `ROOM#${roomId}`;

    // ✅ 투표 시간 제한 확인 (ROOM#<roomId>, SK=METADATA) - 다른 메타데이터들과 통일
    const voteMetaRes = await client.send(new GetItemCommand({
      TableName: TABLE_NAME,
      Key: { PK: { S: pk }, SK: { S: "METADATA" } }
    }));

    const now = Date.now();
    const voteMeta = voteMetaRes.Item ? unmarshall(voteMetaRes.Item) : null;
    if (!voteMeta || !voteMeta.deadline) {
      return { statusCode: 400, body: JSON.stringify({ error: "투표 가능 시간이 설정되지 않았습니다" }) };
    }

    if (now > new Date(voteMeta.deadline).getTime()) {
      return { statusCode: 400, body: JSON.stringify({ error: "투표 시간이 지났습니다" }) };
    }

    // ✅ from, to 정보 조회
    const userRes = await client.send(new QueryCommand({
      TableName: TABLE_NAME,
      KeyConditionExpression: "PK = :pk AND begins_with(SK, :skPrefix)",
      ExpressionAttributeValues: {
        ":pk": { S: pk },
        ":skPrefix": { S: "USER#" }
      }
    }));

    const users = userRes.Items.map(unmarshall);
    const fromUser = users.find(u => u.phone === fromPhone);
    const toUser = users.find(u => u.code === toCode);

    if (!fromUser || !toUser) {
      return { statusCode: 404, body: JSON.stringify({ error: "참여자를 찾을 수 없습니다" }) };
    }

    // ✅ 이성인지 검증
    if (fromUser.gender === toUser.gender) {
      return { statusCode: 400, body: JSON.stringify({ error: "이성에게만 투표할 수 있습니다" }) };
    }

    // ✅ 중복 투표 방지
    const voteKey = {
      PK: { S: pk },
      SK: { S: `VOTE#${fromPhone}#${toCode}` }
    };

    const dupRes = await client.send(new GetItemCommand({
      TableName: TABLE_NAME,
      Key: voteKey
    }));

    if (dupRes.Item) {
      return { statusCode: 400, body: JSON.stringify({ error: "이미 해당 참여자에게 투표했습니다" }) };
    }

    // ✅ 투표 기록 저장
    await client.send(new PutItemCommand({
      TableName: TABLE_NAME,
      Item: {
        ...voteKey,
        fromPhone: { S: fromPhone },
        toCode: { S: toCode },
        createdAt: { S: new Date().toISOString() }
      }
    }));

    // ✅ 수신자 포인트 +10
    const toUserKey = {
      PK: { S: pk },
      SK: { S: `USER#${toUser.phone}` }
    };

    await client.send(new UpdateItemCommand({
      TableName: TABLE_NAME,
      Key: toUserKey,
      UpdateExpression: "SET points = if_not_exists(points, :zero) + :inc",
      ExpressionAttributeValues: {
        ":inc": { N: "10" },
        ":zero": { N: "0" }
      }
    }));

    return { statusCode: 200, body: JSON.stringify({ success: true }) };
  } catch (err) {
    console.error("투표 처리 오류:", err);
    return { statusCode: 500, body: JSON.stringify({ error: err.message }) };
  }
};
